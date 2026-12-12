// Bedroom family: bed, bedSingle, nightstand, desk.
// Low upholstered platform beds with a channelled headboard, a soft duvet turned down under the
// pillows, a throw at the foot; small stone-topped bedside tables; a slim writing desk.
// Builder contract: see ../furniture.js (front = −Z = the foot of the bed, head at the back).
import { books, box, cushion, parts, rod, roundedBox, sheet, slab, lathe, vase, wire, wrinkle } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF_PI = Math.PI / 2;
const WHITE_LINEN = { matOpts: { color: 0xf3f0ea, key: 'bedWhite' } };
const DARK_CERAMIC = { color: 0x38342f, roughness: 0.45, clearcoat: 0.25, key: 'ceramicDark' };
const SAND_CERAMIC = { color: 0xd9cdb8, roughness: 0.6, clearcoat: 0.1, key: 'ceramicSand' };
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function bed(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const single = w < 1.1;
  const P = parts(mood);
  const hbT = 0.1, hbH = 1.06; // headboard thickness and height
  const frameY0 = 0.11, frameY1 = 0.3, mattTop = 0.53;
  const zHead = d / 2 - hbT; // inner face of the headboard
  // plinth, upholstered frame, headboard panel with vertical channels
  P.add('blackMetal', box(w - 0.24, frameY0, d - hbT - 0.24), [0, frameY0 / 2, -hbT / 2]);
  P.add('headboard', roundedBox(w, frameY1 - frameY0, d - hbT + 0.02, 0.035, { quality: q }), [0, (frameY0 + frameY1) / 2, -hbT / 2 + 0.01]);
  P.add('headboard', roundedBox(w, hbH - frameY0, hbT * 0.45, 0.02, { quality: q }), [0, (frameY0 + hbH) / 2, d / 2 - hbT * 0.225]);
  const n = clamp(Math.round(w / 0.4), 2, 5), cw = w / n, ch = hbH - frameY1 - 0.01;
  for (let i = 0; i < n; i++) P.add('headboard', cushion(cw - 0.006, hbT * 0.7, ch, { r: 0.03, pinch: 0.3, bulge: 0.04, quality: q }), [-w / 2 + cw * (i + 0.5), frameY1 + ch / 2 + 0.005, zHead + hbT * 0.32], [-HALF_PI, 0, 0]);
  // mattress
  const mw = w - 0.07, z0 = -d / 2 + 0.03, z1 = zHead - 0.012, md = z1 - z0, mcz = (z0 + z1) / 2;
  P.add('linen', roundedBox(mw, mattTop - frameY1 + 0.02, md, 0.055, { quality: q }), [0, (frameY1 + mattTop) / 2 - 0.01, mcz], null, WHITE_LINEN);
  // duvet: a cloth height field that falls over the sides and the foot, turned down before the pillows
  const dz1 = z1 - 0.62, dz0 = -d / 2 + 0.006, dd = dz1 - dz0, dcz = (dz0 + dz1) / 2;
  const wr = wrinkle(p.seed, 1.6), wr2 = wrinkle(p.seed + 'b', 4);
  const side = (x) => smooth(mw / 2 + 0.012, mw / 2 - 0.05, Math.abs(x));
  const duvetY = (x, z) => {
    const zz = z + dcz;
    const s = Math.min(side(x), smooth(z0 - 0.02, z0 + 0.05, zz));
    return frameY1 - 0.06 + (mattTop + 0.045 - (frameY1 - 0.06)) * s + (0.012 * wr(x, zz) + 0.004 * wr2(x, zz)) * s;
  };
  P.add('bedding', sheet(w - 0.006, dd, { y: duvetY, quality: q }), [0, 0, dcz]);
  // the turned-down band: the white sheet rolled over the duvet edge
  const fold = (x, z) => frameY1 - 0.06 + (mattTop + 0.075 - (frameY1 - 0.06)) * side(x) + 0.006 * wr2(x, z) + 0.022 * Math.sin(((z + 0.15) / 0.3) * Math.PI);
  P.add('linen', sheet(w - 0.004, 0.3, { y: fold, quality: q }), [0, 0, dz1 - 0.1], null, WHITE_LINEN);
  // pillows leaning on the headboard, decorative cushions in front
  const pw = single ? Math.min(0.62, mw - 0.1) : Math.min(0.74, mw / 2 - 0.03), py = mattTop + 0.02;
  const xs = single ? [0] : [-mw / 4 - 0.005, mw / 4 + 0.005];
  for (const x of xs) {
    P.add('linen', cushion(pw, 0.17, 0.46, { r: 0.07, pinch: 0.55, bulge: 0.1, quality: q }), [x, py + 0.19, z1 - 0.16], [-0.95, rnd.range(-0.04, 0.04), 0], WHITE_LINEN);
    P.add('cushion', cushion(pw - 0.14, 0.15, 0.4, { r: 0.06, pinch: 0.55, bulge: 0.1, quality: q }), [x + rnd.range(-0.03, 0.03), py + 0.15, z1 - 0.36], [-1.05, rnd.range(-0.08, 0.08), 0]);
  }
  if (!single || rnd.chance(0.5)) P.add('accent', cushion(single ? 0.42 : 0.56, 0.13, 0.3, { r: 0.055, pinch: 0.6, bulge: 0.12, waist: 0.04, quality: q }), [single ? 0 : rnd.range(-0.1, 0.1), py + 0.11, z1 - 0.53], [-1.12, rnd.range(-0.1, 0.1), 0]);
  // throw across the foot
  const tz = z0 + 0.36;
  const throwY = (x, z) => duvetY(x, z + tz - dcz) + 0.007 + 0.004 * wr2(x * 1.7, z * 1.7);
  P.add('cushionAlt', sheet(w - 0.002, 0.5, { y: throwY, quality: q }), [0, 0, tz]);
  P.into(g);
}

function nightstand(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.38, 0.6);
  const P = parts(mood);
  const s = Math.min(w, d);
  const style = s >= 0.36 ? 2 : rnd.int(0, 1);
  if (style === 2) {
    // floating drawer box with a stone top
    const y0 = 0.16;
    P.add('joinery', roundedBox(w, H - y0 - 0.018, d - 0.012, 0.006, { quality: q, grain: 'x' }), [0, (y0 + H - 0.018) / 2, 0.006]);
    P.add('tableTop', slab(w, 0.018, d, { r: 0.004, grain: 'x', quality: q }), [0, H - 0.009, 0]);
    P.add('lacquerDark', box(w - 0.02, 0.004, 0.004), [0, (y0 + H) / 2, -d / 2 + 0.011]);
    P.add('blackMetal', box(w * 0.6, y0, d * 0.5), [0, y0 / 2, 0.03]);
  } else if (style === 0) {
    // slim pedestal table: stone top, bronze stem
    const R = s / 2 - 0.004;
    P.add('tableTop', lathe([[0, H - 0.022], [R - 0.01, H - 0.022], [R, H - 0.014], [R, H - 0.004], [R - 0.004, H], [0, H]], { quality: q, creases: [1] }));
    P.add('metal', lathe([[0, 0], [R * 0.72, 0], [R * 0.74, 0.006], [R * 0.7, 0.014], [0.014, 0.024], [0.011, H - 0.05], [R * 0.3, H - 0.022], [0, H - 0.022]], { quality: q, creases: [1] }));
  } else {
    // fluted timber drum with a stone top
    const R = s / 2 - 0.004;
    P.add('fluted', lathe([[0, 0.012], [R - 0.012, 0.012], [R - 0.012, H - 0.02], [0, H - 0.02]], { quality: q, creases: [1, 2] }));
    P.add('blackMetal', lathe([[0, 0], [R - 0.03, 0], [R - 0.03, 0.012], [0, 0.012]], { quality: q, creases: [1, 2] }));
    P.add('tableTop', lathe([[0, H - 0.02], [R - 0.004, H - 0.02], [R, H - 0.014], [R, H - 0.004], [R - 0.004, H], [0, H]], { quality: q, creases: [1] }));
  }
  g.userData.topY = H;
  P.into(g);
}

function desk(g, p) {
  const { w, d, mood, quality: q, rnd } = p;
  const H = clamp(p.h, 0.7, 0.78);
  const P = parts(mood);
  const topT = 0.028, fr = 0.011;
  P.add('joinery', slab(w, topT, d, { r: 0.006, grain: 'x', quality: q }), [0, H - topT / 2, 0]);
  // shallow drawer box under the top, shadow line and slim pulls
  const dw = w - 0.3, dh = 0.085;
  P.add('joinery', box(dw, dh, d - 0.08), [0, H - topT - dh / 2, 0.02]);
  P.add('joinery', slab(dw / 2 - 0.004, dh - 0.006, 0.018, { r: 0.002, grain: 'x', quality: q }), [-dw / 4, H - topT - dh / 2, -d / 2 + 0.03]);
  P.add('joinery', slab(dw / 2 - 0.004, dh - 0.006, 0.018, { r: 0.002, grain: 'x', quality: q }), [dw / 4, H - topT - dh / 2, -d / 2 + 0.03]);
  for (const s of [-1, 1]) P.add('metal', box(0.1, 0.005, 0.01), [s * (dw / 4), H - topT - 0.02, -d / 2 + 0.017]);
  // black metal sled legs
  const zi = d / 2 - 0.05;
  for (const sx of [-1, 1]) P.add('tableBase', wire([[sx * (w / 2 - 0.07), H - topT, -zi], [sx * (w / 2 - 0.07), fr, -zi], [sx * (w / 2 - 0.07), fr, zi], [sx * (w / 2 - 0.07), H - topT, zi]], fr, { square: true }));
  // laptop, books, a small vase
  const lx = -w * 0.1, lw = 0.32, ld = 0.22;
  P.add('steel', slab(lw, 0.012, ld, { r: 0.004 }), [lx, H + 0.006, -0.02]);
  P.add('steel', slab(lw, ld, 0.006, { r: 0.004 }), [lx, H + 0.012 + (ld / 2) * Math.cos(0.3), -0.02 + ld / 2 + (ld / 2) * Math.sin(0.3)], [0.3, 0, 0]);
  P.add('lacquerDark', box(lw - 0.02, ld - 0.02, 0.001), [lx, H + 0.012 + (ld / 2) * Math.cos(0.3), -0.02 + ld / 2 + (ld / 2) * Math.sin(0.3) - 0.0036], [0.3, 0, 0], { matOpts: { color: 0x060709, roughness: 0.16, key: 'screenBlack' } });
  P.addObject(books({ len: 0.24, d: 0.17, stack: rnd.int(2, 3), seed: p.seed, mood }), [w * 0.3, H, 0.04], [0, rnd.range(-0.3, 0.3), 0]);
  if (w > 1.0) P.addObject(vase({ h: 0.16, r: 0.04, style: 'cylinder', matOpts: rnd.chance(0.5) ? DARK_CERAMIC : SAND_CERAMIC, mood, quality: q }), [w * 0.38, H, -d * 0.25]);
  g.userData.topY = H;
  P.into(g);
}

export const BUILDERS = { bed, bedSingle: bed, nightstand, desk };
