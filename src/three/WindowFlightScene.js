import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAirliner } from './airliner';
import { createAdaptiveDpr, optimalDpr } from '../lib/perf';
import { WINDOW_VIEWS } from '../data/windowViews';

export function createWindowFlightScene(canvas, { onViewChange, onTravelFrame } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const adaptiveDpr = createAdaptiveDpr(renderer, { min: 0.85, max: optimalDpr(1.65, 1.35, 1.05) });
  let canvasW = 0;
  let canvasH = 0;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.015, 250);
  // Same SUV-1478 ('shuvam') aircraft that flies across the page!
  const plane = createAirliner({ variant: 'shuvam' });
  plane.group.scale.setScalar(18);
  scene.add(plane.group);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.025).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.68;

  scene.add(new THREE.HemisphereLight('#eff5fa', '#49483e', 1.85));
  const sun = new THREE.DirectionalLight('#fff1da', 2.35);
  sun.position.set(-3, 12, 8);
  scene.add(sun);

  const cabin = new THREE.Group();
  scene.add(cabin);
  const resources = new Set();
  const materials = new Set();
  const textures = new Set();

  function textile() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#aaa';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      for (let x = 0; x < 256; x += 2) {
        const v = 115 + ((x * 17 + y * 31) % 53);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 1, 2);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 6);
    textures.add(t);
    return t;
  }

  const weave = textile();
  const mat = (color, roughness = 0.65, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.add(m);
    return m;
  };
  const pearl = mat('#dad9d2', 0.46);
  const fabric = mat('#324e4b', 0.9);
  const soft = mat('#617b71', 0.85);
  const shell = mat('#caccc7', 0.4);
  const metal = mat('#929991', 0.28, 0.78);
  const brass = mat('#c8a962', 0.3, 0.72);
  const floor = mat('#2a3335', 0.96);
  const dark = mat('#1a2225', 0.58);
  fabric.map = soft.map = weave;
  fabric.bumpMap = soft.bumpMap = weave;
  fabric.bumpScale = soft.bumpScale = 0.018;
  floor.bumpMap = weave;
  floor.bumpScale = 0.012;

  const add = (geo, material, x, y, z, parent = cabin) => {
    resources.add(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const boxCache = new Map();
  const box = (w, h, d, m, x, y, z, r = 0.04, parent = cabin) => {
    const key = [w, h, d, r].join('|');
    let geo = boxCache.get(key);
    if (!geo) {
      geo = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 3, h / 3, d / 3));
      boxCache.set(key, geo);
    }
    return add(geo, m, x, y, z, parent);
  };

  box(20, 0.06, 5.7, floor, 0, -0.05, 0);
  box(20, 0.035, 1.15, dark, 0, -0.009, 0);

  // Real textured first-class seating imported from the GPL FlightGear model.
  const interiorReady = new GLTFLoader().loadAsync('/models/cabin-first-class.glb').then(({ scene: interior }) => {
    if (disposed) {
      interior.traverse((o) => {
        o.geometry?.dispose();
        if (o.isMesh) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
      return;
    }
    interior.traverse((o) => {
      if (!o.isMesh) return;
      resources.add(o.geometry);
      materials.add(o.material);
      if (o.material.map) {
        o.material.map.colorSpace = THREE.SRGBColorSpace;
        o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        textures.add(o.material.map);
      }
      o.material.roughness = 0.68;
    });
    cabin.add(interior);
  });

  function hole(cx, cy, rx, ry) {
    const p = new THREE.Path();
    p.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, true);
    return p;
  }

  const N = WINDOW_VIEWS.length;
  const windowXs = Array.from({ length: 20 }, (_, i) => -7.72 + i * 0.83);
  const START_ROW = 7;
  const targetXs = Array.from({ length: N }, (_, idx) => windowXs[START_ROW + idx]);

  for (const side of [-1, 1]) {
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-9, 0);
    wallShape.lineTo(10, 0);
    wallShape.lineTo(10, 2.25);
    wallShape.lineTo(-9, 2.25);
    wallShape.closePath();

    for (let idx = 0; idx < windowXs.length; idx++) {
      const x = windowXs[idx];
      wallShape.holes.push(hole(x, 1.35, 0.19, 0.295));
      const ring = new THREE.Shape();
      ring.absellipse(0, 0, 0.25, 0.36, 0, Math.PI * 2, false);
      ring.holes.push(hole(0, 0, 0.19, 0.295));
      const surround = add(
        new THREE.ExtrudeGeometry(ring, {
          depth: 0.072,
          bevelEnabled: true,
          bevelSegments: 5,
          bevelSize: 0.028,
          bevelThickness: 0.026,
          curveSegments: 44,
        }),
        pearl,
        x,
        1.35,
        side * 2.7,
      );
      if (side < 0) surround.rotation.y = Math.PI;
      // Armrest sill & electrochromic shade switch + golden trim accent
      box(0.42, 0.026, 0.14, shell, x, 0.96, side * 2.63, 0.012);
      box(0.16, 0.028, 0.018, brass, x, 1.72, side * 2.68, 0.008);
    }

    const wall = add(new THREE.ShapeGeometry(wallShape, 40), pearl, 0, 0, side * 2.77);
    wall.material.side = THREE.DoubleSide;
    box(20, 0.18, 0.53, pearl, 0, 2.2, side * 2.15, 0.085);
    box(20, 0.045, 0.13, shell, 0, 2.12, side * 1.88, 0.02);
    for (let row = 0; row < 20; row++) {
      const x = -8 + row * 0.83;
      const bin = box(0.81, 0.42, 0.76, shell, x, 2.37, side * 1.92, 0.12);
      bin.rotation.x = -side * 0.21;
      box(0.22, 0.025, 0.045, metal, x, 2.17, side * 1.64, 0.01);
    }
  }

  box(20, 0.06, 3.8, pearl, 0, 2.67, 0, 0.025);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const z = side * (1.8 + t * 0.92);
      const y = 2.67 - 0.5 * t * t;
      const strip = box(20, 0.06, 0.15, pearl, 0, y, z, 0.015);
      strip.rotation.x = side * t * 0.7;
    }
  }
  pearl.side = THREE.DoubleSide;

  const light = mat('#f8efdc', 0.35);
  light.emissive.set('#ffecc4');
  light.emissiveIntensity = 1.35;
  for (const z of [-1.55, 1.55]) box(20, 0.035, 0.035, light, 0, 2.23, z, 0.014);

  // Illuminated Seat Placards (25A .. 30A) above the 6 active windows
  const placardGroup = new THREE.Group();
  scene.add(placardGroup);
  WINDOW_VIEWS.forEach((v, idx) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = '#142d27';
    g.fillRect(0, 0, 256, 80);
    g.strokeStyle = '#d9b86c';
    g.lineWidth = 4;
    g.strokeRect(4, 4, 248, 72);
    g.fillStyle = '#f8e6b5';
    g.font = '700 34px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`SEAT ${v.seat}`, 128, 42);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.add(tex);
    const pMat = new THREE.MeshBasicMaterial({ map: tex });
    materials.add(pMat);
    const pGeo = new THREE.PlaneGeometry(0.28, 0.088);
    resources.add(pGeo);
    const badge = new THREE.Mesh(pGeo, pMat);
    badge.position.set(targetXs[idx], 1.82, 2.66);
    badge.rotation.y = Math.PI;
    placardGroup.add(badge);
  });

  // Subtle window glass specular panes
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#e8f6ff',
    transparent: true,
    opacity: 0.11,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1,
    side: THREE.DoubleSide,
  });
  materials.add(glassMat);

  // Batch static cabin meshes by material
  cabin.updateMatrixWorld(true);
  const batches = new Map();
  cabin.traverse((o) => {
    if (!o.isMesh) return;
    let batch = batches.get(o.material);
    if (!batch) {
      batch = [];
      batches.set(o.material, batch);
    }
    batch.push((o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld));
  });
  cabin.clear();
  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    resources.add(merged);
    cabin.add(new THREE.Mesh(merged, material));
  }

  // Add subtle specular glass inside each target oval window
  const glassGeo = new THREE.PlaneGeometry(0.4, 0.62);
  resources.add(glassGeo);
  targetXs.forEach((x) => {
    const gp = new THREE.Mesh(glassGeo, glassMat);
    gp.position.set(x, 1.35, 2.74);
    cabin.add(gp);
  });

  const loader = new THREE.TextureLoader();
  const viewTextures = [];
  const windowPanelsGroup = new THREE.Group();
  scene.add(windowPanelsGroup);

  const ready = Promise.all([
    plane.ready,
    interiorReady,
    ...WINDOW_VIEWS.map(async (view, i) => {
      const texture = await loader.loadAsync(view.src);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      viewTextures[i] = texture;
      if (disposed) {
        texture.dispose();
        return texture;
      }
      textures.add(texture);
      return texture;
    }),
  ]);

  ready
    .then(() => {
      if (disposed) return;
      for (const side of [-1, 1]) {
        windowXs.forEach((x, i) => {
          const j = (((i - START_ROW) % N) + N) % N;
          const material = new THREE.MeshBasicMaterial({ map: viewTextures[j], side: THREE.DoubleSide });
          materials.add(material);
          const pGeo = new THREE.PlaneGeometry(0.82, 1.24);
          resources.add(pGeo);
          const panel = new THREE.Mesh(pGeo, material);
          panel.position.set(x, 1.35, side * 2.91);
          if (side < 0) panel.rotation.y = Math.PI;
          windowPanelsGroup.add(panel);
        });
      }
      render();
    })
    .catch(() => {});

  const clamp = THREE.MathUtils.clamp;
  const smooth = (t) => {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  };
  const quintic = (t) => {
    const c = clamp(t, 0, 1);
    return c * c * c * (c * (c * 6 - 15) + 10);
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * smooth(t));

  let progress = 0;
  let selected = 0;
  let travel = null;
  let time = 0;
  let last = 0;
  let raf = 0;
  let disposed = false;
  let active = false;

  function interiorPose(q, x) {
    const stages = [
      { at: 0.46, p: [x + 2.4, 1.55, 0.0], look: [x - 1.8, 1.1, 1.7] },
      { at: 0.64, p: [x + 1.3, 1.45, 0.45], look: [x, 1.35, 2.87] },
      { at: 0.83, p: [x, 1.35, 2.08], look: [x, 1.35, 3.0] },
      { at: 1.0, p: [x, 1.35, 2.54], look: [x, 1.35, 3.1] },
    ];
    let i = 0;
    while (i < stages.length - 2 && q > stages[i + 1].at) i++;
    const a = stages[i];
    const b = stages[i + 1];
    const t = clamp((q - a.at) / (b.at - a.at), 0, 1);
    return { p: mix(a.p, b.p, t), look: mix(a.look, b.look, t) };
  }

  function render() {
    if (disposed) return;
    const inside = progress >= 0.46;
    plane.group.visible = !inside;
    cabin.visible = inside;
    placardGroup.visible = inside;
    windowPanelsGroup.visible = inside;

    let pos;
    let look;
    let roll = 0;
    let withdrawAmount = 0;

    if (!inside) {
      // Phase A (progress 0.00 -> 0.22): The scrolling SUV-1478 plane flies in,
      // banks gracefully out of its dive, decelerates, and holds steady cruise!
      const arrive = quintic(progress / 0.22);
      const glideLeft = 1 - arrive;
      const idleBob = arrive * Math.sin(time * 0.9) * 0.12;
      plane.group.position.set(-15.5 * glideLeft, 3.4 * glideLeft + idleBob, -8.5 * glideLeft);
      plane.group.rotation.set(
        -0.28 * glideLeft + arrive * Math.sin(time * 0.7) * 0.015,
        0.22 * glideLeft,
        0.06 * glideLeft,
      );

      // Phase B (progress 0.20 -> 0.46): Once SUV-1478 has stopped steady in
      // formation, our 3D camera zooms right into Seat 25A's oval cabin window!
      const zoomT = clamp((progress - 0.2) / 0.26, 0, 1);
      pos = mix([32, 9.2, 26], [targetXs[selected], 1.35, 3.18], zoomT);
      look = mix([-2.5 * glideLeft, 0.8 * glideLeft, 0], [targetXs[selected], 1.35, 2.7], zoomT);
      roll = -0.04 * glideLeft;
    } else {
      plane.group.position.set(0, 0, 0);
      plane.group.rotation.set(0, 0, 0);
      const pose = interiorPose(progress, targetXs[selected]);
      pos = pose.p;
      look = pose.look;
    }

    // 3-Stage 3D Window-to-Window Transition:
    // Stage 1 (0.00..0.28): Zoom out backward from current oval window into the First Class cabin aisle
    // Stage 2 (0.14..0.86): Glide smoothly along the cabin wall past oval windows & leather suites
    // Stage 3 (0.72..1.00): Zoom right into the next oval cabin window frame
    if (travel && progress > 0.72) {
      const rawT = clamp((time - travel.start) / travel.duration, 0, 1);
      const pullOut = quintic(rawT / 0.28);
      const diveIn = quintic((rawT - 0.72) / 0.28);
      const withdraw = pullOut * (1 - diveIn); // 0 in window -> 1 in cabin aisle -> 0 in new window
      withdrawAmount = withdraw;

      const glide = quintic((rawT - 0.12) / 0.76);
      const x = travel.from + (travel.to - travel.from) * glide;
      const dir = Math.sign(travel.to - travel.from) || 1;

      // Pull back from z=2.54 (against window glass) to z=0.68 (first-class cabin aisle)
      const camZ = 2.54 - 1.86 * withdraw;
      const camY = 1.35 + 0.16 * withdraw;
      const camX = x - dir * 0.28 * Math.sin(Math.PI * glide) * withdraw;

      // Look slightly ahead down the row of windows while gliding, then straight out the destination window
      const lookX = x + dir * 0.52 * withdraw * (1 - diveIn);
      const lookY = 1.35 - 0.04 * withdraw;
      const lookZ = 3.1 - 0.42 * withdraw;

      pos = [camX, camY, camZ];
      look = [lookX, lookY, lookZ];
      roll = -dir * 0.028 * Math.sin(Math.PI * rawT);

      const shownIndex = rawT > 0.5 ? travel.index : travel.fromIndex;
      onTravelFrame?.(withdraw, shownIndex, rawT);

      if (rawT >= 1) {
        selected = travel.index;
        travel = null;
        onTravelFrame?.(0, selected, 1);
        onViewChange?.(selected, false);
      }
    } else if (inside) {
      onTravelFrame?.(0, selected, 1);
    }

    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.position.set(...pos);
    camera.lookAt(...look);
    camera.fov = !inside ? 44 : 47 + withdrawAmount * 7;
    camera.updateProjectionMatrix();

    plane.update(time, { night: 0 });
    viewTextures.forEach((texture, i) => {
      if (!texture) return;
      texture.repeat.set(0.56, 0.92);
      texture.offset.set(0.22 + Math.sin(time * 0.016 + i) * 0.032, 0.04 + Math.sin(time * 0.011 + i) * 0.008);
    });
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;
    render();
    adaptiveDpr.sample(dt, canvasW, canvasH);
  }

  return {
    ready,
    setProgress(p) {
      progress = clamp(p, 0, 1);
      if (progress < 0.72 && travel) {
        selected = travel.index;
        travel = null;
        onTravelFrame?.(0, selected, 1);
        onViewChange?.(selected, false);
      }
      render();
    },
    selectView(index) {
      if (index < 0 || index >= N) return;
      selected = index;
      travel = null;
      onTravelFrame?.(0, selected, 1);
      render();
    },
    setView(index) {
      if (index < 0 || index >= N) return;
      if (index === selected && !travel) return;
      const currentX = travel
        ? travel.from + (travel.to - travel.from) * quintic((time - travel.start) / travel.duration)
        : targetXs[selected];
      const currentIdx = travel ? travel.index : selected;
      const jump = Math.max(1, Math.abs(index - currentIdx));
      const duration = Math.min(3.35, 2.35 + (jump - 1) * 0.18);
      travel = {
        from: currentX,
        to: targetXs[index],
        fromIndex: selected,
        index,
        start: time,
        duration,
      };
      onViewChange?.(index, true);
      if (!active || progress <= 0.72) {
        selected = index;
        travel = null;
        onTravelFrame?.(0, selected, 1);
        render();
        onViewChange?.(index, false);
      }
    },
    setActive(value) {
      active = value;
      if (value && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (!value) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    resize(w, h) {
      if (w <= 0 || h <= 0) return;
      canvasW = w;
      canvasH = h;
      adaptiveDpr.refreshMax(optimalDpr(1.65, 1.35, 1.05));
      camera.aspect = w / h;
      renderer.setSize(w, h, false);
      render();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      resources.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      plane.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
