// Fo.Ro Living — massing data and 2D geometry (pure JS: no three.js, testable in node).
//
// The building is described as DISCS. Every residential "trunk" is a disc (terrace-edge radius r,
// glazing radius rg, top storey); three clusters A, B, C of fused discs (front row large / small /
// large, a back row, two big core discs) plus two low gap trunks form the gently curved row.
// The trunk centres are DERIVED from the terrace lobes of the real floor plans (least-squares
// circles through the terrace railings), so a staged unit sits exactly on its trunk(s).
// The base (retail at ground, offices at +1) is a set of big discs per level; the glazing radius of
// a service bay equals the radius of the glazed bow of that service layout.
import { getSpace, pointInPolygon, distToBoundary } from '../../data/layouts.js';

export const TAU = Math.PI * 2;

/** Storey model: 12 levels above ground; levels 1–2 = base; residential 3…12; roofs up to 40.5 m. */
export const LEVELS = {
  count: 12,
  base: 2,
  baseHeight: 9.0,
  floorHeight: 3.15,
  roofY: 9.0 + 10 * 3.15,
  slab: 0.34, // slab thickness (soffit = floorY − slab)
  deckDrop: 0.04, // generic deck surface sits this much below the finished floor of a staged space
};
/** y of the finished floor of level n (1-based; 13 = roof of the 12-storey trunks). */
export const floorY = (n) => (n <= 1 ? 0 : n === 2 ? 5 : LEVELS.baseHeight + (n - 3) * LEVELS.floorHeight);

/** Rotation about +Y by `yaw` (three.js convention) of the plan vector (x, z). */
export const rotY = (x, z, yaw) => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x * c + z * s, -x * s + z * c];
};
/** Plan angle of a direction: 0 = +z (main front), +90° = +x. rotY(·, yaw) adds yaw to it. */
export const ang = (x, z) => Math.atan2(x, z);

// ── clusters and trunks ─────────────────────────────────────────────────────────────────────────
export const CLUSTERS = {
  A: { id: 'A', x: -32.5, z: 1.0, yaw: 0.1 },
  B: { id: 'B', x: 0, z: 0, yaw: 0 },
  C: { id: 'C', x: 32.5, z: 1.0, yaw: -0.1 },
};

// [id, cluster, local x, local z, r (terrace edge), terrace depth, top storey, kind]
// local frame of a cluster: +x along the row, +z towards the plaza. Offsets between the front
// trunks reproduce the lobe offsets of the real plans (A26, A33, B29, B30, C26).
const TRUNK_ROWS = [
  // cluster A — front: large / small / large
  ['A1', 'A', -8.84, 8.56, 5.19, 2.1, 12, 'front'],
  ['A2', 'A', 0.0, 6.0, 4.05, 1.6, 11, 'front'],
  ['A3', 'A', 8.86, 6.97, 4.97, 2.0, 12, 'front'],
  ['A4', 'A', -8.8, -6.4, 5.0, 2.0, 11, 'back'],
  ['A5', 'A', 0.2, -4.4, 4.0, 1.6, 10, 'back'],
  ['A6', 'A', 8.9, -6.0, 5.1, 2.0, 12, 'back'],
  ['A7', 'A', -4.5, 0.6, 6.9, 0.5, 12, 'core'],
  ['A8', 'A', 4.5, 0.6, 6.9, 0.5, 12, 'core'],
  // cluster B — front: small / large / small
  ['B1', 'B', -8.89, 5.06, 4.2, 1.7, 10, 'front'],
  ['B2', 'B', 0.0, 8.2, 5.3, 2.1, 12, 'front'],
  ['B3', 'B', 8.8, 6.27, 4.05, 1.6, 11, 'front'],
  ['B4', 'B', -8.9, -6.0, 5.1, 2.0, 11, 'back'],
  ['B5', 'B', 0.0, -5.2, 4.6, 1.8, 12, 'back'],
  ['B6', 'B', 8.9, -6.2, 5.0, 2.0, 10, 'back'],
  ['B7', 'B', -4.5, 0.4, 6.9, 0.5, 12, 'core'],
  ['B8', 'B', 4.5, 0.4, 6.9, 0.5, 12, 'core'],
  // cluster C — front: large / small / large; C5 is the back lobe of the through unit C26
  ['C1', 'C', -8.9, 8.1, 5.2, 2.1, 12, 'front'],
  ['C2', 'C', 0.0, 6.5, 4.39, 1.7, 10, 'front'],
  ['C3', 'C', 8.9, 7.9, 5.3, 2.1, 11, 'front'],
  ['C4', 'C', -8.9, -5.8, 5.1, 2.0, 12, 'back'],
  ['C5', 'C', 0.28, -2.04, 3.86, 1.5, 10, 'back'],
  ['C6', 'C', 8.9, -6.0, 5.0, 2.0, 11, 'back'],
  ['C7', 'C', -5.2, 1.6, 6.2, 0.5, 12, 'core'],
  ['C8', 'C', 5.2, 1.6, 6.2, 0.5, 11, 'core'],
];
// low recessed trunks that fill the gaps between the groups (world coordinates)
const GAP_ROWS = [
  ['G1', 'AB', -16.25, 2.6, 4.2, 1.5, 8, 'gap'],
  ['G2', 'BC', 16.25, 3.0, 4.2, 1.5, 9, 'gap'],
];

/** Trunks in WORLD coordinates. `facing` = plan angle (rad, 0 = +z) the trunk looks at. */
export const TRUNKS = [
  ...TRUNK_ROWS.map(([id, cluster, lx, lz, r, depth, top, kind], i) => {
    const c = CLUSTERS[cluster];
    const [dx, dz] = rotY(lx, lz, c.yaw);
    return { id, cluster, x: c.x + dx, z: c.z + dz, r, rg: r - depth, top, bottom: 3, kind, facing: c.yaw + (kind === 'back' ? Math.PI : 0), seed: i * 17 + 3, local: [lx, lz] };
  }),
  ...GAP_ROWS.map(([id, cluster, x, z, r, depth, top, kind], i) => ({ id, cluster, x, z, r, rg: r - depth, top, bottom: 3, kind, facing: 0, seed: 500 + i * 31, local: [x, z] })),
];
export const trunkById = (id) => TRUNKS.find((t) => t.id === id) || null;
for (const c of Object.values(CLUSTERS)) c.trunks = TRUNKS.filter((t) => t.cluster === c.id).map((t) => t.id);

// ── 2D circle geometry ──────────────────────────────────────────────────────────────────────────
const norm = (a) => ((a % TAU) + TAU) % TAU;

/**
 * Exposed arcs of circle `d` (radius d[key]) with respect to the discs `others` (radius o[key]).
 * θ convention: point = (x + r cos θ, z + r sin θ). Returns [[a0, a1], …] with a0 < a1 (a1 may
 * exceed 2π for the arc that wraps); a fully exposed circle returns [[0, 2π]] with .full = true.
 */
export function exposedArcs(d, others, key = 'r') {
  const r = d[key];
  const cov = [];
  for (const o of others) {
    if (o === d) continue;
    const ro = o[key];
    const dx = o.x - d.x;
    const dz = o.z - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= r + ro - 1e-6) continue;
    if (dist <= ro - r) return []; // swallowed
    if (dist <= r - ro) continue; // o inside d
    const c = Math.atan2(dz, dx);
    const h = Math.acos(Math.min(1, Math.max(-1, (dist * dist + r * r - ro * ro) / (2 * dist * r))));
    let a0 = norm(c - h);
    const a1 = a0 + 2 * h;
    if (a1 > TAU) cov.push([a0, TAU], [0, a1 - TAU]);
    else cov.push([a0, a1]);
  }
  if (!cov.length) {
    const full = [[0, TAU]];
    full.full = true;
    return full;
  }
  cov.sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const c of cov) {
    const last = merged[merged.length - 1];
    if (last && c[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], c[1]);
    else merged.push([c[0], c[1]]);
  }
  const out = [];
  let prev = 0;
  for (const m of merged) {
    if (m[0] > prev + 1e-6) out.push([prev, m[0]]);
    prev = Math.max(prev, m[1]);
  }
  if (prev < TAU - 1e-6) out.push([prev, TAU]);
  // join the arc that wraps through θ = 0
  if (out.length > 1 && out[0][0] < 1e-6 && out[out.length - 1][1] > TAU - 1e-6) {
    const first = out.shift();
    out[out.length - 1][1] = TAU + first[1];
  } else if (out.length === 1 && out[0][0] < 1e-6 && out[0][1] > TAU - 1e-6) out[0].full = true;
  return out;
}

/** Radius of the power cell of disc d (clipped by the radical axes with `others`) in direction θ. */
export function cellRadius(d, others, theta, key = 'r') {
  const r = d[key];
  let rho = r;
  const ex = Math.cos(theta);
  const ez = Math.sin(theta);
  for (const o of others) {
    if (o === d) continue;
    const ro = o[key];
    const dx = o.x - d.x;
    const dz = o.z - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= r + ro || dist < 1e-6) continue;
    const h = (dist * dist + r * r - ro * ro) / (2 * dist);
    const cos = (ex * dx + ez * dz) / dist;
    if (cos > 1e-6) rho = Math.min(rho, Math.max(0.05, h) / cos + 0.03); // 3 cm overlap hides the seams between cells
  }
  return rho;
}

/** Angles of an arc [a0, a1] tessellated with steps of at most `step` radians. */
export function arcAngles(a0, a1, step) {
  const n = Math.max(1, Math.ceil((a1 - a0) / step - 1e-6));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(a0 + ((a1 - a0) * i) / n);
  return out;
}

/** Sorted polar outline of the power cell: [{ a, rho }] covering 0…2π (first angle repeated at +2π). */
export function cellOutline(d, others, step, key = 'r') {
  const set = new Set();
  const n = Math.max(8, Math.ceil(TAU / step));
  for (let i = 0; i < n; i++) set.add(+((i / n) * TAU).toFixed(6));
  for (const [a0, a1] of exposedArcs(d, others, key)) {
    set.add(+norm(a0).toFixed(6));
    set.add(+norm(a1).toFixed(6));
  }
  const angles = [...set].filter((a) => a < TAU - 1e-5).sort((p, q) => p - q);
  const out = angles.map((a) => ({ a, rho: cellRadius(d, others, a, key) }));
  out.push({ a: out[0].a + TAU, rho: out[0].rho });
  return out;
}

/** Outer boundary polygon of the union of discs (radius = d[key] − inset). → { points:[[x,z]…], area } */
export function unionOutline(discs, inset = 0, step = 0.12, key = 'r') {
  const ds = discs.map((d) => ({ x: d.x, z: d.z, r: d[key] - inset }));
  const arcs = [];
  ds.forEach((d, i) => {
    for (const [a0, a1] of exposedArcs(d, ds, 'r')) arcs.push({ i, a0, a1, used: false });
  });
  const P = (arc, a) => [ds[arc.i].x + ds[arc.i].r * Math.cos(a), ds[arc.i].z + ds[arc.i].r * Math.sin(a)];
  let best = null;
  for (const start of arcs) {
    if (start.used) continue;
    const pts = [];
    let arc = start;
    let guard = 0;
    while (arc && !arc.used && guard++ < 200) {
      arc.used = true;
      const angles = arcAngles(arc.a0, arc.a1, step / Math.max(1, ds[arc.i].r / 5));
      for (let k = 0; k < angles.length - 1; k++) pts.push(P(arc, angles[k]));
      const end = P(arc, arc.a1);
      let next = null;
      let bestD = 0.25;
      for (const cand of arcs) {
        const s = P(cand, cand.a0);
        const dd = Math.hypot(s[0] - end[0], s[1] - end[1]);
        if (dd < bestD) {
          bestD = dd;
          next = cand;
        }
      }
      if (!next || next === start) break;
      arc = next;
    }
    let area = 0;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k];
      const b = pts[(k + 1) % pts.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    area = Math.abs(area) / 2;
    if (!best || area > best.area) best = { points: pts, area };
  }
  return best || { points: [], area: 0 };
}

/** Least-squares circle (Kåsa) through points [[x, z], …] → { x, z, r, maxDev }. */
export function fitCircle(pts) {
  let sx = 0, sz = 0, sxx = 0, szz = 0, sxz = 0, sxr = 0, szr = 0, sr = 0;
  const n = pts.length;
  for (const [x, z] of pts) {
    const q = x * x + z * z;
    sx += x; sz += z; sxx += x * x; szz += z * z; sxz += x * z; sxr += x * q; szr += z * q; sr += q;
  }
  // normal equations of  a x + b z + c = −(x² + z²)
  const A = [
    [sxx, sxz, sx],
    [sxz, szz, sz],
    [sx, sz, n],
  ];
  const B = [-sxr, -szr, -sr];
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det3(A);
  const col = (k) => A.map((row, i) => row.map((v, j) => (j === k ? B[i] : v)));
  const a = det3(col(0)) / D;
  const b = det3(col(1)) / D;
  const c = det3(col(2)) / D;
  const cx = -a / 2;
  const cz = -b / 2;
  const r = Math.sqrt(Math.max(0, cx * cx + cz * cz - c));
  let maxDev = 0;
  for (const [x, z] of pts) maxDev = Math.max(maxDev, Math.abs(Math.hypot(x - cx, z - cz) - r));
  return { x: cx, z: cz, r, maxDev };
}

// ── base discs (levels 1 and 2) ─────────────────────────────────────────────────────────────────
function bowOf(id) {
  const s = getSpace(id);
  if (!s) return null;
  const pts = [];
  for (const room of s.rooms) for (const w of room.windows || []) if (w.kind !== 'fixed') pts.push(w.a, w.b);
  if (pts.length < 3) return null;
  const zMax = Math.max(...pts.map((p) => p[1]));
  const zMin = Math.min(...pts.map((p) => p[1]));
  const front = pts.filter((p) => p[1] > zMin + (zMax - zMin) * 0.0 - 1e-6);
  const c = fitCircle(front);
  const angs = front.map((p) => ang(p[0] - c.x, p[1] - c.z));
  const mid = (Math.max(...angs) + Math.min(...angs)) / 2;
  return { ...c, mid, half: (Math.max(...angs) - Math.min(...angs)) / 2 };
}
const BOWS = { lobby: bowOf('lobby'), locker: bowOf('locker'), coworking: bowOf('coworking'), palestra: bowOf('palestra'), relax: bowOf('relax') };
const bowR = (id, fallback) => BOWS[id]?.r || fallback;

/** Base discs: rg = glazing radius, r = slab edge of the roof above that level. */
export const BASE_DISCS = [
  { id: 'P1A', level: 1, x: -32.5, z: 0.5, rg: 19.0, over: 1.8 },
  { id: 'P1B', level: 1, x: 0, z: -2.5, rg: bowR('lobby', 20.7), over: 1.8, bay: 'lobby', dir: 0 },
  { id: 'P1C', level: 1, x: 32.5, z: 0.5, rg: 19.0, over: 1.8 },
  { id: 'P1bc', level: 1, x: 19.5, z: 6.5, rg: bowR('locker', 10.0), over: 1.8, bay: 'locker', dir: -0.26 },
  { id: 'P2A', level: 2, x: -32.5, z: 0.5, rg: bowR('coworking', 17.0), over: 1.5, bay: 'coworking', dir: -0.3 },
  { id: 'P2B', level: 2, x: 0, z: -3.0, rg: 16.6, over: 1.5 },
  { id: 'P2C', level: 2, x: 32.5, z: 0.5, rg: bowR('palestra', 17.7), over: 1.5, bay: 'palestra', dir: 0.12 },
  { id: 'P2bc', level: 2, x: 18.6, z: 3.8, rg: bowR('relax', 10.95), over: 1.5, bay: 'relax', dir: -0.33 },
  { id: 'P2ab', level: 2, x: -16.25, z: 2.2, rg: 9.6, over: 1.5 },
].map((d, i) => ({ ...d, r: d.rg + d.over, seed: 900 + i * 13, kind: 'base' }));
export const baseDiscsAt = (level) => BASE_DISCS.filter((d) => d.level === level);

/** Discs present at residential level n: storey discs (top ≥ n) and roof discs (top === n − 1). */
export function discsAt(n) {
  return {
    storey: TRUNKS.filter((t) => n >= t.bottom && t.top >= n),
    roof: TRUNKS.filter((t) => t.top === n - 1),
  };
}

// ── staging ("posizione indicativa") ────────────────────────────────────────────────────────────
// which trunks each unit sits on (large lobe ↔ larger trunk) and on which storey
const UNIT_PLAN = {
  C21: { trunks: ['C3'], floor: 4 },
  A26: { trunks: ['A1', 'A2'], floor: 5 },
  B29: { trunks: ['B2', 'B1'], floor: 6 },
  C26: { trunks: ['C2', 'C5'], floor: 7 },
  A33: { trunks: ['A3', 'A2'], floor: 8 },
  B30: { trunks: ['B2', 'B3'], floor: 9 },
  A39: { trunks: ['A1'], floor: 10 },
};
const SERVICE_PLAN = {
  lobby: { bay: 'P1B', floor: 1 },
  locker: { bay: 'P1bc', floor: 1 },
  coworking: { bay: 'P2A', floor: 2 },
  palestra: { bay: 'P2C', floor: 2 },
  relax: { bay: 'P2bc', floor: 2 },
  rooftop: { cluster: 'B', floor: 13, roof: true },
  putting: { cluster: 'C', floor: 13, roof: true },
};

/** Terrace lobes of a unit layout: least-squares circle through each terrace railing. */
export function unitLobes(space) {
  const lobes = [];
  for (const room of space.rooms) {
    if (room.type !== 'terrace' || !room.railing || room.railing.length < 3) continue;
    lobes.push({ room: room.id, ...fitCircle(room.railing) });
  }
  return lobes.sort((a, b) => b.r - a.r);
}

const toWorld = (p, st) => {
  const [x, z] = rotY(p[0], p[1], st.rotationY);
  return [st.origin[0] + x, st.origin[1] + z];
};
const bearingOf = (rotationY) => ((Math.atan2(Math.sin(rotationY), -Math.cos(rotationY)) * 180) / Math.PI + 360) % 360;

function stageUnit(id, plan) {
  const space = getSpace(id);
  const trunks = plan.trunks.map(trunkById);
  const st = { id, kind: 'unit', cluster: trunks[0].cluster, trunk: trunks[0].id, trunks: plan.trunks.slice(), floor: plan.floor, cutFloor: plan.floor, y: floorY(plan.floor), fitError: 0, lobes: [] };
  const lobes = space ? unitLobes(space) : [];
  if (lobes.length >= 2 && trunks.length >= 2) {
    // rigid 2D fit (rotation + translation) of the two lobe centres to the two trunk centres
    const [p1, p2] = lobes;
    const [q1, q2] = trunks;
    st.rotationY = ang(q2.x - q1.x, q2.z - q1.z) - ang(p2.x - p1.x, p2.z - p1.z);
    const m = rotY((p1.x + p2.x) / 2, (p1.z + p2.z) / 2, st.rotationY);
    st.origin = [(q1.x + q2.x) / 2 - m[0], (q1.z + q2.z) / 2 - m[1]];
  } else {
    st.rotationY = trunks[0].facing;
    const p = lobes[0] || { x: 0, z: 0 };
    const m = rotY(p.x, p.z, st.rotationY);
    st.origin = [trunks[0].x - m[0], trunks[0].z - m[1]];
  }
  lobes.slice(0, trunks.length).forEach((l, i) => {
    const w = toWorld([l.x, l.z], st);
    const err = Math.hypot(w[0] - trunks[i].x, w[1] - trunks[i].z);
    st.fitError = Math.max(st.fitError, err);
    st.lobes.push({ room: l.room, trunk: trunks[i].id, x: w[0], z: w[1], r: l.r, error: err });
  });
  st.bearing = bearingOf(st.rotationY);
  // world footprint of the dwelling (outer face of the perimeter walls) and of everything incl. terraces
  const shell = space?.shell || [];
  st.shell = shell.map((p) => toWorld(p, st));
  let cx = 0, cz = 0, k = 0;
  for (const room of space?.rooms || []) for (const p of room.poly) { const w = toWorld(p, st); cx += w[0]; cz += w[1]; k++; }
  st.focus = k ? [cx / k, cz / k] : [trunks[0].x, trunks[0].z];
  return st;
}

function stageBay(id, plan) {
  const disc = BASE_DISCS.find((d) => d.id === plan.bay);
  const bow = BOWS[id];
  const st = { id, kind: 'service', bay: disc.id, trunk: disc.id, floor: plan.floor, cutFloor: plan.floor, y: floorY(plan.floor), fitError: 0 };
  // the exposed glazing arc of the bay that contains the wanted direction; keep the bow inside it
  const half = (bow?.half ?? 0.45) + 0.012;
  let dir = disc.dir ?? 0;
  const arcs = exposedArcs(disc, baseDiscsAt(disc.level), 'rg');
  if (!arcs.full) {
    const th = Math.PI / 2 - dir;
    let bestArc = null;
    for (const [a0, a1] of arcs) {
      for (const off of [-TAU, 0, TAU]) {
        const lo = a0 + off, hi = a1 + off;
        const d0 = th < lo ? lo - th : th > hi ? th - hi : 0;
        if (!bestArc || d0 < bestArc.d0) bestArc = { lo, hi, d0 };
      }
    }
    if (bestArc) {
      const lo = bestArc.lo + half, hi = bestArc.hi - half;
      const t2 = lo > hi ? (bestArc.lo + bestArc.hi) / 2 : Math.min(hi, Math.max(lo, th));
      st.margin = (bestArc.hi - bestArc.lo) / 2 - half;
      dir = Math.PI / 2 - t2;
    }
  }
  st.dir = dir;
  st.half = half;
  st.rotationY = dir - (bow?.mid ?? 0);
  const c = rotY(bow?.x ?? 0, bow?.z ?? 0, st.rotationY);
  st.origin = [disc.x - c[0], disc.z - c[1]];
  st.bearing = bearingOf(st.rotationY);
  st.bowRadius = bow?.r ?? disc.rg;
  const space = getSpace(id);
  let cx = 0, cz = 0, k = 0;
  for (const room of space?.rooms || []) for (const p of room.poly) { const w = toWorld(p, st); cx += w[0]; cz += w[1]; k++; }
  st.focus = k ? [cx / k, cz / k] : [disc.x + Math.sin(dir) * disc.rg * 0.7, disc.z + Math.cos(dir) * disc.rg * 0.7];
  st.outline = (space?.rooms || []).map((room) => room.poly.map((p) => toWorld(p, st)));
  return st;
}

const DECK_INSET = 0.55;
function stageRoof(id, plan) {
  const cl = CLUSTERS[plan.cluster];
  const members = TRUNKS.filter((t) => t.cluster === cl.id && t.top === plan.floor - 1);
  const { points, area } = unionOutline(members, DECK_INSET, 0.1);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const local0 = points.map((p) => rotY(p[0], p[1], -cl.yaw));
  for (const p of local0) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]); }
  const lc = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const centre = rotY(lc[0], lc[1], cl.yaw);
  const y = floorY(plan.floor) + ROOF_RAISE;
  return {
    id, kind: 'service', roof: true, cluster: cl.id, trunk: members[0]?.id, trunks: members.map((t) => t.id), floor: plan.floor, cutFloor: plan.floor,
    y, rotationY: cl.yaw, origin: centre, focus: centre, bearing: bearingOf(cl.yaw), fitError: 0,
    deck: { outline: local0.map((p) => [+(p[0] - lc[0]).toFixed(3), +(p[1] - lc[1]).toFixed(3)]), trunks: members.map((t) => t.id), y: +y.toFixed(3), area: +area.toFixed(1), center: [+centre[0].toFixed(3), +centre[1].toFixed(3)], rotationY: cl.yaw },
  };
}
/** Roof decks are finished this much above the structural storey level (insulation + paving). */
export const ROOF_RAISE = 0.16;

export const STAGING = {};
for (const [id, plan] of Object.entries(UNIT_PLAN)) STAGING[id] = stageUnit(id, plan);
for (const [id, plan] of Object.entries(SERVICE_PLAN)) STAGING[id] = plan.roof ? stageRoof(id, plan) : stageBay(id, plan);

/** Indicative staging of the 7 units ("posizione indicativa", NOT a published fact). */
export const UNIT_STAGING = Object.fromEntries(Object.keys(UNIT_PLAN).map((id) => [id, STAGING[id]]));
/** Where each shared service sits (indicative). */
export const SERVICE_STAGING = Object.fromEntries(Object.keys(SERVICE_PLAN).map((id) => [id, STAGING[id]]));

/** Usable roof decks inside the crown ring, in the LOCAL frame in which that space is mounted. */
export const ROOF_DECKS = { rooftop: STAGING.rooftop.deck, putting: STAGING.putting.deck };

/**
 * What a mounted space replaces. → Map `${level}:${discId}` → { id, full } for trunks
 * (full = the terrace sector too, otherwise only glazing + cap of that cell).
 */
export const MOUNT_CELLS = new Map();
for (const st of Object.values(UNIT_STAGING)) {
  const { storey } = discsAt(st.floor);
  for (const t of storey) {
    const full = st.trunks.includes(t.id);
    let hit = full;
    if (!hit && st.shell.length > 2) {
      const p = [t.x, t.z];
      hit = pointInPolygon(p, st.shell) || distToBoundary(p, st.shell).distance < t.rg - 0.25;
    }
    if (hit) MOUNT_CELLS.set(`${st.floor}:${t.id}`, { id: st.id, full });
  }
}
for (const id of ['rooftop', 'putting']) for (const t of STAGING[id].trunks) MOUNT_CELLS.set(`${STAGING[id].floor}:${t}`, { id, full: true });

/** Service bay that owns the glazing of base disc `d` in direction θ (geometry convention), or null. */
export function bayAt(d, theta) {
  if (!d.bay) return null;
  const st = STAGING[d.bay];
  const a = Math.PI / 2 - theta; // plan angle
  let diff = norm(a - st.dir + Math.PI) - Math.PI;
  return Math.abs(diff) <= st.half ? d.bay : null;
}

export const SITE = {
  shadowCenter: [0, 20, 2],
  shadowRadius: 74,
  footprint: { minX: -56, maxX: 56, minZ: -28, maxZ: 24.5 },
};
