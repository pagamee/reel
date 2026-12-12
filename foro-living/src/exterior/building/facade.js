// Fo.Ro Living — façade geometry: per-level merged meshes (one per material), instanced fins and
// plant lists, built from the discs of massing.js. Everything a mounted space replaces is kept in
// its own index range ("tag") so building.mountSpace() can switch it off without extra draw calls.
import * as THREE from 'three';
import { getMaterial } from '../../materials/library.js';
import { LEVELS, floorY, TAU, TRUNKS, MOUNT_CELLS, ROOF_RAISE, exposedArcs, cellOutline, arcAngles, discsAt, baseDiscsAt, bayAt, STAGING } from './massing.js';

const hash1 = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function rng(seed) {
  let a = (Math.floor(seed * 2654.435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** How "lived in" a trunk storey is tonight (0…1): drives lit windows, terrace glow, downlights. */
export const occupancy = (d, n) => hash1(d.seed * 7.31 + n * 13.7);
const ROOF_SERVICE_OF = Object.fromEntries(Object.values(STAGING).filter((s) => s.roof).map((s) => [s.cluster, s.id]));
const litOf = (d, n) => THREE.MathUtils.smoothstep(occupancy(d, n), 0.3, 0.75);

// ── merged geometry builder with tagged index ranges ────────────────────────────────────────────
export class Geo {
  constructor(extras = {}, defaults = {}) {
    this.extras = extras; // name → itemSize
    this.defaults = defaults;
    this.parts = new Map();
    this.tag(null);
  }
  tag(t) {
    const k = t || '';
    let p = this.parts.get(k);
    if (!p) {
      p = { pos: [], nor: [], uv: [], idx: [], ex: {} };
      for (const e in this.extras) p.ex[e] = [];
      this.parts.set(k, p);
    }
    this.p = p;
    return this;
  }
  v(x, y, z, nx, ny, nz, u, v, ex) {
    const p = this.p;
    const i = p.pos.length / 3;
    p.pos.push(x, y, z);
    p.nor.push(nx, ny, nz);
    p.uv.push(u, v);
    for (const e in this.extras) {
      const size = this.extras[e];
      const val = ex ? ex[e] : undefined;
      if (size === 1) p.ex[e].push(val ?? this.defaults[e] ?? 0);
      else for (let k = 0; k < size; k++) p.ex[e].push(val ? val[k] : this.defaults[e] ?? 0);
    }
    return i;
  }
  /** Triangle, wound so that it faces the way its vertex normals point. */
  tri(a, b, c) {
    const P = this.p.pos;
    const N = this.p.nor;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const d = cx * (N[a * 3] + N[b * 3] + N[c * 3]) + cy * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + cz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (d >= 0) this.p.idx.push(a, b, c);
    else this.p.idx.push(a, c, b);
  }
  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  get empty() {
    for (const p of this.parts.values()) if (p.idx.length) return false;
    return true;
  }
  /** → { geometry, ranges: Map(tag → [start, count]) (index ranges), fullIndex } ; untagged first. */
  build() {
    const keys = [...this.parts.keys()].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a < b ? -1 : 1));
    let nv = 0, ni = 0;
    for (const k of keys) {
      nv += this.parts.get(k).pos.length / 3;
      ni += this.parts.get(k).idx.length;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const ex = {};
    for (const e in this.extras) ex[e] = new Float32Array(nv * this.extras[e]);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const ranges = new Map();
    let vo = 0, io = 0;
    for (const k of keys) {
      const p = this.parts.get(k);
      pos.set(p.pos, vo * 3);
      nor.set(p.nor, vo * 3);
      uv.set(p.uv, vo * 2);
      for (const e in this.extras) ex[e].set(p.ex[e], vo * this.extras[e]);
      for (let i = 0; i < p.idx.length; i++) idx[io + i] = p.idx[i] + vo;
      ranges.set(k, [io, p.idx.length]);
      vo += p.pos.length / 3;
      io += p.idx.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const e in this.extras) geometry.setAttribute(e, new THREE.BufferAttribute(ex[e], this.extras[e]));
    geometry.setIndex(new THREE.BufferAttribute(idx, 1));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return { geometry, ranges, fullIndex: idx.slice() };
  }
}

// vertical strip on a circle; out = +1 faces outwards, −1 inwards
function wall(g, d, angles, R, y0, y1, out, ex) {
  let prev = null;
  for (const a of angles) {
    const c = Math.cos(a), s = Math.sin(a);
    const x = d.x + R * c, z = d.z + R * s, u = a * R;
    const i0 = g.v(x, y0, z, c * out, 0, s * out, u, y0, ex);
    const i1 = g.v(x, y1, z, c * out, 0, s * out, u, y1, ex);
    if (prev) g.quad(prev[0], i0, i1, prev[1]);
    prev = [i0, i1];
  }
}
// horizontal annulus strip between two radii; up = +1 / −1
function ring(g, d, angles, Ra, Rb, y, up, exA, exB) {
  let prev = null;
  for (const a of angles) {
    const c = Math.cos(a), s = Math.sin(a);
    const i0 = g.v(d.x + Ra * c, y, d.z + Ra * s, 0, up, 0, d.x + Ra * c, d.z + Ra * s, exA);
    const i1 = g.v(d.x + Rb * c, y, d.z + Rb * s, 0, up, 0, d.x + Rb * c, d.z + Rb * s, exB ?? exA);
    if (prev) g.quad(prev[0], i0, i1, prev[1]);
    prev = [i0, i1];
  }
}
// flat cap over a power cell: centre → ring at min(rho, rMid) → ring at rho
function fan(g, d, outline, y, up, rMid, exC, exM, exO) {
  const ic = g.v(d.x, y, d.z, 0, up, 0, d.x, d.z, exC);
  let prev = null;
  for (const { a, rho } of outline) {
    const c = Math.cos(a), s = Math.sin(a);
    const rm = Math.min(rho, rMid ?? rho);
    const im = g.v(d.x + rm * c, y, d.z + rm * s, 0, up, 0, d.x + rm * c, d.z + rm * s, exM ?? exC);
    let io = im;
    if (rMid != null) io = g.v(d.x + rho * c, y, d.z + rho * s, 0, up, 0, d.x + rho * c, d.z + rho * s, exO ?? exM ?? exC);
    if (prev) {
      g.tri(ic, prev[0], im);
      if (rMid != null && (rho > rm + 1e-4 || prev[2] > prev[3] + 1e-4)) g.quad(prev[0], im, io, prev[1]);
    }
    prev = [im, io, rho, rm];
  }
}
// quad in the radial plane at angle a (normal = tangent · sign)
function radialCap(g, d, a, Ra, Rb, y0, y1, sign, ex) {
  const c = Math.cos(a), s = Math.sin(a);
  const nx = -s * sign, nz = c * sign;
  const i0 = g.v(d.x + Ra * c, y0, d.z + Ra * s, nx, 0, nz, Ra, y0, ex);
  const i1 = g.v(d.x + Rb * c, y0, d.z + Rb * s, nx, 0, nz, Rb, y0, ex);
  const i2 = g.v(d.x + Rb * c, y1, d.z + Rb * s, nx, 0, nz, Rb, y1, ex);
  const i3 = g.v(d.x + Ra * c, y1, d.z + Ra * s, nx, 0, nz, Ra, y1, ex);
  g.quad(i0, i1, i2, i3);
}
// axis-aligned box (all faces outwards), uv in metres
function box(g, x0, x1, y0, y1, z0, z1, ex) {
  const f = (pts, n) => {
    const ids = pts.map((p, k) => g.v(p[0], p[1], p[2], n[0], n[1], n[2], n[1] ? p[0] : n[0] ? p[2] : p[0], n[1] ? p[2] : p[1], ex));
    g.quad(ids[0], ids[1], ids[2], ids[3]);
  };
  f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
  f([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1]);
  f([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0]);
  f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
  f([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
  f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
}
// free planar polygon (convex or fan-able from its first vertex) with a given normal
function poly(g, pts, n, ex) {
  const ids = pts.map((p) => g.v(p[0], p[1], p[2], n[0], n[1], n[2], Math.abs(n[1]) > 0.5 ? p[0] : Math.abs(n[2]) > 0.5 ? p[0] : p[2], Math.abs(n[1]) > 0.5 ? p[2] : p[1], ex));
  for (let i = 1; i < ids.length - 1; i++) g.tri(ids[0], ids[i], ids[i + 1]);
}

// ── shared uniforms and materials ───────────────────────────────────────────────────────────────
export const U = { lights: { value: 0.8 }, time: { value: 0 } };
let MATS = null;

function railTexture(bars) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 128);
  g.fillStyle = '#17181a';
  g.fillRect(0, 0, 64, 7); // flat top rail
  g.fillRect(0, 122, 64, 4); // bottom rail
  if (bars) for (let i = 0; i < 4; i++) g.fillRect(6 + i * 16, 0, 3, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.name = bars ? 'foro-rail-bars' : 'foro-rail-plain';
  return t;
}

const WINDOW_VERT = /* glsl */ `
attribute vec4 aWin;
attribute vec2 aWinUv;
varying vec4 vWin;
varying vec2 vWinUv;
`;
const WINDOW_FRAG_HEAD = /* glsl */ `
uniform float uLights;
varying vec4 vWin;
varying vec2 vWinUv;
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
// interior mapping: every bay looks into a warm box room (back wall, ceiling, floor, side walls),
// with black frames, sheer curtains and lit / dim / dark rooms. mode: 0 home, 1 cap, 2 downlight,
// 3 shopfront, 4 office.
const WINDOW_FRAG = /* glsl */ `
{
  float mode = vWin.y;
  if (mode > 0.5 && mode < 1.5) {
    diffuseColor.rgb = vec3(0.07, 0.066, 0.062); // section cut: dark, like a poché
    roughnessFactor = 0.95;
  } else if (mode > 1.5 && mode < 2.5) {
    diffuseColor.rgb = vec3(0.9, 0.86, 0.8);
    totalEmissiveRadiance = vec3(1.0, 0.74, 0.44) * (uLights * vWin.z * 5.0);
  } else {
    vec3 Nv = normalize(vNormal);
    vec3 Upv = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vec3 Tgv = normalize(cross(Upv, Nv));
    vec3 Vd = normalize(vViewPosition);
    vec3 rd = vec3(dot(-Vd, Tgv), dot(-Vd, Upv), max(dot(Vd, Nv), 0.02));
    float shop = step(2.5, mode) * (1.0 - step(3.5, mode));
    float office = step(3.5, mode);
    float bayW = mix(1.32, 2.7, shop);
    bayW = mix(bayW, 1.5, office);
    float H = vWin.w;
    float sd = floor(vWin.x + 0.5);
    float u = vWinUv.x;
    float v = vWinUv.y;
    float bay = floor(u / bayW);
    float fu = u / bayW - bay;
    float roomW = bayW * mix(3.0, 2.0, shop);
    float room = floor(u / roomW);
    float h1 = wHash(vec2(room, sd));
    float h2 = wHash(vec2(room + 17.3, sd + 71.0));
    float occ = vWin.z;
    float lit = step(1.0 - mix(0.14, 0.86, occ), h1);
    float dim = (1.0 - lit) * step(0.5, h2);
    float level = lit * mix(0.55, 1.15, h2) + dim * 0.12;
    float fw = mix(0.034, 0.055, shop) / bayW;
    float frame = max(step(fu, fw), step(1.0 - fw, fu));
    frame = max(frame, max(step(v, 0.07), step(H - 0.09, v)));
    frame = max(frame, shop * max(step(abs(v - 3.05), 0.05), step(v, 0.2)));
    float door = shop * step(0.74, wHash(vec2(bay, sd + 21.0)));
    frame = max(frame, door * max(step(abs(fu - 0.5), 0.011) * step(v, 2.5), step(abs(v - 2.5), 0.035)));
    float D = mix(3.4 + 2.2 * h2, 7.0, shop);
    vec3 ro = vec3(u - room * roomW, v, 0.0);
    float tx = rd.x > 0.0 ? (roomW - ro.x) / rd.x : -ro.x / min(rd.x, -1e-4);
    float ty = rd.y > 0.0 ? (H - ro.y) / rd.y : -ro.y / min(rd.y, -1e-4);
    float tz = D / rd.z;
    float t = min(tz, min(tx, ty));
    vec3 hp = ro + rd * t;
    vec3 warm = mix(vec3(1.0, 0.56, 0.25), vec3(1.0, 0.72, 0.43), h1);
    warm = mix(warm, mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.8, 0.56), h2), shop);
    warm = mix(warm, mix(vec3(1.0, 0.78, 0.54), vec3(0.94, 0.88, 0.78), h1), office);
    float fade = 1.0 - 0.5 * clamp(hp.z / D, 0.0, 1.0);
    vec3 inC;
    if (t == tz) {
      float gx = hp.x / roomW;
      float gy = hp.y / H;
      float lamp = exp(-14.0 * ((gx - 0.25 - 0.5 * h2) * (gx - 0.25 - 0.5 * h2) * 2.0 + (gy - 0.6) * (gy - 0.6)));
      float blk = step(0.45, wHash(vec2(floor(gx * 5.0) + room * 3.0, sd + 9.0))) * step(gy, 0.3 + 0.22 * h1);
      float shelf = shop * step(0.5, fract(gy * 5.0)) * 0.25;
      inC = warm * (0.3 + 0.28 * gy + lamp * 1.9) * (1.0 - 0.7 * blk - shelf) * (1.0 - 0.35 * shop);
    } else if (t == ty) {
      inC = rd.y > 0.0 ? warm * 0.95 * fade : warm * vec3(0.5, 0.35, 0.24) * 0.75 * fade;
    } else {
      inC = warm * mix(0.6, 0.4, shop) * fade;
    }
    float curtW = 0.1 + 0.38 * wHash(vec2(bay, sd + 3.0));
    float hasC = step(0.45, wHash(vec2(room + 5.0, sd))) * (1.0 - shop) * (1.0 - office * 0.7);
    float cur = hasC * step(fu, curtW);
    float folds = 0.78 + 0.22 * sin(u * 41.0);
    float glassDay = 0.028;
    vec3 em = inC * level;
    em = mix(em, warm * folds * (0.36 * level + 0.008), cur * 0.7);
    em *= uLights * mix(0.82, 0.62, max(shop, office));
    vec3 base = mix(vec3(glassDay, glassDay * 1.1, glassDay * 1.25), vec3(0.2, 0.19, 0.175) * folds, cur * 0.6);
    diffuseColor.rgb = mix(base, vec3(0.012, 0.012, 0.014), frame);
    roughnessFactor = mix(0.07, 0.55, max(frame, cur * 0.25));
    totalEmissiveRadiance = em * (1.0 - frame);
  }
}
`;

const GLOW_VERT = /* glsl */ `
attribute float aGlow;
varying float vGlow;
`;

function inject(material, { key, vertHead, vertMain, fragHead, fragMain }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLights = U.lights;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vertHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertMain}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${fragHead}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${fragMain}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

export function getFacadeMaterials(quality = 'medium') {
  if (MATS && MATS.quality === quality) return MATS;
  const glowInject = (m, key, strength) =>
    inject(m, {
      key,
      vertHead: GLOW_VERT,
      vertMain: 'vGlow = aGlow;',
      fragHead: 'uniform float uLights;\nvarying float vGlow;',
      fragMain: `totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * (vGlow * uLights * ${strength.toFixed(3)}) * diffuseColor.rgb;`,
    });
  const soffit = glowInject(getMaterial('plaster', 'chiaro', { color: 0xe0d6c8, key: 'foro-soffit-base' }).clone(), 'foro-soffit', 0.34);
  soffit.name = 'foro-soffit';
  const deck = glowInject(getMaterial('stonePaving').clone(), 'foro-deck', 0.22);
  deck.vertexColors = true;
  deck.name = 'foro-deck';
  const glass = inject(new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.08, metalness: 0, envMapIntensity: 1.25, name: 'foro-windows' }), {
    key: 'foro-windows',
    vertHead: WINDOW_VERT,
    vertMain: 'vWin = aWin;\nvWinUv = aWinUv;',
    fragHead: WINDOW_FRAG_HEAD,
    fragMain: WINDOW_FRAG,
  });
  const rail = new THREE.MeshStandardMaterial({
    map: railTexture(quality !== 'low'),
    color: 0xffffff,
    roughness: 0.5,
    metalness: 0.4,
    transparent: true,
    alphaTest: 0.03,
    depthWrite: false,
    side: THREE.DoubleSide,
    name: 'foro-railing',
  });
  MATS = {
    quality,
    band: getMaterial('terracottaFins', 'chiaro', { color: 0xa6c6ea, key: 'foro-band2' }),
    fins: getMaterial('terracotta', 'chiaro', { color: 0xa4c2e4, key: 'foro-fins2' }),
    fascia: getMaterial('bronze'),
    lawn: getMaterial('grass'),
    soffit,
    deck,
    glass,
    rail,
  };
  return MATS;
}

const SOIL = [0.2, 0.15, 0.11];
const WHITE = [1, 1, 1];
export const newGeos = () => ({
  band: new Geo(),
  fascia: new Geo(),
  soffit: new Geo({ aGlow: 1 }),
  deck: new Geo({ aGlow: 1, color: 3 }, { color: 1 }),
  glass: new Geo({ aWin: 4, aWinUv: 2 }),
  rail: new Geo(),
  lawn: new Geo(),
});

// window strip on the glazing circle
function glassWall(g, d, angles, R, y0, y1, seed, mode, occ) {
  let prev = null;
  const H = y1 - y0;
  for (const a of angles) {
    const c = Math.cos(a), s = Math.sin(a);
    const x = d.x + R * c, z = d.z + R * s, u = a * R + (seed % 13) * 3.7 + 40;
    const i0 = g.v(x, y0, z, c, 0, s, u, 0, { aWin: [seed, mode, occ, H], aWinUv: [u, 0] });
    const i1 = g.v(x, y1, z, c, 0, s, u, H, { aWin: [seed, mode, occ, H], aWinUv: [u, H] });
    if (prev) g.quad(prev[0], i0, i1, prev[1]);
    prev = [i0, i1];
  }
}
function lampQuad(g, x, y, z, k) {
  const h = 0.09;
  const ex = { aWin: [0, 2, k, 1], aWinUv: [0, 0] };
  const a = g.v(x - h, y, z - h, 0, -1, 0, 0, 0, ex), b = g.v(x + h, y, z - h, 0, -1, 0, 1, 0, ex), c = g.v(x + h, y, z + h, 0, -1, 0, 1, 1, ex), e = g.v(x - h, y, z + h, 0, -1, 0, 0, 1, ex);
  g.quad(a, b, c, e);
}

/** Split an arc [a0, a1] of radius R into alternating solid / open stretches (metres → radians). */
function stretches(a0, a1, R, rand, solidShare = 0.66) {
  const out = [];
  let a = a0;
  let solid = rand() < 0.7;
  while (a < a1 - 1e-4) {
    const len = solid ? 3.2 + rand() * 5.5 * solidShare * 1.5 : 2.2 + rand() * 2.6;
    let b = Math.min(a1, a + len / R);
    if (a1 - b < 1.2 / R) b = a1;
    out.push({ a0: a, a1: b, solid });
    a = b;
    solid = !solid;
  }
  return out;
}

const inStair = (x, z) => x > STAIR.xL - 0.6 && x < STAIR.x1 + 0.6 && z > 17.2;
export const STAIR = { x0: -12.5, x1: -30.5, xL: -34.0, z0: 21.0, z1: 24.0, top: 9.0 };

/**
 * Residential level n (3…13): storey discs + roof discs.
 * → { geos, fins:[{x,y,z,rot,sx,sy,sz,tag}], plants:[{kind, position, scale, rotation, seed, tag}] }
 */
export function buildLevel(n, q, into = { geos: newGeos(), fins: [], plants: [] }) {
  const { geos, fins, plants } = into;
  const { storey, roof } = discsAt(n);
  const all = [...storey, ...roof];
  const fy = floorY(n);
  const ys = fy - LEVELS.slab;
  const step = TAU / q.segs;
  const H = LEVELS.floorHeight;

  for (const d of all) {
    const isRoof = roof.includes(d);
    const rand = rng(d.seed * 31 + n * 7.7);
    const mc = MOUNT_CELLS.get(`${n}:${d.id}`);
    const tFull = mc?.full && !isRoof ? mc.id : null; // terrace sector replaced by a unit
    const tGlass = mc && !isRoof ? mc.id : null;
    const tRoof = mc?.full && isRoof ? mc.id : null; // roof garden replaced by a roof service
    // trees on the lower roofs of a cluster that hosts a roof service hide with it (their canopies reach over the deck)
    const tTree = tRoof || (isRoof ? ROOF_SERVICE_OF[d.cluster] : null) || undefined;
    const R = d.r;
    const yDeck = fy - LEVELS.deckDrop + (isRoof ? ROOF_RAISE : 0);
    const lit = isRoof ? 0 : litOf(d, n);
    const below = n - 1 >= d.bottom && d.top >= n - 1 ? litOf(d, n - 1) : 0;

    // slab: soffit (ceiling of the terrace below) and deck
    const outline = cellOutline(d, all, step);
    if (n >= 4) fan(geos.soffit.tag(null), d, outline, ys, -1, d.rg + 0.25, { aGlow: 0 }, { aGlow: below }, { aGlow: below * 0.3 });
    if (n >= 4 || isRoof) fan(geos.deck.tag(null), d, outline, yDeck, 1, d.rg, { aGlow: 0, color: WHITE }, { aGlow: lit * 0.9, color: WHITE }, { aGlow: lit * 0.25, color: WHITE });

    // edge: parapet band / railing / planters / plants / fins on the exposed arcs
    const arcs = exposedArcs(d, all, 'r');
    const yb = n >= 4 ? ys : fy - 0.06;
    const pw = isRoof ? 0.4 : 0.5; // planter width
    for (const [A0, A1] of arcs) {
      for (const st of stretches(A0, A1, R, rand, isRoof ? 0.9 : 0.66)) {
        const angles = arcAngles(st.a0, st.a1, step);
        const band = geos.band.tag(tFull);
        if (st.solid) {
          const yt = fy + 0.75 + (isRoof ? ROOF_RAISE : 0);
          wall(band, d, angles, R, yb, yt, 1);
          ring(band, d, angles, R - 0.12, R, yt, 1);
          wall(band, d, angles, R - 0.12, yDeck, yt, -1);
          wall(band, d, angles, R - 0.12 - pw, yDeck, yDeck + 0.55, -1);
          ring(band, d, angles, R - 0.12 - pw, R - 0.12 - pw + 0.06, yDeck + 0.55, 1);
          for (const [a, sgn] of [[st.a0, -1], [st.a1, 1]]) {
            radialCap(band, d, a, R - 0.12 - pw, R - 0.12, yDeck, yDeck + 0.55, sgn);
            radialCap(band, d, a, R - 0.12, R, yb, yt, sgn);
          }
          ring(geos.deck.tag(tFull), d, angles, R - 0.12 - pw + 0.06, R - 0.12, yDeck + 0.48, 1, { aGlow: 0, color: SOIL });
          // plants: shrubs in the planter, cascades over the rim
          const len = (st.a1 - st.a0) * R;
          const lush = 0.55 + 0.45 * hash1(d.seed + n * 3.3 + st.a0);
          for (let s = 0.35 + rand() * 0.4; s < len - 0.25; s += 0.62 + rand() * 0.5) {
            if (rand() > q.plants * lush) continue;
            const a = st.a0 + s / R;
            const rr = R - 0.12 - pw / 2;
            const kind = rand() < 0.12 ? 'fern' : 'shrub';
            plants.push({ kind, position: [d.x + rr * Math.cos(a), yDeck + 0.5, d.z + rr * Math.sin(a)], scale: kind === 'fern' ? 0.7 + rand() * 0.3 : 0.85 + rand() * 0.65, seed: d.seed * 13 + n * 101 + s * 7, tag: tFull || undefined });
          }
          for (let s = 0.4 + rand() * 0.6; s < len - 0.3; s += 0.8 + rand() * 0.9) {
            if (rand() > q.plants * lush * 0.9) continue;
            const a = st.a0 + s / R;
            plants.push({ kind: 'cascade', position: [d.x + (R - 0.05) * Math.cos(a), yt + 0.02, d.z + (R - 0.05) * Math.sin(a)], scale: 0.85 + rand() * 0.9, rotation: Math.atan2(Math.cos(a), Math.sin(a)), seed: d.seed * 17 + n * 59 + s * 3, tag: tFull || undefined });
          }
        } else {
          const yt = fy + 0.1 + (isRoof ? ROOF_RAISE : 0);
          wall(band, d, angles, R, yb, yt, 1);
          ring(band, d, angles, R - 0.12, R, yt, 1);
          wall(band, d, angles, R - 0.12, yDeck, yt, -1);
          // railing strip: u in bar tiles, v 0…1 over 1.0 m
          const g = geos.rail.tag(tFull);
          let prev = null;
          for (const a of angles) {
            const c = Math.cos(a), s = Math.sin(a), rr = R - 0.06;
            const i0 = g.v(d.x + rr * c, yt, d.z + rr * s, c, 0, s, (a * rr) / 0.44, 0);
            const i1 = g.v(d.x + rr * c, yt + 1.0, d.z + rr * s, c, 0, s, (a * rr) / 0.44, 1);
            if (prev) g.quad(prev[0], i0, i1, prev[1]);
            prev = [i0, i1];
          }
        }
      }

      // vertical fins in loose clusters (storey) / crown ring on slim posts (roof)
      const L = (A1 - A0) * R;
      if (!isRoof) {
        let s = 0.3 + rand() * 1.6;
        while (s < L - 0.3) {
          const k = 2 + Math.floor(rand() * 4);
          for (let i = 0; i < k && s < L - 0.25; i++) {
            const a = A0 + s / R;
            fins.push({ x: d.x + (R - 0.1) * Math.cos(a), y: yb, z: d.z + (R - 0.1) * Math.sin(a), rot: Math.PI / 2 - a, sx: 1, sy: H, sz: 1, tag: tFull });
            s += 0.48 + rand() * 0.5;
          }
          s += (3.5 + rand() * 8) * q.finGap;
        }
      } else {
        // crown: ribbed band raised on slim posts, with a few openings
        const y0 = fy + ROOF_RAISE + 2.3;
        const y1 = y0 + 1.95;
        let a = A0;
        while (a < A1 - 0.25 / R) {
          const len = 6 + rand() * 12;
          const b = Math.min(A1, a + len / R);
          const angles = arcAngles(a, b, step);
          const band = geos.band.tag(null);
          wall(band, d, angles, R + 0.02, y0, y1, 1);
          wall(band, d, angles, R - 0.14, y0, y1, -1);
          ring(band, d, angles, R - 0.14, R + 0.02, y1, 1);
          ring(band, d, angles, R - 0.14, R + 0.02, y0, -1);
          radialCap(band, d, a, R - 0.14, R + 0.02, y0, y1, -1);
          radialCap(band, d, b, R - 0.14, R + 0.02, y0, y1, 1);
          const np = Math.max(2, Math.round(((b - a) * R) / 2.3));
          for (let i = 0; i <= np; i++) {
            const ap = a + ((b - a) * i) / np;
            fins.push({ x: d.x + (R - 0.06) * Math.cos(ap), y: fy, z: d.z + (R - 0.06) * Math.sin(ap), rot: Math.PI / 2 - ap, sx: 1.1, sy: 2.3 + ROOF_RAISE, sz: 0.4, tag: null });
          }
          a = b + (rand() < 0.45 ? (1.5 + rand() * 2.5) / R : 0);
        }
      }
    }

    if (!isRoof) {
      // glazing + dark cap of the storey
      const occ = occupancy(d, n);
      const g = geos.glass.tag(tGlass);
      for (const [a0, a1] of exposedArcs(d, storey, 'rg')) glassWall(g, d, arcAngles(a0, a1, step), d.rg, yDeck, fy + H - LEVELS.slab, d.seed * 16 + n, 0, occ);
      fan(g, d, cellOutline(d, storey, step * 1.5, 'rg'), fy + H - LEVELS.slab - 0.012, 1, null, { aWin: [0, 1, 0, 1], aWinUv: [0, 0] });
    } else {
      // roof garden: lawn patches, trees, shrubs (inside the crown ring)
      const lawn = geos.lawn.tag(tRoof);
      const nPatch = d.kind === 'core' ? 6 : 4;
      for (let i = 0; i < nPatch; i++) {
        const a = rand() * TAU;
        const rr = rand() * (R - 2.6);
        const cx = d.x + rr * Math.cos(a), cz = d.z + rr * Math.sin(a);
        const pr = 1.3 + rand() * 1.5;
        const blob = { x: cx, z: cz };
        const o = arcAngles(0, TAU, 0.5).map((t) => ({ a: t, rho: pr * (0.8 + 0.3 * Math.sin(t * 3 + i)) }));
        fan(lawn, blob, o, yDeck + 0.03, 1);
        const kind = rand() < 0.3 ? 'olive' : 'tree';
        plants.push({ kind, position: [cx, yDeck + 0.03, cz], scale: kind === 'olive' ? 1.15 + rand() * 0.45 : 1.2 + rand() * 0.65, seed: d.seed + i * 5 + n, tag: tTree });
        for (let k = 0; k < 4; k++) {
          if (rand() > q.plants) continue;
          const b = rand() * TAU, br = pr * (0.3 + rand() * 0.6);
          plants.push({ kind: rand() < 0.3 ? 'grassTuft' : 'shrub', position: [cx + br * Math.cos(b), yDeck + 0.03, cz + br * Math.sin(b)], scale: 0.8 + rand() * 0.6, seed: d.seed * 3 + i * 11 + k, tag: tRoof || undefined });
        }
      }
    }

    // downlights under this slab, for the terrace below
    if (n >= 4 && below > 0.15) {
      const g = geos.glass.tag(null);
      const rr = (d.rg + R) / 2 + 0.2;
      for (const [a0, a1] of exposedArcs(d, all, 'r')) {
        const len = (a1 - a0) * rr;
        const k = Math.max(1, Math.round(len / 2.4));
        for (let i = 0; i < k; i++) {
          const a = a0 + ((i + 0.5) / k) * (a1 - a0);
          lampQuad(g, d.x + rr * Math.cos(a), ys - 0.012, d.z + rr * Math.sin(a), below);
        }
      }
    }
  }
  return { geos, fins, plants };
}

/** Base levels: 1 = ground (shopfronts), 2 = offices on the roof of level 1, 3 = elevated piazza. */
export function buildBaseLevel(n, q, into) {
  const { geos, plants } = into;
  const step = TAU / q.segs / 3;
  if (n === 1 || n === 2) {
    // glazed fronts of this level
    const discs = baseDiscsAt(n);
    const y0 = floorY(n) + (n === 1 ? 0.02 : -0.04);
    const y1 = n === 1 ? 4.1 : 8.05;
    for (const d of discs) {
      for (const [a0, a1] of exposedArcs(d, discs, 'rg')) {
        // break the arc at the limits of a service bay so that the bay is its own tagged range
        const cuts = [a0, a1];
        if (d.bay) {
          const st = STAGING[d.bay];
          for (const lim of [Math.PI / 2 - st.dir - st.half, Math.PI / 2 - st.dir + st.half]) for (const off of [-TAU, 0, TAU]) if (lim + off > a0 + 1e-4 && lim + off < a1 - 1e-4) cuts.push(lim + off);
        }
        cuts.sort((p, r) => p - r);
        for (let i = 0; i < cuts.length - 1; i++) {
          const tag = bayAt(d, (cuts[i] + cuts[i + 1]) / 2);
          const occ = n === 1 ? 0.92 : 0.35 + 0.3 * hash1(d.seed + i);
          glassWall(geos.glass.tag(tag), d, arcAngles(cuts[i], cuts[i + 1], step), d.rg, y0, y1, d.seed + i, n === 1 ? 3 : 4, occ);
        }
      }
    }
    if (n === 1) return;
  }
  // slab over the level below (n = 2: roof of the shops; n = 3: the elevated piazza)
  const discs = baseDiscsAt(n - 1);
  const fy = floorY(n);
  const ys = n === 2 ? 4.1 : 8.05;
  const yDeck = fy - LEVELS.deckDrop;
  const rand = rng(n * 977);
  for (const d of discs) {
    const outline = cellOutline(d, discs, step);
    const glow = n === 2 ? 0.7 : 0.3;
    fan(geos.soffit.tag(null), d, outline, ys, -1, d.rg, { aGlow: 0 }, { aGlow: glow }, { aGlow: glow * 0.5 });
    fan(geos.deck.tag(null), d, outline, yDeck, 1, null, { aGlow: 0, color: WHITE });
    for (const [A0, A1] of exposedArcs(d, discs, 'r')) {
      const angles = arcAngles(A0, A1, step);
      const yt = fy + (n === 2 ? 0.36 : 0.16);
      const fascia = geos.fascia.tag(null);
      wall(fascia, d, angles, d.r, ys, yt, 1);
      ring(fascia, d, angles, d.r - 0.16, d.r, yt, 1);
      wall(fascia, d, angles, d.r - 0.16, yDeck, yt, -1);
      const L = (A1 - A0) * d.r;
      // warm downlights under the canopy
      const rr = (d.rg + d.r) / 2;
      const k = Math.round(L / 3.2);
      for (let i = 0; i < k; i++) {
        const a = A0 + ((i + 0.5) / k) * (A1 - A0);
        lampQuad(geos.glass.tag(null), d.x + rr * Math.cos(a), ys - 0.012, d.z + rr * Math.sin(a), n === 2 ? 0.9 : 0.5);
      }
      if (n === 3) {
        // slim balustrade around the elevated piazza (not across the stair landing)
        const g = geos.rail.tag(null);
        let prev = null;
        for (const a of angles) {
          const c = Math.cos(a), s = Math.sin(a), rr2 = d.r - 0.08;
          const x = d.x + rr2 * c, z = d.z + rr2 * s;
          if (inStair(x, z)) {
            prev = null;
            continue;
          }
          const i0 = g.v(x, yt, z, c, 0, s, (a * rr2) / 0.44, 0);
          const i1 = g.v(x, yt + 1.0, z, c, 0, s, (a * rr2) / 0.44, 1);
          if (prev) g.quad(prev[0], i0, i1, prev[1]);
          prev = [i0, i1];
        }
      }
      // roof gardens: a planted strip along the edge (lawn, shrubs, lavender, grasses, small trees)
      const w = n === 2 ? 1.7 : 2.6;
      const clear = (x, z) => !inStair(x, z) && (n === 2 ? !baseDiscsAt(2).some((b) => Math.hypot(x - b.x, z - b.z) < b.rg + 0.5) : !TRUNKS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 0.7));
      let a = A0;
      while (a < A1 - 2 / d.r) {
        const len = 5 + rand() * 12;
        const b = Math.min(A1, a + len / d.r);
        const mid = (a + b) / 2;
        const mx = d.x + (d.r - w / 2) * Math.cos(mid), mz = d.z + (d.r - w / 2) * Math.sin(mid);
        if (clear(mx, mz) && clear(d.x + (d.r - w) * Math.cos(a), d.z + (d.r - w) * Math.sin(a)) && clear(d.x + (d.r - w) * Math.cos(b), d.z + (d.r - w) * Math.sin(b))) {
          ring(geos.lawn.tag(null), d, arcAngles(a, b, step), d.r - 0.3 - w, d.r - 0.3, yDeck + 0.03, 1);
          for (let s = 0.4; s < (b - a) * d.r - 0.4; s += 0.75 + rand() * 0.7) {
            if (rand() > q.plants) continue;
            const pa = a + s / d.r;
            const pr = d.r - 0.45 - rand() * (w - 0.3);
            const roll = rand();
            const kind = roll < 0.42 ? 'shrub' : roll < 0.62 ? 'lavender' : roll < 0.84 ? 'grassTuft' : 'fern';
            plants.push({ kind, position: [d.x + pr * Math.cos(pa), yDeck + 0.03, d.z + pr * Math.sin(pa)], scale: 0.8 + rand() * 0.7, seed: n * 1000 + s * 9 + a * 77 });
          }
          if (n === 3 && rand() < 0.75) plants.push({ kind: rand() < 0.4 ? 'olive' : 'tree', position: [mx, yDeck + 0.03, mz], scale: 0.75 + rand() * 0.4, seed: mid * 31 + n });
          for (let s = 0.6; s < (b - a) * d.r - 0.5; s += 1.5 + rand() * 1.6) {
            const pa = a + s / d.r;
            if (rand() < q.plants * 0.7) plants.push({ kind: 'cascade', position: [d.x + (d.r - 0.06) * Math.cos(pa), yt + 0.02, d.z + (d.r - 0.06) * Math.sin(pa)], scale: 0.6 + rand() * 0.5, rotation: Math.atan2(Math.cos(pa), Math.sin(pa)), seed: pa * 53 + n });
          }
        }
        a = b + (1.5 + rand() * 4) / d.r;
      }
    }
  }
  if (n === 3) buildStair(geos);
}

// the angular bronze stair from the plaza up to the elevated piazza
function buildStair(geos) {
  const { x0, x1, xL, z0, z1, top } = STAIR;
  const steps = 60;
  const rise = top / steps;
  const run = (x0 - x1) / steps;
  const deck = geos.deck.tag(null);
  const ex = { aGlow: 0.25, color: [0.86, 0.82, 0.76] };
  for (let i = 0; i < steps; i++) {
    const xa = x0 - i * run, xb = xa - run, y = (i + 1) * rise;
    poly(deck, [[xa, y - rise, z0 + 0.2], [xa, y - rise, z1 - 0.2], [xa, y, z1 - 0.2], [xa, y, z0 + 0.2]], [1, 0, 0], ex);
    poly(deck, [[xa, y, z0 + 0.2], [xa, y, z1 - 0.2], [xb, y, z1 - 0.2], [xb, y, z0 + 0.2]], [0, 1, 0], ex);
  }
  // landing + bridge to the piazza
  poly(deck, [[x1, top + 0.01, 17.6], [x1, top + 0.01, z1 - 0.2], [xL + 0.2, top + 0.01, z1 - 0.2], [xL + 0.2, top + 0.01, 17.6]], [0, 1, 0], ex);
  const f = geos.fascia.tag(null);
  const xa = x0 + 0.6;
  const xg = x1 + (top - 1.2) / (top / (x0 - x1)); // where the underside reaches the ground
  for (const [za, zb] of [[z0, z0 + 0.22], [z1 - 0.22, z1]]) {
    for (const [z, nz] of [[za, -1], [zb, 1]]) {
      poly(f, [[xa, 1.05, z], [x1, top + 1.05, z], [x1, top - 1.2, z], [xg, 0, z]], [0, 0, nz]);
      poly(f, [[xa, 0, z], [xa, 1.05, z], [xg, 0, z]], [0, 0, nz]);
      poly(f, [[x1, top + 1.05, z], [xL, top + 1.05, z], [xL, top - 1.2, z], [x1, top - 1.2, z]], [0, 0, nz]);
    }
    // top edge of the stringer and nose at the foot
    const sl = Math.hypot(x0 - x1, top);
    const n = [top / sl, (x0 - x1) / sl, 0];
    poly(f, [[xa, 1.05, za], [xa, 1.05, zb], [x1, top + 1.05, zb], [x1, top + 1.05, za]], n);
    poly(f, [[x1, top + 1.05, za], [x1, top + 1.05, zb], [xL, top + 1.05, zb], [xL, top + 1.05, za]], [0, 1, 0]);
    poly(f, [[xa, 0, za], [xa, 0, zb], [xa, 1.05, zb], [xa, 1.05, za]], [1, 0, 0]);
  }
  // underside of the flight and of the landing, end wall, side parapets of the bridge
  const sl = Math.hypot(xg - x1, top - 1.2);
  poly(f, [[xg, 0, z0], [xg, 0, z1], [x1, top - 1.2, z1], [x1, top - 1.2, z0]], [-(top - 1.2) / sl, -(xg - x1) / sl, 0]);
  poly(f, [[x1, top - 1.2, z0], [x1, top - 1.2, z1], [xL, top - 1.2, z1], [xL, top - 1.2, z0]], [0, -1, 0]);
  box(f, xL - 0.22, xL, top - 1.2, top + 1.05, 18.4, z1);
  box(f, x1, x1 + 0.22, top - 1.2, top + 1.05, 18.4, z0);
  box(f, xL, x1, top - 1.2, top - 0.02, 17.6, z0);
  // two slim piers under the landing
  box(f, xL + 0.5, xL + 0.95, 0, top - 1.2, z0 + 0.4, z0 + 0.85);
  box(f, xL + 0.5, xL + 0.95, 0, top - 1.2, z1 - 0.85, z1 - 0.4);
}

/** Additive ribbon hugging the exposed arcs of `discs` (key = radius) between y0 and y1. */
export function ribbonGeometry(discs, among, y0, y1, grow = 0.3, key = 'r', step = 0.12) {
  const g = new Geo();
  for (const d of discs) {
    for (const [a0, a1] of exposedArcs(d, among, key)) {
      let prev = null;
      const R = d[key] + grow;
      const angles = arcAngles(a0, a1, step);
      angles.forEach((a, k) => {
        const c = Math.cos(a), s = Math.sin(a);
        const u = (k / (angles.length - 1)) * 2 - 1;
        const i0 = g.v(d.x + R * c, y0, d.z + R * s, c, 0, s, u, 0);
        const i1 = g.v(d.x + R * c, y1, d.z + R * s, c, 0, s, u, 1);
        if (prev) g.quad(prev[0], i0, i1, prev[1]);
        prev = [i0, i1];
      });
    }
  }
  return g.build().geometry;
}

export function highlightMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.43, 0.1) }, uBand: { value: 0.09 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uOpacity; uniform vec3 uColor; uniform float uBand;
      varying vec2 vUv;
      void main() {
        float edge = max(1.0 - smoothstep(0.0, uBand, vUv.y), smoothstep(1.0 - uBand, 1.0, vUv.y));
        float ends = smoothstep(0.975, 1.0, abs(vUv.x));
        float sweep = 0.5 + 0.5 * sin(vUv.x * 6.0 - uTime * 2.6);
        float pulse = 0.76 + 0.24 * sin(uTime * 3.2);
        float glow = (0.55 + 0.35 * sweep + 0.15 * (1.0 - vUv.y)) * pulse + edge * 1.25 + ends * 1.0;
        gl_FragColor = vec4(uColor * glow * uOpacity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

/** One unit-size fin (0.10 × 1 × 0.32 m, origin at its foot) for the instanced mesh. */
export function finGeometry() {
  const g = new THREE.BoxGeometry(0.1, 1, 0.32);
  g.translate(0, 0.5, 0);
  return g;
}
