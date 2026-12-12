// Builds the 3D shell of a unit / shared space from its layout definition.
// FOUNDATION PLACEHOLDER: floors from the room polygons, plain walls on every edge (no door or
// window openings yet), terrace parapets and planters, box furniture, one light per room.
// The interiors engineer replaces the geometry keeping this API.
import * as THREE from 'three';
import { tagRole, applyMood, uvMetres, getMaterial } from '../materials/library.js';
import { normalizeSpace, polygonCentroid, WALL } from '../data/layouts.js';
import { furnishRoom } from './furniture.js';
import { buildSpaceLighting } from './lighting.js';

function floorMesh(poly, role, mood, y = 0) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(shape); // UVs = plan coordinates in metres
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo);
  m.position.y = y;
  m.receiveShadow = true;
  return tagRole(m, role, mood);
}

function wallMesh(a, b, h, thick, role, mood) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const geo = uvMetres(new THREE.BoxGeometry(len, h, thick), len, h);
  const m = new THREE.Mesh(geo);
  m.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2);
  m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  m.castShadow = m.receiveShadow = true;
  return tagRole(m, role, mood);
}

const FLOOR_ROLE = { parquet: 'floor', stone: 'bathFloor', tile: 'kitchenFloor', paving: 'terraceFloor', grass: 'puttingGreen', water: 'water' };

/**
 * buildUnit(unitDef, mood = 'chiaro', opts = {}) → THREE.Group   (same for buildShared)
 *  Local frame = the layout's plan coordinates: +X = plan x, +Z = plan z, +Y up, floor at y = 0.
 *  opts: { ceilings = true, furniture = true, lighting = true, quality? }
 *  group.userData.space          normalised space definition
 *  group.rooms                   Map<roomId, { def, group, center: Vector3 (local, floor level) }>
 *  group.setMood(mood)           live Chiaro/Scuro swap
 *  group.setCeilings(visible)    hide ceilings + upper walls for the cutaway dollhouse
 *  group.setActiveRoom(roomId|null)   lighting focus (null = cutaway)
 *  group.getStand(roomId) → { position: Vector3 (WORLD, eye level), heading: deg (layout convention, local) }
 *  group.dispose()
 */
export function buildUnit(unitDef, mood = 'chiaro', opts = {}) {
  const space = unitDef._normalized ? unitDef : normalizeSpace(unitDef);
  const group = new THREE.Group();
  group.name = `space-${space.id}`;
  group.userData.space = space;
  group.userData.mood = mood;
  group.rooms = new Map();
  const ceilings = new THREE.Group();
  ceilings.name = 'ceilings';
  const walls = [];
  const CUT = 1.15; // wall height in the cutaway view

  for (const r of space.rooms) {
    const rg = new THREE.Group();
    rg.name = `room-${r.id}`;
    const terrace = r.type === 'terrace' || r.type === 'rooftop' || r.type === 'putting';
    rg.add(floorMesh(r.poly, FLOOR_ROLE[r.floor] || 'floor', mood));
    const h = terrace ? 1.05 : r.height;
    for (let i = 0; i < r.poly.length; i++) {
      const a = r.poly[i];
      const b = r.poly[(i + 1) % r.poly.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
      const w = wallMesh(a, b, h, terrace ? 0.08 : WALL.interior, terrace ? 'terracottaFins' : 'wall', mood);
      if (!terrace) walls.push({ mesh: w, h });
      rg.add(w);
    }
    for (const p of r.planters || []) {
      const shape = new THREE.Shape(p.poly.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: p.height || 0.55, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const pm = new THREE.Mesh(geo, getMaterial('foliage'));
      pm.castShadow = true;
      rg.add(pm);
    }
    if (!terrace && opts.ceilings !== false) {
      const c = floorMesh(r.poly, 'ceiling', mood, r.height);
      c.material = getMaterial('ceiling', mood, { key: 'ceiling-back', side: THREE.BackSide });
      c.userData.role = null;
      ceilings.add(c);
    }
    if (opts.furniture !== false) rg.add(furnishRoom(r, mood));
    const [cx, cz] = polygonCentroid(r.poly);
    group.rooms.set(r.id, { def: r, group: rg, center: new THREE.Vector3(cx, 0, cz) });
    group.add(rg);
  }
  group.add(ceilings);

  let lights = null;
  if (opts.lighting !== false) {
    lights = buildSpaceLighting(space, opts);
    group.add(lights);
  }

  group.setMood = (m) => {
    group.userData.mood = m;
    applyMood(group, m);
  };
  group.setCeilings = (v) => {
    ceilings.visible = !!v;
    for (const w of walls) {
      const k = v ? 1 : CUT / w.h;
      w.mesh.scale.y = k;
      w.mesh.position.y = (w.h * k) / 2;
    }
  };
  group.setActiveRoom = (roomId) => lights?.setActiveRoom(roomId);
  group.getStand = (roomId) => {
    const r = group.rooms.get(roomId)?.def;
    if (!r) return null;
    group.updateMatrixWorld(true);
    return { position: group.localToWorld(new THREE.Vector3(r.stand.at[0], 1.6, r.stand.at[1])), heading: r.stand.heading };
  };
  group.dispose = () => {
    group.traverse((o) => o.geometry?.dispose?.());
    group.removeFromParent();
  };
  return group;
}

/** buildShared(spaceDef, mood = 'chiaro', opts = {}) → THREE.Group (same API as buildUnit). */
export function buildShared(spaceDef, mood = 'chiaro', opts = {}) {
  return buildUnit(spaceDef, mood, opts);
}
