// Procedural PBR material library. Every colour / normal / roughness map is generated on a canvas
// at runtime (no image files) and cached.
//
// CONTRACT FOR GEOMETRY BUILDERS
// • UVs are expected IN METRES (u = metres across, v = metres up/along). Each material's textures
//   already carry repeat = 1 / tile, so a plank is a real-size plank on any mesh whose UVs are in
//   metres. Use uvMetres(geometry, sx, sy) for three.js primitives (0..1 UVs).
// • getMaterial(name, mood) returns a SHARED cached instance: never mutate it; ask for a variant
//   with getMaterial(name, mood, { color, tile, key, ... }) instead.
// • `name` is either a concrete material (MATERIAL_NAMES) or a mood ROLE (ROLE_NAMES: 'floor',
//   'wall', 'featureWall', 'joinery', 'kitchenBase'...) resolved through MOOD_ROLES[mood].
// • For live Chiaro/Scuro switching tag meshes with mesh.userData.role = '<role>' (tagRole(mesh,
//   role, mood) does both) and call applyMood(root, mood).
import * as THREE from 'three';

// ───────────────────────────────────────── configuration ────────────────────────────────────────
const cfg = { textureSize: 512, anisotropy: 4, transmission: false, envMapIntensity: 1 };

/**
 * configureMaterials({ renderer?, quality?, textureSize?, anisotropy?, transmission? })
 * Call once after createApp (and again on quality changes). `quality` is app.quality.
 * Texture size only affects textures generated afterwards; glass transmission is updated live.
 */
export function configureMaterials(opts = {}) {
  const q = opts.quality || {};
  if (opts.textureSize || q.textureSize) cfg.textureSize = opts.textureSize || q.textureSize;
  const maxAniso = opts.renderer ? opts.renderer.capabilities.getMaxAnisotropy() : 16;
  if (opts.anisotropy || q.anisotropy) cfg.anisotropy = Math.min(maxAniso, opts.anisotropy || q.anisotropy);
  const tr = opts.transmission != null ? opts.transmission : q.transmission;
  if (tr != null && tr !== cfg.transmission) {
    cfg.transmission = !!tr;
    for (const m of materialCache.values()) if (m.userData.glass) applyGlass(m, m.userData.glass);
  }
  for (const set of textureCache.values()) for (const t of Object.values(set)) if (t && t.isTexture) t.anisotropy = cfg.anisotropy;
  return cfg;
}

// ─────────────────────────────────────────── noise kit ──────────────────────────────────────────
function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
const mod = (a, n) => ((a % n) + n) % n;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const frac = (x) => x - Math.floor(x);

/** Value noise on a lattice, periodic with integer periods (px, py). */
function vnoise(x, y, px, py, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const xa = mod(x0, px);
  const xb = mod(x0 + 1, px);
  const ya = mod(y0, py);
  const yb = mod(y0 + 1, py);
  const a = hash2(xa, ya, seed);
  const b = hash2(xb, ya, seed);
  const c = hash2(xa, yb, seed);
  const d = hash2(xb, yb, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Tileable fbm in [0,1]: u, v in texture space, fu/fv integer base frequencies. */
function fbm(u, v, fu, fv, oct, seed) {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(u * fu, v * fv, fu, fv, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    fu *= 2;
    fv *= 2;
  }
  return sum / norm;
}
const BIG = 1 << 20;
/** Non periodic fbm (for per-plank / per-stone detail). */
function fbmFree(x, y, oct, seed) {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(x, y, BIG, BIG, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    x *= 2;
    y *= 2;
  }
  return sum / norm;
}

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
function mix3(o, a, b, t) {
  o[0] = a[0] + (b[0] - a[0]) * t;
  o[1] = a[1] + (b[1] - a[1]) * t;
  o[2] = a[2] + (b[2] - a[2]) * t;
}
function mul3(o, k) {
  o[0] *= k;
  o[1] *= k;
  o[2] *= k;
}

// ──────────────────────────────────────── texture baking ────────────────────────────────────────
// A generator is fn(u, v, px) that fills px = [r, g, b, height, roughness] (rgb 0..255 sRGB,
// height 0..1, roughness 0..1) for the texel at (u, v) ∈ [0,1)².
const textureCache = new Map();

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function bake(gen, size, { normalStrength = 1, wrap = THREE.RepeatWrapping, alpha = false } = {}) {
  const n = size * size;
  const heights = new Float32Array(n);
  const colorCanvas = makeCanvas(size);
  const cctx = colorCanvas.getContext('2d');
  const cimg = cctx.createImageData(size, size);
  const roughCanvas = makeCanvas(size);
  const rctx = roughCanvas.getContext('2d');
  const rimg = rctx.createImageData(size, size);
  const px = [0, 0, 0, 0.5, 0.5, 1];
  let i = 0;
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++, i++) {
      px[5] = 1;
      gen((x + 0.5) / size, v, px);
      const o = i * 4;
      cimg.data[o] = px[0];
      cimg.data[o + 1] = px[1];
      cimg.data[o + 2] = px[2];
      cimg.data[o + 3] = alpha ? px[5] * 255 : 255;
      heights[i] = px[3];
      const r = clamp01(px[4]) * 255;
      rimg.data[o] = r;
      rimg.data[o + 1] = r;
      rimg.data[o + 2] = r;
      rimg.data[o + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const normCanvas = makeCanvas(size);
  const nctx = normCanvas.getContext('2d');
  const nimg = nctx.createImageData(size, size);
  const mirrored = wrap === THREE.MirroredRepeatWrapping;
  const at = (x, y) => {
    if (mirrored) {
      x = x < 0 ? 0 : x >= size ? size - 1 : x;
      y = y < 0 ? 0 : y >= size ? size - 1 : y;
    } else {
      x = (x + size) % size;
      y = (y + size) % size;
    }
    return heights[y * size + x];
  };
  const k = normalStrength * (size / 256) * 2.2;
  i = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++, i++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k;
      const dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = i * 4;
      nimg.data[o] = (-dx * inv * 0.5 + 0.5) * 255;
      nimg.data[o + 1] = (dy * inv * 0.5 + 0.5) * 255;
      nimg.data[o + 2] = (inv * 0.5 + 0.5) * 255;
      nimg.data[o + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);

  const mk = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = wrap;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = cfg.anisotropy;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  };
  return { map: mk(colorCanvas, true), normalMap: mk(normCanvas, false), roughnessMap: mk(roughCanvas, false) };
}

// ───────────────────────────────────────── generators ───────────────────────────────────────────
const tmpA = [0, 0, 0];
const veinMix = [0, 0, 0];

function genRibbed({ base, groove = 0.4, ribs = 6, seed = 1, rough = 0.82 }) {
  // vertical terracotta "baguette" fins: rounded ribs with fired-clay streaks
  return (u, v, o) => {
    const p = frac(u * ribs);
    const rib = Math.floor(u * ribs);
    const prof = smooth(0, 0.16, p) * smooth(1, 0.84, p);
    const tone = 0.86 + 0.28 * hash2(rib, 7, seed);
    const streak = fbm(u, v, ribs * 6, 3, 4, seed + 3);
    const grain = fbm(u, v, 96, 96, 2, seed + 9);
    const k = tone * (0.84 + 0.26 * streak) * (0.94 + 0.12 * grain) * lerp(groove, 1, prof);
    o[0] = base[0] * k;
    o[1] = base[1] * k * (0.97 + 0.06 * streak);
    o[2] = base[2] * k;
    o[3] = prof * 0.9 + grain * 0.05 + streak * 0.05;
    o[4] = rough + 0.12 * grain - 0.1 * prof * streak;
  };
}

function genSpeckle({ base, vary = 0.1, cloud = 0.08, freq = 64, bump = 0.5, rough = 0.85, roughVar = 0.1, seed = 1 }) {
  // plaster / fired clay / painted surfaces: low-frequency clouds + fine grain
  return (u, v, o) => {
    const c = fbm(u, v, 3, 3, 4, seed);
    const g = fbm(u, v, freq, freq, 3, seed + 5);
    const k = 1 + (c - 0.5) * 2 * cloud + (g - 0.5) * 2 * vary;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = 0.5 + (g - 0.5) * bump + (c - 0.5) * 0.2 * bump;
    o[4] = rough + (g - 0.5) * 2 * roughVar;
  };
}

function genBrushed({ base, seed = 1, rough = 0.34, streak = 0.16 }) {
  // brushed metal: long streaks along u
  return (u, v, o) => {
    const s = fbm(u, v, 3, 192, 3, seed);
    const c = fbm(u, v, 4, 4, 3, seed + 4);
    const k = 0.9 + (s - 0.5) * 2 * streak + (c - 0.5) * 0.16;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = 0.5 + (s - 0.5) * 0.35;
    o[4] = rough + (s - 0.5) * 0.22 + (c - 0.5) * 0.12;
  };
}

function genTravertine({ seed = 1 }) {
  const light = hex(0xe6dcc8);
  const band = hex(0xcdbb9c);
  const pit = hex(0x9a8566);
  return (u, v, o) => {
    const warp = fbm(u, v, 2, 2, 3, seed + 20) - 0.5;
    const b = fbm(u, v + warp * 0.06, 2, 18, 4, seed);
    const b2 = fbm(u, v + warp * 0.05, 3, 48, 3, seed + 2);
    mix3(o, light, band, clamp01((b - 0.35) * 1.7) * 0.75 + b2 * 0.2);
    const fine = fbm(u, v, 128, 128, 2, seed + 7);
    mul3(o, 0.95 + fine * 0.1);
    // pits follow the bedding bands
    const pn = fbm(u, v, 40, 110, 3, seed + 11);
    const pm = smooth(0.7, 0.78, pn + (b - 0.5) * 0.25);
    tmpA[0] = o[0];
    tmpA[1] = o[1];
    tmpA[2] = o[2];
    mix3(o, tmpA, pit, pm * 0.5);
    o[3] = 0.6 - pm * 0.6 + fine * 0.04;
    o[4] = 0.42 + pm * 0.45 + fine * 0.08;
  };
}

function genMarble({ base, cloudCol, veinCol, vein2Col, seed = 1, veinScale = 3, shear = 1, veinWidth = 1, rough = 0.16, cloud = 0.55, strength = 1 }) {
  // Veined marble: ridges of anisotropic, domain-warped noise → long branching veins running in
  // one dominant diagonal direction. Integer `shear` keeps the texture tileable; a fractional
  // shear is fine with mirrored wrapping (bookmatched slabs).
  const halo = [veinCol[0] * 0.5 + base[0] * 0.5, veinCol[1] * 0.5 + base[1] * 0.5, veinCol[2] * 0.5 + base[2] * 0.5];
  return (u, v, o) => {
    const uu = u + v * shear;
    const wx = fbm(uu, v, 2, 2, 4, seed + 1) - 0.5;
    const wy = fbm(uu, v, 2, 2, 4, seed + 2) - 0.5;
    const c = fbm(uu + wx * 0.2, v + wy * 0.2, 3, 2, 5, seed + 3);
    mix3(o, base, cloudCol, clamp01((c - 0.3) * 1.6) * cloud);
    // two families of main veins (thick ↔ thin along their length), crisp edges
    const thick = fbm(uu, v, 4, 3, 2, seed + 8);
    const ex = lerp(260, 46, thick * thick) / veinWidth;
    const na = fbm(uu + wx * 0.34, v + wy * 0.5, veinScale, 1, 5, seed + 4);
    const ra = 1 - Math.abs(na * 2 - 1);
    const nb = fbm(uu * 1.0 + wy * 0.3 + 0.53, v + wx * 0.6, veinScale + 1, 2, 5, seed + 14);
    const rb = 1 - Math.abs(nb * 2 - 1);
    const gate = smooth(0.38, 0.6, fbm(uu, v, 3, 2, 3, seed + 15));
    const m1 = Math.max(Math.pow(ra, ex) * smooth(0.1, 0.4, thick + 0.2), Math.pow(rb, ex * 1.5) * gate * 0.8);
    const h1 = Math.pow(ra, 14) * 0.16 * thick;
    // hairline veins: only in patches
    const n2 = fbm(uu + wx * 0.5 + 0.37, v + wy * 0.25, veinScale * 2 + 1, 2, 4, seed + 5);
    const r2 = 1 - Math.abs(n2 * 2 - 1);
    const patch = smooth(0.42, 0.6, fbm(uu, v, 3, 2, 2, seed + 6));
    const m2 = Math.pow(r2, 240 / veinWidth) * patch * 0.8;
    tmpA[0] = o[0];
    tmpA[1] = o[1];
    tmpA[2] = o[2];
    mix3(o, tmpA, halo, clamp01(h1 * strength));
    tmpA[0] = o[0];
    tmpA[1] = o[1];
    tmpA[2] = o[2];
    mix3(o, tmpA, vein2Col, clamp01(m2 * strength));
    tmpA[0] = o[0];
    tmpA[1] = o[1];
    tmpA[2] = o[2];
    // vein colour drifts between the gold tone and the grey-brown tone
    const tint = fbm(uu, v, 5, 5, 2, seed + 16);
    veinMix[0] = lerp(veinCol[0], vein2Col[0], tint * 0.6);
    veinMix[1] = lerp(veinCol[1], vein2Col[1], tint * 0.6);
    veinMix[2] = lerp(veinCol[2], vein2Col[2], tint * 0.6);
    mix3(o, tmpA, veinMix, clamp01(m1 * 1.3 * strength));
    const fine = fbm(u, v, 160, 160, 2, seed + 9);
    mul3(o, 0.985 + fine * 0.03);
    o[3] = 0.5 - m1 * 0.06;
    o[4] = rough + m1 * 0.12 + (c - 0.5) * 0.06;
  };
}

function woodGrain(x, y, id, seed, o, light, dark, contrast) {
  // x across the grain (in "plank widths"), y along the grain
  const warp = fbmFree(x * 1.3 + id * 7.1, y * 0.9 + id * 3.3, 3, seed);
  const rings = Math.sin((x * 7 + warp * 5.5 + id * 1.7) * 6.2832);
  const fibre = fbmFree(x * 70 + id * 13, y * 2.2, 3, seed + 3);
  const pores = fbmFree(x * 160 + id * 5, y * 9, 2, seed + 5);
  const g = clamp01(0.5 + rings * 0.22 * contrast + (fibre - 0.5) * 0.9 * contrast + (pores - 0.5) * 0.25);
  mix3(o, dark, light, g);
  return g;
}

function genParquet({ light, dark, cols = 16, rows = 2, seed = 1, rough = 0.42, contrast = 1, toneVar = 0.16 }) {
  // straight-laid planks running along v; tile = cols × plank width, rows × plank length
  return (u, v, o) => {
    const cx = u * cols;
    const col = Math.floor(cx);
    const lx = cx - col;
    const off = hash2(col, 3, seed);
    const ly = v * rows + off;
    const row = Math.floor(ly);
    const fy = ly - row;
    const id = hash2(col, mod(row, rows) + 11, seed) * 97;
    const g = woodGrain(lx, fy * 8, id, seed, o, light, dark, contrast);
    const tone = 1 + (hash2(col, mod(row, rows) + 29, seed) - 0.5) * 2 * toneVar;
    mul3(o, tone);
    // joints: micro-bevel + dark hairline
    const ex = Math.min(lx, 1 - lx) * (2.4 / cols) * 100; // cm from the long edge (for tile ≈ 2.4 m)
    const ey = Math.min(fy, 1 - fy) * (2.4 / rows) * 100;
    const e = Math.min(ex, ey);
    const joint = 1 - smooth(0.05, 0.28, e);
    mul3(o, 1 - joint * 0.62);
    o[3] = 0.72 - joint * 0.7 + (g - 0.5) * 0.1 + smooth(0, 1.1, e) * 0.06;
    o[4] = rough + (0.5 - g) * 0.16 + joint * 0.3;
  };
}

function genVeneer({ light, dark, seed = 1, rough = 0.48, contrast = 0.85, fu = 10 }) {
  // continuous vertical-grain veneer (boiserie, doors, cabinet fronts), tileable
  return (u, v, o) => {
    const warp = fbm(u, v, 3, 1, 3, seed) - 0.5;
    const rings = Math.sin((u * fu + warp * 2.6 + fbm(u, v, 2, 2, 2, seed + 1) * 1.5) * 6.2832);
    const fibre = fbm(u, v, 128, 2, 3, seed + 3);
    const pores = fbm(u, v, 256, 12, 2, seed + 5);
    const g = clamp01(0.5 + rings * 0.2 * contrast + (fibre - 0.5) * 0.85 * contrast + (pores - 0.5) * 0.22);
    mix3(o, dark, light, g);
    o[3] = 0.5 + (g - 0.5) * 0.14;
    o[4] = rough + (0.5 - g) * 0.14;
  };
}

function genFluted({ light, dark, flutes = 12, seed = 1, rough = 0.5, gap = 0 }) {
  // fluted / reeded panelling (gap = 0) or separate slats with dark shadow gaps (gap > 0)
  const shadow = [dark[0] * 0.18, dark[1] * 0.16, dark[2] * 0.15];
  return (u, v, o) => {
    const p = frac(u * flutes);
    const id = Math.floor(u * flutes);
    let prof;
    let inGap = 0;
    if (gap > 0) {
      const w = 1 - gap;
      inGap = p > w ? 1 : 0;
      const q = p / w;
      prof = inGap ? 0 : smooth(0, 0.1, q) * smooth(1, 0.9, q);
    } else {
      const q = p * 2 - 1;
      prof = Math.sqrt(Math.max(0, 1 - q * q));
    }
    const fibre = fbm(u, v, flutes * 14, 2, 3, seed + id * 3);
    const tone = 0.9 + 0.2 * hash2(id, 5, seed);
    const g = clamp01(0.5 + (fibre - 0.5) * 1.1);
    mix3(o, dark, light, g);
    mul3(o, tone * (gap > 0 ? 1 : 0.5 + 0.5 * prof));
    if (inGap) {
      o[0] = shadow[0];
      o[1] = shadow[1];
      o[2] = shadow[2];
    }
    o[3] = prof;
    o[4] = inGap ? 0.95 : rough + (0.5 - g) * 0.12;
  };
}

function genTiles({ base, joint, cols, rows, offset = 0.5, seed = 1, toneVar = 0.06, cloud = 0.1, speckle = 0.06, jointW = 0.012, rough = 0.6, bevel = 0.5, tileM = 1.2, aspect = 1 }) {
  // rectangular stone / porcelain / paver fields. jointW in metres, tileM = world size of the texture
  return (u, v, o) => {
    const ry = v * rows;
    const row = Math.floor(ry);
    const cxf = u * cols + (mod(row, 2) ? offset : 0);
    const col = Math.floor(cxf);
    const lx = cxf - col;
    const ly = ry - row;
    const id = hash2(mod(col, cols), mod(row, rows), seed);
    const c = fbmFree(lx * 2 + id * 31, ly * 2 + id * 17, 4, seed + 1);
    const s = fbm(u, v, 128, 128, 2, seed + 4);
    const k = 1 + (id - 0.5) * 2 * toneVar + (c - 0.5) * 2 * cloud + (s - 0.5) * 2 * speckle;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    const ex = Math.min(lx, 1 - lx) * (tileM / cols);
    const ey = Math.min(ly, 1 - ly) * ((tileM * aspect) / rows);
    const e = Math.min(ex, ey);
    const j = 1 - smooth(jointW * 0.4, jointW, e);
    tmpA[0] = o[0];
    tmpA[1] = o[1];
    tmpA[2] = o[2];
    mix3(o, tmpA, joint, j);
    o[3] = 0.7 - j * 0.6 * bevel + (s - 0.5) * 0.08 + (c - 0.5) * 0.06;
    o[4] = rough + j * 0.3 + (c - 0.5) * 0.15 + (s - 0.5) * 0.1;
  };
}

/**
 * Lays a slab grid over any generator: the pattern runs through, thin joints cut it into large
 * format slabs (cols × rows per texture, sizes in metres) — a continuous-vein wall cladding.
 */
function withJoints(gen, { cols = 2, rows = 1, sizeU = 2.4, sizeV = 2.8, jointW = 0.003, joint, tone = 0.025, seed = 1 }) {
  return (u, v, o) => {
    gen(u, v, o);
    const cx = u * cols, cy = v * rows;
    const col = Math.floor(cx), row = Math.floor(cy);
    const lx = cx - col, ly = cy - row;
    // slabs from different blocks: a whisper of tone difference
    mul3(o, 1 + (hash2(mod(col, cols), mod(row, rows), seed) - 0.5) * 2 * tone);
    const e = Math.min(Math.min(lx, 1 - lx) * (sizeU / cols), Math.min(ly, 1 - ly) * (sizeV / rows));
    const j = 1 - smooth(jointW * 0.4, jointW, e);
    if (j > 0) {
      tmpA[0] = o[0];
      tmpA[1] = o[1];
      tmpA[2] = o[2];
      mix3(o, tmpA, joint, j * 0.85);
      o[3] -= j * 0.35;
      o[4] += j * 0.3;
    }
  };
}

function genBoucle({ base, seed = 1 }) {
  return (u, v, o) => {
    const a = fbm(u, v, 56, 56, 2, seed);
    const b = fbm(u, v, 128, 128, 2, seed + 3);
    const nub = smooth(0.3, 0.75, a * 0.6 + b * 0.4);
    const k = 0.8 + 0.24 * nub;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = nub;
    o[4] = 0.95;
  };
}

function genWeave({ base, seed = 1, threads = 90, slub = 0.14 }) {
  // plain-weave linen with slubs
  return (u, v, o) => {
    const a = Math.sin(u * threads * 6.2832);
    const b = Math.sin(v * threads * 6.2832);
    const over = a * b > 0 ? 1 : 0;
    const h = over ? Math.abs(a) : Math.abs(b);
    const sl = fbm(u, v, 6, threads, 3, seed) * 0.5 + fbm(u, v, threads, 6, 3, seed + 2) * 0.5;
    const c = fbm(u, v, 4, 4, 3, seed + 5);
    const k = 0.8 + h * 0.16 + (sl - 0.5) * 2 * slub + (c - 0.5) * 0.08;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = h * 0.7 + sl * 0.3;
    o[4] = 0.92;
  };
}

function genLeather({ base, seed = 1, rough = 0.5 }) {
  return (u, v, o) => {
    const a = fbm(u, v, 56, 56, 2, seed);
    const cell = 1 - Math.abs(a * 2 - 1); // creases between pebbles
    const crease = Math.pow(cell, 6);
    const c = fbm(u, v, 5, 5, 3, seed + 4);
    const k = 0.95 + (c - 0.5) * 0.1 - crease * 0.2;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = 0.7 - crease * 0.6;
    o[4] = rough + crease * 0.25 + (c - 0.5) * 0.1;
  };
}

function genVelvet({ base, seed = 1 }) {
  return (u, v, o) => {
    const c = fbm(u, v, 6, 6, 4, seed);
    const f = fbm(u, v, 160, 160, 2, seed + 2);
    const k = 0.9 + (c - 0.5) * 0.14 + (f - 0.5) * 0.14;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = 0.5 + (f - 0.5) * 0.5;
    o[4] = 0.9;
  };
}

function genRug({ a, b, seed = 1, ribs = 44, shag = 0 }) {
  // flat-woven striped rug (shag = 0) or a deep textured rug (shag = 1)
  return (u, v, o) => {
    const fibre = fbm(u, v, 180, 180, 2, seed);
    if (shag) {
      const n = fbm(u, v, 24, 24, 3, seed + 1);
      const k = 0.72 + 0.36 * n + (fibre - 0.5) * 0.3;
      mix3(o, a, b, smooth(0.3, 0.7, fbm(u, v, 3, 3, 3, seed + 6)));
      mul3(o, k);
      o[3] = n * 0.7 + fibre * 0.3;
    } else {
      const p = frac(v * ribs);
      const rib = Math.floor(v * ribs);
      const prof = Math.sin(p * Math.PI);
      mix3(o, a, b, mod(rib, 4) < 2 ? 0 : 1);
      const wob = fbm(u, v, 30, ribs, 2, seed + 3);
      mul3(o, 0.74 + 0.22 * prof + (fibre - 0.5) * 0.22 + (wob - 0.5) * 0.12);
      o[3] = prof * 0.8 + fibre * 0.2;
    }
    o[4] = 0.97;
  };
}

function genSheer({ seed = 1, folds = 9 }) {
  // sheer curtain: soft vertical folds; alpha is denser where the fabric doubles up
  return (u, v, o) => {
    const w = fbm(u, v, 3, 1, 3, seed);
    const f = Math.sin((u * folds + w * 1.4) * 6.2832);
    const f2 = Math.sin((u * folds * 2.7 + w * 3.1) * 6.2832);
    const fold = f * 0.7 + f2 * 0.3;
    const thread = fbm(u, v, 200, 200, 2, seed + 4);
    const k = 0.86 + fold * 0.1 + (thread - 0.5) * 0.06;
    o[0] = 250 * k;
    o[1] = 247 * k;
    o[2] = 240 * k;
    o[3] = 0.5 + fold * 0.5;
    o[4] = 0.95;
    o[5] = clamp01(0.5 + Math.abs(fold) * 0.3 + (thread - 0.5) * 0.12);
  };
}

function genWater({ seed = 1 }) {
  return (u, v, o) => {
    const a = fbm(u, v, 5, 5, 5, seed);
    const b = fbm(u + a * 0.1, v, 11, 11, 4, seed + 3);
    o[0] = 30;
    o[1] = 78;
    o[2] = 84;
    o[3] = a * 0.6 + b * 0.4;
    o[4] = 0.04;
  };
}

function genFoliage({ a, b, seed = 1 }) {
  // leafy mass: overlapping blobby leaves with light/dark variation
  return (u, v, o) => {
    const n = fbm(u, v, 30, 30, 3, seed);
    const m = fbm(u, v, 72, 72, 2, seed + 3);
    const leaf = smooth(0.25, 0.75, n * 0.55 + m * 0.45);
    const c = fbm(u, v, 3, 3, 3, seed + 6);
    mix3(o, a, b, clamp01(leaf * 0.7 + (c - 0.5) * 0.5));
    mul3(o, 0.78 + leaf * 0.32);
    o[3] = leaf;
    o[4] = 0.72 + (1 - leaf) * 0.2;
  };
}

function genGrass({ a, b, seed = 1, stripes = 0 }) {
  return (u, v, o) => {
    const blades = fbm(u, v, 160, 40, 2, seed);
    const c = fbm(u, v, 4, 4, 4, seed + 2);
    const st = stripes ? (mod(Math.floor(u * stripes), 2) ? 0.06 : -0.06) : 0;
    mix3(o, a, b, clamp01(0.5 + (blades - 0.5) * 1.2 + (c - 0.5) * 0.6 + st * 3));
    mul3(o, 0.88 + blades * 0.2 + st);
    o[3] = blades;
    o[4] = 0.92;
  };
}

function genAsphalt({ base, seed = 1 }) {
  return (u, v, o) => {
    const g = fbm(u, v, 120, 120, 3, seed);
    const c = fbm(u, v, 4, 4, 4, seed + 3);
    const stone = smooth(0.62, 0.7, fbm(u, v, 70, 70, 2, seed + 7));
    const k = 0.85 + (g - 0.5) * 0.4 + (c - 0.5) * 0.25 + stone * 0.35;
    o[0] = base[0] * k;
    o[1] = base[1] * k;
    o[2] = base[2] * k;
    o[3] = g * 0.6 + stone * 0.4;
    o[4] = 0.9 - stone * 0.15;
  };
}

// name → { gen: () => generator, res: multiplier of cfg.textureSize, normal: strength, wrap, alpha }
const TEX = {
  terracottaFins: { gen: () => genRibbed({ base: hex(0xa86a4c), ribs: 6, seed: 11 }), normal: 2.4 },
  terracotta: { gen: () => genSpeckle({ base: hex(0xa3684b), vary: 0.07, cloud: 0.14, freq: 128, bump: 0.5, rough: 0.82, seed: 12 }), normal: 0.45 },
  bronze: { gen: () => genBrushed({ base: hex(0x9b7650), seed: 21, streak: 0.07 }), normal: 0.5 },
  brass: { gen: () => genBrushed({ base: hex(0xc9a56a), seed: 22, rough: 0.28, streak: 0.05 }), normal: 0.35 },
  blackMetal: { gen: () => genSpeckle({ base: hex(0x2c2c2e), vary: 0.1, cloud: 0.1, freq: 128, bump: 0.3, rough: 0.5, roughVar: 0.08, seed: 23 }), normal: 0.35 },
  steel: { gen: () => genBrushed({ base: hex(0xb9bcc0), seed: 24, rough: 0.3, streak: 0.1 }), normal: 0.35 },
  travertine: { gen: () => genTravertine({ seed: 31 }), normal: 1.1, res: 2 },
  marbleLight: {
    gen: () => genMarble({ base: hex(0xf3f0ea), cloudCol: hex(0xdcd8d0), veinCol: hex(0x94703f), vein2Col: hex(0x8f877c), seed: 41, veinScale: 3 }),
    normal: 0.25,
    res: 2,
  },
  marbleBookmatch: {
    gen: () => genMarble({ base: hex(0xf4f1eb), cloudCol: hex(0xe0dbd1), veinCol: hex(0x9a6f35), vein2Col: hex(0x90887c), seed: 47, veinScale: 1.2, shear: 0.7, veinWidth: 2.2, cloud: 0.4, strength: 1.15 }),
    normal: 0.25,
    res: 2,
    wrap: THREE.MirroredRepeatWrapping,
  },
  marbleDark: {
    gen: () => genMarble({ base: hex(0x7c7a75), cloudCol: hex(0x565552), veinCol: hex(0xcfc8ba), vein2Col: hex(0xa29d93), seed: 43, veinScale: 3, veinWidth: 0.9, rough: 0.24, cloud: 0.9, strength: 0.5 }),
    normal: 0.3,
    res: 2,
  },
  // bathroom cladding: honed, lightly veined stone in full-height slabs 1.2 m wide
  bathStone: {
    gen: () =>
      withJoints(
        genMarble({ base: hex(0xddd5c8), cloudCol: hex(0xcdc4b6), veinCol: hex(0xf0ebe3), vein2Col: hex(0xa99f90), seed: 45, veinScale: 2, veinWidth: 1.25, rough: 0.32, cloud: 0.6, strength: 0.4 }),
        { joint: hex(0xa69d8f), seed: 45 },
      ),
    normal: 0.3,
    res: 2,
  },
  bathStoneDark: {
    gen: () =>
      withJoints(
        genMarble({ base: hex(0x6b6965), cloudCol: hex(0x55534f), veinCol: hex(0xa39d92), vein2Col: hex(0x8b867e), seed: 46, veinScale: 2, veinWidth: 0.9, rough: 0.32, cloud: 0.75, strength: 0.3 }),
        { joint: hex(0x3c3a37), seed: 46 },
      ),
    normal: 0.3,
    res: 2,
  },
  oakParquet: { gen: () => genParquet({ light: hex(0xc8a47c), dark: hex(0x9c7a56), seed: 51, rough: 0.44 }), normal: 0.9, res: 2 },
  walnutParquet: { gen: () => genParquet({ light: hex(0x9a6a44), dark: hex(0x5e3d27), seed: 52, rough: 0.42, contrast: 1.1 }), normal: 0.9, res: 2 },
  darkParquet: { gen: () => genParquet({ light: hex(0x5f4a3b), dark: hex(0x32261f), seed: 53, rough: 0.4, contrast: 1.0, toneVar: 0.2 }), normal: 0.9, res: 2 },
  oakVeneer: { gen: () => genVeneer({ light: hex(0xc79b6b), dark: hex(0x9c7146), seed: 61 }), normal: 0.5 },
  walnutVeneer: { gen: () => genVeneer({ light: hex(0x8d5f3c), dark: hex(0x553623), seed: 62, contrast: 1 }), normal: 0.5 },
  darkVeneer: { gen: () => genVeneer({ light: hex(0x4a372b), dark: hex(0x241a14), seed: 63, contrast: 1 }), normal: 0.5 },
  flutedOak: { gen: () => genFluted({ light: hex(0xc49868), dark: hex(0x8e653e), flutes: 12, seed: 71 }), normal: 3.2 },
  flutedWalnut: { gen: () => genFluted({ light: hex(0x7c5234), dark: hex(0x40291b), flutes: 12, seed: 72 }), normal: 3.2 },
  timberSlats: { gen: () => genFluted({ light: hex(0xc59a6a), dark: hex(0x93693f), flutes: 10, gap: 0.34, seed: 73 }), normal: 3.0 },
  timberSlatsDark: { gen: () => genFluted({ light: hex(0x5b4130), dark: hex(0x2c1e16), flutes: 10, gap: 0.34, seed: 74 }), normal: 3.0 },
  porcelain: {
    gen: () => genTiles({ base: hex(0xa9a59e), joint: hex(0x6f6c67), cols: 1, rows: 1, offset: 0, seed: 81, cloud: 0.12, speckle: 0.05, jointW: 0.004, rough: 0.5, tileM: 1.2 }),
    normal: 0.5,
    res: 2,
  },
  porcelainDark: {
    gen: () => genTiles({ base: hex(0x5e5c59), joint: hex(0x33322f), cols: 1, rows: 1, offset: 0, seed: 82, cloud: 0.16, speckle: 0.06, jointW: 0.004, rough: 0.45, tileM: 1.2 }),
    normal: 0.5,
    res: 2,
  },
  stonePaving: {
    gen: () => genTiles({ base: hex(0xb9b2a5), joint: hex(0x6b655b), cols: 2, rows: 4, seed: 83, toneVar: 0.07, cloud: 0.1, speckle: 0.09, jointW: 0.01, rough: 0.78, tileM: 2.4 }),
    normal: 1.0,
    res: 2,
  },
  plazaBrick: {
    gen: () => genTiles({ base: hex(0x86564a), joint: hex(0x4a332c), cols: 6, rows: 12, seed: 84, toneVar: 0.1, cloud: 0.12, speckle: 0.1, jointW: 0.006, rough: 0.85, tileM: 1.2 }),
    normal: 1.2,
    res: 2,
  },
  plazaGrey: {
    gen: () => genTiles({ base: hex(0x8f8c86), joint: hex(0x4c4a46), cols: 6, rows: 12, seed: 85, toneVar: 0.12, cloud: 0.1, speckle: 0.1, jointW: 0.006, rough: 0.85, tileM: 1.2 }),
    normal: 1.2,
    res: 2,
  },
  plaster: { gen: () => genSpeckle({ base: hex(0xece7de), vary: 0.025, cloud: 0.03, freq: 96, bump: 0.5, rough: 0.9, roughVar: 0.05, seed: 91 }), normal: 0.35 },
  plasterGreige: { gen: () => genSpeckle({ base: hex(0xb3aa9c), vary: 0.03, cloud: 0.05, freq: 96, bump: 0.5, rough: 0.9, roughVar: 0.05, seed: 92 }), normal: 0.35 },
  concrete: { gen: () => genSpeckle({ base: hex(0x9a968f), vary: 0.05, cloud: 0.16, freq: 128, bump: 0.6, rough: 0.82, roughVar: 0.1, seed: 93 }), normal: 0.35 },
  boucle: { gen: () => genBoucle({ base: hex(0xe6dccb), seed: 101 }), normal: 1.6 },
  linen: { gen: () => genWeave({ base: hex(0xcbb99c), seed: 102 }), normal: 0.9 },
  linenDark: { gen: () => genWeave({ base: hex(0x6d5544), seed: 103 }), normal: 0.9 },
  linenSage: { gen: () => genWeave({ base: hex(0x7f8562), seed: 104 }), normal: 0.9 },
  linenGrey: { gen: () => genWeave({ base: hex(0x7d7b78), seed: 105 }), normal: 0.9 },
  leather: { gen: () => genLeather({ base: hex(0x8c6040), seed: 111 }), normal: 0.9 },
  leatherDark: { gen: () => genLeather({ base: hex(0x33261f), seed: 112, rough: 0.45 }), normal: 0.9 },
  velvetBurgundy: { gen: () => genVelvet({ base: hex(0x7c3d47), seed: 113 }), normal: 0.5 },
  velvetTeal: { gen: () => genVelvet({ base: hex(0x1f5a58), seed: 114 }), normal: 0.5 },
  rug: { gen: () => genRug({ a: hex(0xd3c8b5), b: hex(0x9d9282), seed: 121 }), normal: 1.4 },
  rugGrey: { gen: () => genRug({ a: hex(0x9a9792), b: hex(0x76736f), seed: 122, shag: 1 }), normal: 1.6 },
  sheer: { gen: () => genSheer({ seed: 131 }), normal: 1.2, alpha: true },
  water: { gen: () => genWater({ seed: 141 }), normal: 1.3 },
  foliage: { gen: () => genFoliage({ a: hex(0x2a4424), b: hex(0x5f7f36), seed: 151 }), normal: 1.4 },
  foliageDark: { gen: () => genFoliage({ a: hex(0x1c3320), b: hex(0x3f6234), seed: 152 }), normal: 1.4 },
  foliageLight: { gen: () => genFoliage({ a: hex(0x4c6e2c), b: hex(0x8fa650), seed: 153 }), normal: 1.4 },
  lavender: { gen: () => genFoliage({ a: hex(0x4f5a45), b: hex(0x8a74b8), seed: 154 }), normal: 1.4 },
  grass: { gen: () => genGrass({ a: hex(0x3d5f2a), b: hex(0x7c9a45), seed: 161 }), normal: 0.9 },
  puttingGreen: { gen: () => genGrass({ a: hex(0x3f7a3c), b: hex(0x5e9a4c), seed: 162, stripes: 8 }), normal: 0.3 },
  soil: { gen: () => genAsphalt({ base: hex(0x3d2f25), seed: 171 }), normal: 1.0 },
  asphalt: { gen: () => genAsphalt({ base: hex(0x3a3a3c), seed: 172 }), normal: 0.45 },
  rubber: { gen: () => genAsphalt({ base: hex(0x2b2c2e), seed: 173 }), normal: 0.5 },
  bark: { gen: () => genVeneer({ light: hex(0x75624f), dark: hex(0x332820), seed: 181, rough: 0.92, contrast: 1.3, fu: 9 }), normal: 2.2 },
};

/** Cached { map, normalMap, roughnessMap } for a texture set name (see TEXTURE_NAMES). */
export function getTextureSet(name) {
  const def = TEX[name];
  if (!def) return null;
  const size = Math.min(1024, Math.max(64, Math.round(cfg.textureSize * (def.res || 1))));
  const key = `${name}@${size}`;
  let set = textureCache.get(key);
  if (!set) {
    set = bake(def.gen(), size, { normalStrength: def.normal ?? 1, wrap: def.wrap, alpha: def.alpha });
    textureCache.set(key, set);
  }
  return set;
}

// ───────────────────────────────────────── material defs ────────────────────────────────────────
// tile = world size in metres of one texture repeat ([u, v] or a single number).
const P = 'physical';
const DEFS = {
  // façade / exterior
  terracottaFins: { tex: 'terracottaFins', tile: 0.6, normalScale: 1.2 },
  terracotta: { tex: 'terracotta', tile: 1.5, normalScale: 0.8 },
  bronze: { tex: 'bronze', tile: 1.2, metalness: 1, normalScale: 0.5, envMapIntensity: 1.2 },
  brass: { tex: 'brass', tile: 0.8, metalness: 1, normalScale: 0.35, envMapIntensity: 1.2 },
  blackMetal: { tex: 'blackMetal', tile: 0.8, metalness: 0.6, normalScale: 0.3 },
  steel: { tex: 'steel', tile: 0.8, metalness: 1, normalScale: 0.3 },
  chrome: { color: 0xe6e8ea, metalness: 1, roughness: 0.06 },
  concrete: { tex: 'concrete', tile: 2.4, normalScale: 0.7 },
  stonePaving: { tex: 'stonePaving', tile: 2.4, normalScale: 0.8 },
  plazaBrick: { tex: 'plazaBrick', tile: 1.2, normalScale: 0.9 },
  plazaGrey: { tex: 'plazaGrey', tile: 1.2, normalScale: 0.9 },
  asphalt: { tex: 'asphalt', tile: 3, normalScale: 0.8 },
  soil: { tex: 'soil', tile: 1, normalScale: 1 },
  grass: { tex: 'grass', tile: 2, normalScale: 0.8 },
  puttingGreen: { tex: 'puttingGreen', tile: 4, normalScale: 0.3 },
  foliage: { tex: 'foliage', tile: 1.2, normalScale: 1, side: THREE.DoubleSide },
  foliageDark: { tex: 'foliageDark', tile: 1.2, normalScale: 1, side: THREE.DoubleSide },
  foliageLight: { tex: 'foliageLight', tile: 1.2, normalScale: 1, side: THREE.DoubleSide },
  lavender: { tex: 'lavender', tile: 0.8, normalScale: 1, side: THREE.DoubleSide },
  bark: { tex: 'bark', tile: [0.6, 1.2], normalScale: 1.4 },
  // stone
  travertine: { tex: 'travertine', tile: 1.6, normalScale: 0.9 },
  marbleLight: { type: P, tex: 'marbleLight', tile: 2.4, normalScale: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.12 },
  marbleBookmatch: { type: P, tex: 'marbleBookmatch', tile: [1.6, 3.2], normalScale: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.1 },
  marbleDark: { type: P, tex: 'marbleDark', tile: 2.4, normalScale: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.18 },
  bathStone: { type: P, tex: 'bathStone', tile: [2.4, 2.8], normalScale: 0.3, clearcoat: 0.22, clearcoatRoughness: 0.3 },
  bathStoneDark: { type: P, tex: 'bathStoneDark', tile: [2.4, 2.8], normalScale: 0.3, clearcoat: 0.22, clearcoatRoughness: 0.3 },
  porcelain: { tex: 'porcelain', tile: 1.2, normalScale: 0.5 },
  porcelainDark: { tex: 'porcelainDark', tile: 1.2, normalScale: 0.5 },
  // wood
  oakParquet: { tex: 'oakParquet', tile: 2.4, normalScale: 0.7 },
  walnutParquet: { tex: 'walnutParquet', tile: 2.4, normalScale: 0.7 },
  darkParquet: { tex: 'darkParquet', tile: 2.4, normalScale: 0.7 },
  oakVeneer: { tex: 'oakVeneer', tile: [1.2, 2.4], normalScale: 0.4 },
  walnutVeneer: { tex: 'walnutVeneer', tile: [1.2, 2.4], normalScale: 0.4 },
  darkVeneer: { tex: 'darkVeneer', tile: [1.2, 2.4], normalScale: 0.4 },
  flutedOak: { tex: 'flutedOak', tile: [0.6, 2.4], normalScale: 1.4 },
  flutedWalnut: { tex: 'flutedWalnut', tile: [0.6, 2.4], normalScale: 1.4 },
  timberSlats: { tex: 'timberSlats', tile: [0.6, 2.4], normalScale: 1.5 },
  timberSlatsDark: { tex: 'timberSlatsDark', tile: [0.6, 2.4], normalScale: 1.5 },
  // walls / paint
  plaster: { tex: 'plaster', tile: 2, normalScale: 0.14 },
  plasterGreige: { tex: 'plasterGreige', tile: 2, normalScale: 0.14 },
  ceiling: { tex: 'plaster', tile: 2, normalScale: 0.06, color: 0xffffff },
  lacquerWhite: { type: P, color: 0xf1eee8, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 },
  lacquerDark: { type: P, color: 0x26221f, roughness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.25 },
  ceramic: { type: P, color: 0xf6f5f2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 },
  // textiles
  boucle: { type: P, tex: 'boucle', tile: 0.5, normalScale: 0.55, sheen: 0.8, sheenRoughness: 0.7, sheenColor: 0xfff4e2 },
  linen: { type: P, tex: 'linen', tile: 0.35, normalScale: 0.8, sheen: 0.4, sheenRoughness: 0.8, sheenColor: 0xf3e6cf },
  linenDark: { type: P, tex: 'linenDark', tile: 0.35, normalScale: 0.8, sheen: 0.3, sheenRoughness: 0.8, sheenColor: 0xbfa58d },
  linenSage: { type: P, tex: 'linenSage', tile: 0.35, normalScale: 0.8, sheen: 0.3, sheenRoughness: 0.8, sheenColor: 0xcdd3ac },
  linenGrey: { type: P, tex: 'linenGrey', tile: 0.35, normalScale: 0.8, sheen: 0.3, sheenRoughness: 0.8, sheenColor: 0xcfcdc9 },
  leather: { tex: 'leather', tile: 0.4, normalScale: 0.6 },
  leatherDark: { tex: 'leatherDark', tile: 0.4, normalScale: 0.6 },
  velvetBurgundy: { type: P, tex: 'velvetBurgundy', tile: 0.6, normalScale: 0.4, sheen: 0.6, sheenRoughness: 0.5, sheenColor: 0xb87882 },
  velvetTeal: { type: P, tex: 'velvetTeal', tile: 0.6, normalScale: 0.4, sheen: 0.6, sheenRoughness: 0.5, sheenColor: 0x5e9a96 },
  rug: { tex: 'rug', tile: 1, normalScale: 1.2 },
  rugGrey: { tex: 'rugGrey', tile: 1, normalScale: 1.4 },
  sheer: {
    tex: 'sheer',
    tile: [1.2, 3],
    normalScale: 0.6,
    transparent: true,
    opacity: 0.9,
    alphaFromMap: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    emissive: 0xfff1dc,
    emissiveIntensity: 0.12,
  },
  // glass / water / light
  glass: { type: P, glass: { tint: 0xf2f7f6, opacity: 0.14, roughness: 0.03, thickness: 0.02 } },
  glassTinted: { type: P, glass: { tint: 0xbfd0cf, opacity: 0.28, roughness: 0.04, thickness: 0.02 } },
  showerGlass: { type: P, glass: { tint: 0xdcebe6, opacity: 0.24, roughness: 0.03, thickness: 0.02 } },
  glassEdge: { color: 0x7f9d95, roughness: 0.2, transparent: true, opacity: 0.75, depthWrite: false },
  glassRibbed: { type: P, glass: { tint: 0xeef2ee, opacity: 0.4, roughness: 0.35, thickness: 0.04 }, tex: 'timberSlats', normalOnly: true, tile: [0.25, 2.4], normalScale: 0.5 },
  mirror: { color: 0xf4f6f6, metalness: 1, roughness: 0.03, envMapIntensity: 1.3 },
  water: { type: P, tex: 'water', tile: 4, normalOnly: true, normalScale: 0.7, color: 0x1f5a5e, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.88, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, animated: [0.02, 0.012] },
  rubber: { tex: 'rubber', tile: 1.5, normalScale: 0.4 },
  ledWarm: { type: 'basic', color: 0xffd9a8, intensity: 3.2 },
  ledNeutral: { type: 'basic', color: 0xfff1e0, intensity: 3.2 },
  windowGlow: { type: 'basic', color: 0xffc98a, intensity: 2.2 },
};

/**
 * Mood roles: semantic slots that change with the finishes mood.
 * Chiaro = white veined marble, natural oak, white kitchen (dossier img-001 / img-014).
 * Scuro  = dark wood, grey stone, dark parquet (dossier img-012 / img-013 / img-015).
 */
export const MOOD_ROLES = {
  chiaro: {
    floor: 'oakParquet',
    wall: 'plaster',
    ceiling: 'ceiling',
    featureWall: 'marbleBookmatch',
    joinery: 'oakVeneer', // boiserie, niches, wardrobes, doors
    fluted: 'flutedOak',
    slats: 'timberSlats',
    door: 'lacquerWhite',
    kitchenBase: 'lacquerWhite',
    kitchenWall: 'timberSlats',
    kitchenTall: 'oakVeneer',
    counter: 'marbleLight',
    backsplash: 'marbleLight',
    kitchenFloor: 'oakParquet',
    bathFloor: 'travertine',
    bathWall: 'bathStone',
    vanity: 'oakVeneer',
    sofa: 'boucle',
    cushion: 'linenDark',
    cushionAlt: 'linen',
    accent: 'velvetBurgundy',
    bedding: 'linen',
    headboard: 'boucle',
    rug: 'rug',
    curtain: 'sheer',
    tableTop: 'marbleLight',
    tableBase: 'blackMetal',
    chair: 'leather',
    shelf: 'blackMetal',
    metal: 'bronze',
    frame: 'blackMetal', // window frames
    led: 'ledWarm',
    terraceFloor: 'stonePaving',
    outdoorFabric: 'linenGrey',
  },
  scuro: {
    floor: 'darkParquet',
    wall: 'plasterGreige',
    ceiling: 'ceiling',
    featureWall: 'flutedWalnut',
    joinery: 'darkVeneer',
    fluted: 'flutedWalnut',
    slats: 'timberSlatsDark',
    door: 'darkVeneer',
    kitchenBase: 'darkVeneer',
    kitchenWall: 'glassTinted',
    kitchenTall: 'darkVeneer',
    counter: 'marbleDark',
    backsplash: 'marbleDark',
    kitchenFloor: 'porcelain',
    bathFloor: 'porcelainDark',
    bathWall: 'bathStoneDark',
    vanity: 'darkVeneer',
    sofa: 'linen',
    cushion: 'linenSage',
    cushionAlt: 'leather',
    accent: 'velvetTeal',
    bedding: 'linenGrey',
    headboard: 'leatherDark',
    rug: 'rugGrey',
    curtain: 'sheer',
    tableTop: 'marbleDark',
    tableBase: 'blackMetal',
    chair: 'leatherDark',
    shelf: 'blackMetal',
    metal: 'blackMetal',
    frame: 'blackMetal',
    led: 'ledWarm',
    terraceFloor: 'stonePaving',
    outdoorFabric: 'linenGrey',
  },
};

export const MOODS = Object.keys(MOOD_ROLES);
export const ROLE_NAMES = Object.keys(MOOD_ROLES.chiaro);
export const MATERIAL_NAMES = Object.keys(DEFS);
export const TEXTURE_NAMES = Object.keys(TEX);

/** Concrete material name for a role (or the name itself when it already is a material). */
export function resolveMaterialName(name, mood = 'chiaro') {
  if (DEFS[name]) return name;
  const roles = MOOD_ROLES[mood] || MOOD_ROLES.chiaro;
  return roles[name] || MOOD_ROLES.chiaro[name] || null;
}

/** { name, tile:[u,v] (metres), textured, transparent } for a material or role. */
export function materialInfo(name, mood) {
  const resolved = resolveMaterialName(name, mood);
  const def = DEFS[resolved];
  if (!def) return null;
  const t = def.tile || 1;
  return { name: resolved, tile: Array.isArray(t) ? t : [t, t], textured: !!def.tex, transparent: !!(def.transparent || def.glass) };
}

const materialCache = new Map();
const animated = [];

function applyGlass(m, g) {
  m.color.set(g.tint);
  m.roughness = g.roughness;
  m.metalness = 0;
  m.ior = 1.5;
  m.envMapIntensity = 1.4 * cfg.envMapIntensity;
  m.specularIntensity = 1;
  if (cfg.transmission) {
    m.transmission = 1 - Math.min(0.6, g.opacity * 0.8);
    m.thickness = g.thickness;
    m.transparent = false;
    m.opacity = 1;
    m.depthWrite = true;
  } else {
    m.transmission = 0;
    m.transparent = true;
    m.opacity = g.opacity;
    m.depthWrite = false;
  }
  m.needsUpdate = true;
}

function cloneTex(t, tile, wrapOverride) {
  const c = t.clone();
  const tu = Array.isArray(tile) ? tile[0] : tile;
  const tv = Array.isArray(tile) ? tile[1] : tile;
  c.repeat.set(1 / tu, 1 / tv);
  if (wrapOverride) c.wrapS = c.wrapT = wrapOverride;
  c.needsUpdate = true;
  return c;
}

function build(name, def, opts) {
  const d = { ...def, ...opts };
  let m;
  if (d.type === 'basic') {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(d.color).multiplyScalar(d.intensity || 1), toneMapped: true });
    m.name = name;
    return m;
  }
  m = d.type === P ? new THREE.MeshPhysicalMaterial() : new THREE.MeshStandardMaterial();
  m.name = name;
  m.color.set(d.color != null ? d.color : 0xffffff);
  m.metalness = d.metalness ?? 0;
  m.roughness = d.roughness ?? (d.tex && !d.normalOnly ? 1 : 0.5);
  m.envMapIntensity = (d.envMapIntensity ?? 1) * cfg.envMapIntensity;
  if (d.tex) {
    const set = getTextureSet(d.tex);
    const tile = d.tile || 1;
    if (!d.normalOnly) {
      m.map = cloneTex(set.map, tile);
      m.roughnessMap = cloneTex(set.roughnessMap, tile);
    }
    m.normalMap = cloneTex(set.normalMap, tile);
    const ns = d.normalScale ?? 1;
    m.normalScale.set(ns, ns);
  }
  if (d.glass) {
    m.userData.glass = d.glass;
    applyGlass(m, d.glass);
  }
  if (d.type === P && !d.glass) {
    if (d.clearcoat != null) {
      m.clearcoat = d.clearcoat;
      m.clearcoatRoughness = d.clearcoatRoughness ?? 0.1;
    }
    if (d.sheen != null) {
      m.sheen = d.sheen;
      m.sheenRoughness = d.sheenRoughness ?? 0.6;
      m.sheenColor.set(d.sheenColor ?? 0xffffff);
    }
  }
  if (d.transparent) {
    m.transparent = true;
    m.opacity = d.opacity ?? 1;
  }
  if (d.depthWrite != null) m.depthWrite = d.depthWrite;
  if (d.side != null) m.side = d.side;
  if (d.emissive != null) {
    m.emissive.set(d.emissive);
    m.emissiveIntensity = d.emissiveIntensity ?? 1;
  }
  if (d.animated) animated.push({ m, speed: d.animated });
  m.userData.tile = Array.isArray(d.tile) ? d.tile : [d.tile || 1, d.tile || 1];
  m.userData.materialName = name;
  return m;
}

/**
 * getMaterial(name, mood = 'chiaro', opts?) → THREE.Material (shared, cached)
 *  name: a concrete material (MATERIAL_NAMES) or a mood role (ROLE_NAMES)
 *  opts (optional → returns a cached variant): { color, tile, roughness, metalness, opacity,
 *        side, emissive, emissiveIntensity, envMapIntensity, key }
 * Unknown names return a visible magenta debug material and warn once.
 */
export function getMaterial(name, mood = 'chiaro', opts) {
  const resolved = resolveMaterialName(name, mood);
  if (!resolved) {
    if (!materialCache.has('__missing')) {
      materialCache.set('__missing', new THREE.MeshStandardMaterial({ color: 0xff00ff, roughness: 0.6, name: 'missing' }));
    }
    if (!warned.has(name)) {
      warned.add(name);
      console.warn(`[materials] materiale/ruolo sconosciuto: "${name}"`);
    }
    return materialCache.get('__missing');
  }
  const key = opts ? `${resolved}|${opts.key || JSON.stringify(opts)}` : resolved;
  let m = materialCache.get(key);
  if (!m) {
    m = build(resolved, DEFS[resolved], opts || {});
    materialCache.set(key, m);
  }
  return m;
}
const warned = new Set();

/** Sets mesh.material = getMaterial(role, mood) and remembers the role for applyMood(). */
export function tagRole(mesh, role, mood = 'chiaro', opts) {
  mesh.userData.role = role;
  if (opts) mesh.userData.roleOpts = opts;
  mesh.material = getMaterial(role, mood, opts);
  return mesh;
}

/** Live finishes switch: re-resolves the material of every mesh tagged with userData.role. */
export function applyMood(root, mood) {
  let n = 0;
  root.traverse((o) => {
    if (o.isMesh && o.userData.role) {
      o.material = getMaterial(o.userData.role, mood, o.userData.roleOpts);
      n++;
    }
  });
  return n;
}

/** Scales the UVs of a three.js primitive (0..1) to metres: uvMetres(new PlaneGeometry(4, 3), 4, 3). */
export function uvMetres(geometry, su, sv = su) {
  const uv = geometry.attributes.uv;
  if (!uv) return geometry;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geometry;
}

/** Per-frame material animation (water ripples). Register once: app.addUpdate(updateMaterials). */
export function updateMaterials(dt) {
  for (const a of animated) {
    if (a.m.normalMap) {
      a.m.normalMap.offset.x += a.speed[0] * dt;
      a.m.normalMap.offset.y += a.speed[1] * dt;
    }
  }
}

/** Pre-generates the textures of the given materials/roles (call during the loader). */
export function warmMaterials(names = MATERIAL_NAMES, mood = 'chiaro') {
  for (const n of names) getMaterial(n, mood);
}

/** Scene-wide reflection strength for every library material (e.g. dim inside rooms). */
export function setEnvIntensity(v) {
  const k = v / (cfg.envMapIntensity || 1);
  cfg.envMapIntensity = v;
  for (const m of materialCache.values()) if ('envMapIntensity' in m) m.envMapIntensity *= k;
}

export function disposeMaterials() {
  for (const m of materialCache.values()) {
    for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose?.();
    m.dispose();
  }
  materialCache.clear();
  animated.length = 0;
  for (const set of textureCache.values()) for (const t of Object.values(set)) t?.dispose?.();
  textureCache.clear();
}

export default {
  configureMaterials,
  getMaterial,
  getTextureSet,
  resolveMaterialName,
  materialInfo,
  tagRole,
  applyMood,
  uvMetres,
  updateMaterials,
  warmMaterials,
  setEnvIntensity,
  disposeMaterials,
  MOOD_ROLES,
  MOODS,
  ROLE_NAMES,
  MATERIAL_NAMES,
  TEXTURE_NAMES,
};
