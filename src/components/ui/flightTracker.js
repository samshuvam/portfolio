import { useSyncExternalStore } from 'react';
import { ScrollTrigger } from '../../lib/motion';
import { waypoints } from '../../data/waypoints';

// One shared tracker for "where on the flight are we": the active waypoint
// (React state, changes rarely) and the scroll progress (imperative, every
// frame). Nav, FlightMap and anyone else can use it without each running
// their own observers. Offsets are measured on ScrollTrigger refresh and when
// sections mount or resize, never on every scroll frame.

let activeId = 'top';
let offsets = [];
let progress = 0;
const idListeners = new Set();
const progressListeners = new Set();
let teardown = null;

function measure() {
  const y = window.scrollY;
  offsets = waypoints.map((w) => {
    const el = document.getElementById(w.id);
    return el ? el.getBoundingClientRect().top + y : null;
  });
}

function update() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const y = window.scrollY;
  progress = Math.min(1, Math.max(0, y / max));
  const line = y + window.innerHeight * 0.45;
  let index = 0;
  offsets.forEach((top, i) => {
    if (top !== null && top <= line) index = i;
  });
  if (y >= max - 4) index = waypoints.length - 1;
  const next = waypoints[index].id;
  if (next !== activeId) {
    activeId = next;
    idListeners.forEach((fn) => fn());
  }
  progressListeners.forEach((fn) => fn(progress));
}

function start() {
  const main = document.getElementById('main');
  let raf = 0;
  const remeasure = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      measure();
      update();
    });
  };
  const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: update, onRefresh: remeasure });
  const resize = new ResizeObserver(remeasure);
  const mutation = new MutationObserver(remeasure);
  if (main) {
    resize.observe(main);
    mutation.observe(main, { childList: true });
  }
  window.addEventListener('resize', remeasure);
  remeasure();
  return () => {
    cancelAnimationFrame(raf);
    trigger.kill();
    resize.disconnect();
    mutation.disconnect();
    window.removeEventListener('resize', remeasure);
  };
}

function retain() {
  if (!teardown) teardown = start();
}
function release() {
  if (!idListeners.size && !progressListeners.size && teardown) {
    teardown();
    teardown = null;
  }
}

function subscribeId(fn) {
  idListeners.add(fn);
  retain();
  return () => {
    idListeners.delete(fn);
    release();
  };
}

// Active waypoint id ('top', 'about', ...). Re-renders only when it changes.
export const useActiveWaypoint = () => useSyncExternalStore(subscribeId, () => activeId, () => 'top');

// Calls fn(progress 0..1) on every scroll update. Returns an unsubscribe.
export function onFlightProgress(fn) {
  progressListeners.add(fn);
  retain();
  fn(progress);
  return () => {
    progressListeners.delete(fn);
    release();
  };
}

// Scroll to the previous (-1) or next (+1) waypoint that exists in the page.
export function stepWaypoint(direction, scroll) {
  const index = waypoints.findIndex((w) => w.id === activeId);
  for (let i = index + direction; i >= 0 && i < waypoints.length; i += direction) {
    if (document.getElementById(waypoints[i].id)) {
      scroll(`#${waypoints[i].id}`);
      return waypoints[i].id;
    }
  }
  return null;
}
