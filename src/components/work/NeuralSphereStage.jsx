import { useEffect, useRef, useState } from 'react';
import { ArrowUpRightIcon, PauseIcon, PlayIcon, SparkleIcon } from '@phosphor-icons/react';
import { onScrollVelocity, reducedMotion } from '../../lib/motion';
import { detectPerfTier, optimalDpr } from '../../lib/perf';
import { sound } from '../../lib/sound';
import { localDigits, useLang } from '../../i18n';
import { MdxArrow, MdxCharText } from '../ui/MdxButton';

const MODES = [
  {
    id: 'cortex',
    projectId: 'bio-memory',
    code: '01',
    tag: 'IEEE ICAII 2026',
    label: {
      en: 'Bio-Memory Cortex',
      ne: 'बायो-मेमोरी कर्टेक्स',
      mai: 'बायो-मेमोरी कॉर्टेक्स',
    },
    headline: {
      en: 'Human-grade memory consolidation, built into every recall.',
      ne: 'मानव-स्तरको स्मृति सुदृढीकरण, हरेक सम्झनामा निर्मित।',
      mai: 'मानव-स्तरक स्मृति सुदृढीकरण, हर मोन पाड़बा मे निर्मित।',
    },
    sub: {
      en: '3,000 synaptic particles model Ebbinghaus decay, retrieval reinforcement, and sleep-phase LoRA consolidation.',
      ne: '३,००० सिनाप्टिक कणहरूले एबिङहाउस क्षय, स्मरण सुदृढीकरण र निद्रा-चरण LoRA एकीकरण देखाउँछन्।',
      mai: '३,००० सिनाप्टिक कण एबिंगहाउस क्षय, स्मरण सुदृढीकरण आ नीन-चरण LoRA एकीकरण देखबैत अछि।',
    },
    colorA: [92, 225, 198],
    colorB: [130, 185, 255],
    pins: [
      { id: 'p1', metric: '94.2%', title: 'BIO-RETENTION', sub: 'Sleep-phase LoRA', anchor: [-0.68, 0.42, 0.35] },
      { id: 'p2', metric: '0 RETRAIN', title: 'CONTINUAL', sub: 'Ebbinghaus pruning', anchor: [0.72, 0.28, -0.25] },
      { id: 'p3', metric: '1 GPU', title: 'CONSUMER EDGE', sub: 'Async verification', anchor: [0.18, -0.74, 0.44] },
    ],
  },
  {
    id: 'uam',
    projectId: 'evtol-atc',
    code: '02',
    tag: '4D AUTONOMOUS ATC',
    label: {
      en: '4D Airspace Sphere',
      ne: '४डी हवाई क्षेत्र गोलो',
      mai: '४डी हवाई क्षेत्र गोल',
    },
    headline: {
      en: 'Conflict-free 4D urban corridors, reserved before takeoff.',
      ne: 'द्वन्द्वरहित ४डी शहरी हवाई मार्ग, उडान अघि नै सुरक्षित।',
      mai: 'द्वन्द्वरहित ४डी शहरी हवाई मार्ग, उड़ान सँ पहिने सुरक्षित।',
    },
    sub: {
      en: 'Geodesic altitude shells and orbital flight corridors deconflict thousands of eVTOLs and drones in under 250 ms.',
      ne: 'जियोडेसिक उचाइ तह र कक्षीय उडान मार्गले २५० मिलिसेकेन्ड भित्र हजारौं ड्रोन र eVTOL व्यवस्थापन गर्छन्।',
      mai: 'जियोडेसिक ऊँचाई स्तर आ कक्षीय उड़ान मार्ग २५० मिलिसेकेन्ड मे हजारो ड्रोन आ eVTOL सम्हारैत अछि।',
    },
    colorA: [255, 158, 68],
    colorB: [96, 210, 255],
    pins: [
      { id: 'p1', metric: '< 250 ms', title: '4D DECONFLICT', sub: 'Space-time slots', anchor: [-0.74, 0.35, 0.25] },
      { id: 'p2', metric: '+ 38%', title: 'ROUTE GAIN', sub: 'Micro-weather aware', anchor: [0.68, 0.48, 0.15] },
      { id: 'p3', metric: '0 COLLISION', title: 'VERTIPORT NET', sub: 'Fail-safe corridors', anchor: [-0.15, -0.78, 0.38] },
    ],
  },
  {
    id: 'elser',
    projectId: 'elser',
    code: '03',
    tag: 'NEURO-SYMBOLIC ENGINE',
    label: {
      en: 'Elser Symbolic Lattice',
      ne: 'एल्सर सांकेतिक जालो',
      mai: 'एल्सर सांकेतिक जाल',
    },
    headline: {
      en: 'Compositional symbolic state, beyond token overhead.',
      ne: 'टोकन भारभन्दा बाहिर, रचनात्मक सांकेतिक अवस्था।',
      mai: 'टोकन भार सँ बाहर, रचनात्मक सांकेतिक अवस्था।',
    },
    sub: {
      en: 'Crystalline state-space lattice encoding hierarchy, intent, and affect into compact Psifi, Psif, Sif, and Keno primitives.',
      ne: 'पदानुक्रम, आशय र भावनालाई Psifi, Psif, Sif र Keno एकाइमा समेट्ने क्रिस्टल जालो।',
      mai: 'पदानुक्रम, आशय आ भाव केँ Psifi, Psif, Sif आ Keno इकाई मे समेटनिहार क्रिस्टल जाल।',
    },
    colorA: [186, 135, 255],
    colorB: [92, 235, 190],
    pins: [
      { id: 'p1', metric: '- 60%', title: 'MEMORY FOOTPRINT', sub: 'Symbolic primitives', anchor: [-0.65, 0.52, -0.2] },
      { id: 'p2', metric: '4 UNITS', title: 'PSIFI / PSIF / SIF', sub: 'Bidirectional parse', anchor: [0.74, 0.18, 0.32] },
      { id: 'p3', metric: '100%', title: 'DETERMINISTIC', sub: 'Zero drift state', anchor: [0.08, -0.75, -0.35] },
    ],
  },
  {
    id: 'telemetry',
    projectId: 'segmented-generation',
    code: '04',
    tag: '+203% RAG BENCHMARK',
    label: {
      en: 'Telemetry Wave & Rain',
      ne: 'टेलिमेट्री तरंग र वर्षा',
      mai: 'टेलिमेट्री तरंग आ वर्षा',
    },
    headline: {
      en: 'Full-window context waves with live citation telemetry.',
      ne: 'प्रत्यक्ष प्रमाण टेलिमेट्री सहित पूर्ण-विन्डो सन्दर्भ तरंग।',
      mai: 'प्रत्यक्ष प्रमाण टेलिमेट्री संग पूर्ण-विन्डो सन्दर्भ तरंग।',
    },
    sub: {
      en: 'Topographic relief waves under falling binary, Devanagari, and Tirhuta verification streams for segmented LLM generation.',
      ne: 'द्विआधारी, देवनागरी र तिरहुता प्रमाणीकरण धाराहरू मुनि टोपोग्राफिक तरंगहरू।',
      mai: 'द्विआधारी, देवनागरी आ तिरहुता प्रमाणीकरण धारा तर टोपोग्राफिक तरंग।',
    },
    colorA: [82, 242, 168],
    colorB: [240, 178, 65],
    pins: [
      { id: 'p1', metric: '+ 203%', title: 'VS NAIVE RAG', sub: '500+ query benchmark', anchor: [-0.72, 0.32, 0.2] },
      { id: 'p2', metric: '3.4x', title: 'TOKEN EFFICIENCY', sub: 'Full window injection', anchor: [0.7, 0.36, -0.18] },
      { id: 'p3', metric: 'GRAPH', title: 'STATE MEMORY', sub: 'Cross-segment lock', anchor: [0.0, -0.68, 0.45] },
    ],
  },
];

const PARTICLE_COUNT = detectPerfTier() === 'lite' ? 920 : 1400;
const GLYPHS = ['0', '1', 'क', 'ख', 'ग', 'अ', 'आ', 'SUV', '4D', 'RAG', 'Ψ', 'Φ', 'Δ'];

// Precomputed 8x8 color-alpha palette per mode: zero per-particle string allocations in the 60fps loop!
const MODE_PALETTES = MODES.map(({ colorA: [rA, gA, bA], colorB: [rB, gB, bB] }) =>
  Array.from({ length: 8 }, (_, mIdx) => {
    const m = mIdx / 7;
    const r = Math.round(rA * (1 - m) + rB * m);
    const g = Math.round(gA * (1 - m) + gB * m);
    const b = Math.round(bA * (1 - m) + bB * m);
    return Array.from({ length: 8 }, (__, aIdx) => `rgba(${r},${g},${b},${(0.18 + (aIdx / 7) * 0.78).toFixed(2)})`);
  }),
);

function buildTargets(count) {
  const cortex = new Float32Array(count * 3);
  const uam = new Float32Array(count * 3);
  const elser = new Float32Array(count * 3);
  const telemetry = new Float32Array(count * 3);
  const seeds = new Float32Array(count);

  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    seeds[i] = (i * 0.61803398875) % 1;
    const t = i / count;

    // 1. Bio-Memory Cortex: bi-lobed folded cortical sphere + inner hippocampal ring
    if (i < count * 0.82) {
      const n = i / (count * 0.82);
      const y = 1 - n * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      let x = Math.cos(theta) * rSlice;
      let z = Math.sin(theta) * rSlice;
      // Bi-hemisphere separation + gyri folds
      const hemi = x >= 0 ? 1 : -1;
      const fold = 1 + 0.14 * Math.sin(theta * 7 + y * 9) * Math.cos(z * 6);
      x = (x * 0.88 + hemi * 0.11) * fold;
      const yFold = y * 0.82 * fold;
      const zFold = z * 0.94 * fold;
      cortex[idx] = x;
      cortex[idx + 1] = yFold;
      cortex[idx + 2] = zFold;
    } else {
      // Inner memory consolidation core filaments
      const a = t * Math.PI * 28;
      const rad = 0.28 + 0.18 * Math.sin(a * 3);
      cortex[idx] = Math.cos(a) * rad;
      cortex[idx + 1] = Math.sin(a * 2) * 0.28;
      cortex[idx + 2] = Math.sin(a) * rad;
    }

    // 2. 4D UAM Airspace Sphere: concentric geodesic shells + 3 orbital flight rings
    if (i < count * 0.68) {
      const n = i / (count * 0.68);
      const shell = i % 2 === 0 ? 0.96 : 0.66;
      const y = 1 - n * 2;
      const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      uam[idx] = Math.cos(theta) * rSlice * shell;
      uam[idx + 1] = y * shell;
      uam[idx + 2] = Math.sin(theta) * rSlice * shell;
    } else {
      const ringIdx = i % 3;
      const angle = (i / (count * 0.32)) * Math.PI * 6;
      const rad = 1.08 + ringIdx * 0.08;
      const tilt = (ringIdx - 1) * 0.52;
      const rx = Math.cos(angle) * rad;
      const rz = Math.sin(angle) * rad;
      uam[idx] = rx;
      uam[idx + 1] = rz * Math.sin(tilt);
      uam[idx + 2] = rz * Math.cos(tilt);
    }

    // 3. Elser Symbolic Lattice: nested octahedral / cubic crystal lattice + diagonal struts
    const edgeMode = i % 6;
    if (edgeMode < 4) {
      const gSize = 8;
      const gx = ((i % gSize) / (gSize - 1) - 0.5) * 1.5;
      const gy = ((Math.floor(i / gSize) % gSize) / (gSize - 1) - 0.5) * 1.5;
      const gz = ((Math.floor(i / (gSize * gSize)) % gSize) / (gSize - 1) - 0.5) * 1.5;
      // Project slightly toward octahedron
      const len = Math.hypot(gx, gy, gz) || 1;
      const pull = 0.72 + 0.28 * Math.sin(len * 5);
      elser[idx] = gx * pull;
      elser[idx + 1] = gy * pull;
      elser[idx + 2] = gz * pull;
    } else {
      const a = t * Math.PI * 20;
      const r = 0.92 * Math.cos(a * 2);
      elser[idx] = Math.cos(a) * r;
      elser[idx + 1] = Math.sin(a * 1.5) * 0.85;
      elser[idx + 2] = Math.sin(a) * r;
    }

    // 4. Telemetry Wave & Rain (Reel 00:12-00:13): 3D undulating terrain floor + falling rain columns
    if (i < count * 0.72) {
      const cols = 48;
      const rows = Math.ceil((count * 0.72) / cols);
      const c = i % cols;
      const r = Math.floor(i / cols);
      const wx = (c / (cols - 1) - 0.5) * 2.2;
      const wz = (r / Math.max(1, rows - 1) - 0.5) * 2.0;
      const wy =
        -0.42 +
        0.22 * Math.sin(wx * 3.2) * Math.cos(wz * 3.2) +
        0.1 * Math.cos((wx + wz) * 5.0);
      telemetry[idx] = wx;
      telemetry[idx + 1] = wy;
      telemetry[idx + 2] = wz;
    } else {
      // Vertical telemetry rain streams above the wave
      const colAngle = (i * 1.618) * 14;
      const rx = ((Math.sin(colAngle) * 0.95));
      const rz = ((Math.cos(colAngle * 0.7) * 0.9));
      const ry = ((seeds[i] * 1.7) - 0.65);
      telemetry[idx] = rx;
      telemetry[idx + 1] = ry;
      telemetry[idx + 2] = rz;
    }
  }

  return { cortex, uam, elser, telemetry, seeds };
}

export default function NeuralSphereStage({ onSelectProject }) {
  const [modeIndex, setModeIndex] = useState(0);
  const [autoCycle, setAutoCycle] = useState(true);
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const pinLineRefs = useRef([]);
  const pinDotRefs = useRef([]);
  const pinCardRefs = useRef([]);
  const stateRef = useRef({
    mode: 0,
    rotY: 0.4,
    rotX: -0.18,
    velRotY: 0,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    dragging: false,
    dragLastX: 0,
    dragLastY: 0,
    scrollBoost: 0,
  });

  const lang = useLang();
  const activeMode = MODES[modeIndex];

  useEffect(() => {
    stateRef.current.mode = modeIndex;
  }, [modeIndex]);

  // Auto-cycle formations every 7.5s unless paused or reduced motion
  useEffect(() => {
    if (!autoCycle || reducedMotion()) return undefined;
    const id = window.setInterval(() => {
      if (!stateRef.current.dragging && !stateRef.current.pointerActive) {
        setModeIndex((prev) => (prev + 1) % MODES.length);
      }
    }, 7500);
    return () => window.clearInterval(id);
  }, [autoCycle]);

  // Listen to Lenis scroll velocity to spin and energize the 3D point cloud
  useEffect(() => {
    return onScrollVelocity((s) => {
      stateRef.current.scrollBoost = s.signedIntensity;
    });
  }, []);

  // Main 3D Particle Point-Cloud + Telemetry Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const { cortex, uam, elser, telemetry, seeds } = buildTargets(PARTICLE_COUNT);
    const targetArrays = [cortex, uam, elser, telemetry];
    const current = new Float32Array(cortex);

    let width = 1;
    let height = 1;
    let dpr = 1;
    let visible = true;
    let raf = 0;
    let pinTargets = [
      { x: 140, y: 120 },
      { x: 520, y: 120 },
      { x: 520, y: 260 },
    ];

    const measurePins = () => {
      const stageRect = stage.getBoundingClientRect();
      if (!stageRect.width) return;
      pinTargets = [0, 1, 2].map((k) => {
        const cardEl = pinCardRefs.current[k];
        if (!cardEl) return { x: width * (k === 0 ? 0.2 : 0.8), y: height * (k === 2 ? 0.72 : 0.28) };
        const cardRect = cardEl.getBoundingClientRect();
        if (!cardRect.width) return { x: width * (k === 0 ? 0.2 : 0.8), y: height * (k === 2 ? 0.72 : 0.28) };
        return {
          x: cardRect.left + (k === 0 ? cardRect.width : 0) - stageRect.left,
          y: cardRect.top + cardRect.height * 0.5 - stageRect.top,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = optimalDpr(1.65, 1.35, 1.05);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measurePins();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let time = 0;
    const startLoop = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(render);
    };
    const stopLoop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) startLoop();
        else stopLoop();
      },
      { threshold: 0.01 },
    );
    io.observe(stage);

    const onVis = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVis);

    const project3D = (x, y, z, cosY, sinY, cosX, sinX, scale, cx, cy) => {
      const x1 = x * cosY - z * sinY;
      const z1 = z * cosY + x * sinY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = z1 * cosX + y * sinX;
      const fov = 2.85 / (2.85 + z2);
      return {
        sx: cx + x1 * scale * fov,
        sy: cy - y2 * scale * fov,
        z: z2,
        fov,
      };
    };

    function render() {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(render);

      const st = stateRef.current;
      const reduce = reducedMotion();
      time += reduce ? 0 : 0.016;

      const activeCfg = MODES[st.mode] || MODES[0];
      const target = targetArrays[st.mode] || cortex;

      // Smoothly rotate camera
      if (!st.dragging && !reduce) {
        st.rotY += 0.0042 + st.scrollBoost * 0.018;
        const targetRotX = st.pointerActive ? -st.pointerY * 0.35 : -0.16 + Math.sin(time * 0.5) * 0.06;
        st.rotX += (targetRotX - st.rotX) * 0.06;
      }

      const cosY = Math.cos(st.rotY);
      const sinY = Math.sin(st.rotY);
      const cosX = Math.cos(st.rotX);
      const sinX = Math.sin(st.rotX);

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.52;
      const radiusScale = Math.min(width, height) * 0.35;

      // Subtle core atmospheric glow behind the point cloud
      const [rA, gA, bA] = activeCfg.colorA;
      const [rB, gB, bB] = activeCfg.colorB;
      const grad = ctx.createRadialGradient(cx, cy, radiusScale * 0.06, cx, cy, radiusScale * 1.25);
      grad.addColorStop(0, `rgba(${rA}, ${gA}, ${bA}, 0.16)`);
      grad.addColorStop(0.55, `rgba(${rB}, ${gB}, ${bB}, 0.06)`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Draw orbital reference ellipse
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(sinX * 0.25);
      ctx.strokeStyle = `rgba(${rA}, ${gA}, ${bA}, 0.16)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusScale * 1.12, radiusScale * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const isTelemetry = st.mode === 3;
      const lerpSpeed = reduce ? 0.25 : 0.075;
      const ptrScreenX = cx + st.pointerX * (width * 0.45);
      const ptrScreenY = cy + st.pointerY * (height * 0.45);

      // Update & draw 3,000 particles
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        let tx = target[idx];
        let ty = target[idx + 1];
        let tz = target[idx + 2];

        // Dynamic wave undulation and falling rain in mode 3 (Telemetry)
        if (isTelemetry && !reduce) {
          if (i < PARTICLE_COUNT * 0.72) {
            ty =
              -0.42 +
              0.22 * Math.sin(tx * 3.2 + time * 1.8) * Math.cos(tz * 3.2 + time * 1.3) +
              0.1 * Math.cos((tx + tz) * 5.0 - time * 2.2);
          } else {
            ty = ((seeds[i] * 1.7 - time * (0.45 + (i % 5) * 0.08)) % 1.7);
            if (ty < -0.65) ty += 1.7;
          }
        } else if (!reduce) {
          // Subtle organic breathing pulse for 3D formations
          const pulse = 1 + 0.045 * Math.sin(time * 2.1 + seeds[i] * 12);
          tx *= pulse;
          ty *= pulse;
          tz *= pulse;
        }

        current[idx] += (tx - current[idx]) * lerpSpeed;
        current[idx + 1] += (ty - current[idx + 1]) * lerpSpeed;
        current[idx + 2] += (tz - current[idx + 2]) * lerpSpeed;

        const p = project3D(
          current[idx],
          current[idx + 1],
          current[idx + 2],
          cosY,
          sinY,
          cosX,
          sinX,
          radiusScale,
          cx,
          cy,
        );

        let sx = p.sx;
        let sy = p.sy;

        // Interactive cursor vortex repulsion/swirl
        if (st.pointerActive) {
          const dx = sx - ptrScreenX;
          const dy = sy - ptrScreenY;
          const distSq = dx * dx + dy * dy;
          const maxR = 135;
          if (distSq < maxR * maxR && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / maxR) * 22;
            sx += (dx / dist) * force - (dy / dist) * force * 0.45;
            sy += (dy / dist) * force + (dx / dist) * force * 0.45;
          }
        }

        const depthNorm = Math.max(0, Math.min(1, (1.15 - p.z) / 2.3));
        const alphaNorm = depthNorm * (i % 9 === 0 ? 1 : 0.76);
        const palette = MODE_PALETTES[st.mode] || MODE_PALETTES[0];
        const colorStr = palette[Math.min(7, (seeds[i] * 7.99) | 0)][Math.min(7, (alphaNorm * 7.99) | 0)];

        // Render falling telemetry glyphs on sparse rain particles in mode 3
        if (isTelemetry && i >= PARTICLE_COUNT * 0.72 && i % 16 === 0) {
          ctx.fillStyle = colorStr;
          ctx.font = '600 10px var(--font-mono)';
          ctx.fillText(GLYPHS[i % GLYPHS.length], sx, sy);
        } else {
          const size = (0.9 + depthNorm * 1.9) * (i % 19 === 0 ? 1.55 : 1);
          ctx.fillStyle = colorStr;
          ctx.fillRect(sx - size * 0.5, sy - size * 0.5, size, size);
        }
      }

      // Update SVG leader lines connecting floating HUD telemetry cards to 3D sphere anchors (zero DOM reflow!)
      activeCfg.pins.forEach((pin, k) => {
        const [ax, ay, az] = pin.anchor;
        const proj = project3D(ax, ay, az, cosY, sinY, cosX, sinX, radiusScale, cx, cy);
        const lineEl = pinLineRefs.current[k];
        const dotEl = pinDotRefs.current[k];
        const pt = pinTargets[k];
        if (dotEl) {
          dotEl.setAttribute('cx', proj.sx.toFixed(1));
          dotEl.setAttribute('cy', proj.sy.toFixed(1));
        }
        if (lineEl && pt) {
          lineEl.setAttribute('x1', proj.sx.toFixed(1));
          lineEl.setAttribute('y1', proj.sy.toFixed(1));
          lineEl.setAttribute('x2', pt.x.toFixed(1));
          lineEl.setAttribute('y2', pt.y.toFixed(1));
        }
      });
      };

    startLoop();
    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVis);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const onPointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    const st = stateRef.current;
    st.pointerX = nx;
    st.pointerY = ny;
    st.pointerActive = true;
    if (st.dragging) {
      const dx = e.clientX - st.dragLastX;
      const dy = e.clientY - st.dragLastY;
      st.rotY += dx * 0.008;
      st.rotX = Math.max(-0.85, Math.min(0.85, st.rotX + dy * 0.006));
      st.dragLastX = e.clientX;
      st.dragLastY = e.clientY;
    }
  };

  const onPointerDown = (e) => {
    const st = stateRef.current;
    st.dragging = true;
    st.dragLastX = e.clientX;
    st.dragLastY = e.clientY;
  };

  const onPointerUp = () => {
    stateRef.current.dragging = false;
  };

  const onPointerLeave = () => {
    stateRef.current.pointerActive = false;
    stateRef.current.dragging = false;
  };

  const selectMode = (idx) => {
    sound.click();
    setModeIndex(idx);
  };

  return (
    <div
      ref={stageRef}
      className="wk-neural-stage"
      data-portal-reveal=""
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
    >
      {/* Background crosshair telemetry grid (Reel 00:08-00:09) */}
      <div className="wk-neural-grid" aria-hidden="true" />
      <div className="wk-neural-aura" aria-hidden="true" />

      {/* Top HUD Bar */}
      <div className="wk-neural-top">
        <div className="wk-neural-badge">
          <SparkleIcon size={14} weight="fill" aria-hidden="true" />
          <span>SU-3D NEURAL TELEMETRY</span>
          <span className="wk-neural-sep">/</span>
          <span>{localDigits(activeMode.code, lang)}</span>
        </div>

        <div className="wk-neural-tabs" role="tablist" aria-label="3D Neural Telemetry Modes">
          {MODES.map((m, idx) => {
            const isSelected = idx === modeIndex;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-btn-hover=""
                className={`wk-neural-tab ${isSelected ? 'is-active' : ''}`}
                onClick={() => selectMode(idx)}
              >
                <span className="wk-neural-tab-code">{localDigits(m.code, lang)}</span>
                <MdxCharText text={m.label[lang] || m.label.en} />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="icon-btn wk-neural-play"
          aria-pressed={autoCycle}
          aria-label={autoCycle ? 'Pause formation cycle' : 'Resume formation cycle'}
          title={autoCycle ? 'Pause auto-morph' : 'Resume auto-morph'}
          onClick={() => setAutoCycle((v) => !v)}
        >
          {autoCycle ? <PauseIcon size={15} weight="bold" /> : <PlayIcon size={15} weight="fill" />}
        </button>
      </div>

      {/* Main 3D Canvas + SVG Leader Lines + Floating Telemetry Pins */}
      <div className="wk-neural-viewport">
        <canvas ref={canvasRef} className="wk-neural-canvas" aria-hidden="true" />

        <svg className="wk-neural-leaders" aria-hidden="true">
          {activeMode.pins.map((pin, k) => (
            <g key={pin.id}>
              <line
                ref={(el) => {
                  pinLineRefs.current[k] = el;
                }}
                className="wk-neural-line"
              />
              <circle
                ref={(el) => {
                  pinDotRefs.current[k] = el;
                }}
                r="4.5"
                className="wk-neural-dot"
              />
            </g>
          ))}
        </svg>

        <div className="wk-neural-pins">
          {activeMode.pins.map((pin, k) => (
            <div
              key={pin.id}
              ref={(el) => {
                pinCardRefs.current[k] = el;
              }}
              className={`wk-neural-pin wk-neural-pin--${k}`}
            >
              <span className="wk-neural-pin-metric">{localDigits(pin.metric, lang)}</span>
              <span className="wk-neural-pin-title">{pin.title}</span>
              <span className="wk-neural-pin-sub">{pin.sub}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Caption & Case Study Trigger */}
      <div className="wk-neural-foot">
        <div className="wk-neural-copy">
          <p className="wk-neural-tag">{activeMode.tag}</p>
          <h3 className="wk-neural-headline mdx-aura-title">
            {activeMode.headline[lang] || activeMode.headline.en}
          </h3>
          <p className="wk-neural-sub">{activeMode.sub[lang] || activeMode.sub.en}</p>
        </div>

        <div className="wk-neural-cta-wrap">
          <button
            type="button"
            data-btn-hover=""
            className="btn btn-accent mdx-hover-target wk-neural-cta"
            onClick={() => onSelectProject?.(activeMode.projectId)}
          >
            <MdxCharText
              text={
                lang === 'ne'
                  ? 'आर्किटेक्चर खोल्नुहोस्'
                  : lang === 'mai'
                    ? 'आर्किटेक्चर खोलू'
                    : 'Inspect Architecture'
              }
            />
            <MdxArrow size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
