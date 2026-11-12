import { useEffect, useRef, useState } from 'react';
import { AirplaneTakeoffIcon } from '@phosphor-icons/react';
import dict from '../../i18n/ui/lab';
import { localDigits, useLang, useT } from '../../i18n';
import { findEgg } from '../../lib/eggs';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';

// Fly an eVTOL through a city at rooftop height. Hold to climb, let go to
// sink. Fly through the vertiport rings for safe arrivals.

const BEST_KEY = 'ss-fly-best';
const read = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY) || 0);
  } catch {
    return 0;
  }
};
const write = (v) => {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch {
    /* storage blocked */
  }
};

export default function FlyLab() {
  const t = useT(dict);
  const lang = useLang();
  const canvasRef = useRef(null);
  const api = useRef({ start: () => {} });
  const [ui, setUi] = useState({ state: 'ready', score: 0, best: read(), quip: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduce = reducedMotion();
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const g = { state: 'ready', y: 0.5, vy: 0, thrust: false, down: false, t: 0, speed: 0.28, obstacles: [], rings: [], parts: [], score: 0, spawn: 0, skyline: [], shake: 0 };
    let colors = {};
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      const v = (k) => cs.getPropertyValue(k).trim();
      colors = { bg: v('--bg-2'), ink: v('--ink'), ink3: v('--ink-3'), line: v('--line-strong'), surface: v('--surface-2'), accent: v('--accent'), accentFg: v('--accent-fg') };
    };
    readColors();

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const phone = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
      const dpr = Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!g.skyline.length) g.skyline = Array.from({ length: 30 }, (_, i) => ({ x: i / 22, h: 0.15 + Math.random() * 0.28, w: 0.03 + Math.random() * 0.03 }));
      draw();
    };

    const reset = () => {
      Object.assign(g, { state: 'flying', y: 0.45, vy: 0, t: 0, speed: 0.28, obstacles: [], rings: [], parts: [], score: 0, spawn: 0.4, shake: 0 });
      setUi((u) => ({ ...u, state: 'flying', score: 0 }));
      canvas.focus({ preventScroll: true });
      sound.click();
    };
    api.current.start = reset;

    const crash = () => {
      g.state = 'crashed';
      g.shake = reduce ? 0 : 0.35;
      sound.whoosh(0.6);
      const best = Math.max(read(), g.score);
      write(best);
      setUi({ state: 'crashed', score: g.score, best, quip: Math.floor(Math.random() * 3) });
    };

    const spawn = () => {
      const gapY = 0.25 + Math.random() * 0.45;
      const gap = 0.36 - Math.min(0.12, g.t * 0.002);
      g.obstacles.push({ x: 1.05, w: 0.07, top: 0, bottom: gapY - gap / 2, kind: 'cloud' });
      g.obstacles.push({ x: 1.05, w: 0.08, top: gapY + gap / 2, bottom: 1, kind: 'tower' });
      g.rings.push({ x: 1.09, y: gapY, hit: false });
    };

    const step = (dt) => {
      g.shake = Math.max(0, g.shake - dt);
      g.parts.forEach((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      });
      g.parts = g.parts.filter((p) => p.life > 0);
      if (g.state !== 'flying') return;
      g.t += dt;
      g.speed = 0.28 + Math.min(0.22, g.t * 0.004);
      const acc = g.thrust ? -2.4 : g.down ? 2.6 : 1.15;
      g.vy = Math.max(-0.9, Math.min(0.9, g.vy + acc * dt));
      g.y += g.vy * dt;
      if (g.y < 0.04 || g.y > 0.96) return crash();
      g.spawn -= dt;
      if (g.spawn <= 0) {
        spawn();
        g.spawn = 1.7 - Math.min(0.6, g.t * 0.01);
      }
      const px = 0.18;
      const pr = 0.03;
      for (const o of g.obstacles) {
        o.x -= g.speed * dt;
        const inX = px + pr > o.x && px - pr < o.x + o.w;
        const inY = g.y + pr * (W / H) * 0.5 > o.top && g.y - pr * (W / H) * 0.5 < o.bottom;
        if (inX && inY) return crash();
      }
      g.rings.forEach((r) => {
        r.x -= g.speed * dt;
        if (!r.hit && r.x < px) {
          r.hit = true;
          g.score += 1;
          sound.click();
          if (!reduce) for (let i = 0; i < 10; i++) g.parts.push({ x: r.x, y: r.y, vx: -0.1 - Math.random() * 0.2, vy: (Math.random() - 0.5) * 0.5, life: 0.5 + Math.random() * 0.3 });
          setUi((u) => ({ ...u, score: g.score }));
          if (g.score === 10) findEgg('ace');
        }
      });
      g.obstacles = g.obstacles.filter((o) => o.x + o.w > -0.05);
      g.rings = g.rings.filter((r) => r.x > -0.05);
    };

    const drawCraft = (cx, cy, tilt) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.fillStyle = colors.accent;
      ctx.strokeStyle = colors.accentFg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = colors.ink;
      ctx.beginPath();
      ctx.ellipse(7, -2, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const spin = reduce ? 0 : performance.now() / 40;
      [-16, 16].forEach((ax) => {
        ctx.strokeStyle = colors.ink3;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ax * 0.5, -6);
        ctx.lineTo(ax, -12);
        ctx.stroke();
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        const len = 11 * Math.max(0.25, Math.abs(Math.cos(spin + ax)));
        ctx.moveTo(ax - len, -13);
        ctx.lineTo(ax + len, -13);
        ctx.stroke();
      });
      ctx.restore();
    };

    function draw() {
      if (!W || !H) return;
      ctx.save();
      if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 10 * g.shake, (Math.random() - 0.5) * 10 * g.shake);
      ctx.fillStyle = colors.bg;
      ctx.fillRect(-10, -10, W + 20, H + 20);
      // Far skyline, parallax.
      ctx.fillStyle = colors.line;
      ctx.globalAlpha = 0.35;
      g.skyline.forEach((b) => {
        const bx = ((((b.x - g.t * 0.03) % 1.36) + 1.36) % 1.36) - 0.1;
        ctx.fillRect(bx * W, H - b.h * H, b.w * W, b.h * H);
      });
      ctx.globalAlpha = 1;
      g.obstacles.forEach((o) => {
        const ox = o.x * W;
        const ow = o.w * W;
        if (o.kind === 'tower') {
          ctx.fillStyle = colors.surface;
          ctx.strokeStyle = colors.ink3;
          ctx.lineWidth = 1.5;
          ctx.fillRect(ox, o.top * H, ow, (o.bottom - o.top) * H);
          ctx.strokeRect(ox, o.top * H, ow, (o.bottom - o.top) * H);
          ctx.fillStyle = colors.line;
          for (let wy = o.top * H + 10; wy < H - 8; wy += 14) ctx.fillRect(ox + 6, wy, ow - 12, 5);
        } else {
          ctx.fillStyle = colors.line;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.roundRect(ox - 8, 0, ow + 16, o.bottom * H, [0, 0, 24, 24]);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
      g.rings.forEach((r) => {
        ctx.strokeStyle = r.hit ? colors.ink3 : colors.accentFg;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(r.x * W, r.y * H, 7, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.fillStyle = colors.accent;
      g.parts.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life * 1.6);
        ctx.beginPath();
        ctx.arc(p.x * W, p.y * H, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      drawCraft(0.18 * W, g.y * H, g.vy * 0.5);
      ctx.restore();
    }

    const loop = (ts) => {
      const dt = Math.min(0.04, (ts - last) / 1000);
      last = ts;
      step(dt);
      draw();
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
        g.thrust = false;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', run);
    run();

    const press = (on) => {
      if (on && g.state !== 'flying') {
        reset();
        return;
      }
      g.thrust = on;
    };
    const keyDown = (e) => {
      if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) press(true);
      }
      if (['ArrowDown', 'KeyS'].includes(e.code)) {
        e.preventDefault();
        g.down = true;
      }
    };
    const keyUp = (e) => {
      if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) g.thrust = false;
      if (['ArrowDown', 'KeyS'].includes(e.code)) g.down = false;
    };
    const pDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      canvas.focus({ preventScroll: true });
      press(true);
    };
    const pUp = () => {
      g.thrust = false;
    };
    canvas.addEventListener('keydown', keyDown);
    canvas.addEventListener('keyup', keyUp);
    canvas.addEventListener('blur', pUp);
    canvas.addEventListener('pointerdown', pDown);
    window.addEventListener('pointerup', pUp);
    window.addEventListener('pointercancel', pUp);
    const mo = new MutationObserver(readColors);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-season', 'data-palette', 'data-contrast'] });

    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', run);
      canvas.removeEventListener('keydown', keyDown);
      canvas.removeEventListener('keyup', keyUp);
      canvas.removeEventListener('blur', pUp);
      canvas.removeEventListener('pointerdown', pDown);
      window.removeEventListener('pointerup', pUp);
      window.removeEventListener('pointercancel', pUp);
    };
  }, []);

  const d = (n) => localDigits(n, lang);

  return (
    <div className="lab-demo">
      <div className="lab-controls">
        <p className="lab-stats t-mono" aria-live="polite">
          {t('arrivals', { n: d(ui.score) })}
          <span className="text-ink-3"> · {t('best', { n: d(ui.best) })}</span>
        </p>
        <p className="lab-hint">{t('flyHint')}</p>
      </div>
      <div className="fly-wrap">
        <canvas ref={canvasRef} className="lab-canvas fly-canvas" tabIndex={0} aria-label={t('flyAria')} data-lenis-prevent />
        {ui.state !== 'flying' && (
          <div className="fly-overlay">
            <div className="fly-card">
              <p className="fly-title">{ui.state === 'crashed' ? t('crashTitle') : t('readyTitle')}</p>
              <p className="t-small">{ui.state === 'crashed' ? `${t('crashText', { n: d(ui.score) })} ${t(`quip${ui.quip}`)}` : t('readyText')}</p>
              <button type="button" className="btn btn-accent btn-sm" onClick={() => api.current.start()}>
                <AirplaneTakeoffIcon size={16} weight="bold" aria-hidden="true" />
                {ui.state === 'crashed' ? t('again') : t('start')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
