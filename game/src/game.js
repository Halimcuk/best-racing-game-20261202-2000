// Sunset Coast GP — game state, car physics, lap logic and the autopilot that
// stages the screenshot scenes. Fixed-step simulation, deterministic: the only
// randomness is a seeded generator used for dust puffs, so a staged scene
// always renders the same frame.
import { TRACK_LENGTH, TRACK_WIDTH, TOTAL_LAPS, pts, tan, curve, nearestIndex, lateralOffset, distanceAt, indexAtDistance } from './track.js';

export const ACCEL = 430;
export const BRAKE = 820;
export const MAX_SPEED = 460;
export const REVERSE_MAX = 150;
export const OFFTRACK_MAX = 190;

// Deterministic PRNG (mulberry32) — cosmetic dust only, never the track.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function freshState() {
  return {
    screen: 'title', // title | countdown | race | finish
    countdown: 0,
    car: { x: pts[0][0], y: pts[0][1], angle: tan[0], speed: 0 },
    progress: 0, // unwrapped distance travelled along the track, metres
    lap: 1,
    lapStart: 0,
    lapTime: 0,
    raceTime: 0,
    bestLap: null,
    lapTimes: [],
    offTrack: false,
    wrongWay: false,
    skid: [], // fading tyre marks: {x1,y1,x2,y2,life}
    dust: [], // {x,y,vx,vy,r,life}
    seed: rng(20261202),
    hint: 0, // nearest centreline sample, carried between steps
    finished: false,
  };
}

/** Put the car back on the centreline at the nearest sample, facing forward. */
export function resetToTrack(state) {
  const i = nearestIndex(state.car.x, state.car.y, state.hint).index;
  state.car.x = pts[i][0];
  state.car.y = pts[i][1];
  state.car.angle = tan[i];
  state.car.speed = 0;
  state.hint = i;
  state.progress = distanceAt(i) + (state.lap - 1) * TRACK_LENGTH;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Advance the car one fixed step. `input` is {up, down, left, right} booleans.
 * Returns nothing; mutates state. Lap counting uses continuous progress along
 * the centreline, so cutting across the infield cannot fake a lap: a jump in
 * the nearest sample larger than the car could have driven is clamped away.
 */
export function stepCar(state, input, dt) {
  const car = state.car;
  const onTrackBefore = state.offTrack;

  // --- steering: sharper when slow, gentler at full speed ---
  const spd = Math.abs(car.speed);
  const steerAuthority = Math.min(1, spd / 140) * (1 / (1 + spd / 620));
  const steerRate = 2.7 * steerAuthority;
  if (input.left) car.angle -= steerRate * dt;
  if (input.right) car.angle += steerRate * dt;

  // --- throttle / brake / reverse ---
  if (input.up) car.speed += ACCEL * dt;
  if (input.down) {
    if (car.speed > 5) car.speed -= BRAKE * dt;
    else car.speed -= ACCEL * 0.55 * dt;
  }
  // drag + rolling resistance
  car.speed -= car.speed * 0.22 * dt;
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * 26 * dt;
  if (Math.abs(car.speed) < 4 && !input.up && !input.down) car.speed = 0;

  // --- off-track: heavy drag, capped speed, dust ---
  const near = nearestIndex(car.x, car.y, state.hint);
  state.hint = near.index;
  state.offTrack = near.dist > TRACK_WIDTH / 2 + 6;
  if (state.offTrack) {
    if (car.speed > OFFTRACK_MAX) car.speed -= (car.speed - OFFTRACK_MAX) * 2.2 * dt;
    car.speed -= car.speed * 0.55 * dt;
    if (spd > 60 && state.dust.length < 90) {
      for (let k = 0; k < 2; k += 1) {
        state.dust.push({
          x: car.x - Math.cos(car.angle) * 20 + (state.seed() - 0.5) * 18,
          y: car.y - Math.sin(car.angle) * 20 + (state.seed() - 0.5) * 18,
          vx: (state.seed() - 0.5) * 30,
          vy: (state.seed() - 0.5) * 30,
          r: 5 + state.seed() * 7,
          life: 0.7,
        });
      }
    }
  }
  car.speed = Math.max(-REVERSE_MAX, Math.min(MAX_SPEED, car.speed));

  // --- integrate ---
  const prevX = car.x;
  const prevY = car.y;
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // --- tyre marks when steering hard at speed on track ---
  const steering = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  if (!state.offTrack && spd > 240 && steering !== 0 && state.skid.length < 240) {
    state.skid.push({ x1: prevX, y1: prevY, x2: car.x, y2: car.y, life: 1 });
  }
  for (const s of state.skid) s.life -= dt * 0.12;
  state.skid = state.skid.filter((s) => s.life > 0);
  for (const d of state.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.r += 14 * dt;
    d.life -= dt;
  }
  state.dust = state.dust.filter((d) => d.life > 0);
  if (onTrackBefore !== state.offTrack) state.dust.length = state.dust.length;

  // --- progress along the track, clamped to what the car could have driven ---
  // (a corner cut jumps the nearest sample far ahead; the clamp keeps the
  // progress honest so a shortcut can never fake a lap)
  const prevHint = state.hint;
  const now = nearestIndex(car.x, car.y, prevHint);
  state.hint = now.index;
  let idxDelta = now.index - prevHint;
  if (idxDelta > 360) idxDelta -= 720;
  if (idxDelta < -360) idxDelta += 720;
  const stepLen = TRACK_LENGTH / 720;
  const maxDelta = Math.abs(car.speed) * dt + stepLen * 2 + 4;
  let along = idxDelta * stepLen;
  if (along > maxDelta) along = maxDelta;
  if (along < -maxDelta) along = -maxDelta;
  state.progress += along;
  state.wrongWay = along < -1 && spd > 40;

  // --- lap counting ---
  const lapDoneAt = state.lap * TRACK_LENGTH;
  if (state.progress >= lapDoneAt) {
    const lapTime = state.raceTime - state.lapStart;
    state.lapTimes.push(lapTime);
    if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = state.raceTime;
    state.lap += 1;
    if (state.lap > TOTAL_LAPS) {
      state.finished = true;
      state.screen = 'finish';
    }
  }
}

/** Autopilot: steer toward a lookahead point on the centreline, and brake early
 *  for corners: the target speed comes from the sharpest bend in the next
 *  ~450 units, so the car is already slow when the hairpin arrives. */
export function autopilotInput(state) {
  const car = state.car;
  const lookDist = 130 + car.speed * 0.28;
  const look = indexAtDistance(distanceAt(state.hint) + lookDist);
  const tx = pts[look][0];
  const ty = pts[look][1];
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  let maxCurve = 0;
  for (let d = 0; d <= 450; d += 30) {
    const k = Math.abs(curve[indexAtDistance(distanceAt(state.hint) + d)]);
    if (k > maxCurve) maxCurve = k;
  }
  const cornerSpeed = maxCurve > 0.0005 ? Math.sqrt(950 / maxCurve) : MAX_SPEED;
  const targetSpeed = Math.max(230, Math.min(MAX_SPEED, cornerSpeed));
  return {
    up: car.speed < targetSpeed,
    down: car.speed > targetSpeed + 25,
    left: diff < -0.04,
    right: diff > 0.04,
  };
}

/** Drive the car from the start line with the autopilot until `distance` metres are covered. */
export function driveTo(state, distance) {
  const dt = 1 / 60;
  state.screen = 'race';
  let guard = 0;
  while (state.progress < distance && guard < 60 * 240) {
    stepCar(state, autopilotInput(state), dt);
    state.raceTime += dt;
    state.lapTime = state.raceTime - state.lapStart;
    guard += 1;
  }
}

/** Lateral offset of the car from the centreline, for HUD/debug use. */
export function carLateral(state) {
  return lateralOffset(state.car.x, state.car.y, state.hint);
}
