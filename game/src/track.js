// Sunset Coast GP — the circuit. One closed loop with a strong identity: a beach
// start/finish straight, a cliff climb on the east side, a tight hairpin at the
// north-east, S-curves across the north and a downhill sweeper back west.
// The centreline is a closed Catmull-Rom spline through fixed control points, so
// the track is identical on every run: no randomness anywhere in the geometry.
export const TRACK_WIDTH = 96;
export const TOTAL_LAPS = 3;

// Control points, world units, y grows downwards. The loop runs clockwise.
const CONTROL = [
  [300, 1400], [700, 1400], [1200, 1390], [1700, 1360], [2050, 1280],
  [2280, 1080], [2350, 800], [2300, 520], [2120, 380], [1900, 420],
  [1750, 600], [1500, 520], [1250, 640], [1000, 520], [760, 560],
  [480, 700], [320, 950], [300, 1200],
];

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampled centreline: pts[i] = [x, y], cum[i] = distance along the track to i,
// tan[i] = heading angle at i, curve[i] = signed curvature (rad per unit length).
export const pts = [];
export const cum = [0];
export const tan = [];
export const curve = [];
{
  const n = CONTROL.length;
  for (let i = 0; i < SAMPLES; i += 1) {
    const seg = (i / SAMPLES) * n;
    const s = Math.floor(seg) % n;
    const t = seg - Math.floor(seg);
    pts.push(catmullRom(CONTROL[(s - 1 + n) % n], CONTROL[s], CONTROL[(s + 1) % n], CONTROL[(s + 2) % n], t));
  }
  for (let i = 1; i <= SAMPLES; i += 1) {
    const a = pts[i - 1];
    const b = pts[i % SAMPLES];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  for (let i = 0; i < SAMPLES; i += 1) {
    const a = pts[(i - 1 + SAMPLES) % SAMPLES];
    const b = pts[(i + 1) % SAMPLES];
    tan.push(Math.atan2(b[1] - a[1], b[0] - a[0]));
  }
  for (let i = 0; i < SAMPLES; i += 1) {
    let d = tan[(i + 1) % SAMPLES] - tan[(i - 1 + SAMPLES) % SAMPLES];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ds = cum[i + 1] - cum[Math.max(0, i - 1)] || 1;
    curve.push(d / ds);
  }
}

export const TRACK_LENGTH = cum[SAMPLES];
export const START_INDEX = 0;

// Bounding box of the whole circuit, for the wide camera and the minimap.
export const BOUNDS = pts.reduce(
  (b, p) => ({ minX: Math.min(b.minX, p[0]), maxX: Math.max(b.maxX, p[0]), minY: Math.min(b.minY, p[1]), maxY: Math.max(b.maxY, p[1]) }),
  { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity },
);

/** Nearest centreline sample to (x, y), searching a window around `hint`. */
export function nearestIndex(x, y, hint) {
  const W = 48;
  let best = hint;
  let bestD = Infinity;
  for (let k = -W; k <= W; k += 1) {
    const i = (hint + k + SAMPLES) % SAMPLES;
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Signed lateral offset from the centreline at sample i (positive = left of travel). */
export function lateralOffset(x, y, i) {
  const dx = x - pts[i][0];
  const dy = y - pts[i][1];
  const a = tan[i];
  return -dx * Math.sin(a) + dy * Math.cos(a);
}

/** Distance along the track (0..TRACK_LENGTH) of sample i. */
export function distanceAt(i) {
  return cum[((i % SAMPLES) + SAMPLES) % SAMPLES];
}

/** Sample index at a given distance along the track. */
export function indexAtDistance(d) {
  let dd = ((d % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0;
  let hi = SAMPLES;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < dd) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}
