import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createAirliner, createSkyEnvironment, skyColor } from './airliner';
import { planeBus } from './planeBus';
import { gsap, ScrollTrigger, reducedMotion, scrollState } from '../lib/motion';
import { createAdaptiveDpr, optimalDpr } from '../lib/perf';
import { getWorld } from '../lib/world';
import { getWeather } from '../lib/weather';
import { getState } from '../lib/store';
import { findEgg, toast } from '../lib/eggs';
import { sound } from '../lib/sound';
import { cruiseTraffic } from './trafficSchedule';
import { getLang, translate } from '../i18n';
import { skyColors, mix } from '../components/hero/sky';

// All chapter IDs in page order (including non-waypoint interludes like
// #window-seat, #himalaya, and #mandir) so the 3D scroll flight spline is
// unbroken from takeoff to final touchdown.
const CHAPTER_IDS = [
  'top',
  'about',
  'festival',
  'work',
  'lab',
  'world-model',
  'arcade',
  'papers',
  'logbook',
  'hangar',
  'window-seat',
  'journey',
  'himalaya',
  'home',
  'mandir',
  'kanya',
  'life',
  'frames',
  'wow',
  'now',
  'contact',
  'landing',
];

// True 3D spatial poses across every section:
// - x, y: normalised frustum coordinates (-1..1, y up) at depth z
// - z: real 3D camera-axis depth (camera sits at z=14; +5.2 is an ultra-close
//      foreground pass, 0 is mid-plane escort, -13 is deep atmospheric distance)
// - povRx, povRy: 3D camera POV orientation on the aircraft pivot (top-down
//      satellite view = +0.58, belly-up ground look = -0.22, chase = +0.14)
// - s: apparent aircraft wingspan/length share at its depth plane
// - yaw: 3D heading in degrees (0 right, -35 nose-in right, -155 nose-away,
//        198 nose-in left, 150 tail-away left)
// - swoopZ: extra Z-surge at section entry/exit for dramatic 3D depth passes!
const POSES = {
  about: { x: 0.62, y: 0.44, z: 2.2, povRx: 0.24, povRy: -0.08, s: 0.21, yaw: 204, pitch: 0.04, drift: 0.16, swoopZ: 2.2 },
  festival: { x: -0.56, y: 0.64, z: -9.5, povRx: -0.18, povRy: 0.12, s: 0.12, yaw: -16, pitch: 0.11, drift: 0.22, swoopZ: 3.4 },
  work: { x: 0.72, y: 0.36, z: -6.5, povRx: 0.46, povRy: -0.14, s: 0.15, yaw: -28, pitch: -0.05, drift: 0.14, swoopZ: 4.8, flyby: true },
  lab: { x: -0.68, y: -0.34, z: -8.2, povRx: 0.16, povRy: 0.15, s: 0.14, yaw: 162, pitch: 0.06, drift: 0.15, swoopZ: 4.2 },
  'world-model': { x: 0.85, y: 0.65, z: -13.0, povRx: 0.12, povRy: 0, s: 0.1, yaw: -16, pitch: 0.1, hide: true },
  arcade: { x: 0.7, y: 0.52, z: -10.5, povRx: -0.14, povRy: -0.1, s: 0.12, yaw: -148, pitch: 0.09, drift: 0.14, swoopZ: 3.6 },
  papers: { x: 0.68, y: 0.58, z: -7.5, povRx: 0.56, povRy: 0.06, s: 0.15, yaw: -24, pitch: -0.04, drift: 0.16, swoopZ: 3.8 },
  logbook: { x: -0.6, y: -0.18, z: 3.4, povRx: 0.22, povRy: 0.18, s: 0.25, yaw: 212, pitch: 0.07, drift: 0.18, swoopZ: 2.0, flyby: true },
  hangar: { x: 1.28, y: 0.66, z: -14.0, povRx: 0.12, povRy: 0, s: 0.1, yaw: -14, pitch: 0.18, hide: true },
  'window-seat': { x: 0.0, y: 0.05, z: 2.6, povRx: 0.14, povRy: -0.06, s: 0.46, yaw: -32, pitch: 0.03, drift: 0.04 },
  journey: { x: 0.68, y: 0.6, z: -8.8, povRx: 0.48, povRy: -0.1, s: 0.13, yaw: -26, pitch: -0.03, drift: 0.14, swoopZ: 3.8 },
  himalaya: { x: -0.44, y: 0.48, z: 3.8, povRx: 0.1, povRy: 0.16, s: 0.26, yaw: -18, pitch: 0.08, drift: 0.26, swoopZ: 2.2, flyby: true },
  home: { x: -0.66, y: -0.42, z: -7.4, povRx: 0.34, povRy: 0.12, s: 0.15, yaw: 198, pitch: 0.04, drift: 0.14, swoopZ: 3.4 },
  mandir: { x: 0.64, y: 0.66, z: -11.5, povRx: -0.2, povRy: -0.08, s: 0.11, yaw: 168, pitch: 0.12, drift: 0.12, swoopZ: 2.5 },
  kanya: { x: 0.66, y: 0.56, z: 2.4, povRx: 0.18, povRy: -0.14, s: 0.21, yaw: -32, pitch: 0.06, drift: 0.18, swoopZ: 2.6 },
  life: { x: -0.64, y: 0.34, z: -6.2, povRx: 0.42, povRy: 0.1, s: 0.16, yaw: 196, pitch: -0.02, drift: 0.14, swoopZ: 3.6 },
  frames: { x: 0.64, y: -0.42, z: -8.6, povRx: 0.26, povRy: -0.12, s: 0.14, yaw: -154, pitch: 0.05, drift: 0.12, swoopZ: 3.4 },
  wow: { x: -0.58, y: 0.44, z: 2.8, povRx: 0.2, povRy: 0.16, s: 0.23, yaw: 206, pitch: 0.05, drift: 0.16, swoopZ: 2.4, flyby: true },
  now: { x: 0.66, y: -0.38, z: -5.4, povRx: 0.32, povRy: -0.08, s: 0.17, yaw: -24, pitch: -0.04, drift: 0.14, swoopZ: 3.0 },
  // Final approach: gear extending, nose pitched into descent corridor toward Runway 27L
  contact: { x: -0.56, y: 0.4, z: 2.8, povRx: 0.18, povRy: 0.1, s: 0.24, yaw: -18, gear: 1, pitch: -0.05, drift: 0.18, swoopZ: 2.0 },
  landing: { x: 0.42, y: -0.62, z: 4.2, povRx: 0.14, povRy: 0, s: 0.32, yaw: -10, gear: 1, pitch: 0.09 },
};

const MOBILE = {
  festival: { x: -0.3, y: 0.74, s: 0.3, z: -8 },
  hangar: { x: 1.4, y: 0.74, s: 0.28, z: -12 },
  'window-seat': { x: 0.0, y: 0.06, s: 0.68, z: 2.0 },
  journey: { x: 0.4, y: 0.72, s: 0.28, z: -7 },
  mandir: { x: 0.4, y: 0.76, s: 0.24, z: -10 },
  kanya: { x: 0.38, y: 0.7, s: 0.34, z: 1.8 },
  contact: { x: -0.28, y: 0.72, s: 0.38, z: 2.2 },
  landing: { x: 0.18, y: -0.66, s: 0.5, z: 3.6 },
};

// The turbulence toast (English, Nepali, Maithili).
const TOAST = {
  en: { title: 'Fasten your seatbelt', body: 'We are passing through some turbulence. Scrolling that fast will do it.' },
  ne: { title: 'सिटबेल्ट बाँध्नुहोस्', body: 'हामी अलिकति टर्बुलेन्समा छौं। यति छिटो स्क्रोल गरेपछि यस्तै हुन्छ।' },
  mai: { title: 'सीटबेल्ट बान्हि लिअ', body: 'हमसभ कनेक टर्बुलेन्स मे छी। एतेक तेजी सँ स्क्रोल करबै त एहिना होइत अछि।' },
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAngle = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
const DEG = Math.PI / 180;
const CAM_Z = 14;

const INTERACTIVE =
  'a,button,input,textarea,select,label,summary,option,[role="button"],[role="link"],[role="tab"],[role="slider"],[role="switch"],[role="checkbox"],[role="menuitem"],[role="dialog"],dialog,[contenteditable=""],[contenteditable="true"],[data-no-plane]';
const PLANE_Z = 5;
const ABOVE_Z = 35;

function rootZ(el) {
  let z = 0;
  for (let n = el; n && n !== document.documentElement && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    const positioned = cs.position !== 'static';
    const zi = cs.zIndex;
    const parentDisplay = n.parentElement ? getComputedStyle(n.parentElement).display : '';
    const flexChild = /flex|grid/.test(parentDisplay);
    const ctx =
      ((positioned || flexChild) && zi !== 'auto') ||
      cs.position === 'fixed' ||
      cs.position === 'sticky' ||
      cs.opacity !== '1' ||
      cs.transform !== 'none' ||
      cs.filter !== 'none' ||
      cs.isolation === 'isolate' ||
      cs.mixBlendMode !== 'normal';
    if (ctx) z = zi === 'auto' ? 0 : parseInt(zi, 10) || 0;
  }
  return z;
}
const alphaOf = (color) => {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return color === 'transparent' ? 0 : 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length > 3 ? parseFloat(parts[3]) : 1;
};
function occluded(x, y, planeZ) {
  const stack = document.elementsFromPoint?.(x, y) || [];
  for (const el of stack) {
    if (el === document.documentElement || el === document.body || el.classList.contains('plane-layer')) continue;
    if (rootZ(el) < planeZ) return false;
    if (/^(IMG|VIDEO|IFRAME|CANVAS|PICTURE)$/.test(el.tagName)) return true;
    const cs = getComputedStyle(el);
    if (alphaOf(cs.backgroundColor) > 0.55 || cs.backgroundImage !== 'none') return true;
  }
  return false;
}

function nightFactor() {
  const elev = getWorld().sun.elevation;
  const pref = getState().themePref;
  let night = clamp((2 - elev) / 10, 0, 1);
  if (pref === 'night') night = Math.max(night, 0.85);
  if (pref === 'day') night = Math.min(night, 0.1);
  return night;
}

function skyDirection(body, target) {
  const az = (body.azimuth - 180) * DEG;
  const el = Math.max(body.elevation, 4) * DEG;
  return target.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.55 + 0.45).normalize();
}

export default function PlaneLayer() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const reduce = reducedMotion();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      canvas.style.display = 'none';
      planeBus.screen.visible = false;
      return undefined;
    }
    planeBus.ready = true;
    const isMobile = () => window.innerWidth < 768;
    const maxDpr = () => optimalDpr(1.45, 1.15, 0.95);
    const adaptiveDpr = createAdaptiveDpr(renderer, { min: 0.75, max: maxDpr() });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    if (!reduce) canvas.style.transition = 'none';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 140);
    camera.position.set(0, 0, CAM_Z);

    // ---- light: real sun, sky reflections, a soft rim -----------------------
    const env = createSkyEnvironment(renderer);
    scene.environment = env.texture;
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.35);
    fill.position.set(0, -0.3, 1);
    const rim = new THREE.DirectionalLight(0xcfe0ff, 0.9);
    rim.position.set(-0.4, 0.6, -1);
    const bounce = new THREE.HemisphereLight(0xffffff, 0x4a5a3a, 0.25);
    scene.add(sun, fill, rim, bounce);
    const sunDir = new THREE.Vector3();
    let envKey = '';
    let baseSunIntensity = 2.4;
    let baseRimIntensity = 0.9;
    const tmpTop = new THREE.Color();
    const tmpHorizon = new THREE.Color();
    const tmpGround = new THREE.Color();
    const tmpSun = new THREE.Color();

    const relight = (force = false) => {
      const world = getWorld();
      const weather = getWeather();
      const night = nightFactor();
      const pref = getState().themePref;
      let elev = world.sun.elevation;
      if (pref === 'night' && elev > -8) elev = -14;
      if (pref === 'day' && elev < 8) elev = 24;
      const key = `${Math.round(elev)}|${pref}|${weather?.kind || ''}`;
      if (key === envKey && !force) return night;
      envKey = key;
      const col = skyColors(elev, { season: world.season, weather });
      const golden = clamp(1 - Math.abs(elev - 3) / 12, 0, 1) * (1 - night);
      const sunRgb = mix([255, 248, 236], [255, 176, 110], golden);
      skyDirection(night > 0.6 ? world.moon : world.sun, sunDir);
      const groundRgb = night > 0.6 ? [38, 30, 24] : mix([70, 84, 56], col.horizon, 0.2);
      env.update({
        top: skyColor(col.top, tmpTop),
        horizon: skyColor(col.horizon, tmpHorizon),
        ground: skyColor(groundRgb, tmpGround),
        sunDir,
        sunColor: skyColor(night > 0.6 ? [190, 205, 255] : sunRgb, tmpSun),
        sun: night > 0.6 ? 0.08 * (world.moon.illumination || 0.3) : 1 - 0.7 * (weather?.cloud ?? 0.2) * (weather?.kind === 'clear' ? 0.3 : 1),
      });
      scene.environment = env.texture;
      sun.position.copy(sunDir).multiplyScalar(10);
      sun.color.copy(skyColor(night > 0.6 ? [170, 190, 255] : sunRgb, tmpSun));
      baseSunIntensity = lerp(2.6, 0.45, night) * (weather?.kind === 'cloudy' || weather?.kind === 'rain' ? 0.6 : 1);
      baseRimIntensity = lerp(1.1, 0.5, night);
      sun.intensity = baseSunIntensity;
      rim.color.copy(skyColor(mix(col.top, [255, 255, 255], 0.4), tmpTop));
      rim.intensity = baseRimIntensity;
      fill.intensity = lerp(0.4, 0.18, night);
      bounce.color.copy(skyColor(col.mid, tmpHorizon));
      bounce.groundColor.copy(skyColor(groundRgb, tmpGround));
      scene.environmentIntensity = lerp(1, 0.35, night);
      return night;
    };

    const plane = createAirliner({ variant: 'shuvam' });

    const box = new THREE.Box3(new THREE.Vector3(-2, -0.5, -1.9), new THREE.Vector3(2, 0.75, 1.9));
    const boxCenter = box.getCenter(new THREE.Vector3());
    const corners = [];
    for (let k = 0; k < 8; k++) corners.push(new THREE.Vector3(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z));
    const nosePt = new THREE.Vector3(box.max.x, boxCenter.y, boxCenter.z);
    const tailPt = new THREE.Vector3(box.min.x, boxCenter.y, boxCenter.z);

    // 3D POV gimbal pivot: rotates smoothly between top-down AWACS POV,
    // belly-up ground look, and banking chase-plane perspective!
    const pivot = new THREE.Group();
    pivot.rotation.set(0.3, 0, 0);
    pivot.add(plane.group);
    scene.add(pivot);

    const passing = createAirliner({ variant: 'kalyani' });
    scene.add(passing.group);
    const trafficLabel = document.createElement('div');
    trafficLabel.className = 'sky-traffic-label';
    trafficLabel.setAttribute('aria-hidden', 'true');
    trafficLabel.hidden = true;
    document.body.appendChild(trafficLabel);

    // ---- 3D contrails: two fading ribbons in true 3D world space ------------
    const TRAIL = 44;
    const trails = plane.exhausts.map(() => {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(TRAIL * 2 * 3);
      const alphas = new Float32Array(TRAIL * 2);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
      const index = [];
      for (let i = 0; i < TRAIL - 1; i++) {
        const a = i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      geo.setIndex(index);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uStrength: { value: 0 } },
        vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 uColor; uniform float uStrength; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA * uStrength); }',
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { geo, mat, points: [], positions, alphas };
    });
    const resetTrails = () =>
      trails.forEach((t) => {
        t.points.length = 0;
        t.mat.uniforms.uStrength.value = 0;
      });

    const view = { w: 1, h: 1 };

    // ---- measure all chapters in document order -----------------------------
    const page = { sections: [], hero: null, archive: null };
    const measure = () => {
      const y0 = window.scrollY;
      page.sections = CHAPTER_IDS.map((id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { id, top: r.top + y0, bottom: r.bottom + y0 };
      }).filter(Boolean);
      const archiveEl = document.querySelector('.archive');
      if (archiveEl) {
        const ra = archiveEl.getBoundingClientRect();
        page.archive = { top: ra.top + y0, bottom: ra.bottom + y0 };
      } else page.archive = null;
      const heroEl = document.getElementById('top');
      const a = document.querySelector('.hero-line-1 .hero-line-text');
      const b = document.querySelector('.hero-line-2 .hero-line-text');
      if (heroEl && a && b) {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const rh = heroEl.getBoundingClientRect();
        const mobile = isMobile();
        const cx = mobile ? view.w * 0.54 : clamp((ra.right + rb.left) / 2, view.w * 0.3, view.w * 0.7);
        const cy = (ra.bottom + rb.top) / 2 + (mobile ? -0.02 : 0.02) * (rb.bottom - ra.top);
        page.hero = {
          x: cx,
          docY: cy + y0,
          height: rh.height,
          s: mobile ? clamp(0.98 - (view.w - 360) * 0.0006, 0.84, 0.98) : clamp(((rb.left - ra.left) / view.w) * 0.62, 0.34, 0.46),
        };
      } else page.hero = null;
    };

    const resize = () => {
      view.w = window.innerWidth;
      view.h = window.innerHeight;
      adaptiveDpr.refreshMax(maxDpr());
      renderer.setSize(view.w, view.h, false);
      camera.aspect = view.w / view.h;
      camera.updateProjectionMatrix();
      measure();
    };
    resize();
    window.addEventListener('resize', resize);
    ScrollTrigger.addEventListener('refresh', measure);
    document.fonts?.ready?.then(measure).catch(() => {});

    // Frustum half-extents at any 3D depth z (camera is at z = CAM_Z = 14).
    const halfHAt = (z = 0) => Math.max(2.2, CAM_Z - z) * Math.tan((camera.fov / 2) * DEG);
    const halfWAt = (z = 0) => halfHAt(z) * camera.aspect;

    const poseFor = (id) => {
      const base = POSES[id] || POSES.about;
      if (!isMobile()) return base;
      const m = MOBILE[id];
      if (m) return { ...base, ...m };
      return {
        ...base,
        x: Math.sign(base.x || 1) * 0.4,
        y: Math.sign(base.y || 1) * 0.72,
        z: clamp((base.z || 0) * 0.7, -10, 3),
        s: clamp(base.s * 2.0, 0.28, 0.42),
        drift: (base.drift || 0) * 0.5,
      };
    };
    const heroPose = () => {
      const h = page.hero;
      if (!h) return { x: 0.1, y: 0, z: 1.4, povRx: 0.3, povRy: 0, s: isMobile() ? 0.9 : 0.42, yaw: -24, pitch: 0.1 };
      return {
        x: (h.x / view.w) * 2 - 1,
        y: 1 - ((h.docY - window.scrollY) / view.h) * 2,
        z: 1.4,
        povRx: 0.3,
        povRy: 0,
        s: h.s,
        yaw: -24,
        pitch: 0.17,
      };
    };

    const blendPoses = (a, b, t) => ({
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      z: lerp(a.z ?? 0, b.z ?? 0, t),
      povRx: lerp(a.povRx ?? 0.26, b.povRx ?? 0.26, t),
      povRy: lerp(a.povRy ?? 0, b.povRy ?? 0, t),
      s: lerp(a.s, b.s, t),
      yaw: lerpAngle(a.yaw ?? -20, b.yaw ?? -20, t),
      pitch: lerp(a.pitch || 0, b.pitch || 0, t),
      gear: lerp(a.gear || 0, b.gear || 0, t),
      hide: t < 0.5 ? !!a.hide : !!b.hide,
      flyby: (t < 0.5 ? a.flyby : b.flyby) || false,
    });

    // ---- state --------------------------------------------------------------
    const st = {
      x: -1.6,
      y: 0.35,
      z: 0,
      povRx: 0.3,
      povRy: 0,
      s: 0.3,
      yaw: -24,
      pitch: 0,
      roll: 0,
      gear: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      vs: 0,
      headRight: true,
      intro: reduce ? 1 : 0,
      spin: 0,
      clicks: 0,
      pointerX: 0,
      pointerY: 0,
      shake: 0,
      fastFor: 0,
      lastTime: performance.now() / 1000,
      visible: document.visibilityState !== 'hidden',
      fade: planeBus.hidden.size ? 0 : 1,
      sectionFade: 1,
      above: false,
      opacity: -1,
      sweeping: false,
      clock: 0,
    };

    let introTween = null;
    let introWait = null;
    if (!reduce) {
      const startIntro = () => {
        introTween = gsap.to(st, { intro: 1, duration: 2.6, delay: 0.25, ease: 'power3.out' });
        if (!planeBus.hidden.size) sound.whoosh(0.8);
      };
      if (getState().loaded && planeBus.introDone) startIntro();
      else {
        introWait = setInterval(() => {
          if (getState().loaded && planeBus.introDone) {
            clearInterval(introWait);
            introWait = null;
            startIntro();
          }
        }, 120);
      }
    }

    // ---- screen projection --------------------------------------------------
    const S = planeBus.screen;
    S.rect = S.rect || { left: -9999, top: -9999, right: -9999, bottom: -9999 };
    const tmpV = new THREE.Vector3();
    const proj = { x: 0, y: 0 };
    const toScreen = (v) => {
      tmpV.copy(v).applyMatrix4(plane.group.matrixWorld).project(camera);
      proj.x = (tmpV.x * 0.5 + 0.5) * view.w;
      proj.y = (-tmpV.y * 0.5 + 0.5) * view.h;
      return proj;
    };
    let lastSX = null;
    let lastSY = null;
    const publish = (dt) => {
      let l = Infinity;
      let t = Infinity;
      let r = -Infinity;
      let b = -Infinity;
      for (const c of corners) {
        const p = toScreen(c);
        l = Math.min(l, p.x);
        r = Math.max(r, p.x);
        t = Math.min(t, p.y);
        b = Math.max(b, p.y);
      }
      S.rect.left = l;
      S.rect.top = t;
      S.rect.right = r;
      S.rect.bottom = b;
      const c = toScreen(boxCenter);
      const cx = c.x;
      const cy = c.y;
      const n = toScreen(nosePt);
      const tl = toScreen(tailPt);
      S.heading = (Math.atan2(n.y - tl.y, n.x - tl.x) * 180) / Math.PI;
      const jumped = lastSX !== null && Math.hypot(cx - lastSX, cy - lastSY) > Math.max(view.w, view.h) * 0.35;
      if (!jumped && dt > 0.001 && lastSX !== null) {
        S.vx = lerp(S.vx || 0, (cx - lastSX) / dt, 0.25);
        S.vy = lerp(S.vy || 0, (cy - lastSY) / dt, 0.25);
      }
      lastSX = cx;
      lastSY = cy;
      S.x = cx;
      S.y = cy;
      S.size = Math.max(r - l, b - t);
      const onScreen = r > 0 && l < view.w && b > 0 && t < view.h;
      S.opacity = Math.max(0, st.opacity);
      S.visible = onScreen && S.opacity > 0.05 && document.visibilityState !== 'hidden';
      S.above = st.above;
      return onScreen;
    };

    // ---- fast hit-testing (2D screen box + single ray on click) --------------
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const overPlane = (x, y, exact = false) => {
      if (!S.visible || S.opacity < 0.45) return false;
      const pad = 10;
      if (x < S.rect.left - pad || x > S.rect.right + pad || y < S.rect.top - pad || y > S.rect.bottom + pad) return false;
      // Fast elliptical/capsule test inside screen rect avoids per-move GLB raycasts!
      const cx = (S.rect.left + S.rect.right) * 0.5;
      const cy = (S.rect.top + S.rect.bottom) * 0.5;
      const rx = Math.max(18, (S.rect.right - S.rect.left) * 0.52);
      const ry = Math.max(18, (S.rect.bottom - S.rect.top) * 0.52);
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny > 1.15) return false;
      if (!exact) return true;
      ndc.set((x / view.w) * 2 - 1, -(y / view.h) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObject(plane.group, true);
      return hits.some((h) => h.object.isMesh && h.object.visible) || nx * nx + ny * ny <= 0.65;
    };
    const dialogOpen = () => {
      const s = getState();
      return s.palette || s.passport || s.menu || s.project != null || s.lightbox != null;
    };
    const canGrab = (targetEl, x, y, exact = false) => {
      if (targetEl?.closest?.(INTERACTIVE) || dialogOpen()) return false;
      if (!overPlane(x, y, exact)) return false;
      return !occluded(x, y, st.above ? ABOVE_Z : PLANE_Z);
    };

    const pointer = { x: -1, y: -1, target: null, dirty: false, lastCheck: 0 };
    let hovering = false;
    const setHover = (h) => {
      if (h === hovering) return;
      hovering = h;
      document.documentElement.style.cursor = h ? 'pointer' : '';
    };
    const onMove = (e) => {
      st.pointerX = (e.clientX / view.w) * 2 - 1;
      st.pointerY = -((e.clientY / view.h) * 2 - 1);
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.target = e.target;
      pointer.dirty = true;
    };
    const updateHover = (now) => {
      if (!pointer.dirty || now - pointer.lastCheck < 0.09) return;
      pointer.dirty = false;
      pointer.lastCheck = now;
      setHover(canGrab(pointer.target, pointer.x, pointer.y, false));
    };
    const onLeave = () => {
      pointer.dirty = false;
      setHover(false);
    };
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      const sel = window.getSelection?.();
      if (sel && !sel.isCollapsed && String(sel).trim()) return;
      if (!canGrab(e.target, e.clientX, e.clientY, true)) return;
      st.clicks += 1;
      if (!reduce) {
        gsap.to(st, { spin: st.spin + Math.PI * 2, duration: 1.15, ease: 'power2.inOut', overwrite: 'auto' });
        sound.whoosh(1);
      } else sound.click();
      if (st.clicks === 3) findEgg('roll');
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('click', onClick);

    // ---- 3D scroll spline targets -------------------------------------------
    const target = {
      x: 0,
      y: 0,
      z: 0,
      povRx: 0.3,
      povRy: 0,
      s: 0.3,
      yaw: -24,
      gear: 0,
      pitch: 0,
      inHero: false,
      hide: false,
      loiter: 0,
      flybyAbove: false,
    };
    const springTo = (key, goal, k, dt) => {
      st[key] += (goal - st[key]) * (1 - Math.exp(-k * dt));
    };
    const setTarget = (p, extra) => {
      target.x = p.x;
      target.y = p.y;
      target.z = p.z ?? 0;
      target.povRx = p.povRx ?? 0.26;
      target.povRy = p.povRy ?? 0;
      target.s = p.s;
      target.yaw = p.yaw ?? -20;
      target.gear = p.gear || 0;
      target.pitch = p.pitch || 0;
      target.hide = !!p.hide;
      target.flybyAbove = false;
      Object.assign(target, extra);
    };

    const where = () => {
      const mid = window.scrollY + view.h * 0.5;
      let idx = -1;
      for (let i = 0; i < page.sections.length; i++) {
        if (page.sections[i].top <= mid) idx = i;
        else break;
      }
      if (idx < 0) return { id: 'top', p: 0, prevId: null, nextId: page.sections[0]?.id || 'about' };
      const cur = page.sections[idx];
      const prev = idx > 0 ? page.sections[idx - 1] : null;
      const next = idx + 1 < page.sections.length ? page.sections[idx + 1] : null;
      const span = Math.max(1, cur.bottom - cur.top);
      return {
        id: cur.id,
        p: clamp((mid - cur.top) / span, 0, 1),
        prevId: prev?.id || null,
        nextId: next?.id || null,
      };
    };

    const routeTarget = () => {
      const hero = heroPose();
      const heroH = page.hero?.height || view.h;
      const heroBlend = smooth(clamp(window.scrollY / (heroH * 0.75), 0, 1));
      const at = where();
      if (heroBlend < 1 || at.id === 'top') {
        const out = poseFor(at.id === 'top' ? at.nextId || 'about' : at.id);
        const blended = blendPoses(hero, out, heroBlend);
        // Climb surge in Z as we lift out of the Hero title!
        blended.z += Math.sin(heroBlend * Math.PI) * 2.4;
        setTarget(blended, { inHero: heroBlend < 0.2, loiter: heroBlend });
        return;
      }

      const curBase = poseFor(at.id);
      const drift = curBase.drift || 0;
      const toward = Math.abs(wrapAngle((curBase.yaw ?? -20) - 180)) < 85 ? -1 : 1;

      // Dynamic 3D depth modulation across the section:
      // Swoops closer in 3D space at chapter transitions and retreats into
      // serene atmospheric depth through the middle of content-dense chapters!
      const transitionBell = Math.cos((at.p - 0.5) * Math.PI); // 1 in middle, 0 at edges
      const edgeSwoop = 1 - transitionBell; // 1 at entry/exit boundaries
      const zWave = (curBase.swoopZ || 0) * (edgeSwoop - 0.35);

      let pose = {
        ...curBase,
        x: curBase.x + (at.p - 0.5) * drift * toward,
        y: curBase.y + (0.5 - at.p) * drift * 0.42 + Math.sin(at.p * Math.PI * 2) * 0.05,
        z: clamp((curBase.z ?? 0) + zWave, -15, 5.4),
        povRx: (curBase.povRx ?? 0.26) + Math.sin(at.p * Math.PI) * 0.08,
      };

      // Smoothly blend across section boundaries (first 20% & last 20% of each chapter)
      if (at.p < 0.2 && at.prevId && at.prevId !== 'top') {
        const prevPose = poseFor(at.prevId);
        pose = blendPoses(prevPose, pose, smooth(0.5 + (at.p / 0.2) * 0.5));
      } else if (at.p > 0.8 && at.nextId) {
        const nextPose = poseFor(at.nextId);
        pose = blendPoses(pose, nextPose, smooth(((at.p - 0.8) / 0.2) * 0.5));
      }

      const flybyAbove = !!curBase.flyby && edgeSwoop > 0.72 && !isMobile();
      setTarget(pose, { inHero: false, loiter: 1, flybyAbove });
    };

    const sweepTarget = (sw) => {
      const mobile = isMobile();
      const s = Math.min(mobile ? 0.42 : 0.2, (0.45 * view.h) / view.w);
      const margin = 1 + s * 1.15;
      const dir = sw.dir < 0 ? -1 : 1;
      setTarget(
        {
          x: dir * lerp(-margin, margin, clamp(sw.progress || 0, 0, 1)),
          y: 1 - 2 * clamp(sw.y ?? 0.5, 0.05, 0.95),
          z: 2.5,
          povRx: 0.24,
          povRy: 0,
          s,
          yaw: dir > 0 ? -12 : 192,
        },
        { inHero: false, loiter: 0 },
      );
      return dir;
    };

    // ---- main ticker --------------------------------------------------------
    const setLayer = (above) => {
      st.above = above;
      canvas.style.zIndex = planeBus.introSweep ? '105' : above ? String(ABOVE_Z) : '';
      S.above = above;
    };
    let onScreen = true;
    let archive = null;
    let archiveCheck = 0;
    const tmpQ = new THREE.Quaternion();

    const tick = () => {
      if (!st.visible) return;
      const now = performance.now() / 1000;
      const dt = clamp(now - st.lastTime, 0.0001, 0.05);
      st.lastTime = now;

      // Ultra-fast idle skip when another 3D scene has borrowed the plane
      if (planeBus.hidden.size > 0 && st.fade <= 0.002 && !planeBus.introSweep) {
        if (st.opacity !== 0) {
          st.opacity = 0;
          canvas.style.opacity = '0';
          S.visible = false;
          S.opacity = 0;
          trafficLabel.hidden = true;
          if (hovering) setHover(false);
        }
        return;
      }

      const aspect = view.w / view.h;
      if (st.intro >= 1) st.clock += dt;

      const introPass = planeBus.introSweep;
      const sw = planeBus.sweep;
      const sweeping = !!sw && st.intro >= 1;
      let dir = 1;
      if (sweeping) dir = sweepTarget(sw);
      else routeTarget();

      // Seamless arrival handoff into #window-seat!
      const winPose = planeBus.windowPose;
      if (winPose && !sweeping && !introPass) {
        const b = clamp(winPose.blend ?? 0, 0, 1);
        if (b > 0.001) {
          setTarget(
            {
              x: lerp(target.x, winPose.x ?? 0, b),
              y: lerp(target.y, winPose.y ?? 0.04, b),
              z: lerp(target.z, winPose.z ?? 2.8, b),
              povRx: lerp(target.povRx, winPose.povRx ?? 0.14, b),
              povRy: lerp(target.povRy, winPose.povRy ?? -0.05, b),
              s: lerp(target.s, winPose.s ?? (isMobile() ? 0.68 : 0.48), b),
              yaw: lerpAngle(target.yaw, winPose.yaw ?? -32, b),
              pitch: lerp(target.pitch, winPose.pitch ?? 0.03, b),
              gear: 0,
              hide: false,
            },
            { inHero: false, loiter: 1 - b, flybyAbove: !!winPose.above },
          );
        }
      }

      // Final runway landing handoff
      const landing = planeBus.landingPose;
      if (landing) {
        const blend = landing.blend ?? 1;
        setTarget(
          {
            x: lerp(target.x, landing.x, blend),
            y: lerp(target.y, landing.y, blend),
            z: lerp(target.z, 3.2, blend),
            povRx: lerp(target.povRx, 0.3, blend),
            povRy: 0,
            s: lerp(target.s, landing.s, blend),
            yaw: target.yaw,
            gear: landing.gear,
          },
          { inHero: false, loiter: 0 },
        );
      }

      if (now - archiveCheck > 3.0) {
        archiveCheck = now;
        const archiveEl = document.querySelector('.archive');
        if (archiveEl) {
          const ra = archiveEl.getBoundingClientRect();
          page.archive = { top: ra.top + window.scrollY, bottom: ra.bottom + window.scrollY };
        } else page.archive = null;
      }
      let archivePass = false;
      if (!landing && !winPose && !sweeping && page.archive) {
        const sy = window.scrollY;
        const rTop = page.archive.top - sy;
        const rBottom = page.archive.bottom - sy;
        const p = (st.clock % 28) / 28;
        if (rTop < view.h * 0.7 && rBottom > view.h * 0.2 && p < 0.65) {
          archivePass = true;
          const q = p / 0.65;
          setTarget(
            {
              x: lerp(-1.25, 1.25, q),
              y: 0.26 + Math.sin(q * Math.PI * 2) * 0.26,
              z: 3.6 * Math.sin(q * Math.PI),
              povRx: 0.22,
              povRy: 0,
              s: Math.min(0.24, 0.48 / aspect),
              yaw: -14,
            },
            { inHero: false, loiter: 0 },
          );
        }
      }
      if (sweeping !== st.sweeping) {
        st.sweeping = sweeping;
        if (!sweeping) st.headRight = st.vx >= 0;
      }

      // Gentle 3D orbital loiter when resting in a chapter
      const heroIdle = target.inHero ? 1 : 0;
      target.x += st.pointerX * 0.016 * heroIdle;
      target.y += st.pointerY * 0.014 * heroIdle;
      if (sweeping) target.y += Math.sin(now * 1.7) * 0.012;
      else if (!landing && st.intro >= 1) {
        const l = target.loiter;
        target.x += Math.sin(now * 0.31) * 0.055 * l + Math.sin(now * 0.7) * 0.006 * heroIdle;
        target.y += Math.sin(now * 0.62) * 0.038 * l + Math.cos(now * 0.9) * 0.008 * heroIdle;
        target.z += Math.cos(now * 0.42) * 0.85 * l;
      }

      if (introPass) {
        setTarget(
          { x: -1.35 + 2.7 * introPass.progress, y: 1 - 2 * introPass.y, z: 2.2, povRx: 0.26, povRy: 0, s: isMobile() ? 0.58 : 0.34, yaw: -12 },
          { inHero: false, loiter: 0 },
        );
      }
      const intro = introPass ? 1 : st.intro;
      const goalX = lerp(-1.7, target.x, intro);
      const goalY = lerp(0.42, target.y, intro);
      const goalZ = lerp(-4.0, target.z, intro);

      let prevX = st.x;
      let prevY = st.y;
      let prevZ = st.z;
      let prevS = st.s;

      const targetOff = Math.abs(goalX) > 1 + target.s * 0.9;
      if (sweeping && !onScreen && targetOff) {
        st.x = goalX;
        st.y = goalY;
        st.z = goalZ;
        st.s = target.s;
        st.yaw = target.yaw;
        prevX = st.x;
        prevY = st.y;
        prevZ = st.z;
        prevS = st.s;
        resetTrails();
      } else if (sweeping) {
        springTo('x', goalX, 7, dt);
        springTo('y', goalY, 5, dt);
        springTo('z', goalZ, 5, dt);
        springTo('s', target.s, 4, dt);
      } else {
        const winK = winPose?.blend > 0.1 ? 6.5 : 0;
        const k = intro < 1 ? 60 : landing ? 18 : winK || (target.inHero ? 6 : 2.8);
        springTo('x', goalX, k, dt);
        springTo('y', goalY, target.inHero ? 14 : k, dt);
        springTo('z', goalZ, winK || 2.6, dt);
        springTo('s', lerp(0.22, target.s, intro), landing ? 18 : winK || (target.inHero ? 6 : 2.5), dt);
      }
      springTo('povRx', target.povRx, 2.8, dt);
      springTo('povRy', target.povRy, 2.8, dt);

      if (introPass) {
        st.x = goalX;
        st.y = goalY;
        st.z = goalZ;
        st.s = target.s;
      }
      springTo('gear', target.gear, 2.5, dt);
      springTo('sectionFade', target.hide ? 0 : 1, target.hide ? 1.8 : 3.2, dt);
      st.vx = lerp(st.vx, (st.x - prevX) / dt, 0.14);
      st.vy = lerp(st.vy, (st.y - prevY) / dt, 0.14);
      st.vz = lerp(st.vz, (st.z - prevZ) / dt, 0.12);
      st.vs = lerp(st.vs, (st.s - prevS) / dt, 0.12);

      // 3D heading responds to lateral velocity AND Z-depth velocity (flying toward/away from camera!)
      const speed = Math.hypot(st.vx * aspect, st.vy);
      let goalYaw = target.yaw;
      if (intro < 1) goalYaw = -24 - Math.sin(intro * Math.PI) * 12;
      else if (sweeping) {
        const right = Math.abs(st.vx) > 0.25 ? st.vx > 0 : dir > 0;
        goalYaw = right ? -12 : 192;
      } else if (winPose?.blend > 0.35) {
        goalYaw = target.yaw;
      } else if (target.inHero) {
        goalYaw = target.yaw + st.pointerX * 6;
      } else if (speed > 0.14 || Math.abs(st.vz) > 1.2) {
        if (st.vx > 0.06) st.headRight = true;
        else if (st.vx < -0.06) st.headRight = false;
        // Positive vz = surging closer toward viewer; negative vz = diving deep into the background!
        const depthTurn = clamp(22 + st.vz * 6.5 + st.vs * 180, -52, 68);
        goalYaw = st.headRight ? -depthTurn : 180 + depthTurn;
      } else goalYaw += Math.sin(now * 0.3) * 3.5;

      const dyaw = wrapAngle(goalYaw - st.yaw);
      st.yaw += dyaw * (1 - Math.exp(-(sweeping ? 4.5 : 3.0) * dt));

      const heroPitch = target.inHero ? Math.sin(now * 0.8) * 0.02 : 0;
      const goalPitch = clamp(st.vy * 0.5 + st.vz * 0.018, -0.45, 0.45) + target.pitch + st.pointerY * 0.06 * heroIdle + heroPitch;
      const scrollBank = clamp((scrollState.velocity || 0) / 5500, -0.42, 0.42);
      const rock = Math.sin(now * 0.9) * 0.05 * (1 - (sweeping ? 1 : 0)) + (sweeping ? 0.1 + Math.sin(now * 1.1) * 0.05 : 0);
      const goalRoll = clamp(-dyaw * 0.016 - st.vy * 0.15 + scrollBank, -0.92, 0.92) + st.pointerX * -0.1 * heroIdle + rock;
      springTo('pitch', goalPitch, 3.2, dt);
      springTo('roll', goalRoll, 3.2, dt);

      // Turbulence easter egg
      const v = Math.abs(scrollState.velocity || 0);
      st.fastFor = v > 7000 ? st.fastFor + dt : Math.max(0, st.fastFor - dt * 2);
      if (st.fastFor > 0.35) {
        st.shake = 1;
        if (findEgg('turbulence')) {
          const lang = getLang();
          toast(translate(TOAST, lang, 'title'), translate(TOAST, lang, 'body'), 'egg');
        }
      }
      st.shake = Math.max(0, st.shake - dt * 0.8);

      // Apply 3D frustum coordinates at real depth st.z!
      const hh = halfHAt(st.z);
      const hw = halfWAt(st.z);
      const shakeX = st.shake ? (Math.random() - 0.5) * 0.06 * st.shake : 0;
      const shakeY = st.shake ? (Math.random() - 0.5) * 0.06 * st.shake : 0;
      pivot.position.set(st.x * hw + shakeX, st.y * hh + shakeY, st.z);
      pivot.rotation.set(st.povRx, st.povRy, 0);
      const scale = (st.s * hw * 2) / 4;
      pivot.scale.setScalar(scale);
      plane.group.rotation.order = 'YZX';
      plane.group.rotation.set(st.roll + st.spin, st.yaw * DEG, st.pitch);
      if (landing) plane.group.quaternion.slerp(tmpQ.fromArray(landing.quaternion), landing.blend ?? 1);
      plane.setGear(st.gear);
      pivot.updateMatrixWorld(true);

      // Visibility & z-layering
      st.fade += ((planeBus.hidden.size ? 0 : 1) - st.fade) * (1 - Math.exp(-7 * dt));
      if (st.fade < 0.002) st.fade = 0;
      const wantAbove = !!introPass || !!planeBus.aboveContent || archivePass || target.flybyAbove || !!landing?.touchdown;
      if (wantAbove !== st.above) setLayer(wantAbove);
      // Subtle atmospheric aerial perspective when deep in background (-z)
      const depthAtmosphere = st.z < -4 ? clamp(1 + (st.z + 4) * 0.022, 0.72, 1) : 1;
      const opacity = Math.round(st.fade * (sweeping || introPass ? 1 : st.sectionFade * depthAtmosphere) * 1000) / 1000;
      if (opacity !== st.opacity) {
        st.opacity = opacity;
        canvas.style.opacity = String(opacity);
      }
      onScreen = publish(dt);
      updateHover(now);
      if (opacity <= 0.001) {
        trafficLabel.hidden = true;
        resetTrails();
        if (hovering) setHover(false);
        return;
      }

      const night = relight();
      // Modulate specular crispness with 3D depth (brighter up close, softer in far mist)
      const depthLight = clamp(1 + st.z * 0.035, 0.75, 1.22);
      sun.intensity = baseSunIntensity * depthLight;
      rim.intensity = baseRimIntensity * (st.z < -4 ? 1.25 : 1);
      plane.update(now, { night, landing: st.gear });

      // 3D contrails
      const speed3D = Math.hypot(speed, Math.abs(st.vz) * 0.08);
      const strength = clamp((speed3D - 0.18) * 0.85, 0, sweeping ? 0.42 : 0.58) * (1 - st.gear) * (target.inHero ? 0 : 1);
      trails.forEach((trail, k) => {
        const pt = plane.exhausts[k].clone().applyMatrix4(plane.group.matrixWorld);
        trail.points.unshift({ p: pt });
        if (trail.points.length > TRAIL) trail.points.pop();
        const width = 0.048 * scale;
        for (let j = 0; j < TRAIL; j++) {
          const cur = trail.points[Math.min(j, trail.points.length - 1)];
          const next = trail.points[Math.min(j + 1, trail.points.length - 1)];
          const dx = cur.p.x - next.p.x;
          const dy = cur.p.y - next.p.y;
          const len = Math.hypot(dx, dy) || 1;
          const w = width * (1 + j * 0.065);
          const nx = (-dy / len) * w;
          const ny = (dx / len) * w;
          const o = j * 6;
          trail.positions[o] = cur.p.x + nx;
          trail.positions[o + 1] = cur.p.y + ny;
          trail.positions[o + 2] = cur.p.z;
          trail.positions[o + 3] = cur.p.x - nx;
          trail.positions[o + 4] = cur.p.y - ny;
          trail.positions[o + 5] = cur.p.z;
          const fade = (1 - j / TRAIL) ** 1.6;
          trail.alphas[j * 2] = fade;
          trail.alphas[j * 2 + 1] = fade;
        }
        trail.geo.attributes.position.needsUpdate = true;
        trail.geo.attributes.alpha.needsUpdate = true;
        trail.mat.uniforms.uStrength.value += (strength - trail.mat.uniforms.uStrength.value) * 0.12;
        trail.mat.uniforms.uColor.value.setRGB(lerp(1, 0.75, night), lerp(1, 0.8, night), lerp(1, 0.95, night));
      });

      // Distant traffic
      const traffic = cruiseTraffic(st.clock);
      passing.group.visible =
        traffic.visible && !planeBus.hidden.size && !landing && !winPose && !introPass && !sweeping && !target.inHero && !target.hide && st.clock > 16;
      if (passing.group.visible) {
        const z = -16;
        const h = (CAM_Z - z) * Math.tan((camera.fov / 2) * DEG);
        const x = traffic.direction * (-1.22 + 2.44 * traffic.progress);
        const y = 0.55 - Math.sin(traffic.progress * Math.PI) * 0.24;
        passing.group.position.set(x * h * aspect, y * h, z);
        passing.group.scale.setScalar(((isMobile() ? 0.22 : 0.1) * h * aspect * 2) / 4);
        passing.group.rotation.set(0.18, traffic.direction > 0 ? -0.3 : Math.PI + 0.3, -traffic.direction * 0.05);
        passing.update(now, { night, landing: 0 });
        trafficLabel.textContent = `${traffic.flight.call} · ${traffic.flight.from} → ${traffic.flight.to}`;
        trafficLabel.style.left = `${(x * 0.5 + 0.5) * view.w}px`;
        trafficLabel.style.top = `${(-y * 0.5 + 0.5) * view.h + 18}px`;
      }
      trafficLabel.hidden = !passing.group.visible;

      renderer.render(scene, camera);
      adaptiveDpr.sample(dt, view.w, view.h);
    };

    let reducedTimer = null;
    let heroIO = null;
    let still = null;
    if (reduce) {
      let heroVisible = true;
      const applyOpacity = () => {
        const o = heroVisible && !planeBus.hidden.size ? 1 : 0;
        if (o !== st.opacity) {
          st.opacity = o;
          canvas.style.opacity = String(o);
          S.opacity = o;
          S.visible = o > 0;
        }
      };
      still = () => {
        measure();
        const p = heroPose();
        st.x = p.x;
        st.y = p.y;
        st.z = p.z;
        st.s = p.s;
        st.yaw = p.yaw;
        const hw = halfWAt(st.z);
        const hh = halfHAt(st.z);
        pivot.position.set(st.x * hw, st.y * hh, st.z);
        pivot.rotation.set(0.3, 0, 0);
        pivot.scale.setScalar((st.s * hw * 2) / 4);
        plane.group.rotation.order = 'YZX';
        plane.group.rotation.set(-0.08, st.yaw * DEG, p.pitch);
        plane.setGear(0);
        pivot.updateMatrixWorld(true);
        const night = relight(true);
        plane.update(0, { night, landing: 0 });
        passing.group.visible = false;
        trafficLabel.hidden = true;
        renderer.render(scene, camera);
        st.opacity = -1;
        applyOpacity();
        publish(0);
      };
      still();
      plane.ready.then(() => still?.()).catch(() => {});
      window.addEventListener('resize', still);
      const hero = document.getElementById('top');
      if (hero) {
        heroIO = new IntersectionObserver(([entry]) => {
          heroVisible = entry.isIntersecting;
          applyOpacity();
          publish(0);
        });
        heroIO.observe(hero);
      }
      reducedTimer = setInterval(applyOpacity, 300);
    } else {
      gsap.ticker.add(tick);
    }

    const onVis = () => {
      st.visible = document.visibilityState === 'visible';
      st.lastTime = performance.now() / 1000;
      if (!st.visible) S.visible = false;
    };
    document.addEventListener('visibilitychange', onVis);

    const mo = new MutationObserver(() => {
      envKey = '';
      if (still) still();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-season', 'data-theme'] });

    return () => {
      gsap.ticker.remove(tick);
      introTween?.kill();
      gsap.killTweensOf(st);
      clearInterval(introWait);
      clearInterval(reducedTimer);
      ScrollTrigger.removeEventListener('refresh', measure);
      window.removeEventListener('resize', resize);
      if (still) window.removeEventListener('resize', still);
      still = null;
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVis);
      if (hovering) document.documentElement.style.cursor = '';
      mo.disconnect();
      heroIO?.disconnect();
      trails.forEach((t) => {
        t.geo.dispose();
        t.mat.dispose();
      });
      passing.dispose();
      trafficLabel.remove();
      plane.dispose();
      env.dispose();
      renderer.dispose();
      planeBus.ready = false;
      S.visible = false;
      S.above = false;
    };
  }, []);

  return <canvas ref={canvasRef} className="plane-layer" aria-hidden="true" />;
}
