// Bathroom family: bath, shower, wc, bidet, vanity, washer, towelRail.
// Wall-hung ceramics, a walk-in shower behind frameless glass with a rain head, a floating vanity
// with vessel basins on a stone top, brushed fittings (bronze in Chiaro, black in Scuro).
// Builder contract: see ../furniture.js (front = −Z, the wall is at the back, z = +d/2).
import * as THREE from 'three';
import { box, extrude, lathe, parts, rod, roundedBox, rrShape, seg, slab, tube } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const BLACK_GLASS = { matOpts: { color: 0x060709, roughness: 0.16, key: 'screenBlack' } };
const SHADOW = { cast: false, matOpts: { color: 0x141312, roughness: 0.9, key: 'shadowGap' } };
const TOWEL = { matOpts: { color: 0xf1ede4, key: 'towelWhite' } };
const TOWEL_SAND = { matOpts: { color: 0xcfc6b4, key: 'towelSand' } };

// Plan outline of a wall-hung pan: straight at the wall (+Z), a full round at the front (−Z).
function panShape(w, d, inset = 0) {
  const hw = w / 2 - inset, zb = d / 2 - inset, zf = -d / 2 + inset;
  const s = new THREE.Shape();
  s.moveTo(-hw, zb);
  s.lineTo(hw, zb);
  s.lineTo(hw, zf + hw);
  s.absarc(0, zf + hw, hw, 0, Math.PI, true);
  s.lineTo(-hw, zb);
  return s;
}

// Deck / wall mixer in the fitting metal: body + arched spout towards −Z + lever.
function mixer(P, x, y, z, { h = 0.2, reach = 0.14, quality: q } = {}) {
  P.add('metal', lathe([[0, 0], [0.022, 0], [0.022, 0.012], [0.014, 0.02], [0.013, h * 0.5], [0, h * 0.5]], { segments: 12, creases: [1, 2] }), [x, y, z]);
  P.add('metal', tube([[x, y + h * 0.4, z], [x, y + h * 0.92, z], [x, y + h, z - reach * 0.4], [x, y + h * 0.9, z - reach]], 0.0095, { quality: q, step: 0.025 }));
  P.add('metal', rod([x + 0.014, y + h * 0.42, z], [x + 0.06, y + h * 0.5, z], 0.005));
}

function bath(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.5, 0.62);
  const P = parts(mood);
  const rim = 0.05, r = Math.min(0.09, d * 0.2);
  const shell = rrShape(w, d, r);
  shell.holes.push(new THREE.Path(rrShape(w - 2 * rim, d - 2 * rim, Math.max(0.02, r - rim * 0.4)).getPoints(seg(q, 3, 5, 8))));
  P.add('ceramic', extrude(shell, H - 0.03, { bevel: 0.012, quality: q, curveSegments: seg(q, 4, 6, 10) }), [0, 0.03, 0]);
  P.add('ceramic', box(w - 2 * rim + 0.01, 0.02, d - 2 * rim + 0.01), [0, 0.17, 0]);
  P.add('lacquerDark', box(w - 0.1, 0.03, d - 0.1), [0, 0.015, 0], null, SHADOW);
  // drain, deck mixer on the wall-side rim, a folded towel on the rim
  P.add('chrome', lathe([[0, 0], [0.028, 0], [0.028, 0.004], [0, 0.004]], { segments: 14, creases: [1, 2] }), [w * 0.3, 0.18, 0]);
  mixer(P, -w * 0.18, H, d / 2 - rim / 2, { h: 0.2, reach: 0.15, quality: q });
  for (const s of [-1, 1]) P.add('metal', lathe([[0, 0], [0.016, 0], [0.016, 0.035], [0, 0.035]], { segments: 10, creases: [1, 2] }), [-w * 0.18 + s * 0.09, H, d / 2 - rim / 2]);
  P.add('linen', roundedBox(0.26, 0.045, d * 0.42, 0.016, { quality: q }), [w / 2 - 0.2, H + 0.022, -d / 2 + d * 0.21 + 0.004], null, TOWEL);
  P.into(g);
}

function shower(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 1.95, Math.min(2.2, p.height - 0.2));
  const P = parts(mood);
  const zb = d / 2, zf = -d / 2 + 0.042, gt = 0.008;
  // flush stone tray with a linear drain
  P.add('ceramic', extrude(rrShape(w - 0.004, d - 0.004, 0.008), 0.028, { bevel: 0.004, quality: q }), [0, 0, 0], null, { matOpts: { color: 0xe6e2da, roughness: 0.6, key: 'trayMatt' } });
  P.add('steel', box(Math.min(0.7, w - 0.24), 0.003, 0.05), [0, 0.0295, zb - 0.1]);
  // frameless glass: a fixed panel and a hinged door
  const fx = w * 0.58, y0 = 0.03, gh = H - y0;
  const panes = [[-w / 2 + fx / 2, fx - 0.004], [-w / 2 + fx + (w - fx) / 2, w - fx - 0.008]];
  for (const [px, pw] of panes) {
    P.add('showerGlass', box(pw, gh, gt), [px, y0 + gh / 2, zf]);
    // polished edges: what makes frameless glass readable
    P.add('glassEdge', box(pw, 0.007, gt + 0.003), [px, y0 + gh - 0.0035, zf], null, { cast: false });
    for (const s of [-1, 1]) P.add('glassEdge', box(0.007, gh, gt + 0.003), [px + s * (pw / 2 - 0.0035), y0 + gh / 2, zf], null, { cast: false });
  }
  P.add('metal', box(fx, 0.018, 0.022), [-w / 2 + fx / 2, y0 + 0.004, zf]);
  for (const y of [y0 + 0.3, H - 0.3]) P.add('metal', box(0.05, 0.05, 0.02), [-w / 2 + fx, y, zf]);
  P.add('metal', rod([w / 2 - 0.07, 0.95, zf - 0.03], [w / 2 - 0.07, 1.25, zf - 0.03], 0.007));
  for (const y of [0.97, 1.23]) P.add('metal', rod([w / 2 - 0.07, y, zf - 0.03], [w / 2 - 0.07, y, zf], 0.005));
  P.add('metal', rod([-w / 2 + fx - 0.02, H - 0.012, zf], [-w / 2 + fx - 0.02, H - 0.012, zb - 0.004], 0.006));
  // rain head on a wall arm, thermostatic mixer and a hand shower on the back wall
  const hx = -w * 0.12, hy = Math.min(H + 0.04, p.height - 0.12);
  P.add('metal', rod([hx, hy, zb - 0.004], [hx, hy, zb - 0.36], 0.009));
  P.add('metal', lathe([[0, -0.012], [0.11, -0.012], [0.12, -0.004], [0.12, 0], [0.02, 0.012], [0, 0.012]], { quality: q, creases: [1] }), [hx, hy - 0.022, zb - 0.36]);
  P.add('metal', lathe([[0, 0], [0.022, 0], [0.022, 0.03], [0, 0.03]], { segments: 12, creases: [1, 2] }), [hx, hy, zb - 0.004], [-HALF_PI, 0, 0]);
  P.add('metal', roundedBox(0.2, 0.09, 0.02, 0.008, { quality: q }), [hx, 1.12, zb - 0.014]);
  for (const s of [-1, 1]) P.add('metal', lathe([[0, 0], [0.02, 0], [0.02, 0.035], [0, 0.035]], { segments: 12, creases: [1, 2] }), [hx + s * 0.055, 1.12, zb - 0.024], [-HALF_PI, 0, 0]);
  const sx = hx + 0.3 < w / 2 - 0.08 ? hx + 0.3 : hx - 0.3;
  P.add('metal', rod([sx, 1.0, zb - 0.03], [sx, 1.6, zb - 0.03], 0.006));
  P.add('metal', lathe([[0, 0], [0.012, 0], [0.012, 0.16], [0.02, 0.2], [0, 0.2]], { segments: 10, creases: [1] }), [sx, 1.42, zb - 0.045], [-0.25, 0, 0]);
  P.into(g);
}

function wcBody(P, w, d, q, lid) {
  const y0 = 0.1, y1 = 0.4;
  const bw = w - 0.01, bd = d - 0.006;
  if (lid) {
    P.add('ceramic', extrude(panShape(bw, bd, 0.012), y1 - y0 - 0.026, { bevel: 0.016, quality: q, curveSegments: seg(q, 6, 10, 16) }), [0, y0, 0]);
    P.add('ceramic', extrude(panShape(bw, bd), 0.022, { bevel: 0.007, quality: q, curveSegments: seg(q, 6, 10, 16) }), [0, y1 - 0.022, 0]);
  } else {
    P.add('ceramic', extrude(panShape(bw, bd, 0.012), y1 - y0 - 0.07, { bevel: 0.016, quality: q, curveSegments: seg(q, 6, 10, 16) }), [0, y0, 0]);
    const ring = panShape(bw, bd);
    ring.holes.push(new THREE.Path(panShape(bw, bd, 0.05).getPoints(seg(q, 6, 10, 16))));
    P.add('ceramic', extrude(ring, 0.074, { bevel: 0.008, quality: q, curveSegments: seg(q, 6, 10, 16) }), [0, y1 - 0.074, 0]);
  }
}

function wc(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  wcBody(P, w, d, q, true);
  // flush plate on the wall
  P.add('steel', roundedBox(0.24, 0.16, 0.008, 0.01, { quality: q }), [0, 1.02, d / 2 - 0.004], null, { matOpts: { color: 0xcfcfcd, roughness: 0.35, key: 'flushPlate' } });
  for (const s of [-1, 1]) P.add('chrome', roundedBox(0.085, 0.1, 0.004, 0.012, { quality: q }), [s * 0.052, 1.02, d / 2 - 0.009]);
  P.into(g);
}

function bidet(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  wcBody(P, w, d, q, false);
  mixer(P, 0, 0.4, d / 2 - 0.035, { h: 0.11, reach: 0.09, quality: q });
  P.into(g);
}

// Vessel basin: thin-walled bowl standing on the top.
function basin(P, x, y, z, R, q) {
  const h = 0.13, t = 0.012;
  P.add('ceramic', lathe([[0, 0], [R * 0.62, 0], [R * 0.92, h * 0.6], [R, h], [R - t, h], [R * 0.86 - t, h * 0.55], [R * 0.5, t * 1.6], [0, t * 1.6]], { quality: q, creases: [3, 4] }), [x, y, z]);
  P.add('chrome', lathe([[0, 0], [0.02, 0], [0.02, 0.003], [0, 0.003]], { segments: 10, creases: [1, 2] }), [x, y + t * 1.6, z]);
}

function vanity(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.8, 0.9);
  const P = parts(mood);
  const zb = d / 2, topT = 0.02;
  if (p.variant === 'laundry') {
    // laundry trough: lacquered base to the floor, deep steel sink recessed in the top
    const y0 = 0.09;
    P.add('door', box(w - 0.004, H - topT - y0, d - 0.04), [0, (y0 + H - topT) / 2, 0.018]);
    P.add('lacquerDark', box(w - 0.004, y0, d - 0.09), [0, y0 / 2, 0.03], null, SHADOW);
    const n = w > 0.8 ? 2 : 1;
    for (let i = 0; i < n; i++) P.add('door', slab(w / n - 0.004, H - topT - y0 - 0.004, 0.019, { r: 0.0025, quality: q }), [-w / 2 + (w / n) * (i + 0.5), (y0 + H - topT) / 2, -zb + 0.0115]);
    const sw = Math.min(0.5, w - 0.14), sd = Math.min(0.36, d - 0.14), sx = 0, sz = -0.01;
    const top = rrShape(w, d, 0.003);
    top.holes.push(new THREE.Path(rrShape(sw, sd, 0.03).getPoints(4).map((v) => new THREE.Vector2(v.x + sx, v.y + sz))));
    P.add('counter', extrude(top, topT, { quality: q, grain: 'x', curveSegments: 4 }), [0, H - topT, 0]);
    const depth = 0.2, t = 0.004;
    P.add('steel', box(sw + 0.02, t, sd + 0.02), [sx, H - topT - depth, sz]);
    for (const s of [-1, 1]) {
      P.add('steel', box(t, depth, sd + 0.02), [sx + s * (sw / 2 + 0.008), H - topT - depth / 2, sz]);
      P.add('steel', box(sw + 0.02, depth, t), [sx, H - topT - depth / 2, sz + s * (sd / 2 + 0.008)]);
    }
    mixer(P, sx, H, sz + sd / 2 + 0.04, { h: 0.24, reach: 0.15, quality: q });
    g.userData.topY = H;
    P.into(g);
    return;
  }
  // floating cabinet with a shadow groove, stone top, vessel basin(s) and tall mixers
  const y0 = 0.36, groove = 0.03;
  P.add('vanity', box(w - 0.004, H - topT - groove - y0, d - 0.03), [0, (y0 + H - topT - groove) / 2, 0.013]);
  P.add('lacquerDark', box(w - 0.02, groove, d - 0.06), [0, H - topT - groove / 2, 0.02], null, SHADOW);
  const cols = w > 1.0 ? 2 : 1, rows = 2, fh = (H - topT - groove - y0) / rows;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) P.add('vanity', slab(w / cols - 0.004, fh - 0.004, 0.019, { r: 0.0025, grain: 'x', quality: q }), [-w / 2 + (w / cols) * (i + 0.5), y0 + fh * (j + 0.5), -zb + 0.0115]);
  P.add('counter', slab(w, topT, d, { r: 0.003, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
  const double = w >= 1.25;
  const R = clamp(Math.min(d / 2 - 0.05, double ? w / 4 - 0.06 : w / 2 - 0.05), 0.12, 0.2);
  const xs = double ? [-w / 4, w / 4] : [w > 0.9 ? -w * 0.12 : 0];
  for (const x of xs) {
    basin(P, x, H, -0.02, R, q);
    mixer(P, x, H, Math.min(zb - 0.03, -0.02 + R + 0.035), { h: 0.27, reach: R * 0.75, quality: q });
  }
  // rolled towels on the free end of the top
  if (!double && w > 0.9) for (let i = 0; i < 2; i++) P.add('linen', rod([w * 0.3 + i * 0.1 - 0.05, H + 0.045, -d * 0.18], [w * 0.3 + i * 0.1 - 0.05, H + 0.045, d * 0.18], 0.045, 0.045, { radial: 10 }), null, null, rnd.chance(0.5) ? TOWEL : TOWEL_SAND);
  g.userData.topY = H;
  P.into(g);
}

function washer(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 0.8, 0.9);
  const P = parts(mood);
  P.add('lacquerWhite', roundedBox(w - 0.004, H - 0.02, d - 0.03, 0.014, { quality: q }), [0, 0.02 + (H - 0.02) / 2, 0.012]);
  P.add('blackMetal', box(w - 0.06, 0.02, d - 0.1), [0, 0.01, 0.02]);
  const zf = -d / 2 + 0.01;
  // control strip, door ring, dark glass porthole
  P.add('lacquerDark', box(w - 0.03, 0.09, 0.006), [0, H - 0.07, zf - 0.002], null, BLACK_GLASS);
  P.add('chrome', lathe([[0, 0], [0.022, 0], [0.022, 0.016], [0, 0.016]], { segments: 14, creases: [1, 2] }), [w * 0.28, H - 0.07, zf - 0.004], [HALF_PI, 0, 0]);
  const R = Math.min(w * 0.36, 0.2), cy = 0.02 + (H - 0.14) * 0.5;
  P.add('chrome', lathe([[R - 0.035, 0], [R, 0], [R, 0.012], [R - 0.01, 0.02], [R - 0.035, 0.02]], { quality: q, creases: [1] }), [0, cy, zf + 0.004], [HALF_PI, 0, 0]);
  P.add('lacquerDark', lathe([[0, 0], [R - 0.034, 0], [R - 0.034, 0.012], [0, 0.016]], { quality: q, creases: [1] }), [0, cy, zf + 0.002], [HALF_PI, 0, 0], BLACK_GLASS);
  g.userData.topY = H;
  P.into(g);
}

function towelRail(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  const y0 = 0.55, y1 = Math.min(y0 + clamp(p.h, 0.8, 1.4), p.height - 0.5);
  const z = d / 2 - Math.min(0.045, d * 0.55);
  for (const s of [-1, 1]) {
    P.add('metal', rod([s * (w / 2 - 0.012), y0, z], [s * (w / 2 - 0.012), y1, z], 0.011, 0.011, { square: true }));
    for (const y of [y0 + 0.08, y1 - 0.08]) P.add('metal', rod([s * (w / 2 - 0.012), y, z], [s * (w / 2 - 0.012), y, d / 2 - 0.002], 0.007));
  }
  const n = Math.max(6, Math.round((y1 - y0) / 0.085));
  for (let i = 0; i < n; i++) {
    if (i % 4 === 3) continue; // gaps to hang towels through
    const y = y0 + 0.04 + ((y1 - y0 - 0.08) * i) / (n - 1);
    P.add('metal', rod([-w / 2 + 0.02, y, z], [w / 2 - 0.02, y, z], 0.008, 0.008, { radial: 8 }));
  }
  // a towel folded over the top bars
  const tw = Math.min(0.42, w - 0.12), th = 0.46, ty = y1 - 0.1;
  P.add('linen', roundedBox(tw, th, 0.02, 0.009, { quality: q }), [rnd.range(-0.03, 0.03), ty - th / 2, z - 0.02], null, rnd.chance(0.5) ? TOWEL : TOWEL_SAND);
  P.add('linen', roundedBox(tw, 0.03, 0.05, 0.012, { quality: q }), [0, ty, z - 0.005], null, TOWEL);
  P.into(g);
}

export const BUILDERS = { bath, shower, wc, bidet, vanity, washer, towelRail };
