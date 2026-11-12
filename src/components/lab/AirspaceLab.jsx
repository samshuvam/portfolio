import { useEffect, useRef, useState } from 'react';
import { CloudLightningIcon, PauseIcon, PlayIcon, PlusIcon } from '@phosphor-icons/react';
import dict from '../../i18n/ui/lab';
import { localDigits, useLang, useT } from '../../i18n';
import { Term } from '../ui/Term';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';

// A small illustration of 4D deconfliction: every aircraft projects where it
// will be over the next few seconds. If two projections meet at the same time
// and level, one of them changes level or holds. Tap the map (or the storm
// button) to drop a storm cell that flights must route around.

const PORTS = [
  { key: 'portThamel', x: 0.36, y: 0.32 },
  { key: 'portPatan', x: 0.42, y: 0.72 },
  { key: 'portBouddha', x: 0.74, y: 0.36 },
  { key: 'portKirtipur', x: 0.12, y: 0.68 },
  { key: 'portTia', x: 0.86, y: 0.62 },
];
const SPEED = 0.055; // map units per second
const SEP = 0.065;
const LOOKAHEAD = 10;
const MAX_FLIGHTS = 12;

let idSeq = 1;

function makeFlight(storms) {
  const a = Math.floor(Math.random() * PORTS.length);
  let b = Math.floor(Math.random() * PORTS.length);
  if (b === a) b = (a + 1) % PORTS.length;
  const f = {
    id: `UAM${String(idSeq++ % 100).padStart(2, '0')}`,
    from: PORTS[a],
    to: PORTS[b],
    x: PORTS[a].x,
    y: PORTS[a].y,
    level: 1 + Math.floor(Math.random() * 3),
    hold: 0,
    flash: 0,
    wp: null,
    trail: [],
  };
  route(f, storms);
  return f;
}

// Detour around any storm that sits on the straight line.
function route(f, storms) {
  f.wp = null;
  for (const s of storms) {
    const dx = f.to.x - f.x;
    const dy = f.to.y - f.y;
    const len = Math.hypot(dx, dy) || 1;
    const u = Math.max(0, Math.min(1, ((s.x - f.x) * dx + (s.y - f.y) * dy) / (len * len)));
    const px = f.x + dx * u;
    const py = f.y + dy * u;
    if (Math.hypot(px - s.x, py - s.y) < s.r + 0.03 && u > 0.02 && u < 0.98) {
      const nx = -dy / len;
      const ny = dx / len;
      const side = (px - s.x) * nx + (py - s.y) * ny >= 0 ? 1 : -1;
      f.wp = { x: s.x + nx * side * (s.r + 0.07), y: s.y + ny * side * (s.r + 0.07) };
      return;
    }
  }
}

const target = (f) => f.wp || f.to;

function project(f, seconds) {
  // Straight-line projection toward the current target, then on to the destination.
  let px = f.x;
  let py = f.y;
  let tgt = target(f);
  let wpUsed = !f.wp;
  let rem = Math.max(0, seconds - f.hold) * SPEED;
  while (rem > 0) {
    const dist = Math.hypot(tgt.x - px, tgt.y - py);
    if (dist <= rem) {
      px = tgt.x;
      py = tgt.y;
      rem -= dist;
      if (!wpUsed) {
        wpUsed = true;
        tgt = f.to;
      } else break;
    } else {
      px += ((tgt.x - px) / dist) * rem;
      py += ((tgt.y - py) / dist) * rem;
      rem = 0;
    }
  }
  return { x: px, y: py };
}

// Hills ringing the valley: a few wobbly closed contours around the edge.
function contour(cx, cy, rx, ry, seed, steps = 48) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1 + 0.06 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 7 + seed * 2);
    pts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
  }
  return pts;
}

export default function AirspaceLab() {
  const t = useT(dict);
  const lang = useLang();
  const canvasRef = useRef(null);
  const sim = useRef({ flights: [], storms: [], conflicts: [], resolved: 0, seen: new Map(), paused: false });
  const tRef = useRef(t);
  tRef.current = t;
  const [stats, setStats] = useState({ flying: 0, resolved: 0 });
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [live, setLive] = useState('');
  const [full, setFull] = useState(false);

  useEffect(() => {
    sim.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const state = sim.current;
    state.flights = Array.from({ length: 6 }, () => makeFlight(state.storms));
    setStats({ flying: state.flights.length, resolved: state.resolved });
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let colors = {};
    const reduce = reducedMotion();

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (k) => cs.getPropertyValue(k).trim();
      colors = { ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line'), lineStrong: v('--line-strong'), accent: v('--accent'), accentFg: v('--accent-fg'), surface: v('--surface'), bg2: v('--bg-2') };
    };
    readColors();
    const mo = new MutationObserver(readColors);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-season', 'data-palette', 'data-contrast'] });

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const phone = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
      const dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!raf) draw();
    };

    const levelColor = (l) => [colors.ink3, colors.accentFg, colors.ink][l - 1] || colors.ink2;

    const step = (dt) => {
      const now = performance.now() / 1000;
      state.storms = state.storms.filter((s) => s.until > now);
      state.flights.forEach((f) => {
        f.flash = Math.max(0, f.flash - dt);
        if (f.hold > 0) {
          f.hold = Math.max(0, f.hold - dt);
          return;
        }
        const tgt = target(f);
        const dist = Math.hypot(tgt.x - f.x, tgt.y - f.y);
        const move = SPEED * dt;
        if (dist <= move) {
          f.x = tgt.x;
          f.y = tgt.y;
          if (f.wp) f.wp = null;
          else f.arrived = true;
        } else {
          f.x += ((tgt.x - f.x) / dist) * move;
          f.y += ((tgt.y - f.y) / dist) * move;
        }
        f.trail.unshift([f.x, f.y]);
        if (f.trail.length > 24) f.trail.length = 24;
      });
      state.flights = state.flights.filter((f) => !f.arrived);
      while (state.flights.length < 5) state.flights.push(makeFlight(state.storms));

      // Predict and resolve conflicts in space and time.
      state.conflicts = [];
      const fl = state.flights;
      for (let i = 0; i < fl.length; i++) {
        for (let j = i + 1; j < fl.length; j++) {
          const a = fl[i];
          const b = fl[j];
          if (a.level !== b.level) continue;
          for (let s = 0.5; s <= LOOKAHEAD; s += 0.5) {
            const pa = project(a, s);
            const pb = project(b, s);
            if (Math.hypot(pa.x - pb.x, pa.y - pb.y) < SEP) {
              state.conflicts.push({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, t: s });
              const used = new Set(fl.filter((o) => o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 0.2).map((o) => o.level));
              const free = [1, 2, 3].find((l) => !used.has(l));
              if (free && free !== b.level) b.level = free;
              else b.hold = Math.max(b.hold, 1.5);
              b.flash = 1.6;
              // Count each pair once, not once per frame.
              const key = `${a.id}-${b.id}`;
              const nowS = performance.now() / 1000;
              if (!state.seen.has(key) || nowS - state.seen.get(key) > 4) state.resolved += 1;
              state.seen.set(key, nowS);
              break;
            }
          }
        }
      }
    };

    const poly = (pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * W, py * H) : ctx.moveTo(px * W, py * H)));
    };

    const draw = () => {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);
      const now = performance.now() / 1000;

      // The valley: hill contours around the rim, then the Bagmati.
      ctx.lineWidth = 1;
      ctx.strokeStyle = colors.line;
      for (let k = 0; k < 4; k++) {
        poly(contour(0.5, 0.52, 0.56 + k * 0.07, 0.5 + k * 0.07, k * 1.7));
        ctx.stroke();
      }
      ctx.strokeStyle = colors.lineStrong;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0.95 * W, 0.18 * H);
      ctx.bezierCurveTo(0.7 * W, 0.45 * H, 0.55 * W, 0.5 * H, 0.47 * W, 0.6 * H);
      ctx.bezierCurveTo(0.4 * W, 0.7 * H, 0.32 * W, 0.86 * H, 0.3 * W, 1.02 * H);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Storm cells, pulsing gently.
      state.storms.forEach((s) => {
        const life = Math.min(1, (s.until - now) / 2);
        const pulse = reduce ? 1 : 1 + 0.05 * Math.sin(now * 3 + s.x * 10);
        const g = ctx.createRadialGradient(s.x * W, s.y * H, 0, s.x * W, s.y * H, s.r * W * pulse);
        g.addColorStop(0, `rgba(96,110,160,${0.5 * life})`);
        g.addColorStop(0.7, `rgba(96,110,160,${0.22 * life})`);
        g.addColorStop(1, 'rgba(96,110,160,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r * W * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = `rgba(96,110,160,${0.7 * life})`;
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Vertiports: a pad with an H and a label.
      ctx.textBaseline = 'middle';
      PORTS.forEach((p) => {
        const px = p.x * W;
        const py = p.y * H;
        ctx.fillStyle = colors.surface;
        ctx.strokeStyle = colors.ink3;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = colors.ink2;
        ctx.font = '700 10px "Geist Mono Variable", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('H', px, py + 0.5);
        ctx.textAlign = 'left';
        ctx.font = '600 11px "Geist Variable", sans-serif';
        const label = tRef.current(p.key);
        const lx = p.x > 0.8 ? px - 14 - ctx.measureText(label).width : px + 14;
        ctx.fillText(label, lx, py);
      });

      // Trails, predicted paths with two-second ticks, then aircraft.
      state.flights.forEach((f) => {
        const col = levelColor(f.level);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        f.trail.forEach(([tx, ty], i) => {
          if (!i) return;
          ctx.globalAlpha = 0.35 * (1 - i / f.trail.length);
          ctx.beginPath();
          ctx.moveTo(f.trail[i - 1][0] * W, f.trail[i - 1][1] * H);
          ctx.lineTo(tx * W, ty * H);
          ctx.stroke();
        });
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.55;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(f.x * W, f.y * H);
        for (let s = 1; s <= LOOKAHEAD; s++) {
          const p = project(f, s);
          ctx.lineTo(p.x * W, p.y * H);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        for (let s = 2; s <= LOOKAHEAD; s += 2) {
          const p = project(f, s);
          ctx.beginPath();
          ctx.arc(p.x * W, p.y * H, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        const tgt = target(f);
        const ang = Math.atan2((tgt.y - f.y) * H, (tgt.x - f.x) * W);
        ctx.save();
        ctx.translate(f.x * W, f.y * H);
        if (f.flash > 0) {
          ctx.fillStyle = colors.accent;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.rotate(ang);
        ctx.fillStyle = f.flash > 0 ? colors.accentFg : col;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-6, -6);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = f.flash > 0 ? colors.accentFg : colors.ink3;
        ctx.font = '500 10px "Geist Mono Variable", monospace';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(f.hold > 0 ? `${f.id} ${tRef.current('hold')}` : `${f.id} FL${f.level}`, f.x * W + 10, f.y * H - 8);
      });

      // Predicted conflict markers.
      state.conflicts.forEach((c) => {
        ctx.strokeStyle = colors.accentFg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c.x * W, c.y * H, 14 + (reduce ? 0 : 5 * Math.sin(now * 8)), 0, Math.PI * 2);
        ctx.stroke();
      });
    };

    let statTimer = 0;
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      if (!state.paused) step(dt);
      draw();
      statTimer += dt;
      if (statTimer > 0.4) {
        statTimer = 0;
        setStats({ flying: state.flights.length, resolved: state.resolved });
      }
      raf = requestAnimationFrame(loop);
    };
    const run = () => {
      const want = visible && !document.hidden;
      if (want && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!want && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      setOnScreen(visible);
      run();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', run);
    run();

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', run);
    };
  }, []);

  const dropStorm = (px, py) => {
    const state = sim.current;
    state.storms.push({ x: px, y: py, r: 0.09, until: performance.now() / 1000 + 14 });
    if (state.storms.length > 4) state.storms.shift();
    state.flights.forEach((f) => route(f, state.storms));
    sound.whoosh(0.4);
    setLive(t('airStormDropped'));
  };

  const onCanvas = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    dropStorm((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };

  // The storm button drops a cell across the busiest stretch of sky.
  const stormButton = () => {
    const fl = sim.current.flights;
    const f = fl[Math.floor(Math.random() * fl.length)];
    const p = f ? project(f, 4) : { x: 0.5, y: 0.5 };
    dropStorm(Math.min(0.9, Math.max(0.1, p.x)), Math.min(0.9, Math.max(0.1, p.y)));
  };

  const addFlight = () => {
    const state = sim.current;
    if (state.flights.length >= MAX_FLIGHTS) {
      setFull(true);
      setLive(t('full'));
      return;
    }
    setFull(false);
    state.flights.push(makeFlight(state.storms));
    sound.click();
  };

  const d = (n) => localDigits(n, lang);

  return (
    <div className="lab-demo">
      <div className="lab-controls">
        <div className="lab-buttons">
          <button type="button" className="chip lab-toggle" onClick={addFlight}>
            <PlusIcon size={13} weight="bold" aria-hidden="true" />
            {t('addAircraft')}
          </button>
          <button type="button" className="chip lab-toggle" onClick={stormButton}>
            <CloudLightningIcon size={14} weight="bold" aria-hidden="true" />
            {t('dropStorm')}
          </button>
          <button type="button" className="chip lab-toggle" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? <PlayIcon size={13} weight="fill" aria-hidden="true" /> : <PauseIcon size={13} weight="fill" aria-hidden="true" />}
            {paused ? t('airResume') : t('airPause')}
          </button>
          <span className="lab-hint">{t('tapHint')}</span>
        </div>
        <p className="lab-stats t-mono">
          <span className="lab-live" data-on={(onScreen && !paused) || undefined} aria-hidden="true" />
          {t(stats.resolved === 1 ? 'statsOne' : 'statsMany', { n: d(stats.flying), m: d(stats.resolved) })}
        </p>
      </div>
      <div className="lab-map">
        <canvas ref={canvasRef} className="lab-canvas" role="img" aria-label={t('airAria')} onClick={onCanvas} />
        <ul className="lab-legend" aria-hidden="true">
          <li>
            <i className="lg-path" />
            {t('airLegendPath')}
          </li>
          <li>
            <i className="lg-levels" />
            {t('airLegendLevels')}
          </li>
          <li>
            <i className="lg-conflict" />
            {t('airLegendConflict')}
          </li>
        </ul>
      </div>
      {full && <p className="lab-tip">{t('full')}</p>}
      <p className="sr-only" aria-live="polite">
        {live}
      </p>
      <p className="lab-note">
        {t('airNotePre')} <Term id="4d-trajectory">{t('airNoteTerm')}</Term> {t('airNoteMid')} <Term id="uam">{t('airNoteTerm2')}</Term> {t('airNotePost')}
      </p>
    </div>
  );
}
