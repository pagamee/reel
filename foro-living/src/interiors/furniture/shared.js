// Shared-spaces family: reception, lockerWall, treadmill, elliptical, bike, bench, weights, mat,
// coworkDesk, meetingTable, officeChair, daybed, bar.
// Lobby, parcel lockers, fitness room, coworking, relax area (dossier img-016 … img-020).
// Builder contract: see ../furniture.js (front = −Z = the side of the person using the piece: the
// staff side of the reception, the customer side of the bar, the console end of a cardio machine).
import * as THREE from 'three';
import { books, bowl, box, cushion, declareLight, extrude, lathe, parts, rod, roundedBox, rrShape, seg, slab, sphere, tube, vase, wire } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const DARK_CERAMIC = { color: 0x38342f, roughness: 0.45, clearcoat: 0.25, key: 'ceramicDark' };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };
const BLACK_GLASS = { matOpts: { color: 0x060709, roughness: 0.16, key: 'screenBlack' } };
const SHADOW = { cast: false, matOpts: { color: 0x141312, roughness: 0.9, key: 'shadowGap' } };
const GRAPHITE = { matOpts: { color: 0x26282b, roughness: 0.38, key: 'graphite' } };
const UI_GLOW = { cast: false, matOpts: { color: 0x0b1220, emissive: 0x5b8cc8, emissiveIntensity: 0.55, roughness: 0.3, key: 'uiGlow' } };
const TOWEL = { matOpts: { color: 0xf1ede4, key: 'towelWhite' } };

// Flat screen on a stem, facing −Z, standing on y.
function monitor(P, x, y, z, sw = 0.56, rotY = 0) {
  const sh = sw * 0.58, G = new THREE.Group();
  const PP = parts('chiaro');
  PP.add('blackMetal', lathe([[0, 0], [0.09, 0], [0.09, 0.008], [0.012, 0.014], [0.012, 0.16], [0, 0.16]], { segments: 14, creases: [1, 2] }));
  PP.add('blackMetal', slab(sw, sh, 0.014, { r: 0.004 }), [0, 0.14 + sh / 2, 0.012]);
  PP.add('lacquerDark', box(sw - 0.014, sh - 0.014, 0.002), [0, 0.14 + sh / 2, 0.004], null, UI_GLOW);
  PP.into(G);
  P.addObject(G, [x, y, z], [0, rotY, 0]);
}

function laptop(P, x, y, z, rotY = 0) {
  const lw = 0.32, ld = 0.22, a = 0.3, G = new THREE.Group();
  const PP = parts('chiaro');
  PP.add('steel', slab(lw, 0.012, ld, { r: 0.004 }), [0, 0.006, 0]);
  PP.add('steel', slab(lw, ld, 0.006, { r: 0.004 }), [0, 0.012 + (ld / 2) * Math.cos(a), ld / 2 + (ld / 2) * Math.sin(a)], [a, 0, 0]);
  PP.add('lacquerDark', box(lw - 0.02, ld - 0.02, 0.001), [0, 0.012 + (ld / 2) * Math.cos(a), ld / 2 + (ld / 2) * Math.sin(a) - 0.0036], [a, 0, 0], UI_GLOW);
  PP.into(G);
  P.addObject(G, [x, y, z], [0, rotY, 0]);
}

const mug = (P, x, y, z, tint = SAND_CERAMIC) => P.add('ceramic', lathe([[0, 0], [0.034, 0], [0.04, 0.09], [0.035, 0.09], [0.03, 0.008], [0, 0.008]], { segments: 12 }), [x, y, z], null, { matOpts: tint });

// ───────────────────────────────────────── lobby ─────────────────────────────────────────

function reception(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 1.0, 1.2);
  const P = parts(mood);
  const zb = d / 2, pt = 0.03, y0 = 0.1;
  // public face (+Z): stone / fluted front between two returns, floating on a lit recessed plinth
  P.add('featureWall', box(w, H - y0 - 0.04, pt), [0, y0 + (H - y0 - 0.04) / 2, zb - pt / 2 - 0.02]);
  for (const s of [-1, 1]) P.add('featureWall', box(pt, H - y0 - 0.04, d * 0.62), [s * (w / 2 - pt / 2), y0 + (H - y0 - 0.04) / 2, zb - 0.02 - (d * 0.62) / 2]);
  P.add('lacquerDark', box(w - 0.12, y0, d * 0.5), [0, y0 / 2, zb - 0.1 - d * 0.25], null, SHADOW);
  P.add('led', box(w - 0.2, 0.005, 0.008), [0, y0 - 0.003, zb - 0.07]);
  P.add('brass', box(w + 0.002, 0.006, 0.004), [0, H - 0.2, zb - 0.019]);
  // high counter and the staff work top
  P.add('counter', slab(w + 0.02, 0.04, 0.34, { r: 0.005, grain: 'x', quality: q }), [0, H - 0.02, zb - 0.17]);
  const wt = d - 0.16;
  P.add('joinery', slab(w - 2 * pt - 0.01, 0.03, wt, { r: 0.004, grain: 'x', quality: q }), [0, 0.735, -zb + wt / 2 + 0.01]);
  P.add('joinery', box(w - 2 * pt, 0.72 - y0, 0.02), [0, (0.72 + y0) / 2, zb - 0.36]);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - pt - 0.24);
    P.add('joinery', box(0.44, 0.6, wt - 0.1), [x, 0.12 + 0.3, -zb + wt / 2 + 0.03]);
    for (let j = 0; j < 3; j++) P.add('joinery', slab(0.436, 0.196, 0.018, { r: 0.002, grain: 'x', quality: q }), [x, 0.12 + 0.1 + j * 0.2, -zb + 0.085]);
  }
  // screens, a vase on the counter, a small lamp glow
  for (const s of [-1, 1]) monitor(P, s * w * 0.2, 0.75, -zb + wt * 0.62, 0.56, 0);
  P.addObject(vase({ h: 0.34, r: 0.075, style: 'amphora', matOpts: DARK_CERAMIC, mood, quality: q }), [w * 0.36, H, zb - 0.17]);
  P.addObject(books({ len: 0.25, d: 0.18, stack: 2, seed: p.seed, mood }), [-w * 0.34, H, zb - 0.17], [0, rnd.range(-0.2, 0.2), 0]);
  declareLight(g, { position: [0, 0.05, zb + 0.15], intensity: 0.4, distance: 3.5, name: 'reception' });
  g.userData.topY = H;
  P.into(g);
}

function lockerWall(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 1.8, p.height - 0.05);
  const P = parts(mood);
  const zb = d / 2, y0 = 0.08, t = 0.018, gap = 0.004, zf = -zb + 0.006 + t / 2;
  const v = p.variant;
  const fridge = v === 'refrigerated';
  P.add(fridge ? 'steel' : 'joinery', box(w, H - y0, d - 0.03), [0, y0 + (H - y0) / 2, 0.012]);
  P.add('lacquerDark', box(w - 0.02, y0, d - 0.1), [0, y0 / 2, 0.03], null, SHADOW);
  const colW = v === 'golfBags' ? 0.44 : 0.45;
  const n = Math.max(1, Math.round(w / colW)), cw = w / n;
  const door = (cx, ya, yb, mat, opts) => P.add(mat, slab(cw - gap, yb - ya - gap, t, { r: 0.003, quality: q }), [cx, (ya + yb) / 2, zf], null, opts);
  const kiosk = v === 'parcel' ? Math.floor(n / 2) : -1;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + cw * (i + 0.5);
    if (i === kiosk) {
      // touch-screen column of the parcel lockers
      door(cx, y0, H, 'lacquerDark', GRAPHITE);
      P.add('lacquerDark', box(cw * 0.62, 0.36, 0.004), [cx, 1.36, zf - t / 2 - 0.002], null, UI_GLOW);
      P.add('lacquerDark', box(cw * 0.42, 0.06, 0.004), [cx, 1.02, zf - t / 2 - 0.002], null, BLACK_GLASS);
      P.add('led', box(cw * 0.5, 0.006, 0.004), [cx, 0.94, zf - t / 2 - 0.002]);
      continue;
    }
    let rows;
    if (v === 'parcel') rows = i % 2 === 0 ? [0.5, 0.3, 0.3, 0.3, 0.42] : [0.3, 0.42, 0.42, 0.3, 0.38];
    else if (fridge) rows = [0.52, 0.52, 0.52, 0.52];
    else if (v === 'golfBags') rows = [1.45, 0.36, 0.36];
    else rows = [0.72, 0.72, 0.72];
    const sum = rows.reduce((a, b) => a + b, 0);
    let y = y0;
    rows.forEach((r, j) => {
      const h = (r / sum) * (H - y0);
      if (fridge) {
        // glass door in a steel frame, cool light inside
        door(cx, y, y + h, 'glassTinted');
        P.add('steel', box(cw - gap, 0.02, t + 0.004), [cx, y + 0.012, zf]);
        P.add('ledNeutral', box(0.006, h - 0.08, 0.006), [cx - cw / 2 + 0.03, y + h / 2, zf + 0.04]);
        P.add('steel', box(0.008, 0.16, 0.014), [cx + cw / 2 - 0.035, y + h / 2, zf - t / 2 - 0.007]);
      } else if (v === 'parcel') {
        door(cx, y, y + h, 'lacquerDark', GRAPHITE);
        P.add('ledNeutral', box(0.012, 0.012, 0.003), [cx + cw / 2 - 0.035, y + h - 0.035, zf - t / 2 - 0.0015]);
      } else {
        door(cx, y, y + h, 'joinery');
        P.add('brass', box(0.008, Math.min(0.14, h * 0.3), 0.012), [cx + (i % 2 === 0 ? 1 : -1) * (cw / 2 - 0.035), y + h / 2, zf - t / 2 - 0.006]);
        P.add('brass', box(0.05, 0.022, 0.002), [cx, y + h - 0.06, zf - t / 2 - 0.001]);
      }
      y += h;
    });
  }
  if (fridge || v === 'parcel') for (let i = 0; i < Math.ceil(w / 1.8); i++) declareLight(g, { position: [-w / 2 + (w * (i + 0.5)) / Math.ceil(w / 1.8), 1.3, -zb - 0.25], intensity: 0.3, distance: 3, color: fridge ? 0xdfeaff : 0xffe2c4, name: 'lockers' });
  P.into(g);
}

// ───────────────────────────────────────── fitness ─────────────────────────────────────────

// Tilted console with a lit display, facing the user (+Z), centred at (0, y, z).
function console3(P, y, z, cw = 0.5, ch = 0.3) {
  const a = -0.5;
  P.add('lacquerDark', roundedBox(cw, ch, 0.04, 0.012), [0, y, z], [a, 0, 0], GRAPHITE);
  P.add('lacquerDark', box(cw - 0.06, ch - 0.07, 0.002), [0, y + 0.021 * Math.sin(-a), z + 0.0215 * Math.cos(a)], [a, 0, 0], UI_GLOW);
}

function treadmill(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const zf = -d / 2, zr = d / 2, deckY = 0.17;
  // running deck: side rails, belt, rear roller, motor hood at the console end
  for (const s of [-1, 1]) P.add('blackMetal', roundedBox(0.075, 0.11, d - 0.34, 0.02, { quality: q }), [s * (w / 2 - 0.0775), deckY - 0.02, zf + 0.34 + (d - 0.34) / 2 - 0.02]);
  P.add('rubber', box(w - 0.3, 0.02, d - 0.5), [0, deckY, zf + 0.42 + (d - 0.5) / 2]);
  P.add('blackMetal', rod([-w / 2 + 0.12, deckY - 0.02, zr - 0.06], [w / 2 - 0.12, deckY - 0.02, zr - 0.06], 0.035));
  P.add('lacquerDark', roundedBox(w - 0.06, 0.24, 0.46, 0.07, { quality: q }), [0, 0.14, zf + 0.25], null, GRAPHITE);
  for (const s of [-1, 1]) P.add('blackMetal', box(0.09, 0.03, 0.14), [s * (w / 2 - 0.09), 0.015, zr - 0.2]);
  // uprights, console, handrails
  const top = clamp(p.h, 1.3, 1.6) - 0.16;
  for (const s of [-1, 1]) {
    P.add('blackMetal', rod([s * (w / 2 - 0.11), 0.22, zf + 0.3], [s * (w / 2 - 0.13), top, zf + 0.46], 0.03, 0.026, { square: true }));
    P.add('blackMetal', tube([[s * (w / 2 - 0.13), top - 0.14, zf + 0.44], [s * (w / 2 - 0.1), top - 0.2, zf + 0.75], [s * (w / 2 - 0.1), top - 0.24, zf + 1.02], [s * (w / 2 - 0.1), top - 0.4, zf + 1.1]], 0.019, { quality: q, step: 0.06 }));
  }
  P.add('blackMetal', rod([-w / 2 + 0.13, top - 0.02, zf + 0.46], [w / 2 - 0.13, top - 0.02, zf + 0.46], 0.022));
  console3(P, top + 0.08, zf + 0.44, w - 0.34, 0.3);
  P.into(g);
}

function elliptical(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const zf = -d / 2, zr = d / 2;
  P.add('blackMetal', roundedBox(0.13, 0.09, d - 0.3, 0.02, { quality: q }), [0, 0.085, 0.02]);
  for (const z of [zf + 0.12, zr - 0.1]) P.add('blackMetal', roundedBox(w - 0.1, 0.05, 0.09, 0.02, { quality: q }), [0, 0.03, z]);
  // flywheel housing at the console end
  const R = 0.31, hz = zf + 0.46, hy = 0.4;
  P.add('lacquerDark', lathe([[0, -0.1], [R - 0.04, -0.1], [R, -0.06], [R, 0.06], [R - 0.04, 0.1], [0, 0.1]], { quality: q }), [0, hy, hz], [0, 0, HALF_PI], GRAPHITE);
  // pedals on their rails, moving handles
  for (const s of [-1, 1]) {
    const up = s > 0 ? 0.07 : -0.05, px = s * 0.17, pz = 0.22 + s * 0.1;
    P.add('blackMetal', rod([px, 0.13, zr - 0.2], [px, hy - 0.12 + up, hz + 0.16], 0.02, 0.02, { square: true }));
    P.add('blackMetal', roundedBox(0.15, 0.03, 0.4, 0.012, { quality: q }), [px, 0.27 + up, pz], [0.08 * s, 0, 0]);
    P.add('rubber', box(0.13, 0.006, 0.36), [px, 0.288 + up, pz], [0.08 * s, 0, 0]);
    const hx = s * (w / 2 - 0.1);
    P.add('blackMetal', tube([[px, 0.3 + up, pz - 0.18], [hx, 0.75, hz + 0.24 + s * 0.05], [hx, 1.25, hz + 0.2 + s * 0.06], [hx * 0.82, clamp(p.h, 1.5, 1.75) - 0.05, hz + 0.28 + s * 0.06]], 0.017, { quality: q, step: 0.07 }));
  }
  // mast and console
  P.add('blackMetal', rod([0, hy + 0.2, hz - 0.04], [0, 1.36, hz + 0.1], 0.04, 0.032, { square: true }));
  for (const s of [-1, 1]) P.add('blackMetal', tube([[0, 1.3, hz + 0.1], [s * 0.16, 1.32, hz + 0.16], [s * 0.2, 1.3, hz + 0.3]], 0.016, { quality: q, step: 0.05 }));
  console3(P, 1.46, hz + 0.1, 0.34, 0.26);
  P.into(g);
}

function bike(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const zf = -d / 2, zr = d / 2;
  for (const z of [zf + 0.08, zr - 0.08]) P.add('blackMetal', roundedBox(w - 0.08, 0.05, 0.08, 0.02, { quality: q }), [0, 0.03, z]);
  // flywheel at the front, frame, seat post and saddle, handlebar post
  const R = 0.23, fz = zf + 0.3, fy = 0.3;
  P.add('lacquerDark', lathe([[0, -0.05], [R - 0.03, -0.05], [R, -0.03], [R, 0.03], [R - 0.03, 0.05], [0, 0.05]], { quality: q }), [0, fy, fz], [0, 0, HALF_PI], GRAPHITE);
  P.add('chrome', lathe([[R - 0.012, -0.052], [R + 0.002, -0.052], [R + 0.002, 0.052], [R - 0.012, 0.052]], { quality: q }), [0, fy, fz], [0, 0, HALF_PI]);
  const bb = [0, 0.3, 0.1]; // bottom bracket
  P.add('blackMetal', rod([0, 0.05, zr - 0.08], bb, 0.03, 0.03, { square: true }));
  P.add('blackMetal', rod(bb, [0, fy + 0.1, fz + 0.1], 0.03, 0.03, { square: true }));
  P.add('blackMetal', rod([0, 0.05, zf + 0.08], [0, fy - 0.1, fz], 0.025, 0.025, { square: true }));
  const sy = clamp(p.h - 0.35, 0.86, 1.0);
  P.add('blackMetal', rod(bb, [0, sy - 0.03, 0.3], 0.024, 0.02, { square: true }));
  P.add('leatherDark', roundedBox(0.16, 0.05, 0.27, 0.022, { quality: q }), [0, sy, 0.3]);
  const hy = clamp(p.h - 0.22, 1.0, 1.15), hz = fz - 0.02;
  P.add('blackMetal', rod([0, fy + 0.1, fz + 0.1], [0, hy, hz], 0.024, 0.02, { square: true }));
  P.add('blackMetal', tube([[-0.21, hy + 0.04, hz - 0.12], [-0.2, hy, hz - 0.02], [0, hy, hz], [0.2, hy, hz - 0.02], [0.21, hy + 0.04, hz - 0.12]], 0.014, { quality: q, step: 0.05 }));
  console3(P, hy + 0.12, hz - 0.03, 0.2, 0.16);
  // cranks and pedals
  for (const s of [-1, 1]) {
    P.add('steel', rod([s * 0.06, 0.3, 0.1], [s * 0.075, 0.3 - s * 0.14, 0.1 + s * 0.08], 0.012, 0.012, { square: true }));
    P.add('blackMetal', roundedBox(0.09, 0.022, 0.07, 0.008), [s * 0.125, 0.3 - s * 0.14, 0.1 + s * 0.08]);
  }
  P.into(g);
}

function bench(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  if (p.variant === 'gym') {
    // adjustable training bench: front = foot end (−Z), backrest rising towards +Z
    const zf = -d / 2, zr = d / 2, a = 0.42;
    P.add('blackMetal', rod([0, 0.2, zf + 0.12], [0, 0.2, zr - 0.1], 0.03, 0.03, { square: true }));
    for (const [z, hw] of [[zf + 0.1, w / 2 - 0.05], [zr - 0.08, w / 2 - 0.02]]) {
      P.add('blackMetal', roundedBox(2 * hw, 0.045, 0.06, 0.016, { quality: q }), [0, 0.025, z]);
      P.add('blackMetal', rod([0, 0.04, z], [0, 0.2, z + (z < 0 ? 0.04 : -0.04)], 0.026, 0.026, { square: true }));
    }
    const pw = Math.min(0.3, w - 0.14), seatL = 0.34, backL = d - seatL - 0.26;
    const sz = zf + 0.16 + seatL / 2;
    P.add('blackMetal', rod([0, 0.22, sz], [0, 0.4, sz], 0.024, 0.024, { square: true }));
    P.add('leatherDark', roundedBox(pw, 0.07, seatL, 0.022, { quality: q }), [0, 0.44, sz], [0.08, 0, 0]);
    const bz0 = sz + seatL / 2 + 0.03;
    P.add('leatherDark', roundedBox(pw - 0.02, 0.07, backL, 0.022, { quality: q }), [0, 0.45 + (backL / 2) * Math.sin(a), bz0 + (backL / 2) * Math.cos(a)], [-a, 0, 0]);
    P.add('blackMetal', rod([0, 0.21, bz0 + backL * 0.75], [0, 0.42 + backL * 0.55 * Math.sin(a), bz0 + backL * 0.55 * Math.cos(a)], 0.02, 0.02, { square: true }));
    P.into(g);
    return;
  }
  // upholstered bench on a timber plinth frame
  const H = clamp(p.h, 0.4, 0.5), pad = 0.085;
  P.add('chair', cushion(w - 0.012, pad, d - 0.012, { r: 0.03, pinch: 0.22, bulge: 0.04, quality: q }), [0, H - pad / 2 + 0.006, 0]);
  P.add('joinery', slab(w - 0.03, 0.035, d - 0.03, { r: 0.006, grain: w >= d ? 'x' : 'z', quality: q }), [0, H - pad - 0.012, 0]);
  const long = w >= d, L = long ? w : d, S = long ? d : w;
  for (const s of [-1, 1]) {
    const c = s * (L / 2 - Math.min(0.22, L * 0.16));
    P.add('joinery', slab(long ? 0.045 : S - 0.08, H - pad - 0.03, long ? S - 0.08 : 0.045, { r: 0.006, quality: q }), [long ? c : 0, (H - pad - 0.03) / 2, long ? 0 : c]);
  }
  if (L > 1.3) P.add('joinery', slab(long ? L * 0.68 : 0.04, 0.05, long ? 0.04 : L * 0.68, { r: 0.004, quality: q }), [0, 0.14, 0]);
  P.into(g);
}

function dumbbell(P, x, y, z, r, len) {
  const hw = Math.min(0.09, r * 1.2);
  P.add('chrome', rod([x, y, z - len / 2], [x, y, z + len / 2], 0.014, 0.014, { radial: 8 }));
  for (const s of [-1, 1]) P.add('rubber', lathe([[0, -hw / 2], [r - 0.006, -hw / 2], [r, -hw / 2 + 0.006], [r, hw / 2 - 0.006], [r - 0.006, hw / 2], [0, hw / 2]], { segments: 6 }), [x, y, z + s * (len / 2 - hw / 2)], [HALF_PI, 0, 0]);
}

function weights(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.7, 1.0);
  const P = parts(mood);
  const fr = 0.022;
  if (p.variant === 'kettlebells') {
    // two low shelves of kettlebells in ascending sizes
    for (const s of [-1, 1]) P.add('blackMetal', wire([[s * (w / 2 - fr), 0, -d / 2 + fr], [s * (w / 2 - fr), H * 0.62, -d / 2 + fr], [s * (w / 2 - fr), H * 0.62, d / 2 - fr], [s * (w / 2 - fr), 0, d / 2 - fr]], fr, { square: true }));
    [0.16, H * 0.62 - 0.02].forEach((y, tier) => {
      P.add('blackMetal', slab(w - 2 * fr, 0.02, d - 0.04, { r: 0.004 }), [0, y, 0]);
      const n = Math.max(3, Math.floor((w - 0.16) / 0.26));
      for (let i = 0; i < n; i++) {
        const r = 0.075 + ((tier === 0 ? i + n : i) / (2 * n)) * 0.05, x = -w / 2 + 0.14 + ((w - 0.28) * i) / (n - 1);
        P.add('rubber', sphere(r, { quality: q, squash: 0.92 }), [x, y + 0.01 + r * 0.9, 0]);
        P.add('rubber', tube([[x - r * 0.62, y + r * 1.5, 0], [x - r * 0.66, y + r * 2.25, 0], [x, y + r * 2.5, 0], [x + r * 0.66, y + r * 2.25, 0], [x + r * 0.62, y + r * 1.5, 0]], r * 0.17, { quality: q, step: 0.03 }));
        P.add('linen', lathe([[r * 0.93, -0.012], [r * 1.005, -0.012], [r * 1.005, 0.012], [r * 0.93, 0.012]], { segments: 14 }), [x, y + 0.01 + r * 0.9, 0], null, { matOpts: { color: [0xb5673f, 0xcfc6b4, 0x51605a][(i + tier) % 3], key: 'kb' + ((i + tier) % 3) } });
      }
    });
    P.into(g);
    return;
  }
  // dumbbell rack: A-frames and slanted trays
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - fr);
    P.add('blackMetal', rod([x, 0.02, -d / 2 + 0.05], [x, H - 0.01, d / 2 - 0.1], fr, fr, { square: true }));
    P.add('blackMetal', rod([x, 0.02, d / 2 - 0.04], [x, H - 0.01, d / 2 - 0.1], fr, fr, { square: true }));
    P.add('blackMetal', roundedBox(0.06, 0.03, d - 0.004, 0.01), [x - s * 0.008, 0.015, 0]);
  }
  const tiers = H > 0.8 ? 3 : 2;
  for (let t = 0; t < tiers; t++) {
    const y = 0.24 + (t * (H - 0.3)) / Math.max(1, tiers - 1), z = -0.02 + (t * (d * 0.3)) / Math.max(1, tiers - 1) - d * 0.12, tilt = 0.28;
    for (const dz of [-0.1, 0.1]) P.add('blackMetal', rod([-w / 2 + fr, y - dz * Math.sin(tilt) * 0.6, z + dz], [w / 2 - fr, y - dz * Math.sin(tilt) * 0.6, z + dz], 0.016, 0.016, { square: true }));
    const n = Math.max(2, Math.floor((w - 0.16) / (0.21 - t * 0.02)));
    for (let i = 0; i < n; i++) {
      const r = 0.085 - t * 0.014 - (i / n) * 0.02;
      dumbbell(P, -w / 2 + 0.13 + ((w - 0.26) * i) / (n - 1), y + r + 0.012, z, r, 0.32 - t * 0.03);
    }
  }
  P.into(g);
}

const MAT_TINTS = [0x74826c, 0xa9623f, 0x3a3d40, 0xcabfa8, 0x586a70];

function mat(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  if (p.variant === 'rubber' || w > 1.2) {
    // rubber training floor
    P.add('rubber', extrude(rrShape(w, d, 0.012), 0.012, { bevel: 0.003, quality: q, curveSegments: 2 }), null, null, { cast: false });
  } else {
    const tint = rnd.pick(MAT_TINTS);
    P.add('rubber', extrude(rrShape(w, d, 0.025), 0.006, { bevel: 0.002, quality: q, curveSegments: 4 }), null, null, { cast: false, matOpts: { color: tint, roughness: 0.85, key: 'yoga' + tint } });
    if (rnd.chance(0.45)) P.add('linen', roundedBox(0.23, 0.1, 0.15, 0.012, { quality: q }), [rnd.sign() * (w / 2 - 0.16), 0.056, -d / 2 + 0.2], [0, rnd.range(-0.3, 0.3), 0], { matOpts: { color: 0xb89466, key: 'corkBlock' } });
  }
  P.into(g);
}

// ───────────────────────────────────────── coworking ─────────────────────────────────────────

function coworkDesk(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.72, 0.76);
  const P = parts(mood);
  const topT = 0.026, fr = 0.014;
  P.add('joinery', extrude(rrShape(w, d, 0.03), topT, { bevel: 0.004, quality: q, grain: 'x' }), [0, H - topT, 0]);
  const zi = d / 2 - 0.07;
  for (const sx of [-1, 1]) P.add('tableBase', wire([[sx * (w / 2 - 0.09), H - topT, -zi], [sx * (w / 2 - 0.09), fr, -zi], [sx * (w / 2 - 0.09), fr, zi], [sx * (w / 2 - 0.09), H - topT, zi]], fr, { square: true }));
  P.add('tableBase', box(w - 0.3, 0.05, 0.12), [0, H - topT - 0.06, d / 2 - 0.14]);
  // felt privacy screen along the back edge
  P.add('linen', roundedBox(w - 0.12, 0.34, 0.022, 0.008, { quality: q }), [0, H + 0.19, d / 2 - 0.02], null, { matOpts: { color: mood === 'scuro' ? 0x3c4442 : 0x7b8676, key: 'feltScreen' + mood } });
  for (const s of [-1, 1]) P.add('blackMetal', box(0.03, 0.05, 0.035), [s * (w / 2 - 0.25), H + 0.012, d / 2 - 0.02]);
  // work tools
  if (rnd.chance(0.55)) {
    monitor(P, rnd.range(-0.12, 0.12), H, d / 2 - 0.19, 0.56, Math.PI);
    P.add('blackMetal', slab(0.36, 0.008, 0.12, { r: 0.003 }), [0, H + 0.004, -0.05]);
  } else laptop(P, rnd.range(-0.15, 0.15), H, -0.02, Math.PI);
  if (rnd.chance(0.7)) mug(P, w * 0.33, H, -0.08, rnd.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC);
  if (rnd.chance(0.6)) P.addObject(books({ len: 0.22, d: 0.16, stack: rnd.int(1, 2), seed: p.seed, mood }), [-w * 0.34, H, 0.02], [0, rnd.range(-0.3, 0.3), 0]);
  g.userData.topY = H;
  P.into(g);
}

function meetingTable(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.72, 0.76);
  const P = parts(mood);
  const topT = 0.035;
  P.add('tableTop', extrude(rrShape(w, d, Math.min(d * 0.32, 0.36)), topT, { bevel: 0.009, quality: q, grain: 'x' }), [0, H - topT, 0]);
  for (const s of [-1, 1]) {
    P.add('fluted', roundedBox(0.52, H - topT - 0.02, d * 0.52, 0.03, { quality: q }), [s * w * 0.27, 0.02 + (H - topT - 0.02) / 2, 0]);
    P.add('blackMetal', box(0.46, 0.02, d * 0.46), [s * w * 0.27, 0.01, 0]);
  }
  P.add('lacquerDark', slab(0.46, 0.004, 0.13, { r: 0.002 }), [0, H + 0.002, 0], null, GRAPHITE);
  laptop(P, -w * 0.24, H, -d * 0.2, Math.PI);
  P.addObject(books({ len: 0.24, d: 0.17, stack: 1, seed: p.seed, mood }), [w * 0.2, H, d * 0.18], [0, rnd.range(-0.3, 0.3), 0]);
  P.addObject(vase({ h: 0.2, r: 0.06, style: 'sphere', matOpts: DARK_CERAMIC, mood, quality: q }), [w * 0.36, H, -0.05]);
  g.userData.topY = H;
  P.into(g);
}

function officeChair(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.85, 1.05);
  const P = parts(mood);
  const R = Math.min(w, d) / 2 - 0.03, seatY = 0.47;
  // five-star base on casters, gas lift
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    P.add('blackMetal', rod([0, 0.1, 0], [Math.sin(a) * R, 0.06, Math.cos(a) * R], 0.02, 0.013, { quality: q }));
    P.add('blackMetal', sphere(0.027, { quality: 0 }), [Math.sin(a) * R, 0.027, Math.cos(a) * R]);
  }
  P.add('chrome', rod([0, 0.09, 0], [0, seatY - 0.08, 0], 0.022, 0.016, { quality: q }));
  P.add('blackMetal', roundedBox(0.2, 0.04, 0.22, 0.012), [0, seatY - 0.07, 0.01]);
  // seat, curved back on a spine, T-arms
  const sw = Math.min(0.48, w - 0.1);
  const bh = H - seatY - 0.1, lean = 0.14, c = 0.6;
  const bz = Math.min(sw / 2 + 0.02, d / 2 - bh * Math.sin(lean) - 0.03), sz = bz - sw / 2 - 0.01;
  P.add('chair', cushion(sw, 0.075, sw - 0.02, { r: 0.03, pinch: 0.25, bulge: 0.06, quality: q }), [0, seatY - 0.02, sz]);
  P.add('chair', roundedBox(sw - 0.04, bh, 0.035, 0.016, { quality: q, segments: seg(q, 1, 2, 3), deform: (v) => { v.z -= c * v.x * v.x; } }), [0, seatY + 0.1 + (bh / 2) * Math.cos(lean), bz + (bh / 2) * Math.sin(lean)], [lean, 0, 0]);
  P.add('blackMetal', tube([[0, seatY - 0.07, 0.08], [0, seatY - 0.06, bz + 0.03], [0, seatY + 0.14, bz + 0.07], [0, seatY + 0.1 + bh * 0.5, bz + 0.035 + bh * 0.5 * Math.sin(lean)]], 0.014, { quality: q, step: 0.05 }));
  for (const s of [-1, 1]) {
    P.add('blackMetal', tube([[s * 0.1, seatY - 0.07, 0.02], [s * (sw / 2 + 0.02), seatY - 0.05, 0.02], [s * (sw / 2 + 0.03), seatY + 0.17, 0.02]], 0.011, { quality: q, step: 0.05 }));
    P.add('blackMetal', roundedBox(0.05, 0.022, 0.22, 0.009), [s * (sw / 2 + 0.03), seatY + 0.18, 0]);
  }
  P.into(g);
}

// ───────────────────────────────────────── relax ─────────────────────────────────────────

function daybed(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  const baseY = 0.1, baseT = 0.12, zr = d / 2;
  P.add('lacquerDark', box(w - 0.16, baseY, d - 0.2), [0, baseY / 2, 0], null, SHADOW);
  P.add('joinery', roundedBox(w, baseT, d, 0.018, { quality: q, grain: 'z' }), [0, baseY + baseT / 2, 0]);
  const top = baseY + baseT, pt = 0.13, pw = w - 0.07;
  // mattress pad, an inclined head wedge, bolster, folded blanket at the foot
  const wedgeL = 0.62, flatL = d - 0.06 - wedgeL;
  P.add('sofa', cushion(pw, pt, flatL, { r: 0.04, pinch: 0.2, bulge: 0.04, quality: q }), [0, top + pt * 0.42, -zr + 0.03 + flatL / 2]);
  const a = 0.42;
  P.add('sofa', cushion(pw, pt, wedgeL, { r: 0.04, pinch: 0.2, bulge: 0.04, quality: q }), [0, top + pt * 0.42 + (wedgeL / 2) * Math.sin(a) - 0.01, zr - 0.04 - (wedgeL / 2) * Math.cos(a)], [-a, 0, 0]);
  P.add('joinery', slab(pw, 0.02, wedgeL, { r: 0.004, grain: 'z', quality: q }), [0, top + (wedgeL / 2) * Math.sin(a) - 0.035, zr - 0.035 - (wedgeL / 2) * Math.cos(a) + 0.03], [-a, 0, 0]);
  P.add('accent', rod([-pw / 2 + 0.1, top + pt + wedgeL * Math.sin(a) * 0.72, zr - 0.2], [pw / 2 - 0.1, top + pt + wedgeL * Math.sin(a) * 0.72, zr - 0.2], 0.075, 0.075, { radial: 12 }));
  P.add('cushionAlt', roundedBox(pw * 0.8, 0.06, 0.34, 0.02, { quality: q }), [rnd.range(-0.03, 0.03), top + pt * 0.9 + 0.025, -zr + 0.28], [0, rnd.range(-0.06, 0.06), 0]);
  P.add('linen', rod([-0.16, top + pt * 0.9 + 0.11, -zr + 0.28], [0.16, top + pt * 0.9 + 0.11, -zr + 0.28], 0.05, 0.05, { radial: 10 }), null, null, TOWEL);
  P.into(g);
}

function bar(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.95, 1.15);
  const P = parts(mood);
  const zb = d / 2, topT = 0.04, over = Math.min(0.22, d * 0.32), y0 = 0.1;
  // fluted front set back under the stone top, brass foot rail
  const zFace = -zb + over;
  P.add('fluted', box(w - 0.04, H - topT - y0, 0.03), [0, y0 + (H - topT - y0) / 2, zFace + 0.015]);
  P.add('joinery', box(w - 0.04, H - topT - y0, zb - zFace - 0.03), [0, y0 + (H - topT - y0) / 2, (zFace + 0.03 + zb) / 2]);
  P.add('lacquerDark', box(w - 0.1, y0, zb - zFace - 0.06), [0, y0 / 2, (zFace + 0.06 + zb) / 2], null, SHADOW);
  P.add('counter', slab(w, topT, d, { r: 0.005, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
  P.add('brass', rod([-w / 2 + 0.1, 0.2, zFace - 0.1], [w / 2 - 0.1, 0.2, zFace - 0.1], 0.013));
  for (let i = 0; i <= Math.round(w / 1.1); i++) {
    const x = -w / 2 + 0.14 + ((w - 0.28) * i) / Math.max(1, Math.round(w / 1.1));
    P.add('brass', rod([x, 0.2, zFace - 0.1], [x, 0.2, zFace + 0.01], 0.008));
  }
  P.add('led', box(w - 0.2, 0.005, 0.008), [0, H - topT - 0.003, zFace - 0.04]);
  declareLight(g, { position: [0, H - 0.3, zFace - 0.25], intensity: 0.3, distance: 3, name: 'bar' });
  // two lit wall shelves above the back of the counter
  const sd = 0.2, sw = w - 0.3;
  for (const y of [H + 0.42, H + 0.78]) {
    if (y > p.height - 0.35) continue;
    P.add('joinery', slab(sw, 0.03, sd, { r: 0.004, grain: 'x', quality: q }), [0, y, zb - sd / 2]);
    P.add('led', box(sw - 0.06, 0.004, 0.006), [0, y - 0.017, zb - 0.03]);
    const n = Math.max(3, Math.round(sw / 0.24));
    for (let i = 0; i < n; i++) {
      const x = -sw / 2 + 0.1 + ((sw - 0.2) * i) / (n - 1);
      if (p.variant === 'tisaneria') {
        // glass jars of herbs with timber lids
        const tint = rnd.pick([0x5c6b3a, 0x7a5a32, 0x8a7a4a, 0x3f4a2c, 0xa4884f]);
        P.add('glass', lathe([[0, 0], [0.05, 0], [0.05, 0.15], [0.046, 0.15], [0.046, 0.006], [0, 0.006]], { segments: 12 }), [x, y + 0.015, zb - sd / 2]);
        P.add('linen', lathe([[0, 0], [0.043, 0], [0.043, rnd.range(0.07, 0.12)], [0, rnd.range(0.07, 0.12)]], { segments: 10, creases: [1, 2] }), [x, y + 0.022, zb - sd / 2], null, { matOpts: { color: tint, key: 'herb' + tint } });
        P.add('oakVeneer', lathe([[0, 0], [0.053, 0], [0.053, 0.018], [0, 0.018]], { segments: 12, creases: [1, 2] }), [x, y + 0.165, zb - sd / 2]);
      } else {
        const tint = rnd.pick([0x2f3b2c, 0x5a3a22, 0x1d1d1f, 0x6b4a2a]);
        P.addObject(vase({ h: rnd.range(0.24, 0.31), r: 0.036, style: 'bottle', material: 'glassTinted', matOpts: { color: tint, key: `bottle${tint}` }, mood, quality: q }), [x, y + 0.015, zb - sd / 2]);
      }
    }
    declareLight(g, { position: [0, y - 0.15, zb - 0.3], intensity: 0.3, distance: 2.8, name: 'barShelf' });
  }
  // on the counter
  const cz = zb - 0.22;
  if (p.variant === 'caffe') {
    // espresso machine, grinder, cups
    const mx = -w * 0.2;
    P.add('steel', roundedBox(0.56, 0.36, 0.4, 0.02, { quality: q }), [mx, H + 0.05 + 0.18, cz]);
    for (const s of [-1, 1]) P.add('blackMetal', box(0.04, 0.05, 0.3), [mx + s * 0.22, H + 0.025, cz]);
    P.add('lacquerDark', box(0.5, 0.1, 0.004), [mx, H + 0.33, cz - 0.202], null, GRAPHITE);
    for (const s of [-1, 1]) {
      P.add('chrome', lathe([[0, 0], [0.032, 0], [0.032, 0.05], [0, 0.05]], { segments: 12, creases: [1, 2] }), [mx + s * 0.13, H + 0.2, cz - 0.24]);
      P.add('blackMetal', rod([mx + s * 0.13, H + 0.215, cz - 0.26], [mx + s * 0.13 + s * 0.02, H + 0.2, cz - 0.38], 0.008));
    }
    for (let i = 0; i < 5; i++) mug(P, mx - 0.2 + i * 0.1, H + 0.41, cz + 0.02, SAND_CERAMIC);
    const gx = mx + 0.5;
    P.add('lacquerDark', roundedBox(0.16, 0.3, 0.22, 0.02, { quality: q }), [gx, H + 0.15, cz], null, GRAPHITE);
    P.add('glassTinted', lathe([[0, 0], [0.04, 0], [0.085, 0.16], [0.08, 0.16], [0.036, 0.006], [0, 0.006]], { segments: 12 }), [gx, H + 0.3, cz]);
  } else {
    // kettle on a tray, cups, a bowl of lemons
    const kx = -w * 0.22;
    P.add('oakVeneer', slab(0.5, 0.016, 0.3, { r: 0.006, grain: 'x', quality: q }), [kx, H + 0.008, cz - 0.02]);
    P.add('steel', lathe([[0, 0], [0.085, 0], [0.095, 0.03], [0.085, 0.16], [0.05, 0.2], [0.03, 0.21], [0, 0.21]], { quality: q }), [kx - 0.1, H + 0.016, cz - 0.02]);
    P.add('blackMetal', tube([[kx - 0.1 - 0.07, H + 0.2, cz - 0.02], [kx - 0.1, H + 0.3, cz - 0.02], [kx - 0.1 + 0.07, H + 0.2, cz - 0.02]], 0.007, { quality: q, step: 0.04 }));
    for (let i = 0; i < 3; i++) mug(P, kx + 0.08 + i * 0.085, H + 0.016, cz - 0.06 + (i % 2) * 0.09, i === 1 ? DARK_CERAMIC : SAND_CERAMIC);
    P.addObject(bowl({ r: 0.13, h: 0.07, matOpts: DARK_CERAMIC, mood, quality: q }), [w * 0.24, H, cz - 0.04]);
    for (let i = 0; i < 4; i++) P.add('ceramic', sphere(0.033, { quality: 0, squash: 0.9 }), [w * 0.24 + rnd.range(-0.06, 0.06), H + 0.06 + (i === 3 ? 0.04 : 0), cz - 0.04 + rnd.range(-0.05, 0.05)], null, { matOpts: { color: 0xd9b23c, roughness: 0.6, key: 'lemon' } });
  }
  g.userData.topY = H;
  P.into(g);
}

export const BUILDERS = { reception, lockerWall, treadmill, elliptical, bike, bench, weights, mat, coworkDesk, meetingTable, officeChair, daybed, bar };
