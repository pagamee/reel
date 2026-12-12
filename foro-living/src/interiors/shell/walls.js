// Walls with real thickness and real openings, door leaves, glazing, windows, skirting.
// Everything is emitted twice: layer 'full' (first person, full height) and layer 'cut' (cutaway:
// cut at one clean height with solid caps). Shared parts go to layer 'common'.
import * as THREE from 'three';
import { pointInPolygon, furnitureCorners, FLAT_KINDS } from '../../data/layouts.js';
import { vquad, flat, obox, quad } from './geom.js';
import { runOpenings } from './plan.js';

const FLAT = new Set(FLAT_KINDS);
const GLASS = { m: 'glass', o: { side: THREE.DoubleSide, key: 'glassDS' }, cast: false, receive: false, order: 2 };
const FRAME = { m: 'frame' };
const WHITE = { m: 'ceiling' };
const FACADE = { m: 'plaster' };
const DOOR = { m: 'door' };
const HANDLE = { m: 'metal', cast: false };
const ENTRY = { m: 'joinery' };
const SKIRT = { m: 'door', cast: false };
const SLAB_BOTTOM = -0.3;

/** Wall finish (mood role) of a room. */
export function wallRole(room) {
  const t = room.def.type;
  if (t === 'bagno') return 'bathWall';
  return 'wall';
}

const pt = (w, s, l) => [w.a[0] + w.d[0] * s + w.n[0] * l, w.a[1] + w.d[1] * s + w.n[1] * l];

/** Room-side face of one run, with the holes of its openings. */
function skin(b, run, yBase, top) {
  const P = (s) => [run.a[0] + run.d[0] * s + run.n[0] * run.tIn, run.a[1] + run.d[1] * s + run.n[1] * run.tIn];
  const seg = (s0, s1, y0, y1) => {
    if (s1 - s0 < 1e-4 || y1 - y0 < 1e-4) return;
    const p = P(s0), q = P(s1);
    vquad(b, p[0], p[1], q[0], q[1], y0, y1, s0);
  };
  let cur = run.sA;
  for (const { o, s0, s1 } of runOpenings(run)) {
    const a = Math.max(s0, run.sA), c = Math.min(s1, run.sB);
    if (c <= a) continue;
    seg(cur, a, yBase, top);
    if (o.y0 > yBase) seg(a, c, yBase, Math.min(o.y0, top));
    if (o.y1 < top) seg(a, c, o.y1, top);
    cur = c;
  }
  seg(cur, run.sB, yBase, top);
}

/**
 * Fake ambient occlusion along one run: soft dark bands where the wall meets floor and ceiling
 * (lo = always visible, hi = first-person state only). v = 0 at the corner, 1 at the far edge.
 */
const AO_WALL = 0.42, AO_FLAT = 0.38;
function aoBands(lo, hi, run, ceil) {
  const E = 0.004;
  const P = (s, off) => [run.a[0] + run.d[0] * s + run.n[0] * (run.tIn + off), run.a[1] + run.d[1] * s + run.n[1] * (run.tIn + off)];
  const ops = runOpenings(run);
  const spans = (blocked) => {
    const out = [];
    let cur = run.sA;
    for (const { o, s0, s1 } of ops) {
      if (!blocked(o)) continue;
      const a = Math.max(s0, run.sA), c = Math.min(s1, run.sB);
      if (c <= a) continue;
      if (a - cur > 0.03) out.push([cur, a]);
      cur = Math.max(cur, c);
    }
    if (run.sB - cur > 0.03) out.push([cur, run.sB]);
    return out;
  };
  for (const [s0, s1] of spans((o) => o.y0 < AO_WALL)) {
    const p = P(s0, E), q = P(s1, E), p2 = P(s0, AO_FLAT), q2 = P(s1, AO_FLAT);
    quad(lo, [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], AO_WALL, q[1]], [p[0], AO_WALL, p[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    quad(lo, [p[0], E, p[1]], [p2[0], E, p2[1]], [q2[0], E, q2[1]], [q[0], E, q[1]], [[0, 0], [0, 1], [1, 1], [1, 0]]);
  }
  for (const [s0, s1] of spans((o) => o.y1 > ceil - AO_WALL)) {
    const p = P(s0, E), q = P(s1, E);
    quad(hi, [p[0], ceil - AO_WALL, p[1]], [q[0], ceil - AO_WALL, q[1]], [q[0], ceil, q[1]], [p[0], ceil, p[1]], [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  for (const [s0, s1] of spans((o) => o.y1 > ceil - 0.01)) {
    const p = P(s0, E), q = P(s1, E), p2 = P(s0, AO_FLAT), q2 = P(s1, AO_FLAT);
    quad(hi, [p[0], ceil - E, p[1]], [q[0], ceil - E, q[1]], [q2[0], ceil - E, q2[1]], [p2[0], ceil - E, p2[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
}

/** Outer face of a perimeter / façade wall (looks away from the room). */
function outerSkin(b, w, yBase, top) {
  const seg = (s0, s1, y0, y1) => {
    if (s1 - s0 < 1e-4 || y1 - y0 < 1e-4) return;
    const p = pt(w, s0, -w.tOut), q = pt(w, s1, -w.tOut);
    vquad(b, q[0], q[1], p[0], p[1], y0, y1, -s1);
  };
  let cur = w.sqA;
  for (const o of w.openings) {
    const a = Math.max(o.s0, w.sqA), c = Math.min(o.s1, w.sqB);
    if (c <= a) continue;
    seg(cur, a, yBase, top);
    if (o.y0 > yBase) seg(a, c, yBase, Math.min(o.y0, top));
    if (o.y1 < top) seg(a, c, o.y1, top);
    cur = c;
  }
  seg(cur, w.sqB, yBase, top);
}

/** Reveals (jambs), lintel undersides and sill tops of the openings. */
function cores(b, w, top, bHead = b) {
  for (const o of w.openings) {
    const y0 = Math.max(o.y0, 0), y1 = Math.min(o.y1, top);
    if (y1 - y0 < 1e-3) continue;
    const p0 = pt(w, o.s0, w.tIn), q0 = pt(w, o.s0, -w.tOut), p1 = pt(w, o.s1, w.tIn), q1 = pt(w, o.s1, -w.tOut);
    vquad(b, p0[0], p0[1], q0[0], q0[1], y0, y1);
    vquad(b, q1[0], q1[1], p1[0], p1[1], y0, y1);
    if (o.y1 < top - 1e-3) flat(bHead, [p0, p1, q1, q0], o.y1, false);
    if (o.y0 > 1e-3 && o.y0 < top) flat(b, [p0, p1, q1, q0], o.y0, true);
  }
}

/** Solid caps on the cut plane (cutaway). */
function caps(b, w, top) {
  let start = [w.pA, w.qA];
  let startS = Math.max(w.run.sA, w.sqA);
  for (const o of w.openings) {
    if (!(o.y0 < top - 1e-3 && o.y1 > top - 1e-3)) continue; // the wall is solid at the cut height here
    if (o.s0 > startS + 0.004) flat(b, [start[0], pt(w, o.s0, w.tIn), pt(w, o.s0, -w.tOut), start[1]], top, true);
    start = [pt(w, o.s1, w.tIn), pt(w, o.s1, -w.tOut)];
    startS = o.s1;
  }
  const endS = Math.min(w.run.sB, w.sqB);
  if (endS > startS + 0.004) flat(b, [start[0], w.pB, w.qB, start[1]], top, true);
}

/** Invisible shadow blocker inside the wall mass (keeps the sun out robustly). */
function blocker(b, w, top) {
  const l0 = -(w.tOut - 0.03), l1 = w.tIn - 0.03;
  if (l1 - l0 < 0.01) return;
  const box = (s0, s1, y0, y1) => {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
    const p = pt(w, s0, 0), q = pt(w, s1, 0);
    obox(b, p[0], p[1], q[0], q[1], l0, l1, y0, y1, '+-abt');
  };
  let cur = -0.03;
  for (const o of w.openings) {
    box(cur, o.s0, SLAB_BOTTOM, top);
    if (o.y0 > 0.05) box(o.s0, o.s1, SLAB_BOTTOM, Math.min(o.y0, top));
    if (o.y1 < top - 0.05) box(o.s0, o.s1, o.y1, top);
    cur = o.s1;
  }
  box(cur, w.len + 0.03, SLAB_BOTTOM, top);
}

const ON_WALL = new Set(['art', 'mirror', 'boiserie', 'marbleWall', 'curtain']);
function furnitureHit(room, p, wallToo = false) {
  for (const f of room.def.furniture || []) {
    if (FLAT.has(f.kind)) {
      // what hangs on a wall only matters to a leaf folded back against that wall
      if (wallToo && ON_WALL.has(f.kind) && pointInPolygon(p, furnitureCorners({ ...f, w: (f.w || 0.5) + 0.1, d: 0.4 }))) return true;
      continue;
    }
    if (f.kind === 'tableLamp') continue;
    if (pointInPolygon(p, furnitureCorners({ ...f, w: (f.w || 0.5) + 0.06, d: (f.d || 0.5) + 0.06 }))) return true;
  }
  return false;
}

/** Hinged / sliding / entrance door of one opening. */
function door(B, layer, w, o, top) {
  const d = o.door || {};
  const kind = o.kind === 'entrance' ? 'entrance' : d.kind;
  if (kind === 'opening' || kind === 'slider') return;
  const wd = o.s1 - o.s0;
  const head = o.y1;
  const leafTop = Math.min(head - 0.03, top);
  const bd = B.get(kind === 'entrance' ? ENTRY : DOOR, layer);
  const bh = B.get(HANDLE, layer);
  // lining of the opening (jambs + head), 1 cm proud of both wall faces
  const lin = B.get(kind === 'entrance' ? ENTRY : DOOR, layer);
  const L0 = -(w.tOut + 0.01), L1 = w.tIn + 0.01;
  const a0 = pt(w, o.s0, 0), a1 = pt(w, o.s0 + 0.018, 0), b0 = pt(w, o.s1 - 0.018, 0), b1 = pt(w, o.s1, 0);
  const linTop = Math.min(head, top);
  obox(lin, a0[0], a0[1], a1[0], a1[1], L0, L1, 0, linTop, '+-b' + (top < head ? 't' : ''));
  obox(lin, b0[0], b0[1], b1[0], b1[1], L0, L1, 0, linTop, '+-a' + (top < head ? 't' : ''));
  if (head <= top) obox(lin, a1[0], a1[1], b0[0], b0[1], L0, L1, head - 0.018, head, '+-u');

  if (kind === 'entrance') {
    // closed security door near the inner face, pull handle inside
    const p = pt(w, o.s0 + 0.018, 0), q = pt(w, o.s1 - 0.018, 0);
    obox(bd, p[0], p[1], q[0], q[1], w.tIn - 0.075, w.tIn - 0.02, 0, leafTop, '+-' + (top < head ? 't' : ''));
    const hingeLeft = (o.entrance && o.entrance.hinge) !== 'right';
    const hs = hingeLeft ? o.s1 - 0.14 : o.s0 + 0.14;
    const h0 = pt(w, hs - 0.012, 0), h1 = pt(w, hs + 0.012, 0);
    if (top > 1.3) {
      obox(bh, h0[0], h0[1], h1[0], h1[1], w.tIn - 0.02, w.tIn + 0.035, 0.85, 1.25, '+-abtu');
    }
    return;
  }

  const sigma = o.from === w.R ? 1 : -1; // side of the declaring room (+n = R)
  if (kind === 'sliding') {
    // pocket door, open: the leaf retracts into the longer wall stretch and only its pull edge shows
    const toStart = o.s0 - w.lo >= w.hi - o.s1;
    const vis = Math.min(0.16, wd * 0.2);
    const s0 = toStart ? o.s0 : o.s1 - vis, s1 = toStart ? o.s0 + vis : o.s1;
    const p = pt(w, s0, 0), q = pt(w, s1, 0);
    obox(bd, p[0], p[1], q[0], q[1], -0.02, 0.02, 0.008, leafTop, '+-ab' + (top < head ? 't' : ''));
    const edge = toStart ? s1 - 0.09 : s0 + 0.05;
    if (top > 1.15) {
      const h0 = pt(w, edge, 0), h1 = pt(w, edge + 0.04, 0);
      obox(bh, h0[0], h0[1], h1[0], h1[1], -0.026, 0.026, 0.95, 1.13, '+-');
    }
    return;
  }

  // hinged: hinge side as seen from the declaring room, swing in (towards it) or out
  const hingeAtStart = (d.hinge || 'left') === 'left' ? sigma > 0 : sigma < 0;
  const swingSide = (d.swing || 'in') === 'in' ? sigma : -sigma; // +1 → opens towards +n (room R)
  const L = wd - 0.045;
  const sh = hingeAtStart ? o.s0 + 0.02 : o.s1 - 0.02;
  const cdir = hingeAtStart ? 1 : -1;
  const tryAngles = [78, 62, 46, 30, 18];
  let best = null, fallback = null;
  search: for (const side of [swingSide, -swingSide]) {
    const room = side > 0 ? w.R : w.S;
    if (!room || room.open) continue;
    {
      // wide open: folded back against its own wall, or as far as the corner behind it allows,
      // so that the leaf stands neither in the room nor in the view (only over a free stretch
      // of wall: no other opening, furniture, mirror…)
      const Hf = pt(w, sh, side > 0 ? w.tIn + 0.032 : -(w.tOut + 0.032));
      for (const ang of [177, 162, 148, 134, 120, 106]) {
        const th = (ang * Math.PI) / 180;
        const dir = [w.d[0] * cdir * Math.cos(th) + w.n[0] * side * Math.sin(th), w.d[1] * cdir * Math.cos(th) + w.n[1] * side * Math.sin(th)];
        const sEnd = sh + cdir * Math.cos(th) * L;
        const lo = Math.min(sh, sEnd), hi = Math.max(sh, sEnd);
        let ok = lo > w.lo + 0.005 && hi < w.hi - 0.005;
        for (const o2 of w.openings) if (o2 !== o && o2.s0 < hi + 0.06 && o2.s1 > lo - 0.06) ok = false;
        for (const f of [0.12, 0.4, 0.65, 0.85, 1.0, 1.08]) {
          if (!ok) break;
          const p = [Hf[0] + dir[0] * L * f, Hf[1] + dir[1] * L * f];
          if (!pointInPolygon(p, room.poly) || furnitureHit(room, p, true)) ok = false;
        }
        if (ok) {
          best = { H: Hf, dir, room, folded: ang > 170, wide: true };
          break search;
        }
      }
    }
    const off = side > 0 ? w.tIn - 0.022 : -(w.tOut - 0.022);
    const H = pt(w, sh, off);
    for (const ang of tryAngles) {
      const th = (ang * Math.PI) / 180;
      const dir = [w.d[0] * cdir * Math.cos(th) + w.n[0] * side * Math.sin(th), w.d[1] * cdir * Math.cos(th) + w.n[1] * side * Math.sin(th)];
      let ok = true;
      for (const f of [0.4, 0.65, 0.85, 1.0]) {
        const p = [H[0] + dir[0] * L * f, H[1] + dir[1] * L * f];
        if (!pointInPolygon(p, room.poly) || furnitureHit(room, p)) {
          ok = false;
          break;
        }
      }
      if (ok) {
        best = { H, dir, room };
        break search;
      }
      if (!fallback && ang === 30) fallback = { H, dir, room };
    }
  }
  if (!best) best = fallback;
  if (!best) return;
  const { H, dir } = best;
  const E = [H[0] + dir[0] * L, H[1] + dir[1] * L];
  o.leaf = { a: H, b: E, room: best.room.def.id, folded: !!best.folded, wide: !!best.wide }; // for the visit: where an open leaf stands
  obox(bd, H[0], H[1], E[0], E[1], -0.02, 0.02, 0.008, leafTop, '+-ab' + (top < head ? 't' : ''));
  if (top > 1.1) {
    const h0 = [H[0] + dir[0] * (L - 0.16), H[1] + dir[1] * (L - 0.16)], h1 = [H[0] + dir[0] * (L - 0.04), H[1] + dir[1] * (L - 0.04)];
    obox(bh, h0[0], h0[1], h1[0], h1[1], 0.035, 0.055, 1.0, 1.022, '+-abtu');
    obox(bh, h0[0], h0[1], h1[0], h1[1], -0.055, -0.035, 1.0, 1.022, '+-abtu');
    const r0 = [H[0] + dir[0] * (L - 0.075), H[1] + dir[1] * (L - 0.075)], r1 = [H[0] + dir[0] * (L - 0.045), H[1] + dir[1] * (L - 0.045)];
    obox(bh, r0[0], r0[1], r1[0], r1[1], -0.04, 0.04, 0.996, 1.026, '+-abtu');
  }
}

/** Floor-to-ceiling black-framed glazing with mullions, tracks and one slider slid open. */
function glazing(B, layer, w, o, top, quality) {
  const bf = B.get(FRAME, layer);
  const bg = B.get(GLASS, layer);
  const head = o.y1;
  const cut = top < head;
  const yTop = Math.min(head, top);
  const F = 0.05; // frame face width
  const D = 0.045; // half depth of the fixed frame
  const y0 = o.y0;
  const bar = (s0, s1, l0, l1, ya, yb, faces = '+-abtu') => {
    if (s1 - s0 < 1e-3 || yb - ya < 1e-3) return;
    const p = pt(w, s0, 0), q = pt(w, s1, 0);
    obox(bf, p[0], p[1], q[0], q[1], l0, l1, ya, yb, faces);
  };
  const pane = (s0, s1, l, ya, yb) => {
    if (s1 - s0 < 0.02 || yb - ya < 0.02) return;
    const p = pt(w, s0, l), q = pt(w, s1, l);
    vquad(bg, p[0], p[1], q[0], q[1], ya, yb);
  };
  // bottom track (also the threshold) and head rail
  bar(o.s0, o.s1, -0.075, 0.075, y0, y0 + 0.03, '+-abt');
  if (!cut) bar(o.s0, o.s1, -D, D, head - 0.06, head, '+-u');
  const glassTop = cut ? yTop : head - 0.06;
  // pieces: fixed stretches between the sliders
  const sl = (o.sliders || []).slice().sort((p, q) => p.s0 - q.s0);
  const pieces = [];
  let cur = o.s0;
  for (const s of sl) {
    if (s.s0 - cur > 0.25) pieces.push({ s0: cur, s1: s.s0, fixed: true });
    pieces.push({ s0: Math.max(cur, s.s0), s1: s.s1, fixed: false });
    cur = s.s1;
  }
  if (o.s1 - cur > 0.25) pieces.push({ s0: cur, s1: o.s1, fixed: true });
  else if (pieces.length) pieces[pieces.length - 1].s1 = o.s1;
  const maxPanel = quality === 'low' ? 1.9 : 1.45;
  const stile = (s) => bar(s - F / 2, s + F / 2, -D, D, y0 + 0.03, glassTop, '+-ab' + (cut ? 't' : ''));
  stile(o.s0 + F / 2);
  stile(o.s1 - F / 2);
  pieces.forEach((pc, i) => {
    if (i > 0) stile(pc.s0);
    if (pc.fixed) {
      const n = Math.max(1, Math.round((pc.s1 - pc.s0) / maxPanel));
      for (let k = 0; k < n; k++) {
        const a = pc.s0 + ((pc.s1 - pc.s0) * k) / n, c = pc.s0 + ((pc.s1 - pc.s0) * (k + 1)) / n;
        if (k > 0) stile(a);
        pane(a, c, 0, y0 + 0.03, glassTop);
      }
    } else {
      // the open leaf rests over the neighbouring fixed stretch, on the inner track
      const prev = pieces[i - 1], next = pieces[i + 1];
      const lp = prev && prev.fixed ? prev.s1 - prev.s0 : 0, ln = next && next.fixed ? next.s1 - next.s0 : 0;
      const wd = pc.s1 - pc.s0;
      let a, c;
      if (ln >= lp && ln > 0.4) {
        a = pc.s1 - 0.12;
        c = Math.min(a + wd, next.s1 - 0.02);
      } else if (lp > 0.4) {
        c = pc.s0 + 0.12;
        a = Math.max(c - wd, prev.s0 + 0.02);
      } else return;
      const l0 = 0.05, l1 = 0.095;
      const lt = cut ? yTop : head - 0.07;
      bar(a, a + F, l0, l1, y0 + 0.03, lt, '+-ab' + (cut ? 't' : ''));
      bar(c - F, c, l0, l1, y0 + 0.03, lt, '+-ab' + (cut ? 't' : ''));
      bar(a + F, c - F, l0, l1, y0 + 0.03, y0 + 0.09, '+-t');
      if (!cut) bar(a + F, c - F, l0, l1, lt - 0.06, lt, '+-u');
      pane(a + F, c - F, (l0 + l1) / 2, y0 + 0.09, cut ? lt : lt - 0.06);
      const lead = ln >= lp && ln > 0.4 ? a + 0.015 : c - 0.035; // pull handle on the leading stile
      if (top > 1.2) bar(lead, lead + 0.02, l1, l1 + 0.03, 0.95, 1.2);
    }
  });
}

/** Ordinary window: black frame, glass, stone sill board inside. */
function windowUnit(B, layer, w, o, top) {
  if (o.y0 >= top) return;
  const bf = B.get(FRAME, layer);
  const bg = B.get(GLASS, layer);
  const cut = top < o.y1;
  const yTop = Math.min(o.y1, top);
  const F = 0.045, D = 0.035;
  const bar = (s0, s1, ya, yb, faces = '+-abtu') => {
    if (s1 - s0 < 1e-3 || yb - ya < 1e-3) return;
    const p = pt(w, s0, 0), q = pt(w, s1, 0);
    obox(bf, p[0], p[1], q[0], q[1], -D, D, ya, yb, faces);
  };
  bar(o.s0, o.s1, o.y0, o.y0 + F, '+-t');
  if (!cut) bar(o.s0, o.s1, o.y1 - F, o.y1, '+-u');
  const gt = cut ? yTop : o.y1 - F;
  bar(o.s0, o.s0 + F, o.y0 + F, gt, '+-b' + (cut ? 't' : ''));
  bar(o.s1 - F, o.s1, o.y0 + F, gt, '+-a' + (cut ? 't' : ''));
  if (o.s1 - o.s0 > 1.3) bar((o.s0 + o.s1) / 2 - F / 2, (o.s0 + o.s1) / 2 + F / 2, o.y0 + F, gt, '+-ab');
  const p = pt(w, o.s0 + F, 0), q = pt(w, o.s1 - F, 0);
  vquad(bg, p[0], p[1], q[0], q[1], o.y0 + F, gt);
  // sill board, 2.5 cm proud of the inner face
  const bs = B.get({ m: 'counter' }, layer);
  const s0 = pt(w, o.s0 - 0.02, 0), s1 = pt(w, o.s1 + 0.02, 0);
  obox(bs, s0[0], s0[1], s1[0], s1[1], D, w.tIn + 0.025, o.y0 - 0.03, o.y0 + 0.004, '+abtu');
}

/**
 * buildWalls(B, plan, ctx) — ctx = { cutH, quality, blockerMat }
 * Emits skins, reveals, caps, doors, glazing, windows, skirting, thresholds and shadow blockers.
 */
export function buildWalls(B, plan, ctx) {
  const { cutH, quality } = ctx;
  const BLOCK = { m: ctx.blockerMat, receive: false, name: 'shadow-blocker' };
  if (ctx.mats.ao) {
    const spec = { m: ctx.mats.ao, cast: false, receive: false, order: 1, name: 'ao' };
    const lo = B.get(spec, 'common'), hi = B.get(spec, 'full');
    for (const r of plan.rooms) {
      if (r.open) continue;
      for (const run of r.runs) aoBands(lo, hi, run, r.ceil);
    }
  }
  for (const layer of ['full', 'cut']) {
    const cut = layer === 'cut';
    // room-side faces
    for (const r of plan.rooms) {
      if (r.open) continue;
      const top = cut ? Math.min(cutH, r.H) : r.H;
      const b = B.get({ m: wallRole(r) }, layer);
      const m = r.runs.length;
      for (let i = 0; i < m; i++) {
        const run = r.runs[i];
        skin(b, run, -0.02, top);
        const next = r.runs[(i + 1) % m];
        if (Math.hypot(run.pB[0] - next.pA[0], run.pB[1] - next.pA[1]) > 2e-3) vquad(b, run.pB[0], run.pB[1], next.pA[0], next.pA[1], -0.02, top);
      }
    }
    for (const w of plan.walls) {
      const H = Math.max(w.R.H, w.S && !w.S.open ? w.S.H : 0);
      const top = cut ? Math.min(cutH, H) : H;
      if (w.kind !== 'interior') outerSkin(B.get(FACADE, layer), w, SLAB_BOTTOM, cut ? top : H + 0.32);
      cores(B.get(WHITE, layer), w, top, ctx.mats.ceil ? B.get({ m: ctx.mats.ceil, name: 'heads' }, layer) : undefined);
      blocker(B.get(BLOCK, layer), w, cut ? top : H + 0.3);
      if (cut) caps(B.get({ m: 'ceiling', cast: false, name: 'wall-caps' }, layer), w, top);
      else if (w.kind !== 'interior') {
        // closes the wall head between the ceiling and the slab above
        flat(B.get(FACADE, layer), [w.pA, w.pB, w.qB, w.qA], H + 0.32, true);
      }
      for (const o of w.openings) {
        if (o.kind === 'glazing') glazing(B, layer, w, o, top, quality);
        else if (o.kind === 'window') windowUnit(B, layer, w, o, top);
        else door(B, layer, w, o, top);
      }
    }
    if (cut) {
      // junction caps where three or more faces meet
      const b = B.get({ m: 'ceiling', cast: false, name: 'wall-caps' }, layer);
      for (const list of plan.nodes.values()) {
        const pts = [];
        let top = 0;
        for (const { wall, end } of list) {
          for (const p of end === 'a' ? [wall.pA, wall.qA] : [wall.pB, wall.qB]) {
            if (!pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 2e-3)) pts.push(p);
          }
          top = Math.max(top, Math.min(cutH, wall.R.H));
        }
        if (pts.length < 3) continue;
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        pts.sort((p, q) => Math.atan2(p[1] - cz, p[0] - cx) - Math.atan2(q[1] - cz, q[0] - cx));
        flat(b, pts, top, true);
      }
    }
  }

  // skirting boards + thresholds (below the cut: shared by both states)
  const bs = B.get(SKIRT, 'common');
  for (const r of plan.rooms) {
    if (r.open || r.def.type === 'bagno') continue;
    for (const run of r.runs) {
      let cur = run.sA;
      const piece = (s0, s1) => {
        if (s1 - s0 < 0.04) return;
        const p = [run.a[0] + run.d[0] * s0, run.a[1] + run.d[1] * s0], q = [run.a[0] + run.d[0] * s1, run.a[1] + run.d[1] * s1];
        obox(bs, p[0], p[1], q[0], q[1], run.tIn, run.tIn + 0.012, 0, 0.07, '+tab');
      };
      for (const { o, s0, s1 } of runOpenings(run)) {
        if (o.y0 > 0.08) continue;
        piece(cur, Math.max(s0, run.sA));
        cur = Math.min(s1, run.sB);
      }
      piece(cur, run.sB);
    }
  }
  const bt = B.get({ m: 'metal', cast: false, name: 'thresholds' }, 'common');
  for (const w of plan.walls) {
    for (const o of w.openings) {
      if (o.kind !== 'door' || !w.S || w.S.open) continue;
      if (floorRole(w.R.def) === floorRole(w.S.def)) continue;
      const p = pt(w, o.s0, 0), q = pt(w, o.s1, 0);
      obox(bt, p[0], p[1], q[0], q[1], -w.tOut, w.tIn, 0, 0.004, 't');
    }
  }
  // open door leaves in plan: [{ a, b, room, folded }]
  plan.leaves = plan.walls.flatMap((w) => w.openings.filter((o) => o.leaf).map((o) => o.leaf));
}

const FLOOR_ROLE = { parquet: 'floor', stone: 'bathFloor', tile: 'kitchenFloor', paving: 'terraceFloor', grass: 'grass', water: 'water' };
/** Floor finish (mood role / material) of a room definition. */
export function floorRole(def) {
  if (def.type === 'putting') return 'puttingGreen';
  if (def.floor && FLOOR_ROLE[def.floor]) return FLOOR_ROLE[def.floor];
  if (def.type === 'bagno') return 'bathFloor';
  if (def.type === 'terrace' || def.type === 'rooftop') return 'terraceFloor';
  return 'floor';
}
