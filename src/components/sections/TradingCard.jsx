import { useEffect, useId, useRef, useState } from 'react';
import {
  AirplaneTiltIcon,
  BowlSteamIcon,
  ChatCircleDotsIcon,
  CoffeeIcon,
  CpuIcon,
  StarIcon,
  TimerIcon,
  WifiSlashIcon,
} from '@phosphor-icons/react';
import { portrait } from '../../lib/photos';
import { profile } from '../../data/profile';
import { getLenis, reducedMotion, scrollState } from '../../lib/motion';
import { useWorld } from '../../lib/world';
import { useWeather } from '../../lib/weather';
import { sound } from '../../lib/sound';
import { useT, useLang, useLocalize, localDigits } from '../../i18n';
import dict from '../../i18n/ui/about';
import festivalOverlay from '../../i18n/content/festivals';
import './tradingcard.css';

// Shuvam's own collectible card in a clear graded slab, hanging from a
// lanyard. The lanyard is a small verlet rope; the slab is a stick hung from
// its last point, so it swings like a pendulum. Drag it, let go, it settles.
// It also sways with the live wind speed in Lalitpur.

// Slab geometry in unscaled px. The card inside keeps the 63:88 ratio.
const BASE = { w: 300, h: 488, hole: 10 };
const ROPE_SEGMENTS = 9;
const GRAVITY = 1900;
const STEP = 1 / 60;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// A deterministic QR-like pattern (decorative, not a real code).
function qrPath(seed = 'SUV-1478', n = 21) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };
  const finder = (x, y) => {
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const dx = x - fx;
      const dy = y - fy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) {
        const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        return ring === 3 || ring <= 1 ? 1 : 0;
      }
      if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) return 0;
    }
    return null;
  };
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = finder(x, y);
      if (f === 1 || (f === null && rand() > 0.52)) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
}
const QR = qrPath();

// Barcode bars for the back label, also deterministic.
const BARCODE = (() => {
  let x = 0;
  let d = '';
  const digits = '2504200314781478';
  for (let i = 0; i < 46; i++) {
    const w = 1 + ((+digits[i % digits.length] + i) % 3);
    if (i % 2 === 0) d += `M${x} 0h${w}v10h-${w}z`;
    x += w;
  }
  return { d, w: x };
})();

// Two fish facing each other: the Mithila symbol of good fortune.
function Fish({ flip = false }) {
  return (
    <g transform={flip ? 'translate(100 0) scale(-1 1)' : undefined}>
      <path d="M8 20C16 9 31 8 42 16L49 10V30L42 24C31 32 16 31 8 20Z" className="tc-mi-fill" />
      <path d="M14 20C20 14 30 13 38 18M14 20C20 26 30 27 38 22" className="tc-mi-line" />
      <path d="M22 16q3 4 0 8M28 15q3 5 0 10M34 16q3 4 0 8" className="tc-mi-line" />
      <circle cx="13.5" cy="18.5" r="1.6" className="tc-mi-eye" />
    </g>
  );
}

function MithilaFrame() {
  return (
    <svg className="tc-mithila" viewBox="0 0 276 386" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="tc-kachni" width="12" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 10L6 0L12 10Z" className="tc-mi-fill" />
          <path d="M6 10L9 5" className="tc-mi-line" />
        </pattern>
      </defs>
      <rect x="5" y="5" width="266" height="376" rx="10" className="tc-mi-frame" />
      <rect x="11" y="11" width="254" height="10" fill="url(#tc-kachni)" />
      <rect x="11" y="365" width="254" height="10" fill="url(#tc-kachni)" transform="rotate(180 138 370)" />
      <rect x="15" y="25" width="246" height="336" rx="6" className="tc-mi-inner" />
    </svg>
  );
}

function Energy({ children, tone = 'a' }) {
  return (
    <span className={`tc-energy tc-energy-${tone}`} aria-hidden="true">
      {children}
    </span>
  );
}

function Front({ t, lang }) {
  const d = (v) => localDigits(v, lang);
  return (
    <div className="tc-face tc-front">
      <div className="tc-front-inner">
        <header className="tc-head">
          <div className="tc-head-name">
            <span className="tc-stage-tag">{t('cStage')}</span>
            <strong className="tc-name">{t('cName')}</strong>
          </div>
          <div className="tc-hp">
            <small>HP</small>
            <b>{d(120)}</b>
            <span className="tc-type-orb" title={t('cType')}>
              <AirplaneTiltIcon weight="fill" aria-hidden="true" />
            </span>
          </div>
        </header>

        <div className="tc-art">
          <img
            src={portrait.src}
            srcSet={portrait.srcsetAttr}
            sizes="300px"
            alt=""
            width={portrait.width || 960}
            height={portrait.height || 960}
            draggable="false"
            loading="lazy"
            decoding="async"
          />
          {/* Reel 00:06-00:07 Liquid Metaball X-Ray Blueprint Reveal Lens */}
          <div className="tc-xray" aria-hidden="true">
            <img
              src={portrait.src}
              alt=""
              className="tc-xray-img"
              draggable="false"
              loading="lazy"
              decoding="async"
            />
            <svg className="tc-xray-hud" viewBox="0 0 240 160" preserveAspectRatio="none">
              <circle cx="120" cy="64" r="38" fill="none" stroke="#7ee8d2" strokeWidth="1" strokeDasharray="4 3" />
              <circle cx="120" cy="64" r="54" fill="none" stroke="#7ee8d2" strokeWidth="0.7" opacity="0.55" />
              <path d="M120 14v18M120 96v18M70 64h18M152 64h18" stroke="#7ee8d2" strokeWidth="1" />
              <text x="10" y="18" fill="#7ee8d2" fontSize="8.5" fontFamily="var(--font-mono)" fontWeight="700">
                XRAY // SUV-1478
              </text>
              <text x="10" y="148" fill="#ffffff" fontSize="8" fontFamily="var(--font-mono)">
                BIO-MEM 94.2% · RAG +203%
              </text>
            </svg>
          </div>
          <span className="tc-holo" aria-hidden="true" />
          <span className="tc-sparkle" aria-hidden="true" />
          <span className="tc-art-type">{t('cType')}</span>
        </div>

        <p className="tc-strip">{d(t('cNo'))}</p>

        <p className="tc-ability">
          <span className="tc-ability-tag">{t('abilityTag')}</span>
          <strong>{t('abilityName')}</strong>
          <small>{t('abilityText')}</small>
        </p>

        <ul className="tc-moves">
          <li>
            <span className="tc-cost">
              <Energy tone="a">
                <ChatCircleDotsIcon weight="fill" />
              </Energy>
              <Energy tone="b">
                <CpuIcon weight="fill" />
              </Energy>
            </span>
            <span className="tc-move-body">
              <strong>{t('m1Name')}</strong>
              <small>{d(t('m1Text'))}</small>
            </span>
            <b className="tc-dmg">{d(203)}</b>
          </li>
          <li>
            <span className="tc-cost">
              <Energy tone="c">
                <BowlSteamIcon weight="fill" />
              </Energy>
            </span>
            <span className="tc-move-body">
              <strong>{t('m2Name')}</strong>
              <small>{t('m2Text')}</small>
            </span>
            <b className="tc-dmg">{d(100)}</b>
          </li>
        </ul>

        <dl className="tc-wrr">
          <div>
            <dt>{t('weak')}</dt>
            <dd>
              <WifiSlashIcon weight="bold" aria-hidden="true" /> {t('weakVal')} ×{d(2)}
            </dd>
          </div>
          <div>
            <dt>{t('resist')}</dt>
            <dd>
              <TimerIcon weight="bold" aria-hidden="true" /> {t('resistVal')} -{d(20)}
            </dd>
          </div>
          <div>
            <dt>{t('retreat')}</dt>
            <dd>
              <CoffeeIcon weight="bold" aria-hidden="true" /> {d(t('retreatVal'))}
            </dd>
          </div>
        </dl>

        <p className="tc-flavour">{t('flavour')}</p>

        <footer className="tc-foot">
          <span className="tc-set" lang="mai-Tirh" aria-hidden="true">
            {profile.tirhuta}
          </span>
          <span className="tc-setno">
            {d('1478/2003')} <StarIcon weight="fill" aria-hidden="true" />
          </span>
          <span className="tc-first" aria-hidden="true">
            {d(1)}
          </span>
          <span className="tc-edition">{d(t('edition'))}</span>
        </footer>
      </div>
      <span className="tc-glare" aria-hidden="true" />
    </div>
  );
}

function Back({ t, lang }) {
  const d = (v) => localDigits(v, lang);
  const rows = [
    ['bBorn', 'bBornVal'],
    ['bHome', 'bHomeVal'],
    ['bLangs', 'bLangsVal'],
    ['bRashi', 'bRashiVal'],
    ['bColour', 'bColourVal'],
  ];
  return (
    <div className="tc-face tc-back">
      <MithilaFrame />
      <div className="tc-back-inner">
        <svg className="tc-fish" viewBox="0 0 100 40" aria-hidden="true">
          <Fish />
          <Fish flip />
          <circle cx="50" cy="20" r="3.4" className="tc-mi-sun" />
        </svg>
        <p className="tc-back-kicker">{t('bTitle')}</p>
        <p className="tc-back-name">
          <span>{profile.devanagari}</span>
          <span className="tc-back-tirhuta" lang="mai-Tirh">
            {profile.tirhuta}
          </span>
        </p>
        <p className="tc-back-bio">{t('bBio')}</p>
        <dl className="tc-back-facts">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{d(t(v))}</dd>
            </div>
          ))}
        </dl>
        <div className="tc-back-code">
          <svg viewBox="-1 -1 23 23" className="tc-qr" aria-hidden="true">
            <path d={QR} />
          </svg>
          <p>
            <b>SUV-1478</b>
            <span>{t('bCode')}</span>
          </p>
        </div>
      </div>
      <span className="tc-glare" aria-hidden="true" />
    </div>
  );
}

function Kite() {
  return (
    <svg className="tc-kite" viewBox="0 0 120 200" aria-hidden="true">
      <path d="M60 64C70 110 40 140 70 200" className="tc-kite-string" />
      <g className="tc-kite-body">
        <path d="M60 4L92 34L60 64L28 34Z" className="tc-kite-a" />
        <path d="M60 4L92 34L60 34Z" className="tc-kite-b" />
        <path d="M28 34L60 64L60 34Z" className="tc-kite-b" />
        <path d="M60 4V64M28 34H92" className="tc-kite-ribs" />
        <path d="M60 64l-6 12 10 4-6 12" className="tc-kite-tail" />
      </g>
    </svg>
  );
}

export default function TradingCard() {
  const t = useT(dict);
  const lang = useLang();
  const world = useWorld();
  const weather = useWeather();
  const locFest = useLocalize(festivalOverlay);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ropeId = `tc-rope-${uid}`;

  const stageRef = useRef(null);
  const rigRef = useRef(null);
  const tiltRef = useRef(null);
  const strapRef = useRef(null);
  const edgeRef = useRef(null);
  const clipRef = useRef(null);
  const pegRef = useRef(null);
  const sim = useRef(null);
  const wake = useRef(() => {});
  const [flipped, setFlipped] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [coarse, setCoarse] = useState(false);

  const wind = weather?.wind ?? null;
  const windRef = useRef(0);
  windRef.current = wind ?? 0;

  const active = world.festivals?.active;
  const fest = active ? locFest(active, active.id) : null;

  const flippedRef = useRef(false);
  const flip = () => {
    const next = !flippedRef.current;
    flippedRef.current = next;
    setFlipped(next);
    setAnnounce(next ? t('showingBack') : t('showingFront'));
    sound.whoosh(0.3);
    const s = sim.current;
    if (s) {
      // A flip is a little twist of the wrist: nudge the slab sideways.
      s.c.px += (Math.random() > 0.5 ? 1 : -1) * 3 * s.scale;
      wake.current();
    }
  };

  // The pointer logic lives in a mount-only effect; it calls the latest flip.
  const flipRef = useRef(flip);
  flipRef.current = flip;

  const nudge = (dir) => {
    const s = sim.current;
    if (!s) return;
    s.c.px -= dir * 9 * s.scale;
    wake.current();
  };

  useEffect(() => {
    const stage = stageRef.current;
    const rig = rigRef.current;
    const tilt = tiltRef.current;
    if (!stage || !rig || !tilt) return undefined;

    const reduce = reducedMotion();
    const coarseMq = window.matchMedia('(pointer: coarse)');
    let compact = false;
    let raf = 0;
    let visible = false;
    let calmFrames = 0;
    let last = 0;
    let acc = 0;
    let time = 0;
    let prevVel = 0;

    const s = {
      scale: 1,
      w: BASE.w,
      h: BASE.h,
      anchor: { x: 0, y: 0 },
      seg: 14,
      dc: BASE.h / 2 - BASE.hole,
      pts: [],
      c: { x: 0, y: 0, px: 0, py: 0 },
      drag: null,
      hover: null,
      tilt: { x: 0, y: 0, vx: 0 },
      started: false,
    };
    sim.current = s;

    const layout = () => {
      const rect = stage.getBoundingClientRect();
      compact = window.innerWidth < 900 || coarseMq.matches;
      setCoarse(coarseMq.matches);
      const scale = clamp((rect.width - 32) / BASE.w, 0.72, compact ? 1 : 1.06);
      const ropeLen = (compact ? 64 : 118) * scale;
      s.scale = scale;
      s.w = BASE.w * scale;
      s.h = BASE.h * scale;
      s.dc = s.h / 2 - BASE.hole * scale;
      s.seg = ropeLen / ROPE_SEGMENTS;
      s.anchor = { x: rect.width / 2, y: 10 * scale };
      s.limitX = compact ? Math.max(24, rect.width / 2 - s.w / 2 + 10) : 240 * scale;
      stage.style.setProperty('--tc-w', `${s.w}px`);
      stage.style.setProperty('--tc-h', `${s.h}px`);
      stage.style.setProperty('--tc-scale', scale);
      stage.style.height = `${s.anchor.y + ropeLen + s.h + 26 * scale}px`;
      pegRef.current?.setAttribute('cx', s.anchor.x);
      pegRef.current?.setAttribute('cy', s.anchor.y);
      pegRef.current?.setAttribute('r', 7 * scale);
      s.pts = Array.from({ length: ROPE_SEGMENTS + 1 }, (_, i) => {
        const y = s.anchor.y + i * s.seg;
        return { x: s.anchor.x, y, px: s.anchor.x, py: y };
      });
      const cy = s.anchor.y + ropeLen + s.dc;
      s.c = { x: s.anchor.x, y: cy, px: s.anchor.x, py: cy };
      render();
    };

    const integrate = (dt) => {
      time += dt;
      const g = GRAVITY * s.scale;
      const k = Math.min(30, windRef.current) / 30;
      const gust = (Math.sin(time * 0.9) * 0.55 + Math.sin(time * 2.3 + 1.3) * 0.25 + Math.sin(time * 0.37 + 2) * 0.5 + 0.25) * k * 170 * s.scale;
      const pts = s.pts;
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * 0.985;
        const vy = (p.y - p.py) * 0.985;
        p.px = p.x;
        p.py = p.y;
        p.x += vx + gust * 0.4 * dt * dt;
        p.y += vy + g * dt * dt;
      }
      const c = s.c;
      if (s.drag) {
        c.px = c.x;
        c.py = c.y;
        c.x += (s.drag.tx - c.x) * 0.45;
        c.y += (s.drag.ty - c.y) * 0.45;
      } else {
        const vx = (c.x - c.px) * 0.992;
        const vy = (c.y - c.py) * 0.992;
        c.px = c.x;
        c.py = c.y;
        c.x += vx + gust * dt * dt;
        c.y += vy + g * dt * dt;
      }
      for (let it = 0; it < 12; it++) {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          if (dist <= s.seg) continue;
          const diff = (dist - s.seg) / dist;
          if (i === 0) {
            b.x -= dx * diff;
            b.y -= dy * diff;
          } else {
            a.x += dx * diff * 0.5;
            a.y += dy * diff * 0.5;
            b.x -= dx * diff * 0.5;
            b.y -= dy * diff * 0.5;
          }
        }
        const end = pts[pts.length - 1];
        const dx = c.x - end.x;
        const dy = c.y - end.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - s.dc) / dist;
        const wc = s.drag ? 0 : 0.12;
        const we = 1;
        const sum = wc + we;
        end.x += dx * diff * (we / sum);
        end.y += dy * diff * (we / sum);
        c.x -= dx * diff * (wc / sum);
        c.y -= dy * diff * (wc / sum);
      }
    };

    const smoothPath = (pts) => {
      let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[i + 2] || p2;
        const c1x = p1.x + (p2.x - p0.x) / 6;
        const c1y = p1.y + (p2.y - p0.y) / 6;
        const c2x = p2.x - (p3.x - p1.x) / 6;
        const c2y = p2.y - (p3.y - p1.y) / 6;
        d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
      }
      return d;
    };

    const render = () => {
      const c = s.c;
      const end = s.pts[s.pts.length - 1];
      if (!end) return;
      const angle = Math.atan2(-(c.x - end.x), c.y - end.y);
      rig.style.transform = `translate3d(${(c.x - s.w / 2).toFixed(2)}px, ${(c.y - s.h / 2).toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad)`;

      const vx = c.x - c.px;
      const vel = scrollState.velocity || 0;
      const scrollPitch = clamp(vel * 0.006, -10, 10);
      const hx = s.hover ? s.hover.y * -16 : 0;
      const hy = s.hover ? s.hover.x * 18 : 0;
      s.tilt.x += (hx + scrollPitch - s.tilt.x) * 0.12;
      s.tilt.y += (hy + clamp(vx * 1.6, -18, 18) - s.tilt.y) * 0.12;
      tilt.style.setProperty('--rx', `${s.tilt.x.toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${s.tilt.y.toFixed(2)}deg`);
      const holoX = 50 + s.tilt.y * 2.4 + angle * 60;
      const holoY = 50 - s.tilt.x * 2.4;
      tilt.style.setProperty('--hx', `${holoX.toFixed(1)}%`);
      tilt.style.setProperty('--hy', `${holoY.toFixed(1)}%`);
      tilt.style.setProperty('--glare', (0.25 + Math.min(0.55, Math.hypot(s.tilt.x, s.tilt.y) / 30)).toFixed(3));
      const mxPct = s.hover ? (s.hover.x + 1) * 50 : 50;
      const myPct = s.hover ? clamp((s.hover.y + 0.55) * 65, 10, 90) : 50;
      tilt.style.setProperty('--mx', `${mxPct.toFixed(1)}%`);
      tilt.style.setProperty('--my', `${myPct.toFixed(1)}%`);
      tilt.style.setProperty('--xray-r', s.hover ? '42%' : '0%');

      const d = smoothPath(s.pts);
      strapRef.current?.setAttribute('d', d);
      edgeRef.current?.setAttribute('d', d);
      clipRef.current?.setAttribute('transform', `translate(${end.x.toFixed(2)} ${end.y.toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(2)}) scale(${s.scale.toFixed(3)})`);
    };

    const energy = () => {
      const c = s.c;
      let e = Math.hypot(c.x - c.px, c.y - c.py);
      for (const p of s.pts) e += Math.hypot(p.x - p.px, p.y - p.py) * 0.2;
      return e + Math.abs(s.tilt.x) * 0.02 + Math.abs(s.tilt.y) * 0.02;
    };

    const frame = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : STEP;
      last = now;
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 4) {
        integrate(STEP);
        acc -= STEP;
        steps += 1;
      }
      if (steps === 4) acc = 0;
      render();
      const vel = scrollState.velocity || 0;
      const busy = s.drag || s.hover || windRef.current > 2 || Math.abs(vel) > 5 || Math.abs(vel - prevVel) > 1;
      prevVel = vel;
      calmFrames = !busy && energy() < 0.04 ? calmFrames + 1 : 0;
      if (calmFrames > 90) {
        last = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (reduce || raf || !visible || document.hidden) return;
      calmFrames = 0;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    wake.current = start;

    layout();
    const ro = new ResizeObserver(() => {
      layout();
      start();
    });
    ro.observe(stage);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !s.started && !reduce) {
          s.started = true;
          s.c.px = s.c.x - 7 * s.scale;
        }
        if (visible) start();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(stage);

    const onVisibility = () => {
      if (!document.hidden) start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const lenis = getLenis();
    const offScroll = lenis ? lenis.on('scroll', start) : null;

    const local = (e) => {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e) => {
      if (reduce || e.button > 0) return;
      const p = local(e);
      s.drag = {
        id: e.pointerId,
        ox: s.c.x - p.x,
        oy: s.c.y - p.y,
        sx: e.clientX,
        sy: e.clientY,
        at: performance.now(),
        moved: false,
        tx: s.c.x,
        ty: s.c.y,
        touch: e.pointerType !== 'mouse',
      };
      try {
        rig.setPointerCapture(e.pointerId);
      } catch {
        /* capture can fail on synthetic events */
      }
      rig.classList.add('is-grabbed');
      start();
    };
    const onMove = (e) => {
      if (e.pointerType === 'mouse' && !s.drag) {
        const r = rig.getBoundingClientRect();
        s.hover = {
          x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
          y: clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1),
        };
        start();
      }
      const dr = s.drag;
      if (!dr || dr.id !== e.pointerId) return;
      if (Math.hypot(e.clientX - dr.sx, e.clientY - dr.sy) > 6) dr.moved = true;
      const p = local(e);
      let tx = p.x + dr.ox;
      let ty = p.y + dr.oy;
      const restY = s.anchor.y + s.seg * ROPE_SEGMENTS + s.dc;
      if (compact || dr.touch) ty = clamp(ty, restY - 40 * s.scale, restY + 14 * s.scale);
      tx = clamp(tx, s.anchor.x - s.limitX, s.anchor.x + s.limitX);
      const reach = s.seg * ROPE_SEGMENTS + s.dc;
      const dx = tx - s.anchor.x;
      const dy = ty - s.anchor.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) {
        tx = s.anchor.x + (dx / dist) * reach;
        ty = s.anchor.y + (dy / dist) * reach;
      }
      dr.tx = tx;
      dr.ty = Math.max(ty, s.anchor.y + s.dc * 0.4);
    };
    const release = (e, cancelled) => {
      const dr = s.drag;
      if (!dr || (e && dr.id !== e.pointerId)) return;
      s.drag = null;
      rig.classList.remove('is-grabbed');
      const c = s.c;
      const vx = clamp(c.x - c.px, -38, 38);
      const vy = clamp(c.y - c.py, -38, 38);
      c.px = c.x - vx;
      c.py = c.y - vy;
      const quick = performance.now() - dr.at < 450;
      if (!cancelled && !dr.moved && quick) flipRef.current();
      else if (dr.moved) sound.flap();
      start();
    };
    const onUp = (e) => release(e, false);
    const onCancel = (e) => release(e, true);
    const onLeave = (e) => {
      if (e.pointerType === 'mouse') {
        s.hover = null;
        start();
      }
    };

    rig.addEventListener('pointerdown', onDown);
    rig.addEventListener('pointermove', onMove);
    rig.addEventListener('pointerup', onUp);
    rig.addEventListener('pointercancel', onCancel);
    rig.addEventListener('lostpointercapture', onCancel);
    rig.addEventListener('pointerleave', onLeave);
    const onMq = () => {
      layout();
      start();
    };
    coarseMq.addEventListener('change', onMq);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      offScroll?.();
      coarseMq.removeEventListener('change', onMq);
      rig.removeEventListener('pointerdown', onDown);
      rig.removeEventListener('pointermove', onMove);
      rig.removeEventListener('pointerup', onUp);
      rig.removeEventListener('pointercancel', onCancel);
      rig.removeEventListener('lostpointercapture', onCancel);
      rig.removeEventListener('pointerleave', onLeave);
      wake.current = () => {};
      sim.current = null;
    };
  }, []);

  useEffect(() => {
    wake.current();
  }, [wind]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      nudge(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };

  const windText = wind == null ? null : wind >= 2 ? t('wind', { n: localDigits(Math.round(wind), lang) }) : t('windCalm');

  return (
    <div className={`tc ${flipped ? 'is-flipped' : ''}`}>
      <div ref={stageRef} className="tc-stage">
        {active?.id === 'dashain' && <Kite />}
        <svg className="tc-lanyard" aria-hidden="true">
          <defs>
            <path id={ropeId} ref={edgeRef} d="M0 0" />
          </defs>
          <circle ref={pegRef} className="tc-peg" cx="0" cy="0" r="7" />
          <path ref={strapRef} className="tc-strap" d="M0 0" />
          <text className="tc-strap-print" dy="0.34em">
            <textPath href={`#${ropeId}`} startOffset="4">
              SUV-1478 · SUVMITH AIR · SUV-1478 · SUVMITH AIR · SUV-1478
            </textPath>
          </text>
          <g ref={clipRef} className="tc-clip">
            <rect x="-7" y="-26" width="14" height="12" rx="3" className="tc-clip-crimp" />
            <path d="M-4 -14v8a4 4 0 0 0 8 0v-8" className="tc-clip-hook" />
            <circle cx="0" cy="0" r="6.5" className="tc-clip-ring" />
          </g>
        </svg>

        <div ref={rigRef} className="tc-rig" role="group" aria-roledescription="trading card" aria-label={t('cardAria')}>
          <div ref={tiltRef} className="tc-tilt">
            <div className="tc-flipper">
              <div className="tc-slab tc-slab-front" aria-hidden={flipped || undefined}>
                <span className="tc-hole" aria-hidden="true" />
                <div className="tc-label">
                  <div className="tc-label-main">
                    <b className="tc-label-co">SSG</b>
                    <span className="tc-label-name">{t('slabName')}</span>
                    <span>{localDigits(t('slabLine'), lang)}</span>
                    <span>{localDigits(t('slabType'), lang)}</span>
                  </div>
                  <div className="tc-label-grade">
                    <span>{t('grade')}</span>
                    <b>{localDigits(10, lang)}</b>
                  </div>
                  {fest && (
                    <span className={`tc-sticker tc-sticker-${active.id}`}>
                      {localDigits(t('print', { name: fest.name }), lang)}
                    </span>
                  )}
                </div>
                <div className="tc-well">
                  <Front t={t} lang={lang} />
                </div>
                <span className="tc-slab-shine" aria-hidden="true" />
              </div>
              <div className="tc-slab tc-slab-back" aria-hidden={!flipped || undefined}>
                <span className="tc-hole" aria-hidden="true" />
                <div className="tc-label tc-label-back" aria-hidden="true">
                  <span className="tc-seal">SSG</span>
                  <svg className="tc-barcode" viewBox={`0 0 ${BARCODE.w} 10`} preserveAspectRatio="none">
                    <path d={BARCODE.d} />
                  </svg>
                  <span className="tc-label-cert">
                    {t('cert')} {localDigits('2504 2003 1478', lang)}
                  </span>
                </div>
                <div className="tc-well">
                  <Back t={t} lang={lang} />
                </div>
                <span className="tc-slab-shine" aria-hidden="true" />
              </div>
            </div>
          </div>
          <button
            type="button"
            className="tc-hit"
            aria-label={flipped ? t('flipToFront') : t('flipToBack')}
            onClick={(e) => {
              if (e.detail === 0) flip();
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>
      <div className="tc-caption">
        <p className="tc-hint">
          <span className="tc-hint-pointer">{coarse ? t('hintTouch') : t('hintDrag')}</span>
          <span className="tc-hint-keys">{t('hintKeys')}</span>
        </p>
        {windText && (
          <p className="tc-wind">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="tc-sock">
              <path d="M3 4v17" />
              <path d="M3 5l16 2.5v5L3 14z" />
              <path d="M8 5.8v7.4M13 6.6v5.8" />
            </svg>
            {windText}
          </p>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
