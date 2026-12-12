// Terrace family: outdoorSofa, outdoorChair, outdoorTable, lounger, parasol, outdoorRug, lantern.
// Dossier img-021 (terraces at dusk): warm timber frames with deep grey cushions, travertine and
// black-metal tables, lanterns glowing on the floor. Builder contract: see ../furniture.js.
import * as THREE from 'three';
import { bowl, box, boxUV, cushion, declareLight, extrude, lathe, parts, rod, roundedBox, rrShape, seg, slab, sphere, tube, wire } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const FRAME = 'oakVeneer';
const TERRACOTTA = { matOpts: { color: 0xb2633f, key: 'outTerracotta' } };
const SAGE = { matOpts: { color: 0x7d8a72, key: 'outSage' } };
const SAND = { matOpts: { color: 0xd8cdb9, key: 'outSand' } };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };
const PILLOWS = [TERRACOTTA, SAGE, SAND];

// Timber lounge frame on x0…x1 × z0…z1: four legs, a deck, open arms and a slatted back at +Z.
function loungeFrame(P, x0, x1, z0, z1, q, { arms = true, backTop = 0.6 } = {}) {
  const t = 0.045, deckY = 0.2;
  const X = x1 - x0, Z = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  P.add(FRAME, slab(X - 0.02, 0.035, Z - 0.02, { r: 0.006, grain: 'x', quality: q }), [cx, deckY + 0.0175, cz]);
  for (const sx of [-1, 1]) {
    const x = cx + sx * (X / 2 - t / 2);
    // legs rise into the arm rail
    const armY = arms ? 0.52 : deckY + 0.03;
    P.add(FRAME, slab(t, armY, t, { r: 0.006, quality: q }), [x, armY / 2, z0 + t / 2]);
    P.add(FRAME, slab(t, backTop, t, { r: 0.006, quality: q }), [x, backTop / 2, z1 - t / 2]);
    if (arms) P.add(FRAME, slab(t + 0.012, 0.03, Z, { r: 0.006, grain: 'z', quality: q }), [x, armY + 0.015, cz]);
  }
  // back: top rail and slim vertical slats
  P.add(FRAME, slab(X, 0.04, t, { r: 0.006, grain: 'x', quality: q }), [cx, backTop - 0.02, z1 - t / 2]);
  const n = Math.max(3, Math.round((X - 2 * t) / 0.11));
  for (let i = 0; i < n; i++) P.add(FRAME, box(0.022, backTop - 0.04 - deckY - 0.035, 0.018), [x0 + t + ((X - 2 * t) * (i + 0.5)) / n, (deckY + 0.035 + backTop - 0.04) / 2, z1 - t / 2]);
}

function loungeCushions(P, x0, x1, z0, z1, n, q, rnd, pillows = 1) {
  const st = 0.15, seatCy = 0.235 + (st / 2) * (1 - 0.22), top = seatCy + (st / 2) * 1.05;
  const X = x1 - x0, cz = (z0 + z1) / 2;
  for (let i = 0; i < n; i++) {
    const cw = X / n - 0.008, cx = x0 + (X * (i + 0.5)) / n;
    P.add('outdoorFabric', cushion(cw, st, z1 - z0 - 0.008, { r: 0.045, pinch: 0.22, bulge: 0.05, quality: q }), [cx, seatCy, cz]);
    const bh = 0.4, lean = 0.2;
    P.add('outdoorFabric', cushion(cw, 0.16, bh, { r: 0.06, pinch: 0.38, bulge: 0.08, quality: q }), [cx, top + (bh / 2) * Math.cos(lean) - 0.02, z1 - 0.1], [-HALF_PI + lean, 0, 0]);
  }
  for (let i = 0; i < pillows; i++) {
    const s = 0.4 * rnd.range(0.92, 1.05), lean = 0.32;
    const x = i === 0 ? x0 + 0.26 : x1 - 0.26;
    P.add('linen', cushion(s, 0.12, s, { r: 0.055, pinch: 0.62, bulge: 0.12, waist: 0.05, quality: q }), [x, top + (s / 2) * Math.cos(lean) - 0.02, z1 - 0.3], [-HALF_PI + lean, rnd.range(-0.15, 0.15), rnd.range(-0.08, 0.08)], PILLOWS[(i + rnd.int(0, 2)) % 3]);
  }
}

function outdoorSofa(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  loungeFrame(P, -w / 2, w / 2, -d / 2, d / 2, q);
  loungeCushions(P, -w / 2 + 0.06, w / 2 - 0.06, -d / 2 + 0.01, d / 2 - 0.05, clamp(Math.round(w / 0.75), 2, 4), q, rnd, 2);
  P.into(g);
}

function outdoorChair(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  if (p.variant === 'wicker') {
    // rope tub chair: two hoops joined by cords on four black legs, round seat pad and a back pillow
    const R = Math.min(w, d) / 2 - 0.02, seatY = 0.36, topY = clamp(p.h, 0.62, 0.78);
    const hoop = (y, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [Math.sin(a) * r, y, Math.cos(a) * r];
    });
    const a0 = -2.2, a1 = 2.2; // open towards the front (−Z); angle 0 = back (+Z)
    P.add('blackMetal', tube(hoop(topY, R, a0, a1, 14), 0.011, { quality: q, step: 0.05 }));
    P.add('blackMetal', tube(hoop(seatY - 0.02, R * 0.9, -Math.PI, Math.PI, 16), 0.01, { closed: true, quality: q, step: 0.05 }));
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      P.add('linen', rod([Math.sin(a) * R * 0.9, seatY - 0.02, Math.cos(a) * R * 0.9], [Math.sin(a) * R, topY, Math.cos(a) * R], 0.0045, 0.0045, { radial: 5, caps: false }), null, null, SAND);
    }
    for (const a of [-2.35, -0.8, 0.8, 2.35]) P.add('blackMetal', rod([Math.sin(a) * R * 1.0, 0.003, Math.cos(a) * R * 1.0], [Math.sin(a) * R * 0.86, seatY - 0.02, Math.cos(a) * R * 0.86], 0.008, 0.011, { quality: q }));
    P.add('outdoorFabric', lathe([[0, seatY - 0.02], [R * 0.84, seatY - 0.02], [R * 0.88, seatY + 0.03], [R * 0.86, seatY + 0.08], [R * 0.7, seatY + 0.1], [0, seatY + 0.1]], { quality: q }));
    P.add('linen', cushion(0.42, 0.12, 0.34, { r: 0.055, pinch: 0.6, bulge: 0.12, waist: 0.04, quality: q }), [0, seatY + 0.25, R * 0.62], [-HALF_PI + 0.3, 0, 0], PILLOWS[rnd.int(0, 2)]);
    P.into(g);
    return;
  }
  loungeFrame(P, -w / 2, w / 2, -d / 2, d / 2, q, { backTop: clamp(p.h - 0.1, 0.55, 0.66) });
  loungeCushions(P, -w / 2 + 0.06, w / 2 - 0.06, -d / 2 + 0.01, d / 2 - 0.05, 1, q, rnd, rnd.chance(0.5) ? 1 : 0);
  P.into(g);
}

function outdoorTable(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const v = p.variant;
  const H = v === 'low' ? clamp(p.hasH ? p.h : 0.3, 0.24, 0.36) : clamp(p.h, 0.3, 0.76);
  const P = parts(mood);
  const round = Math.abs(w - d) < 0.07 && w <= 1.0;
  if (v === 'stone') {
    // travertine monolith
    if (round) P.add('travertine', lathe([[0, 0], [w / 2 - 0.02, 0], [w / 2, 0.02], [w / 2, H - 0.012], [w / 2 - 0.012, H], [0, H]], { quality: q }));
    else P.add('travertine', roundedBox(w, H, d, 0.025, { quality: q, grain: 'x' }), [0, H / 2, 0]);
  } else if (round) {
    const R = w / 2 - 0.004;
    if (R < 0.3 && rnd.chance(0.5)) {
      // glazed ceramic stool-table
      P.add('ceramic', lathe([[0, 0], [R * 0.7, 0], [R * 0.95, H * 0.25], [R, H * 0.55], [R * 0.9, H - 0.015], [R * 0.82, H], [0, H]], { quality: q }), null, null, { matOpts: SAND_CERAMIC });
    } else {
      P.add('travertine', lathe([[0, H - 0.028], [R - 0.012, H - 0.028], [R, H - 0.018], [R, H - 0.005], [R - 0.005, H], [0, H]], { quality: q, creases: [1] }));
      const k = 3, r0 = R * 0.78;
      for (let i = 0; i < k; i++) {
        const a = (i / k) * Math.PI * 2 + 0.5;
        P.add('blackMetal', rod([Math.sin(a) * r0, 0.003, Math.cos(a) * r0], [Math.sin(a) * R * 0.3, H - 0.028, Math.cos(a) * R * 0.3], 0.009, 0.012, { quality: q }));
      }
      P.add('blackMetal', lathe([[0, H - 0.05], [R * 0.36, H - 0.05], [R * 0.36, H - 0.028], [0, H - 0.028]], { quality: q, creases: [1, 2] }));
    }
  } else {
    // travertine top on two black metal loops
    const fr = 0.012, topT = 0.028, ins = Math.min(0.16, w * 0.14), zi = d / 2 - 0.06;
    P.add('travertine', slab(w, topT, d, { r: 0.006, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
    for (const sx of [-1, 1]) P.add('blackMetal', wire([[sx * (w / 2 - ins), H - topT, -zi], [sx * (w / 2 - ins), fr, -zi], [sx * (w / 2 - ins), fr, zi], [sx * (w / 2 - ins), H - topT, zi]], fr, { square: true }));
  }
  if (Math.min(w, d) > 0.55 && rnd.chance(0.55)) P.addObject(bowl({ r: 0.12, h: 0.06, matOpts: SAND_CERAMIC, mood, quality: q }), [rnd.range(-0.1, 0.1) * w, H, rnd.range(-0.1, 0.1) * d]);
  g.userData.topY = H;
  P.into(g);
}

function lounger(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const P = parts(mood);
  const railY = 0.25, t = 0.04, backL = 0.74, rise = 0.5;
  const zh = d / 2 - backL - 0.01; // hinge of the backrest
  for (const sx of [-1, 1]) {
    P.add(FRAME, slab(t, 0.05, d, { r: 0.006, grain: 'z', quality: q }), [sx * (w / 2 - t / 2), railY, 0]);
    for (const z of [-d / 2 + 0.16, zh - 0.1]) P.add(FRAME, slab(t, railY, t, { r: 0.005, quality: q }), [sx * (w / 2 - t / 2), railY / 2, z]);
    P.add(FRAME, slab(t, railY, t, { r: 0.005, quality: q }), [sx * (w / 2 - t / 2), railY / 2, d / 2 - 0.1]);
  }
  const n = Math.round((zh + d / 2) / 0.09);
  for (let i = 0; i < n; i++) P.add(FRAME, box(w - 2 * t, 0.018, 0.06), [0, railY + 0.012, -d / 2 + 0.05 + ((zh + d / 2 - 0.1) * i) / (n - 1)]);
  // raised backrest frame with its stay
  const c = Math.cos(rise), s = Math.sin(rise);
  P.add(FRAME, slab(w - 2 * t - 0.01, 0.022, backL, { r: 0.004, grain: 'z', quality: q }), [0, railY + 0.02 + (backL / 2) * s, zh + (backL / 2) * c], [-rise, 0, 0]);
  for (const sx of [-1, 1]) P.add('blackMetal', rod([sx * (w / 2 - t - 0.03), railY, zh + backL * 0.78], [sx * (w / 2 - t - 0.03), railY + 0.02 + backL * 0.6 * s, zh + backL * 0.6 * c], 0.006));
  // pad in two parts, head roll, a folded towel at the foot
  const pt = 0.085, pw = w - 2 * t - 0.03, seatL = zh + d / 2 - 0.03;
  P.add('outdoorFabric', cushion(pw, pt, seatL, { r: 0.035, pinch: 0.25, bulge: 0.04, quality: q }), [0, railY + 0.025 + pt * 0.42, -d / 2 + 0.02 + seatL / 2]);
  P.add('outdoorFabric', cushion(pw, pt, backL - 0.03, { r: 0.035, pinch: 0.25, bulge: 0.04, quality: q }), [0, railY + 0.035 + pt * 0.42 * c + ((backL - 0.03) / 2) * s, zh + 0.01 + ((backL - 0.03) / 2) * c - pt * 0.42 * s], [-rise, 0, 0]);
  P.add('linen', rod([-pw / 2 + 0.08, railY + 0.105 + (backL - 0.14) * s + 0.02, zh + (backL - 0.14) * c - 0.05], [pw / 2 - 0.08, railY + 0.105 + (backL - 0.14) * s + 0.02, zh + (backL - 0.14) * c - 0.05], 0.06, 0.06, { radial: 10 }), null, null, PILLOWS[rnd.int(0, 2)]);
  P.add('linen', roundedBox(pw * 0.62, 0.05, 0.3, 0.018, { quality: q }), [rnd.range(-0.04, 0.04), railY + 0.025 + pt * 0.9 + 0.02, -d / 2 + 0.26], [0, rnd.range(-0.1, 0.1), 0], { matOpts: { color: 0xf1ede4, key: 'towelWhite' } });
  P.into(g);
}

function parasol(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 2.3, 3.0);
  const P = parts(mood);
  const half = Math.min(w, d) / 2 - 0.01, Rc = half * Math.SQRT2, rise = 0.42, eave = H - rise;
  // stone base, pole, hub
  P.add('travertine', roundedBox(0.6, 0.07, 0.6, 0.012, { quality: q }), [0, 0.035, 0]);
  P.add('blackMetal', rod([0, 0.06, 0], [0, H + 0.04, 0], 0.024, 0.02, { quality: q }));
  P.add('blackMetal', lathe([[0, 0], [0.045, 0], [0.045, 0.09], [0, 0.09]], { segments: 12, creases: [1, 2] }), [0, eave - 0.28, 0]);
  // canvas: a flat-shaded square pyramid, seen from both sides, with a hanging valance
  const cone = new THREE.ConeGeometry(Rc, rise, 4, 1, true).toNonIndexed();
  cone.computeVertexNormals();
  const cloth = { cast: true, matOpts: { color: 0xece4d4, side: THREE.DoubleSide, key: 'parasolCanvas' } };
  P.add('linen', boxUV(cone), [0, eave + rise / 2, 0], [0, Math.PI / 4, 0], cloth);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    P.add('linen', box(2 * half, 0.11, 0.003), [Math.sin(a) * half, eave - 0.055, Math.cos(a) * half], [0, a, 0], cloth);
    // ribs to the corners and stays from the hub
    const b = a + Math.PI / 4;
    P.add('blackMetal', rod([0, H - 0.01, 0], [Math.sin(b) * Rc * 0.99, eave + 0.004, Math.cos(b) * Rc * 0.99], 0.008, 0.006, { radial: 6 }));
    P.add('blackMetal', rod([0, eave - 0.24, 0], [Math.sin(b) * Rc * 0.5, eave + rise * 0.5 - 0.012, Math.cos(b) * Rc * 0.5], 0.006, 0.006, { radial: 6 }));
  }
  P.into(g);
}

function outdoorRug(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  P.add('rugGrey', extrude(rrShape(w, d, 0.02), 0.011, { bevel: 0.003, quality: q, curveSegments: 3 }), null, null, { cast: false });
  const bw = Math.min(0.22, w * 0.07);
  P.add('rugGrey', extrude(rrShape(w - 2 * bw, d - 2 * bw, 0.01), 0.0125, { curveSegments: 2 }), null, null, { cast: false, matOpts: { color: 0xcfc7b8, key: 'rugOutInner' } });
  P.into(g);
}

function lantern(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const s = Math.min(w, d) - 0.02, H = clamp(p.h, 0.3, 0.7) * rnd.pick([1, 1, 0.8]);
  const P = parts(mood);
  const fr = 0.006, body = H - 0.07;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('blackMetal', rod([sx * (s / 2 - fr), 0.012, sz * (s / 2 - fr)], [sx * (s / 2 - fr), body, sz * (s / 2 - fr)], fr, fr, { square: true }));
  P.add('blackMetal', slab(s, 0.014, s, { r: 0.003 }), [0, 0.007, 0]);
  P.add('blackMetal', slab(s + 0.012, 0.014, s + 0.012, { r: 0.003 }), [0, body + 0.007, 0]);
  for (let i = 0; i < 4; i++) P.add('glass', box(s - 2 * fr, body - 0.014, 0.003), [Math.sin((i * Math.PI) / 2) * (s / 2 - fr), (body + 0.014) / 2, Math.cos((i * Math.PI) / 2) * (s / 2 - fr)], [0, (i * Math.PI) / 2, 0]);
  // handle
  P.add('blackMetal', tube([[-s * 0.3, body + 0.012, 0], [-s * 0.26, H - 0.012, 0], [0, H, 0], [s * 0.26, H - 0.012, 0], [s * 0.3, body + 0.012, 0]], 0.004, { quality: q, step: 0.04 }));
  // pillar candle and flame
  const ch = body * 0.45;
  P.add('ceramic', lathe([[0, 0], [s * 0.2, 0], [s * 0.2, ch], [0, ch]], { segments: 12, creases: [1, 2] }), [0, 0.014, 0], null, { matOpts: { color: 0xf3ead8, roughness: 0.8, emissive: 0xffb866, emissiveIntensity: 0.35, key: 'candleWax' } });
  P.add('ledWarm', sphere(0.014, { quality: 0, squash: 1.7 }), [0, 0.014 + ch + 0.022, 0]);
  declareLight(g, { position: [0, 0.014 + ch + 0.05, 0], intensity: 0.35, distance: 3.2, color: 0xffb46a, name: 'lantern' });
  P.into(g);
}

export const BUILDERS = { outdoorSofa, outdoorChair, outdoorTable, lounger, parasol, outdoorRug, lantern };
