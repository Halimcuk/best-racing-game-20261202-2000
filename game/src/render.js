// Sunset Coast GP — all drawing: the coastal circuit, the hero car, the HUD and
// the title / countdown / finish screens. Everything is drawn with canvas paths;
// there are no images, no fonts and no network requests.
import { TRACK_WIDTH, TOTAL_LAPS, pts, tan, curve, cum, BOUNDS, TRACK_LENGTH } from './track.js';
import { MAX_SPEED } from './game.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const FONT = 'Arial, Helvetica, sans-serif';

export function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const c = Math.floor((t * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function strokePath(ctx, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx);
  ctx.stroke();
}

/** The world backdrop: grass, ocean and beach along the south, cliffs north-east. */
function drawBackdrop(ctx) {
  ctx.fillStyle = '#55793f';
  ctx.fillRect(-400, -400, 3400, 2500);
  // mown-grass patches, fixed positions so the backdrop never changes
  const patches = [
    [520, 900, 260, 150], [1500, 900, 300, 170], [900, 300, 220, 120],
    [1900, 1000, 240, 130], [600, 300, 180, 110], [1200, 1150, 260, 140],
  ];
  ctx.fillStyle = '#4c7040';
  for (const [x, y, w, h] of patches) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // rocky cliffs hugging the north-east outside of the circuit
  ctx.fillStyle = '#8d7a5c';
  ctx.beginPath();
  ctx.moveTo(2050, 180);
  ctx.lineTo(2560, 220);
  ctx.lineTo(2600, 620);
  ctx.lineTo(2440, 700);
  ctx.lineTo(2400, 420);
  ctx.lineTo(2200, 260);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a6a50';
  ctx.beginPath();
  ctx.moveTo(2150, 300);
  ctx.lineTo(2450, 330);
  ctx.lineTo(2500, 560);
  ctx.lineTo(2380, 600);
  ctx.lineTo(2320, 420);
  ctx.closePath();
  ctx.fill();
  // beach sand along the south straight, then the ocean beyond it
  ctx.fillStyle = '#d8bd85';
  ctx.fillRect(-400, 1470, 3400, 130);
  ctx.fillStyle = '#14557e';
  ctx.fillRect(-400, 1600, 3400, 500);
  ctx.strokeStyle = 'rgba(120, 190, 230, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const y = 1650 + i * 70;
    ctx.beginPath();
    for (let x = -400; x <= 3000; x += 80) ctx.lineTo(x, y + Math.sin(x / 160 + i * 2) * 8);
    ctx.stroke();
  }
  // palm clusters near the beach straight
  drawPalm(ctx, 560, 1520);
  drawPalm(ctx, 1450, 1515);
  drawPalm(ctx, 1980, 1500);
}

function drawPalm(ctx, x, y) {
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 4, y - 26);
  ctx.stroke();
  ctx.fillStyle = '#2f7a33';
  for (let k = 0; k < 5; k += 1) {
    const a = -Math.PI / 2 + (k - 2) * 0.55;
    ctx.beginPath();
    ctx.ellipse(x + 4 + Math.cos(a) * 14, y - 26 + Math.sin(a) * 10, 15, 5, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Kerbs on the outside of the corners, red/white blocks along the track edge. */
function drawKerbs(ctx) {
  for (let i = 0; i < pts.length; i += 6) {
    if (Math.abs(curve[i]) < 0.0016) continue;
    const a = tan[i];
    const side = curve[i] > 0 ? 1 : -1; // outside of the turn
    const nx = -Math.sin(a) * side;
    const ny = Math.cos(a) * side;
    const cx = pts[i][0] + nx * (TRACK_WIDTH / 2 - 2);
    const cy = pts[i][1] + ny * (TRACK_WIDTH / 2 - 2);
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#d63a2f' : '#f2ede2';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillRect(-9, -8, 18, 16);
    ctx.restore();
  }
}

/** Checkered start/finish band across the track at sample 0, plus the gantry. */
function drawStartLine(ctx) {
  const a = tan[0];
  const x0 = pts[0][0];
  const y0 = pts[0][1];
  const w = TRACK_WIDTH / 2;
  const cols = 8;
  const rows = 2;
  const cellW = (w * 2) / cols;
  const cellH = 12;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.rotate(a);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f8f8f8';
      ctx.fillRect(-w + c * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  // gantry posts + banner over the line
  ctx.fillStyle = '#20242a';
  ctx.fillRect(-w - 8, -14, 10, 16);
  ctx.fillRect(w - 2, -14, 10, 16);
  ctx.fillStyle = '#e10600';
  ctx.fillRect(-w - 8, -30, w * 2 + 16, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET COAST GP', 0, -22);
  ctx.restore();
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // wheels
  ctx.fillStyle = '#141414';
  ctx.fillRect(-16, -15, 12, 7);
  ctx.fillRect(8, -15, 12, 7);
  ctx.fillRect(-16, 8, 12, 7);
  ctx.fillRect(8, 8, 12, 7);
  // body: hero red open-wheeler with a white stripe
  ctx.fillStyle = '#e10600';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(14, -8);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-20, -6);
  ctx.lineTo(-20, 6);
  ctx.lineTo(-8, 9);
  ctx.lineTo(14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f8f8f8';
  ctx.fillRect(-6, -2.5, 18, 5);
  // rear wing + nose
  ctx.fillStyle = '#8f0400';
  ctx.fillRect(-24, -11, 5, 22);
  ctx.fillStyle = '#ff5a4d';
  ctx.fillRect(20, -3, 5, 6);
  // cockpit + helmet
  ctx.fillStyle = '#1b1e24';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(-2, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // number 7 on the nose
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 9px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7', 12, 0);
  ctx.restore();
}

/** Chase camera: follows the car with a little lookahead. Wide: the whole circuit. */
export function cameraFor(state, mode) {
  if (mode === 'wide') {
    const bw = BOUNDS.maxX - BOUNDS.minX;
    const bh = BOUNDS.maxY - BOUNDS.minY;
    const zoom = Math.min((VIEW_W - 120) / bw, (VIEW_H - 120) / bh);
    return { x: (BOUNDS.minX + BOUNDS.maxX) / 2, y: (BOUNDS.minY + BOUNDS.maxY) / 2, zoom };
  }
  const car = state.car;
  const look = 0.22;
  return {
    x: car.x + Math.cos(car.angle) * car.speed * look,
    y: car.y + Math.sin(car.angle) * car.speed * look,
    zoom: 1.25,
  };
}

export function drawWorld(ctx, state, camera) {
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawBackdrop(ctx);
  // asphalt
  strokePath(ctx, TRACK_WIDTH, '#3b3e44');
  strokePath(ctx, TRACK_WIDTH - 14, '#34373d');
  // edge lines
  strokePath(ctx, TRACK_WIDTH - 4, 'rgba(255,255,255,0.0)'); // keeps the join round
  ctx.save();
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  trackPath(ctx);
  ctx.stroke();
  ctx.restore();
  // centre dashes, drawn as a second narrower stroke with dashes
  ctx.save();
  ctx.strokeStyle = 'rgba(240,240,240,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  trackPath(ctx);
  ctx.stroke();
  ctx.restore();
  drawKerbs(ctx);
  drawStartLine(ctx);
  // skid marks
  ctx.strokeStyle = 'rgba(10,10,12,0.45)';
  ctx.lineWidth = 4;
  for (const s of state.skid) {
    ctx.globalAlpha = Math.max(0, s.life) * 0.8;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // dust
  for (const d of state.dust) {
    ctx.globalAlpha = Math.max(0, d.life) * 0.5;
    ctx.fillStyle = '#cbb98d';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawCar(ctx, state.car);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export function drawHUD(ctx, state) {
  const lapShow = Math.min(state.lap, TOTAL_LAPS);
  // top-left: lap counter
  panel(ctx, 16, 14, 210, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 40px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${lapShow}/${TOTAL_LAPS}`, 30, 58);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText('SUNSET COAST GP', 30, 78);
  // top-centre: lap + best times (after the finish, show the last lap's time)
  const lapTimeShow = state.finished && state.lapTimes.length > 0
    ? state.lapTimes[state.lapTimes.length - 1]
    : state.lapTime;
  panel(ctx, VIEW_W / 2 - 150, 14, 300, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(`LAP  ${fmtTime(lapTimeShow)}`, VIEW_W / 2, 46);
  ctx.fillStyle = '#9fd6ff';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(`BEST  ${fmtTime(state.bestLap)}`, VIEW_W / 2, 72);
  // top-right: total time
  panel(ctx, VIEW_W - 226, 14, 210, 74);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(fmtTime(state.raceTime), VIEW_W - 30, 46);
  ctx.fillStyle = '#b9c4cf';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText('TOTAL TIME', VIEW_W - 30, 72);
  // bottom-right: big speed readout
  const kmh = Math.round(Math.abs(state.car.speed) * 0.55);
  panel(ctx, VIEW_W - 226, VIEW_H - 104, 210, 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(String(kmh), VIEW_W - 84, VIEW_H - 42);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 42);
  const frac = Math.min(1, Math.abs(state.car.speed) / MAX_SPEED);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(VIEW_W - 210, VIEW_H - 28, 178, 8);
  ctx.fillStyle = frac > 0.85 ? '#e10600' : '#ffd23e';
  ctx.fillRect(VIEW_W - 210, VIEW_H - 28, 178 * frac, 8);
  // minimap, bottom-left
  const mw = 200;
  const mh = 132;
  const mx = 16;
  const my = VIEW_H - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const bw = BOUNDS.maxX - BOUNDS.minX;
  const bh = BOUNDS.maxY - BOUNDS.minY;
  const sc = Math.min((mw - 24) / bw, (mh - 24) / bh);
  const ox = mx + (mw - bw * sc) / 2;
  const oy = my + (mh - bh * sc) / 2;
  ctx.strokeStyle = '#dfe6ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const px = ox + (pts[i][0] - BOUNDS.minX) * sc;
    const py = oy + (pts[i][1] - BOUNDS.minY) * sc;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  // start tick on the minimap
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + (pts[0][0] - BOUNDS.minX) * sc - 5, oy + (pts[0][1] - BOUNDS.minY) * sc);
  ctx.lineTo(ox + (pts[0][0] - BOUNDS.minX) * sc + 5, oy + (pts[0][1] - BOUNDS.minY) * sc);
  ctx.stroke();
  // car dot
  ctx.fillStyle = '#e10600';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (state.car.x - BOUNDS.minX) * sc, oy + (state.car.y - BOUNDS.minY) * sc, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // warnings
  ctx.textAlign = 'center';
  if (state.offTrack) {
    ctx.fillStyle = '#ffb02e';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('OFF TRACK — SLOWING DOWN', VIEW_W / 2, 128);
  } else if (state.wrongWay) {
    ctx.fillStyle = '#ff4d4d';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText('WRONG WAY!', VIEW_W / 2, 128);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('Arrows / WASD to drive · R back to track', VIEW_W / 2, VIEW_H - 14);
}

export function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('MAKE.FUN PRESENTS', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 84px ${FONT}`;
  ctx.fillText('SUNSET COAST GP', VIEW_W / 2, 290);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('3 laps around the cliff coast circuit — beach straight, hairpin, S-curves', VIEW_W / 2, 340);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('Press ENTER to start', VIEW_W / 2, 440);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → / A D steer · R back to track', VIEW_W / 2, 490);
}

export function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 120px ${FONT}`;
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 40);
}

export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // panel on the right half, so the car and the checkered line stay visible
  const px = VIEW_W - 620;
  const cx = px + 290;
  panel(ctx, px, 130, 580, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('FINISH!', cx, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(`TOTAL TIME  ${fmtTime(state.raceTime)}`, cx, 290);
  ctx.fillStyle = '#9fd6ff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(`BEST LAP  ${fmtTime(state.bestLap)}`, cx, 335);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = `600 20px ${FONT}`;
  state.lapTimes.forEach((t, i) => {
    ctx.fillText(`Lap ${i + 1}   ${fmtTime(t)}`, cx, 375 + i * 30);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('Press R to race again', cx, 510);
}

export { TRACK_LENGTH };
