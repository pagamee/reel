// Builds the 3D shell of a unit / shared space from its layout definition: floors, walls with real
// thickness and openings, doors, black-framed glazing, sheer curtains, ceilings with coves and
// downlights, terraces in the façade vocabulary (band, railing, fins, planters with plants, soffit),
// furniture (merged per room and material), contact shadows, lighting rig and reflection probes.
// Two prebuilt states share everything below the cut: FULL (first person) and CUT (cutaway).
import * as THREE from 'three';
import { applyMood, getMaterial } from '../materials/library.js';
import { normalizeSpace, polygonCentroid, spaceBounds, FLAT_KINDS, EYE_HEIGHT, pointInPolygon, furnitureCorners } from '../data/layouts.js';
import { furnishRoom } from './furniture.js';
import { buildSpaceLighting } from './lighting.js';
import { createVegetation } from '../exterior/vegetation.js';
import { SUN } from '../exterior/environment.js';
import { Bins } from './shell/geom.js';
import { analysePlan } from './shell/plan.js';
import { buildWalls } from './shell/walls.js';
import { buildFloors, buildCeilings, buildVoids, buildCurtains } from './shell/rooms.js';
import { buildOutdoor, FIN } from './shell/outdoor.js';

/** Height of the cutaway section (walls, glazing, doors and fins are cut here, with solid caps). */
export const CUT_HEIGHT = 1.45;
const CEIL_BOUNCE = 0.5;

const FLAT = new Set(FLAT_KINDS);
// furniture that hangs from the ceiling: hidden in the cutaway
const HANG_KINDS = new Set(['pendant']);
// wall-mounted / full-height pieces: clipped at the cut height in the cutaway
const CLIP_KINDS = new Set(['art', 'mirror', 'boiserie', 'marbleWall', 'curtain', 'kitchenRun', 'tvUnit', 'towelRail']);
const SHADOW_STRENGTH = {
  sofa: 0.5, sofaL: 0.5, bed: 0.5, bedSingle: 0.5, wardrobe: 0.5, kitchenRun: 0.45, kitchenIsland: 0.5, kitchenTall: 0.5, fridge: 0.5, dresser: 0.45,
  chair: 0.26, stool: 0.26, officeChair: 0.26, outdoorChair: 0.24, diningTable: 0.28, coffeeTable: 0.3, sideTable: 0.28, outdoorTable: 0.26, desk: 0.3,
  floorLamp: 0.22, plant: 0.3, lounger: 0.3, meetingTable: 0.3, coworkDesk: 0.3, bookshelf: 0.35, lantern: 0.22,
};
const NO_SHADOW = new Set(['tableLamp', 'towelRail', 'shower']);

// ───────────────────────────── shared (module-level) resources ─────────────────────────────
let _blob = null, _gradient = null, _blocker = null;
function blobTexture() {
  if (_blob) return _blob;
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = Math.abs((x + 0.5) / S - 0.5) * 2, v = Math.abs((y + 0.5) / S - 0.5) * 2;
      const du = Math.max(0, u - 0.5) / 0.5, dv = Math.max(0, v - 0.5) / 0.5;
      const d = Math.min(1, Math.hypot(du, dv));
      const a = Math.pow(1 - d * d * (3 - 2 * d), 1.6);
      const k = (y * S + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 0;
      img.data[k + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  _blob = new THREE.CanvasTexture(c);
  _blob.name = 'contact-shadow';
  return _blob;
}
function gradientTexture() {
  if (_gradient) return _gradient;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d');
  const img = g.createImageData(4, 64);
  for (let y = 0; y < 64; y++) {
    const t = y / 63; // canvas row 0 = v 1 (far from the cove)
    const a = Math.pow(t, 2.4);
    for (let x = 0; x < 4; x++) {
      const k = (y * 4 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(a * 255);
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  _gradient = new THREE.CanvasTexture(c);
  _gradient.colorSpace = THREE.SRGBColorSpace;
  _gradient.name = 'cove-wash';
  return _gradient;
}
function blockerMaterial() {
  if (!_blocker) {
    _blocker = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    _blocker.name = 'shadow-blocker';
  }
  return _blocker;
}

function ownMaterials(mood) {
  const led = new THREE.MeshBasicMaterial({ color: 0xffd9a8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  led.name = 'shell-led';
  const glow = new THREE.MeshBasicMaterial({ map: gradientTexture(), color: 0xffc078, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  glow.name = 'shell-cove-wash';
  const voidGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });
  voidGlow.name = 'shell-cavedio';
  const curtain = getMaterial('curtain', mood).clone();
  curtain.name = 'shell-sheer';
  const uTime = { value: 0 };
  curtain.userData.uTime = uTime;
  curtain.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 sway;\nuniform float uSwayTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += sway * (sin(uSwayTime * 0.8 + position.x * 0.9 + position.z * 0.9) * 0.03 + sin(uSwayTime * 1.7 + position.x * 2.3 - position.z * 1.9) * 0.012);');
  };
  curtain.customProgramCacheKey = () => 'shell-sheer-sway';
  const shadow = new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0x000000, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false });
  shadow.name = 'shell-contact-shadow';
  // Ceilings carry the light the room bounces back as a soft emissive term (no GI). They are
  // Lambert on purpose: image-based light (sky or room probe) would paint white plaster with the
  // colour of whatever lies below it (oak floor → orange ceiling).
  const src = getMaterial('ceiling', mood);
  const ceil = new THREE.MeshLambertMaterial({ color: src.color.clone(), map: src.map || null });
  ceil.name = 'shell-ceiling';
  ceil.emissive = new THREE.Color(0xfff2e2);
  ceil.emissiveIntensity = 0.3;
  // fake ambient occlusion bands where walls meet floor and ceiling
  const ao = new THREE.MeshBasicMaterial({ color: 0x150e09, alphaMap: gradientTexture(), transparent: true, opacity: 0.27, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false });
  ao.name = 'shell-ao';
  return { led, glow, voidGlow, curtain, shadow, ceil, ao };
}

// ───────────────────────────── furniture merging ─────────────────────────────
const _v = new THREE.Vector3(), _nm = new THREE.Matrix3(), _m = new THREE.Matrix4();

function specKey(mesh) {
  const role = mesh.userData.role;
  const ro = mesh.userData.roleOpts;
  return `${role ? `r:${role}|${ro ? ro.key || JSON.stringify(ro) : ''}` : `m:${mesh.material.uuid}`}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}`;
}

/** Clips one triangle soup (arrays of 8 floats per vertex) against y ≤ yMax. */
function pushClipped(dst, tri, yMax) {
  // tri = [[x,y,z,nx,ny,nz,u,v] × 3]
  let poly = tri;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ain = a[1] <= yMax, bin = b[1] <= yMax;
    if (ain) out.push(a);
    if (ain !== bin) {
      const t = (yMax - a[1]) / (b[1] - a[1]);
      out.push(a.map((v, k) => v + (b[k] - v) * t));
    }
  }
  for (let i = 1; i < out.length - 1; i++) for (const v of [out[0], out[i], out[i + 1]]) dst.push(v);
}

/**
 * Merges the static meshes of a furnished room per material / role into the three layers.
 * Returns { common: Group, full: Group, cut: Group, triangles }.
 */
function mergeFurniture(root, mood, cutH) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = { common: new THREE.Group(), full: new THREE.Group(), cut: new THREE.Group() };
  groups.common.name = 'furniture';
  groups.full.name = 'furniture-full';
  groups.cut.name = 'furniture-cut';
  const bins = new Map(); // layer|key → { mesh (sample), list: [{ geometry, matrix }], clip }
  const loose = [];
  for (const item of root.children) {
    const kind = item.userData.item?.kind || item.name;
    const layers = HANG_KINDS.has(kind) ? ['full'] : CLIP_KINDS.has(kind) ? ['full', 'cut'] : ['common'];
    item.traverseVisible((o) => {
      if (!o.isMesh) return;
      const mergeable = !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.geometry?.attributes?.position && !o.userData.noMerge && !o.geometry.attributes.color && !o.morphTargetInfluences;
      if (!mergeable) {
        loose.push({ o, layer: layers[0] });
        return;
      }
      const matrix = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (const layer of layers) {
        const key = `${layer}|${specKey(o)}`;
        let b = bins.get(key);
        if (!b) bins.set(key, (b = { layer, sample: o, list: [], clip: layer === 'cut' }));
        b.list.push({ geometry: o.geometry, matrix });
      }
    });
  }
  let triangles = 0;
  for (const b of bins.values()) {
    let pos, nor, uv, n = 0;
    if (!b.clip) {
      let count = 0;
      for (const e of b.list) count += e.geometry.index ? e.geometry.index.count : e.geometry.attributes.position.count;
      pos = new Float32Array(count * 3);
      nor = new Float32Array(count * 3);
      uv = new Float32Array(count * 2);
      for (const e of b.list) {
        const g = e.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
        _nm.getNormalMatrix(e.matrix);
        const c = I ? I.count : P.count;
        for (let i = 0; i < c; i++) {
          const k = I ? I.getX(i) : i;
          _v.fromBufferAttribute(P, k).applyMatrix4(e.matrix);
          pos[n * 3] = _v.x;
          pos[n * 3 + 1] = _v.y;
          pos[n * 3 + 2] = _v.z;
          if (N) _v.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize();
          else _v.set(0, 1, 0);
          nor[n * 3] = _v.x;
          nor[n * 3 + 1] = _v.y;
          nor[n * 3 + 2] = _v.z;
          if (U) {
            uv[n * 2] = U.getX(k);
            uv[n * 2 + 1] = U.getY(k);
          }
          n++;
        }
      }
    } else {
      const verts = [];
      for (const e of b.list) {
        const g = e.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
        _nm.getNormalMatrix(e.matrix);
        const c = I ? I.count : P.count;
        const tri = [];
        for (let i = 0; i < c; i++) {
          const k = I ? I.getX(i) : i;
          _v.fromBufferAttribute(P, k).applyMatrix4(e.matrix);
          const vtx = [_v.x, _v.y, _v.z, 0, 1, 0, U ? U.getX(k) : 0, U ? U.getY(k) : 0];
          if (N) {
            _v.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize();
            vtx[3] = _v.x;
            vtx[4] = _v.y;
            vtx[5] = _v.z;
          }
          tri.push(vtx);
          if (tri.length === 3) {
            if (tri[0][1] <= cutH && tri[1][1] <= cutH && tri[2][1] <= cutH) verts.push(tri[0], tri[1], tri[2]);
            else if (tri[0][1] < cutH || tri[1][1] < cutH || tri[2][1] < cutH) pushClipped(verts, tri.slice(), cutH);
            tri.length = 0;
          }
        }
      }
      n = verts.length;
      if (!n) continue;
      pos = new Float32Array(n * 3);
      nor = new Float32Array(n * 3);
      uv = new Float32Array(n * 2);
      verts.forEach((v, i) => {
        pos.set([v[0], v[1], v[2]], i * 3);
        nor.set([v[3], v[4], v[5]], i * 3);
        uv.set([v[6], v[7]], i * 2);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const s = b.sample;
    const mesh = new THREE.Mesh(g, s.material);
    if (s.userData.role) {
      mesh.userData.role = s.userData.role;
      if (s.userData.roleOpts) mesh.userData.roleOpts = s.userData.roleOpts;
    }
    mesh.castShadow = s.castShadow;
    mesh.receiveShadow = s.receiveShadow;
    mesh.renderOrder = s.renderOrder;
    mesh.name = s.userData.role || s.material.name || 'furniture';
    groups[b.layer].add(mesh);
    triangles += n / 3;
  }
  for (const { o, layer } of loose) {
    // keep as is (instanced meshes, vertex-coloured meshes…): re-parent with its transform baked
    _m.multiplyMatrices(inv, o.matrixWorld);
    o.removeFromParent();
    o.matrix.copy(_m);
    o.matrix.decompose(o.position, o.quaternion, o.scale);
    groups[layer].add(o);
  }
  return { ...groups, triangles };
}

/** Soft contact shadows under the furniture footprints of the whole space (one draw call). */
function contactShadows(space, material) {
  const pos = [], uv = [], col = [];
  let n = 0;
  for (const r of space.rooms) {
    const items = r.furniture || [];
    const rugs = items.filter((f) => f.kind === 'rug' || f.kind === 'outdoorRug' || f.kind === 'mat');
    const outdoor = r.type === 'terrace' || r.type === 'rooftop' || r.type === 'putting';
    for (const f of items) {
      if (FLAT.has(f.kind) || NO_SHADOW.has(f.kind)) continue;
      const w = f.w || 0.5, d = f.d || 0.5;
      if (w * d < 0.02) continue;
      let a = SHADOW_STRENGTH[f.kind] ?? 0.4;
      if (outdoor) a *= 0.75;
      const onRug = rugs.some((rg) => pointInPolygon([f.x, f.z], furnitureCorners(rg)));
      const y = (onRug ? 0.026 : 0.005) + (n % 5) * 0.0004;
      const hw = w / 2 / 0.74 + 0.05, hd = d / 2 / 0.74 + 0.05;
      const ang = ((f.rot || 0) * Math.PI) / 180;
      const ux = Math.cos(ang), uz = Math.sin(ang), vx = -Math.sin(ang), vz = Math.cos(ang);
      const P = (su, sv) => [f.x + ux * hw * su + vx * hd * sv, y, f.z + uz * hw * su + vz * hd * sv];
      const A = P(-1, -1), B = P(-1, 1), C = P(1, 1), D = P(1, -1);
      pos.push(...A, ...B, ...C, ...A, ...C, ...D);
      uv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0);
      for (let i = 0; i < 6; i++) col.push(1, 1, 1, a);
      n++;
    }
  }
  if (!n) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'contact-shadows';
  mesh.renderOrder = 1;
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

function instanced(list, geometry, material, name, height, yBase) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  list.forEach((it, i) => {
    q.setFromEuler(e.set(0, it.rot || 0, 0));
    p.set(it.x, yBase + height / 2, it.z);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = name;
  return mesh;
}

function boxMetres(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, nrm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
    const su = nx > 0.5 ? d : w, sv = ny > 0.5 ? d : h;
    uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  }
  return g;
}

const qualityLevel = (q) => (q && q.level) || (typeof q === 'string' ? q : 'medium');

/**
 * buildUnit(spaceDef, mood = 'chiaro', opts = {}) → THREE.Group   (same for buildShared)
 *  Local frame = the layout's plan coordinates: +X = plan x, +Z = plan z, +Y up, floor at y = 0.
 *  opts: { app?, quality?, ceilings = true, furniture = true, lighting = true, vegetation = true }
 *    app          the engine app (its loop then drives update(); otherwise the group updates itself
 *                 from its own render hook)
 *    quality      'low' | 'medium' | 'high' | app.quality (default: app.quality or 'medium')
 *  group.userData.space          normalised space definition
 *  group.userData.stats          { drawCalls, triangles, cutaway: { drawCalls, triangles }, lights }
 *  group.rooms                   Map<roomId, { def, group, center: Vector3 (local, floor level) }>
 *  group.bounds                  THREE.Box3 (local) of the whole space
 *  group.setMood(mood)           live Chiaro/Scuro swap (also invalidates the probes)
 *  group.setCeilings(visible)    true = first-person state; false = cutaway (walls cut at CUT_HEIGHT with caps)
 *  group.setCutaway(on)          alias: setCeilings(!on)
 *  group.setActiveRoom(roomId|null)   lighting focus (null = cutaway / overview rig)
 *  group.moodPending() → true while furniture still waits for its deferred rebuild after setMood()
 *  group.getStand(roomId) → { position: Vector3 (WORLD, eye level), heading: deg (layout convention, local) }
 *  group.getProbe(roomId, { renderer, scene, size = 128 }) → PMREM texture of the room (cached) | null
 *  group.update(dt, time)        curtain sway, light fades, LED level by time of day
 *  group.dispose()
 */
export function buildUnit(unitDef, mood = 'chiaro', opts = {}) {
  const space = unitDef._normalized ? unitDef : normalizeSpace(unitDef);
  const quality = qualityLevel(opts.quality || opts.app?.quality);
  const group = new THREE.Group();
  group.name = `space-${space.id}`;
  group.userData.space = space;
  group.userData.mood = mood;
  group.rooms = new Map();

  const plan = analysePlan(space);
  plan.id = space.id;
  group.userData.plan = plan;
  if (plan.issues.length) {
    group.userData.issues = plan.issues;
    console.warn(`[interiors] ${space.id}: ${plan.issues.length} plan issue(s)`, plan.issues);
  }
  const mats = ownMaterials(mood);
  const ctx = { quality, mats, cutH: CUT_HEIGHT, blockerMat: blockerMaterial() };

  // ── shell ──
  const B = new Bins();
  buildFloors(B, plan);
  buildWalls(B, plan, ctx);
  buildCeilings(B, plan, ctx);
  buildVoids(B, space, plan, ctx);
  buildCurtains(B, plan, ctx);
  const outdoor = buildOutdoor(B, plan, ctx);
  const layers = { common: new THREE.Group(), full: new THREE.Group(), cut: new THREE.Group() };
  layers.common.name = 'shell';
  layers.full.name = 'shell-full';
  layers.cut.name = 'shell-cut';
  let ticker = null;
  for (const { mesh, layer } of B.build(mood)) {
    layers[layer].add(mesh);
    if (mesh.material === ctx.blockerMat) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      if (!ticker || layer === 'full') ticker = mesh;
      mesh.onBeforeRender = () => autoTick();
    }
  }
  group.add(layers.common, layers.full, layers.cut);

  // fins + railing bars (instanced)
  const finMat = getMaterial('terracottaFins', mood);
  const finH = FIN.top - FIN.bottom, finCutH = CUT_HEIGHT - FIN.bottom;
  const finsFull = instanced(outdoor.fins, boxMetres(FIN.w, finH, FIN.d), finMat, 'fins', finH, FIN.bottom);
  const finsCut = instanced(outdoor.fins, boxMetres(FIN.w, finCutH, FIN.d), finMat, 'fins-cut', finCutH, FIN.bottom);
  const bars = instanced(outdoor.bars, new THREE.BoxGeometry(0.012, 1.03, 0.012), getMaterial('blackMetal', mood), 'railing-bars', 1.03, 0.06);
  if (bars) {
    bars.castShadow = quality !== 'low';
    layers.common.add(bars);
  }
  if (finsFull) layers.full.add(finsFull);
  if (finsCut) layers.cut.add(finsCut);

  // plants
  let kit = null;
  if (opts.vegetation !== false && outdoor.plants.length) {
    kit = createVegetation(opts.app || { quality: { vegetationDensity: quality === 'low' ? 0.5 : quality === 'high' ? 1 : 0.8 } }, { name: `plants-${space.id}` });
    for (const p of outdoor.plants) kit.add(p.kind, p);
    kit.build();
    group.add(kit.group);
  }

  // ── rooms: furniture merged per room ──
  const roomParts = [];
  const furnitureLights = new Map();
  let furnitureTriangles = 0;
  function furnish(r, rg, m) {
    const f = furnishRoom(r.def, m, { quality, height: r.H });
    furnitureLights.set(r.id, f.userData.lights || []);
    const merged = mergeFurniture(f, m, CUT_HEIGHT);
    furnitureTriangles += merged.triangles;
    f.traverse((o) => o.geometry?.dispose?.());
    rg.add(merged.common, merged.full, merged.cut);
    return merged;
  }
  for (const r of plan.rooms) {
    const rg = new THREE.Group();
    rg.name = `room-${r.id}`;
    const part = { r, rg, merged: null };
    if (opts.furniture !== false) part.merged = furnish(r, rg, mood);
    const [cx, cz] = polygonCentroid(r.def.poly);
    group.rooms.set(r.id, { def: r.def, group: rg, center: new THREE.Vector3(cx, 0, cz) });
    group.add(rg);
    roomParts.push(part);
  }
  let shadows = null;
  if (opts.furniture !== false) {
    shadows = contactShadows(space, mats.shadow);
    if (shadows) group.add(shadows);
  }

  // ── lights ──
  let lights = null;
  if (opts.lighting !== false) {
    lights = buildSpaceLighting(space, { ...opts, quality, plan, furnitureLights });
    group.add(lights);
  }

  // ── state ──
  let full = opts.ceilings !== false;
  let activeRoom = null;
  const probes = new Map();
  function applyState() {
    layers.full.visible = full;
    layers.cut.visible = !full;
    for (const p of roomParts) {
      if (!p.merged) continue;
      p.merged.full.visible = full;
      p.merged.cut.visible = !full;
    }
    lights?.setCutaway(!full);
  }
  applyState();

  // Mood switch: role-tagged meshes swap at once (applyMood); the furniture, whose pieces may pick
  // different models / accent colours per mood, is rebuilt room by room between frames (active room first).
  let moodQueue = [], moodTimer = null, disposed = false;
  const clearProbes = () => {
    for (const p of probes.values()) p.dispose();
    probes.clear();
  };
  function refurnish(part, m) {
    const old = part.merged;
    for (const g of [old.common, old.full, old.cut]) {
      g.traverse((o) => o.geometry?.dispose?.());
      part.rg.remove(g);
    }
    furnitureTriangles -= old.triangles;
    part.merged = furnish(part.r, part.rg, m);
    part.merged.full.visible = full;
    part.merged.cut.visible = !full;
    if (group.userData.stats) group.userData.stats.furnitureTriangles = furnitureTriangles;
  }
  function moodStep() {
    moodTimer = null;
    if (disposed) return;
    const part = moodQueue.shift();
    if (part) refurnish(part, group.userData.mood);
    if (moodQueue.length) moodTimer = setTimeout(moodStep, 24);
    else clearProbes();
  }
  group.setMood = (m) => {
    if (m === group.userData.mood) return;
    group.userData.mood = m;
    applyMood(group, m);
    const src = getMaterial('curtain', m), cur = mats.curtain;
    cur.color.copy(src.color);
    for (const k of ['map', 'alphaMap', 'opacity', 'roughness', 'transparent', 'side', 'depthWrite']) cur[k] = src[k];
    cur.needsUpdate = true;
    clearProbes();
    moodQueue = roomParts.filter((p) => p.merged).sort((a, b) => (b.r.id === activeRoom ? 1 : 0) - (a.r.id === activeRoom ? 1 : 0));
    if (moodQueue.length && !moodTimer) moodTimer = setTimeout(moodStep, 24);
  };
  /** true while the furniture of some rooms still waits for its rebuild after setMood(). */
  group.moodPending = () => moodQueue.length > 0;
  group.setCeilings = (v) => {
    full = !!v;
    applyState();
  };
  group.setCutaway = (on) => group.setCeilings(!on);
  group.setActiveRoom = (roomId) => {
    activeRoom = roomId ?? null;
    lights?.setActiveRoom(activeRoom);
  };
  group.getStand = (roomId) => {
    const r = group.rooms.get(roomId)?.def;
    if (!r) return null;
    group.updateMatrixWorld(true);
    return { position: group.localToWorld(new THREE.Vector3(r.stand.at[0], EYE_HEIGHT, r.stand.at[1])), heading: r.stand.heading };
  };
  /** Drops the cached room probes (after a change of light: time of day, mood). */
  group.clearProbes = clearProbes;
  group.getProbe = (roomId, { renderer, scene, size = 128 } = {}) => {
    const cached = probes.get(roomId);
    if (cached) return cached.texture;
    const stand = group.getStand(roomId);
    if (!stand || !renderer || !scene) return null;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.06, 600, rt);
    cam.position.copy(stand.position);
    cam.updateMatrixWorld(true);
    const wasFull = full;
    if (!full) group.setCeilings(true);
    const shadowAuto = renderer.shadowMap.autoUpdate;
    cam.update(renderer, scene);
    renderer.shadowMap.autoUpdate = shadowAuto;
    if (!wasFull) group.setCeilings(false);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromCubemap(rt.texture);
    pmrem.dispose();
    rt.dispose();
    target.texture.name = `probe-${space.id}-${roomId}`;
    probes.set(roomId, target);
    return target.texture;
  };

  const _col = new THREE.Color(), _sky = new THREE.Color();
  let lastUpdate = -1, lastAuto = 0, clock = 0;
  group.update = (dt = 0.016, time) => {
    lastUpdate = performance.now();
    clock = time != null ? time : clock + dt;
    mats.curtain.userData.uTime.value = clock;
    const on = Math.min(1, Math.max(0, SUN.lightsOn ?? 0.8));
    // fixtures: dim by day, full at dusk / night
    mats.led.color.setHex(0xffd9a8).multiplyScalar(0.55 + 2.3 * on);
    mats.glow.opacity = 0.12 + 0.5 * on;
    // light well: daylight falling down the shaft
    _sky.setHex(SUN.skyMid ?? 0xffffff).lerp(_col.setHex(0xffffff), 0.55);
    mats.voidGlow.color.copy(_sky).multiplyScalar(1.05 - 0.6 * on);
    mats.ceil.emissive.copy(_sky).lerp(_col.setHex(0xfff0de), 0.5 + 0.42 * on);
    mats.ceil.emissiveIntensity = CEIL_BOUNCE * (0.75 + 0.25 * on);
    if (time != null) kit?.update(dt, time);
    lights?.update(dt, on);
  };
  function autoTick() {
    // without an app loop the group keeps itself alive from its own render hook
    const now = performance.now();
    if (now - lastUpdate < 250 || now - lastAuto < 4) return;
    const dt = lastAuto ? Math.min(0.1, (now - lastAuto) / 1000) : 0.016;
    lastAuto = now;
    const keep = lastUpdate;
    group.update(dt);
    lastUpdate = keep;
  }
  let unsubscribe = null;
  if (opts.app?.addUpdate) unsubscribe = opts.app.addUpdate((dt, t) => group.update(dt, t));
  group.update(0, 0);
  lastUpdate = -1;

  // ── bounds + stats ──
  const sb = spaceBounds(space);
  group.bounds = new THREE.Box3(new THREE.Vector3(sb.minX, FIN.bottom, sb.minZ), new THREE.Vector3(sb.maxX, (space.ceiling || 2.8) + 0.4, sb.maxZ));
  const count = (wantFull) => {
    let drawCalls = 0, triangles = 0;
    const visit = (o) => {
      if (o === layers.full && !wantFull) return;
      if (o === layers.cut && wantFull) return;
      if (o.name === 'furniture-full' && !wantFull) return;
      if (o.name === 'furniture-cut' && wantFull) return;
      if (o.isMesh) {
        const g = o.geometry;
        const t = (g.index ? g.index.count : g.attributes.position.count) / 3;
        drawCalls++;
        triangles += t * (o.isInstancedMesh ? o.count : 1);
      }
      for (const c of o.children) visit(c);
    };
    visit(group);
    return { drawCalls, triangles: Math.round(triangles) };
  };
  const sFull = count(true), sCut = count(false);
  group.userData.stats = { ...sFull, cutaway: sCut, furnitureTriangles: Math.round(furnitureTriangles), lights: lights ? lights.userData.budget : 0 };

  group.dispose = () => {
    disposed = true;
    moodQueue = [];
    if (moodTimer) clearTimeout(moodTimer);
    unsubscribe?.();
    const visit = (o) => {
      if (kit && o === kit.group) return;
      if (o.isMesh) {
        o.geometry?.dispose?.();
        if (o.isInstancedMesh) o.dispose?.();
      }
      for (const c of o.children) visit(c);
    };
    visit(group);
    kit?.dispose();
    lights?.dispose?.();
    for (const p of probes.values()) p.dispose();
    probes.clear();
    for (const m of Object.values(mats)) m.dispose();
    group.removeFromParent();
  };
  return group;
}

/** buildShared(spaceDef, mood = 'chiaro', opts = {}) → THREE.Group (same API as buildUnit). */
export function buildShared(spaceDef, mood = 'chiaro', opts = {}) {
  return buildUnit(spaceDef, mood, opts);
}
