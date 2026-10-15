// A small airport, with real proportions rather than a flight simulator.
// Aircraft face +X; a negative yaw turns the nose towards +Z.
export const AIRPORT_METRES_PER_UNIT = 9.3;
export const AIRPORT_GROUND_Y = .12 + 1.8 * .444;

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => { const u = clamp(value); return u * u * (3 - 2 * u); };
const smoothIntegral = u => u ** 3 - .5 * u ** 4;
const finiteSeconds = value => Number.isFinite(value) ? Math.max(0, value) : 0;
const approachSpeed = 6.8;
const taxiSpeed = .8;
const glideSlope = Math.tan(3 * Math.PI / 180);
const flareSeconds = 6;
const rolloutSeconds = 28;
const rolloutEndX = 77;
const touchdownX = rolloutEndX - (approachSpeed + taxiSpeed) * rolloutSeconds / 2;
const flareStartX = touchdownX - approachSpeed * flareSeconds;
const approachStartX = -274;
const approachSeconds = (flareStartX - approachStartX) / approachSpeed;
const touchdownAt = approachSeconds + flareSeconds;
const taxiAt = touchdownAt + rolloutSeconds;
const flareHeight = approachSpeed * glideSlope * flareSeconds / 3;
const approachPitch = 2.5 * Math.PI / 180;
const touchdownPitch = 5 * Math.PI / 180;

export const AIRPORT_TIMING = Object.freeze({
  cycle: 264,
  slotOffset: 132,
  approach: approachSeconds,
  flare: flareSeconds,
  touchdownAt,
  rollout: rolloutSeconds,
  taxiAt,
  arrivalVisible: 254,
  parkingFadeAt: 244,
  departureRotationAt: 25,
  departureLiftoffAt: 32,
  departureVisible: 80,
});

function line(from, to) {
  const dx = to.x - from.x, dz = to.z - from.z;
  return { length: Math.hypot(dx, dz), sample: u => ({ x: from.x + dx * u, z: from.z + dz * u, yaw: -Math.atan2(dz, dx) }) };
}

function arc(cx, cz, radius, start, sweep) {
  return {
    length: Math.abs(sweep) * radius,
    sample: u => {
      const angle = start + sweep * u, direction = Math.sign(sweep);
      return { x: cx + Math.cos(angle) * radius, z: cz + Math.sin(angle) * radius, yaw: -Math.atan2(direction * Math.cos(angle), -direction * Math.sin(angle)) };
    },
  };
}

// The exit curves are tangent to the runway and the apron taxiway. Arrival
// parking is east of the public terminal, clear of its jet bridges and tower.
const routes = [132, 150].map(standX => {
  const segments = [
    arc(77, -8, 6, -Math.PI / 2, Math.PI / 2),
    line({ x: 83, z: -8 }, { x: 83, z: -1 }),
    arc(89, -1, 6, Math.PI, -Math.PI / 2),
    line({ x: 89, z: 5 }, { x: standX - 6, z: 5 }),
    arc(standX - 6, 11, 6, -Math.PI / 2, Math.PI / 2),
    line({ x: standX, z: 11 }, { x: standX, z: 28 }),
  ];
  return { segments, length: segments.reduce((sum, segment) => sum + segment.length, 0) };
});

function pointOnRoute(route, distance) {
  if (distance >= route.length - 1e-10) return route.segments.at(-1).sample(1);
  let remaining = clamp(distance, 0, route.length);
  for (const segment of route.segments) {
    if (remaining <= segment.length) return segment.sample(remaining / segment.length);
    remaining -= segment.length;
  }
  return route.segments.at(-1).sample(1);
}

// Rendered pavement and moving aircraft share the same route, not two
// separately maintained approximations. Sampling every half unit rounds arcs.
export const TAXI_ROUTES = Object.freeze(routes.map(route => {
  const count = Math.ceil(route.length * 2);
  return Object.freeze(Array.from({ length: count + 1 }, (_, index) => {
    const { x, z } = pointOnRoute(route, index / count * route.length);
    return Object.freeze({ x, z });
  }));
}));

// Keep the lowest main tyre above the runway as the nose rises/settles.
function supportHeight(pitch) {
  return .12 + 1.8 * (.444 * Math.cos(pitch) + .05 * Math.sin(pitch));
}

function arrivalMotion(seconds, slot) {
  let x, z = -14, altitude = 0, yaw = 0, pitch = approachPitch;
  let speed = approachSpeed, phase = 'approach', grounded = false;
  if (seconds < approachSeconds) {
    x = approachStartX + approachSpeed * seconds;
    altitude = flareHeight + (flareStartX - x) * glideSlope;
  } else if (seconds < touchdownAt) {
    const u = (seconds - approachSeconds) / flareSeconds;
    x = flareStartX + approachSpeed * (seconds - approachSeconds);
    // Vertical velocity reaches zero at touchdown without a height/sink snap.
    altitude = flareHeight * (1 - u) ** 3;
    pitch += (touchdownPitch - approachPitch) * smooth(u);
    phase = 'flare';
  } else if (seconds < taxiAt) {
    const roll = seconds - touchdownAt, u = roll / rolloutSeconds;
    speed = approachSpeed + (taxiSpeed - approachSpeed) * smooth(u);
    x = touchdownX + approachSpeed * roll + (taxiSpeed - approachSpeed) * rolloutSeconds * smoothIntegral(u);
    pitch = touchdownPitch * (1 - smooth((roll - 1.5) / 7));
    grounded = true;
    phase = 'rollout';
  } else {
    const route = routes[slot], taxi = seconds - taxiAt;
    const stopSeconds = 8, stopDistance = taxiSpeed * stopSeconds / 2;
    const brakeAt = (route.length - stopDistance) / taxiSpeed;
    let distance;
    if (taxi < brakeAt) { distance = taxi * taxiSpeed; speed = taxiSpeed; }
    else {
      const u = clamp((taxi - brakeAt) / stopSeconds);
      distance = route.length - stopDistance + taxiSpeed * stopSeconds * (u - smoothIntegral(u));
      speed = taxiSpeed * (1 - smooth(u));
    }
    ({ x, z, yaw } = pointOnRoute(route, distance));
    pitch = 0;
    grounded = true;
    phase = taxi >= brakeAt + stopSeconds ? 'parked' : 'taxi';
  }
  return { x, y: supportHeight(pitch) + altitude, z, yaw, pitch, gear: 1, grounded, speed, phase, altitude,
    opacity: smooth(seconds / 2) * (1 - smooth((seconds - AIRPORT_TIMING.parkingFadeAt) / 10)) };
}

function departureMotion(seconds) {
  const liftAt = AIRPORT_TIMING.departureLiftoffAt, rotationAt = AIRPORT_TIMING.departureRotationAt;
  const rotationPitch = 7.5 * Math.PI / 180, takeoffSpeed = 7.2;
  let x, altitude = 0, speed, gear = 1, pitch, grounded = seconds <= liftAt;
  let phase = seconds < rotationAt ? 'takeoff-roll' : 'rotation';
  if (grounded) {
    const u = seconds / liftAt;
    speed = takeoffSpeed * smooth(u);
    x = -52 + takeoffSpeed * liftAt * smoothIntegral(u);
    pitch = rotationPitch * smooth((seconds - rotationAt) / (liftAt - rotationAt));
  } else {
    const flying = seconds - liftAt, climbBlend = 6;
    const climbSpeed = takeoffSpeed * Math.tan(5 * Math.PI / 180);
    const u = clamp(flying / climbBlend);
    x = -52 + takeoffSpeed * liftAt / 2 + takeoffSpeed * flying;
    altitude = climbSpeed * (climbBlend * smoothIntegral(u) + Math.max(0, flying - climbBlend));
    pitch = rotationPitch - 1.5 * Math.PI / 180 * smooth(flying / 8);
    speed = takeoffSpeed;
    gear = 1 - smooth((flying - 3) / 8);
    phase = 'departing';
  }
  return { x, y: supportHeight(pitch) + altitude, z: 135, yaw: 0, pitch, gear, grounded, speed, phase, altitude,
    opacity: smooth(seconds / 3) * (1 - smooth((seconds - 74) / 6)) };
}

/** Sample a schedule entry in scene units/seconds. No frame-rate integration. */
export function sampleAirportFlight(entry) {
  const seconds = finiteSeconds(entry.elapsed);
  const slot = entry.slot === 1 ? 1 : 0;
  return entry.depart ? departureMotion(seconds) : arrivalMotion(seconds, slot);
}
