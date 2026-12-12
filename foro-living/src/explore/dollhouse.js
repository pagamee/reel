// Cutaway "dollhouse" of a unit / shared space with numbered room hotspots: builds the space (lazily,
// a few are kept in memory), stages it on the building at its (indicative) anchor, switches between
// the cut state (overview) and the full state (first person) and emits screen-space hotspots.
import * as THREE from 'three';
import { getSpace, spaceBounds } from '../data/layouts.js';
import { buildUnit, buildShared } from '../interiors/builder.js';
import { emit, getState } from '../core/state.js';

/**
 * createDollhouse(ctx) → dollhouse          ctx = { app, building, director?, env? }
 *  dollhouse.group                     Group in the scene holding the staged space
 *  dollhouse.show(spaceId, { mood?, full = false }) → view | null     full = first-person state (ceilings on)
 *        view = { spaceId, space, group (built space, see builder.js), center: Vector3 (world),
 *                 normal: Vector3 (world, outwards), radius: number, shot: { position, target, fov } }
 *  dollhouse.hide()
 *  dollhouse.setMood(mood)
 *  dollhouse.setCeilings(visible)      true when entering a room (walk mode), false for the cutaway
 *  dollhouse.active (bool), dollhouse.view (current view | null)
 *  dollhouse.getHotspots() → [{ id, index (1-based), name, subtitle, type, world: Vector3 }]
 *  dollhouse.update(dt)                emits 'hotspots' ([{ id, index, name, subtitle, kind:'room', x, y, visible }])
 *                                      in CSS pixels while state.mode === 'unit'
 */
export function createDollhouse(ctx) {
  const { app, building } = ctx;
  const group = new THREE.Group();
  group.name = 'dollhouse';
  app.scene.add(group);
  const built = new Map(); // spaceId → built group (insertion order = least recently used first)
  const KEEP = 3;
  let view = null;
  const v = new THREE.Vector3();

  function stage(space, g) {
    const b = spaceBounds(space);
    const anchor = building?.getUnitAnchor?.(space.id) || building?.getServiceAnchor?.(space.id) || {
      position: new THREE.Vector3(0, 20, 30),
      normal: new THREE.Vector3(0, 0, 1),
      y: 20,
    };
    const n = anchor.normal;
    let centre;
    if (anchor.origin) {
      // exact placement computed by the building: plan origin [0, 0] → anchor.origin, rotated by rotationY
      g.rotation.y = anchor.rotationY ?? Math.atan2(n.x, n.z);
      g.position.copy(anchor.origin);
      g.updateMatrixWorld(true);
      centre = anchor.focus ? anchor.focus.clone() : g.localToWorld(new THREE.Vector3(b.cx, 0, b.cz));
    } else {
      g.rotation.y = Math.atan2(n.x, n.z); // plan +z (terrace side) looks outwards
      centre = anchor.roof ? anchor.position.clone() : anchor.position.clone().addScaledVector(n, -(b.depth / 2 - 1.2));
      const local = new THREE.Vector3(b.cx, 0, b.cz).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
      g.position.copy(centre).sub(local);
      g.position.y = anchor.position.y + 0.05;
      g.updateMatrixWorld(true);
    }
    const radius = Math.max(b.width, b.depth) / 2;
    const center = centre.clone().setY(anchor.origin ? anchor.origin.y : anchor.position.y);
    const shot = {
      position: center.clone().addScaledVector(n, radius * 2.0).add(new THREE.Vector3(0, radius * 2.9, 0)),
      target: center.clone(),
      fov: 38,
    };
    return { center, normal: n.clone(), radius, shot, anchor };
  }

  const dollhouse = {
    group,
    get active() {
      return !!view;
    },
    get view() {
      return view;
    },
    show(spaceId, { mood, full = false } = {}) {
      const space = getSpace(spaceId);
      if (!space) {
        console.warn(`[dollhouse] layout non disponibile per "${spaceId}"`);
        return null;
      }
      const m = mood || getState().mood;
      if (view && view.spaceId !== spaceId) dollhouse.hide();
      let g = built.get(spaceId);
      if (!g) {
        g = space.kind === 'shared' ? buildShared(space, m, { quality: app.quality }) : buildUnit(space, m, { quality: app.quality });
      } else {
        built.delete(spaceId);
        if (g.userData.mood !== m) g.setMood(m);
      }
      built.set(spaceId, g); // most recently used last
      for (const [id, old] of built) {
        if (built.size <= KEEP) break;
        if (id === spaceId) continue;
        built.delete(id);
        old.dispose();
      }
      if (g.parent !== group) group.add(g);
      g.setCeilings(!!full);
      if (!full) g.setActiveRoom(null);
      view = view && view.spaceId === spaceId ? { ...view, group: g } : { spaceId, space, group: g, ...stage(space, g) };
      return view;
    },
    hide() {
      if (view) group.remove(view.group);
      view = null;
      emit('hotspots', []);
    },
    setMood(mood) {
      view?.group.setMood(mood);
    },
    setCeilings(visible) {
      view?.group.setCeilings(visible);
    },
    getHotspots() {
      if (!view) return [];
      return view.space.rooms.map((r, i) => ({
        id: r.id,
        index: i + 1,
        name: r.name,
        subtitle: r.subtitle || '',
        type: r.type,
        world: view.group.localToWorld(new THREE.Vector3(r.hotspot[0], 1.1, r.hotspot[1])),
      }));
    },
    update() {
      if (!view || getState().mode !== 'unit') return;
      const { width, height } = app.size;
      const out = dollhouse.getHotspots().map((h) => {
        v.copy(h.world).project(app.camera);
        return {
          id: h.id,
          index: h.index,
          name: h.name,
          subtitle: h.subtitle,
          kind: 'room',
          x: (v.x * 0.5 + 0.5) * width,
          y: (-v.y * 0.5 + 0.5) * height,
          visible: v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05,
        };
      });
      emit('hotspots', out);
    },
    dispose() {
      dollhouse.hide();
      for (const g of built.values()) g.dispose();
      built.clear();
      group.removeFromParent();
    },
  };
  app.addUpdate((dt) => dollhouse.update(dt), 20);
  return dollhouse;
}
