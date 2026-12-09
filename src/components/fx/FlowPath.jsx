import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLang, useT, localDigits } from '../../i18n';
import dict from '../../i18n/ui/chrome';
import { ScrollTrigger, reducedMotion } from '../../lib/motion';
import { waypoints } from '../../data/waypoints';
import { phaseFor } from '../layout/flightPhases';
import './flow-motion.css';

// The continuous route line that runs behind every section, the waypoint
// beacons above each section head, the MDX directional button hover engine,
// and the page-wide reveal system.

const SAMPLES = 180;
const HOST = '.sec-head, .about-copy, .fin-head, [data-beacon-host]';
const waypointIndex = new Map(waypoints.map((w, i) => [w.id, i]));
const pad = (n) => String(n).padStart(2, '0');

function buildRoute(main) {
  const width = main.clientWidth;
  const height = main.scrollHeight;
  const narrow = width < 768;
  const inner = narrow ? 0.05 : 0.12;
  const outer = 1 - inner;
  const chapters = [...main.children].filter((el) => el.tagName === 'SECTION' || el.classList.contains('fog-reveal'));
  let d = `M ${width * (narrow ? 0.94 : 0.82)} 0`;
  let prevY = 0;
  const anchors = [];
  chapters.forEach((el, i) => {
    const y = el.offsetTop + Math.min(el.offsetHeight * 0.35, 600);
    if (y <= prevY + 8) return;
    const x = width * (i % 2 ? inner : outer);
    const lastX = width * (i % 2 ? outer : inner);
    d += ` C ${lastX} ${prevY + (y - prevY) * 0.35}, ${x} ${prevY + (y - prevY) * 0.65}, ${x} ${y}`;
    const id = el.id || el.querySelector('section[id]')?.id;
    if (waypointIndex.has(id)) anchors.push({ id, x, y });
    prevY = y;
  });
  d += ` C ${width * 0.12} ${Math.max(prevY, height - 180)}, ${width * 0.85} ${Math.max(prevY, height - 100)}, ${width * 0.5} ${height}`;
  return { d, width, height, anchors };
}

export default function FlowPath() {
  const lang = useLang();
  const t = useT(dict);
  const written = useRef(null);
  const head = useRef(null);
  const nodes = useRef([]);
  const [route, setRoute] = useState({ d: '', width: 1, height: 1, anchors: [] });
  const [hosts, setHosts] = useState([]);
  const remeasure = useRef(null);

  // Route layout and scroll drawing.
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return undefined;
    let alive = true;
    let layoutRaf = 0;
    let layoutTimer = 0;
    let lastDrawY = -9999;
    let lut = null;

    const draw = () => {
      const path = written.current;
      if (!alive || !path || !lut) return;
      const sy = window.scrollY;
      if (Math.abs(sy - lastDrawY) < 2) return;
      lastDrawY = sy;
      const target = sy - main.offsetTop + window.innerHeight * 0.55;
      let lo = 0;
      let hi = lut.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (lut[mid].y < target) lo = mid + 1;
        else hi = mid;
      }
      const point = lut[lo];
      path.style.strokeDashoffset = String(lut.total - point.len);
      if (head.current) head.current.setAttribute('transform', `translate(${point.x} ${point.y})`);
      nodes.current.forEach((node) => {
        if (!node) return;
        const passed = Number(node.dataset.len) <= point.len;
        if (node.classList.contains('is-passed') !== passed) node.classList.toggle('is-passed', passed);
      });
    };

    const measure = () => {
      const path = written.current;
      if (!path || !path.getAttribute('d')) return;
      const total = path.getTotalLength();
      const samples = [];
      let maxY = -Infinity;
      for (let i = 0; i <= SAMPLES; i++) {
        const len = (total * i) / SAMPLES;
        const p = path.getPointAtLength(len);
        maxY = Math.max(maxY, p.y);
        samples.push({ len, x: p.x, y: maxY });
      }
      samples.total = total;
      lut = samples;
      path.style.strokeDasharray = String(total);
      nodes.current.forEach((node) => {
        if (!node) return;
        const y = Number(node.dataset.y);
        const hit = samples.find((s) => s.y >= y) || samples[samples.length - 1];
        node.dataset.len = String(hit.len);
      });
      lastDrawY = -9999;
      draw();
    };
    remeasure.current = measure;

    const layout = () => {
      layoutRaf = 0;
      layoutTimer = 0;
      if (!alive) return;
      setRoute((prev) => {
        const next = buildRoute(main);
        return prev.d === next.d ? prev : next;
      });
      requestAnimationFrame(measure);
    };
    const scheduleLayout = () => {
      if (layoutTimer || layoutRaf) return;
      layoutTimer = window.setTimeout(() => {
        layoutTimer = 0;
        layoutRaf = requestAnimationFrame(layout);
      }, 180);
    };

    const trigger = ScrollTrigger.create({ trigger: main, start: 'top bottom', end: 'bottom top', onUpdate: draw, onRefresh: scheduleLayout });
    const resize = new ResizeObserver(scheduleLayout);
    resize.observe(main);
    const mutation = new MutationObserver(scheduleLayout);
    mutation.observe(main, { childList: true });
    document.fonts?.ready.then(scheduleLayout);
    layout();
    return () => {
      alive = false;
      remeasure.current = null;
      clearTimeout(layoutTimer);
      cancelAnimationFrame(layoutRaf);
      trigger.kill();
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);

  // Re-measure once React has committed a new route.
  useEffect(() => {
    remeasure.current?.();
  }, [route]);

  // Beacon hosts: each waypoint section's head (or the section itself).
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return undefined;
    let timer = 0;
    const find = () => {
      timer = 0;
      const next = waypoints.slice(1).flatMap((w) => {
        const section = document.getElementById(w.id);
        if (!section || section.closest('.lazy-slot')) return [];
        const head = section.querySelector(HOST);
        return [{ id: w.id, host: head || section, edge: !head }];
      });
      setHosts((prev) => (prev.length === next.length && prev.every((h, i) => h.host === next[i].host) ? prev : next));
    };
    const schedule = () => {
      if (!timer) timer = window.setTimeout(find, 120);
    };
    const mutation = new MutationObserver(schedule);
    mutation.observe(main, { childList: true });
    find();
    return () => {
      clearTimeout(timer);
      mutation.disconnect();
    };
  }, [lang]);

  useReveals(lang);
  useDirectionalHover();

  return (
    <>
      <svg className="world-trace" viewBox={`0 0 ${route.width} ${route.height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="trace-ink" x1="0" x2="0" y1="0" y2={route.height} gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--route-fern)" />
            <stop offset=".5" stopColor="var(--route-olive)" />
            <stop offset="1" stopColor="var(--route-teal)" />
          </linearGradient>
        </defs>
        <path className="trace-halo" d={route.d} />
        <path className="trace-spine" d={route.d} />
        <path ref={written} className="trace-written" d={route.d} />
        {route.anchors.map((a, i) => (
          <g key={a.id} ref={(el) => (nodes.current[i] = el)} className="trace-node" data-y={a.y} transform={`translate(${a.x} ${a.y})`}>
            <path d="M0 -6 6 0 0 6 -6 0Z" />
          </g>
        ))}
        <g ref={head} className="trace-head">
          <circle r="4" />
          <circle r="11" />
        </g>
      </svg>
      {hosts.map(({ id, host, edge }) => {
        const index = waypointIndex.get(id);
        const phase = phaseFor(id);
        return createPortal(
          <div className={`waypoint-beacon${edge ? ' waypoint-beacon--edge' : ''}`} aria-hidden="true" data-beacon>
            <svg className="wb-mark" width="16" height="16" viewBox="0 0 24 24">
              <path d="M12 2 22 12 12 22 2 12Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="wb-num">{localDigits(pad(index + 1), lang)}</span>
            <span className="wb-code">{waypoints[index].code}</span>
            <span className="wb-line" />
            <span className="wb-phase">{t(`phase.${phase.n}`)}</span>
          </div>,
          host,
          `beacon-${id}`,
        );
      })}
    </>
  );
}

// ---- MDX directional liquid circle hover engine -------------------------
// Mirrors https://mdx.so/projects buttons-directional.OBbhjFaY.js:
// On pointerenter and pointerleave of any .btn or [data-btn-hover], calculates
// exact cursor entry/exit coordinates and dynamic circle diameter so the radial
// fill expands from the entry cursor and collapses into the exit cursor.

function useDirectionalHover() {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const SELECTOR = '.btn, [data-btn-hover]';

    const updateCircleCoords = (e) => {
      const btn = e.target?.closest?.(SELECTOR);
      if (!btn) return;
      if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
      const rect = btn.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      const centerX = rect.left + rect.width / 2;
      const offsetFromCenter = ((e.clientX - centerX) / (rect.width / 2)) * 50;
      const widthPct = 115 + Math.abs(offsetFromCenter) * 2;
      btn.style.setProperty('--circle-x', `${xPct.toFixed(1)}%`);
      btn.style.setProperty('--circle-y', `${yPct.toFixed(1)}%`);
      btn.style.setProperty('--circle-w', `${widthPct.toFixed(1)}%`);
    };

    document.addEventListener('pointerover', updateCircleCoords, { passive: true });
    document.addEventListener('pointerout', updateCircleCoords, { passive: true });
    return () => {
      document.removeEventListener('pointerover', updateCircleCoords);
      document.removeEventListener('pointerout', updateCircleCoords);
    };
  }, []);
}

// ---- reveals ------------------------------------------------------------

const HEADINGS = 'h2, .t-display, .t-title';
const SURFACES = [
  '.sec-head > .t-lede',
  '.mandir-heading',
  '.panorama-copy',
  '.nb-cell',
  '.cabinet-tile',
  '.life-card',
  '.motif-card',
  '.janaki-fact',
  '.tirhuta-card',
  '.sketchbook',
  '.paper-folio',
  '.log-telemetry-strip',
  '.atlas-shell',
  '.arrival-boarding',
  '.airport-controls',
  '.airport-fleet-dock',
  '[data-reveal]',
  '[data-portal-reveal]',
].join(', ');
const SKIP = '.hero, [role="dialog"], .journey-cards, [data-motion-own], .lazy-slot';

function useReveals(lang) {
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const main = document.getElementById('main');
    if (!main) return undefined;
    const timers = new Set();
    let pending = 0;

    const reveal = (el, delay) => {
      el.style.setProperty('--reveal-delay', `${delay}ms`);
      el.classList.remove('reveal-pending');
      el.classList.add('reveal-in');
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        el.classList.add('reveal-done');
      }, 1150 + delay);
      timers.add(timer);
    };

    const io = new IntersectionObserver(
      (entries) => {
        let order = 0;
        entries.forEach(({ target, isIntersecting, boundingClientRect }) => {
          if (!isIntersecting && boundingClientRect.top > 0) return;
          io.unobserve(target);
          // Elements that were skipped past (above the viewport) appear at once.
          if (!isIntersecting) target.classList.remove('reveal-pending');
          else reveal(target, Math.min(order++, 5) * 65);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0 },
    );

    const register = () => {
      pending = 0;
      const fold = window.innerHeight;
      const mark = (el, kind) => {
        if (el.dataset.rv || el.closest(SKIP)) return;
        el.dataset.rv = '1';
        if (kind) el.classList.add(kind);
        if (el.getBoundingClientRect().top < fold) return;
        el.classList.add('reveal-pending');
        io.observe(el);
      };
      main.querySelectorAll(HEADINGS).forEach((el) => mark(el, 'motion-heading'));
      main.querySelectorAll(SURFACES).forEach((el) => mark(el, el.hasAttribute('data-portal-reveal') ? 'motion-portal' : null));
      main.querySelectorAll('[data-beacon]').forEach((el) => mark(el, null));
    };
    const schedule = () => {
      if (!pending) pending = window.setTimeout(register, 250);
    };

    register();
    const mutation = new MutationObserver(schedule);
    mutation.observe(main, { childList: true, subtree: true });
    return () => {
      clearTimeout(pending);
      timers.forEach(clearTimeout);
      mutation.disconnect();
      io.disconnect();
      main.querySelectorAll('[data-rv]').forEach((el) => {
        el.classList.remove('motion-heading', 'motion-portal', 'reveal-pending', 'reveal-in', 'reveal-done');
        el.style.removeProperty('--reveal-delay');
        delete el.dataset.rv;
      });
    };
  }, [lang]);
}
