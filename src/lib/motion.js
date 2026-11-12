import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, Draggable, InertiaPlugin, ScrambleTextPlugin, ScrollToPlugin);
gsap.defaults({ ease: 'power3.out', duration: 0.8 });

export { gsap, ScrollTrigger, SplitText, Draggable };

const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
export const reducedMotion = () => !!mq?.matches;

let lenis = null;
export const getLenis = () => lenis;

// Scroll velocity in px/s, shared with the plane, turbulence egg, and MDX 3D card shaders.
export const scrollState = {
  velocity: 0,
  progress: 0,
  direction: 1,
  intensity: 0,
  signedIntensity: 0,
};

// MDX signature easing curve: luxurious deceleration tail (cubic-bezier(0.6, 0.08, 0.02, 0.99))
export const mdxEase = (t) => 1 - Math.pow(1 - t, 4.2);

const velocityListeners = new Set();
export function onScrollVelocity(fn) {
  velocityListeners.add(fn);
  return () => velocityListeners.delete(fn);
}

export function startSmoothScroll() {
  if (lenis) return lenis;
  if (reducedMotion()) return null;
  lenis = new Lenis({ lerp: 0.088, smoothWheel: true, wheelMultiplier: 0.96, touchMultiplier: 1.45 });
  if (document.documentElement.classList.contains('scroll-locked')) lenis.stop();
  lenis.on('scroll', (e) => {
    scrollState.velocity = e.velocity * 60;
    scrollState.progress = e.progress;
    scrollState.direction = e.direction || scrollState.direction;
    ScrollTrigger.update();
  });
  let wasMoving = false;
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
    // Smoothly damp scroll intensity (MDX-style 0.085 lerp factor) without touching :root styles
    const rawVel = lenis.velocity || 0;
    const targetUnsigned = Math.min(Math.abs(rawVel) * 0.22, 1.35);
    const targetSigned = Math.max(-1.35, Math.min(1.35, rawVel * 0.22));
    scrollState.intensity += (targetUnsigned - scrollState.intensity) * 0.085;
    scrollState.signedIntensity += (targetSigned - scrollState.signedIntensity) * 0.085;
    if (Math.abs(scrollState.intensity) < 0.001) scrollState.intensity = 0;
    if (Math.abs(scrollState.signedIntensity) < 0.001) scrollState.signedIntensity = 0;

    const isMoving = scrollState.intensity > 0 || Math.abs(rawVel) > 0.001;
    if (isMoving || wasMoving) {
      wasMoving = isMoving;
      velocityListeners.forEach((fn) => fn(scrollState, time));
    }
  });
  gsap.ticker.lagSmoothing(0);
  if (import.meta.env.DEV) window.__lenis = lenis;
  return lenis;
}

// Something that must happen before a jump lands (lazy sections mounting
// above the target). Returns a promise, or null when nothing is pending.
let scrollPrep = null;
export const setScrollPrep = (fn) => {
  scrollPrep = fn;
};

const resolveTarget = (target) => (typeof target === 'string' ? document.querySelector(target) : target);

function jump(el, opts) {
  const offset = opts.offset ?? -80;
  const instant = opts.duration === 0 || reducedMotion();
  if (lenis) {
    lenis.scrollTo(el, { offset, immediate: instant, duration: opts.duration ?? 1.4, easing: (t) => 1 - Math.pow(1 - t, 4) });
  } else {
    window.scrollTo({ top: Math.max(0, window.scrollY + el.getBoundingClientRect().top + offset), behavior: instant ? 'auto' : 'smooth' });
  }
}

export function scrollToTarget(target, opts = {}) {
  const el = resolveTarget(target);
  if (!el) return;
  const pending = scrollPrep?.();
  if (!pending) {
    jump(el, opts);
    return;
  }
  // Placeholders get replaced by the real sections: find the target again.
  const id = el.id;
  pending.then(() => {
    const next = (typeof target === 'string' && resolveTarget(target)) || (el.isConnected ? el : id && document.getElementById(id));
    if (next) jump(next, opts);
  });
}

const scrollLocks = new Set();
export function lockScroll(locked, owner = 'default') {
  if (locked) scrollLocks.add(owner);
  else scrollLocks.delete(owner);
  const isLocked = scrollLocks.size > 0;
  if (lenis) isLocked ? lenis.stop() : lenis.start();
  document.documentElement.classList.toggle('scroll-locked', isLocked);
}
