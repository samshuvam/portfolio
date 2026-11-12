import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAirliner } from './airliner';

const TAU = Math.PI * 2;

// Shared 22-blade twisted Rolls-Royce Trent XWB / high-bypass turbofan geometry
let cachedFanGeo = null;
export function getTurbofanGeometry() {
  if (cachedFanGeo) return cachedFanGeo;
  const parts = [];
  const hub = new THREE.CylinderGeometry(0.024, 0.03, 0.022, 18);
  hub.rotateZ(Math.PI / 2);
  parts.push(hub);

  const spinner = new THREE.ConeGeometry(0.024, 0.048, 18);
  spinner.rotateZ(-Math.PI / 2);
  spinner.translate(0.034, 0, 0);
  parts.push(spinner);

  for (let k = 0; k < 22; k++) {
    const blade = new THREE.BoxGeometry(0.004, 0.064, 0.02, 1, 3, 1);
    const pos = blade.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      const twist = 0.55 + (y + 0.032) * 9;
      const x = pos.getX(v);
      const z = pos.getZ(v);
      pos.setXYZ(
        v,
        x * Math.cos(twist) - z * Math.sin(twist),
        y,
        x * Math.sin(twist) + z * Math.cos(twist) + (y + 0.032) * 0.12,
      );
    }
    blade.computeVertexNormals();
    blade.translate(0, 0.056, 0);
    blade.rotateX((k / 22) * TAU);
    parts.push(blade);
  }
  cachedFanGeo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return cachedFanGeo;
}

// Shared 6-blade scimitar turboprop propeller geometry
let cachedProp6Geo = null;
function getProp6Geometry() {
  if (cachedProp6Geo) return cachedProp6Geo;
  const parts = [];
  const spinner = new THREE.ConeGeometry(0.042, 0.14, 16);
  spinner.rotateZ(-Math.PI / 2);
  spinner.translate(0.05, 0, 0);
  parts.push(spinner);
  for (let k = 0; k < 6; k++) {
    const blade = new THREE.BoxGeometry(0.008, 0.24, 0.034);
    blade.rotateY(0.38);
    blade.translate(0, 0.135, 0);
    blade.rotateX((k / 6) * TAU);
    parts.push(blade);
  }
  cachedProp6Geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return cachedProp6Geo;
}

// Painted passenger window & cheatline fuselage canvas texture
function createWindowStripTex({ base = '#f3f6f8', stripe = '#164e63', accent = '#d9a441', windows = 28 } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 256);

  // Belly metallic grey
  g.fillStyle = '#cfd6dc';
  g.fillRect(0, 168, 1024, 88);

  // Cheatline stripes
  g.fillStyle = stripe;
  g.fillRect(0, 146, 1024, 15);
  g.fillStyle = accent;
  g.fillRect(0, 161, 1024, 7);

  // Illuminated cabin windows along both sides
  for (let i = 0; i < windows; i++) {
    const u = 130 + (i / Math.max(1, windows - 1)) * 740;
    g.fillStyle = '#182b3a';
    g.beginPath();
    g.roundRect(u - 6, 114, 12, 18, 5);
    g.fill();
    g.fillStyle = 'rgba(255, 232, 178, 0.72)';
    g.beginPath();
    g.roundRect(u - 4, 117, 8, 12, 3);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 1. Enhanced Airbus A350-900 / A350-1000 (licensed GLB + spinning 22-blade Trent XWB fans + livery tint + plumes)
export function createEnhancedA350({
  variant,
  tintHex = null,
  plumeColor = '#6ce5ff',
  mats,
  geos,
} = {}) {
  const plane = createAirliner({ variant });
  const fanGeo = getTurbofanGeometry();
  const fanMat = new THREE.MeshStandardMaterial({
    color: '#cfd6de',
    metalness: 0.85,
    roughness: 0.22,
  });
  const plumeMat = new THREE.MeshBasicMaterial({
    color: plumeColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mats.push(fanMat, plumeMat);

  const fans = [-0.627, 0.627].map((zOff) => {
    const f = new THREE.Mesh(fanGeo, fanMat);
    f.position.set(0.66, -0.2, zOff);
    plane.group.add(f);
    return f;
  });

  const plumeGeo = new THREE.ConeGeometry(0.105, 0.95, 12, 1, true);
  plumeGeo.rotateZ(Math.PI / 2);
  geos.add(plumeGeo);
  const plumes = [-0.627, 0.627].map((zOff) => {
    const p = new THREE.Mesh(plumeGeo, plumeMat);
    p.position.set(-0.15, -0.2, zOff);
    plane.group.add(p);
    return p;
  });

  if (tintHex) {
    plane.ready.then(() => {
      plane.group.traverse((o) => {
        if (o.isMesh && o.material?.name === 'suvmith-air-paint') {
          o.material.color.set(tintHex);
        }
      });
    });
  }

  return {
    ...plane,
    setPlume(alpha, time = 0) {
      plumeMat.opacity = alpha || 0;
      plumes.forEach((p, idx) => {
        p.visible = (alpha || 0) > 0.01;
        p.scale.set(1 + Math.sin(time * 36 + idx) * 0.18, 1, 1);
      });
    },
    spinFans(dt, rpmFactor = 1) {
      fans.forEach((f, i) => {
        f.rotation.x += dt * (10 + rpmFactor * 28) * (i ? 1 : -1);
      });
    },
  };
}

// Helper for aviation strobes/beacons on custom fleet models
function addNavCluster(group, { wingSpan, length, tailH }, mats, geos) {
  const mkDot = (hex, x, y, z, r = 0.045) => {
    const m = new THREE.MeshBasicMaterial({ color: hex });
    mats.push(m);
    const g = new THREE.SphereGeometry(r, 8, 8);
    geos.add(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  const port = mkDot('#ff3b30', -0.05 * length, 0.08, -wingSpan * 0.5);
  const stbd = mkDot('#34d399', -0.05 * length, 0.08, wingSpan * 0.5);
  const beacon = mkDot('#ff4d38', 0.05 * length, tailH * 0.42, 0, 0.055);
  const strobeL = mkDot('#ffffff', -0.07 * length, 0.09, -wingSpan * 0.5, 0.04);
  const strobeR = mkDot('#ffffff', -0.07 * length, 0.09, wingSpan * 0.5, 0.04);
  return { beacon, strobeL, strobeR, port, stbd };
}

// 2. Boeing 747-8F Heavy Quad-Jet Nose-Loader Freighter (9N-CARGO)
// Oriented +X nose, +Y up, ~4.6 units nose-to-tail before world scale
export function createQuadFreighter747(mats, geos, textures) {
  const group = new THREE.Group();
  const liveryTex = createWindowStripTex({
    base: '#f4f5f0',
    stripe: '#1d3557',
    accent: '#e09f3e',
    windows: 8,
  });
  textures.push(liveryTex);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.32,
    metalness: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const tailMat = new THREE.MeshPhysicalMaterial({
    color: '#1d3557',
    roughness: 0.3,
    metalness: 0.2,
    clearcoat: 0.65,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#e09f3e', roughness: 0.28, metalness: 0.65 });
  const wingMat = new THREE.MeshStandardMaterial({ color: '#dce2e8', roughness: 0.36, metalness: 0.32 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0e2230',
    roughness: 0.08,
    metalness: 0.85,
    emissive: '#ffd591',
    emissiveIntensity: 0.2,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#20262e', roughness: 0.5, metalness: 0.6 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.18, metalness: 0.9 });
  const cargoBayMat = new THREE.MeshStandardMaterial({
    color: '#2b343b',
    roughness: 0.65,
    emissive: '#ffcf70',
    emissiveIntensity: 0.35,
  });
  mats.push(bodyMat, tailMat, goldMat, wingMat, glassMat, darkMetal, chromeMat, cargoBayMat);

  // Main widebody fuselage barrel
  const mainCyl = new THREE.CylinderGeometry(0.28, 0.26, 3.1, 24);
  mainCyl.rotateZ(Math.PI / 2);
  const tailCone = new THREE.ConeGeometry(0.26, 1.05, 24);
  tailCone.rotateZ(Math.PI / 2);
  tailCone.translate(-2.06, 0.04, 0);
  // Iconic 747 upper-deck forward hump!
  const humpGeo = new THREE.CapsuleGeometry(0.19, 0.95, 10, 18);
  humpGeo.rotateZ(Math.PI / 2);
  humpGeo.scale(1, 0.85, 0.88);
  humpGeo.translate(0.92, 0.18, 0);
  // Cargo bay bulkhead visible when nose visor swings up
  const bayFace = new THREE.CylinderGeometry(0.265, 0.265, 0.08, 20);
  bayFace.rotateZ(Math.PI / 2);
  [mainCyl, tailCone, humpGeo, bayFace].forEach((g) => geos.add(g));

  group.add(new THREE.Mesh(mainCyl, bodyMat));
  group.add(new THREE.Mesh(tailCone, bodyMat));
  group.add(new THREE.Mesh(humpGeo, bodyMat));
  const bulkhead = new THREE.Mesh(bayFace, cargoBayMat);
  bulkhead.position.set(1.54, 0, 0);
  group.add(bulkhead);

  // Upper deck cockpit windshield
  const cockpitGlass = new THREE.SphereGeometry(0.175, 16, 12);
  cockpitGlass.scale(1.35, 0.62, 0.82);
  geos.add(cockpitGlass);
  const canopy = new THREE.Mesh(cockpitGlass, glassMat);
  canopy.position.set(1.36, 0.26, 0);
  group.add(canopy);

  // Hinged Nose Cargo Visor Door (pivots upward at x = 1.54, y = 0.24!)
  const nosePivot = new THREE.Group();
  nosePivot.position.set(1.54, 0.24, 0);
  const noseGeo = new THREE.SphereGeometry(0.28, 22, 16, 0, Math.PI, 0, Math.PI);
  noseGeo.rotateY(Math.PI / 2);
  noseGeo.scale(2.15, 0.96, 0.98);
  geos.add(noseGeo);
  const noseMesh = new THREE.Mesh(noseGeo, bodyMat);
  noseMesh.position.set(0, -0.24, 0);
  nosePivot.add(noseMesh);
  group.add(nosePivot);

  // Swept 747-8 supercritical wings + raked wingtips
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.65, 0);
  wingShape.lineTo(-0.35, 2.28);
  wingShape.lineTo(-0.68, 2.38);
  wingShape.lineTo(-0.55, 0);
  wingShape.closePath();
  const wingGeoL = new THREE.ExtrudeGeometry(wingShape, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 });
  wingGeoL.rotateX(Math.PI / 2);
  geos.add(wingGeoL);
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wingGeoL, wingMat);
    w.scale.set(1, 1, side);
    w.position.set(0.12, -0.08, 0);
    w.rotation.x = -side * 0.055; // dihedral
    group.add(w);
  }

  // Horizontal stabilizers & tall 747 swept vertical fin
  const hStabGeo = new THREE.BoxGeometry(0.52, 0.03, 1.48);
  const vFinShape = new THREE.Shape();
  vFinShape.moveTo(0, 0);
  vFinShape.lineTo(-0.62, 0.95);
  vFinShape.lineTo(-0.98, 0.95);
  vFinShape.lineTo(-0.76, 0);
  vFinShape.closePath();
  const vFinGeo = new THREE.ExtrudeGeometry(vFinShape, { depth: 0.045, bevelEnabled: false });
  vFinGeo.translate(0, 0, -0.0225);
  [hStabGeo, vFinGeo].forEach((g) => geos.add(g));
  const hStab = new THREE.Mesh(hStabGeo, wingMat);
  hStab.position.set(-2.12, 0.12, 0);
  group.add(hStab);
  const vFin = new THREE.Mesh(vFinGeo, tailMat);
  vFin.position.set(-1.55, 0.16, 0);
  group.add(vFin);
  const finGold = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.055), goldMat);
  geos.add(finGold.geometry);
  finGold.position.set(-2.18, 0.78, 0);
  group.add(finGold);

  // 4 Underwing GEnx Turbofan Nacelles + 4 Spinning 22-Blade Fans!
  const nacGeo = new THREE.CylinderGeometry(0.115, 0.098, 0.44, 18, 1, true);
  nacGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(0.112, 0.014, 10, 20);
  lipGeo.rotateY(Math.PI / 2);
  const pylonGeo = new THREE.BoxGeometry(0.28, 0.12, 0.03);
  [nacGeo, lipGeo, pylonGeo].forEach((g) => geos.add(g));
  const fanGeo = getTurbofanGeometry();

  const fans = [];
  const enginePositions = [
    [0.36, -0.22, -0.82],
    [0.02, -0.2, -1.52],
    [0.36, -0.22, 0.82],
    [0.02, -0.2, 1.52],
  ];
  enginePositions.forEach(([ex, ey, ez]) => {
    const nac = new THREE.Mesh(nacGeo, bodyMat);
    nac.position.set(ex, ey, ez);
    group.add(nac);
    const lip = new THREE.Mesh(lipGeo, chromeMat);
    lip.position.set(ex + 0.22, ey, ez);
    group.add(lip);
    const pyl = new THREE.Mesh(pylonGeo, wingMat);
    pyl.position.set(ex - 0.04, ey + 0.11, ez);
    group.add(pyl);
    const fan = new THREE.Mesh(fanGeo, chromeMat);
    fan.scale.setScalar(1.15);
    fan.position.set(ex + 0.16, ey, ez);
    group.add(fan);
    fans.push(fan);
  });

  // Multi-bogie landing gear
  const strutGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8);
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.036, 12);
  wheelGeo.rotateX(Math.PI / 2);
  [strutGeo, wheelGeo].forEach((g) => geos.add(g));
  const addGear = (gx, gz) => {
    const s = new THREE.Mesh(strutGeo, chromeMat);
    s.position.set(gx, -0.28, gz);
    group.add(s);
    for (const dx of [-0.05, 0.05]) {
      for (const dz of [-0.035, 0.035]) {
        const w = new THREE.Mesh(wheelGeo, darkMetal);
        w.position.set(gx + dx, -0.43, gz + dz);
        group.add(w);
      }
    }
  };
  addGear(1.32, 0);
  addGear(0.05, -0.34);
  addGear(0.05, 0.34);
  addGear(-0.18, -0.18);
  addGear(-0.18, 0.18);

  // ULD Cargo Container sliding at the nose loader
  const uldGeo = new THREE.BoxGeometry(0.32, 0.22, 0.28);
  geos.add(uldGeo);
  const uldMesh = new THREE.Mesh(uldGeo, goldMat);
  uldMesh.position.set(1.95, -0.02, 0);
  group.add(uldMesh);

  const nav = addNavCluster(group, { wingSpan: 4.7, length: 4.4, tailH: 0.72 }, mats, geos);
  let visorOpen = true;
  let visorAngle = 0.85;

  return {
    group,
    toggleVisor() {
      visorOpen = !visorOpen;
      return visorOpen;
    },
    isVisorOpen: () => visorOpen,
    update(t, dt = 0.016) {
      const targetAngle = visorOpen ? 1.08 : 0;
      visorAngle += (targetAngle - visorAngle) * Math.min(1, dt * 3.5);
      nosePivot.rotation.z = visorAngle;
      uldMesh.visible = visorAngle > 0.25;
      uldMesh.position.x = 1.62 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 0.62;
      fans.forEach((f, i) => {
        f.rotation.x += dt * 7.5 * (i % 2 ? 1 : -1);
      });
      const blink = Math.sin(t * 4.2) > 0.75 ? 1 : 0.15;
      nav.beacon.scale.setScalar(0.8 + blink * 0.5);
    },
  };
}

// 3. ATR 72-600 High-Wing Regional Twin-Turboprop (9N-JKR · Mithila Express)
export function createRegionalTurboprop(mats, geos, textures) {
  const group = new THREE.Group();
  const liveryTex = createWindowStripTex({
    base: '#f6f7f2',
    stripe: '#1b6b52',
    accent: '#d97706',
    windows: 18,
  });
  textures.push(liveryTex);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.34,
    clearcoat: 0.6,
  });
  const tailMat = new THREE.MeshPhysicalMaterial({ color: '#1b6b52', roughness: 0.32, clearcoat: 0.55 });
  const wingMat = new THREE.MeshStandardMaterial({ color: '#e3e8ec', roughness: 0.38, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b242c', roughness: 0.45, metalness: 0.5 });
  const propBlurMat = new THREE.MeshBasicMaterial({
    color: '#cbd5e1',
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.push(bodyMat, tailMat, wingMat, darkMat, propBlurMat);

  const fuseGeo = new THREE.CapsuleGeometry(0.21, 2.35, 12, 22);
  fuseGeo.rotateZ(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(0.42, 0.045, 3.85);
  const nacGeo = new THREE.CapsuleGeometry(0.095, 0.56, 8, 14);
  nacGeo.rotateZ(Math.PI / 2);
  const blurGeo = new THREE.CircleGeometry(0.36, 24);
  blurGeo.rotateY(Math.PI / 2);
  const finGeo = new THREE.BoxGeometry(0.52, 0.78, 0.04);
  const tStabGeo = new THREE.BoxGeometry(0.34, 0.03, 1.24);
  const glassGeo = new THREE.SphereGeometry(0.18, 14, 10);
  glassGeo.scale(1.15, 0.55, 0.88);
  [fuseGeo, wingGeo, nacGeo, blurGeo, finGeo, tStabGeo, glassGeo].forEach((g) => geos.add(g));

  group.add(new THREE.Mesh(fuseGeo, bodyMat));
  const cockpit = new THREE.Mesh(glassGeo, darkMat);
  cockpit.position.set(1.18, 0.09, 0);
  group.add(cockpit);

  const mainWing = new THREE.Mesh(wingGeo, wingMat);
  mainWing.position.set(0.12, 0.22, 0);
  group.add(mainWing);

  const vFin = new THREE.Mesh(finGeo, tailMat);
  vFin.position.set(-1.18, 0.46, 0);
  vFin.rotation.z = 0.22;
  group.add(vFin);

  const tStab = new THREE.Mesh(tStabGeo, wingMat);
  tStab.position.set(-1.28, 0.84, 0);
  group.add(tStab);

  const propGeo = getProp6Geometry();
  const props = [];
  for (const side of [-1, 1]) {
    const z = side * 0.78;
    const nac = new THREE.Mesh(nacGeo, bodyMat);
    nac.position.set(0.32, 0.18, z);
    group.add(nac);

    const p = new THREE.Mesh(propGeo, darkMat);
    p.position.set(0.68, 0.18, z);
    group.add(p);
    props.push(p);

    const blur = new THREE.Mesh(blurGeo, propBlurMat);
    blur.position.set(0.69, 0.18, z);
    group.add(blur);
  }

  // Tricycle gear in fuselage sponsons
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12);
  wheelGeo.rotateX(Math.PI / 2);
  geos.add(wheelGeo);
  for (const [gx, gz] of [
    [1.05, 0],
    [0.05, -0.26],
    [0.05, 0.26],
  ]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(gx, -0.28, gz);
    group.add(w);
  }

  addNavCluster(group, { wingSpan: 3.85, length: 2.8, tailH: 0.9 }, mats, geos);

  return {
    group,
    update(t, dt = 0.016, fast = true) {
      const speed = fast ? 34 : 9;
      props.forEach((p, idx) => {
        p.rotation.x += dt * speed * (idx ? 1 : -1);
      });
    },
  };
}

// 4. DHC-6 Twin Otter Series 400 Himalayan STOL Bush Plane (9N-LUK)
export function createTwinOtterStol(mats, geos, textures) {
  const group = new THREE.Group();
  const liveryTex = createWindowStripTex({
    base: '#f9f8f3',
    stripe: '#c83228',
    accent: '#eab308',
    windows: 10,
  });
  textures.push(liveryTex);

  const bodyMat = new THREE.MeshPhysicalMaterial({ map: liveryTex, roughness: 0.38, clearcoat: 0.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#c83228', roughness: 0.34, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.5 });
  mats.push(bodyMat, redMat, darkMat);

  const bodyGeo = new THREE.BoxGeometry(2.15, 0.38, 0.36);
  const noseGeo = new THREE.ConeGeometry(0.24, 0.52, 12);
  noseGeo.rotateZ(-Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(0.38, 0.04, 3.45);
  const strutGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6);
  const finGeo = new THREE.BoxGeometry(0.42, 0.68, 0.035);
  const stabGeo = new THREE.BoxGeometry(0.32, 0.03, 1.15);
  const nacGeo = new THREE.CapsuleGeometry(0.075, 0.44, 8, 12);
  nacGeo.rotateZ(Math.PI / 2);
  [bodyGeo, noseGeo, wingGeo, strutGeo, finGeo, stabGeo, nacGeo].forEach((g) => geos.add(g));

  group.add(new THREE.Mesh(bodyGeo, bodyMat));
  const nose = new THREE.Mesh(noseGeo, redMat);
  nose.position.set(1.31, -0.02, 0);
  group.add(nose);

  const wing = new THREE.Mesh(wingGeo, redMat);
  wing.position.set(0.15, 0.24, 0);
  group.add(wing);

  const fin = new THREE.Mesh(finGeo, redMat);
  fin.position.set(-0.96, 0.42, 0);
  fin.rotation.z = 0.18;
  group.add(fin);

  const stab = new THREE.Mesh(stabGeo, bodyMat);
  stab.position.set(-0.98, 0.16, 0);
  group.add(stab);

  const propGeo = getProp6Geometry();
  const props = [];
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, darkMat);
    strut.position.set(0.15, 0.0, side * 0.58);
    strut.rotation.x = side * 0.88;
    group.add(strut);

    const nac = new THREE.Mesh(nacGeo, bodyMat);
    nac.position.set(0.34, 0.21, side * 0.68);
    group.add(nac);

    const p = new THREE.Mesh(propGeo, darkMat);
    p.scale.setScalar(0.82);
    p.position.set(0.64, 0.21, side * 0.68);
    group.add(p);
    props.push(p);
  }

  // Fixed bush gear
  const wheelGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.045, 12);
  wheelGeo.rotateX(Math.PI / 2);
  geos.add(wheelGeo);
  for (const [gx, gz] of [
    [1.12, 0],
    [-0.05, -0.34],
    [-0.05, 0.34],
  ]) {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(gx, -0.26, gz);
    group.add(w);
  }

  addNavCluster(group, { wingSpan: 3.45, length: 2.5, tailH: 0.78 }, mats, geos);

  return {
    group,
    update(t, dt = 0.016) {
      props.forEach((p, idx) => {
        p.rotation.x += dt * 22 * (idx ? 1 : -1);
      });
    },
  };
}

// 5. Global 7500 / Gulfstream Executive VIP Business Jet (9N-VIP)
export function createExecutiveBizjet(mats, geos, textures) {
  const group = new THREE.Group();
  const liveryTex = createWindowStripTex({
    base: '#f7f4ec',
    stripe: '#111827',
    accent: '#c9a24d',
    windows: 7,
  });
  textures.push(liveryTex);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: liveryTex,
    roughness: 0.22,
    metalness: 0.14,
    clearcoat: 0.85,
  });
  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: '#111827',
    roughness: 0.18,
    metalness: 0.45,
    clearcoat: 0.85,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.25, metalness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.15, metalness: 0.92 });
  mats.push(bodyMat, obsidianMat, goldMat, chromeMat);

  const fuseGeo = new THREE.CapsuleGeometry(0.165, 2.25, 12, 22);
  fuseGeo.rotateZ(Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(0.165, 0.62, 20);
  noseGeo.rotateZ(-Math.PI / 2);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.38, 0);
  wingShape.lineTo(-0.38, 1.58);
  wingShape.lineTo(-0.62, 1.62);
  wingShape.lineTo(-0.42, 0);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.03, bevelEnabled: false });
  wingGeo.rotateX(Math.PI / 2);
  const wingletGeo = new THREE.BoxGeometry(0.22, 0.28, 0.025);
  const nacGeo = new THREE.CylinderGeometry(0.085, 0.072, 0.46, 16);
  nacGeo.rotateZ(Math.PI / 2);
  const finGeo = new THREE.BoxGeometry(0.46, 0.62, 0.032);
  const tStabGeo = new THREE.BoxGeometry(0.32, 0.026, 0.96);
  [fuseGeo, noseGeo, wingGeo, wingletGeo, nacGeo, finGeo, tStabGeo].forEach((g) => geos.add(g));

  group.add(new THREE.Mesh(fuseGeo, bodyMat));
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.set(1.42, -0.01, 0);
  group.add(nose);

  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, bodyMat);
    w.scale.set(1, 1, side);
    w.position.set(0.02, -0.09, 0);
    group.add(w);

    const wl = new THREE.Mesh(wingletGeo, goldMat);
    wl.position.set(-0.48, 0.04, side * 1.6);
    wl.rotation.x = -side * 0.24;
    group.add(wl);

    // Rear fuselage-mounted turbofans
    const nac = new THREE.Mesh(nacGeo, obsidianMat);
    nac.position.set(-0.78, 0.12, side * 0.27);
    group.add(nac);
  }

  const fin = new THREE.Mesh(finGeo, obsidianMat);
  fin.position.set(-1.14, 0.42, 0);
  fin.rotation.z = 0.34;
  group.add(fin);

  const stab = new THREE.Mesh(tStabGeo, goldMat);
  stab.position.set(-1.3, 0.72, 0);
  group.add(stab);

  // Landing gear
  const wheelGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.032, 12);
  wheelGeo.rotateX(Math.PI / 2);
  geos.add(wheelGeo);
  for (const [gx, gz] of [
    [1.06, 0],
    [-0.1, -0.24],
    [-0.1, 0.24],
  ]) {
    const w = new THREE.Mesh(wheelGeo, obsidianMat);
    w.position.set(gx, -0.22, gz);
    group.add(w);
  }

  addNavCluster(group, { wingSpan: 3.2, length: 3.1, tailH: 0.75 }, mats, geos);
  const fanGeo = getTurbofanGeometry();
  const fans = [-0.27, 0.27].map((z) => {
    const f = new THREE.Mesh(fanGeo, chromeMat);
    f.scale.setScalar(0.75);
    f.position.set(-0.56, 0.12, z);
    group.add(f);
    return f;
  });

  return {
    group,
    update(t, dt = 0.016) {
      fans.forEach((f, idx) => {
        f.rotation.x += dt * 9 * (idx ? 1 : -1);
      });
    },
  };
}

// 6. Supersonic Ogival-Delta Tribute Airliner with Animated Droop-Snoot Nose (G-SUVM)
export function createSupersonicDelta(mats, geos) {
  const group = new THREE.Group();
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    roughness: 0.2,
    metalness: 0.12,
    clearcoat: 0.9,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.28, metalness: 0.55 });
  const intakeMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.4, metalness: 0.75 });
  mats.push(pearlMat, stripeMat, intakeMat);

  const fuseGeo = new THREE.CylinderGeometry(0.135, 0.135, 3.6, 20);
  fuseGeo.rotateZ(Math.PI / 2);
  const tailConeGeo = new THREE.ConeGeometry(0.135, 0.95, 20);
  tailConeGeo.rotateZ(Math.PI / 2);
  tailConeGeo.translate(-2.27, 0.02, 0);

  // Ogival double-delta wing
  const deltaShape = new THREE.Shape();
  deltaShape.moveTo(1.05, 0);
  deltaShape.quadraticCurveTo(0.15, 0.42, -1.45, 1.48);
  deltaShape.lineTo(-1.72, 1.48);
  deltaShape.lineTo(-1.62, 0);
  deltaShape.closePath();
  const deltaGeo = new THREE.ExtrudeGeometry(deltaShape, { depth: 0.032, bevelEnabled: false });
  deltaGeo.rotateX(Math.PI / 2);

  const finShape = new THREE.Shape();
  finShape.moveTo(-0.85, 0);
  finShape.lineTo(-1.95, 0.78);
  finShape.lineTo(-2.25, 0.78);
  finShape.lineTo(-1.95, 0);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: false });
  finGeo.translate(0, 0, -0.015);

  const nacBoxGeo = new THREE.BoxGeometry(0.95, 0.11, 0.24);
  const cheatGeo = new THREE.BoxGeometry(3.4, 0.035, 0.275);
  [fuseGeo, tailConeGeo, deltaGeo, finGeo, nacBoxGeo, cheatGeo].forEach((g) => geos.add(g));

  group.add(new THREE.Mesh(fuseGeo, pearlMat));
  group.add(new THREE.Mesh(tailConeGeo, pearlMat));
  const cheat = new THREE.Mesh(cheatGeo, stripeMat);
  cheat.position.set(0, 0.03, 0);
  group.add(cheat);
  const fin = new THREE.Mesh(finGeo, pearlMat);
  fin.position.set(0, 0.11, 0);
  group.add(fin);

  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(deltaGeo, pearlMat);
    w.scale.set(1, 1, side);
    w.position.set(0, -0.06, 0);
    group.add(w);

    const nac = new THREE.Mesh(nacBoxGeo, intakeMat);
    nac.position.set(-1.05, -0.13, side * 0.62);
    group.add(nac);
  }

  // Animated Supersonic Droop-Nose Visor!
  const nosePivot = new THREE.Group();
  nosePivot.position.set(1.8, 0, 0);
  const needleGeo = new THREE.ConeGeometry(0.135, 1.05, 18);
  needleGeo.rotateZ(-Math.PI / 2);
  needleGeo.translate(0.52, 0, 0);
  geos.add(needleGeo);
  nosePivot.add(new THREE.Mesh(needleGeo, pearlMat));
  group.add(nosePivot);

  // Tall supersonic landing gear struts
  const strutGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8);
  const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12);
  wheelGeo.rotateX(Math.PI / 2);
  [strutGeo, wheelGeo].forEach((g) => geos.add(g));
  for (const [gx, gz] of [
    [1.15, 0],
    [-0.65, -0.35],
    [-0.65, 0.35],
  ]) {
    const s = new THREE.Mesh(strutGeo, intakeMat);
    s.position.set(gx, -0.24, gz);
    group.add(s);
    const w = new THREE.Mesh(wheelGeo, intakeMat);
    w.position.set(gx, -0.4, gz);
    group.add(w);
  }

  let drooped = true;
  let droopAngle = -0.22;

  return {
    group,
    toggleDroop() {
      drooped = !drooped;
      return drooped;
    },
    isDrooped: () => drooped,
    update(t, dt = 0.016) {
      const target = drooped ? -0.22 : 0;
      droopAngle += (target - droopAngle) * Math.min(1, dt * 4);
      nosePivot.rotation.z = droopAngle;
    },
  };
}

// 7. Airbus H145 Himalayan Search & Rescue Helicopter (9N-RESQ)
export function createRescueHelicopter(mats, geos) {
  const group = new THREE.Group();
  const redMat = new THREE.MeshPhysicalMaterial({ color: '#dc2626', roughness: 0.26, clearcoat: 0.7 });
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: '#f8fafc', roughness: 0.28, clearcoat: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f293a', roughness: 0.1, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.65 });
  const blurMat = new THREE.MeshBasicMaterial({
    color: '#e2e8f0',
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.push(redMat, whiteMat, glassMat, darkMat, blurMat);

  const cabinGeo = new THREE.SphereGeometry(0.45, 18, 14);
  cabinGeo.scale(1.65, 0.92, 0.92);
  const canopyGeo = new THREE.SphereGeometry(0.42, 16, 12);
  canopyGeo.scale(1.2, 0.78, 0.85);
  const boomGeo = new THREE.CylinderGeometry(0.07, 0.13, 1.55, 12);
  boomGeo.rotateZ(Math.PI / 2);
  const fenestronGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16);
  fenestronGeo.rotateX(Math.PI / 2);
  const mastGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.28, 10);
  const bladeGeo = new THREE.BoxGeometry(2.85, 0.015, 0.09);
  const blurGeo = new THREE.CircleGeometry(1.42, 28);
  blurGeo.rotateX(-Math.PI / 2);
  const skidGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.45, 8);
  skidGeo.rotateZ(Math.PI / 2);
  [cabinGeo, canopyGeo, boomGeo, fenestronGeo, mastGeo, bladeGeo, blurGeo, skidGeo].forEach((g) => geos.add(g));

  const cabin = new THREE.Mesh(cabinGeo, redMat);
  cabin.position.set(0.15, 0.48, 0);
  group.add(cabin);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.86), whiteMat);
  geos.add(stripe.geometry);
  stripe.position.set(0.1, 0.48, 0);
  group.add(stripe);

  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0.45, 0.56, 0);
  group.add(canopy);

  const boom = new THREE.Mesh(boomGeo, redMat);
  boom.position.set(-0.92, 0.58, 0);
  group.add(boom);

  const fen = new THREE.Mesh(fenestronGeo, whiteMat);
  fen.position.set(-1.68, 0.68, 0);
  group.add(fen);

  const mast = new THREE.Mesh(mastGeo, darkMat);
  mast.position.set(0.08, 0.96, 0);
  group.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0.08, 1.09, 0);
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(bladeGeo, darkMat);
    b.rotation.y = (i / 5) * Math.PI;
    mainRotor.add(b);
  }
  const disc = new THREE.Mesh(blurGeo, blurMat);
  disc.position.y = 0.01;
  mainRotor.add(disc);
  group.add(mainRotor);

  for (const side of [-1, 1]) {
    const skid = new THREE.Mesh(skidGeo, darkMat);
    skid.position.set(0.15, 0.05, side * 0.38);
    group.add(skid);
  }

  return {
    group,
    update(t) {
      mainRotor.rotation.y = t * 24;
    },
  };
}

// 8. Autonomous 8-Rotor 4D eVTOL Air-Taxi (EV-4D01)
export function createEvtolAirTaxi(mats, geos) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: '#eef5f9',
    roughness: 0.22,
    metalness: 0.22,
    clearcoat: 0.8,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#102a3a',
    roughness: 0.1,
    metalness: 0.85,
    emissive: '#38bdf8',
    emissiveIntensity: 0.28,
  });
  const carbonMat = new THREE.MeshStandardMaterial({ color: '#1e2630', roughness: 0.42, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#38f2d0' });
  mats.push(bodyMat, canopyMat, carbonMat, glowMat);

  const podGeo = new THREE.SphereGeometry(0.65, 18, 14);
  podGeo.scale(2.45, 0.72, 0.95);
  const wingGeo = new THREE.BoxGeometry(0.55, 0.06, 4.4);
  const boomGeo = new THREE.BoxGeometry(2.6, 0.07, 0.1);
  const rotorGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.022, 18);
  const skidGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8);
  skidGeo.rotateZ(Math.PI / 2);
  [podGeo, wingGeo, boomGeo, rotorGeo, skidGeo].forEach((g) => geos.add(g));

  const fuselage = new THREE.Mesh(podGeo, bodyMat);
  fuselage.position.y = 0.45;
  group.add(fuselage);

  const canopy = new THREE.Mesh(podGeo, canopyMat);
  canopy.scale.set(0.68, 0.65, 0.78);
  canopy.position.set(0.28, 0.62, 0);
  group.add(canopy);

  const mainWing = new THREE.Mesh(wingGeo, bodyMat);
  mainWing.position.set(-0.1, 0.68, 0);
  group.add(mainWing);

  const rotors = [];
  for (const side of [-1, 1]) {
    for (const zOff of [1.15, 2.1]) {
      const boom = new THREE.Mesh(boomGeo, carbonMat);
      boom.position.set(0, 0.68, side * zOff);
      group.add(boom);
      for (const xOff of [-1.15, 1.15]) {
        const rMesh = new THREE.Mesh(rotorGeo, glowMat);
        rMesh.position.set(xOff, 0.76, side * zOff);
        group.add(rMesh);
        rotors.push(rMesh);
      }
    }
    const skid = new THREE.Mesh(skidGeo, carbonMat);
    skid.position.set(0, 0.06, side * 0.55);
    group.add(skid);
  }

  return {
    group,
    update(t) {
      rotors.forEach((r, i) => {
        r.rotation.y = t * (i % 2 ? 24 : -24);
      });
    },
  };
}
