// Kitchen and dining family: diningTable, chair, stool, kitchenRun, kitchenIsland, kitchenTall, fridge.
// Dossier img-014 / img-015: handle-less base units with a shadow groove under a thin stone top,
// stone backsplash, timber-slat or smoked-glass wall units with lit interiors, built-in ovens in
// tall columns, an island with waterfall ends. Builder contract: see ../furniture.js.
import * as THREE from 'three';
import { bowl, box, cushion, declareLight, extrude, lathe, parts, polyShape, rod, roundedBox, rrShape, seg, slab, tube, vase, wire } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const DARK_CERAMIC = { color: 0x38342f, roughness: 0.45, clearcoat: 0.25, key: 'ceramicDark' };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };
const BLACK_GLASS = { matOpts: { color: 0x060709, roughness: 0.16, key: 'screenBlack' } };
const SHADOW = { cast: false, matOpts: { color: 0x141312, roughness: 0.9, key: 'shadowGap' } };

// ───────────────────────────────────────── tables ─────────────────────────────────────────

function centrepiece(P, p, x, y, z = 0) {
  const r = p.rnd;
  if (r.chance(0.55)) P.addObject(bowl({ r: 0.15, h: 0.07, matOpts: r.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood: p.mood, quality: p.quality }), [x, y, z]);
  else {
    P.addObject(vase({ h: r.range(0.24, 0.32), r: 0.06, style: r.pick(['amphora', 'bottle', 'cylinder']), matOpts: r.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood: p.mood, quality: p.quality }), [x, y, z]);
    P.addObject(vase({ h: 0.13, r: 0.07, style: 'sphere', matOpts: DARK_CERAMIC, mood: p.mood, quality: p.quality }), [x + 0.2, y, z + 0.05]);
  }
}

function diningTable(g, p) {
  const { w, d, mood, quality: q } = p;
  const high = p.variant === 'high';
  const H = high ? clamp(p.hasH ? p.h : 1.05, 0.95, 1.15) : clamp(p.h, 0.7, 0.78);
  const P = parts(mood);
  const topT = 0.03, yu = H - topT;
  P.add('tableTop', extrude(rrShape(w, d, Math.min(0.05, d * 0.1)), topT, { bevel: 0.007, quality: q, grain: 'x' }), [0, yu, 0]);
  if (high) {
    // bar-height table: two black metal loops, a foot rail and a stretcher
    const fr = 0.014, ins = Math.min(0.2, w * 0.1), zi = d / 2 - 0.07;
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - ins);
      P.add('tableBase', wire([[x, yu, -zi], [x, fr, -zi], [x, fr, zi], [x, yu, zi]], fr, { square: true }));
    }
    P.add('tableBase', rod([-w / 2 + ins, 0.3, 0], [w / 2 - ins, 0.3, 0], fr, fr, { square: true }));
    for (const sx of [-1, 1]) P.add('tableBase', rod([sx * (w / 2 - ins), 0.3, -zi], [sx * (w / 2 - ins), 0.3, zi], fr * 0.8, fr * 0.8, { square: true }));
    P.add('tableBase', box(w - 2 * ins, 0.03, 0.05), [0, yu - 0.015, 0]);
  } else if (w / d < 1.3 && w < 1.5) {
    // compact table: sculpted pedestal
    const R = Math.min(w, d) * 0.3;
    P.add('tableBase', lathe([[0, 0], [R, 0], [R, 0.012], [R * 0.32, 0.05], [R * 0.2, yu * 0.5], [R * 0.36, yu - 0.02], [R * 0.62, yu], [0, yu]], { quality: q, creases: [1, 2] }));
  } else {
    // two open trapezoid blades in black metal and a spine under the top
    const ins = clamp(w * 0.16, 0.22, 0.42), t = 0.045, bar = 0.05;
    const wt = d * 0.5, wb = Math.min(d - 0.14, d * 0.82);
    const hw = (y) => wb / 2 + ((wt - wb) / 2) * (y / yu), m = bar * 1.1;
    const outer = [[-wb / 2, 0], [wb / 2, 0], [wt / 2, yu], [-wt / 2, yu]];
    const inner = [[-(hw(bar) - m), bar], [hw(bar) - m, bar], [hw(yu - bar) - m, yu - bar], [-(hw(yu - bar) - m), yu - bar]];
    for (const sx of [-1, 1]) P.add('tableBase', extrude(polyShape(outer, [inner]), t, { axis: 'z', bevel: 0.003 }), [sx * (w / 2 - ins), 0, 0], [0, HALF_PI, 0]);
    P.add('tableBase', box(w - 2 * ins, 0.04, 0.07), [0, yu - 0.02, 0]);
  }
  if (!p.noProps && d > 0.6) centrepiece(P, p, w > 1.9 ? -w * 0.12 : 0, H);
  g.userData.topY = H;
  P.into(g);
}

// ───────────────────────────────────────── chair / stool ─────────────────────────────────────────

function chair(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.74, 0.88);
  const P = parts(mood);
  const seatY = 0.46, sw = w - 0.02, sd = d * 0.84, st = 0.065;
  const scz = -d / 2 + sd / 2 + 0.006;
  // padded seat on a thin shell
  P.add('chair', cushion(sw, st, sd, { r: 0.028, pinch: 0.22, bulge: 0.05, quality: q }), [0, seatY - st / 2 + 0.008, scz]);
  P.add('tableBase', slab(sw - 0.05, 0.012, sd - 0.05, { r: 0.004 }), [0, seatY - st - 0.004, scz]);
  // wrapped backrest, gently curved and leaning back
  const lean = 0.2, bh = (H - seatY - 0.03) / Math.cos(lean), bw = w - 0.03, c = 0.55;
  const bcy = seatY + 0.04 + (bh / 2) * Math.cos(lean), bcz = d / 2 - 0.035 - (bh / 2) * Math.sin(lean) * 0.5;
  P.add('chair', roundedBox(bw, bh, 0.034, 0.016, { quality: q, segments: seg(q, 1, 2, 3), deform: (v) => { v.z -= c * v.x * v.x; } }), [0, bcy, bcz], [lean, 0, 0]);
  // legs: slim splayed rods; the rear pair rises behind the seat into the backrest
  const yL = seatY - st - 0.006, xb = bw / 2 - 0.06, yb = seatY + 0.17;
  const zRear = bcz + (yb - bcy) * Math.tan(lean) - c * xb * xb + 0.015;
  for (const sx of [-1, 1]) {
    P.add('tableBase', rod([sx * (w / 2 - 0.022), 0.003, -d / 2 + 0.03], [sx * (sw / 2 - 0.06), yL, scz - sd / 2 + 0.07], 0.008, 0.011, { quality: q }));
    P.add('tableBase', rod([sx * (w / 2 - 0.025), 0.003, d / 2 - 0.022], [sx * xb, yb, zRear], 0.008, 0.01, { quality: q }));
  }
  P.add('tableBase', rod([-(sw / 2 - 0.07), yL - 0.004, scz + sd / 2 - 0.03], [sw / 2 - 0.07, yL - 0.004, scz + sd / 2 - 0.03], 0.007, 0.007, { quality: q }));
  P.into(g);
}

function stool(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.hasH ? p.h : 0.68, 0.45, 0.82);
  const P = parts(mood);
  const R = Math.min(w, d) / 2 - 0.012, st = 0.06, seatR = R - 0.02;
  P.add('chair', lathe([[0, H - st], [seatR - 0.02, H - st], [seatR, H - st + 0.02], [seatR, H - 0.022], [seatR - 0.024, H], [0, H]], { quality: q }));
  P.add('tableBase', lathe([[0, H - st - 0.012], [seatR - 0.03, H - st - 0.012], [seatR - 0.03, H - st + 0.002], [0, H - st + 0.002]], { quality: q, creases: [1, 2] }));
  const foot = Math.min(0.3, H * 0.42), yT = H - st - 0.01;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (sx, sz, y) => {
    const k = 1 - y / yT; // 1 at the floor, 0 under the seat
    const a = R * 0.98 * 0.707, b = (seatR - 0.05) * 0.707;
    return [sx * (b + (a - b) * k), y, sz * (b + (a - b) * k)];
  };
  for (const [sx, sz] of corners) P.add('tableBase', rod(at(sx, sz, 0.003), at(sx, sz, yT), 0.008, 0.01, { quality: q }));
  P.add('metal', wire(corners.map(([sx, sz]) => at(sx, sz, foot)), 0.006, { closed: true }));
  P.into(g);
}

// ───────────────────────────────────────── kitchen ─────────────────────────────────────────

const PLINTH = 0.1, TOP_T = 0.02, GOLA = 0.034;

// Handle-less fronts of a base cabinet on the plane z = zFace (facing dir = −1 → −Z, +1 → +Z).
// modules = [{ x0, x1, type: 'drawers' | 'door' | 'doors' | 'oven' | 'dish' }]
function baseFronts(P, modules, y0, y1, zFace, q, dir = -1) {
  const t = 0.019, gap = 0.003;
  const z = zFace + dir * (t / 2);
  const panel = (x0, x1, ya, yb, mat = 'kitchenBase', opts) => P.add(mat, slab(x1 - x0 - gap, yb - ya - gap, t, { r: 0.0025, quality: q }), [(x0 + x1) / 2, (ya + yb) / 2, z], null, opts);
  for (const m of modules) {
    if (m.type === 'oven') {
      panel(m.x0, m.x1, y0, y0 + 0.14);
      panel(m.x0, m.x1, y0 + 0.14, y1, 'lacquerDark', BLACK_GLASS);
      P.add('steel', rod([m.x0 + 0.05, y1 - 0.06, z + dir * 0.03], [m.x1 - 0.05, y1 - 0.06, z + dir * 0.03], 0.007));
      for (const s of [-1, 1]) P.add('steel', box(0.01, 0.012, 0.03), [(m.x0 + m.x1) / 2 + s * ((m.x1 - m.x0) / 2 - 0.06), y1 - 0.06, z + dir * 0.016]);
    } else if (m.type === 'drawers') {
      const h = y1 - y0;
      panel(m.x0, m.x1, y0, y0 + h * 0.42);
      panel(m.x0, m.x1, y0 + h * 0.42, y0 + h * 0.74);
      panel(m.x0, m.x1, y0 + h * 0.74, y1);
    } else if (m.type === 'doors' && m.x1 - m.x0 > 0.7) {
      panel(m.x0, (m.x0 + m.x1) / 2, y0, y1);
      panel((m.x0 + m.x1) / 2, m.x1, y0, y1);
    } else panel(m.x0, m.x1, y0, y1);
  }
}

// Stone worktop with real cut-outs (plan rectangles { x, z, w, d, r }) so sinks are truly recessed.
function worktop(P, w, d, y, cutouts, q, material = 'counter') {
  const s = rrShape(w, d, 0.003);
  for (const c of cutouts) s.holes.push(new THREE.Path(rrShape(c.w, c.d, c.r ?? 0.03).getPoints(4).map((v) => new THREE.Vector2(v.x + c.x, v.y + c.z))));
  P.add(material, extrude(s, TOP_T, { quality: q, grain: 'x', curveSegments: 4 }), [0, y - TOP_T, 0]);
}

function sink(P, x, z, sw, sd, y, q) {
  const depth = 0.17, t = 0.004;
  P.add('steel', box(sw + 0.02, t, sd + 0.02), [x, y - TOP_T - depth, z]);
  for (const s of [-1, 1]) {
    P.add('steel', box(t, depth, sd + 0.02), [x + s * (sw / 2 + 0.008), y - TOP_T - depth / 2, z]);
    P.add('steel', box(sw + 0.02, depth, t), [x, y - TOP_T - depth / 2, z + s * (sd / 2 + 0.008)]);
  }
  P.add('blackMetal', lathe([[0, 0], [0.022, 0], [0.022, 0.003], [0, 0.003]], { segments: 12, creases: [1, 2] }), [x, y - TOP_T - depth + t / 2, z]);
  // gooseneck mixer behind the bowl
  const zt = z + sd / 2 + 0.045, r = 0.011;
  P.add('chrome', lathe([[0, 0], [0.024, 0], [0.024, 0.03], [0.013, 0.04], [0, 0.04]], { segments: 14, creases: [1, 2] }), [x, y, zt]);
  P.add('chrome', tube([[x, y + 0.03, zt], [x, y + 0.27, zt], [x, y + 0.34, zt - 0.045], [x, y + 0.335, zt - 0.13], [x, y + 0.29, zt - 0.16]], r, { quality: q, step: 0.03 }));
  P.add('chrome', rod([x + 0.02, y + 0.06, zt], [x + 0.075, y + 0.085, zt], 0.006));
}

function hob(P, x, z, y, d) {
  const hw = 0.58, hd = Math.min(0.5, d - 0.1);
  P.add('lacquerDark', slab(hw, 0.006, hd, { r: 0.002 }), [x, y + 0.003, z], null, BLACK_GLASS);
  for (const [dx, dz, r] of [[-0.15, -0.09, 0.085], [0.15, -0.09, 0.07], [-0.15, 0.12, 0.07], [0.15, 0.12, 0.085]]) P.add('steel', lathe([[r - 0.003, 0], [r, 0], [r, 0.0006], [r - 0.003, 0.0006]], { segments: 20 }), [x + dx, y + 0.0062, z + dz * (hd / 0.5)]);
}

// module split of a base run: the hob gets an oven, the sink a pair of doors, the rest drawers / doors
function runModules(w, hobX, sinkX, rnd) {
  const n = Math.max(1, Math.round(w / 0.6)), mw = w / n, list = [];
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * mw, x1 = x0 + mw, has = (x) => Number.isFinite(x) && x >= x0 && x < x1;
    list.push({ x0, x1, type: has(hobX) ? 'oven' : has(sinkX) ? 'doors' : i % 2 === 0 || rnd.chance(0.35) ? 'drawers' : 'door' });
  }
  return list;
}

function baseBody(P, w, d, H, zBack, q) {
  // carcass, recessed plinth and the dark shadow groove under the top; front face at zBack − d + 0.04
  const bd = d - 0.018;
  P.add('kitchenBase', box(w - 0.004, H - TOP_T - PLINTH - GOLA, bd - 0.022), [0, PLINTH + (H - TOP_T - PLINTH - GOLA) / 2, zBack - (bd - 0.022) / 2]);
  P.add('lacquerDark', box(w - 0.004, PLINTH, bd - 0.07), [0, PLINTH / 2, zBack - (bd - 0.07) / 2], null, SHADOW);
  P.add('lacquerDark', box(w - 0.004, GOLA, bd - 0.045), [0, H - TOP_T - GOLA / 2, zBack - (bd - 0.045) / 2], null, SHADOW);
  return zBack - bd + 0.022; // plane the fronts sit on
}

function kitchenRun(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.86, 0.95);
  const P = parts(mood);
  const zb = d / 2;
  const hobX = Number.isFinite(p.hob) ? clamp(p.hob, -w / 2 + 0.31, w / 2 - 0.31) : NaN;
  const sinkW = Math.min(0.5, w - 0.3), sinkD = Math.min(0.4, d - 0.2);
  const sinkX = Number.isFinite(p.sink) ? clamp(p.sink, -w / 2 + sinkW / 2 + 0.06, w / 2 - sinkW / 2 - 0.06) : NaN;
  const zFace = baseBody(P, w, d, H, zb, q);
  baseFronts(P, runModules(w, hobX, sinkX, rnd), PLINTH + 0.002, H - TOP_T - GOLA, zFace, q);
  const sz = -0.02;
  worktop(P, w, d, H, Number.isFinite(sinkX) ? [{ x: sinkX, z: sz, w: sinkW, d: sinkD }] : [], q);
  if (Number.isFinite(sinkX)) sink(P, sinkX, sz, sinkW, sinkD, H, q);
  if (Number.isFinite(hobX)) hob(P, hobX, -0.01, H, d);
  // stone backsplash on the wall
  const wall = p.variant === 'wallUnits';
  const y1 = wall ? 1.46 : H + 0.56;
  P.add('backsplash', box(w, y1 - H, 0.012), [0, (H + y1) / 2, zb - 0.006]);
  if (wall) {
    // wall units: lit interiors behind timber-slat (Chiaro) or smoked-glass (Scuro) fronts
    const yb = 1.46, yt = Math.min(p.height - 0.22, 2.3), ud = 0.34, t = 0.018;
    const zc = zb - ud / 2;
    P.add('kitchenTall', box(w, yt - yb, 0.012), [0, (yb + yt) / 2, zb - 0.006 - 0.012]);
    for (const y of [yb + t / 2, yt - t / 2]) P.add('kitchenTall', slab(w, t, ud, { r: 0.002, grain: 'x', quality: q }), [0, y, zc]);
    P.add('kitchenTall', slab(w - 0.04, 0.014, ud - 0.06, { r: 0.002, grain: 'x', quality: q }), [0, (yb + yt) / 2, zc + 0.02]);
    const n = Math.max(1, Math.round(w / 0.6)), mw = w / n;
    for (let i = 0; i <= n; i++) P.add('kitchenTall', slab(t, yt - yb - 2 * t, ud, { r: 0.002, quality: q }), [clamp(-w / 2 + i * mw, -w / 2 + t / 2, w / 2 - t / 2), (yb + yt) / 2, zc]);
    const glassy = mood === 'scuro';
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + (i + 0.5) * mw;
      if (glassy || i % 2 === 0) P.add('kitchenWall', box(mw - 0.004, yt - yb - 0.004, 0.006), [cx, (yb + yt) / 2, zb - ud - 0.004]);
      else {
        // open lit niche between closed slat doors
        P.add('led', box(mw - 0.08, 0.004, 0.006), [cx, yt - t - 0.002, zb - ud + 0.05]);
      }
      // glassware and bowls on the shelves
      if (glassy || i % 2 === 1) {
        for (const [ys, kind] of [[yb + t, 0], [(yb + yt) / 2 + 0.007, 1]]) {
          if (kind === 0) for (let k = 0; k < 3; k++) P.add('glass', lathe([[0, 0], [0.03, 0], [0.036, 0.1], [0.033, 0.1], [0.028, 0.006], [0, 0.006]], { segments: 10 }), [cx - 0.12 + k * 0.1, ys, zc + rnd.range(-0.03, 0.05)]);
          else P.addObject(bowl({ r: 0.1, h: 0.06, matOpts: rnd.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood, quality: q }), [cx + rnd.range(-0.08, 0.08), ys, zc + 0.02]);
        }
      }
    }
    P.add('led', box(w - 0.08, 0.004, 0.008), [0, yb - 0.002, zb - ud + 0.07]);
    P.add('led', box(w - 0.08, 0.004, 0.006), [0, yt - t - 0.002, zb - 0.05]);
    for (let i = 0; i < Math.ceil(w / 1.6); i++) declareLight(g, { position: [-w / 2 + (w * (i + 0.5)) / Math.ceil(w / 1.6), yb - 0.12, zb - ud], intensity: 0.4, distance: 2.6, name: 'underCabinet' });
  } else if (w > 1.4) {
    // a floating lit shelf above the backsplash
    const sw = w - 0.3, sy = y1 + 0.02;
    P.add('joinery', slab(sw, 0.04, 0.2, { r: 0.004, grain: 'x', quality: q }), [0, sy + 0.02, zb - 0.1]);
    P.add('led', box(sw - 0.06, 0.004, 0.006), [0, sy - 0.002, zb - 0.03]);
    declareLight(g, { position: [0, sy - 0.12, zb - 0.2], intensity: 0.35, distance: 2.6, name: 'shelf' });
    const k = Math.max(2, Math.round(sw / 0.7));
    for (let i = 0; i < k; i++) {
      const x = -sw / 2 + (sw * (i + 0.5)) / k + rnd.range(-0.08, 0.08);
      if (rnd.chance(0.5)) P.addObject(vase({ h: rnd.range(0.14, 0.24), r: 0.05, style: rnd.pick(['bottle', 'amphora', 'sphere']), matOpts: rnd.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood, quality: q }), [x, sy + 0.04, zb - 0.1]);
      else P.addObject(bowl({ r: 0.085, h: 0.05, matOpts: rnd.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood, quality: q }), [x, sy + 0.04, zb - 0.1]);
    }
  }
  g.userData.topY = H;
  P.into(g);
}

function kitchenIsland(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.86, 0.95);
  const P = parts(mood);
  const et = 0.02; // waterfall ends in the worktop stone
  const hobX = Number.isFinite(p.hob) ? clamp(p.hob, -w / 2 + 0.36, w / 2 - 0.36) : NaN;
  const bw = w - 2 * et - 0.004, back = d > 0.7 ? 0.05 : 0.02;
  // body between the two stone ends; working side −Z, fluted timber on the seating side
  const zBack = d / 2 - back - 0.02;
  const bd = zBack + d / 2 - 0.02;
  P.add('kitchenBase', box(bw, H - TOP_T - PLINTH - GOLA, bd - 0.022), [0, PLINTH + (H - TOP_T - PLINTH - GOLA) / 2, zBack - (bd - 0.022) / 2]);
  P.add('lacquerDark', box(bw, PLINTH, bd - 0.07), [0, PLINTH / 2, zBack - (bd - 0.07) / 2 - 0.02], null, SHADOW);
  P.add('lacquerDark', box(bw, GOLA, bd - 0.045), [0, H - TOP_T - GOLA / 2, zBack - (bd - 0.045) / 2], null, SHADOW);
  const mods = runModules(bw, hobX, NaN, rnd);
  baseFronts(P, mods, PLINTH + 0.002, H - TOP_T - GOLA, zBack - bd + 0.022, q);
  P.add('fluted', box(bw, H - TOP_T - PLINTH, 0.02), [0, PLINTH + (H - TOP_T - PLINTH) / 2, zBack + 0.01]);
  for (const s of [-1, 1]) P.add('counter', slab(et, H - TOP_T, d, { r: 0.002, quality: q }), [s * (w / 2 - et / 2), (H - TOP_T) / 2, 0]);
  worktop(P, w, d, H, [], q);
  if (Number.isFinite(hobX)) hob(P, hobX, -back / 2, H, d - back);
  else if (!p.noProps) P.addObject(bowl({ r: 0.16, h: 0.08, matOpts: SAND_CERAMIC, mood, quality: q }), [w * 0.2, H, 0]);
  g.userData.topY = H;
  P.into(g);
}

function kitchenTall(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 2.0, p.height - 0.02);
  const P = parts(mood);
  const zb = d / 2, t = 0.019, gap = 0.003;
  P.add('kitchenTall', box(w - 0.004, H - PLINTH, d - 0.034), [0, PLINTH + (H - PLINTH) / 2, 0.017]);
  P.add('lacquerDark', box(w - 0.004, PLINTH, d - 0.07), [0, PLINTH / 2, 0.03], null, SHADOW);
  const n = Math.max(1, Math.round(w / 0.6)), mw = w / n, z = -zb + 0.012 + t / 2;
  const panel = (cx, ya, yb, mat = 'kitchenTall', opts) => P.add(mat, slab(mw - gap, yb - ya - gap, t, { r: 0.0025, quality: q }), [cx, (ya + yb) / 2, z], null, opts);
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (i + 0.5) * mw;
    if (i === 0) {
      // appliance column: built-in oven and a compact oven above it
      panel(cx, PLINTH + 0.002, 0.72);
      panel(cx, 0.72, 1.32, 'lacquerDark', BLACK_GLASS);
      panel(cx, 1.32, 1.78, 'lacquerDark', BLACK_GLASS);
      panel(cx, 1.78, H);
      for (const y of [1.26, 1.72]) P.add('steel', rod([cx - mw / 2 + 0.05, y, z - 0.024], [cx + mw / 2 - 0.05, y, z - 0.024], 0.006));
      P.add('steel', box(mw - 0.12, 0.05, 0.004), [cx, 0.79, z - t / 2 - 0.002]);
    } else {
      // integrated fridge-freezer: two tall doors with a slim vertical grip
      panel(cx, PLINTH + 0.002, 0.82);
      panel(cx, 0.82, H);
      const side = i % 2 === 1 ? -1 : 1;
      P.add('metal', box(0.007, 0.5, 0.012), [cx + side * (mw / 2 - 0.03), 1.15, z - t / 2 - 0.005]);
      P.add('metal', box(0.007, 0.3, 0.012), [cx + side * (mw / 2 - 0.03), 0.6, z - t / 2 - 0.005]);
    }
  }
  P.into(g);
}

function fridge(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 1.7, 2.1);
  const P = parts(mood);
  const dt = 0.05, zf = -d / 2 + dt + 0.012;
  P.add('steel', roundedBox(w, H - 0.03, d - dt - 0.012, 0.012, { quality: q }), [0, 0.03 + (H - 0.03) / 2, (dt + 0.012) / 2]);
  P.add('blackMetal', box(w - 0.04, 0.03, d - dt - 0.06), [0, 0.015, dt / 2 + 0.01]);
  const split = H * 0.36;
  P.add('steel', roundedBox(w - 0.004, split - 0.03 - 0.006, dt - 0.004, 0.012, { quality: q }), [0, 0.03 + (split - 0.03) / 2, zf - dt / 2 + 0.002]);
  P.add('steel', roundedBox(w - 0.004, H - split - 0.006, dt - 0.004, 0.012, { quality: q }), [0, (split + H) / 2, zf - dt / 2 + 0.002]);
  // bar handles
  P.add('steel', rod([-w / 2 + 0.05, split + 0.2, -d / 2 + 0.003], [-w / 2 + 0.05, split + 0.85, -d / 2 + 0.003], 0.008));
  P.add('steel', rod([-w / 2 + 0.08, split - 0.09, -d / 2 + 0.003], [w / 2 - 0.08, split - 0.09, -d / 2 + 0.003], 0.008));
  P.into(g);
}

export const BUILDERS = { diningTable, chair, stool, kitchenRun, kitchenIsland, kitchenTall, fridge };
