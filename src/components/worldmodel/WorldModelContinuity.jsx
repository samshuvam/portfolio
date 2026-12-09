import { useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon, LightningIcon, SparkleIcon } from '@phosphor-icons/react';
import { reducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { setState } from '../../lib/store';
import { localDigits, useLang } from '../../i18n';
import { FrozenStatement } from '../fx/WinterAtmosphere';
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
  const ptrRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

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

    // 144 deterministic 3D vertices that continuously morph in 3D space across all 6 stages!
    const N = 144;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const seeds = Array.from({ length: N }, (_, i) => {
      const gx = ((i % 12) / 11 - 0.5) * 2.2;
      const gz = (Math.floor(i / 12) / 11 - 0.5) * 2.2;
      const sy = 1 - (i / (N - 1)) * 2;
      const sr = Math.sqrt(Math.max(0, 1 - sy * sy));
      const th = golden * i;
      const sx = Math.cos(th) * sr;
      const sz = Math.sin(th) * sr;
      const l1 = Math.abs(sx) + Math.abs(sy) + Math.abs(sz) || 1;
      const curveIdx = i % 6;
      const curveU = Math.floor(i / 6) / 23;
      return {
        gx,
        gz,
        sx,
        sy,
        sz,
        lx: (sx / l1) * 1.32,
        ly: (sy / l1) * 1.32,
        lz: (sz / l1) * 1.32,
        curveIdx,
        curveU,
        ringA: (i / N) * Math.PI * 2,
        strong: i % 5 === 0,
        ph: (i * 1.6180339) % (Math.PI * 2),
      };
    });
    const proj = new Array(N);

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
    let roRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(roRaf);
      roRaf = requestAnimationFrame(resize);
    });
    ro.observe(canvas);

    const draw = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      clock += dt;

      const ptr = ptrRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.08;
      ptr.y += (ptr.ty - ptr.y) * 0.08;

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

      const st = p * 5; // Continuous 0..5 across 6 stages
      const darkFactor = Math.max(0, 1 - Math.abs(st - 4.0) * 2.15);
      const steer = steerRef.current;

      // Smooth pairwise morph weights for all 6 3D sculptures (sum = 1!)
      const wRaw = [0, 1, 2, 3, 4, 5].map((k) => Math.max(0, 1 - Math.abs(st - k)));
      const wSum = wRaw.reduce((a, b) => a + b, 0) || 1;
      const mw = wRaw.map((v) => v / wSum);

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = Math.min(w, h) * (w < 768 ? 0.27 : 0.25);

      // Ambient studio / thermal glow locked to center optical axis
      const glowR = R * (1.7 + darkFactor * 0.5);
      const glow = ctx.createRadialGradient(cx, cy, R * 0.06, cx, cy, glowR);
      if (darkFactor > 0.35) {
        glow.addColorStop(0, `rgba(255, 86, 64, ${(0.36 * darkFactor).toFixed(2)})`);
        glow.addColorStop(0.45, `rgba(68, 226, 255, ${(0.24 * darkFactor).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        glow.addColorStop(0, steer.lora ? 'rgba(240, 178, 58, 0.28)' : 'rgba(42, 118, 184, 0.2)');
        glow.addColorStop(0.58, 'rgba(130, 186, 232, 0.08)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      const inkRgb = darkFactor > 0.45 ? '236, 245, 255' : '22, 34, 52';
      const accRgb = darkFactor > 0.45 ? '94, 242, 214' : '32, 96, 152';
      const goldRgb = '238, 174, 52';
      const warnRgb = '234, 72, 62';

      // 3D Camera Rotation (smooth orbital drift + cursor parallax + terrain slope steering!)
      const rotY = clock * 0.38 + st * 0.42 + ptr.x * 0.55;
      const rotX = 0.34 + Math.sin(clock * 0.25) * 0.08 + ptr.y * 0.36 + steer.slope * 0.28;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const project3D = (x, y, z) => {
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const persp = 3.5 / (3.5 - z2 * 0.85);
        return { x: cx + x1 * R * persp, y: cy + y2 * R * persp, z: z2, s: persp };
      };

      const hazardStrength = Math.max(darkFactor, steer.hazard);

      // Compute continuous 3D morphed vertex positions across all 6 stages
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        // Stage 01: 3D Himalayan Terrain Elevation Field
        const t1x = s.gx;
        const t1z = s.gz;
        const ridge = Math.exp(-Math.pow((s.gx - 0.15) * 1.4, 2) - Math.pow((s.gz + 0.1) * 1.4, 2)) * 0.72;
        const t1y = -(Math.sin(s.gx * 2.4 + clock * 0.7) * Math.cos(s.gz * 2.1 - clock * 0.5) * 0.26 + ridge) + 0.28;

        // Stage 02: 3D Elser Crystalline Octahedral Lattice
        const t2x = s.lx * (0.94 + 0.06 * Math.sin(clock * 2 + s.ph));
        const t2y = s.ly * (0.94 + 0.06 * Math.sin(clock * 2 + s.ph));
        const t2z = s.lz * (0.94 + 0.06 * Math.sin(clock * 2 + s.ph));

        // Stage 03: 3D SENTRIX Bio-Memory Breathing Synaptic Sphere
        const pulse = (s.strong ? 1.12 : 0.78) + 0.12 * Math.sin(clock * 2.4 + s.ph);
        const t3x = s.sx * pulse;
        const t3y = s.sy * pulse;
        const t3z = s.sz * pulse;

        // Stage 04: 3D Parallel 4D Spacetime Trajectory Ribbons
        const spread = (s.curveIdx - 2.5) * 0.36;
        const u4 = (s.curveU + clock * 0.09) % 1;
        const t4x = lerp(-1.35, 1.35, u4);
        const t4y = Math.sin(u4 * Math.PI) * spread * 0.9 + Math.cos(u4 * 6 + clock * 1.8 + s.curveIdx) * 0.09;
        const t4z = Math.cos(u4 * Math.PI + s.curveIdx * 0.6) * spread * 0.85;

        // Stage 05: VLM Failure Evasion Vortex (trajectories physically bend around central red anomaly!)
        const nearC = Math.exp(-Math.pow((u4 - 0.5) * 4.6, 2));
        const evadeDir = spread >= 0 ? 1 : -1;
        const t5x = t4x;
        const t5y = t4y + nearC * evadeDir * (0.58 + hazardStrength * 0.25);
        const t5z = t4z + nearC * Math.sin(clock * 3 + s.curveIdx) * 0.35;

        // Stage 06: Zero-Drift Golden-Cyan Orbital Crown
        const crownR = 0.55 + (s.curveIdx % 3) * 0.32;
        const a6 = s.ringA * 2 + clock * (0.35 + (s.curveIdx % 3) * 0.14);
        const tilt6 = (s.curveIdx % 3) * 0.72;
        const t6x = Math.cos(a6) * crownR;
        const t6y = Math.sin(a6) * Math.cos(tilt6) * crownR;
        const t6z = Math.sin(a6) * Math.sin(tilt6) * crownR;

        const mx = t1x * mw[0] + t2x * mw[1] + t3x * mw[2] + t4x * mw[3] + t5x * mw[4] + t6x * mw[5];
        const my = t1y * mw[0] + t2y * mw[1] + t3y * mw[2] + t4y * mw[3] + t5y * mw[4] + t6y * mw[5];
        const mz = t1z * mw[0] + t2z * mw[1] + t3z * mw[2] + t4z * mw[3] + t5z * mw[4] + t6z * mw[5];

        proj[i] = project3D(mx, my, mz);
      }

      // Draw continuous 3D structural wireframe / mesh / synaptic edges
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      if (mw[0] > 0.18) {
        // 3D Terrain Grid Wireframe (Stage 01)
        ctx.strokeStyle = `rgba(${accRgb}, ${(0.42 * mw[0]).toFixed(2)})`;
        for (let r = 0; r < 12; r++) {
          for (let c = 0; c < 11; c++) {
            const a = proj[r * 12 + c];
            const b = proj[r * 12 + c + 1];
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            if (r < 11) {
              const d = proj[(r + 1) * 12 + c];
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(d.x, d.y);
            }
          }
        }
        ctx.stroke();
      }

      // Continuous cross-links between morphed vertices
      ctx.beginPath();
      const linkRgb = steer.lora || mw[5] > 0.45 ? goldRgb : accRgb;
      ctx.strokeStyle = `rgba(${linkRgb}, ${(0.24 + (1 - mw[0]) * 0.24).toFixed(2)})`;
      for (let i = 0; i < N; i++) {
        const a = proj[i];
        const nextIdx = (i + (mw[3] + mw[4] > 0.45 ? 6 : 7)) % N;
        const b = proj[nextIdx];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < R * 0.68) {
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
      ctx.stroke();

      // Draw 3D depth-shaded luminous nodes
      for (let i = 0; i < N; i++) {
        const pt = proj[i];
        const s = seeds[i];
        const depth = clamp01((pt.z + 1.5) / 2.8);
        const rad = (1.6 + depth * 2.8) * (s.strong ? 1.45 : 1);
        ctx.fillStyle = s.strong
          ? `rgba(${steer.lora || mw[5] > 0.5 ? goldRgb : accRgb}, ${(0.45 + depth * 0.52).toFixed(2)})`
          : `rgba(${inkRgb}, ${(0.22 + depth * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stage 02 Elser Symbolic Glyphs orbiting the crystal vertices
      if (mw[1] > 0.08) {
        const glyphs = ['Ψ', 'Φ', 'Σ', 'Κ', 'Δ', 'Ω'];
        const ringVerts = [
          [1.25, 0, 0],
          [-1.25, 0, 0],
          [0, 1.25, 0],
          [0, -1.25, 0],
          [0, 0, 1.25],
          [0, 0, -1.25],
        ];
        ctx.font = '700 12px var(--font-mono)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ringVerts.forEach(([vx, vy, vz], k) => {
          const gp = project3D(vx, vy, vz);
          ctx.fillStyle = `rgba(${accRgb}, ${(mw[1] * 0.92).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(gp.x, gp.y, 13 * Math.min(1.15, gp.s * 0.85), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(glyphs[k], gp.x, gp.y);
        });
      }

      // Stage 05 Anomaly / VLM Failure Diagnostic Radar Core (pure 3D center!)
      if (hazardStrength > 0.14) {
        const pulseR = R * (0.28 + 0.07 * Math.sin(clock * 5.2));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(${warnRgb}, ${(0.88 * hazardStrength).toFixed(2)})`;
        ctx.lineWidth = 1.9;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(${warnRgb}, ${(0.18 * hazardStrength).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 10.5px var(--font-mono)';
        const label = 'VLM ANOMALY · REROUTED <180ms';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = `rgba(14, 6, 10, ${(0.76 * hazardStrength).toFixed(2)})`;
        ctx.beginPath();
        ctx.roundRect(-tw * 0.5 - 10, -pulseR - 25, tw + 20, 20, 999);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 134, 122, ${hazardStrength.toFixed(2)})`;
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -pulseR - 11.5);
        ctx.restore();
      }

      // Persistent Optical-Axis Anchor Reticle (never leaves center across all 6 stages!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = `rgba(${accRgb}, 0.58)`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, R * (0.17 + 0.018 * Math.sin(clock * 2.2)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(${accRgb}, 0.92)`;
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();

      // Volumetric fog veil if user activates "+ Terai Fog" world steering event
      if (steer.fog > 0.05) {
        const fg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.9);
        fg.addColorStop(0, `rgba(218, 234, 248, ${(0.2 * steer.fog).toFixed(2)})`);
        fg.addColorStop(1, `rgba(196, 218, 238, ${(0.56 * steer.fog).toFixed(2)})`);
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
      cancelAnimationFrame(roRaf);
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
        <div
          className={`wm-stage ${isDarkStage ? 'is-dark' : 'is-light'}`}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            ptrRef.current.tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
            ptrRef.current.ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
          }}
          onPointerLeave={() => {
            ptrRef.current.tx = 0;
            ptrRef.current.ty = 0;
          }}
        >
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

      {/* CHURN-Inspired Scroll-Scrubbed Frozen-to-Thawed Research Manifesto */}
      <div className="wm-manifesto-wrap">
        <div className="wrap">
          <FrozenStatement label="2027 RESEARCH THESIS · SCROLL OR HOVER TO THAW FROZEN INK">
            <div className="wm-manifesto-grid" ref={manifestoRef}>
              <p className="wm-manifesto-text">
                {MANIFESTO_WORDS.map((word, idx) => (
                  <span
                    key={`${word}-${idx}`}
                    ref={(el) => (wordRefs.current[idx] = el)}
                    className="wm-mword"
                  >
                    {word}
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
          </FrozenStatement>
        </div>
      </div>
    </section>
  );
}
