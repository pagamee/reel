// Terraces and roof spaces in the façade vocabulary of the building: slab with a curved edge band,
// ribbed terracotta parapet or slim dark railing along the railing polyline, fins at finPosts,
// planters (terracotta body, bronze rim, soil) with plants, soffit with downlights when covered.
import { pointInPolygon, distToBoundary, distToSegment, polygonCentroid, polygonBounds } from '../../data/layouts.js';
import { flat, vquad, obox, sides, disc, quad, offsetLine, insetPoly, positive, area, prng, hashStr } from './geom.js';

const BAND = { m: 'terracottaFins', name: 'terrace-band' };
const RAIL = { m: 'blackMetal', cast: false, name: 'railing' };
export const FIN = { w: 0.1, d: 0.32, bottom: -0.3, top: 3.15 };
const PARAPET_TOP = 0.75;
const EDGE_TOP = 0.1;
const RAIL_TOP = 1.1;

/** Drops points closer than `min` to the last kept one (keeps both ends). */
function decimate(pts, min) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const l = out[out.length - 1];
    if (Math.hypot(pts[i][0] - l[0], pts[i][1] - l[1]) >= min) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function nearestOnPath(path, p) {
  let best = { d: Infinity, i: 0, t: [1, 0] };
  for (let i = 0; i < path.length - 1; i++) {
    const d = distToSegment(p, path[i], path[i + 1]);
    if (d < best.d) {
      const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) || 1;
      best = { d, i, t: [(path[i + 1][0] - path[i][0]) / l, (path[i + 1][1] - path[i][1]) / l] };
    }
  }
  return best;
}

function distToPlanters(planters, p) {
  let d = Infinity;
  for (const pl of planters) {
    if (pointInPolygon(p, pl.poly)) return 0;
    d = Math.min(d, distToBoundary(p, pl.poly).distance);
  }
  return d;
}

/**
 * buildOutdoor(B, plan, ctx) → { fins: [{ x, z, rot }], bars: [{ x, z, rot }], plants: [{ kind, position, scale, rotation, seed }] }
 * ctx = { quality, mats, cutH }
 */
export function buildOutdoor(B, plan, ctx) {
  const q = ctx.quality;
  const out = { fins: [], bars: [], plants: [] };
  const band = B.get(BAND, 'common');
  const rail = B.get(RAIL, 'common');
  for (const r of plan.rooms) {
    if (!r.open) continue;
    const def = r.def;
    const planters = def.planters || [];
    const rnd = prng(hashStr(`${plan.id}|${r.id}`));
    let edgeNormal = null; // outward side of the railing path (+1 = left normal)
    let path = null;

    if (def.railing && def.railing.length > 1) {
      path = decimate(def.railing, q === 'low' ? 0.3 : 0.16);
      // which side is outwards?
      const test = offsetLine(path, 0.3);
      let votes = 0;
      for (let i = 0; i < test.length; i += Math.max(1, Math.floor(test.length / 9))) votes += pointInPolygon(test[i], r.poly) ? -1 : 1;
      edgeNormal = votes >= 0 ? 1 : -1;
      const E = offsetLine(path, 0.12 * edgeNormal); // slab edge
      const I = offsetLine(path, 0.02 * edgeNormal); // inner face of the band
      // solid parapet where a planter sits behind it, railing elsewhere
      const n = path.length;
      const solid = path.map((p) => distToPlanters(planters, p) < 0.42);
      // remove stretches shorter than ~0.9 m
      const seg = [];
      for (let i = 0; i < n - 1; i++) seg.push(Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]));
      for (let pass = 0; pass < 2; pass++) {
        let i = 0;
        while (i < n) {
          let j = i, len = 0;
          while (j + 1 < n && solid[j + 1] === solid[i]) len += seg[j++];
          if (len < 0.9 && i > 0 && j < n - 1) for (let k = i; k <= j; k++) solid[k] = !solid[i];
          i = j + 1;
        }
      }
      let u = 0;
      for (let i = 0; i < n - 1; i++) {
        const s = solid[i] && solid[i + 1];
        const top = s ? PARAPET_TOP : EDGE_TOP;
        const l = seg[i];
        // outer face (looks outwards), inner face, top
        const eo = [E[i], E[i + 1]], ei = [I[i], I[i + 1]];
        const dx = eo[1][0] - eo[0][0], dz = eo[1][1] - eo[0][1];
        const fwd = edgeNormal > 0; // vquad front = left normal of its travel direction
        if (fwd) vquad(band, eo[0][0], eo[0][1], eo[1][0], eo[1][1], -0.3, top, u);
        else vquad(band, eo[1][0], eo[1][1], eo[0][0], eo[0][1], -0.3, top, -u - l);
        if (fwd) vquad(band, ei[1][0], ei[1][1], ei[0][0], ei[0][1], 0, top, -u - l);
        else vquad(band, ei[0][0], ei[0][1], ei[1][0], ei[1][1], 0, top, u);
        flat(band, [eo[0], eo[1], ei[1], ei[0]], top, true, (x, z) => [u + (x - eo[0][0]) * (dx / (l || 1)) + (z - eo[0][1]) * (dz / (l || 1)), top + 0.05]);
        // step between a parapet and a railing stretch
        if (i > 0 && (solid[i - 1] && solid[i]) !== s) {
          const a = E[i], b = I[i];
          vquad(band, a[0], a[1], b[0], b[1], EDGE_TOP, PARAPET_TOP);
          vquad(band, b[0], b[1], a[0], a[1], EDGE_TOP, PARAPET_TOP);
        }
        if (!s) {
          // slim railing: flat top rail, bottom rail, bars
          const a = path[i], b = path[i + 1];
          obox(rail, a[0], a[1], b[0], b[1], -0.022, 0.022, RAIL_TOP - 0.012, RAIL_TOP, '+-tu');
          obox(rail, a[0], a[1], b[0], b[1], -0.008, 0.008, 0.06, 0.075, '+-t');
        }
        u += l;
      }
      // bars at an even pitch along the open stretches
      const pitch = q === 'low' ? 0.2 : q === 'high' ? 0.11 : 0.125;
      let acc = pitch / 2;
      for (let i = 0; i < n - 1; i++) {
        const s = solid[i] && solid[i + 1];
        const l = seg[i];
        if (s) {
          acc = pitch / 2;
          continue;
        }
        const a = path[i], b = path[i + 1];
        const rot = -Math.atan2(b[1] - a[1], b[0] - a[0]);
        while (acc < l) {
          const f = acc / l;
          out.bars.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, rot });
          acc += pitch;
        }
        acc -= l;
      }
    }

    // fins exactly where the plan draws them
    if (def.fins !== false) {
      for (const fp of def.finPosts || []) {
        let rot = 0;
        if (path) {
          const t = nearestOnPath(path, fp).t;
          rot = -Math.atan2(t[1], t[0]); // local X (thin side) along the edge
        }
        out.fins.push({ x: fp[0], z: fp[1], rot });
      }
    }

    // soffit of the terrace above + its slab edge, downlights
    if (def.covered) {
      const H = r.H;
      const sof = B.get({ m: ctx.mats.ceil, name: 'soffit' }, 'full');
      flat(sof, r.poly, H, false);
      flat(B.get({ m: 'concrete', name: 'roof-plate' }, 'full'), r.poly, FIN.top - 0.03, true);
      if (path) {
        const E = offsetLine(path, 0.09 * edgeNormal);
        let u = 0;
        const bb = B.get(BAND, 'full');
        for (let i = 0; i < E.length - 1; i++) {
          const a = E[i], b = E[i + 1];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const fwd = edgeNormal > 0;
          if (fwd) vquad(bb, a[0], a[1], b[0], b[1], H - 0.05, FIN.top - 0.03, u);
          else vquad(bb, b[0], b[1], a[0], a[1], H - 0.05, FIN.top - 0.03, -u - l);
          u += l;
        }
        // surface-mounted downlights along the middle of the terrace
        const mid = offsetLine(decimate(def.railing, 2.3), -1.15 * edgeNormal);
        const can = B.get({ m: 'blackMetal', cast: false, name: 'soffit-cans' }, 'full');
        const led = B.get({ m: ctx.mats.led, cast: false, receive: false, name: 'led' }, 'full');
        for (const p of mid) {
          if (!pointInPolygon(p, r.poly) || distToBoundary(p, r.poly).distance < 0.45) continue;
          obox(can, p[0] - 0.04, p[1], p[0] + 0.04, p[1], -0.04, 0.04, H - 0.07, H, '+-abu');
          disc(led, p[0], p[1], 0.03, H - 0.0715, false, 8);
          r.fixtures.down.push([p[0], H - 0.07, p[1]]);
        }
      }
    }

    // planters + plants
    const step = q === 'low' ? 0.62 : q === 'high' ? 0.4 : 0.48;
    planters.forEach((pl, pi) => {
      const h = pl.height || 0.55;
      const poly = positive(pl.poly);
      const inner = insetPoly(poly, 0.045);
      sides(B.get({ m: 'terracotta', name: 'planters' }, 'common'), poly, 0, h, true);
      const rim = B.get({ m: 'bronze', name: 'planter-rim' }, 'common');
      const innerOk = Math.abs(area(inner)) > 0.02 && area(inner) > 0;
      if (innerOk) {
        // rim ring as a strip between the outline and its inset
        for (let i = 0; i < poly.length; i++) {
          const j = (i + 1) % poly.length;
          flat(rim, [poly[i], poly[j], inner[j], inner[i]], h, true);
        }
        sides(rim, inner, h - 0.05, h, false);
        flat(B.get({ m: 'soil', cast: false, name: 'soil' }, 'common'), inner, h - 0.05, true);
      } else flat(B.get({ m: 'soil', cast: false, name: 'soil' }, 'common'), poly, h, true);

      const kind = pl.plants || 'mixed';
      const bb = polygonBounds(poly);
      const ySoil = h - 0.05;
      const roof = !def.covered;
      const seedBase = hashStr(`${r.id}|${pi}`) % 1000;
      let k = 0;
      const add = (name, x, z, scale, extra = {}) => out.plants.push({ kind: name, position: [x, extra.y ?? ySoil, z], scale, seed: seedBase + k++ * 3.7, ...extra });
      const big = Math.abs(area(poly));
      if (kind === 'tree' || (kind === 'mixed' && big > 3.2)) {
        const c = polygonCentroid(poly);
        if (pointInPolygon(c, poly)) add(roof ? 'tree' : rnd() < 0.5 ? 'olive' : 'tree', c[0], c[1], roof ? 0.75 + rnd() * 0.25 : 0.5 + rnd() * 0.1);
      }
      for (let x = bb.minX + step * 0.4; x < bb.maxX; x += step) {
        for (let z = bb.minZ + step * 0.4; z < bb.maxZ; z += step) {
          const p = [x + (rnd() - 0.5) * step * 0.7, z + (rnd() - 0.5) * step * 0.7];
          if (!pointInPolygon(p, poly) || distToBoundary(p, poly).distance < 0.1) continue;
          const t = rnd();
          if (kind === 'lavender') add(t < 0.75 ? 'lavender' : 'grassTuft', p[0], p[1], 0.8 + rnd() * 0.4);
          else if (kind === 'cascade') add(t < 0.6 ? 'fern' : 'shrub', p[0], p[1], 0.6 + rnd() * 0.35);
          else if (kind === 'shrub') add(t < 0.72 ? 'shrub' : t < 0.88 ? 'fern' : 'grassTuft', p[0], p[1], 0.65 + rnd() * 0.5);
          else add(t < 0.5 ? 'shrub' : t < 0.68 ? 'lavender' : t < 0.86 ? 'fern' : 'grassTuft', p[0], p[1], 0.6 + rnd() * 0.5);
        }
      }
      // cascading plants over the parapet where the planter touches the edge
      if (path && kind !== 'lavender' && kind !== 'tree') {
        const E = offsetLine(path, 0.1 * edgeNormal);
        let acc = 0.3;
        for (let i = 0; i < path.length - 1; i++) {
          const a = path[i], b = path[i + 1];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          acc += l;
          if (acc < (kind === 'cascade' ? 0.55 : 0.8)) continue;
          const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const inside = pointInPolygon(m, poly) || distToBoundary(m, poly).distance < 0.3;
          if (!inside) continue;
          acc = rnd() * 0.25;
          const e = [(E[i][0] + E[i + 1][0]) / 2, (E[i][1] + E[i + 1][1]) / 2];
          const nx = e[0] - m[0], nz = e[1] - m[1];
          add('cascade', e[0], e[1], 0.75 + rnd() * 0.45, { y: PARAPET_TOP - 0.03, rotation: Math.atan2(nx, nz) });
        }
      }
    });
  }
  return out;
}
