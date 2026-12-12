// Furniture modelling kit, shared by every furniture family (see furniture.js for the registry).
//
// CONVENTIONS
// • Units are metres. Every geometry returned by the kit is NON-INDEXED and carries position +
//   normal + uv, with UVs in METRES (box projection, per face), so the library textures keep their
//   real scale and the interior builder can merge static meshes by material.
// • Never scale a mesh non-uniformly: ask the kit for the size you need (builders are parametric).
// • Primitives are centred on the origin unless stated otherwise; place them with mesh({ at, rot })
//   or collect them in parts() (one merged mesh per material: few draw calls).
// • `quality` everywhere = 'low' | 'medium' | 'high' (or app.quality, or 0 | 1 | 2).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterial, tagRole, ROLE_NAMES } from '../../materials/library.js';

const ROLES = new Set(ROLE_NAMES);
const V = (p) => (p && p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ───────────────────────────────────────── basics ─────────────────────────────────────────

/** qLevel(quality) → 0 | 1 | 2 for 'low' | 'medium' | 'high' (accepts app.quality or a number). */
export function qLevel(quality) {
  if (typeof quality === 'number') return clamp(Math.round(quality), 0, 2);
  const l = quality && typeof quality === 'object' ? quality.level : quality;
  return l === 'low' ? 0 : l === 'high' ? 2 : 1;
}

/** seg(quality, low, medium, high) → the segment count for the quality level. */
export function seg(quality, low, medium, high) {
  return [low, medium, high][qLevel(quality)];
}

/**
 * rng(seed) → r(): deterministic random in [0, 1). seed = number | string.
 * Helpers: r.range(a, b), r.int(a, b) (inclusive), r.pick(array), r.sign(), r.chance(p).
 */
export function rng(seed = 1) {
  let s = 0;
  if (typeof seed === 'string') {
    s = 2166136261;
    for (let i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619);
  } else s = Math.floor((Number(seed) || 0) * 9973 + 0x9e3779b9);
  s >>>= 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.chance = (p) => r() < p;
  return r;
}

/**
 * boxUV(geometry, { grain = 'y' }) → NON-INDEXED geometry with uv in metres, projected per face on
 * the dominant axis of the face normal. `grain` = the axis the texture's v direction follows where
 * possible ('y' = vertical boards; 'x' / 'z' = along that horizontal axis, e.g. a table top).
 * Keeps the (smooth) vertex normals. Every kit primitive already went through it.
 */
export function boxUV(geometry, { grain = 'y' } = {}) {
  let g = geometry;
  if (g.index) {
    g = geometry.toNonIndexed();
    geometry.dispose();
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position.array;
  const n = g.attributes.position.count;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i + 2 < n; i += 3) {
    const a = i * 3;
    const ux = pos[a + 3] - pos[a], uy = pos[a + 4] - pos[a + 1], uz = pos[a + 5] - pos[a + 2];
    const vx = pos[a + 6] - pos[a], vy = pos[a + 7] - pos[a + 1], vz = pos[a + 8] - pos[a + 2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
    // axis indices (0 x, 1 y, 2 z) used as u and v for this face
    let iu, iv;
    if (nx >= ny && nx >= nz) [iu, iv] = grain === 'z' ? [1, 2] : [2, 1];
    else if (ny >= nz) [iu, iv] = grain === 'x' ? [2, 0] : [0, 2];
    else [iu, iv] = grain === 'x' ? [1, 0] : [0, 1];
    for (let k = 0; k < 3; k++) {
      uv[(i + k) * 2] = pos[a + k * 3 + iu];
      uv[(i + k) * 2 + 1] = pos[a + k * 3 + iv];
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  return g;
}

/** place(geometry, at = [x, y, z], rot = [rx, ry, rz]) → the same geometry, transformed (baked). */
export function place(geometry, at, rot) {
  if (rot) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')));
  if (at) geometry.translate(at[0], at[1], at[2]);
  return geometry;
}

/** merge(geometries) → one non-indexed geometry (position, normal, uv). */
export function merge(geometries) {
  const list = geometries.filter(Boolean).map((g) => (g.index ? boxUV(g) : g));
  if (!list.length) return new THREE.BufferGeometry();
  if (list.length === 1) return list[0];
  const out = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  return out;
}

/** triangles(object3D | geometry) → triangle count. */
export function triangles(o) {
  const count = (g) => (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3;
  if (o.isBufferGeometry) return count(o);
  let n = 0;
  o.traverse((c) => {
    if (c.isMesh) n += count(c.geometry);
  });
  return Math.round(n);
}

// ──────────────────────────────────────── primitives ────────────────────────────────────────

/** box(w, h, d, { grain }) → sharp box centred on the origin (12 triangles): hidden carcasses, thin panels. */
export function box(w, h, d, opts) {
  return boxUV(new THREE.BoxGeometry(w, h, d), opts);
}

function axisCoords(half, r, k, m) {
  const inner = half - r;
  const c = [];
  for (let i = 0; i < k; i++) c.push(-inner - r * Math.tan((1 - i / k) * (Math.PI / 4)));
  if (inner > 1e-6) for (let i = 0; i <= m; i++) c.push(-inner + (2 * inner * i) / m);
  else c.push(0);
  for (let i = 1; i <= k; i++) c.push(inner + r * Math.tan((i / k) * (Math.PI / 4)));
  return c;
}

// Welded rounded-box grid: k segments per 45° of corner, m[axis] segments on the flats.
function softGrid(w, h, d, r, k, m, deform) {
  const half = [w / 2, h / 2, d / 2];
  r = clamp(r, 1e-4, Math.min(half[0], half[1], half[2]));
  const coords = half.map((hf, a) => axisCoords(hf, r, k, m[a]));
  const pos = [];
  const nor = [];
  const idx = [];
  const map = new Map();
  const p = [0, 0, 0];
  const vert = () => {
    const inn = [0, 0, 0];
    const dir = [0, 0, 0];
    let l = 0;
    for (let a = 0; a < 3; a++) {
      const lim = half[a] - r;
      inn[a] = clamp(p[a], -lim, lim);
      dir[a] = p[a] - inn[a];
      l += dir[a] * dir[a];
    }
    l = Math.sqrt(l) || 1;
    const x = inn[0] + (dir[0] * r) / l, y = inn[1] + (dir[1] * r) / l, z = inn[2] + (dir[2] * r) / l;
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    let i = map.get(key);
    if (i === undefined) {
      i = pos.length / 3;
      pos.push(x, y, z);
      nor.push(dir[0] / l, dir[1] / l, dir[2] / l);
      map.set(key, i);
    }
    return i;
  };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    const cb = coords[b], cc = coords[c];
    for (const s of [1, -1]) {
      const grid = [];
      for (let i = 0; i < cb.length; i++)
        for (let j = 0; j < cc.length; j++) {
          p[a] = s * half[a];
          p[b] = cb[i];
          p[c] = cc[j];
          grid.push(vert());
        }
      const nc = cc.length;
      for (let i = 0; i < cb.length - 1; i++)
        for (let j = 0; j < nc - 1; j++) {
          const v00 = grid[i * nc + j], v10 = grid[(i + 1) * nc + j], v11 = grid[(i + 1) * nc + j + 1], v01 = grid[i * nc + j + 1];
          if (s > 0) idx.push(v00, v10, v11, v00, v11, v01);
          else idx.push(v00, v11, v10, v00, v01, v11);
        }
    }
  }
  if (deform) {
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.length; i += 3) {
      deform(v.set(pos[i], pos[i + 1], pos[i + 2]));
      pos[i] = v.x;
      pos[i + 1] = v.y;
      pos[i + 2] = v.z;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (deform) g.computeVertexNormals();
  else g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/**
 * roundedBox(w, h, d, r = 0.01, { quality, segments, grain, deform }) → box centred on the origin
 * with every edge rounded by r (clamped to the half size). segments = arc steps per 45° (default
 * by quality: 1 / 2 / 3; tiny radii use 1 = a chamfer-like soft edge that catches the light).
 * deform(v: Vector3) may move each vertex (normals are recomputed).
 */
export function roundedBox(w, h, d, r = 0.01, { quality, segments, grain, deform } = {}) {
  if (r < 1e-4) return box(w, h, d, { grain });
  const k = segments || (r < 0.012 ? 1 : seg(quality, 1, 2, 3));
  return boxUV(softGrid(w, h, d, r, k, [1, 1, 1], deform), { grain });
}

/** slab(w, h, d, { r = 0.004, grain, quality }) → a panel / board / top with softly broken edges. */
export function slab(w, h, d, { r = 0.004, grain, quality } = {}) {
  return roundedBox(w, h, d, Math.min(r, h * 0.45), { quality, grain, segments: r <= 0.006 ? 1 : undefined });
}

/**
 * cushion(w, h, d, { r, pinch = 0.3, bulge = 0, waist = 0, quality }) → soft pillow lying flat
 * (w along X, thickness h along Y, d along Z), centred on the origin. The seam edges are pinched to
 * (1 − pinch)·h and the middle swells to (1 + bulge)·h; waist pulls the middle of each side inwards
 * (pillow "ears"). Seat cushion: pinch 0.2–0.3; scatter pillow: pinch 0.6, waist 0.04, r = h/2.
 */
export function cushion(w, h, d, { r, pinch = 0.3, bulge = 0, waist = 0, quality } = {}) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const rr = r == null ? Math.min(hy * 0.8, 0.06) : r;
  const k = seg(quality, 1, 2, 3);
  const m = seg(quality, 2, 3, 4);
  const g = softGrid(w, h, d, rr, k, [m, 1, m], (v) => {
    const u = clamp(v.x / hx, -1, 1), t = clamp(v.z / hz, -1, 1);
    const fu = 1 - u * u, ft = 1 - t * t;
    const dome = Math.pow(Math.max(0, fu * ft), 0.6);
    v.y *= 1 - pinch + (pinch + bulge) * dome;
    if (waist) {
      v.x *= 1 - waist * ft;
      v.z *= 1 - waist * fu;
    }
  });
  return boxUV(g);
}

/**
 * rod(a, b, rA, rB = rA, { radial, square = false, caps = true, quality }) → straight bar from a to
 * b ([x, y, z]), radius rA at a and rB at b (a tapered leg). square = square section of half side r.
 */
export function rod(a, b, rA, rB = rA, { radial, square = false, caps = true, quality } = {}) {
  const A = V(a), B = V(b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length() || 1e-4;
  const k = square ? Math.SQRT2 : 1;
  let g = new THREE.CylinderGeometry(rB * k, rA * k, len, square ? 4 : radial || seg(quality, 6, 10, 16), 1, !caps, square ? Math.PI / 4 : 0);
  if (square) {
    g = g.toNonIndexed();
    g.computeVertexNormals();
  }
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.multiplyScalar(1 / len)));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return boxUV(g);
}

/** taperedLeg(h, rTop, rBottom = rTop * 0.6, opts) → leg standing on the floor origin, y 0 … h. */
export function taperedLeg(h, rTop, rBottom = rTop * 0.6, opts) {
  return rod([0, 0, 0], [0, h, 0], rBottom, rTop, opts);
}

/**
 * tube(points, radius, { closed = false, radial, step = 0.04, tension = 0.5, quality }) → smooth
 * tube through the points (Catmull-Rom). Open ends are not capped: bury them in something.
 */
export function tube(points, radius, { closed = false, radial, step = 0.04, tension = 0.5, quality } = {}) {
  const pts = points.map(V);
  if (pts.length === 2 && !closed) return rod(pts[0], pts[1], radius, radius, { radial, quality });
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', tension);
  const n = clamp(Math.ceil((curve.getLength() / step) * seg(quality, 0.6, 1, 1.5)), 4, 160);
  return boxUV(new THREE.TubeGeometry(curve, n, radius, radial || seg(quality, 5, 8, 12), closed));
}

/**
 * wire(points, radius, { closed = false, square = false, radial, quality }) → bent bar frame:
 * straight rods between the points with rounded joints (sled bases, rails, lamp arms).
 */
export function wire(points, radius, { closed = false, square = false, radial, quality } = {}) {
  const pts = points.map(V);
  const out = [];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) out.push(rod(pts[i], pts[(i + 1) % pts.length], radius, radius, { square, radial, quality, caps: i === 0 || i === n - 1 || square }));
  if (!square) {
    const rs = radial || seg(quality, 6, 10, 16);
    for (let i = closed ? 0 : 1; i < (closed ? pts.length : pts.length - 1); i++) out.push(boxUV(new THREE.SphereGeometry(radius, rs, Math.max(4, rs >> 1)).translate(pts[i].x, pts[i].y, pts[i].z)));
  }
  return merge(out);
}

/**
 * lathe(profile, { segments, quality, creases = [] }) → solid of revolution around Y.
 * profile = [[radius, y], …] listed from the BOTTOM-centre outwards and up (for a closed solid start
 * and end at radius 0). creases = indices of profile points where the surface has a sharp edge.
 */
export function lathe(profile, { segments, quality, creases = [] } = {}) {
  const n = segments || seg(quality, 14, 24, 40);
  const cuts = [0, ...creases.filter((i) => i > 0 && i < profile.length - 1).sort((a, b) => a - b), profile.length - 1];
  const parts = [];
  for (let s = 0; s < cuts.length - 1; s++) {
    const pts = profile.slice(cuts[s], cuts[s + 1] + 1).map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
    if (pts.length >= 2) parts.push(boxUV(new THREE.LatheGeometry(pts, n)));
  }
  return merge(parts);
}

/** sphere(r, { quality, squash = 1 }) → sphere centred on the origin (squash scales Y analytically). */
export function sphere(r, { quality, squash = 1 } = {}) {
  const n = seg(quality, 14, 24, 40);
  const g = new THREE.SphereGeometry(r, n, Math.max(8, Math.round(n * 0.6)));
  if (squash !== 1) {
    g.scale(1, squash, 1);
    g.computeVertexNormals();
  }
  return boxUV(g);
}

/** rrShape(w, d, r) → THREE.Shape: rectangle w × d centred on the origin with corner radius r. */
export function rrShape(w, d, r = 0) {
  const s = new THREE.Shape();
  const x = w / 2, y = d / 2;
  r = clamp(r, 0, Math.min(x, y));
  if (r < 1e-4) return s.setFromPoints([new THREE.Vector2(-x, -y), new THREE.Vector2(x, -y), new THREE.Vector2(x, y), new THREE.Vector2(-x, y)]);
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** ellipseShape(rx, rz = rx) → THREE.Shape. */
export function ellipseShape(rx, rz = rx) {
  const s = new THREE.Shape();
  s.absellipse(0, 0, rx, rz, 0, Math.PI * 2);
  return s;
}

/** polyShape(points [[x, z], …], holes?) → THREE.Shape. */
export function polyShape(points, holes = []) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}

/**
 * extrude(shape, depth, { bevel = 0, bevelSegments, curveSegments, axis = 'y', grain, quality })
 * → the shape extruded by `depth` with softly bevelled rims; the outline stays exactly the shape.
 * axis 'y' (default): the shape is a PLAN (shape x → X, shape y → +Z) and the solid spans y 0 … depth.
 * axis 'z': the shape is an ELEVATION in XY and the solid spans z −depth/2 … +depth/2.
 */
export function extrude(shape, depth, { bevel = 0, bevelSegments, curveSegments, axis = 'y', grain, quality } = {}) {
  const b = clamp(bevel, 0, depth * 0.49);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * b,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: bevelSegments || seg(quality, 1, 2, 3),
    curveSegments: curveSegments || seg(quality, 6, 10, 16),
  });
  if (axis === 'y') {
    g.translate(0, 0, b - depth);
    g.rotateX(Math.PI / 2);
  } else g.translate(0, 0, b - depth / 2);
  return boxUV(g, { grain });
}

// ───────────────────────────────────────── fabric ─────────────────────────────────────────

/** wrinkle(seed, scale = 1) → f(x, z) in −1 … 1: smooth cloth-like relief (sum of slanted waves). */
export function wrinkle(seed = 1, scale = 1) {
  const r = rng(seed);
  const waves = [];
  for (let i = 0; i < 5; i++) {
    const a = r.range(0, Math.PI);
    const f = r.range(1.6, 5.5) / scale;
    waves.push([Math.cos(a) * f, Math.sin(a) * f, r.range(0, 6.28), 1 / (1 + i * 0.5)]);
  }
  const norm = waves.reduce((s, w) => s + w[3], 0);
  return (x, z) => waves.reduce((s, w) => s + Math.sin(x * w[0] + z * w[1] + w[2]) * w[3], 0) / norm;
}

/**
 * sheet(w, d, { nx, nz, y = (x, z) => 0, quality }) → a cloth surface seen from above (duvets,
 * throws, towels): grid w × d centred on the origin whose height is y(x, z); uv = metres.
 */
export function sheet(w, d, { nx, nz, y = () => 0, quality } = {}) {
  const k = seg(quality, 0.6, 1, 1.6);
  const cx = nx || Math.max(2, Math.round((w / 0.09) * k));
  const cz = nz || Math.max(2, Math.round((d / 0.09) * k));
  const g = new THREE.PlaneGeometry(w, d, cx, cz);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, y(p.getX(i), p.getZ(i)));
    uv.setXY(i, p.getX(i), p.getZ(i));
  }
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

/**
 * drape(width, height, { folds, depth = 0.08, seed = 1, flare = 0.25, quality }) → hanging cloth
 * with soft irregular vertical folds: spans x −width/2 … +width/2, y 0 … height, folds within
 * z ±depth/2 (tighter at the heading, fuller at the hem). uv = metres along the cloth, so use it
 * with a DoubleSide material (role 'curtain'). Curtains, towels, bed valances.
 */
export function drape(width, height, { folds, depth = 0.08, seed = 1, flare = 0.25, quality } = {}) {
  const r = rng(seed);
  const nf = Math.max(1, folds || Math.round(width / 0.15));
  const per = seg(quality, 4, 6, 10);
  const cols = nf * per;
  const rows = seg(quality, 3, 5, 8);
  const ph = [];
  const amp = [];
  let acc = 0;
  const speed = [];
  for (let f = 0; f <= nf; f++) speed.push(r.range(0.75, 1.3));
  for (let i = 0; i <= cols; i++) {
    const t = (i / cols) * nf;
    const f = Math.min(nf - 1, Math.floor(t));
    const sp = speed[f] + (speed[f + 1] - speed[f]) * (t - f);
    ph.push(acc);
    acc += (sp * Math.PI * 2) / per;
  }
  const kPhase = (nf * Math.PI * 2) / (ph[cols] || 1);
  const a0 = [];
  for (let f = 0; f <= nf; f++) a0.push(r.range(0.6, 1));
  for (let i = 0; i <= cols; i++) {
    const t = (i / cols) * nf;
    const f = Math.min(nf - 1, Math.floor(t));
    amp.push((depth / 2) * (a0[f] + (a0[f + 1] - a0[f]) * (t - f)));
  }
  const sway = r.range(0, 6.28);
  const pos = new Float32Array((cols + 1) * (rows + 1) * 3);
  const uv = new Float32Array((cols + 1) * (rows + 1) * 2);
  const idx = [];
  let arc = 0;
  for (let i = 0; i <= cols; i++) {
    const x0 = (i / cols - 0.5) * width;
    if (i > 0) {
      const dz = amp[i] * Math.sin(ph[i] * kPhase) - amp[i - 1] * Math.sin(ph[i - 1] * kPhase);
      arc += Math.hypot(width / cols, dz);
    }
    for (let j = 0; j <= rows; j++) {
      const v = j / rows; // 0 hem … 1 heading
      const low = 1 - v;
      const k = (i * (rows + 1) + j) * 3;
      pos[k] = x0 + low * 0.012 * Math.sin(ph[i] * kPhase * 0.5 + sway);
      pos[k + 1] = v * height;
      pos[k + 2] = amp[i] * (1 - flare + flare * 2 * low * low + 0.0) * Math.sin(ph[i] * kPhase + low * 0.5 * Math.sin(x0 * 3.1 + sway)) * (0.82 + 0.18 * low);
      const q = (i * (rows + 1) + j) * 2;
      uv[q] = arc;
      uv[q + 1] = v * height;
      if (i < cols && j < rows) {
        const a = i * (rows + 1) + j, b = a + rows + 1;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const out = g.toNonIndexed();
  g.dispose();
  return out;
}

// ─────────────────────────────────── meshes, parts, lights ───────────────────────────────────

const NO_CAST = /^(led|sheer|curtain|glass|windowGlow|water|mirror$)/;

function setMaterial(m, material, mood, matOpts) {
  if (material && material.isMaterial) m.material = material;
  else if (ROLES.has(material)) tagRole(m, material, mood, matOpts);
  else m.material = getMaterial(material, mood, matOpts);
  return m;
}

/**
 * mesh(geometry, material, { mood = 'chiaro', at, rot, cast, receive = true, name, matOpts, parent })
 * → THREE.Mesh. material = a mood ROLE (sofa, cushion, accent, tableTop, metal, led, joinery … →
 * tagRole, follows the live Chiaro / Scuro switch), a fixed library material name (blackMetal,
 * ceramic, velvetTeal … → getMaterial) or a THREE.Material. matOpts = getMaterial variant options
 * ({ color, emissive, emissiveIntensity, roughness, intensity, side, key … }). Emitters, glass and
 * sheers do not cast shadows by default.
 */
export function mesh(geometry, material, { mood = 'chiaro', at, rot, cast, receive = true, name, matOpts, parent } = {}) {
  const m = new THREE.Mesh(geometry);
  setMaterial(m, material, mood, matOpts);
  if (at) m.position.set(at[0], at[1], at[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
  m.castShadow = cast != null ? cast : !(typeof material === 'string' && NO_CAST.test(material));
  m.receiveShadow = receive;
  if (name) m.name = name;
  if (parent) parent.add(m);
  return m;
}

/**
 * parts(mood) → collector that merges everything added with the same material into ONE mesh.
 *   P.add(material, geometry, at?, rot?, { cast, matOpts }?) → P     (material as in mesh())
 *   P.addObject(object3D, at?, rot?) → P     bakes a prop group (books(), vase() …) into the bins
 *   P.into(group) → group                    creates the merged meshes (named after the material)
 */
export function parts(mood = 'chiaro') {
  const bins = new Map();
  const P = {
    add(material, geometry, at, rot, opts = {}) {
      if (!geometry) return P;
      const key = `${typeof material === 'string' ? material : material.uuid}|${opts.matOpts ? opts.matOpts.key || JSON.stringify(opts.matOpts) : ''}|${opts.cast ?? ''}`;
      let b = bins.get(key);
      if (!b) bins.set(key, (b = { material, opts, list: [] }));
      b.list.push(at || rot ? place(geometry, at, rot) : geometry);
      return P;
    },
    addObject(obj, at, rot) {
      const holder = new THREE.Group();
      if (at) holder.position.set(at[0], at[1], at[2]);
      if (rot) holder.rotation.set(rot[0], rot[1], rot[2], 'YXZ');
      holder.add(obj);
      holder.updateMatrixWorld(true);
      obj.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        P.add(o.userData.role || o.material, g, null, null, { matOpts: o.userData.roleOpts, cast: o.castShadow });
      });
      holder.remove(obj);
      return P;
    },
    into(group) {
      for (const b of bins.values()) {
        const m = mesh(merge(b.list), b.material, { mood, cast: b.opts.cast, matOpts: b.opts.matOpts, name: typeof b.material === 'string' ? b.material : b.material.name });
        group.add(m);
      }
      bins.clear();
      return group;
    },
  };
  return P;
}

/**
 * declareLight(group, { position: [x, y, z], color = 0xffd9b0, intensity = 1, distance = 5,
 *   type = 'point' | 'spot', target?: [x, y, z], angle?, name? }) → the descriptor.
 * Appends to group.userData.lights (positions LOCAL to the furniture group); the lighting rig turns
 * them into real lights. intensity is RELATIVE: 1 = an ordinary lamp (a floor or table lamp),
 * 0.4 = an accent / LED strip, 2 = the main pendant of a room.
 */
export function declareLight(group, { position, color = 0xffd9b0, intensity = 1, distance = 5, type = 'point', target, angle, name } = {}) {
  const l = { position: [...position], color, intensity, distance, type };
  if (target) l.target = [...target];
  if (angle) l.angle = angle;
  if (name) l.name = name;
  (group.userData.lights ||= []).push(l);
  return l;
}

/** Soft glowing lampshade material options: mesh(geo, 'ledWarm', { matOpts: GLOW.shade }). */
export const GLOW = {
  shade: { intensity: 1.45, color: 0xffe2bd, key: 'shade' }, // opal glass / fabric shade: bright, mild bloom
  soft: { intensity: 0.9, color: 0xffe6c8, key: 'shadeSoft' }, // large luminous surfaces
};

// ────────────────────────────────────────── props ──────────────────────────────────────────

const BOOK_TINTS = [0xe9e2d2, 0xc9b79a, 0x3a3835, 0x9c5a3c, 0x41503f, 0x7f8a8c, 0xd8d2c6];

/**
 * books({ len = 0.3, h = 0.24, d = 0.17, seed, mood, stack = false, quality }) → Group.
 * stack = false: a row of upright books `len` long along X, standing on y = 0, spines towards −Z.
 * stack = true (or a number = how many): a pile of lying books about len × d, on y = 0.
 */
export function books({ len = 0.3, h = 0.24, d = 0.17, seed = 1, mood = 'chiaro', stack = false } = {}) {
  const r = rng(seed);
  const P = parts(mood);
  const cover = (i) => ({ color: BOOK_TINTS[i % BOOK_TINTS.length], key: `book${i % BOOK_TINTS.length}` });
  if (stack) {
    const n = typeof stack === 'number' ? stack : r.int(2, 4);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = r.range(0.022, 0.042), bw = len * r.range(0.82, 1), bd = d * r.range(0.85, 1);
      P.add('plaster', slab(bw, t, bd, { r: 0.003 }), [r.range(-0.012, 0.012), y + t / 2, r.range(-0.01, 0.01)], [0, r.range(-0.18, 0.18), 0], { matOpts: cover(r.int(0, 6)) });
      y += t;
    }
  } else {
    let x = -len / 2;
    while (x < len / 2 - 0.012) {
      const t = Math.min(r.range(0.016, 0.045), len / 2 - x);
      const bh = h * r.range(0.72, 1), bd = d * r.range(0.8, 1);
      const lean = r.chance(0.1) ? r.range(-0.12, 0.12) : 0;
      P.add('plaster', box(t - 0.0015, bh, bd), [x + t / 2, bh / 2, (bd - d) / 2], [0, 0, lean], { matOpts: cover(r.int(0, 6)) });
      x += t;
    }
  }
  const g = P.into(new THREE.Group());
  g.name = 'books';
  return g;
}

/**
 * vase({ h = 0.3, r = 0.07, style = 'bottle' | 'amphora' | 'cylinder' | 'sphere', material = 'ceramic',
 *   matOpts, mood, quality }) → Mesh standing on y = 0.
 */
export function vase({ h = 0.3, r = 0.07, style = 'bottle', material = 'ceramic', matOpts, mood = 'chiaro', quality } = {}) {
  const P = {
    bottle: [[0, 0], [0.62, 0], [0.7, 0.02], [1, 0.3], [0.95, 0.48], [0.42, 0.68], [0.3, 0.8], [0.3, 0.97], [0.36, 1], [0.24, 1], [0.2, 0.9]],
    amphora: [[0, 0], [0.45, 0], [0.5, 0.02], [0.92, 0.3], [1, 0.52], [0.86, 0.74], [0.56, 0.9], [0.6, 1], [0.48, 1], [0.44, 0.9]],
    cylinder: [[0, 0], [0.96, 0], [1, 0.03], [1, 0.98], [0.97, 1], [0.86, 1], [0.84, 0.9]],
    sphere: [[0, 0], [0.4, 0], [0.74, 0.12], [0.96, 0.34], [1, 0.52], [0.9, 0.74], [0.62, 0.92], [0.4, 0.98], [0.42, 1], [0.32, 1], [0.3, 0.93]],
  }[style] || [];
  const m = mesh(lathe(P.map(([a, b]) => [a * r, b * h]), { quality: Math.max(0, qLevel(quality) - 1) }), material, { mood, matOpts });
  m.name = 'vase';
  return m;
}

/** bowl({ r = 0.14, h = 0.07, material = 'ceramic', matOpts, mood, quality }) → Mesh standing on y = 0. */
export function bowl({ r = 0.14, h = 0.07, material = 'ceramic', matOpts, mood = 'chiaro', quality } = {}) {
  const t = Math.min(0.008, r * 0.08);
  const prof = [[0, 0], [r * 0.42, 0], [r * 0.5, h * 0.06], [r * 0.82, h * 0.5], [r, h], [r - t, h], [r * 0.78 - t, h * 0.56], [r * 0.44, h * 0.2], [0, h * 0.16]];
  const m = mesh(lathe(prof, { quality: Math.max(0, qLevel(quality) - 1), creases: [4, 5] }), material, { mood, matOpts });
  m.name = 'bowl';
  return m;
}

/**
 * leafCards(leaves, { quality }) → ONE geometry of leaf-shaped, creased, drooping cards.
 * leaves = [{ at: Vector3 | [x, y, z] (leaf base), dir: Vector3 (base → tip), up?: Vector3, len, wid, droop = 0.25 }]
 * Use with a DoubleSide foliage material ('foliageDark', 'foliage', 'foliageLight').
 */
export function leafCards(leaves, { quality } = {}) {
  const rows = seg(quality, 2, 3, 5);
  const per = rows * 4 * 3;
  const pos = new Float32Array(leaves.length * per * 3);
  const uv = new Float32Array(leaves.length * per * 2);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), o = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0, q = 0;
  leaves.forEach((lf, li) => {
    o.copy(V(lf.at));
    Z.copy(lf.dir).normalize();
    Y.copy(lf.up || new THREE.Vector3(0, 1, 0));
    if (Math.abs(Y.dot(Z)) > 0.98) Y.set(1, 0, 0);
    X.crossVectors(Y, Z).normalize();
    Y.crossVectors(Z, X);
    const droop = lf.droop == null ? 0.25 : lf.droop;
    const uo = (li * 0.371) % 1.2, vo = (li * 0.713) % 1.2;
    const pt = (s, t) => {
      const wdt = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.85) * lf.wid * 0.5;
      p.copy(o)
        .addScaledVector(X, s * wdt)
        .addScaledVector(Z, t * lf.len * (1 - 0.3 * droop * t))
        .addScaledVector(Y, Math.abs(s) * wdt * 0.32 - droop * lf.len * t * t);
      pos[k++] = p.x;
      pos[k++] = p.y;
      pos[k++] = p.z;
      uv[q++] = uo + s * wdt * 0.18; // a small patch of the foliage texture: one tone per leaf
      uv[q++] = vo + t * lf.len * 0.18;
    };
    for (let j = 0; j < rows; j++) {
      const t0 = j / rows, t1 = (j + 1) / rows;
      for (const s of [-1, 0]) {
        pt(s, t0); pt(s + 1, t0); pt(s + 1, t1);
        pt(s, t0); pt(s + 1, t1); pt(s, t1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * pot({ r = 0.2, h = 0.36, style = 'taper' | 'cylinder' | 'bowl', material = 'ceramic', matOpts, mood, quality })
 * → Group: planter standing on y = 0 with a soil disc; group.userData.soilY = height of the soil.
 */
export function pot({ r = 0.2, h = 0.36, style = 'taper', material = 'ceramic', matOpts, mood = 'chiaro', quality } = {}) {
  const g = new THREE.Group();
  const rb = style === 'cylinder' ? r * 0.98 : style === 'bowl' ? r * 0.55 : r * 0.7;
  const t = Math.max(0.012, r * 0.08);
  const soilY = h - Math.max(0.03, h * 0.1);
  const prof =
    style === 'bowl'
      ? [[0, 0], [rb, 0], [rb + 0.02, 0.012], [r * 0.9, h * 0.45], [r, h * 0.86], [r, h], [r - t, h], [r - t * 1.2, soilY - 0.02]]
      : [[0, 0], [rb - 0.012, 0], [rb, 0.012], [r, h - 0.006], [r - 0.003, h], [r - t, h], [r - t, soilY - 0.02]];
  g.add(mesh(lathe(prof, { quality, creases: style === 'bowl' ? [5, 6] : [4, 5] }), material, { mood, matOpts }));
  const soil = new THREE.CircleGeometry(r - t + 0.002, seg(quality, 12, 20, 32));
  soil.rotateX(-Math.PI / 2);
  g.add(mesh(boxUV(soil), 'soil', { mood, at: [0, soilY, 0], cast: false }));
  g.userData.soilY = soilY;
  g.name = 'pot';
  return g;
}

/**
 * pottedPlant({ h = 1.3, w = 0.6, variant = 'bush' | 'tree' | 'fern', seed, mood, quality, potStyle,
 *   potMaterial, potMatOpts, foliage = 'foliageDark' }) → Group standing on y = 0, inside a w × w footprint:
 *   bush = broad-leaved ficus (img-001), tree = slender indoor tree with a crown, fern = low arching fronds.
 */
export function pottedPlant({ h = 1.3, w = 0.6, variant = 'bush', seed = 1, mood = 'chiaro', quality, potStyle, potMaterial = 'ceramic', potMatOpts, foliage = 'foliageDark' } = {}) {
  const r = rng(seed);
  const g = new THREE.Group();
  g.name = 'pottedPlant';
  const tree = variant === 'tree';
  const fern = variant === 'fern';
  const potR = clamp(w * (tree ? 0.3 : 0.33), 0.09, 0.34);
  const potH = fern ? clamp(h * 0.4, 0.1, 0.3) : clamp(h * (tree ? 0.2 : 0.3), 0.18, 0.52);
  const pp = pot({ r: potR, h: potH, style: potStyle || (tree ? 'cylinder' : 'taper'), material: potMaterial, matOpts: potMatOpts, mood, quality });
  g.add(pp);
  const y0 = pp.userData.soilY;
  const stems = [];
  const leaves = [];
  const up = new THREE.Vector3(0, 1, 0);
  const R = w / 2;
  const dens = seg(quality, 0.6, 1, 1.3);
  if (tree) {
    const top = h * r.range(0.5, 0.58);
    const lean = r.range(-0.05, 0.05);
    const trunk = [[0, y0 - 0.02, 0], [lean * 0.4, y0 + (top - y0) * 0.4, r.range(-0.03, 0.03)], [lean, top, 0]];
    stems.push(tube(trunk, clamp(h * 0.011, 0.012, 0.03), { quality, radial: seg(quality, 5, 7, 10) }));
    const nb = r.int(4, 5);
    const cy = (top + h) / 2 - 0.03, ry = Math.max(0.2, (h - top) / 2 - 0.1), Rc = Math.max(0.12, R - 0.12);
    for (let b = 0; b < nb; b++) {
      const a = (b / nb) * Math.PI * 2 + r.range(-0.3, 0.3);
      const rad = Rc * r.range(0.5, 0.8), ty = cy + ry * r.range(-0.15, 0.6);
      const tip = new THREE.Vector3(Math.cos(a) * rad, ty, Math.sin(a) * rad);
      const mid = new THREE.Vector3(Math.cos(a) * rad * 0.35 + lean, top + (ty - top) * 0.5, Math.sin(a) * rad * 0.35);
      stems.push(tube([[lean, top - 0.03, 0], mid, tip], clamp(h * 0.005, 0.006, 0.014), { quality, radial: 5, step: 0.09 }));
    }
    const n = Math.round(clamp(h * 62, 80, 190) * dens);
    for (let i = 0; i < n; i++) {
      // points in an ellipsoidal crown shell, leaves pointing outwards and slightly down
      const a = r.range(0, Math.PI * 2), el = Math.acos(r.range(-0.75, 1));
      const k = Math.pow(r(), 0.4);
      const d = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
      const at = new THREE.Vector3(d.x * Rc * k + lean * 0.5, cy + d.y * ry * k, d.z * Rc * k);
      const dir = d.clone().add(new THREE.Vector3(r.range(-0.5, 0.5), r.range(-0.5, 0.2), r.range(-0.5, 0.5)));
      const len = r.range(0.1, 0.15) * clamp(h / 2, 0.8, 1.1);
      leaves.push({ at, dir, up, len, wid: len * r.range(0.38, 0.5), droop: r.range(0.1, 0.4) });
    }
  } else if (fern) {
    const n = Math.round(r.int(12, 16) * dens);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.range(-0.2, 0.2);
      const rise = r.range(0.35, 1.25);
      const dir = new THREE.Vector3(Math.cos(a), rise, Math.sin(a));
      const len = Math.min((h - y0) * 0.95, R * 1.5) * r.range(0.7, 1) * (rise > 0.9 ? 0.9 : 1);
      leaves.push({ at: new THREE.Vector3(Math.cos(a) * 0.02, y0 - 0.01, Math.sin(a) * 0.02), dir, up, len, wid: len * r.range(0.2, 0.3), droop: r.range(0.45, 0.8) });
    }
  } else {
    const ns = r.int(4, 6);
    for (let s = 0; s < ns; s++) {
      const a = (s / ns) * Math.PI * 2 + r.range(-0.4, 0.4);
      const sh = (h - y0) * (s === 0 ? 0.9 : r.range(0.55, 0.86));
      const out = R * r.range(0.25, 0.62) * (s === 0 ? 0.3 : 1);
      const base = new THREE.Vector3(Math.cos(a) * potR * 0.25, y0 - 0.02, Math.sin(a) * potR * 0.25);
      const tip = new THREE.Vector3(Math.cos(a) * out, y0 + sh, Math.sin(a) * out);
      const mid = base.clone().lerp(tip, 0.5).add(new THREE.Vector3(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03));
      const curve = new THREE.CatmullRomCurve3([base, mid, tip]);
      stems.push(tube([base, mid, tip], 0.007, { quality, radial: 5, step: 0.1 }));
      const nl = Math.max(4, Math.round((sh / 0.095) * dens));
      for (let i = 0; i < nl; i++) {
        const t = 0.22 + 0.78 * ((i + r.range(0, 0.5)) / nl);
        const at = curve.getPoint(t);
        const la = a + i * 2.4 + r.range(-0.4, 0.4);
        const rise = t > 0.9 ? r.range(0.8, 1.6) : r.range(0.05, 0.7);
        const dir = new THREE.Vector3(Math.cos(la), rise, Math.sin(la));
        const len = clamp(R * 0.95, 0.16, 0.34) * r.range(0.72, 1.05) * (0.75 + 0.35 * (1 - t));
        // keep the leaf inside the footprint
        const reach = Math.hypot(at.x + (Math.cos(la) * len) / Math.hypot(1, rise), at.z + (Math.sin(la) * len) / Math.hypot(1, rise));
        const fit = reach > R * 0.92 ? Math.max(0.4, (R * 0.92) / reach) : 1;
        leaves.push({ at, dir, up, len: len * fit, wid: len * fit * r.range(0.5, 0.64), droop: r.range(0.15, 0.45) });
      }
    }
  }
  if (stems.length) g.add(mesh(merge(stems), 'bark', { mood }));
  g.add(mesh(leafCards(leaves, { quality }), foliage, { mood }));
  return g;
}
