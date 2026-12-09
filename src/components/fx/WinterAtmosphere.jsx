import { useEffect, useRef, useState } from 'react';
import { SnowflakeIcon } from '@phosphor-icons/react';
import { reducedMotion, onScrollVelocity } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { toast } from '../../lib/eggs';
import { useSeason } from '../ThemeSync';
import '../../styles/winter-freeze.css';

// Site-wide Nepal Winter 2083 Living Frost & Velocity-Reactive Snowfall Engine:
// 1. Subtle scroll-velocity-reactive ambient snow + rotating ice crystals below Hero.
// 2. Procedural fractal frost dendrites growing along the 4 viewport corners that
//    physically MELT / WIPE AWAY under the user's cursor warmth and slowly re-freeze!
// 3. Global cursor thermal-thaw spotlight tracker for [data-frost-thaw] statements.
// 4. Live "Deep Freeze" mode toggleable via Nav snowflake button, toast pill, or event.

function drawDendrite(g, x, y, ang, len, depth, rand) {
  if (depth <= 0 || len < 4.5) return;
  const nx = x + Math.cos(ang) * len;
  const ny = y + Math.sin(ang) * len;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(nx, ny);
  g.lineWidth = Math.max(0.55, depth * 0.42);
  g.strokeStyle = `rgba(218, 242, 255, ${(0.12 + depth * 0.1).toFixed(2)})`;
  g.stroke();

  const spread = 0.45 + rand() * 0.24;
  drawDendrite(g, nx, ny, ang - spread, len * (0.58 + rand() * 0.14), depth - 1, rand);
  drawDendrite(g, nx, ny, ang + spread, len * (0.58 + rand() * 0.14), depth - 1, rand);
  if (depth > 2 && rand() > 0.35) {
    drawDendrite(
      g,
      x + (nx - x) * 0.52,
      y + (ny - y) * 0.52,
      ang + (rand() > 0.5 ? 0.68 : -0.68),
      len * 0.52,
      depth - 2,
      rand,
    );
  }
}

export default function WinterAtmosphere() {
  const season = useSeason();
  const isWinterSeason = Boolean(season?.scene?.winter) || season?.id === 'hemanta' || season?.id === 'shishir';
  const [deepFreeze, setDeepFreeze] = useState(false);
  const deepRef = useRef(false);
  const snowRef = useRef(null);
  const cornerRef = useRef(null);

  useEffect(() => {
    deepRef.current = deepFreeze;
    document.documentElement.dataset.freeze = deepFreeze ? 'deep' : '';
    window.dispatchEvent(new CustomEvent('ss-freeze-state', { detail: { deep: deepFreeze } }));
  }, [deepFreeze]);

  useEffect(() => {
    const onToggle = (e) => {
      const want = typeof e?.detail?.deep === 'boolean' ? e.detail.deep : !deepRef.current;
      setDeepFreeze(want);
      if (want) {
        sound.frost?.();
        toast('Sheetlahar Deep Freeze (-02°C)', 'Sweep the frosted screen corners or statements with your cursor to melt the ice.');
      } else {
        sound.defrost?.();
        toast('Thermal Thaw Active', 'Lalitpur winter sun restored across the viewport.');
      }
    };
    window.addEventListener('ss-toggle-freeze', onToggle);
    return () => {
      window.removeEventListener('ss-toggle-freeze', onToggle);
      delete document.documentElement.dataset.freeze;
    };
  }, []);

  // Global cursor thermal-thaw spotlight for any [data-frost-thaw] statement block
  useEffect(() => {
    if (reducedMotion()) return undefined;
    let activeEl = null;

    const onMove = (e) => {
      const target = e.target?.closest?.('[data-frost-thaw]');
      if (activeEl && activeEl !== target) {
        activeEl.style.setProperty('--thaw', '0');
        activeEl = null;
      }
      if (!target) return;
      activeEl = target;
      const r = target.getBoundingClientRect();
      const x = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
      const y = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
      target.style.setProperty('--tx', `${x.toFixed(1)}%`);
      target.style.setProperty('--ty', `${y.toFixed(1)}%`);
      target.style.setProperty('--thaw', '1');
    };
    const onLeave = () => {
      if (activeEl) {
        activeEl.style.setProperty('--thaw', '0');
        activeEl = null;
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // 1. Velocity-reactive ambient winter snowfall across the whole page (below Hero)
  // 2. Interactive wipeable fractal corner frost canvas (melts under cursor warmth!)
  useEffect(() => {
    const active = isWinterSeason || deepFreeze;
    if (!active || reducedMotion()) return undefined;

    const snowCanvas = snowRef.current;
    const cornerCanvas = cornerRef.current;
    if (!snowCanvas || !cornerCanvas) return undefined;

    const sCtx = snowCanvas.getContext('2d');
    const cCtx = cornerCanvas.getContext('2d');
    const frostMaster = document.createElement('canvas');

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    let scrollVel = 0;
    let raf = 0;
    let last = 0;
    let t = 0;
    let dirtyFreeze = 0;
    let lastMouse = { x: -9999, y: -9999, active: false };

    const offScroll = onScrollVelocity((v) => {
      scrollVel = v.signedIntensity;
    });

    const paintFrostMaster = () => {
      frostMaster.width = Math.max(1, Math.round(W * dpr));
      frostMaster.height = Math.max(1, Math.round(H * dpr));
      const g = frostMaster.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);

      const minDim = Math.min(W, H);
      // Soft icy frosted corner halos
      const cornerSpots = [
        [0, 0],
        [W, 0],
        [0, H],
        [W, H],
      ];
      cornerSpots.forEach(([cx, cy]) => {
        const rg = g.createRadialGradient(cx, cy, 4, cx, cy, minDim * 0.28);
        rg.addColorStop(0, 'rgba(205, 236, 255, 0.34)');
        rg.addColorStop(0.5, 'rgba(170, 218, 252, 0.12)');
        rg.addColorStop(1, 'rgba(170, 218, 252, 0)');
        g.fillStyle = rg;
        g.fillRect(cx - minDim * 0.3, cy - minDim * 0.3, minDim * 0.6, minDim * 0.6);
      });

      let seed = 88482083;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const baseLen = Math.min(108, minDim * 0.14);
      const roots = [
        [0, 0, 0.32],
        [0, 0, 0.78],
        [0, 0, 1.24],
        [W, 0, Math.PI - 0.32],
        [W, 0, Math.PI - 0.78],
        [W, 0, Math.PI - 1.24],
        [0, H, -0.32],
        [0, H, -0.78],
        [0, H, -1.24],
        [W, H, -Math.PI + 0.32],
        [W, H, -Math.PI + 0.78],
        [W, H, -Math.PI + 1.24],
      ];
      roots.forEach(([rx, ry, a]) => drawDendrite(g, rx, ry, a, baseLen * (0.72 + rand() * 0.42), 4, rand));
    };

    const seedCornerCanvas = () => {
      cCtx.setTransform(1, 0, 0, 1, 0, 0);
      cCtx.globalCompositeOperation = 'source-over';
      cCtx.clearRect(0, 0, cornerCanvas.width, cornerCanvas.height);
      cCtx.drawImage(frostMaster, 0, 0);
    };

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      snowCanvas.width = Math.max(1, Math.round(W * dpr));
      snowCanvas.height = Math.max(1, Math.round(H * dpr));
      cornerCanvas.width = Math.max(1, Math.round(W * dpr));
      cornerCanvas.height = Math.max(1, Math.round(H * dpr));
      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintFrostMaster();
      seedCornerCanvas();
    };
    resize();

    const maxFlakes = W < 768 ? 55 : 112;
    const flakes = Array.from({ length: maxFlakes }, (_, i) => {
      const near = i % 5 === 0;
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.4) * (near ? 18 : 10),
        vy: near ? 34 + Math.random() * 26 : 16 + Math.random() * 18,
        r: near ? 2.1 + Math.random() * 1.6 : 0.9 + Math.random() * 1.2,
        ph: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.4,
        a: near ? 0.42 + Math.random() * 0.34 : 0.22 + Math.random() * 0.25,
        crystal: near && i % 10 === 0,
      };
    });

    const onPtrMove = (e) => {
      if (e.pointerType === 'touch') return;
      lastMouse = { x: e.clientX, y: e.clientY, active: true };
      // Melt corner frost wherever cursor sweeps near the frosted viewport corners!
      const margin = Math.min(W, H) * 0.32;
      const nearCorner =
        (e.clientX < margin || e.clientX > W - margin) &&
        (e.clientY < margin || e.clientY > H - margin);
      if (nearCorner) {
        cCtx.save();
        cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cCtx.globalCompositeOperation = 'destination-out';
        const rg = cCtx.createRadialGradient(e.clientX, e.clientY, 4, e.clientX, e.clientY, 64);
        rg.addColorStop(0, 'rgba(0,0,0,0.92)');
        rg.addColorStop(0.6, 'rgba(0,0,0,0.45)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        cCtx.fillStyle = rg;
        cCtx.beginPath();
        cCtx.arc(e.clientX, e.clientY, 64, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();
        dirtyFreeze = 1;
      }
    };

    const draw = (now) => {
      raf = 0;
      if (document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      t += dt;

      const isDeep = deepRef.current;
      const inHero = window.scrollY < H * 0.55;
      // Avoid doubling up over Hero SkyCanvas snow unless Deep Freeze is explicitly engaged
      const activeCount = isDeep ? maxFlakes : inHero ? 0 : Math.floor(maxFlakes * 0.44);

      sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sCtx.clearRect(0, 0, W, H);

      // Update corner frost opacity smoothly (richer in Deep Freeze, subtle crystal rim otherwise)
      const targetCornerOp = isDeep ? 0.94 : inHero ? 0.22 : 0.42;
      cornerCanvas.style.opacity = String(targetCornerOp);

      // Gently re-crystallize wiped corner frost over time so winter feels alive
      if (dirtyFreeze > 0 && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) {
        cCtx.save();
        cCtx.setTransform(1, 0, 0, 1, 0, 0);
        cCtx.globalCompositeOperation = 'source-over';
        cCtx.globalAlpha = isDeep ? 0.035 : 0.016;
        cCtx.drawImage(frostMaster, 0, 0);
        cCtx.restore();
      }

      if (activeCount > 0) {
        const isNight = document.documentElement.dataset.theme === 'night';
        const rgb = isNight ? '210, 236, 255' : '120, 174, 218';
        const whiteCore = isNight ? '255, 255, 255' : '240, 249, 255';
        const boostY = -scrollVel * 140;

        for (let i = 0; i < activeCount; i++) {
          const f = flakes[i];
          let wx = f.vx + Math.sin(t * 0.8 + f.ph) * 14;
          let wy = f.vy + boostY * (f.r * 0.4);

          if (lastMouse.active) {
            const dx = f.x - lastMouse.x;
            const dy = f.y - lastMouse.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < 15000 && dSq > 1) {
              const d = Math.sqrt(dSq);
              const k = 1 - d / 122;
              wx += (dx / d) * k * k * 85;
              wy += (dy / d) * k * k * 55;
            }
          }

          f.x += wx * dt;
          f.y += wy * dt;
          f.rot += f.spin * dt;

          if (f.y > H + 10) {
            f.y = -8;
            f.x = Math.random() * W;
          } else if (f.y < -14) {
            f.y = H + 8;
            f.x = Math.random() * W;
          }
          if (f.x > W + 12) f.x = -10;
          else if (f.x < -12) f.x = W + 10;

          const alpha = Math.min(0.9, f.a * (isDeep ? 1.15 : 0.78) * (0.75 + 0.25 * Math.sin(t * 2 + f.ph)));
          if (f.crystal) {
            sCtx.save();
            sCtx.translate(f.x, f.y);
            sCtx.rotate(f.rot);
            sCtx.strokeStyle = `rgba(${rgb},${alpha.toFixed(2)})`;
            sCtx.lineWidth = 0.85;
            const cr = f.r * 1.65;
            sCtx.beginPath();
            for (let s = 0; s < 3; s++) {
              const a = (s * Math.PI) / 3;
              sCtx.moveTo(-Math.cos(a) * cr, -Math.sin(a) * cr);
              sCtx.lineTo(Math.cos(a) * cr, Math.sin(a) * cr);
            }
            sCtx.stroke();
            sCtx.restore();
          } else {
            sCtx.fillStyle = `rgba(${isNight ? whiteCore : rgb},${alpha.toFixed(2)})`;
            sCtx.beginPath();
            sCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            sCtx.fill();
          }
        }
      }

      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (!raf && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(draw);
      }
    };
    const onVis = () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        start();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPtrMove, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    start();

    return () => {
      cancelAnimationFrame(raf);
      offScroll();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPtrMove);
      document.removeEventListener('visibilitychange', onVis);
      frostMaster.width = frostMaster.height = 0;
    };
  }, [isWinterSeason, deepFreeze]);

  if (!isWinterSeason && !deepFreeze) return null;

  return (
    <>
      <canvas ref={snowRef} className="winter-snow-canvas" aria-hidden="true" />
      <canvas ref={cornerRef} className="winter-corner-frost" aria-hidden="true" />
      {deepFreeze && (
        <button
          type="button"
          className="winter-deep-chip"
          onClick={() => window.dispatchEvent(new CustomEvent('ss-toggle-freeze', { detail: { deep: false } }))}
          title="Exit Sheetlahar Deep Freeze mode"
        >
          <SnowflakeIcon size={14} weight="bold" aria-hidden="true" />
          <span>DEEP FREEZE · -02°C · CLICK TO THAW</span>
        </button>
      )}
    </>
  );
}

// Reusable sculpted snow-cap + hanging translucent icicles ornament for frozen statements!
export function FrozenStatement({ label = '02°C LALITPUR FROST · GLIDE CURSOR TO THAW', children, className = '' }) {
  return (
    <div className={`winter-freeze-box ${className}`} data-frost-thaw="">
      {/* Sculpted snowbank crest resting on top border */}
      <div className="winter-snow-cap" aria-hidden="true">
        <svg viewBox="0 0 1000 24" preserveAspectRatio="none">
          <defs>
            <linearGradient id="snow-cap-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
              <stop offset="68%" stopColor="#e4f3ff" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#b5dcf8" stopOpacity="0.72" />
            </linearGradient>
          </defs>
          <path
            d="M0,22 Q40,6 115,10 T250,7 T405,11 T565,5 T730,10 T885,6 Q960,8 1000,22 L1000,24 L0,24 Z"
            fill="url(#snow-cap-grad)"
          />
        </svg>
      </div>

      {/* Translucent crystalline icicles hanging delicately from snow ledge */}
      <div className="winter-icicles" aria-hidden="true">
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none">
          <defs>
            <linearGradient id="icicle-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f2faff" stopOpacity="0.9" />
              <stop offset="52%" stopColor="#9cd6ff" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.08" />
            </linearGradient>
          </defs>
          {[
            [42, 11, 26],
            [62, 7, 15],
            [148, 12, 34],
            [166, 8, 19],
            [292, 10, 28],
            [445, 13, 39],
            [465, 8, 21],
            [610, 10, 30],
            [742, 12, 36],
            [761, 7, 17],
            [884, 11, 31],
            [936, 9, 22],
          ].map(([x, w, h], idx) => (
            <polygon
              key={idx}
              points={`${x},0 ${x + w},0 ${x + w * 0.52},${h}`}
              fill="url(#icicle-grad)"
            />
          ))}
        </svg>
      </div>

      <div className="winter-thaw-halo" aria-hidden="true" />
      <div className="winter-frost-glaze" aria-hidden="true" />

      <span className="winter-freeze-pill">
        <i aria-hidden="true" />
        <span>{label}</span>
      </span>

      {children}
    </div>
  );
}
