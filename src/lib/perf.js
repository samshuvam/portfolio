// Lightweight hardware tier detection and real-time adaptive DPR governor.
// Keeps WebGL scenes and particle stages at a silky 60fps across phones,
// ultrabooks with high-DPI Retina/4K panels, and desktop GPUs.

const isBrowser = typeof window !== 'undefined';

export function detectPerfTier() {
  if (!isBrowser) return 'balanced';
  const nav = window.navigator || {};
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const small = window.innerWidth < 768;

  if (small || coarse) {
    return mem >= 6 && cores >= 6 ? 'balanced' : 'lite';
  }
  if (mem <= 4 || cores <= 4) return 'lite';
  if (mem >= 8 && cores >= 8) return 'high';
  return 'balanced';
}

export const PERF_TIER = detectPerfTier();

export function optimalDpr(maxHigh = 1.75, maxBalanced = 1.4, maxLite = 1.1) {
  if (!isBrowser) return 1;
  const raw = window.devicePixelRatio || 1;
  const tier = detectPerfTier();
  const cap = tier === 'high' ? maxHigh : tier === 'balanced' ? maxBalanced : maxLite;
  return Math.min(raw, cap);
}

/**
 * Monitors rolling frame deltas inside a WebGL animation loop and smoothly
 * steps pixelRatio down if the user's GPU drops below ~48fps, or restores it
 * when headroom returns. Prevents Retina/4K fill-rate lag on laptops & phones.
 */
export function createAdaptiveDpr(renderer, { min = 0.85, max = optimalDpr() } = {}) {
  let current = max;
  let emaDt = 1 / 60;
  let slowFrames = 0;
  let fastFrames = 0;
  let cooldown = 0;

  renderer.setPixelRatio(current);

  return {
    get dpr() {
      return current;
    },
    refreshMax(nextMax = optimalDpr()) {
      max = nextMax;
      current = Math.min(current, max);
      renderer.setPixelRatio(current);
    },
    sample(dt, w, h) {
      if (dt <= 0 || dt > 0.25) return;
      emaDt += (dt - emaDt) * 0.12;
      if (cooldown > 0) {
        cooldown -= 1;
        return;
      }
      if (emaDt > 0.022 && current > min + 0.04) {
        slowFrames += 1;
        fastFrames = 0;
        if (slowFrames >= 28) {
          current = Math.max(min, +(current - 0.2).toFixed(2));
          renderer.setPixelRatio(current);
          if (w > 0 && h > 0) renderer.setSize(w, h, false);
          slowFrames = 0;
          cooldown = 45;
        }
      } else if (emaDt < 0.0145 && current < max - 0.04) {
        fastFrames += 1;
        slowFrames = 0;
        if (fastFrames >= 120) {
          current = Math.min(max, +(current + 0.15).toFixed(2));
          renderer.setPixelRatio(current);
          if (w > 0 && h > 0) renderer.setSize(w, h, false);
          fastFrames = 0;
          cooldown = 90;
        }
      } else {
        slowFrames = Math.max(0, slowFrames - 1);
        fastFrames = Math.max(0, fastFrames - 1);
      }
    },
  };
}
