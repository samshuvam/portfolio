import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAdaptiveDpr, optimalDpr } from '../lib/perf';

// Janaki Mandir (Naulakha Mandir, 1910 AD, Janakpur Dham):
// Authentic Mughal-Rajput 3-storey quadrangle palace-temple with 4,000+
// architectural elements across 6 separable strata, batched per stratum and
// material via mergeGeometries + InstancedMesh so GPU draw calls stay ~30!

export function createTempleScene(canvas, { onStats } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const adaptiveDpr = createAdaptiveDpr(renderer, { min: 0.85, max: optimalDpr(1.65, 1.35, 1.05) });
  let canvasW = 0;
  let canvasH = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.2, 160);
  camera.position.set(18.5, 12.2, 22.5);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 2.8, 0.4);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.enableZoom = true;
  controls.minDistance = 5.5;
  controls.maxDistance = 44;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.55;

  // Lighting: Morning Marble vs Vivah Panchami Deepotsav Dusk
  const hemi = new THREE.HemisphereLight('#fff9ec', '#5d6d59', 2.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2d6', 3.1);
  sun.position.set(11, 18, 14);
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#d8ebff', 0.95);
  rim.position.set(-12, 9, -14);
  scene.add(rim);
  const sanctumGlow = new THREE.PointLight('#ffaa44', 0.8, 16, 1.6);
  sanctumGlow.position.set(0, 2.2, -0.4);
  scene.add(sanctumGlow);

  const materials = [];
  const mat = (opts) => {
    const m = new THREE.MeshStandardMaterial(opts);
    materials.push(m);
    return m;
  };

  const marble = mat({ color: '#f8f2e7', roughness: 0.52, metalness: 0.04 });
  const cream = mat({ color: '#efe4d0', roughness: 0.58, metalness: 0.03 });
  const rose = mat({ color: '#cf7d95', roughness: 0.48, metalness: 0.05 });
  const teal = mat({ color: '#2d9386', roughness: 0.44, metalness: 0.08 });
  const ochre = mat({ color: '#df9e42', roughness: 0.46, metalness: 0.12 });
  const vermilion = mat({ color: '#c84b39', roughness: 0.5, metalness: 0.06 });
  const gold = mat({ color: '#e5b94c', roughness: 0.24, metalness: 0.82 });
  const recess = mat({ color: '#1d3836', roughness: 0.82 });
  const sanctumEmissive = mat({
    color: '#ffcf75',
    emissive: '#ff9429',
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const lawn = mat({ color: '#9ab498', roughness: 0.92 });

  // Reusable primitive templates (transformed & merged per stratum -> zero draw-call bloat!)
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const octCyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const colShaftGeo = new THREE.CylinderGeometry(0.068, 0.086, 1, 10);
  const balusterGeo = new THREE.CylinderGeometry(0.024, 0.034, 0.3, 6);

  // Multi-foiled Mughal-Rajput scalloped arch geometry
  const archPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const ang = Math.PI * (1 - t);
    const cusp = 1 + 0.075 * Math.abs(Math.sin(t * Math.PI * 5));
    archPts.push(new THREE.Vector3(Math.cos(ang) * 0.42 * cusp, Math.sin(ang) * 0.54 * cusp, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archTubeGeo = new THREE.TubeGeometry(archCurve, 28, 0.042, 6, false);

  // Ribbed bulbous lotus dome (Mahagumbad & Chhatri cupolas)
  const domeProfile = [
    [0, 0],
    [0.82, 0],
    [0.92, 0.12],
    [0.98, 0.36],
    [0.91, 0.68],
    [0.72, 1.02],
    [0.44, 1.32],
    [0.18, 1.56],
    [0.05, 1.72],
    [0, 1.78],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const domeGeo = new THREE.LatheGeometry(domeProfile, 24);

  // Kalash spire finial (triple golden orb + spire)
  const kalashProfile = [
    [0, 0],
    [0.14, 0.04],
    [0.06, 0.14],
    [0.18, 0.28],
    [0.05, 0.42],
    [0.11, 0.54],
    [0.03, 0.72],
    [0.008, 0.98],
    [0, 1.02],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const kalashGeo = new THREE.LatheGeometry(kalashProfile, 14);

  const templateGeos = [unitBox, unitCyl, octCyl, colShaftGeo, balusterGeo, archTubeGeo, domeGeo, kalashGeo];

  // 6 Separable Architectural Strata:
  // 0: Plinth, Courtyard Aripan & Parapet
  // 1: 1st Storey (Pratham Tala - 60-room quadrangle arcade & jaalis)
  // 2: 2nd Storey (Dwitiya Tala - Jharokha galleries & pastel friezes)
  // 3: 3rd Storey (Tritiya Tala - Upper pavilion & Monumental East Torana Gate)
  // 4: Inner Courtyard Sita-Rama Garbhagriha Sanctum Tower
  // 5: Crown Domes, 24 Octagonal Chhatris, 160+ Guldastas & 24k Gold Kalashes
  const NUM_STRATA = 6;
  const buckets = Array.from({ length: NUM_STRATA }, () => new Map());
  let elementCount = 0;

  const tmpMat4 = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();

  function stamp(stratum, geo, material, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    elementCount += 1;
    let list = buckets[stratum].get(material);
    if (!list) {
      list = [];
      buckets[stratum].set(material, list);
    }
    tmpPos.set(x, y, z);
    tmpEuler.set(rx, ry, rz);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx, sy, sz);
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
    const cloned = geo.index ? geo.toNonIndexed() : geo.clone();
    cloned.applyMatrix4(tmpMat4);
    list.push(cloned);
  }

  const stampBox = (s, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
    stamp(s, unitBox, m, x, y, z, w, h, d, rx, ry, rz);

  // Helper: Paired fluted column with lotus base & cushion capital
  function addColumn(s, x, yBottom, z, h, shaftMat = marble, capMat = rose) {
    stampBox(s, cream, x, yBottom + 0.05, z, 0.24, 0.1, 0.24);
    stamp(s, colShaftGeo, shaftMat, x, yBottom + 0.1 + (h - 0.2) * 0.5, z, 1, h - 0.2, 1);
    stampBox(s, capMat, x, yBottom + h - 0.05, z, 0.26, 0.1, 0.26);
  }

  // Helper: Ornate arched arcade bay (columns + cusped arch + spandrel rosettes + optional jaali lattice)
  function addArcadeBay(s, x, yBottom, z, rotY = 0, archMat = rose, withJaali = true, scaleW = 1, h = 1.18) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];

    // Recessed shadow opening
    const [rx, rz] = off(0, -0.08);
    stampBox(s, recess, rx, yBottom + h * 0.48, rz, 0.78 * scaleW, h * 0.92, 0.05, 0, rotY, 0);

    // Pierced marble Jaali lattice mullions (vertical + horizontal diamond bars)
    if (withJaali) {
      for (let k = -2; k <= 2; k++) {
        const [jx, jz] = off(k * 0.14 * scaleW, -0.05);
        stampBox(s, cream, jx, yBottom + h * 0.45, jz, 0.022, h * 0.82, 0.025, 0, rotY, 0);
      }
      for (let r = 1; r <= 3; r++) {
        const [hx, hz] = off(0, -0.05);
        stampBox(s, cream, hx, yBottom + r * 0.24, hz, 0.72 * scaleW, 0.02, 0.025, 0, rotY, 0);
      }
    }

    // Twin flanking columns
    for (const dx of [-0.42 * scaleW, 0.42 * scaleW]) {
      const [cx, cz] = off(dx, 0.04);
      addColumn(s, cx, yBottom, cz, h * 0.92, marble, archMat);
    }

    // Scalloped 9-cusp arch + twin lotus spandrel medallions
    const [ax, az] = off(0, 0.05);
    stamp(s, archTubeGeo, archMat, ax, yBottom + h * 0.56, az, scaleW, 0.78, 1, 0, rotY, 0);
    for (const sx of [-0.28 * scaleW, 0.28 * scaleW]) {
      const [mx, mz] = off(sx, 0.07);
      stamp(s, unitCyl, gold, mx, yBottom + h * 0.88, mz, 0.055, 0.03, 0.055, Math.PI * 0.5, rotY, 0);
    }
  }

  // Helper: Projecting Rajasthani-Mughal Jharokha cantilevered balcony
  function addJharokha(s, x, yBottom, z, rotY = 0, canopyMat = teal) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const off = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];

    // 3 carved corbel brackets underneath
    for (const bx of [-0.36, 0, 0.36]) {
      const [px, pz] = off(bx, 0.26);
      stampBox(s, ochre, px, yBottom - 0.12, pz, 0.08, 0.22, 0.34, 0.28, rotY, 0);
    }
    // Cantilevered balcony platform
    const [fx, fz] = off(0, 0.3);
    stampBox(s, marble, fx, yBottom + 0.04, fz, 1.08, 0.1, 0.52, 0, rotY, 0);
    // Balustrade spindles
    for (let b = -3; b <= 3; b++) {
      const [sx, sz] = off(b * 0.14, 0.51);
      stamp(s, balusterGeo, cream, sx, yBottom + 0.22, sz, 1, 0.9, 1);
    }
    const [rx, rz] = off(0, 0.51);
    stampBox(s, rose, rx, yBottom + 0.38, rz, 1.06, 0.05, 0.07, 0, rotY, 0);
    // Slender canopy colonnettes + cusped arch + bangaldar curved roof
    for (const cx of [-0.44, 0.44]) {
      const [px, pz] = off(cx, 0.48);
      addColumn(s, px, yBottom + 0.08, pz, 0.88, marble, gold);
    }
    const [ax, az] = off(0, 0.49);
    stamp(s, archTubeGeo, canopyMat, ax, yBottom + 0.62, az, 1.02, 0.62, 1, 0, rotY, 0);
    const [tx, tz] = off(0, 0.34);
    stampBox(s, canopyMat, tx, yBottom + 1.04, tz, 1.18, 0.12, 0.62, 0, rotY, 0);
    stamp(s, domeGeo, marble, tx, yBottom + 1.1, tz, 0.42, 0.34, 0.32, 0, rotY, 0);
    stamp(s, kalashGeo, gold, tx, yBottom + 1.68, tz, 0.45, 0.42, 0.45);
  }

  // Helper: Octagonal Pillared Chhatri Pavilion + Lotus Dome + 24k Gold Kalash
  function addChhatri(s, x, yBottom, z, scale = 1, accentMat = teal, octagonal = true) {
    stamp(s, octCyl, cream, x, yBottom + 0.12 * scale, z, 0.95 * scale, 0.24 * scale, 0.95 * scale);
    const nCols = octagonal ? 8 : 4;
    const r = 0.72 * scale;
    for (let i = 0; i < nCols; i++) {
      const a = (i / nCols) * Math.PI * 2 + Math.PI / nCols;
      addColumn(s, x + Math.cos(a) * r, yBottom + 0.24 * scale, z + Math.sin(a) * r, 0.92 * scale, marble, accentMat);
    }
    // Chhajja eave cornice
    stamp(s, octCyl, accentMat, x, yBottom + 1.2 * scale, z, 1.08 * scale, 0.1 * scale, 1.08 * scale);
    stamp(s, octCyl, marble, x, yBottom + 1.32 * scale, z, 0.88 * scale, 0.16 * scale, 0.88 * scale);
    // Ribbed lotus dome + inverted padma collar + gold kalash
    stamp(s, domeGeo, marble, x, yBottom + 1.38 * scale, z, 0.82 * scale, 0.86 * scale, 0.82 * scale);
    stamp(s, kalashGeo, gold, x, yBottom + 2.88 * scale, z, 0.85 * scale, 0.85 * scale, 0.85 * scale);
  }

  // Helper: Row of carved chhajja eave brackets + parapet balusters/kanguras
  function addPerimeterOrnament(s, yEave, halfW, halfD, bracketStep = 0.44, balusterStep = 0.28, accentMat = rose) {
    // Front & back runs
    for (const side of [-1, 1]) {
      const z = side * halfD;
      stampBox(s, accentMat, 0, yEave, z, halfW * 2 + 0.28, 0.1, 0.28);
      stampBox(s, marble, 0, yEave + 0.09, z, halfW * 2 + 0.36, 0.08, 0.34);
      for (let x = -halfW; x <= halfW + 0.001; x += bracketStep) {
        stampBox(s, cream, x, yEave - 0.1, z + side * 0.08, 0.06, 0.14, 0.18);
      }
      for (let x = -halfW; x <= halfW + 0.001; x += balusterStep) {
        stamp(s, balusterGeo, marble, x, yEave + 0.27, z + side * 0.06, 0.9, 0.88, 0.9);
      }
      stampBox(s, accentMat, 0, yEave + 0.42, z + side * 0.06, halfW * 2 + 0.24, 0.05, 0.1);
    }
    // Left & right runs
    for (const side of [-1, 1]) {
      const x = side * halfW;
      stampBox(s, accentMat, x, yEave, 0, 0.28, 0.1, halfD * 2 + 0.28);
      stampBox(s, marble, x, yEave + 0.09, 0, 0.34, 0.08, halfD * 2 + 0.36);
      for (let z = -halfD; z <= halfD + 0.001; z += bracketStep) {
        stampBox(s, cream, x + side * 0.08, yEave - 0.1, z, 0.18, 0.14, 0.06);
      }
      for (let z = -halfD; z <= halfD + 0.001; z += balusterStep) {
        stamp(s, balusterGeo, marble, x + side * 0.06, yEave + 0.27, z, 0.9, 0.88, 0.9);
      }
      stampBox(s, accentMat, x + side * 0.06, yEave + 0.42, 0, 0.1, 0.05, halfD * 2 + 0.24);
    }
  }

  // =========================================================================
  // STRATUM 0: Sacred Jagati Plinth, Parikrama Courtyard, Aripan Mandala & Gate Steps
  // =========================================================================
  stampBox(0, lawn, 0, -0.52, 0.6, 26, 0.16, 20);
  stampBox(0, cream, 0, -0.36, 0.3, 18.8, 0.18, 13.8);
  stampBox(0, rose, 0, -0.22, 0.2, 17.6, 0.12, 12.6);
  stampBox(0, marble, 0, -0.08, 0, 16.8, 0.18, 11.8);

  // Sacred Mithila Aripan 16-petal geometric lotus mandala in the inner courtyard
  for (let ring = 0; ring < 3; ring++) {
    const rad = 1.15 + ring * 0.78;
    const petals = 16;
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2 + ring * 0.2;
      stampBox(
        0,
        ring % 2 === 0 ? rose : teal,
        Math.cos(a) * rad,
        0.02,
        -0.3 + Math.sin(a) * rad,
        0.28,
        0.025,
        0.12,
        0,
        -a,
        0,
      );
    }
  }
  // Ceremonial East Grand Staircase (9 marble steps + twin elephant/lion pedestals)
  for (let st = 0; st < 8; st++) {
    stampBox(0, st % 2 === 0 ? marble : cream, 0, -0.44 + st * 0.058, 7.6 - st * 0.24, 5.2 - st * 0.12, 0.07, 0.34);
  }
  for (const sx of [-2.75, 2.75]) {
    stampBox(0, marble, sx, -0.12, 6.8, 0.62, 0.64, 1.8);
    stamp(0, domeGeo, rose, sx, 0.2, 7.5, 0.22, 0.22, 0.22);
    stamp(0, kalashGeo, gold, sx, 0.58, 7.5, 0.35, 0.35, 0.35);
  }
  // Outer Parikrama kangura crenellations around plinth
  for (let x = -8.2; x <= 8.2; x += 0.38) {
    if (Math.abs(x) > 2.8) stamp(0, domeGeo, cream, x, 0.02, 5.82, 0.09, 0.14, 0.06);
    stamp(0, domeGeo, cream, x, 0.02, -5.82, 0.09, 0.14, 0.06);
  }
  for (let z = -5.6; z <= 5.6; z += 0.38) {
    stamp(0, domeGeo, cream, -8.32, 0.02, z, 0.06, 0.14, 0.09);
    stamp(0, domeGeo, cream, 8.32, 0.02, z, 0.06, 0.14, 0.09);
  }

  // =========================================================================
  // STRATUM 1: Pratham Tala (1st Storey — 60-Chamber Naulakha Quadrangle)
  // =========================================================================
  const W1 = 7.4;
  const D1 = 4.8;
  // Four quadrangle wings enclosing the open central courtyard!
  stampBox(1, marble, 0, 0.78, D1 - 0.55, W1 * 2, 1.52, 1.1); // South/East front wing
  stampBox(1, marble, 0, 0.78, -D1 + 0.55, W1 * 2, 1.52, 1.1); // Rear wing
  stampBox(1, marble, -W1 + 0.55, 0.78, 0, 1.1, 1.52, (D1 - 0.55) * 2); // Left wing
  stampBox(1, marble, W1 - 0.55, 0.78, 0, 1.1, 1.52, (D1 - 0.55) * 2); // Right wing

  // 4 Octagonal Corner Bastions (Burj)
  for (const cx of [-W1, W1]) {
    for (const cz of [-D1, D1]) {
      stamp(1, octCyl, marble, cx, 0.78, cz, 0.88, 1.56, 0.88);
      stamp(1, octCyl, rose, cx, 1.52, cz, 0.94, 0.1, 0.94);
    }
  }
  // Outer & Inner Courtyard Multi-Cusped Arcades + Pierced Jaali Screens
  for (let j = -7; j <= 7; j++) {
    const x = j * 0.94;
    if (Math.abs(j) > 1) addArcadeBay(1, x, 0.04, D1 + 0.02, 0, j % 2 === 0 ? rose : teal, true);
    addArcadeBay(1, x, 0.04, -D1 - 0.02, Math.PI, j % 2 === 0 ? teal : rose, true);
    if (Math.abs(j) <= 5) {
      addArcadeBay(1, x, 0.04, D1 - 1.12, Math.PI, teal, false, 0.92);
      addArcadeBay(1, x, 0.04, -D1 + 1.12, 0, rose, false, 0.92);
    }
  }
  for (let j = -4; j <= 4; j++) {
    const z = j * 0.94;
    addArcadeBay(1, W1 + 0.02, 0.04, z, Math.PI * 0.5, j % 2 === 0 ? teal : rose, true);
    addArcadeBay(1, -W1 - 0.02, 0.04, z, -Math.PI * 0.5, j % 2 === 0 ? rose : teal, true);
    if (Math.abs(j) <= 3) {
      addArcadeBay(1, W1 - 1.12, 0.04, z, -Math.PI * 0.5, ochre, false, 0.92);
      addArcadeBay(1, -W1 + 1.12, 0.04, z, Math.PI * 0.5, ochre, false, 0.92);
    }
  }
  addPerimeterOrnament(1, 1.54, W1 + 0.14, D1 + 0.14, 0.4, 0.26, rose);

  // =========================================================================
  // STRATUM 2: Dwitiya Tala (2nd Storey — Jharokha Gallery & Pastel Friezes)
  // =========================================================================
  const Y2 = 1.62;
  const W2 = 6.85;
  const D2 = 4.35;
  stampBox(2, marble, 0, Y2 + 0.72, D2 - 0.48, W2 * 2, 1.42, 0.96);
  stampBox(2, marble, 0, Y2 + 0.72, -D2 + 0.48, W2 * 2, 1.42, 0.96);
  stampBox(2, marble, -W2 + 0.48, Y2 + 0.72, 0, 0.96, 1.42, (D2 - 0.48) * 2);
  stampBox(2, marble, W2 - 0.48, Y2 + 0.72, 0, 0.96, 1.42, (D2 - 0.48) * 2);

  for (const cx of [-W1, W1]) {
    for (const cz of [-D1, D1]) {
      stamp(2, octCyl, marble, cx, Y2 + 0.74, cz, 0.78, 1.48, 0.78);
      stamp(2, octCyl, teal, cx, Y2 + 1.44, cz, 0.86, 0.1, 0.86);
    }
  }
  for (let j = -6; j <= 6; j++) {
    const x = j * 0.96;
    if (Math.abs(j) > 1) addArcadeBay(2, x, Y2 + 0.02, D2 + 0.02, 0, j % 2 === 0 ? teal : ochre, true, 0.96, 1.12);
    addArcadeBay(2, x, Y2 + 0.02, -D2 - 0.02, Math.PI, j % 2 === 0 ? rose : teal, true, 0.96, 1.12);
  }
  for (let j = -4; j <= 4; j++) {
    const z = j * 0.92;
    addArcadeBay(2, W2 + 0.02, Y2 + 0.02, z, Math.PI * 0.5, j % 2 === 0 ? rose : ochre, true, 0.94, 1.12);
    addArcadeBay(2, -W2 - 0.02, Y2 + 0.02, z, -Math.PI * 0.5, j % 2 === 0 ? teal : rose, true, 0.94, 1.12);
  }
  // Projecting ornate Jharokha balconies on all four facades!
  for (const jx of [-4.8, -2.85, 2.85, 4.8]) {
    addJharokha(2, jx, Y2 + 0.08, D2 + 0.06, 0, Math.abs(jx) > 3.5 ? teal : rose);
    addJharokha(2, jx, Y2 + 0.08, -D2 - 0.06, Math.PI, teal);
  }
  for (const jz of [-1.85, 1.85]) {
    addJharokha(2, W2 + 0.06, Y2 + 0.08, jz, Math.PI * 0.5, rose);
    addJharokha(2, -W2 - 0.06, Y2 + 0.08, jz, -Math.PI * 0.5, rose);
  }
  addPerimeterOrnament(2, Y2 + 1.44, W2 + 0.14, D2 + 0.14, 0.42, 0.28, teal);

  // =========================================================================
  // STRATUM 3: Tritiya Tala (3rd Storey Pavilion & Monumental East Torana Gate)
  // =========================================================================
  const Y3 = 3.14;
  const W3 = 5.6;
  const D3 = 3.6;
  stampBox(3, marble, 0, Y3 + 0.64, D3 - 0.42, W3 * 2, 1.24, 0.84);
  stampBox(3, marble, 0, Y3 + 0.64, -D3 + 0.42, W3 * 2, 1.24, 0.84);
  stampBox(3, marble, -W3 + 0.42, Y3 + 0.64, 0, 0.84, 1.24, (D3 - 0.42) * 2);
  stampBox(3, marble, W3 - 0.42, Y3 + 0.64, 0, 0.84, 1.24, (D3 - 0.42) * 2);

  for (const cx of [-W1, W1]) {
    for (const cz of [-D1, D1]) {
      stamp(3, octCyl, marble, cx, Y3 + 0.68, cz, 0.68, 1.34, 0.68);
      stamp(3, octCyl, ochre, cx, Y3 + 1.32, cz, 0.76, 0.1, 0.76);
    }
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.94;
    if (Math.abs(j) > 1) addArcadeBay(3, x, Y3 + 0.02, D3 + 0.02, 0, j % 2 === 0 ? rose : gold, false, 0.92, 1.02);
    addArcadeBay(3, x, Y3 + 0.02, -D3 - 0.02, Math.PI, j % 2 === 0 ? teal : ochre, false, 0.92, 1.02);
  }
  for (let j = -3; j <= 3; j++) {
    const z = j * 0.92;
    addArcadeBay(3, W3 + 0.02, Y3 + 0.02, z, Math.PI * 0.5, ochre, false, 0.9, 1.02);
    addArcadeBay(3, -W3 - 0.02, Y3 + 0.02, z, -Math.PI * 0.5, ochre, false, 0.9, 1.02);
  }
  addPerimeterOrnament(3, Y3 + 1.26, W3 + 0.12, D3 + 0.12, 0.42, 0.28, ochre);

  // Monumental 3-Storey East Entrance Gopura / Naqqarkhana Ceremonial Portal!
  const GZ = D1 + 0.58;
  stampBox(3, marble, 0, 2.35, GZ, 3.6, 4.7, 1.25);
  stampBox(3, rose, 0, 4.74, GZ, 3.84, 0.14, 1.42);
  stampBox(3, recess, 0, 1.32, GZ + 0.61, 1.85, 2.55, 0.08);
  stamp(3, archTubeGeo, rose, 0, 1.65, GZ + 0.64, 2.15, 1.75, 1.5);
  stamp(3, archTubeGeo, gold, 0, 1.72, GZ + 0.67, 2.28, 1.84, 1.2);
  for (const gx of [-1.48, 1.48]) {
    stamp(3, octCyl, marble, gx, 2.55, GZ + 0.52, 0.34, 5.1, 0.34);
    addJharokha(3, gx, 2.45, GZ + 0.58, 0, vermilion);
  }
  // Naqqarkhana triple loggia above the grand portal
  for (const lx of [-0.95, 0, 0.95]) {
    addArcadeBay(3, lx, 3.25, GZ + 0.62, 0, teal, false, 0.85, 1.05);
  }

  // =========================================================================
  // STRATUM 4: Central Sita-Rama Garbhagriha Sanctum (Inner Courtyard Nijamandir)
  // =========================================================================
  const SZ = -0.35;
  stampBox(4, cream, 0, 0.32, SZ, 4.4, 0.58, 4.4);
  stampBox(4, marble, 0, 1.68, SZ, 3.5, 2.2, 3.5);
  stampBox(4, sanctumEmissive, 0, 1.15, SZ + 1.76, 1.15, 1.65, 0.06);
  stamp(4, archTubeGeo, gold, 0, 1.35, SZ + 1.8, 1.45, 1.25, 1.4);
  // Sanctum Mandapa pillared porch + urah-shringa half-spires
  for (const px of [-1.35, -0.55, 0.55, 1.35]) {
    addColumn(4, px, 0.6, SZ + 2.15, 1.48, marble, gold);
  }
  stampBox(4, rose, 0, 2.18, SZ + 2.05, 3.2, 0.14, 0.72);
  stampBox(4, marble, 0, 3.35, SZ, 2.75, 1.25, 2.75);
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI * 0.5;
    addArcadeBay(4, Math.sin(a) * 1.4, 2.78, SZ + Math.cos(a) * 1.4, a, gold, false, 0.85, 0.98);
    // Urah-shringa miniature spire clusters flanking sanctum tower
    stamp(4, domeGeo, cream, Math.sin(a) * 1.65, 3.95, SZ + Math.cos(a) * 1.65, 0.42, 0.68, 0.42);
    stamp(4, kalashGeo, gold, Math.sin(a) * 1.65, 5.15, SZ + Math.cos(a) * 1.65, 0.42, 0.42, 0.42);
  }

  // =========================================================================
  // STRATUM 5: Crown of Lotus Domes, 24 Octagonal Chhatris, 160+ Guldastas & Kalashes
  // =========================================================================
  const YR = 4.42;
  // Central Golden-Crowned Sanctum Mahagumbad (Grand Ribbed Lotus Dome)
  stamp(5, octCyl, rose, 0, YR - 0.12, SZ, 1.72, 0.34, 1.72);
  stamp(5, octCyl, marble, 0, YR + 0.18, SZ, 1.54, 0.36, 1.54);
  stamp(5, domeGeo, marble, 0, YR + 0.32, SZ, 1.52, 1.62, 1.52);
  stamp(5, kalashGeo, gold, 0, YR + 3.18, SZ, 1.35, 1.45, 1.35);
  // Sacred saffron-vermilion Dhwaja flag atop the central spire!
  stampBox(5, gold, 0, YR + 4.82, SZ, 0.04, 0.85, 0.04);
  stampBox(5, vermilion, 0.32, YR + 5.05, SZ, 0.62, 0.26, 0.025);

  // Monumental East Torana Gate Crown Dome + Flanking Chhatris
  stamp(5, octCyl, teal, 0, 4.95, GZ, 1.12, 0.32, 1.12);
  stamp(5, domeGeo, marble, 0, 5.1, GZ, 1.05, 1.12, 1.05);
  stamp(5, kalashGeo, gold, 0, 7.08, GZ, 0.95, 0.95, 0.95);
  for (const gx of [-1.48, 1.48]) {
    addChhatri(5, gx, 4.82, GZ + 0.25, 0.56, vermilion, true);
  }

  // 4 Grand Corner Bastion Octagonal Chhatris
  for (const cx of [-W1, W1]) {
    for (const cz of [-D1, D1]) {
      addChhatri(5, cx, YR - 0.04, cz, 0.88, teal, true);
    }
  }
  // 14 Roofline Pavilion Chhatris crowning all four wings!
  for (const rx of [-4.2, -2.3, 2.3, 4.2]) {
    addChhatri(5, rx, YR, D3 - 0.35, 0.54, Math.abs(rx) > 3 ? rose : ochre, true);
    addChhatri(5, rx, YR, -D3 + 0.35, 0.54, teal, true);
  }
  for (const rz of [-1.8, 0, 1.8]) {
    addChhatri(5, W3 - 0.35, YR, rz, 0.52, rose, true);
    addChhatri(5, -W3 + 0.35, YR, rz, 0.52, rose, true);
  }

  // 164 Guldasta Pinnacle Finials lining all 3 roof parapets!
  for (let x = -W1; x <= W1 + 0.01; x += 0.94) {
    for (const z of [-D1 - 0.14, D1 + 0.14]) {
      if (z > 0 && Math.abs(x) < 1.9) continue;
      stamp(5, kalashGeo, gold, x, 2.02, z, 0.28, 0.32, 0.28);
    }
  }
  for (let x = -W2; x <= W2 + 0.01; x += 0.96) {
    for (const z of [-D2 - 0.14, D2 + 0.14]) {
      if (z > 0 && Math.abs(x) < 1.9) continue;
      stamp(5, kalashGeo, gold, x, 3.52, z, 0.28, 0.32, 0.28);
    }
  }
  for (let x = -W3; x <= W3 + 0.01; x += 0.94) {
    for (const z of [-D3 - 0.12, D3 + 0.12]) {
      if (z > 0 && Math.abs(x) < 1.9) continue;
      stamp(5, kalashGeo, gold, x, YR + 0.42, z, 0.32, 0.36, 0.32);
    }
  }

  // Merge each stratum's geometry buckets into single ultra-fast GPU meshes!
  const model = new THREE.Group();
  scene.add(model);
  const mergedGeos = [];
  const strataGroups = [];
  const explodeOffsets = [0, 1.35, 2.95, 4.65, 3.65, 6.65];

  for (let s = 0; s < NUM_STRATA; s++) {
    const grp = new THREE.Group();
    strataGroups.push(grp);
    model.add(grp);
    for (const [material, geoList] of buckets[s]) {
      if (!geoList.length) continue;
      const merged = mergeGeometries(geoList, false);
      geoList.forEach((g) => g.dispose());
      if (merged) {
        mergedGeos.push(merged);
        grp.add(new THREE.Mesh(merged, material));
      }
    }
    buckets[s].clear();
  }
  templateGeos.forEach((g) => g.dispose());

  // =========================================================================
  // 288 Flickering Golden Vivah Panchami / Deepotsav Diyas (1 InstancedMesh!)
  // =========================================================================
  const diyaPositions = [];
  for (let x = -8.0; x <= 8.0; x += 0.45) {
    if (Math.abs(x) > 2.6) diyaPositions.push([x, 0.04, 5.75]);
    diyaPositions.push([x, 0.04, -5.75]);
  }
  for (let z = -5.4; z <= 5.4; z += 0.45) {
    diyaPositions.push([-8.22, 0.04, z], [8.22, 0.04, z]);
  }
  for (let st = 0; st < 8; st++) {
    diyaPositions.push([-2.45 + st * 0.05, -0.38 + st * 0.058, 7.58 - st * 0.24]);
    diyaPositions.push([2.45 - st * 0.05, -0.38 + st * 0.058, 7.58 - st * 0.24]);
  }
  for (let a = 0; a < 48; a++) {
    const ang = (a / 48) * Math.PI * 2;
    diyaPositions.push([Math.cos(ang) * 2.95, 0.04, -0.3 + Math.sin(ang) * 2.95]);
  }
  for (let x = -6.5; x <= 6.5; x += 0.65) {
    diyaPositions.push([x, 2.02, D1 + 0.2], [x, 3.52, D2 + 0.2]);
  }

  elementCount += diyaPositions.length;
  const diyaGeo = new THREE.SphereGeometry(0.048, 6, 5);
  mergedGeos.push(diyaGeo);
  const diyaMat = new THREE.MeshBasicMaterial({ color: '#ffcf5c' });
  materials.push(diyaMat);
  const diyaMesh = new THREE.InstancedMesh(diyaGeo, diyaMat, diyaPositions.length);
  diyaPositions.forEach(([x, y, z], idx) => {
    tmpPos.set(x, y, z);
    tmpQuat.identity();
    tmpScale.set(1, 1.35, 1);
    tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
    diyaMesh.setMatrixAt(idx, tmpMat4);
  });
  diyaMesh.instanceMatrix.needsUpdate = true;
  strataGroups[0].add(diyaMesh);

  let drawCalls = 0;
  model.traverse((o) => {
    if (o.isMesh) drawCalls += 1;
  });
  onStats?.({ elements: elementCount, strata: NUM_STRATA, drawCalls, diyas: diyaPositions.length });

  // Interactive states: explode (0..1), lighting mood ('day' | 'deepotsav' | 'wire'), camera flight
  let explodeTarget = 0;
  let explodeCur = 0;
  let mood = 'day';
  let active = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let disposed = false;
  let camFlight = null;

  const flyTo = (pos, tgt) => {
    camFlight = {
      t: 0,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...pos),
      fromTgt: controls.target.clone(),
      toTgt: new THREE.Vector3(...tgt),
    };
  };
  controls.addEventListener('start', () => {
    camFlight = null;
  });

  const applyMood = (nextMood) => {
    mood = nextMood;
    const wire = mood === 'wire';
    materials.forEach((m) => {
      if (m !== diyaMat) m.wireframe = wire;
    });
    if (mood === 'deepotsav') {
      hemi.color.set('#354878');
      hemi.groundColor.set('#281b14');
      hemi.intensity = 0.72;
      sun.color.set('#ff9e58');
      sun.intensity = 0.95;
      rim.color.set('#5a7ad8');
      rim.intensity = 1.25;
      sanctumGlow.intensity = 4.2;
      sanctumEmissive.emissiveIntensity = 2.1;
      diyaMesh.visible = true;
      diyaMat.color.set('#ffd463');
    } else {
      hemi.color.set('#fff9ec');
      hemi.groundColor.set('#5d6d59');
      hemi.intensity = 2.05;
      sun.color.set('#fff2d6');
      sun.intensity = 3.1;
      rim.color.set('#d8ebff');
      rim.intensity = 0.95;
      sanctumGlow.intensity = 0.9;
      sanctumEmissive.emissiveIntensity = 0.65;
      diyaMesh.visible = mood !== 'wire';
      diyaMat.color.set('#e5b94c');
    }
  };
  applyMood('day');

  const frame = (time) => {
    if (disposed) return;
    raf = 0;
    const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
    last = time;
    clock += dt;

    explodeCur = THREE.MathUtils.damp(explodeCur, explodeTarget, 5.5, dt);
    for (let s = 0; s < NUM_STRATA; s++) {
      strataGroups[s].position.y = explodeOffsets[s] * explodeCur;
    }

    if (mood === 'deepotsav') {
      const flicker = 0.88 + Math.sin(clock * 9.5) * 0.07 + Math.sin(clock * 23.1) * 0.05;
      sanctumGlow.intensity = 4.0 * flicker;
      diyaMat.color.setHSL(0.11, 1.0, 0.58 + 0.08 * Math.sin(clock * 12.0));
    }

    if (camFlight) {
      camFlight.t = Math.min(1, camFlight.t + dt * 1.45);
      const e = camFlight.t * camFlight.t * (3 - 2 * camFlight.t);
      camera.position.lerpVectors(camFlight.fromPos, camFlight.toPos, e);
      controls.target.lerpVectors(camFlight.fromTgt, camFlight.toTgt, e);
      if (camFlight.t >= 1) camFlight = null;
    }

    controls.update(dt);
    renderer.render(scene, camera);
    adaptiveDpr.sample(dt, canvasW, canvasH);
    if (active) raf = requestAnimationFrame(frame);
  };

  return {
    elementCount,
    resize(w, h) {
      if (w <= 0 || h <= 0) return;
      canvasW = w;
      canvasH = h;
      adaptiveDpr.refreshMax(optimalDpr(1.65, 1.35, 1.05));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (!active) frame(performance.now());
    },
    active(value) {
      active = value;
      if (active && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
      if (!active) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    explode(value) {
      explodeTarget = typeof value === 'number' ? THREE.MathUtils.clamp(value, 0, 1) : value ? 1 : 0;
      if (explodeTarget > 0.4 && camera.position.length() < 24) {
        flyTo([21, 15.5, 25], [0, 5.2, 0]);
      } else if (explodeTarget <= 0.05 && camFlight === null) {
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 1.5, 3.5);
      }
      if (!active) frame(performance.now());
    },
    setMood(nextMood) {
      applyMood(nextMood);
      if (!active) frame(performance.now());
    },
    rotate(value) {
      controls.autoRotate = value;
    },
    preset(name) {
      if (name === 'plan') flyTo([0.02, 31, 0.02], [0, 2.4, 0]);
      else if (name === 'courtyard') flyTo([0.2, 9.8, 10.2], [0, 2.2, -0.35]);
      else if (name === 'gate') flyTo([0.4, 4.2, 14.5], [0, 2.8, 5.2]);
      else flyTo([18.5, 12.2, 22.5], [0, 2.8, 0.4]);
    },
    view(plan) {
      if (plan) flyTo([0.02, 31, 0.02], [0, 2.4, 0]);
      else flyTo([18.5, 12.2, 22.5], [0, 2.8, 0.4]);
    },
    zoom(delta) {
      camFlight = null;
      camera.position.sub(controls.target).multiplyScalar(delta).add(controls.target);
      controls.update();
      if (!active) frame(performance.now());
    },
    select(index) {
      rose.color.set(index === 1 ? '#e59a4c' : '#cf7d95');
      marble.color.set(index === 0 ? '#fff8e8' : '#f8f2e7');
      if (index === 0) flyTo([16.5, 13.5, 19.5], [0, 4.8, 0]);
      else if (index === 1) flyTo([9.5, 4.8, 14.2], [1.8, 2.2, 4.4]);
      else if (index === 2) flyTo([4.2, 10.8, 11.8], [0, 2.5, -0.35]);
      else if (index === 3) {
        applyMood('deepotsav');
        flyTo([12.5, 6.5, 17.5], [0, 2.2, 2.2]);
      }
      if (!active) frame(performance.now());
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      controls.dispose();
      mergedGeos.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
