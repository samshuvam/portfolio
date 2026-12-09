import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAirliner, createSkyEnvironment } from './airliner.js';
import { skyColors, mix } from '../components/hero/sky.js';

// The opening scene: Flight SUV-1478 departing Janakpur Airport (JKR / VNJP),
// runway 27. Everything is built from code, in metres.
//
// World axes: +X east, -Z north, +Y up. Runway 09/27 runs along X, 1,300 m
// by 30 m, centred on the origin, true headings 090 and 270. The runway 27
// threshold is the east end (x = +650); the aircraft departs west (-X),
// toward Kathmandu, then starts a gentle right turn to the north.
//
// Markings follow ICAO Annex 14 for a 30 m wide runway: 8 threshold stripes
// starting 6 m in, 30 m long; 9 m designation numerals 12 m beyond them;
// aiming point markings 300 m in (runway length 1,200 to 2,400 m), dashed
// centreline 30 m stripes with 20 m gaps, 0.9 m edge lines.

export const TIMELINE = {
  atc: [0.4, 2.5, 4.3], // when each radio line starts typing
  cut: 3.0, // establishing shot -> spotter shot
  roll: 3.2,
  liftoff: 5.8,
  gearUp: [6.25, 7.0],
  tilt: 8.2,
  dissolve: 7.35,
  end: 10.3,
};

const HALF_LEN = 650;
const HALF_W = 15;
const Y = { grass: 0.02, paved: 0.08, rubber: 0.12, paint: 0.17, shadow: 0.22 };
const PLANE_SCALE = 7; // the airliner model is 4 units long -> 28 m, ATR-sized
const GEAR_H = 0.485 * PLANE_SCALE; // centre above ground with gear down

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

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

const srgb = (rgb) => new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
const hexC = (hex) => new THREE.Color(hex);

// Give a geometry a flat vertex colour so many parts can share one draw call.
function tint(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
const flatRect = (cx, cz, sx, sz, y, color) => {
  const g = new THREE.PlaneGeometry(sx, sz);
  g.rotateX(-Math.PI / 2);
  g.translate(cx, y, cz);
  return tint(g, color);
};
const box = (cx, cy, cz, sx, sy, sz, color) => {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(cx, cy, cz);
  return tint(g, color);
};
const cyl = (cx, cy, cz, r0, r1, h, seg, color) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  g.translate(cx, cy, cz);
  return tint(g, color);
};

// ---- canvas textures --------------------------------------------------------

function canvasTex(w, h, draw, { repeat = null, srgb: isColor = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

// Terai patchwork: paddy, mustard, wheat and fallow plots split by bunds.
const FIELD_TONES = {
  basanta: ['#7f9a3e', '#a39548', '#8a7a4a', '#6f8f3a', '#b49a58'],
  grishma: ['#a08a58', '#8f7c50', '#b29a62', '#7d8a44', '#9c8a5c'],
  barsha: ['#4f8a34', '#5e9a3a', '#3f7a2e', '#6aa043', '#558f37'],
  sharad: ['#6e9a3a', '#8ca443', '#b7a04a', '#5e8c34', '#a8a04c'],
  hemanta: ['#c4a24a', '#a88a3e', '#8f9a44', '#b89a52', '#d0b25a'],
  shishir: ['#c9b23a', '#d8c24a', '#7f8f4a', '#a39a5a', '#e0c94e'],
};

function fieldsTexture(season) {
  const tones = FIELD_TONES[season] || FIELD_TONES.sharad;
  const rand = rng(2504);
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = tones[0];
      g.fillRect(0, 0, w, h);
      const cell = 32;
      for (let y = 0; y < h; y += cell) {
        let x = 0;
        while (x < w) {
          const pw = cell * (1 + Math.floor(rand() * 3));
          const cw = Math.min(pw, w - x);
          g.fillStyle = tones[Math.floor(rand() * tones.length)];
          g.fillRect(x, y, cw, cell);
          g.fillStyle = 'rgba(0,0,0,0.06)';
          if (rand() > 0.5) for (let k = 2; k < cell; k += 4) g.fillRect(x, y + k, cw, 1);
          else for (let k = 2; k < cw; k += 4) g.fillRect(x + k, y, 1, cell);
          x += pw;
        }
      }
      const img = g.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rand() - 0.5) * 24;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n * 0.7;
      }
      g.putImageData(img, 0, 0);
      g.fillStyle = 'rgba(214,200,160,0.42)';
      for (let y = 0; y < h; y += cell) g.fillRect(0, y, w, 2);
      for (let i = 0; i < 80; i++) g.fillRect(Math.floor(rand() * 16) * cell, Math.floor(rand() * 16) * cell, 2, cell);
      g.fillStyle = 'rgba(70,96,110,0.55)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 6 + rand() * 10, 4 + rand() * 7, rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
    },
    { repeat: [10, 10] },
  );
}

// Mown airfield grass: soft noise and the long stripes a tractor leaves.
function grassTexture(base) {
  const rand = rng(31);
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = (x / 32) % 2 ? 'rgba(255,255,230,0.025)' : 'rgba(0,30,0,0.025)';
        g.fillRect(x, 0, 32, h);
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
      g.fillStyle = 'rgba(120,96,50,0.18)';
      for (let i = 0; i < 50; i++) g.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 1 + rand() * 2);
    },
    { repeat: [24, 4] },
  );
}

// Asphalt: aggregate grain, darker rubber streaks down the centre where the
// wheels run, and lighter patch repairs. Tiles along the runway's length.
function asphaltTexture() {
  const rand = rng(909);
  return canvasTex(
    128,
    512,
    (g, w, h) => {
      g.fillStyle = '#44474c';
      g.fillRect(0, 0, w, h);
      const img = g.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (rand() - 0.5) * 30;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n;
      }
      g.putImageData(img, 0, 0);
      for (const cx of [w * 0.33, w * 0.67]) {
        const grad = g.createLinearGradient(cx - 15, 0, cx + 15, 0);
        grad.addColorStop(0, 'rgba(20,20,22,0)');
        grad.addColorStop(0.5, 'rgba(20,20,22,0.28)');
        grad.addColorStop(1, 'rgba(20,20,22,0)');
        g.fillStyle = grad;
        g.fillRect(cx - 15, 0, 30, h);
      }
      g.fillStyle = 'rgba(160,160,150,0.08)';
      for (let i = 0; i < 5; i++) g.fillRect(rand() * w * 0.8, rand() * h, 10 + rand() * 25, 18 + rand() * 48);
    },
    { repeat: [1, 1] },
  );
}

// The Himalaya, 150 km north, as Janakpur sees it on a clear autumn morning:
// a pale snow line floating above the haze (alpha mask, white = snow).
function himalayaTexture() {
  const rand = rng(8848);
  return canvasTex(
    2048,
    256,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const peaks = Array.from({ length: 26 }, () => ({ x: rand() * w, hh: 0.35 + rand() * 0.6, ww: 40 + rand() * 120 }));
      const top = (x) => {
        let y = 0.18 + 0.06 * Math.sin(x * 0.004) + 0.04 * Math.sin(x * 0.013 + 1);
        for (const p of peaks) {
          const dd = Math.abs(x - p.x) / p.ww;
          if (dd < 1) y = Math.max(y, p.hh * (1 - dd) ** 1.3);
        }
        y += (Math.abs(Math.sin(x * 0.09)) - 0.5) * 0.025;
        return h - 10 - y * (h - 30);
      };
      const grad = g.createLinearGradient(0, 30, 0, h);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, top(x));
      g.lineTo(w, h);
      g.closePath();
      g.fill();
    },
    { srgb: false },
  );
}

// A Dashain kite (changa): a diamond with a cross spar and a bold two-colour
// pattern. Four designs side by side; each kite picks one by UV offset.
const KITE_DESIGNS = [
  ['#e2312f', '#f6c445'],
  ['#1f6fd1', '#f4f1ea'],
  ['#2f8a3e', '#f2a31b'],
  ['#b0278a', '#f4f1ea'],
];
function kiteTexture() {
  return canvasTex(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128);
    KITE_DESIGNS.forEach(([a, b], i) => {
      const cx = i * 128 + 64;
      const diamond = () => {
        g.beginPath();
        g.moveTo(cx, 6);
        g.lineTo(cx + 54, 60);
        g.lineTo(cx, 122);
        g.lineTo(cx - 54, 60);
        g.closePath();
      };
      diamond();
      g.fillStyle = a;
      g.fill();
      g.save();
      diamond();
      g.clip();
      g.fillStyle = b;
      if (i % 2) g.fillRect(cx - 60, 6, 60, 56);
      else g.fillRect(cx - 60, 60, 120, 14);
      g.fillRect(cx, 60, 60, 66);
      g.restore();
      g.strokeStyle = 'rgba(40,24,10,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, 6);
      g.lineTo(cx, 122);
      g.moveTo(cx - 54, 60);
      g.quadraticCurveTo(cx, 40, cx + 54, 60);
      g.stroke();
    });
  });
}

// Runway designators: "27" in the left half, "09" in the right half.
function numeralTexture() {
  return canvasTex(512, 192, (g) => {
    g.clearRect(0, 0, 512, 192);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const draw = (txt, cx) => {
      g.save();
      g.translate(cx, 186);
      g.scale(1, 1.7); // Annex 14 numerals are tall and narrow (9 m by 3 m)
      g.font = '700 150px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
      g.fillText(txt, 0, 0);
      g.restore();
    };
    draw('27', 128);
    draw('09', 384);
  });
}

function signTexture() {
  const draw = (g, w, h) => {
    g.fillStyle = '#f3ecdc';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9b2f22';
    g.fillRect(0, 0, w, 14);
    g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#7a1f16';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '400 64px "Noto Sans Devanagari Variable", "Noto Sans Devanagari", sans-serif';
    g.fillText('जनकपुर विमानस्थल', w / 2, 70);
    g.fillStyle = '#1d2230';
    g.font = '700 78px "Geist Variable", "Helvetica Neue", Arial, sans-serif';
    g.fillText('JANAKPUR AIRPORT', w / 2, 150);
    g.font = '600 40px "Geist Mono Variable", ui-monospace, monospace';
    g.fillStyle = '#9b2f22';
    g.fillText('JKR  /  VNJP', w / 2, 214);
  };
  const tex = canvasTex(1024, 256, draw);
  // Redraw once the web fonts are in, so the sign uses them.
  document.fonts?.ready?.then(() => {
    const c = tex.image;
    if (!c || !c.getContext) return;
    draw(c.getContext('2d'), c.width, c.height);
    tex.needsUpdate = true;
  });
  return tex;
}

// Stripes for the windsock, orange and white per ICAO.
function sockTexture() {
  return canvasTex(64, 256, (g, w, h) => {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#f4f1ea' : '#ec5b1c';
      g.fillRect(0, (i * h) / 5, w, h / 5 + 1);
    }
  });
}

// A distant ring of tree tops on the flat Terai horizon (alpha mask).
function treelineTexture() {
  const rand = rng(78);
  return canvasTex(
    1024,
    64,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      let x = 0;
      while (x < w) {
        const r = 3 + rand() * 9;
        const top = h - 8 - rand() * 26;
        g.beginPath();
        g.arc(x, top + r, r, 0, Math.PI * 2);
        g.fill();
        g.fillRect(x - r, top + r, r * 2, h);
        x += r * (0.9 + rand() * 1.3);
      }
      g.fillRect(0, h - 10, w, 10);
    },
    { repeat: [7, 1], srgb: false },
  );
}

// Janaki Mandir in silhouette: three domes, corner towers and chhatris.
function templeTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    const base = 250;
    const dome = (x, b, dw, dh) => {
      g.beginPath();
      g.moveTo(x - dw / 2, b);
      g.bezierCurveTo(x - dw / 2, b - dh * 0.62, x - dw * 0.18, b - dh * 0.72, x, b - dh);
      g.bezierCurveTo(x + dw * 0.18, b - dh * 0.72, x + dw / 2, b - dh * 0.62, x + dw / 2, b);
      g.closePath();
      g.fill();
      g.fillRect(x - 1.5, b - dh - 14, 3, 14);
    };
    g.fillRect(40, 150, 432, base - 150); // main body
    g.fillRect(70, 110, 54, base - 110); // corner towers
    g.fillRect(388, 110, 54, base - 110);
    g.fillRect(186, 120, 140, 40);
    dome(97, 110, 56, 58);
    dome(415, 110, 56, 58);
    dome(256, 120, 92, 76);
    dome(160, 150, 30, 26);
    dome(352, 150, 30, 26);
    // gate arch cut out
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(236, base);
    g.lineTo(236, 210);
    g.arc(256, 210, 20, Math.PI, 0);
    g.lineTo(276, base);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }, { srgb: false });
}

function blobTexture() {
  return canvasTex(64, 64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.55)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

// ---- the flight path, simulated once and sampled per frame ------------------

const TAXI = (() => {
  // From the apron down the connector at x = 575, a quarter turn onto the
  // centreline, then a few metres west.
  const legs = [20, (Math.PI / 2) * 25, 12];
  const total = legs[0] + legs[1] + legs[2];
  return (s) => {
    if (s <= legs[0]) return { x: 575, z: -45 + s, yaw: -Math.PI / 2 };
    if (s <= legs[0] + legs[1]) {
      const a = (s - legs[0]) / 25;
      return { x: 550 + 25 * Math.cos(a), z: -25 + 25 * Math.sin(a), yaw: -Math.PI / 2 - a };
    }
    return { x: 550 - (s - legs[0] - legs[1]), z: 0, yaw: Math.PI };
  };
})();
const TAXI_LEN = 20 + (Math.PI / 2) * 25 + 12;

function buildPath() {
  const T = TIMELINE;
  const step = 1 / 120;
  const frames = [];
  const st = { x: 538, z: 0, alt: 0, v: 0, yaw: Math.PI };
  const total = 16;
  for (let i = 0; i <= total / step; i++) {
    const t = i * step;
    let f;
    if (t < T.roll) {
      const u = t < 0.2 ? 0 : Math.min(1, (t - 0.2) / 2.4);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const p = TAXI(e * TAXI_LEN);
      f = { x: p.x, z: p.z, alt: 0, yaw: p.yaw, v: 0 };
    } else {
      const a = t < T.liftoff ? 54 : 10;
      st.v += a * step;
      if (t > 6.8) st.yaw -= 0.11 * smooth((t - 6.8) / 1.2) * step; // right turn toward the north
      st.x += Math.cos(st.yaw) * st.v * step;
      st.z += -Math.sin(st.yaw) * st.v * step;
      if (t > T.liftoff) st.alt += Math.min(30, 26 * (t - T.liftoff)) * step;
      f = { x: st.x, z: st.z, alt: st.alt, yaw: st.yaw, v: st.v };
    }
    // pitch: rotate from 0.4 s before lift-off, then settle in the climb
    const rot = smooth((t - (T.liftoff - 0.45)) / 0.5) * 0.16 + smooth((t - T.liftoff) / 0.9) * 0.05;
    f.pitch = rot;
    f.bank = 0.24 * smooth((t - 6.8) / 1.1);
    f.gear = 1 - smooth((t - T.gearUp[0]) / (T.gearUp[1] - T.gearUp[0]));
    frames.push(f);
  }
  return {
    step,
    sample(t) {
      const k = Math.min(frames.length - 1, Math.max(0, t / step));
      const i = Math.floor(k);
      const j = Math.min(frames.length - 1, i + 1);
      const fr = k - i;
      const a = frames[i];
      const b = frames[j];
      const out = {};
      for (const key in a) out[key] = a[key] + (b[key] - a[key]) * fr;
      // yaw wraps from -PI to PI at the end of the taxi: never interpolate across it
      if (Math.abs(b.yaw - a.yaw) > 1) out.yaw = a.yaw;
      return out;
    },
  };
}

// ---- scene ------------------------------------------------------------------

export function createTakeoffScene({ canvas, accent = '#f08a24', world, weather, mobile = false, kites = false, superFog = false, onContextLost } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('No WebGL');
  const dprCap = mobile ? 1.25 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // Real sun shadows from the aircraft on desktop; phones keep the soft blob.
  const realShadows = !mobile;
  renderer.shadowMap.enabled = realShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const lost = (e) => {
    e.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 1.5, 7000);
  const disposables = [];
  const keep = (x) => {
    disposables.push(x);
    return x;
  };

  // ---- light and air from the real sky over Nepal ----------------------------
  const sunEl = world?.sun?.elevation ?? 30;
  const sunAz = ((world?.sun?.azimuth ?? 180) * Math.PI) / 180;
  const season = world?.season;
  const seasonId = season?.id || 'sharad';
  const night = clamp01((2 - sunEl) / 10);
  const day = 1 - night;
  const sky = skyColors(sunEl, { season, weather });

  const sunDir = new THREE.Vector3(Math.sin(sunAz), Math.sin((Math.max(sunEl, -10) * Math.PI) / 180), -Math.cos(sunAz)).normalize();
  const kind = weather?.kind;
  const wet = kind === 'rain' || kind === 'drizzle' || kind === 'storm';
  const overcast = kind === 'cloudy' || wet ? Math.max(0.55, weather?.cloud ?? 0.6) : (weather?.cloud ?? 0.2) * 0.4;

  const horizonC = srgb(sky.horizon);
  const winterFogRgb = day > 0.35 ? [214, 228, 240] : [22, 34, 52];
  const fogC = superFog ? srgb(winterFogRgb) : horizonC.clone();
  scene.background = horizonC.clone();
  // Start crisp on the Janakpur apron so the Terai Sheetlahar fog rolls in organically during taxi & lineup!
  const baseFogNear = superFog ? 260 : kind === 'fog' ? 40 : 320;
  const fogFar = superFog ? 2400 : kind === 'fog' ? 900 : wet ? 2200 : 4600 - (season?.scene?.haze ?? 0.1) * 1400;
  scene.fog = new THREE.Fog(horizonC.clone(), baseFogNear, fogFar);
  let cat3Active = false;
  let cat3ClockStart = -1;

  const hemi = new THREE.HemisphereLight(srgb(mix(sky.mid, [255, 255, 255], 0.25)), srgb(mix([92, 84, 60], sky.horizon, 0.2)), lerp(0.55, 1.5, day));
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(srgb(mix([255, 168, 98], [255, 246, 228], clamp01(sunEl / 25))), 0);
  sunLight.intensity = clamp01((sunEl + 2) / 6) * lerp(1.1, 2.8, clamp01(sunEl / 30)) * (1 - 0.65 * overcast);
  sunLight.position.set(sunDir.x, Math.max(0.08, sunDir.y), sunDir.z).multiplyScalar(100);
  scene.add(sunLight);
  scene.add(sunLight.target);
  if (realShadows) {
    sunLight.castShadow = sunLight.intensity > 0.15;
    sunLight.shadow.mapSize.set(2048, 2048);
    const sc = sunLight.shadow.camera;
    sc.left = sc.bottom = -45;
    sc.right = sc.top = 45;
    sc.near = 1;
    sc.far = 400;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.6;
    sunLight.shadow.radius = 3;
  }

  // Image-based light for the paint: the same sky, prefiltered, so the
  // aircraft reflects blue above, warm haze along its flanks and the dark
  // fields under its belly instead of reading as flat white.
  const env = createSkyEnvironment(renderer, { size: 64 });
  env.update({
    top: srgb(sky.top),
    horizon: srgb(mix(sky.horizon, [236, 214, 178], 0.25 * day)),
    ground: srgb(mix([118, 116, 96], [10, 14, 20], night)),
    sunDir,
    sunColor: srgb(mix([255, 168, 98], [255, 246, 228], clamp01(sunEl / 25))),
    sun: clamp01((sunEl + 2) / 6) * (1 - 0.7 * overcast),
  });
  scene.environment = env.texture;
  scene.environmentIntensity = lerp(0.18, 1, day);
  // moonlight at night, soft and blue
  const moon = new THREE.DirectionalLight(hexC('#9fb4ff'), night * (0.25 + 0.55 * (world?.moon?.illumination ?? 0.5)));
  moon.position.set(-40, 80, 30);
  scene.add(moon);

  // Sky dome with sun glow and a few stars.
  const skyMat = keep(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: srgb(sky.top) },
        uMid: { value: srgb(sky.mid) },
        uHorizon: { value: horizonC.clone() },
        uSunDir: { value: sunDir.clone() },
        uSunColor: { value: srgb(mix([255, 150, 80], [255, 240, 210], clamp01(sunEl / 20))) },
        uSunVis: { value: clamp01((sunEl + 3) / 6) * (1 - 0.8 * overcast) },
        uStars: { value: night * (1 - overcast) },
        uHaze: { value: srgb(mix(sky.horizon, [236, 214, 178], 0.35 * day)) },
        uHazeAmt: { value: 0.35 + (season?.scene?.haze ?? 0.1) * 0.8 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uMid, uHorizon, uSunDir, uSunColor;
        uniform vec3 uHaze;
        uniform float uSunVis, uStars, uHazeAmt;
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
          col = mix(col, uTop, smoothstep(0.2, 0.85, h));
          float s = max(dot(d, uSunDir), 0.0);
          col += uSunColor * (pow(s, 900.0) * 4.0 + pow(s, 14.0) * 0.32 + pow(s, 3.0) * 0.06) * uSunVis;
          // Terai haze: a warm, sunlit band of dust and moisture that sits on
          // the flat horizon and glows toward the sun.
          float band = exp(-max(h, 0.0) * 14.0);
          col = mix(col, uHaze, band * uHazeAmt);
          col += uSunColor * band * pow(s, 2.0) * 0.22 * uSunVis;
          vec3 cell = floor(d * 420.0);
          float st = step(0.9982, hash(cell)) * smoothstep(0.05, 0.3, h) * uStars;
          col += vec3(st * (0.6 + 0.4 * hash(cell + 3.1)));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  const skyMesh = new THREE.Mesh(keep(new THREE.SphereGeometry(5000, 32, 16)), skyMat);
  skyMesh.renderOrder = -10;
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // ---- ground: fields, the distant tree line and a hint of Janakpur ---------
  const fieldsTex = keep(fieldsTexture(seasonId));
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2)), keep(new THREE.MeshLambertMaterial({ map: fieldsTex })));
  ground.receiveShadow = realShadows;
  scene.add(ground);

  // The Himalaya on the northern horizon: only on clear days, as in life.
  const clearAir = kind === 'fog' || wet ? 0 : clamp01(1 - overcast * 1.6) * (1 - (season?.scene?.haze ?? 0.1));
  if (clearAir > 0.05 && day > 0.05) {
    const snowTex = keep(himalayaTexture());
    const snowMat = keep(
      new THREE.MeshBasicMaterial({
        color: srgb(mix(mix(sky.horizon, [255, 255, 255], 0.55), [255, 196, 150], clamp01(1 - sunEl / 14) * 0.5)),
        alphaMap: snowTex,
        transparent: true,
        opacity: 0.55 * clearAir * day,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    // a 120 degree arc of a 4.6 km cylinder, centred on north (-Z)
    const arc = new THREE.Mesh(keep(new THREE.CylinderGeometry(4600, 4600, 340, 48, 1, true, Math.PI - Math.PI / 3, (Math.PI * 2) / 3)), snowMat);
    arc.position.y = 150;
    arc.renderOrder = -5;
    scene.add(arc);
  }

  const treeTex = keep(treelineTexture());
  const ringMat = keep(new THREE.MeshBasicMaterial({ color: srgb(mix([40, 62, 38], sky.horizon, 0.25 + night * 0.4)), alphaMap: treeTex, transparent: true, alphaTest: 0.4, side: THREE.BackSide, depthWrite: false }));
  const ring = new THREE.Mesh(keep(new THREE.CylinderGeometry(3300, 3300, 70, 48, 1, true)), ringMat);
  ring.position.y = 33;
  scene.add(ring);

  const templeTex = keep(templeTexture());
  const templeMat = keep(new THREE.MeshBasicMaterial({ color: srgb(mix([226, 222, 210], sky.horizon, 0.35 + night * 0.4)), alphaMap: templeTex, transparent: true, alphaTest: 0.35, depthWrite: false }));
  const temple = new THREE.Mesh(keep(new THREE.PlaneGeometry(190, 95)), templeMat);
  temple.position.set(1300, 46, -2700);
  temple.lookAt(300, 46, 0);
  scene.add(temple);

  // ---- paved surfaces (one draw call, vertex coloured) ----------------------
  const grassC = hexC(seasonId === 'shishir' || seasonId === 'grishma' ? '#8f9150' : '#6f8c4a');
  const asphalt = hexC('#3a3d42');
  const rubber = hexC('#2a2c30');
  const concrete = hexC('#a7a59e');
  // airport strip and infield: mown grass
  const grassTex = keep(grassTexture(`#${grassC.getHexString(THREE.SRGBColorSpace)}`));
  const infield = new THREE.Mesh(keep(new THREE.PlaneGeometry(1600, 260).rotateX(-Math.PI / 2).translate(0, Y.grass, -30)), keep(new THREE.MeshLambertMaterial({ map: grassTex, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 })));
  infield.receiveShadow = realShadows;
  scene.add(infield);
  // the runway: textured asphalt, the grain running along its length
  const asphaltTex = keep(asphaltTexture());
  asphaltTex.repeat.set(1, 22);
  const runwayGeo = keep(new THREE.PlaneGeometry(HALF_W * 2, HALF_LEN * 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, Y.paved, 0));
  const runway = new THREE.Mesh(runwayGeo, keep(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: wet ? 0.35 : 0.92, metalness: 0, envMapIntensity: wet ? 0.9 : 0.25, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  runway.receiveShadow = realShadows;
  scene.add(runway);
  const surfaces = [
    flatRect(575, -32.5, 15, 35, Y.paved, asphalt), // connector taxiway
    flatRect(585, -72, 120, 44, Y.paved, concrete), // apron
    flatRect(640 - 260, -6, 140, 18, Y.rubber, rubber), // rubber deposits (touchdown zone of 09 arrivals)
    flatRect(-640 + 260, 6, 140, 18, Y.rubber, rubber),
    flatRect(585, -150, 160, 22, Y.paved, hexC('#6b6a64')), // landside road
  ];
  const surfMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  const surfGeo = keep(mergeGeometries(surfaces));
  surfaces.forEach((g) => g.dispose());
  const surfMesh = new THREE.Mesh(surfGeo, surfMat);
  surfMesh.receiveShadow = realShadows;
  scene.add(surfMesh);

  // ---- runway and taxiway paint (one instanced draw call) -------------------
  const marks = [];
  const white = hexC('#f2f1ec');
  const yellow = hexC('#f2c230');
  const rect = (cx, cz, sx, sz, c = white) => marks.push({ cx, cz, sx, sz, c });
  for (const s of [1, -1]) {
    const thr = s * HALF_LEN;
    // threshold: 8 stripes, 30 m long, 6 m in from the threshold
    [2.55, 5.75, 8.95, 12.15].forEach((zc) => {
      rect(thr - s * 21, zc, 30, 1.7);
      rect(thr - s * 21, -zc, 30, 1.7);
    });
    // aiming point markings: begin 300 m in, 45 m long
    rect(thr - s * (300 + 22.5), 8.5, 45, 5);
    rect(thr - s * (300 + 22.5), -8.5, 45, 5);
  }
  // centreline: 30 m stripes, 20 m gaps, between the two designators
  const clStart = HALF_LEN - 69;
  const clLen = clStart * 2;
  const nStripes = Math.floor((clLen + 20) / 50);
  const pitch = (clLen - 30) / (nStripes - 1);
  for (let i = 0; i < nStripes; i++) rect(clStart - 15 - i * pitch, 0, 30, 0.45);
  // edge lines, full length
  rect(0, HALF_W - 0.45, HALF_LEN * 2, 0.9);
  rect(0, -(HALF_W - 0.45), HALF_LEN * 2, 0.9);
  // taxiway: yellow centreline curving onto the runway centreline, holding position
  rect(575, -38, 0.3, 24, yellow);
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * (Math.PI / 2);
    const a1 = ((i + 1) / 10) * (Math.PI / 2);
    const am = (a0 + a1) / 2;
    marks.push({ cx: 550 + 25 * Math.cos(am), cz: -25 + 25 * Math.sin(am), sx: 0.3, sz: 25 * (a1 - a0) + 0.1, c: yellow, rot: -am });
  }
  [-43.6, -44.4].forEach((z) => rect(575, z, 15, 0.3, yellow));
  for (let i = 0; i < 5; i++) {
    [-45.6, -46.4].forEach((z) => rect(568.5 + i * 3, z, 1.5, 0.3, yellow));
  }
  const markGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const markMat = keep(new THREE.MeshLambertMaterial({ color: 0xe6e4dc, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const markMesh = new THREE.InstancedMesh(markGeo, markMat, marks.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  marks.forEach((mk, i) => {
    q.setFromAxisAngle(up, mk.rot || 0);
    m4.compose(new THREE.Vector3(mk.cx, Y.paint, mk.cz), q, new THREE.Vector3(mk.sx, 1, mk.sz));
    markMesh.setMatrixAt(i, m4);
    markMesh.setColorAt(i, mk.c);
  });
  markMesh.receiveShadow = realShadows;
  scene.add(markMesh);

  // Designators "27" (east end, read by a pilot heading 270) and "09".
  const numTex = keep(numeralTexture());
  const numPlate = (u0, rotY, x) => {
    const g = new THREE.PlaneGeometry(12, 9);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * 0.5);
    g.rotateX(-Math.PI / 2);
    g.rotateY(rotY);
    g.translate(x, Y.paint, 0);
    return g;
  };
  const numParts = [numPlate(0, Math.PI / 2, HALF_LEN - 52.5), numPlate(0.5, -Math.PI / 2, -(HALF_LEN - 52.5))];
  const numGeo = keep(mergeGeometries(numParts));
  numParts.forEach((g) => g.dispose());
  const numMat = keep(new THREE.MeshLambertMaterial({ map: numTex, transparent: true, alphaTest: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  scene.add(new THREE.Mesh(numGeo, numMat));

  // ---- buildings: terminal, control tower, windsock mast (one draw call) ----
  const cream = hexC('#efe6d2');
  const brick = hexC('#a5452f');
  const greyC = hexC('#8e8b84');
  const parts = [
    box(585, 4, -112, 80, 8, 18, cream),
    box(585, 8.5, -112, 84, 1, 21, brick), // roof band
    box(585, 3.6, -101.2, 34, 0.6, 4, greyC), // porch canopy
    box(560, 1.8, -101.6, 0.5, 3.6, 0.5, greyC),
    box(610, 1.8, -101.6, 0.5, 3.6, 0.5, greyC),
    box(585, 11, -112.5, 0.6, 4, 0.6, greyC), // sign posts
    cyl(505, 8, -104, 2.2, 2.6, 16, 10, cream), // tower shaft
    cyl(505, 16.4, -104, 4.4, 4.4, 0.8, 8, brick), // cab floor
    cyl(505, 20.2, -104, 4.8, 4.6, 0.6, 8, brick), // cab roof
    cyl(505, 22.4, -104, 0.08, 0.08, 4, 4, greyC), // antenna
    cyl(615, 3, 42, 0.1, 0.14, 6, 6, hexC('#d8d4cc')), // windsock mast
    cyl(470, 7, -82, 0.25, 0.3, 14, 6, greyC), // apron flood mast
    cyl(650, 7, -82, 0.25, 0.3, 14, 6, greyC),
    box(470, 14.3, -82, 2.4, 0.6, 0.6, greyC),
    box(650, 14.3, -82, 2.4, 0.6, 0.6, greyC),
    box(430, 3, -120, 26, 6, 20, hexC('#c9c3b4')), // hangar
  ];
  const bGeo = keep(mergeGeometries(parts));
  parts.forEach((g) => g.dispose());
  const bMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(new THREE.Mesh(bGeo, bMat));

  // glass: terminal window band and tower cab (glow warm at night)
  const glassParts = [];
  const band = new THREE.PlaneGeometry(72, 2.4);
  band.translate(585, 4.6, -102.95);
  glassParts.push(band);
  const lower = new THREE.PlaneGeometry(28, 2.6);
  lower.translate(585, 1.3, -102.95);
  glassParts.push(lower);
  const cab = new THREE.CylinderGeometry(4.6, 4.2, 3.4, 8, 1, true);
  cab.translate(505, 18.5, -104);
  glassParts.push(cab.toNonIndexed());
  cab.dispose();
  const glassGeo = keep(mergeGeometries(glassParts.map((g) => (g.index ? g.toNonIndexed() : g))));
  glassParts.forEach((g) => g.dispose());
  const glassMat = keep(new THREE.MeshLambertMaterial({ color: hexC('#27303c'), emissive: hexC('#ffcf8a'), emissiveIntensity: night * 0.85, side: THREE.DoubleSide }));
  scene.add(new THREE.Mesh(glassGeo, glassMat));

  // the sign on the terminal roof, facing the runway
  const signTex = keep(signTexture());
  const signMat = keep(new THREE.MeshLambertMaterial({ map: signTex, emissive: hexC('#ffffff'), emissiveMap: signTex, emissiveIntensity: night * 0.55 }));
  const sign = new THREE.Mesh(keep(new THREE.PlaneGeometry(34, 8.5)), signMat);
  sign.position.set(585, 13.2, -112.1);
  scene.add(sign);

  // windsock: a striped truncated cone that streams with the live wind
  const windKmh = weather?.wind ?? 6;
  const sockTex = keep(sockTexture());
  const sockGeo = keep(new THREE.CylinderGeometry(0.45, 0.22, 3.6, 12, 1, true));
  sockGeo.rotateZ(Math.PI / 2); // axis along X; wide mouth at -X
  sockGeo.translate(1.8, 0, 0);
  const sock = new THREE.Mesh(sockGeo, keep(new THREE.MeshLambertMaterial({ map: sockTex, side: THREE.DoubleSide })));
  sock.position.set(615, 5.8, 42);
  sock.rotation.y = -0.6; // streaming roughly east (illustrative: the feed has speed, not direction)
  const sockLift = clamp01(windKmh / 28);
  sock.rotation.z = lerp(-1.25, -0.08, sockLift);
  scene.add(sock);

  // ---- trees and mango groves (one instanced draw call) ---------------------
  const trunk = tint(new THREE.CylinderGeometry(0.3, 0.45, 3.2, 5).translate(0, 1.6, 0), hexC('#5a4a3a'));
  const crown = tint(new THREE.IcosahedronGeometry(1, 2).scale(3.6, 3, 3.6).translate(0, 5.4, 0), hexC('#ffffff'));
  const flat = (g) => (g.index ? g.toNonIndexed() : g);
  const treeGeo = keep(mergeGeometries([flat(trunk), flat(crown)]));
  trunk.dispose();
  crown.dispose();
  const treeMat = keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const rand = rng(1910);
  const spots = [];
  const blocked = (x, z) => (Math.abs(x) < 820 && z > -190 && z < 95) || Math.hypot(x - 300, z - 52) < 40;
  const tryAdd = (x, z, s, mango) => {
    if (!blocked(x, z)) spots.push({ x, z, s, mango });
  };
  // mango groves: dense clumps of round dark crowns
  for (let gI = 0; gI < (mobile ? 18 : 26); gI++) {
    const ang = rand() * Math.PI * 2;
    const dist = 260 + rand() * 1700;
    const gx = Math.cos(ang) * dist;
    const gz = Math.sin(ang) * dist * 0.8;
    const n = 8 + Math.floor(rand() * (mobile ? 10 : 16));
    for (let i = 0; i < n; i++) tryAdd(gx + (rand() - 0.5) * 90, gz + (rand() - 0.5) * 70, 1 + rand() * 0.7, true);
  }
  // trees along the airport fence and the field bunds
  for (let i = 0; i < (mobile ? 70 : 120); i++) tryAdd(-900 + rand() * 1900, 110 + rand() * 40, 0.8 + rand() * 0.8, false);
  for (let i = 0; i < (mobile ? 50 : 90); i++) tryAdd(-900 + rand() * 1900, -210 - rand() * 60, 0.8 + rand() * 0.8, false);
  for (let i = 0; i < (mobile ? 40 : 80); i++) tryAdd((rand() - 0.5) * 3600, (rand() - 0.5) * 3000, 0.7 + rand() * 0.9, false);
  // Terai trees stay green most of the year; the season only tints them.
  const foliage = ['#2f6b2c', '#3d7a33', '#4a8a3a', ...(season?.scene?.foliage || [])].map(hexC);
  const mangoC = hexC('#2f5a2a');
  const nightDim = 1 - night * 0.2;
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, spots.length);
  const tColor = new THREE.Color();
  spots.forEach((sp, i) => {
    q.setFromAxisAngle(up, rand() * Math.PI);
    m4.compose(new THREE.Vector3(sp.x, 0, sp.z), q, new THREE.Vector3(sp.s, sp.s * (sp.mango ? 0.9 : 1.15), sp.s));
    trees.setMatrixAt(i, m4);
    tColor.copy(sp.mango ? mangoC : foliage[i % foliage.length]).lerp(mangoC, sp.mango ? 0.2 : 0.55).multiplyScalar(nightDim * (0.85 + rand() * 0.3));
    trees.setColorAt(i, tColor);
  });
  trees.castShadow = false;
  scene.add(trees);

  // ---- airfield lighting (one draw call of glow points) ----------------------
  const lp = [];
  const lc = [];
  const ls = [];
  const addLight = (x, y, z, hex, size) => {
    const c = hexC(hex);
    lp.push(x, y, z);
    lc.push(c.r, c.g, c.b);
    ls.push(size);
  };
  for (let x = -HALF_LEN; x <= HALF_LEN + 0.1; x += 60) {
    addLight(x, 0.6, HALF_W + 1.5, '#fff1c8', superFog ? 4.4 : 3.2);
    addLight(x, 0.6, -HALF_W - 1.5, '#fff1c8', superFog ? 4.4 : 3.2);
  }
  // ICAO CAT IIIB high-intensity runway centreline lights (white -> alternating red/white -> red final 300m)
  for (let x = HALF_LEN - 20; x >= -HALF_LEN + 20; x -= 25) {
    const distFromEnd = x - -HALF_LEN;
    const colHex = distFromEnd < 260 ? '#ff3b30' : distFromEnd < 520 && Math.floor(x / 25) % 2 === 0 ? '#ff5442' : '#96ffe0';
    addLight(x, 0.42, 0, colHex, superFog ? 4.0 : 2.2);
  }
  for (const s of [1, -1]) {
    for (let k = -6; k <= 6; k += 2) {
      addLight(s * (HALF_LEN + 1.2), 0.5, k * 1.9, '#4dff8a', superFog ? 4.6 : 3.4); // threshold, green
      addLight(s * (HALF_LEN + 0.2), 0.5, k * 1.9 + 1, '#ff3b30', superFog ? 4.0 : 3.0); // runway end, red
    }
  }
  for (let z = -18; z >= -50; z -= 8) {
    addLight(566.5, 0.5, z, '#4d7bff', 2.4); // taxiway edges, blue
    addLight(583.5, 0.5, z, '#4d7bff', 2.4);
  }
  addLight(470, 14, -81, '#ffd9a0', 9); // apron floods
  addLight(650, 14, -81, '#ffd9a0', 9);
  addLight(505, 23.5, -104, '#ff3b30', 3.5); // tower obstruction light
  const lightGeo = keep(new THREE.BufferGeometry());
  lightGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lightGeo.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  lightGeo.setAttribute('size', new THREE.Float32BufferAttribute(ls, 1));
  const lightMat = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: 400 }, uGain: { value: superFog ? 0.92 : 0.12 + 0.95 * night }, uFogFar: { value: Math.max(fogFar, 950) } },
      vertexShader: /* glsl */ `
        attribute vec3 color;
        attribute float size;
        uniform float uScale, uFogFar;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * uScale / -mv.z, 1.5, 64.0);
          vFade = 1.0 - 0.85 * smoothstep(uFogFar * 0.15, uFogFar * 0.6, -mv.z);
          vColor = color;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain;
        varying vec3 vColor;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(0.0, 1.0 - d), 2.2) + 0.6 * smoothstep(0.3, 0.0, d);
          gl_FragColor = vec4(vColor, a * uGain * vFade);
        }`,
    }),
  );
  const lightPoints = new THREE.Points(lightGeo, lightMat);
  lightPoints.frustumCulled = false;
  scene.add(lightPoints);

  // ---- winter mist, rolling Sheetlahar ground fog banks, 3D CAT IIIB laser gates & wingtip vortices ----
  let mistPts = null;
  let fogSheets = null;
  let cat3Gates = null;
  let wingTrails = null;

  if (superFog) {
    // 1. Soft diamond-dust & mist particles (zero square blocks; kept outside lens radius)
    const count = mobile ? 140 : 280;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    const mr = rng(208301);
    const mistTex = keep(
      canvasTex(64, 64, (g) => {
        const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        rg.addColorStop(0, 'rgba(255,255,255,0.92)');
        rg.addColorStop(0.42, 'rgba(232,245,255,0.42)');
        rg.addColorStop(1, 'rgba(232,245,255,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, 64, 64);
      }),
    );
    for (let i = 0; i < count; i++) {
      const angle = mr() * Math.PI * 2;
      const dist = 24 + mr() * 98;
      seeds[i * 3] = Math.cos(angle) * dist;
      seeds[i * 3 + 1] = 1.0 + mr() * 28;
      seeds[i * 3 + 2] = Math.sin(angle) * dist;
    }
    const mg = keep(new THREE.BufferGeometry());
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mm = keep(
      new THREE.PointsMaterial({
        map: mistTex,
        color: day > 0.35 ? 0xf5fbff : 0xbdd8f2,
        size: 1.85,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    );
    mistPts = { mesh: new THREE.Points(mg, mm), pos, seeds, count, mat: mm };
    mistPts.mesh.frustumCulled = false;
    scene.add(mistPts.mesh);

    // 2. Rolling volumetric Terai ground-fog bank sheets gliding organically across Runway 27
    const bankTex = keep(
      canvasTex(
        256,
        256,
        (g, w, h) => {
          g.clearRect(0, 0, w, h);
          const br = rng(20839);
          for (let k = 0; k < 22; k++) {
            const x = 36 + br() * (w - 72);
            const y = 36 + br() * (h - 72);
            const r = 34 + br() * 58;
            const rg = g.createRadialGradient(x, y, 0, x, y, r);
            rg.addColorStop(0, 'rgba(236, 246, 255, 0.42)');
            rg.addColorStop(0.55, 'rgba(220, 236, 250, 0.16)');
            rg.addColorStop(1, 'rgba(220, 236, 250, 0)');
            g.fillStyle = rg;
            g.fillRect(0, 0, w, h);
          }
        },
        { repeat: [4, 2] },
      ),
    );
    const sheetGeo = keep(new THREE.PlaneGeometry(2400, 900).rotateX(-Math.PI / 2));
    fogSheets = [1.8, 5.6, 11.4].map((yPos, idx) => {
      const mat = keep(
        new THREE.MeshBasicMaterial({
          map: bankTex,
          color: day > 0.35 ? 0xe4f1fc : 0x3b5472,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      const mesh = new THREE.Mesh(sheetGeo, mat);
      mesh.position.set(160, yPos, idx * 14 - 14);
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, mat, baseY: yPos, speedX: 16 + idx * 9, speedZ: 5 + idx * 3, maxOp: 0.42 - idx * 0.08 };
    });

    // 3. 3D Holographic ILS CAT IIIB Localizer Guidance Gates down Runway 27 & climb corridor
    const gateGroup = new THREE.Group();
    const gateItems = [];
    const gateVerts = new Float32Array([
      // Left & right glowing L-brackets + bottom chevron
      -13, 1.0, 0, -13, 10.5, 0,
      -13, 10.5, 0, -8.5, 13.5, 0,
      13, 1.0, 0, 13, 10.5, 0,
      13, 10.5, 0, 8.5, 13.5, 0,
      -6.5, 0.8, 0, 0, 2.2, 0,
      0, 2.2, 0, 6.5, 0.8, 0,
    ]);
    const gateGeo = keep(new THREE.BufferGeometry());
    gateGeo.setAttribute('position', new THREE.BufferAttribute(gateVerts, 3));
    const gateCount = 14;
    for (let i = 0; i < gateCount; i++) {
      const x = 490 - i * 76;
      const climbT = Math.max(0, (120 - x) / 480);
      const y = climbT * climbT * 36;
      const z = -climbT * climbT * 14;
      const mat = keep(
        new THREE.LineBasicMaterial({
          color: i < 10 ? 0x6dffda : 0x74d8ff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      const line = new THREE.LineSegments(gateGeo, mat);
      line.position.set(x, y, z);
      line.rotation.y = Math.PI / 2;
      line.scale.setScalar(1 + climbT * 0.45);
      gateGroup.add(line);
      gateItems.push({ line, mat, x, idx: i });
    }
    gateGroup.visible = false;
    scene.add(gateGroup);
    cat3Gates = { group: gateGroup, items: gateItems };

    // 4. Aerodynamic Wingtip Condensation Vortices (stream behind wings during damp fog takeoff!)
    const SEG_T = 26;
    const makeTrail = () => {
      const arr = new Float32Array(SEG_T * 3);
      const g = keep(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const m = keep(
        new THREE.LineBasicMaterial({
          color: day > 0.35 ? 0xffffff : 0xcbe8ff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
        }),
      );
      const line = new THREE.Line(g, m);
      line.frustumCulled = false;
      scene.add(line);
      return { line, g, m, arr, hist: [] };
    };
    wingTrails = { left: makeTrail(), right: makeTrail(), maxLen: SEG_T, tmpL: new THREE.Vector3(), tmpR: new THREE.Vector3() };
  }

  // ---- rain (only when it is raining in Nepal right now) --------------------
  let rain = null;
  if (wet) {
    const count = mobile ? 700 : 1400;
    const pos = new Float32Array(count * 6);
    const seeds = new Float32Array(count * 3);
    const rr = rng(7);
    for (let i = 0; i < count; i++) {
      seeds[i * 3] = (rr() - 0.5) * 120;
      seeds[i * 3 + 1] = rr() * 60;
      seeds[i * 3 + 2] = (rr() - 0.5) * 120;
    }
    const rg = keep(new THREE.BufferGeometry());
    rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rm = keep(new THREE.LineBasicMaterial({ color: hexC('#c9d4e2'), transparent: true, opacity: kind === 'drizzle' ? 0.25 : 0.4, fog: false }));
    rain = { mesh: new THREE.LineSegments(rg, rm), pos, seeds, count };
    rain.mesh.frustumCulled = false;
    scene.add(rain.mesh);
  }

  // ---- Dashain kites over the fields (only while Dashain is on) -------------
  // Each kite is a quad tethered by a long sagging string to a rooftop or a
  // field bund. They bob and yaw in the live wind; strings are one draw call.
  let kiteRig = null;
  if (kites && day > 0.15) {
    const kr = rng(2083);
    const count = mobile ? 14 : 26;
    const kiteTex = keep(kiteTexture());
    const kiteGeo = keep(new THREE.PlaneGeometry(1, 1.15));
    const kiteMat = keep(new THREE.MeshLambertMaterial({ map: kiteTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
    // per-instance design via a uv offset attribute
    const offs = new Float32Array(count);
    const list = [];
    for (let i = 0; i < count; i++) {
      // clusters north and south of the airfield, plus a few high over the
      // threshold where the climb-out camera looks up
      const band = i % 3;
      const x = band === 0 ? 380 + kr() * 520 : -400 + kr() * 1200;
      const z = band === 0 ? 125 + kr() * 160 : band === 1 ? -220 - kr() * 260 : -480 - kr() * 420;
      const anchor = new THREE.Vector3(x + (kr() - 0.5) * 40, 4, z + (kr() - 0.5) * 40);
      const hgt = band === 0 ? 28 + kr() * 50 : 50 + kr() * 110;
      // drawn a little larger than life so they read at this distance
      list.push({ anchor, base: new THREE.Vector3(anchor.x - 20 - kr() * 30, hgt, anchor.z + (kr() - 0.5) * 30), size: 3.6 + kr() * 2.4, ph: kr() * 6.28, f: 0.6 + kr() * 0.7 });
      offs[i] = Math.floor(kr() * KITE_DESIGNS.length) / KITE_DESIGNS.length;
    }
    kiteGeo.setAttribute('kiteU', new THREE.InstancedBufferAttribute(offs, 1));
    kiteMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float kiteU;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2(vMapUv.x * 0.25 + kiteU, vMapUv.y);');
    };
    const mesh = new THREE.InstancedMesh(kiteGeo, kiteMat, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const SEG = 10;
    const strPos = new Float32Array(count * SEG * 2 * 3);
    const strGeo = keep(new THREE.BufferGeometry());
    strGeo.setAttribute('position', new THREE.BufferAttribute(strPos, 3));
    const strMat = keep(new THREE.LineBasicMaterial({ color: hexC('#f2ead8'), transparent: true, opacity: 0.4 }));
    const strings = new THREE.LineSegments(strGeo, strMat);
    strings.frustumCulled = false;
    scene.add(strings);
    kiteRig = { mesh, list, strPos, strGeo, SEG, gust: 0.4 + clamp01((weather?.wind ?? 8) / 25) };
  }
  const kPos = new THREE.Vector3();
  const kQ = new THREE.Quaternion();
  const kE = new THREE.Euler();
  const kS = new THREE.Vector3();
  const kM = new THREE.Matrix4();
  function flyKites(t) {
    if (!kiteRig) return;
    const { mesh, list, strPos, strGeo, SEG, gust } = kiteRig;
    list.forEach((k, i) => {
      const w = t * k.f + k.ph;
      kPos.set(k.base.x + Math.sin(w * 0.7) * 6 * gust, k.base.y + Math.sin(w * 1.3) * 3 * gust, k.base.z + Math.cos(w * 0.9) * 5 * gust);
      // face back down the string toward the flyer, with a lively yaw and roll
      kE.set(-0.35 + Math.sin(w * 1.7) * 0.12, Math.atan2(k.anchor.x - kPos.x, k.anchor.z - kPos.z) + Math.sin(w * 2.1) * 0.35 * gust, Math.sin(w * 1.1) * 0.4 * gust, 'YXZ');
      kQ.setFromEuler(kE);
      kS.setScalar(k.size);
      kM.compose(kPos, kQ, kS);
      mesh.setMatrixAt(i, kM);
      // the string: a sagging curve from the flyer to the kite
      for (let j = 0; j < SEG; j++) {
        for (let e = 0; e < 2; e++) {
          const u = (j + e) / SEG;
          const o = (i * SEG + j) * 6 + e * 3;
          const sag = Math.sin(u * Math.PI) * (k.base.y * 0.12);
          strPos[o] = lerp(k.anchor.x, kPos.x, u);
          strPos[o + 1] = lerp(k.anchor.y, kPos.y, u * u * 0.6 + u * 0.4) - sag * 0.4;
          strPos[o + 2] = lerp(k.anchor.z, kPos.z, u);
        }
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    strGeo.attributes.position.needsUpdate = true;
  }

  // ---- the aircraft ----------------------------------------------------------
  const plane = createAirliner({ accent });
  plane.group.scale.setScalar(PLANE_SCALE);
  plane.group.rotation.order = 'YZX';
  plane.setGear(1);
  scene.add(plane.group);
  const sprites = [];
  plane.group.traverse((o) => {
    if (o.isSprite) sprites.push(o);
  });
  const blobGain = realShadows && sunLight.castShadow ? 0.4 : 0.85;
  const shadowMat = keep(new THREE.MeshBasicMaterial({ map: keep(blobTexture()), transparent: true, depthWrite: false, opacity: blobGain * (0.35 + 0.65 * day), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const shadow = new THREE.Mesh(keep(new THREE.PlaneGeometry(34, 30).rotateX(-Math.PI / 2)), shadowMat);
  scene.add(shadow);

  const path = buildPath();

  // ---- camera ---------------------------------------------------------------
  let aspect = 1;
  let height = 800;
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const target = new THREE.Vector3();
  const setFov = (hfov, cap = 82) => {
    const h = (hfov * Math.PI) / 180;
    let v = (2 * Math.atan(Math.tan(h / 2) / aspect) * 180) / Math.PI;
    v = Math.min(cap, Math.max(14, v));
    if (Math.abs(camera.fov - v) > 0.01) {
      camera.fov = v;
      camera.updateProjectionMatrix();
    }
  };

  const T = TIMELINE;
  let lightning = 0;
  const pr = rng(99);

  function frame(t, dt = 1 / 60, opts = {}) {
    const p = path.sample(t);
    const liveClock = opts.clock ?? t;
    const holding = Boolean(opts.holding);
    if (typeof opts.cat3 === 'boolean') {
      if (opts.cat3 && !cat3Active) cat3ClockStart = liveClock;
      cat3Active = opts.cat3;
    }
    const g = plane.group;
    g.position.set(p.x, GEAR_H + p.alt, p.z);
    g.rotation.set(p.bank, p.yaw, p.pitch);
    plane.setGear(p.gear);
    const landing = cat3Active || t > 1.8 ? clamp01((liveClock - 0.9) * 1.6) * (1 - smooth((t - 9) / 2)) : 0;
    plane.update(liveClock, { night: superFog ? Math.max(night, 0.55) : night, landing });
    // sprites at zero opacity still cost a draw call each; skip them
    for (const s of sprites) s.visible = s.material.opacity > 0.01;
    shadow.position.set(p.x + 0.6, Y.shadow, p.z);
    shadow.rotation.y = p.yaw;
    shadow.visible = p.alt < 60;
    shadowMat.opacity = blobGain * (0.35 + 0.65 * day) * (1 - clamp01(p.alt / 60));
    // the sun's shadow camera rides along with the aircraft
    if (sunLight.castShadow) {
      sunLight.target.position.set(p.x, 0, p.z);
      sunLight.position.set(p.x + sunDir.x * 200, Math.max(0.12, sunDir.y) * 200, p.z + sunDir.z * 200);
    }
    flyKites(liveClock);
    shadow.scale.setScalar(1 + p.alt / 50);

    // windsock flutter
    sock.rotation.x = Math.sin(liveClock * 7.3) * 0.05 * sockLift;

    if (t < T.cut) {
      // Establishing: crane down from above Runway 27 threshold into dense Terai fog.
      const u = smooth(t / T.cut);
      const sway = holding ? Math.sin(liveClock * 0.55) * 6.5 : 0;
      const lift = holding ? Math.cos(liveClock * 0.42) * 1.4 : 0;
      camPos.set(lerp(760, 610, u) + sway, lerp(68, 12.5, u) + lift, lerp(64, 34, u) + sway * 0.4);
      target.set(lerp(470, p.x - 24, u), lerp(0, GEAR_H + 1.5, u), lerp(-20, p.z, u));
      look.copy(target);
      setFov(mobile && aspect < 1 ? 64 : 52);
    } else {
      const roll = clamp01((t - T.roll) / 2.6);
      const shake = roll * (1 - clamp01((t - 6.5) / 1)) * 0.06;
      camPos.set(300 + Math.sin(liveClock * 41) * shake, 1.8 + Math.sin(liveClock * 37) * shake, 52);
      const dist = Math.hypot(p.x - camPos.x, p.z - camPos.z);
      target.set(p.x - 6, GEAR_H + p.alt + 1 + dist * 0.07, p.z);
      const tilt = smooth((t - T.tilt) / 1.3);
      look.copy(target).lerp(new THREE.Vector3(camPos.x - 140, 300, camPos.z - 260), tilt * 0.55);
      const zoom = smooth((t - 3.3) / 2.7);
      const portrait = aspect < 0.85;
      setFov(lerp(portrait ? 14 : 24, portrait ? 54 : 62, zoom), portrait ? 88 : 80);
    }
    if (t >= 5.65) {
      const cut = smooth((t - 5.65) / 0.65);
      camPos.lerp(new THREE.Vector3(180, 2.4, 4.5), cut);
      target.set(p.x, GEAR_H + p.alt + 0.6, p.z);
      look.lerp(target, cut);
      look.lerp(new THREE.Vector3(130, 250, -160), smooth((t - 7.0) / 1.25));
      setFov(lerp(42, 67, smooth((t - 7.2) / 1.6)));
    }
    // Seamless Organic Sheetlahar Super-Fog Roll-In -> Runway Hold -> 3D CAT IIIB Tunnel -> Cloud-Top Breakout!
    if (superFog) {
      // Fog smoothly sweeps across Janakpur Runway 27 during taxi & line-up (0.55s -> 2.85s)
      const fogRoll = smooth((t - 0.55) / 2.3);
      const breakout = smooth((p.alt - 4) / 26);
      const fogDensity = fogRoll * (1 - breakout);
      const holdPulse = holding ? Math.sin(liveClock * 0.95) * 14 : 0;
      const rollVis = cat3Active ? smooth((t - T.roll) / 2.4) * 165 : 0;

      const nearIn = lerp(260, 14, fogRoll);
      const farIn = lerp(2400, 162, fogRoll);
      scene.fog.near = lerp(nearIn, 980, breakout);
      scene.fog.far = lerp(farIn + holdPulse + rollVis, 6000, breakout);
      scene.fog.color.lerpColors(horizonC, fogC, fogDensity);
      scene.background.copy(scene.fog.color);
      // Warm golden Himalayan sunlight floods back onto the fuselage upon punching above the cloud deck!
      renderer.toneMappingExposure = lerp(1.02 - fogDensity * 0.08, 1.18, breakout);
      lightMat.uniforms.uGain.value = lerp(0.25 + 0.85 * night, cat3Active ? 1.48 : 1.05, fogDensity);

      if (fogSheets) {
        fogSheets.forEach((sh) => {
          sh.mat.opacity = sh.maxOp * fogDensity;
          sh.mesh.position.x = 220 - ((liveClock * sh.speedX) % 420);
          sh.mesh.position.z = Math.sin(liveClock * 0.25 + sh.baseY) * sh.speedZ * 3.5;
        });
      }

      if (mistPts) {
        const { pos, seeds, count, mat } = mistPts;
        // Mist thickens seamlessly as fog rolls in, then transforms into brief sunlit diamond-dust above clouds
        mat.opacity = fogDensity * 0.5 + breakout * (1 - smooth((p.alt - 26) / 18)) * 0.34;
        for (let i = 0; i < count; i++) {
          const o = i * 3;
          pos[o] = camPos.x + seeds[o] + Math.sin(liveClock * 0.35 + i) * 6;
          pos[o + 1] = seeds[o + 1] + Math.cos(liveClock * 0.55 + i) * 0.9;
          pos[o + 2] = camPos.z + seeds[o + 2] + Math.cos(liveClock * 0.28 + i) * 6;
        }
        mistPts.mesh.geometry.attributes.position.needsUpdate = true;
      }

      if (cat3Gates) {
        cat3Gates.group.visible = cat3Active && breakout < 0.92;
        if (cat3Gates.group.visible) {
          const sinceCat3 = Math.max(0, liveClock - cat3ClockStart);
          cat3Gates.items.forEach((gt) => {
            // Sequential ignition sweep racing forward down Runway 27!
            const ignite = clamp01(sinceCat3 * 3.2 - gt.idx * 0.14);
            const passed = p.x < gt.x - 18 ? 0.12 : 1;
            const pulse = 0.72 + 0.28 * Math.sin(liveClock * 5.2 - gt.idx * 0.65);
            gt.mat.opacity = ignite * passed * pulse * (1 - breakout * 0.92) * 0.82;
          });
        }
      }

      if (wingTrails) {
        const vapor = clamp01((p.v - 45) / 65) * (1 - breakout * 0.65);
        g.updateMatrixWorld(true);
        wingTrails.tmpL.set(-0.35, 0.08, -1.95).applyMatrix4(g.matrixWorld);
        wingTrails.tmpR.set(-0.35, 0.08, 1.95).applyMatrix4(g.matrixWorld);
        const pushTrail = (tr, pt) => {
          if (vapor > 0.02) {
            tr.hist.unshift(pt.x, pt.y, pt.z);
            if (tr.hist.length > wingTrails.maxLen * 3) tr.hist.length = wingTrails.maxLen * 3;
          } else if (tr.hist.length) {
            tr.hist.length = 0;
          }
          tr.m.opacity = vapor * 0.55;
          const n = tr.hist.length / 3;
          for (let i = 0; i < wingTrails.maxLen; i++) {
            const src = Math.min(i, Math.max(0, n - 1)) * 3;
            tr.arr[i * 3] = n ? tr.hist[src] : pt.x;
            tr.arr[i * 3 + 1] = n ? tr.hist[src + 1] : pt.y;
            tr.arr[i * 3 + 2] = n ? tr.hist[src + 2] : pt.z;
          }
          tr.g.attributes.position.needsUpdate = true;
        };
        pushTrail(wingTrails.left, wingTrails.tmpL);
        pushTrail(wingTrails.right, wingTrails.tmpR);
      }
    } else {
      scene.fog.near = lerp(kind === 'fog' ? 45 : 260, 1200, smooth((t - 6.9) / 2.1));
      scene.fog.far = lerp(Math.max(1500, fogFar), 6200, smooth((t - 6.9) / 2.1));
    }
    camera.position.copy(camPos);
    camera.lookAt(look);

    if (rain) {
      const { pos, seeds, count } = rain;
      const fall = 26;
      for (let i = 0; i < count; i++) {
        const y = 60 - ((seeds[i * 3 + 1] + t * fall) % 60);
        const x = camPos.x + seeds[i * 3];
        const z = camPos.z + seeds[i * 3 + 2];
        const o = i * 6;
        pos[o] = x;
        pos[o + 1] = camPos.y - 10 + y;
        pos[o + 2] = z;
        pos[o + 3] = x + 0.15;
        pos[o + 4] = camPos.y - 10 + y - 1.2;
        pos[o + 5] = z;
      }
      rain.mesh.geometry.attributes.position.needsUpdate = true;
      if (kind === 'storm') {
        if (lightning <= 0 && pr() < dt * 0.25) lightning = 0.25;
        lightning = Math.max(0, lightning - dt);
        hemi.intensity = lerp(0.55, 1.5, day) + (lightning > 0 ? 3 * (lightning / 0.25) : 0);
      }
    }

    lightMat.uniforms.uScale.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    renderer.render(scene, camera);
  }

  function resize(w, h) {
    aspect = w / Math.max(1, h);
    height = h * renderer.getPixelRatio();
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  // Live numbers for the overlay. The scene is time-compressed, so ground
  // speed is scaled to put rotation at a believable 150 knots.
  const KT = 150 / Math.max(1, path.sample(T.liftoff).v);
  function telemetry(t) {
    const p = path.sample(t);
    const hdg = ((Math.atan2(Math.cos(p.yaw), Math.sin(p.yaw)) * 180) / Math.PI + 360) % 360;
    const fogRoll = superFog ? smooth((t - 0.55) / 2.3) : 0;
    const breakout = superFog ? smooth((p.alt - 4) / 24) : 1;
    const fogLevel = fogRoll * (1 - breakout);
    let rvr = 'CAVOK';
    if (superFog) {
      if (breakout > 0.72) rvr = 'CAVOK';
      else if (breakout > 0.05) rvr = `${Math.round(lerp(75, 1100, breakout))}m`;
      else rvr = `${Math.round(lerp(1800, 75, fogRoll))}m`;
    }
    return {
      kt: Math.round(p.v * KT),
      ft: Math.max(0, Math.round(p.alt * 3.281)),
      hdg: Math.round(hdg) % 360 || 360,
      gear: p.gear,
      pitchDeg: +(p.pitch * (180 / Math.PI)).toFixed(1),
      rvr,
      fogLevel,
      breakout,
    };
  }
  // The cloud deck of the handoff is painted in the colours of this sky.
  const cloudTint = () => {
    const base = mix(sky.horizon, sky.mid, 0.35);
    const puff = mix(sky.horizon, [255, 255, 255], 0.5 * day);
    return { base: `rgb(${base.map(Math.round).join(',')})`, puff: `rgba(${puff.map(Math.round).join(',')},${(0.45 + 0.35 * day).toFixed(2)})` };
  };

  return {
    frame,
    resize,
    telemetry,
    cloudTint,
    renderer,
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost);
      plane.dispose();
      env.dispose();
      scene.environment = null;
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
      disposables.forEach((d) => d.dispose?.());
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
