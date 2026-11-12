import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSkyEnvironment } from './airliner';
import {
  createEnhancedA350,
  createQuadFreighter747,
  createRegionalTurboprop,
  createTwinOtterStol,
  createExecutiveBizjet,
  createSupersonicDelta,
  createRescueHelicopter,
  createEvtolAirTaxi,
} from './airportFleet';
import { observationTraffic } from './trafficSchedule';
import { sampleAirportFlight, TAXI_ROUTES, AIRPORT_METRES_PER_UNIT } from './airportMotion';
import { skyColors, mix } from '../components/hero/sky';
import { getWorld } from '../lib/world';
import { getState } from '../lib/store';
import { createAdaptiveDpr, optimalDpr } from '../lib/perf';

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const srgb = (rgb) =>
  new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w, h, draw, { repeat = null, isSrgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

function buildGrassTex() {
  const rand = rng(108);
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#587552';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = (x / 64) % 2 ? 'rgba(255,255,230,0.036)' : 'rgba(0,28,0,0.036)';
        g.fillRect(x, 0, 64, h);
      }
      const img = g.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rand() - 0.5) * 20;
        d[i] += n * 0.8;
        d[i + 1] += n;
        d[i + 2] += n * 0.5;
      }
      g.putImageData(img, 0, 0);
    },
    { repeat: [28, 24] },
  );
}

function buildAsphaltTex() {
  const rand = rng(2709);
  return canvasTex(
    256,
    1024,
    (g, w, h) => {
      g.fillStyle = '#2d363c';
      g.fillRect(0, 0, w, h);
      const img = g.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rand() - 0.5) * 28;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n;
      }
      g.putImageData(img, 0, 0);
      for (const cx of [w * 0.34, w * 0.66]) {
        const grad = g.createLinearGradient(cx - 34, 0, cx + 34, 0);
        grad.addColorStop(0, 'rgba(10,12,14,0)');
        grad.addColorStop(0.5, 'rgba(10,12,14,0.42)');
        grad.addColorStop(1, 'rgba(10,12,14,0)');
        g.fillStyle = grad;
        g.fillRect(cx - 34, 0, 68, h);
      }
    },
    { repeat: [1, 16] },
  );
}

function buildApronConcreteTex() {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#96a1a0';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(35,44,48,0.22)';
      g.lineWidth = 2;
      for (let i = 0; i <= w; i += 64) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, h);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i);
        g.lineTo(w, i);
        g.stroke();
      }
    },
    { repeat: [24, 14] },
  );
}

function buildNumeralTex() {
  return canvasTex(512, 256, (g) => {
    g.clearRect(0, 0, 512, 256);
    g.fillStyle = '#f4f6f0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 110px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    g.fillText('27L', 128, 128);
    g.fillText('09R', 384, 128);
  });
}

function buildWindsockTex() {
  return canvasTex(64, 256, (g, w, h) => {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#f4f1ea' : '#f05a1a';
      g.fillRect(0, (i * h) / 5, w, h / 5 + 1);
    }
  });
}

function buildHimalayaTex() {
  const rand = rng(8848);
  return canvasTex(
    2048,
    256,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const peaks = Array.from({ length: 28 }, () => ({
        x: rand() * w,
        hh: 0.38 + rand() * 0.58,
        ww: 42 + rand() * 115,
      }));
      const top = (x) => {
        let y = 0.2 + 0.06 * Math.sin(x * 0.004) + 0.04 * Math.sin(x * 0.013 + 1);
        for (const p of peaks) {
          const dd = Math.abs(x - p.x) / p.ww;
          if (dd < 1) y = Math.max(y, p.hh * (1 - dd) ** 1.3);
        }
        y += (Math.abs(Math.sin(x * 0.09)) - 0.5) * 0.025;
        return h - 10 - y * (h - 28);
      };
      const grad = g.createLinearGradient(0, 24, 0, h);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.6, 'rgba(255,255,255,0.78)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, top(x));
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    },
    { isSrgb: false },
  );
}

export function createAirportScene(
  canvas,
  { onTraffic, onSelect, onHover, onSuvUpdate, onZoomChange, reducedMotion = false } = {},
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const adaptiveDpr = createAdaptiveDpr(renderer, { min: 0.85, max: optimalDpr(1.65, 1.35, 1.05) });
  let canvasW = 0;
  let canvasH = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, 1, 0.15, 2600);

  const mats = [];
  const geos = new Set();
  const textures = [];
  const keepTex = (t) => {
    textures.push(t);
    return t;
  };
  const material = (color, roughness = 0.6, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mats.push(m);
    return m;
  };

  const skyEnv = createSkyEnvironment(renderer, { size: 64 });
  scene.environment = skyEnv.texture;

  const hemi = new THREE.HemisphereLight('#d6ebef', '#424c3b', 1.88);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff0d6', 3.15);
  sun.position.set(-70, 120, 80);
  scene.add(sun);

  // Sky Dome Shader
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#4a7bb8') },
      uMid: { value: new THREE.Color('#8cb5d8') },
      uHorizon: { value: new THREE.Color('#d2e2ec') },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.55, 0.5).normalize() },
      uSunColor: { value: new THREE.Color('#ffe6be') },
      uSunVis: { value: 1.0 },
      uStars: { value: 0.0 },
      uHaze: { value: new THREE.Color('#e6d4b8') },
      uHazeAmt: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uHorizon, uSunDir, uSunColor, uHaze;
      uniform float uSunVis, uStars, uHazeAmt;
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
        col = mix(col, uTop, smoothstep(0.22, 0.86, h));
        float s = max(dot(d, uSunDir), 0.0);
        col += uSunColor * (pow(s, 700.0) * 3.5 + pow(s, 14.0) * 0.34 + pow(s, 3.0) * 0.08) * uSunVis;
        float band = exp(-max(h, 0.0) * 13.0);
        col = mix(col, uHaze, band * uHazeAmt);
        col += uSunColor * band * pow(s, 2.0) * 0.24 * uSunVis;
        vec3 cell = floor(d * 400.0);
        float st = step(0.998, hash(cell)) * smoothstep(0.06, 0.32, h) * uStars;
        col += vec3(st * (0.65 + 0.35 * hash(cell + 2.7)));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mats.push(skyMat);
  const skyDomeGeo = new THREE.SphereGeometry(1500, 32, 16);
  geos.add(skyDomeGeo);
  const skyDome = new THREE.Mesh(skyDomeGeo, skyMat);
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // Himalayan Snow-Line Horizon Arc
  const snowTex = keepTex(buildHimalayaTex());
  const snowArcMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    alphaMap: snowTex,
    transparent: true,
    opacity: 0.68,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  mats.push(snowArcMat);
  const snowArcGeo = new THREE.CylinderGeometry(860, 860, 145, 48, 1, true, -Math.PI * 0.35, Math.PI * 0.7);
  geos.add(snowArcGeo);
  const snowArc = new THREE.Mesh(snowArcGeo, snowArcMat);
  snowArc.position.set(40, 62, 0);
  snowArc.renderOrder = -5;
  scene.add(snowArc);

  // Surface & Architectural Materials
  const grassTex = keepTex(buildGrassTex());
  const grass = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0 });
  mats.push(grass);

  const asphaltTex = keepTex(buildAsphaltTex());
  const rwyAsphalt = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.86, metalness: 0.06 });
  mats.push(rwyAsphalt);

  const apronTex = keepTex(buildApronConcreteTex());
  const apron = new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.82, metalness: 0.04 });
  mats.push(apron);

  const asphalt = material('#2f3b42', 0.92);
  const pearl = material('#e6eae4', 0.34, 0.08);
  const copper = material('#cfd5c6', 0.22, 0.68);
  const steel = material('#8c969e', 0.28, 0.78);
  const dark = material('#14353b', 0.28, 0.44);
  const gold = material('#dfb968', 0.25, 0.76);
  const yellow = material('#f4cf58', 0.45);
  const white = material('#f1f4ed', 0.42);
  const crimson = material('#c93b2d', 0.34, 0.24);
  const loungeGlow = material('#ffe9be', 0.4);
  loungeGlow.emissive.set('#ffcf7c');
  loungeGlow.emissiveIntensity = 0.65;
  const cyanVerti = material('#38f2d0', 0.25, 0.5);
  cyanVerti.emissive.set('#22d3ee');
  cyanVerti.emissiveIntensity = 0.85;
  const mountainRock = material('#384954', 0.92, 0.05);
  const mountainSnow = material('#eef4fa', 0.52, 0.1);
  const glass = material('#3b7382', 0.09, 0.82);
  glass.emissive.set('#ffd089');
  glass.emissiveIntensity = 0.16;

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
  const coneGeo = new THREE.ConeGeometry(1, 1, 10);
  const peakGeo = new THREE.ConeGeometry(1, 1, 6);
  const domeGeo = new THREE.SphereGeometry(1, 18, 12, 0, TAU, 0, Math.PI / 2);
  [boxGeo, cylGeo, coneGeo, peakGeo, domeGeo].forEach((g) => geos.add(g));

  function mesh(geo, m, x, y, z, sx, sy, sz, parent = scene) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    parent.add(o);
    return o;
  }
  const box = (m, x, y, z, w, h, d, parent) => mesh(boxGeo, m, x, y, z, w, h, d, parent);
  const cylinder = (m, x, y, z, r, h, parent) => mesh(cylGeo, m, x, y, z, r, h, r, parent);

  // Airfield Ground & Aprons (Main Concourse, East Regional/STOL/Vertiport, West Cargo & Engineering Hangar, VIP FBO)
  box(grass, 30, -0.35, 20, 1180, 0.6, 980);
  box(apron, 50, 0.08, 36, 152, 0.08, 66); // Main International Terminal Apron
  box(apron, 146, 0.08, 26, 66, 0.08, 54); // East Regional / STOL / Vertiport / Helipad Apron
  box(apron, -48, 0.08, 36, 78, 0.08, 58); // West Cargo, Hangar & Executive FBO Ramp

  // Additive Airfield Light Cloud (550+ runway, approach, taxiway, apron & obstruction lights)
  const lp = [];
  const lc = [];
  const ls = [];
  const addLight = (x, y, z, hex, size) => {
    const c = new THREE.Color(hex);
    lp.push(x, y, z);
    lc.push(c.r, c.g, c.b);
    ls.push(size);
  };

  function buildRunway(z, length, width, isPrimary = false) {
    box(rwyAsphalt, 30, 0.085, z, length, 0.085, width);
    // Paved shoulders
    box(asphalt, 30, 0.072, z, length + 4, 0.06, width + 2.2);
    for (let x = -length / 2 + 42; x < length / 2 + 18; x += 8) {
      box(white, x, 0.132, z, 4.0, 0.006, 0.22);
      addLight(x, 0.18, z, '#fff6dc', 1.4);
    }
    for (const side of [-1, 1]) {
      box(white, 30, 0.132, z + side * (width / 2 - 0.42), length, 0.006, 0.15);
      for (let x = -length / 2 + 30; x <= length / 2 + 30; x += 6.5) {
        addLight(x, 0.22, z + side * (width / 2 + 0.35), side < 0 ? '#9cd8ff' : '#fff3d1', 2.2);
      }
    }
    for (const endSign of [-1, 1]) {
      const thrX = 30 + endSign * (length / 2 - 8);
      for (let i = -3; i <= 3; i++) {
        box(white, thrX, 0.132, z + i * 0.65, 4.8, 0.006, 0.28);
      }
      for (let k = -4; k <= 4; k++) {
        addLight(thrX - endSign * 3.2, 0.22, z + k * 0.68, endSign < 0 ? '#3dff8b' : '#ff4238', 2.6);
      }
      const aimX = thrX - endSign * 22;
      box(white, aimX, 0.132, z - 1.55, 6.5, 0.006, 0.85);
      box(white, aimX, 0.132, z + 1.55, 6.5, 0.006, 0.85);
    }
    if (isPrimary) {
      for (const tdX of [-36, -24, -12, 82, 94]) {
        box(white, tdX, 0.132, z - 1.35, 3.2, 0.006, 0.42);
        box(white, tdX, 0.132, z + 1.35, 3.2, 0.006, 0.42);
      }
      // 4-Box PAPI Housing + Lights
      for (let i = 0; i < 4; i++) {
        const pz = z - width / 2 - 1.3 - i * 0.72;
        box(crimson, -28, 0.18, pz, 0.42, 0.2, 0.34);
        const isWhite = i < 2;
        addLight(-28, 0.3, pz, isWhite ? '#fff8e8' : '#ff382e', 3.4);
      }
    }
  }

  buildRunway(-14, 232, 7.4, true); // Primary Runway 27L / 09L
  buildRunway(135, 198, 6.2, false); // Parallel Departure Runway 09R / 27R

  // Painted Runway Numerals
  const numTex = keepTex(buildNumeralTex());
  const numMat = new THREE.MeshLambertMaterial({
    map: numTex,
    transparent: true,
    alphaTest: 0.4,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  mats.push(numMat);
  const makeNumPlate = (u0, rotY, x, z) => {
    const g = new THREE.PlaneGeometry(3.9, 2.9);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5);
    g.rotateX(-Math.PI / 2);
    g.rotateY(rotY);
    g.translate(x, 0.136, z);
    geos.add(g);
    scene.add(new THREE.Mesh(g, numMat));
  };
  makeNumPlate(0, -Math.PI / 2, -68, -14);
  makeNumPlate(0.5, Math.PI / 2, 128, -14);
  makeNumPlate(0.5, -Math.PI / 2, -52, 135);
  makeNumPlate(0, Math.PI / 2, 112, 135);

  // Category III Approach Lighting System + East ILS Localizer Antenna Array
  for (let x = -88; x >= -160; x -= 8) {
    box(dark, x, 0.15, -14, 0.24, 0.26, 4.4);
    for (const dz of [-1.6, -0.8, 0, 0.8, 1.6]) {
      addLight(x, 0.32, -14 + dz, '#fff7e2', 2.5);
    }
  }
  // Red/White ILS Localizer Log-Periodic Antenna Array beyond east end of 27L (x = 152, z = -14)
  box(crimson, 152, 0.45, -14, 0.35, 0.7, 11.5);
  for (let lz = -5; lz <= 5; lz += 1.25) {
    box(white, 152, 0.95, -14 + lz, 0.9, 0.08, 0.12);
  }
  addLight(152, 1.3, -19.5, '#ff3b30', 2.0);
  addLight(152, 1.3, -8.5, '#ff3b30', 2.0);

  // Parallel Taxiway Alpha, West Cargo Link, High-Speed Turnoffs & Illuminated ICAO Hold-Short Signs
  box(asphalt, 32, 0.07, 5, 236, 0.1, 3.6);
  box(yellow, 32, 0.126, 5, 234, 0.006, 0.12);
  for (let x = -82; x <= 148; x += 11) {
    addLight(x, 0.2, 5 - 1.9, '#3b82f6', 1.75);
    addLight(x, 0.2, 5 + 1.9, '#3b82f6', 1.75);
  }
  for (const x of [-68, -42, -12, 10, 36, 78, 109]) {
    box(asphalt, x, 0.07, -4, 3.5, 0.1, 19);
    box(yellow, x, 0.126, -4, 0.12, 0.006, 19);
    box(crimson, x, 0.129, -9.2, 3.2, 0.006, 0.36);
    box(yellow, x, 0.131, -8.7, 3.2, 0.006, 0.22);
    // ICAO Runway Hold-Short Signboard beside taxiway
    box(crimson, x + 2.45, 0.34, -8.8, 0.18, 0.36, 0.95);
    box(yellow, x - 2.45, 0.32, -7.8, 0.16, 0.32, 0.8);
    addLight(x - 1.85, 0.22, -9.0, '#ff9e2c', 2.1);
    addLight(x + 1.85, 0.22, -9.0, '#ff9e2c', 2.1);
  }
  // Apron Taxi Lead-in Lines for VIP Gate A1, West Cargo, Hangar & Executive FBO
  for (const lx of [-66, -48, -26, 10]) {
    box(asphalt, lx, 0.075, 11, 3.6, 0.1, 13);
    box(yellow, lx, 0.131, 13, 0.13, 0.008, 16);
  }

  // East Apron Stand Markings, Vertiport V-01 (x=114, z=23) & Rescue Helipad H-02 (x=166, z=23)
  for (const x of [132, 150]) {
    box(yellow, x, 0.17, 25, 0.09, 0.015, 15);
    box(yellow, x, 0.17, 28, 6.2, 0.015, 0.1);
  }
  // Vertiport V-01 Pad
  cylinder(dark, 114, 0.12, 23, 5.4, 0.08);
  cylinder(cyanVerti, 114, 0.165, 23, 4.4, 0.02);
  cylinder(dark, 114, 0.175, 23, 4.0, 0.02);
  box(cyanVerti, 114 - 0.9, 0.19, 23, 0.32, 0.01, 2.2);
  box(cyanVerti, 114 + 0.9, 0.19, 23, 0.32, 0.01, 2.2);
  box(cyanVerti, 114, 0.19, 23, 1.8, 0.01, 0.32);
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * TAU;
    addLight(114 + Math.cos(ang) * 5.0, 0.25, 23 + Math.sin(ang) * 5.0, '#38f2d0', 2.4);
  }

  // Search & Rescue Helipad H-02 (x = 166, z = 23)
  cylinder(dark, 166, 0.12, 23, 4.6, 0.08);
  cylinder(yellow, 166, 0.165, 23, 3.8, 0.02);
  cylinder(dark, 166, 0.175, 23, 3.4, 0.02);
  box(crimson, 166, 0.19, 23, 2.1, 0.01, 0.55);
  box(crimson, 166, 0.19, 23, 0.55, 0.01, 2.1);
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * TAU;
    addLight(166 + Math.cos(ang) * 4.3, 0.25, 23 + Math.sin(ang) * 4.3, '#fbbf24', 2.2);
  }

  function ribbon(points, width, y, m) {
    const positions = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * (width / 2);
      const nz = (dx / len) * (width / 2);
      positions.push(
        a.x + nx, y, a.z + nz,
        b.x + nx, y, b.z + nz,
        a.x - nx, y, a.z - nz,
        b.x + nx, y, b.z + nz,
        b.x - nx, y, b.z - nz,
        a.x - nx, y, a.z - nz,
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
    g.computeVertexNormals();
    geos.add(g);
    scene.add(new THREE.Mesh(g, m));
  }
  for (const points of TAXI_ROUTES) {
    ribbon(points, 3.5, 0.121, asphalt);
    ribbon(points, 0.1, 0.125, yellow);
  }

  // ---- Grand International Terminal Architecture ----------------------------
  // Warm interior lounge deck visible through the sloped curtain-wall glass
  box(dark, 50, 3.6, 58.5, 114, 7.2, 19);
  box(loungeGlow, 50, 2.2, 50.2, 108, 2.8, 1.4);
  box(loungeGlow, 50, 5.4, 50.6, 104, 1.9, 1.2);
  box(glass, 50, 3.9, 48.6, 112, 6.6, 0.18);

  // Exposed Architectural Diagrid Steel V-Columns along the Curtain Wall
  for (let x = -4; x <= 104; x += 6) {
    const vLeft = box(pearl, x - 1.3, 3.8, 48.2, 0.22, 7.6, 0.35);
    vLeft.rotation.z = -0.32;
    const vRight = box(pearl, x + 1.3, 3.8, 48.2, 0.22, 7.6, 0.35);
    vRight.rotation.z = 0.32;
    box(pearl, x, 3.6, 68.1, 0.24, 7.2, 0.32);
  }

  // Sweeping Wave Canopy Roof with Cantilevered Eaves
  for (let x = -6; x <= 106; x += 2) {
    const u = (x + 6) / 112;
    const y = 7.6 + 3.2 * Math.sin(u * Math.PI) + 0.6 * Math.sin(u * Math.PI * 3);
    box(glass, x, 7.1 + (y - 7.1) / 2, 48.6, 1.96, Math.max(0.1, y - 6.9), 0.12);
    const roof = box(copper, x, y, 57.5, 2.28, 0.3, 24.5);
    roof.rotation.z = Math.cos(u * Math.PI) * 0.088;
  }

  // Mithila-Patan Heritage Crown, 3 Ornate Marble Chhatri Domes & Botanical Skygarden
  box(gold, 50, 8.25, 45.8, 114, 0.28, 0.42);
  box(gold, 50, 11.0, 58, 38, 0.26, 17.5);
  for (const dx of [-14, 0, 14]) {
    cylinder(pearl, 50 + dx, 10.6, 54, 2.5, 0.9);
    mesh(domeGeo, pearl, 50 + dx, 11.1, 54, 2.35, 2.0, 2.35);
    cylinder(gold, 50 + dx, 13.5, 54, 0.14, 1.25);
    addLight(50 + dx, 14.2, 54, '#ffd98a', 2.6);
  }
  box(glass, 50, 7.9, 58, 35, 3.1, 15);
  box(pearl, 50, 9.5, 58, 37, 0.26, 16.5);
  box(grass, 50, 9.7, 58, 33, 0.14, 14);
  for (let x = 36; x <= 64; x += 3.5) {
    cylinder(dark, x, 9.9, 59, 0.14, 0.7);
    mesh(coneGeo, grass, x, 10.55, 59, 0.88, 1.4, 0.88);
  }

  // High-Mast Apron Floodlight Towers
  for (const fx of [-6, 18, 42, 66, 90, 112]) {
    cylinder(steel, fx, 8.0, 46.5, 0.18, 16);
    box(dark, fx, 16.1, 46.2, 2.2, 0.42, 0.6);
    addLight(fx, 15.9, 45.7, '#ffe2a8', 9.2);
  }

  // ---- Passenger Piers & Glass Articulated Aerobridges (Gates A1..A5) -------
  const gateParkedA350s = [];
  let vipJetbridge = null;
  for (let i = 0; i < 5; i++) {
    const x = 9 + i * 21;
    box(glass, x, 2.4, 37, 5.4, 3.4, 24);
    box(loungeGlow, x, 2.1, 37, 3.8, 2.2, 22);
    box(pearl, x, 4.15, 37, 5.8, 0.28, 24.4);
    box(gold, x, 4.48, 25.1, i === 0 ? 6.6 : 4.4, 0.36, 0.85);
    if (i === 0) {
      box(crimson, x + 1, 0.134, 18.5, 1.6, 0.015, 8.2);
    }
    for (let z = 27; z < 47; z += 3) box(pearl, x, 2.2, z, 0.2, 4.2, 0.2);
    box(yellow, x + 1, 0.17, 16, 0.09, 0.015, 9.5);
    box(yellow, x + 1, 0.17, 18, 5.2, 0.015, 0.09);

    if (i === 0) {
      vipJetbridge = new THREE.Group();
      vipJetbridge.position.set(x, 1.55, 25);
      const arm = box(glass, 1.8, 0, -2.2, 7.6, 1.15, 1.35, vipJetbridge);
      arm.rotation.y = 0.35;
      box(pearl, 1.8, 0.62, -2.2, 7.7, 0.14, 1.45, vipJetbridge).rotation.y = 0.35;
      box(pearl, 4.8, 0, -3.5, 1.95, 1.45, 2.05, vipJetbridge);
      cylinder(steel, 3.9, -0.95, -3.1, 0.14, 1.5, vipJetbridge);
      scene.add(vipJetbridge);
    } else {
      const arm = box(glass, x + 2, 1.55, 23, 8.0, 1.15, 1.35);
      arm.rotation.y = 0.35;
      box(pearl, x + 2, 2.18, 23, 8.1, 0.14, 1.45).rotation.y = 0.35;
      box(pearl, x + 5.3, 1.55, 21.8, 1.95, 1.45, 2.05);
      cylinder(steel, x + 4.3, 0.65, 22.1, 0.14, 1.5);
    }
  }

  // Gate-Docked Interactive Widebodies at Gates A2 & A4 + Regional Turboprop at Gate A3!
  const gateSpecs = [
    {
      call: '9N-KTM',
      gateIndex: 1,
      tint: '#dbeafe',
      from: 'London Heathrow',
      to: 'Kathmandu (Gate A2)',
      modelName: 'Airbus A350-900 · Himalayan Glacier Livery',
      status: 'BOARDING GATE A2',
    },
    {
      call: '9N-PTN',
      gateIndex: 3,
      tint: '#fde68a',
      from: 'Singapore (SIN)',
      to: 'Kathmandu (Gate A4)',
      modelName: 'Airbus A350-900 · Mithila Saffron Livery',
      status: 'TURNAROUND GATE A4',
    },
  ];
  gateSpecs.forEach((spec) => {
    const gx = 9 + spec.gateIndex * 21 + 1;
    const p = createEnhancedA350({ tintHex: spec.tint, mats, geos });
    p.group.scale.setScalar(1.72);
    p.group.position.set(gx, 0.86, 15);
    p.group.rotation.y = -Math.PI / 2;
    p.setGear(1);
    p.group.userData.call = spec.call;
    scene.add(p.group);
    gateParkedA350s.push({ plane: p, spec, x: gx, y: 0.86, z: 15 });
  });

  // Twin ARFF Fire Tenders flanking VIP Gate A1
  for (const side of [-1, 1]) {
    const fx = 10 + side * 7.5;
    const fz = 13.5;
    box(crimson, fx, 0.56, fz, 2.6, 0.9, 1.18);
    box(yellow, fx + side * -0.5, 1.1, fz, 0.98, 0.36, 0.94);
    box(gold, fx, 1.24, fz, 0.4, 0.28, 0.4);
    addLight(fx, 1.38, fz, '#ff5938', 2.3);
  }

  // ---- West Sector: Suvmith Air Engineering Megahangar, Cargo Terminal & VIP FBO ----
  // Wide-span Arch-Truss Maintenance Megahangar (x = -32, z = 54)
  box(pearl, -32, 5.2, 55, 36, 10.4, 23);
  mesh(domeGeo, copper, -32, 10.3, 55, 18.5, 2.6, 12);
  box(gold, -32, 9.6, 43.4, 34, 0.48, 0.36);
  box(dark, -32, 4.4, 43.5, 29, 8.8, 0.25); // Open hangar bay
  // Interior overhead yellow gantry crane beam
  box(yellow, -32, 8.1, 47, 27, 0.38, 0.45);
  addLight(-32, 8.6, 44.5, '#ffe0a8', 9.5);

  // West Cargo Warehouse & K-Loader Lift at Stand C1 (x = -66, z = 48)
  box(dark, -68, 3.2, 54, 28, 6.4, 16);
  box(gold, -68, 6.5, 54, 29, 0.35, 16.8);
  box(yellow, -66, 0.55, 32.2, 2.8, 0.75, 1.9); // Cargo K-loader scissor platform in front of 747-8F nose!

  // Executive VIP FBO Lounge (x = -76, z = 28)
  box(pearl, -82, 2.1, 32, 12, 4.2, 14);
  box(glass, -75.9, 2.1, 32, 0.16, 3.6, 12.5);
  box(gold, -82, 4.35, 32, 13, 0.26, 15);

  // Aviation Fuel Farm Spherical / Cylindrical Tanks
  for (const tx of [-92, -104]) {
    cylinder(pearl, tx, 2.8, 54, 4.4, 5.6);
    cylinder(crimson, tx, 5.7, 54, 4.5, 0.36);
    addLight(tx, 6.4, 54, '#ff3b30', 1.9);
  }

  // ---- Hyperboloid Lattice ATC Control Tower (x = 115, z = 54) --------------
  cylinder(pearl, 115, 10.5, 54, 2.1, 21);
  // Structural diagonal lattice ribs around tower shaft
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * TAU;
    const rx = 115 + Math.cos(ang) * 2.45;
    const rz = 54 + Math.sin(ang) * 2.45;
    const rib = box(pearl, rx, 10.5, rz, 0.22, 20.5, 0.22);
    rib.rotation.y = -ang;
    rib.rotation.z = 0.12;
  }
  cylinder(gold, 115, 17.6, 54, 3.9, 0.48);
  cylinder(dark, 115, 20.4, 54, 5.4, 2.8);
  cylinder(loungeGlow, 115, 21.6, 54, 4.2, 1.6);
  cylinder(glass, 115, 21.8, 54, 5.85, 2.45);
  cylinder(copper, 115, 23.6, 54, 6.5, 0.52);
  cylinder(pearl, 115, 25.4, 54, 0.14, 3.2);
  addLight(115, 27.3, 54, '#ff3b30', 4.0);

  // East Regional & STOL Terminal Concourse (x = 147, z = 44)
  box(dark, 147, 2.5, 45, 46, 5.0, 14);
  box(glass, 147, 2.6, 37.9, 44, 4.1, 0.14);
  box(pearl, 147, 5.15, 45, 48, 0.36, 16);
  for (let x = 126; x <= 168; x += 4) box(pearl, x, 2.5, 37.8, 0.18, 5.0, 0.22);

  // 3D Himalayan Mountain Range & Kathmandu Valley Stupa Landmark
  const peaks = [
    [-220, 58, 255, 74],
    [-145, 76, 265, 88],
    [-65, 92, 272, 104],
    [15, 108, 278, 118],
    [95, 96, 268, 105],
    [175, 124, 284, 132],
    [255, 84, 262, 94],
  ];
  for (const [px, py, pz, pr] of peaks) {
    mesh(peakGeo, mountainRock, px, py * 0.46, pz, pr, py, pr * 0.72);
    mesh(peakGeo, mountainSnow, px, py * 0.78, pz - 1.8, pr * 0.46, py * 0.44, pr * 0.34);
  }
  mesh(domeGeo, mountainRock, -58, 0, 175, 28, 14, 22);
  mesh(domeGeo, white, -58, 13.5, 175, 5.2, 4.2, 5.2);
  mesh(coneGeo, gold, -58, 19.5, 175, 1.4, 5.2, 1.4);
  addLight(-58, 21.5, 175, '#ffcf6b', 5.0);

  const beacon = material('#e7957d');
  beacon.emissive.set('#ff5932');
  beacon.emissiveIntensity = 2;
  cylinder(beacon, 115, 26.9, 54, 0.22, 0.28);

  const radarGroup = new THREE.Group();
  radarGroup.position.set(115, 24.3, 54);
  box(gold, 0, 0.38, 0, 2.8, 0.5, 0.34, radarGroup);
  box(pearl, 0, 0.74, 0, 3.3, 0.26, 0.58, radarGroup);
  scene.add(radarGroup);

  // Animated ICAO Windsock
  cylinder(pearl, -46, 2.2, -22, 0.08, 4.4);
  addLight(-46, 4.6, -22, '#ff9e2c', 2.2);
  const sockTex = keepTex(buildWindsockTex());
  const sockGeo = new THREE.CylinderGeometry(0.38, 0.18, 2.6, 12, 1, true);
  sockGeo.rotateZ(Math.PI / 2);
  sockGeo.translate(1.3, 0, 0);
  geos.add(sockGeo);
  const sockMat = new THREE.MeshLambertMaterial({ map: sockTex, side: THREE.DoubleSide });
  mats.push(sockMat);
  const windsock = new THREE.Mesh(sockGeo, sockMat);
  windsock.position.set(-46, 4.2, -22);
  scene.add(windsock);

  // Sequenced Approach Rabbit Strobe
  const rabbitMat = material('#ffffff');
  rabbitMat.emissive.set('#9ceeff');
  rabbitMat.emissiveIntensity = 4.0;
  const rabbitBulb = box(rabbitMat, -90, 0.38, -14, 0.75, 0.28, 1.6);

  // Ground Service Vehicles
  const vehicles = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    box(i % 3 === 0 ? yellow : i % 3 === 1 ? pearl : crimson, 0, 0.35, 0, 1.55, 0.56, 0.72, g);
    box(glass, -0.2, 0.76, 0, 0.82, 0.45, 0.68, g);
    for (const x of [-0.48, 0.48]) {
      for (const z of [-0.4, 0.4]) {
        const wheel = cylinder(dark, x, 0.18, z, 0.18, 0.1, g);
        wheel.rotation.x = Math.PI / 2;
      }
    }
    scene.add(g);
    vehicles.push(g);
  }

  // Landside Boulevard & Trees
  box(asphalt, 50, 0.04, 87, 185, 0.07, 9.5);
  box(white, 50, 0.09, 87, 180, 0.015, 0.12);
  for (let i = 0; i < 32; i++) {
    const x = -35 + i * 5;
    box(dark, x, 0.06, 103, 3, 0.09, 20);
    box(white, x - 1.4, 0.12, 103, 0.07, 0.01, 19);
  }
  for (let i = 0; i < 56; i++) {
    const x = -56 + i * 3.8;
    const z = 81 + Math.sin(i * 2.1) * 3;
    cylinder(dark, x, 0.7, z, 0.12, 1.4);
    mesh(coneGeo, grass, x, 2.1, z, 0.7, 2.2, 0.7);
  }

  // Compile Airfield Lights Shader Points
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lightGeo.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  lightGeo.setAttribute('size', new THREE.Float32BufferAttribute(ls, 1));
  geos.add(lightGeo);
  const lightShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uScale: { value: 320 },
      uGain: { value: 0.45 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float size;
      uniform float uScale;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(size * (uScale / max(1.0, -mv.z)), 1.5, 36.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uGain;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float d = length(uv);
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 2.2) * 0.85 + exp(-d * d * 18.0);
        gl_FragColor = vec4(vColor * glow * uGain, glow * uGain);
      }`,
  });
  mats.push(lightShaderMat);
  const airfieldLights = new THREE.Points(lightGeo, lightShaderMat);
  airfieldLights.renderOrder = 3;
  scene.add(airfieldLights);

  // Terminal Roof Fascia Sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1536;
  signCanvas.height = 160;
  const sg = signCanvas.getContext('2d');
  sg.fillStyle = '#113236';
  sg.fillRect(0, 0, 1536, 160);
  sg.fillStyle = '#dabd77';
  sg.fillRect(0, 0, 1536, 8);
  sg.fillRect(0, 152, 1536, 8);
  sg.fillStyle = '#ffdf8e';
  sg.font = '700 42px sans-serif';
  sg.textAlign = 'center';
  sg.fillText('SHUVAM INTERNATIONAL  ·  VIP GATE A1: SUV-1478  ·  VNKT / JKR', 768, 98);
  const signTex = keepTex(new THREE.CanvasTexture(signCanvas));
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  mats.push(signMat);
  const signGeo = new THREE.PlaneGeometry(48, 4.7);
  geos.add(signGeo);
  const sign = new THREE.Mesh(signGeo, signMat);
  sign.position.set(50, 5.5, 48.3);
  sign.rotation.y = Math.PI;
  scene.add(sign);

  // ===========================================================================
  // TOP-CLASS DIVERSE INTERACTIVE 3D AIRCRAFT FLEET (12 Interactive Aircraft!)
  // ===========================================================================

  // 1. Flagship SUV-1478 (Airbus A350-900 · Suvmith Air + Spinning 22-Blade Trent XWB Fans)
  const suvPlane = createEnhancedA350({ variant: 'shuvam', plumeColor: '#6ce5ff', mats, geos });
  suvPlane.group.scale.setScalar(2.08);
  suvPlane.group.userData.call = 'SUV-1478';
  scene.add(suvPlane.group);

  // 2 & 3. Scheduled International Arrivals/Departures (SHUV-15937, SHUV-5711, SHUV-ACB, SHUV-SAM)
  const moving = [
    createEnhancedA350({ mats, geos }),
    createEnhancedA350({ variant: 'kalyani', mats, geos }),
  ];
  moving.forEach((p) => {
    p.group.scale.setScalar(1.82);
    scene.add(p.group);
  });

  // 4. Dedicated Heavy Departure on Runway 09R: 9N-ANL (Airbus A350-1000 · Royal Crimson Tint)
  const depPlane = createEnhancedA350({
    tintHex: '#ffe4e6',
    plumeColor: '#fbbf24',
    mats,
    geos,
  });
  depPlane.group.scale.setScalar(1.94);
  depPlane.group.userData.call = '9N-ANL';
  scene.add(depPlane.group);

  // 5. Boeing 747-8F Quad-Jet Heavy Cargo Freighter (9N-CARGO) at West Cargo Ramp C1 (x=-66, z=24)
  const cargo747 = createQuadFreighter747(mats, geos, textures);
  cargo747.group.scale.setScalar(2.18);
  cargo747.group.position.set(-66, 1.02, 24);
  cargo747.group.rotation.y = -Math.PI / 2;
  cargo747.group.userData.call = '9N-CARGO';
  scene.add(cargo747.group);

  // 6. ATR 72-600 Regional Twin-Turboprop (9N-JKR · Mithila Express Janakpur Shuttle) at Gate A3 (x=52, z=16)
  const atr72 = createRegionalTurboprop(mats, geos, textures);
  atr72.group.scale.setScalar(1.65);
  atr72.group.position.set(52, 0.56, 16);
  atr72.group.rotation.y = -Math.PI / 2;
  atr72.group.userData.call = '9N-JKR';
  scene.add(atr72.group);

  // 7. DHC-6 Twin Otter Series 400 Himalayan STOL Bush Plane (9N-LUK) at East STOL Stand S1 (x=141, z=17)
  const twinOtter = createTwinOtterStol(mats, geos, textures);
  twinOtter.group.scale.setScalar(1.42);
  twinOtter.group.position.set(141, 0.48, 17);
  twinOtter.group.rotation.y = -Math.PI / 2;
  twinOtter.group.userData.call = '9N-LUK';
  scene.add(twinOtter.group);

  // 8. Global 7500 VIP Executive Business Jet (9N-VIP) at Executive FBO Ramp E1 (x=-46, z=21)
  const bizJet = createExecutiveBizjet(mats, geos, textures);
  bizJet.group.scale.setScalar(1.62);
  bizJet.group.position.set(-46, 0.46, 21);
  bizJet.group.rotation.y = -Math.PI * 0.35;
  bizJet.group.userData.call = '9N-VIP';
  scene.add(bizJet.group);

  // 9. Supersonic Ogival-Delta Tribute Airliner (G-SUVM) at Engineering Megahangar Showcase (x=-26, z=25)
  const supersonic = createSupersonicDelta(mats, geos);
  supersonic.group.scale.setScalar(1.92);
  supersonic.group.position.set(-26, 0.88, 25);
  supersonic.group.rotation.y = -Math.PI * 0.42;
  supersonic.group.userData.call = 'G-SUVM';
  scene.add(supersonic.group);

  // 10. Autonomous 8-Rotor 4D eVTOL Air-Taxi (EV-4D01) at Vertiport V-01
  const evtol = createEvtolAirTaxi(mats, geos);
  evtol.group.userData.call = 'EV-4D01';
  scene.add(evtol.group);

  // 11. Airbus H145 Himalayan Search & Rescue Helicopter (9N-RESQ) at Helipad H-02
  const rescueHeli = createRescueHelicopter(mats, geos);
  rescueHeli.group.scale.setScalar(1.25);
  rescueHeli.group.userData.call = '9N-RESQ';
  scene.add(rescueHeli.group);

  // 3D Selection & Hover Ground Reticle Rings (makes interactive aircraft selection unmistakable!)
  const ringGeo = new THREE.RingGeometry(2.6, 3.15, 48);
  ringGeo.rotateX(-Math.PI / 2);
  geos.add(ringGeo);
  const selectRingMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hoverRingMat = new THREE.MeshBasicMaterial({
    color: '#38f2d0',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.push(selectRingMat, hoverRingMat);
  const selectRing = new THREE.Mesh(ringGeo, selectRingMat);
  const hoverRing = new THREE.Mesh(ringGeo, hoverRingMat);
  selectRing.visible = false;
  hoverRing.visible = false;
  scene.add(selectRing, hoverRing);

  // Tire Smoke & Water Salute Pools
  const smokeMat = new THREE.MeshBasicMaterial({
    color: '#f2f5f7',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  mats.push(smokeMat);
  const smokeGeo = new THREE.SphereGeometry(0.58, 10, 10);
  geos.add(smokeGeo);
  const smokePuffs = Array.from({ length: 14 }, (_, i) => {
    const m = smokeMat.clone();
    mats.push(m);
    const s = new THREE.Mesh(smokeGeo, m);
    s.visible = false;
    scene.add(s);
    return { mesh: s, mat: m, seed: i };
  });

  const waterMat = new THREE.MeshBasicMaterial({
    color: '#bfefff',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  mats.push(waterMat);
  const waterDroplets = Array.from({ length: 34 }, (_, i) => {
    const s = new THREE.Mesh(smokeGeo, waterMat);
    s.scale.setScalar(0.28);
    s.visible = false;
    scene.add(s);
    return { mesh: s, side: i % 2 === 0 ? -1 : 1, offset: i / 34 };
  });

  // Batch all static airport architecture by material
  scene.updateMatrixWorld(true);
  const allInteractiveGroups = [
    suvPlane.group,
    ...moving.map((m) => m.group),
    depPlane.group,
    ...gateParkedA350s.map((g) => g.plane.group),
    cargo747.group,
    atr72.group,
    twinOtter.group,
    bizJet.group,
    supersonic.group,
    evtol.group,
    rescueHeli.group,
  ];
  const dynamic = new Set(
    allInteractiveGroups
      .concat(vehicles)
      .concat([
        radarGroup,
        rabbitBulb,
        windsock,
        vipJetbridge,
        skyDome,
        snowArc,
        airfieldLights,
        selectRing,
        hoverRing,
      ])
      .concat(smokePuffs.map((s) => s.mesh))
      .concat(waterDroplets.map((w) => w.mesh)),
  );
  const batches = new Map();
  const remove = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.material === beacon || o.material === signMat || o.material === numMat) return;
    let parent = o;
    while (parent) {
      if (dynamic.has(parent)) return;
      parent = parent.parent;
    }
    let batch = batches.get(o.material);
    if (!batch) {
      batch = [];
      batches.set(o.material, batch);
    }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    batch.push(g);
    remove.push(o);
  });
  remove.forEach((o) => o.removeFromParent());
  for (const [m, parts] of batches) {
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    geos.add(g);
    scene.add(new THREE.Mesh(g, m));
  }

  // Ground Blob Shadows for every aircraft
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const sc = shadowCanvas.getContext('2d');
  const gradient = sc.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, '#000000aa');
  gradient.addColorStop(0.5, '#00000066');
  gradient.addColorStop(1, '#00000000');
  sc.fillStyle = gradient;
  sc.fillRect(0, 0, 64, 64);
  const shadowTexture = keepTex(new THREE.CanvasTexture(shadowCanvas));
  const shadowGeo = new THREE.PlaneGeometry(2, 2);
  geos.add(shadowGeo);
  const shadows = allInteractiveGroups.map((_, idx) => {
    const m = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    mats.push(m);
    const s = new THREE.Mesh(shadowGeo, m);
    s.rotation.x = -Math.PI / 2;
    s.scale.set(idx === 0 || idx === 5 ? 5.2 : 3.9, idx === 0 || idx === 5 ? 3.5 : 2.5, 1);
    scene.add(s);
    return s;
  });

  scene.fog = new THREE.Fog('#c1d5df', 340, 1020);

  let disposed = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let suvClock = 0;
  let suvMode = 'cycle';
  let specialClock = 0;
  let camMode = 'overview'; // 'overview' | 'focus' | 'suv' | 'cockpit' | 'wing' | 'runway' | 'departure' | 'terminal' | 'tower'
  let focusedCall = null;
  const prevFocusPos = new THREE.Vector3();
  let hasPrevFocus = false;
  let selectedCall = 'SUV-1478';
  let hoveredCall = null;
  let timeMood = 'auto';
  let waterSaluteForce = false;
  let active = false;
  let paused = reducedMotion;
  let night = 0;
  let trafficKey = '';
  let suvPhaseKey = '';
  let wheelZoomEnabled = false;
  let transition = null;
  let pointerDown = null;

  // OrbitControls ALWAYS connected for drag-orbit & pan, with ultra-close 2.2 minDistance & zoomToCursor!
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.zoomToCursor = true;
  controls.enableZoom = false; // Enabled automatically when user clicks canvas / explores / fullscreens so page scroll never gets hijacked unexpectedly
  controls.target.set(34, 1, 14);
  controls.minDistance = 2.2;
  controls.maxDistance = 420;
  controls.maxTargetRadius = 210;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = 1.49;
  controls.screenSpacePanning = false;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.95;
  controls.panSpeed = 0.85;
  camera.position.set(116, 68, -138);
  controls.update();

  const presets = {
    overview: [
      [116, 68, -138],
      [34, 1, 14],
    ],
    runway: [
      [-18, 10, -48],
      [-16, 1.4, -14],
    ],
    departure: [
      [-38, 15, 98],
      [18, 5, 135],
    ],
    terminal: [
      [48, 18, -8],
      [18, 2.5, 20],
    ],
    tower: [
      [118, 28, 48],
      [28, 2, -4],
    ],
  };

  function lighting() {
    const state = getState();
    let elev =
      state.themePref === 'night' ? -12 : state.themePref === 'day' ? 35 : getWorld().sun.elevation;
    if (timeMood === 'day') elev = 38;
    else if (timeMood === 'sunset') elev = 2.2;
    else if (timeMood === 'night') elev = -14;

    night = THREE.MathUtils.clamp((4 - elev) / 16, 0, 1);
    const day = 1 - night;
    const sky = skyColors(elev, { season: getWorld().season });
    const topC = srgb(sky.top);
    const midC = srgb(sky.mid);
    const horC = srgb(sky.horizon);
    const sunC = srgb(mix([255, 155, 78], [255, 244, 220], clamp01(elev / 22)));
    const sunDir = new THREE.Vector3(-0.48, Math.max(0.06, Math.sin((elev * Math.PI) / 180)), 0.52).normalize();

    skyMat.uniforms.uTop.value.copy(topC);
    skyMat.uniforms.uMid.value.copy(midC);
    skyMat.uniforms.uHorizon.value.copy(horC);
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    skyMat.uniforms.uSunColor.value.copy(sunC);
    skyMat.uniforms.uSunVis.value = clamp01((elev + 3) / 7);
    skyMat.uniforms.uStars.value = night;
    skyMat.uniforms.uHaze.value.copy(srgb(mix(sky.horizon, [242, 204, 154], 0.45 * day)));

    scene.fog.color.copy(horC);
    sun.color.copy(sunC);
    sun.intensity = 3.2 - 2.25 * night;
    hemi.intensity = 1.88 - 0.75 * night;
    scene.environmentIntensity = 0.88 - 0.38 * night;
    glass.emissiveIntensity = 0.16 + 0.74 * night;
    loungeGlow.emissiveIntensity = 0.45 + 0.85 * night;
    lightShaderMat.uniforms.uGain.value = 0.3 + 0.95 * night;
    snowArcMat.opacity = 0.25 + 0.45 * day;
  }

  function placeShadow(s, grp, altitude = 0, opacity = 1) {
    s.visible = grp.visible;
    s.position.set(grp.position.x, 0.138, grp.position.z);
    s.rotation.z = grp.rotation.y;
    s.material.opacity = Math.max(0, 0.42 - altitude * 0.022) * (1 - night * 0.45) * opacity;
  }

  function sampleSuv1478() {
    const groundY = 0.96;
    if (suvMode === 'takeoff') {
      const t = specialClock;
      const rollEnd = 9.5;
      if (t < rollEnd) {
        const u = t / rollEnd;
        const accel = u * u;
        const x = -64 + accel * 118;
        const rot = smooth((t - 6.8) / 2.7);
        const pitch = rot * 0.16;
        return {
          x,
          y: groundY,
          z: -14,
          yaw: 0,
          pitch,
          bank: 0,
          gear: 1,
          altitude: 0,
          speedKt: Math.round(18 + u * 146),
          n1: Math.round(45 + smooth(t / 1.8) * 51),
          status: t < 6.8 ? 'TAKEOFF ROLL 27L' : 'ROTATION VR · 27L',
          phase: 'takeoff',
          atc: 'SUV-1478 Runway 27L cleared for takeoff, wind 270 at 6 kt. Thrust set, 80 knots, V1, Rotate!',
          smokeProgress: -1,
          salute: false,
          jetbridgeDock: 0,
          plumeAlpha: 0.78,
        };
      }
      const flyT = t - rollEnd;
      const x = 54 + flyT * 15.5;
      const altitude = (flyT * 1.85) ** 1.32;
      const pitch = 0.17 - smooth(flyT / 8) * 0.04;
      const bank = smooth((flyT - 3) / 5) * 0.18;
      const z = -14 - smooth((flyT - 3) / 6) * 24;
      return {
        x,
        y: groundY + altitude,
        z,
        yaw: smooth((flyT - 3) / 6) * 0.25,
        pitch,
        bank,
        gear: 1 - smooth(flyT / 2.4),
        altitude,
        speedKt: Math.round(166 + flyT * 8),
        n1: 91,
        status: 'CLIMBOUT / 27L',
        phase: 'takeoff',
        atc: 'SUV-1478 airborne! Positive climb, gear up, contact Kathmandu Departure 120.6.',
        smokeProgress: -1,
        salute: false,
        jetbridgeDock: 0,
        plumeAlpha: 0.65,
      };
    }

    if (suvMode === 'goAround') {
      const u = clamp01(specialClock / 11);
      const x = -28 + u * 165;
      const altitude = 2.4 + (u * 26) ** 1.24;
      const pitch = 0.16 * (1 - u * 0.3);
      return {
        x,
        y: groundY + altitude,
        z: -14 - smooth(u) * 18,
        yaw: smooth(u) * 0.2,
        pitch,
        bank: smooth(u) * 0.16,
        gear: 1 - smooth(u * 2.8),
        altitude,
        speedKt: Math.round(158 + u * 56),
        n1: 95,
        status: 'TOGA GO-AROUND',
        phase: 'goAround',
        atc: 'SUV-1478 going around! TOGA thrust set, flaps 2, positive rate—gear retracting.',
        smokeProgress: -1,
        salute: false,
        jetbridgeDock: 0,
        plumeAlpha: 0.85,
      };
    }

    const cyc = ((suvClock % 74) + 74) % 74;
    if (cyc < 15) {
      const u = cyc / 15;
      const x = -138 + u * 92;
      const altitude = (1 - u) * 15.2 + 1.48;
      return {
        x,
        y: groundY + altitude,
        z: -14,
        yaw: 0,
        pitch: 0.044,
        bank: 0,
        gear: 1,
        altitude,
        speedKt: Math.round(146 - u * 10),
        n1: 54,
        status: 'FINAL APP 27L',
        phase: 'approach',
        atc: 'SUV-1478 established ILS Runway 27L, 3° glideslope, wind 270 at 6 kt, cleared to land.',
        smokeProgress: -1,
        salute: false,
        jetbridgeDock: 0,
        plumeAlpha: 0.14,
      };
    }
    if (cyc < 19.5) {
      const u = (cyc - 15) / 4.5;
      const smoothU = smooth(u);
      const x = -46 + u * 26;
      const altitude = 1.48 * (1 - u) ** 2.4;
      const pitch = 0.044 + smoothU * 0.062;
      return {
        x,
        y: groundY + altitude,
        z: -14,
        yaw: 0,
        pitch,
        bank: 0,
        gear: 1,
        altitude,
        speedKt: Math.round(136 - u * 8),
        n1: 32,
        status: 'FLARE / RWY 27L',
        phase: 'flare',
        atc: 'SUV-1478 crossing piano-key threshold 27L · 50 · 40 · 30 · 20 · 10 · Retard.',
        smokeProgress: -1,
        salute: false,
        jetbridgeDock: 0,
        plumeAlpha: 0.1,
      };
    }
    if (cyc < 31) {
      const u = (cyc - 19.5) / 11.5;
      const decel = 1 - (1 - u) ** 2.1;
      const x = -20 + decel * 56;
      const noseDrop = Math.min(1, u * 2.4);
      const pitch = 0.106 * (1 - smooth(noseDrop));
      return {
        x,
        y: groundY,
        z: -14,
        yaw: 0,
        pitch,
        bank: 0,
        gear: 1,
        altitude: 0,
        speedKt: Math.round(128 * (1 - u * 0.84)),
        n1: u < 0.65 ? 78 : 26,
        status: u < 0.38 ? 'TOUCHDOWN 27L' : 'REV THRUST 27L',
        phase: 'touchdown',
        atc: 'SUV-1478 main-gear touchdown 27L! Spoilers deployed, reverse thrust green, vacate right Bravo.',
        smokeProgress: (cyc - 19.5) / 4.2,
        salute: false,
        jetbridgeDock: 0,
        plumeAlpha: u < 0.6 ? 0.55 : 0,
      };
    }
    if (cyc < 46) {
      const u = (cyc - 31) / 15;
      let x = 36;
      let z = -14;
      let yaw = 0;
      if (u < 0.35) {
        const t = u / 0.35;
        x = 36;
        z = -14 + t * 19;
        yaw = -Math.PI / 2;
      } else if (u < 0.72) {
        const t = (u - 0.35) / 0.37;
        x = 36 - t * 26;
        z = 5;
        yaw = Math.PI;
      } else {
        const t = (u - 0.72) / 0.28;
        x = 10;
        z = 5 + t * 10;
        yaw = -Math.PI / 2;
      }
      return {
        x,
        y: groundY,
        z,
        yaw,
        pitch: 0,
        bank: 0,
        gear: 1,
        altitude: 0,
        speedKt: 18,
        n1: 24,
        status: 'TAXI VIP GATE A1',
        phase: 'taxi',
        atc: 'SUV-1478 Ground 121.9, taxi via Alpha to VIP Gate A1. ARFF fire tenders ready for water arch salute.',
        smokeProgress: -1,
        salute: u > 0.74 || waterSaluteForce,
        jetbridgeDock: smooth((u - 0.85) / 0.15),
        plumeAlpha: 0,
      };
    }
    return {
      x: 10,
      y: groundY,
      z: 15,
      yaw: -Math.PI / 2,
      pitch: 0,
      bank: 0,
      gear: 1,
      altitude: 0,
      speedKt: 0,
      n1: 0,
      status: 'VIP GATE A1 · DOCKED',
      phase: 'parked',
      atc: 'SUV-1478 parked at VIP Gate A1. Jetbridge docked, ceremonial water salute active. Welcome to Kathmandu.',
      smokeProgress: -1,
      salute: true,
      jetbridgeDock: 1,
      plumeAlpha: 0,
    };
  }

  function sampleDeparture09R(t) {
    const cyc = (t + 14) % 52;
    const groundY = 0.92;
    if (cyc < 8) {
      const u = smooth(cyc / 8);
      return {
        visible: true,
        x: -64 + u * 10,
        y: groundY,
        z: 135,
        yaw: 0,
        pitch: 0,
        gear: 1,
        altitude: 0,
        speedKt: Math.round(u * 12),
        plume: 0.15,
        status: 'LINEUP RWY 09R',
      };
    }
    if (cyc < 22) {
      const u = (cyc - 8) / 14;
      const x = -54 + u * u * 115;
      const pitch = smooth((u - 0.72) / 0.28) * 0.145;
      return {
        visible: true,
        x,
        y: groundY,
        z: 135,
        yaw: 0,
        pitch,
        gear: 1,
        altitude: 0,
        speedKt: Math.round(14 + u * 148),
        plume: 0.72,
        status: u < 0.72 ? 'TAKEOFF ROLL 09R' : 'ROTATING / 09R',
      };
    }
    if (cyc < 44) {
      const u = (cyc - 22) / 22;
      const x = 61 + u * 185;
      const altitude = (u * 22) ** 1.25;
      const pitch = 0.145 - smooth(u) * 0.04;
      return {
        visible: true,
        x,
        y: groundY + altitude,
        z: 135,
        yaw: 0,
        pitch,
        gear: 1 - smooth(u * 3.5),
        altitude,
        speedKt: Math.round(162 + u * 55),
        plume: 0.58,
        status: 'DEPARTING / 09R',
      };
    }
    return {
      visible: true,
      x: -64,
      y: groundY,
      z: 135,
      yaw: 0,
      pitch: 0,
      gear: 1,
      altitude: 0,
      speedKt: 0,
      plume: 0,
      status: 'HOLD SHORT 09R',
    };
  }

  function sampleEvtol(t) {
    const cyc = t % 42;
    if (cyc < 6) {
      const u = smooth(cyc / 6);
      return {
        x: 114,
        y: 0.2 + u * 14,
        z: 23,
        yaw: u * 0.6,
        pitch: 0,
        altitude: u * 14,
        speedKt: Math.round(u * 38),
        status: 'VTOL LIFT V-01',
      };
    }
    if (cyc < 30) {
      const u = (cyc - 6) / 24;
      const ang = u * TAU;
      const x = 74 + Math.cos(ang) * 40;
      const z = 23 + Math.sin(ang) * 26;
      const y = 14.2 + Math.sin(ang * 2) * 2.5;
      const yaw = -ang - Math.PI / 2;
      return {
        x,
        y,
        z,
        yaw,
        pitch: -0.08,
        altitude: y,
        speedKt: 86,
        status: '4D CORRIDOR CRUISE',
      };
    }
    if (cyc < 37) {
      const u = 1 - smooth((cyc - 30) / 7);
      return {
        x: 114,
        y: 0.2 + u * 14,
        z: 23,
        yaw: 0,
        pitch: 0,
        altitude: u * 14,
        speedKt: Math.round(u * 32),
        status: 'VTOL LANDING V-01',
      };
    }
    return {
      x: 114,
      y: 0.2,
      z: 23,
      yaw: 0,
      pitch: 0,
      altitude: 0,
      speedKt: 0,
      status: 'CHARGING V-01',
    };
  }

  function sampleRescueHeli(t) {
    const cyc = (t + 19) % 48;
    if (cyc < 7) {
      const u = smooth(cyc / 7);
      return {
        x: 166,
        y: 0.2 + u * 18,
        z: 23,
        yaw: -Math.PI * 0.5 + u * 0.8,
        pitch: -0.05 * u,
        altitude: u * 18,
        speedKt: Math.round(u * 52),
        status: 'SAR LIFTOFF H-02',
      };
    }
    if (cyc < 34) {
      const u = (cyc - 7) / 27;
      const ang = u * TAU;
      const x = 138 + Math.cos(ang) * 34;
      const z = 48 + Math.sin(ang) * 32;
      const y = 18.2 + Math.cos(ang * 2) * 2.8;
      return {
        x,
        y,
        z,
        yaw: -ang - Math.PI / 2,
        pitch: -0.09,
        altitude: y,
        speedKt: 108,
        status: 'SAR RIDGE PATROL',
      };
    }
    if (cyc < 41) {
      const u = 1 - smooth((cyc - 34) / 7);
      return {
        x: 166,
        y: 0.2 + u * 18,
        z: 23,
        yaw: -Math.PI * 0.5,
        pitch: 0,
        altitude: u * 18,
        speedKt: Math.round(u * 35),
        status: 'SAR LANDING H-02',
      };
    }
    return {
      x: 166,
      y: 0.2,
      z: 23,
      yaw: -Math.PI * 0.5,
      pitch: 0,
      altitude: 0,
      speedKt: 0,
      status: 'STANDBY PAD H-02',
    };
  }

  // Lookup any interactive aircraft's Three.js group by callsign
  function findAircraftGroup(call) {
    if (!call) return null;
    for (const grp of allInteractiveGroups) {
      if (grp.userData.call === call && grp.visible) return grp;
    }
    return null;
  }

  function focusOnAircraft(call, closeDist = 11.5) {
    const grp = findAircraftGroup(call);
    if (!grp) return;
    selectedCall = call;
    focusedCall = call;
    camMode = 'focus';
    hasPrevFocus = true;
    prevFocusPos.copy(grp.position);

    const targetPos = grp.position.clone().add(new THREE.Vector3(0, 0.9, 0));
    const yaw = grp.rotation.y || 0;
    // Place camera at a flattering 3/4 front-quarter angle so cockpit, livery & spinning engines shine!
    const offset = new THREE.Vector3(
      Math.cos(-yaw + 0.68) * closeDist,
      closeDist * 0.34 + 1.8,
      Math.sin(-yaw + 0.68) * closeDist,
    );
    transition = {
      elapsed: 0,
      duration: 0.85,
      from: camera.position.clone(),
      to: targetPos.clone().add(offset),
      targetFrom: controls.target.clone(),
      targetTo: targetPos,
    };
    refreshLoop();
  }

  function render(dt = 0.016) {
    if (disposed) return;
    lighting();

    radarGroup.rotation.y = time * 1.5;
    windsock.rotation.y = -0.35 + Math.sin(time * 2.2) * 0.12;
    windsock.rotation.z = -0.25 + Math.cos(time * 3.1) * 0.06;
    const rabbitU = (time * 1.45) % 1;
    rabbitBulb.position.x = -156 + rabbitU * 88;

    // 1. Flagship SUV-1478
    const suv = sampleSuv1478();
    suvPlane.group.visible = true;
    suvPlane.group.position.set(suv.x, suv.y, suv.z);
    suvPlane.group.rotation.set(suv.bank || 0, suv.yaw, suv.pitch);
    suvPlane.setGear(suv.gear);
    suvPlane.setPlume(suv.plumeAlpha || 0, time);
    suvPlane.spinFans(paused ? 0 : dt, (suv.n1 || 20) / 100);
    suvPlane.update(time, { night, landing: suv.altitude > 0.05 || suv.phase === 'takeoff' ? 1 : 0 });
    placeShadow(shadows[0], suvPlane.group, suv.altitude, 1);

    if (vipJetbridge) {
      vipJetbridge.rotation.y = (suv.jetbridgeDock || 0) * 0.24;
    }

    smokePuffs.forEach((p, idx) => {
      if (suv.smokeProgress >= 0 && suv.smokeProgress <= 1.25) {
        const delay = (idx % 7) * 0.12;
        const localT = suv.smokeProgress - delay;
        if (localT > 0 && localT < 0.85) {
          p.mesh.visible = true;
          const norm = localT / 0.85;
          const side = idx % 2 === 0 ? -1.15 : 1.15;
          const spawnX = -19 + (idx % 7) * 4.0;
          p.mesh.position.set(spawnX - norm * 6.8, 0.35 + norm * 1.7, -14 + side * (1 + norm * 0.85));
          p.mesh.scale.setScalar(0.68 + norm * 2.5);
          p.mat.opacity = (1 - norm) * 0.58;
        } else p.mesh.visible = false;
      } else p.mesh.visible = false;
    });

    const showSalute = suv.salute || waterSaluteForce;
    waterDroplets.forEach((w) => {
      if (!showSalute) {
        w.mesh.visible = false;
        return;
      }
      w.mesh.visible = true;
      const u = (time * 0.68 + w.offset) % 1;
      const startX = 10 + w.side * 7.2;
      const archX = startX - w.side * (u * 7.6);
      const archY = 1.25 + Math.sin(u * Math.PI) * 6.1;
      const archZ = 13.5 + u * 2.3;
      w.mesh.position.set(archX, archY, archZ);
      w.mesh.scale.setScalar(0.18 + Math.sin(u * Math.PI) * 0.26);
    });

    const rows = [
      {
        call: 'SUV-1478',
        model: 'Airbus A350-900 · Suvmith Flagship',
        category: 'Flagship Widebody',
        from: 'Janakpur (JKR)',
        to: 'Kathmandu (VIP A1)',
        status: suv.status,
        visible: true,
        speed: suv.speedKt,
        altitude: Math.round(suv.altitude * AIRPORT_METRES_PER_UNIT * 3.28084),
        pitchDeg: Math.round(((suv.pitch * 180) / Math.PI) * 10) / 10,
        n1: suv.n1 ?? 52,
        sector: '27L / VIP A1',
        atc: suv.atc,
        phase: suv.phase,
        x: suv.x,
        z: suv.z,
      },
    ];

    // 2 & 3. Scheduled Observation Traffic
    moving.forEach((plane, i) => {
      const f = observationTraffic(time, i);
      const p = sampleAirportFlight(f);
      rows.push({
        ...f.flight,
        model: 'Airbus A350-900 · International',
        category: 'Scheduled Widebody',
        status: f.status,
        visible: f.visible,
        speed: Math.round(p.speed * AIRPORT_METRES_PER_UNIT * 1.94384),
        altitude: Math.round(p.altitude * AIRPORT_METRES_PER_UNIT * 3.28084),
        sector: f.depart ? 'RWY 09R' : 'RWY 27L',
        x: p.x,
        z: p.z,
      });
      plane.group.visible = f.visible;
      plane.group.userData.call = f.flight.call;
      plane.group.position.set(p.x, p.y, p.z);
      plane.group.rotation.set(0, p.yaw, p.pitch);
      plane.setGear(p.gear);
      plane.spinFans(paused ? 0 : dt, p.grounded ? 0.25 : 0.85);
      const opacity = p.opacity ?? 1;
      if (plane.opacity !== opacity) {
        plane.opacity = opacity;
        plane.group.traverse((o) => {
          if (!o.isMesh || o.material.isShaderMaterial) return;
          const transparent = opacity < 1;
          if (o.material.transparent !== transparent) {
            o.material.transparent = transparent;
            o.material.needsUpdate = true;
          }
          o.material.opacity = opacity;
        });
      }
      plane.update(time + i, { night, landing: p.grounded ? 0 : 1 });
      placeShadow(shadows[i + 1], plane.group, p.altitude, opacity);
    });

    // 4. Heavy Departure 9N-ANL on Runway 09R
    const dep = sampleDeparture09R(time);
    depPlane.group.visible = dep.visible;
    depPlane.group.position.set(dep.x, dep.y, dep.z);
    depPlane.group.rotation.set(0, dep.yaw, dep.pitch);
    depPlane.setGear(dep.gear);
    depPlane.setPlume(dep.plume, time);
    depPlane.spinFans(paused ? 0 : dt, dep.speedKt > 20 ? 0.95 : 0.25);
    depPlane.update(time + 3, { night, landing: 1 });
    placeShadow(shadows[3], depPlane.group, dep.altitude, 1);
    rows.push({
      call: '9N-ANL',
      model: 'Airbus A350-1000 · Royal Crimson',
      category: 'Heavy Departure',
      from: 'Kathmandu (KTM)',
      to: 'Tokyo Narita (NRT)',
      status: dep.status,
      visible: dep.visible,
      speed: dep.speedKt,
      altitude: Math.round(dep.altitude * AIRPORT_METRES_PER_UNIT * 3.28084),
      sector: 'RWY 09R',
      x: dep.x,
      z: dep.z,
    });

    // 5 & 6. Gate-Parked International Widebodies (9N-KTM & 9N-PTN)
    gateParkedA350s.forEach((item, idx) => {
      item.plane.spinFans(paused ? 0 : dt, 0.08);
      item.plane.update(time, { night, landing: 0 });
      placeShadow(shadows[4 + idx], item.plane.group, 0, 1);
      rows.push({
        call: item.spec.call,
        model: item.spec.modelName,
        category: 'Gate Widebody',
        from: item.spec.from,
        to: item.spec.to,
        status: item.spec.status,
        visible: true,
        speed: 0,
        altitude: 0,
        sector: `GATE A${item.spec.gateIndex + 1}`,
        x: item.x,
        z: item.z,
      });
    });

    // 7. Boeing 747-8F Quad-Jet Nose-Cargo Freighter (9N-CARGO)
    cargo747.update(time, paused ? 0 : dt);
    placeShadow(shadows[6], cargo747.group, 0, 1);
    rows.push({
      call: '9N-CARGO',
      model: 'Boeing 747-8F · Hinged Nose Freighter',
      category: 'Quad-Jet Cargo',
      from: 'Frankfurt (FRA)',
      to: 'West Cargo Ramp C1',
      status: cargo747.isVisorOpen() ? 'NOSE CARGO OPEN' : 'VISOR LOCKED · READY',
      visible: true,
      speed: 0,
      altitude: 0,
      sector: 'CARGO C1',
      specialAction: 'toggleCargoVisor',
      specialLabel: cargo747.isVisorOpen() ? 'Close 747 Nose Visor' : 'Open 747 Nose Visor',
      x: cargo747.group.position.x,
      z: cargo747.group.position.z,
    });

    // 8. ATR 72-600 Regional Twin-Turboprop (9N-JKR)
    atr72.update(time, paused ? 0 : dt, true);
    placeShadow(shadows[7], atr72.group, 0, 1);
    rows.push({
      call: '9N-JKR',
      model: 'ATR 72-600 · Twin-Turboprop',
      category: 'Regional Turboprop',
      from: 'Janakpur Dham (JKR)',
      to: 'Kathmandu (Gate A3)',
      status: 'PROPS SPINNING · A3',
      visible: true,
      speed: 0,
      altitude: 0,
      sector: 'GATE A3',
      x: atr72.group.position.x,
      z: atr72.group.position.z,
    });

    // 9. DHC-6 Twin Otter Himalayan STOL Bush Plane (9N-LUK)
    twinOtter.update(time, paused ? 0 : dt);
    placeShadow(shadows[8], twinOtter.group, 0, 1);
    rows.push({
      call: '9N-LUK',
      model: 'DHC-6 Twin Otter 400 · STOL',
      category: 'Mountain STOL',
      from: 'Lukla Tenzing-Hillary (LUA)',
      to: 'STOL Apron S1',
      status: 'READY LUKLA STOL',
      visible: true,
      speed: 0,
      altitude: 0,
      sector: 'STOL S1',
      x: twinOtter.group.position.x,
      z: twinOtter.group.position.z,
    });

    // 10. Global 7500 Executive VIP Business Jet (9N-VIP)
    bizJet.update(time, paused ? 0 : dt);
    placeShadow(shadows[9], bizJet.group, 0, 1);
    rows.push({
      call: '9N-VIP',
      model: 'Global 7500 · Ultra-Long-Range VIP',
      category: 'Executive Jet',
      from: 'Geneva (GVA)',
      to: 'Executive FBO E1',
      status: 'VIP FBO LOUNGE E1',
      visible: true,
      speed: 0,
      altitude: 0,
      sector: 'VIP E1',
      x: bizJet.group.position.x,
      z: bizJet.group.position.z,
    });

    // 11. Supersonic Ogival-Delta Tribute Jet (G-SUVM)
    supersonic.update(time, paused ? 0 : dt);
    placeShadow(shadows[10], supersonic.group, 0, 1);
    rows.push({
      call: 'G-SUVM',
      model: 'Supersonic Delta · Mach 2.02 Tribute',
      category: 'Supersonic Showcase',
      from: 'Aero Engineering',
      to: 'Megahangar Pad H1',
      status: supersonic.isDrooped() ? 'DROOP SNOOT 12.5°' : 'SUPERSONIC VISOR UP',
      visible: true,
      speed: 0,
      altitude: 0,
      sector: 'HANGAR H1',
      specialAction: 'toggleDroopNose',
      specialLabel: supersonic.isDrooped() ? 'Raise Supersonic Nose' : 'Droop Nose Visor 12.5°',
      x: supersonic.group.position.x,
      z: supersonic.group.position.z,
    });

    // 12. Autonomous 8-Rotor 4D eVTOL Air-Taxi (EV-4D01)
    const ev = sampleEvtol(time);
    evtol.group.position.set(ev.x, ev.y, ev.z);
    evtol.group.rotation.set(0, ev.yaw, ev.pitch);
    evtol.update(time);
    placeShadow(shadows[11], evtol.group, ev.altitude, 1);
    rows.push({
      call: 'EV-4D01',
      model: '8-Rotor Autonomous 4D eVTOL',
      category: '4D Urban Air Mobility',
      from: 'Patan 4D Hub',
      to: 'Vertiport V-01',
      status: ev.status,
      visible: true,
      speed: ev.speedKt,
      altitude: Math.round(ev.altitude * AIRPORT_METRES_PER_UNIT * 3.28084),
      sector: 'PAD V-01',
      x: ev.x,
      z: ev.z,
    });

    // 13. Airbus H145 Himalayan Search & Rescue Helicopter (9N-RESQ)
    const heli = sampleRescueHeli(time);
    rescueHeli.group.position.set(heli.x, heli.y, heli.z);
    rescueHeli.group.rotation.set(0, heli.yaw, heli.pitch);
    rescueHeli.update(time);
    placeShadow(shadows[12], rescueHeli.group, heli.altitude, 1);
    rows.push({
      call: '9N-RESQ',
      model: 'Airbus H145 · Himalayan SAR',
      category: 'Rescue Helicopter',
      from: 'Langtang Glacier',
      to: 'Helipad H-02',
      status: heli.status,
      visible: true,
      speed: heli.speedKt,
      altitude: Math.round(heli.altitude * AIRPORT_METRES_PER_UNIT * 3.28084),
      sector: 'PAD H-02',
      x: heli.x,
      z: heli.z,
    });

    // Update 3D Ground Selection & Hover Reticles
    const selGrp = findAircraftGroup(selectedCall);
    if (selGrp) {
      selectRing.visible = true;
      selectRing.position.set(selGrp.position.x, 0.19, selGrp.position.z);
      const pulse = 1 + Math.sin(time * 4.5) * 0.06;
      selectRing.scale.setScalar(pulse);
    } else {
      selectRing.visible = false;
    }

    const hovGrp = hoveredCall && hoveredCall !== selectedCall ? findAircraftGroup(hoveredCall) : null;
    if (hovGrp) {
      hoverRing.visible = true;
      hoverRing.position.set(hovGrp.position.x, 0.195, hovGrp.position.z);
    } else {
      hoverRing.visible = false;
    }

    // Camera Tracking Modes (Focus-Orbit on ANY moving/parked aircraft, Chase SUV-1478, Cockpit HUD, Wing 25A)
    if (!transition) {
      const forwardX = Math.cos(-suv.yaw);
      const forwardZ = Math.sin(-suv.yaw);
      const rightX = -forwardZ;
      const rightZ = forwardX;

      if (camMode === 'focus' && focusedCall) {
        const grp = findAircraftGroup(focusedCall);
        if (grp) {
          if (hasPrevFocus) {
            const deltaX = grp.position.x - prevFocusPos.x;
            const deltaY = grp.position.y - prevFocusPos.y;
            const deltaZ = grp.position.z - prevFocusPos.z;
            controls.target.x += deltaX;
            controls.target.y += deltaY;
            controls.target.z += deltaZ;
            camera.position.x += deltaX;
            camera.position.y += deltaY;
            camera.position.z += deltaZ;
          }
          prevFocusPos.copy(grp.position);
          hasPrevFocus = true;
        }
      } else if (camMode === 'suv') {
        const camX = suv.x - forwardX * 22 + 6;
        const camY = Math.max(4.8, suv.y + 6.8);
        const camZ = suv.z - forwardZ * 22 - 12;
        camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.09);
        controls.target.lerp(new THREE.Vector3(suv.x + forwardX * 5, suv.y + 0.8, suv.z), 0.15);
      } else if (camMode === 'cockpit') {
        const eyeX = suv.x + forwardX * 4.2;
        const eyeY = suv.y + 0.85 + Math.sin(suv.pitch) * 3.2;
        const eyeZ = suv.z + forwardZ * 4.2;
        camera.position.set(eyeX, eyeY, eyeZ);
        controls.target.set(
          eyeX + forwardX * 45,
          eyeY + Math.sin(suv.pitch - 0.03) * 45,
          eyeZ + forwardZ * 45,
        );
      } else if (camMode === 'wing') {
        const wingX = suv.x - forwardX * 1.4 - rightX * 5.8;
        const wingY = suv.y + 1.45;
        const wingZ = suv.z - forwardZ * 1.4 - rightZ * 5.8;
        camera.position.lerp(new THREE.Vector3(wingX, wingY, wingZ), 0.18);
        controls.target.lerp(new THREE.Vector3(suv.x + forwardX * 3.5, suv.y - 0.2, suv.z), 0.22);
      }
    }

    if (camMode !== 'cockpit') {
      controls.update();
    } else {
      camera.lookAt(controls.target);
    }

    const key = rows.map((r) => r.call + r.status + Math.floor(time * 2)).join('|');
    if (key !== trafficKey) {
      trafficKey = key;
      onTraffic?.(rows);
    }
    if (suv.phase !== suvPhaseKey) {
      suvPhaseKey = suv.phase;
      onSuvUpdate?.(suv);
    }

    vehicles.forEach((v, i) => {
      const direction = i % 2 ? -1 : 1;
      const t = (time * (i < 6 ? 0.0032 : 0.0062) + i * 0.11) % 1;
      v.position.set(
        direction > 0 ? -36 + 168 * t : 132 - 168 * t,
        0,
        (i < 6 ? 9 : 87) + direction * 1.3,
      );
      v.rotation.y = direction > 0 ? 0 : Math.PI;
    });

    beacon.emissiveIntensity = paused ? 1 : Math.sin(time * 4) > 0 ? 2.4 : 0.15;
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    if (disposed) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    if (!paused) {
      time += dt;
      if (suvMode === 'goAround') {
        specialClock += dt;
        if (specialClock > 11.5) {
          suvMode = 'cycle';
          suvClock = 0;
        }
      } else if (suvMode === 'takeoff') {
        specialClock += dt;
        if (specialClock > 19) {
          suvMode = 'cycle';
          suvClock = 0;
        }
      } else {
        suvClock += dt;
      }
    }
    if (transition) {
      transition.elapsed += dt;
      const dur = transition.duration || 0.85;
      const p = Math.min(1, transition.elapsed / dur);
      const q = p * p * (3 - 2 * p);
      // If focusing on a moving aircraft, track its live position during the fly-in!
      if (camMode === 'focus' && focusedCall) {
        const grp = findAircraftGroup(focusedCall);
        if (grp) {
          const liveTarget = grp.position.clone().add(new THREE.Vector3(0, 0.9, 0));
          const delta = liveTarget.clone().sub(transition.targetTo);
          transition.targetTo.copy(liveTarget);
          transition.to.add(delta);
          prevFocusPos.copy(grp.position);
        }
      }
      camera.position.lerpVectors(transition.from, transition.to, q);
      controls.target.lerpVectors(transition.targetFrom, transition.targetTo, q);
      controls.update();
      if (p === 1) {
        transition = null;
        onZoomChange?.(camera.position.distanceTo(controls.target));
      }
    }
    render(dt);
    adaptiveDpr.sample(dt, canvasW, canvasH);
    if (active) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function refreshLoop() {
    if (active && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!active) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  let lastReportedZoom = -1;
  let lastZoomAt = 0;
  const emitZoom = (force = false) => {
    const now = performance.now();
    if (!force && now - lastZoomAt < 120) return;
    const dist = Math.round(camera.position.distanceTo(controls.target));
    if (dist !== lastReportedZoom) {
      lastReportedZoom = dist;
      lastZoomAt = now;
      onZoomChange?.(dist);
    }
  };

  const onControlStart = () => {
    transition = null;
    if (camMode === 'suv' || camMode === 'cockpit' || camMode === 'wing') {
      camMode = 'overview';
    }
  };
  const onControlChange = () => {
    emitZoom(false);
    if (!active) render(0);
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('change', onControlChange);

  // Fast Bounding-Sphere Picking & Hover Highlighting (zero GLB triangle lag!)
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const sphereCenter = new THREE.Vector3();
  let lastHoverAt = 0;

  function pickAircraft(clientX, clientY, exact = false) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    mouse.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(mouse, camera);
    let bestCall = null;
    let bestCamDist = Infinity;
    const candidates = [];

    for (const g of allInteractiveGroups) {
      if (!g.visible) continue;
      g.getWorldPosition(sphereCenter);
      sphereCenter.y += 0.6;
      const call = g.userData.call;
      const r = call === '9N-CARGO' ? 5.6 : call === 'EV-4D01' || call === '9N-RESQ' ? 2.4 : 4.2;
      if (raycaster.ray.distanceSqToPoint(sphereCenter) <= r * r) {
        candidates.push(g);
        const d = camera.position.distanceToSquared(sphereCenter);
        if (d < bestCamDist) {
          bestCamDist = d;
          bestCall = call;
        }
      }
    }
    if (!exact || candidates.length <= 1) return bestCall;
    const hit = raycaster.intersectObjects(candidates, true)[0];
    if (!hit) return bestCall;
    let grp = hit.object;
    while (grp && !grp.userData.call) grp = grp.parent;
    return grp?.userData?.call || bestCall;
  }

  const down = (e) => {
    pointerDown = { x: e.clientX, y: e.clientY };
  };
  const move = (e) => {
    if (e.pointerType === 'touch' || pointerDown) return;
    const now = performance.now();
    if (now - lastHoverAt < 65) return;
    lastHoverAt = now;
    const call = pickAircraft(e.clientX, e.clientY, false);
    if (call !== hoveredCall) {
      hoveredCall = call;
      canvas.style.cursor = call ? 'pointer' : 'grab';
      onHover?.(call);
    }
  };
  const up = (e) => {
    if (!pointerDown) return;
    const origin = pointerDown;
    pointerDown = null;
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 7) return;
    const call = pickAircraft(e.clientX, e.clientY, true);
    if (call) {
      focusOnAircraft(call, call === '9N-CARGO' ? 14 : call === 'EV-4D01' || call === '9N-RESQ' ? 8.5 : 11.5);
      onSelect?.(call);
    }
  };
  const dblClick = (e) => {
    const call = pickAircraft(e.clientX, e.clientY, true);
    if (call) {
      focusOnAircraft(call, 6.2); // Extra close-up inspection on double-click!
      onSelect?.(call);
    } else {
      // Zoom smoothly in toward wherever user double-clicked
      const offset = camera.position.clone().sub(controls.target);
      offset.setLength(Math.max(controls.minDistance, offset.length() * 0.55));
      transition = {
        elapsed: 0,
        duration: 0.55,
        from: camera.position.clone(),
        to: controls.target.clone().add(offset),
        targetFrom: controls.target.clone(),
        targetTo: controls.target.clone(),
      };
    }
  };

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('dblclick', dblClick);

  const themeObserver = new MutationObserver(() => {
    if (paused || !active) render(0);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-phase'],
  });

  const ready = Promise.all(
    [suvPlane, ...moving, depPlane, ...gateParkedA350s.map((g) => g.plane)].map((p) => p.ready),
  ).then(() => render(0));

  return {
    ready,
    resize(w, h) {
      if (w <= 0 || h <= 0) return;
      canvasW = w;
      canvasH = h;
      adaptiveDpr.refreshMax(optimalDpr(1.65, 1.35, 1.05));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w / h < 0.8 ? 58 : 43;
      camera.updateProjectionMatrix();
      render(0);
    },
    setActive(value) {
      active = !!value;
      refreshLoop();
    },
    setPaused(value) {
      paused = !!value;
      refreshLoop();
    },
    setExploring(value) {
      wheelZoomEnabled = !!value;
      controls.enableZoom = wheelZoomEnabled;
      if (wheelZoomEnabled) {
        controls.listenToKeyEvents(canvas);
      }
    },
    setPointer() {},
    focusAircraft(call, dist) {
      if (!call) {
        selectedCall = null;
        focusedCall = null;
        return;
      }
      const d =
        dist ??
        (call === '9N-CARGO'
          ? 14
          : call === 'EV-4D01' || call === '9N-RESQ' || call === '9N-LUK'
            ? 8.5
            : 11.5);
      focusOnAircraft(call, d);
    },
    triggerAircraftAction(call, action) {
      if (call === '9N-CARGO' || action === 'toggleCargoVisor') {
        cargo747.toggleVisor();
        trafficKey = '';
        render(0);
      } else if (call === 'G-SUVM' || action === 'toggleDroopNose') {
        supersonic.toggleDroop();
        trafficKey = '';
        render(0);
      }
    },
    setView(name) {
      camMode = name;
      focusedCall = null;
      hasPrevFocus = false;
      if (name === 'suv' || name === 'cockpit' || name === 'wing') {
        selectedCall = 'SUV-1478';
        transition = null;
        refreshLoop();
        return;
      }
      const preset = presets[name] || presets.overview;
      transition = {
        elapsed: 0,
        duration: 0.85,
        from: camera.position.clone(),
        to: new THREE.Vector3(...preset[0]),
        targetFrom: controls.target.clone(),
        targetTo: new THREE.Vector3(...preset[1]),
      };
      if (reducedMotion) {
        camera.position.copy(transition.to);
        controls.target.copy(transition.targetTo);
        transition = null;
        controls.update();
      }
      refreshLoop();
    },
    setTimeMood(mood) {
      timeMood = mood || 'auto';
      render(0);
    },
    commandSuv(action) {
      paused = false;
      selectedCall = 'SUV-1478';
      if (action === 'land') {
        suvMode = 'cycle';
        suvClock = 10.2;
        if (camMode !== 'cockpit' && camMode !== 'wing') camMode = 'suv';
      } else if (action === 'takeoff') {
        suvMode = 'takeoff';
        specialClock = 0;
        if (camMode !== 'cockpit' && camMode !== 'wing') camMode = 'suv';
      } else if (action === 'goAround') {
        suvMode = 'goAround';
        specialClock = 0;
        if (camMode !== 'cockpit' && camMode !== 'wing') camMode = 'suv';
      } else if (action === 'gate') {
        suvMode = 'cycle';
        suvClock = 46.5;
        waterSaluteForce = true;
        focusOnAircraft('SUV-1478', 13.5);
      } else if (action === 'salute') {
        waterSaluteForce = !waterSaluteForce;
      }
      refreshLoop();
    },
    setZoomDistance(targetDist) {
      transition = null;
      if (camMode === 'suv' || camMode === 'cockpit' || camMode === 'wing') camMode = 'overview';
      const offset = camera.position.clone().sub(controls.target);
      if (offset.lengthSq() < 0.001) offset.set(0, 5, -10);
      offset.setLength(THREE.MathUtils.clamp(targetDist, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(offset);
      controls.update();
      onZoomChange?.(offset.length());
      render(0);
    },
    zoom(factor) {
      const current = camera.position.distanceTo(controls.target);
      this.setZoomDistance(current * factor);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      themeObserver.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('dblclick', dblClick);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      [suvPlane, ...moving, depPlane, ...gateParkedA350s.map((g) => g.plane)].forEach((p) => p.dispose());
      skyEnv.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
    },
  };
}
