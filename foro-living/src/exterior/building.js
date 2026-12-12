// The Fo.Ro Living building: three clusters (A, B, C) of fused round "trunks" of different heights
// on a two-level base of rounded bronze-edged slabs, wrapped by ring terraces (ribbed terracotta
// parapets alternating with slim railings, planters, vertical fins, warm soffits, glazed fronts
// with lit interiors), crown rings and roof gardens.
//   massing data + staging fit:  ./building/massing.js   (pure, node-testable)
//   geometry + shaders:          ./building/facade.js
import * as THREE from 'three';
import { getSpace, isOpenAir, pointInPolygon, distToBoundary, polygonBounds } from '../data/layouts.js';
import { getState } from '../core/state.js';
import { createVegetation } from './vegetation.js';
import * as M from './building/massing.js';
import { buildLevel, buildBaseLevel, newGeos, getFacadeMaterials, ribbonGeometry, highlightMaterial, finGeometry, U, STAIR } from './building/facade.js';

/** Storey model: 12 levels above ground; rooftop ≈ 40 m. Levels 1–2 = base (retail, offices). */
export const LEVELS = M.LEVELS;
/** y of the finished floor of level n (1-based; 13 = roof of the tallest trunks). */
export const floorY = M.floorY;
/** Trunks (world): { id, cluster, x, z, r (terrace edge), rg (glazing), top, bottom, kind, facing, seed }. */
export const TRUNKS = M.TRUNKS;
/** Clusters A, B, C: { id, x, z, yaw, trunks:[ids] }. */
export const CLUSTERS = M.CLUSTERS;
/** Big discs of the base: { id, level, x, z, rg (glazing), r (slab edge), bay? }. */
export const BASE_DISCS = M.BASE_DISCS;
/**
 * Indicative staging ("posizione indicativa", NOT a published fact), computed at module init:
 * UNIT_STAGING[id] = { id, cluster, trunk, trunks:[ids], floor, cutFloor, y, origin:[x,z], rotationY, bearing, focus:[x,z], fitError (m), lobes, shell }
 */
export const UNIT_STAGING = M.UNIT_STAGING;
/** SERVICE_STAGING[id] = { id, bay | trunks, floor, cutFloor, y, origin:[x,z], rotationY, bearing, focus:[x,z], roof? } */
export const SERVICE_STAGING = M.SERVICE_STAGING;
/** Usable roof decks inside the crown ring: { rooftop|putting: { outline:[[x,z]…] (local, closed), trunks, y, area, center:[x,z] (world), rotationY } } */
export const ROOF_DECKS = M.ROOF_DECKS;
/** Site hints for other modules. */
export const SITE = M.SITE;
export { STAIR };

/**
 * Camera shots tuned to the massing, read by main.js:
 * { position:[x,y,z], target:[x,y,z], fov, fovPortrait?, duration? }
 */
export const SHOTS = {
  intro: { position: [120, 20, 200], target: [0, 26, 0], fov: 24, fovPortrait: 42, duration: 0 },
  exterior: { position: [58, 30, 150], target: [-22, 18, 4], fov: 36, fovPortrait: 56, duration: 3.2 },
  // same framing mirrored: building in the left two thirds, for a panel docked on the right
  exteriorPanelRight: { position: [-58, 30, 150], target: [22, 18, 4], fov: 36, fovPortrait: 56, duration: 3.2 },
  servizi: { position: [70, 92, 132], target: [-8, 14, 2], fov: 38, fovPortrait: 54, duration: 2.6 },
  arrivo: { position: [-47, 1.75, 84], target: [-9, 21, 4], fov: 50, fovPortrait: 66, duration: 3 },
};

export function getStaging(id) {
  return UNIT_STAGING[id] || SERVICE_STAGING[id] || getSpace(id)?.staging || null;
}

const QUALITY = {
  low: { segs: 28, finGap: 1.9, plants: 0.5 },
  medium: { segs: 40, finGap: 1.0, plants: 0.82 },
  high: { segs: 56, finGap: 0.85, plants: 1.0 },
};
const MESH_ORDER = ['band', 'fascia', 'soffit', 'deck', 'glass', 'lawn', 'rail'];
const SHADOWS = { band: [true, true], fascia: [true, true], soffit: [true, true], deck: [false, true], glass: [false, false], lawn: [false, true], rail: [false, false] };

/**
 * buildBuilding(ctx) → THREE.Group (name 'building') with per-floor sub-groups named `floor-N`
 * (N = 1..12, plus `floor-13` = roofs of the tallest trunks) and these methods on the group:
 *
 *  highlightFloor(n | null)                 glow the storey band n
 *  highlightUnit(unitId | null)             pulsing warm outline hugging the terrace sector(s) of a unit
 *  setCutaway(floor | null, t = 1)          t∈[0,1]: floors ABOVE `floor` lift away and hide; null restores
 *  mountSpace(spaceId | null)               hides the generic parts that the detailed staged space replaces
 *  getFloorAnchor(n) → Anchor
 *  getUnitAnchor(unitId) → Anchor | null    where a unit is staged (indicative)
 *  getServiceAnchor(serviceId) → Anchor | null
 *  update(dt, time)
 *  getters: cutawayFloor, highlightedFloor, mountedSpace; stats() → { instances, plants }
 *
 *  Anchor = { id, position: Vector3 (world, on the façade at finished-floor level; deck centre if roof),
 *             center: Vector3 (trunk axis at that level), normal: Vector3 (horizontal, outwards = plan +z),
 *             bearing: deg (0 = −z, clockwise), floor, y, trunk, trunks, radius, roof,
 *             origin: Vector3 (world position of plan point [0, 0] at finished-floor level),
 *             rotationY: rad, focus: Vector3 (world centre of the staged space), cutFloor }
 *
 * ctx = { app, vegetation?, env? }
 */
export function buildBuilding(ctx = {}) {
  const { app, env } = ctx;
  const level = QUALITY[app?.quality?.level] ? app.quality.level : 'medium';
  const q = QUALITY[level];
  const mats = getFacadeMaterials(level);
  const group = new THREE.Group();
  group.name = 'building';
  group.userData.footprint = SITE.footprint;
  const floors = [];
  const records = []; // { mesh, ranges, fullIndex, hidden:Set }
  const finRecs = []; // { mesh, tags: Map(tag → [{ index, matrix }]) }
  const kits = [];
  const glassMeshes = []; // per level: the window mesh (cut to wall height on the cutaway storey)
  const counts = { fins: 0, plants: 0 };
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const finGeo = finGeometry();

  for (let n = 1; n <= LEVELS.count + 1; n++) {
    const g = new THREE.Group();
    g.name = `floor-${n}`;
    g.userData.floor = n;
    floors[n] = g;
    group.add(g);

    const parts = { geos: newGeos(), fins: [], plants: [] };
    if (n <= 3) buildBaseLevel(n, q, parts);
    if (n >= 3) buildLevel(n, q, parts);

    for (const kind of MESH_ORDER) {
      const geo = parts.geos[kind];
      if (geo.empty) continue;
      const built = geo.build();
      const mesh = new THREE.Mesh(built.geometry, mats[kind]);
      mesh.name = `${kind}-${n}`;
      mesh.castShadow = SHADOWS[kind][0];
      mesh.receiveShadow = SHADOWS[kind][1];
      if (kind === 'rail') mesh.renderOrder = 2;
      if (kind === 'glass') glassMeshes[n] = mesh;
      g.add(mesh);
      records.push({ mesh, ranges: built.ranges, fullIndex: built.fullIndex, hidden: new Set() });
    }

    if (parts.fins.length) {
      const mesh = new THREE.InstancedMesh(finGeo, mats.fins, parts.fins.length);
      mesh.name = `fins-${n}`;
      mesh.castShadow = level === 'high';
      mesh.receiveShadow = true;
      const tags = new Map();
      parts.fins.forEach((f, i) => {
        _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, f.rot);
        _m.compose(_p.set(f.x, f.y, f.z), _q, _s.set(f.sx, f.sy, f.sz));
        mesh.setMatrixAt(i, _m);
        if (f.tag) {
          if (!tags.has(f.tag)) tags.set(f.tag, []);
          tags.get(f.tag).push({ index: i, matrix: _m.clone() });
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      g.add(mesh);
      finRecs.push({ mesh, tags });
      counts.fins += parts.fins.length;
    }

    if (parts.plants.length && app) {
      const kit = createVegetation(app, { name: `building-plants-${n}` });
      for (const p of parts.plants) kit.add(p.kind, p);
      kit.build();
      g.add(kit.group);
      kits.push(kit);
      counts.plants += parts.plants.length;
    }
  }

  // ── mounting: switch off what a detailed staged space replaces ───────────────────────────────
  function applyRanges(rec) {
    const index = rec.mesh.geometry.index;
    // always recompose from the pristine index: visible ranges first, in order
    index.array.set(rec.fullIndex);
    let n = 0;
    for (const [tag, [start, count]] of rec.ranges) {
      if (rec.hidden.has(tag)) continue;
      if (n !== start) index.array.set(rec.fullIndex.subarray(start, start + count), n);
      n += count;
    }
    index.needsUpdate = true;
    rec.mesh.geometry.setDrawRange(0, n);
    rec.mesh.visible = n > 0;
  }
  function setTagVisible(tag, visible) {
    for (const rec of records) {
      if (!rec.ranges.has(tag)) continue;
      if (visible) rec.hidden.delete(tag);
      else rec.hidden.add(tag);
      applyRanges(rec);
    }
    for (const fr of finRecs) {
      const list = fr.tags.get(tag);
      if (!list) continue;
      for (const it of list) fr.mesh.setMatrixAt(it.index, visible ? it.matrix : _zero);
      fr.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const kit of kits) kit.setTagVisible?.(tag, visible);
  }
  // The traced plans do not follow the generic rings exactly: plants and fins of the generic building
  // that still stand inside (or brush against) the indoor rooms of the mounted space go away with it.
  // Instance matrices hold rest coordinates of the building, so the cutaway lift does not matter here.
  const intruders = []; // { mesh, index, matrix }
  function restoreIntruders() {
    const touched = new Set();
    for (const it of intruders) {
      it.mesh.setMatrixAt(it.index, it.matrix);
      touched.add(it.mesh);
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
    intruders.length = 0;
  }
  function hideIntruders(id) {
    const space = getSpace(id);
    const st = getStaging(id);
    if (!space?.rooms || !st?.origin) return;
    const rooms = space.rooms.filter((r) => !isOpenAir(r)).map((r) => ({ poly: r.poly, b: polygonBounds(r.poly) }));
    if (!rooms.length) return;
    const y0 = st.roof ? st.y : floorY(st.floor) + (st.floor === 1 ? 0.05 : 0);
    const cos = Math.cos(st.rotationY);
    const sin = Math.sin(st.rotationY);
    const hits = (x, z, margin) =>
      rooms.some(
        (r) =>
          x > r.b.minX - margin && x < r.b.maxX + margin && z > r.b.minZ - margin && z < r.b.maxZ + margin &&
          (pointInPolygon([x, z], r.poly) || distToBoundary([x, z], r.poly).distance < margin),
      );
    const sweep = (mesh, margin) => {
      const a = mesh.instanceMatrix.array;
      let touched = false;
      for (let i = 0; i < mesh.count; i++) {
        const o = i * 16;
        if (Math.abs(a[o]) + Math.abs(a[o + 1]) + Math.abs(a[o + 2]) < 1e-6) continue; // already hidden by its tag
        const dy = a[o + 13] - y0;
        if (dy < -0.7 || dy > 2.6) continue; // this storey only
        const dx = a[o + 12] - st.origin[0];
        const dz = a[o + 14] - st.origin[1];
        if (!hits(dx * cos - dz * sin, dx * sin + dz * cos, margin)) continue; // plan = Ry(−rotationY) · (p − origin)
        intruders.push({ mesh, index: i, matrix: new THREE.Matrix4().fromArray(a, o) });
        mesh.setMatrixAt(i, _zero);
        touched = true;
      }
      if (touched) mesh.instanceMatrix.needsUpdate = true;
    };
    for (const kit of kits) kit.group.traverse((o) => o.isInstancedMesh && sweep(o, 0.75));
    for (const fr of finRecs) sweep(fr.mesh, 0.12);
  }
  let mounted = null;
  group.mountSpace = (spaceId) => {
    const id = spaceId && getStaging(spaceId) ? spaceId : null;
    if (id === mounted) return;
    if (mounted) {
      restoreIntruders();
      setTagVisible(mounted, true);
    }
    mounted = id;
    if (mounted) {
      setTagVisible(mounted, false);
      hideIntruders(mounted);
    }
  };

  // ── highlights ───────────────────────────────────────────────────────────────────────────────
  const hiGroup = new THREE.Group();
  hiGroup.name = 'highlights';
  group.add(hiGroup);
  const floorHiMat = highlightMaterial();
  floorHiMat.uniforms.uBand.value = 0.04;
  const unitHiMat = highlightMaterial();
  const floorHiCache = new Map();
  const unitHiCache = new Map();
  let floorHi = null;
  let unitHi = null;
  let hiFloor = null;
  let floorTarget = 0;
  let unitTarget = 0;

  function ribbonFor(n, discs) {
    if (n >= 3) {
      const { storey, roof } = M.discsAt(n);
      return ribbonGeometry(discs || storey, [...storey, ...roof], floorY(n) - (n >= 4 ? LEVELS.slab : 0), floorY(n) + LEVELS.floorHeight - LEVELS.slab, 0.32, 'r', 0.1);
    }
    const base = M.baseDiscsAt(n);
    return ribbonGeometry(base, base, floorY(n) + 0.1, floorY(n + 1) + 0.3, 0.3, 'r', 0.04);
  }
  const hiMesh = (geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.renderOrder = 6;
    m.frustumCulled = false;
    m.visible = false;
    hiGroup.add(m);
    return m;
  };

  group.highlightFloor = (n) => {
    const valid = n != null && n >= 1 && n <= LEVELS.count;
    hiFloor = valid ? n : null;
    if (!valid) {
      floorTarget = 0;
      return;
    }
    if (!floorHiCache.has(n)) floorHiCache.set(n, hiMesh(ribbonFor(n), floorHiMat));
    if (floorHi && floorHi !== floorHiCache.get(n)) floorHi.visible = false;
    floorHi = floorHiCache.get(n);
    floorHi.visible = true;
    floorTarget = 0.6;
  };

  group.highlightUnit = (unitId) => {
    const st = unitId ? UNIT_STAGING[unitId] : null;
    if (!st) {
      // services: fall back to their storey band (base bays) or nothing
      unitTarget = 0;
      return;
    }
    if (!unitHiCache.has(unitId)) unitHiCache.set(unitId, hiMesh(ribbonFor(st.floor, st.trunks.map(M.trunkById)), unitHiMat));
    if (unitHi && unitHi !== unitHiCache.get(unitId)) unitHi.visible = false;
    unitHi = unitHiCache.get(unitId);
    unitHi.visible = true;
    unitTarget = 1;
  };

  // ── cutaway ──────────────────────────────────────────────────────────────────────────────────
  let cutFloor = null;
  let cutT = 0;
  group.setCutaway = (floor, t = 1) => {
    cutFloor = floor ?? null;
    cutT = floor == null ? 0 : Math.min(1, Math.max(0, t));
    const lift = cutT * cutT * (3 - 2 * cutT);
    for (let n = 1; n <= LEVELS.count + 1; n++) {
      const g = floors[n];
      const lifted = cutFloor != null && n > cutFloor;
      g.position.y = lifted ? lift * 64 + cutT * (n - cutFloor) * 1.2 : 0;
      g.visible = !(lifted && cutT >= 0.98);
    }
    hiGroup.visible = cutT < 0.02;
    applySection();
  };
  // On the storey that is cut open the neighbouring dwellings are shown as a section: their glazed
  // drums are cut at the height of the cut walls of the staged apartment (1.15 m) and capped dark.
  // Inside a room (first person) they stand full height again.
  const SECTION = 1.15 / (LEVELS.floorHeight - LEVELS.slab + LEVELS.deckDrop);
  let sectionFull = false;
  function applySection() {
    for (let n = 3; n <= LEVELS.count; n++) {
      const mesh = glassMeshes[n];
      if (!mesh) continue;
      const cut = n === cutFloor && cutT > 0.5 && !sectionFull;
      const k = cut ? SECTION : 1;
      if (mesh.scale.y === k) continue;
      mesh.scale.y = k;
      mesh.position.y = (floorY(n) - LEVELS.deckDrop) * (1 - k);
    }
  }

  // ── anchors ──────────────────────────────────────────────────────────────────────────────────
  function anchorFor(st, id) {
    const baseDisc = st.bay ? M.BASE_DISCS.find((d) => d.id === st.bay) : null;
    const t = baseDisc || M.trunkById(st.trunk) || TRUNKS[0];
    const y = st.roof ? st.y : floorY(st.floor) + (st.floor === 1 ? 0.05 : 0);
    const rotationY = st.rotationY;
    const normal = new THREE.Vector3(Math.sin(rotationY), 0, Math.cos(rotationY));
    const origin = new THREE.Vector3(st.origin[0], y, st.origin[1]);
    const focus = new THREE.Vector3(st.focus[0], y, st.focus[1]);
    const center = new THREE.Vector3(t.x, y, t.z);
    const radius = baseDisc ? baseDisc.rg : t.r;
    const position = st.roof ? focus.clone() : center.clone().addScaledVector(normal, radius);
    group.updateMatrixWorld();
    for (const v of [origin, focus, center, position]) group.localToWorld(v);
    return {
      id,
      position,
      center,
      normal: normal.transformDirection(group.matrixWorld),
      bearing: st.bearing,
      floor: st.floor,
      y,
      trunk: t.id,
      trunks: st.trunks || [t.id],
      cluster: st.cluster || null,
      radius,
      roof: !!st.roof,
      origin,
      rotationY,
      focus,
      cutFloor: st.cutFloor,
    };
  }

  group.getFloorAnchor = (n) => {
    const floor = Math.min(LEVELS.count, Math.max(1, Math.round(n)));
    if (floor < 3) {
      const d = M.BASE_DISCS.find((b) => b.id === (floor === 1 ? 'P1B' : 'P2B'));
      return anchorFor({ bay: d.id, floor, cutFloor: floor, rotationY: 0, bearing: 180, origin: [d.x, d.z + d.rg], focus: [d.x, d.z + d.rg * 0.6] }, `floor-${floor}`);
    }
    const t = M.trunkById('B2');
    return anchorFor({ trunk: 'B2', trunks: ['B2'], cluster: 'B', floor, cutFloor: floor, rotationY: 0, bearing: 180, origin: [t.x, t.z], focus: [t.x, t.z] }, `floor-${floor}`);
  };
  group.getUnitAnchor = (unitId) => (UNIT_STAGING[unitId] ? anchorFor(UNIT_STAGING[unitId], unitId) : null);
  group.getServiceAnchor = (id) => (SERVICE_STAGING[id] ? anchorFor(SERVICE_STAGING[id], id) : null);

  group.update = (dt = 0.016, time) => {
    const k = Math.min(1, dt * 7);
    U.time.value = time ?? U.time.value + dt;
    const lights = env?.lightsOn ?? 0.8;
    U.lights.value += (lights - U.lights.value) * Math.min(1, dt * 3);
    const fo = floorHiMat.uniforms.uOpacity;
    const uo = unitHiMat.uniforms.uOpacity;
    fo.value += (floorTarget - fo.value) * k;
    uo.value += (unitTarget - uo.value) * k;
    if (floorHi && floorTarget === 0 && fo.value < 0.01) floorHi.visible = false;
    if (unitHi && unitTarget === 0 && uo.value < 0.01) unitHi.visible = false;
    kits[0]?.update?.(dt, time);
    const full = getState().mode === 'room';
    if (full !== sectionFull) {
      sectionFull = full;
      applySection();
    }
  };
  U.lights.value = env?.lightsOn ?? 0.8;

  group.stats = () => ({ fins: counts.fins, plants: counts.plants, kits: kits.map((kit) => kit.stats?.()) });
  Object.defineProperty(group, 'cutawayFloor', { get: () => cutFloor });
  Object.defineProperty(group, 'highlightedFloor', { get: () => hiFloor });
  Object.defineProperty(group, 'mountedSpace', { get: () => mounted });
  return group;
}
