// Instanced plant kit (shrubs, cascading plants, small trees, umbrella pines, lavender).
// FOUNDATION PLACEHOLDER: simple instanced blobs that already honour the final API. The vegetation
// engineer replaces the geometry/shading (leaf cards, colour variation, wind sway).
import * as THREE from 'three';
import { getMaterial } from '../materials/library.js';

export const PLANT_KINDS = ['shrub', 'cascade', 'tree', 'pine', 'lavender', 'grassTuft'];

/**
 * createVegetation(app) → kit
 *  kit.group                         Group holding the instanced meshes (add it where you need it)
 *  kit.add(kind, { position:[x,y,z]|Vector3, scale=1, rotation=0 (rad, around Y), seed=0, tint? }) → kit
 *  kit.addMany(kind, items[])        same, batched
 *  kit.build()                       (re)creates the InstancedMeshes from everything queued; call after add()
 *  kit.clear()                       removes every instance
 *  kit.count                         number of queued instances
 *  kit.update(dt, time)              wind sway
 *  kit.dispose()
 * Density hint: multiply your instance counts by app.quality.vegetationDensity.
 */
export function createVegetation(app) {
  const group = new THREE.Group();
  group.name = 'vegetation';
  const queue = new Map(PLANT_KINDS.map((k) => [k, []]));
  const meshes = [];

  const protos = {
    shrub: () => ({ geo: new THREE.IcosahedronGeometry(0.5, 2), mat: getMaterial('foliage'), lift: 0.4 }),
    cascade: () => ({ geo: new THREE.IcosahedronGeometry(0.45, 2).scale(1, 1.5, 0.8), mat: getMaterial('foliageLight'), lift: -0.1 }),
    lavender: () => ({ geo: new THREE.IcosahedronGeometry(0.3, 1).scale(1, 0.9, 1), mat: getMaterial('lavender'), lift: 0.25 }),
    grassTuft: () => ({ geo: new THREE.ConeGeometry(0.25, 0.6, 7), mat: getMaterial('foliageLight'), lift: 0.3 }),
    tree: () => ({ geo: new THREE.IcosahedronGeometry(1.5, 2).scale(1, 1.15, 1), mat: getMaterial('foliageDark'), lift: 3.2, trunk: [0.12, 2.6] }),
    pine: () => ({ geo: new THREE.SphereGeometry(4.2, 14, 8).scale(1, 0.32, 1), mat: getMaterial('foliageDark'), lift: 11, trunk: [0.32, 11] }),
  };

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
      list.push(item);
      return kit;
    },
    addMany(kind, items) {
      for (const it of items) kit.add(kind, it);
      return kit;
    },
    clear() {
      for (const list of queue.values()) list.length = 0;
      for (const m of meshes) {
        group.remove(m);
        m.geometry.dispose();
      }
      meshes.length = 0;
      return kit;
    },
    build() {
      for (const m of meshes) {
        group.remove(m);
        m.geometry.dispose();
      }
      meshes.length = 0;
      const dummy = new THREE.Object3D();
      const bark = getMaterial('bark');
      for (const [kind, list] of queue) {
        if (!list.length) continue;
        const p = protos[kind]();
        const crown = new THREE.InstancedMesh(p.geo, p.mat, list.length);
        crown.castShadow = crown.receiveShadow = true;
        crown.name = `veg-${kind}`;
        let trunks = null;
        if (p.trunk) {
          trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(p.trunk[0] * 0.7, p.trunk[0], p.trunk[1], 8), bark, list.length);
          trunks.castShadow = true;
          trunks.name = `veg-${kind}-trunk`;
        }
        list.forEach((it, i) => {
          const pos = it.position?.isVector3 ? it.position : new THREE.Vector3(...(it.position || [0, 0, 0]));
          const s = it.scale ?? 1;
          dummy.position.set(pos.x, pos.y + p.lift * s, pos.z);
          dummy.rotation.set(0, it.rotation ?? (it.seed || i) * 2.4, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          crown.setMatrixAt(i, dummy.matrix);
          if (trunks) {
            dummy.position.set(pos.x, pos.y + (p.trunk[1] * s) / 2, pos.z);
            dummy.updateMatrix();
            trunks.setMatrixAt(i, dummy.matrix);
          }
        });
        crown.instanceMatrix.needsUpdate = true;
        group.add(crown);
        meshes.push(crown);
        if (trunks) {
          group.add(trunks);
          meshes.push(trunks);
        }
      }
      return kit;
    },
    update() {},
    dispose() {
      kit.clear();
      group.removeFromParent();
    },
  };
  return kit;
}
