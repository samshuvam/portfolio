import { useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon, LightningIcon, SparkleIcon } from '@phosphor-icons/react';
import { reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { setState } from '../../lib/store';
import { localDigits, useLang } from '../../i18n';
import './worldmodel.css';

// Viktor Oddy / Maison Crumb 6-Stage Continuous Optical-Axis Choreography
// fused with Shuvam Singh's 2027 MPhil 4D World-Action Model Proposal &
// Genie-style live interactive world-event steering — driven by a single
// zero-lag rAF loop with mid-scroll adaptive dark/light contrast inversion.

const STAGES = [
  {
    code: '01',
    eyebrow: 'EGOCENTRIC PERCEPTION · NEPAL TERRAIN',
    title: ['SENSE', 'THE', 'TERRAIN.'],
    body: 'Multi-modal depth rays, slope inclination, and atmospheric density lock onto a single spatial frame — from Janakpur plains to steep Himalayan hills.',
    align: 'left',
    dark: false,
    cta: null,
  },
  {
    code: '02',
    eyebrow: 'ELSER COMPOSITIONAL ENCODING',
    title: ['ENCODE', 'TO', 'SYMBOLS.'],
    body: 'Instead of bloated subword vectors, raw perception collapses into compact Psifi, Psif, Sif, and Keno geometric primitives — cutting memory footprint by 60%.',
    align: 'right',
    dark: false,
    cta: null,
  },
  {
    code: '03',
    eyebrow: 'SENTRIX BIO-MEMORY · IEEE ICAII 2026',
    title: ['CONSOLIDATE', 'THE', 'MEMORY.'],
    body: 'An Ebbinghaus forgetting curve prunes noise while sleep-phase LoRA locks high-salience episodic traces into permanent graph memory without full retraining.',
    align: 'left',
    dark: false,
    cta: null,
  },
  {
    code: '04',
    eyebrow: '4D SPATIOTEMPORAL TRAJECTORY FIELD',
    title: ['IMAGINE', 'IN', 'FOUR D.'],
    body: 'The world model rolls out parallel (x, y, z, t) future trajectories simultaneously — forecasting ground rovers and low-altitude eVTOL corridors before a single motor spins.',
    align: 'right',
    dark: false,
    cta: null,
  },
  {
    code: '05',
    eyebrow: 'MULTIMODAL VLM FAILURE DIAGNOSIS',
    title: ['VERIFY', 'UNDER', 'FAILURE.'],
    body: 'Inside zero-visibility Terai super-fog or sudden corridor intrusion, the vision-language verifier flags traction/corridor drift in <180 ms and bends the 4D trajectory live.',
    align: 'left',
    dark: true, // Dramatic Maison-Crumb Stage 05 Dark Oven Contrast Inversion!
    cta: null,
  },
  {
    code: '06',
    eyebrow: '2027 MPHIL VISION · COMPUTE-EFFICIENT AUTONOMY',
    title: ['MAKE', 'MACHINES', 'THINK', 'AHEAD.'],
    body: 'Zero-drift 4D planning, lifelong bio-memory, and verified local token budgeting — built for real-world constraints, not infinite cloud clusters.',
    align: 'right',
    dark: false,
    cta: { label: 'Inspect 4D Airspace & Rover Work', project: 'evtol-atc' },
  },
];

const STEER_EVENTS = [
  { id: 'nominal', label: 'Nominal 4D', fog: 0, slope: 0, hazard: 0, lora: 0 },
  { id: 'fog', label: '+ Terai Fog', fog: 1, slope: 0, hazard: 0.4, lora: 0 },
  { id: 'slope', label: '+ 28° Nepal Slope', fog: 0.15, slope: 1, hazard: 0.5, lora: 0 },
  { id: 'drone', label: '+ Rogue Drone', fog: 0, slope: 0, hazard: 1, lora: 0 },
  { id: 'lora', label: '+ Sleep-LoRA Pulse', fog: 0, slope: 0, hazard: 0, lora: 1 },
];

const SPEC_CARDS = [
  { k: 'CONFLICT', v: '< 250 ms', sub: '4D trajectory resolution', tilt: '-3.5deg' },
  { k: 'MEMORY', v: '94.2%', sub: 'Ebbinghaus bio-retention', tilt: '2.4deg' },
  { k: 'BENCHMARK', v: '+203%', sub: 'Over naive RAG on 4K LLMs', tilt: '-1.8deg' },
];

const MANIFESTO_WORDS =
  'Data is routinely called the new oil, yet under real hardware constraints it behaves like sludge — until disciplined systems thinking turns it into intelligence that remembers, verifies under failure, and acts in four dimensions.'.split(
    ' ',
  );

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

export default function WorldModelContinuity() {
  const lang = useLang();
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const manifestoRef = useRef(null);
  const wordRefs = useRef([]);

  const [stageIdx, setStageIdx] = useState(0);
  const [steerId, setSteerId] = useState('nominal');

  const progressRef = useRef(0);
  const smoothProgRef = useRef(0);
  const steerRef = useRef(STEER_EVENTS[0]);

  useEffect(() => {
    steerRef.current = STEER_EVENTS.find((s) => s.id === steerId) || STEER_EVENTS[0];
  }, [steerId]);

  const jumpToStage = (idx) => {
    const el = trackRef.current;
    if (!el) return;
    sound.tick();
    const rect = el.getBoundingClientRect();
    const top = window.scrollY + rect.top;
    const span = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = top + ((idx + 0.35) / STAGES.length) * span;
    window.scrollTo({ top: targetY, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  // Single Scrolltide-style rAF loop: reads normalized scroll progress directly
  // without React re-renders per frame; updates stage index ONLY on stage boundary!
  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    if (!track || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = reducedMotion();

    let w = 800;
    let h = 600;
    let dpr = 1;
    let visible = false;
    let raf = 0;
    let clock = 0;
    let last = 0;
    let lastStage = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = Math.max(300, r.width || window.innerWidth);
      h = Math.max(300, r.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      clock += dt;

      // Read scroll progress cleanly
      const rect = track.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight);
      const rawP = clamp01(-rect.top / span);
      progressRef.current = rawP;
      smoothProgRef.current += (rawP - smoothProgRef.current) * (reduce ? 1 : 0.14);
      const p = smoothProgRef.current;

      const sFloat = p * STAGES.length;
      const curStage = Math.min(STAGES.length - 1, Math.floor(sFloat));
      if (curStage !== lastStage) {
        lastStage = curStage;
        setStageIdx(curStage);
      }

      // Compute continuous blend weights across all 6 stages (0..5)
      const st = p * 5;
      const darkFactor = Math.max(0, 1 - Math.abs(st - 4.0) * 2.15); // Crisp peak at Stage 05 (st=4), zero on Stage 06!
      const steer = steerRef.current;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * (w < 768 ? 0.26 : 0.24);

      // Ambient thermal/studio glow locked to center optical axis
      const glowR = R * (1.55 + darkFactor * 0.45);
      const glow = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, glowR);
      if (darkFactor > 0.35) {
        glow.addColorStop(0, `rgba(255, 92, 68, ${(0.34 * darkFactor).toFixed(2)})`);
        glow.addColorStop(0.45, `rgba(56, 218, 255, ${(0.22 * darkFactor).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        glow.addColorStop(0, steer.lora ? 'rgba(240, 178, 58, 0.24)' : 'rgba(42, 114, 176, 0.16)');
        glow.addColorStop(0.6, 'rgba(130, 178, 224, 0.06)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Colors adapt seamlessly between crisp Winter Paper (light) & Thermal Oven/Cockpit (Stage 05 dark)
      const inkRgb = darkFactor > 0.45 ? '236, 245, 255' : '22, 34, 52';
      const accRgb = darkFactor > 0.45 ? '94, 242, 214' : '36, 98, 152';
      const warnRgb = '234, 72, 62';

      // Slope tilt from world-steering event
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(steer.slope * 0.24 * Math.sin(clock * 0.8 + 0.6));

      // ---- CONTINUOUS OPTICAL-AXIS MORPHING ARTIFACT ----
      // Stage 1 (st 0..1): LiDAR Terrain Scan Rings & Sensor Rays
      const w1 = clamp01(1.25 - st);
      if (w1 > 0.01) {
        ctx.strokeStyle = `rgba(${inkRgb}, ${(0.26 * w1).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) {
          const rr = R * (0.28 + i * 0.16 + ((clock * 0.25) % 0.16));
          ctx.beginPath();
          ctx.ellipse(0, i * 6 - 18, rr, rr * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Scanning laser rays converging on optical center
        ctx.strokeStyle = `rgba(${accRgb}, ${(0.55 * w1).toFixed(2)})`;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + clock * 0.4;
          const rOut = R * (1.28 + 0.1 * Math.sin(clock * 2 + i));
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * R * 0.22, Math.sin(a) * R * 0.22);
          ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut * 0.72);
          ctx.stroke();
        }
      }

      // Stage 2 (st 0.6..2.2): Elser Crystalline Symbolic Polyhedron (Psifi/Psif/Sif/Keno)
      const w2 = clamp01(1 - Math.abs(st - 1.0) * 0.95);
      if (w2 > 0.01) {
        const sides = 6;
        const rot = clock * 0.6;
        const verts = Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * Math.PI * 2 + rot;
          return [Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92];
        });
        ctx.strokeStyle = `rgba(${accRgb}, ${(0.75 * w2).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        verts.forEach(([vx, vy], k) => {
          const [nx, ny] = verts[(k + 1) % sides];
          const [ox, oy] = verts[(k + 2) % sides];
          ctx.moveTo(vx, vy);
          ctx.lineTo(nx, ny);
          ctx.moveTo(vx, vy);
          ctx.lineTo(ox, oy);
        });
        ctx.stroke();
        const glyphs = ['Ψ', 'Φ', 'Σ', 'Κ', 'Δ', 'Ω'];
        ctx.font = '700 12px var(--font-mono)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        verts.forEach(([vx, vy], k) => {
          ctx.fillStyle = `rgba(${accRgb}, ${w2.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(vx, vy, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(glyphs[k], vx, vy);
        });
      }

      // Stage 3 (st 1.6..3.2): SENTRIX Bio-Memory Graph & Ebbinghaus Decay Pulses
      const w3 = clamp01(1 - Math.abs(st - 2.0) * 0.95);
      if (w3 > 0.01) {
        const nodes = 18;
        const pts = Array.from({ length: nodes }, (_, i) => {
          const ring = i < 6 ? 0.45 : 0.98;
          const a = (i / (i < 6 ? 6 : 12)) * Math.PI * 2 + clock * (i < 6 ? 0.45 : -0.25);
          const pulse = 1 + 0.08 * Math.sin(clock * 2.5 + i);
          return { x: Math.cos(a) * R * ring * pulse, y: Math.sin(a) * R * ring * pulse, strong: i % 3 === 0 };
        });
        ctx.lineWidth = 1.2;
        for (let i = 0; i < nodes; i++) {
          for (let j = i + 1; j < nodes; j++) {
            const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
            if (d < R * 0.72) {
              const keep = pts[i].strong && pts[j].strong;
              ctx.strokeStyle = keep
                ? `rgba(${steer.lora ? '240,178,58' : accRgb}, ${(0.85 * w3).toFixed(2)})`
                : `rgba(${inkRgb}, ${(0.16 * w3).toFixed(2)})`;
              ctx.beginPath();
              ctx.moveTo(pts[i].x, pts[i].y);
              ctx.lineTo(pts[j].x, pts[j].y);
              ctx.stroke();
            }
          }
        }
        pts.forEach((pt) => {
          ctx.fillStyle = pt.strong ? `rgba(${steer.lora ? '240,178,58' : accRgb}, ${w3.toFixed(2)})` : `rgba(${inkRgb}, ${(0.4 * w3).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.strong ? 5.5 : 3, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Stages 4, 5, 6 (st 2.6..5.0): Continuous 4D Trajectory Field -> VLM Failure Evasion -> Zero-Drift Lock!
      const w456 = clamp01((st - 2.4) * 0.9);
      if (w456 > 0.01) {
        const hazardStrength = Math.max(darkFactor, steer.hazard);
        const curves = 7;
        for (let c = 0; c < curves; c++) {
          const spread = (c - 3) * 0.24;
          const isPrimary = c === 3;
          ctx.beginPath();
          for (let s = 0; s <= 40; s++) {
            const u = s / 40;
            const x = lerp(-R * 1.35, R * 1.35, u);
            const baseArc = Math.sin(u * Math.PI) * spread * R * 0.95;
            // Under Stage 05 VLM verification or rogue-drone steer, bend trajectories dynamically around anomaly!
            const nearCenter = Math.exp(-Math.pow((u - 0.52) * 5.2, 2));
            const evade = nearCenter * hazardStrength * R * (spread >= 0 ? 0.56 : -0.56);
            const settle = clamp01((st - 4.35) * 1.6);
            const y = (baseArc + evade) * (1 - settle * 0.55) + Math.sin(u * 6 + clock * 2.4 + c) * (1 - settle) * 5;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.lineWidth = isPrimary ? 2.8 : 1.15;
          ctx.strokeStyle = isPrimary
            ? `rgba(${darkFactor > 0.45 ? '94,242,214' : accRgb}, ${(0.95 * w456).toFixed(2)})`
            : `rgba(${inkRgb}, ${(0.28 * w456).toFixed(2)})`;
          ctx.stroke();

          // Moving 4D agent capsule along primary & companion paths
          const uAgent = (clock * (0.24 + (c % 3) * 0.05) + c * 0.17) % 1;
          const ax = lerp(-R * 1.35, R * 1.35, uAgent);
          const nearA = Math.exp(-Math.pow((uAgent - 0.52) * 5.2, 2));
          const settleA = clamp01((st - 4.35) * 1.6);
          const ay = (Math.sin(uAgent * Math.PI) * spread * R * 0.95 + nearA * hazardStrength * R * (spread >= 0 ? 0.56 : -0.56)) * (1 - settleA * 0.55);
          ctx.fillStyle = isPrimary ? `rgba(${darkFactor > 0.45 ? '94,242,214' : accRgb}, ${w456.toFixed(2)})` : `rgba(${inkRgb}, ${(0.55 * w456).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(ax, ay, isPrimary ? 5.2 : 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stage 05 Anomaly / VLM Failure Diagnostic Zone (glowing crimson radar ring!)
        if (hazardStrength > 0.12) {
          const pulseR = R * (0.28 + 0.08 * Math.sin(clock * 5));
          ctx.strokeStyle = `rgba(${warnRgb}, ${(0.85 * hazardStrength).toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(R * 0.06, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(${warnRgb}, ${(0.18 * hazardStrength).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(R * 0.06, 0, pulseR, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '700 10px var(--font-mono)';
          ctx.fillStyle = `rgba(${warnRgb}, ${hazardStrength.toFixed(2)})`;
          ctx.textAlign = 'center';
          ctx.fillText('VLM ANOMALY · REROUTED <180ms', R * 0.06, -pulseR - 10);
        }
      }

      // Persistent Optical-Axis Anchor Ring (never leaves center across all 6 stages!)
      ctx.strokeStyle = `rgba(${accRgb}, 0.55)`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, R * (0.18 + 0.02 * Math.sin(clock * 2.2)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(${accRgb}, 0.9)`;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Volumetric fog veil if user activates "+ Terai Fog" world steering event
      if (steer.fog > 0.05) {
        const fg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.9);
        fg.addColorStop(0, `rgba(218, 232, 244, ${(0.18 * steer.fog).toFixed(2)})`);
        fg.addColorStop(1, `rgba(196, 216, 234, ${(0.52 * steer.fog).toFixed(2)})`);
        ctx.fillStyle = fg;
        ctx.fillRect(-w, -h, w * 2, h * 2);
      }

      ctx.restore();

      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !raf) {
          last = 0;
          raf = requestAnimationFrame(draw);
        } else if (!visible && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0.01 },
    );
    io.observe(track);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // Scroll-scrubbed Word-Fill Manifesto (CHURN signature editorial beat!)
  useEffect(() => {
    const el = manifestoRef.current;
    if (!el) return undefined;
    const reduce = reducedMotion();
    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const prog = reduce ? 1 : clamp01((vh * 0.82 - r.top) / (vh * 0.62 + r.height * 0.4));
      const total = wordRefs.current.length;
      const lit = Math.floor(prog * (total + 2));
      for (let i = 0; i < total; i++) {
        const node = wordRefs.current[i];
        if (!node) continue;
        const on = i < lit;
        if (node.dataset.lit !== (on ? '1' : '0')) {
          node.dataset.lit = on ? '1' : '0';
          node.classList.toggle('is-lit', on);
        }
      }
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const current = STAGES[stageIdx] || STAGES[0];
  const isDarkStage = current.dark;
  const isFinalStage = stageIdx === STAGES.length - 1;

  return (
    <section id="world-model" className="wm-root" aria-labelledby="wm-heading">
      {/* Pinned 6-Stage Continuous Scroll Track */}
      <div ref={trackRef} className="wm-track">
        <div className={`wm-stage ${isDarkStage ? 'is-dark' : 'is-light'}`}>
          {/* Persistent Top Chrome that adaptively inverts on Stage 05 */}
          <header className="wm-chrome">
            <span className="wm-brand">SUV-1478 · 4D WORLD-ACTION MODEL</span>
            <span className="wm-status">
              <LightningIcon size={13} weight="fill" aria-hidden="true" />
              {isDarkStage ? 'STAGE 05 · VLM FAILURE OVERRIDE ACTIVE' : `CONTINUOUS SCROLL · STAGE ${current.code} / 06`}
            </span>
          </header>

          {/* Center Anchor-Locked Canvas */}
          <canvas ref={canvasRef} className="wm-canvas" aria-hidden="true" />

          {/* Active Stage Editorial Typography */}
          <div className={`wm-overlay is-${current.align}`} key={current.code}>
            <p className="wm-eyebrow">{current.eyebrow}</p>
            <h2 id="wm-heading" className="wm-headline">
              {current.title.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h2>
            <p className="wm-body">{current.body}</p>
            {current.cta && (
              <button
                type="button"
                className="wm-cta"
                onClick={() => {
                  sound.click();
                  setState({ project: current.cta.project });
                }}
              >
                <span>{current.cta.label}</span>
                <ArrowUpRightIcon size={16} weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Maison Crumb Stage 06 Tilted Floating Specification Cards with Red Squiggle Accents */}
          {isFinalStage && (
            <div className="wm-spec-cards" aria-label="Verified benchmark specifications">
              {SPEC_CARDS.map((card, i) => (
                <article key={card.k} className={`wm-spec-card is-c-${i}`} style={{ '--tilt': card.tilt }}>
                  <span className="wm-spec-k">{card.k}</span>
                  <svg className="wm-squiggle" viewBox="0 0 88 12" aria-hidden="true">
                    <path d="M2 8 Q 14 2, 26 8 T 52 7 T 86 6" fill="none" stroke="#c8322b" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  <b>{localDigits(card.v, lang)}</b>
                  <p>{card.sub}</p>
                </article>
              ))}
            </div>
          )}

          {/* Right-Edge 01..06 Vertical Progress Rail */}
          <nav className="wm-rail" aria-label="4D World Model Stages">
            {STAGES.map((s, idx) => (
              <button
                key={s.code}
                type="button"
                className={`wm-rail-dot ${stageIdx === idx ? 'is-active' : ''}`}
                onClick={() => jumpToStage(idx)}
                aria-current={stageIdx === idx ? 'step' : undefined}
              >
                <span>{s.code}</span>
                <i />
              </button>
            ))}
          </nav>

          {/* Bottom Bar: Giant Serif Stage Counter + Genie-Style Live World Steering Bar */}
          <footer className="wm-footer">
            <span className="wm-counter" aria-hidden="true">
              {current.code}
            </span>

            <div className="wm-steer" role="group" aria-label="Steer live world-model events">
              <span className="wm-steer-label">
                <SparkleIcon size={12} weight="fill" aria-hidden="true" /> STEER WORLD:
              </span>
              {STEER_EVENTS.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  aria-pressed={steerId === ev.id}
                  className={`wm-steer-btn ${steerId === ev.id ? 'is-on' : ''}`}
                  onClick={() => {
                    sound.tick();
                    setSteerId(ev.id);
                  }}
                >
                  {ev.label}
                </button>
              ))}
            </div>
          </footer>
        </div>
      </div>

      {/* CHURN-Inspired Scroll-Scrubbed Word-Fill Research Manifesto */}
      <div className="wm-manifesto-wrap">
        <div className="wrap wm-manifesto-grid" ref={manifestoRef}>
          <p className="wm-manifesto-text">
            {MANIFESTO_WORDS.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                ref={(el) => (wordRefs.current[idx] = el)}
                className="wm-mword"
              >
                {word}{' '}
              </span>
            ))}
          </p>
          <aside className="wm-manifesto-side">
            <p className="t-label">2027 RESEARCH THESIS · SHUVAM SINGH</p>
            <p>
              Built out of real constraint in Nepal — from 4,096-token local models to hilly autonomous rovers and 4D urban airspace. Currently preparing 2027 MPhil / Master’s research applications across Australia, Europe (DEAI), and East Asia.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
