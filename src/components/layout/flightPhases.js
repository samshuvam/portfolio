// The page is one flight, SUV-1478, from the gate to the landing. Every
// waypoint (section) belongs to one of seven phases, and the scroll position
// maps onto a believable altitude and ground-speed profile for the flight map.
// Phase names and lines are translated in src/i18n/ui/chrome.js (phase.<n>).

import { waypoints } from '../../data/waypoints.js';

export const PHASES = [
  { n: 1, code: 'GATE', ids: ['top'] },
  { n: 2, code: 'CLB', ids: ['about', 'festival'] },
  { n: 3, code: 'CRZ', ids: ['work', 'lab', 'world-model', 'arcade', 'papers'] },
  { n: 4, code: 'SYS', ids: ['logbook', 'hangar'] },
  { n: 5, code: 'VIEW', ids: ['journey', 'home', 'kanya'] },
  { n: 6, code: 'DES', ids: ['life', 'frames', 'wow', 'now'] },
  { n: 7, code: 'APP', ids: ['contact', 'landing'] },
];

const byId = new Map(PHASES.flatMap((phase) => phase.ids.map((id) => [id, phase])));

// Phase for a waypoint id. Unknown ids (a waypoint added later) inherit the
// phase of the nearest earlier waypoint, so nothing ever falls off the map.
export function phaseFor(id) {
  if (byId.has(id)) return byId.get(id);
  const index = waypoints.findIndex((w) => w.id === id);
  for (let i = index - 1; i >= 0; i--) if (byId.has(waypoints[i].id)) return byId.get(waypoints[i].id);
  return PHASES[0];
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Altitude in feet and ground speed in knots for a scroll progress 0..1.
// Climb over the first 14 %, cruise at FL350 with a gentle step, descend from
// 82 %, touch down at the very end. `boost` (0..1) adds a little speed while
// the visitor scrolls fast, so the numbers feel alive.
export function flightProfile(progress, boost = 0) {
  const p = clamp01(Number.isFinite(progress) ? progress : 0);
  let altitude;
  let speed;
  if (p < 0.14) {
    const t = smooth(p / 0.14);
    altitude = 35000 * t;
    speed = 150 + 338 * t;
  } else if (p < 0.82) {
    const t = (p - 0.14) / 0.68;
    altitude = t > 0.45 ? 37000 : 35000;
    speed = 488 + 6 * Math.sin(t * Math.PI * 3);
  } else {
    const t = smooth((p - 0.82) / 0.18);
    altitude = 37000 * (1 - t);
    speed = 488 - 352 * t;
  }
  speed += 42 * clamp01(boost);
  return { altitude: Math.round(altitude / 100) * 100, speed: Math.round(speed), progress: p };
}

// "FL350" above the transition altitude, feet below it, GND on the ground.
export function formatAltitude(feet, groundLabel = 'GND') {
  if (feet < 50) return groundLabel;
  if (feet >= 13500) return `FL${String(Math.round(feet / 100)).padStart(3, '0')}`;
  return `${Math.round(feet).toLocaleString('en-US')} FT`;
}
