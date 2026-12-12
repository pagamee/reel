// Living-room family: sofa, sofaL, armchair, pouf, coffeeTable, sideTable, rug, floorLamp, tableLamp,
// pendant, plant, curtain, mirror. Contemporary Italian design: long low volumes on slim recessed
// metal bases, generous cushions, quiet luxury (dossier img-001, img-012, img-013, img-022).
//
// Builder contract (see ../furniture.js): BUILDERS.kind = (g, p) => void, with g = the Group to
// fill (origin at the footprint centre on the floor, front towards −Z) and p = { kind, w, d, h, hasH,
// variant, mood, quality, height (room clear height), seed, rnd (seeded random), roomType, item, …hints }.
import * as THREE from 'three';
import { books, bowl, box, cushion, declareLight, drape, extrude, GLOW, lathe, parts, polyShape, pottedPlant, qLevel, rod, roundedBox, rrShape, seg, slab, sphere, tube, vase } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;

// ───────────────────────────────────────── sofas ─────────────────────────────────────────

// Heights of the sofa system (metres): slim metal feet + rail, upholstered plinth, deep seat
// cushions, low arms and back frame, loose back cushions rising to the total height.
function sofaLevels(p) {
  const H = clamp(p.h, 0.7, 0.95);
  const platTop = 0.27;
  const seatT = 0.17, pinch = 0.22, bulge = 0.05;
  const seatCy = platTop + (seatT / 2) * (1 - pinch) - 0.004;
  const seatTop = seatCy + (seatT / 2) * (1 + bulge);
  return { H, platY0: 0.135, platTop, seatT, pinch, bulge, seatCy, seatTop, armTop: Math.min(H - 0.16, seatTop + 0.18), backTop: Math.min(H - 0.12, seatTop + 0.24), backT: 0.14 };
}

// Feet, recessed rail and upholstered plinth of one sofa module on the rectangle x0…x1 × z0…z1.
function sofaBase(P, x0, x1, z0, z1, L, q) {
  const X = x1 - x0, Z = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  P.add('sofa', roundedBox(X - 0.024, L.platTop - L.platY0, Z - 0.024, 0.03, { quality: q }), [cx, (L.platTop + L.platY0) / 2, cz]);
  const ins = 0.075, ry = 0.127, t = 0.022;
  for (const s of [-1, 1]) {
    P.add('metal', box(X - 2 * ins + t, t, t), [cx, ry, cz + s * (Z / 2 - ins)]);
    P.add('metal', box(t, t, Z - 2 * ins - t), [cx + s * (X / 2 - ins), ry, cz]);
  }
  const xs = X > 2.0 ? [-1, 0, 1] : [-1, 1];
  for (const sx of xs)
    for (const sz of [-1, 1]) {
      const x = cx + sx * (X / 2 - ins), z = cz + sz * (Z / 2 - ins);
      P.add('metal', rod([x, 0, z], [x, ry, z], 0.009, 0.013, { square: true }));
    }
}

// n seat cushions filling the rectangle, split along `axis`.
function seatRow(P, x0, x1, z0, z1, n, axis, L, q) {
  const gap = 0.008;
  for (let i = 0; i < n; i++) {
    const a0 = axis === 'x' ? x0 + ((x1 - x0) * i) / n : z0 + ((z1 - z0) * i) / n;
    const a1 = axis === 'x' ? x0 + ((x1 - x0) * (i + 1)) / n : z0 + ((z1 - z0) * (i + 1)) / n;
    const cw = axis === 'x' ? a1 - a0 - gap : x1 - x0 - gap;
    const cd = axis === 'x' ? z1 - z0 - gap : a1 - a0 - gap;
    const cx = axis === 'x' ? (a0 + a1) / 2 : (x0 + x1) / 2;
    const cz = axis === 'x' ? (z0 + z1) / 2 : (a0 + a1) / 2;
    P.add('sofa', cushion(cw, L.seatT, cd, { r: 0.05, pinch: L.pinch, bulge: L.bulge, quality: q }), [cx, L.seatCy, cz]);
  }
}

const BACK_LEAN = 0.16, BACK_T = 0.2;
// n loose back cushions leaning on a back whose inner face is the line a0…a1 at `face`.
// yaw 0: back along +Z (a = x, face = z). yaw ±π/2: back along ±X (a = z, face = x).
function backRow(P, a0, a1, face, n, yaw, L, q) {
  const bh = L.H - L.seatTop + 0.05;
  const cy = L.H - (bh / 2) * Math.cos(BACK_LEAN) - 0.012;
  const off = 0.108;
  for (let i = 0; i < n; i++) {
    const c = a0 + ((a1 - a0) * (i + 0.5)) / n;
    const cw = Math.abs(a1 - a0) / n - 0.014;
    const at = yaw === 0 ? [c, cy, face - off] : [face - Math.sign(yaw) * off, cy, c];
    P.add('sofa', cushion(cw, BACK_T, bh, { r: 0.07, pinch: 0.38, bulge: 0.08, quality: q }), at, [-HALF_PI + BACK_LEAN, yaw, 0]);
  }
}

// One scatter pillow standing on the seat, leaning on the back cushions (same yaw convention).
function pillow(P, role, a, face, yaw, L, q, rnd, size = 0.45) {
  const s = size * rnd.range(0.92, 1.06);
  const lean = 0.3 + rnd.range(-0.04, 0.06);
  const y = L.seatTop + (s / 2) * Math.cos(lean) - 0.018;
  const off = 0.325;
  const at = yaw === 0 ? [a, y, face - off] : [face - Math.sign(yaw) * off, y, a];
  P.add(role, cushion(s, 0.13, s, { r: 0.058, pinch: 0.62, bulge: 0.12, waist: 0.05, quality: q }), at, [-HALF_PI + lean, yaw + rnd.range(-0.14, 0.14), rnd.range(-0.09, 0.09)]);
}

const PILLOW_ROLES = ['cushion', 'accent', 'cushionAlt', 'cushion', 'accent'];

function sofa(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  const L = sofaLevels(p);
  const armW = clamp(w * 0.06, 0.12, 0.16);
  sofaBase(P, -w / 2, w / 2, -d / 2, d / 2, L, q);
  const y0 = L.platTop - 0.02;
  for (const s of [-1, 1]) P.add('sofa', roundedBox(armW, L.armTop - y0, d, 0.045, { quality: q }), [s * (w / 2 - armW / 2), (L.armTop + y0) / 2, 0]);
  P.add('sofa', roundedBox(w - 2 * armW + 0.02, L.backTop - y0, L.backT, 0.045, { quality: q }), [0, (L.backTop + y0) / 2, d / 2 - L.backT / 2 - 0.003]);
  const xi = w / 2 - armW, face = d / 2 - L.backT - 0.003;
  const n = clamp(Math.round((2 * xi) / 0.84), 1, 5);
  seatRow(P, -xi, xi, -d / 2 + 0.004, face, n, 'x', L, q);
  backRow(P, -xi, xi, face, n, 0, L, q);
  // scatter pillows: one at each end, a third beside one of them on long sofas
  const ord = Math.floor(rnd() * 3);
  const spots = n === 1 ? [rnd.sign() * (xi - 0.27)] : n === 2 ? [-(xi - 0.27), xi - 0.27] : [-(xi - 0.27), xi - 0.27, rnd.sign() * (xi - 0.73)];
  spots.forEach((x, i) => pillow(P, PILLOW_ROLES[(i + ord) % 5], x, face, 0, L, q, rnd, i === 2 ? 0.38 : 0.43));
  P.into(g);
}

function sofaL(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const sd = clamp(p.seatDepth || 0.95, 0.75, 1.15);
  const ext = d - sd; // how far the return projects in front of the main body
  if (ext < 0.3) return sofa(g, p);
  const s = p.chaise === 'left' ? -1 : 1; // side of the return for someone sitting (+X = right)
  const cw = clamp(p.chaiseWidth || 0.95, 0.6, w * 0.62);
  const corner = ext > 1.3; // a long return is a real corner sofa: it gets its own back
  const P = parts(mood);
  const L = sofaLevels(p);
  const armW = clamp(w * 0.06, 0.12, 0.16);
  const tOut = corner ? L.backT : armW;
  const outTop = corner ? L.backTop : L.armTop;
  const zb = d / 2, zm = d / 2 - sd, y0 = L.platTop - 0.02;
  // two modules: the main body along the back and the return in front of one end
  sofaBase(P, -w / 2, w / 2, zm, zb, L, q);
  sofaBase(P, s > 0 ? w / 2 - cw : -w / 2, s > 0 ? w / 2 : -w / 2 + cw, -d / 2, zm, L, q);
  P.add('sofa', roundedBox(armW, L.armTop - y0, sd, 0.045, { quality: q }), [-s * (w / 2 - armW / 2), (L.armTop + y0) / 2, (zm + zb) / 2]);
  P.add('sofa', roundedBox(tOut, outTop - y0, d, 0.045, { quality: q }), [s * (w / 2 - tOut / 2), (outTop + y0) / 2, 0]);
  const xa = -s * (w / 2 - armW); // inner face of the far arm
  const xb = s * (w / 2 - tOut); // inner face of the outer arm / side back
  const xi = s * (w / 2 - cw); // seam between the main seats and the return
  P.add('sofa', roundedBox(Math.abs(xb - xa) + 0.02, L.backTop - y0, L.backT, 0.045, { quality: q }), [(xa + xb) / 2, (L.backTop + y0) / 2, zb - L.backT / 2 - 0.003]);
  const face = zb - L.backT - 0.003;
  const lo = (a, b) => Math.min(a, b), hi = (a, b) => Math.max(a, b);
  // seats
  const n = clamp(Math.round(Math.abs(xi - xa) / 0.84), 1, 4);
  seatRow(P, lo(xa, xi), hi(xa, xi), zm + 0.004, face, n, 'x', L, q);
  const zFront = -d / 2 + 0.004;
  const nz = corner ? Math.max(2, Math.round((face - zFront) / 0.9)) : 1;
  seatRow(P, lo(xi, xb), hi(xi, xb), zFront, face, nz, 'z', L, q);
  // back cushions along the main back (the last one sits behind the return)
  backRow(P, lo(xa, xi), hi(xa, xi), face, n, 0, L, q);
  backRow(P, lo(xi, xb), hi(xi, xb), face, 1, 0, L, q);
  const ord = Math.floor(rnd() * 3);
  pillow(P, PILLOW_ROLES[ord], xa + s * 0.27, face, 0, L, q, rnd, 0.43);
  if (corner) {
    // side back cushions along the return, facing inwards
    const z1 = face - BACK_T - 0.05;
    const ns = Math.max(1, Math.round((z1 - zFront) / 0.85));
    backRow(P, zFront + 0.01, z1, xb, ns, s * HALF_PI, L, q);
    pillow(P, PILLOW_ROLES[ord + 1], zFront + 0.3, xb, s * HALF_PI, L, q, rnd, 0.42);
    pillow(P, PILLOW_ROLES[ord + 2], (xa + xi) / 2 + s * 0.2, face, 0, L, q, rnd, 0.4);
  } else {
    pillow(P, PILLOW_ROLES[ord + 1], (xi + xb) / 2 - s * 0.04, face, 0, L, q, rnd, 0.42);
    if (n >= 2) pillow(P, PILLOW_ROLES[ord + 2], xa + s * 0.74, face, 0, L, q, rnd, 0.4);
  }
  P.into(g);
}

// ──────────────────────────────────────── armchairs ────────────────────────────────────────

// img-013: armless lounge chair, a fat rounded seat roll and a floating rounded back on slim black legs.
function roundChair(g, p, fabric) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.7, 0.9);
  const P = parts(mood);
  const sw = w - 0.02, sdp = d * 0.86, st = 0.2, seatTop = 0.43;
  const scz = -d / 2 + sdp / 2 + 0.006, scy = seatTop - (st / 2) * 1.04;
  P.add(fabric, cushion(sw, st, sdp, { r: (st / 2) * 0.96, pinch: 0.06, bulge: 0.04, quality: q }), [0, scy, scz]);
  const lean = 0.2, bt = 0.16, by0 = 0.34;
  const bh = (H - by0) / Math.cos(lean) - 0.02;
  const bcz = d / 2 - bt / 2 - (bh / 2) * Math.sin(lean) - 0.006;
  P.add(fabric, extrude(rrShape(w - 0.03, bh, Math.min(0.17, bh * 0.36)), bt, { bevel: 0.066, axis: 'z', bevelSegments: seg(q, 2, 3, 5), curveSegments: seg(q, 4, 6, 10) }), [0, by0 + (bh / 2) * Math.cos(lean), bcz], [lean, 0, 0]);
  const py = scy - (st / 2) * 1.04 + 0.004;
  P.add('brass', slab(sw - 0.12, 0.012, sdp - 0.12, { r: 0.004 }), [0, py, scz]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * (sw / 2 - 0.14), z = scz + sz * (sdp / 2 - 0.14);
      P.add('tableBase', rod([x + sx * 0.05, 0.003, z + sz * 0.04], [x, py, z], 0.0075, 0.011, { quality: q }));
    }
  P.into(g);
}

// img-001: low reclined lounge chair, thin upholstered seat and back between two angular side
// wings, on a slim brass frame.
function loungeChair(g, p, fabric) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.72, 0.9);
  const P = parts(mood);
  const at = 0.045, iw = w - 2 * at - 0.016;
  const rec = 0.42, tilt = 0.14, by0 = 0.28;
  const bl = (H - by0) / Math.cos(rec) - 0.03;
  const bz0 = d / 2 - 0.055 - bl * Math.sin(rec); // z of the foot of the back
  const sl = (bz0 + 0.035 + d / 2 - 0.04) / Math.cos(tilt);
  const scz = -d / 2 + 0.04 + (sl / 2) * Math.cos(tilt), scy = 0.315;
  P.add(fabric, cushion(iw, 0.11, sl, { r: 0.045, pinch: 0.16, bulge: 0.08, quality: q }), [0, scy, scz], [tilt, 0, 0]);
  P.add(fabric, cushion(iw, 0.1, bl, { r: 0.045, pinch: 0.2, bulge: 0.1, quality: q }), [0, by0 + (bl / 2) * Math.cos(rec), bz0 + (bl / 2) * Math.sin(rec)], [-HALF_PI + rec, 0, 0]);
  // side wings: elevation polygon in (z, y), extruded across the thickness
  const zf = -d / 2 + 0.018, zr = bz0 + 0.02;
  const wing = [[zf + 0.02, 0.3], [zf, 0.5], [zr + (0.62 - by0) * Math.tan(rec), 0.62], [zr - 0.02, 0.255]];
  for (const s of [-1, 1]) {
    const shape = polyShape(wing.map(([z, y]) => [-z, y]));
    P.add(fabric, extrude(shape, at, { bevel: 0.016, axis: 'z', bevelSegments: seg(q, 1, 2, 3) }), [s * (w / 2 - at / 2), 0, 0], [0, HALF_PI, 0]);
  }
  // brass frame: splayed legs and side stretchers
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - at / 2);
    const f0 = [x, 0.31, zf + 0.07], f1 = [x + s * 0.012, 0.004, zf + 0.014];
    const r0 = [x, 0.27, zr - 0.06], r1 = [x + s * 0.012, 0.004, Math.min(d / 2 - 0.03, zr + 0.1)];
    P.add('brass', rod(f1, f0, 0.007, 0.011, { quality: q }));
    P.add('brass', rod(r1, r0, 0.007, 0.011, { quality: q }));
    const mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    P.add('brass', rod(mid(f1, f0, 0.5), mid(r1, r0, 0.55), 0.0055, 0.0055, { quality: q }));
  }
  P.add('brass', rod([-(w / 2 - at / 2), 0.262, zr - 0.05], [w / 2 - at / 2, 0.262, zr - 0.05], 0.007, 0.007, { quality: q }));
  P.into(g);
}

function armchair(g, p) {
  if (p.variant === 'burgundy') return loungeChair(g, p, 'velvetBurgundy');
  if (p.variant === 'lounge') return loungeChair(g, p, 'accent');
  return roundChair(g, p, p.variant === 'teal' ? 'velvetTeal' : 'accent');
}

function pouf(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const R = Math.min(w, d) / 2;
  if (p.variant === 'gymBall') {
    // matte exercise ball resting on the floor
    P.add('ceramic', sphere(R, { quality: q }), [0, R, 0], null, { matOpts: { color: 0x3b5357, roughness: 0.7, clearcoat: 0, envMapIntensity: 0.35, key: 'gymBall' } });
    P.add('blackMetal', rod([0, 2 * R - 0.002, 0], [0, 2 * R + 0.003, 0], 0.012, 0.012));
    return P.into(g);
  }
  const H = clamp(p.h, 0.3, 0.5);
  if (Math.abs(w - d) < 0.1) {
    const rb = 0.035, rt = Math.min(0.075, H * 0.25), y0 = 0.02;
    const prof = [[0, y0], [R - rb - 0.02, y0]];
    const n = seg(q, 3, 5, 8);
    for (let i = 0; i <= n; i++) {
      const a = -HALF_PI + (i / n) * HALF_PI;
      prof.push([R - rb + Math.cos(a) * rb, y0 + rb + Math.sin(a) * rb]);
    }
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * HALF_PI;
      prof.push([R - rt + Math.cos(a) * rt, H - 0.008 - rt + Math.sin(a) * rt]);
    }
    prof.push([R * 0.5, H - 0.003], [0, H]);
    P.add('accent', lathe(prof, { quality: q }));
    P.add('blackMetal', lathe([[0, 0], [R - 0.05, 0], [R - 0.05, y0 + 0.004], [0, y0 + 0.004]], { quality: q, creases: [1, 2] }));
  } else {
    P.add('accent', cushion(w, H - 0.02, d, { r: 0.07, pinch: 0.1, bulge: 0.04, quality: q }), [0, 0.02 + (H - 0.02) / 2, 0]);
    P.add('blackMetal', box(w - 0.1, 0.024, d - 0.1), [0, 0.012, 0]);
  }
  P.into(g);
}

// ───────────────────────────────────────── tables ─────────────────────────────────────────

const DARK_CERAMIC = { color: 0x38342f, roughness: 0.45, clearcoat: 0.25, key: 'ceramicDark' };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };

// A few styling objects on a table top: a pile of books and a bowl or a vase.
function tableProps(P, p, x0, x1, z0, z1, y) {
  const r = p.rnd;
  const X = x1 - x0, Z = z1 - z0;
  if (X < 0.34 || Z < 0.26) return;
  const flip = r.sign();
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const bl = Math.min(0.27, X * 0.34), bd = Math.min(0.2, Z * 0.5);
  const big = X > 0.75;
  P.addObject(books({ len: bl, d: bd, stack: r.int(2, 3), seed: p.seed + 'b', mood: p.mood }), [cx + (big ? flip * X * 0.22 : 0), y, cz + r.range(-0.1, 0.1) * Z], [0, r.range(-0.35, 0.35), 0]);
  if (!big) return;
  const ox = cx - flip * X * 0.24, oz = cz + r.range(-0.12, 0.12) * Z;
  if (r.chance(0.5)) P.addObject(bowl({ r: Math.min(0.12, Z * 0.26), h: 0.06, matOpts: r.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood: p.mood, quality: p.quality }), [ox, y, oz]);
  else P.addObject(vase({ h: r.range(0.15, 0.22), r: 0.05, style: r.pick(['bottle', 'amphora', 'sphere']), matOpts: r.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood: p.mood, quality: p.quality }), [ox, y, oz]);
}

function coffeeTable(g, p) {
  const { w, d, mood, quality: q } = p;
  const h = clamp(p.h, 0.26, 0.48);
  const P = parts(mood);
  const style = p.variant || (w >= 1.3 ? 'duo' : 'blade');
  g.userData.topY = h;
  if (style === 'round') {
    const R = Math.min(w, d) / 2;
    P.add('tableTop', lathe([[0, h - 0.03], [R - 0.012, h - 0.03], [R, h - 0.02], [R, h - 0.005], [R - 0.005, h], [0, h]], { quality: q, creases: [1] }));
    P.add('tableBase', lathe([[0, 0], [R * 0.6, 0], [R * 0.61, 0.008], [R * 0.3, 0.032], [R * 0.13, 0.1], [R * 0.11, h - 0.09], [R * 0.24, h - 0.03], [0, h - 0.03]], { quality: q, creases: [1, 2] }));
    tableProps(P, p, -R * 0.55, R * 0.55, -R * 0.5, R * 0.5, h);
  } else if (style === 'block') {
    P.add('tableTop', extrude(rrShape(w, d, Math.min(0.08, d * 0.2)), h - 0.014, { bevel: 0.012, quality: q, grain: 'x' }), [0, 0.014, 0]);
    P.add('blackMetal', box(w - 0.1, 0.016, d - 0.1), [0, 0.008, 0]);
    tableProps(P, p, -w / 2 + 0.08, w / 2 - 0.08, -d / 2 + 0.06, d / 2 - 0.06, h);
  } else if (style === 'glass') {
    P.add('glass', extrude(rrShape(w, d, 0.02), 0.012, { bevel: 0.003, quality: q }), [0, h - 0.012, 0]);
    const ix = w / 2 - 0.05, iz = d / 2 - 0.05, ry = h - 0.022;
    for (const s of [-1, 1]) {
      P.add('tableBase', box(2 * ix + 0.02, 0.02, 0.02), [0, ry, s * iz]);
      P.add('tableBase', box(0.02, 0.02, 2 * iz - 0.02), [s * ix, ry, 0]);
      for (const t of [-1, 1]) P.add('tableBase', rod([s * ix, 0, t * iz], [s * ix, ry, t * iz], 0.009, 0.009, { square: true }));
    }
    tableProps(P, p, -w / 2 + 0.08, w / 2 - 0.08, -d / 2 + 0.06, d / 2 - 0.06, h);
  } else if (style === 'duo') {
    // img-012: a low rounded stone block with a thin dark table bridging over one end
    const flip = p.rnd.sign();
    const bw = w * 0.62, bd = d * 0.84, bh = h * 0.6;
    const bx = flip * (w / 2 - bw / 2);
    P.add('tableTop', extrude(rrShape(bw, bd, Math.min(0.09, bd * 0.22)), bh - 0.014, { bevel: 0.012, quality: q, grain: 'x' }), [bx, 0.014, d / 2 - bd / 2]);
    P.add('blackMetal', box(bw - 0.1, 0.016, bd - 0.1), [bx, 0.008, d / 2 - bd / 2]);
    const tw = w * 0.6, td = d * 0.66, tx = -flip * (w / 2 - tw / 2), tz = -d / 2 + td / 2;
    P.add('glassTinted', extrude(rrShape(tw, td, 0.02), 0.012, { bevel: 0.003, quality: q }), [tx, h - 0.012, tz]);
    const xo = -flip * (w / 2 - 0.035); // outer legs
    const xin = bx - flip * (bw / 2 + 0.035); // inner legs, just clear of the block
    const ry = h - 0.021;
    for (const z of [tz - td / 2 + 0.035, tz + td / 2 - 0.035]) {
      P.add('tableBase', rod([xo, 0, z], [xo, ry, z], 0.008, 0.008, { square: true }));
      P.add('tableBase', rod([xin, 0, z], [xin, ry, z], 0.008, 0.008, { square: true }));
      P.add('tableBase', box(tw - 0.03, 0.018, 0.018), [tx, ry, z]);
    }
    tableProps(P, p, bx - bw / 2 + 0.06 + (flip > 0 ? bw * 0.3 : 0), bx + bw / 2 - 0.06 - (flip > 0 ? 0 : bw * 0.3), d / 2 - bd + 0.06, d / 2 - 0.06, bh);
  } else {
    // img-001: thin stone top on two slim blade legs
    const tT = 0.028;
    P.add('tableTop', extrude(rrShape(w, d, 0.016), tT, { bevel: 0.005, quality: q, grain: 'x' }), [0, h - tT, 0]);
    const lx = w / 2 - Math.max(0.13, w * 0.17);
    for (const s of [-1, 1]) {
      P.add('tableBase', box(0.012, h - tT - 0.012, d * 0.44), [s * lx, (h - tT + 0.012) / 2, 0]);
      P.add('tableBase', slab(0.05, 0.012, d * 0.8, { r: 0.003 }), [s * lx, 0.006, 0]);
      P.add('tableBase', slab(0.05, 0.012, d * 0.7, { r: 0.003 }), [s * lx, h - tT - 0.005, 0]);
    }
    P.add('tableBase', box(2 * lx, 0.012, 0.03), [0, h - tT - 0.006, 0]);
    tableProps(P, p, -w / 2 + 0.07, w / 2 - 0.07, -d / 2 + 0.05, d / 2 - 0.05, h);
  }
  P.into(g);
}

function sideTable(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.35, 0.7);
  const R = Math.min(w, d) / 2;
  const P = parts(mood);
  P.add('tableBase', lathe([[0, 0], [R * 0.7, 0], [R * 0.72, 0.006], [R * 0.68, 0.014], [0.03, 0.022], [0, 0.022]], { quality: q, creases: [1] }));
  P.add('tableBase', rod([0, 0.016, 0], [0, H - 0.02, 0], 0.011, 0.011, { quality: q }));
  P.add('tableTop', lathe([[0, H - 0.024], [R - 0.01, H - 0.024], [R, H - 0.015], [R, H - 0.004], [R - 0.004, H], [0, H]], { quality: q, creases: [1] }));
  g.userData.topY = H;
  P.into(g);
}

function rug(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const bw = clamp(Math.min(w, d) * 0.03, 0.03, 0.06);
  const edge = rrShape(w, d, 0.03);
  edge.holes.push(new THREE.Path(rrShape(w - 2 * bw, d - 2 * bw, 0.012).getPoints(4)));
  // bound edge 2 mm proud of the pile: no coplanar faces, nothing to z-fight with the floor
  P.add('rug', extrude(edge, 0.014, { bevel: 0.004, quality: q, curveSegments: 4 }), null, null, { cast: false, matOpts: { color: 0xb3a999, key: 'rugEdge' } });
  P.add('rug', extrude(rrShape(w - 2 * bw + 0.006, d - 2 * bw + 0.006, 0.012), 0.011, { curveSegments: 3, grain: w > d ? 'y' : 'x' }), null, null, { cast: false });
  P.into(g);
}

// ───────────────────────────────────────── lamps ─────────────────────────────────────────

const LINEN_SHADE = { emissive: 0xffcf9c, emissiveIntensity: 0.85, key: 'shadeLinen' };

function drumShade(P, r, y0, y1, q) {
  const t = 0.004;
  P.add('linen', lathe([[r - t, y0], [r, y0], [r, y1], [r - t, y1], [r - t, y0]], { quality: q, creases: [1, 2, 3] }), null, null, { matOpts: LINEN_SHADE, cast: false });
  P.add('ledWarm', sphere(Math.min(0.035, r * 0.3), { quality: 0 }), [0, (y0 + y1) / 2, 0]);
}

function floorLamp(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 1.2, 2.0);
  const R = Math.min(w, d) / 2;
  const P = parts(mood);
  const style = p.variant || (p.rnd() < 0.55 ? 'globe' : 'drum');
  P.add('metal', lathe([[0, 0], [R * 0.74, 0], [R * 0.76, 0.006], [R * 0.74, 0.02], [0.02, 0.026], [0, 0.026]], { quality: q, creases: [1] }));
  let ly;
  if (style === 'drum') {
    const rs = Math.min(R * 0.96, 0.21), hs = 0.27;
    P.add('metal', rod([0, 0.02, 0], [0, H - hs / 2, 0], 0.008, 0.008, { quality: q }));
    drumShade(P, rs, H - hs, H, q);
    ly = H - hs / 2;
  } else {
    // img-001: a large opal globe on a slim stem
    const rs = clamp(R, 0.13, 0.2), sq = 0.88;
    ly = H - rs * sq;
    P.add('metal', rod([0, 0.02, 0], [0, ly - rs * sq + 0.01, 0], 0.008, 0.008, { quality: q }));
    P.add('metal', rod([0, ly - rs * sq - 0.03, 0], [0, ly - rs * sq + 0.02, 0], 0.024, 0.03, { quality: q }));
    P.add('ledWarm', sphere(rs, { quality: q, squash: sq }), [0, ly, 0], null, { matOpts: GLOW.shade });
  }
  declareLight(g, { position: [0, ly, 0], intensity: 1, distance: 6, name: 'floorLamp' });
  P.into(g);
}

function tableLamp(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.28, 0.65);
  const R = Math.min(w, d) / 2;
  const P = parts(mood);
  const style = p.variant || (p.rnd() < 0.6 ? 'mushroom' : 'drum');
  if (style === 'drum') {
    P.add('metal', lathe([[0, 0], [R * 0.6, 0], [R * 0.6, 0.012], [0.012, 0.018], [0, 0.018]], { quality: q, creases: [1, 2] }));
    P.add('metal', rod([0, 0.012, 0], [0, H * 0.7, 0], 0.006, 0.006, { quality: q }));
    drumShade(P, R * 0.96, H * 0.52, H, q);
  } else {
    // small Italian mushroom lamp: metal column and cone under a glowing opal dome
    const yb = H - R * 0.82;
    P.add('metal', lathe([[0, 0], [R * 0.46, 0], [R * 0.46, H * 0.5], [R * 0.08, yb + 0.012], [0, yb + 0.012]], { quality: q, creases: [1, 2] }));
    const dome = [[0, yb], [R * 0.97, yb]];
    const n = seg(q, 5, 8, 12);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * HALF_PI;
      dome.push([Math.cos(a) * R, yb + 0.004 + Math.sin(a) * (H - yb - 0.004)]);
    }
    P.add('ledWarm', lathe(dome, { quality: q, creases: [1] }), null, null, { matOpts: GLOW.shade });
  }
  declareLight(g, { position: [0, H - R * 0.6, 0], intensity: 0.55, distance: 3.5, name: 'tableLamp' });
  P.into(g);
}

function ceilingCap(P, x, z, H, r = 0.012) {
  P.add('tableBase', rod([x, H - 0.014, z], [x, H, z], r, r));
}
const CABLE = { radial: 4, caps: false };

function pendant(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = p.height;
  const P = parts(mood);
  const style = p.variant || (Math.max(w, d) <= 0.45 ? 'globe' : 'ring');
  const drop = p.hasH && p.h >= 0.4 ? p.h : null; // optional: distance ceiling → bottom of the fixture
  if (style === 'linear') {
    // slim linear bar on two or three cables, light strip underneath
    const yb = drop ? H - drop : Math.max(1.95, H - 0.9);
    const bd = clamp(d * 0.22, 0.03, 0.07), bh = 0.042;
    P.add('tableBase', roundedBox(w, bh, bd, 0.005), [0, yb + 0.004 + bh / 2, 0]);
    P.add('led', box(w - 0.04, 0.005, bd * 0.62), [0, yb + 0.0035, 0]);
    const xs = w > 2.2 ? [-0.4 * w, 0, 0.4 * w] : [-0.36 * w, 0.36 * w];
    for (const x of xs) {
      P.add('tableBase', rod([x, yb + bh, 0], [x, H, 0], 0.0016, 0.0016, CABLE));
      ceilingCap(P, x, 0, H);
    }
    P.add('tableBase', slab(Math.min(0.22, w * 0.3), 0.02, Math.min(0.05, d), { r: 0.004 }), [w > 2.2 ? w * 0.2 : 0, H - 0.01, 0]);
    const fx = w > 2.2 ? w * 0.2 : 0;
    P.add('tableBase', tube([[fx + 0.05, H - 0.018, 0], [fx + 0.085, yb + (H - yb) * 0.45, 0], [fx + 0.05, yb + bh - 0.004, 0]], 0.002, { radial: 4, step: 0.12 }));
    const n = w > 2 ? 2 : 1;
    for (let i = 0; i < n; i++) declareLight(g, { position: [n === 1 ? 0 : (i - 0.5) * w * 0.5, yb - 0.06, 0], intensity: n === 1 ? 1.4 : 1, distance: 6, name: 'pendant' });
  } else if (style === 'cluster') {
    // img-012 / img-022: small spot heads hanging at different heights on criss-crossing cables
    const R = Math.min(w, d) / 2;
    const n = clamp(Math.round(R * 9), 4, 9);
    const na = R > 0.45 ? 3 : 2;
    const anchors = [];
    const a0 = rnd.range(0, 6.28);
    for (let i = 0; i < na; i++) {
      const a = a0 + (i / na) * Math.PI * 2 + rnd.range(-0.25, 0.25);
      anchors.push([Math.cos(a) * R * 0.5, H, Math.sin(a) * R * 0.5]);
      ceilingCap(P, anchors[i][0], anchors[i][2], H, 0.016);
    }
    const yLo = drop ? H - drop : Math.max(1.9, H - 1.15), yHi = Math.max(yLo + 0.2, H - 0.5);
    for (let i = 0; i < n; i++) {
      const a = a0 + i * 2.4 + rnd.range(-0.3, 0.3);
      const rad = R * 0.9 * Math.sqrt((i + 0.6) / n);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = yLo + (yHi - yLo) * rnd();
      P.add('metal', rod([x, y, z], [x, y + 0.095, z], 0.013, 0.013, { quality: q }));
      P.add('led', rod([x, y - 0.005, z], [x, y + 0.001, z], 0.0105, 0.0105, { radial: 8 }));
      // each head hangs in a V from its two nearest ceiling points
      const near = anchors.map((A, j) => [Math.hypot(A[0] - x, A[2] - z), j]).sort((u, v) => u[0] - v[0]);
      for (let k = 0; k < Math.min(2, na); k++) P.add('tableBase', rod([x, y + 0.092, z], anchors[near[k][1]], 0.0014, 0.0014, CABLE));
    }
    declareLight(g, { position: [0, (yLo + yHi) / 2 - 0.1, 0], intensity: 1.6, distance: 7, name: 'pendant' });
  } else if (style === 'ring') {
    // thin luminous halo on three cables
    const R = Math.min(w, d) / 2 - 0.012;
    const y = drop ? H - drop + 0.03 : Math.max(2.05, H - 0.75);
    P.add('tableBase', lathe([[R - 0.008, y - 0.025], [R + 0.008, y - 0.025], [R + 0.008, y + 0.025], [R - 0.008, y + 0.025], [R - 0.008, y - 0.025]], { quality: Math.min(2, qLevel(q) + 1), creases: [1, 2, 3] }));
    P.add('led', lathe([[R - 0.006, y - 0.0255], [R - 0.006, y - 0.03], [R + 0.006, y - 0.03], [R + 0.006, y - 0.0255]], { quality: Math.min(2, qLevel(q) + 1), creases: [1, 2] }));
    for (let i = 0; i < 3; i++) {
      const a = HALF_PI + (i / 3) * Math.PI * 2;
      P.add('tableBase', rod([Math.cos(a) * R, y + 0.024, Math.sin(a) * R], [Math.cos(a) * 0.03, H - 0.01, Math.sin(a) * 0.03], 0.0015, 0.0015, CABLE));
    }
    P.add('tableBase', lathe([[0, H - 0.022], [0.06, H - 0.022], [0.062, H - 0.016], [0.062, H], [0, H]], { quality: q, creases: [1, 3] }));
    declareLight(g, { position: [0, y - 0.1, 0], intensity: 1.5, distance: 7, name: 'pendant' });
  } else {
    // single opal globe
    const r = clamp(Math.min(w, d) / 2, 0.07, 0.14);
    const y = drop ? H - drop + r : Math.max(1.95 + r, H - 0.8);
    P.add('ledWarm', sphere(r, { quality: q }), [0, y, 0], null, { matOpts: GLOW.shade });
    P.add('metal', rod([0, y + r - 0.012, 0], [0, y + r + 0.035, 0], 0.026, 0.02, { quality: q }));
    P.add('tableBase', rod([0, y + r + 0.03, 0], [0, H, 0], 0.002, 0.002, CABLE));
    P.add('tableBase', lathe([[0, H - 0.02], [0.045, H - 0.02], [0.047, H - 0.014], [0.047, H], [0, H]], { quality: q, creases: [1, 3] }));
    declareLight(g, { position: [0, y - 0.05, 0], intensity: 1, distance: 5, name: 'pendant' });
  }
  P.into(g);
}

// ──────────────────────────────── plant, curtain, mirror ────────────────────────────────

const POTS = [
  ['ceramic', { color: 0xe6dfd2, roughness: 0.6, clearcoat: 0.08, key: 'potMatte' }],
  ['concrete', undefined],
  ['ceramic', { color: 0x302d2a, roughness: 0.5, clearcoat: 0.2, key: 'potDark' }],
];

function plant(g, p) {
  const tree = p.variant === 'tree';
  const h = p.hasH ? p.h : tree ? clamp(p.height - 0.55, 1.7, 2.4) : 1.15 + p.rnd() * 0.25;
  const [potMaterial, potMatOpts] = POTS[Math.floor(p.rnd() * POTS.length)];
  g.add(pottedPlant({ h, w: Math.min(p.w, p.d), variant: tree ? 'tree' : p.variant === 'fern' ? 'fern' : 'bush', seed: p.seed, mood: p.mood, quality: p.quality, potMaterial, potMatOpts }));
}

function curtain(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = p.hasH ? p.h : p.height - 0.02;
  const P = parts(mood);
  const v = p.variant || 'closed';
  const depth = clamp(d * 0.9, 0.04, 0.14);
  P.add('ceiling', box(w, 0.02, Math.min(0.03, d)), [0, H - 0.01, 0], null, { cast: false });
  const y0 = 0.012, ch = H - 0.02 - y0;
  if (v === 'closed') P.add('curtain', drape(w - 0.02, ch, { depth, seed: p.seed, quality: q }), [0, y0, 0]);
  else {
    // drawn back: dense stacks at the sides
    const sw = clamp(w * 0.2, 0.28, 0.75);
    const folds = clamp(Math.round((w * 0.5) / 0.2), 3, 12);
    for (const s of v === 'left' ? [-1] : v === 'right' ? [1] : [-1, 1]) P.add('curtain', drape(sw, ch, { depth, folds, seed: p.seed + s, quality: q, flare: 0.15 }), [s * (w / 2 - sw / 2 - 0.01), y0, 0]);
  }
  P.into(g);
}

// A point light close to the library's near-perfect mirror (roughness 0.03) overflows the HDR buffer and
// blacks out the bloom pass: mirrors use a slightly softer variant, still a clean reflection.
const MIRROR = { cast: false, matOpts: { roughness: 0.09, key: 'mirrorSafe' } };

function mirror(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const v = p.variant || (p.roomType === 'bagno' ? 'vanity' : w > 1.5 ? 'wall' : 'framed');
  const zb = d / 2; // the wall is behind the piece (+Z)
  if (v === 'wall') {
    // wall of mirror panels (gym): frameless panes in slim top and bottom channels
    const y0 = 0.12, y1 = Math.min(p.height - 0.35, 2.3);
    const n = Math.ceil(w / 1.25);
    const pw = w / n;
    for (let i = 0; i < n; i++) P.add('mirror', box(pw - 0.004, y1 - y0, 0.006), [-w / 2 + pw * (i + 0.5), (y0 + y1) / 2, zb - 0.012], null, MIRROR);
    P.add('blackMetal', box(w, y1 - y0 + 0.02, 0.008), [0, (y0 + y1) / 2, zb - 0.004]);
    for (const y of [y0 - 0.006, y1 + 0.006]) P.add('blackMetal', box(w, 0.012, Math.min(d, 0.024)), [0, y, zb - Math.min(d, 0.024) / 2]);
  } else if (v === 'vanity' || v === 'round') {
    // bathroom mirror floating off the wall with a warm halo behind
    const round = v === 'round';
    const hm = round ? w : p.hasH ? p.h : clamp(w * 1.3, 0.7, 0.95);
    const yc = 1.08 + hm / 2;
    const shape = (k) => (round ? rrShape(w - k, w - k, (w - k) / 2) : rrShape(w - k, hm - k, 0.035));
    const cs = seg(q, 6, 10, 16);
    P.add('mirror', extrude(shape(0), 0.005, { axis: 'z', curveSegments: cs }), [0, yc, -zb + 0.005], null, MIRROR);
    P.add('blackMetal', extrude(shape(0.05), Math.max(0.004, d - 0.01), { axis: 'z', curveSegments: cs }), [0, yc, -zb + 0.0075 + Math.max(0.004, d - 0.01) / 2]);
    // frosted light band set into the glass
    const band = shape(0.07);
    band.holes.push(new THREE.Path(shape(0.07 + 0.03).getPoints(cs)));
    P.add('led', extrude(band, 0.002, { axis: 'z', curveSegments: cs }), [0, yc, -zb + 0.0015], null, { matOpts: GLOW.shade });
    declareLight(g, { position: [0, yc + hm / 2 + 0.1, -0.4], intensity: 0.4, distance: 3, name: 'mirror' });
  } else {
    // full-length mirror in a slim metal frame, hung on the wall or (variant 'leaning') leaning on it
    const hm = clamp(p.h, 0.6, 2.2);
    const fw = 0.018, lean = v === 'leaning' ? 0.09 : 0;
    const y0 = lean ? 0 : Math.max(0.12, Math.min(0.3, 1.95 - hm));
    const frame = rrShape(w, hm, 0.012);
    frame.holes.push(new THREE.Path(rrShape(w - 2 * fw, hm - 2 * fw, 0.004).getPoints(2)));
    const at = lean ? [0, (hm / 2) * Math.cos(lean), zb - d / 2 - (hm / 2) * Math.sin(lean)] : [0, y0 + hm / 2, 0];
    const rot = lean ? [lean, 0, 0] : null;
    const G = new THREE.Group();
    const PP = parts(mood);
    PP.add('metal', extrude(frame, d, { axis: 'z', bevel: 0.003, curveSegments: 3 }));
    PP.add('mirror', box(w - 2 * fw + 0.004, hm - 2 * fw + 0.004, 0.004), [0, 0, -d / 2 + Math.min(0.012, d * 0.4)], null, MIRROR);
    PP.add('blackMetal', box(w - 2 * fw + 0.004, hm - 2 * fw + 0.004, 0.004), [0, 0, d / 2 - 0.004]);
    PP.into(G);
    P.addObject(G, at, rot);
  }
  P.into(g);
}

export const BUILDERS = { sofa, sofaL, armchair, pouf, coffeeTable, sideTable, rug, floorLamp, tableLamp, pendant, plant, curtain, mirror };
