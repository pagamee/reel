// Furniture registry.
//   createFurniture(kind, opts) → THREE.Group      one parametric piece of furniture
//   furnishRoom(roomDef, mood, opts) → THREE.Group  every layout item of a room, placed
// The modelling lives in the family modules of ./furniture/ (living, storage, kitchen, night, bath,
// outdoor, garden, shared), each exporting  BUILDERS = { kind: (g, p) => void }.  A kind without a
// builder gets a neutral soft-edged volume of the right size and role (never a crash).
//
// Local frame of every piece: origin at the centre of the footprint on the floor (y = 0), FRONT
// towards −Z, width along X, depth along Z, filling the w × d footprint. Builders are parametric:
// they receive the size and build to fit (never scale a finished model non-uniformly).
import * as THREE from 'three';
import { box, declareLight, parts, rng, rod, roundedBox, slab } from './furniture/kit.js';
import { BUILDERS as living } from './furniture/living.js';
import { BUILDERS as storage } from './furniture/storage.js';
import { BUILDERS as kitchen } from './furniture/kitchen.js';
import { BUILDERS as night } from './furniture/night.js';
import { BUILDERS as bath } from './furniture/bath.js';
import { BUILDERS as outdoor } from './furniture/outdoor.js';
import { BUILDERS as garden } from './furniture/garden.js';
import { BUILDERS as shared } from './furniture/shared.js';

/** Default [w, d, h] (metres) and material role per kind. */
export const FURNITURE_DEFAULTS = {
  sofa: [2.4, 0.95, 0.82, 'sofa'], sofaL: [2.8, 1.7, 0.82, 'sofa'], armchair: [0.8, 0.85, 0.78, 'accent'], pouf: [0.6, 0.6, 0.4, 'accent'],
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

/** Suggested split of the kinds into the family modules (used by the dev gallery; a module may host any kind). */
export const FAMILIES = {
  living: ['sofa', 'sofaL', 'armchair', 'pouf', 'coffeeTable', 'sideTable', 'rug', 'floorLamp', 'tableLamp', 'pendant', 'plant', 'curtain', 'mirror'],
  storage: ['tvUnit', 'console', 'bookshelf', 'art', 'boiserie', 'marbleWall', 'wardrobe', 'dresser'],
  kitchen: ['diningTable', 'chair', 'stool', 'kitchenRun', 'kitchenIsland', 'kitchenTall', 'fridge'],
  night: ['bed', 'bedSingle', 'nightstand', 'desk'],
  bath: ['bath', 'shower', 'wc', 'bidet', 'vanity', 'washer', 'towelRail'],
  outdoor: ['outdoorSofa', 'outdoorChair', 'outdoorTable', 'lounger', 'parasol', 'outdoorRug', 'lantern'],
  garden: ['planterPot', 'pergola', 'puttingHole'],
  shared: ['reception', 'lockerWall', 'treadmill', 'elliptical', 'bike', 'bench', 'weights', 'mat', 'coworkDesk', 'meetingTable', 'officeChair', 'daybed', 'bar'],
};

const MODULES = { living, storage, kitchen, night, bath, outdoor, garden, shared };
/** kind → builder (g, p) => void, merged from the family modules (later modules win). */
export const BUILDERS = Object.assign({}, ...Object.values(MODULES));

/** familyOf(kind) → name of the family module that provides the builder, else the suggested family, else null. */
export function familyOf(kind) {
  for (const [name, m] of Object.entries(MODULES)) if (m && m[kind]) return name;
  for (const [name, kinds] of Object.entries(FAMILIES)) if (kinds.includes(kind)) return name;
  return null;
}
/** hasBuilder(kind) → true when a family module models this kind (false = neutral generic). */
export const hasBuilder = (kind) => typeof BUILDERS[kind] === 'function';

let defaultQuality = 'medium';
/** setFurnitureQuality('low' | 'medium' | 'high' | app.quality): default for calls that pass no quality. */
export function setFurnitureQuality(q) {
  defaultQuality = (q && q.level) || q || 'medium';
}

const DEFAULT_CEILING = 2.8;
const num = (v, fallback) => (Number.isFinite(v) && v > 0 ? v : fallback);
const warned = new Set();

// Neutral stand-in for a kind without a builder: a soft-edged volume of the right size and role.
function generic(g, p) {
  const { kind, w, d, h, mood } = p;
  const role = (FURNITURE_DEFAULTS[kind] || [])[3] || 'joinery';
  const P = parts(mood);
  if (kind === 'pendant') {
    const y = Math.max(1.9, p.height - 0.8);
    P.add(role, roundedBox(w, Math.min(h, 0.12), d, 0.01), [0, y, 0]);
    P.add('blackMetal', rod([0, y, 0], [0, p.height, 0], 0.003));
    declareLight(g, { position: [0, y - 0.1, 0], intensity: 1.2 });
  } else if (kind === 'parasol' || kind === 'pergola') {
    const posts = kind === 'parasol' ? [[0, 0]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sz] of posts) P.add('blackMetal', rod([sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)], [sx * (w / 2 - 0.06), h - 0.05, sz * (d / 2 - 0.06)], 0.04));
    P.add(role, slab(w, 0.08, d, { r: 0.01 }), [0, h - 0.04, 0]);
  } else if (kind === 'art' || kind === 'towelRail') {
    P.add(role, slab(w, h, Math.max(d, 0.02), { r: 0.004 }), [0, kind === 'art' ? Math.max(1.5, h / 2 + 0.3) : 0.45 + h / 2, 0]);
  } else if (h <= 0.04) {
    P.add(role, box(w, h, d), [0, h / 2, 0], null, { cast: false });
  } else {
    const r = Math.min(0.03, w * 0.2, d * 0.2, h * 0.2);
    P.add(role, roundedBox(w, h, d, r), [0, h / 2, 0]);
    if (h < 1.3) g.userData.topY = h;
  }
  P.into(g);
  g.userData.generic = true;
}

/**
 * createFurniture(kind, { w, d, h, variant, mood = 'chiaro', item, quality, height, seed, roomType, ...hints }) → THREE.Group
 *   w, d, h   footprint width (across the front), depth and height in metres (defaults per kind)
 *   variant   free-form style hint of the layout item (see the schema header of data/layouts.js)
 *   item      the layout item: every per-kind hint (seats, chaise, seatDepth, chaiseWidth, screen,
 *             hob, sink, builtIn, extra …) is also readable directly on the builder parameters
 *   quality   'low' | 'medium' | 'high' (or app.quality); default = setFurnitureQuality()
 *   height    clear height of the room (pendants hang from it, curtains and tall joinery reach it)
 *   seed      deterministic variation (cushions, props, plants)
 * Returns a Group named `furniture-<kind>` with origin at the footprint centre on the floor, front
 * towards −Z. userData: { kind, variant, size:[w,d,h], lights?: [...], topY?: number, generic?: true }.
 */
export function createFurniture(kind, opts = {}) {
  const def = FURNITURE_DEFAULTS[kind] || [1, 1, 1, 'joinery'];
  const item = opts.item || null;
  const p = { ...(item || {}), ...opts };
  p.kind = kind;
  p.item = item;
  p.w = num(p.w, def[0]);
  p.d = num(p.d, def[1]);
  p.hasH = Number.isFinite(p.h) && p.h > 0;
  p.h = num(p.h, def[2]);
  p.variant = p.variant || null;
  p.mood = p.mood || 'chiaro';
  p.quality = (p.quality && p.quality.level) || p.quality || defaultQuality;
  p.height = num(p.height, DEFAULT_CEILING);
  p.seed = p.seed != null ? p.seed : `${kind}|${p.variant}|${item ? `${item.x},${item.z}` : `${p.w},${p.d}`}`;
  p.rnd = rng(p.seed);
  p.role = def[3];

  const g = new THREE.Group();
  g.name = `furniture-${kind}`;
  g.userData.kind = kind;
  g.userData.variant = p.variant;
  g.userData.size = [p.w, p.d, p.h];
  const build = BUILDERS[kind];
  if (build) {
    try {
      build(g, p);
    } catch (e) {
      if (!warned.has(kind)) {
        warned.add(kind);
        console.error(`[furniture] builder "${kind}" failed, using the generic volume:`, e);
      }
      g.clear();
      delete g.userData.lights;
      generic(g, p);
    }
  } else generic(g, p);
  return g;
}

// Kinds that stand ON another piece (the layout puts them over a table / nightstand / console).
const ON_TOP = new Set(['tableLamp']);
const NOT_A_SUPPORT = new Set(['rug', 'outdoorRug', 'pendant', 'art', 'curtain', 'mirror', 'boiserie', 'marbleWall', 'mat', 'puttingHole', 'parasol', 'pergola', 'plant', 'floorLamp', 'tableLamp', 'chair', 'stool', 'officeChair', 'armchair', 'sofa', 'sofaL', 'bed', 'bedSingle', 'wardrobe', 'kitchenTall', 'fridge', 'shower', 'bookshelf', 'lockerWall']);

function supportTop(child) {
  if (Number.isFinite(child.userData.topY)) return child.userData.topY;
  const b = new THREE.Box3().setFromObject(child);
  return b.isEmpty() ? 0 : b.max.y;
}

/**
 * furnishRoom(roomDef, mood = 'chiaro', { quality, height, filter?: (item) => bool } = {}) → THREE.Group
 * One child per layout item (child.name = kind, child.userData.item = the item), placed in the
 * space's plan coordinates at (x, 0, z) with rotation.y = −rot·π/180. Items that stand on other
 * furniture (table lamps) are lifted onto the surface underneath. Every light declared by the
 * pieces is also listed on group.userData.lights, with position / target in the room's frame.
 */
export function furnishRoom(roomDef, mood = 'chiaro', opts = {}) {
  const g = new THREE.Group();
  g.name = `furniture-${roomDef.id}`;
  const height = num(roomDef.height, num(opts.height, DEFAULT_CEILING));
  const placed = [];
  (roomDef.furniture || []).forEach((f, i) => {
    if (!f || !f.kind || (opts.filter && !opts.filter(f))) return;
    const child = createFurniture(f.kind, { item: f, mood, quality: opts.quality, height, roomType: roomDef.type, seed: `${roomDef.id}|${i}|${f.kind}` });
    child.name = f.kind;
    child.userData.item = f;
    child.position.set(f.x || 0, 0, f.z || 0);
    child.rotation.y = (-(f.rot || 0) * Math.PI) / 180;
    g.add(child);
    placed.push(child);
  });
  // lift the pieces that stand on other furniture
  for (const child of placed) {
    const f = child.userData.item;
    if (!ON_TOP.has(f.kind)) continue;
    let top = 0;
    for (const other of placed) {
      const o = other.userData.item;
      if (other === child || NOT_A_SUPPORT.has(o.kind)) continue;
      const [ow, od] = other.userData.size;
      const a = other.rotation.y;
      const dx = f.x - o.x, dz = f.z - o.z;
      const lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
      if (Math.abs(lx) > ow / 2 + 0.02 || Math.abs(lz) > od / 2 + 0.02) continue;
      const t = supportTop(other);
      if (t <= 1.4) top = Math.max(top, t);
    }
    child.position.y = top;
  }
  g.updateMatrixWorld(true);
  g.userData.lights = collectLights(g);
  return g;
}

/**
 * collectLights(root) → [{ position, target?, color, intensity, distance, type, kind, item }]
 * Every light declared under `root` (userData.lights of the furniture groups), expressed in root's frame.
 */
export function collectLights(root) {
  const out = [];
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (o === root || !Array.isArray(o.userData.lights)) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    for (const l of o.userData.lights) {
      const e = { ...l, position: v.fromArray(l.position).applyMatrix4(m).toArray(), kind: o.userData.kind, item: o.userData.item || null };
      if (l.target) e.target = v.fromArray(l.target).applyMatrix4(m).toArray();
      out.push(e);
    }
  });
  return out;
}
