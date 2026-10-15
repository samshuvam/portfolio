import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createAirliner as createRig } from './airlinerRig';

// The same licensed A350 geometry (amvlab, CC BY 4.0, Suvmith Air livery) is
// used by the intro, the page aircraft, the hangar and the airport. Its native
// transform is baked into the geometry once so that every flight scene keeps
// the shared +X nose / +Y up convention, 4 units nose to tail.
//
// Paint: the source ships one baked livery texture with no metal. It is drawn
// with a physical material and a thin clear coat, so a scene that gives it an
// environment (see createSkyEnvironment below) gets the soft sky reflections
// and sharp sun glints of real aircraft paint instead of a flat white shape.

let templatePromise;
export function preloadAirliner() {
  if (!templatePromise) {
    templatePromise = new GLTFLoader()
      .loadAsync('/models/a350.glb?livery=pearl-nose-r6')
      .then(({ scene }) => {
        scene.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(scene);
        const centre = bounds.getCenter(new THREE.Vector3());
        // Centre on the fuselage, not halfway between the fin and nacelles.
        // The source's zero Z plane is the fuselage centreline.
        centre.y = scene.children[0].position.y;
        const size = bounds.getSize(new THREE.Vector3());
        const scale = 4 / size.x;
        const normalise = new THREE.Matrix4()
          .makeScale(scale, scale, scale)
          .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
        const template = new THREE.Group();
        scene.traverse((object) => {
          if (!object.isMesh) return;
          const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld).applyMatrix4(normalise);
          const source = object.material;
          const map = source.map;
          if (map) {
            map.colorSpace = THREE.SRGBColorSpace;
            map.anisotropy = 8;
          }
          const material = new THREE.MeshPhysicalMaterial({
            name: 'suvmith-air-paint',
            map,
            color: 0xffffff,
            metalness: 0,
            roughness: 0.42,
            clearcoat: 0.6,
            clearcoatRoughness: 0.2,
            specularIntensity: 0.6,
            side: THREE.DoubleSide,
          });
          source.dispose();
          const mesh = new THREE.Mesh(geometry, material);
          mesh.castShadow = mesh.receiveShadow = true;
          template.add(mesh);
        });
        template.name = 'A350 / Suvmith Air / Intelligence inside';
        return template;
      })
      .catch((error) => {
        templatePromise = undefined;
        throw error;
      });
  }
  return templatePromise;
}

export function createAirliner(options = {}) {
  const rig = createRig(options);
  let disposed = false;
  let aircraft;
  const disposeRig = rig.dispose;
  const ready = preloadAirliner().then((template) => {
    if (disposed) return;
    aircraft = template.clone();
    aircraft.traverse((object) => {
      if (!object.isMesh) return;
      object.material = object.material.clone();
      if (options.variant === 'kalyani') object.material.color.set('#e2dbea');
    });
    rig.group.add(aircraft);
  });
  // Scenes can await ready; rendering is still safe while the small GLB loads.
  ready.catch((error) => console.error('A350 model could not load', error));
  return {
    ...rig,
    ready,
    setAccent() {},
    // Scale the sky reflections of this aircraft's paint (1 by default).
    setEnvIntensity(value) {
      aircraft?.traverse((object) => {
        if (object.isMesh) object.material.envMapIntensity = value;
      });
    },
    dispose() {
      disposed = true;
      if (aircraft) {
        rig.group.remove(aircraft);
        aircraft.traverse((object) => object.material?.dispose());
      }
      disposeRig();
    },
  };
}

// ---------------------------------------------------------------------------
// A small image-based-lighting environment painted from sky colours: a zenith
// to horizon gradient, a darker ground, and the sun as a bright disc in its
// real direction. Prefiltered with PMREM, it gives the paint believable
// reflections and the belly its darker ground bounce. Cheap enough to update
// every few minutes as the real sun moves.
//
//   const env = createSkyEnvironment(renderer);
//   env.update({ top, horizon, ground, sunDir, sunColor, sun });
//   scene.environment = env.texture;   // texture changes after each update
//   env.dispose();

const ENV_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ENV_FRAG = /* glsl */ `
uniform vec3 uTop, uHorizon, uGround, uSunDir, uSunColor;
uniform float uSun;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 sky = mix(uHorizon, uTop, pow(smoothstep(0.0, 1.0, h), 0.55));
  vec3 ground = mix(uHorizon * 0.55, uGround, smoothstep(0.0, -0.35, h));
  vec3 col = h >= 0.0 ? sky : ground;
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * uSun * (pow(s, 600.0) * 60.0 + pow(s, 24.0) * 1.2 + pow(s, 4.0) * 0.18);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createSkyEnvironment(renderer, { size = 128 } = {}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const uniforms = {
    uTop: { value: new THREE.Color('#5f8fd0') },
    uHorizon: { value: new THREE.Color('#d6e6f2') },
    uGround: { value: new THREE.Color('#3d4636') },
    uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4) },
    uSunColor: { value: new THREE.Color('#fff4e0') },
    uSun: { value: 1 },
  };
  const geometry = new THREE.SphereGeometry(10, 48, 24);
  const material = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms, vertexShader: ENV_VERT, fragmentShader: ENV_FRAG, depthWrite: false });
  envScene.add(new THREE.Mesh(geometry, material));
  let target = null;
  const api = {
    texture: null,
    update({ top, horizon, ground, sunDir, sunColor, sun = 1 } = {}) {
      if (top) uniforms.uTop.value.copy(top);
      if (horizon) uniforms.uHorizon.value.copy(horizon);
      if (ground) uniforms.uGround.value.copy(ground);
      if (sunDir) uniforms.uSunDir.value.copy(sunDir);
      if (sunColor) uniforms.uSunColor.value.copy(sunColor);
      uniforms.uSun.value = sun;
      const next = pmrem.fromScene(envScene, 0, 0.1, 100, { size });
      target?.dispose();
      target = next;
      api.texture = next.texture;
      return api.texture;
    },
    dispose() {
      target?.dispose();
      target = null;
      geometry.dispose();
      material.dispose();
      pmrem.dispose();
    },
  };
  api.update();
  return api;
}

// Sky colours as returned by components/hero/sky.js skyColors() are sRGB
// arrays (0..255); this turns one into a linear THREE.Color.
export const skyColor = (rgb, target = new THREE.Color()) => target.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);

export default createAirliner;
