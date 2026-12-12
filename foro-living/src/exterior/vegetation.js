// Instanced plant kit: shrubs, cascading plants, small trees, umbrella pines, lavender, grass, hedges,
// olives, ferns. Every plant is a cluster of alpha-tested leaf cards (plus trunk / branches in the
// same geometry) drawn from ONE procedural leaf atlas, with baked ambient occlusion, per-instance
// colour variation, soft wrap + translucent lighting and wind sway in the vertex shader.
//
// Sharing: the atlas, the two materials and the plant geometries are module-level and shared by
// every kit (the site, the building, each built apartment), so a kit costs only its instance
// buffers: one draw call per plant kind/variant in use (12 at most).
//
// Real-world default sizes at scale = 1 (origin = where the plant meets the ground / soil):
//   shrub      0.9 m wide × 0.85 m tall   rounded evergreen shrub (variant B has white blossoms)
//   cascade    1.1 m wide, hangs 1.0 m BELOW the origin and mounds 0.3 m above it. Origin = planter
//              edge (top of the rim); the plant hangs on the local +Z side, so `rotation` (around Y)
//              must turn +Z outwards. scale 0.6…1.5 → hangs 0.6…1.5 m ([sx, sy, sz] also accepted).
//   tree       4.2 m tall, crown ⌀ 3.0 m, clear trunk 1.7 m (small deciduous roof / terrace tree;
//              scale 0.75…1.2 → 3…5 m; scale 1.8 gives an 8 m street tree)
//   pine       16 m tall umbrella pine, flat crown ⌀ 12.5 m, bare slightly curved trunk up to 11 m
//              (scale 0.75…1.25 → 12…20 m)
//   lavender   0.7 m wide × 0.55 m tall mound with violet flower spikes
//   grassTuft  0.6 m wide × 0.5 m tall ornamental grass
//   hedge      1.0 m long (local X) × 0.6 m deep × 0.9 m tall clipped segment; chain them along a line
//   olive      3.6 m tall, silvery crown ⌀ 3.2 m, gnarled trunk
//   fern       1.2 m wide × 0.6 m tall rosette of arching fronds
//   oak        8 m tall evergreen street / park tree (holm oak), dense crown ⌀ 6.5 m, clear trunk 2.8 m
//              (use this, not a scaled-up `tree`, for anything taller than about 5 m)
import * as THREE from 'three';

export const PLANT_KINDS = ['shrub', 'cascade', 'tree', 'pine', 'lavender', 'grassTuft', 'hedge', 'olive', 'fern', 'oak'];

/** Nominal size of each kind at scale 1, metres: [width, height above origin, depth below origin]. */
export const PLANT_SIZES = {
  shrub: [0.9, 0.85, 0],
  cascade: [1.1, 0.3, 1.0],
  tree: [3.0, 4.2, 0],
  pine: [12.5, 16, 0],
  lavender: [0.7, 0.55, 0],
  grassTuft: [0.6, 0.5, 0],
  hedge: [1.0, 0.9, 0],
  olive: [3.2, 3.6, 0],
  fern: [1.2, 0.6, 0],
  oak: [6.5, 8, 0],
};

// ── shared wind / light state (one clock for every kit) ────────────────────────────────────────
const WIND = { time: { value: 0 }, strength: { value: 1 } };
/** Wind strength multiplier for every kit (1 = light breeze). */
export function setWind(strength) {
  WIND.strength.value = strength;
}

// ── tiny deterministic helpers ──────────────────────────────────────────────────────────────────
function mulberry(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash01 = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ── leaf atlas (4 × 4 tiles) ────────────────────────────────────────────────────────────────────
const TILE = { shrubA: 0, leafB: 1, pine: 2, lavender: 3, grass: 4, cascade: 5, fern: 6, olive: 7, bark: 8, hedge: 9, shrubB: 10, barkGrey: 11 };
const GRID = 4;
let atlas = null;

function leafShape(g, len, wid) {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.8, 0, -len);
  g.bezierCurveTo(-wid * 0.9, -len * 0.8, -wid, -len * 0.25, 0, 0);
  g.closePath();
}
function drawLeaf(g, x, y, ang, len, wid, h, s, l, rib = true) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  const grad = g.createLinearGradient(0, 0, 0, -len);
  grad.addColorStop(0, `hsl(${h},${s}%,${l * 0.72}%)`);
  grad.addColorStop(0.6, `hsl(${h + 4},${s}%,${l}%)`);
  grad.addColorStop(1, `hsl(${h + 9},${s + 4}%,${l * 1.14}%)`);
  g.fillStyle = grad;
  leafShape(g, len, wid);
  g.fill();
  if (rib) {
    g.strokeStyle = `hsla(${h + 12},${s}%,${Math.min(l * 1.5, 80)}%,0.5)`;
    g.lineWidth = Math.max(0.6, len * 0.035);
    g.beginPath();
    g.moveTo(0, -len * 0.05);
    g.lineTo(0, -len * 0.92);
    g.stroke();
  }
  g.restore();
}
// darken what is already drawn so later (front) leaves read in front
function shade(g, x, y, s, a) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(6,14,6,${a})`;
  g.fillRect(x, y, s, s);
  g.restore();
}

const TILE_PAINTERS = {
  // rounded cluster of ovate leaves on short twigs growing from the bottom centre
  [TILE.shrubA]: (g, x, y, s, r) => broadleaf(g, x, y, s, r, { hue: 104, sat: 40, lum: 30, leaf: 0.115, n: 150, flowers: 0 }),
  [TILE.shrubB]: (g, x, y, s, r) => broadleaf(g, x, y, s, r, { hue: 92, sat: 36, lum: 33, leaf: 0.1, n: 150, flowers: 26 }),
  [TILE.leafB]: (g, x, y, s, r) => broadleaf(g, x, y, s, r, { hue: 88, sat: 44, lum: 34, leaf: 0.085, n: 120, flowers: 0, airy: true }),
  [TILE.olive]: (g, x, y, s, r) => broadleaf(g, x, y, s, r, { hue: 86, sat: 16, lum: 44, leaf: 0.11, n: 130, flowers: 0, narrow: true, airy: true }),
  [TILE.hedge]: (g, x, y, s, r) => {
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < 260; i++) {
        const px = x + s * (0.04 + r() * 0.92);
        const py = y + s * (0.04 + r() * 0.92);
        drawLeaf(g, px, py, r() * 6.28, s * (0.05 + r() * 0.03), s * 0.022, 100 + r() * 22, 38 + r() * 12, 20 + pass * 6 + r() * 8, false);
      }
      if (pass < 2) shade(g, x, y, s, 0.28);
    }
  },
  [TILE.pine]: (g, x, y, s, r) => {
    // dense tufts of fine needles filling a rounded mass
    g.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) {
      const nodes = 30;
      for (let i = 0; i < nodes; i++) {
        const a = r() * 6.28;
        const rad = Math.sqrt(r()) * s * 0.34;
        const cx = x + s * 0.5 + Math.cos(a) * rad;
        const cy = y + s * 0.5 + Math.sin(a) * rad * 0.92;
        const dir = Math.atan2(cy - (y + s * 0.6), cx - (x + s * 0.5)) + (r() - 0.5) * 1.4;
        const hue = 92 + r() * 24;
        for (let k = 0; k < 44; k++) {
          const an = dir + (r() - 0.5) * 3.0;
          const len = s * (0.05 + r() * 0.06);
          g.strokeStyle = `hsla(${hue + r() * 8},${26 + r() * 16}%,${11 + pass * 6 + r() * 10}%,0.96)`;
          g.lineWidth = Math.max(0.7, s * 0.0048);
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + Math.cos(an) * len, cy + Math.sin(an) * len);
          g.stroke();
        }
      }
      if (pass < 2) shade(g, x, y, s, 0.2);
    }
  },
  [TILE.lavender]: (g, x, y, s, r) => {
    const bx = x + s * 0.5;
    const by = y + s * 0.97;
    g.lineCap = 'round';
    const stems = 34;
    for (let i = 0; i < stems; i++) {
      const t = (i / (stems - 1) - 0.5) * 2;
      const an = -Math.PI / 2 + t * 0.62 + (r() - 0.5) * 0.12;
      const len = s * (0.62 + r() * 0.3) * (1 - Math.abs(t) * 0.22);
      const ex = bx + Math.cos(an) * len;
      const ey = by + Math.sin(an) * len;
      g.strokeStyle = `hsl(${95 + r() * 30},${14 + r() * 10}%,${36 + r() * 14}%)`;
      g.lineWidth = Math.max(1, s * 0.011);
      g.beginPath();
      g.moveTo(bx + t * s * 0.05, by);
      g.quadraticCurveTo(bx + Math.cos(an) * len * 0.5 + t * s * 0.04, by + Math.sin(an) * len * 0.5, ex, ey);
      g.stroke();
      // narrow grey leaves low on the stem
      for (let k = 0; k < 4; k++) {
        const f = 0.12 + r() * 0.4;
        drawLeaf(g, bx + Math.cos(an) * len * f, by + Math.sin(an) * len * f, an + Math.PI / 2 + (r() - 0.5) * 1.6, s * 0.09, s * 0.011, 100, 14, 42 + r() * 10, false);
      }
      // flower spike
      const spike = s * (0.14 + r() * 0.07);
      for (let k = 0; k < 16; k++) {
        const f = k / 16;
        const px = ex - Math.cos(an) * spike * f + (r() - 0.5) * s * 0.02;
        const py = ey - Math.sin(an) * spike * f + (r() - 0.5) * s * 0.02;
        g.fillStyle = `hsl(${262 + r() * 18},${42 + r() * 20}%,${48 + r() * 20}%)`;
        g.beginPath();
        g.arc(px, py, s * (0.011 + r() * 0.007), 0, 6.28);
        g.fill();
      }
    }
  },
  [TILE.grass]: (g, x, y, s, r) => {
    const by = y + s * 0.98;
    for (let i = 0; i < 70; i++) {
      const bx = x + s * (0.5 + (r() - 0.5) * 0.3);
      const t = (r() - 0.5) * 2;
      const len = s * (0.5 + r() * 0.45);
      const tipx = bx + t * s * 0.42 * (0.4 + r() * 0.6);
      const tipy = by - len * (1 - Math.abs(t) * 0.35);
      const w = s * (0.012 + r() * 0.008);
      g.fillStyle = `hsl(${70 + r() * 36},${30 + r() * 20}%,${26 + r() * 22}%)`;
      g.beginPath();
      g.moveTo(bx - w, by);
      g.quadraticCurveTo(bx + (tipx - bx) * 0.25 - w, by - len * 0.6, tipx, tipy);
      g.quadraticCurveTo(bx + (tipx - bx) * 0.25 + w, by - len * 0.6, bx + w, by);
      g.fill();
    }
  },
  [TILE.cascade]: (g, x, y, s, r) => {
    // vines hanging from the TOP edge, leafy all the way down
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      const vines = 7;
      for (let i = 0; i < vines; i++) {
        let px = x + s * (0.1 + (i + r() * 0.8) * (0.8 / vines));
        let py = y + s * 0.02;
        const len = s * (0.3 + r() * 0.66);
        const steps = 22;
        const sway = (r() - 0.5) * 0.5;
        const hue = 96 + r() * 24;
        for (let k = 0; k < steps; k++) {
          const f = k / steps;
          const nx = px + Math.sin(f * 5 + i) * s * 0.012 + sway * s * 0.01;
          const ny = py + len / steps;
          g.strokeStyle = `hsl(${hue},25%,${18 + pass * 5}%)`;
          g.lineWidth = Math.max(0.8, s * 0.006);
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(nx, ny);
          g.stroke();
          const ll = s * (0.095 - f * 0.035) * (0.8 + r() * 0.5);
          for (const side of [-1, 1]) {
            if (r() < 0.86) drawLeaf(g, nx, ny, Math.PI + side * (0.75 + r() * 0.7), ll, ll * 0.4, hue + (r() - 0.5) * 18, 30 + r() * 14, 19 + pass * 8 + r() * 10 - f * 4);
          }
          px = nx;
          py = ny;
        }
      }
      if (pass < 1) shade(g, x, y, s, 0.3);
    }
  },
  [TILE.fern]: (g, x, y, s, r) => {
    const bx = x + s * 0.5;
    const by = y + s * 0.98;
    const len = s * 0.94;
    g.strokeStyle = 'hsl(95,30%,24%)';
    g.lineWidth = Math.max(1, s * 0.012);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx, by - len);
    g.stroke();
    const n = 26;
    for (let i = 0; i < n; i++) {
      const f = (i + 1) / (n + 1);
      const w = s * 0.44 * Math.sin(Math.PI * Math.pow(f, 0.75)) * (0.9 + r() * 0.2);
      for (const side of [-1, 1]) {
        drawLeaf(g, bx, by - len * f, side * (1.12 + f * 0.25), w, s * 0.022, 98 + r() * 16, 42 + r() * 10, 26 + r() * 10 + f * 6);
      }
    }
  },
  [TILE.bark]: (g, x, y, s, r) => barkTile(g, x, y, s, r, 20, 16, 20),
  [TILE.barkGrey]: (g, x, y, s, r) => barkTile(g, x, y, s, r, 32, 9, 27),
};

function broadleaf(g, x, y, s, r, o) {
  const bx = x + s * 0.5;
  const by = y + s * 0.9;
  const passes = 3;
  for (let pass = 0; pass < passes; pass++) {
    const n = Math.round(o.n / passes);
    for (let i = 0; i < n; i++) {
      // position inside a rounded fan growing from the bottom centre
      const a = -Math.PI / 2 + (r() - 0.5) * 2.7;
      const maxR = s * 0.44 * (0.75 + 0.25 * Math.sin(-a));
      const rad = Math.pow(r(), o.airy ? 0.75 : 0.6) * maxR;
      const px = bx + Math.cos(a) * rad;
      const py = by - s * 0.38 + Math.sin(a) * rad + s * 0.36 * (1 - rad / maxR) * 0.4;
      const leafAng = a + Math.PI / 2 + (r() - 0.5) * 1.9;
      const len = s * o.leaf * (0.7 + r() * 0.6);
      const wid = len * (o.narrow ? 0.14 : 0.36);
      const l = o.lum - 8 + pass * 6 + r() * 9;
      drawLeaf(g, px, py, leafAng, len, wid, o.hue + (r() - 0.5) * 26, o.sat + (r() - 0.5) * 12, l);
    }
    if (pass < passes - 1) shade(g, x, y, s, o.airy ? 0.2 : 0.3);
  }
  // a few twigs
  g.strokeStyle = 'rgba(52,40,26,0.55)';
  g.lineWidth = Math.max(0.8, s * 0.008);
  g.globalCompositeOperation = 'destination-over';
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i / 6 - 0.5) * 2.2;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + Math.cos(a) * s * 0.12, by - s * 0.2, bx + Math.cos(a) * s * 0.33, by - s * 0.38 + Math.sin(a) * s * 0.33);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < o.flowers; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 2.5;
    const rad = (0.35 + r() * 0.65) * s * 0.4;
    const px = bx + Math.cos(a) * rad;
    const py = by - s * 0.38 + Math.sin(a) * rad;
    const pr = s * (0.018 + r() * 0.012);
    for (let k = 0; k < 5; k++) {
      const pa = (k / 5) * 6.28 + r();
      g.fillStyle = `hsl(${40 + r() * 20},${30 + r() * 30}%,${88 + r() * 9}%)`;
      g.beginPath();
      g.ellipse(px + Math.cos(pa) * pr * 0.8, py + Math.sin(pa) * pr * 0.8, pr, pr * 0.62, pa, 0, 6.28);
      g.fill();
    }
    g.fillStyle = 'hsl(48,80%,62%)';
    g.beginPath();
    g.arc(px, py, pr * 0.42, 0, 6.28);
    g.fill();
  }
}

function barkTile(g, x, y, s, r, hue, sat, lum) {
  g.fillStyle = `hsl(${hue},${sat}%,${lum}%)`;
  g.fillRect(x, y, s, s);
  // plates and fissures, mirrored so the tile ping-pongs along the trunk without a seam
  for (let i = 0; i < 90; i++) {
    const px = x + r() * s;
    const py = y + r() * s;
    const w = s * (0.03 + r() * 0.05);
    const h = s * (0.12 + r() * 0.3);
    g.fillStyle = `hsla(${hue + (r() - 0.5) * 10},${sat + r() * 10}%,${lum + (r() - 0.35) * 16}%,0.8)`;
    g.beginPath();
    g.ellipse(px, py, w, h, (r() - 0.5) * 0.2, 0, 6.28);
    g.fill();
  }
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    let px = x + r() * s;
    let py = y + r() * s;
    g.strokeStyle = `hsla(${hue - 4},${sat}%,${lum * 0.36}%,${0.5 + r() * 0.4})`;
    g.lineWidth = s * (0.006 + r() * 0.012);
    g.beginPath();
    g.moveTo(px, py);
    for (let k = 0; k < 5; k++) {
      px += (r() - 0.5) * s * 0.035;
      py += s * 0.07;
      g.lineTo(px, py);
    }
    g.stroke();
  }
}

function getAtlas(app) {
  if (atlas) return atlas;
  const base = app?.quality?.textureSize || 384;
  const size = base >= 512 ? 2048 : base >= 384 ? 1024 : 512;
  const cell = size / GRID;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const mean = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const paint = TILE_PAINTERS[i];
    if (!paint) continue;
    const x = (i % GRID) * cell;
    const y = Math.floor(i / GRID) * cell;
    g.save();
    g.beginPath();
    g.rect(x, y, cell, cell);
    g.clip();
    paint(g, x, y, cell, mulberry(1234 + i * 77));
    g.restore();
  }
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  // un-premultiplied edge colour: transparent texels take the mean colour of their tile, so mip
  // levels and bilinear edges do not darken (no black fringes around the leaves)
  for (let i = 0; i < GRID * GRID; i++) {
    const x0 = (i % GRID) * cell;
    const y0 = Math.floor(i / GRID) * cell;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let yy = y0; yy < y0 + cell; yy += 3) {
      for (let xx = x0; xx < x0 + cell; xx += 3) {
        const k = (yy * size + xx) * 4;
        if (d[k + 3] > 200) {
          r += d[k]; gg += d[k + 1]; b += d[k + 2]; n++;
        }
      }
    }
    mean[i] = n ? [r / n, gg / n, b / n] : [40, 60, 30];
    for (let yy = y0; yy < y0 + cell; yy++) {
      for (let xx = x0; xx < x0 + cell; xx++) {
        const k = (yy * size + xx) * 4;
        const a = d[k + 3];
        if (a < 255) {
          const m = mean[i];
          const f = a / 255;
          d[k] = d[k] * f + m[0] * (1 - f);
          d[k + 1] = d[k + 1] * f + m[1] * (1 - f);
          d[k + 2] = d[k + 2] * f + m[2] * (1 - f);
        }
      }
    }
  }
  const tex = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(app?.quality?.anisotropy || 4, 8);
  tex.needsUpdate = true;
  tex.name = 'vegetation-atlas';
  atlas = { texture: tex, canvas, size };
  return atlas;
}

// ── shared materials ────────────────────────────────────────────────────────────────────────────
let sharedMaterial = null;
let sharedDepth = null;

const WIND_PARS = /* glsl */ `
  attribute vec2 aWind;
  uniform float uVegTime;
  uniform float uVegWind;
`;
const WIND_VERTEX = /* glsl */ `
  {
    #ifdef USE_INSTANCING
      vec3 vegOrigin = instanceMatrix[3].xyz;
    #else
      vec3 vegOrigin = vec3(0.0);
    #endif
    float vegPh = aWind.y * 6.2831 + vegOrigin.x * 0.37 + vegOrigin.z * 0.29 + vegOrigin.y * 0.5;
    float vegGust = sin(uVegTime * 0.9 + vegPh) * 0.65 + sin(uVegTime * 2.3 + vegPh * 1.7) * 0.35;
    float vegFlutter = sin(uVegTime * 5.1 + vegPh * 3.1 + position.y * 4.0);
    float vegAmp = aWind.x * uVegWind;
    transformed.x += vegAmp * (vegGust + vegFlutter * 0.12);
    transformed.z += vegAmp * (vegGust * 0.55 + vegFlutter * 0.25);
  }
`;

function getMaterials(app) {
  if (sharedMaterial) return { material: sharedMaterial, depth: sharedDepth };
  const map = getAtlas(app).texture;
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.3,
  });
  mat.name = 'vegetation';
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uVegTime = WIND.time;
    shader.uniforms.uVegWind = WIND.strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      // leaves are thin: light both faces with the same (cluster) normal instead of flipping it
      .replace('#include <normal_fragment_begin>', 'float faceDirection = gl_FrontFacing ? 1.0 : -1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;')
      // keep the canopy dense in the distance (alpha-tested mips thin out otherwise)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= 1.0 + smoothstep( 18.0, 160.0, length( vViewPosition ) ) * 1.8;')
      // soft wrap lighting + light shining through the leaves when looking towards the sun
      .replace(
        '#include <lights_fragment_begin>',
        /* glsl */ `#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 vegL = directionalLights[ 0 ].direction;
          float vegWrap = saturate( dot( geometryNormal, vegL ) * 0.5 + 0.5 );
          float vegBack = pow( saturate( dot( - geometryViewDir, vegL ) ), 3.0 );
          reflectedLight.directDiffuse += directionalLights[ 0 ].color * material.diffuseColor * RECIPROCAL_PI * ( 0.07 * vegWrap + 0.30 * vegBack * vegWrap );
        }
        #endif`
      );
  };
  mat.customProgramCacheKey = () => 'foro-vegetation-v1';

  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42, side: THREE.DoubleSide });
  depth.name = 'vegetation-depth';
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uVegTime = WIND.time;
    shader.uniforms.uVegWind = WIND.strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${WIND_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND_VERTEX}`);
  };
  depth.customProgramCacheKey = () => 'foro-vegetation-depth-v1';
  sharedMaterial = mat;
  sharedDepth = depth;
  return { material: mat, depth };
}

// ── geometry building blocks ────────────────────────────────────────────────────────────────────
function newGeo() {
  return { pos: [], nrm: [], uv: [], col: [], wind: [], idx: [] };
}
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const PAD = 0.006;
function tileUV(tile) {
  const u0 = (tile % GRID) / GRID + PAD;
  const v0 = Math.floor(tile / GRID) / GRID + PAD; // top of the tile (DataTexture rows run top → bottom)
  const w = 1 / GRID - PAD * 2;
  return [u0, v0, w];
}
/**
 * One leaf card. base = centre of its bottom edge, right/up = unit vectors, w × h metres.
 * vTop / vBot = fraction of the tile (0 = tile top, 1 = tile bottom) used by the card's top / bottom edge.
 */
function card(G, base, right, up, w, h, tile, n, ao, swayBot, swayTop, phase, flip = false, vTop = 0, vBot = 1, aoTop = ao) {
  const [u0, v0, tw] = tileUV(tile);
  const i0 = G.pos.length / 3;
  const hw = w / 2;
  const bl = [base[0] - right[0] * hw, base[1] - right[1] * hw, base[2] - right[2] * hw];
  const br = [base[0] + right[0] * hw, base[1] + right[1] * hw, base[2] + right[2] * hw];
  G.pos.push(bl[0], bl[1], bl[2], br[0], br[1], br[2], br[0] + up[0] * h, br[1] + up[1] * h, br[2] + up[2] * h, bl[0] + up[0] * h, bl[1] + up[1] * h, bl[2] + up[2] * h);
  const ua = flip ? u0 + tw : u0;
  const ub = flip ? u0 : u0 + tw;
  G.uv.push(ua, v0 + tw * vBot, ub, v0 + tw * vBot, ub, v0 + tw * vTop, ua, v0 + tw * vTop);
  for (let k = 0; k < 4; k++) {
    G.nrm.push(n[0], n[1], n[2]);
    const a = k < 2 ? ao : aoTop;
    G.col.push(a, a, a);
    G.wind.push(k < 2 ? swayBot : swayTop, phase);
  }
  G.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
}

/** Ellipsoidal puff of cards: half radial "growing" cards, half tangent "shell" cards. */
function puff(G, r, c, radii, count, size, tile, o = {}) {
  const { flat = -1, sway = 0.03, upBias = 0.5, aoMin = 0.42, aoMax = 1, altTile = null, altShare = 0, jitter = 0.35 } = o;
  for (let i = 0; i < count; i++) {
    let d;
    do {
      d = norm3([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
    } while (d[1] < flat);
    const f = 0.5 + r() * 0.5; // radial fraction: shell-heavy
    const p = [c[0] + d[0] * radii[0] * f, c[1] + d[1] * radii[1] * f, c[2] + d[2] * radii[2] * f];
    const s = size * (0.8 + r() * 0.45);
    const n = norm3([d[0], d[1] + upBias, d[2]]);
    const ao = aoMin + (aoMax - aoMin) * Math.min(1, Math.max(0, (f - 0.5) * 2 * 0.55 + (d[1] * 0.5 + 0.5) * 0.6));
    const ph = r();
    const t = altTile != null && r() < altShare ? altTile : tile;
    if (i % 2 === 0) {
      // growing card: its plane contains the outward direction
      const out = norm3([d[0] + (r() - 0.5) * jitter, d[1] + (r() - 0.5) * jitter + 0.15, d[2] + (r() - 0.5) * jitter]);
      const side = norm3(cross3(out, norm3([r() - 0.5, r() - 0.5, r() - 0.5])));
      const base = [p[0] - out[0] * s * 0.45, p[1] - out[1] * s * 0.45, p[2] - out[2] * s * 0.45];
      card(G, base, side, out, s, s, t, n, ao * 0.9, sway * 0.85, sway, ph, r() < 0.5, 0, 1, ao);
    } else {
      // shell card: faces outwards, random roll, grows roughly upwards
      const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let right = norm3(cross3(ref, d));
      let up = cross3(d, right);
      const roll = (r() - 0.5) * 1.4;
      const cr = Math.cos(roll), sr = Math.sin(roll);
      const r2 = [right[0] * cr + up[0] * sr, right[1] * cr + up[1] * sr, right[2] * cr + up[2] * sr];
      const u2 = [up[0] * cr - right[0] * sr, up[1] * cr - right[1] * sr, up[2] * cr - right[2] * sr];
      const base = [p[0] - u2[0] * s * 0.5, p[1] - u2[1] * s * 0.5, p[2] - u2[2] * s * 0.5];
      card(G, base, r2, u2, s, s, t, n, ao, sway * 0.85, sway, ph, r() < 0.5);
    }
  }
}

/** Tube along a polyline: pts = [[x, y, z, radius, sway]]. UVs ping-pong inside a bark tile. */
function tube(G, pts, sides, tile, ao = 0.85) {
  const [u0, v0, tw] = tileUV(tile);
  const start = G.pos.length / 3;
  let dist = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[Math.min(i + 1, pts.length - 1)];
    const o = pts[Math.max(i - 1, 0)];
    const dir = norm3([q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
    const ref = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const a = norm3(cross3(ref, dir));
    const b = cross3(dir, a);
    if (i > 0) dist += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
    // ping-pong v so the tile mirrors every 2.5 m of trunk
    const m = (dist / 2.5) % 2;
    const v = v0 + tw * (m > 1 ? 2 - m : m);
    for (let k = 0; k <= sides; k++) {
      const an = (k / sides) * Math.PI * 2;
      const cx = Math.cos(an), sx = Math.sin(an);
      const n = [a[0] * cx + b[0] * sx, a[1] * cx + b[1] * sx, a[2] * cx + b[2] * sx];
      G.pos.push(p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]);
      G.nrm.push(n[0], n[1], n[2]);
      const kk = k / sides;
      G.uv.push(u0 + tw * (kk > 0.5 ? 2 - 2 * kk : 2 * kk), v);
      const shade = ao * (0.8 + 0.2 * (i === 0 ? 0.7 : 1));
      G.col.push(shade, shade, shade);
      G.wind.push(p[4] || 0, 0.3);
    }
  }
  const ring = sides + 1;
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = start + i * ring + k;
      const b = a + ring;
      G.idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
}

function finish(G) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
  geo.setAttribute('aWind', new THREE.Float32BufferAttribute(G.wind, 2));
  geo.setIndex(G.idx.length > 65535 ? new THREE.Uint32BufferAttribute(G.idx, 1) : new THREE.Uint16BufferAttribute(G.idx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// ── plant recipes: (density d, variant v) → geometry ────────────────────────────────────────────
const N = (n, d) => Math.max(3, Math.round(n * d));
const SZ = (s, d) => s * Math.pow(1 / d, 0.4);

const RECIPES = {
  shrub(d, v) {
    const r = mulberry(11 + v * 31);
    const G = newGeo();
    const alt = v === 1 ? { altTile: TILE.shrubB, altShare: 0.55 } : { altTile: TILE.leafB, altShare: 0.2 };
    puff(G, r, [0, 0.4, 0], [0.4, 0.4, 0.4], N(26, d), SZ(0.46, d), TILE.shrubA, { flat: -0.55, sway: 0.022, ...alt });
    puff(G, r, [0.2, 0.3, 0.12], [0.26, 0.26, 0.26], N(9, d), SZ(0.38, d), TILE.shrubA, { flat: -0.4, sway: 0.02, ...alt });
    puff(G, r, [-0.18, 0.5, -0.1], [0.24, 0.28, 0.24], N(9, d), SZ(0.38, d), TILE.shrubA, { flat: -0.4, sway: 0.028, ...alt });
    return finish(G);
  },
  cascade(d) {
    const r = mulberry(53);
    const G = newGeo();
    // mound on the soil, just behind the rim
    puff(G, r, [0, 0.12, -0.16], [0.5, 0.2, 0.22], N(12, d), SZ(0.36, d), TILE.shrubA, { flat: -0.2, sway: 0.015, altTile: TILE.leafB, altShare: 0.4 });
    // foliage spilling over the rim (local +Z = outwards): irregular lumps hugging the outer face
    for (let i = 0; i < 4; i++) {
      const cx = (i / 3 - 0.5) * 0.8 + (r() - 0.5) * 0.12;
      const drop = 0.1 + r() * 0.3;
      puff(G, r, [cx, -drop, 0.12], [0.22, 0.16 + drop * 0.6, 0.11], N(7, d), SZ(0.34, d), TILE.shrubA, { flat: -1, sway: 0.03, altTile: TILE.leafB, altShare: 0.5, aoMin: 0.5, upBias: 0.2 });
    }
    // trailing strands of very different lengths
    const strands = N(8, d);
    for (let i = 0; i < strands; i++) {
      const x = ((i + r() * 0.8) / strands - 0.5) * 1.0;
      const w = SZ(0.4, d) * (0.8 + r() * 0.45);
      const len = 0.45 + r() * 0.6;
      const zOut = 0.07 + r() * 0.12;
      const yaw = (r() - 0.5) * 0.9;
      const right = [Math.cos(yaw), 0, Math.sin(yaw)];
      const n = norm3([Math.sin(yaw) * -0.4, 0.45, 1]);
      const ph = r();
      const flip = r() < 0.5;
      const edge = [x, 0.05, zOut];
      const end = [x + (r() - 0.5) * 0.16, -len, zOut + 0.04 + r() * 0.1];
      const d2 = [edge[0] - end[0], edge[1] - end[1], edge[2] - end[2]];
      const l2 = Math.hypot(d2[0], d2[1], d2[2]);
      card(G, end, right, [d2[0] / l2, d2[1] / l2, d2[2] / l2], w, l2, TILE.cascade, n, 0.6, 0.07, 0.004, ph, flip, 0, 1, 0.9);
    }
    return finish(G);
  },
  tree(d, v) {
    const r = mulberry(71 + v * 13);
    const G = newGeo();
    const lean = [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3];
    const fork = [lean[0], 1.75, lean[1]];
    tube(G, [[0, -0.05, 0, 0.1, 0], [lean[0] * 0.4, 0.9, lean[1] * 0.4, 0.085, 0.004], [fork[0], fork[1], fork[2], 0.075, 0.012]], 6, TILE.barkGrey);
    const n = 4 + v;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + r() * 0.8;
      const rad = 0.65 + r() * 0.45;
      const cy = 2.75 + r() * 0.8;
      const c = [fork[0] + Math.cos(a) * rad, cy, fork[2] + Math.sin(a) * rad];
      tube(G, [[fork[0], fork[1] - 0.05, fork[2], 0.055, 0.012], [fork[0] + Math.cos(a) * rad * 0.5, fork[1] + (cy - fork[1]) * 0.6, fork[2] + Math.sin(a) * rad * 0.5, 0.04, 0.03], [c[0], c[1], c[2], 0.018, 0.06]], 4, TILE.barkGrey);
      puff(G, r, c, [0.95, 0.8, 0.95], N(17, d), SZ(0.95, d), TILE.leafB, { flat: -0.7, sway: 0.075, altTile: TILE.shrubA, altShare: 0.25, aoMin: 0.5 });
    }
    puff(G, r, [fork[0], 3.55, fork[2]], [0.95, 0.75, 0.95], N(18, d), SZ(0.95, d), TILE.leafB, { flat: -0.5, sway: 0.085, aoMin: 0.55 });
    return finish(G);
  },
  oak(d) {
    const r = mulberry(211);
    const G = newGeo();
    const fork = [0.15, 3.0, -0.1];
    tube(G, [[0, -0.1, 0, 0.2, 0], [0.05, 1.5, -0.03, 0.17, 0.004], [fork[0], fork[1], fork[2], 0.15, 0.012]], 7, TILE.barkGrey, 0.8);
    const lobes = 7;
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * 6.28 + r() * 0.6;
      const rad = 1.5 + r() * 0.9;
      const cy = 4.9 + r() * 1.3;
      const c = [fork[0] + Math.cos(a) * rad, cy, fork[2] + Math.sin(a) * rad];
      tube(G, [[fork[0], fork[1] - 0.1, fork[2], 0.1, 0.012], [fork[0] + Math.cos(a) * rad * 0.5, fork[1] + (cy - fork[1]) * 0.62, fork[2] + Math.sin(a) * rad * 0.5, 0.07, 0.03], [c[0], c[1], c[2], 0.03, 0.06]], d < 0.6 ? 3 : 5, TILE.barkGrey, 0.7);
      puff(G, r, c, [1.75, 1.45, 1.75], N(20, d), SZ(1.35, d), TILE.leafB, { flat: -0.75, sway: 0.085, altTile: TILE.hedge, altShare: 0.3, aoMin: 0.4 });
    }
    puff(G, r, [fork[0], 6.4, fork[2]], [2.0, 1.5, 2.0], N(26, d), SZ(1.35, d), TILE.leafB, { flat: -0.4, sway: 0.1, altTile: TILE.hedge, altShare: 0.3, aoMin: 0.5 });
    return finish(G);
  },
  olive(d) {
    const r = mulberry(97);
    const G = newGeo();
    tube(G, [[0, -0.05, 0, 0.2, 0], [0.06, 0.5, -0.04, 0.16, 0.003], [-0.05, 1.0, 0.05, 0.14, 0.008], [0.04, 1.35, 0, 0.12, 0.012]], 7, TILE.barkGrey, 0.75);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28 + r();
      const rad = 0.7 + r() * 0.5;
      const cy = 2.3 + r() * 0.7;
      const c = [Math.cos(a) * rad, cy, Math.sin(a) * rad];
      tube(G, [[0.04, 1.3, 0, 0.08, 0.012], [c[0] * 0.55, 1.3 + (cy - 1.3) * 0.65, c[2] * 0.55, 0.05, 0.03], [c[0], c[1], c[2], 0.02, 0.05]], 4, TILE.barkGrey, 0.75);
      puff(G, r, c, [0.9, 0.7, 0.9], N(15, d), SZ(0.85, d), TILE.olive, { flat: -0.7, sway: 0.07, aoMin: 0.55 });
    }
    puff(G, r, [0, 3.0, 0], [0.9, 0.6, 0.9], N(14, d), SZ(0.85, d), TILE.olive, { flat: -0.5, sway: 0.08, aoMin: 0.6 });
    return finish(G);
  },
  pine(d, v) {
    const r = mulberry(131 + v * 57);
    const G = newGeo();
    const la = r() * 6.28;
    const lm = 0.7 + r() * 0.9;
    const lx = Math.cos(la) * lm, lz = Math.sin(la) * lm;
    const top = 11.2 + v * 0.6;
    const path = [];
    for (let i = 0; i <= 6; i++) {
      const f = i / 6;
      const y = -0.1 + (top + 0.1) * f;
      const bend = Math.pow(f, 1.7);
      path.push([lx * bend + Math.sin(f * 3.1) * 0.12, y, lz * bend + Math.cos(f * 2.3) * 0.1 - 0.1, 0.36 - 0.14 * f, 0.06 * f * f]);
    }
    tube(G, path, d < 0.6 ? 5 : 7, TILE.bark, 0.9);
    const fork = [path[6][0], top, path[6][2]];
    const crownY = 14.4 + v * 0.3;
    const lobes = 8 + v;
    const centres = [[fork[0], crownY + 0.3, fork[2], 3.4]];
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * 6.28 + r() * 0.5;
      const rad = 3.2 + r() * 1.5;
      centres.push([fork[0] + Math.cos(a) * rad, crownY - 0.25 + r() * 0.45, fork[2] + Math.sin(a) * rad, 2.2 + r() * 0.7]);
    }
    for (let i = 0; i < centres.length; i++) {
      const c = centres[i];
      if (i > 0) {
        const mid = [(fork[0] + c[0]) / 2, fork[1] + (c[1] - fork[1]) * 0.72, (fork[2] + c[2]) / 2];
        tube(G, [[fork[0], fork[1] - 0.3, fork[2], 0.15, 0.06], [mid[0], mid[1], mid[2], 0.1, 0.09], [c[0], c[1] - 0.2, c[2], 0.04, 0.12]], d < 0.6 ? 3 : 5, TILE.bark, 0.6);
      }
      puff(G, r, [c[0], c[1], c[2]], [c[3], c[3] * 0.36, c[3]], N(i === 0 ? 40 : 27, d), SZ(2.0, d), TILE.pine, { flat: -0.22, sway: 0.13, upBias: 0.9, aoMin: 0.3, jitter: 0.5 });
    }
    return finish(G);
  },
  lavender(d) {
    const r = mulberry(151);
    const G = newGeo();
    fan(G, r, N(15, d), SZ(0.5, d), 0.56, TILE.lavender, 0.25, 0.6, 0.035, 0.05);
    return finish(G);
  },
  grassTuft(d) {
    const r = mulberry(163);
    const G = newGeo();
    fan(G, r, N(10, d), SZ(0.52, d), 0.5, TILE.grass, 0.08, 0.45, 0.05, 0.05);
    return finish(G);
  },
  fern(d) {
    const r = mulberry(173);
    const G = newGeo();
    const n = N(17, d);
    for (let i = 0; i < n; i++) {
      const inner = i % 3 === 0;
      const a = (i / n) * 6.28 * 2.0 + r() * 0.4;
      const out = [Math.cos(a), 0, Math.sin(a)];
      const right = [-Math.sin(a), 0, Math.cos(a)];
      const w = SZ(0.3, d);
      const rise = (inner ? 1.2 : 0.8) + r() * 0.3;
      const up1 = norm3([out[0] * Math.cos(rise), Math.sin(rise), out[2] * Math.cos(rise)]);
      const l1 = 0.36 + r() * 0.1;
      const mid = [up1[0] * l1, up1[1] * l1, up1[2] * l1];
      const droop = 0.05 + r() * 0.3;
      const up2 = norm3([out[0] * Math.cos(droop), Math.sin(droop) - 0.1, out[2] * Math.cos(droop)]);
      const l2 = 0.36 + r() * 0.12;
      const n1 = norm3([out[0] * 0.3, 1, out[2] * 0.3]);
      const ph = r();
      card(G, [0, 0.02, 0], right, up1, w, l1, TILE.fern, n1, 0.5, 0, 0.012, ph, false, 0.5, 1, 0.85);
      card(G, mid, right, up2, w, l2, TILE.fern, n1, 0.85, 0.012, 0.045, ph, false, 0, 0.5, 1);
    }
    return finish(G);
  },
  hedge(d) {
    const r = mulberry(191);
    const G = newGeo();
    const L = 1.0, H = 0.9, D = 0.6;
    const s = SZ(0.52, d);
    const faces = [
      { n: [0, 0, 1], c: [0, H / 2, D / 2], u: [1, 0, 0], v: [0, 1, 0], su: L, sv: H, k: 9 },
      { n: [0, 0, -1], c: [0, H / 2, -D / 2], u: [-1, 0, 0], v: [0, 1, 0], su: L, sv: H, k: 9 },
      { n: [0, 1, 0], c: [0, H, 0], u: [1, 0, 0], v: [0, 0, -1], su: L, sv: D, k: 8 },
      { n: [1, 0, 0], c: [L / 2, H / 2, 0], u: [0, 0, -1], v: [0, 1, 0], su: D, sv: H, k: 3 },
      { n: [-1, 0, 0], c: [-L / 2, H / 2, 0], u: [0, 0, 1], v: [0, 1, 0], su: D, sv: H, k: 3 },
    ];
    for (const f of faces) {
      const k = N(f.k, d);
      for (let i = 0; i < k; i++) {
        const a = (r() - 0.5) * (f.su + 0.1);
        const b = (r() - 0.5) * (f.sv - s * 0.5);
        const inset = -0.04 - r() * 0.07;
        const roll = (r() - 0.5) * 0.5;
        const cr = Math.cos(roll), sr = Math.sin(roll);
        const u = [f.u[0] * cr + f.v[0] * sr, f.u[1] * cr + f.v[1] * sr, f.u[2] * cr + f.v[2] * sr];
        const vv = [f.v[0] * cr - f.u[0] * sr, f.v[1] * cr - f.u[1] * sr, f.v[2] * cr - f.u[2] * sr];
        const p = [f.c[0] + f.u[0] * a + f.v[0] * b + f.n[0] * inset, f.c[1] + f.u[1] * a + f.v[1] * b + f.n[1] * inset, f.c[2] + f.u[2] * a + f.v[2] * b + f.n[2] * inset];
        const base = [p[0] - vv[0] * s * 0.5, p[1] - vv[1] * s * 0.5, p[2] - vv[2] * s * 0.5];
        const hgt = Math.min(1, Math.max(0, p[1] / H));
        const n = norm3([f.n[0], f.n[1] + 0.45, f.n[2]]);
        card(G, base, u, vv, s, s, TILE.hedge, n, 0.5 + 0.5 * hgt, 0.004, 0.008, r(), r() < 0.5);
      }
    }
    return finish(G);
  },
};

/** Fan of upright cards rooted at the origin (lavender, grasses). */
function fan(G, r, count, w, h, tile, leanMin, leanMax, sway, spread) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.5;
    const lean = leanMin + r() * (leanMax - leanMin);
    const out = [Math.cos(a), 0, Math.sin(a)];
    // card plane faces sideways (its normal is tangential) half of the time, outwards otherwise
    const tang = [-Math.sin(a), 0, Math.cos(a)];
    const up = norm3([out[0] * Math.sin(lean), Math.cos(lean), out[2] * Math.sin(lean)]);
    const right = i % 2 ? tang : norm3([out[0] * Math.cos(lean) * 0.5 + tang[0], -Math.sin(lean) * 0.5, out[2] * Math.cos(lean) * 0.5 + tang[2]]);
    const base = [out[0] * spread * r() - up[0] * 0.02, 0, out[2] * spread * r()];
    const n = norm3([out[0] * 0.45, 1, out[2] * 0.45]);
    const hh = h * (0.85 + r() * 0.3);
    card(G, base, right, up, w * (0.85 + r() * 0.3), hh, tile, n, 0.5, 0, sway, r(), r() < 0.5, 0, 1, 1);
  }
}

const VARIANTS = { shrub: 2, pine: 2 };
const CASTS = { shrub: true, cascade: true, tree: true, pine: true, hedge: true, olive: true, oak: true, lavender: false, grassTuft: false, fern: false };
const DIRECTIONAL = { cascade: true, hedge: true };
const geoCache = new Map();
function getGeometry(kind, variant, density) {
  const key = `${kind}:${variant}:${density}`;
  let g = geoCache.get(key);
  if (!g) {
    g = RECIPES[kind](density, variant);
    g.name = `veg-${key}`;
    geoCache.set(key, g);
  }
  return g;
}

/** Frees the module-level shared resources (atlas, materials, geometries). Only for a full app teardown. */
export function disposeVegetationShared() {
  for (const g of geoCache.values()) g.dispose();
  geoCache.clear();
  sharedMaterial?.dispose();
  sharedDepth?.dispose();
  atlas?.texture.dispose();
  sharedMaterial = sharedDepth = atlas = null;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * createVegetation(app, opts?) → kit
 *   opts = { castShadow = true, receiveShadow = true, density = app.quality.vegetationDensity, name }
 *  kit.group                         Group holding the InstancedMeshes: parent it under any Object3D
 *                                    (positions passed to add() are local to kit.group)
 *  kit.add(kind, { position:[x,y,z]|Vector3, scale = 1 | [sx,sy,sz], rotation (rad around Y; default:
 *                  random from the seed, 0 for the directional kinds cascade / hedge), seed, tint
 *                  (Color | hex | [r,g,b] multiplier), tag }) → kit
 *  kit.addMany(kind, items[])        same, batched
 *  kit.build()                       (re)creates the InstancedMeshes from everything queued; add() after
 *                                    build() followed by build() again works
 *  kit.clear()                       removes every instance (the kit stays usable)
 *  kit.count                         number of queued instances
 *  kit.setTagVisible(tag, visible)   hides / shows every instance added with that tag (after build();
 *                                    remembered across rebuilds)
 *  kit.update(dt, time)              advances the wind clock shared by ALL kits (any one kit is enough)
 *  kit.stats()                       → { instances, drawCalls, triangles }
 *  kit.dispose()                     frees the kit's own instance buffers only (shared atlas, materials
 *                                    and geometries stay alive for the other kits)
 * Leaf-card count per plant follows opts.density (default app.quality.vegetationDensity at creation).
 */
export function createVegetation(app, opts = {}) {
  const density = Math.min(1, Math.max(0.3, opts.density ?? app?.quality?.vegetationDensity ?? 1));
  const castShadow = opts.castShadow ?? true;
  const receiveShadow = opts.receiveShadow ?? true;
  const group = new THREE.Group();
  group.name = opts.name || 'vegetation';
  const queue = new Map(PLANT_KINDS.map((k) => [k, []]));
  const meshes = [];
  const hiddenTags = new Set();
  let tagIndex = new Map(); // tag → [{ mesh, index, matrix }]
  let serial = 0;

  function dropMeshes() {
    for (const m of meshes) {
      group.remove(m);
      m.dispose(); // instance buffers only: geometry and materials are shared
    }
    meshes.length = 0;
    tagIndex = new Map();
  }

  const kit = {
    group,
    get count() {
      let n = 0;
      for (const list of queue.values()) n += list.length;
      return n;
    },
    add(kind, item = {}) {
      const list = queue.get(kind);
      if (!list) {
        console.warn(`[vegetation] kind sconosciuto: ${kind}`);
        return kit;
      }
      list.push({ ...item, _n: serial++ });
      return kit;
    },
    addMany(kind, items) {
      for (const it of items) kit.add(kind, it);
      return kit;
    },
    clear() {
      for (const list of queue.values()) list.length = 0;
      dropMeshes();
      return kit;
    },
    build() {
      dropMeshes();
      const { material, depth } = getMaterials(app);
      for (const [kind, list] of queue) {
        if (!list.length) continue;
        const nVar = VARIANTS[kind] || 1;
        const buckets = Array.from({ length: nVar }, () => []);
        for (const it of list) {
          const seed = it.seed ?? it._n * 7.13 + 1;
          it._seed = seed;
          buckets[nVar > 1 ? Math.floor(hash01(seed * 3.7 + 5) * nVar) % nVar : 0].push(it);
        }
        buckets.forEach((items, v) => {
          if (!items.length) return;
          const mesh = new THREE.InstancedMesh(getGeometry(kind, v, density), material, items.length);
          mesh.name = `veg-${kind}${nVar > 1 ? '-' + v : ''}`;
          mesh.castShadow = castShadow && CASTS[kind];
          mesh.receiveShadow = receiveShadow;
          mesh.customDepthMaterial = depth;
          items.forEach((it, i) => {
            const seed = it._seed;
            const pos = it.position;
            if (pos?.isVector3) _p.copy(pos);
            else if (pos) _p.set(pos[0] || 0, pos[1] || 0, pos[2] || 0);
            else _p.set(0, 0, 0);
            const sc = it.scale ?? 1;
            if (typeof sc === 'number') {
              // a little non-uniform variety so repeated plants do not look cloned
              const j = DIRECTIONAL[kind] ? 0 : 0.08;
              _s.set(sc * (1 + (hash01(seed + 1.3) - 0.5) * j), sc * (1 + (hash01(seed + 2.9) - 0.5) * j), sc * (1 + (hash01(seed + 4.1) - 0.5) * j));
            } else if (sc.isVector3) _s.copy(sc);
            else _s.set(sc[0], sc[1], sc[2]);
            const rot = it.rotation ?? (DIRECTIONAL[kind] ? 0 : hash01(seed + 0.7) * Math.PI * 2);
            _q.setFromEuler(_e.set(0, rot, 0));
            _m.compose(_p, _q, _s);
            const hidden = it.tag != null && hiddenTags.has(it.tag);
            mesh.setMatrixAt(i, hidden ? _zero : _m);
            if (it.tag != null) {
              let arr = tagIndex.get(it.tag);
              if (!arr) tagIndex.set(it.tag, (arr = []));
              arr.push({ mesh, index: i, matrix: _m.clone() });
            }
            // per-instance colour: brightness and warm/cool drift, times the caller's tint
            const b = 0.82 + hash01(seed + 9.1) * 0.36;
            const w = (hash01(seed + 5.5) - 0.5) * 0.16;
            _c.setRGB(b * (1 + w), b, b * (1 - w * 1.3));
            if (it.tint != null) {
              if (Array.isArray(it.tint)) _c.setRGB(_c.r * it.tint[0], _c.g * it.tint[1], _c.b * it.tint[2]);
              else _c.multiply(it.tint.isColor ? it.tint : new THREE.Color(it.tint));
            }
            mesh.setColorAt(i, _c);
          });
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          mesh.computeBoundingSphere();
          mesh.computeBoundingBox();
          group.add(mesh);
          meshes.push(mesh);
        });
      }
      return kit;
    },
    setTagVisible(tag, visible) {
      if (visible) hiddenTags.delete(tag);
      else hiddenTags.add(tag);
      const arr = tagIndex.get(tag);
      if (!arr) return kit;
      const touched = new Set();
      for (const rec of arr) {
        rec.mesh.setMatrixAt(rec.index, visible ? rec.matrix : _zero);
        touched.add(rec.mesh);
      }
      for (const m of touched) m.instanceMatrix.needsUpdate = true;
      return kit;
    },
    update(dt, time) {
      if (time != null) WIND.time.value = time;
      else WIND.time.value += dt || 0;
    },
    stats() {
      let instances = 0, triangles = 0;
      for (const m of meshes) {
        instances += m.count;
        triangles += (m.geometry.index.count / 3) * m.count;
      }
      return { instances, drawCalls: meshes.length, triangles };
    },
    dispose() {
      kit.clear();
      group.removeFromParent();
    },
  };
  return kit;
}
