// The site around the building: raised site block with the plaza, the two neighbours, streets,
// the city (instanced blocks with a procedural window grid), tree masses, the skyline silhouettes,
// lamps, city lights and the drifting mist layers. Everything is merged / instanced (≈ 40 draw calls).
//
// World frame: building at the origin, main front +Z. LAYOUT documents what stands where.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getMaterial } from '../../materials/library.js';
import { ATMOS_GLSL } from './atmosphere.js';

export const LAYOUT = {
  groundY: -0.9, // far ground disc (painted city plan)
  streetY: -0.6, // asphalt
  pavementY: -0.45,
  podium: { minX: -156, maxX: 156, minZ: -62, maxZ: 95, y: 0 }, // the site block, 0.45 m above the pavements
  building: { minX: -56, maxX: 56, minZ: -28, maxZ: 24 }, // kept free (the building base stands here)
  plaza: { minX: -62, maxX: 62, minZ: 24, maxZ: 95 }, // brick-red / grey fields with light bands
  steps: { minX: -62, maxX: 62, minZ: 95, maxZ: 96.2 }, // three steps down to the boulevard pavement
  neighbourLeft: { minX: -150, maxX: -88, minZ: 4, maxZ: 52, height: 16, canopyY: 21.2, columnsX: -64.5, canopy: { minX: -153, maxX: -60.5, minZ: -3, maxZ: 59 } }, // glazed volume set back under a big canopy on slanted columns
  neighbourRight: { minX: 72, maxX: 132, minZ: -4, maxZ: 82, height: 14.5, roofY: 15.6, columnsX: 64.5 },
  boulevard: { minZ: 103, maxZ: 137, median: [115, 125], halfLength: 430 }, // along X, pines on the median
  streetBack: { minZ: -84, maxZ: -68 },
  streetLeft: { minX: -176, maxX: -162 },
  streetRight: { minX: 162, maxX: 176 },
  planters: [], // filled by buildSite: { x, z, w, d, h, rot }
  lamps: [], // { x, y, z }
  cityRadius: 1300,
  landmarks: { greatDome: 'azimuth −118° (behind-left, far)', eurArches: 'azimuth 38° (front-right)', smallDome: 'azimuth −32° (front-left, against the sunset)' },
};

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inRect = (x, z, r, m = 0) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;

// ── geometry batch with metre UVs (for the textured library materials) ──────────────────────────
class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.i = [];
  }
  quad(a, b, c, d, n, ua, ub, uc, ud) {
    const i0 = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) this.n.push(...n);
    this.u.push(...ua, ...ub, ...uc, ...ud);
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  top(x0, x1, z0, z1, y) {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]);
  }
  // vertical faces of a box (sides only by default)
  box(x0, x1, y0, y1, z0, z1, { top = true, sides = 'xXzZ' } = {}) {
    if (top) this.top(x0, x1, z0, z1, y1);
    if (sides.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
    if (sides.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]);
    if (sides.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]);
    if (sides.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [z0, y0], [z1, y0], [z1, y1], [z0, y1]);
  }
  mesh(material, name, { receive = true, cast = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.receiveShadow = receive;
    m.castShadow = cast;
    return m;
  }
}

function tubeBetween(a, b, r0, r1 = r0, sides = 10) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
function boxGeo(x0, x1, y0, y1, z0, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

// ── tileable soft noise (mist) ──────────────────────────────────────────────────────────────────
function noiseTexture(size, seed) {
  const r = mulberry(seed);
  const data = new Uint8Array(size * size);
  const acc = new Float32Array(size * size);
  let amp = 1;
  for (let oct = 0; oct < 5; oct++) {
    const cells = 4 << oct;
    const grid = new Float32Array(cells * cells);
    for (let i = 0; i < grid.length; i++) grid[i] = r();
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells;
      const y0 = Math.floor(fy), ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells;
        const x0 = Math.floor(fx), tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const a = grid[(y0 % cells) * cells + (x0 % cells)];
        const b = grid[(y0 % cells) * cells + ((x0 + 1) % cells)];
        const c = grid[((y0 + 1) % cells) * cells + (x0 % cells)];
        const d = grid[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
        acc[y * size + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
      }
    }
    amp *= 0.5;
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, (acc[i] / 1.94) * 255));
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// ── city layout (shared by the instanced blocks, the ground painting and the lights) ────────────
const PITCH_X = 82, PITCH_Z = 66, STREET = 14;
const PARKS = [
  { x: -200, z: 262, r: 125 }, { x: 150, z: 250, r: 70 }, { x: -60, z: -190, r: 80 },
  { x: -300, z: -230, r: 170 }, { x: 330, z: 360, r: 130 }, { x: -430, z: 300, r: 120 }, { x: 560, z: -420, r: 220 },
  { x: -760, z: -640, r: 260 }, { x: 120, z: 760, r: 180 }, { x: -820, z: 520, r: 200 }, { x: 900, z: 300, r: 190 }, { x: 260, z: -820, r: 230 },
];
const NO_BUILD = { minX: -182, maxX: 182, minZ: -90, maxZ: 145 };
const inPark = (x, z, m = 0) => PARKS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + m);
const PLASTER = [0xd9b48c, 0xe3c7a0, 0xcf9d7a, 0xe8d6b8, 0xc98f6e, 0xd8c3a5, 0xbfa58a, 0xe0b890, 0xcfc4b4, 0xd4a888, 0xb98a70, 0xead9c2];

function cityLayout(radius, seed) {
  const r = mulberry(seed);
  const blocks = [];
  const lots = [];
  const n = Math.ceil(radius / PITCH_X) + 1;
  for (let gz = -n; gz <= n; gz++) {
    for (let gx = -n; gx <= n; gx++) {
      const x0 = gx * PITCH_X + STREET / 2, x1 = (gx + 1) * PITCH_X - STREET / 2;
      const z0 = gz * PITCH_Z + STREET / 2, z1 = (gz + 1) * PITCH_Z - STREET / 2;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const type = r();
      const storeys = 4 + Math.floor(r() * 4.2);
      const rolls = [r(), r(), r(), r(), r(), r(), r(), r()];
      if (Math.hypot(cx, cz) > radius) continue;
      if (x1 > NO_BUILD.minX && x0 < NO_BUILD.maxX && z1 > NO_BUILD.minZ && z0 < NO_BUILD.maxZ) continue;
      if (z1 > 97 && z0 < 143) continue; // the boulevard corridor
      if (inPark(cx, cz, 10)) continue;
      const lot = { x0, x1, z0, z1, cx, cz, green: type > 0.8 };
      lots.push(lot);
      const push = (bx, bz, w, d, k) => {
        const h = (storeys + (rolls[k] < 0.25 ? -1 : rolls[k] > 0.8 ? 1 : 0)) * 3.2 + 1.2;
        blocks.push({ x: bx, z: bz, w, d, h, color: PLASTER[Math.floor(rolls[(k + 3) % 8] * PLASTER.length)], seed: rolls[(k + 5) % 8] });
      };
      const W = x1 - x0, D = z1 - z0;
      if (type < 0.34) {
        // perimeter block with a courtyard
        push(cx, z0 + 7, W, 14, 0);
        push(cx, z1 - 7, W, 14, 1);
        if (rolls[6] > 0.35) push(x0 + 7, cz, 14, D - 30, 2);
        if (rolls[7] > 0.5) push(x1 - 7, cz, 14, D - 30, 3);
      } else if (type < 0.66) {
        // parallel palazzine
        const k = 3 + (rolls[6] > 0.6 ? 1 : 0);
        for (let i = 0; i < k; i++) push(x0 + (W / k) * (i + 0.5), cz + (rolls[i] - 0.5) * 6, W / k - 6, D - 8 - rolls[i + 2] * 10, i);
      } else if (type < 0.8) {
        // L-shaped block
        push(cx, z0 + 8, W, 16, 0);
        push(x0 + 8, cz + 8, 16, D - 18, 1);
        push(x1 - 12, z1 - 10, 22, 18, 2);
      } else {
        // slab in a garden
        push(cx + (rolls[0] - 0.5) * 10, cz + (rolls[1] - 0.5) * 8, W * 0.62, 15, 0);
        if (rolls[6] > 0.5) push(cx + (rolls[2] - 0.5) * 20, cz + (rolls[1] > 0.5 ? -16 : 16), 20, 13, 1);
      }
    }
  }
  return { blocks, lots };
}

function paintGround(size, span, layout) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const s = size / span;
  const X = (x) => (x + span / 2) * s;
  const Z = (z) => (z + span / 2) * s;
  const r = mulberry(9);
  g.fillStyle = '#35362f';
  g.fillRect(0, 0, size, size);
  // soft tonal variation
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `hsla(${60 + r() * 60},${10 + r() * 14}%,${14 + r() * 12}%,0.22)`;
    const w = (20 + r() * 120) * s;
    g.fillRect(r() * size, r() * size, w, w * (0.4 + r()));
  }
  // lots
  for (const l of layout.lots) {
    g.fillStyle = l.green ? `hsl(${88 + r() * 20},${24 + r() * 10}%,${15 + r() * 5}%)` : `hsl(${40 + r() * 30},${8 + r() * 8}%,${20 + r() * 7}%)`;
    g.fillRect(X(l.x0), Z(l.z0), (l.x1 - l.x0) * s, (l.z1 - l.z0) * s);
  }
  // parks
  for (const p of PARKS) {
    const grad = g.createRadialGradient(X(p.x), Z(p.z), p.r * s * 0.3, X(p.x), Z(p.z), p.r * s * 1.05);
    grad.addColorStop(0, 'rgba(34,48,26,1)');
    grad.addColorStop(0.8, 'rgba(36,50,28,0.9)');
    grad.addColorStop(1, 'rgba(36,50,28,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(X(p.x), Z(p.z), p.r * s * 1.05, 0, 6.3);
    g.fill();
  }
  // near streets (they continue the explicit street meshes)
  g.fillStyle = '#26272a';
  const B = LAYOUT.boulevard;
  g.fillRect(0, Z(B.minZ - 4), size, (B.maxZ - B.minZ + 8) * s);
  g.fillRect(X(-180), Z(-88), 22 * s, 236 * s);
  g.fillRect(X(158), Z(-88), 22 * s, 236 * s);
  g.fillRect(X(-180), Z(-88), 360 * s, 22 * s);
  g.fillStyle = '#2f3a26';
  g.fillRect(0, Z(B.median[0]), size, (B.median[1] - B.median[0]) * s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ── instanced city blocks with a procedural window grid ─────────────────────────────────────────
function cityBlocks(layout, look) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  // drop the bottom face (never seen)
  const idx = geo.index.array;
  const keep = [];
  const nrm = geo.attributes.normal;
  for (let i = 0; i < idx.length; i += 3) if (nrm.getY(idx[i]) > -0.5) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  geo.setIndex(keep);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.name = 'city-blocks';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLights = look.lights;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFacade;\nvarying float vBlockSeed;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 bScale = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
          vec3 bPos = position * bScale;
          vFacade = vec3( abs( normal.x ) > 0.5 ? bPos.z + bScale.z * 0.5 : bPos.x + bScale.x * 0.5, bPos.y, normal.y );
          vBlockSeed = fract( sin( dot( instanceMatrix[3].xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        #endif`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vFacade;
        varying float vBlockSeed;
        uniform float uLights;
        float bHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 bEmissive = vec3( 0.0 );
        // quantised: an interpolated per-instance value is not bit-exact from pixel to pixel
        float bSeed = floor( vBlockSeed * 255.0 + 0.5 ) / 255.0;
        if ( vFacade.z > 0.5 ) {
          // flat roof: terracotta tiles or grey membrane, darker parapet rim
          vec3 roof = mix( vec3( 0.30, 0.28, 0.26 ), vec3( 0.42, 0.25, 0.18 ), step( 0.55, bSeed ) );
          diffuseColor.rgb = roof * ( 0.85 + 0.3 * bHash( floor( vFacade.xy * 0.2 ) + bSeed ) );
        } else {
          vec2 cell = vec2( 3.3 + bSeed * 0.8, 3.2 );
          vec2 g = vec2( vFacade.x, vFacade.y - 1.0 ) / cell;
          vec2 id = floor( g );
          vec2 f = fract( g );
          float aa = clamp( max( fwidth( g.x ), fwidth( g.y ) ) * 1.6, 0.0, 1.0 );
          float wx = smoothstep( 0.24, 0.27, f.x ) * smoothstep( 0.76, 0.73, f.x );
          float wy = smoothstep( 0.2, 0.24, f.y ) * smoothstep( 0.8, 0.76, f.y );
          float win = mix( wx * wy, 0.27, aa );
          float ground = step( g.y, 0.0 );
          win = mix( win, mix( smoothstep( 0.08, 0.12, f.x ) * smoothstep( 0.92, 0.88, f.x ) * 0.9, 0.7, aa ), ground );
          float rnd = bHash( id + bSeed * 71.0 );
          float rnd2 = bHash( id * 1.7 + bSeed * 13.0 );
          // shutters: some windows closed (green / brown), the rest dark glass
          vec3 glassCol = mix( vec3( 0.05, 0.06, 0.08 ), mix( vec3( 0.16, 0.22, 0.16 ), vec3( 0.25, 0.17, 0.12 ), step( 0.5, bSeed ) ), step( 0.72, rnd2 ) );
          // balcony slab line + cornice
          float slab = ( 1.0 - smoothstep( 0.0, 0.07, f.y ) ) * ( 1.0 - aa ) * 0.35;
          diffuseColor.rgb *= 1.0 - slab;
          diffuseColor.rgb = mix( diffuseColor.rgb, glassCol, win );
          float lit = step( 1.0 - uLights * uLights * mix( 0.34, 0.8, ground ), rnd ) * step( rnd2, 0.72 + ground );
          vec3 warm = mix( vec3( 1.0, 0.56, 0.24 ), vec3( 1.0, 0.8, 0.52 ), rnd2 );
          bEmissive = warm * win * lit * ( 0.45 + 0.9 * rnd2 ) * smoothstep( 0.05, 0.5, uLights );
        }`
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += bEmissive;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, layout.blocks.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  layout.blocks.forEach((b, i) => {
    m.compose(new THREE.Vector3(b.x, -1, b.z), q, new THREE.Vector3(b.w, b.h + 1, b.d));
    mesh.setMatrixAt(i, m);
    col.setHex(b.color).lerp(new THREE.Color(0x9a9088), 0.25).multiplyScalar(0.62 + b.seed * 0.26);
    mesh.setColorAt(i, col);
  });
  mesh.name = 'city-blocks';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// ── far tree masses ─────────────────────────────────────────────────────────────────────────────
function canopyBlobs(layout, count, seed, detail = 0) {
  const r = mulberry(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.3 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.3 + p.getZ(i) * 4.7));
    p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i), -0.25) * k, p.getZ(i) * k);
    const shade = 0.55 + 0.45 * Math.max(0, p.getY(i));
    colors.set([shade, shade, shade], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  mat.name = 'canopy';
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  let i = 0, guard = 0;
  while (i < count && guard++ < count * 40) {
    let x, z, big = false;
    const t = r();
    if (t < 0.55) {
      const park = PARKS[Math.floor(r() * PARKS.length)];
      const a = r() * 6.283, d = Math.sqrt(r()) * park.r;
      x = park.x + Math.cos(a) * d;
      z = park.z + Math.sin(a) * d;
      big = r() < 0.5;
    } else if (t < 0.85 && layout.lots.length) {
      const l = layout.lots[Math.floor(r() * layout.lots.length)];
      x = l.x0 + r() * (l.x1 - l.x0);
      z = l.green ? l.z0 + r() * (l.z1 - l.z0) : l.cz + (r() - 0.5) * 14;
    } else {
      // street trees on the grid lines
      const along = r() < 0.5;
      const line = Math.round((r() - 0.5) * 30);
      x = along ? (r() - 0.5) * 2400 : line * PITCH_X + (r() < 0.5 ? -4 : 4);
      z = along ? line * PITCH_Z + (r() < 0.5 ? -4 : 4) : (r() - 0.5) * 2400;
    }
    const dist = Math.hypot(x, z);
    if (dist < 440 || dist > LAYOUT.cityRadius + 150) continue;
    if (z > 99 && z < 141) continue;
    const s = big ? 9 + r() * 6 : 4.5 + r() * 4;
    q.setFromEuler(e.set(0, r() * 6.283, 0));
    m.compose(new THREE.Vector3(x, s * (big ? 0.75 : 0.9), z), q, new THREE.Vector3(s, s * (big ? 0.55 : 0.8), s));
    mesh.setMatrixAt(i, m);
    col.setHSL(0.24 + r() * 0.08, 0.3 + r() * 0.15, 0.085 + r() * 0.05);
    mesh.setColorAt(i, col);
    i++;
  }
  mesh.count = i;
  mesh.name = 'canopy';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// ── skyline silhouettes (hills, pines on ridges, domes, the EUR arches) ─────────────────────────
function skyline(look) {
  const pos = [];
  const tone = []; // x = darkness tone (0 dark … 1 light), y = haze of the layer
  const tri = (a, b, c, t, hz) => {
    pos.push(...a, ...b, ...c);
    tone.push(t, hz, t, hz, t, hz);
  };
  const P = (ang, rad, y) => [Math.sin(ang) * rad, y, Math.cos(ang) * rad]; // azimuth 0 = +Z, 90° = +X
  const hills = (ang, layer) => {
    const a = ang + layer * 1.7;
    return (
      (Math.sin(a * 2.0 + 0.6) * 0.5 + 0.5) * 0.55 +
      (Math.sin(a * 5.0 + 1.9) * 0.5 + 0.5) * 0.25 +
      (Math.sin(a * 11.0 + 0.3) * 0.5 + 0.5) * 0.12 +
      (Math.sin(a * 23.0 + 2.2) * 0.5 + 0.5) * 0.08
    );
  };
  const LAYERS = [
    { r: 1650, base: 8, amp: 26, haze: 0.5, n: 720 },
    { r: 2500, base: 30, amp: 95, haze: 0.72, n: 540 },
    { r: 3050, base: 70, amp: 190, haze: 0.86, n: 360 },
  ];
  const ridge = (L, li, ang) => L.base + L.amp * hills(ang, li);
  // flat shape facing the centre: pts in metres (u across, v up) placed at azimuth `ang`
  const shape = (L, li, ang, pts, t, y0) => {
    const base = y0 ?? ridge(L, li, ang) - 2;
    const c = P(ang, L.r - 4, 0);
    const tx = Math.cos(ang), tz = -Math.sin(ang); // tangent
    const w = (u, v) => [c[0] + tx * u, base + v, c[2] + tz * u];
    for (let i = 1; i < pts.length - 1; i++) tri(w(...pts[0]), w(...pts[i]), w(...pts[i + 1]), t, L.haze);
  };
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const ellipse = (cu, cv, ru, rv, n = 14, half = false) => {
    const pts = [];
    const span = half ? Math.PI : Math.PI * 2;
    for (let i = 0; i <= n; i++) pts.push([cu + Math.cos((i / n) * span) * ru, cv + Math.sin((i / n) * span) * rv]);
    return pts;
  };
  const pine = (L, li, ang, s, t) => {
    shape(L, li, ang, rect(-0.5 * s, 0.5 * s, 0, 13 * s), t);
    shape(L, li, ang, ellipse(0.4 * s, 14.5 * s, 7.5 * s, 2.6 * s, 10), t);
  };
  const r = mulberry(77);
  LAYERS.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const a0 = (i / L.n) * Math.PI * 2, a1 = ((i + 1) / L.n) * Math.PI * 2;
      const h0 = ridge(L, li, a0), h1 = ridge(L, li, a1);
      tri(P(a0, L.r, -20), P(a1, L.r, -20), P(a1, L.r, h1), 0, L.haze);
      tri(P(a0, L.r, -20), P(a1, L.r, h1), P(a0, L.r, h0), 0, L.haze);
    }
    if (li === 0) {
      // low city skyline: roofs, a few towers and bell towers, pines
      for (let i = 0; i < 520; i++) {
        const ang = r() * Math.PI * 2;
        const w = 14 + r() * 40, h = 6 + r() * 18 + (r() < 0.04 ? 30 : 0);
        shape(L, li, ang, rect(-w / 2, w / 2, 0, h), r() * 0.12);
      }
      for (let i = 0; i < 70; i++) {
        const a = r() * Math.PI * 2;
        const n = 2 + Math.floor(r() * 5);
        for (let k = 0; k < n; k++) pine(L, li, a + (r() - 0.5) * 0.03, 1.0 + r() * 0.55, 0);
      }
    } else if (li === 1) {
      for (let i = 0; i < 46; i++) {
        const a = r() * Math.PI * 2;
        const n = 3 + Math.floor(r() * 6);
        for (let k = 0; k < n; k++) pine(L, li, a + (r() - 0.5) * 0.028, 1.0 + r() * 0.5, 0);
      }
    }
  });
  const deg = Math.PI / 180;
  // the great dome, far away
  {
    const L = LAYERS[1], ang = -118 * deg, s = 1.5;
    const y0 = ridge(L, 1, ang) - 4;
    shape(L, 1, ang, rect(-70 * s, 70 * s, 0, 30 * s), 0.1, y0);
    shape(L, 1, ang, rect(-30 * s, 30 * s, 30 * s, 58 * s), 0.1, y0);
    shape(L, 1, ang, ellipse(0, 58 * s, 27 * s, 40 * s, 18, true), 0.1, y0);
    shape(L, 1, ang, rect(-4.5 * s, 4.5 * s, 96 * s, 112 * s), 0.1, y0);
    shape(L, 1, ang, ellipse(0, 112 * s, 4.5 * s, 6 * s, 8, true), 0.1, y0);
    for (const u of [-56, 56]) shape(L, 1, ang, ellipse(u * s, 30 * s, 9 * s, 14 * s, 10, true), 0.1, y0);
  }
  // the arched cube of the EUR district (lighter stone, dark arches)
  {
    const L = LAYERS[0], ang = 38 * deg, s = 1.25;
    const y0 = ridge(L, 0, ang) - 2;
    shape(L, 0, ang, rect(-36 * s, 36 * s, 0, 8 * s), 0.25, y0);
    shape(L, 0, ang, rect(-29 * s, 29 * s, 8 * s, 68 * s), 0.55, y0);
    for (let row = 0; row < 6; row++) {
      for (let c = 0; c < 9; c++) {
        const u = (-24 + c * 6) * s, v = (12 + row * 9.2) * s;
        shape(L, 0, ang, rect(u - 1.9 * s, u + 1.9 * s, v, v + 4.4 * s), 0.02, y0);
        shape(L, 0, ang, ellipse(u, v + 4.4 * s, 1.9 * s, 1.9 * s, 6, true), 0.02, y0);
      }
    }
  }
  // a smaller dome with a bell tower against the sunset
  {
    const L = LAYERS[0], ang = -32 * deg, s = 1.1;
    const y0 = ridge(L, 0, ang) - 2;
    shape(L, 0, ang, rect(-26 * s, 26 * s, 0, 20 * s), 0.05, y0);
    shape(L, 0, ang, ellipse(0, 20 * s, 13 * s, 17 * s, 14, true), 0.05, y0);
    shape(L, 0, ang, rect(-1.5 * s, 1.5 * s, 36 * s, 44 * s), 0.05, y0);
    shape(L, 0, ang, rect(34 * s, 42 * s, 0, 46 * s), 0.05, y0);
    shape(L, 0, ang, [[33 * s, 46 * s], [43 * s, 46 * s], [38 * s, 56 * s]], 0.05, y0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 2));
  const mat = new THREE.ShaderMaterial({
    name: 'skyline',
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uFog: look.fogColor, uDark: look.silhouette, uLight: look.silhouetteLight },
    vertexShader: /* glsl */ `
      attribute vec2 aTone;
      varying vec2 vTone;
      varying vec3 vWorld;
      void main() {
        vTone = aTone;
        vec4 w = modelMatrix * vec4( position, 1.0 );
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFog;
      uniform vec3 uDark;
      uniform vec3 uLight;
      varying vec2 vTone;
      varying vec3 vWorld;
      ${ATMOS_GLSL}
      void main() {
        vec3 dir = normalize( vWorld - cameraPosition );
        vec3 hor = foroAtmosTint( uFog, dir );
        vec3 base = mix( uDark, uLight, vTone.x );
        // more haze low down: mist lies in the valleys
        float haze = clamp( vTone.y + ( 1.0 - vTone.y ) * exp( - max( vWorld.y, 0.0 ) / 30.0 ) * 0.75, 0.0, 1.0 );
        gl_FragColor = vec4( mix( base, hor, haze ), 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'skyline';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

// coffered soffit / roof panel pattern for the neighbours' big roofs
function roofTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3d3833';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const l = 15 + ((x * 7 + y * 13) % 5) * 2;
      g.fillStyle = `hsl(28,9%,${l}%)`;
      g.fillRect(x * 64 + 4, y * 64 + 4, 56, 56);
      g.fillStyle = 'rgba(255,240,220,0.06)';
      g.fillRect(x * 64 + 4, y * 64 + 4, 56, 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 4);
  t.anisotropy = 4;
  return t;
}

// ── drifting mist layers ────────────────────────────────────────────────────────────────────────
function mistLayers(count, look, noise) {
  const group = new THREE.Group();
  group.name = 'mist';
  const geo = new THREE.CircleGeometry(2300, 48);
  geo.rotateX(-Math.PI / 2);
  const heights = [9, 15, 5, 21];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.ShaderMaterial({
      name: 'mist',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: { uFog: look.fogColor, uAmount: look.mist, uHole: look.mistHole, uTime: look.time, uNoise: { value: noise }, uOffset: { value: new THREE.Vector2(i * 0.37, i * 0.61) }, uGain: { value: 0.62 - i * 0.08 } },
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 w = modelMatrix * vec4( position, 1.0 );
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uFog;
        uniform float uAmount;
        uniform float uTime;
        uniform float uGain;
        uniform float uHole;
        uniform vec2 uOffset;
        uniform sampler2D uNoise;
        varying vec3 vWorld;
        ${ATMOS_GLSL}
        void main() {
          vec2 p = vWorld.xz;
          vec3 ray = vWorld - cameraPosition;
          float dist = length( ray );
          vec3 dir = ray / dist;
          float n = texture2D( uNoise, p * 0.0016 + uOffset + uTime * vec2( 0.0035, 0.0012 ) ).r * 0.62
                  + texture2D( uNoise, p * 0.0053 - uOffset - uTime * vec2( 0.005, 0.0031 ) ).r * 0.38;
          float a = smoothstep( 0.4, 0.78, n );
          float r = length( p );
          a *= smoothstep( 115.0 * uHole, 300.0 * uHole, r ) * ( 1.0 - smoothstep( 1500.0, 2200.0, r ) );
          a *= smoothstep( 70.0, 260.0, dist );
          // thinner when looked at steeply (from above or below), denser at grazing angles
          a *= mix( 1.0, 0.45, smoothstep( 0.02, 0.35, abs( dir.y ) ) );
          gl_FragColor = vec4( foroAtmosTint( uFog, dir ) * 1.14, a * uAmount * uGain );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = heights[i % heights.length];
    m.renderOrder = 6 + i;
    m.frustumCulled = false;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  return group;
}

// ── lights: glows of lamps, street lights and the city ──────────────────────────────────────────
function lightPoints(items, look) {
  const n = items.length;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const size = new Float32Array(n * 2);
  const c = new THREE.Color();
  items.forEach((it, i) => {
    pos.set([it.x, it.y, it.z], i * 3);
    c.setHex(it.color);
    col.set([c.r, c.g, c.b], i * 3);
    size.set([it.size, it.phase ?? (i * 0.618) % 1], i * 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
  const mat = new THREE.ShaderMaterial({
    name: 'city-lights',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uLights: look.lights, uTime: look.time, uPx: look.px, uHaze: look.hazeDensity },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec2 aSize;
      uniform float uLights;
      uniform float uTime;
      uniform float uPx;
      uniform float uHaze;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * mv;
        float d = max( - mv.z, 0.1 );
        float px = aSize.x * uPx / d;
        float shown = max( px, 2.2 );
        gl_PointSize = min( shown, 220.0 );
        float energy = min( 1.0, ( px * px ) / ( shown * shown ) * 6.0 );
        float twinkle = 0.82 + 0.18 * sin( uTime * ( 1.3 + aSize.y * 2.0 ) + aSize.y * 40.0 );
        float hz = uHaze * d;
        // each light switches on at its own moment as dusk falls
        float on = smoothstep( aSize.y * 0.55, aSize.y * 0.55 + 0.3, uLights );
        vColor = aColor * on * energy * twinkle * exp( - hz * hz * 0.6 );
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float r = length( q ) * 2.0;
        float a = pow( max( 1.0 - r, 0.0 ), 2.2 ) + smoothstep( 0.22, 0.0, r ) * 1.5;
        gl_FragColor = vec4( vColor * a, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'city-lights';
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  pts.matrixAutoUpdate = false;
  return pts;
}

function lightPools(pools, look) {
  const b = new Batch();
  for (const p of pools) {
    const i0 = b.p.length / 3;
    const r = p.r;
    b.p.push(p.x - r, p.y, p.z + r, p.x + r, p.y, p.z + r, p.x + r, p.y, p.z - r, p.x - r, p.y, p.z - r);
    for (let k = 0; k < 4; k++) b.n.push(0, 1, 0);
    b.u.push(-1, -1, 1, -1, 1, 1, -1, 1);
    b.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  const mat = new THREE.ShaderMaterial({
    name: 'light-pools',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    uniforms: { uLights: look.lights },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `
      uniform float uLights;
      varying vec2 vUv;
      void main() {
        float r = length( vUv );
        float a = pow( max( 1.0 - r, 0.0 ), 2.0 );
        gl_FragColor = vec4( vec3( 1.0, 0.68, 0.38 ) * a * ( 0.12 + 0.55 * smoothstep( 0.75, 1.0, uLights ) ) * smoothstep( 0.3, 0.8, uLights ), 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = b.mesh(mat, 'light-pools', { receive: false });
  m.renderOrder = 3;
  return m;
}

/**
 * buildSite({ app, look, footprint }) → { group, update(dt, time), setLights(k), dispose(), layout }
 * look = shared uniforms owned by environment.js.
 */
export function buildSite({ app, look, footprint }) {
  const q = app.quality?.level || 'medium';
  const group = new THREE.Group();
  group.name = 'site';
  const disposables = [];
  const own = (obj) => {
    disposables.push(obj);
    return obj;
  };
  const plain = (color, o = {}) => own(new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o }));
  const F = footprint || LAYOUT.building;
  const PO = LAYOUT.podium, PZ = LAYOUT.plaza, B = LAYOUT.boulevard;

  // ── far ground: painted city plan ──
  const cityRadius = q === 'low' ? 950 : LAYOUT.cityRadius;
  const layout = cityLayout(cityRadius, 4242);
  const groundTex = own(paintGround(q === 'high' ? 2048 : 1024, 2800, layout));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3300, 64), own(new THREE.MeshLambertMaterial({ color: 0xffffff, map: groundTex })));
  {
    // texture over ±1400 m, clamped beyond
    const p = ground.geometry.attributes.position, uv = ground.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2800 + 0.5, p.getY(i) / 2800 + 0.5);
  }
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = LAYOUT.groundY;
  ground.name = 'ground';
  group.add(ground);

  // ── podium top: plaza fields, bands, lawns (non-overlapping tiles at y = 0) ──
  const brick = new Batch(), grey = new Batch(), stone = new Batch(), lawn = new Batch(), concrete = new Batch(), asphalt = new Batch(), marks = new Batch();
  {
    // plaza grid: fields separated by 2 m light bands
    const xs = [PZ.minX];
    const fieldW = [13, 15, 13, 15, 13, 15, 13, 13];
    let x = PZ.minX + 1.5;
    for (const w of fieldW) {
      xs.push(x, x + w);
      x += w + 2;
    }
    xs.push(PZ.maxX);
    const zs = [PZ.minZ];
    const fieldD = [10, 12, 10, 12, 10];
    let z = PZ.minZ + 2.5;
    for (const d of fieldD) {
      zs.push(z, z + d);
      z += d + 2;
    }
    zs.push(PZ.maxZ);
    const rr = mulberry(5);
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < zs.length - 1; j++) {
        const isField = i % 2 === 1 && j % 2 === 1 && i < xs.length - 2 && j < zs.length - 2;
        const fi = (i - 1) / 2, fj = (j - 1) / 2;
        let target = stone;
        if (isField) target = (fi + fj) % 2 === 0 ? (rr() < 0.8 ? brick : grey) : rr() < 0.85 ? grey : brick;
        target.top(xs[i], xs[i + 1], zs[j], zs[j + 1], 0);
      }
    }
    // the rest of the podium: stone apron around the building and the neighbours, lawns elsewhere
    const NL = LAYOUT.neighbourLeft, NR = LAYOUT.neighbourRight;
    const cutsX = [PO.minX, NL.minX - 2, PZ.minX, PZ.maxX, NR.maxX + 2, PO.maxX];
    const cutsZ = [PO.minZ, -34, PZ.minZ, PO.maxZ];
    for (let i = 0; i < cutsX.length - 1; i++) {
      for (let j = 0; j < cutsZ.length - 1; j++) {
        const x0 = cutsX[i], x1 = cutsX[i + 1], z0 = cutsZ[j], z1 = cutsZ[j + 1];
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (inRect(cx, cz, PZ)) continue; // plaza already tiled
        const isLawn = cz < -34 || cx < NL.minX - 2 || cx > NR.maxX + 2;
        (isLawn ? lawn : stone).top(x0, x1, z0, z1, 0);
      }
    }
    // podium edge (kerb wall) and the steps down to the boulevard pavement
    const pv = LAYOUT.pavementY;
    concrete.box(PO.minX, PO.maxX, pv - 0.3, 0, PO.minZ, PO.minZ, { top: false, sides: 'z' });
    concrete.quad([PO.minX, pv - 0.3, PO.minZ], [PO.minX, pv - 0.3, PO.maxZ], [PO.minX, 0, PO.maxZ], [PO.minX, 0, PO.minZ], [-1, 0, 0], [PO.minZ, pv], [PO.maxZ, pv], [PO.maxZ, 0], [PO.minZ, 0]);
    concrete.quad([PO.maxX, pv - 0.3, PO.maxZ], [PO.maxX, pv - 0.3, PO.minZ], [PO.maxX, 0, PO.minZ], [PO.maxX, 0, PO.maxZ], [1, 0, 0], [PO.maxZ, pv], [PO.minZ, pv], [PO.minZ, 0], [PO.maxZ, 0]);
    for (const [a, b2] of [[PO.minX, PZ.minX], [PZ.maxX, PO.maxX]]) concrete.quad([a, pv - 0.3, PO.maxZ], [b2, pv - 0.3, PO.maxZ], [b2, 0, PO.maxZ], [a, 0, PO.maxZ], [0, 0, 1], [a, pv], [b2, pv], [b2, 0], [a, 0]);
    for (let s = 0; s < 3; s++) {
      const y1 = -0.15 * s, y0 = y1 - 0.15;
      const z0 = PO.maxZ + 0.4 * s, z1 = z0 + 0.4;
      stone.top(PZ.minX, PZ.maxX, z0, z1, y0);
      stone.quad([PZ.minX, y0, z0], [PZ.maxX, y0, z0], [PZ.maxX, y1, z0], [PZ.minX, y1, z0], [0, 0, 1], [PZ.minX, y0], [PZ.maxX, y0], [PZ.maxX, y1], [PZ.minX, y1]);
    }

    // ── streets: pavements (y = −0.45), asphalt (y = −0.6), kerbs, markings ──
    const st = LAYOUT.streetY;
    const HL = B.halfLength;
    const SL = LAYOUT.streetLeft, SR = LAYOUT.streetRight, SB = LAYOUT.streetBack;
    // pavements: ring around the podium + far sides
    concrete.box(-SR.minX, SR.minX, st, pv, PO.maxZ + 1.2, B.minZ, { sides: 'Z' }); // boulevard near side (z 96.2…103), steps land on it
    concrete.top(-SR.minX, PZ.minX, PO.maxZ, PO.maxZ + 1.2, pv);
    concrete.top(PZ.maxX, SR.minX, PO.maxZ, PO.maxZ + 1.2, pv);
    concrete.box(SL.maxX, PO.minX, st, pv, SB.maxZ, PO.maxZ + 1.2, { sides: 'x' });
    concrete.box(PO.maxX, SR.minX, st, pv, SB.maxZ, PO.maxZ + 1.2, { sides: 'X' });
    concrete.box(PO.minX, PO.maxX, st, pv, SB.maxZ, PO.minZ, { sides: 'z' });
    concrete.box(-HL, HL, st, pv, B.maxZ, B.maxZ + 6, { sides: 'z' }); // boulevard far side
    concrete.box(-HL, SL.minX - 0, st, pv, B.minZ - 6, B.minZ, { sides: 'Z' });
    concrete.box(SR.maxX, HL, st, pv, B.minZ - 6, B.minZ, { sides: 'Z' });
    // median with kerb
    concrete.box(-HL, HL, st, pv, B.median[0], B.median[0] + 0.3, { sides: 'z' });
    concrete.box(-HL, HL, st, pv, B.median[1] - 0.3, B.median[1], { sides: 'Z' });
    lawn.top(-HL, HL, B.median[0] + 0.3, B.median[1] - 0.3, pv);
    // asphalt
    asphalt.top(-HL, HL, B.minZ, B.median[0], st);
    asphalt.top(-HL, HL, B.median[1], B.maxZ, st);
    asphalt.top(SL.minX, SL.maxX, SB.minZ, B.minZ, st);
    asphalt.top(SR.minX, SR.maxX, SB.minZ, B.minZ, st);
    asphalt.top(SL.maxX, SR.minX, SB.minZ, SB.maxZ, st);
    // lane markings
    const my = st + 0.012;
    for (const zc of [(B.minZ + B.median[0]) / 2, (B.median[1] + B.maxZ) / 2]) {
      for (let xx = -HL + 4; xx < HL; xx += 9) {
        marks.top(xx, xx + 3.2, zc - 2.07, zc - 1.93, my);
        marks.top(xx, xx + 3.2, zc + 1.93, zc + 2.07, my);
      }
    }
    for (const zc of [B.minZ + 0.5, B.median[0] - 0.5, B.median[1] + 0.5, B.maxZ - 0.5]) marks.top(-HL, HL, zc - 0.07, zc + 0.07, my);
    for (const xc of [(SL.minX + SL.maxX) / 2, (SR.minX + SR.maxX) / 2]) for (let zz = SB.maxZ + 4; zz < B.minZ - 6; zz += 9) marks.top(xc - 0.07, xc + 0.07, zz, zz + 3.2, my);
    for (let xx = SL.maxX + 6; xx < SR.minX - 6; xx += 9) marks.top(xx, xx + 3.2, (SB.minZ + SB.maxZ) / 2 - 0.07, (SB.minZ + SB.maxZ) / 2 + 0.07, my);
    // zebra crossing in front of the plaza steps
    for (let xx = -9; xx < 9; xx += 1.2) for (const [za, zb] of [[B.minZ + 1, B.median[0] - 1], [B.median[1] + 1, B.maxZ - 1]]) marks.top(xx, xx + 0.6, za, zb, my);
  }
  group.add(
    brick.mesh(getMaterial('plazaBrick'), 'plaza-brick'),
    grey.mesh(getMaterial('plazaGrey'), 'plaza-grey'),
    stone.mesh(getMaterial('stonePaving'), 'plaza-stone'),
    lawn.mesh(getMaterial('grass'), 'lawns'),
    concrete.mesh(getMaterial('concrete'), 'pavements'),
    asphalt.mesh(getMaterial('asphalt'), 'asphalt'),
    marks.mesh(plain(0xd9d6cc, { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'markings')
  );

  // ── plaza furniture: planters with timber benches ──
  const planterStone = new Batch(), soil = new Batch(), timber = new Batch();
  const metal = [];
  LAYOUT.planters.length = 0;
  const planterDefs = [
    [-37, 42, 15, 3.4], [37, 42, 15, 3.4], [-37, 68, 15, 3.4], [37, 68, 15, 3.4], [-12, 80, 9, 3.2], [13, 80, 9, 3.2], [-55.5, 56, 3.2, 16], [55.5, 30.5, 3.2, 9],
  ];
  for (const [cx, cz, w, d] of planterDefs) {
    const h = 0.5;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    planterStone.box(x0, x1, 0, h, z0, z1, { top: false });
    // rim (0.18 m) around the soil
    const t = 0.18;
    planterStone.top(x0, x1, z0, z0 + t, h);
    planterStone.top(x0, x1, z1 - t, z1, h);
    planterStone.top(x0, x0 + t, z0 + t, z1 - t, h);
    planterStone.top(x1 - t, x1, z0 + t, z1 - t, h);
    soil.top(x0 + t, x1 - t, z0 + t, z1 - t, h - 0.06);
    LAYOUT.planters.push({ x: cx, z: cz, w: w - 2 * t, d: d - 2 * t, y: h - 0.06 });
    // timber bench along the long side facing the plaza centre
    if (w > d) {
      const side = cz < 60 ? 1 : -1;
      const bz0 = side > 0 ? z1 : z0 - 0.5, bz1 = bz0 + 0.5;
      timber.box(x0 + 1, x1 - 1, 0.4, 0.47, bz0, bz1);
      for (let xx = x0 + 1.4; xx < x1 - 1; xx += 2.4) metal.push(boxGeo(xx, xx + 0.05, 0, 0.4, bz0 + 0.05, bz1 - 0.05));
    } else {
      const side = cx < 0 ? 1 : -1;
      const bx0 = side > 0 ? x1 : x0 - 0.5, bx1 = bx0 + 0.5;
      timber.box(bx0, bx1, 0.4, 0.47, z0 + 1, z1 - 1);
      for (let zz = z0 + 1.4; zz < z1 - 1; zz += 2.4) metal.push(boxGeo(bx0 + 0.05, bx1 - 0.05, 0, 0.4, zz, zz + 0.05));
    }
  }
  group.add(planterStone.mesh(getMaterial('travertine'), 'planters', { cast: true }), soil.mesh(getMaterial('soil'), 'planter-soil'), timber.mesh(getMaterial('timberSlats'), 'benches', { cast: true }));

  // ── lamps ──
  LAYOUT.lamps.length = 0;
  const lights = [];
  const pools = [];
  const heads = [];
  const lamp = (x, z, h, base, glow, pool) => {
    metal.push(tubeBetween(new THREE.Vector3(x, base, z), new THREE.Vector3(x, base + h, z), 0.075, 0.05, 8));
    heads.push(boxGeo(x - 0.065, x + 0.065, base + h - 0.6, base + h - 0.04, z - 0.065, z + 0.065));
    LAYOUT.lamps.push({ x, y: base + h - 0.3, z });
    lights.push({ x, y: base + h - 0.3, z, size: glow, color: 0xffc98a, phase: 0.05 + ((x * 7 + z * 3) % 10) * 0.012 });
    if (pool) pools.push({ x, y: base + 0.02, z, r: pool });
  };
  for (const z of [36.5, 58.5, 82.5]) for (const x of [-46.5, -15.5, 15.5, 46.5]) lamp(x, z, 8.5, 0, 0.55, 9);
  for (let x = -B.halfLength + 20; x < B.halfLength; x += 34) {
    lamp(x, B.minZ - 1.2, 10, LAYOUT.pavementY, 0.75, 0);
    lamp(x + 17, B.maxZ + 1.2, 10, LAYOUT.pavementY, 0.75, 0);
    pools.push({ x, y: LAYOUT.streetY + 0.02, z: B.minZ + 5, r: 11 }, { x: x + 17, y: LAYOUT.streetY + 0.02, z: B.maxZ - 5, r: 11 });
  }
  for (let z = -60; z < 96; z += 31) {
    lamp(LAYOUT.streetLeft.maxX + 1.2, z, 9, LAYOUT.pavementY, 0.7, 0);
    lamp(LAYOUT.streetRight.minX - 1.2, z, 9, LAYOUT.pavementY, 0.7, 0);
  }
  for (let x = -148; x < 149; x += 37) lamp(x, LAYOUT.streetBack.maxZ + 1.2, 9, LAYOUT.pavementY, 0.7, 0);

  // ── neighbour on the LEFT: slanted white columns, big canopy, glazed front with a white diagrid ──
  const white = [], dark = [], glassG = [];
  {
    const N = LAYOUT.neighbourLeft;
    glassG.push(boxGeo(N.minX, N.maxX, 0, N.height, N.minZ, N.maxZ));
    dark.push(boxGeo(N.minX - 0.5, N.maxX + 0.4, N.height, N.height + 0.8, N.minZ - 0.5, N.maxZ + 0.5));
    // floor lines + diagrid on the façades facing the plaza (+X) and the boulevard (+Z)
    for (let y = 5; y < N.height; y += 5) {
      white.push(boxGeo(N.maxX, N.maxX + 0.25, y - 0.2, y + 0.2, N.minZ, N.maxZ));
      white.push(boxGeo(N.minX, N.maxX, y - 0.2, y + 0.2, N.maxZ, N.maxZ + 0.25));
    }
    const dz = 7.2;
    for (let z = N.minZ; z < N.maxZ - 0.1; z += dz) {
      const z1 = Math.min(z + dz, N.maxZ);
      white.push(tubeBetween(new THREE.Vector3(N.maxX + 0.3, 0, z), new THREE.Vector3(N.maxX + 0.3, N.height, z1), 0.22, 0.22, 6));
      white.push(tubeBetween(new THREE.Vector3(N.maxX + 0.3, 0, z1), new THREE.Vector3(N.maxX + 0.3, N.height, z), 0.22, 0.22, 6));
    }
    for (let x = N.minX; x < N.maxX - 0.1; x += dz) {
      const x1 = Math.min(x + dz, N.maxX);
      white.push(tubeBetween(new THREE.Vector3(x, 0, N.maxZ + 0.3), new THREE.Vector3(x1, N.height, N.maxZ + 0.3), 0.22, 0.22, 6));
      white.push(tubeBetween(new THREE.Vector3(x1, 0, N.maxZ + 0.3), new THREE.Vector3(x, N.height, N.maxZ + 0.3), 0.22, 0.22, 6));
    }
    // canopy: a thin tilted slab rising towards the plaza, far beyond the glazed volume
    const CN = N.canopy;
    const slope = 0.04;
    const can = new THREE.BoxGeometry(CN.maxX - CN.minX, 0.9, CN.maxZ - CN.minZ);
    can.rotateZ(slope);
    can.translate((CN.minX + CN.maxX) / 2, N.canopyY - ((CN.maxX - CN.minX) / 2) * slope, (CN.minZ + CN.maxZ) / 2);
    dark.push(can);
    // tall slanted white columns along the plaza edge
    let k = 0;
    for (let z = CN.minZ + 3; z <= CN.maxZ - 2.5; z += 9.2, k++) {
      const lean = k % 2 ? 2.4 : -2.4;
      white.push(tubeBetween(new THREE.Vector3(N.columnsX, 0, z - lean), new THREE.Vector3(N.columnsX - 2.6, N.canopyY - 0.6, z + lean), 0.52, 0.4, 14));
    }
  }
  // ── neighbour on the RIGHT: lower building, flat roof on slim columns, terracotta louvres ──
  let louvres = null;
  {
    const N = LAYOUT.neighbourRight;
    glassG.push(boxGeo(N.minX, N.maxX, 0, N.height, N.minZ, N.maxZ));
    for (let y = 4.4; y < N.height + 1; y += 3.4) {
      white.push(boxGeo(N.minX - 0.5, N.minX, y - 0.22, y + 0.22, N.minZ, N.maxZ));
      white.push(boxGeo(N.minX, N.maxX, y - 0.22, y + 0.22, N.maxZ, N.maxZ + 0.5));
    }
    dark.push(boxGeo(N.columnsX - 2.5, N.maxX + 2, N.roofY, N.roofY + 0.7, N.minZ - 3, N.maxZ + 8));
    for (let z = N.minZ; z <= N.maxZ + 6.5; z += 6.2) white.push(tubeBetween(new THREE.Vector3(N.columnsX, 0, z), new THREE.Vector3(N.columnsX, N.roofY, z), 0.16, 0.16, 8));
    for (let x = N.columnsX + 6.2; x <= N.maxX; x += 6.2) white.push(tubeBetween(new THREE.Vector3(x, 0, N.maxZ + 6), new THREE.Vector3(x, N.roofY, N.maxZ + 6), 0.16, 0.16, 8));
    // terracotta louvres on the two upper storey bands, plaza side (−X face) and boulevard side (+Z face)
    const items = [];
    const rr = mulberry(31);
    for (let band = 0; band < 3; band++) {
      const y = 4.62 + band * 3.4;
      if (y + 2.96 > N.height) break;
      for (let z = N.minZ + 0.5; z < N.maxZ; z += 0.85) if (rr() > 0.12) items.push([N.minX - 0.3, y, z, rr() * 1.1 - 0.55]);
      for (let x = N.minX + 0.5; x < N.maxX; x += 0.85) if (rr() > 0.12) items.push([x, y, N.maxZ + 0.3, Math.PI / 2 + rr() * 1.1 - 0.55]);
    }
    const lg = new THREE.BoxGeometry(0.5, 2.96, 0.09);
    lg.translate(0, 1.48, 0);
    louvres = new THREE.InstancedMesh(lg, getMaterial('terracotta'), items.length);
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    items.forEach((it, i) => {
      qq.setFromEuler(e.set(0, it[3], 0));
      m.compose(new THREE.Vector3(it[0], it[1], it[2]), qq, one);
      louvres.setMatrixAt(i, m);
    });
    louvres.name = 'neighbour-louvres';
    louvres.castShadow = false;
    louvres.receiveShadow = true;
    group.add(louvres);
  }
  const mergeMesh = (list, material, name, cast = false) => {
    const g = own(mergeGeometries(list.map((x) => (x.index ? x.toNonIndexed() : x)), false));
    list.forEach((x) => x.dispose());
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  mergeMesh(white, plain(0xe6e2d9, { roughness: 0.55 }), 'neighbour-white');
  const roofTex = own(roofTexture());
  mergeMesh(dark, plain(0xffffff, { roughness: 0.6, metalness: 0.1, map: roofTex }), 'neighbour-canopies');
  const glassMat = plain(0x0f151b, { roughness: 0.2, metalness: 0.55, envMapIntensity: 0.55 });
  const glassMesh = mergeMesh(glassG, glassMat, 'neighbour-glass');
  // interiors glowing behind the glass at dusk
  glassMat.emissive = new THREE.Color(0xffb878);
  glassMat.emissiveIntensity = 0;
  mergeMesh(metal, plain(0x2a2a2c, { roughness: 0.45, metalness: 0.7 }), 'site-metal', true);
  const headMat = own(new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xffd2a0, emissiveIntensity: 0 }));
  mergeMesh(heads, headMat, 'lamp-heads');

  // ── city ──
  const blocks = cityBlocks(layout, look);
  disposables.push(blocks.geometry, blocks.material, blocks);
  group.add(blocks);
  const canopy = canopyBlobs(layout, q === 'low' ? 600 : q === 'high' ? 1700 : 1200, 99, q === 'high' ? 1 : 0);
  disposables.push(canopy.geometry, canopy.material, canopy);
  group.add(canopy);
  const sky = skyline(look);
  disposables.push(sky.geometry, sky.material);
  group.add(sky);

  // city lights: street lamps along the grid, windows / signs sparkle
  {
    const rr = mulberry(123);
    const n = q === 'low' ? 1400 : q === 'high' ? 4200 : 3000;
    for (let i = 0; i < n; i++) {
      const along = rr() < 0.5;
      const line = Math.round((rr() - 0.5) * 2 * (cityRadius / (along ? PITCH_Z : PITCH_X)));
      const t = (rr() - 0.5) * 2 * cityRadius;
      const x = along ? t : line * PITCH_X + (rr() < 0.5 ? -5 : 5);
      const z = along ? line * PITCH_Z + (rr() < 0.5 ? -5 : 5) : t;
      const dist = Math.hypot(x, z);
      if (dist > cityRadius + 100 || inRect(x, z, NO_BUILD, 4)) continue;
      if (z > 99 && z < 141) continue;
      const warm = rr();
      lights.push({ x, y: 7 + rr() * 3, z, size: 0.9 + rr() * 0.7, color: warm < 0.7 ? 0xffb066 : warm < 0.9 ? 0xffd9a8 : 0xfff1dc, phase: rr() });
    }
    // far glitter beyond the modelled city (suburbs on the plain)
    for (let i = 0; i < n * 0.5; i++) {
      const a = rr() * 6.283, d = cityRadius + 60 + rr() * 900;
      lights.push({ x: Math.cos(a) * d, y: 6 + rr() * 14, z: Math.sin(a) * d, size: 1.4 + rr() * 1.6, color: rr() < 0.75 ? 0xffb066 : 0xfff0d8, phase: rr() });
    }
  }
  const points = lightPoints(lights, look);
  disposables.push(points.geometry, points.material);
  group.add(points);
  const poolMesh = lightPools(pools, look);
  disposables.push(poolMesh.geometry, poolMesh.material);
  group.add(poolMesh);

  // ── mist ──
  const noise = own(noiseTexture(256, 2024));
  const mist = mistLayers(q === 'low' ? 1 : q === 'high' ? 3 : 2, look, noise);
  mist.children.forEach((m) => disposables.push(m.material));
  disposables.push(mist.children[0].geometry);
  group.add(mist);

  return {
    group,
    layout: LAYOUT,
    city: layout,
    setLights(k) {
      headMat.emissiveIntensity = 0.4 + 5.5 * k;
      glassMat.emissiveIntensity = 0.03 * k + 0.16 * Math.max(0, k - 0.6);
    },
    update() {
      const cam = app.camera;
      look.px.value = app.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
    },
    dispose() {
      group.removeFromParent();
      for (const d of disposables) d.dispose?.();
      group.traverse((o) => {
        if (o.isMesh && o.geometry && !disposables.includes(o.geometry)) o.geometry.dispose();
      });
    },
    footprint: F,
  };
}

/**
 * Site plants. Deterministic; clear of the building footprint, the plaza centre, the neighbours and
 * the carriageways. Does NOT call vegetation.build().
 */
export function populateSite(nearKit, farKit, { app, footprint } = {}) {
  // plants on and right around the site block go to the caller's kit (they cast shadows); the far
  // ones (woods, street trees of the neighbourhood) go to the environment's own lighter kit
  const NEAR = { minX: -160, maxX: 160, minZ: -66, maxZ: 112 };
  const veg = { add: (kind, item) => ((farKit && !inRect(item.position[0], item.position[2], NEAR) ? farKit : nearKit).add(kind, item), veg) };
  const F = footprint || LAYOUT.building;
  const density = app?.quality?.vegetationDensity ?? 1;
  const r = mulberry(20240607);
  const PZ = LAYOUT.plaza, B = LAYOUT.boulevard, PO = LAYOUT.podium;
  const NL = LAYOUT.neighbourLeft, NR = LAYOUT.neighbourRight;
  const pv = LAYOUT.pavementY;
  let seed = 1;
  const blocked = (x, z, m = 0) =>
    inRect(x, z, F, 5 + m) ||
    inRect(x, z, { minX: PZ.minX + 4, maxX: PZ.maxX - 4, minZ: PZ.minZ, maxZ: PZ.maxZ - 2 }, m) ||
    inRect(x, z, { minX: NL.canopy.minX, maxX: NL.columnsX + 2.5, minZ: NL.canopy.minZ - 1, maxZ: NL.canopy.maxZ + 1 }, m) ||
    inRect(x, z, { minX: NR.columnsX - 3, maxX: NR.maxX + 3, minZ: NR.minZ - 4, maxZ: NR.maxZ + 9 }, m);
  const groundY = (x, z) => (inRect(x, z, PO) ? 0 : z > B.median[0] && z < B.median[1] ? pv : inRect(x, z, { minX: -164, maxX: 164, minZ: -90, maxZ: 145 }) ? pv : LAYOUT.groundY + 0.05);
  const onRoad = (x, z) =>
    (z > B.minZ - 0.5 && z < B.median[0] + 1.5) || (z > B.median[1] - 1.5 && z < B.maxZ + 0.5) ||
    (Math.abs(x) > 161 && Math.abs(x) < 177 && z > -85 && z < B.minZ) || (z > -85 && z < -67 && Math.abs(x) < 177);
  const add = (kind, x, z, scale, extra) => veg.add(kind, { position: [x, groundY(x, z), z], scale, seed: seed++ * 1.37, ...extra });
  const pine = (x, z, s = 0.85 + r() * 0.35) => {
    if (blocked(x, z, 2) || onRoad(x, z)) return;
    add('pine', x, z, s);
  };
  // street / park trees: evergreen oaks 7…9.5 m
  const tree = (x, z, s = 0.85 + r() * 0.3) => {
    if (blocked(x, z) || onRoad(x, z)) return;
    add('oak', x, z, s);
  };

  // 1. umbrella pines on the boulevard median (the Colombo look)
  for (let x = -B.halfLength + 8; x < B.halfLength; x += 13 + r() * 5) pine(x, 120 + (r() - 0.5) * 3, 0.9 + r() * 0.3);
  // 2. pine groups at the front corners of the plaza and beside the neighbours
  for (const [x, z, s] of [[-58.5, 92.8, 0.98], [58.5, 92, 1.0], [59.5, 78, 0.95], [-154, 70, 1.0], [-155.2, 40, 0.92], [-150, -12, 1.0], [-120, -10, 0.9], [-96, -14, 1.02], [-72, -10, 0.9], [-128, -24, 0.95], [-132, 74, 1.0], [-104, 82, 0.92], [-80, 70, 0.9], [-146, 88, 0.95], [142, 60, 1.0], [146, 24, 0.9], [140, -18, 1.0], [-110, 97.5, 0.95], [104, 97.5, 1.0], [-140, 98, 0.9], [70, -22, 0.95], [100, -24, 1.0]]) add('pine', x, z, s);
  // 3. park-like back garden: a belt of pines and trees behind the building
  for (let i = 0; i < 30; i++) {
    const x = -150 + r() * 300, z = -59 + r() * 22;
    if (i % 3 === 2) tree(x, z);
    else pine(x, z);
  }
  // 4. street trees: pavements of the boulevard, side streets and the back street, plaza right edge
  for (let x = -B.halfLength + 6; x < B.halfLength; x += 9.5) {
    if (Math.abs(x) > 68) tree(x + (r() - 0.5), B.minZ - 3.2); // the plaza frontage stays open for the arrival views
    tree(x + 4 + (r() - 0.5), B.maxZ + 3.4);
  }
  for (let z = -62; z < 96; z += 10) {
    tree(PO.minX - 3 + (r() - 0.5) * 0.6, z + r() * 2);
    tree(PO.maxX + 3 + (r() - 0.5) * 0.6, z + r() * 2);
  }
  for (let x = -152; x < 153; x += 10.5) tree(x + r() * 2, -65);
  for (let z = 44; z < 92; z += 8.2) add('oak', 59.3, z, 0.72 + r() * 0.12);
  for (const z of [82, 90]) add('oak', -59.5, z, 0.7 + r() * 0.12);
  // 5. groves beyond the streets: parks and courtyards within about 450 m
  const groves = [[150, 250, 66, 30], [-60, -190, 76, 34], [-300, -230, 150, 50], [330, 360, 120, 26], [-430, 300, 110, 16], [20, 200, 40, 10], [-270, -40, 50, 12], [270, -120, 60, 14], [420, 60, 60, 10], [-400, 60, 60, 10]];
  for (const [gx, gz, gr, n] of groves) {
    const count = Math.round(n * (0.6 + 0.4 * density));
    for (let i = 0; i < count; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * gr;
      const x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
      if (Math.hypot(x, z) > 470 || inRect(x, z, NO_BUILD)) continue;
      if (r() < 0.72) add('pine', x, z, 0.85 + r() * 0.4);
      else add('oak', x, z, 0.85 + r() * 0.45);
    }
  }
  // dense pine wood of the front-left park: the dark canopy under the hero / intro camera
  for (let gx = -236; gx < 10; gx += 13.5) {
    for (let gz = 150; gz < 300; gz += 13.5) {
      const x = gx + (r() - 0.5) * 9, z = gz + (r() - 0.5) * 9;
      if (r() < 0.14 || Math.hypot(x + 200, z - 262) > 150 + (x > -120 ? 60 : 0)) continue;
      add('pine', x, z, 0.82 + r() * 0.34);
    }
  }
  // scattered trees between the city blocks (street trees of the neighbourhood)
  const scatter = Math.round(150 * (0.5 + 0.5 * density));
  for (let i = 0; i < scatter; i++) {
    const along = r() < 0.5;
    const line = Math.round((r() - 0.5) * 10);
    const t = (r() - 0.5) * 840;
    const x = along ? t : line * PITCH_X + (r() < 0.5 ? -4.5 : 4.5);
    const z = along ? line * PITCH_Z + (r() < 0.5 ? -4.5 : 4.5) : t;
    if (Math.hypot(x, z) > 440 || inRect(x, z, NO_BUILD) || (z > 97 && z < 143)) continue;
    if (r() < 0.2) add('pine', x, z, 0.8 + r() * 0.3);
    else add('oak', x, z, 0.8 + r() * 0.4);
  }
  // 6. plaza planters: grasses, lavender, shrubs, a small tree or an olive
  LAYOUT.planters.forEach((p, pi) => {
    const area = p.w * p.d;
    const n = Math.round(area * 1.5 * (0.55 + 0.45 * density));
    for (let i = 0; i < n; i++) {
      const x = p.x + (r() - 0.5) * (p.w - 0.5), z = p.z + (r() - 0.5) * (p.d - 0.5);
      const t = r();
      const kind = t < 0.36 ? 'grassTuft' : t < 0.62 ? 'lavender' : t < 0.9 ? 'shrub' : 'fern';
      veg.add(kind, { position: [x, p.y, z], scale: (kind === 'shrub' ? 0.8 : 1) * (0.8 + r() * 0.5), seed: seed++ * 1.37 });
    }
    const long = Math.max(p.w, p.d);
    if (long > 8) {
      const k = pi % 2 === 0 ? 'olive' : 'tree';
      const off = (r() - 0.5) * long * 0.5;
      veg.add(k, { position: [p.x + (p.w > p.d ? off : 0), p.y, p.z + (p.w > p.d ? 0 : off)], scale: k === 'olive' ? 1.0 + r() * 0.2 : 0.95 + r() * 0.2, seed: seed++ * 1.37 });
    }
  });
  // 7. hedges along the back garden and the podium sides, lawn tufts
  for (let x = -150; x < 150; x += 1.0) if (Math.abs(x) > 8) veg.add('hedge', { position: [x + 0.5, 0, -34.6], scale: [1.04, 1 + (r() - 0.5) * 0.08, 1], rotation: 0, seed: seed++ * 1.37 });
  for (const hx of [NL.minX - 2.6, NR.maxX + 2.6]) for (let z = -32; z < 20; z += 1.0) veg.add('hedge', { position: [hx, 0, z + 0.5], scale: [1.04, 1, 1], rotation: Math.PI / 2, seed: seed++ * 1.37 });
  const tufts = Math.round(260 * density);
  for (let i = 0; i < tufts; i++) {
    const x = -152 + r() * 304, z = -60 + r() * 24;
    add(r() < 0.75 ? 'grassTuft' : 'shrub', x, z, 0.8 + r() * 0.7);
  }
  for (let i = 0; i < Math.round(120 * density); i++) add(r() < 0.6 ? 'grassTuft' : 'lavender', -B.halfLength * 0.5 + r() * B.halfLength, B.median[0] + 1 + r() * 8, 0.9 + r() * 0.6);
  return nearKit;
}
