// The Fo.Ro Living building.
// FOUNDATION PLACEHOLDER: a massing model (cluster of cylindrical trunks on a bronze-edged base,
// ring terraces per floor) that already implements the final API. The exterior engineer replaces
// the geometry keeping names (`floor-N` sub-groups) and methods.
import * as THREE from 'three';
import { getMaterial, uvMetres } from '../materials/library.js';
import { getSpace } from '../data/layouts.js';

/** Storey model: 12 levels above ground; rooftop ≈ 40 m. Levels 1–2 = base (retail, offices). */
export const LEVELS = { count: 12, base: 2, baseHeight: 9.0, floorHeight: 3.15, roofY: 9.0 + 10 * 3.15 };
/** y of the finished floor of level n (1-based). */
export const floorY = (n) => (n <= 1 ? 0 : n === 2 ? 5 : LEVELS.baseHeight + (n - 3) * LEVELS.floorHeight);

/** Trunks (towers) of the cluster: plan centre, radius, top level. Indicative massing. */
export const TRUNKS = [
  { id: 'A', x: -22, z: 4, r: 11, top: 12 },
  { id: 'B', x: -2, z: -3, r: 12, top: 11 },
  { id: 'C', x: 19, z: 3, r: 10.5, top: 12 },
  { id: 'D', x: 8, z: 14, r: 8, top: 9 },
  { id: 'E', x: -11, z: 15, r: 7.5, top: 10 },
];

/**
 * Indicative staging of the 7 units ("posizione indicativa", NOT a published fact). Used when the
 * layout of a unit does not define `staging`. bearing: degrees, 0 = −z, clockwise.
 */
export const UNIT_STAGING = {
  C21: { trunk: 'C', floor: 5, bearing: 150 },
  A39: { trunk: 'A', floor: 10, bearing: 200 },
  A26: { trunk: 'A', floor: 6, bearing: 160 },
  C26: { trunk: 'C', floor: 8, bearing: 120 },
  B29: { trunk: 'B', floor: 7, bearing: 180 },
  A33: { trunk: 'A', floor: 9, bearing: 230 },
  B30: { trunk: 'B', floor: 10, bearing: 170 },
  DEMO: { trunk: 'B', floor: 8, bearing: 180 },
};

/** Where each shared service sits (indicative). */
export const SERVICE_STAGING = {
  rooftop: { trunk: 'B', floor: 12, bearing: 180, roof: true },
  putting: { trunk: 'C', floor: 13, bearing: 150, roof: true },
  coworking: { trunk: 'A', floor: 2, bearing: 200 },
  lobby: { trunk: 'B', floor: 1, bearing: 180 },
  palestra: { trunk: 'C', floor: 2, bearing: 150 },
  relax: { trunk: 'D', floor: 2, bearing: 170 },
  locker: { trunk: 'E', floor: 1, bearing: 200 },
};

/**
 * Camera shots tuned to the massing, read by main.js (all optional; missing entries keep the defaults of main.js):
 * SHOTS = { intro | exterior | servizi | arrivo: { position:[x,y,z], target:[x,y,z], fov?, fovPortrait?, duration? } }
 */
export const SHOTS = {};
/** Site hints for other modules: { shadowCenter:[x,y,z], shadowRadius, footprint:{minX,maxX,minZ,maxZ} } (all optional). */
export const SITE = {};

export function getStaging(id) {
  return getSpace(id)?.staging || UNIT_STAGING[id] || SERVICE_STAGING[id] || null;
}

const bearingDir = (deg) => new THREE.Vector3(Math.sin((deg * Math.PI) / 180), 0, -Math.cos((deg * Math.PI) / 180));

/**
 * buildBuilding(ctx) → THREE.Group (name 'building') with per-floor sub-groups named `floor-N`
 * (N = 1..12, plus `floor-13` = roof/crown) and these methods on the group:
 *
 *  highlightFloor(n | null)                 glow the storey band n
 *  highlightUnit(unitId | null)             glow the loggia of a unit (falls back to its floor)
 *  setCutaway(floor | null, t = 1)          t∈[0,1]: floors ABOVE `floor` lift away and fade; null restores
 *  getFloorAnchor(n) → Anchor               centre of storey n
 *  getUnitAnchor(unitId) → Anchor | null    where a unit is staged (indicative)
 *  getServiceAnchor(serviceId) → Anchor | null
 *  update(dt, time)
 *
 *  Anchor = { position: Vector3 (world, on the façade at finished-floor level),
 *             normal: Vector3 (horizontal, pointing outwards), bearing: deg, floor: n, y: number,
 *             trunk: 'A'|…, center: Vector3 (trunk axis at that level), radius: number }
 *
 * ctx = { app, vegetation?, env? }
 */
export function buildBuilding(ctx = {}) {
  const group = new THREE.Group();
  group.name = 'building';
  const floors = [];
  const body = getMaterial('lacquerDark');
  const ring = getMaterial('terracottaFins');
  const slab = getMaterial('bronze');
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false });
  const unitHiMat = hiMat.clone();

  for (let n = 1; n <= LEVELS.count + 1; n++) {
    const g = new THREE.Group();
    g.name = `floor-${n}`;
    g.userData.floor = n;
    g.userData.baseY = 0;
    floors[n] = g;
    group.add(g);
  }

  // base: two rounded slabs
  for (const [n, h, grow] of [
    [1, 5, 6],
    [2, 4, 3],
  ]) {
    const y = floorY(n);
    for (const t of TRUNKS) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r + grow, t.r + grow, h - 0.5, 48), body);
      m.position.set(t.x, y + (h - 0.5) / 2, t.z);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(t.r + grow + 1.2, t.r + grow + 1.2, 0.5, 48), slab);
      s.position.set(t.x, y + h - 0.25, t.z);
      m.castShadow = m.receiveShadow = s.castShadow = s.receiveShadow = true;
      floors[n].add(m, s);
    }
  }
  // residential storeys
  for (let n = 3; n <= LEVELS.count; n++) {
    const y = floorY(n);
    for (const t of TRUNKS) {
      if (n > t.top) continue;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(t.r - 2.2, t.r - 2.2, LEVELS.floorHeight, 40), body);
      core.position.set(t.x, y + LEVELS.floorHeight / 2, t.z);
      core.userData.core = true;
      const geo = uvMetres(new THREE.CylinderGeometry(t.r, t.r, 1.1, 56, 1, true), 2 * Math.PI * t.r, 1.1);
      const band = new THREE.Mesh(geo, ring);
      band.position.set(t.x, y + 0.35, t.z);
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, 0.25, 56), slab);
      deck.position.set(t.x, y - 0.1, t.z);
      for (const m of [core, band, deck]) {
        m.castShadow = m.receiveShadow = true;
        floors[n].add(m);
      }
    }
  }
  // roof decks + crown rings
  for (const t of TRUNKS) {
    const y = floorY(t.top) + LEVELS.floorHeight;
    const target = floors[Math.min(LEVELS.count + 1, t.top + 1)];
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, 0.3, 56), getMaterial('stonePaving'));
    roof.position.set(t.x, y, t.z);
    const crown = new THREE.Mesh(uvMetres(new THREE.CylinderGeometry(t.r + 0.1, t.r + 0.1, 2.6, 56, 1, true), 2 * Math.PI * t.r, 2.6), ring);
    crown.position.set(t.x, y + 1.5, t.z);
    crown.material = getMaterial('terracottaFins', 'chiaro', { key: 'crown', side: THREE.DoubleSide });
    roof.receiveShadow = crown.castShadow = true;
    target.add(roof, crown);
  }

  // highlight helpers
  const floorHi = new THREE.Group();
  const unitHi = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, LEVELS.floorHeight, 24, 1, true, -0.45, 0.9), unitHiMat);
  unitHi.visible = false;
  unitHi.renderOrder = 5;
  group.add(floorHi, unitHi);
  let hiFloor = null;
  let hiTarget = 0;
  let unitTarget = 0;

  function anchorFor(st, id) {
    const t = TRUNKS.find((x) => x.id === st.trunk) || TRUNKS[0];
    const n = st.floor;
    const y = st.roof ? floorY(Math.min(n, t.top)) + LEVELS.floorHeight + 0.15 : floorY(n);
    const normal = bearingDir(st.bearing ?? 180);
    const center = new THREE.Vector3(t.x, y, t.z);
    const position = st.roof ? center.clone() : center.clone().addScaledVector(normal, t.r);
    group.updateMatrixWorld();
    return {
      id,
      position: group.localToWorld(position),
      center: group.localToWorld(center),
      normal: normal.clone().transformDirection(group.matrixWorld),
      bearing: st.bearing ?? 180,
      floor: n,
      y,
      trunk: t.id,
      radius: t.r,
      roof: !!st.roof,
    };
  }

  group.highlightFloor = (n) => {
    hiFloor = n;
    floorHi.clear();
    hiTarget = 0;
    if (n == null || n < 1 || n > LEVELS.count) return;
    const h = n === 1 ? 5 : n === 2 ? 4 : LEVELS.floorHeight;
    for (const t of TRUNKS) {
      if (n > t.top) continue;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r + 0.4, t.r + 0.4, h, 48, 1, true), hiMat);
      m.position.set(t.x, floorY(n) + h / 2, t.z);
      m.renderOrder = 5;
      floorHi.add(m);
    }
    hiTarget = 0.28;
  };

  group.highlightUnit = (unitId) => {
    const st = unitId ? getStaging(unitId) : null;
    if (!st) {
      unitTarget = 0;
      return;
    }
    const a = anchorFor(st, unitId);
    const t = TRUNKS.find((x) => x.id === a.trunk);
    unitHi.visible = true;
    unitHi.scale.set(t.r + 0.6, 1, t.r + 0.6);
    unitHi.position.set(t.x, a.y + LEVELS.floorHeight / 2, t.z);
    unitHi.rotation.y = Math.PI - (a.bearing * Math.PI) / 180;
    unitTarget = 0.5;
  };

  let cutFloor = null;
  group.setCutaway = (floor, t = 1) => {
    cutFloor = floor;
    for (let n = 1; n <= LEVELS.count + 1; n++) {
      const g = floors[n];
      const lifted = floor != null && n > floor ? t : 0;
      g.position.y = lifted * 60;
      g.visible = lifted < 0.98;
      // the storey being cut open loses its core so the staged apartment is visible
      for (const c of g.children) if (c.userData.core) c.visible = !(floor != null && n === floor && t > 0.5);
    }
  };

  group.getFloorAnchor = (n) => anchorFor({ trunk: 'B', floor: n, bearing: 180 }, `floor-${n}`);
  group.getUnitAnchor = (unitId) => {
    const st = getStaging(unitId);
    return st ? anchorFor(st, unitId) : null;
  };
  group.getServiceAnchor = (id) => (SERVICE_STAGING[id] ? anchorFor(getSpace(id)?.staging || SERVICE_STAGING[id], id) : null);
  group.update = (dt) => {
    const k = Math.min(1, dt * 8);
    hiMat.opacity += (hiTarget - hiMat.opacity) * k;
    unitHiMat.opacity += (unitTarget - unitHiMat.opacity) * k;
    if (unitTarget === 0 && unitHiMat.opacity < 0.01) unitHi.visible = false;
  };
  Object.defineProperty(group, 'cutawayFloor', { get: () => cutFloor });
  Object.defineProperty(group, 'highlightedFloor', { get: () => hiFloor });
  return group;
}
