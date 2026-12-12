// Floors, slabs, ceilings (flat + lowered with LED coves), recessed downlights and linear LED
// profiles, light-well shafts (cavedio) and sheer curtains.
import { pointInPolygon, distToBoundary, polygonBounds, polygonCentroid } from '../../data/layouts.js';
import { flat, vquad, obox, disc, quad, insetPoly, positive, hashStr } from './geom.js';
import { mainDirection, LOWERED } from './plan.js';
import { floorRole } from './walls.js';
import { drape } from '../furniture/kit.js';

const MAIN_TYPES = ['soggiorno', 'lobby', 'coworking', 'palestra', 'relax', 'locker', 'common'];

/** Floors of every room (interior and open-air) + the underside of the slab. */
export function buildFloors(B, plan) {
  const main = plan.rooms.find((r) => !r.open && MAIN_TYPES.includes(r.def.type)) || plan.rooms.find((r) => !r.open) || plan.rooms[0];
  const dir = mainDirection(main.poly);
  plan.parquetDir = dir;
  const under = B.get({ m: 'ceiling', name: 'slab-underside' }, 'common');
  for (const r of plan.rooms) {
    const role = floorRole(r.def);
    const b = B.get({ m: role, cast: false, name: `floor-${role}` }, 'common');
    const bb = polygonBounds(r.poly);
    // parquet: one laying direction for the whole home (planks along v), so it runs through the doorways
    const uvFn = role === 'floor' ? (x, z) => [x * -dir[1] + z * dir[0], x * dir[0] + z * dir[1]] : r.open ? null : (x, z) => [x - bb.minX, z - bb.minZ];
    flat(b, r.poly, 0, true, uvFn);
    flat(under, r.poly, -0.3, false);
  }
}

function inZone(r, p) {
  for (const z of r.def.hatchZones || []) if (pointInPolygon(p, z)) return true;
  return false;
}

/** Recessed downlight positions of a room: a regular grid along its main direction. */
function downlightGrid(r, spacing, margin, max) {
  const d = mainDirection(r.poly), n = [-d[1], d[0]];
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const p of r.poly) {
    const u = p[0] * d[0] + p[1] * d[1], v = p[0] * n[0] + p[1] * n[1];
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const out = [];
    const axis = (a, b) => {
      const usable = b - a - 2 * margin;
      if (usable < 0.7) return [(a + b) / 2];
      const k = Math.max(2, Math.round(usable / spacing) + 1);
      return Array.from({ length: k }, (_, i) => a + margin + (usable * i) / (k - 1));
    };
    for (const u of axis(u0, u1)) {
      for (const v of axis(v0, v1)) {
        const p = [d[0] * u + n[0] * v, d[1] * u + n[1] * v];
        if (pointInPolygon(p, r.poly) && distToBoundary(p, r.poly).distance > 0.38) out.push(p);
      }
    }
    if (out.length <= max) {
      if (!out.length) {
        const c = polygonCentroid(r.poly);
        if (pointInPolygon(c, r.poly)) out.push(c);
      }
      return out;
    }
    spacing *= 1.35;
  }
  return [];
}

/** Longest stretch of the room's long axis that stays inside it (for a linear LED profile). */
function axisStretch(r) {
  const d = mainDirection(r.poly);
  const c = polygonCentroid(r.poly);
  let best = null, cur = null;
  for (let s = -12; s <= 12; s += 0.1) {
    const p = [c[0] + d[0] * s, c[1] + d[1] * s];
    const ok = pointInPolygon(p, r.poly) && distToBoundary(p, r.poly).distance > 0.3;
    if (ok) {
      if (!cur) cur = { a: p, b: p, len: 0 };
      cur.b = p;
      cur.len += 0.1;
      if (!best || cur.len > best.len) best = cur;
    } else cur = null;
  }
  return best && best.len > 0.8 ? best : null;
}

/**
 * Ceilings (layer 'full'): flat plaster, lowered ceilings over hatched rooms / zones with an LED
 * cove at the step, recessed downlights, linear profiles in corridors. Fills r.fixtures for the rig.
 */
export function buildCeilings(B, plan, ctx) {
  const { mats, quality } = ctx;
  const ceil = B.get({ m: 'ceiling', name: 'ceilings' }, 'full');
  const led = B.get({ m: mats.led, cast: false, receive: false, name: 'led' }, 'full');
  const trim = B.get({ m: 'lacquerWhite', cast: false, name: 'downlight-trim' }, 'full');
  const glow = B.get({ m: mats.glow, cast: false, receive: false, name: 'cove-glow', order: 3 }, 'full');
  const roof = B.get({ m: 'concrete', name: 'roof-plate' }, 'full');
  const strip = (a, b, off, nrm, y0, y1) => {
    // emissive band on a vertical face running a→b, pushed `off` along nrm
    const p = [a[0] + nrm[0] * off, a[1] + nrm[1] * off], q = [b[0] + nrm[0] * off, b[1] + nrm[1] * off];
    // front must look along nrm: vquad front = (−dz, dx)
    const dx = q[0] - p[0], dz = q[1] - p[1];
    if (-dz * nrm[0] + dx * nrm[1] > 0) vquad(led, p[0], p[1], q[0], q[1], y0, y1);
    else vquad(led, q[0], q[1], p[0], p[1], y0, y1);
  };
  const wash = (a, b, nrm, y, reach = 0.75) => {
    // additive gradient on the ceiling next to a cove: bright at a→b, fading along nrm
    const A = [a[0], y, a[1]], Bp = [b[0], y, b[1]], C = [b[0] + nrm[0] * reach, y, b[1] + nrm[1] * reach], D = [a[0] + nrm[0] * reach, y, a[1] + nrm[1] * reach];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    // facing down: normal.y < 0
    const up = dz * nrm[0] - dx * nrm[1] > 0; // (B−A)×(D−A) . y
    if (up) quad(glow, A, D, C, Bp, [[0, 0], [0, 1], [1, 1], [1, 0]]);
    else quad(glow, A, Bp, C, D, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };

  for (const r of plan.rooms) {
    r.fixtures = { down: [], linear: [], cove: [] };
    if (r.open) continue;
    const H = r.H;
    flat(ceil, r.poly, r.ceil, false);
    flat(roof, r.poly, H + 0.32, true);
    // lowered zones
    if (!r.def.hatched) {
      for (const z0 of r.def.hatchZones || []) {
        const z = positive(z0);
        flat(ceil, z, H - LOWERED, false);
        for (let i = 0; i < z.length; i++) {
          const a = z[i], b = z[(i + 1) % z.length];
          const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (distToBoundary(m, r.poly).distance < 0.08) continue;
          vquad(ceil, b[0], b[1], a[0], a[1], H - LOWERED, H); // step, facing the room
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          const nrm = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; // away from the zone
          strip(a, b, 0.004, nrm, H - 0.075, H - 0.03);
          wash(a, b, nrm, H - 0.004);
          r.fixtures.cove.push({ a, b, y: H - 0.05, n: nrm });
        }
      }
    }
    // fixtures
    const narrow = ['disimpegno', 'ingresso'].includes(r.def.type);
    const big = r.H > 3;
    if (narrow) {
      const st = axisStretch(r);
      if (st) {
        const y = (inZone(r, st.a) ? H - LOWERED : r.ceil) - 0.003;
        obox(led, st.a[0], st.a[1], st.b[0], st.b[1], -0.016, 0.016, y - 0.01, y, 'u');
        obox(trim, st.a[0], st.a[1], st.b[0], st.b[1], -0.03, 0.03, y - 0.01, y + 0.0015, 'u');
        r.fixtures.linear.push({ a: st.a, b: st.b, y });
      }
    }
    const pts = narrow ? [] : downlightGrid(r, big ? 2.4 : 1.7, big ? 0.9 : 0.6, big ? 20 : 12);
    for (const p of pts) {
      const y = (!r.def.hatched && inZone(r, p) ? H - LOWERED : r.ceil) - 0.002;
      disc(trim, p[0], p[1], 0.058, y, false, quality === 'low' ? 8 : 12);
      disc(led, p[0], p[1], 0.036, y - 0.0015, false, quality === 'low' ? 6 : 10);
      r.fixtures.down.push([p[0], y, p[1]]);
    }
  }
  // cove along full-height openings between a lowered and a high ceiling
  for (const w of plan.walls) {
    if (!w.S || w.S.open) continue;
    for (const o of w.openings) {
      if (!(o.door && o.door.full) || Math.abs(w.R.ceil - w.S.ceil) < 0.1) continue;
      const side = w.R.ceil > w.S.ceil ? 1 : -1;
      const hi = side > 0 ? w.R : w.S;
      const t = side > 0 ? w.tIn : w.tOut;
      const nrm = [w.n[0] * side, w.n[1] * side];
      const a = [w.a[0] + w.d[0] * o.s0, w.a[1] + w.d[1] * o.s0], b = [w.a[0] + w.d[0] * o.s1, w.a[1] + w.d[1] * o.s1];
      strip(a, b, t + 0.004, nrm, hi.ceil - 0.075, hi.ceil - 0.03);
      const a2 = [a[0] + nrm[0] * t, a[1] + nrm[1] * t], b2 = [b[0] + nrm[0] * t, b[1] + nrm[1] * t];
      wash(a2, b2, nrm, hi.ceil - 0.004);
      hi.fixtures.cove.push({ a: a2, b: b2, y: hi.ceil - 0.05, n: nrm });
    }
  }
}

/** Light wells (cavedio): softly glowing white shafts behind the windows that face them. */
export function buildVoids(B, space, plan, ctx) {
  const H = (space.ceiling || 2.8) + 0.9;
  for (const v of space.voids || []) {
    if (!v.poly || v.poly.length < 3) continue;
    const p = insetPoly(v.poly, 0.012);
    for (const layer of ['full', 'cut']) {
      const b = B.get({ m: ctx.mats.voidGlow, cast: false, receive: false, name: 'cavedio' }, layer);
      const top = layer === 'cut' ? ctx.cutH : H;
      for (let i = 0; i < p.length; i++) {
        const a = p[i], c = p[(i + 1) % p.length];
        vquad(b, a[0], a[1], c[0], c[1], -0.3, top); // positive polygon: faces inwards
      }
      if (layer === 'full') flat(b, p, H, false);
    }
    flat(B.get({ m: ctx.mats.voidGlow, cast: false, receive: false, name: 'cavedio' }, 'common'), p, -0.3, true);
  }
}

/** Sheer curtains inside the glazing that asks for them: parted, gathered at both ends, full height. */
export function buildCurtains(B, plan, ctx) {
  const b = B.get({ m: ctx.mats.curtain, cast: false, receive: true, name: 'curtains', order: 4 }, 'full');
  b.extra = b.extra || { sway: { size: 3, data: [] } };
  const rail = B.get({ m: 'frame', cast: false, name: 'curtain-rail' }, 'full');
  let n = 0;
  for (const w of plan.walls) {
    for (const o of w.openings) {
      if (!o.curtain || !o.room) continue;
      const run = o.room === w.R ? w.run : w.back;
      if (!run) continue;
      const flip = run.flip;
      const s0 = flip ? w.len - o.s1 : o.s0, s1 = flip ? w.len - o.s0 : o.s1;
      const doors = (o.sliders || []).map((s) => (flip ? [w.len - s.s1, w.len - s.s0] : [s.s0, s.s1]));
      const len = s1 - s0;
      const wb = Math.min(0.95, Math.max(0.42, len * 0.2));
      const height = o.room.ceil - 0.035;
      const lat = run.tIn + 0.1;
      const panels = [];
      // left bunch
      let a = s0 - 0.14, c = a + wb;
      for (const [d0, d1] of doors) {
        if (c > d0 - 0.03 && a < d1) {
          c = d0 - 0.03;
          a = c - wb;
        }
      }
      a = Math.max(a, run.sA + 0.05);
      if (c - a > 0.2) panels.push([a, c]);
      // right bunch
      c = s1 + 0.14;
      a = c - wb;
      for (const [d0, d1] of doors) {
        if (a < d1 + 0.03 && c > d0) {
          a = d1 + 0.03;
          c = a + wb;
        }
      }
      c = Math.min(c, run.sB - 0.05);
      if (c - a > 0.2) panels.push([a, c]);
      for (const [pa, pc] of panels) {
        const width = pc - pa;
        const g = drape(width, height, { folds: Math.max(4, Math.round(width / 0.085)), depth: 0.13, seed: hashStr(`${o.room.id}|${n++}`) % 9973, flare: 0.3, quality: ctx.quality });
        const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
        const sc = (pa + pc) / 2;
        const cx = run.a[0] + run.d[0] * sc + run.n[0] * lat, cz = run.a[1] + run.d[1] * sc + run.n[1] * lat;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          b.p.push(cx + run.d[0] * x + run.n[0] * z, 0.015 + y, cz + run.d[1] * x + run.n[1] * z);
          const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
          b.n.push(run.d[0] * nx + run.n[0] * nz, ny, run.d[1] * nx + run.n[1] * nz);
          b.u.push(uv.getX(i), uv.getY(i));
          const wgt = Math.pow(Math.max(0, 1 - y / height), 1.3);
          b.extra.sway.data.push(run.n[0] * wgt, 0, run.n[1] * wgt);
        }
        g.dispose();
      }
      const r0 = [run.a[0] + run.d[0] * (s0 - 0.2), run.a[1] + run.d[1] * (s0 - 0.2)], r1 = [run.a[0] + run.d[0] * (s1 + 0.2), run.a[1] + run.d[1] * (s1 + 0.2)];
      obox(rail, r0[0], r0[1], r1[0], r1[1], lat - 0.014, lat + 0.014, o.room.ceil - 0.012, o.room.ceil, '+-u');
    }
  }
}
