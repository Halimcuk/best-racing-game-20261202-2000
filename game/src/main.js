// Sunset Coast GP — entry point. Boots the canvas, reads the keyboard, runs the
// fixed-step loop, and stages deterministic screenshot scenes when the page is
// opened with ?shot=wide|chase|finish (the scenes drive the real game, so the
// screenshot is a frame of a real race, not a mock-up).
import { freshState, stepCar, resetToTrack } from './game.js';
import { TOTAL_LAPS } from './track.js';
import { VIEW_W, VIEW_H, cameraFor, drawWorld, drawHUD, drawTitle, drawCountdown, drawFinish } from './render.js';
import { stagedState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const keys = Object.create(null);
const input = () => ({
  up: !!(keys.ArrowUp || keys.KeyW),
  down: !!(keys.ArrowDown || keys.KeyS),
  left: !!(keys.ArrowLeft || keys.KeyA),
  right: !!(keys.ArrowRight || keys.KeyD),
});

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' && state.screen === 'title') startRace();
  if (e.code === 'KeyR') {
    if (state.screen === 'finish') startRace();
    else if (state.screen === 'race') resetToTrack(state);
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
canvas.addEventListener('click', () => {
  if (state.screen === 'title') startRace();
});

let state = freshState();
let cameraMode = 'chase';

function startRace() {
  state = freshState();
  state.screen = 'countdown';
  state.countdown = 3.2;
  cameraMode = 'chase';
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const camera = cameraMode === 'finish'
    ? { x: state.car.x + 90, y: state.car.y, zoom: 0.85 }
    : cameraFor(state, cameraMode);
  drawWorld(ctx, state, camera);
  if (state.screen === 'title') drawTitle(ctx);
  else if (state.screen === 'countdown') drawCountdown(ctx, Math.ceil(state.countdown - 0.2));
  else if (state.screen === 'finish') { drawHUD(ctx, state); drawFinish(ctx, state); }
  else drawHUD(ctx, state);
}

// Screenshot scenes: stage synchronously and draw exactly one frame, so a
// headless capture always sees the staged moment.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stagedState(shot);
  state = staged.state;
  cameraMode = staged.camera;
  render();
} else {
  // Live game loop, fixed 60 Hz steps.
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (state.screen === 'countdown') {
        state.countdown -= STEP;
        if (state.countdown <= 0) state.screen = 'race';
      } else if (state.screen === 'race') {
        stepCar(state, input(), STEP);
        state.raceTime += STEP;
        state.lapTime = state.raceTime - state.lapStart;
      }
    }
    render();
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
}
