// Geometry toolkit of the interior shell: material bins (one merged mesh per material / role /
// layer) and emitters that write position + normal + uv (metres) straight into them.
import * as THREE from 'three';
import { tagRole } from '../../materials/library.js';

/**
 * Bins: collects triangles per material spec and turns every bin into ONE mesh.
 *   spec = { m: role | material name | THREE.Material, o?: getMaterial opts, cast = true, receive = true,
 *            layer = 'common' | 'full' | 'cut', order?: renderOrder, name? }
 */
export class Bins {
  constructor() {
    this.map = new Map();
  }
  get(spec, layer) {
    const m = spec.m;
    const lay = layer || spec.layer || 'common';
    const key = `${lay}|${m.isMaterial ? m.uuid : m}|${spec.o ? spec.o.key || JSON.stringify(spec.o) : ''}|${spec.cast === false ? 0 : 1}${spec.receive === false ? 0 : 1}|${spec.order || 0}`;
    let b = this.map.get(key);
    if (!b) {
      b = { spec, layer: lay, p: [], n: [], u: [], extra: null };
      this.map.set(key, b);
    }
    return b;
  }
  /** → [{ mesh, layer }] */
  build(mood, namePrefix = '') {
    const out = [];
    for (const b of this.map.values()) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.n), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2));
      if (b.extra) for (const [name, e] of Object.entries(b.extra)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(e.data), e.size));
      const mesh = new THREE.Mesh(g);
      const s = b.spec;
      if (s.m.isMaterial) mesh.material = s.m;
      else tagRole(mesh, s.m, mood, s.o);
      mesh.castShadow = s.cast !== false;
      mesh.receiveShadow = s.receive !== false;
      if (s.order) mesh.renderOrder = s.order;
      mesh.name = `${namePrefix}${s.name || (s.m.isMaterial ? s.m.name || 'mat' : s.m)}`;
      out.push({ mesh, layer: b.layer });
    }
    return out;
  }
}

// ───────────────────────────────────────── emitters ─────────────────────────────────────────

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** Quad P0 P1 P2 P3 (arrays [x,y,z]), counter-clockwise seen from its front. uv: [[u,v] × 4] or metres along the edges. */
export function quad(b, P0, P1, P2, P3, uv) {
  _a.set(P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]);
  _b.set(P3[0] - P0[0], P3[1] - P0[1], P3[2] - P0[2]);
  const lu = _a.length(), lv = _b.length();
  _c.crossVectors(_a, _b).normalize();
  const u = uv || [[0, 0], [lu, 0], [lu, lv], [0, lv]];
  b.p.push(P0[0], P0[1], P0[2], P1[0], P1[1], P1[2], P2[0], P2[1], P2[2], P0[0], P0[1], P0[2], P2[0], P2[1], P2[2], P3[0], P3[1], P3[2]);
  for (let i = 0; i < 6; i++) b.n.push(_c.x, _c.y, _c.z);
  b.u.push(u[0][0], u[0][1], u[1][0], u[1][1], u[2][0], u[2][1], u[0][0], u[0][1], u[2][0], u[2][1], u[3][0], u[3][1]);
}

/**
 * Vertical quad from plan point (x0,z0) to (x1,z1) between y0 and y1. Front normal = (−dz, dx):
 * walking along the edges of a polygon with positive polygonArea(), the front looks INTO the polygon.
 * u = uOff + distance, v = y.
 */
export function vquad(b, x0, z0, x1, z1, y0, y1, uOff = 0) {
  if (y1 - y0 < 1e-4) return;
  const l = Math.hypot(x1 - x0, z1 - z0);
  if (l < 1e-5) return;
  quad(b, [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [[uOff, y0], [uOff + l, y0], [uOff + l, y1], [uOff, y1]]);
}

const triShape = (contour, holes) => THREE.ShapeUtils.triangulateShape(contour.map((p) => new THREE.Vector2(p[0], p[1])), (holes || []).map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))));

/** Horizontal polygon [[x,z]…] at height y, facing up or down. uvFn(x, z) → [u, v] (default plan metres). */
export function flat(b, poly, y, up = true, uvFn = null, holes = null) {
  if (poly.length < 3) return;
  const pts = holes ? poly.concat(...holes) : poly;
  let tris;
  try {
    tris = triShape(poly, holes);
  } catch (e) {
    return;
  }
  for (const t of tris) {
    let A = pts[t[0]], B = pts[t[1]], C = pts[t[2]];
    // normal.y of (B−A)×(C−A) in (x, y, z) = (Bz−Az)(Cx−Ax) − (Bx−Ax)(Cz−Az)
    const ny = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]);
    if (Math.abs(ny) < 1e-10) continue;
    if (ny > 0 !== up) {
      const s = B;
      B = C;
      C = s;
    }
    b.p.push(A[0], y, A[1], B[0], y, B[1], C[0], y, C[1]);
    const n = up ? 1 : -1;
    b.n.push(0, n, 0, 0, n, 0, 0, n, 0);
    const ua = uvFn ? uvFn(A[0], A[1]) : A, ub = uvFn ? uvFn(B[0], B[1]) : B, uc = uvFn ? uvFn(C[0], C[1]) : C;
    b.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  }
}

/** Vertical faces along a closed polygon between y0 and y1, facing outwards (or inwards). */
export function sides(b, poly, y0, y1, outward = true) {
  const pos = area(poly) > 0;
  const n = poly.length;
  let u = 0;
  for (let i = 0; i < n; i++) {
    const A = poly[i], B = poly[(i + 1) % n];
    const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
    // positive area: walking A→B the front of vquad looks inwards
    if (pos === outward) vquad(b, B[0], B[1], A[0], A[1], y0, y1, -u - l);
    else vquad(b, A[0], A[1], B[0], B[1], y0, y1, u);
    u += l;
  }
}

/**
 * Oriented box along the plan segment A→B, lateral extent l0…l1 along the left normal (−dz, dx),
 * height y0…y1. faces: any of '+' (side at l1), '-' (side at l0), 'a', 'b' (ends), 't' (top), 'u' (underside).
 */
export function obox(b, ax, az, bx, bz, l0, l1, y0, y1, faces = '+-abtu') {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-5 || y1 - y0 < 1e-5) return;
  const ux = dx / len, uz = dz / len;
  const nx = -uz, nz = ux;
  const p = (s, l) => [ax + ux * s + nx * l, az + uz * s + nz * l];
  const A0 = p(0, l0), A1 = p(0, l1), B0 = p(len, l0), B1 = p(len, l1);
  if (faces.includes('+')) vquad(b, A1[0], A1[1], B1[0], B1[1], y0, y1);
  if (faces.includes('-')) vquad(b, B0[0], B0[1], A0[0], A0[1], y0, y1);
  if (faces.includes('a')) vquad(b, A0[0], A0[1], A1[0], A1[1], y0, y1);
  if (faces.includes('b')) vquad(b, B1[0], B1[1], B0[0], B0[1], y0, y1);
  const w = l1 - l0;
  if (faces.includes('t')) quad(b, [A0[0], y1, A0[1]], [A1[0], y1, A1[1]], [B1[0], y1, B1[1]], [B0[0], y1, B0[1]], [[0, 0], [w, 0], [w, len], [0, len]]);
  if (faces.includes('u')) quad(b, [A0[0], y0, A0[1]], [B0[0], y0, B0[1]], [B1[0], y0, B1[1]], [A1[0], y0, A1[1]], [[0, 0], [0, len], [w, len], [w, 0]]);
}

/** Box centred at (cx, cz) with size sx (along the heading) × sz, rotated by `rot` radians about Y (three.js sense). */
export function rbox(b, cx, cz, sx, sz, y0, y1, rot = 0, faces) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const hx = (sx / 2) * c, hz = (-sx / 2) * s;
  obox(b, cx - hx, cz - hz, cx + hx, cz + hz, -sz / 2, sz / 2, y0, y1, faces);
}

/** Flat disc (n-gon) at height y. */
export function disc(b, cx, cz, r, y, up = true, n = 10) {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push([cx + Math.cos((i / n) * 6.2832) * r, cz + Math.sin((i / n) * 6.2832) * r]);
  flat(b, pts, y, up);
}

const _v = new THREE.Vector3(), _nm = new THREE.Matrix3();
/** Appends a BufferGeometry (position, normal?, uv?) transformed by a Matrix4. Returns the triangle count. */
export function addGeometry(b, geometry, matrix) {
  const pos = geometry.attributes.position;
  if (!pos) return 0;
  const nor = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const idx = geometry.index;
  const count = idx ? idx.count : pos.count;
  if (matrix) _nm.getNormalMatrix(matrix);
  for (let i = 0; i < count; i++) {
    const k = idx ? idx.getX(i) : i;
    _v.fromBufferAttribute(pos, k);
    if (matrix) _v.applyMatrix4(matrix);
    b.p.push(_v.x, _v.y, _v.z);
    if (nor) {
      _v.fromBufferAttribute(nor, k);
      if (matrix) _v.applyMatrix3(_nm).normalize();
      b.n.push(_v.x, _v.y, _v.z);
    } else b.n.push(0, 1, 0);
    if (uv) b.u.push(uv.getX(k), uv.getY(k));
    else b.u.push(0, 0);
  }
  return count / 3;
}

// ───────────────────────────────────────── plan maths ─────────────────────────────────────────

/** Signed area of [[x,z]…] (same sign convention as layouts.polygonArea). */
export function area(poly) {
  let a = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i], q = poly[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Copy of the polygon with positive area (interior on the (−dz, dx) side of every edge). */
export const positive = (poly) => (area(poly) >= 0 ? poly.map((p) => [p[0], p[1]]) : poly.map((p) => [p[0], p[1]]).reverse());

/** Intersection of line (p, d) with line (q, e); null when (nearly) parallel. */
export function lineHit(p, d, q, e) {
  const cr = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(cr) < 0.035) return null;
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / cr;
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}

/** Distance along the ray (o, dir) to the nearest edge of a closed polygon, within (min, max); else null. */
export function rayToPoly(o, dir, poly, min = 0.02, max = 1.2) {
  let best = null;
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const cr = dir[0] * ez - dir[1] * ex;
    if (Math.abs(cr) < 1e-9) continue;
    const t = ((a[0] - o[0]) * ez - (a[1] - o[1]) * ex) / cr;
    const s = ((a[0] - o[0]) * dir[1] - (a[1] - o[1]) * dir[0]) / cr;
    if (t > min && t < max && s >= -0.001 && s <= 1.001 && (best == null || t < best)) best = t;
  }
  return best;
}

/**
 * Offsets a polyline / polygon by `d` along the left normal (−dz, dx) of the travel direction,
 * with mitred joins (limited). closed = true treats it as a ring.
 */
export function offsetLine(pts, d, closed = false) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
    const c = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    let d1x = p[0] - a[0], d1z = p[1] - a[1], d2x = c[0] - p[0], d2z = c[1] - p[1];
    let l1 = Math.hypot(d1x, d1z), l2 = Math.hypot(d2x, d2z);
    if (l1 < 1e-9) {
      d1x = d2x;
      d1z = d2z;
      l1 = l2;
    }
    if (l2 < 1e-9) {
      d2x = d1x;
      d2z = d1z;
      l2 = l1;
    }
    if (l1 < 1e-9) {
      out.push([p[0], p[1]]);
      continue;
    }
    const n1x = -d1z / l1, n1z = d1x / l1, n2x = -d2z / l2, n2z = d2x / l2;
    let mx = n1x + n2x, mz = n1z + n2z;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) {
      out.push([p[0] + n1x * d, p[1] + n1z * d]);
      continue;
    }
    mx /= ml;
    mz /= ml;
    const k = Math.min(2.5, 1 / Math.max(0.2, mx * n1x + mz * n1z));
    out.push([p[0] + mx * d * k, p[1] + mz * d * k]);
  }
  return out;
}

/** Polygon inset by `d` (towards the inside, whatever the winding). */
export function insetPoly(poly, d) {
  const pos = positive(poly);
  return offsetLine(pos, d, true);
}

/** Resamples an open polyline at (about) `step` metres → [{ p:[x,z], t:[tx,tz] (unit tangent), s }]. */
export function resample(pts, step) {
  const out = [];
  let total = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    total += l;
  }
  if (total < 1e-6) return out;
  const n = Math.max(1, Math.round(total / step));
  let i = 0, acc = 0;
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * total;
    while (i < seg.length - 1 && acc + seg[i] < s) acc += seg[i++];
    const f = seg[i] > 1e-9 ? Math.min(1, (s - acc) / seg[i]) : 0;
    const a = pts[i], c = pts[i + 1];
    const l = seg[i] || 1;
    out.push({ p: [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f], t: [(c[0] - a[0]) / l, (c[1] - a[1]) / l], s });
  }
  return out;
}

/** Deterministic pseudo-random generator. */
export function prng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export const hashStr = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
};
