import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Fig. 2: a procedural high-bypass turbofan in the spirit of the Rolls-Royce
// Trent XWB that hangs under the A350's wing. One unit is one metre. The
// engine axis is +X, air enters at -X (inlet lip) and leaves at +X.
//
// Everything is built in code: lathed casings, instanced blade rows on their
// three spools, an annular combustor with a living flame, and a few thousand
// glowing streaks that follow the real flow split (cold bypass air around the
// core, hot core flow through it). The figure frames this scene with HTML
// labels; the scene only reports where the label anchors land on screen.

const TAU = Math.PI * 2;
const { damp, clamp, lerp, smoothstep } = THREE.MathUtils;

// ---- meridional profiles: [x, radius] -----------------------------------
const NAC_IN = [[-2.98, 1.55], [-2.75, 1.528], [-2.4, 1.516], [-2.0, 1.512], [-1.5, 1.508], [-1.0, 1.494], [-0.3, 1.468], [0.4, 1.42], [0.9, 1.36], [1.3, 1.29]];
const NAC_OUT = [[-2.98, 1.74], [-2.8, 1.81], [-2.5, 1.852], [-1.9, 1.875], [-1.0, 1.866], [-0.2, 1.835], [0.2, 1.8], [0.7, 1.69], [1.05, 1.54], [1.3, 1.335]];
const COWL = [[-1.55, 0.8], [-1.4, 0.862], [-1.1, 0.905], [-0.6, 0.925], [0, 0.93], [0.6, 0.952], [1.2, 0.985], [1.8, 0.975], [2.3, 0.93], [2.7, 0.845], [2.95, 0.76]];
const TIP = [[-1.55, 0.78], [-1.35, 0.73], [-1.0, 0.675], [-0.6, 0.63], [-0.45, 0.6], [-0.35, 0.545], [-0.25, 0.51], [0, 0.497], [0.3, 0.487], [0.38, 0.56], [0.5, 0.64], [0.8, 0.65], [0.95, 0.575], [1.1, 0.578], [1.4, 0.64], [1.55, 0.68], [2.0, 0.765], [2.45, 0.835], [2.7, 0.8], [2.95, 0.738]];
const HUB = [[-1.62, 0.49], [-1.35, 0.5], [-0.9, 0.518], [-0.5, 0.525], [-0.4, 0.47], [-0.3, 0.42], [-0.2, 0.405], [0.3, 0.44], [0.38, 0.37], [0.6, 0.335], [0.85, 0.35], [0.95, 0.44], [1.1, 0.45], [1.4, 0.465], [1.55, 0.48], [2.45, 0.52], [2.55, 0.52]];
const CONE = [[2.5, 0.52], [2.75, 0.492], [3.0, 0.41], [3.2, 0.28], [3.38, 0.12], [3.46, 0.0]];
const SPIN = [[-2.62, 0.0], [-2.6, 0.05], [-2.5, 0.16], [-2.35, 0.29], [-2.2, 0.39], [-2.05, 0.455], [-1.9, 0.485], [-1.62, 0.49]];
const LINER_OUT = [[0.42, 0.5], [0.45, 0.575], [0.55, 0.605], [0.75, 0.6], [0.93, 0.555]];
const LINER_IN = [[0.42, 0.5], [0.45, 0.425], [0.55, 0.4], [0.75, 0.41], [0.93, 0.445]];

// Smooth r(x) lookup from a few control points (centripetal Catmull-Rom).
function table(points, step = 0.004) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, r]) => new THREE.Vector3(x, r, 0)), false, 'centripetal');
  const pts = curve.getPoints(points.length * 48);
  const x0 = points[0][0];
  const x1 = points[points.length - 1][0];
  const n = Math.max(2, Math.round((x1 - x0) / step) + 1);
  const out = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n - 1);
    while (j < pts.length - 2 && pts[j + 1].x < x) j++;
    const a = pts[j];
    const b = pts[j + 1];
    const t = clamp((x - a.x) / (b.x - a.x || 1), 0, 1);
    out[i] = a.y + (b.y - a.y) * t;
  }
  const fn = (x) => {
    const f = ((clamp(x, x0, x1) - x0) / (x1 - x0)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    return out[i] + (out[i + 1] - out[i]) * (f - i);
  };
  fn.x0 = x0;
  fn.x1 = x1;
  return fn;
}

const rNacIn = table(NAC_IN);
const rNacOut = table(NAC_OUT);
const rCowl = table(COWL);
const rTip = table(TIP);
const rHub = table(HUB);
const rCone = table(CONE);
const rSpin = table(SPIN);
const rLinerOut = table(LINER_OUT);
const rLinerIn = table(LINER_IN);

// Lathe around the X axis from [x, r] pairs.
function lathe(profile, segments) {
  const g = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(Math.max(r, 0.0001), x)), segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}

// A closed annular profile between two radius functions over [x0, x1].
function annulus(inner, outer, x0, x1, { n = 40, lip = false } = {}) {
  const p = [];
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x0 - x1) * i) / n;
    p.push([x, inner(x)]);
  }
  if (lip) {
    const ri = inner(x0);
    const ro = outer(x0);
    const cy = (ri + ro) / 2;
    const R = (ro - ri) / 2;
    for (let k = 1; k < 14; k++) {
      const f = (k / 14) * Math.PI;
      p.push([x0 - Math.sin(f) * R * 1.3, cy - Math.cos(f) * R]);
    }
  }
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    p.push([x, outer(x)]);
  }
  p.push([x1, inner(x1)]);
  return p;
}

// One airfoil blade: span along +Y from the hub, chord roughly along +X.
// Used both for the hero fan (detailed) and for every small row (unit size).
function bladeGeometry({ rHub, rTip, chord, stagger, sweep = () => 0, thick = () => 0.06, camber = 0.06, nSpan = 10, nChord = 10, wrap = true }) {
  const ring = nChord * 2 - 1;
  const pos = [];
  const idx = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= nSpan; j++) {
    const s = j / nSpan;
    const r = lerp(rHub, rTip, s);
    const c = chord(s);
    const b = stagger(s);
    const th = thick(s);
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    for (let k = 0; k < ring; k++) {
      const upper = k < nChord;
      const u0 = upper ? 1 - k / (nChord - 1) : (k - nChord + 1) / (nChord - 1);
      const u = 0.5 - 0.5 * Math.cos(u0 * Math.PI); // cluster at the edges
      const ht = 5 * th * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
      const yc = camber * 4 * u * (1 - u);
      const a = (u - 0.3) * c;
      const n = (yc + (upper ? ht : -ht)) * c;
      const x = a * cb - n * sb + sweep(s);
      const z = a * sb + n * cb;
      if (wrap && r > 0.05) {
        const phi = z / r;
        p.set(x, r * Math.cos(phi), r * Math.sin(phi));
      } else p.set(x, r, z);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < nSpan; j++) {
    for (let k = 0; k < ring; k++) {
      const k2 = (k + 1) % ring;
      const a = j * ring + k;
      const b = j * ring + k2;
      const c = (j + 1) * ring + k;
      const d = (j + 1) * ring + k2;
      idx.push(a, c, b, b, c, d);
    }
  }
  // Tip and root caps as fans around the section centroid.
  for (const j of [0, nSpan]) {
    const base = pos.length / 3;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < ring; k++) {
      cx += pos[(j * ring + k) * 3];
      cy += pos[(j * ring + k) * 3 + 1];
      cz += pos[(j * ring + k) * 3 + 2];
    }
    pos.push(cx / ring, cy / ring, cz / ring);
    for (let k = 0; k < ring; k++) {
      const a = j * ring + k;
      const b = j * ring + ((k + 1) % ring);
      if (j === 0) idx.push(base, b, a);
      else idx.push(base, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---- parts, stages, modules ---------------------------------------------
// Module offsets along the axis for the exploded view. `ghost` modules turn
// into a faint x-ray when exploded so the core stays readable.
const MODULES = {
  inlet: { dx: -2.2, ghost: true },
  fan: { dx: -1.25 },
  fancase: { dx: -0.85, ghost: true },
  ipc: { dx: -0.5 },
  hpc: { dx: 0 },
  comb: { dx: 0.45 },
  hot: { dx: 0.9 },
  lpt: { dx: 1.4 },
  reverser: { dx: 2.05, ghost: true },
  exhaust: { dx: 2.1 },
  pylon: { dx: 0, ghost: true },
};

const polar = (x, r, deg) => [x, r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];

// Label anchors sit on surfaces that stay visible: the outside of the
// nacelle, the fan, or the section plane (z = 0, y > 0) once cut open.
export const PARTS = [
  { id: 'inlet', stage: 'suck', module: 'inlet', anchor: polar(-3.02, 1.66, 28) },
  { id: 'spinner', stage: 'suck', module: 'fan', anchor: polar(-2.42, 0.25, 55) },
  { id: 'fan', stage: 'suck', module: 'fan', anchor: polar(-1.98, 1.16, 62) },
  { id: 'ogv', stage: 'suck', module: 'fancase', anchor: [-1.26, 1.18, 0] },
  { id: 'bypass', stage: 'suck', module: 'fancase', anchor: [-0.25, 1.2, 0] },
  { id: 'ipc', stage: 'squeeze', module: 'ipc', anchor: [-0.95, 0.6, 0] },
  { id: 'hpc', stage: 'squeeze', module: 'hpc', anchor: [0.02, 0.455, 0] },
  { id: 'shafts', stage: 'squeeze', module: null, anchor: [-0.75, 0.12, 0.06] },
  { id: 'injectors', stage: 'bang', module: 'comb', anchor: [0.42, 0.53, 0] },
  { id: 'combustor', stage: 'bang', module: 'comb', anchor: [0.72, 0.5, 0] },
  { id: 'hpt', stage: 'blow', module: 'hot', anchor: [1.05, 0.51, 0] },
  { id: 'ipt', stage: 'blow', module: 'hot', anchor: [1.31, 0.56, 0] },
  { id: 'lpt', stage: 'blow', module: 'lpt', anchor: [2.0, 0.64, 0] },
  { id: 'reverser', stage: 'blow', module: 'reverser', anchor: polar(0.75, 1.69, 30) },
  { id: 'exhaust', stage: 'blow', module: 'exhaust', anchor: polar(3.15, 0.37, 40) },
  { id: 'pylon', stage: null, module: 'pylon', anchor: [0.9, 2.95, 0.11] },
];
export const OVERVIEW = ['fan', 'ipc', 'hpc', 'combustor', 'lpt', 'exhaust'];
export const STAGES = ['suck', 'squeeze', 'bang', 'blow'];

// Camera framings: target x, azimuth (0 = side on, + = towards the intake),
// elevation, distance. The figure fits them to the canvas aspect.
const VIEWS = {
  overview: { x: 0.25, y: 0.2, az: 0.62, el: 0.3, d: 12.4 },
  suck: { x: -1.7, y: 0.2, az: 0.9, el: 0.26, d: 9.2 },
  squeeze: { x: -0.5, y: 0.3, az: 0.42, el: 0.36, d: 6.8 },
  bang: { x: 0.55, y: 0.25, az: 0.34, el: 0.46, d: 7 },
  blow: { x: 1.8, y: 0.2, az: -0.48, el: 0.3, d: 7.6 },
  exploded: { x: 0.2, y: 0.25, az: 0.42, el: 0.36, d: 14.5 },
};

const THEMES = {
  day: {
    hemiSky: '#fff1e2', hemiGround: '#b9c3d6', hemi: 1.1,
    key: '#ffcf9f', keyI: 2.9, rim: '#cfe2ff', rimI: 1.6, fill: '#ffd9c2', fillI: 0.6,
    env: 0.85, exposure: 1.02, line: '#2a2620', lineA: 0.5, floor: '#3b3026', floorA: 0.16, shadowA: 0.22,
    bypass: '#2a78bd', cold: '#2a78bd', warm: '#d98a2b', hot: '#e6551b', exhaust: '#cf5b2c', additive: false, streakA: 0.82,
  },
  night: {
    hemiSky: '#53628f', hemiGround: '#1c1720', hemi: 0.75,
    key: '#ffb98a', keyI: 1.6, rim: '#86a9ff', rimI: 2.1, fill: '#6b5a7a', fillI: 0.25,
    env: 0.38, exposure: 1.08, line: '#e9e2d4', lineA: 0.42, floor: '#e9e2d4', floorA: 0.12, shadowA: 0.42,
    bypass: '#8fd0ff', cold: '#8fd0ff', warm: '#ffd59a', hot: '#ff9a3c', exhaust: '#ff7b47', additive: true, streakA: 0.9,
  },
};

// ---- streak shader ------------------------------------------------------
const STREAK_VERT = /* glsl */ `
attribute vec3 aHead;
attribute vec3 aDir;
attribute vec4 aCol;
attribute float aLen;
uniform float uWidth;
varying vec4 vCol;
varying vec2 vUv;
void main() {
  vec3 p = aHead - aDir * aLen * (1.0 - position.x);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 dv = (modelViewMatrix * vec4(aDir, 0.0)).xyz;
  vec3 side = cross(normalize(dv + vec3(0.0, 0.0, 1e-4)), normalize(-mv.xyz));
  float w = uWidth * (0.35 + 0.65 * position.x);
  mv.xyz += normalize(side + vec3(1e-5)) * position.y * w;
  gl_Position = projectionMatrix * mv;
  vCol = aCol;
  vUv = position.xy;
}`;
const STREAK_FRAG = /* glsl */ `
uniform float uAlpha;
varying vec4 vCol;
varying vec2 vUv;
void main() {
  float along = smoothstep(0.0, 1.0, vUv.x) * smoothstep(1.0, 0.82, vUv.x) + step(0.82, vUv.x) * 0.9;
  float across = 1.0 - abs(vUv.y);
  float a = vCol.a * uAlpha * along * across * across;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol.rgb, a);
}`;

const FLAME_VERT = /* glsl */ `
varying vec3 vObj;
varying vec3 vN;
varying vec3 vV;
void main() {
  vObj = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uGlow;
uniform vec3 uA;
uniform vec3 uB;
varying vec3 vObj;
varying vec3 vN;
varying vec3 vV;
void main() {
  float ang = atan(vObj.y, vObj.z);
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
  float flick = 0.7 + 0.3 * sin(uTime * 13.0 + ang * 18.0 + vObj.x * 24.0) * sin(uTime * 7.3 - ang * 6.0);
  float plume = smoothstep(0.42, 0.55, vObj.x) * (1.0 - smoothstep(0.8, 0.95, vObj.x) * 0.6);
  vec3 col = mix(uB, uA, plume * flick);
  float a = uGlow * (0.25 + 0.75 * fres) * flick * (0.35 + 0.65 * plume);
  gl_FragColor = vec4(col * a, a);
}`;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------
export function createEngineScene(canvas, { low = false, reduced = false, onFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  const dprCap = low ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  room.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  pmrem.dispose();
  scene.environment = envTex;

  const SEG = low ? 64 : 112;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const track = (g) => (geometries.add(g), g);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1);
  const key = new THREE.DirectionalLight('#fff', 2);
  key.position.set(-6, 5, 7);
  const rim = new THREE.DirectionalLight('#fff', 1.5);
  rim.position.set(6, 3, -6);
  const fill = new THREE.DirectionalLight('#fff', 0.5);
  fill.position.set(2, -4, 6);
  scene.add(hemi, key, rim, fill);

  // ---- clipping: a quadrant wedge (y > 0, z > 0, x < cutX) is removed ----
  const clipY = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const clipZ = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const clipX = new THREE.Plane(new THREE.Vector3(1, 0, 0), 4);
  const cutPlanes = [clipY, clipZ, clipX];
  const lineClip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), -4);
  let cutX = -4;

  // ---- materials, one set per part so highlights stay local ----
  const partMats = new Map();
  const ghostMats = new Map(); // module -> materials that fade when exploded
  function mat(part, module, Kind, params, { clip = true } = {}) {
    const m = new Kind({ ...params });
    if (clip) {
      m.clippingPlanes = cutPlanes;
      m.clipIntersection = true;
      m.clipShadows = false;
    }
    if (MODULES[module]?.ghost) {
      m.transparent = true;
      if (!ghostMats.has(module)) ghostMats.set(module, []);
      ghostMats.get(module).push(m);
    }
    m.userData.baseEmissive = m.emissive ? m.emissive.clone() : null;
    m.userData.baseEmissiveI = m.emissiveIntensity ?? 0;
    materials.add(m);
    if (part) {
      if (!partMats.has(part)) partMats.set(part, []);
      partMats.get(part).push(m);
    }
    return m;
  }

  const P = THREE.MeshPhysicalMaterial;
  const S = THREE.MeshStandardMaterial;
  const nacelleParams = { color: '#1f4d36', roughness: 0.34, metalness: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.18, side: THREE.DoubleSide };
  const lipParams = { color: '#d9dee3', metalness: 1, roughness: 0.2, side: THREE.DoubleSide };
  const caseParams = { color: '#9097a0', metalness: 0.75, roughness: 0.42, side: THREE.DoubleSide };
  const cowlParams = { color: '#c8ccd1', metalness: 0.55, roughness: 0.4, side: THREE.DoubleSide };
  const drumParams = { color: '#6c737b', metalness: 0.85, roughness: 0.38, side: THREE.DoubleSide };
  const compParams = { color: '#c5c9ce', metalness: 1, roughness: 0.3, side: THREE.DoubleSide };
  const turbParams = { color: '#8f6e55', metalness: 0.9, roughness: 0.4, side: THREE.DoubleSide };

  // ---- module groups ----
  const root = new THREE.Group();
  scene.add(root);
  const modules = {};
  Object.keys(MODULES).forEach((id) => {
    const g = new THREE.Group();
    g.name = id;
    g.userData.ox = 0;
    modules[id] = g;
    root.add(g);
  });

  const pickables = [];
  function addMesh(module, geo, material, { part, pick = true, clipped = true } = {}) {
    track(geo);
    const m = new THREE.Mesh(geo, material);
    m.userData.part = part;
    m.userData.clipped = clipped;
    modules[module].add(m);
    if (pick && part) pickables.push(m);
    return m;
  }

  // Section hairlines: the meridional profile drawn on the two cut faces.
  const sectionPts = {};
  const pushSection = (module, profile) => {
    const arr = (sectionPts[module] ||= []);
    for (let i = 0; i < profile.length - 1; i++) {
      const [xa, ra] = profile[i];
      const [xb, rb] = profile[i + 1];
      arr.push(xa, ra, 0, xb, rb, 0, xa, 0, ra, xb, 0, rb);
    }
  };

  // ---- nacelle: inlet, fan cowl, thrust reverser ----
  const inletProfile = annulus(rNacIn, rNacOut, -2.98, -2.15, { n: 28, lip: true });
  const lipMat = mat('inlet', 'inlet', S, lipParams);
  addMesh('inlet', lathe(annulus(rNacIn, rNacOut, -2.98, -2.86, { n: 6, lip: true }), SEG), lipMat, { part: 'inlet' });
  addMesh('inlet', lathe(annulus(rNacIn, rNacOut, -2.86, -2.15, { n: 24 }), SEG), mat('inlet', 'inlet', P, nacelleParams), { part: 'inlet' });
  pushSection('inlet', inletProfile);

  const cowlNacProfile = annulus(rNacIn, rNacOut, -2.15, 0.15, { n: 40 });
  addMesh('fancase', lathe(cowlNacProfile, SEG), mat('bypass', 'fancase', P, nacelleParams), { part: 'bypass' });
  pushSection('fancase', cowlNacProfile);
  // Lime pinstripe from the Suvmith Air livery.
  const stripeR = (x) => rNacOut(x) + 0.004;
  addMesh('fancase', lathe([[-0.72, stripeR(-0.72) - 0.01], [-0.72, stripeR(-0.72)], [-0.66, stripeR(-0.66)], [-0.66, stripeR(-0.66) - 0.01]], SEG), mat('bypass', 'fancase', P, { color: '#b9d838', roughness: 0.3, clearcoat: 1, side: THREE.DoubleSide }), { part: 'bypass', pick: false });

  const revProfile = annulus(rNacIn, rNacOut, 0.15, 1.3, { n: 30 });
  addMesh('reverser', lathe(revProfile, SEG), mat('reverser', 'reverser', P, nacelleParams), { part: 'reverser' });
  pushSection('reverser', revProfile);
  // Translating-sleeve seam: a thin dark groove.
  addMesh('reverser', lathe([[0.5, rNacOut(0.5) + 0.002], [0.515, rNacOut(0.515) + 0.002]], SEG), mat('reverser', 'reverser', S, { color: '#0d2219', roughness: 0.6, side: THREE.DoubleSide }), { part: 'reverser', pick: false });

  // ---- spinner with its swirl, fan, blur disc ----
  const spinTex = canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e9ebe7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#17241d';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (let copy = -1; copy <= 1; copy++) {
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const v = i / 60;
        const x = (copy + 0.15 + v * 0.55) * w;
        const y = (1 - v) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  textures.add(spinTex);
  const spinnerProfile = [];
  for (let i = 0; i <= 40; i++) {
    const x = -2.62 + (i / 40) * 1.0;
    spinnerProfile.push([x, rSpin(x)]);
  }
  spinnerProfile.push([-1.62, 0.0]);
  addMesh('fan', lathe(spinnerProfile, SEG), mat('spinner', 'fan', P, { map: spinTex, metalness: 0.35, roughness: 0.28, clearcoat: 0.9, side: THREE.DoubleSide }, { clip: false }), { part: 'spinner', clipped: false });

  const fanCount = 22;
  const fanGeo = bladeGeometry({
    rHub: 0.47,
    rTip: 1.488,
    nSpan: low ? 10 : 16,
    nChord: low ? 9 : 13,
    chord: (s) => 0.3 + 0.24 * Math.sin(s * Math.PI * 0.62),
    stagger: (s) => THREE.MathUtils.degToRad(24 + 38 * Math.pow(s, 0.8)),
    sweep: (s) => -0.04 * Math.sin(s * Math.PI) + 0.1 * s * s,
    thick: (s) => lerp(0.1, 0.035, s),
    camber: 0.05,
  });
  const fanMat = mat('fan', 'fan', S, { color: '#c3c8ce', metalness: 1, roughness: 0.24, side: THREE.DoubleSide }, { clip: false });
  const fan = new THREE.InstancedMesh(track(fanGeo), fanMat, fanCount);
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const axisX = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < fanCount; i++) {
    tmpQ.setFromAxisAngle(axisX, (i / fanCount) * TAU);
    tmpM.compose(tmpP.set(-1.98, 0, 0), tmpQ, tmpS.set(1, 1, 1));
    fan.setMatrixAt(i, tmpM);
  }
  fan.userData.part = 'fan';
  fan.userData.clipped = false;
  modules.fan.add(fan);
  pickables.push(fan);

  const blurTex = canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.92, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 22; i++) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((i / 22) * TAU);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w / 2, 0, 0.12);
      ctx.fill();
      ctx.restore();
    }
  });
  blurTex.colorSpace = THREE.NoColorSpace;
  textures.add(blurTex);
  const blurGeo = track(new THREE.RingGeometry(0.5, 1.49, 64, 1).rotateY(Math.PI / 2));
  const blurMat = new THREE.MeshBasicMaterial({ color: '#cfd6dd', alphaMap: blurTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  materials.add(blurMat);
  const blurDisc = new THREE.Mesh(blurGeo, blurMat);
  blurDisc.position.x = -1.92;
  modules.fan.add(blurDisc);

  // ---- core cowl / casing segments, drums ----
  const casing = (module, part, x0, x1, params = caseParams) => {
    const prof = annulus(rTip, rCowl, x0, x1, { n: 30 });
    addMesh(module, lathe(prof, SEG), mat(part, module, S, params), { part });
    pushSection(module, prof);
  };
  const drum = (module, part, x0, x1) => {
    const inner = (x) => rHub(x) - 0.035;
    const prof = annulus(inner, rHub, x0, x1, { n: 30 });
    addMesh(module, lathe(prof, SEG), mat(part, module, S, drumParams), { part });
    pushSection(module, prof);
  };
  // Outer core cowl skin (painted) sits over the casing: drawn as the casing's
  // outer surface; a lighter material on the bypass side reads as the fairing.
  casing('ipc', 'ipc', -1.55, -0.4, cowlParams);
  casing('hpc', 'hpc', -0.4, 0.33, cowlParams);
  casing('comb', 'combustor', 0.33, 0.97, cowlParams);
  casing('hot', 'hpt', 0.97, 1.45, cowlParams);
  casing('lpt', 'lpt', 1.45, 2.5, cowlParams);
  casing('exhaust', 'exhaust', 2.5, 2.95, { ...turbParams, color: '#a49a90' });
  drum('ipc', 'ipc', -1.62, -0.4);
  drum('hpc', 'hpc', -0.4, 0.33);
  drum('comb', 'combustor', 0.33, 0.97);
  drum('hot', 'hpt', 0.97, 1.45);
  drum('lpt', 'lpt', 1.45, 2.5);

  // Tail cone.
  const coneProf = [];
  for (let i = 0; i <= 30; i++) {
    const x = 2.5 + (i / 30) * 0.96;
    coneProf.push([x, rCone(x)]);
  }
  coneProf.push([2.5, 0.0]);
  addMesh('exhaust', lathe(coneProf, SEG), mat('exhaust', 'exhaust', S, { ...turbParams, color: '#8b8178', roughness: 0.5 }), { part: 'exhaust' });
  pushSection('exhaust', coneProf);

  // ---- blade rows (instanced per part, rotors spin per spool) ----
  const smallBlade = track(
    bladeGeometry({
      rHub: 0,
      rTip: 1,
      nSpan: 3,
      nChord: low ? 5 : 6,
      chord: () => 1,
      stagger: (s) => THREE.MathUtils.degToRad(-12 + 24 * s),
      thick: () => 0.09,
      camber: 0.07,
      wrap: false,
    }),
  );
  const density = low ? 0.62 : 1;
  const rotors = []; // { mesh, spool }
  function row(module, part, x, { count, chord, stagger, rotor, spool, inner = rHub, outer = rTip, material }) {
    const n = Math.max(12, Math.round(count * density));
    const r0 = inner(x) + 0.002;
    const span = outer(x) - r0 - (rotor ? 0.006 : 0.002);
    const mesh = new THREE.InstancedMesh(smallBlade, material, n);
    const q = new THREE.Quaternion();
    const qs = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), stagger);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      q.setFromAxisAngle(axisX, a);
      const local = new THREE.Matrix4().compose(new THREE.Vector3(0, r0, 0), qs, new THREE.Vector3(chord, span, chord));
      tmpM.makeRotationFromQuaternion(q).multiply(local);
      mesh.setMatrixAt(i, tmpM);
    }
    mesh.position.x = x;
    mesh.userData.part = part;
    mesh.userData.clipped = true;
    mesh.frustumCulled = false;
    modules[module].add(mesh);
    if (rotor) rotors.push({ mesh, spool });
    return mesh;
  }
  const deg = THREE.MathUtils.degToRad;
  const ipcMat = mat('ipc', 'ipc', S, compParams);
  const ipcStatorMat = mat('ipc', 'ipc', S, { ...compParams, color: '#a9aeb5' });
  for (let i = 0; i < 8; i++) {
    const x = -1.31 + i * 0.106;
    row('ipc', 'ipc', x, { count: 44, chord: 0.045, stagger: deg(42), rotor: true, spool: 'ip', material: ipcMat });
    row('ipc', 'ipc', x + 0.053, { count: 58, chord: 0.038, stagger: deg(-30), rotor: false, material: ipcStatorMat });
  }
  const hpcMat = mat('hpc', 'hpc', S, { ...compParams, color: '#cfc9bd' });
  const hpcStatorMat = mat('hpc', 'hpc', S, { ...compParams, color: '#aaa49a' });
  for (let i = 0; i < 6; i++) {
    const x = -0.19 + i * 0.083;
    row('hpc', 'hpc', x, { count: 56, chord: 0.036, stagger: deg(46), rotor: true, spool: 'hp', material: hpcMat });
    row('hpc', 'hpc', x + 0.042, { count: 70, chord: 0.03, stagger: deg(-34), rotor: false, material: hpcStatorMat });
  }
  const hptMat = mat('hpt', 'hot', S, { ...turbParams, color: '#9a6a48', emissive: '#ff5a1a', emissiveIntensity: 0 });
  row('hot', 'hpt', 0.995, { count: 36, chord: 0.055, stagger: deg(48), rotor: false, material: hptMat });
  row('hot', 'hpt', 1.07, { count: 60, chord: 0.048, stagger: deg(-52), rotor: true, spool: 'hp', material: hptMat });
  const iptMat = mat('ipt', 'hot', S, { ...turbParams, color: '#94735a' });
  for (let i = 0; i < 2; i++) {
    const x = 1.17 + i * 0.14;
    row('hot', 'ipt', x, { count: 40, chord: 0.05, stagger: deg(44), rotor: false, material: iptMat });
    row('hot', 'ipt', x + 0.065, { count: 56, chord: 0.048, stagger: deg(-50), rotor: true, spool: 'ip', material: iptMat });
  }
  const lptMat = mat('lpt', 'lpt', S, { ...turbParams, color: '#8e7c6c' });
  for (let i = 0; i < 6; i++) {
    const x = 1.58 + i * 0.152;
    row('lpt', 'lpt', x, { count: 64, chord: 0.06, stagger: deg(40), rotor: false, material: lptMat });
    row('lpt', 'lpt', x + 0.076, { count: 82, chord: 0.058, stagger: deg(-46), rotor: true, spool: 'lp', material: lptMat });
  }
  // Outlet guide vanes and the struts in the bypass duct.
  const ogvMat = mat('ogv', 'fancase', S, { ...compParams, color: '#b9bec4' });
  row('fancase', 'ogv', -1.26, { count: 52, chord: 0.16, stagger: deg(-8), rotor: false, inner: (x) => rCowl(x + 0.01), outer: rNacIn, material: ogvMat });

  // ---- combustor: liner, flame, fuel injectors, glow light ----
  const linerProf = [];
  for (let i = 0; i <= 24; i++) {
    const x = 0.93 - (i / 24) * 0.51;
    linerProf.push([x, rLinerIn(x)]);
  }
  for (let i = 0; i <= 24; i++) {
    const x = 0.42 + (i / 24) * 0.51;
    linerProf.push([x, rLinerOut(x)]);
  }
  const linerMat = mat('combustor', 'comb', S, { color: '#a5856d', metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide, emissive: '#ff6a1f', emissiveIntensity: 0 });
  addMesh('comb', lathe(linerProf, SEG), linerMat, { part: 'combustor' });
  pushSection('comb', linerProf);

  const flameProf = [];
  for (let i = 0; i <= 20; i++) {
    const x = 0.92 - (i / 20) * 0.44;
    flameProf.push([x, lerp(rLinerIn(x), rLinerOut(x), 0.18)]);
  }
  for (let i = 0; i <= 20; i++) {
    const x = 0.48 + (i / 20) * 0.44;
    flameProf.push([x, lerp(rLinerIn(x), rLinerOut(x), 0.82)]);
  }
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    uniforms: { uTime: { value: 0 }, uGlow: { value: 0 }, uA: { value: new THREE.Color('#ffd27a') }, uB: { value: new THREE.Color('#ff4d12') } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  materials.add(flameMat);
  const flame = new THREE.Mesh(track(lathe(flameProf, SEG)), flameMat);
  flame.renderOrder = 6;
  modules.comb.add(flame);

  const injCount = 18;
  const injMat = mat('injectors', 'comb', S, { color: '#d6cfc4', metalness: 1, roughness: 0.3 });
  const stemGeo = track(new THREE.CylinderGeometry(0.012, 0.012, 1, 8));
  const tipGeo = track(new THREE.CylinderGeometry(0.022, 0.016, 0.07, 12).rotateZ(Math.PI / 2));
  const stems = new THREE.InstancedMesh(stemGeo, injMat, injCount);
  const tips = new THREE.InstancedMesh(tipGeo, injMat, injCount);
  for (let i = 0; i < injCount; i++) {
    const a = ((i + 0.5) / injCount) * TAU;
    tmpQ.setFromAxisAngle(axisX, a);
    // Radial stem from outside the casing down to the liner dome.
    tmpM.compose(tmpP.set(0.4, 0.735 * Math.cos(a), 0.735 * Math.sin(a)), tmpQ, tmpS.set(1, 0.43, 1));
    stems.setMatrixAt(i, tmpM);
    tmpM.compose(tmpP.set(0.405, 0.5 * Math.cos(a), 0.5 * Math.sin(a)), tmpQ, tmpS.set(1, 1, 1));
    tips.setMatrixAt(i, tmpM);
  }
  for (const m of [stems, tips]) {
    m.userData.part = 'injectors';
    m.userData.clipped = true;
    modules.comb.add(m);
    pickables.push(m);
  }
  const glow = new THREE.PointLight('#ff7a2a', 0, 2.2, 2);
  glow.position.set(0.66, 0, 0);
  modules.comb.add(glow);

  // ---- shafts (static skewer; they stretch to follow exploded modules) ----
  const shaftGeo = track(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).rotateZ(Math.PI / 2));
  const shafts = {
    lp: { r: 0.07, color: '#2f7a52', from: ['fan', -1.66], to: ['lpt', 2.48] },
    ip: { r: 0.12, color: '#b8763f', from: ['ipc', -1.42], to: ['hot', 1.44] },
    hp: { r: 0.17, color: '#4e74a0', from: ['hpc', -0.32], to: ['hot', 1.12] },
  };
  Object.values(shafts).forEach((s) => {
    const m = new THREE.Mesh(shaftGeo, mat('shafts', null, S, { color: s.color, metalness: 0.6, roughness: 0.32, side: THREE.DoubleSide }, { clip: false }));
    m.scale.set(1, s.r, s.r);
    m.userData.part = 'shafts';
    m.userData.clipped = false;
    root.add(m);
    pickables.push(m);
    s.mesh = m;
  });

  // ---- pylon hint (drawn as a faint fairing with hairline edges) ----
  const pylonShape = new THREE.Shape();
  [[-1.5, 1.84], [-0.7, 2.45], [0.1, 2.95], [2.1, 2.95], [2.85, 2.25], [2.95, 1.35], [2.62, 0.95], [1.45, 1.42], [0.4, 1.78]].forEach(([x, y], i) => (i ? pylonShape.lineTo(x, y) : pylonShape.moveTo(x, y)));
  pylonShape.closePath();
  const pylonGeo = track(new THREE.ExtrudeGeometry(pylonShape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 }).translate(0, 0, -0.12));
  const pylonMat = mat('pylon', 'pylon', P, { color: '#e9ebe6', roughness: 0.4, clearcoat: 0.6, transparent: true, opacity: 0.55, depthWrite: false }, { clip: false });
  const pylon = addMesh('pylon', pylonGeo, pylonMat, { part: 'pylon', clipped: false });
  pylon.renderOrder = 2;
  const lineMat = new THREE.LineBasicMaterial({ color: '#2a2620', transparent: true, opacity: 0.5, depthWrite: false });
  materials.add(lineMat);
  const pylonEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(pylonGeo, 25)), lineMat);
  modules.pylon.add(pylonEdges);
  // The wing above, cut off: a dashed hairline like a phantom line.
  const dashMat = new THREE.LineDashedMaterial({ color: '#2a2620', transparent: true, opacity: 0.45, dashSize: 0.32, gapSize: 0.1, depthWrite: false });
  materials.add(dashMat);
  const wingLine = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.8, 3.12, 0), new THREE.Vector3(4.2, 3.12, 0), new THREE.Vector3(4.6, 3.3, 0)])), dashMat);
  wingLine.computeLineDistances();
  modules.pylon.add(wingLine);

  // ---- section hairlines per module ----
  const sectionMat = new THREE.LineBasicMaterial({ color: '#2a2620', transparent: true, opacity: 0.6, clippingPlanes: [lineClip], depthWrite: false });
  materials.add(sectionMat);
  Object.entries(sectionPts).forEach(([module, arr]) => {
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const l = new THREE.LineSegments(g, sectionMat);
    l.renderOrder = 4;
    modules[module].add(l);
  });

  // ---- centreline, turntable floor, contact shadow ----
  const centre = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-6.4, 0, 0), new THREE.Vector3(6.6, 0, 0)])), dashMat);
  centre.computeLineDistances();
  scene.add(centre);

  const floorY = -2.35;
  const floorPts = [];
  const ringR = [5.2, 5.38];
  ringR.forEach((r) => {
    for (let i = 0; i < 160; i++) {
      const a0 = (i / 160) * TAU;
      const a1 = ((i + 1) / 160) * TAU;
      floorPts.push(r * Math.cos(a0), floorY, r * Math.sin(a0), r * Math.cos(a1), floorY, r * Math.sin(a1));
    }
  });
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const len = i % 9 === 0 ? 0.42 : i % 3 === 0 ? 0.24 : 0.12;
    floorPts.push(5.38 * Math.cos(a), floorY, 5.38 * Math.sin(a), (5.38 + len) * Math.cos(a), floorY, (5.38 + len) * Math.sin(a));
  }
  const floorGeo = track(new THREE.BufferGeometry());
  floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(floorPts, 3));
  const floorMat = new THREE.LineBasicMaterial({ color: '#3b3026', transparent: true, opacity: 0.16, depthWrite: false });
  materials.add(floorMat);
  const floor = new THREE.LineSegments(floorGeo, floorMat);
  scene.add(floor);

  const shadowTex = canvasTexture(256, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.35)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.scale(1, h / w);
    ctx.fillRect(0, 0, w, w);
    ctx.restore();
  });
  shadowTex.colorSpace = THREE.NoColorSpace;
  textures.add(shadowTex);
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: shadowTex, transparent: true, opacity: 0.22, depthWrite: false });
  materials.add(shadowMat);
  const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(9, 4.4).rotateX(-Math.PI / 2)), shadowMat);
  shadow.position.set(0.3, floorY + 0.01, 0);
  scene.add(shadow);

  // ---- Dashain: marigold garland on the inlet and a tika on the spinner ----
  const festive = new THREE.Group();
  festive.visible = false;
  modules.inlet.add(festive);
  {
    const n = low ? 150 : 220;
    const bead = track(new THREE.IcosahedronGeometry(0.03, 1));
    const flowerMat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.7, flatShading: true, transparent: true });
    materials.add(flowerMat);
    flowerMat.clippingPlanes = cutPlanes;
    flowerMat.clipIntersection = true;
    ghostMats.get('inlet')?.push(flowerMat);
    const beads = new THREE.InstancedMesh(bead, flowerMat, n);
    const c = new THREE.Color();
    // Two strands twisted around each other, lying on the cowl like a mala.
    for (let i = 0; i < n; i++) {
      const strand = i % 2;
      const a = (Math.floor(i / 2) / (n / 2)) * TAU + strand * 0.02;
      const tw = a * 40 + strand * Math.PI;
      const x = -2.62 + 0.032 * Math.sin(tw);
      const r = rNacOut(x) + 0.024 + 0.014 * (1 + Math.cos(tw));
      tmpM.compose(tmpP.set(x, r * Math.cos(a), r * Math.sin(a)), tmpQ.setFromAxisAngle(axisX, i * 1.7), tmpS.setScalar(0.85 + (0.3 * ((i * 7) % 5)) / 5));
      beads.setMatrixAt(i, tmpM);
      beads.setColorAt(i, c.set(i % 3 === 2 ? '#f4c21a' : '#f07f12'));
    }
    festive.add(beads);
    const tikaMat = new THREE.MeshStandardMaterial({ color: '#d4111b', roughness: 0.5, emissive: '#5a0000', emissiveIntensity: 0.4 });
    materials.add(tikaMat);
    const tika = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 16, 10)), tikaMat);
    tika.scale.set(0.35, 1, 1);
    tika.position.set(-2.585, 0.0, 0.0);
    modules.fan.add(tika);
    festive.userData.tika = tika;
    tika.visible = false;
  }

  // ---- airflow streaks ----
  const N = low ? 560 : 1200;
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const aHead = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  const aDir = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  const aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const aLen = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  [aHead, aDir, aCol, aLen].forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
  quad.setAttribute('aHead', aHead);
  quad.setAttribute('aDir', aDir);
  quad.setAttribute('aCol', aCol);
  quad.setAttribute('aLen', aLen);
  quad.instanceCount = N;
  track(quad);
  const streakMat = new THREE.ShaderMaterial({
    vertexShader: STREAK_VERT,
    fragmentShader: STREAK_FRAG,
    uniforms: { uWidth: { value: low ? 0.016 : 0.012 }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
  materials.add(streakMat);
  const streaks = new THREE.Mesh(quad, streakMat);
  streaks.frustumCulled = false;
  streaks.renderOrder = 10;
  scene.add(streaks);

  // Particle state: type (0 bypass, 1 core), theta, lane, x, jitter.
  const pType = new Uint8Array(N);
  const pTh = new Float32Array(N);
  const pLane = new Float32Array(N);
  const pX = new Float32Array(N);
  const pJ = new Float32Array(N);
  const X_START = -5.2;
  const X_END_BYPASS = 4.6;
  const X_END_CORE = 5.6;
  const spawn = (i, anywhere) => {
    pType[i] = Math.random() < 0.6 ? 0 : 1;
    pTh[i] = Math.random() * TAU;
    pLane[i] = 0.08 + Math.random() * 0.84;
    pJ[i] = 0.8 + Math.random() * 0.4;
    const end = pType[i] ? X_END_CORE : X_END_BYPASS;
    pX[i] = anywhere ? X_START + Math.random() * (end - X_START) : X_START + Math.random() * 0.4;
  };
  for (let i = 0; i < N; i++) spawn(i, true);

  const radiusAt = (type, l, x) => {
    if (type === 0) {
      if (x < -2.98) {
        const t = clamp((x + 5.2) / 2.22, 0, 1);
        return lerp(lerp(0.95, 1.75, l), lerp(0.84, 1.49, l), smoothstep(t, 0, 1));
      }
      if (x < -1.55) return lerp(0.84, 1.49, l);
      if (x < 1.3) return lerp(rCowl(x) + 0.03, rNacIn(x) - 0.03, l);
      const lo = x < 2.95 ? rCowl(x) + 0.03 : 0.79 + (x - 2.95) * 0.015;
      const hi = 1.26 - (x - 1.3) * 0.035;
      return lerp(lo, hi, l);
    }
    if (x < -2.62) {
      const t = clamp((x + 5.2) / 2.58, 0, 1);
      return lerp(lerp(0.12, 0.8, l), lerp(0.12, 0.74, l), t);
    }
    if (x < -1.55) {
      const lo = x < -1.62 ? rSpin(x) + 0.03 : rHub(x) + 0.02;
      return lerp(lo, lerp(0.74, 0.76, (x + 2.62) / 1.07), l);
    }
    if (x < 2.95) {
      const lo = x < 2.5 ? rHub(x) + 0.015 : rCone(x) + 0.02;
      const hi = rTip(x) - 0.015;
      if (x > 0.42 && x < 0.93) return lerp(rLinerIn(x) + 0.02, rLinerOut(x) - 0.02, l);
      return lerp(lo, hi, l);
    }
    const lo = x < 3.46 ? rCone(x) + 0.02 : 0;
    return lerp(lo, 0.72 - (x - 2.95) * 0.05, l);
  };
  const speedAt = (type, x) => {
    if (type === 0) return x < -1.9 ? 1 : x < 1.3 ? 1.15 : 1.45;
    if (x < -1.55) return 1;
    if (x < 0.33) return lerp(0.95, 0.5, (x + 1.55) / 1.88);
    if (x < 0.97) return 0.42;
    if (x < 2.5) return lerp(0.75, 1.5, (x - 0.97) / 1.53);
    return 1.85;
  };
  const swirlAt = (type, x) => {
    if (x > -1.95 && x < -1.26) return 1.6; // fan adds swirl, OGVs take it out
    if (type === 1 && x > 0.42 && x < 0.93) return 2.2; // combustor swirlers
    if (type === 1 && x > 0.97 && x < 2.5) return -0.6;
    return 0;
  };
  const cCold = new THREE.Color();
  const cWarm = new THREE.Color();
  const cHot = new THREE.Color();
  const cExh = new THREE.Color();
  const cTmp = new THREE.Color();
  const colorAt = (type, x, out) => {
    if (type === 0 || x < -0.45) return out.copy(cCold);
    if (x < 0.42) return out.copy(cCold).lerp(cWarm, smoothstep(x, -0.45, 0.42));
    if (x < 0.97) return out.copy(cWarm).lerp(cHot, smoothstep(x, 0.42, 0.7));
    return out.copy(cHot).lerp(cExh, smoothstep(x, 0.97, 4.5));
  };

  let flowTime = 0;
  function updateStreaks(dt, flow, alphaScale) {
    const h = aHead.array;
    const d = aDir.array;
    const col = aCol.array;
    const len = aLen.array;
    for (let i = 0; i < N; i++) {
      const type = pType[i];
      let x = pX[i];
      const v = speedAt(type, x) * pJ[i];
      x += v * flow * dt;
      const end = type ? X_END_CORE : X_END_BYPASS;
      if (x > end) {
        spawn(i, false);
        x = pX[i];
      }
      pX[i] = x;
      const sw = swirlAt(type, x);
      pTh[i] += sw * flow * dt * 0.5;
      const th = pTh[i];
      const r = radiusAt(type, pLane[i], x);
      const r2 = radiusAt(type, pLane[i], x + 0.03);
      const cy = Math.cos(th);
      const sz = Math.sin(th);
      h[i * 3] = x;
      h[i * 3 + 1] = r * cy;
      h[i * 3 + 2] = r * sz;
      // direction: axial + radial + tangential (swirl)
      const dr = (r2 - r) / 0.03;
      const dt2 = sw * 0.5 * r / Math.max(0.2, v);
      const dx = 1;
      const dy = dr * cy - dt2 * sz;
      const dz = dr * sz + dt2 * cy;
      const inv = 1 / Math.hypot(dx, dy, dz);
      d[i * 3] = dx * inv;
      d[i * 3 + 1] = dy * inv;
      d[i * 3 + 2] = dz * inv;
      len[i] = clamp(0.05 + v * flow * 0.075, 0.05, 0.42);
      colorAt(type, x, cTmp);
      const fadeIn = smoothstep(x, X_START, X_START + 0.9);
      const fadeOut = 1 - smoothstep(x, end - 1.4, end);
      const hotBoost = type && x > 0.42 && x < 2.5 ? 1.15 : 1;
      col[i * 4] = cTmp.r;
      col[i * 4 + 1] = cTmp.g;
      col[i * 4 + 2] = cTmp.b;
      col[i * 4 + 3] = fadeIn * fadeOut * alphaScale * hotBoost * (0.55 + 0.45 * pJ[i] * pLane[i]);
    }
    aHead.needsUpdate = aDir.needsUpdate = aCol.needsUpdate = aLen.needsUpdate = true;
  }

  // ---- state ----
  const state = {
    stage: null,
    hover: null,
    selected: null,
    labels: [],
    cut: 0,
    cutTarget: 0,
    exploded: false,
    explode: 0,
    throttle: 0,
    n1: 0,
    started: false,
    flash: 0,
    theme: 'day',
    accent: new THREE.Color('#2f7a52'),
    festive: false,
    reduced,
    shift: 0,
    size: { w: 1, h: 1 },
  };
  const spools = { lp: 0, ip: 0, hp: 0 };
  const cam = { x: 0, y: 0, az: 0, el: 0, d: 10, ux: 0, uaz: 0, uel: 0 };
  const camGoal = { ...VIEWS.overview };
  let userAz = 0;
  let userEl = 0;
  let scrollAz = 0; // a gentle turntable turn tied to the page scroll
  let velAz = 0;
  let lastInteract = -1e9;
  Object.assign(cam, VIEWS.overview);

  function applyTheme() {
    const t = THEMES[state.theme] || THEMES.day;
    hemi.color.set(t.hemiSky);
    hemi.groundColor.set(t.hemiGround);
    hemi.intensity = t.hemi;
    key.color.set(t.key);
    key.intensity = t.keyI;
    rim.color.set(t.rim);
    rim.intensity = t.rimI;
    fill.color.set(t.fill);
    fill.intensity = t.fillI;
    scene.environmentIntensity = t.env;
    renderer.toneMappingExposure = t.exposure;
    [lineMat, dashMat, sectionMat].forEach((m) => m.color.set(t.line));
    lineMat.opacity = t.lineA;
    dashMat.opacity = t.lineA * 0.9;
    sectionMat.opacity = Math.min(0.85, t.lineA + 0.15);
    floorMat.color.set(t.floor);
    floorMat.opacity = t.floorA;
    shadowMat.opacity = t.shadowA;
    cCold.set(t.cold);
    cWarm.set(t.warm);
    cHot.set(t.hot);
    cExh.set(t.exhaust);
    streakMat.blending = t.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    streakMat.needsUpdate = true;
    blurMat.color.set(state.theme === 'night' ? '#8f99a6' : '#dfe4ea');
    pylonMat.opacity = state.theme === 'night' ? 0.4 : 0.55;
    dirty = true;
  }

  function fitDistance(d) {
    const aspect = state.size.w / Math.max(1, state.size.h);
    return aspect < 1.5 ? d * Math.pow(1.5 / aspect, 0.82) : d;
  }

  function setGoal() {
    const v = state.exploded ? VIEWS.exploded : VIEWS[state.stage] || VIEWS.overview;
    Object.assign(camGoal, v);
    if (state.exploded && state.stage) {
      const p = VIEWS[state.stage];
      camGoal.x = p.x + (state.stage === 'suck' ? -1.6 : state.stage === 'blow' ? 1.5 : state.stage === 'bang' ? 0.5 : -0.4);
      camGoal.d = p.d * 1.45;
      camGoal.az = p.az;
      camGoal.el = p.el;
    }
    userAz = 0;
    userEl = 0;
    if (state.reduced) snapCamera();
    dirty = true;
  }
  function snapCamera() {
    cam.x = camGoal.x;
    cam.y = camGoal.y;
    cam.az = camGoal.az + userAz;
    cam.el = camGoal.el + userEl;
    cam.d = camGoal.d;
  }

  // The figure keeps an info card at the lower left on wide screens, so the
  // drawing is shifted right and up a little (a lens shift, not a turn).
  function applyShift() {
    const { w, h } = state.size;
    if (state.shift) camera.setViewOffset(w, h, -state.shift * w, state.shift * 0.35 * h, w, h);
    else camera.clearViewOffset();
  }
  function placeCamera() {
    const d = fitDistance(cam.d);
    const ce = Math.cos(cam.el);
    camera.position.set(cam.x - d * ce * Math.sin(cam.az), cam.y + d * Math.sin(cam.el), d * ce * Math.cos(cam.az));
    camera.lookAt(cam.x, cam.y, 0);
  }

  // Highlights: an accent glow on the hovered/selected part and the stage.
  function applyHighlights(time) {
    const lit = new Set();
    if (state.stage) PARTS.forEach((p) => p.stage === state.stage && lit.add(p.id));
    const focus = state.hover || state.selected;
    partMats.forEach((list, id) => {
      const on = id === focus ? 1 : lit.has(id) ? 0.4 : 0;
      list.forEach((m) => {
        if (!m.emissive) return;
        const pulse = on ? on * (0.75 + 0.25 * Math.sin(time * 4)) : 0;
        if (pulse > 0) {
          m.emissive.copy(state.accent);
          m.emissiveIntensity = pulse * (state.theme === 'night' ? 0.5 : 0.32);
        } else if (m.userData.hot) {
          // combustor and HPT keep their heat glow (set in update)
        } else {
          m.emissive.copy(m.userData.baseEmissive || cTmp.set(0));
          m.emissiveIntensity = m.userData.baseEmissiveI;
        }
      });
    });
  }
  linerMat.userData.hot = true;
  hptMat.userData.hot = true;

  // ---- projection of label anchors ----
  const v3 = new THREE.Vector3();
  const axisPt = new THREE.Vector3();
  const anchorOut = [];
  function projectAnchors() {
    anchorOut.length = 0;
    const { w, h } = state.size;
    for (const id of state.labels) {
      const p = PARTS.find((q) => q.id === id);
      if (!p) continue;
      const ox = p.module ? modules[p.module].position.x : 0;
      v3.set(p.anchor[0] + ox, p.anchor[1], p.anchor[2]);
      if (p.id === 'shafts') v3.x = shafts.ip.mesh.position.x - 0.4;
      axisPt.set(v3.x, 0, 0);
      v3.project(camera);
      axisPt.project(camera);
      anchorOut.push({
        id,
        x: (v3.x * 0.5 + 0.5) * w,
        y: (-v3.y * 0.5 + 0.5) * h,
        ax: (axisPt.x * 0.5 + 0.5) * w,
        ay: (-axisPt.y * 0.5 + 0.5) * h,
        visible: v3.z < 1,
      });
    }
    return anchorOut;
  }

  // ---- loop ----
  let raf = 0;
  let active = false;
  let disposed = false;
  let last = performance.now();
  let dirty = true;
  let time = 0;
  const pxPerMetre = () => state.size.h / (2 * fitDistance(cam.d) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

  function update(dt) {
    time += dt;
    const k = state.reduced ? 1e3 : 1;
    // Spool: real engines take seconds to spool; so does this one.
    const n1Goal = state.started ? 0.22 + 0.76 * state.throttle : 0;
    const rate = n1Goal > state.n1 ? (state.started && state.n1 < 0.2 ? 0.55 : 0.85) : 0.6;
    const prevN1 = state.n1;
    state.n1 = state.reduced ? n1Goal : damp(state.n1, n1Goal, rate, dt);
    if (prevN1 < 0.12 && state.n1 >= 0.12 && !state.reduced) state.flash = 1;
    state.flash = Math.max(0, state.flash - dt * 1.4);

    state.cut = damp(state.cut, state.cutTarget, 5 * k, dt);
    state.explode = damp(state.explode, state.exploded ? 1 : 0, 3.2 * k, dt);
    const e = smoothstep(state.explode, 0, 1);
    Object.entries(MODULES).forEach(([id, m]) => {
      modules[id].position.x = m.dx * e;
      if (m.ghost && ghostMats.has(id)) {
        const op = lerp(1, id === 'pylon' ? 0.06 : 0.1, e);
        ghostMats.get(id).forEach((mm) => {
          const base = mm === pylonMat ? (state.theme === 'night' ? 0.4 : 0.55) : 1;
          mm.opacity = Math.min(base, op);
          mm.depthWrite = op > 0.98 && mm !== pylonMat;
        });
      }
    });
    modules.pylon.visible = e < 0.98;
    Object.values(shafts).forEach((s) => {
      const a = s.from[1] + modules[s.from[0]].position.x;
      const b = s.to[1] + modules[s.to[0]].position.x;
      s.mesh.position.x = (a + b) / 2;
      s.mesh.scale.x = b - a;
    });

    // Cutaway wedge, from the intake backwards.
    cutX = lerp(lerp(-3.3, -5.7, e), lerp(3.7, 5.9, e), state.cut);
    clipX.constant = -cutX;
    lineClip.constant = cutX;

    // Spools: visual speeds, kept below wagon-wheel strobing.
    const n1 = state.n1;
    if (!state.reduced) {
      spools.lp += n1 * 7.5 * dt;
      spools.ip += n1 * 11 * dt;
      spools.hp += n1 * 15 * dt;
    }
    fan.rotation.x = spools.lp;
    rotors.forEach((r) => (r.mesh.rotation.x = spools[r.spool]));
    blurMat.opacity = smoothstep(n1, 0.45, 1) * 0.42;
    blurDisc.rotation.x = spools.lp * 0.13;

    // Combustor: lit above ~12% N1, brighter with throttle, a flash at light-up.
    const lit = smoothstep(n1, 0.1, 0.2);
    const heat = lit * (0.35 + 0.65 * smoothstep(n1, 0.22, 0.98)) + state.flash * 0.9;
    flameMat.uniforms.uGlow.value = heat * (state.theme === 'night' ? 1.5 : 1.25);
    flameMat.uniforms.uTime.value = time;
    glow.intensity = heat * 9;
    linerMat.emissive.set('#ff6a1f');
    linerMat.emissiveIntensity = heat * 0.55;
    hptMat.emissive.set('#ff5a1a');
    hptMat.emissiveIntensity = heat * 0.18;

    // Flow.
    const flow = state.reduced ? 0 : (0.25 + 2.6 * n1) * smoothstep(n1, 0.02, 0.18);
    flowTime += dt * flow;
    const visible = (1 - e) * smoothstep(n1, 0.03, 0.2) * (0.55 + 0.45 * n1) * (THEMES[state.theme] || THEMES.day).streakA;
    streakMat.uniforms.uAlpha.value = state.reduced ? (1 - e) * 0.7 : visible;
    streaks.visible = streakMat.uniforms.uAlpha.value > 0.01;
    if (streaks.visible && (!state.reduced || dirty)) updateStreaks(state.reduced ? 0 : dt, flow, 1);

    // Festive bits.
    festive.visible = state.festive;
    festive.userData.tika.visible = state.festive;

    // Camera.
    const idle = time - lastInteract > 6 && !state.reduced;
    if (!state.reduced) {
      if (Math.abs(velAz) > 0.0001) {
        userAz += velAz;
        velAz *= Math.pow(0.0025, dt);
      }
      const sway = idle ? Math.sin(time * 0.16) * 0.1 : 0;
      cam.x = damp(cam.x, camGoal.x, 2.4, dt);
      cam.y = damp(cam.y, camGoal.y, 2.4, dt);
      cam.az = damp(cam.az, camGoal.az + userAz + scrollAz + sway, 3, dt);
      cam.el = damp(cam.el, clamp(camGoal.el + userEl, -0.35, 1.25), 3, dt);
      cam.d = damp(cam.d, camGoal.d, 2.4, dt);
    } else snapCamera();
    placeCamera();
    applyHighlights(time);
  }

  function frame(now) {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    onFrame?.(api);
    dirty = false;
    if (active && !state.reduced) raf = requestAnimationFrame(frame);
  }
  function kick() {
    dirty = true;
    if (!raf && !disposed && (active || state.reduced)) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  // ---- picking ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(px, py) {
    const { w, h } = state.size;
    ndc.set((px / w) * 2 - 1, -(py / h) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    for (const hit of hits) {
      const o = hit.object;
      const p = hit.point;
      if (o.userData.clipped && p.y > 0 && p.z > 0 && p.x < cutX) continue;
      if (state.explode > 0.5 && o.material?.opacity < 0.5) continue;
      return o.userData.part || null;
    }
    return null;
  }

  const api = {
    get state() {
      return state;
    },
    get n1() {
      return state.n1;
    },
    pxPerMetre,
    projectAnchors,
    resize(w, h) {
      state.size = { w: Math.max(1, w), h: Math.max(1, h) };
      camera.aspect = state.size.w / state.size.h;
      applyShift();
      camera.updateProjectionMatrix();
      renderer.setSize(state.size.w, state.size.h, false);
      kick();
    },
    setActive(on) {
      active = on;
      if (on) kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    setReduced(on) {
      state.reduced = on;
      if (on) snapCamera();
      kick();
    },
    start() {
      state.started = true;
      if (state.reduced) state.n1 = 0.22 + 0.76 * state.throttle;
      kick();
    },
    setStage(stage) {
      state.stage = stage;
      setGoal();
      kick();
    },
    setLabels(ids) {
      state.labels = ids;
      kick();
    },
    setHover(id) {
      state.hover = id;
      kick();
    },
    setSelected(id) {
      state.selected = id;
      kick();
    },
    setCut(v) {
      state.cutTarget = clamp(v, 0, 1);
      kick();
    },
    setExploded(on) {
      state.exploded = on;
      setGoal();
      kick();
    },
    setThrottle(v) {
      state.throttle = clamp(v, 0, 1);
      kick();
    },
    setTheme(theme) {
      state.theme = theme === 'night' ? 'night' : 'day';
      applyTheme();
      kick();
    },
    setAccent(color) {
      try {
        state.accent.set(color);
      } catch {
        /* keep the previous accent */
      }
      kick();
    },
    setScroll(p) {
      scrollAz = (clamp(p, 0, 1) - 0.5) * -0.5;
      kick();
    },
    setShift(v) {
      state.shift = clamp(v, -0.3, 0.3);
      applyShift();
      camera.updateProjectionMatrix();
      kick();
    },
    setFestive(on) {
      state.festive = on;
      kick();
    },
    orbit(dAz, dEl) {
      userAz += dAz;
      userEl = clamp(userEl + dEl, -0.7, 0.9);
      lastInteract = time;
      kick();
    },
    fling(v) {
      velAz = clamp(v, -0.08, 0.08);
      lastInteract = time;
    },
    touch() {
      lastInteract = time;
    },
    resetView() {
      userAz = 0;
      userEl = 0;
      velAz = 0;
      kick();
    },
    pick,
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };

  applyTheme();
  setGoal();
  snapCamera();
  return api;
}
