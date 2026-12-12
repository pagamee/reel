// Per-room lighting rigs.
// FOUNDATION PLACEHOLDER: one warm point light per room. The interiors engineer adds spots,
// LED strips, pendants and shadow budgets.
import * as THREE from 'three';
import { polygonCentroid } from '../data/layouts.js';

/**
 * buildRoomLighting(roomDef, { mood = 'chiaro', shadows = false } = {}) → THREE.Group
 *   group.setEnabled(on)       toggles the lights (visible=false removes them from the shader)
 *   group.setIntensity(k)      scales every light (1 = design value)
 * Positions are in the space's plan coordinates.
 */
export function buildRoomLighting(roomDef, { shadows = false } = {}) {
  const g = new THREE.Group();
  g.name = `lights-${roomDef.id}`;
  const lights = [];
  if (roomDef.type !== 'terrace' && roomDef.type !== 'rooftop' && roomDef.type !== 'putting') {
    const [cx, cz] = polygonCentroid(roomDef.poly);
    const l = new THREE.PointLight(0xffd9b0, 14, 9, 1.8);
    l.position.set(cx, (roomDef.height || 2.8) - 0.35, cz);
    l.castShadow = shadows;
    l.userData.base = l.intensity;
    g.add(l);
    lights.push(l);
  }
  g.setEnabled = (on) => {
    g.visible = !!on;
  };
  g.setIntensity = (k) => {
    for (const l of lights) l.intensity = l.userData.base * k;
  };
  g.userData.lights = lights;
  return g;
}

/**
 * buildSpaceLighting(spaceDef, opts) → THREE.Group with one rig per room
 *   group.rigs: Map<roomId, rig>;  group.setActiveRoom(roomId | null)  (null = all on, dimmed, for the cutaway)
 */
export function buildSpaceLighting(spaceDef, opts = {}) {
  const g = new THREE.Group();
  g.name = `lights-${spaceDef.id}`;
  g.rigs = new Map();
  for (const r of spaceDef.rooms) {
    const rig = buildRoomLighting(r, opts);
    g.rigs.set(r.id, rig);
    g.add(rig);
  }
  g.setActiveRoom = (roomId) => {
    for (const [id, rig] of g.rigs) {
      rig.setEnabled(true);
      rig.setIntensity(roomId == null ? 0.6 : id === roomId ? 1 : 0.35);
    }
  };
  return g;
}
