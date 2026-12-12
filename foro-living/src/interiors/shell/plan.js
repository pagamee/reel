// Plan analysis: turns the room polygons of a layout (wall centre lines, shared edges) into wall
// RUNS with their neighbours, thicknesses, mitred inner / outer faces and openings (doors, windows,
// glazing, entrance). Everything the shell builder needs to extrude real walls.
import { isOpenAir, distToBoundary, WALL } from '../../data/layouts.js';
import { positive, lineHit, rayToPoly } from './geom.js';

const EPS = 0.02;
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nodeKey = (p) => `${Math.round(p[0] * 40)}_${Math.round(p[1] * 40)}`;

export const DOOR_HEAD = 2.2;
export const LOWERED = 0.4; // drop of the lowered ceilings over hatched rooms / zones

/**
 * analysePlan(space) → {
 *   rooms: [{ def, id, open, poly (positive area), H, ceil, runs:[run…] }], byId: Map,
 *   walls: [{ run, back, R, S, kind:'interior'|'facade'|'perimeter', a, b, d, n, len, tIn, tOut,
 *             pA, pB (inner face ends, R side), qA, qB (other face ends), openings:[…] }],
 *   nodes: Map<key, [{ wall, end:'a'|'b' }]>, issues: [string] }
 * run = { room, a, b, d:[dx,dz], n:[nx,nz] (into the room), len, nb (room | null), kind, tIn,
 *         pA, pB (ends of the room-side face), sA, sB (their abscissae along a→b), wall, flip }
 * opening = { s0, s1 (along the wall's a→b), y0, y1, kind:'door'|'glazing'|'window'|'entrance',
 *             door?, from? (declaring room), win?, room? (room that declares the window),
 *             curtain?, sliders?: [{ s0, s1, door }] }
 */
export function analysePlan(space) {
  const issues = [];
  const rooms = space.rooms.map((def, index) => {
    const H = def.height || space.ceiling || 2.8;
    return { def, id: def.id, index, open: isOpenAir(def), poly: positive(def.poly), H, ceil: def.hatched ? H - LOWERED : H, runs: [] };
  });
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const interior = rooms.filter((r) => !r.open);

  // 1 ── atomic pieces of every interior edge (split at the vertices of the other rooms) + neighbour
  for (const r of interior) {
    const pieces = [];
    const n = r.poly.length;
    for (let i = 0; i < n; i++) {
      const a = r.poly[i], b = r.poly[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const ts = [1];
      for (const o of rooms) {
        if (o === r) continue;
        for (const v of o.poly) {
          const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dz) / (len * len);
          if (t * len < EPS || (1 - t) * len < EPS) continue;
          if (Math.hypot(v[0] - (a[0] + dx * t), v[1] - (a[1] + dz * t)) < EPS) ts.push(t);
        }
      }
      ts.sort((x, y) => x - y);
      let prev = 0;
      for (const t of ts) {
        if (t < 1 && (t - prev) * len < EPS) continue;
        if ((t - prev) * len < 1e-4) continue;
        pieces.push({ a: lerp2(a, b, prev), b: lerp2(a, b, t) });
        prev = t;
      }
    }
    for (const p of pieces) {
      const mid = lerp2(p.a, p.b, 0.5);
      let nb = null;
      for (const o of rooms) {
        if (o === r) continue;
        if (distToBoundary(mid, o.poly).distance > EPS) continue;
        if (distToBoundary(p.a, o.poly).distance > EPS * 2 || distToBoundary(p.b, o.poly).distance > EPS * 2) continue;
        if (!nb || (nb.open && !o.open)) nb = o;
      }
      p.nb = nb;
      const l = dist2(p.a, p.b);
      p.d = [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l];
    }
    // 2 ── merge collinear pieces with the same neighbour into runs (start at a break)
    const m = pieces.length;
    const same = (p, q) => p.nb === q.nb && Math.abs(p.d[0] * q.d[1] - p.d[1] * q.d[0]) < 0.012 && p.d[0] * q.d[0] + p.d[1] * q.d[1] > 0;
    let start = 0;
    for (let i = 0; i < m; i++) {
      if (!same(pieces[(i - 1 + m) % m], pieces[i])) {
        start = i;
        break;
      }
    }
    for (let k = 0; k < m; k++) {
      const p = pieces[(start + k) % m];
      const last = r.runs[r.runs.length - 1];
      if (last && k > 0 && same(last._last, p)) {
        last.b = p.b;
        last._last = p;
      } else r.runs.push({ room: r, a: p.a, b: p.b, nb: p.nb, _last: p });
    }
    for (const run of r.runs) {
      delete run._last;
      run.len = dist2(run.a, run.b);
      run.d = [(run.b[0] - run.a[0]) / run.len, (run.b[1] - run.a[1]) / run.len];
      run.n = [-run.d[1], run.d[0]];
      run.kind = !run.nb ? 'perimeter' : run.nb.open ? 'facade' : 'interior';
      run.tIn = run.kind === 'interior' ? WALL.interior / 2 : WALL.exterior / 2;
    }
  }

  // 3 ── mitred room-side faces (the inset polygon of the room)
  for (const r of interior) {
    const m = r.runs.length;
    for (let i = 0; i < m; i++) {
      const ri = r.runs[i], rj = r.runs[(i + 1) % m];
      const V = ri.b;
      const oi = [ri.a[0] + ri.n[0] * ri.tIn, ri.a[1] + ri.n[1] * ri.tIn];
      const oj = [rj.a[0] + rj.n[0] * rj.tIn, rj.a[1] + rj.n[1] * rj.tIn];
      let P = m > 1 ? lineHit(oi, ri.d, oj, rj.d) : null;
      if (P && dist2(P, V) > 4 * Math.max(ri.tIn, rj.tIn)) P = null;
      ri.pB = P || [V[0] + ri.n[0] * ri.tIn, V[1] + ri.n[1] * ri.tIn];
      rj.pA = P || [V[0] + rj.n[0] * rj.tIn, V[1] + rj.n[1] * rj.tIn];
    }
    for (const run of r.runs) {
      run.sA = (run.pA[0] - run.a[0]) * run.d[0] + (run.pA[1] - run.a[1]) * run.d[1];
      run.sB = (run.pB[0] - run.a[0]) * run.d[0] + (run.pB[1] - run.a[1]) * run.d[1];
    }
  }

  // 4 ── thickness towards the outside of perimeter / façade runs (the plan's `shell`), outer mitres
  const outerRuns = [];
  for (const r of interior) {
    for (const run of r.runs) {
      if (run.kind === 'interior') continue;
      const mid = lerp2(run.a, run.b, 0.5);
      let t = null;
      if (space.shell && space.shell.length > 2) t = rayToPoly(mid, [-run.n[0], -run.n[1]], space.shell, 0.04, 0.95);
      run.tOut = Math.min(0.85, Math.max(0.12, t ?? WALL.exterior / 2));
      outerRuns.push(run);
    }
  }
  const startAt = new Map();
  for (const run of outerRuns) {
    const k = nodeKey(run.a);
    if (!startAt.has(k)) startAt.set(k, []);
    startAt.get(k).push(run);
  }
  const outerPoint = (run, V) => [V[0] - run.n[0] * run.tOut, V[1] - run.n[1] * run.tOut];
  for (const run of outerRuns) {
    // the next run along the outline that starts where this one ends
    const cands = (startAt.get(nodeKey(run.b)) || []).filter((o) => o !== run);
    let next = cands.find((o) => o.room === run.room) || cands[0] || null;
    run.qB = outerPoint(run, run.b);
    if (next) {
      const P = lineHit(outerPoint(run, run.a), run.d, outerPoint(next, next.b), next.d);
      if (P && dist2(P, run.b) < 3 * Math.max(run.tOut, next.tOut) + 0.05) {
        run.qB = P;
        next.qA = P;
      }
    }
  }
  for (const run of outerRuns) if (!run.qA) run.qA = outerPoint(run, run.a);

  // 5 ── unique walls
  const walls = [];
  for (const r of interior) {
    for (const run of r.runs) {
      if (run.kind === 'interior') {
        if (run.wall) continue;
        const back = run.nb.runs.find((o) => o.nb === r && dist2(o.a, run.b) < EPS * 2 && dist2(o.b, run.a) < EPS * 2) || null;
        if (!back && run.nb.index < r.index) {
          // should not happen with welded polygons: keep a one-sided wall
          issues.push(`muro ${r.id}|${run.nb.id}: lato opposto non trovato`);
        }
        const w = {
          run, back, R: r, S: run.nb, kind: 'interior', a: run.a, b: run.b, d: run.d, n: run.n, len: run.len,
          tIn: run.tIn, tOut: back ? back.tIn : WALL.interior / 2, pA: run.pA, pB: run.pB,
          qA: back ? back.pB : [run.a[0] - run.n[0] * 0.06, run.a[1] - run.n[1] * 0.06],
          qB: back ? back.pA : [run.b[0] - run.n[0] * 0.06, run.b[1] - run.n[1] * 0.06],
          openings: [],
        };
        run.wall = w;
        run.flip = false;
        if (back) {
          back.wall = w;
          back.flip = true;
        }
        walls.push(w);
      } else {
        const w = {
          run, back: null, R: r, S: run.nb, kind: run.kind, a: run.a, b: run.b, d: run.d, n: run.n, len: run.len,
          tIn: run.tIn, tOut: run.tOut, pA: run.pA, pB: run.pB, qA: run.qA, qB: run.qB, openings: [],
        };
        run.wall = w;
        run.flip = false;
        walls.push(w);
      }
    }
  }
  // abscissae of the far face ends and the clear span where openings may sit
  for (const w of walls) {
    const sOf = (p) => (p[0] - w.a[0]) * w.d[0] + (p[1] - w.a[1]) * w.d[1];
    w.sqA = sOf(w.qA);
    w.sqB = sOf(w.qB);
    w.lo = Math.max(w.run.sA, w.back ? w.sqA : -Infinity, 0);
    w.hi = Math.min(w.run.sB, w.back ? w.sqB : Infinity, w.len);
  }

  // 6 ── openings
  const project = (w, p) => {
    const s = (p[0] - w.a[0]) * w.d[0] + (p[1] - w.a[1]) * w.d[1];
    const off = Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]);
    return { s, off };
  };
  const wallsOf = (r) => r.runs.map((run) => run.wall).filter(Boolean);
  const sliders = [];
  for (const r of rooms) {
    for (const d of r.def.doors || []) {
      const other = byId.get(d.to);
      if (!other) continue;
      if (r.open && other.open) continue; // zones of the same roof: nothing to cut
      const host = r.open ? other : r;
      const guest = r.open ? r : other;
      let best = null;
      for (const w of wallsOf(host)) {
        const pair = (w.R === host && w.S === guest) || (w.S === host && w.R === guest);
        const { s, off } = project(w, d.at);
        if (off > 0.12 || s < -0.05 || s > w.len + 0.05) continue;
        const score = off + (pair ? 0 : 1);
        if (!best || score < best.score) best = { w, s, score };
      }
      if (!best) {
        issues.push(`porta ${r.id}→${d.to}: nessun muro trovato`);
        continue;
      }
      const w = best.w;
      const wd = d.width || 0.9;
      const o = { s0: best.s - wd / 2, s1: best.s + wd / 2, y0: 0, y1: DOOR_HEAD, kind: 'door', door: d, from: r };
      if (d.kind === 'slider') {
        sliders.push({ w, o });
        continue;
      }
      if (d.kind === 'opening') o.y1 = d.full ? Math.min(w.R.ceil, w.S ? w.S.ceil : w.R.ceil) : Math.min(2.3, w.R.H - 0.15);
      w.openings.push(o);
    }
  }
  for (const r of interior) {
    for (const win of r.def.windows || []) {
      let best = null;
      const mid = lerp2(win.a, win.b, 0.5);
      for (const run of r.runs) {
        const w = run.wall;
        if (!w) continue;
        const pm = project(w, mid);
        if (pm.off > 0.08 || pm.s < -0.02 || pm.s > w.len + 0.02) continue;
        if (!best || pm.off < best.off) best = { w, off: pm.off };
      }
      if (!best) {
        issues.push(`finestra in ${r.id}: nessun muro trovato`);
        continue;
      }
      const w = best.w;
      const s0 = project(w, win.a).s, s1 = project(w, win.b).s;
      const glazed = win.kind !== 'window';
      const head = Math.min(win.head ?? (glazed ? r.H - 0.12 : 2.2), r.H - 0.02);
      w.openings.push({
        s0: Math.min(s0, s1), s1: Math.max(s0, s1), y0: win.sill ?? (glazed ? 0 : 0.95), y1: head,
        kind: glazed && (win.sill ?? 0) < 0.3 ? 'glazing' : 'window', win, room: r, curtain: !!win.curtain, sliders: [],
      });
    }
  }
  for (const { w, o } of sliders) {
    const c = (o.s0 + o.s1) / 2;
    const host = w.openings.find((g) => g.kind === 'glazing' && c > g.s0 - 0.05 && c < g.s1 + 0.05);
    if (host) {
      host.sliders.push({ s0: Math.max(o.s0, host.s0), s1: Math.min(o.s1, host.s1), door: o.door });
    } else {
      w.openings.push({ s0: o.s0, s1: o.s1, y0: 0, y1: Math.min(w.R.H - 0.12, 2.7), kind: 'glazing', win: null, room: w.R, curtain: false, sliders: [{ s0: o.s0, s1: o.s1, door: o.door }] });
    }
  }
  const ent = space.entrance;
  if (ent && byId.get(ent.room)) {
    let best = null;
    for (const w of wallsOf(byId.get(ent.room))) {
      if (w.kind === 'interior') continue;
      const { s, off } = project(w, ent.at);
      if (off > 0.2 || s < -0.05 || s > w.len + 0.05) continue;
      if (!best || off < best.off) best = { w, s, off };
    }
    if (best) {
      const wd = ent.width || 1.0;
      best.w.openings.push({ s0: best.s - wd / 2, s1: best.s + wd / 2, y0: 0, y1: 2.25, kind: 'entrance', entrance: ent, from: byId.get(ent.room) });
    } else issues.push('ingresso: nessun muro perimetrale trovato');
  }
  for (const w of walls) {
    const list = [];
    for (const o of w.openings.sort((p, q) => p.s0 - q.s0)) {
      o.s0 = Math.max(o.s0, w.lo + (o.kind === 'door' && !(o.door && o.door.full) ? 0.02 : 0));
      o.s1 = Math.min(o.s1, w.hi - (o.kind === 'door' && !(o.door && o.door.full) ? 0.02 : 0));
      if (o.s1 - o.s0 < 0.2) continue;
      const prev = list[list.length - 1];
      if (prev && o.s0 < prev.s1 + 0.01) {
        if (o.s1 <= prev.s1 + 0.01) continue; // swallowed
        o.s0 = prev.s1 + 0.04;
        if (o.s1 - o.s0 < 0.2) continue;
      }
      for (const sl of o.sliders || []) {
        sl.s0 = Math.max(sl.s0, o.s0);
        sl.s1 = Math.min(sl.s1, o.s1);
      }
      list.push(o);
    }
    w.openings = list;
  }

  // 7 ── nodes (junction caps of the cutaway)
  const nodes = new Map();
  for (const w of walls) {
    for (const end of ['a', 'b']) {
      const k = nodeKey(w[end]);
      if (!nodes.has(k)) nodes.set(k, []);
      nodes.get(k).push({ wall: w, end });
    }
  }
  return { rooms, byId, walls, nodes, issues };
}

/** Openings of the wall as seen along a run of it (mirrored when the run is the back side). */
export function runOpenings(run) {
  const w = run.wall;
  if (!w) return [];
  if (!run.flip) return w.openings.map((o) => ({ o, s0: o.s0, s1: o.s1 }));
  return w.openings.map((o) => ({ o, s0: w.len - o.s1, s1: w.len - o.s0 })).reverse();
}

/** Longest straight direction of a polygon (unit [dx, dz]). */
export function mainDirection(poly) {
  let best = 0, d = [1, 0];
  const acc = new Map();
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const l = dist2(a, b);
    if (l < 1e-3) continue;
    let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (ang < 0) ang += Math.PI;
    const key = Math.round((ang / Math.PI) * 36) % 36; // 5° buckets
    const e = acc.get(key) || { l: 0, x: 0, z: 0 };
    const sgn = ang >= Math.PI ? -1 : 1;
    e.l += l;
    e.x += Math.cos(ang) * l * sgn;
    e.z += Math.sin(ang) * l * sgn;
    acc.set(key, e);
    if (e.l > best) {
      best = e.l;
      const n = Math.hypot(e.x, e.z) || 1;
      d = [e.x / n, e.z / n];
    }
  }
  return d;
}
