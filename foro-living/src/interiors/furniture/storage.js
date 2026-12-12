// Storage and wall family: tvUnit, console, bookshelf, art, boiserie, marbleWall, wardrobe, dresser.
// Quiet Italian joinery (dossier img-001, 012, 013, 022): floating low cabinets, fluted fronts,
// slim black-metal bookshelves with integrated lights, bookmatched marble, full-height wardrobes.
// Builder contract: see ../furniture.js and living.js (origin = footprint centre on the floor,
// front towards −Z, the wall of wall pieces is at the back, z = +d/2).
import * as THREE from 'three';
import { books, bowl, box, declareLight, extrude, lathe, parts, pottedPlant, rod, roundedBox, rrShape, seg, slab, sphere, vase, wire } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const DARK_CERAMIC = { color: 0x38342f, roughness: 0.45, clearcoat: 0.25, key: 'ceramicDark' };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };
const SCREEN = { matOpts: { color: 0x060709, roughness: 0.16, key: 'screenBlack' } };
const SHADOW = { cast: false, matOpts: { color: 0x141312, roughness: 0.9, key: 'shadowGap' } };
const TOWEL = { matOpts: { color: 0xf1ede4, key: 'towelWhite' } };
const KRAFT = { matOpts: { color: 0xb58d62, key: 'kraft' } };

// A seeded decorative object standing at `at` (y = the supporting surface).
function deco(P, p, r, at, size = 1) {
  const o = { mood: p.mood, quality: p.quality, matOpts: r.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC };
  const k = r.int(0, 3);
  if (k === 0) P.addObject(vase({ h: r.range(0.18, 0.3) * size, r: 0.055 * size, style: r.pick(['bottle', 'amphora', 'cylinder']), ...o }), at);
  else if (k === 1) P.addObject(bowl({ r: 0.11 * size, h: 0.06 * size, ...o }), at);
  else if (k === 2) P.addObject(vase({ h: 0.14 * size, r: 0.075 * size, style: 'sphere', ...o }), at);
  else P.addObject(books({ len: 0.26, d: 0.19, stack: r.int(2, 3), seed: `${p.seed}|${at[0].toFixed(2)}`, mood: p.mood }), at, [0, r.range(-0.3, 0.3), 0]);
}

// Row of flush fronts (doors / drawers) on the −Z face of a carcass: slabs with 3 mm shadow gaps.
// x0…x1, y0…y1 = the face; nx × ny fronts; returns the cell list for handles.
function fronts(P, material, x0, x1, y0, y1, zFace, nx, ny, { t = 0.019, gap = 0.003, grain = 'y', quality } = {}) {
  const cells = [];
  const cw = (x1 - x0) / nx, ch = (y1 - y0) / ny;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const cx = x0 + cw * (i + 0.5), cy = y0 + ch * (j + 0.5);
      P.add(material, slab(cw - gap, ch - gap, t, { r: 0.0025, grain, quality }), [cx, cy, zFace - t / 2]);
      cells.push({ cx, cy, w: cw - gap, h: ch - gap, i, j });
    }
  return cells;
}

// ───────────────────────────────────────── tvUnit ─────────────────────────────────────────

function television(P, p, x, yc, zWall, sw) {
  const sh = sw * 0.5625, t = 0.028;
  P.add('lacquerDark', slab(sw, sh, 0.006, { r: 0.002 }), [x, yc, zWall - t - 0.003], null, SCREEN);
  P.add('blackMetal', slab(sw + 0.012, sh + 0.012, t, { r: 0.004 }), [x, yc, zWall - t / 2]);
}

function tvUnit(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  const zb = d / 2;
  const sw = clamp(Math.min(w - 0.2, 1.46), 0.6, 1.46);
  const sx = clamp(Number.isFinite(p.screen) ? p.screen : 0, -w / 2 + sw / 2 + 0.06, w / 2 - sw / 2 - 0.06) || 0;
  if (p.variant === 'wall' || d < 0.25) {
    // wall composition: fluted timber panelling with brass reveals, the screen and a slim lit shelf
    const H = Math.min(p.height - 0.02, 2.7), pt = Math.min(0.03, d * 0.45);
    P.add('fluted', box(w, H - 0.08, pt), [0, 0.08 + (H - 0.08) / 2, zb - pt / 2]);
    P.add('blackMetal', box(w, 0.08, pt * 0.6), [0, 0.04, zb - pt * 0.3]);
    for (const s of [-1, 1]) {
      const x = clamp(sx + s * (sw / 2 + 0.22), -w / 2 + 0.02, w / 2 - 0.02);
      P.add('brass', box(0.006, H - 0.08, 0.004), [x, 0.08 + (H - 0.08) / 2, zb - pt - 0.002]);
    }
    television(P, p, sx, 1.22, zb - pt, sw);
    const shW = Math.min(w - 0.1, sw + 0.9), shD = Math.max(0.05, d - pt - 0.004);
    P.add('joinery', slab(shW, 0.03, shD, { r: 0.004, grain: 'x', quality: q }), [sx, 0.52, zb - pt - shD / 2]);
    P.add('led', box(shW - 0.06, 0.004, 0.006), [sx, 0.503, zb - pt - 0.012]);
    declareLight(g, { position: [sx, 0.45, zb - pt - 0.15], intensity: 0.3, distance: 2.5, name: 'tvShelf' });
    P.into(g);
    return;
  }
  // floating low cabinet with fluted drawer fronts, stone top, the screen on the wall above
  const H = clamp(p.h, 0.38, 0.6), y0 = 0.16, topT = 0.02;
  const bd = d - 0.012;
  P.add('joinery', box(w - 0.004, H - topT - y0, bd - 0.02), [0, (y0 + H - topT) / 2, zb - (bd - 0.02) / 2 - 0.001]);
  P.add('tableTop', slab(w, topT, bd, { r: 0.004, grain: 'x', quality: q }), [0, H - topT / 2, zb - bd / 2]);
  const n = clamp(Math.round(w / 0.75), 1, 8);
  fronts(P, 'fluted', -w / 2 + 0.002, w / 2 - 0.002, y0, H - topT - 0.004, zb - bd + 0.021, n, 1, { quality: q });
  // recessed plinth blades
  for (const s of w > 1.2 ? [-1, 1] : [0]) P.add('blackMetal', box(Math.min(0.5, w * 0.3), y0, bd * 0.6), [s * (w / 2 - Math.min(0.5, w * 0.3) / 2 - 0.12), y0 / 2, zb - bd * 0.45]);
  P.add('led', box(w - 0.3, 0.004, 0.006), [0, y0 - 0.002, zb - bd + 0.06]);
  declareLight(g, { position: [0, 0.08, zb - bd - 0.05], intensity: 0.25, distance: 2.2, name: 'tvUnit' });
  television(P, p, sx, clamp(H + 0.18 + (sw * 0.5625) / 2, 1.0, 1.3), zb, sw);
  // soundbar and a few objects, away from the screen
  P.add('blackMetal', roundedBox(Math.min(0.9, sw * 0.7), 0.055, 0.085, 0.02, { quality: q }), [sx, H + 0.0275, zb - 0.09]);
  for (const s of [-1, 1]) {
    const x = sx + s * (sw / 2 + 0.28);
    if (Math.abs(x) < w / 2 - 0.16 && rnd.chance(0.8)) deco(P, p, rnd, [x, H, zb - bd / 2]);
  }
  g.userData.topY = H;
  P.into(g);
}

// ───────────────────────────────────────── console ─────────────────────────────────────────

function rolledTowels(P, x0, x1, y, z, r, len, rows, rnd) {
  const n = Math.max(1, Math.floor((x1 - x0) / (2 * r + 0.004)));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n - j; i++) {
      const x = x0 + r + (i + j * 0.5) * (2 * r + 0.004) + ((x1 - x0) - n * (2 * r + 0.004)) / 2;
      P.add('linen', rod([x, y + r + j * r * 1.75, z - len / 2], [x, y + r + j * r * 1.75, z + len / 2], r, r, { radial: 10 }), null, null, rnd.chance(0.25) ? { matOpts: { color: 0xcfc6b4, key: 'towelSand' } } : TOWEL);
    }
}

function consoleTable(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.6, 1.0);
  const P = parts(mood);
  const v = p.variant;
  if (v === 'credenza') {
    // sideboard: fluted doors, stone top, slim metal feet
    const y0 = 0.15, topT = 0.02;
    P.add('joinery', box(w - 0.004, H - topT - y0, d - 0.03), [0, (y0 + H - topT) / 2, 0.012]);
    P.add('tableTop', slab(w, topT, d, { r: 0.004, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
    fronts(P, 'fluted', -w / 2 + 0.002, w / 2 - 0.002, y0, H - topT - 0.004, -d / 2 + 0.022, clamp(Math.round(w / 0.5), 2, 6), 1, { quality: q });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('metal', rod([sx * (w / 2 - 0.09), 0, sz * (d / 2 - 0.07)], [sx * (w / 2 - 0.09), y0 + 0.01, sz * (d / 2 - 0.07)], 0.008, 0.012, { square: true }));
    deco(P, p, rnd, [-w * 0.28, H, 0]);
    if (w > 1.4) deco(P, p, rnd, [w * 0.3, H, 0.02]);
  } else if (v === 'towels') {
    // open shelving with rolled towels (gym, spa)
    const fr = 0.011, n = 3;
    for (const sx of [-1, 1]) P.add('blackMetal', wire([[sx * (w / 2 - fr), 0, -d / 2 + fr], [sx * (w / 2 - fr), H - fr, -d / 2 + fr], [sx * (w / 2 - fr), H - fr, d / 2 - fr], [sx * (w / 2 - fr), 0, d / 2 - fr]], fr, { square: true }));
    for (let i = 0; i < n; i++) {
      const y = 0.14 + (i * (H - 0.16)) / (n - 1);
      P.add('joinery', slab(w - 0.03, 0.024, d - 0.01, { grain: 'x', quality: q }), [0, y, 0]);
      if (i < n - 1) rolledTowels(P, -w / 2 + 0.05, w / 2 - 0.05, y + 0.012, 0, 0.055, Math.min(0.36, d - 0.06), i === 0 ? 2 : 1, rnd);
    }
    P.addObject(pottedPlant({ h: 0.34, w: 0.22, variant: 'fern', seed: p.seed, mood, quality: q }), [w * 0.26, H + 0.01, 0]);
    rolledTowels(P, -w / 2 + 0.06, -w / 2 + 0.06 + Math.min(0.5, w * 0.4), H + 0.012, 0, 0.055, Math.min(0.36, d - 0.06), 2, rnd);
  } else if (v === 'trolley') {
    // bar trolley: brass frame, two glass tiers, wheels
    const fr = 0.009, yA = 0.22, yB = H - 0.06;
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - fr - 0.02);
      P.add('brass', wire([[x, 0.07, -d / 2 + 0.03], [x, H, -d / 2 + 0.03], [x, H, d / 2 - 0.03], [x, 0.07, d / 2 - 0.03]], fr));
      for (const sz of [-1, 1]) P.add('blackMetal', lathe([[0, -0.012], [0.035, -0.012], [0.035, 0.012], [0, 0.012]], { segments: 14, creases: [1, 2] }), [x, 0.035, sz * (d / 2 - 0.03)], [0, 0, HALF_PI]);
    }
    for (const y of [yA, yB]) {
      P.add('glassTinted', slab(w - 0.07, 0.008, d - 0.07, { r: 0.002 }), [0, y, 0]);
      for (const sz of [-1, 1]) P.add('brass', rod([-w / 2 + 0.03, y + 0.03, sz * (d / 2 - 0.03)], [w / 2 - 0.03, y + 0.03, sz * (d / 2 - 0.03)], 0.005));
    }
    const n = clamp(Math.round(w / 0.16), 3, 7);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.1 + ((w - 0.2) * i) / (n - 1);
      const tint = rnd.pick([0x2f3b2c, 0x5a3a22, 0x1d1d1f, 0x6b4a2a]);
      P.addObject(vase({ h: rnd.range(0.24, 0.31), r: 0.036, style: 'bottle', material: 'glassTinted', matOpts: { color: tint, key: `bottle${tint}` }, mood, quality: q }), [x, yB + 0.004, rnd.range(-0.06, 0.06)]);
    }
    for (let i = 0; i < 4; i++) P.add('glass', lathe([[0, 0], [0.032, 0], [0.036, 0.09], [0.033, 0.09], [0.029, 0.006], [0, 0.006]], { segments: 12 }), [-w * 0.22 + (i % 2) * 0.09, yA + 0.004, -0.05 + Math.floor(i / 2) * 0.09]);
    P.addObject(bowl({ r: 0.1, h: 0.07, matOpts: SAND_CERAMIC, mood, quality: q }), [w * 0.2, yA + 0.004, 0]);
  } else if (v === 'golfRack') {
    // timber rack with putters and a basket of balls
    P.add('joinery', roundedBox(w, 0.09, d, 0.012, { quality: q, grain: 'x' }), [0, 0.045, 0]);
    P.add('joinery', slab(w, 0.05, 0.07, { grain: 'x', quality: q }), [0, 0.82, d / 2 - 0.035]);
    for (const sx of [-1, 1]) P.add('joinery', slab(0.05, 0.8, 0.07, { quality: q }), [sx * (w / 2 - 0.025), 0.42, d / 2 - 0.035]);
    const n = clamp(Math.floor((w - 0.5) / 0.11), 3, 9);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.12 + i * 0.11, zf = -d / 2 + 0.12 + rnd.range(0, 0.05);
      P.add('steel', rod([x, 0.1, zf], [x + rnd.range(-0.01, 0.01), 0.96, d / 2 - 0.085], 0.005));
      P.add('blackMetal', rod([x, 0.86, d / 2 - 0.1], [x, 1.0, d / 2 - 0.083], 0.011));
      P.add('steel', roundedBox(0.03, 0.03, 0.1, 0.008), [x, 0.105, zf - 0.03]);
    }
    const bx = w / 2 - 0.2;
    P.add('leather', lathe([[0, 0.09], [0.12, 0.09], [0.15, 0.3], [0.14, 0.3], [0.112, 0.105], [0, 0.105]], { quality: q }), [bx, 0, -0.02]);
    for (let i = 0; i < 9; i++) P.add('ceramic', sphere(0.0213, { quality: 0 }), [bx + rnd.range(-0.07, 0.07), 0.14 + (i % 3) * 0.03, -0.02 + rnd.range(-0.07, 0.07)]);
  } else if (v === 'packing') {
    // parcel packing station: work top, kraft roll, cartons
    const topT = 0.03;
    P.add('joinery', slab(w, topT, d, { grain: 'x', quality: q }), [0, H - topT / 2, 0]);
    P.add('joinery', slab(w - 0.1, 0.022, d - 0.06, { grain: 'x', quality: q }), [0, 0.22, 0]);
    for (const sx of [-1, 1]) P.add('blackMetal', wire([[sx * (w / 2 - 0.03), 0, -d / 2 + 0.03], [sx * (w / 2 - 0.03), H - topT, -d / 2 + 0.03], [sx * (w / 2 - 0.03), H - topT, d / 2 - 0.03], [sx * (w / 2 - 0.03), 0, d / 2 - 0.03]], 0.012, { square: true }));
    const rx = -w / 2 + 0.14;
    for (const s of [-1, 1]) P.add('blackMetal', box(0.012, 0.16, 0.03), [rx + s * 0.0, H + 0.08, s * (d / 2 - 0.05)]);
    P.add('linen', rod([rx, H + 0.13, -d / 2 + 0.07], [rx, H + 0.13, d / 2 - 0.07], 0.06, 0.06, { radial: 14 }), null, null, KRAFT);
    for (let i = 0; i < 3; i++) {
      const s = [0.34, 0.26, 0.2][i];
      P.add('linen', slab(s, s * 0.62, s * 0.8, { r: 0.003 }), [w * 0.1 + i * 0.03, H + [0.105, 0.29, 0.415][i] + 0.001, 0.02 * i], [0, rnd.range(-0.2, 0.2), 0], KRAFT);
    }
    for (let i = 0; i < 2; i++) P.add('linen', slab(0.42, 0.24, d - 0.14, { r: 0.003 }), [-w * 0.2 + i * 0.5, 0.352, 0], null, KRAFT);
  } else {
    // slim console: stone top on two black metal loops, with a few objects (variant 'aromi': spa scents)
    const topT = 0.022, fr = 0.009;
    P.add('tableTop', slab(w, topT, d, { r: 0.004, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
    const ins = Math.min(0.14, w * 0.12), zi = d / 2 - fr - 0.012;
    for (const sx of [-1, 1]) P.add('tableBase', wire([[sx * (w / 2 - ins), H - topT, -zi], [sx * (w / 2 - ins), fr, -zi], [sx * (w / 2 - ins), fr, zi], [sx * (w / 2 - ins), H - topT, zi]], fr, { square: true }));
    if (w > 1.5) P.add('tableBase', rod([-w / 2 + ins, fr, 0], [w / 2 - ins, fr, 0], fr, fr, { square: true }));
    if (v === 'aromi') {
      P.add('joinery', slab(Math.min(0.5, w * 0.4), 0.014, Math.min(0.26, d - 0.06), { grain: 'x', quality: q }), [-w * 0.2, H + 0.007, 0]);
      for (let i = 0; i < 3; i++) P.addObject(vase({ h: 0.13 + i * 0.03, r: 0.034, style: 'bottle', material: 'glassTinted', matOpts: { color: 0x7a4a22, key: 'amberGlass' }, mood, quality: q }), [-w * 0.2 - 0.12 + i * 0.11, H + 0.014, rnd.range(-0.03, 0.03)]);
      for (let i = 0; i < 2; i++) {
        const x = w * 0.12 + i * 0.13;
        P.add('ceramic', lathe([[0, 0], [0.036, 0], [0.036, 0.075], [0, 0.075]], { segments: 14, creases: [1, 2] }), [x, H, 0.02 * i], null, { matOpts: SAND_CERAMIC });
        P.add('ledWarm', sphere(0.012, { quality: 0, squash: 1.5 }), [x, H + 0.088, 0.02 * i]);
      }
      declareLight(g, { position: [w * 0.18, H + 0.2, 0], intensity: 0.22, distance: 2, name: 'candles' });
      P.addObject(bowl({ r: 0.1, h: 0.05, matOpts: DARK_CERAMIC, mood, quality: q }), [w * 0.36, H, -0.02]);
    } else {
      const k = w > 1.5 ? 3 : w > 0.95 ? 2 : 1;
      for (let i = 0; i < k; i++) if (d > 0.24 || i === 0) deco(P, p, rnd, [(-0.32 + (0.64 * (i + 0.5)) / k) * w + (k === 1 ? w * 0.18 : 0), H, 0], d < 0.26 ? 0.7 : 1);
    }
  }
  g.userData.topY = H;
  P.into(g);
}

// ───────────────────────────────────────── bookshelf ─────────────────────────────────────────

function bookshelf(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 1.2, p.height - 0.06);
  const P = parts(mood);
  const fr = 0.011, st = 0.026;
  const bays = clamp(Math.round(w / 0.85), 1, 5), bw = (w - 2 * fr) / bays;
  const rows = clamp(Math.round((H - 0.2) / 0.38), 3, 7), rh = (H - 0.16 - st) / (rows - 1);
  // ladder uprights in black metal
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + fr + i * bw;
    P.add('shelf', wire([[x, 0, -d / 2 + fr], [x, H - fr, -d / 2 + fr], [x, H - fr, d / 2 - fr], [x, 0, d / 2 - fr]], fr, { square: true }));
  }
  const many = p.variant === 'props' ? 1 : 0.75;
  for (let j = 0; j < rows; j++) {
    const y = 0.16 + j * rh;
    P.add('joinery', slab(w - 2 * fr + 0.004, st, d - 0.012, { r: 0.003, grain: 'x', quality: q }), [0, y + st / 2, 0]);
    if (j > 0) P.add('led', box(w - 2 * fr - 0.1, 0.004, 0.006), [0, y - 0.002, d / 2 - 0.05]);
    if (j === rows - 1) continue;
    const clear = rh - st - 0.03;
    for (let i = 0; i < bays; i++) {
      if (!rnd.chance(many)) continue;
      const x0 = -w / 2 + fr + i * bw + 0.04, x1 = x0 + bw - 0.08, ys = y + st;
      const k = rnd.int(0, 4);
      const bh = Math.min(clear, rnd.range(0.2, 0.27));
      if (k <= 1) {
        const len = (x1 - x0) * rnd.range(0.45, 0.8), left = rnd.chance(0.5);
        P.addObject(books({ len, h: bh, d: Math.min(0.2, d - 0.1), seed: `${p.seed}|${i}|${j}`, mood }), [left ? x0 + len / 2 : x1 - len / 2, ys, 0.01]);
        if (x1 - x0 - len > 0.2) deco(P, p, rnd, [left ? x1 - 0.1 : x0 + 0.1, ys, 0], Math.min(1, clear / 0.32));
      } else if (k === 2) {
        P.addObject(books({ len: 0.27, d: 0.2, stack: rnd.int(2, 4), seed: `${p.seed}|s${i}|${j}`, mood }), [x0 + 0.16, ys, 0], [0, rnd.range(-0.2, 0.2), 0]);
        if (x1 - x0 > 0.5) deco(P, p, rnd, [x1 - 0.12, ys, 0], Math.min(1, clear / 0.32));
      } else if (k === 3) {
        deco(P, p, rnd, [(x0 + x1) / 2 + rnd.range(-0.1, 0.1), ys, 0], Math.min(1.15, clear / 0.3));
      } else {
        // a small framed picture leaning on the wall side
        const fw = Math.min(0.3, x1 - x0 - 0.1), fh = Math.min(clear - 0.02, fw * 1.25);
        P.add('frame', slab(fw, fh, 0.012, { r: 0.002 }), [(x0 + x1) / 2, ys + (fh / 2) * Math.cos(0.12), d / 2 - 0.05 - (fh / 2) * Math.sin(0.12)], [0.12, 0, 0]);
        P.add('linen', box(fw - 0.05, fh - 0.05, 0.002), [(x0 + x1) / 2, ys + (fh / 2) * Math.cos(0.12), d / 2 - 0.058 - (fh / 2) * Math.sin(0.12)], [0.12, 0, 0], { matOpts: { color: rnd.pick([0xd9cdb8, 0x9c5a3c, 0x41503f]), key: 'pic' + j + i } });
      }
    }
  }
  for (let i = 0; i < bays; i += 2) declareLight(g, { position: [-w / 2 + fr + (i + 0.5) * bw, H * 0.62, -d / 2 - 0.1], intensity: 0.3, distance: 2.6, name: 'bookshelf' });
  P.into(g);
}

// ───────────────────────────────────────── art ─────────────────────────────────────────

const ART_INKS = [0xb5673f, 0x2f4a36, 0xe2b79d, 0x1d2321, 0xd9c9ae, 0x30565c, 0x8a6a4b, 0xc9a66b];

function art(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = p.hasH ? clamp(p.h, 0.4, 2.0) : clamp(w * rnd.pick([0.72, 0.8, 1.25]), 0.6, 1.5);
  const P = parts(mood);
  const zb = d / 2, yc = Math.max(1.5, 0.35 + H / 2);
  const fw = 0.014, cs = seg(q, 6, 12, 18);
  // float frame + linen canvas
  const frame = rrShape(w, H, 0.002);
  frame.holes.push(new THREE.Path(rrShape(w - 2 * fw, H - 2 * fw, 0.001).getPoints(1)));
  P.add(rnd.chance(0.5) ? 'frame' : 'brass', extrude(frame, d, { axis: 'z', curveSegments: 1 }), [0, yc, 0]);
  const zc = zb - d * 0.45;
  const paper = rnd.pick([0xece5d6, 0xe4dccb, 0x26292a]);
  P.add('linen', box(w - 2 * fw + 0.002, H - 2 * fw + 0.002, 0.004), [0, yc, zc], null, { matOpts: { color: paper, key: 'canvas' + paper } });
  const iw = w - 2 * fw - 0.02, ih = H - 2 * fw - 0.02;
  const ink = (shape, color, layer, at = [0, 0]) => P.add('plaster', extrude(shape, 0.0012, { axis: 'z', curveSegments: cs }), [at[0], yc + at[1], zc - 0.003 - layer * 0.0016], null, { cast: false, matOpts: { color, roughness: 0.95, key: 'ink' + color } });
  const inks = [...ART_INKS].sort(() => rnd() - 0.5).filter((c) => c !== paper);
  const style = rnd.int(0, 2);
  if (style === 0) {
    // dusk horizon: two fields and a low sun
    const hy = ih * rnd.range(-0.12, 0.12);
    ink(rrShape(iw, ih / 2 + hy, 0.001), inks[0], 0, [0, -ih / 4 + hy / 2]);
    ink(rrShape(iw * 0.999, ih * 0.1, 0.001), inks[1], 1, [0, hy + ih * 0.02]);
    const r = Math.min(iw, ih) * rnd.range(0.14, 0.2);
    ink(rrShape(2 * r, 2 * r, r), inks[2], 2, [iw * rnd.range(-0.2, 0.2), hy + ih * 0.07 + r]);
  } else if (style === 1) {
    // arches
    const n = iw > ih * 1.1 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const aw = (iw / n) * rnd.range(0.52, 0.7), ah = ih * rnd.range(0.45, 0.78);
      const s = new THREE.Shape();
      s.moveTo(-aw / 2, -ah / 2);
      s.lineTo(aw / 2, -ah / 2);
      s.lineTo(aw / 2, ah / 2 - aw / 2);
      s.absarc(0, ah / 2 - aw / 2, aw / 2, 0, Math.PI, false);
      s.lineTo(-aw / 2, -ah / 2);
      ink(s, inks[i], i, [-iw / 2 + (iw / n) * (i + 0.5), -ih / 2 + ah / 2 + ih * 0.06]);
    }
  } else {
    // soft overlapping fields
    for (let i = 0; i < 3; i++) {
      const bw = iw * rnd.range(0.4, 0.62), bh = ih * rnd.range(0.3, 0.5);
      ink(rrShape(bw, bh, Math.min(bw, bh) * rnd.pick([0.06, 0.5])), inks[i], i, [rnd.range(-1, 1) * (iw - bw) * 0.5, rnd.range(-1, 1) * (ih - bh) * 0.5]);
    }
  }
  P.into(g);
}

// ─────────────────────────────────── boiserie / marbleWall ───────────────────────────────────

function boiserie(g, p) {
  const { w, d, mood } = p;
  const P = parts(mood);
  const zb = d / 2, H = Math.min(p.height - 0.01, 3.4), pt = Math.min(0.03, d * 0.6), y0 = 0.07;
  const bars = p.variant === 'lightBars';
  const n = clamp(Math.round(w / 1.2), 2, 8), pw = w / n;
  for (let i = 0; i < n; i++) P.add('fluted', box(pw - (bars ? 0.03 : 0.006), H - y0, pt), [-w / 2 + pw * (i + 0.5), y0 + (H - y0) / 2, zb - pt / 2]);
  P.add('blackMetal', box(w, y0, pt * 0.5), [0, y0 / 2, zb - pt * 0.25]);
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + pw * i;
    if (bars) {
      P.add('blackMetal', box(0.03, H - y0, pt * 0.5), [x, y0 + (H - y0) / 2, zb - pt * 0.25]);
      P.add('led', box(0.008, H - y0 - 0.3, 0.004), [x, y0 + (H - y0) / 2, zb - pt * 0.5 - 0.002]);
      if (i % 2 === 1) declareLight(g, { position: [x, H * 0.55, zb - pt - 0.2], intensity: 0.35, distance: 3, name: 'lightBar' });
    } else P.add('brass', box(0.005, H - y0, 0.004), [x, y0 + (H - y0) / 2, zb - pt - 0.001]);
  }
  P.into(g);
}

function marbleWall(g, p) {
  const { w, d, mood } = p;
  const P = parts(mood);
  const zb = d / 2, H = Math.min(p.height - 0.005, 3.6), pt = Math.min(0.022, d * 0.5);
  const n = clamp(Math.round(w / 1.55), 2, 8), pw = w / n;
  for (let i = 0; i < n; i++) P.add('featureWall', box(pw - 0.003, H, pt), [-w / 2 + pw * (i + 0.5), H / 2, zb - pt / 2]);
  for (let i = 1; i < n; i++) P.add('brass', box(0.003, H, 0.003), [-w / 2 + pw * i, H / 2, zb - pt - 0.0005]);
  P.into(g);
}

// ───────────────────────────────────────── wardrobe ─────────────────────────────────────────

const GARMENTS = [0xe8e2d4, 0x23262b, 0x8b8f8c, 0xb9a88c, 0x51605a, 0x9b6b52, 0xd5d0c8, 0x3a4350, 0x6e5a48];

function walkInWardrobe(g, p, P, H) {
  const { w, d, mood, quality: q, rnd } = p;
  const zb = d / 2, t = 0.022;
  P.add('joinery', box(w, H, 0.016), [0, H / 2, zb - 0.008]);
  const bays = clamp(Math.round(w / 0.95), 1, 5), bw = w / bays;
  for (let i = 0; i <= bays; i++) P.add('joinery', slab(t, H, d - 0.02, { r: 0.002, quality: q }), [clamp(-w / 2 + i * bw, -w / 2 + t / 2, w / 2 - t / 2), H / 2, 0.002]);
  P.add('joinery', slab(w, t, d - 0.02, { grain: 'x', quality: q }), [0, Math.min(H - 0.3, 2.12), 0.002]);
  P.add('joinery', slab(w, 0.08, d - 0.04, { grain: 'x', quality: q }), [0, 0.04, 0.012]);
  const yTop = Math.min(H - 0.3, 2.12) - t / 2;
  P.add('led', box(w - 0.08, 0.004, 0.006), [0, yTop - 0.002, -d / 2 + 0.07]);
  for (let i = 0; i < bays; i++) {
    const x0 = -w / 2 + i * bw + t / 2 + 0.006, x1 = x0 + bw - t - 0.012, cx = (x0 + x1) / 2;
    const kind = bays === 1 ? 0 : (i + rnd.int(0, 1)) % 3;
    const rail = (y) => P.add('brass', rod([x0, y, 0], [x1, y, 0], 0.008));
    const hang = (y, lenMin, lenMax, fill = 1) => {
      let x = x0 + 0.05;
      while (x < x1 - 0.05 - (1 - fill) * (x1 - x0) * 0.5) {
        const gw = rnd.range(0.03, 0.055), len = rnd.range(lenMin, lenMax), tint = rnd.pick(GARMENTS);
        P.add('linen', roundedBox(gw, len, Math.min(0.5, d - 0.1), 0.012, { segments: 1 }), [x + gw / 2, y - 0.05 - len / 2, 0], null, { matOpts: { color: tint, key: 'garment' + tint } });
        P.add('blackMetal', rod([x + gw / 2, y - 0.05, 0], [x + gw / 2, y + 0.008, 0], 0.003, 0.003, { radial: 4 }));
        x += gw + rnd.range(0.012, 0.04);
      }
    };
    const folded = (y, n) => {
      for (let k = 0; k < n; k++) {
        const fw = Math.min(0.3, (x1 - x0 - 0.06) / n - 0.02), layers = rnd.int(2, 4), fx = x0 + 0.04 + fw / 2 + k * ((x1 - x0 - 0.06) / n);
        for (let l = 0; l < layers; l++) {
          const tint = rnd.pick(GARMENTS);
          P.add('linen', roundedBox(fw, 0.04, Math.min(0.34, d - 0.14), 0.014, { segments: 1 }), [fx, y + 0.02 + l * 0.041, -0.01], null, { matOpts: { color: tint, key: 'garment' + tint } });
        }
      }
    };
    if (kind === 0) {
      // long hanging
      rail(yTop - 0.08);
      hang(yTop - 0.08, 0.95, 1.3);
      P.add('joinery', slab(x1 - x0, t, d - 0.03, { grain: 'x', quality: q }), [cx, 0.42, 0.004]);
      for (let k = 0; k < Math.floor((x1 - x0) / 0.3); k++) for (const s of [-1, 1]) P.add('leather', roundedBox(0.09, 0.07, 0.26, 0.02, { segments: 1 }), [x0 + 0.15 + k * 0.3 + s * 0.055, 0.431 + 0.035, -0.02], null, { matOpts: { color: rnd.pick([0x2a2622, 0x6b4a35, 0xd8d0c2]), key: 'shoe' + k % 3 } });
    } else if (kind === 1) {
      // double hanging: shirts above, jackets below
      rail(yTop - 0.08);
      hang(yTop - 0.08, 0.6, 0.78);
      P.add('joinery', slab(x1 - x0, t, d - 0.03, { grain: 'x', quality: q }), [cx, 1.08, 0.004]);
      rail(1.0);
      hang(1.0, 0.62, 0.8, 0.7);
    } else {
      // shelves over a chest of drawers
      const dh = 0.66;
      fronts(P, 'joinery', x0, x1, 0.09, 0.09 + dh, -d / 2 + 0.03, 1, 3, { grain: 'x', quality: q });
      P.add('joinery', box(x1 - x0, dh, d - 0.08), [cx, 0.09 + dh / 2, 0.02]);
      for (let k = 0; k < 3; k++) P.add('brass', box(0.14, 0.006, 0.012), [cx, 0.09 + dh * ((k + 0.5) / 3) + 0.07, -d / 2 + 0.005]);
      const ys = [0.09 + dh + 0.012, 1.18, 1.6];
      P.add('joinery', slab(x1 - x0, t, d - 0.03, { grain: 'x', quality: q }), [cx, 0.09 + dh + 0.001, 0.004]);
      for (const y of ys.slice(1)) P.add('joinery', slab(x1 - x0, t, d - 0.03, { grain: 'x', quality: q }), [cx, y, 0.004]);
      folded(ys[0], 2);
      folded(ys[1] + t / 2, 2);
      if (rnd.chance(0.6)) P.add('linen', roundedBox(Math.min(0.5, x1 - x0 - 0.1), 0.2, Math.min(0.34, d - 0.14), 0.03, { segments: 2 }), [cx, ys[2] + t / 2 + 0.1, 0], null, { matOpts: { color: 0xb9a88c, key: 'garment' + 0xb9a88c } });
    }
    declareLight(g, { position: [cx, yTop - 0.15, -d / 2 - 0.05], intensity: 0.32, distance: 2.6, name: 'wardrobe' });
  }
}

function wardrobe(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = p.builtIn ? p.height - 0.004 : Math.min(p.h, p.height - 0.02);
  const P = parts(mood);
  if (p.roomType === 'cabina' && p.variant !== 'laundry') {
    walkInWardrobe(g, p, P, H);
    P.into(g);
    return;
  }
  const lacquer = p.variant === 'laundry' || ['ingresso', 'disimpegno', 'bagno', 'ripostiglio'].includes(p.roomType);
  const front = lacquer ? 'door' : 'joinery';
  const y0 = 0.07, zf = -d / 2 + 0.021;
  P.add(lacquer ? 'door' : 'joinery', box(w, H - y0, d - 0.024), [0, y0 + (H - y0) / 2, 0.012]);
  P.add('lacquerDark', box(w - 0.004, y0, d - 0.07), [0, y0 / 2, 0.03], null, SHADOW);
  const n = Math.max(1, Math.round(w / 0.56));
  const split = H > 2.56 ? Math.min(2.28, H - 0.36) : H; // upper row of doors on tall units
  const cells = fronts(P, front, -w / 2 + 0.001, w / 2 - 0.001, y0 + 0.002, split, zf, n, 1, { quality: q });
  if (split < H) fronts(P, front, -w / 2 + 0.001, w / 2 - 0.001, split, H - 0.002, zf, n, 1, { quality: q });
  // slim vertical pulls on the meeting edges (pairs of doors open from the middle)
  const hl = 0.9, hy = 1.05;
  for (const c of cells) {
    const side = n === 1 ? 1 : c.i % 2 === 0 ? 1 : -1;
    P.add('metal', box(0.007, hl, 0.012), [c.cx + side * (c.w / 2 - 0.03), hy, zf - 0.019 - 0.005]);
  }
  P.into(g);
}

// ───────────────────────────────────────── dresser ─────────────────────────────────────────

function dresser(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.6, 1.1);
  const P = parts(mood);
  const y0 = 0.13, topT = 0.02;
  P.add('joinery', box(w - 0.004, H - y0 - topT, d - 0.026), [0, (y0 + H - topT) / 2, 0.012]);
  P.add('tableTop', slab(w, topT, d, { r: 0.004, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
  const rows = H > 0.9 ? 4 : 3, cols = w > 1.1 ? 2 : 1;
  const cells = fronts(P, 'joinery', -w / 2 + 0.002, w / 2 - 0.002, y0, H - topT - 0.003, -d / 2 + 0.021, cols, rows, { grain: 'x', quality: q });
  for (const c of cells) P.add('brass', box(Math.min(0.16, c.w * 0.3), 0.006, 0.012), [c.cx, c.cy + c.h / 2 - 0.022, -d / 2 - 0.003]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('metal', rod([sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)], [sx * (w / 2 - 0.06), y0 + 0.01, sz * (d / 2 - 0.06)], 0.007, 0.011, { square: true }));
  deco(P, p, rnd, [-w * 0.22, H, 0]);
  if (w > 0.9) deco(P, p, rnd, [w * 0.24, H, 0.02]);
  g.userData.topY = H;
  P.into(g);
}

export const BUILDERS = { tvUnit, console: consoleTable, bookshelf, art, boiserie, marbleWall, wardrobe, dresser };
