import { reducedMotion } from '../../../lib/motion';
import './juice.css';

// Game feel for the DOM parts of the arcade games: a screen shake, a burst
// of particles and a floating score, all with the Web Animations API so
// nothing needs cleaning up by hand. Each one does nothing under reduced
// motion (the game still tells you what happened in words).

export function shake(el, strength = 6, duration = 320) {
  if (!el || reducedMotion() || !el.animate) return;
  const s = strength;
  el.animate(
    [
      { transform: 'translate(0, 0)' },
      { transform: `translate(${-s}px, ${s * 0.4}px)` },
      { transform: `translate(${s * 0.8}px, ${-s * 0.5}px)` },
      { transform: `translate(${-s * 0.5}px, ${-s * 0.3}px)` },
      { transform: `translate(${s * 0.3}px, ${s * 0.2}px)` },
      { transform: 'translate(0, 0)' },
    ],
    { duration, easing: 'ease-out' },
  );
}

// Particles from a point inside `host` (which must be position: relative).
export function burst(host, x, y, { count = 12, colors = ['var(--accent)'], spread = 70, size = 6, shape = 'dot' } = {}) {
  if (!host || reducedMotion()) return;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'jc-particle';
    p.dataset.shape = shape;
    const s = size * (0.6 + Math.random() * 0.8);
    Object.assign(p.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${s}px`,
      height: `${shape === 'paper' ? s * 0.6 : s}px`,
      background: colors[i % colors.length],
    });
    host.appendChild(p);
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const d = spread * (0.5 + Math.random() * 0.7);
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d - spread * 0.3;
    const anim = p.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + spread * 0.5}px)) scale(0.3) rotate(${Math.random() * 540 - 270}deg)`, opacity: 0 },
      ],
      { duration: 520 + Math.random() * 380, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    );
    anim.onfinish = () => p.remove();
    anim.oncancel = () => p.remove();
  }
}

// A floating "+20" that drifts up and fades.
export function floatText(host, x, y, text, tone = 'good') {
  if (!host) return;
  const el = document.createElement('span');
  el.className = 'jc-float';
  el.dataset.tone = tone;
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
  host.appendChild(el);
  if (reducedMotion() || !el.animate) {
    setTimeout(() => el.remove(), 700);
    return;
  }
  const anim = el.animate(
    [
      { transform: 'translate(-50%, -30%) scale(0.7)', opacity: 0 },
      { transform: 'translate(-50%, -80%) scale(1.08)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%, -190%) scale(1)', opacity: 0 },
    ],
    { duration: 900, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
  );
  anim.onfinish = () => el.remove();
  anim.oncancel = () => el.remove();
}

// Centre of `el` relative to `host`, for burst() and floatText().
export function centerIn(host, el) {
  if (!host || !el) return { x: 0, y: 0 };
  const a = host.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 };
}
