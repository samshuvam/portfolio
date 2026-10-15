import { gsap } from '../../lib/motion';
import { localDigits } from '../../i18n';

// Counts a short numeric value up from zero ("+203%", "8.61", "500+",
// "3.4x"). Words and long values ("IEEE ICAII 2026") are left alone.
// The element keeps its final text until the count starts, so it is always
// readable even if the animation never runs. Give the element a React key
// that changes with the value and language: this writes textContent.
const NUMERIC = /^([+<>~]?\s?)(\d{1,4}(?:\.\d{1,3})?)(\s?(?:%|\+|x|ms|s|k|K|M)?)$/;

export function countable(value) {
  const m = String(value).trim().match(NUMERIC);
  if (!m) return null;
  return { pre: m[1], num: parseFloat(m[2]), dec: (m[2].split('.')[1] || '').length, post: m[3] };
}

export function countUp(el, value, lang, { duration = 1.1, delay = 0 } = {}) {
  const c = countable(value);
  if (!el || !c) return null;
  const state = { v: 0 };
  const write = () => {
    el.textContent = localDigits(`${c.pre}${state.v.toFixed(c.dec)}${c.post}`, lang);
  };
  return gsap.to(state, {
    v: c.num,
    duration,
    delay,
    ease: 'power2.out',
    onStart: write,
    onUpdate: write,
    onComplete: () => {
      el.textContent = localDigits(value, lang);
    },
  });
}
