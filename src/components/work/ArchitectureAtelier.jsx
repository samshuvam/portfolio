import { useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon, CpuIcon, SparkleIcon, SlidersHorizontalIcon } from '@phosphor-icons/react';
import { sound } from '../../lib/sound';
import { reducedMotion } from '../../lib/motion';
import { localDigits } from '../../i18n';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';
import './atelier.css';

// CHURN-inspired Chromatic Color-World Showcase, twisted into an interactive
// live AI & 4D World-Model Architecture Configurator. Every flagship system
// owns its own studio color world, giant parallax watermark, orbiting depth
// artifacts, liquid-wave world wipe, and right-hand simulation steering deck.

const WORLDS = [
  {
    id: 'world-action',
    projectId: 'autonomous-delivery',
    index: '01',
    eyebrow: '01 — 2027 MPHIL PROPOSAL · EMBODIED AI',
    name: '4D World-Action',
    punch: 'PREDICT. VERIFY. STEER IN 4D.',
    watermark: 'WORLD',
    desc: 'Spatiotemporal 4D world-action modeling paired with multimodal VLM failure diagnosis for unstructured Nepal terrain rovers and low-altitude eVTOL corridors.',
    chips: ['4D TRAJECTORY', 'VLM FAILURE CHECK', 'NEPAL TERRAIN'],
    bgA: '#082028',
    bgB: '#124958',
    accent: '#74f0ff',
    accentInk: '#052229',
    tint: 'rgba(116, 240, 255, 0.12)',
    orbit: ['< 250 ms', '4D (x,y,z,t)', 'YOLOv8 + VLM', 'Edge Rover'],
    baseMetrics: { latency: 168, retention: 95.4, efficiency: 3.1, risk: 0.4 },
    shape: 'world4d',
  },
  {
    id: 'bio-memory',
    projectId: 'bio-memory',
    index: '02',
    eyebrow: '02 — ACCEPTED AT IEEE ICAII 2026',
    name: 'Sentrix Bio-Memory',
    punch: 'REMEMBERS LIKE A HUMAN. FORGETS ON PURPOSE.',
    watermark: 'MEMORY',
    desc: 'Self-evolving cognitive architecture unifying Ebbinghaus forgetting curves, retrieval-induced reinforcement, knowledge graphs, and sleep-phase LoRA consolidation on one GPU.',
    chips: ['EBBINGHAUS DECAY', 'SLEEP-PHASE LORA', '94.2% RETENTION'],
    bgA: '#3e0c1a',
    bgB: '#731b31',
    accent: '#ffb8c8',
    accentInk: '#360916',
    tint: 'rgba(255, 184, 200, 0.13)',
    orbit: ['R(t)=e^(-t/S)', 'Sleep LoRA', 'Zero Retrain', '94.2% Keep'],
    baseMetrics: { latency: 112, retention: 94.2, efficiency: 2.8, risk: 0.6 },
    shape: 'cortex',
  },
  {
    id: 'maxtok',
    projectId: 'segmented-generation',
    index: '03',
    eyebrow: '03 — 500-QUERY BENCHMARK · LOCAL LLMS',
    name: 'Maxtok DTG-Seg',
    punch: 'LONG VERIFIED DOCS. TINY 4K MODELS.',
    watermark: 'MAXTOK',
    desc: 'Dynamic Template-Guided Segmented Generation with Iterative Full Window Injection and graph-state memory — beating naive RAG by +203% on local Ollama / llama.cpp models.',
    chips: ['+203% VS RAG', '3.4× TOKENS', '4K CONTEXT LOCK'],
    bgA: '#3c2906',
    bgB: '#856013',
    accent: '#ffe394',
    accentInk: '#2e1f03',
    tint: 'rgba(255, 227, 148, 0.14)',
    orbit: ['+203% Uplift', '3.4× Token Eff', 'Full Window', 'Cited Graph'],
    baseMetrics: { latency: 145, retention: 97.1, efficiency: 3.4, risk: 0.3 },
    shape: 'reactor',
  },
  {
    id: 'elser',
    projectId: 'elser',
    index: '04',
    eyebrow: '04 — NOVEL NEURO-SYMBOLIC ENGINE',
    name: 'Elser Symbolic',
    punch: 'MEANING WITHOUT THE TOKEN BLOAT.',
    watermark: 'ELSER',
    desc: 'Ground-up compositional state representation replacing dense subword vectors with deterministic Psifi, Psif, Sif, and Keno primitives — slashing memory footprint by 60%.',
    chips: ['PSIFI · PSIF · SIF', '-60% FOOTPRINT', 'DETERMINISTIC'],
    bgA: '#1d1042',
    bgB: '#462594',
    accent: '#d8c2ff',
    accentInk: '#1b0d3d',
    tint: 'rgba(216, 194, 255, 0.14)',
    orbit: ['Psifi / Psif', 'Sif / Keno', '-60% RAM', 'Zero Drift'],
    baseMetrics: { latency: 64, retention: 99.1, efficiency: 4.2, risk: 0.1 },
    shape: 'lattice',
  },
  {
    id: 'airspace',
    projectId: 'evtol-atc',
    index: '05',
    eyebrow: '05 — ICAAsT 2024 + URBAN AIR MOBILITY',
    name: '4D Airspace ATC',
    punch: 'SKYWAYS THAT THINK AHEAD OF COLLISION.',
    watermark: 'AIRSPACE',
    desc: 'AI-native urban air mobility air traffic control reserving 4D space-time corridors around micro-weather, rotor wakes, and emergency drones with 96.4% risk prediction accuracy.',
    chips: ['96.4% XGBOOST', '4D CORRIDORS', 'SUB-250 MS'],
    bgA: '#0b1e3d',
    bgB: '#1d4d8f',
    accent: '#9cd6ff',
    accentInk: '#071933',
    tint: 'rgba(156, 214, 255, 0.14)',
    orbit: ['96.4% Risk ML', 'eVTOL UAM', '+38% Route', 'CAT IIIB Aware'],
    baseMetrics: { latency: 184, retention: 96.4, efficiency: 2.9, risk: 0.2 },
    shape: 'radar',
  },
];

const HW_OPTS = [
  { id: 'edge', label: 'Edge 4GB', latMul: 1.24, effMul: 1.15, speed: 0.85 },
  { id: 'gpu', label: 'Consumer GPU', latMul: 1.0, effMul: 1.0, speed: 1.15 },
  { id: 'cluster', label: 'Cluster', latMul: 0.62, effMul: 0.92, speed: 1.48 },
];
const ENV_OPTS = [
  { id: 'nominal', label: 'Clear Sky', turb: 0.22, riskDelta: 0 },
  { id: 'fog', label: 'Terai Fog', turb: 0.72, riskDelta: 0.3 },
  { id: 'slope', label: 'Nepal Slope', turb: 1.15, riskDelta: 0.5 },
];
const MEM_OPTS = [
  { id: 'stateless', label: 'Stateless', retDelta: -11.4, glow: 0.55 },
  { id: 'decay', label: 'Bio-Decay', retDelta: -1.6, glow: 0.85 },
  { id: 'lora', label: 'Sleep-LoRA', retDelta: +1.2, glow: 1.25 },
];

export default function ArchitectureAtelier({ onSelectProject, lang }) {
  const [worldIdx, setWorldIdx] = useState(0);
  const [wiping, setWiping] = useState(false);
  const [hw, setHw] = useState('gpu');
  const [env, setEnv] = useState('fog');
  const [mem, setMem] = useState('lora');

  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const cfgRef = useRef({ worldIdx: 0, speed: 1.15, turb: 0.72, glow: 1.25 });

  const active = WORLDS[worldIdx] || WORLDS[0];
  const hwObj = HW_OPTS.find((x) => x.id === hw) || HW_OPTS[1];
  const envObj = ENV_OPTS.find((x) => x.id === env) || ENV_OPTS[1];
  const memObj = MEM_OPTS.find((x) => x.id === mem) || MEM_OPTS[2];

  const liveLatency = Math.round(active.baseMetrics.latency * hwObj.latMul);
  const liveRetention = Math.min(99.8, Math.max(72, +(active.baseMetrics.retention + memObj.retDelta).toFixed(1)));
  const liveEff = +(active.baseMetrics.efficiency * hwObj.effMul).toFixed(1);
  const liveRisk = Math.max(0.05, +(active.baseMetrics.risk + envObj.riskDelta - (mem === 'lora' ? 0.25 : 0)).toFixed(2));

  useEffect(() => {
    cfgRef.current = {
      worldIdx,
      speed: hwObj.speed,
      turb: envObj.turb,
      glow: memObj.glow,
      accent: active.accent,
      shape: active.shape,
    };
  }, [worldIdx, hwObj.speed, envObj.turb, memObj.glow, active.accent, active.shape]);

  const switchWorld = (nextIdx) => {
    const idx = ((nextIdx % WORLDS.length) + WORLDS.length) % WORLDS.length;
    if (idx === worldIdx) return;
    sound.whoosh?.(0.32);
    setWiping(true);
    window.setTimeout(() => {
      setWorldIdx(idx);
      window.setTimeout(() => setWiping(false), 380);
    }, 140);
  };

  // Single 60fps 3D-projected parametric centerpiece canvas — pauses completely when offscreen!
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = stageRef.current;
    if (!canvas || !host) return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = reducedMotion();

    let w = 420;
    let h = 420;
    let dpr = 1;
    let visible = false;
    let raf = 0;
    let t = 0;
    let last = 0;

    // Pre-generate 160 deterministic 3D structural points for smooth morphing across worlds
    const N = 140;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const basePts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const th = golden * i;
      return {
        sx: Math.cos(th) * r,
        sy: y,
        sz: Math.sin(th) * r,
        angle: (i / N) * Math.PI * 2,
        ring: i % 5,
        seed: (i * 1.61803) % 1,
      };
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(240, rect.width || 380);
      h = Math.max(240, rect.height || 380);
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
      const cfg = cfgRef.current;
      t += dt * cfg.speed;

      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.08;
      ptr.y += (ptr.ty - ptr.y) * 0.08;

      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rad = Math.min(w, h) * 0.33;

      // Soft studio halo behind centerpiece
      const halo = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad * 1.48);
      halo.addColorStop(0, `${cfg.accent}42`);
      halo.addColorStop(0.55, `${cfg.accent}14`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 1.48, 0, Math.PI * 2);
      ctx.fill();

      const rotY = t * 0.55 + ptr.x * 0.65;
      const rotX = 0.28 + Math.sin(t * 0.35) * 0.12 + ptr.y * 0.45;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      const project = (x, y, z) => {
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const persp = 3.2 / (3.2 - z2 * 0.85);
        return { x: cx + x1 * rad * persp, y: cy + y2 * rad * persp, z: z2, s: persp };
      };

      // Draw orbital trajectory rings specific to the active research world
      ctx.save();
      ctx.lineWidth = 1.15;
      const ringCount = cfg.shape === 'reactor' ? 4 : 3;
      for (let r = 0; r < ringCount; r++) {
        const tilt = r * 0.72 + (cfg.shape === 'world4d' ? t * 0.22 : 0);
        const rr = 0.76 + r * 0.19;
        ctx.strokeStyle = r === 0 ? `${cfg.accent}95` : `${cfg.accent}38`;
        ctx.beginPath();
        for (let k = 0; k <= 48; k++) {
          const a = (k / 48) * Math.PI * 2;
          const wave = Math.sin(a * 3 + t * 2.2 + r) * 0.06 * cfg.turb;
          const px = Math.cos(a) * (rr + wave);
          const py = Math.sin(a) * Math.cos(tilt) * (rr + wave);
          const pz = Math.sin(a) * Math.sin(tilt) * (rr + wave);
          const p = project(px, py, pz);
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Compute 3D projected nodes for the current architectural form
      const projected = new Array(N);
      for (let i = 0; i < N; i++) {
        const b = basePts[i];
        let x = b.sx;
        let y = b.sy;
        let z = b.sz;

        if (cfg.shape === 'world4d') {
          // 4D tesseract-projected spatiotemporal terrain field
          const u = ((i % 12) / 11 - 0.5) * 1.75;
          const v = (Math.floor(i / 12) / 11 - 0.5) * 1.75;
          x = u;
          z = v;
          y = Math.sin(u * 2.6 + t * 1.8) * Math.cos(v * 2.4 - t * 1.3) * (0.28 + 0.18 * cfg.turb) + (i % 7 === 0 ? 0.42 : 0);
        } else if (cfg.shape === 'cortex') {
          // Pulsing bio-memory synaptic sphere with Ebbinghaus breathing shells
          const pulse = 0.85 + 0.18 * Math.sin(t * 2.4 + b.seed * 6.28) * cfg.glow;
          x *= pulse;
          y *= pulse;
          z *= pulse;
        } else if (cfg.shape === 'reactor') {
          // Segmented cylindrical context injection rings
          const seg = b.ring - 2;
          const a = b.angle * 3 + t * (seg % 2 ? 0.5 : -0.4);
          const rr = 0.68 + Math.abs(seg) * 0.12;
          x = Math.cos(a) * rr;
          y = seg * 0.34 + Math.sin(a * 2 + t) * 0.05 * cfg.turb;
          z = Math.sin(a) * rr;
        } else if (cfg.shape === 'lattice') {
          // Crystalline Elser octahedron / diamond symbolic lattice
          const l1 = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
          x = (x / l1) * 1.25;
          y = (y / l1) * 1.25;
          z = (z / l1) * 1.25;
        } else if (cfg.shape === 'radar') {
          // 4D airspace geodesic dome + stacked flight levels
          const fl = (b.ring - 2) * 0.28;
          const rr = 0.92 - Math.abs(fl) * 0.45;
          const a = b.angle * 4 + t * (0.3 + b.ring * 0.08);
          x = Math.cos(a) * rr;
          y = fl;
          z = Math.sin(a) * rr;
        }

        // Micro-turbulence perturbation
        const jitter = cfg.turb * 0.035;
        x += Math.sin(t * 3.1 + i) * jitter;
        y += Math.cos(t * 2.7 + i * 1.3) * jitter;
        projected[i] = project(x, y, z);
      }

      // Draw selective synaptic / structural connections
      ctx.strokeStyle = `${cfg.accent}35`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = 0; i < N; i += 2) {
        const a = projected[i];
        const b = projected[(i + 7) % N];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < rad * 0.62) {
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
      ctx.stroke();

      // Draw luminous particles sorted softly by depth brightness
      for (let i = 0; i < N; i++) {
        const p = projected[i];
        const depth = Math.max(0.2, Math.min(1, (p.z + 1.4) / 2.6));
        const r = (1.3 + depth * 2.5) * (i % 13 === 0 ? 1.55 : 1);
        ctx.fillStyle = i % 13 === 0 ? '#ffffff' : cfg.accent;
        ctx.globalAlpha = Math.min(1, depth * 0.85 * cfg.glow);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Center core beacon
      ctx.strokeStyle = `${cfg.accent}88`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + Math.sin(t * 3) * 2.5, 0, Math.PI * 2);
      ctx.stroke();

      // Atmospheric winter micro-crystals swirling inside the studio when Terai Fog / Nepal Slope is active!
      if (cfg.turb > 0.45) {
        const moteCount = Math.round(cfg.turb * 28);
        ctx.fillStyle = 'rgba(224, 244, 255, 0.52)';
        for (let m = 0; m < moteCount; m++) {
          const mx = ((m * 97.3 + t * (28 + (m % 5) * 9) + ptr.x * 24) % (w + 20)) - 10;
          const my = ((m * 61.7 + t * (16 + (m % 4) * 7) + Math.sin(t * 2 + m) * 10) % (h + 20)) - 10;
          ctx.beginPath();
          ctx.arc(mx, my, 0.9 + (m % 3) * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }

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
      { threshold: 0.05 },
    );
    io.observe(host);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(roRaf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const onMove = (e) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return;
    pointerRef.current.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointerRef.current.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  };
  const onLeave = () => {
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
  };

  return (
    <div
      ref={stageRef}
      className={`atelier ${wiping ? 'is-wiping' : ''}`}
      style={{
        '--at-a': active.bgA,
        '--at-b': active.bgB,
        '--at-accent': active.accent,
        '--at-ink': active.accentInk,
        '--at-tint': active.tint,
      }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {/* Liquid-wave world wipe overlay */}
      <div className="atelier-wipe" aria-hidden="true" />

      {/* Giant low-opacity studio watermark behind the 3D centerpiece */}
      <span className="atelier-watermark" aria-hidden="true" key={active.watermark}>
        {active.watermark}
      </span>

      <div className="atelier-grid">
        {/* LEFT COLUMN: Editorial serif identity + ingredient/spec pills */}
        <div className="atelier-left">
          <p className="atelier-eyebrow">{active.eyebrow}</p>
          <h3 className="atelier-name">{active.name}</h3>
          <p className="atelier-punch">{active.punch}</p>
          <p className="atelier-desc">{active.desc}</p>

          <div className="atelier-chips">
            {active.chips.map((ch) => (
              <span key={ch} className="atelier-chip">
                {ch}
              </span>
            ))}
          </div>

          <div className="atelier-price-row">
            <div className="atelier-metric-big">
              <span>LATENCY</span>
              <b>{localDigits(`${liveLatency} ms`, lang)}</b>
            </div>
            <div className="atelier-metric-big">
              <span>RETENTION</span>
              <b>{localDigits(`${liveRetention}%`, lang)}</b>
            </div>
            <div className="atelier-metric-big">
              <span>EFFICIENCY</span>
              <b>{localDigits(`${liveEff}×`, lang)}</b>
            </div>
          </div>
        </div>

        {/* CENTER COLUMN: 3D Parametric Spatial Artifact + Orbiting Depth Chips */}
        <div className="atelier-center">
          <canvas ref={canvasRef} className="atelier-canvas" aria-label={`Interactive 3D architectural model of ${active.name}`} />
          <div className="atelier-orbit-tags" aria-hidden="true">
            {active.orbit.map((tag, i) => (
              <span key={tag} className={`atelier-orbit-tag is-pos-${i}`}>
                <SparkleIcon size={11} weight="fill" />
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: CHURN-inspired Tonal Configurator twisted into a Live System Steerer */}
        <aside className="atelier-config" aria-label="Live architecture simulator">
          <header className="atelier-config-head">
            <span>
              <SlidersHorizontalIcon size={14} weight="bold" aria-hidden="true" /> STEER ARCHITECTURE
            </span>
            <em>{active.name}</em>
          </header>

          <div className="atelier-ctrl">
            <span className="atelier-ctrl-k">COMPUTE BUDGET</span>
            <div className="atelier-seg">
              {HW_OPTS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={hw === o.id}
                  className={hw === o.id ? 'is-on' : ''}
                  onClick={() => {
                    sound.tick();
                    setHw(o.id);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="atelier-ctrl">
            <span className="atelier-ctrl-k">WORLD CONDITIONS</span>
            <div className="atelier-seg">
              {ENV_OPTS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={env === o.id}
                  className={env === o.id ? 'is-on' : ''}
                  onClick={() => {
                    sound.tick();
                    setEnv(o.id);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="atelier-ctrl">
            <span className="atelier-ctrl-k">MEMORY CONSOLIDATION</span>
            <div className="atelier-seg">
              {MEM_OPTS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={mem === o.id}
                  className={mem === o.id ? 'is-on' : ''}
                  onClick={() => {
                    sound.tick();
                    setMem(o.id);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="atelier-micro">
              <CpuIcon size={12} aria-hidden="true" />
              {mem === 'lora'
                ? 'Sleep-LoRA: high-salience traces consolidate offline with zero catastrophic forgetting.'
                : mem === 'decay'
                  ? 'Bio-Decay: Ebbinghaus curve prunes low-utility chatter automatically.'
                  : 'Stateless: flat vector retrieval — watch retention drop over long horizons.'}
            </p>
          </div>

          <div className="atelier-risk-bar">
            <span>FAILURE RISK INDEX</span>
            <b>{liveRisk}%</b>
            <div className="atelier-risk-track">
              <i style={{ transform: `scaleX(${Math.min(1, liveRisk / 2.2)})` }} />
            </div>
          </div>

          <button
            type="button"
            data-btn-hover=""
            className="atelier-cta mdx-hover-target"
            onClick={() => onSelectProject?.(active.projectId)}
          >
            <MdxCharText text="INSPECT FULL ARCHITECTURE" stepMs={8} />
            <ArrowUpRightIcon size={17} weight="bold" aria-hidden="true" />
          </button>
        </aside>
      </div>

      {/* BOTTOM CHURN-STYLE CIRCULAR WORLD DOCK */}
      <footer className="atelier-dock" role="tablist" aria-label="Switch architecture color world">
        <span className="atelier-dock-count">
          {active.index} / 0{WORLDS.length}
        </span>
        <div className="atelier-dock-orbs">
          {WORLDS.map((wItem, idx) => (
            <button
              key={wItem.id}
              type="button"
              role="tab"
              aria-selected={worldIdx === idx}
              className={`atelier-orb ${worldIdx === idx ? 'is-active' : ''}`}
              style={{ '--orb-a': wItem.bgB, '--orb-c': wItem.accent }}
              onClick={() => switchWorld(idx)}
              title={wItem.name}
            >
              <span>{wItem.index}</span>
            </button>
          ))}
        </div>
        <span className="atelier-dock-hint">SHIFT COLOR-WORLD · LIVE PHYSICS</span>
      </footer>
    </div>
  );
}
