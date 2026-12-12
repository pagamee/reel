// Furniture kit.
// FOUNDATION PLACEHOLDER: every kind is a correctly sized, correctly oriented box with a sensible
// material, so layouts can be checked. The interiors engineer replaces the modelling per kind.
import * as THREE from 'three';
import { tagRole, uvMetres } from '../materials/library.js';

/** Default [w, d, h] (metres) and material role per kind. */
export const FURNITURE_DEFAULTS = {
  sofa: [2.4, 0.95, 0.75, 'sofa'], sofaL: [2.8, 1.7, 0.75, 'sofa'], armchair: [0.8, 0.85, 0.78, 'accent'], pouf: [0.6, 0.6, 0.4, 'accent'],
  coffeeTable: [1.1, 0.6, 0.34, 'tableTop'], sideTable: [0.45, 0.45, 0.5, 'tableTop'], tvUnit: [1.8, 0.4, 0.45, 'joinery'],
  console: [1.2, 0.35, 0.8, 'joinery'], bookshelf: [2.4, 0.38, 2.4, 'shelf'], rug: [2.6, 2.0, 0.015, 'rug'], art: [1.0, 0.04, 1.2, 'wall'],
  floorLamp: [0.35, 0.35, 1.6, 'metal'], tableLamp: [0.25, 0.25, 0.45, 'metal'], pendant: [0.3, 0.3, 0.3, 'led'], plant: [0.6, 0.6, 1.3, 'foliage'],
  curtain: [2.0, 0.1, 2.6, 'curtain'], mirror: [0.8, 0.03, 1.6, 'mirror'], boiserie: [2.4, 0.06, 2.6, 'joinery'], marbleWall: [3.2, 0.04, 2.6, 'featureWall'],
  diningTable: [1.8, 0.9, 0.75, 'tableTop'], chair: [0.48, 0.5, 0.8, 'chair'], stool: [0.4, 0.4, 0.68, 'chair'],
  kitchenRun: [2.6, 0.65, 0.9, 'kitchenBase'], kitchenIsland: [2.0, 0.9, 0.9, 'kitchenBase'], kitchenTall: [1.2, 0.65, 2.3, 'kitchenTall'], fridge: [0.7, 0.68, 2.0, 'steel'],
  bed: [1.6, 2.0, 0.5, 'bedding'], bedSingle: [0.9, 2.0, 0.5, 'bedding'], nightstand: [0.45, 0.4, 0.45, 'joinery'], wardrobe: [2.0, 0.6, 2.5, 'joinery'],
  desk: [1.4, 0.6, 0.75, 'joinery'], dresser: [1.2, 0.5, 0.8, 'joinery'],
  bath: [1.7, 0.75, 0.56, 'ceramic'], shower: [1.0, 0.9, 2.1, 'glass'], wc: [0.38, 0.55, 0.4, 'ceramic'], bidet: [0.38, 0.55, 0.4, 'ceramic'],
  vanity: [1.2, 0.5, 0.85, 'vanity'], washer: [0.6, 0.6, 0.85, 'lacquerWhite'], towelRail: [0.6, 0.08, 1.2, 'metal'],
  outdoorSofa: [2.0, 0.9, 0.7, 'outdoorFabric'], outdoorChair: [0.8, 0.8, 0.72, 'outdoorFabric'], outdoorTable: [0.8, 0.8, 0.4, 'travertine'],
  lounger: [0.75, 2.0, 0.35, 'outdoorFabric'], parasol: [3.0, 3.0, 2.6, 'linen'], planterPot: [0.6, 0.6, 0.6, 'terracotta'], lantern: [0.25, 0.25, 0.45, 'blackMetal'],
  pergola: [4.0, 3.0, 2.7, 'oakVeneer'], outdoorRug: [2.4, 1.8, 0.012, 'rugGrey'],
  reception: [3.2, 0.9, 1.1, 'featureWall'], lockerWall: [3.0, 0.55, 2.2, 'joinery'], treadmill: [0.9, 2.0, 1.5, 'blackMetal'], elliptical: [0.75, 1.9, 1.7, 'blackMetal'],
  bike: [0.6, 1.2, 1.3, 'blackMetal'], bench: [1.4, 0.45, 0.45, 'joinery'], weights: [1.6, 0.5, 0.9, 'blackMetal'], mat: [0.65, 1.8, 0.012, 'rubber'],
  coworkDesk: [1.6, 0.8, 0.75, 'joinery'], meetingTable: [2.6, 1.1, 0.75, 'tableTop'], officeChair: [0.6, 0.6, 0.95, 'chair'], puttingHole: [0.11, 0.11, 0.02, 'blackMetal'],
  daybed: [1.0, 2.0, 0.4, 'sofa'], bar: [2.4, 0.7, 1.05, 'joinery'],
};

export const FURNITURE_KINDS = Object.keys(FURNITURE_DEFAULTS);

/**
 * createFurniture(kind, { w, d, h, variant, mood = 'chiaro' } = {}) → THREE.Group
 * Local frame: origin at the centre of the footprint on the floor (y = 0), FRONT towards −Z,
 * width along X, depth along Z. Meshes are tagged with userData.role for applyMood().
 */
export function createFurniture(kind, { w, d, h, variant, mood = 'chiaro' } = {}) {
  const def = FURNITURE_DEFAULTS[kind] || [1, 1, 1, 'joinery'];
  const W = w || def[0];
  const D = d || def[1];
  const H = h || def[2];
  const g = new THREE.Group();
  g.name = `furniture-${kind}`;
  g.userData.kind = kind;
  g.userData.variant = variant || null;
  const geo = uvMetres(new THREE.BoxGeometry(W, H, D), Math.max(W, D), H);
  const mesh = new THREE.Mesh(geo);
  mesh.position.y = H / 2;
  if (kind === 'pendant') mesh.position.y = 2.2;
  mesh.castShadow = kind !== 'rug' && kind !== 'outdoorRug';
  mesh.receiveShadow = true;
  let role = def[3];
  if (kind === 'armchair' && variant === 'teal') role = 'velvetTeal';
  if (kind === 'armchair' && variant === 'burgundy') role = 'velvetBurgundy';
  tagRole(mesh, role, mood);
  g.add(mesh);
  return g;
}

/**
 * furnishRoom(roomDef, mood = 'chiaro') → THREE.Group with every furniture item of the room placed
 * in the space's plan coordinates (x, z in metres, rot per the layouts.js convention).
 */
export function furnishRoom(roomDef, mood = 'chiaro') {
  const g = new THREE.Group();
  g.name = `furniture-${roomDef.id}`;
  for (const f of roomDef.furniture || []) {
    const item = createFurniture(f.kind, { w: f.w, d: f.d, h: f.h, variant: f.variant, mood });
    item.position.set(f.x, 0, f.z);
    item.rotation.y = (-(f.rot || 0) * Math.PI) / 180;
    g.add(item);
  }
  return g;
}
