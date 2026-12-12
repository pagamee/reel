#!/usr/bin/env node
// Top-down 2D renders of the layouts in src/data/layouts.js: the verification tool used while
// tracing the real floor plans (walls dark, rooms tinted, hatched service zones, terraces grey with
// planters and fins, furniture outlines, red dot at the entrance, "CAVEDIO" labels).
//
//   node scripts/render-plans.mjs [options]
//     --out <dir>        output folder (default: <os tmp>/foro-plans)
//     --only A26,lobby   only these spaces (default: every unit and shared space)
//     --png              also rasterise <id>.png (needs Playwright + Chromium on this machine)
//     --ref <dir>        folder holding the dossier plans (plan-0NN.png): also writes
//                        <id>-compare.png (original | render) and <id>-overlay.png (linework of
//                        the layout drawn over the original plan, 2×). Reference images are only
//                        read, never copied into the project.
//     --styled           also writes <id>-styled.png: styling items, room names, hotspot numbers,
//                        stand points and view headings (red) and extra viewpoints (orange)
//     --extras           draw the styling items (furniture flagged extra:true) too
//     --hotspots         draw hotspot numbers and stand points / headings
//     --labels           write room names
//     --layouts <file>   alternative layouts module (default ../src/data/layouts.js)
//
// Units traced from a plan (space.trace) are drawn in the pixel frame of the plan image
// (1094 × 1092), i.e. exactly as published; the other spaces are fitted to the page in their
// published orientation (planRotation).
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const OUT = resolve(opt('out', join(tmpdir(), 'foro-plans')));
const REF = opt('ref', null);
const ONLY = opt('only', null)?.split(',');
const SHOW_EXTRAS = flag('extras');
const SHOW_HOTSPOTS = flag('hotspots');
const SHOW_LABELS = flag('labels');
const STYLED = flag('styled');
const WANT_PNG = flag('png') || !!REF || STYLED;

const L = await import(pathToFileURL(resolve(opt('layouts', join(here, '../src/data/layouts.js')))).href);
const { WALL, normalizeSpace, pointInPolygon, distToBoundary, polygonCentroid, polygonBounds, furnitureCorners } = L;
const BUILT_IN = ['wardrobe', 'kitchenTall', 'lockerWall'];

// ────────────────────────────────────────── palette ──────────────────────────────────────────
const C = {
  wall: '#515453',
  wood: '#c2ae9f',
  stone: '#d2c8bd',
  tile: '#d8d4cd',
  paving: '#cbcbcb',
  grass: '#9fbb7c',
  water: '#a9cfd8',
  band: '#f6f3ec',
  line: '#8f8a84',
  furn: '#ececec',
  furnLine: '#9a928b',
  green: '#93aa74',
  greenDark: '#5e7a48',
  fin: '#5b4630',
  red: '#8a2f2b',
  glass: '#fdfdfd',
};
const FLOOR_FILL = { parquet: C.wood, stone: C.stone, tile: C.tile, paving: C.paving, grass: C.grass, water: C.water };
const OPEN_AIR = ['terrace', 'rooftop', 'putting', 'pergola'];
const f1 = (v) => (Math.round(v * 10) / 10).toString();

// ───────────────────────────────────────── view frame ────────────────────────────────────────
function makeView(space) {
  if (space.trace) {
    const { pxPerM, origin, rotate } = space.trace;
    const s = rotate === 180 ? -1 : 1;
    return { W: 1094, H: 1092, S: pxPerM, rot: rotate || 0, px: ([x, z]) => [origin[0] + s * x * pxPerM, origin[1] + s * z * pxPerM] };
  }
  const rot = space.planRotation || 0;
  const s = rot === 180 ? -1 : 1;
  const pts = space.rooms.flatMap((r) => r.poly).concat(space.shell || []).map(([x, z]) => [s * x, s * z]);
  const b = polygonBounds(pts);
  const M = 70;
  const S = Math.min(48, (1094 - 2 * M) / b.width, (1092 - 2 * M) / b.depth);
  const ox = (1094 - b.width * S) / 2 - b.minX * S;
  const oz = (1092 - b.depth * S) / 2 - b.minZ * S;
  return { W: 1094, H: 1092, S, rot, px: ([x, z]) => [ox + s * x * S, oz + s * z * S] };
}

// ───────────────────────────────────────── geometry ──────────────────────────────────────────
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
const isOpenAir = (r) => OPEN_AIR.includes(r.type);

/** Closest edge of a polygon to p → { a, b, u (unit along), n (unit normal pointing OUT of the polygon) }. */
function edgeAt(poly, p) {
  const { edge } = distToBoundary(p, poly);
  const a = poly[edge];
  const b = poly[(edge + 1) % poly.length];
  const u = unit(sub(b, a));
  let n = [-u[1], u[0]];
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (pointInPolygon(add(m, mul(n, 0.05)), poly)) n = mul(n, -1);
  return { a, b, u, n };
}

/** Splits every edge of every interior room into runs: 'interior' (shared with another interior room) | 'outer'. */
function wallRuns(space) {
  const rooms = space.rooms.filter((r) => !isOpenAir(r));
  const runs = [];
  for (const r of rooms) {
    const others = rooms.filter((q) => q !== r);
    for (let i = 0; i < r.poly.length; i++) {
      const a = r.poly[i];
      const b = r.poly[(i + 1) % r.poly.length];
      const l = len(sub(b, a));
      if (l < 1e-4) continue;
      const n = Math.max(1, Math.ceil(l / 0.03));
      let cur = null;
      for (let k = 0; k < n; k++) {
        const t0 = k / n;
        const t1 = (k + 1) / n;
        const mid = add(a, mul(sub(b, a), (t0 + t1) / 2));
        const kind = others.some((q) => distToBoundary(mid, q.poly).distance < 0.012) ? 'interior' : 'outer';
        if (cur && cur.kind === kind) cur.t1 = t1;
        else {
          cur = { kind, t0, t1, a, b, room: r };
          runs.push(cur);
        }
      }
    }
  }
  return runs.map((q) => ({ kind: q.kind, room: q.room, a: add(q.a, mul(sub(q.b, q.a), q.t0)), b: add(q.a, mul(sub(q.b, q.a), q.t1)) }));
}

// ───────────────────────────────────── furniture symbols ─────────────────────────────────────
// Local frame in metres: x across the front, y = depth, FRONT at y = −d/2 (drawn up at rot 0).
function symbol(f) {
  const w = f.w || 0.6;
  const d = f.d || 0.6;
  const x0 = -w / 2;
  const y0 = -d / 2;
  const R = (x, y, ww, hh, rx = 0.02, extra = '') => `<rect x="${x.toFixed(3)}" y="${y.toFixed(3)}" width="${ww.toFixed(3)}" height="${hh.toFixed(3)}" rx="${rx}" ${extra}/>`;
  const Ln = (x1, y1, x2, y2, extra = '') => `<line x1="${x1.toFixed(3)}" y1="${y1.toFixed(3)}" x2="${x2.toFixed(3)}" y2="${y2.toFixed(3)}" ${extra}/>`;
  const El = (cx, cy, rx, ry, extra = '') => `<ellipse cx="${cx.toFixed(3)}" cy="${cy.toFixed(3)}" rx="${rx.toFixed(3)}" ry="${ry.toFixed(3)}" ${extra}/>`;
  const body = R(x0, y0, w, d);
  const nofill = 'fill="none"';
  switch (f.kind) {
    case 'sofa':
    case 'outdoorSofa': {
      const n = Math.max(1, Math.round((w - 0.3) / 0.75));
      let s = body + R(x0, d / 2 - 0.2, w, 0.2, 0.03) + R(x0, y0, 0.15, d, 0.03) + R(w / 2 - 0.15, y0, 0.15, d, 0.03);
      for (let i = 1; i < n; i++) s += Ln(x0 + 0.15 + ((w - 0.3) * i) / n, y0, x0 + 0.15 + ((w - 0.3) * i) / n, d / 2 - 0.2);
      return s;
    }
    case 'sofaL': {
      const sd = Math.min(d, f.seatDepth || 0.95); // depth of the main body (at the back)
      const cw = Math.min(w, f.chaiseWidth || 0.95);
      const right = f.chaise !== 'left';
      const cx = right ? w / 2 - cw : x0;
      const P = right
        ? [[x0, d / 2 - sd], [w / 2 - cw, d / 2 - sd], [w / 2 - cw, y0], [w / 2, y0], [w / 2, d / 2], [x0, d / 2]]
        : [[x0, y0], [x0 + cw, y0], [x0 + cw, d / 2 - sd], [w / 2, d / 2 - sd], [w / 2, d / 2], [x0, d / 2]];
      return (
        `<polygon points="${P.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' ')}"/>` +
        R(x0, d / 2 - 0.2, w, 0.2, 0.03) +
        Ln(cx, d / 2 - sd, cx + cw, d / 2 - sd) +
        Ln(right ? cx : cx + cw, d / 2 - sd, right ? cx : cx + cw, d / 2 - 0.2)
      );
    }
    case 'armchair':
    case 'outdoorChair':
      return body + R(x0, d / 2 - 0.16, w, 0.16, 0.03) + R(x0, y0 + 0.05, 0.12, d - 0.05, 0.03) + R(w / 2 - 0.12, y0 + 0.05, 0.12, d - 0.05, 0.03);
    case 'bed': {
      const pw = (w - 0.2) / 2;
      return body + R(x0 + 0.06, d / 2 - 0.42, pw, 0.34, 0.05) + R(0.04, d / 2 - 0.42, pw, 0.34, 0.05) + Ln(x0, d / 2 - 0.5, 0, d / 2 - 0.95) + Ln(0, d / 2 - 0.95, x0 + 0.02, d / 2 - 1.05) + Ln(x0, d / 2 - 0.5, w / 2, d / 2 - 0.5, 'stroke-dasharray="none"');
    }
    case 'bedSingle':
    case 'daybed':
      return body + R(x0 + 0.08, d / 2 - 0.4, w - 0.16, 0.32, 0.05) + Ln(x0, d / 2 - 0.48, w / 2, d / 2 - 0.48) + Ln(x0, d / 2 - 0.48, w / 2 - 0.1, d / 2 - 0.85);
    case 'wardrobe':
    case 'lockerWall': {
      let s = body + Ln(x0, 0, w / 2, 0, 'stroke-dasharray="0.05 0.05"');
      const n = Math.max(1, Math.round(w / 0.5));
      for (let i = 1; i < n; i++) s += Ln(x0 + (w * i) / n, y0, x0 + (w * i) / n, y0 + 0.08);
      return s;
    }
    case 'chair':
    case 'officeChair':
      return R(x0, y0, w, d, 0.1) + Ln(x0 + 0.04, d / 2 - 0.06, w / 2 - 0.04, d / 2 - 0.06);
    case 'stool':
    case 'pouf':
    case 'sideTable':
    case 'outdoorTable':
      return El(0, 0, w / 2, d / 2);
    case 'tvUnit': {
      // screen: centred on f.screen (local x), on the cabinet near the wall; a slim wall-hung unit is all screen
      const sw = Math.min(w * 0.8, 1.6);
      const sx = Math.max(x0, Math.min(w / 2 - sw, (f.screen || 0) - sw / 2));
      const sy = d >= 0.3 ? d / 2 - 0.2 : -Math.min(0.035, d / 2);
      return body + R(sx, sy, sw, Math.min(0.07, d), 0.01, 'fill="#8d8f90" stroke="none"');
    }
    case 'kitchenRun':
    case 'kitchenIsland': {
      let s = body;
      if (Number.isFinite(f.hob)) {
        const r = Math.min(0.09, d / 5);
        for (const [dx, dy] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) s += El(f.hob + dx, dy, r, r, nofill);
      }
      if (Number.isFinite(f.sink)) s += R(f.sink - 0.25, -Math.min(0.2, d / 2 - 0.08), 0.5, Math.min(0.4, d - 0.16), 0.05, nofill);
      return s;
    }
    case 'kitchenTall':
    case 'fridge':
      return body + Ln(x0, y0, w / 2, d / 2) + Ln(x0, d / 2, w / 2, y0);
    case 'bath':
      return body + R(x0 + 0.06, y0 + 0.06, w - 0.12, d - 0.12, Math.min(0.22, d / 2 - 0.07), nofill);
    case 'shower':
      return body + El(0, 0, 0.05, 0.05, nofill) + Ln(x0, y0, w / 2, d / 2, 'stroke-opacity="0.35"') + Ln(x0, d / 2, w / 2, y0, 'stroke-opacity="0.35"');
    case 'wc':
      return R(x0 + 0.02, d / 2 - 0.16, w - 0.04, 0.16, 0.02) + El(0, -0.06, w / 2 - 0.02, d / 2 - 0.08);
    case 'bidet':
      return R(x0, y0, w, d, Math.min(w, d) / 2.4) + El(0, 0.02, w / 4, d / 4, nofill);
    case 'vanity':
      return body + El(0, 0, Math.min(0.22, w / 2 - 0.08), Math.min(0.16, d / 2 - 0.06), nofill) + El(0, d / 2 - 0.07, 0.02, 0.02, nofill);
    case 'washer':
      return body + El(0, 0, Math.min(w, d) / 3.2, Math.min(w, d) / 3.2, nofill);
    case 'rug':
    case 'outdoorRug':
    case 'mat':
      return R(x0, y0, w, d, 0.02, 'fill="none" stroke-dasharray="0.08 0.06"');
    case 'plant':
    case 'planterPot':
      return El(0, 0, w / 2, d / 2, `fill="${C.green}"`);
    case 'floorLamp':
    case 'tableLamp':
    case 'lantern':
    case 'pendant':
      return f.kind === 'pendant' && w > 0.5 ? R(x0, y0, w, d, 0.05, 'fill="#fff6d8"') : El(0, 0, w / 2, d / 2, 'fill="#fff6d8"') + Ln(-w / 2, 0, w / 2, 0) + Ln(0, -d / 2, 0, d / 2);
    case 'art':
    case 'mirror':
    case 'marbleWall':
    case 'boiserie':
    case 'curtain':
    case 'towelRail':
      return R(x0, y0, w, Math.max(d, 0.03), 0, 'fill="#b9a58e"');
    case 'parasol':
      return El(0, 0, w / 2, d / 2, 'fill="none" stroke-dasharray="0.1 0.08"') + Ln(-w / 2, 0, w / 2, 0) + Ln(0, -d / 2, 0, d / 2);
    case 'pergola': {
      let s = R(x0, y0, w, d, 0, 'fill="none" stroke-dasharray="0.14 0.08"');
      const n = Math.max(2, Math.round(w / 0.45));
      for (let i = 1; i < n; i++) s += Ln(x0 + (w * i) / n, y0, x0 + (w * i) / n, d / 2, 'stroke-opacity="0.4"');
      return s;
    }
    case 'lounger':
      return body + R(x0 + 0.05, d / 2 - 0.5, w - 0.1, 0.4, 0.05);
    case 'treadmill':
    case 'elliptical':
    case 'bike':
      return body + R(x0 + 0.1, y0 + 0.25, w - 0.2, d - 0.35, 0.03, nofill) + Ln(x0, y0 + 0.14, w / 2, y0 + 0.14);
    case 'puttingHole':
      return El(0, 0, 0.09, 0.09, 'fill="#222"') + Ln(0, 0, 0, -0.5) + `<polygon points="0,-0.5 0.22,-0.42 0,-0.34" fill="${C.red}" stroke="none"/>`;
    case 'reception':
    case 'bar':
      return body + Ln(x0, y0 + Math.min(0.3, d / 2), w / 2, y0 + Math.min(0.3, d / 2));
    default:
      return body;
  }
}

// ─────────────────────────────────────────── render ──────────────────────────────────────────
function render(raw, { wire = false, extras = SHOW_EXTRAS, hotspots = SHOW_HOTSPOTS, labels = SHOW_LABELS } = {}) {
  const space = raw._normalized ? raw : normalizeSpace(raw);
  const V = makeView(space);
  const { S } = V;
  const P = (p) => V.px(p).map(f1).join(',');
  const pts = (poly) => poly.map(P).join(' ');
  const o = [];
  const rooms = space.rooms;
  const inside = rooms.filter((r) => !isOpenAir(r));
  const outside = rooms.filter(isOpenAir);
  const sw = (m) => f1(Math.max(0.6, m * S));
  const byId = new Map(rooms.map((r) => [r.id, r]));

  o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${V.W}" height="${V.H}" viewBox="0 0 ${V.W} ${V.H}" font-family="Helvetica, Arial, sans-serif">`);
  o.push(`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="6" y2="0" stroke="#55514d" stroke-width="1.5" stroke-opacity="0.55"/></pattern></defs>`);
  if (!wire) o.push(`<rect width="100%" height="100%" fill="#ffffff"/>`);

  // 1 · open-air rooms: paving, parapet band, planters, fins
  for (const r of outside) {
    if (wire) {
      o.push(`<polygon points="${pts(r.poly)}" fill="none" stroke="#00a53c" stroke-width="1.4"/>`);
      if (r.railing) o.push(`<polyline points="${pts(r.railing)}" fill="none" stroke="#00b7c7" stroke-width="0.8"/>`);
      for (const p of r.planters) o.push(`<polygon points="${pts(p.poly)}" fill="none" stroke="#0a7a2c" stroke-width="1.2" stroke-dasharray="4 2"/>`);
      for (const q of r.finPosts || []) o.push(`<circle cx="${f1(V.px(q)[0])}" cy="${f1(V.px(q)[1])}" r="3.4" fill="none" stroke="#e000e0" stroke-width="0.8"/>`);
      continue;
    }
    o.push(`<polygon points="${pts(r.poly)}" fill="${FLOOR_FILL[r.floor] || C.paving}" stroke="${C.line}" stroke-width="0.8"/>`);
    if (r.railing) {
      o.push(`<polyline points="${pts(r.railing)}" fill="none" stroke="${C.band}" stroke-width="${sw(0.22)}"/>`);
      o.push(`<polyline points="${pts(r.railing)}" fill="none" stroke="${C.line}" stroke-width="0.9"/>`);
    }
    for (const p of r.planters) {
      const [cx, cz] = polygonCentroid(p.poly);
      const b = polygonBounds(p.poly);
      o.push(`<polygon points="${pts(p.poly)}" fill="${C.green}" stroke="${C.greenDark}" stroke-width="0.9"/>`);
      // a few leaves so that planters read as planting (deterministic)
      const n = Math.max(8, Math.round((b.width * b.depth) / 0.12));
      let seed = (Math.abs(Math.round((cx * 97 + cz * 31) * 100)) % 2147483646) + 1; // > 0 also for negative coordinates
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n; i++) {
        const q = [b.minX + rnd() * b.width, b.minZ + rnd() * b.depth];
        if (!pointInPolygon(q, p.poly)) continue;
        const a = rnd() * Math.PI * 2;
        const l = 0.1 + rnd() * 0.16;
        const [x1, y1] = V.px(q);
        const [x2, y2] = V.px([q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l]);
        o.push(`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${C.greenDark}" stroke-width="1" stroke-opacity="0.75"/>`);
      }
    }
    for (const q of r.finPosts || []) {
      const [x, y] = V.px(q);
      const h = Math.max(2.4, 0.06 * S);
      o.push(`<rect x="${f1(x - h)}" y="${f1(y - h)}" width="${f1(2 * h)}" height="${f1(2 * h)}" fill="${C.fin}"/>`);
    }
  }

  // 2 · wall mass (outer face of the perimeter walls)
  if (space.shell) o.push(wire ? `<polygon points="${pts(space.shell)}" fill="none" stroke="#ff8a00" stroke-width="1.2"/>` : `<polygon points="${pts(space.shell)}" fill="${C.wall}"/>`);

  // 3 · interior rooms
  for (const r of inside) {
    if (wire) {
      o.push(`<polygon points="${pts(r.poly)}" fill="none" stroke="#ff1010" stroke-width="1.2"/>`);
      continue;
    }
    o.push(`<polygon points="${pts(r.poly)}" fill="${FLOOR_FILL[r.floor] || C.wood}"/>`);
    if (r.hatched) o.push(`<polygon points="${pts(r.poly)}" fill="url(#hatch)"/>`);
    for (const z of r.hatchZones || []) o.push(`<polygon points="${pts(z)}" fill="url(#hatch)"/>`);
  }

  // 4 · walls on the room edges
  if (!wire) {
    for (const run of wallRuns(space)) {
      const [x1, y1] = V.px(run.a);
      const [x2, y2] = V.px(run.b);
      const t = run.kind === 'interior' ? WALL.interior : WALL.exterior;
      o.push(`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${C.wall}" stroke-width="${sw(t)}" stroke-linecap="${run.kind === 'interior' ? 'butt' : 'square'}"/>`);
    }
  }

  // helpers for openings: a band across the wall at a point of a room's boundary
  const band = (room, a, b, inM, outM) => {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const e = edgeAt(room.poly, mid);
    return { poly: [add(a, mul(e.n, -inM)), add(b, mul(e.n, -inM)), add(b, mul(e.n, outM)), add(a, mul(e.n, outM))], e };
  };
  const sharedWithInterior = (room, p) => inside.some((q) => q !== room && distToBoundary(p, q.poly).distance < 0.02);

  // 5 · windows
  for (const r of inside) {
    for (const w of r.windows) {
      if (wire) {
        o.push(`<line x1="${f1(V.px(w.a)[0])}" y1="${f1(V.px(w.a)[1])}" x2="${f1(V.px(w.b)[0])}" y2="${f1(V.px(w.b)[1])}" stroke="#00b4ff" stroke-width="3" stroke-opacity="0.8"/>`);
        continue;
      }
      const g = band(r, w.a, w.b, WALL.exterior / 2 + 0.01, w.kind === 'glazing' ? 0.27 : 0.18);
      o.push(`<polygon points="${pts(g.poly)}" fill="${C.glass}"/>`);
      const off = mul(g.e.n, -WALL.exterior / 2 + 0.04);
      o.push(`<line x1="${f1(V.px(add(w.a, off))[0])}" y1="${f1(V.px(add(w.a, off))[1])}" x2="${f1(V.px(add(w.b, off))[0])}" y2="${f1(V.px(add(w.b, off))[1])}" stroke="${C.line}" stroke-width="1.6"/>`);
    }
  }

  // 6 · doors
  const drawLeaf = (at, e, width, hinge, swing, colour) => {
    const right = [-e.n[1], e.n[0]]; // right-hand side of someone looking out through the door
    const side = hinge === 'right' ? 1 : -1;
    const hp = add(at, mul(right, (side * width) / 2));
    const dir = swing === 'out' ? e.n : mul(e.n, -1);
    const tip = add(hp, mul(dir, width));
    const far = add(at, mul(right, (-side * width) / 2));
    const [hx, hy] = V.px(hp);
    const [tx, ty] = V.px(tip);
    const [fx, fy] = V.px(far);
    const cross = (tx - hx) * (fy - hy) - (ty - hy) * (fx - hx);
    return (
      `<line x1="${f1(hx)}" y1="${f1(hy)}" x2="${f1(tx)}" y2="${f1(ty)}" stroke="${colour}" stroke-width="1.3"/>` +
      `<path d="M${f1(tx)},${f1(ty)} A${f1(width * S)},${f1(width * S)} 0 0 ${cross > 0 ? 1 : 0} ${f1(fx)},${f1(fy)}" fill="none" stroke="${colour}" stroke-width="0.7" stroke-opacity="0.8"/>`
    );
  };
  for (const r of rooms) {
    for (const d of r.doors) {
      const e = edgeAt(r.poly, d.at);
      const a = add(d.at, mul(e.u, -d.width / 2));
      const b = add(d.at, mul(e.u, d.width / 2));
      if (wire) {
        o.push(`<line x1="${f1(V.px(a)[0])}" y1="${f1(V.px(a)[1])}" x2="${f1(V.px(b)[0])}" y2="${f1(V.px(b)[1])}" stroke="#e000e0" stroke-width="3" stroke-opacity="0.85"/>`);
        if (d.kind === 'hinged') o.push(drawLeaf(d.at, e, d.width, d.hinge || 'left', d.swing || 'in', '#e000e0'));
        continue;
      }
      const target = byId.get(d.to);
      const facade = target && (isOpenAir(target) !== isOpenAir(r));
      const interior = !facade && sharedWithInterior(r, d.at);
      const half = (interior ? WALL.interior : WALL.exterior) / 2 + 0.012;
      const g = band(r, a, b, half, facade ? 0.27 : half);
      const fill = d.kind === 'slider' ? C.glass : FLOOR_FILL[r.floor] || C.wood;
      o.push(`<polygon points="${pts(g.poly)}" fill="${fill}"/>`);
      if (r.hatched && d.kind !== 'slider') o.push(`<polygon points="${pts(g.poly)}" fill="url(#hatch)"/>`);
      const A = V.px(a);
      const B = V.px(b);
      if (d.kind === 'hinged') o.push(drawLeaf(d.at, e, d.width, d.hinge || 'left', d.swing || 'in', C.furnLine));
      else if (d.kind === 'sliding') o.push(`<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" stroke="${C.furnLine}" stroke-width="2"/>`);
      else if (d.kind === 'slider') {
        const o1 = mul(e.n, -0.05);
        const o2 = mul(e.n, 0.02);
        const m = d.at;
        const p1 = V.px(add(a, o1));
        const p2 = V.px(add(m, o1));
        const p3 = V.px(add(m, o2));
        const p4 = V.px(add(b, o2));
        o.push(`<line x1="${f1(p1[0])}" y1="${f1(p1[1])}" x2="${f1(p2[0])}" y2="${f1(p2[1])}" stroke="#4b4b4b" stroke-width="1.8"/><line x1="${f1(p3[0])}" y1="${f1(p3[1])}" x2="${f1(p4[0])}" y2="${f1(p4[1])}" stroke="#4b4b4b" stroke-width="1.8"/>`);
      } else o.push(`<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" stroke="${C.furnLine}" stroke-width="0.7" stroke-dasharray="3 3"/>`);
    }
  }

  // 7 · entrance: gap in the wall, leaf, red dot outside
  if (space.entrance && byId.has(space.entrance.room)) {
    const r = byId.get(space.entrance.room);
    const en = space.entrance;
    const e = edgeAt(r.poly, en.at);
    const w = en.width || 1;
    const a = add(en.at, mul(e.u, -w / 2));
    const b = add(en.at, mul(e.u, w / 2));
    const dot = V.px(en.marker || add(en.at, mul(e.n, 0.74)));
    const dotR = space.trace ? 12 : 0.28 * S; // the published plans draw the dot the same size at every scale
    if (wire) {
      o.push(`<line x1="${f1(V.px(a)[0])}" y1="${f1(V.px(a)[1])}" x2="${f1(V.px(b)[0])}" y2="${f1(V.px(b)[1])}" stroke="#e000e0" stroke-width="4"/>`);
      o.push(`<circle cx="${f1(dot[0])}" cy="${f1(dot[1])}" r="${f1(dotR)}" fill="none" stroke="#e000e0" stroke-width="1.5"/>`);
    } else {
      const g = band(r, a, b, WALL.exterior / 2 + 0.012, 0.3);
      o.push(`<polygon points="${pts(g.poly)}" fill="#fbfbf8" stroke="${C.line}" stroke-width="0.6"/>`);
      o.push(drawLeaf(en.at, e, w * 0.9, en.hinge || 'right', 'in', C.furnLine));
      o.push(`<circle cx="${f1(dot[0])}" cy="${f1(dot[1])}" r="${f1(dotR)}" fill="${C.red}"/>`);
    }
  }

  // 8 · furniture
  for (const r of rooms) {
    for (const f of r.furniture) {
      if (f.extra && !extras) continue;
      const [x, y] = V.px([f.x, f.z]);
      const style = wire
        ? `fill="none" stroke="${f.extra ? '#7a5cff' : '#1456ff'}" stroke-width="1"`
        : f.extra
          ? `fill="#eef3ff" fill-opacity="0.55" stroke="#5b79c9" stroke-width="0.9" stroke-dasharray="3 2"`
          : `fill="${C.furn}" stroke="${C.furnLine}" stroke-width="0.9"`;
      o.push(`<g transform="translate(${f1(x)},${f1(y)}) rotate(${f1((f.rot || 0) + V.rot)}) scale(${S.toFixed(3)})" ${style} vector-effect="non-scaling-stroke">${symbol(f).replace(/<(rect|line|ellipse|polygon|path)/g, '<$1 vector-effect="non-scaling-stroke"')}</g>`);
      const lowered = r.hatched || (r.hatchZones || []).some((z) => pointInPolygon([f.x, f.z], z));
      const hatchIt = f.builtIn || f.variant === 'wallUnits' || (lowered && (BUILT_IN.includes(f.kind) || f.kind === 'kitchenRun' || f.kind === 'kitchenIsland'));
      if (!wire && hatchIt) o.push(`<polygon points="${pts(furnitureCorners(f))}" fill="url(#hatch)"/>`);
      if (wire) {
        // front marker: a tick on the front side
        const a = (((f.rot || 0) + V.rot) * Math.PI) / 180;
        const fx = x + Math.sin(a) * ((f.d || 0.6) / 2) * S;
        const fy = y - Math.cos(a) * ((f.d || 0.6) / 2) * S;
        o.push(`<circle cx="${f1(fx)}" cy="${f1(fy)}" r="1.6" fill="#1456ff"/>`);
      }
    }
  }

  // 9 · labels, hotspots
  for (const v of space.voids || []) {
    if (!v.label) continue;
    const [x, y] = V.px(v.label);
    o.push(`<text x="${f1(x)}" y="${f1(y + 5)}" font-size="15" text-anchor="middle" fill="${wire ? '#ff8a00' : '#3b3b3b'}" letter-spacing="0.5">${(v.name || 'Cavedio').toUpperCase()}</text>`);
    if (wire) o.push(`<polygon points="${pts(v.poly)}" fill="none" stroke="#ff8a00" stroke-width="0.8" stroke-dasharray="5 4"/>`);
  }
  if (labels) {
    for (const r of rooms) {
      const [x, y] = V.px(r.hotspot);
      o.push(`<text x="${f1(x)}" y="${f1(y - 14)}" font-size="11" text-anchor="middle" fill="#1b1b1b" stroke="#ffffff" stroke-width="2.5" paint-order="stroke">${r.name}</text>`);
    }
  }
  if (hotspots) {
    rooms.forEach((r, i) => {
      const [x, y] = V.px(r.hotspot);
      o.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="10" fill="#111" fill-opacity="0.82" stroke="#fff" stroke-width="1.2"/><text x="${f1(x)}" y="${f1(y + 4)}" font-size="11" text-anchor="middle" fill="#fff">${i + 1}</text>`);
      const points = [{ ...r.stand, c: '#d0021b' }, ...(r.viewpoints || []).map((v) => ({ ...v, c: '#f5a623' }))];
      for (const s of points) {
        const [sx, sy] = V.px(s.at);
        const a = ((s.heading + V.rot) * Math.PI) / 180;
        o.push(`<circle cx="${f1(sx)}" cy="${f1(sy)}" r="4" fill="${s.c}"/><line x1="${f1(sx)}" y1="${f1(sy)}" x2="${f1(sx + Math.sin(a) * 22)}" y2="${f1(sy - Math.cos(a) * 22)}" stroke="${s.c}" stroke-width="2"/>`);
      }
    });
  }
  o.push('</svg>');
  return { svg: o.join('\n'), view: V };
}

// ──────────────────────────────────────────── main ───────────────────────────────────────────
mkdirSync(OUT, { recursive: true });
const spaces = [...L.UNITS, ...L.SHARED].filter((s) => !ONLY || ONLY.includes(s.id));
if (ONLY) for (const id of ONLY) if (!spaces.some((s) => s.id === id) && L.getSpace(id)) spaces.push(L.getSpace(id));
if (!spaces.length) {
  console.error('nessuno spazio da disegnare');
  process.exit(1);
}

let browser = null;
if (WANT_PNG) {
  try {
    const { chromium } = createRequire(import.meta.url)('playwright');
    browser = await chromium.launch();
  } catch (e) {
    console.warn(`PNG non disponibili (Playwright non trovato: ${e.message}). Scrivo solo gli SVG.`);
  }
}
const shoot = async (html, file, width, height, scale = 1) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: file });
  await page.close();
};
const page = (body, bg = '#fff') => `<!doctype html><html><body style="margin:0;background:${bg};display:flex">${body}</body></html>`;

for (const s of spaces) {
  const { svg, view } = render(s);
  writeFileSync(join(OUT, `${s.id}.svg`), svg);
  const done = [`${s.id}.svg`];
  if (browser) {
    await shoot(page(svg), join(OUT, `${s.id}.png`), view.W, view.H);
    done.push(`${s.id}.png`);
    const refFile = REF && s.trace ? join(resolve(REF), `${s.trace.plan}.png`) : null;
    if (STYLED) {
      await shoot(page(render(s, { extras: true, hotspots: true, labels: true }).svg), join(OUT, `${s.id}-styled.png`), view.W, view.H);
      done.push(`${s.id}-styled.png`);
    }
    if (refFile && existsSync(refFile)) {
      const uri = `data:image/png;base64,${readFileSync(refFile).toString('base64')}`;
      const img = `<img src="${uri}" width="${view.W}" height="${view.H}" style="display:block"/>`;
      await shoot(page(`${img}${svg}`), join(OUT, `${s.id}-compare.png`), view.W * 2, view.H);
      const wire = render(s, { wire: true }).svg;
      await shoot(page(`<div style="position:relative;width:${view.W}px;height:${view.H}px">${img.replace('display:block', 'display:block;opacity:0.62')}<div style="position:absolute;left:0;top:0">${wire}</div></div>`), join(OUT, `${s.id}-overlay.png`), view.W, view.H, 2);
      done.push(`${s.id}-compare.png`, `${s.id}-overlay.png`);
    }
  }
  console.log(`${s.id.padEnd(10)} → ${done.join(', ')}`);
}
if (browser) await browser.close();
console.log(`\n${spaces.length} planimetrie in ${OUT}`);
