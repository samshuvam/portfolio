import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAirliner, createSkyEnvironment } from './airliner';

// Fig. 1 in the hangar: the licensed A350 (SUV-1478, Suvmith Air) standing on
// a drawn turntable. A small departure model (gate to 10,000 ft) drives the
// rig's gear and lights, two procedural Trent XWB fans and the aircraft's
// height above the turntable. The figure can switch to a hairline technical
// drawing, fly to inspect views, and it is lit by the real sun over Lalitpur.
//
// Coordinates follow airliner.js: +X nose, +Y up, +Z starboard, 4 units from
// nose to tail. North is world +X and east is world +Z, so a heading h points
// the nose along (cos h, 0, sin h). The camera sits on the +Z side.
//
//   const scene = createHangarScene({ canvas, dom, onTick, onPhase, ... });
//   scene.setPhase(4); scene.play(); scene.setDrawing(true); scene.setView('engine');
//   scene.dispose();

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const GROUND = -0.44; // wheel contact plane of the rig's landing gear
const DECK_R = 2.62;
const { clamp, lerp, damp } = THREE.MathUtils;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const span = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
const wrapDeg = (d) => ((d % 360) + 360) % 360;
const shortest = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;

export const PHASES = ['gate', 'push', 'taxi', 'lineup', 'takeoff', 'climb', 'ten'];
// Seconds each phase lasts on the turntable (time is compressed).
const DURATIONS = [7, 11, 12, 7, 16, 14, 11];
export const VIEWS = ['nose', 'engine', 'wing', 'tail', 'gear'];
export const LIGHTS = ['beacon', 'strobe', 'nav', 'landing', 'taxi'];

// Inspect views: turntable heading, camera elevation and distance, the point
// the camera looks at and the part the callout's leader line points to, all
// in aircraft coordinates.
const VIEW_DEFS = {
  nose: { heading: 32, el: 9, dist: 2.0, target: [1.66, -0.02, 0], anchor: [1.97, -0.03, 0] },
  engine: { heading: 26, el: 6, dist: 1.6, target: [0.46, -0.2, 0.627], anchor: [0.66, -0.2, 0.627] },
  wing: { heading: 14, el: 42, dist: 3.3, target: [-0.3, -0.02, 1.05], anchor: [-0.78, 0.16, 1.96] },
  tail: { heading: 152, el: 12, dist: 2.35, target: [-1.66, 0.3, 0], anchor: [-1.84, 0.5, 0] },
  gear: { heading: 22, el: 4, dist: 1.75, target: [0.3, -0.27, 0.2], anchor: [0.02, -0.38, 0.42] },
};

// Engine centre in aircraft units (measured from the GLB's nacelles).
const ENGINE = { x: 0.66, y: -0.2, z: 0.627, r: 0.088 };

// ---------------------------------------------------------------------------
// The departure, sampled at (phase index, progress 0..1). Speeds, thrust and
// timings are engineering estimates for a typical A350-900 departure.
function sample(i, p) {
  const s = {
    speed: 0, // knots, negative while being pushed back
    alt: 0, // feet above the runway
    n1: [0, 0], // per engine, percent (engine 1 port, engine 2 starboard)
    pitch: 0, // degrees, nose up
    flaps: '0',
    gear: 1,
    runway: 0,
    lights: { nav: 1, beacon: 0, strobe: 0, landing: 0, taxi: 0 },
  };
  const L = s.lights;
  if (i >= 1) L.beacon = 1;
  switch (i) {
    case 1: {
      s.speed = -3 * smooth(0.04, 0.2, p) * (1 - smooth(0.58, 0.74, p));
      s.n1 = [19.5 * smooth(0.55, 0.92, p), 19.5 * smooth(0.28, 0.66, p)];
      break;
    }
    case 2: {
      const breakaway = 6 * smooth(0, 0.1, p) * (1 - smooth(0.14, 0.3, p));
      s.n1 = [21 + breakaway, 21 + breakaway];
      s.speed = 16 * smooth(0.03, 0.26, p) - 9 * smooth(0.78, 1, p);
      s.flaps = p > 0.42 ? '1+F' : '0';
      L.taxi = 1;
      break;
    }
    case 3: {
      s.n1 = [21, 21];
      s.speed = 7 * (1 - smooth(0, 0.72, p));
      s.flaps = '1+F';
      s.runway = smooth(0, 0.55, p);
      L.taxi = 1;
      L.landing = p > 0.25 ? 1 : 0;
      L.strobe = p > 0.45 ? 1 : 0;
      break;
    }
    case 4: {
      const n = 21 + 67 * smooth(0, 0.14, p);
      s.n1 = [n, n];
      s.runway = 1;
      s.flaps = '1+F';
      s.speed = p < 0.66 ? 162 * Math.pow(span(0.07, 0.66, p), 1.22) : 162 + 13 * span(0.66, 1, p);
      s.pitch = 12.5 * smooth(0.6, 0.74, p);
      s.alt = 650 * Math.pow(span(0.66, 1, p), 1.3);
      s.gear = p > 0.78 ? 0 : 1;
      Object.assign(L, { taxi: p < 0.8 ? 1 : 0, landing: 1, strobe: 1 });
      break;
    }
    case 5: {
      s.alt = 650 + 5350 * smooth(0, 1, p);
      s.speed = 175 + 75 * smooth(0.12, 0.85, p);
      const n = 88 - 6 * smooth(0.24, 0.32, p);
      s.n1 = [n, n];
      s.flaps = p < 0.36 ? '1+F' : p < 0.6 ? '1' : '0';
      s.pitch = 15 - 6 * smooth(0.2, 1, p);
      s.gear = 0;
      Object.assign(L, { landing: 1, strobe: 1 });
      break;
    }
    case 6: {
      s.alt = 6000 + 4000 * smooth(0, 0.72, p);
      s.speed = 250;
      const n = 82 - 3 * p;
      s.n1 = [n, n];
      s.pitch = 9 - 5 * smooth(0.6, 1, p);
      s.gear = 0;
      Object.assign(L, { landing: p < 0.74 ? 1 : 0, strobe: 1 });
      break;
    }
    default:
      break;
  }
  return s;
}

// ---------------------------------------------------------------------------
// Geometry helpers

const GROUND_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Taxiway and runway markings drawn in ink, scrolling under the aircraft to
// show its speed. The threshold bars appear at line-up and slide away.
const GROUND_FRAG = /* glsl */ `
uniform vec3 uInk;
uniform vec3 uTaxi;
uniform float uOffset;
uniform float uRunway;
uniform float uThreshold;
uniform float uFade;
varying vec2 vP;
float band(float d, float w) {
  float aa = fwidth(d) * 1.2;
  return 1.0 - smoothstep(w - aa, w + aa, d);
}
void main() {
  float r = length(vP);
  float fade = (1.0 - smoothstep(1.55, 2.45, r)) * uFade;
  if (fade < 0.002) discard;
  float x = vP.x + uOffset;
  float lat = abs(vP.y);
  float half_ = mix(0.68, 1.34, uRunway);
  float inside = 1.0 - smoothstep(half_ - 0.01, half_, lat);
  float joint = band(abs(fract(x / 0.42 + 0.5) - 0.5) * 0.42, 0.0022) * inside * 0.11;
  float taxiA = (band(lat, 0.011) * 0.9 + band(abs(lat - 0.68), 0.004) * 0.3) * (1.0 - uRunway);
  float dash = step(fract(x / 2.97), 0.6);
  float tx = vP.x - uThreshold;
  float bars = step(-0.9, tx) * step(tx, 0.0) * step(0.12, lat) * step(lat, 1.22) * step(fract((lat - 0.12) / 0.14), 0.6);
  float rwyA = (band(lat, 0.016) * dash * 0.7 + band(abs(lat - 1.3), 0.011) * 0.5 + bars * 0.5 + inside * 0.05) * uRunway;
  float inkA = rwyA + joint;
  float a = clamp(taxiA + inkA, 0.0, 1.0);
  vec3 c = (uTaxi * taxiA + uInk * inkA) / max(taxiA + inkA, 1e-4);
  gl_FragColor = vec4(c, a * fade);
  #include <colorspace_fragment>
}`;

const lineMat = (opacity) =>
  new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity, depthWrite: false, toneMapped: false });

function circlePoints(r, y, n = 128) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU;
    const a1 = ((k + 1) / n) * TAU;
    out.push(Math.cos(a0) * r, y, Math.sin(a0) * r, Math.cos(a1) * r, y, Math.sin(a1) * r);
  }
  return out;
}

function segments(points, material) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  return lines;
}

// A dimension line in the ground plane or vertical: extension lines from the
// two measured points, the dimension line itself and slashed end ticks.
function dimension(a, b, offset, tick = 0.06) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const off = new THREE.Vector3(...offset);
  const A2 = A.clone().add(off);
  const B2 = B.clone().add(off);
  const dir = B2.clone().sub(A2).normalize();
  const ext = off.clone().normalize().multiplyScalar(0.07);
  const pts = [];
  const push = (p, q) => pts.push(p.x, p.y, p.z, q.x, q.y, q.z);
  push(A.clone().add(off.clone().multiplyScalar(0.06)), A2.clone().add(ext));
  push(B.clone().add(off.clone().multiplyScalar(0.06)), B2.clone().add(ext));
  push(A2, B2);
  const slash = dir.clone().add(off.clone().normalize()).normalize().multiplyScalar(tick * 0.5);
  push(A2.clone().sub(slash), A2.clone().add(slash));
  push(B2.clone().sub(slash), B2.clone().add(slash));
  return { points: pts, mid: A2.clone().lerp(B2, 0.5) };
}

function fanGeometry() {
  const parts = [];
  const hub = new THREE.CylinderGeometry(0.024, 0.03, 0.02, 20);
  hub.rotateZ(Math.PI / 2);
  parts.push(hub);
  const cone = new THREE.ConeGeometry(0.024, 0.046, 20);
  cone.rotateZ(-Math.PI / 2);
  cone.translate(0.033, 0, 0);
  parts.push(cone);
  // 22 swept, twisted blades (the Trent XWB fan has 22).
  for (let k = 0; k < 22; k++) {
    const blade = new THREE.BoxGeometry(0.004, 0.064, 0.02, 1, 3, 1);
    const pos = blade.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const twist = 0.55 + (y + 0.032) * 9; // more pitch towards the tip
      const x = pos.getX(v);
      const z = pos.getZ(v);
      pos.setXYZ(v, x * Math.cos(twist) - z * Math.sin(twist), y, x * Math.sin(twist) + z * Math.cos(twist) + (y + 0.032) * 0.12);
    }
    blade.computeVertexNormals();
    blade.translate(0, 0.058, 0);
    blade.rotateX((k / 22) * TAU);
    parts.push(blade);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// CSS colours (hex, rgb(), anything the browser understands) to THREE.Color.
const probe = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
function cssColor(value, fallback) {
  const out = new THREE.Color(fallback);
  if (!probe || !value) return out;
  probe.fillStyle = fallback;
  probe.fillStyle = value.trim();
  const v = probe.fillStyle;
  if (v.startsWith('#')) return out.set(v);
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((n) => parseFloat(n));
    out.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }
  return out;
}

// ---------------------------------------------------------------------------

export function createHangarScene({
  canvas,
  dom = {},
  mobile = false,
  reduced = false,
  isActive = () => false,
  onTick = () => {},
  onPhase = () => {},
  onReady = () => {},
  onError = () => {},
  onTap = () => {},
  onRoll = () => {},
  onLiftoff = () => {},
  onTurn = () => {},
}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    onError(error);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  const sky = createSkyEnvironment(renderer, { size: 64 });
  scene.environment = sky.texture;
  scene.environmentIntensity = 0.85;

  const hemi = new THREE.HemisphereLight(0xeef2ff, 0x8a7f6a, 1.0);
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -3.2;
  key.shadow.camera.right = key.shadow.camera.top = 3.2;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 22;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 3;
  scene.add(hemi, key, key.target);

  // ---- materials whose colours follow the theme -------------------------
  const inkLine = lineMat(0.9);
  const gridMat = lineMat(0.16);
  const gridFaint = lineMat(0.08);
  const tickMat = lineMat(0.4);
  const dimMat = lineMat(0.55);
  const rimMat = lineMat(0.85);
  const deckMat = new THREE.MeshBasicMaterial({ color: 0xece6d9, toneMapped: false });
  const paperMat = new THREE.MeshBasicMaterial({ color: 0xf7f3ea, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.2, transparent: true, depthWrite: false });
  const pointerMat = new THREE.MeshBasicMaterial({ color: 0x2f6b4f, toneMapped: false, side: THREE.DoubleSide });
  const groundUniforms = {
    uInk: { value: new THREE.Color(0x1d2129) },
    uTaxi: { value: new THREE.Color(0xd29a1e) },
    uOffset: { value: 0 },
    uRunway: { value: 0 },
    uThreshold: { value: -0.9 },
    uFade: { value: 1 },
  };
  const groundMat = new THREE.ShaderMaterial({ uniforms: groundUniforms, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, transparent: true, depthWrite: false, toneMapped: false });
  // Silhouette for the drawing mode: the back faces pushed out along their
  // normals by a constant screen width (the "inverted hull" outline).
  const outlineMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uColor: { value: new THREE.Color(0x1d2129) }, uWidth: { value: 0.0022 } },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uWidth * -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const glowTex = glowTexture();
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xfff1d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

  // ---- fixed compass ring (does not turn) --------------------------------
  const compass = new THREE.Group();
  compass.position.y = GROUND - 0.05;
  const ticks = [];
  for (let d = 0; d < 360; d += 5) {
    const a = d * DEG;
    const long = d % 30 === 0;
    const r0 = 2.78;
    const r1 = r0 + (long ? 0.14 : 0.06);
    ticks.push(Math.cos(a) * r0, 0, Math.sin(a) * r0, Math.cos(a) * r1, 0, Math.sin(a) * r1);
  }
  compass.add(segments(ticks, tickMat));
  compass.add(segments(circlePoints(2.78, 0, 160), gridMat));
  scene.add(compass);

  // ---- the turntable (turns with the aircraft) ---------------------------
  const stage = new THREE.Group();
  scene.add(stage);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(DECK_R, DECK_R, 0.05, 128, 1), deckMat);
  deck.position.y = GROUND - 0.027;
  stage.add(deck);
  const shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(DECK_R, 96).rotateX(-Math.PI / 2), shadowMat);
  shadowPlane.position.y = GROUND - 0.001;
  shadowPlane.receiveShadow = true;
  stage.add(shadowPlane);
  const grid = [];
  for (const r of [0.5, 1, 1.5, 2]) grid.push(...circlePoints(r, GROUND, 96));
  stage.add(segments(grid, gridMat));
  const spokes = [];
  for (let d = 0; d < 360; d += 15) {
    const a = d * DEG;
    const r0 = d % 45 === 0 ? 0.25 : 1;
    spokes.push(Math.cos(a) * r0, GROUND, Math.sin(a) * r0, Math.cos(a) * 2.5, GROUND, Math.sin(a) * 2.5);
  }
  stage.add(segments(spokes, gridFaint));
  stage.add(segments([...circlePoints(DECK_R, GROUND, 160), ...circlePoints(DECK_R, GROUND - 0.052, 160)], rimMat));
  // Heading pointer at the nose end of the turntable.
  const pointerShape = new THREE.Shape();
  pointerShape.moveTo(0, -0.07);
  pointerShape.lineTo(0.13, 0);
  pointerShape.lineTo(0, 0.07);
  pointerShape.closePath();
  const pointer = new THREE.Mesh(new THREE.ShapeGeometry(pointerShape).rotateX(-Math.PI / 2), pointerMat);
  pointer.position.set(DECK_R + 0.02, GROUND + 0.001, 0);
  stage.add(pointer);

  const groundStrip = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), groundMat);
  groundStrip.position.y = GROUND + 0.0015;
  groundStrip.renderOrder = 1;
  stage.add(groundStrip);

  // Dimension lines with real Airbus figures (labels are HTML).
  const dims = new THREE.Group();
  const dLen = dimension([2, GROUND, 0], [-2, GROUND, 0], [0, 0, -2.36]);
  const dSpan = dimension([-0.78, GROUND, -2.0], [-0.78, GROUND, 2.0], [-0.5, 0, 0]);
  const dHgt = dimension([-1.91, GROUND, 0], [-1.91, 0.697, 0], [-0.32, 0, 0]);
  dims.add(segments([...dLen.points, ...dSpan.points, ...dHgt.points], dimMat));
  stage.add(dims);
  const dimAnchors = { length: dLen.mid, span: dSpan.mid, height: dHgt.mid };

  // Pool of light from the taxi and landing lights, on the turntable.
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15).rotateX(-Math.PI / 2), poolMat);
  pool.position.set(2.75, GROUND + 0.004, 0);
  pool.renderOrder = 2;
  stage.add(pool);

  // lift (height) > pitch pivot at the main gear > airframe > roll group
  const lift = new THREE.Group();
  stage.add(lift);
  const pivot = new THREE.Group();
  pivot.position.set(0.02, GROUND, 0);
  lift.add(pivot);
  const airframe = new THREE.Group();
  airframe.position.set(-0.02, -GROUND, 0);
  pivot.add(airframe);
  const roller = new THREE.Group();
  airframe.add(roller);

  const airliner = createAirliner({ variant: 'shuvam' });
  roller.add(airliner.group);
  airliner.setGear(1);

  // Fans, one per engine (the GLB nacelles have no moving parts).
  const fanGeo = fanGeometry();
  const fanMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.7, roughness: 0.32 });
  const fans = [-1, 1].map((side) => {
    const fan = new THREE.Mesh(fanGeo, fanMat);
    fan.position.set(ENGINE.x, ENGINE.y, side * ENGINE.z);
    fan.castShadow = false;
    roller.add(fan);
    return fan;
  });

  // ---- the flight lights from the rig ------------------------------------
  // The rig packs ten glow quads in a fixed order; they are driven here one
  // by one so each light can be switched. Wingtip lights move to the GLB's
  // actual wingtips.
  const LIGHT_ORDER = ['port', 'starboard', 'strobeL', 'strobeR', 'tail', 'beaconTop', 'beaconBottom', 'landingL', 'landingR', 'taxi'];
  const glowMesh = airliner.group.getObjectByName('flight-lights');
  const glowAttr = glowMesh?.geometry.attributes;
  const ownLights = !!glowAttr && glowAttr.aAlpha?.count === LIGHT_ORDER.length * 4;
  const baseSize = [];
  if (ownLights) {
    const tips = { port: [-0.77, 0.165, -2.0], starboard: [-0.77, 0.165, 2.0], strobeL: [-0.79, 0.17, -2.01], strobeR: [-0.79, 0.17, 2.01] };
    LIGHT_ORDER.forEach((id, k) => {
      baseSize[k] = glowAttr.aSize.getX(k * 4);
      if (tips[id]) for (let v = 0; v < 4; v++) glowAttr.position.setXYZ(k * 4 + v, ...tips[id]);
    });
    glowAttr.position.needsUpdate = true;
    glowMesh.geometry.computeBoundingSphere();
  }
  function setGlow(id, alpha, scale = 1) {
    const k = LIGHT_ORDER.indexOf(id);
    for (let v = 0; v < 4; v++) {
      glowAttr.aAlpha.setX(k * 4 + v, alpha);
      glowAttr.aSize.setX(k * 4 + v, baseSize[k] * scale);
    }
  }

  // ---- festival decorations (Dashain, Tihar) ------------------------------
  let festive = null;
  let festiveKind = null;
  let aircraftMesh = null;
  const raycaster = new THREE.Raycaster();
  function surfaceHit(origin, dir) {
    if (!aircraftMesh) return null;
    airframe.updateWorldMatrix(true, true);
    const o = airframe.localToWorld(new THREE.Vector3(...origin));
    const d = new THREE.Vector3(...dir).normalize().transformDirection(airframe.matrixWorld);
    raycaster.set(o, d);
    raycaster.far = 4;
    const hit = raycaster.intersectObject(aircraftMesh, true)[0];
    if (!hit) return null;
    return { point: airframe.worldToLocal(hit.point.clone()), normal: hit.face ? hit.face.normal.clone() : new THREE.Vector3(...dir).negate() };
  }

  function buildFestive(kind) {
    if (festive) {
      roller.remove(festive);
      festive.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      festive = null;
    }
    festiveKind = kind;
    if (!kind || !aircraftMesh) return;
    festive = new THREE.Group();
    festive.name = 'festival';
    // A marigold garland (sayapatri) hung around the nose like a necklace.
    const N = 64;
    const flowers = [];
    const ring = 1.43;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU;
      const dy = Math.cos(a);
      const dz = Math.sin(a);
      const x = ring + 0.1 * ((1 - dy) / 2);
      const hit = surfaceHit([x, dy * 0.6, dz * 0.6], [0, -dy, -dz]);
      const r = hit ? Math.hypot(hit.point.y, hit.point.z) + 0.014 : 0.2;
      flowers.push(new THREE.Vector3(x, dy * r, dz * r));
    }
    const bottom = flowers[N / 2];
    for (let k = 1; k <= 6; k++) flowers.push(new THREE.Vector3(bottom.x + k * 0.006, bottom.y - k * 0.024, 0));
    const geo = new THREE.IcosahedronGeometry(0.0135, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, emissive: 0x3a1600, emissiveIntensity: 0.4 });
    const inst = new THREE.InstancedMesh(geo, mat, flowers.length);
    const palette = ['#f59e0b', '#f97316', '#fbbf24', '#ea580c'];
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    flowers.forEach((f, k) => {
      const leaf = k < N && k % 8 === 4;
      const s = leaf ? 0.75 : 0.9 + ((k * 37) % 10) / 40;
      m.compose(f, new THREE.Quaternion().setFromEuler(new THREE.Euler(k, k * 0.7, 0)), new THREE.Vector3(s, leaf ? 0.55 : s, s));
      inst.setMatrixAt(k, m);
      inst.setColorAt(k, col.set(leaf ? '#3f7d3a' : palette[k % palette.length]));
    });
    inst.castShadow = true;
    festive.add(inst);
    if (kind === 'dashain') {
      // Red tika on the forehead of the nose, placed on the actual surface.
      const hit = surfaceHit([2.6, 0.02, 0], [-1, -0.08, 0]);
      if (hit) {
        const tika = new THREE.Mesh(new THREE.CircleGeometry(0.022, 24), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.55, emissive: 0x4a0010, emissiveIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
        tika.scale.set(0.8, 1.25, 1);
        tika.position.copy(hit.point).addScaledVector(hit.normal, 0.002);
        tika.lookAt(hit.point.clone().add(hit.normal));
        festive.add(tika);
      }
    }
    roller.add(festive);
    if (drawing) applyDrawing(true);
  }

  // ---- drawing mode: paper surfaces and hairline edges ---------------------
  let drawing = false;
  const originals = new Map();
  const edgeLines = [];
  function drawables() {
    const list = [];
    airliner.group.traverse((o) => {
      if (o.isMesh && o !== glowMesh) list.push(o);
    });
    fans.forEach((f) => list.push(f));
    return list;
  }
  let shadowBase = 0.2;
  function applyDrawing(on) {
    drawing = on;
    shadowMat.opacity = shadowBase * (on ? 0.45 : 1);
    for (const mesh of drawables()) {
      if (on) {
        if (!originals.has(mesh)) originals.set(mesh, mesh.material);
        mesh.material = paperMat;
        if (!mesh.userData.edges) {
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 24), inkLine);
          edges.raycast = () => {};
          if (mesh.geometry.attributes.normal && !mesh.isInstancedMesh) {
            const hull = new THREE.Mesh(mesh.geometry, outlineMat);
            hull.raycast = () => {};
            hull.userData.sharedGeometry = true;
            edges.add(hull);
          }
          mesh.userData.edges = edges;
          mesh.add(edges);
          edgeLines.push(edges);
        }
        mesh.userData.edges.visible = true;
      } else {
        if (originals.has(mesh)) mesh.material = originals.get(mesh);
        if (mesh.userData.edges) mesh.userData.edges.visible = false;
      }
    }
  }

  airliner.ready
    .then(() => {
      if (disposed) return;
      aircraftMesh = airliner.group.children.find((o) => o.name.startsWith('A350')) || null;
      // Seat each fan just inside its nacelle lip.
      for (const fan of fans) {
        const hit = surfaceHit([1.4, ENGINE.y, fan.position.z], [-1, 0, 0]);
        if (hit && hit.point.x > 0.5 && hit.point.x < 0.75) fan.position.x = hit.point.x + 0.004;
      }
      if (drawing) applyDrawing(true);
      if (festiveKind) buildFestive(festiveKind);
      ready = true;
      onReady();
    })
    .catch((error) => onError(error));

  // ---- state ---------------------------------------------------------------
  let disposed = false;
  let ready = false;
  let phase = 0;
  let progress = 0;
  let playing = false;
  let finished = false;
  let autoplayed = false;
  let night = 0;
  let nightTarget = 0;
  const overrides = { lights: {}, gear: null, engines: null };
  const vis = { h: 0, pitch: 0, gear: 1, n1: [0, 0], runway: 0, dims: 1, hop: 0 };
  let sim = sample(0, 0);
  let offset = 0;
  let threshold = -0.9;
  const fanAngle = [0, 0];
  let liftedOff = false;

  const cam = {
    heading: 302, // turntable heading, degrees
    headingVel: 0,
    autoTurn: !reduced,
    el: mobile ? 24 : 19,
    zoom: 1,
    view: null,
    lastInteract: -1e9,
    target: new THREE.Vector3(0, -0.05, 0),
    pos: new THREE.Vector3(),
    dist: 9,
    elNow: 20,
  };
  let fitDist = 9;
  let width = 1;
  let height = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const vfov = camera.fov * DEG;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    // Fit the turntable's width (compass ring and labels) and the aircraft's
    // height, whichever needs the camera further back.
    const halfW = camera.aspect < 1 ? 2.6 : 3.4;
    const halfH = 1.75;
    fitDist = Math.max(halfW / Math.tan(hfov / 2), halfH / Math.tan(vfov / 2));
    camera.updateProjectionMatrix();
    if (!running) renderOnce();
  }

  // ---- sun, moon and theme -------------------------------------------------
  const sunDir = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
  const azDir = (az, el) => new THREE.Vector3(Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.sin(az * DEG) * Math.cos(el * DEG));
  let sunInfo = { az: 135, el: 45, up: true };
  function setSun({ sunAz, sunEl, moonAz, moonEl, moonLight = 0.5 } = {}) {
    let az = 135;
    let el = 55;
    let up = false;
    if (Number.isFinite(sunEl) && sunEl > -1) {
      az = sunAz;
      el = Math.max(sunEl, 6);
      up = true;
    } else if (Number.isFinite(moonEl) && moonEl > 3) {
      az = moonAz;
      el = Math.max(moonEl, 10);
    }
    sunInfo = { az, el, up, rawEl: up ? sunEl : moonEl, moonLight };
    sunDir.copy(azDir(az, el));
    key.position.copy(sunDir).multiplyScalar(9);
    const golden = up ? 1 - smooth(4, 18, sunEl) : 0;
    key.color.set(up ? 0xffffff : 0xb8c8ff).lerp(new THREE.Color(0xffb27a), golden * 0.7);
    sky.update({ sunDir, sunColor: key.color, sun: up ? 1 : 0.15 });
    scene.environment = sky.texture;
    if (!running) renderOnce();
  }

  const colors = { ink: new THREE.Color(0x1d2129), paper: new THREE.Color(0xf7f3ea), deck: new THREE.Color(0xece6d9), accent: new THREE.Color(0x2f6b4f) };
  function setTheme({ night: isNight, ink, paper, deck: deckColor, accent, taxi } = {}) {
    nightTarget = isNight ? 1 : 0;
    colors.ink.copy(cssColor(ink, isNight ? '#e6e1d5' : '#1d2129'));
    colors.paper.copy(cssColor(paper, isNight ? '#0f1326' : '#f7f3ea'));
    colors.deck.copy(cssColor(deckColor, isNight ? '#151a35' : '#ece6d9'));
    colors.accent.copy(cssColor(accent, isNight ? '#a7d7b8' : '#2f6b4f'));
    for (const m of [inkLine, gridMat, gridFaint, tickMat, dimMat]) m.color.copy(colors.ink);
    outlineMat.uniforms.uColor.value.copy(colors.ink);
    rimMat.color.copy(colors.accent);
    pointerMat.color.copy(colors.accent);
    paperMat.color.copy(colors.paper);
    deckMat.color.copy(colors.deck);
    groundUniforms.uInk.value.copy(colors.ink);
    groundUniforms.uTaxi.value.copy(cssColor(taxi, isNight ? '#e8b64a' : '#c48a12'));
    gridMat.opacity = isNight ? 0.2 : 0.16;
    gridFaint.opacity = isNight ? 0.1 : 0.08;
    shadowBase = isNight ? 0.42 : 0.2;
    shadowMat.opacity = shadowBase * (drawing ? 0.45 : 1);
    if (!running) renderOnce();
  }

  // ---- interaction ---------------------------------------------------------
  const pointers = new Map();
  let pinch = 0;
  let moved = 0;
  let downAt = 0;
  let lastMoveT = 0;
  const clicks = [];
  let rollT = -1;

  const ndc = new THREE.Vector2();
  function hitsAircraft(e) {
    if (!aircraftMesh) return false;
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    raycaster.far = 60;
    return raycaster.intersectObject(aircraftMesh, true).length > 0;
  }

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      moved = 0;
      downAt = performance.now();
      cam.headingVel = 0;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* capture is optional */
    }
  }
  function onMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 24) onTurn();
    const active = isActive();
    if (pointers.size === 2) {
      if (!active) return;
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoomBy(pinch / d);
      pinch = d;
      return;
    }
    cam.heading = wrapDeg(cam.heading - dx * 0.42);
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveT);
    cam.headingVel = lerp(cam.headingVel, (-dx * 0.42 * 1000) / dt, 0.4);
    lastMoveT = now;
    if (e.pointerType === 'mouse' || active) cam.el = clamp(cam.el + dy * 0.22, 1, 72);
    cam.lastInteract = now;
    wake();
  }
  function onUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (e.type === 'pointercancel') {
      cam.headingVel = 0;
      return;
    }
    if (performance.now() - lastMoveT > 90) cam.headingVel = 0;
    if (moved < 7 && performance.now() - downAt < 450) {
      if (hitsAircraft(e)) {
        const now = performance.now();
        clicks.push(now);
        while (clicks.length && now - clicks[0] > 1600) clicks.shift();
        if (clicks.length >= 3) {
          clicks.length = 0;
          if (rollT < 0 && !reduced) rollT = 0;
          onRoll();
        }
      }
      onTap(e.pointerType);
    }
  }
  function onWheel(e) {
    if (!isActive()) return;
    e.preventDefault();
    e.stopPropagation();
    zoomBy(Math.exp(e.deltaY * 0.0012));
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function zoomBy(f) {
    cam.zoom = clamp(cam.zoom * f, 0.42, 1.7);
    cam.lastInteract = performance.now();
    wake();
  }

  // ---- render loop ---------------------------------------------------------
  let running = false;
  let visible = false;
  let last = 0;
  let tickAcc = 0;
  let time = 0;
  const v3 = new THREE.Vector3();
  const tgt = new THREE.Vector3();

  function emit() {
    const s = sim;
    const n1 = (vis.n1[0] + vis.n1[1]) / 2;
    onTick({
      phase,
      progress,
      playing,
      finished,
      speed: s.speed,
      alt: s.alt,
      n1,
      flaps: s.flaps,
      gear: vis.gear > 0.98 ? 'down' : vis.gear < 0.02 ? 'up' : 'moving',
      heading: wrapDeg(Math.round(cam.heading)),
      enginesOn: n1 > 1,
      lights: currentLights(),
    });
  }

  let lightState = { nav: 1, beacon: 0, strobe: 0, landing: 0, taxi: 0 };
  function currentLights() {
    const out = {};
    for (const id of LIGHTS) out[id] = overrides.lights[id] ?? sim.lights[id];
    return out;
  }

  function update(dt) {
    time += dt;
    // advance the departure
    if (playing) {
      progress += dt / DURATIONS[phase];
      if (progress >= 1) {
        if (phase < PHASES.length - 1) {
          phase += 1;
          progress = 0;
          overrides.gear = null;
          overrides.engines = null;
          onPhase(phase, true);
        } else {
          progress = 1;
          playing = false;
          finished = true;
          onPhase(phase, false);
        }
      }
    }
    sim = sample(phase, progress);
    const airborne = sim.alt > 1;
    let gearTarget = overrides.gear ?? sim.gear;
    if (!airborne && vis.h < 0.02) gearTarget = 1;
    vis.gear = gearTarget > vis.gear ? Math.min(gearTarget, vis.gear + dt / 4.5) : Math.max(gearTarget, vis.gear - dt / 5.5);
    airliner.setGear(vis.gear);

    // engines
    for (let k = 0; k < 2; k++) {
      let target = sim.n1[k];
      if (overrides.engines === false) target = 0;
      if (overrides.engines === true && target < 19.5) target = 19.5;
      const rate = target > vis.n1[k] ? 0.9 : 0.45;
      vis.n1[k] = damp(vis.n1[k], target, rate, dt);
      fanAngle[k] += (vis.n1[k] / 100) * 34 * dt;
      fans[k].rotation.x = fanAngle[k];
    }

    // height above the turntable is compressed to fit the frame
    const hTarget = 1.18 * (1 - Math.exp(-sim.alt / 2600));
    vis.h = damp(vis.h, hTarget, 2.2, dt);
    vis.pitch = damp(vis.pitch, sim.pitch, 3.2, dt);
    if (!liftedOff && sim.alt > 5 && phase === 4) {
      liftedOff = true;
      onLiftoff();
    }
    if (sim.alt < 1) liftedOff = false;

    // barrel roll (the "roll" egg): a hop on the ground, a roll in the air
    let roll = 0;
    if (rollT >= 0) {
      rollT += dt / 1.8;
      const e = rollT < 0.5 ? 4 * rollT ** 3 : 1 - (-2 * rollT + 2) ** 3 / 2;
      roll = e * TAU;
      vis.hop = Math.sin(Math.min(rollT, 1) * Math.PI) * (vis.h < 0.3 ? 0.62 : 0.15);
      if (rollT >= 1) {
        rollT = -1;
        vis.hop = 0;
        roll = 0;
      }
    }
    roller.rotation.x = roll;
    lift.position.y = vis.h + vis.hop;
    pivot.rotation.z = vis.pitch * DEG;

    // ground markings scroll with speed
    const k = Math.sign(sim.speed) * 0.03 * Math.pow(Math.abs(sim.speed), 0.82);
    offset = (offset + k * dt) % 2970;
    groundUniforms.uOffset.value = offset;
    vis.runway = damp(vis.runway, sim.runway, 2.5, dt);
    groundUniforms.uRunway.value = vis.runway;
    if (sim.runway < 0.01 && phase < 3) threshold = -0.9;
    else threshold -= k * dt;
    groundUniforms.uThreshold.value = threshold;
    groundUniforms.uFade.value = 1 - smooth(0.05, 0.9, vis.h) * 0.55;

    // lights
    night = damp(night, nightTarget, 3, dt);
    lightState = currentLights();
    const gain = 0.4 + 0.6 * night;
    if (ownLights) {
      setGlow('port', lightState.nav * gain);
      setGlow('starboard', lightState.nav * gain);
      setGlow('tail', lightState.nav * gain * 0.85);
      const sp = time % 1.3;
      const strobe = sp < 0.05 || (sp > 0.16 && sp < 0.21) ? 1 : 0;
      setGlow('strobeL', lightState.strobe * strobe * (0.55 + 0.45 * night));
      setGlow('strobeR', lightState.strobe * strobe * (0.55 + 0.45 * night));
      const beacon = Math.max(0, Math.sin(time * TAU * 0.95)) ** 6;
      setGlow('beaconTop', lightState.beacon * beacon * gain);
      setGlow('beaconBottom', lightState.beacon * Math.max(0, Math.sin(time * TAU * 0.95 + 1.6)) ** 6 * gain);
      setGlow('landingL', lightState.landing * (0.45 + 0.55 * night), 1 + 0.6 * night);
      setGlow('landingR', lightState.landing * (0.45 + 0.55 * night), 1 + 0.6 * night);
      setGlow('taxi', lightState.taxi * (vis.gear > 0.5 ? 1 : 0) * (0.4 + 0.6 * night), 1 + 0.4 * night);
      glowAttr.aAlpha.needsUpdate = true;
      glowAttr.aSize.needsUpdate = true;
    } else {
      airliner.update(time, { night, landing: lightState.landing });
    }
    const beam = Math.max(lightState.taxi * (vis.gear > 0.5 ? 1 : 0), lightState.landing * 0.8);
    poolMat.opacity = beam * (0.08 + 0.5 * night) * (1 - smooth(0.02, 0.35, vis.h));

    // lighting follows theme
    hemi.intensity = lerp(1.05, 0.32, night);
    hemi.color.setRGB(lerp(0.93, 0.5, night), lerp(0.95, 0.56, night), lerp(1.0, 0.86, night));
    key.intensity = lerp(sunInfo.up ? 2.7 : 1.4, sunInfo.up ? 1.2 : 0.55, night);
    scene.environmentIntensity = lerp(0.9, 0.32, night);
    renderer.toneMappingExposure = lerp(1.0, 0.92, night);

    // dimension lines only when parked on the turntable in the overview
    const dimsTarget = !cam.view && vis.h < 0.03 && rollT < 0 ? 1 : 0;
    vis.dims = damp(vis.dims, dimsTarget, 5, dt);
    dimMat.opacity = 0.55 * vis.dims;
    dims.visible = vis.dims > 0.02;

    // turntable heading
    const now = performance.now();
    const idle = now - cam.lastInteract > 5000 && pointers.size === 0;
    if (cam.view) {
      cam.heading = wrapDeg(cam.heading + shortest(cam.heading, VIEW_DEFS[cam.view].heading) * Math.min(1, dt * 2.6));
    } else if (pointers.size === 0) {
      if (Math.abs(cam.headingVel) > 0.5) {
        cam.heading = wrapDeg(cam.heading + cam.headingVel * dt);
        cam.headingVel *= Math.exp(-dt * 3.2);
      } else if (cam.autoTurn && idle) {
        cam.heading = wrapDeg(cam.heading + dt * 5.5);
      }
    }
    stage.rotation.y = -cam.heading * DEG;

    // camera
    let dist;
    let el;
    if (cam.view) {
      const def = VIEW_DEFS[cam.view];
      stage.updateMatrixWorld(true);
      tgt.set(...def.target);
      airframe.localToWorld(tgt);
      dist = def.dist * cam.zoom;
      el = idle ? def.el : cam.el;
    } else {
      tgt.set(0, -0.2 + (vis.h + vis.hop) * 0.62, 0);
      dist = fitDist * cam.zoom * (1 + 0.1 * vis.h);
      el = cam.el;
    }
    const s = Math.min(1, dt * 3.2);
    cam.target.lerp(tgt, s);
    cam.dist = lerp(cam.dist, dist, s);
    cam.elNow = lerp(cam.elNow, el, s);
    camera.position.set(0, Math.sin(cam.elNow * DEG), Math.cos(cam.elNow * DEG)).multiplyScalar(cam.dist).add(cam.target);
    camera.lookAt(cam.target);
    // keep the shadow camera centred on the aircraft
    key.target.position.set(0, lift.position.y * 0.5, 0);
    key.position.copy(sunDir).multiplyScalar(9).add(key.target.position);
  }

  // Projected HTML labels: dimensions, compass, sun and the callout leader.
  const project = (v) => {
    v3.copy(v).project(camera);
    return { x: (v3.x * 0.5 + 0.5) * width, y: (-v3.y * 0.5 + 0.5) * height, front: v3.z < 1 };
  };
  const place = (el, v, alpha = 1) => {
    if (!el) return;
    const p = project(v);
    el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    el.style.opacity = p.front ? alpha.toFixed(3) : '0';
  };
  const compassPos = { N: [3.08, 0], E: [0, 3.08], S: [-3.08, 0], W: [0, -3.08] };
  function updateLabels() {
    const L = dom.labels || {};
    stage.updateMatrixWorld(true);
    for (const id of ['length', 'span', 'height']) {
      if (!L[id]) continue;
      place(L[id], stage.localToWorld(dimAnchors[id].clone()), vis.dims);
    }
    const compassAlpha = cam.view ? 0 : 1;
    for (const id of ['N', 'E', 'S', 'W']) {
      const [x, z] = compassPos[id];
      place(L[id], new THREE.Vector3(x, GROUND - 0.05, z), compassAlpha);
    }
    if (L.sun) place(L.sun, new THREE.Vector3(Math.cos(sunInfo.az * DEG) * 3.12, GROUND - 0.05, Math.sin(sunInfo.az * DEG) * 3.12), compassAlpha);
    const c = dom.callout;
    if (c?.line && c.box) {
      if (cam.view) {
        const a = project(airframe.localToWorld(new THREE.Vector3(...VIEW_DEFS[cam.view].anchor)));
        const bx = c.box.offsetLeft;
        const by = c.box.offsetTop;
        const bw = c.box.offsetWidth;
        const bh = c.box.offsetHeight;
        const ex = clamp(a.x, bx, bx + bw);
        const ey = a.y < by ? by : a.y > by + bh ? by + bh : clamp(a.y, by + 12, by + bh - 12);
        const sx = a.x > bx + bw ? bx + bw : a.x < bx ? bx : ex;
        c.line.setAttribute('x1', sx.toFixed(1));
        c.line.setAttribute('y1', ey.toFixed(1));
        c.line.setAttribute('x2', a.x.toFixed(1));
        c.line.setAttribute('y2', a.y.toFixed(1));
        c.dot?.setAttribute('cx', a.x.toFixed(1));
        c.dot?.setAttribute('cy', a.y.toFixed(1));
      }
    }
  }

  function frame(t) {
    if (disposed) return;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    update(dt);
    renderer.render(scene, camera);
    updateLabels();
    tickAcc += dt;
    if (tickAcc > 0.11) {
      tickAcc = 0;
      emit();
    }
  }
  function renderOnce() {
    if (disposed) return;
    update(0);
    renderer.render(scene, camera);
    updateLabels();
    emit();
  }
  function setRunning(on) {
    if (on === running) return;
    running = on;
    last = 0;
    renderer.setAnimationLoop(on ? frame : null);
  }
  function wake() {
    setRunning(visible && !document.hidden);
  }
  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      wake();
      if (visible && entry.intersectionRatio > 0.35 && !autoplayed && !reduced) {
        autoplayed = true;
        setTimeout(() => !disposed && !playing && !finished && phase === 0 && api.play(), 900);
      }
    },
    { threshold: [0, 0.35] }
  );
  io.observe(canvas);
  const onVisibility = () => wake();
  document.addEventListener('visibilitychange', onVisibility);
  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();
  cam.target.set(0, -0.2, 0);
  cam.dist = fitDist;
  cam.elNow = cam.el;

  const api = {
    get phase() {
      return phase;
    },
    setPhase(i) {
      phase = clamp(i, 0, PHASES.length - 1);
      progress = 0;
      finished = false;
      overrides.gear = null;
      overrides.engines = null;
      onPhase(phase, false);
      emit();
      wake();
    },
    play() {
      if (finished) {
        phase = 0;
        progress = 0;
        finished = false;
        onPhase(0, false);
      }
      playing = true;
      emit();
    },
    pause() {
      playing = false;
      emit();
    },
    togglePlay() {
      if (playing) api.pause();
      else api.play();
      return playing;
    },
    // Returns false when the gear cannot move (weight on wheels).
    toggleGear() {
      if (sim.alt < 1 && vis.h < 0.05) return false;
      const current = overrides.gear ?? sim.gear;
      overrides.gear = current > 0.5 ? 0 : 1;
      return true;
    },
    // Returns false when asked to shut the engines down in flight.
    toggleEngines() {
      const on = (vis.n1[0] + vis.n1[1]) / 2 > 1 || (overrides.engines ?? sim.n1[0] > 0);
      if (on && sim.alt > 1) return false;
      overrides.engines = !on;
      return true;
    },
    setLight(id, on) {
      overrides.lights[id] = on ? 1 : 0;
      emit();
    },
    lightsAuto() {
      overrides.lights = {};
      emit();
    },
    setDrawing(on) {
      applyDrawing(on);
      if (!running) renderOnce();
    },
    setView(id) {
      cam.view = id && VIEW_DEFS[id] ? id : null;
      cam.zoom = 1;
      cam.el = cam.view ? VIEW_DEFS[cam.view].el : mobile ? 24 : 19;
      cam.lastInteract = -1e9;
      wake();
    },
    setAutoTurn(on) {
      cam.autoTurn = on;
      cam.lastInteract = -1e9;
    },
    turn(deg) {
      onTurn();
      cam.heading = wrapDeg(cam.heading + deg);
      cam.headingVel = 0;
      cam.lastInteract = performance.now();
      wake();
    },
    tilt(deg) {
      cam.el = clamp(cam.el + deg, 1, 72);
      cam.lastInteract = performance.now();
    },
    zoomBy,
    resetView() {
      cam.view = null;
      cam.zoom = 1;
      cam.el = mobile ? 24 : 19;
      cam.headingVel = 0;
      cam.lastInteract = -1e9;
    },
    roll() {
      if (rollT < 0 && !reduced) rollT = 0;
    },
    setSun,
    setTheme,
    setFestive(kind) {
      if (kind === festiveKind) return;
      festiveKind = kind;
      if (ready) buildFestive(kind);
    },
    dispose() {
      disposed = true;
      setRunning(false);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      buildFestive(null);
      // Put the paint back so the airliner disposes its own materials.
      for (const [mesh, material] of originals) mesh.material = material;
      for (const edges of edgeLines) {
        edges.parent?.remove(edges);
        edges.geometry.dispose();
      }
      outlineMat.dispose();
      fans.forEach((f) => roller.remove(f));
      fanGeo.dispose();
      fanMat.dispose();
      airliner.dispose();
      scene.traverse((o) => {
        if (o === airliner.group) return;
        if (o.geometry && !o.isInstancedMesh) o.geometry.dispose();
      });
      for (const m of [inkLine, gridMat, gridFaint, tickMat, dimMat, rimMat, deckMat, paperMat, shadowMat, pointerMat, groundMat, poolMat]) m.dispose();
      glowTex.dispose();
      sky.dispose();
      renderer.dispose();
    },
  };
  renderOnce();
  return api;
}
