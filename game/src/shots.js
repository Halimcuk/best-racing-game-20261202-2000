// Screenshot scenes for Sunset Coast GP. Each scene drives the real game forward
// from a fresh start with the autopilot at a fixed 60 Hz step, so the frame is
// what a real race looks like and the same scene always gives the same frame.
//   wide   — the whole circuit from above, car mid-corner on lap 2
//   chase  — close chase cam on the beach straight, HUD prominent, lap 2
//   finish — the car crossing the checkered line to complete lap 3
import { TRACK_LENGTH, TOTAL_LAPS, curve, nearestIndex, TRACK_WIDTH, pts, tan, indexAtDistance } from './track.js';
import { freshState, stepCar, autopilotInput, driveTo } from './game.js';

const DT = 1 / 60;

/** Step the autopilot until `ok(state)` or the step budget runs out. */
function stepUntil(state, ok, maxSteps) {
  let guard = 0;
  while (!ok(state) && guard < maxSteps) {
    stepCar(state, autopilotInput(state), DT);
    state.raceTime += DT;
    state.lapTime = state.raceTime - state.lapStart;
    guard += 1;
  }
}

/** True when the car is on the asphalt and in a real corner. */
function midCornerOnTrack(state) {
  const n = nearestIndex(state.car.x, state.car.y, state.hint);
  return n.dist < 30 && Math.abs(curve[state.hint]) > 0.0025 && Math.abs(state.car.speed) > 230;
}

/**
 * Stage `state` for the named shot and return the camera mode to render with.
 * Any other name stages the title screen.
 */
export function stageShot(state, name) {
  if (name === 'wide') {
    driveTo(state, (1 + 0.30) * TRACK_LENGTH);
    // keep driving until the car is mid-corner and on the asphalt
    stepUntil(state, midCornerOnTrack, 60 * 20);
    state.lapTime = state.raceTime - state.lapStart;
    return 'wide';
  }
  if (name === 'chase') {
    driveTo(state, (1 + 0.10) * TRACK_LENGTH);
    state.lapTime = state.raceTime - state.lapStart;
    return 'chase';
  }
  if (name === 'finish') {
    driveTo(state, TOTAL_LAPS * TRACK_LENGTH - 40);
    let guard = 0;
    while (!state.finished && guard < 60 * 30) {
      stepCar(state, autopilotInput(state), DT);
      state.raceTime += DT;
      state.lapTime = state.raceTime - state.lapStart;
      guard += 1;
    }
    // The autopilot can cut the last corner, so its progress lags the car and
    // the race ends well past the line: put the car back on the line itself,
    // just past the checkers, for the crossing frame. Times stay as raced.
    const i = indexAtDistance(18);
    state.car.x = pts[i][0];
    state.car.y = pts[i][1];
    state.car.angle = tan[i];
    state.car.speed = 300;
    state.hint = i;
    return 'finish';
  }
  return 'title';
}

/** A fresh state staged for a shot name, for use without a live loop. */
export function stagedState(name) {
  const state = freshState();
  const camera = stageShot(state, name);
  return { state, camera };
}
