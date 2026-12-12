// Data-driven plans of the 7 units on sale and of the 7 shared spaces.
//
// THIS FILE DEFINES THE SCHEMA + HELPERS + validate() + THE DATA:
//   • UNITS  = the 7 real residences (C21, A39, A26, C26, B29, A33, B30), traced from the real floor
//              plans of the dossier (plan-005 … plan-011). Nothing is invented in their geometry:
//              walls, doors, glazing, sanitaryware, kitchens, beds, wardrobes, sofas, tables and
//              chairs, terraces, planters and fins are where the plans draw them. Furniture items
//              flagged `extra: true` are OUR interior styling (rugs, lamps, art, terrace seating…),
//              not drawn in the published plans.
//   • SHARED = the 7 shared services (rooftop, coworking, lobby, palestra, relax, locker, putting).
//              The site publishes no plans of them: these are OUR plausible layouts, consistent with
//              the building (round trunks → convex glazed bows; the two roof spaces are discs) and
//              with the three dossier renders (rooftop lounge, pergola at sunset, Technogym gym).
//              Their id = the service id of data/project.js; rooms[0] is the main room of the service.
//   • The foundation sample unit is still reachable with getUnit('DEMO') but is not in UNITS.
// The site publishes NO areas: the derived `area` of a room is internal only, never to be shown.
//
// ───────────────────────────────────────── CONVENTIONS ─────────────────────────────────────────
// • Units: metres. Plan coordinates are [x, z]. In 3D: plan x → world/local +X, plan z → +Z,
//   height → +Y (floor at y = 0).
// • +z IS THE MAIN FAÇADE: every space is oriented so that its main terrace / glazed front looks
//   towards +z (the dollhouse stages +z outwards). `planRotation` (0 | 180) says how the layout
//   relates to the PUBLISHED plan drawing: rotate the layout by `planRotation` degrees to draw it
//   exactly like the published plan (0 = same orientation: x to the right, z down the drawing).
//   Use planView(space) / toPlan(space, p) for a 2D drawing in the published orientation.
// • Scale reference used when tracing: double bed 1.6 × 2.0 m, internal doors 0.9 m.
// • Angles (`heading`, furniture `rot`) are in DEGREES, 0 = facing −z, growing clockwise seen
//   from above (90 = facing +x, 180 = facing +z = towards the main façade, 270 = facing −x).
//   In three.js: object.rotation.y = −rot·π/180 for an asset modelled with its front towards −Z.
// • Polygons are arrays of [x, z] vertices, any winding, WITHOUT repeating the first vertex
//   (closure is implicit). Adjacent rooms SHARE their edge exactly: polygons run on wall centre
//   lines; the builder extrudes walls centred on the edges (WALL.interior / WALL.exterior thick).
//   - interior partitions: the edge is the centre line of the partition drawn in the plan;
//   - perimeter walls: the edge runs WALL.exterior / 2 outside the INNER face drawn in the plan,
//     so a 0.32 m wall centred on the edge gives the clear room size of the plan. The real plans
//     draw the perimeter thicker than that (0.40 – 0.80 m): its outer face is `space.shell`;
//   - where two rooms meet, every vertex of one that falls on an edge of the other is also a
//     vertex of the other (T-junctions are welded), so shared stretches are edge-for-edge equal.
//   Curved outlines (terraces, rounded fronts) are sampled polylines: arcPoints() / smoothPath().
//   A curved glazed front carries ONE `glazing` Window per polyline segment (a window always lies
//   on a single edge); sliders sit at the middle of a segment.
//
// ─────────────────────────────────────────── SCHEMA ────────────────────────────────────────────
// Fields marked (+) were added while tracing the real plans; all of them are OPTIONAL extras a
// consumer may ignore.
//
// Space (a unit or a shared space) = {
//   id: 'C21',                      unique id; for units = the listino id in data/project.js
//   kind: 'unit' | 'shared',
//   name: 'Bilocale 1',             Italian display name
//   typology: 'bilocale'|'trilocale'   (units only)
//   service: 'rooftop'|...          (shared only: id of the service in data/project.js)
//   planRef: 'plan-010',            dossier plan the geometry was traced from (documentation only)
//   planRotation: 0 | 180,          (+) see conventions: layout → published plan orientation
//   trace: { plan, pxPerM, origin: [px, py], rotate },
//                                   (+) how the unit was traced from the 1094 × 1092 px plan image:
//                                   pixel = origin + R(rotate)·[x, z]·pxPerM. Tooling only
//                                   (scripts/render-plans.mjs overlays the layout on the plan).
//   sample: true,                   only for the placeholder unit
//   indicative: true,               (+) shared spaces: the WHOLE plan is our plausible layout, not a
//                                   published one ("layout indicativo"): never show its sizes as facts
//   staging: {                      OUR indicative placement in the building ("posizione indicativa"),
//     trunk: 'A',                   never a published fact: which tower/trunk,
//     floor: 7,                     which storey band (1-based above the base),
//     bearing: 135,                 compass bearing (deg) the main terrace (+z) faces,
//   },                              OPTIONAL: when absent the defaults of exterior/building.js apply
//   ceiling: 2.8,                   default clear height for rooms without `height`
//   entrance: { room: 'ingresso', at: [x, z], width: 1.0, heading: 180, hinge: 'left', marker: [x, z] },
//                                   the red dot of the plan: front door on the boundary of `room`;
//                                   `heading` = direction you face when you walk IN; (+) hinge =
//                                   side of the hinges seen from inside looking out (the leaf opens
//                                   inwards); (+) marker = where the plan draws its red dot, on the
//                                   landing just outside the door
//   rooms: [ Room, ... ],           interior rooms AND terraces (type 'terrace'), all enterable;
//                                   the order is the hotspot numbering
//   shell: [[x,z], ...],            (+) outer face of the perimeter walls as drawn in the plan (the
//                                   dark wall mass = shell minus the rooms). Use it to give the
//                                   cutaway its thick envelope or to draw a 2D plan.
//   voids: [ { id:'cavedio', name:'Cavedio', poly:[...], label:[x,z] } ],
//                                   light wells / shafts next to the unit (not enterable);
//                                   (+) label = where the plan writes "CAVEDIO"
// }
//
// Room = {
//   id: 'soggiorno',                unique inside the space (kebab-case)
//   name: 'Soggiorno',              Italian label (hotspot / viewer title)
//   subtitle: 'Zona giorno con cucina a vista',   optional short line for the viewer
//   type: one of ROOM_TYPES,
//   poly: [[x,z], ...]  |  rect: [x, z, w, d],     rect = min corner + size (normalised to poly)
//   height: 2.8,                    clear height (optional → space.ceiling)
//   floor: 'parquet'|'stone'|'tile'|'paving'|'grass'|'water',  optional floor finish hint
//   hatched: true,                  (+) drawn hatched in the plan: service zone (corridor, wet room,
//                                   kitchen niche, walk-in wardrobe) with a lowered ceiling
//   hatchZones: [ [[x,z],...], ... ],   (+) only PART of the room is drawn hatched (a lowered strip
//                                   along the built-in wardrobes, the passage to a door): its polygons
//   doors: [ Door, ... ],           declare each door ONCE (on either of the two rooms)
//   windows: [ Window, ... ],       glazing segments on this room's boundary
//   furniture: [ Furniture, ... ],
//   hotspot: [x, z],                where the numbered marker sits in the cutaway (inside the poly)
//   stand: { at: [x, z], heading: 90 },   first-person standing point + initial view direction;
//                                   + fixed: true = framed by hand (small rooms are otherwise re-composed
//                                   by the walk), + pitch (rad, negative = down) = resting tilt of that view
//   viewpoints: [ { id:'cucina', name:'Cucina', at:[x,z], heading } ],
//                                   (+) further named standing points inside the same room (zones
//                                   of an open plan: kitchen, dining…); usable as extra floor
//                                   markers / chips
//   // open-air rooms only (OPEN_AIR_TYPES: 'terrace', 'rooftop', 'putting'): no ceiling, no walls
//   planters: [ { poly: [[x,z],...], height: 0.55, plants: 'mixed'|'shrub'|'cascade'|'tree'|'lavender' } ],
//   railing: [[x,z], ...],          open polyline of the outer balustrade (given for every traced
//                                   terrace and for the roof spaces: it runs 0.12 m inside the slab
//                                   edge); default = every edge that is not shared with another room.
//                                   An edge shared by TWO open-air rooms (zones of the same roof) is
//                                   open: no parapet, at most the planters drawn along it
//   fins: true,                     (terraces) vertical terracotta brise-soleil along the outer edge
//   finPosts: [[x,z], ...],         (+) the fins exactly where the plan draws them (brown squares on
//                                   the slab edge, unevenly spaced)
//   covered: true,                  has a soffit (the terrace above)
// }
//
// Door = {
//   to: 'camera' | 'terrazza-1',    id of the room it leads to (must exist in the same space)
//   at: [x, z],                     centre of the opening, ON the shared edge of the two rooms
//   width: 0.9,
//   kind: 'hinged' | 'sliding' | 'slider' | 'opening',
//                                   hinged = swing door; sliding = pocket door; slider = glazed
//                                   sliding door to a terrace (cuts the glazing); opening = no leaf
//   hinge: 'left'|'right', swing: 'in'|'out'      optional, seen from the declaring room
//   full: true,                     (+) openings only: open-plan passage, full height (no lintel)
// }
//
// Window = {
//   a: [x, z], b: [x, z],           the two ends of the glazed segment, on one edge of the room
//   kind: 'glazing' | 'window' | 'fixed',   glazing = floor-to-ceiling black-framed sliders
//   sill: 0, head: 2.6,             optional heights (defaults by kind)
//   curtain: true,                  sheer full-height curtain on the inside
//   to: 'terrazza-1',               optional: the terrace (or void) it looks onto
// }
//
// Furniture = {
//   kind: one of FURNITURE_KINDS,
//   x, z,                           centre of the footprint
//   rot: 0,                         degrees, direction the FRONT of the item faces (see conventions).
//                                   Front = the side you use: seat of sofas/chairs/WC, doors of
//                                   wardrobes and kitchen units, foot of beds / daybeds / loungers
//                                   (head at the back), user side of desks/vanities, screen of TV
//                                   units; reception = the STAFF side (the public counter is the
//                                   back); bar and anything standing against a wall = the side facing
//                                   the room; treadmill / elliptical / bike = the way the athlete faces
//   w, d,                           footprint width (across the front) and depth, metres
//   h,                              optional height
//   variant: 'burgundy' | ...       optional free-form style hint for the furniture kit
//   extra: true,                    (+) styling item NOT drawn in the published plan
//   builtIn: true,                  (+) wardrobes: floor-to-ceiling joinery built into a niche (the
//                                   plan draws it hatched)
//   // (+) per-kind hints, all optional:
//   seats: 6,                       diningTable: chairs drawn around it (the chairs are ALSO listed
//                                   one by one as `chair` items: do not generate them twice)
//   chaise: 'left'|'right',         sofaL: w × d is the bounding box of the L. The main body runs
//   seatDepth: 0.9,                 along the BACK (depth `seatDepth`); the return arm projects to the
//   chaiseWidth: 0.95,              front at one end and is `chaiseWidth` wide. chaise = the end it is
//                                   at for someone SITTING on the sofa ('right' = local +X)
//   screen: 0.4,                    tvUnit: local x of the centre of the TV screen drawn on the wall
//   hob: 0.4, sink: -0.6,           kitchenRun / kitchenIsland: local x (metres from the centre of
//                                   the item, + = to the right when the front points up) of the hob
//                                   and of the sink as drawn in the plan
// }
// `variant` values used by the data (free-form hints: the furniture kit may ignore any of them):
//   armchair burgundy|teal · bar tisaneria|caffe · bench gym · boiserie lightBars · bookshelf props ·
//   coffeeTable round · console credenza|towels|aromi|packing|trolley|golfRack · diningTable high ·
//   kitchenIsland peninsula · kitchenRun wallUnits · lockerWall parcel|refrigerated|golfBags ·
//   mat rubber · outdoorChair wicker · outdoorTable low|stone · pendant linear|cluster ·
//   pergola fabric · plant tree · planterPot olive · pouf gymBall · puttingHole flag ·
//   treadmill / elliptical / bike technogym · tvUnit wall · vanity / wardrobe laundry ·
//   weights rack|kettlebells
// ────────────────────────────────────────────────────────────────────────────────────────────────

export const ROOM_TYPES = [
  // residential
  'ingresso', // entrance hall
  'soggiorno', // living room (may include dining)
  'cucina', // kitchen (separate or open: use 'soggiorno' + kitchen furniture for an open plan)
  'pranzo', // dining
  'camera', // bedroom
  'bagno', // bathroom
  'disimpegno', // corridor / hallway
  'ripostiglio', // storage / laundry
  'cabina', // walk-in wardrobe
  'terrace', // private curved terrace / loggia
  // shared spaces
  'lobby',
  'coworking',
  'palestra',
  'relax',
  'locker',
  'rooftop', // open-air roof terrace
  'putting', // putting green
  'pergola',
  'common', // generic common room
];

export const FURNITURE_KINDS = [
  // living
  'sofa', 'sofaL', 'armchair', 'pouf', 'coffeeTable', 'sideTable', 'tvUnit', 'console', 'bookshelf', 'rug', 'art',
  'floorLamp', 'tableLamp', 'pendant', 'plant', 'curtain', 'mirror', 'boiserie', 'marbleWall',
  // dining / kitchen
  'diningTable', 'chair', 'stool', 'kitchenRun', 'kitchenIsland', 'kitchenTall', 'fridge',
  // night
  'bed', 'bedSingle', 'nightstand', 'wardrobe', 'desk', 'dresser',
  // bath
  'bath', 'shower', 'wc', 'bidet', 'vanity', 'washer', 'towelRail',
  // terrace / rooftop
  'outdoorSofa', 'outdoorChair', 'outdoorTable', 'lounger', 'parasol', 'planterPot', 'lantern', 'pergola', 'outdoorRug',
  // shared
  'reception', 'lockerWall', 'treadmill', 'elliptical', 'bike', 'bench', 'weights', 'mat',
  'coworkDesk', 'meetingTable', 'officeChair', 'puttingHole', 'daybed', 'bar',
];

/** Room types under the open sky: no ceiling, no walls (parapet / planters only). */
export const OPEN_AIR_TYPES = ['terrace', 'rooftop', 'putting'];
/** True for a room (or room type) under the open sky. */
export const isOpenAir = (roomOrType) => OPEN_AIR_TYPES.includes(typeof roomOrType === 'string' ? roomOrType : roomOrType && roomOrType.type);

export const DOOR_KINDS = ['hinged', 'sliding', 'slider', 'opening'];
export const WINDOW_KINDS = ['glazing', 'window', 'fixed'];

/** Wall thicknesses used by the builder (polygons run on wall centre lines). */
export const WALL = { interior: 0.12, exterior: 0.32, glazingFrame: 0.06 };
export const DEFAULT_CEILING = 2.8;
export const EYE_HEIGHT = 1.6;

// ─────────────────────────────────────── geometry helpers ───────────────────────────────────────

/** Points of a circular arc, angles in degrees measured like headings (0 = −z, clockwise). */
export function arcPoints(cx, cz, r, a0, a1, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push([round(cx + Math.sin(a) * r), round(cz - Math.cos(a) * r)]);
  }
  return pts;
}

/**
 * Closed Catmull-Rom smoothing of a coarse control polygon → sampled curved outline.
 * `corners`: optional array of control-point indices to keep sharp.
 */
export function smoothPoly(ctrl, segments = 6, corners = []) {
  const n = ctrl.length;
  const out = [];
  const sharp = new Set(corners);
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n];
    const p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n];
    const p3 = ctrl[(i + 2) % n];
    if (sharp.has(i) && sharp.has((i + 1) % n)) {
      out.push([p1[0], p1[1]]);
      continue;
    }
    const a = sharp.has(i) ? p1 : p0;
    const b = sharp.has((i + 1) % n) ? p2 : p3;
    for (let s = 0; s < segments; s++) {
      const t = s / segments;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (k) =>
        0.5 * (2 * p1[k] + (-a[k] + p2[k]) * t + (2 * a[k] - 5 * p1[k] + 4 * p2[k] - b[k]) * t2 + (-a[k] + 3 * p1[k] - 3 * p2[k] + b[k]) * t3);
      out.push([round(f(0)), round(f(1))]);
    }
  }
  return out;
}

const round = (v) => Math.round(v * 1000) / 1000;

export function rectPoly([x, z, w, d]) {
  return [
    [x, z],
    [x + w, z],
    [x + w, z + d],
    [x, z + d],
  ];
}

/**
 * Open Catmull-Rom spline through EVERY control point (curved terrace edges traced from the plans).
 * Returns the sampled polyline, both end points included.
 */
export function smoothPath(ctrl, segments = 5) {
  const n = ctrl.length;
  if (n < 3 || segments < 2) return ctrl.map((p) => [p[0], p[1]]);
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(n - 1, i + 2)];
    for (let s = 0; s < segments; s++) {
      const t = s / segments;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (k) =>
        0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([round(f(0)), round(f(1))]);
    }
  }
  out.push([ctrl[n - 1][0], ctrl[n - 1][1]]);
  return out;
}

/** Offsets an open polyline sideways by `dist` metres (+ = to the right of the travel direction, z down). */
export function offsetPath(path, dist) {
  const n = path.length;
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    return [round(p[0] - (dz / l) * dist), round(p[1] + (dx / l) * dist)];
  });
}

/** Offsets an open polyline that lies on the boundary of `poly` towards the INSIDE of the polygon. */
export function insetPath(path, poly, dist) {
  const a = offsetPath(path, dist);
  const mid = a[Math.floor(a.length / 2)];
  return pointInPolygon(mid, poly) ? a : offsetPath(path, -dist);
}

/** Index of the vertex of `path` closest to point p. */
export function nearestIndex(path, p) {
  let best = Infinity;
  let idx = 0;
  for (let i = 0; i < path.length; i++) {
    const d = Math.hypot(path[i][0] - p[0], path[i][1] - p[1]);
    if (d < best) {
      best = d;
      idx = i;
    }
  }
  return idx;
}

/** Length of an open polyline. */
export function pathLength(path) {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return l;
}

/** Layout point → orientation of the PUBLISHED plan drawing (x right, z down the drawing). */
export function toPlan(space, [x, z]) {
  return (space.planRotation || 0) === 180 ? [-x, -z] : [x, z];
}
/** Layout heading (deg) → heading on the published plan drawing (0 = up the drawing). */
export function toPlanHeading(space, deg) {
  return (((deg + (space.planRotation || 0)) % 360) + 360) % 360;
}

/** Polygon of a room (resolves `rect`). */
export function roomPolygon(room) {
  if (room.poly) return room.poly;
  if (room.rect) return rectPoly(room.rect);
  return [];
}

/** Signed area (positive = clockwise on the plan drawing, where z points down). */
export function polygonArea(poly) {
  let a = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % n];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function polygonCentroid(poly) {
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % n];
    const f = x1 * z2 - x2 * z1;
    a += f;
    cx += (x1 + x2) * f;
    cz += (z1 + z2) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const s = poly.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
    return [s[0] / (poly.length || 1), s[1] / (poly.length || 1)];
  }
  return [cx / (3 * a), cz / (3 * a)];
}

export function pointInPolygon([px, pz], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSegment([px, pz], [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Distance from a point to the boundary of a polygon + index of the closest edge. */
export function distToBoundary(p, poly) {
  let best = Infinity;
  let edge = -1;
  for (let i = 0, n = poly.length; i < n; i++) {
    const d = distToSegment(p, poly[i], poly[(i + 1) % n]);
    if (d < best) {
      best = d;
      edge = i;
    }
  }
  return { distance: best, edge };
}

export function polygonBounds(poly) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ, width: maxX - minX, depth: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

/** Bounds of a whole space (all rooms, terraces / open-air rooms included unless interiorOnly). */
export function spaceBounds(space, { interiorOnly = false } = {}) {
  const pts = [];
  for (const r of space.rooms || []) {
    if (interiorOnly && isOpenAir(r)) continue;
    pts.push(...roomPolygon(r));
  }
  return polygonBounds(pts);
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a);
  const d2 = o(c, d, b);
  const d3 = o(a, b, c);
  const d4 = o(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

export function isSimplePolygon(poly) {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return false;
    }
  }
  return true;
}

// ───────────────────────────────────────── normalisation ────────────────────────────────────────

/**
 * Returns a deep-ish copy with defaults filled in: rect → poly, repeated closing vertex stripped,
 * height, doors/windows/furniture arrays, hotspot/stand defaults (centroid), door width/kind.
 * Builders should always consume normalised spaces (getSpace() does it for you).
 */
export function normalizeSpace(space) {
  const ceiling = space.ceiling || DEFAULT_CEILING;
  const rooms = (space.rooms || []).map((r) => {
    let poly = roomPolygon(r).map((p) => [p[0], p[1]]);
    if (poly.length > 3) {
      const f = poly[0];
      const l = poly[poly.length - 1];
      if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) poly = poly.slice(0, -1);
    }
    const c = poly.length ? polygonCentroid(poly) : [0, 0];
    const centre = poly.length && pointInPolygon(c, poly) ? c : poly[0] || [0, 0];
    return {
      floor: r.type === 'putting' ? 'grass' : isOpenAir(r) ? 'paving' : r.type === 'bagno' ? 'stone' : 'parquet',
      ...r,
      poly,
      height: r.height || ceiling,
      doors: (r.doors || []).map((d) => ({ width: 0.9, kind: 'hinged', ...d })),
      windows: (r.windows || []).map((w) => ({ kind: 'glazing', ...w })),
      furniture: (r.furniture || []).map((f) => ({ rot: 0, ...f })),
      planters: r.planters || [],
      hotspot: r.hotspot || centre,
      stand: { heading: 0, ...(r.stand || {}), at: (r.stand && r.stand.at) || centre },
      area: Math.abs(polygonArea(poly)), // derived, for internal use only: never shown as a fact
    };
  });
  return { ceiling, voids: [], ...space, rooms, _normalized: true };
}

/** Undirected door graph of a space: Map<roomId, [{ to, door, from }]> (each door listed on both sides). */
export function doorGraph(space) {
  const g = new Map();
  for (const r of space.rooms || []) g.set(r.id, []);
  for (const r of space.rooms || []) {
    for (const d of r.doors || []) {
      if (!g.has(d.to)) continue;
      g.get(r.id).push({ to: d.to, from: r.id, door: d });
      g.get(d.to).push({ to: r.id, from: d.to, door: d });
    }
  }
  return g;
}

/** Shortest room-to-room path (array of room ids) or null. */
export function findPath(space, fromId, toId) {
  const g = doorGraph(space);
  if (!g.has(fromId) || !g.has(toId)) return null;
  const prev = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === toId) break;
    for (const e of g.get(cur)) {
      if (!prev.has(e.to)) {
        prev.set(e.to, cur);
        queue.push(e.to);
      }
    }
  }
  if (!prev.has(toId)) return null;
  const path = [];
  for (let c = toId; c != null; c = prev.get(c)) path.unshift(c);
  return path;
}

/** Kinds that lie flat on the floor / hang on walls or ceilings: no footprint collision checks. */
export const FLAT_KINDS = ['rug', 'outdoorRug', 'pendant', 'art', 'curtain', 'mirror', 'boiserie', 'marbleWall', 'mat', 'puttingHole', 'parasol', 'pergola'];

/** The 4 corners [x, z] of a furniture footprint (rot per the conventions: front towards −z at rot 0). */
export function furnitureCorners(f) {
  const a = ((f.rot || 0) * Math.PI) / 180;
  const ux = Math.cos(a); // local +X (width)
  const uz = Math.sin(a);
  const vx = -Math.sin(a); // local +Z (depth, towards the back)
  const vz = Math.cos(a);
  const hw = (f.w || 0) / 2;
  const hd = (f.d || 0) / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, lz]) => [round(f.x + ux * lx + vx * lz), round(f.z + uz * lx + vz * lz)]);
}

// ─────────────────────────────────────────── validation ─────────────────────────────────────────

const isPt = (p) => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);

/**
 * validate(space) → { ok, errors: string[], warnings: string[] }
 * Errors (must fix): missing/duplicate ids, unknown types/kinds, open or degenerate or
 * self-intersecting polygons, doors that point to unknown rooms or do not sit on the boundary of
 * both rooms, windows off the boundary, missing/invalid entrance, rooms unreachable from the
 * entrance, hotspot/stand outside their room.
 * Warnings: furniture outside its room, overlapping rooms, tiny rooms, missing furniture, etc.
 */
export function validate(rawSpace, { tolerance = 0.15 } = {}) {
  const errors = [];
  const warnings = [];
  const E = (m) => errors.push(m);
  const W = (m) => warnings.push(m);
  const sid = rawSpace && rawSpace.id ? rawSpace.id : '(senza id)';

  if (!rawSpace || typeof rawSpace !== 'object') return { ok: false, errors: ['space non valido'], warnings };
  if (!rawSpace.id) E('space senza id');
  if (!['unit', 'shared'].includes(rawSpace.kind)) E(`${sid}: kind deve essere 'unit' o 'shared'`);
  if (!rawSpace.name) E(`${sid}: name mancante`);
  if (!Array.isArray(rawSpace.rooms) || rawSpace.rooms.length === 0) {
    E(`${sid}: nessuna stanza`);
    return { ok: false, errors, warnings };
  }

  // raw polygon checks (before normalisation hides problems)
  for (const r of rawSpace.rooms) {
    const rid = `${sid}/${r.id || '?'}`;
    if (!r.poly && !r.rect) E(`${rid}: né poly né rect`);
    if (r.rect && !(Array.isArray(r.rect) && r.rect.length === 4 && r.rect.every(Number.isFinite) && r.rect[2] > 0 && r.rect[3] > 0))
      E(`${rid}: rect non valido (atteso [x, z, w, d] con w, d > 0)`);
    if (r.poly) {
      if (!Array.isArray(r.poly) || r.poly.length < 3) E(`${rid}: poly con meno di 3 vertici`);
      else if (!r.poly.every(isPt)) E(`${rid}: poly contiene vertici non numerici`);
      else {
        const f = r.poly[0];
        const l = r.poly[r.poly.length - 1];
        if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) W(`${rid}: il primo vertice è ripetuto in coda (la chiusura è implicita)`);
      }
    }
  }
  if (errors.length) return { ok: false, errors, warnings };

  const space = normalizeSpace(rawSpace);
  const byId = new Map();
  for (const r of space.rooms) {
    const rid = `${sid}/${r.id || '?'}`;
    if (!r.id) E(`${rid}: id mancante`);
    else if (byId.has(r.id)) E(`${rid}: id duplicato`);
    else byId.set(r.id, r);
    if (!r.name) E(`${rid}: name (italiano) mancante`);
    if (!ROOM_TYPES.includes(r.type)) E(`${rid}: type "${r.type}" sconosciuto`);
    if (!(r.height > 2 && r.height < 12)) E(`${rid}: height ${r.height} fuori range`);

    const poly = r.poly;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4) E(`${rid}: vertici consecutivi coincidenti (#${i})`);
    }
    if (r.area < 0.2) E(`${rid}: poligono degenere (area ≈ 0)`);
    else if (r.area < 1.2 && r.type !== 'ripostiglio') W(`${rid}: stanza molto piccola (${r.area.toFixed(2)} m² calcolati)`);
    if (!isSimplePolygon(poly)) E(`${rid}: poligono auto-intersecante`);

    if (!isPt(r.hotspot) || !pointInPolygon(r.hotspot, poly)) E(`${rid}: hotspot fuori dalla stanza`);
    if (!isPt(r.stand.at) || !pointInPolygon(r.stand.at, poly)) E(`${rid}: stand.at fuori dalla stanza`);
    else if (distToBoundary(r.stand.at, poly).distance < 0.35) W(`${rid}: stand.at a meno di 35 cm da una parete`);
    if (!Number.isFinite(r.stand.heading)) E(`${rid}: stand.heading non numerico`);

    for (const [i, w] of r.windows.entries()) {
      if (!isPt(w.a) || !isPt(w.b)) {
        E(`${rid}: window #${i} senza estremi a/b`);
        continue;
      }
      if (!WINDOW_KINDS.includes(w.kind)) E(`${rid}: window #${i} kind "${w.kind}" sconosciuto`);
      const wm = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
      if (distToBoundary(w.a, poly).distance > tolerance || distToBoundary(w.b, poly).distance > tolerance || distToBoundary(wm, poly).distance > tolerance)
        E(`${rid}: window #${i} non giace sul perimetro della stanza`);
      if (w.to && !rawSpace.rooms.some((x) => x.id === w.to) && !(rawSpace.voids || []).some((x) => x.id === w.to))
        E(`${rid}: window #${i} → "${w.to}" inesistente`);
    }

    for (const [i, f] of r.furniture.entries()) {
      if (!FURNITURE_KINDS.includes(f.kind)) W(`${rid}: furniture #${i} kind "${f.kind}" non nel kit`);
      if (![f.x, f.z].every(Number.isFinite)) E(`${rid}: furniture #${i} (${f.kind}) senza x/z`);
      else if (!pointInPolygon([f.x, f.z], poly) && distToBoundary([f.x, f.z], poly).distance > 0.3)
        W(`${rid}: furniture #${i} (${f.kind}) fuori dalla stanza`);
      if (f.w != null && !(f.w > 0)) E(`${rid}: furniture #${i} w non valido`);
      if (f.d != null && !(f.d > 0)) E(`${rid}: furniture #${i} d non valido`);
      if (!Number.isFinite(f.rot)) E(`${rid}: furniture #${i} (${f.kind}) rot non numerico`);
      else if (f.w > 0 && f.d > 0 && !FLAT_KINDS.includes(f.kind)) {
        // corners may cross an open-plan passage (door `full: true`) into the room next door
        const open = space.rooms.filter((q) => q !== r && (r.doors.some((d) => d.full && d.to === q.id) || q.doors.some((d) => d.full && d.to === r.id)));
        const out = furnitureCorners(f).filter((c) => !pointInPolygon(c, poly) && distToBoundary(c, poly).distance > 0.12 && !open.some((q) => pointInPolygon(c, q.poly)));
        if (out.length) W(`${rid}: furniture #${i} (${f.kind}) sporge dalla stanza di oltre 12 cm`);
      }
    }
    for (const [i, vp] of (r.viewpoints || []).entries()) {
      if (!vp.id || !vp.name) E(`${rid}: viewpoint #${i} senza id/name`);
      if (!isPt(vp.at) || !pointInPolygon(vp.at, poly)) E(`${rid}: viewpoint #${i} fuori dalla stanza`);
      if (!Number.isFinite(vp.heading)) E(`${rid}: viewpoint #${i} heading non numerico`);
    }
    if (isOpenAir(r)) {
      for (const [i, p] of r.planters.entries()) {
        if (!Array.isArray(p.poly) || p.poly.length < 3 || !p.poly.every(isPt)) E(`${rid}: planter #${i} poly non valido`);
        else {
          if (!isSimplePolygon(p.poly)) W(`${rid}: planter #${i} auto-intersecante`);
          const out = p.poly.filter((q) => !pointInPolygon(q, poly) && distToBoundary(q, poly).distance > 0.05);
          const c = polygonCentroid(p.poly);
          if (out.length > p.poly.length / 2 || (!pointInPolygon(c, poly) && distToBoundary(c, poly).distance > 0.6)) W(`${rid}: planter #${i} fuori dalla terrazza`);
        }
      }
      if (r.type === 'terrace' && r.planters.length === 0) W(`${rid}: terrazza senza fioriere`);
      if (r.railing && !(Array.isArray(r.railing) && r.railing.length >= 2 && r.railing.every(isPt))) E(`${rid}: railing non valido`);
      for (const [i, q] of (r.railing || []).entries())
        if (isPt(q) && !pointInPolygon(q, poly) && distToBoundary(q, poly).distance > 0.05) W(`${rid}: railing #${i} fuori dalla terrazza`);
      if (r.finPosts && !(Array.isArray(r.finPosts) && r.finPosts.every(isPt))) E(`${rid}: finPosts non valido`);
      for (const [i, q] of (r.finPosts || []).entries())
        if (isPt(q) && distToBoundary(q, poly).distance > 0.25) W(`${rid}: finPost #${i} lontano dal bordo della terrazza`);
    }
    if (r.type !== 'terrace' && r.furniture.length === 0 && !['disimpegno', 'ingresso'].includes(r.type)) W(`${rid}: nessun arredo`);
  }

  // doors: target exists, opening sits on the boundary of both rooms
  for (const r of space.rooms) {
    const rid = `${sid}/${r.id}`;
    for (const [i, d] of r.doors.entries()) {
      if (!DOOR_KINDS.includes(d.kind)) E(`${rid}: door #${i} kind "${d.kind}" sconosciuto`);
      if (!isPt(d.at)) {
        E(`${rid}: door #${i} senza at`);
        continue;
      }
      if (!(d.width > 0.5 && d.width < 8)) E(`${rid}: door #${i} width ${d.width} fuori range`);
      const target = byId.get(d.to);
      if (!target) {
        E(`${rid}: door #${i} → stanza "${d.to}" inesistente`);
        continue;
      }
      if (target === r) E(`${rid}: door #${i} punta alla stanza stessa`);
      const d1 = distToBoundary(d.at, r.poly).distance;
      const d2 = distToBoundary(d.at, target.poly).distance;
      if (d1 > tolerance) E(`${rid}: door #${i} → ${d.to} non è sul perimetro di ${r.id} (dist ${d1.toFixed(2)} m)`);
      if (d2 > tolerance + WALL.exterior) E(`${rid}: door #${i} → ${d.to} non è sul perimetro di ${d.to} (dist ${d2.toFixed(2)} m)`);
      if (isOpenAir(target) !== isOpenAir(r) && d.kind === 'hinged') W(`${rid}: door #${i} verso terrazza: usare kind 'slider'`);
    }
  }

  // entrance + reachability
  const ent = space.entrance;
  if (!ent || !byId.has(ent.room)) E(`${sid}: entrance.room mancante o inesistente`);
  else {
    if (!isPt(ent.at)) E(`${sid}: entrance.at mancante`);
    else if (distToBoundary(ent.at, byId.get(ent.room).poly).distance > tolerance) E(`${sid}: entrance.at non è sul perimetro di ${ent.room}`);
    const g = doorGraph(space);
    const seen = new Set([ent.room]);
    const queue = [ent.room];
    while (queue.length) {
      for (const e of g.get(queue.shift())) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
      }
    }
    for (const r of space.rooms) if (r.id && !seen.has(r.id)) E(`${sid}/${r.id}: non raggiungibile dall'ingresso`);
  }

  // overlaps (centroid of one room inside another)
  for (const a of space.rooms) {
    for (const b of space.rooms) {
      if (a === b) continue;
      const c = polygonCentroid(a.poly);
      if (pointInPolygon(c, a.poly) && pointInPolygon(c, b.poly)) W(`${sid}: ${a.id} si sovrappone a ${b.id}`);
    }
  }

  for (const v of space.voids || []) {
    if (!Array.isArray(v.poly) || v.poly.length < 3 || !v.poly.every(isPt)) E(`${sid}: void "${v.id}" poly non valido`);
    if (v.label && !isPt(v.label)) E(`${sid}: void "${v.id}" label non valido`);
  }
  if (space.shell) {
    if (!Array.isArray(space.shell) || space.shell.length < 3 || !space.shell.every(isPt)) E(`${sid}: shell non valido`);
    else {
      if (!isSimplePolygon(space.shell)) E(`${sid}: shell auto-intersecante`);
      for (const r of space.rooms) {
        if (isOpenAir(r)) continue;
        const c = polygonCentroid(r.poly);
        if (pointInPolygon(c, r.poly) && !pointInPolygon(c, space.shell)) W(`${sid}/${r.id}: fuori dallo shell`);
      }
    }
  }
  if (space.planRotation != null && ![0, 180].includes(space.planRotation)) E(`${sid}: planRotation deve essere 0 o 180`);
  if (space.kind === 'unit' && !space.sample) {
    if (!['bilocale', 'trilocale'].includes(space.typology)) E(`${sid}: typology mancante`);
    if (!space.rooms.some((r) => r.type === 'terrace')) E(`${sid}: ogni residenza ha almeno una terrazza`);
    // `staging` is optional by design: the indicative placement defaults live in exterior/building.js
    if (!space.shell) W(`${sid}: shell (filo esterno dei muri) mancante`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/** Validates every unit and shared space. → { ok, results: { [id]: {ok, errors, warnings} } } */
export function validateAll() {
  const results = {};
  let ok = true;
  const ids = new Set();
  for (const s of [...UNITS, ...SHARED]) {
    const res = validate(s);
    if (ids.has(s.id)) {
      res.errors.push(`${s.id}: id di space duplicato`);
      res.ok = false;
    }
    ids.add(s.id);
    results[s.id] = res;
    if (!res.ok) ok = false;
  }
  return { ok, results };
}

// ───────────────────────────────────────────── DATA ─────────────────────────────────────────────

// Foundation sample unit (NOT one of the 7 real units): kept for tests, reachable with getUnit('DEMO').
const DEMO_UNIT = {
  id: 'DEMO',
  kind: 'unit',
  sample: true,
  name: 'Unità di esempio',
  typology: 'bilocale',
  planRef: null,
  staging: { trunk: 'A', floor: 6, bearing: 180 },
  ceiling: 2.8,
  entrance: { room: 'ingresso', at: [1.0, 0], width: 1.0, heading: 180 },
  rooms: [
    {
      id: 'ingresso',
      name: 'Ingresso',
      type: 'ingresso',
      rect: [0, 0, 2.0, 2.4],
      doors: [
        { to: 'soggiorno', at: [1.0, 2.4], width: 1.4, kind: 'opening' },
        { to: 'bagno', at: [2.0, 1.2], width: 0.8, kind: 'sliding' },
      ],
      furniture: [{ kind: 'console', x: 0.25, z: 1.2, rot: 90, w: 1.2, d: 0.35 }],
      hotspot: [1.0, 1.2],
      stand: { at: [1.0, 1.0], heading: 180 },
    },
    {
      id: 'bagno',
      name: 'Bagno',
      type: 'bagno',
      rect: [2.0, 0, 2.6, 2.4],
      furniture: [
        { kind: 'vanity', x: 3.3, z: 0.3, rot: 180, w: 1.2, d: 0.5 },
        { kind: 'wc', x: 4.3, z: 0.9, rot: 270, w: 0.4, d: 0.6 },
        { kind: 'shower', x: 4.05, z: 1.9, rot: 0, w: 1.1, d: 0.9 },
      ],
      hotspot: [3.3, 1.2],
      stand: { at: [2.9, 1.3], heading: 60 },
    },
    {
      id: 'soggiorno',
      name: 'Soggiorno',
      subtitle: 'Zona giorno con cucina a vista',
      type: 'soggiorno',
      poly: [
        [0, 2.4],
        [4.6, 2.4],
        [4.6, 7.4],
        [0, 7.4],
      ],
      doors: [
        { to: 'camera', at: [4.6, 5.2], width: 0.9, kind: 'hinged' },
        { to: 'terrazza', at: [1.6, 7.4], width: 1.6, kind: 'slider' },
      ],
      windows: [{ a: [0.3, 7.4], b: [4.3, 7.4], kind: 'glazing', curtain: true, to: 'terrazza' }],
      furniture: [
        { kind: 'kitchenRun', x: 3.2, z: 2.75, rot: 180, w: 2.6, d: 0.65 },
        { kind: 'diningTable', x: 1.4, z: 3.9, rot: 90, w: 1.8, d: 0.9 },
        { kind: 'sofa', x: 0.55, z: 6.0, rot: 90, w: 2.4, d: 0.95 },
        { kind: 'coffeeTable', x: 1.9, z: 6.0, rot: 90, w: 1.1, d: 0.6 },
        { kind: 'rug', x: 1.7, z: 6.0, rot: 90, w: 2.6, d: 2.2 },
        { kind: 'armchair', x: 3.4, z: 6.5, rot: 300, w: 0.8, d: 0.85, variant: 'burgundy' },
      ],
      hotspot: [2.3, 5.2],
      stand: { at: [2.6, 4.6], heading: 200 },
    },
    {
      id: 'camera',
      name: 'Camera',
      type: 'camera',
      rect: [4.6, 2.4, 3.6, 5.0],
      doors: [{ to: 'terrazza', at: [6.4, 7.4], width: 1.4, kind: 'slider' }],
      windows: [{ a: [4.9, 7.4], b: [7.9, 7.4], kind: 'glazing', curtain: true, to: 'terrazza' }],
      furniture: [
        { kind: 'bed', x: 7.1, z: 5.0, rot: 270, w: 1.6, d: 2.0 },
        { kind: 'nightstand', x: 7.95, z: 3.95, rot: 270, w: 0.45, d: 0.4 },
        { kind: 'nightstand', x: 7.95, z: 6.05, rot: 270, w: 0.45, d: 0.4 },
        { kind: 'wardrobe', x: 6.4, z: 2.72, rot: 180, w: 2.6, d: 0.6 },
      ],
      hotspot: [6.0, 5.2],
      stand: { at: [5.5, 4.8], heading: 150 },
    },
    {
      id: 'terrazza',
      name: 'Terrazza',
      subtitle: 'Loggia curva con fioriere',
      type: 'terrace',
      // straight edge on the façade (z = 7.4) + a curved outer edge
      poly: [[8.2, 7.4], ...arcPoints(4.1, 4.4, 5.08, 126.2, 233.8, 14).slice(1, -1), [0, 7.4]],
      height: 2.9,
      covered: true,
      fins: true,
      planters: [
        { poly: [[0.3, 7.55], [1.2, 7.55], [2.0, 8.6], [1.5, 8.75]], height: 0.55, plants: 'mixed' },
        { poly: [[7.9, 7.55], [7.0, 7.55], [6.2, 8.6], [6.7, 8.75]], height: 0.55, plants: 'cascade' },
      ],
      furniture: [
        { kind: 'outdoorChair', x: 3.2, z: 8.4, rot: 110, w: 0.8, d: 0.8 },
        { kind: 'outdoorChair', x: 5.0, z: 8.4, rot: 250, w: 0.8, d: 0.8 },
        { kind: 'outdoorTable', x: 4.1, z: 8.6, rot: 0, w: 0.8, d: 0.8 },
      ],
      hotspot: [4.1, 8.6],
      stand: { at: [4.1, 8.2], heading: 180 },
    },
  ],
  voids: [],
};

// ──────────────────────────────────────────── tracing ───────────────────────────────────────────
// The 7 real plans are traced in the PIXEL coordinates of the dossier plan images (1094 × 1092 px;
// x to the right, y down), which is what can be read off the drawings, and converted to metres here.
// Scale per plan = its double bed (drawn 2.0 × 1.6 m). `rotate: 180` turns the plan so that its main
// terrace looks towards +z. Everything a tracer returns is already in layout metres / degrees.

/** Keeps the part of `poly` on the same side of the line a→b as `keep` (Sutherland–Hodgman). */
function clipPolygon(poly, a, b, keep) {
  const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const sk = Math.sign(side(keep)) || 1;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p) * sk;
    const sq = side(q) * sk;
    if (sp >= 0) out.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      out.push([round(p[0] + (q[0] - p[0]) * t), round(p[1] + (q[1] - p[1]) * t)]);
    }
  }
  return out;
}

/** Drops consecutive (near-)duplicate vertices. */
function dedupe(poly, eps = 0.004) {
  const out = [];
  for (const p of poly) {
    const l = out[out.length - 1];
    if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > eps) out.push(p);
  }
  if (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) out.pop();
  return out;
}

/**
 * Welds T-junctions: every vertex of a room that lies on an edge of another room becomes a vertex
 * of that room too, so that shared stretches of wall are edge-for-edge identical.
 */
function weldRooms(rooms, tol = 0.002) {
  const all = rooms.map((r) => r.poly);
  rooms.forEach((r, ri) => {
    const poly = all[ri];
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      out.push(a);
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-9) continue;
      const hits = [];
      all.forEach((q, qi) => {
        if (qi === ri) return;
        for (const p of q) {
          const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2;
          if (t <= 0 || t >= 1) continue;
          if (Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t)) > tol) continue;
          if (Math.hypot(p[0] - a[0], p[1] - a[1]) <= tol || Math.hypot(p[0] - b[0], p[1] - b[1]) <= tol) continue;
          hits.push([t, p]);
        }
      });
      hits.sort((x, y) => x[0] - y[0]);
      let last = a;
      for (const [, p] of hits) {
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > tol) {
          out.push([p[0], p[1]]);
          last = p;
        }
      }
    }
    r.poly = out;
  });
  return rooms;
}

/**
 * tracer(plan, pxPerM, origin, rotate) → helpers that turn plan pixels into layout data.
 *  P(x, y) → [x, z] m            pts([[x,y],…]) → [[x,z],…]            m(px) → metres
 *  H(deg) → layout heading of a direction read on the plan (0 = up the drawing, clockwise)
 *  box(kind, [x0,y0,x1,y1], rot, extra)   furniture from its bounding box as drawn (rot = plan
 *                                         heading of its front, multiple of 90); extra.hobPx /
 *                                         sinkPx / tvPx = plan pixel of hob / sink / TV centre
 *  put(kind, [cx,cy], rot, w, d, extra)   furniture from its centre (px) + size in metres, any angle
 *  chairs([[cx,cy,rot],…], extra)         dining chairs (0.44 × 0.46 m)
 *  door(to, [x,y], widthPx, kind, extra)  win([ax,ay], [bx,by], extra)
 *  room({ poly, hatch, hotspot, stand, viewpoints, … })   pixel polygon / points → Room (hatch =
 *                                         pixel polygons of the hatched parts → hatchZones)
 *  terrace({ outer, inner, planters, fins, … })    curved terrace → Room (type 'terrace')
 *  unit({ …, entrance:{room, at:[px], widthPx, heading, hinge, marker:[px]}, shell:[px], voids:[{poly:[px], label:[px]}], rooms })
 */
function tracer(plan, pxPerM, origin, rotate = 0) {
  const sgn = rotate === 180 ? -1 : 1;
  const P = (x, y) => [round((sgn * (x - origin[0])) / pxPerM), round((sgn * (y - origin[1])) / pxPerM)];
  const pts = (list) => list.map((p) => P(p[0], p[1]));
  const m = (px) => Math.round((px / pxPerM) * 100) / 100;
  const H = (deg) => (((deg + rotate) % 360) + 360) % 360;
  const localX = (cx, cy, rot, px) => {
    // signed distance (m) of plan pixel `px` from the centre along the item's local +X axis
    const a = ((rot + 90) * Math.PI) / 180;
    return m((px[0] - cx) * Math.sin(a) - (px[1] - cy) * Math.cos(a));
  };

  const box = (kind, [x0, y0, x1, y1], rot = 0, { hobPx, sinkPx, tvPx, ...extra } = {}) => {
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const c = P(cx, cy);
    const bw = Math.abs(x1 - x0);
    const bh = Math.abs(y1 - y0);
    const along = rot % 180 === 0;
    const f = { kind, x: c[0], z: c[1], rot: H(rot), w: m(along ? bw : bh), d: m(along ? bh : bw) };
    if (hobPx) f.hob = localX(cx, cy, rot, hobPx);
    if (sinkPx) f.sink = localX(cx, cy, rot, sinkPx);
    if (tvPx) f.screen = localX(cx, cy, rot, tvPx);
    return { ...f, ...extra };
  };
  const put = (kind, [cx, cy], rot, w, d, extra = {}) => {
    const c = P(cx, cy);
    return { kind, x: c[0], z: c[1], rot: H(rot), w, d, ...extra };
  };
  const chairs = (list, extra = {}) => list.map(([cx, cy, rot]) => put('chair', [cx, cy], rot, 0.44, 0.46, extra));
  const door = (to, [x, y], widthPx, kind = 'hinged', extra = {}) => ({ to, at: P(x, y), width: m(widthPx), kind, ...extra });
  const win = (a, b, extra = {}) => ({ a: P(a[0], a[1]), b: P(b[0], b[1]), kind: 'glazing', ...extra });
  const standOf = (s) => (s ? { at: P(s.at[0], s.at[1]), heading: H(s.heading || 0), ...(s.fixed ? { fixed: true } : {}), ...(Number.isFinite(s.pitch) ? { pitch: s.pitch } : {}) } : undefined);
  const views = (list) => (list || []).map((v) => ({ id: v.id, name: v.name, at: P(v.at[0], v.at[1]), heading: H(v.heading || 0) }));

  const room = ({ poly, hatch, hotspot, stand, viewpoints, ...rest }) => {
    const r = { ...rest, poly: pts(poly) };
    if (hatch) r.hatchZones = hatch.map((z) => pts(z));
    if (hotspot) r.hotspot = P(hotspot[0], hotspot[1]);
    if (stand) r.stand = standOf(stand);
    if (viewpoints) r.viewpoints = views(viewpoints);
    return r;
  };

  /**
   * Curved terrace. `outer` = control points (px) of the slab edge, from the point where it leaves
   * the building to the point where it comes back (the fins sit on it); `inner` = the straight
   * way back along the wall centre lines. Planters: { side: [a, b], keep } = everything on the
   * `keep` side of the line a→b (planters filling an end of the terrace), { clips: [[a, b, keep], …] }
   * = the same with several cutting lines, or { inner: [...] } = the lens between the parapet and
   * an inner arc (control points, px).
   */
  const terrace = ({ outer, inner = [], seg = 4, planters = [], fins = [], hotspot, stand, viewpoints, ...rest }) => {
    const edge = smoothPath(pts(outer), seg);
    const back = pts(inner);
    const poly = dedupe([...edge, ...back]);
    const railing = insetPath(edge, poly, 0.12);
    const bed = insetPath(edge, poly, 0.24); // inner face of the parapet upstand: planters start here
    const bedRegion = [...bed, ...back];
    const r = {
      type: 'terrace',
      floor: 'paving',
      height: 2.9,
      covered: true,
      fins: true,
      ...rest,
      poly,
      railing,
      finPosts: pts(fins),
      planters: planters.map(({ side, keep, clips, inner: arc, smooth = true, ...p }) => {
        let pp;
        if (side || clips) {
          pp = bedRegion;
          for (const [a, b, k] of clips || [[side[0], side[1], keep]]) pp = clipPolygon(pp, P(a[0], a[1]), P(b[0], b[1]), P(k[0], k[1]));
        } else {
          const i0 = nearestIndex(bed, P(arc[0][0], arc[0][1]));
          const i1 = nearestIndex(bed, P(arc[arc.length - 1][0], arc[arc.length - 1][1]));
          const mid = pts(arc.slice(1, -1));
          const path = smooth ? smoothPath([bed[i0], ...mid, bed[i1]], 4) : [bed[i0], ...mid, bed[i1]];
          const way = i1 >= i0 ? bed.slice(i0, i1 + 1).reverse() : bed.slice(i1, i0 + 1);
          pp = [...path, ...way.slice(1, -1)];
        }
        return { height: 0.5, plants: 'mixed', ...p, poly: dedupe(pp) };
      }),
    };
    if (hotspot) r.hotspot = P(hotspot[0], hotspot[1]);
    if (stand) r.stand = standOf(stand);
    if (viewpoints) r.viewpoints = views(viewpoints);
    return r;
  };

  const unit = ({ entrance, shell, voids = [], rooms, ...rest }) => ({
    kind: 'unit',
    planRef: plan,
    planRotation: rotate,
    trace: { plan, pxPerM, origin: [origin[0], origin[1]], rotate },
    ceiling: DEFAULT_CEILING,
    ...rest,
    entrance: {
      room: entrance.room,
      at: P(entrance.at[0], entrance.at[1]),
      width: m(entrance.widthPx),
      heading: H(entrance.heading),
      ...(entrance.hinge ? { hinge: entrance.hinge } : {}),
      ...(entrance.marker ? { marker: P(entrance.marker[0], entrance.marker[1]) } : {}),
    },
    rooms: weldRooms(rooms),
    shell: shell ? pts(shell) : undefined,
    voids: voids.map(({ poly, label, ...v }) => ({ ...v, poly: pts(poly), label: label ? P(label[0], label[1]) : undefined })),
  });

  return { P, pts, m, H, box, put, chairs, door, win, room, terrace, unit };
}

// ───────────────────────────────── A26 · Trilocale 1 · plan-005 ─────────────────────────────────
// Day zone (living + kitchen niche) and night zone (two bedrooms, two baths, walk-in wardrobe) side by
// side, each with its own curved terrace. Entrance straight into the living room. The published plan
// has the terraces at the top: the layout is turned by 180° (planRotation).
const A26 = (() => {
  const t = tracer('plan-005', 48, [902, 790], 180);
  return t.unit({
    id: 'A26',
    name: 'Trilocale 1',
    typology: 'trilocale',
    entrance: { room: 'soggiorno', at: [396, 790], widthPx: 48, heading: 0, hinge: 'left', marker: [396, 825] },
    shell: [[168, 557], [532, 557], [532, 406], [919, 406], [919, 605], [866, 605], [866, 706], [461, 706], [461, 796], [333, 796], [333, 804], [168, 804]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[866, 605], [1000, 605], [1000, 706], [866, 706]], label: [945, 661] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con pranzo, aperta sulla terrazza',
        type: 'soggiorno',
        poly: [[179, 568], [446, 568], [446, 790], [179, 790]],
        doors: [
          t.door('cucina', [446, 632], 112, 'opening', { full: true }),
          t.door('terrazza-1', [333, 568], 71, 'slider'),
        ],
        windows: [t.win([230, 568], [437, 568], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('tvUnit', [187, 578, 203, 782], 90, { tvPx: [196, 702] }),
          t.box('sofa', [308, 690, 356, 780], 270),
          t.box('armchair', [242, 640, 290, 682], 180, { variant: 'burgundy' }),
          t.box('diningTable', [350, 610, 428, 642], 0, { seats: 6 }),
          ...t.chairs([[366, 602, 180], [389, 602, 180], [412, 602, 180], [366, 650, 0], [389, 650, 0], [412, 650, 0]]),
          t.put('marbleWall', [188, 680], 90, 3.2, 0.04, { extra: true }),
          t.put('rug', [268, 736], 0, 2.3, 1.8, { extra: true }),
          t.put('coffeeTable', [262, 736], 90, 1.0, 0.55, { extra: true }),
          t.put('pendant', [389, 626], 0, 1.2, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [222, 602], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [228, 762], 0, 0.55, 0.55, { extra: true }),
          t.put('art', [300, 781], 0, 1.2, 0.04, { extra: true }),
        ],
        hotspot: [322, 664],
        stand: { at: [392, 720], heading: 300 },
      }),
      t.room({
        id: 'cucina',
        name: 'Cucina',
        subtitle: 'Cucina a vista nella nicchia accanto al soggiorno',
        type: 'cucina',
        hatched: true,
        poly: [[446, 568], [574, 568], [574, 694], [446, 694]],
        doors: [t.door('disimpegno', [574, 660], 44, 'hinged', { hinge: 'right', swing: 'out' })],
        furniture: [
          t.box('kitchenRun', [450, 576, 545, 602], 180, { sinkPx: [470, 589] }),
          t.box('kitchenRun', [545, 576, 571, 631], 270, { hobPx: [558, 613] }),
        ],
        hotspot: [505, 640],
        stand: { at: [500, 655], heading: 20 },
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale con cabina armadio e bagno privato',
        type: 'camera',
        poly: [[657, 416], [794, 416], [794, 600], [726, 600], [726, 630], [657, 630]],
        doors: [
          t.door('terrazza-2', [725, 416], 72, 'slider'),
          t.door('bagno', [794, 451], 38, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('cabina', [794, 578], 36, 'opening'),
        ],
        windows: [t.win([660, 416], [790, 416], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('bed', [660, 475, 756, 552], 90, { w: 1.6, d: 2.0 }),
          t.box('nightstand', [661, 457, 677, 473], 90),
          t.box('nightstand', [661, 554, 677, 570], 90),
          t.put('rug', [722, 513], 90, 2.2, 1.5, { extra: true }),
          t.put('art', [661, 513], 90, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [668, 465], 0, 0.22, 0.22, { extra: true }),
          t.put('tableLamp', [668, 562], 0, 0.22, 0.22, { extra: true }),
        ],
        hotspot: [730, 520],
        stand: { at: [772, 575], heading: 320 },
      }),
      t.room({
        id: 'camera-2',
        name: 'Camera 2',
        subtitle: 'Camera singola con scrivania',
        type: 'camera',
        poly: [[544, 416], [657, 416], [657, 630], [574, 630], [574, 568], [544, 568]],
        doors: [t.door('terrazza-2', [621, 416], 60, 'slider')],
        windows: [t.win([588, 416], [654, 416], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('bedSingle', [553, 470, 592, 560], 0),
          t.box('wardrobe', [553, 425, 579, 470], 90),
          t.box('wardrobe', [578, 563, 604, 627], 90),
          t.box('desk', [632, 452, 654, 505], 270),
          t.put('chair', [624, 479], 90, 0.44, 0.46),
          t.put('tableLamp', [643, 461], 0, 0.22, 0.22, { extra: true }),
          t.put('art', [655, 560], 270, 0.8, 0.04, { extra: true }),
        ],
        hotspot: [612, 530],
        stand: { at: [622, 590], heading: 350 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno privato della camera, con doccia',
        type: 'bagno',
        poly: [[794, 416], [902, 416], [902, 529], [794, 529]],
        windows: [t.win([798, 416], [863, 416], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('vanity', [869, 428, 894, 463], 270),
          t.box('wc', [870, 472, 894, 493], 270),
          t.box('bidet', [869, 497, 894, 519], 270),
          t.box('shower', [798, 477, 831, 525], 90),
          t.put('mirror', [893, 445], 270, 0.7, 0.03, { extra: true }),
        ],
        hotspot: [845, 470],
        stand: { at: [840, 452], heading: 135 },
      }),
      t.room({
        id: 'bagno-2',
        name: 'Bagno 2',
        subtitle: 'Bagno con vasca, finestra sul cavedio',
        type: 'bagno',
        hatched: true,
        poly: [[726, 600], [865, 600], [865, 694], [726, 694]],
        windows: [t.win([865, 637], [865, 663], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('washer', [730, 606, 758, 634], 180),
          t.box('wc', [772, 606, 792, 632], 180),
          t.box('bidet', [798, 606, 818, 632], 180),
          t.box('bath', [829, 606, 857, 685], 270),
          t.box('vanity', [776, 661, 810, 686], 0),
          t.put('mirror', [793, 686], 0, 0.7, 0.03, { extra: true }),
        ],
        hotspot: [795, 648],
        stand: { at: [743.5, 647], heading: 86, fixed: true, pitch: -0.17 }, // from the door: vanity, bath under the window
      }),
      t.room({
        id: 'cabina',
        name: 'Cabina armadio',
        subtitle: 'Guardaroba della camera matrimoniale',
        type: 'cabina',
        hatched: true,
        poly: [[794, 529], [902, 529], [902, 600], [794, 600]],
        furniture: [
          t.box('wardrobe', [798, 533, 870, 560], 180),
          t.box('wardrobe', [870, 533, 897, 597], 270),
        ],
        hotspot: [832, 580],
        stand: { at: [826, 580], heading: 60 },
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Corridoio della zona notte',
        type: 'disimpegno',
        hatched: true,
        poly: [[574, 630], [726, 630], [726, 694], [574, 694]],
        doors: [
          t.door('camera-2', [628, 630], 43, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('camera', [686, 630], 43, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('bagno-2', [726, 660], 44, 'hinged', { hinge: 'right', swing: 'out' }),
        ],
        furniture: [t.put('art', [683.5, 685.4], 0, 0.9, 0.04, { extra: true })],
        hotspot: [650, 660],
        stand: { at: [626, 661], heading: 90, fixed: true, pitch: -0.06 }, // past the kitchen door leaf, down the corridor
      }),
      t.terrace({
        id: 'terrazza-1',
        name: 'Terrazza 1',
        subtitle: 'Loggia curva del soggiorno',
        outer: [[504, 557], [498, 549], [484, 532], [464, 513], [443, 497], [422, 482], [397, 468], [363, 457], [324, 444], [296, 440], [269, 439], [225, 442], [182, 450], [169, 455], [150, 465], [136, 477], [123, 497], [120, 511], [120, 526], [123, 537], [128, 548], [134, 558], [142, 570], [152, 582], [160, 590], [168, 597]],
        inner: [[179, 597], [179, 568], [504, 568]],
        planters: [
          { side: [[184, 440], [184, 600]], keep: [140, 520], plants: 'shrub' },
          { inner: [[449, 513], [425, 511], [385, 506], [345, 492], [310, 468], [292, 451]], plants: 'mixed' },
        ],
        fins: [[498, 549], [491, 540], [484, 532], [474, 522], [465, 513], [443, 496], [434, 488], [422, 481], [408, 470], [396, 468], [363, 457], [324, 444], [269, 439], [182, 450], [169, 455], [136, 477], [123, 497], [120, 511], [120, 526], [123, 537], [134, 558], [142, 570], [152, 582], [160, 590], [167, 591]],
        furniture: [
          t.put('outdoorChair', [214, 508], 110, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [268, 506], 250, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [241, 520], 0, 0.6, 0.6, { extra: true }),
          t.put('lantern', [196, 540], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [300, 525],
        stand: { at: [330, 535], heading: 340 },
      }),
      t.terrace({
        id: 'terrazza-2',
        name: 'Terrazza 2',
        subtitle: 'Loggia curva della zona notte',
        outer: [[532, 488], [526, 481], [518, 472], [509, 459], [495, 436], [490, 426], [487, 415], [484, 400], [483, 387], [485, 373], [489, 362], [496, 352], [505, 342], [526, 326], [536, 321], [562, 311], [605, 301], [653, 295], [692, 293], [740, 291], [790, 293], [837, 299], [873, 307], [888, 311], [901, 315], [924, 326], [946, 342], [961, 362], [965, 373], [967, 383], [967, 398], [965, 413], [960, 426], [956, 436], [950, 446], [942, 459], [934, 470], [925, 481], [919, 487]],
        inner: [[902, 487], [902, 416], [544, 416], [544, 488]],
        planters: [
          { side: [[549, 300], [549, 500]], keep: [500, 400], plants: 'shrub' },
          { inner: [[850, 312], [838, 322], [810, 338], [770, 345], [730, 333], [705, 312], [690, 303]], plants: 'mixed' },
          { side: [[896, 300], [896, 500]], keep: [950, 400], plants: 'shrub' },
        ],
        fins: [[526, 481], [518, 472], [509, 459], [495, 436], [490, 426], [487, 415], [484, 400], [483, 387], [485, 373], [489, 362], [505, 342], [526, 326], [536, 321], [562, 311], [653, 295], [692, 293], [837, 299], [873, 307], [888, 311], [901, 315], [924, 326], [946, 342], [961, 362], [965, 373], [967, 383], [965, 413], [960, 426], [956, 436], [950, 446], [942, 459], [934, 470], [925, 481]],
        furniture: [
          t.put('outdoorChair', [812, 374], 100, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [866, 374], 260, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [839, 384], 0, 0.6, 0.6, { extra: true }),
          t.put('lantern', [560, 392], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [690, 365],
        stand: { at: [650, 372], heading: 20 },
      }),
    ],
  });
})();

// ───────────────────────────────── A33 · Trilocale 2 · plan-006 ─────────────────────────────────
// Living room with dining and an open U-shaped kitchen alcove, a service bathroom on the light well
// and, past a door on the corridor, the master suite (hall, bathroom, walk-in wardrobe, bedroom) plus
// a twin bedroom. Two curved terraces on the garden side. Published with the terraces at the bottom.
const A33 = (() => {
  const t = tracer('plan-006', 48, [196, 315], 0);
  return t.unit({
    id: 'A33',
    name: 'Trilocale 2',
    typology: 'trilocale',
    entrance: { room: 'soggiorno', at: [255, 315], widthPx: 46, heading: 180, hinge: 'left', marker: [230, 280] },
    shell: [[186, 309], [550, 309], [550, 419], [677, 419], [677, 353], [903, 353], [903, 680], [534, 680], [534, 623], [186, 623]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[550, 330], [677, 330], [677, 419], [550, 419]], label: [608, 380] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con pranzo, aperta sulla cucina e sulla terrazza',
        type: 'soggiorno',
        poly: [[196, 315], [429, 315], [429, 614], [196, 614]],
        doors: [
          t.door('cucina', [429, 550], 120, 'opening', { full: true }),
          t.door('disimpegno', [429, 459], 44, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('terrazza-1', [279, 614], 66, 'slider'),
        ],
        windows: [t.win([244, 614], [429, 614], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('tvUnit', [205, 325, 226, 604], 90, { tvPx: [212, 541] }),
          t.box('console', [310, 323, 396, 338], 180),
          t.box('diningTable', [317, 381, 387, 413], 0, { seats: 6 }),
          ...t.chairs([[332, 373, 180], [352, 373, 180], [372, 373, 180], [332, 421, 0], [352, 421, 0], [372, 421, 0]]),
          t.box('sofaL', [293, 481, 378, 604], 270, { chaise: 'right', seatDepth: 0.85, chaiseWidth: 0.92 }),
          ...[504, 526, 547].map((y) => t.put('stool', [421, y], 90, 0.36, 0.36)),
          t.put('rug', [270, 556], 0, 2.4, 2.0, { extra: true }),
          t.put('coffeeTable', [262, 560], 90, 1.0, 0.55, { extra: true }),
          t.put('pendant', [352, 397], 0, 1.2, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [300, 468], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [411, 341], 0, 0.55, 0.55, { extra: true }),
          t.put('art', [353, 317], 180, 1.2, 0.04, { extra: true }),
        ],
        hotspot: [262, 452],
        stand: { at: [268, 362], heading: 165 },
        viewpoints: [{ id: 'pranzo', name: 'Zona pranzo', at: [398, 452], heading: 320 }],
      }),
      t.room({
        id: 'cucina',
        name: 'Cucina',
        subtitle: 'Cucina a vista con penisola e sgabelli',
        type: 'cucina',
        poly: [[429, 485], [550, 485], [550, 614], [429, 614]],
        windows: [t.win([429, 614], [475, 614], { to: 'terrazza-1' })],
        furniture: [
          t.box('kitchenIsland', [429, 490, 466, 559], 90, { hobPx: [452, 539], variant: 'peninsula' }),
          t.box('kitchenRun', [466, 490, 547, 516], 180),
          t.box('kitchenRun', [522, 516, 547, 579], 270, { sinkPx: [534, 546] }),
          t.box('kitchenTall', [522, 579, 547, 605], 270),
          t.put('pendant', [447, 524], 90, 1.0, 0.2, { extra: true, variant: 'linear' }),
        ],
        hotspot: [494, 566],
        stand: { at: [490, 588], heading: 340 },
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale della suite, con cabina armadio e bagno',
        type: 'camera',
        poly: [[719, 513], [892, 513], [892, 671], [719, 671]],
        doors: [t.door('terrazza-2', [753, 671], 62, 'slider')],
        windows: [t.win([722, 671], [850, 671], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('bed', [794, 551, 884, 628], 270),
          t.box('nightstand', [870, 533, 884, 547], 270),
          t.box('nightstand', [870, 632, 884, 646], 270),
          t.box('tvUnit', [724, 551, 739, 628], 90, { tvPx: [730, 590] }),
          t.put('rug', [818, 590], 90, 2.2, 1.5, { extra: true }),
          t.put('art', [883, 590], 270, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [877, 540], 0, 0.22, 0.22, { extra: true }),
          t.put('tableLamp', [877, 639], 0, 0.22, 0.22, { extra: true }),
        ],
        hotspot: [768, 600],
        stand: { at: [752, 536], heading: 130 },
      }),
      t.room({
        id: 'camera-2',
        name: 'Camera 2',
        subtitle: 'Camera a due letti con armadio a tutta parete',
        type: 'camera',
        poly: [[550, 485], [719, 485], [719, 671], [550, 671]],
        doors: [t.door('terrazza-2', [621, 671], 64, 'slider')],
        windows: [t.win([587, 671], [716, 671], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('wardrobe', [554, 490, 580, 661], 90),
          t.box('bedSingle', [626, 524, 715, 561], 270),
          t.box('bedSingle', [626, 591, 715, 628], 270),
          t.box('nightstand', [703, 506, 715, 521], 270),
          t.box('nightstand', [703, 632, 715, 646], 270),
          t.put('rug', [650, 576], 90, 1.6, 0.8, { extra: true }),
          t.put('tableLamp', [709, 513], 0, 0.2, 0.2, { extra: true }),
          t.put('tableLamp', [709, 639], 0, 0.2, 0.2, { extra: true }),
        ],
        hotspot: [604, 576],
        stand: { at: [600, 508], heading: 150 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno di servizio con doccia e lavanderia, finestra sul cavedio',
        type: 'bagno',
        hatched: true,
        poly: [[429, 315], [537, 315], [537, 433], [429, 433]],
        windows: [t.win([537, 351], [537, 378], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('shower', [434, 324, 460, 366], 90),
          t.box('washer', [434, 381, 458, 403], 90),
          t.box('vanity', [434, 404, 458, 430], 90, { variant: 'laundry' }),
          t.box('wc', [506, 328, 530, 350], 270),
          t.box('bidet', [507, 354, 530, 374], 270),
          t.box('vanity', [509, 391, 530, 428], 270),
          t.put('mirror', [529, 409], 270, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [484, 372],
        stand: { at: [482, 416], heading: 350 },
      }),
      t.room({
        id: 'bagno-2',
        name: 'Bagno 2',
        subtitle: 'Bagno della suite con doccia, finestra sul cavedio',
        type: 'bagno',
        hatched: true,
        poly: [[690, 359], [820, 359], [820, 432], [690, 432]],
        windows: [t.win([690, 376], [690, 402], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('wc', [700, 381, 723, 399], 90),
          t.box('bidet', [700, 405, 723, 424], 90),
          t.box('vanity', [745, 368, 786, 388], 180),
          t.box('shower', [790, 368, 816, 408], 270),
          t.put('mirror', [765, 368], 180, 0.7, 0.03, { extra: true }),
        ],
        hotspot: [762, 410],
        stand: { at: [768, 412], heading: 300 },
      }),
      t.room({
        id: 'cabina',
        name: 'Cabina armadio',
        subtitle: 'Guardaroba della suite con armadiature su tre lati',
        type: 'cabina',
        hatched: true,
        poly: [[820, 359], [892, 359], [892, 513], [781, 513], [781, 432], [820, 432]],
        furniture: [
          t.box('wardrobe', [824, 367, 864, 388], 180),
          t.box('wardrobe', [864, 367, 884, 510], 270),
          t.box('wardrobe', [785, 490, 864, 510], 0),
        ],
        hotspot: [836, 452],
        stand: { at: [801, 456.5], heading: 122, fixed: true, pitch: -0.12 }, // from the door, towards the corner where two runs meet
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Corridoio tra zona giorno e zona notte, con finestra sul cavedio',
        type: 'disimpegno',
        hatched: true,
        poly: [[429, 433], [537, 433], [537, 427], [675, 427], [675, 485], [429, 485]],
        doors: [
          t.door('bagno', [482, 433], 40, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('camera-2', [603, 485], 42, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('disimpegno-notte', [675, 459], 44, 'hinged', { hinge: 'left', swing: 'out' }),
        ],
        windows: [t.win([585, 427], [611, 427], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        hotspot: [552, 459],
        stand: { at: [452, 459], heading: 90 },
      }),
      t.room({
        id: 'disimpegno-notte',
        name: 'Disimpegno notte',
        subtitle: 'Ingresso della suite padronale',
        type: 'disimpegno',
        hatched: true,
        poly: [[675, 427], [690, 427], [690, 432], [781, 432], [781, 513], [719, 513], [719, 485], [675, 485]],
        doors: [
          t.door('bagno-2', [754, 432], 43, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('cabina', [781, 459], 44, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('camera', [750, 513], 52, 'sliding'),
        ],
        hotspot: [728, 459],
        stand: { at: [748, 480.5], heading: 178, fixed: true, pitch: -0.08 }, // into the suite through the sliding door
      }),
      t.terrace({
        id: 'terrazza-1',
        name: 'Terrazza 1',
        subtitle: 'Loggia curva del soggiorno',
        outer: [[186, 584], [172, 598], [163, 607], [153, 620], [142, 638], [137, 649], [133, 661], [132, 676], [132, 687], [136, 697], [146, 713], [161, 727], [180, 738], [210, 750], [250, 756], [300, 757], [325, 752], [343, 743], [354, 740], [388, 726], [410, 714], [420, 708], [441, 693], [452, 684], [468, 669], [478, 660], [486, 650], [496, 639], [503, 630], [508, 623]],
        inner: [[508, 614], [196, 614], [196, 584]],
        planters: [
          { side: [[196, 570], [196, 770]], keep: [150, 660], plants: 'shrub' },
          { inner: [[272, 755], [293, 737], [338, 698], [372, 675], [405, 660], [433, 668], [460, 676]], plants: 'mixed' },
        ],
        fins: [[172, 598], [163, 607], [153, 620], [142, 638], [137, 649], [133, 661], [132, 676], [132, 687], [136, 697], [161, 727], [180, 738], [343, 743], [354, 740], [388, 726], [410, 714], [420, 708], [441, 693], [452, 684], [468, 669], [478, 660], [486, 650], [496, 639], [503, 630]],
        furniture: [
          t.put('outdoorChair', [228, 684], 160, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [292, 696], 200, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [260, 698], 0, 0.5, 0.5, { extra: true }),
          t.put('lantern', [212, 636], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [262, 706],
        stand: { at: [290, 648], heading: 200 },
      }),
      t.terrace({
        id: 'terrazza-2',
        name: 'Terrazza 2',
        subtitle: 'Loggia curva delle camere',
        outer: [[534, 650], [527, 660], [518, 677], [513, 687], [509, 698], [506, 711], [504, 726], [506, 736], [508, 746], [515, 757], [523, 766], [540, 779], [566, 791], [579, 794], [593, 798], [604, 801], [635, 806], [666, 810], [703, 812], [750, 813], [792, 813], [845, 806], [890, 795], [923, 780], [934, 772], [948, 757], [958, 743], [965, 722], [967, 709], [966, 694], [965, 683], [962, 672], [959, 660], [954, 648], [947, 634], [943, 625], [938, 615], [924, 593], [916, 580], [909, 572], [903, 563]],
        inner: [[892, 563], [892, 671], [550, 671], [550, 650]],
        planters: [
          { inner: [[528, 770], [545, 759], [580, 745], [617, 738], [655, 755], [686, 783], [702, 798], [712, 811]], plants: 'mixed' },
          { side: [[903, 540], [903, 830]], keep: [950, 700], plants: 'shrub' },
        ],
        fins: [[518, 677], [513, 687], [509, 698], [506, 711], [504, 726], [506, 736], [508, 746], [515, 757], [523, 766], [566, 791], [579, 794], [593, 798], [604, 801], [666, 810], [703, 812], [792, 813], [890, 795], [923, 780], [934, 772], [958, 743], [965, 722], [967, 709], [966, 694], [965, 683], [962, 672], [959, 660], [954, 648], [947, 634], [943, 625], [938, 615], [924, 593], [916, 580], [909, 572]],
        furniture: [
          t.put('outdoorSofa', [846, 716], 180, 1.9, 0.85, { extra: true }),
          t.put('outdoorChair', [786, 768], 60, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [846, 760], 0, 0.9, 0.5, { extra: true }),
          t.put('lantern', [884, 782], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [700, 722],
        stand: { at: [660, 704], heading: 150 },
      }),
    ],
  });
})();

// ───────────────────────────────── B29 · Trilocale 3 · plan-007 ─────────────────────────────────
// Two wings joined at one corner: the day wing (entrance hall, living room with dining and a kitchen
// along two walls) and the night wing (corridor, two bedrooms, two bathrooms, walk-in wardrobe).
// Each wing has its own curved terrace. The published plan has the terraces at the top: the layout
// is turned by 180° (planRotation).
const B29 = (() => {
  const t = tracer('plan-007', 48, [887, 834], 180);
  return t.unit({
    id: 'B29',
    name: 'Trilocale 3',
    typology: 'trilocale',
    entrance: { room: 'ingresso', at: [578, 834], widthPx: 46, heading: 0, hinge: 'right', marker: [577, 871] },
    shell: [[172, 357], [557, 357], [557, 545], [900, 545], [900, 817], [813, 817], [813, 839], [533, 839], [533, 637], [180, 637], [180, 575], [172, 575]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[92, 548], [180, 548], [180, 637], [92, 637]], label: [131, 586] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con pranzo e cucina a vista, aperta sulla terrazza',
        type: 'soggiorno',
        poly: [[546, 555], [887, 555], [887, 801], [794, 801], [794, 767], [546, 767]],
        doors: [
          t.door('ingresso', [683, 767], 210, 'opening', { full: true }),
          t.door('disimpegno', [546, 595], 46, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('terrazza-2', [666, 555], 62, 'slider'),
        ],
        windows: [t.win([633, 555], [829, 555], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('tvUnit', [550, 637, 574, 766], 90),
          t.box('console', [575, 563, 615, 572], 180),
          t.box('diningTable', [680, 598, 758, 631], 0, { seats: 6 }),
          ...t.chairs([[695, 590, 180], [719, 590, 180], [743, 590, 180], [695, 639, 0], [719, 639, 0], [743, 639, 0]]),
          t.box('kitchenTall', [854, 564, 879, 588], 270),
          t.box('kitchenRun', [854, 588, 879, 767], 270, { sinkPx: [866, 628] }),
          t.box('kitchenRun', [798, 767, 879, 792], 0, { hobPx: [823, 779], variant: 'wallUnits' }),
          t.box('sofaL', [673, 679, 788, 761], 180, { chaise: 'left', seatDepth: 0.87, chaiseWidth: 0.84 }),
          t.box('armchair', [630, 741, 664, 780], 90, { variant: 'teal' }),
          t.put('rug', [690, 728], 0, 2.6, 1.9, { extra: true }),
          t.put('coffeeTable', [706, 742], 0, 1.0, 0.55, { extra: true }),
          t.put('pendant', [719, 614], 0, 1.3, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [800, 668], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [596, 598], 0, 0.55, 0.55, { extra: true }),
          t.put('art', [551, 702], 90, 1.4, 0.04, { extra: true }),
        ],
        hotspot: [622, 690],
        stand: { at: [612, 744], heading: 40 },
        viewpoints: [
          { id: 'cucina', name: 'Cucina', at: [826, 716], heading: 60 },
          { id: 'pranzo', name: 'Zona pranzo', at: [719, 668], heading: 0 },
        ],
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale con cabina armadio e bagno privato',
        type: 'camera',
        poly: [[295, 367], [425, 367], [425, 534], [349, 534], [349, 567], [295, 567]],
        doors: [
          t.door('terrazza-1', [329, 367], 58, 'slider'),
          t.door('bagno', [295, 405], 40, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('cabina', [295, 514], 34, 'opening'),
        ],
        windows: [t.win([298, 367], [422, 367], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('bed', [331, 417, 422, 496], 270),
          t.box('nightstand', [409, 400, 422, 416], 270),
          t.box('nightstand', [409, 499, 422, 513], 270),
          t.put('rug', [356, 457], 90, 2.2, 1.3, { extra: true }),
          t.put('art', [423, 457], 270, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [415, 408], 0, 0.22, 0.22, { extra: true }),
          t.put('tableLamp', [415, 506], 0, 0.22, 0.22, { extra: true }),
        ],
        hotspot: [314, 462],
        stand: { at: [322, 546], heading: 15 },
      }),
      t.room({
        id: 'camera-2',
        name: 'Camera 2',
        subtitle: 'Camera singola con scrivania e armadio',
        type: 'camera',
        poly: [[425, 367], [546, 367], [546, 567], [425, 567]],
        doors: [t.door('terrazza-1', [477, 367], 40, 'slider')],
        windows: [t.win([428, 367], [525, 367], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('desk', [430, 392, 454, 444], 90),
          t.put('chair', [461, 418], 270, 0.44, 0.46),
          t.box('bedSingle', [430, 464, 468, 560], 0),
          t.box('wardrobe', [512, 419, 538, 564], 270),
          t.put('tableLamp', [441, 400], 0, 0.22, 0.22, { extra: true }),
          t.put('art', [429, 512], 90, 0.8, 0.04, { extra: true }),
        ],
        hotspot: [490, 478],
        stand: { at: [490, 546], heading: 350 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno privato della camera, vetrato sulla terrazza',
        type: 'bagno',
        floor: 'stone',
        poly: [[187, 367], [295, 367], [295, 466], [187, 466]],
        windows: [t.win([228, 367], [292, 367], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('shower', [196, 377, 224, 415], 90),
          t.box('wc', [204, 437, 222, 459], 0),
          t.box('bidet', [229, 437, 246, 459], 0),
          t.box('vanity', [255, 438, 286, 459], 0),
          t.put('mirror', [270, 460], 0, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [252, 412],
        stand: { at: [264, 420], heading: 250 },
      }),
      t.room({
        id: 'bagno-2',
        name: 'Bagno 2',
        subtitle: 'Secondo bagno con doccia, finestra sul cavedio',
        type: 'bagno',
        hatched: true,
        poly: [[187, 536], [295, 536], [295, 629], [187, 629]],
        windows: [t.win([187, 576], [187, 600], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('shower', [194, 543, 232, 569], 180),
          t.box('vanity', [253, 543, 284, 563], 180),
          t.box('wc', [201, 593, 217, 616], 0),
          t.box('bidet', [229, 594, 244, 616], 0),
          t.put('mirror', [268, 542], 180, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [252, 584],
        stand: { at: [266, 592], heading: 290 },
      }),
      t.room({
        id: 'cabina',
        name: 'Cabina armadio',
        subtitle: 'Guardaroba della camera matrimoniale',
        type: 'cabina',
        hatched: true,
        poly: [[187, 466], [295, 466], [295, 536], [187, 536]],
        furniture: [
          t.box('wardrobe', [214, 471, 292, 492], 180),
          t.box('wardrobe', [192, 471, 214, 531], 90),
        ],
        hotspot: [254, 512],
        stand: { at: [276.5, 517], heading: 298, fixed: true, pitch: -0.15 }, // towards the corner where the two runs meet
      }),
      t.room({
        id: 'ingresso',
        name: 'Ingresso',
        subtitle: 'Ingresso con armadio guardaroba, aperto sul soggiorno',
        type: 'ingresso',
        hatched: true,
        poly: [[546, 767], [794, 767], [794, 834], [546, 834]],
        furniture: [
          t.box('wardrobe', [669, 810, 790, 826], 0),
          t.put('mirror', [793, 790], 270, 0.7, 0.03, { extra: true }),
          t.put('pendant', [620, 800], 0, 0.3, 0.3, { extra: true }),
        ],
        hotspot: [604, 800],
        stand: { at: [584, 806], heading: 35 },
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Corridoio della zona notte con armadio a muro',
        type: 'disimpegno',
        hatched: true,
        poly: [[295, 567], [349, 567], [349, 534], [425, 534], [425, 567], [546, 567], [546, 629], [295, 629]],
        doors: [
          t.door('camera', [323, 567], 41, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('camera-2', [490, 567], 41, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('bagno-2', [295, 593], 41, 'hinged', { hinge: 'left', swing: 'out' }),
        ],
        furniture: [t.box('wardrobe', [352, 538, 422, 566], 180)],
        hotspot: [440, 598],
        stand: { at: [520, 598], heading: 270 },
      }),
      t.terrace({
        id: 'terrazza-1',
        name: 'Terrazza 1',
        subtitle: 'Loggia curva della zona notte',
        outer: [[172, 497], [166, 487], [160, 476], [152, 463], [145, 452], [138, 440], [134, 430], [130, 420], [125, 406], [122, 393], [120, 381], [119, 369], [119, 359], [120, 344], [123, 331], [126, 319], [133, 303], [144, 287], [153, 278], [163, 269], [181, 258], [194, 251], [230, 238], [267, 228], [305, 223], [340, 221], [380, 221], [418, 224], [455, 229], [491, 235], [515, 243], [539, 253], [549, 259], [562, 266], [581, 284], [594, 301], [601, 314], [605, 327], [608, 339], [609, 350], [609, 363], [609, 376], [607, 389], [604, 401], [601, 412], [598, 422], [592, 436], [586, 448], [579, 459], [574, 468], [568, 477], [562, 487], [557, 496]],
        inner: [[546, 496], [546, 367], [187, 367], [187, 497]],
        planters: [
          { clips: [[[195, 200], [195, 520], [150, 330]], [[100, 402], [250, 402], [150, 330]]], plants: 'shrub' },
          { inner: [[212, 244], [238, 262], [280, 276], [322, 272], [348, 250], [362, 222]], plants: 'mixed' },
          { clips: [[[538, 200], [538, 520], [580, 340]], [[500, 400], [640, 400], [580, 340]]], plants: 'shrub' },
        ],
        fins: [[160, 476], [152, 463], [145, 452], [138, 440], [134, 430], [130, 420], [125, 406], [122, 393], [120, 381], [119, 369], [119, 359], [120, 344], [123, 331], [126, 319], [144, 287], [153, 278], [163, 269], [181, 258], [194, 251], [267, 228], [418, 224], [491, 235], [539, 253], [549, 259], [562, 266], [581, 284], [594, 301], [605, 327], [608, 339], [609, 350], [609, 376], [607, 389], [604, 401], [601, 412], [598, 422], [592, 436], [586, 448], [579, 459], [574, 468], [568, 477]],
        furniture: [
          t.put('outdoorChair', [398, 302], 100, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [452, 302], 260, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [425, 314], 0, 0.6, 0.6, { extra: true }),
          t.put('lantern', [240, 340], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [372, 300],
        stand: { at: [330, 330], heading: 20 },
      }),
      t.terrace({
        id: 'terrazza-2',
        name: 'Terrazza 2',
        subtitle: 'Loggia curva del soggiorno',
        outer: [[592, 545], [597, 538], [602, 528], [609, 515], [617, 504], [624, 494], [639, 478], [650, 469], [661, 460], [681, 446], [690, 441], [707, 433], [716, 429], [728, 425], [760, 416], [800, 410], [830, 410], [853, 413], [885, 420], [913, 431], [932, 441], [945, 452], [956, 467], [963, 481], [966, 491], [969, 506], [970, 519], [970, 532], [968, 542], [966, 553], [962, 568], [958, 580], [953, 592], [944, 612], [936, 625], [930, 636], [922, 647], [916, 656], [910, 665], [900, 679]],
        inner: [[887, 679], [887, 555], [592, 555]],
        planters: [
          { inner: [[636, 482], [660, 490], [700, 486], [738, 467], [766, 440], [782, 414]], plants: 'mixed' },
          { clips: [[[900, 400], [900, 700], [940, 500]], [[850, 595], [990, 595], [940, 500]]], plants: 'shrub' },
        ],
        fins: [[597, 538], [602, 528], [609, 515], [617, 504], [624, 494], [639, 478], [661, 460], [681, 446], [690, 441], [707, 433], [716, 429], [728, 425], [853, 413], [913, 431], [932, 441], [963, 481], [966, 491], [969, 506], [970, 519], [970, 532], [968, 542], [966, 553], [962, 568], [958, 580], [953, 592], [944, 612], [936, 625], [930, 636], [922, 647], [916, 656], [910, 665]],
        furniture: [
          t.put('outdoorSofa', [820, 462], 180, 1.9, 0.85, { extra: true }),
          t.put('outdoorChair', [760, 500], 60, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [815, 506], 0, 0.9, 0.5, { extra: true }),
          t.put('lantern', [884, 524], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [778, 520],
        stand: { at: [730, 528], heading: 40 },
      }),
    ],
  });
})();

// ───────────────────────────────── C26 · Trilocale 4 · plan-008 ─────────────────────────────────
// A through unit: the day zone (living room with dining and a kitchen run along the party wall) on
// the main terrace, the night zone (two bedrooms on their own curved terrace) on the opposite side,
// a hatched corridor with the service rooms in between and the cavedio notch on the left. The front
// door is on the right-hand side wall. Same orientation as the published plan (living terrace at
// the bottom = +z).
const C26 = (() => {
  const t = tracer('plan-008', 48, [392, 290], 0);
  return t.unit({
    id: 'C26',
    name: 'Trilocale 4',
    typology: 'trilocale',
    entrance: { room: 'soggiorno', at: [725, 635.5], widthPx: 44, heading: 270, hinge: 'left', marker: [757, 636] },
    shell: [[380, 228], [400, 228], [400, 282], [727, 282], [727, 847], [717, 847], [717, 797], [382, 797], [382, 585], [486, 585], [486, 494], [380, 494]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[380, 494], [486, 494], [486, 585], [380, 585]], label: [427, 540] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con pranzo e cucina a vista, aperta sulla terrazza',
        type: 'soggiorno',
        poly: [[394, 598], [502, 598], [502, 578.5], [725, 578.5], [725, 789], [394, 789]],
        hatch: [[[502, 578.5], [725, 578.5], [725, 604], [502, 604]]],
        doors: [
          t.door('disimpegno', [613, 578.5], 38, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('terrazza-1', [537, 789], 64, 'slider'),
        ],
        windows: [t.win([441, 789], [663, 789], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('kitchenRun', [402, 607, 426, 755], 90, { hobPx: [414, 660], sinkPx: [414, 711] }),
          t.box('kitchenTall', [402, 755, 426, 782], 90),
          t.box('diningTable', [474, 661, 506, 737], 90, { seats: 6 }),
          ...t.chairs([[466, 674, 90], [466, 700, 90], [466, 726, 90], [514, 674, 270], [514, 700, 270], [514, 726, 270]]),
          t.box('sofaL', [561, 660, 646, 777], 90, { chaise: 'left', seatDepth: 0.9, chaiseWidth: 0.96 }),
          t.box('tvUnit', [704, 676, 716, 782], 270, { tvPx: [710, 728] }),
          t.box('wardrobe', [507, 582, 590, 601], 180, { builtIn: true }),
          t.box('wardrobe', [638, 582, 716, 602], 180, { builtIn: true }),
          t.put('rug', [648, 742], 0, 1.7, 1.3, { extra: true }),
          t.put('coffeeTable', [646, 744], 90, 0.9, 0.5, { extra: true }),
          t.put('pendant', [490, 699], 90, 1.2, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [664, 672], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [672, 764], 0, 0.55, 0.55, { extra: true }),
        ],
        hotspot: [545, 632],
        stand: { at: [548, 634], heading: 200 },
        viewpoints: [
          { id: 'cucina', name: 'Cucina', at: [452, 636], heading: 250 },
          { id: 'pranzo', name: 'Zona pranzo', at: [490, 628], heading: 180 },
        ],
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale con zona armadi e bagno privato',
        type: 'camera',
        poly: [[392, 290], [546.5, 290], [546.5, 418.5], [588, 418.5], [588, 478], [392, 478]],
        hatch: [[[546.5, 418.5], [588, 418.5], [588, 478], [489, 478], [489, 449], [546.5, 449]]],
        doors: [
          t.door('terrazza-2', [513, 290], 62, 'slider'),
          t.door('bagno-2', [556, 478], 40, 'hinged', { hinge: 'right', swing: 'out' }),
        ],
        windows: [t.win([451, 290], [544, 290], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('wardrobe', [402, 300, 423, 447], 90),
          t.box('wardrobe', [402, 450, 486, 473], 0, { builtIn: true }),
          t.box('bed', [457, 325, 543, 396], 270),
          t.box('nightstand', [531, 308, 542, 318], 270),
          t.box('nightstand', [531, 402, 542, 413], 270),
          t.put('rug', [478, 360], 90, 2.0, 1.3, { extra: true }),
          t.put('art', [543, 360], 270, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [537, 313], 0, 0.2, 0.2, { extra: true }),
          t.put('tableLamp', [537, 407], 0, 0.2, 0.2, { extra: true }),
        ],
        hotspot: [440, 420],
        stand: { at: [470, 424], heading: 30 },
      }),
      t.room({
        id: 'camera-2',
        name: 'Camera 2',
        subtitle: 'Camera singola con scrivania e armadio',
        type: 'camera',
        poly: [[546.5, 290], [725, 290], [725, 418.5], [546.5, 418.5]],
        doors: [t.door('terrazza-2', [580, 290], 59, 'slider')],
        windows: [t.win([550, 290], [642, 290], { to: 'terrazza-2', curtain: true })],
        furniture: [
          t.box('desk', [551, 304, 573, 351], 90),
          t.put('chair', [580, 327], 270, 0.42, 0.42),
          t.box('wardrobe', [551, 354, 573, 414], 90),
          t.box('bedSingle', [680, 329, 715, 414], 0),
          t.box('nightstand', [664, 403, 675, 414], 0),
          t.put('tableLamp', [562, 311], 0, 0.2, 0.2, { extra: true }),
          t.put('rug', [650, 368], 0, 0.9, 1.4, { extra: true }),
          t.put('art', [715, 370], 270, 0.8, 0.04, { extra: true }),
        ],
        hotspot: [625, 345],
        stand: { at: [610, 318], heading: 122 }, // from the terrace door: bed, art and rug with the light behind
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno con doccia',
        type: 'bagno',
        floor: 'stone',
        poly: [[640.5, 418.5], [725, 418.5], [725, 524.5], [640.5, 524.5]],
        furniture: [
          t.box('shower', [646, 426, 686, 451], 180),
          t.box('vanity', [697, 461, 714, 492], 270),
          t.box('wc', [656, 497, 672, 518], 0),
          t.box('bidet', [679, 497, 697, 518], 0),
          t.put('mirror', [715, 476], 270, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [668, 472],
        stand: { at: [670, 474], heading: 120 },
      }),
      t.room({
        id: 'bagno-2',
        name: 'Bagno 2',
        subtitle: 'Bagno della camera con doccia, finestra sul cavedio',
        type: 'bagno',
        hatched: true,
        poly: [[502, 478], [588, 478], [588, 578.5], [502, 578.5]],
        windows: [t.win([502, 511], [502, 534], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('wc', [512, 488, 531, 505], 90),
          t.box('bidet', [512, 513, 532, 535], 90),
          t.box('shower', [512, 546, 584, 575], 0),
          t.box('vanity', [563, 508, 583, 538], 270),
          t.put('mirror', [584, 523], 270, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [546, 520],
        stand: { at: [548, 518], heading: 200 },
      }),
      t.room({
        id: 'ripostiglio',
        name: 'Lavanderia',
        subtitle: 'Ripostiglio lavanderia accanto al bagno',
        type: 'ripostiglio',
        hatched: true,
        poly: [[640.5, 524.5], [719, 524.5], [719, 578.5], [640.5, 578.5]],
        furniture: [
          t.box('washer', [689, 531, 711, 553], 270),
          t.box('vanity', [689, 554, 711, 576], 270, { variant: 'laundry' }),
          t.put('mirror', [710.5, 565], 270, 0.5, 0.03, { extra: true, variant: 'round' }),
        ],
        hotspot: [664, 552],
        stand: { at: [658, 542.5], heading: 84, fixed: true, pitch: -0.3 }, // the niche from the door, its open leaf out of frame
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Corridoio tra zona giorno e zona notte',
        type: 'disimpegno',
        hatched: true,
        poly: [[588, 418.5], [640.5, 418.5], [640.5, 578.5], [588, 578.5]],
        doors: [
          t.door('camera-2', [613, 418.5], 38, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('camera', [588, 447.5], 40, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('bagno', [640.5, 474.5], 40, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('ripostiglio', [640.5, 553], 39, 'hinged', { hinge: 'right', swing: 'out' }),
        ],
        furniture: [],
        hotspot: [614, 505],
        stand: { at: [614, 540], heading: 0 },
      }),
      t.terrace({
        id: 'terrazza-1',
        name: 'Terrazza 1',
        subtitle: 'Loggia curva del soggiorno',
        outer: [[382, 743], [368, 760], [352, 779.5], [346, 788], [341, 799], [337, 811], [334.5, 823], [335, 835.5], [337, 845.5], [338.5, 855], [348, 867.5], [366, 884.5], [375, 890.5], [400, 901.5], [431.5, 910.5], [460, 915], [490, 917], [516, 916.5], [542.5, 914], [565, 910], [592, 904.5], [602, 901.5], [624.5, 894.5], [649.5, 885], [659.5, 880.5], [669, 876.5], [692, 865], [703.5, 857], [712.5, 851.5], [722, 846]],
        inner: [[717, 846], [717, 789], [394, 789], [394, 743]],
        planters: [
          { side: [[382, 700], [382, 950]], keep: [340, 820], plants: 'shrub' },
          { inner: [[522, 903], [540, 890], [560, 875], [576, 864], [592, 858], [612, 856], [632, 858], [650, 863], [664, 867]], plants: 'mixed' },
        ],
        fins: [[368, 760], [352, 779.5], [346, 788], [341, 799], [337, 811], [335, 835.5], [337, 845.5], [338, 855], [348, 867.5], [366, 884.5], [375, 890.5], [431.5, 910.5], [542.5, 914], [565, 910], [592, 904.5], [602, 901.5], [624.5, 894.5], [649.5, 885], [659.5, 880.5], [669, 876.5], [692, 865], [703.5, 857], [712.5, 851.5]],
        furniture: [
          t.put('outdoorChair', [432, 842], 120, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [484, 848], 240, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [458, 860], 0, 0.6, 0.6, { extra: true }),
          t.put('lounger', [640, 826], 270, 0.7, 1.9, { extra: true }),
          t.put('lantern', [402, 816], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [560, 830],
        stand: { at: [540, 836], heading: 165 },
      }),
      t.terrace({
        id: 'terrazza-2',
        name: 'Terrazza 2',
        subtitle: 'Loggia curva della zona notte',
        outer: [[400, 230], [405.5, 226], [414, 219.5], [425.5, 211], [447, 198], [456.5, 193.5], [485, 182], [514, 174], [524.5, 172], [548, 169.5], [572, 170.5], [597, 176], [619, 186], [639, 199.5], [659, 218], [666.5, 228], [672.5, 237], [677.5, 246], [683.5, 259], [688, 271], [691, 282]],
        inner: [[691, 290], [400, 290]],
        planters: [{ inner: [[528, 175], [545, 194], [562, 208], [585, 219], [610, 222], [630, 217], [645, 205]], plants: 'mixed' }],
        fins: [[405.5, 226], [414, 219.5], [425.5, 211], [447, 198], [456.5, 193.5], [514, 174], [524.5, 172], [639, 199.5], [659, 218], [666.5, 228], [672.5, 237], [677.5, 246], [683.5, 259], [688, 271]],
        furniture: [
          t.put('outdoorChair', [421, 245], 100, 0.7, 0.7, { extra: true }),
          t.put('outdoorChair', [463, 241], 260, 0.7, 0.7, { extra: true }),
          t.put('outdoorTable', [442, 257], 0, 0.5, 0.5, { extra: true }),
          t.put('lantern', [640, 262], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [560, 256],
        stand: { at: [540, 258], heading: 340 },
      }),
    ],
  });
})();

// ───────────────────────────────── B30 · Trilocale 5 · plan-009 ─────────────────────────────────
// The largest unit. Day wing: living room with the front door in its top wall, a separate kitchen
// in a hatched alcove (counter with wall units + island with three stools) and its own curved
// terrace. Night wing, set lower on the left: hatched corridor, bathroom and laundry on one side,
// master suite (hatched vestibule, en-suite bathroom) and a twin bedroom on a second, oval terrace.
// Two cavedi: one beside the kitchen alcove, one beside the bathrooms. Same orientation as the
// published plan (terraces at the bottom = +z).
const B30 = (() => {
  const t = tracer('plan-009', 48, [186, 313], 0);
  return t.unit({
    id: 'B30',
    name: 'Trilocale 5',
    typology: 'trilocale',
    entrance: { room: 'soggiorno', at: [583.5, 313], widthPx: 46, heading: 180, hinge: 'left', marker: [577, 283] },
    shell: [[645, 222], [824, 222], [824, 306], [911, 306], [911, 584], [555, 584], [555, 738], [176, 738], [176, 452], [345, 452], [345, 370], [533, 370], [533, 306], [645, 306]],
    voids: [
      { id: 'cavedio', name: 'Cavedio', poly: [[200, 370], [345, 370], [345, 452], [200, 452]], label: [273, 402] },
      { id: 'cavedio-2', name: 'Cavedio', poly: [[824, 222], [930, 222], [930, 306], [824, 306]], label: [890, 260] },
    ],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con pranzo, aperta sulla terrazza e sulla cucina',
        type: 'soggiorno',
        poly: [[548, 313], [651, 313], [651, 328], [810, 328], [810, 320], [900, 320], [900, 574], [548, 574]],
        doors: [
          t.door('cucina', [730.5, 328], 142, 'opening', { full: true }),
          t.door('disimpegno', [548, 499], 43, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('terrazza-2', [684, 574], 66, 'slider'),
        ],
        windows: [
          t.win([616, 574], [853, 574], { to: 'terrazza-2', curtain: true }),
          t.win([831, 320], [857, 320], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio-2' }),
        ],
        furniture: [
          t.box('wardrobe', [627, 322, 658, 369], 270), // coat closet in the niche beside the door, with the two thin walls that enclose it
          t.box('diningTable', [606, 439, 639, 515], 90, { seats: 6 }),
          ...t.chairs([[598, 452, 90], [598, 477, 90], [598, 501, 90], [647, 452, 270], [647, 477, 270], [647, 501, 270]]),
          ...[703, 726, 749].map((x) => t.put('stool', [x, 336], 0, 0.36, 0.36)),
          t.box('sofaL', [718, 423, 841, 545], 90, { chaise: 'right', seatDepth: 0.92, chaiseWidth: 0.9 }),
          t.box('tvUnit', [875, 330, 891, 560], 270, { tvPx: [882, 450] }),
          t.put('rug', [808, 464], 0, 1.9, 1.5, { extra: true }),
          t.put('coffeeTable', [808, 462], 90, 1.0, 0.55, { extra: true }),
          t.put('pendant', [622, 477], 90, 1.3, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [742, 408], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [574, 546], 0, 0.55, 0.55, { extra: true }),
          t.put('art', [557, 420], 90, 1.4, 0.04, { extra: true }),
        ],
        hotspot: [682, 396],
        stand: { at: [676, 400], heading: 140 },
        viewpoints: [{ id: 'pranzo', name: 'Zona pranzo', at: [684, 478], heading: 270 }],
      }),
      t.room({
        id: 'cucina',
        name: 'Cucina',
        subtitle: 'Cucina separata con isola, finestra sul cavedio',
        type: 'cucina',
        hatched: true,
        poly: [[651, 228], [810, 228], [810, 328], [651, 328]],
        windows: [t.win([810, 275], [810, 301], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio-2' })],
        furniture: [
          t.box('kitchenRun', [659, 237, 801, 261], 180, { hobPx: [756, 249], sinkPx: [701, 249], variant: 'wallUnits' }),
          t.box('kitchenIsland', [691, 301, 763, 330], 0),
          t.put('pendant', [727, 315], 0, 1.0, 0.2, { extra: true, variant: 'linear' }),
        ],
        hotspot: [730, 281],
        stand: { at: [776, 283], heading: 280 },
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale con ingresso filtrato e bagno privato',
        type: 'camera',
        poly: [[186, 559], [305.5, 559], [305.5, 471.5], [365, 471.5], [365, 728], [186, 728]],
        hatch: [[[305.5, 471.5], [365, 471.5], [365, 562], [305.5, 562]]],
        doors: [
          t.door('bagno-2', [277.5, 559], 41, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('terrazza-1', [330, 728], 62, 'slider'),
        ],
        windows: [t.win([230, 728], [361, 728], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('wardrobe', [198, 564, 221, 718], 90),
          t.box('bed', [271, 602, 361, 680], 270),
          t.box('nightstand', [349, 585, 360, 597], 270),
          t.box('nightstand', [349, 685, 360, 697], 270),
          t.put('rug', [298, 641], 90, 2.2, 1.3, { extra: true }),
          t.put('art', [361, 641], 270, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [355, 591], 0, 0.2, 0.2, { extra: true }),
          t.put('tableLamp', [355, 691], 0, 0.2, 0.2, { extra: true }),
        ],
        hotspot: [246, 640],
        stand: { at: [246, 590], heading: 135 },
      }),
      t.room({
        id: 'camera-2',
        name: 'Camera 2',
        subtitle: 'Camera doppia con due letti singoli e armadio',
        type: 'camera',
        poly: [[365, 525.5], [543, 525.5], [543, 728], [365, 728]],
        doors: [t.door('terrazza-1', [400, 728], 62, 'slider')],
        windows: [t.win([369, 728], [501, 728], { to: 'terrazza-1', curtain: true })],
        furniture: [
          t.box('bedSingle', [372, 564, 456, 601], 90),
          t.box('bedSingle', [372, 649, 456, 685], 90),
          t.box('nightstand', [371, 547, 382, 558], 90),
          t.box('nightstand', [371, 631, 382, 643], 90),
          t.box('wardrobe', [510, 531, 533, 718], 270),
          t.put('rug', [432, 625], 0, 1.5, 0.8, { extra: true }),
          t.put('tableLamp', [377, 552], 0, 0.2, 0.2, { extra: true }),
          t.put('tableLamp', [377, 637], 0, 0.2, 0.2, { extra: true }),
        ],
        hotspot: [484, 640],
        stand: { at: [484, 596], heading: 205 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno con vasca, finestra sul cavedio',
        type: 'bagno',
        floor: 'stone',
        hatched: true,
        poly: [[363, 377], [485.5, 377], [485.5, 471.5], [363, 471.5]],
        windows: [t.win([363, 405], [363, 431], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('vanity', [410, 385, 438, 404], 180),
          t.box('bath', [454, 395, 481, 466], 270),
          t.box('wc', [372, 411, 392, 427], 90),
          t.box('bidet', [372, 437, 395, 453], 90),
          t.put('mirror', [424, 385], 180, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [424, 440],
        stand: { at: [424, 438], heading: 0 },
      }),
      t.room({
        id: 'bagno-2',
        name: 'Bagno 2',
        subtitle: 'Bagno della camera con doccia, finestra sul cavedio',
        type: 'bagno',
        floor: 'stone',
        hatched: true,
        poly: [[186, 471.5], [305.5, 471.5], [305.5, 559], [186, 559]],
        windows: [t.win([223, 471.5], [248, 471.5], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('wc', [202, 482, 217, 500], 180),
          t.box('bidet', [230, 482, 243, 500], 180),
          t.box('shower', [262, 481, 300, 506], 180),
          t.box('vanity', [211, 534, 236, 553], 0),
          t.put('mirror', [223, 554], 0, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [262, 528],
        stand: { at: [264, 528], heading: 300 },
      }),
      t.room({
        id: 'ripostiglio',
        name: 'Lavanderia',
        subtitle: 'Ripostiglio lavanderia sul corridoio',
        type: 'ripostiglio',
        hatched: true,
        poly: [[485.5, 377], [548, 377], [548, 471.5], [485.5, 471.5]],
        furniture: [
          t.box('washer', [491, 387, 517, 409], 180),
          t.box('vanity', [519, 387, 546, 409], 180, { variant: 'laundry' }),
          t.put('mirror', [532.5, 385.5], 180, 0.5, 0.03, { extra: true, variant: 'round' }),
        ],
        hotspot: [514, 440],
        stand: { at: [508.5, 450], heading: 2, fixed: true, pitch: -0.3 }, // the niche from the door, its open leaf out of frame
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Corridoio della zona notte',
        type: 'disimpegno',
        hatched: true,
        poly: [[365, 471.5], [548, 471.5], [548, 525.5], [365, 525.5]],
        doors: [
          t.door('camera', [365, 499], 41, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('camera-2', [482, 525.5], 39, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('bagno', [421.5, 471.5], 42, 'hinged', { hinge: 'right', swing: 'out' }),
          t.door('ripostiglio', [521.5, 471.5], 40, 'hinged', { hinge: 'right', swing: 'out' }),
        ],
        furniture: [t.put('art', [416.4, 521.8], 0, 1.0, 0.04, { extra: true })],
        hotspot: [440, 499],
        stand: { at: [500.5, 498.5], heading: 270, fixed: true, pitch: -0.06 }, // past the living-room door leaf, down the corridor
      }),
      t.terrace({
        id: 'terrazza-1',
        name: 'Terrazza 1',
        subtitle: 'Loggia ovale delle camere',
        outer: [[176, 655], [164.9, 665.2], [154.8, 673.9], [144.1, 685.2], [137.4, 693.7], [130.5, 704], [125.1, 714.4], [120.5, 726.6], [117.9, 741.4], [117.6, 752.5], [119.3, 763.2], [122.6, 775.8], [128, 788], [135.5, 798.5], [144.9, 807.7], [153.3, 815.1], [163.9, 822.6], [176, 830.5], [188.9, 837], [199.2, 841.6], [220, 850], [240, 855.5], [260, 860.5], [280, 864.5], [300, 867.5], [320, 869.5], [340, 870.5], [360, 871], [380, 871], [400, 870.3], [413, 869.4], [426.2, 868], [440, 866.3], [460, 862.5], [475, 859.5], [489.7, 856.3], [515.2, 848.3], [537.6, 839.3], [549.7, 833.3], [571.7, 819.1], [590.1, 803.4], [600, 791.5], [606.3, 780.2], [610.4, 769.9], [612.8, 759.4], [613.9, 746.4], [612.1, 733.5], [607.8, 718.9], [603, 709], [597, 698.5], [589.7, 688.7], [581.2, 678.7], [570, 668.3], [561.5, 661.3], [555, 656]],
        inner: [[543, 656], [543, 728], [186, 728], [186, 655]],
        planters: [
          { clips: [[[177, 600], [177, 900], [140, 760]], [[100, 703], [260, 703], [140, 760]]], plants: 'shrub' },
          { inner: [[203, 832], [225, 826], [260, 822], [295, 821], [325, 830], [355, 844], [392, 857]], plants: 'mixed' },
          { clips: [[[554, 600], [554, 900], [590, 760]], [[500, 703], [660, 703], [590, 760]]], plants: 'shrub' },
        ],
        fins: [[164.9, 665.2], [154.8, 673.9], [144.1, 685.2], [137.4, 693.7], [125.1, 714.4], [120.5, 726.6], [117.9, 741.4], [117.6, 752.5], [119.3, 763.2], [122.6, 775.8], [144.9, 807.7], [153.3, 815.1], [163.9, 822.6], [188.9, 837], [199.2, 841.6], [413, 869.4], [426.2, 868], [489.7, 856.3], [515.2, 848.3], [537.6, 839.3], [549.7, 833.3], [571.7, 819.1], [590.1, 803.4], [606.3, 780.2], [610.4, 769.9], [612.8, 759.4], [613.9, 746.4], [612.1, 733.5], [607.8, 718.9], [603, 709], [589.7, 688.7], [581.2, 678.7], [570, 668.3], [561.5, 661.3]],
        furniture: [
          t.put('outdoorChair', [212, 778], 110, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [264, 778], 250, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [238, 790], 0, 0.6, 0.6, { extra: true }),
          t.put('lounger', [452, 790], 200, 0.7, 1.9, { extra: true }),
          t.put('lounger', [498, 786], 200, 0.7, 1.9, { extra: true }),
          t.put('lantern', [192, 748], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [392, 782],
        stand: { at: [396, 790], heading: 180 },
      }),
      t.terrace({
        id: 'terrazza-2',
        name: 'Terrazza 2',
        subtitle: 'Loggia curva del soggiorno',
        outer: [[911, 528], [918.4, 532.1], [927.1, 539.5], [937, 550], [946.1, 561.1], [952.7, 572.6], [956.9, 581.5], [961, 592.3], [965.3, 607], [967.1, 620], [966.5, 633.2], [964.3, 643.4], [961, 656], [955.9, 667.7], [947, 681], [939, 689.5], [930.9, 695.3], [921.8, 701.3], [903, 709.5], [882.8, 716.4], [860, 720.5], [840, 722.5], [820, 723.5], [796.9, 722.6], [780, 721], [760, 717.5], [740, 713.5], [722, 708], [705.6, 702.5], [684, 692.4], [661.3, 678.7], [650.4, 670.7], [640.7, 662.1], [624.6, 646.7], [606.7, 624.6], [599.3, 613.5], [593.4, 603.9], [588.2, 594.2], [583, 584]],
        inner: [[583, 574], [900, 574], [900, 528]],
        planters: [
          { side: [[910, 500], [910, 760]], keep: [950, 620], plants: 'shrub' },
          { inner: [[646, 651], [662, 646], [690, 651], [718, 666], [742, 688], [760, 704]], plants: 'mixed' },
        ],
        fins: [[909.8, 529.4], [918.4, 532.1], [927.1, 539.5], [946.1, 561.1], [952.7, 572.6], [956.9, 581.5], [961, 592.3], [965.3, 607], [967.1, 620], [966.5, 633.2], [964.3, 643.4], [955.9, 667.7], [930.9, 695.3], [921.8, 701.3], [882.8, 716.4], [796.9, 722.6], [705.6, 702.5], [684, 692.4], [661.3, 678.7], [650.4, 670.7], [640.7, 662.1], [624.6, 646.7], [606.7, 624.6], [599.3, 613.5], [593.4, 603.9], [588.2, 594.2]],
        furniture: [
          t.put('outdoorSofa', [806, 668], 0, 1.9, 0.85, { extra: true }),
          t.put('outdoorChair', [742, 636], 110, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [806, 626], 0, 0.9, 0.5, { extra: true }),
          t.put('lantern', [868, 604], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [800, 606],
        stand: { at: [760, 604], heading: 150 },
      }),
    ],
  });
})();

// ───────────────────────────────── C21 · Bilocale 1 · plan-010 ──────────────────────────────────
// The smallest unit, published at a larger drawing scale than the others (76 px/m: bed 122 × 150 px,
// doors 69 px). Front door in the top wall, straight into the living room: hatched entrance strip
// between the kitchen (L-shaped: wall-unit run on the entrance wall, sink run and tall column on the
// left wall) and a built-in coat closet. Dining table for four, corner sofa against the partition,
// TV cabinet along the whole left wall. A hatched vestibule (laundry cupboard at its end) leads to
// the bathroom (window on the cavedio) and opens onto the bedroom. Living room and bedroom share
// one very wide curved terrace with a planted end on the left and a planter along the parapet.
// Same orientation as the published plan (terrace at the bottom = +z).
const C21 = (() => {
  const t = tracer('plan-010', 76, [287.5, 197.5], 0);
  return t.unit({
    id: 'C21',
    name: 'Bilocale 1',
    typology: 'bilocale',
    entrance: { room: 'soggiorno', at: [523.5, 197.5], widthPx: 73, heading: 180, hinge: 'right', marker: [527, 173] },
    shell: [[264, 194], [652, 194], [652, 272], [885, 272], [885, 719], [264, 719]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[652, 160], [885, 160], [885, 272], [652, 272]], label: [765, 215] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con cucina a vista e pranzo, aperta sulla terrazza',
        type: 'soggiorno',
        poly: [[287.5, 197.5], [626, 197.5], [626, 303], [574.5, 303], [574.5, 702.5], [287.5, 702.5]],
        hatch: [[[475, 197.5], [570, 197.5], [570, 254], [475, 254]]],
        doors: [
          t.door('disimpegno', [574.5, 408], 69, 'hinged', { hinge: 'left', swing: 'out' }),
          t.door('terrazza', [465.5, 702.5], 113, 'slider'),
        ],
        windows: [t.win([354, 702.5], [569, 702.5], { to: 'terrazza', curtain: true })],
        furniture: [
          // kitchen: the run on the entrance wall is drawn hatched (wall units) and ends against a thin
          // wall stub (included in its footprint); sink run and tall column on the left wall, closed
          // by a second stub (included in the column)
          t.box('kitchenRun', [300, 211, 475, 254], 180, { hobPx: [392, 232], variant: 'wallUnits' }),
          t.box('kitchenRun', [300, 255, 343, 343], 90, { sinkPx: [321, 284] }),
          t.box('kitchenTall', [300, 343, 343, 398], 90),
          t.box('wardrobe', [570, 210, 614, 300], 270, { builtIn: true }), // coat closet beside the front door
          t.box('diningTable', [416, 307, 467, 394], 90, { seats: 4 }),
          ...t.chairs([[411, 332, 90], [411, 369, 90], [472, 332, 270], [472, 369, 270]]),
          t.box('sofaL', [421.6, 463.8, 566.6, 670.7], 270, { chaise: 'right', seatDepth: 0.97, chaiseWidth: 0.95 }),
          t.box('tvUnit', [300, 400, 328, 689], 90, { tvPx: [312, 574] }),
          t.put('rug', [424, 602], 0, 2.0, 1.6, { extra: true }),
          t.put('coffeeTable', [452, 602], 90, 1.0, 0.55, { extra: true }),
          t.put('pendant', [441.5, 350.5], 90, 0.9, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [403, 480], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [356, 664], 0, 0.5, 0.5, { extra: true }),
          t.put('art', [567, 600], 270, 1.4, 0.04, { extra: true }),
        ],
        hotspot: [376, 440],
        stand: { at: [372, 444], heading: 135 },
        viewpoints: [
          { id: 'cucina', name: 'Cucina', at: [392, 292], heading: 300 },
          { id: 'pranzo', name: 'Zona pranzo', at: [520, 352], heading: 265 },
        ],
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera matrimoniale con armadio a tutta parete, aperta sulla terrazza',
        type: 'camera',
        poly: [[574.5, 455], [865.5, 455], [865.5, 702.5], [574.5, 702.5]],
        doors: [
          t.door('disimpegno', [621.5, 455], 83, 'opening', { full: true }),
          t.door('terrazza', [685.8, 702.5], 112, 'slider'),
        ],
        windows: [t.win([581, 702.5], [796, 702.5], { to: 'terrazza', curtain: true })],
        furniture: [
          t.box('bed', [580, 520, 734, 646], 90),
          t.box('nightstand', [580, 493, 604, 518], 90),
          t.box('nightstand', [580, 650, 604, 676], 90),
          t.box('wardrobe', [810, 462, 853, 690], 270),
          t.put('rug', [738, 583], 90, 2.0, 1.4, { extra: true }),
          t.put('art', [583, 583], 90, 1.2, 0.04, { extra: true }),
          t.put('tableLamp', [592, 505], 0, 0.2, 0.2, { extra: true }),
          t.put('tableLamp', [592, 663], 0, 0.2, 0.2, { extra: true }),
        ],
        hotspot: [772, 584],
        stand: { at: [772, 500], heading: 215 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno con doccia, finestra sul cavedio',
        type: 'bagno',
        floor: 'stone',
        hatched: true,
        poly: [[669, 303], [865.5, 303], [865.5, 455], [669, 455]],
        windows: [t.win([758, 303], [802, 303], { kind: 'window', sill: 1.1, head: 2.2, to: 'cavedio' })],
        furniture: [
          t.box('shower', [677, 319, 741, 366], 180),
          t.box('wc', [767, 317, 795, 355], 180),
          t.box('bidet', [812, 317, 838, 355], 180),
          t.box('vanity', [776, 411, 827, 447], 0),
          t.put('mirror', [801, 448], 0, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [738, 404],
        stand: { at: [716, 410], heading: 60 },
      }),
      t.room({
        id: 'disimpegno',
        name: 'Disimpegno',
        subtitle: 'Filtro della zona notte con armadio lavanderia',
        type: 'disimpegno',
        hatched: true,
        poly: [[574.5, 303], [669, 303], [669, 455], [574.5, 455]],
        doors: [t.door('bagno', [669, 408], 69, 'hinged', { hinge: 'left', swing: 'out' })],
        furniture: [
          t.box('washer', [582, 312, 621, 352], 180),
          t.box('wardrobe', [622, 312, 663, 352], 180, { builtIn: true, variant: 'laundry' }),
        ],
        hotspot: [621, 404],
        stand: { at: [646, 415], heading: 262, fixed: true, pitch: -0.08 }, // the filter between living room, bedroom and bath
      }),
      t.terrace({
        id: 'terrazza',
        name: 'Terrazza',
        subtitle: 'Grande loggia curva su soggiorno e camera',
        outer: [[264, 521.5], [248.4, 544], [236, 561.7], [221.8, 583.2], [212, 598.7], [202.7, 614.8], [192.7, 633.9], [174.2, 677.4], [168.8, 694.9], [164.5, 712.3], [161.7, 734.1], [162.2, 755.1], [164.1, 770.5], [172.4, 797.2], [193.3, 829.4], [208, 844.4], [229.8, 858.8], [245.7, 867.7], [261.8, 875], [293.4, 885.9], [320.9, 893], [346.3, 899], [384.5, 905], [412.3, 907.9], [439.6, 910.2], [466.2, 911.8], [491.9, 912.7], [515, 913.2], [540, 913.3], [566, 913.1], [592.4, 912.6], [618.4, 911.8], [646.2, 910.7], [675, 909.2], [700, 907], [725, 903.8], [751.9, 899.5], [769.8, 896.3], [787.8, 892.7], [808.9, 887.5], [826.4, 882.5], [853.9, 871.8], [877.8, 858.9], [901.6, 840.6], [915.2, 824.3], [925.4, 802.1], [928.2, 784.7], [927.7, 766.9], [925.1, 750.6], [916.6, 725.6], [904.7, 703.2], [895.4, 687.9], [885, 671]],
        inner: [[865.5, 671], [865.5, 702.5], [287.5, 702.5], [287.5, 521.5]],
        planters: [
          { clips: [[[267, 480], [267, 900], [200, 750]], [[100, 636], [300, 636], [200, 750]]], plants: 'shrub' },
          { inner: [[598, 886], [640, 864], [690, 842], [740, 829], [790, 824], [835, 827], [872, 843]], plants: 'mixed' },
        ],
        fins: [[248.4, 544], [236, 561.7], [221.8, 583.2], [212, 598.7], [202.7, 614.8], [192.7, 633.9], [174.2, 677.4], [168.8, 694.9], [164.5, 712.3], [161.7, 734.1], [162.2, 755.1], [172.4, 797.2], [193.3, 829.4], [229.8, 858.8], [245.7, 867.7], [261.8, 875], [346.3, 899], [491.9, 912.7], [646.2, 910.7], [751.9, 899.5], [769.8, 896.3], [787.8, 892.7], [808.9, 887.5], [853.9, 871.8], [901.6, 840.6], [915.2, 824.3], [925.4, 802.1], [928.2, 784.7], [927.7, 766.9], [916.6, 725.6], [904.7, 703.2], [895.4, 687.9]],
        furniture: [
          t.put('outdoorSofa', [332, 794], 90, 1.9, 0.85, { extra: true }),
          t.put('outdoorTable', [402, 794], 90, 0.9, 0.5, { extra: true }),
          t.put('outdoorChair', [452, 838], 300, 0.75, 0.75, { extra: true }),
          t.put('lounger', [556, 804], 180, 0.7, 1.9, { extra: true }),
          t.put('outdoorTable', [604, 762], 0, 0.4, 0.4, { extra: true }),
          t.put('outdoorChair', [811, 760], 180, 0.75, 0.75, { extra: true }),
          t.put('outdoorChair', [873, 760], 180, 0.75, 0.75, { extra: true }),
          t.put('outdoorTable', [843, 806], 0, 0.45, 0.45, { extra: true }),
          t.put('lantern', [292, 742], 0, 0.25, 0.25, { extra: true }),
          t.put('lantern', [772, 742], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [690, 770],
        stand: { at: [676, 772], heading: 180 },
      }),
    ],
  });
})();

// ───────────────────────────────── A39 · Bilocale 2 · plan-011 ──────────────────────────────────
// One-bedroom unit drawn at the same large scale as C21 (76 px/m: doors 67 – 70 px; the bed is drawn
// 1.3 × 2.0 m). Front door on the side of a hatched entrance hall (laundry cupboard at its end) that
// opens onto the living room: lowered hatched band with the kitchen (hob run with wall units on the
// back wall, sink and tall column on the side wall, a narrow table with three chairs as peninsula),
// sofa against the partition, TV on the side wall. A pocket sliding door leads to the bedroom, which
// opens onto a hatched walk-in wardrobe; the bathroom is entered from the wardrobe. Living room and
// bedroom share one oval terrace with planters at both ends and in the middle of the parapet.
// The published plan has the terrace at the top: the layout is turned by 180° (planRotation).
const A39 = (() => {
  const t = tracer('plan-011', 76, [825.5, 889.5], 180);
  return t.unit({
    id: 'A39',
    name: 'Bilocale 2',
    typology: 'bilocale',
    entrance: { room: 'ingresso', at: [385, 769], widthPx: 72, heading: 90, hinge: 'left', marker: [349, 772] },
    shell: [[224, 430], [847, 430], [847, 753], [763, 753], [763, 910], [375, 910], [375, 721], [224, 721]],
    voids: [{ id: 'cavedio', name: 'Cavedio', poly: [[763, 753], [900, 753], [900, 910], [763, 910]], label: [808, 832] }],
    rooms: [
      t.room({
        id: 'soggiorno',
        name: 'Soggiorno',
        subtitle: 'Zona giorno con cucina a vista, aperta sulla terrazza',
        type: 'soggiorno',
        poly: [[245.5, 447.5], [590.5, 447.5], [590.5, 707], [245.5, 707]],
        hatch: [[[245.5, 655], [590.5, 655], [590.5, 707], [245.5, 707]]],
        doors: [
          t.door('camera', [590.5, 655], 67, 'sliding'),
          t.door('terrazza', [425.5, 447.5], 115, 'slider'),
        ],
        windows: [t.win([315, 447.5], [584, 447.5], { to: 'terrazza', curtain: true })],
        furniture: [
          t.box('tvUnit', [258, 460, 300, 544], 90, { tvPx: [269.5, 501.5] }),
          t.box('kitchenTall', [258, 544.5, 300, 588], 90),
          t.box('kitchenRun', [258, 588, 300, 655], 90, { sinkPx: [279, 630.5] }),
          t.box('kitchenRun', [258, 655, 354, 698], 0, { hobPx: [336, 677], variant: 'wallUnits' }),
          // narrow table set against the end of the kitchen run (its lower half is under the hatched band)
          t.box('diningTable', [354, 611, 396, 698], 90, { seats: 3 }),
          ...t.chairs([[375.5, 606, 180], [401, 632.5, 270], [401, 666, 270]]),
          t.box('sofa', [512, 468, 584, 612], 270),
          t.put('rug', [462, 540], 90, 1.9, 1.3, { extra: true }),
          t.put('coffeeTable', [462, 540], 90, 0.9, 0.5, { extra: true }),
          t.put('pendant', [375, 640], 90, 0.8, 0.2, { extra: true, variant: 'linear' }),
          t.put('floorLamp', [498, 475], 0, 0.35, 0.35, { extra: true }),
          t.put('plant', [322, 478], 0, 0.5, 0.5, { extra: true }),
          t.put('art', [582, 540], 270, 1.3, 0.04, { extra: true }),
        ],
        hotspot: [440, 566],
        stand: { at: [470, 642], heading: 330 },
        viewpoints: [{ id: 'cucina', name: 'Cucina', at: [336, 596], heading: 205 }],
      }),
      t.room({
        id: 'camera',
        name: 'Camera',
        subtitle: 'Camera aperta sulla terrazza, con cabina armadio',
        type: 'camera',
        poly: [[590.5, 447.5], [825.5, 447.5], [825.5, 747.5], [755, 747.5], [755, 707], [590.5, 707]],
        doors: [
          t.door('cabina', [692, 707], 112, 'opening', { full: true }),
          t.door('terrazza', [700.5, 447.5], 109, 'slider'),
        ],
        windows: [t.win([597, 447.5], [757, 447.5], { to: 'terrazza', curtain: true })],
        furniture: [
          t.box('bed', [661, 516, 813, 615], 270),
          t.box('nightstand', [790, 487, 813, 509], 270),
          t.box('tvUnit', [597, 539, 603, 610], 90, { variant: 'wall', tvPx: [600, 574.5] }), // slim bar drawn on the partition, facing the bed
          t.box('dresser', [758, 703.5, 814, 735], 0), // white cabinet in the niche beside the walk-in wardrobe
          t.put('rug', [652, 566], 90, 1.6, 1.2, { extra: true }),
          t.put('tableLamp', [801.5, 498], 0, 0.2, 0.2, { extra: true }),
          t.put('art', [810, 566], 270, 1.0, 0.04, { extra: true }),
        ],
        hotspot: [702, 660],
        stand: { at: [632, 664], heading: 35 },
      }),
      t.room({
        id: 'bagno',
        name: 'Bagno',
        subtitle: 'Bagno con doccia, accessibile dalla cabina armadio',
        type: 'bagno',
        floor: 'stone',
        hatched: true,
        poly: [[489.5, 707], [629, 707], [629, 889.5], [489.5, 889.5]],
        furniture: [
          t.box('shower', [498, 710, 550, 775], 90),
          t.box('wc', [498, 795, 539, 821], 90),
          t.box('bidet', [498, 838, 539, 863], 90),
          t.box('vanity', [586, 815, 623, 867], 270),
          t.put('mirror', [622, 841], 270, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [572, 772],
        stand: { at: [580, 780], heading: 250 },
      }),
      t.room({
        id: 'cabina',
        name: 'Cabina armadio',
        subtitle: 'Cabina armadio passante tra camera e bagno',
        type: 'cabina',
        hatched: true,
        poly: [[629, 707], [755, 707], [755, 889.5], [629, 889.5]],
        doors: [t.door('bagno', [629, 758], 68, 'hinged', { hinge: 'right', swing: 'out' })],
        furniture: [
          t.box('wardrobe', [712, 700.5, 748, 842], 270, { builtIn: true }),
          t.box('wardrobe', [636, 842, 748, 877.5], 0, { builtIn: true }),
          t.put('pouf', [678, 812], 0, 0.45, 0.45, { extra: true }),
        ],
        hotspot: [674, 764],
        stand: { at: [672, 742], heading: 150 },
      }),
      t.room({
        id: 'ingresso',
        name: 'Ingresso',
        subtitle: 'Ingresso con armadio lavanderia',
        type: 'ingresso',
        hatched: true,
        poly: [[385, 707], [489.5, 707], [489.5, 889.5], [385, 889.5]],
        doors: [t.door('soggiorno', [439.5, 707], 83, 'opening', { full: true })],
        furniture: [
          t.box('wardrobe', [398, 836, 437, 877.5], 0, { builtIn: true, variant: 'laundry' }),
          t.box('washer', [437, 836, 481, 877.5], 0),
          t.put('mirror', [480, 762], 270, 0.6, 0.03, { extra: true }),
        ],
        hotspot: [440, 760],
        stand: { at: [440, 800], heading: 0 },
      }),
      t.terrace({
        id: 'terrazza',
        name: 'Terrazza',
        subtitle: 'Grande loggia ovale su soggiorno e camera',
        outer: [[224, 561.5], [213.3, 550.3], [200.5, 537.4], [180.5, 515.7], [170.1, 501.1], [156.5, 482.9], [147.8, 467.6], [140, 451.7], [131.6, 427.9], [127.1, 407], [125, 385.4], [125.6, 367.3], [128.2, 349.5], [135.9, 326], [146.8, 307.3], [159.7, 289.9], [172.6, 277.7], [192.2, 262.4], [227.8, 244], [248.8, 233.7], [273.7, 225.7], [299.5, 218.1], [323.9, 211.5], [350.9, 205.9], [367.9, 203.6], [394.9, 200.3], [420.7, 198.3], [446.3, 195.6], [474.2, 194.1], [492, 193.5], [520, 193], [560, 193.2], [600, 194.8], [640, 197.7], [680, 201.9], [705, 205.1], [729.3, 208.8], [756.4, 213.8], [781.5, 221.4], [806.9, 229.3], [831.9, 238.8], [850.7, 247.7], [884.5, 268.2], [900.6, 282.2], [915.2, 297.7], [927.7, 315.4], [936.3, 333.2], [943.2, 351.9], [945.8, 369.6], [946.4, 391.1], [941.3, 415.5], [934.9, 435.9], [928.1, 453.2], [920, 469.2], [906.6, 490.6], [893.7, 508.1], [879.8, 525], [867.6, 538.7], [847, 562]],
        inner: [[825.5, 562], [825.5, 447.5], [245.5, 447.5], [245.5, 561.5]],
        planters: [
          { side: [[232, 150], [232, 600]], keep: [150, 380], plants: 'mixed' },
          { inner: [[448, 214], [478, 232], [515, 252], [555, 268], [600, 275], [645, 269], [685, 255], [720, 240], [750, 230]], plants: 'shrub' },
          { side: [[838, 150], [838, 600]], keep: [920, 380], plants: 'mixed' },
        ],
        fins: [[213.3, 550.3], [200.5, 537.4], [170.1, 501.1], [156.5, 482.9], [147.8, 467.6], [140, 451.7], [131.6, 427.9], [127.1, 407], [125, 385.4], [125.6, 367.3], [128.2, 349.5], [135.9, 326], [159.7, 289.9], [172.6, 277.7], [227.8, 244], [367.9, 203.6], [492, 193.5], [729.3, 208.8], [806.9, 229.3], [850.7, 247.7], [884.5, 268.2], [915.2, 297.7], [927.7, 315.4], [943.2, 351.9], [945.8, 369.6], [941.3, 415.5], [934.9, 435.9], [928.1, 453.2], [920, 469.2], [906.6, 490.6], [893.7, 508.1], [879.8, 525], [867.6, 538.7]],
        furniture: [
          t.put('outdoorSofa', [290, 332], 90, 1.9, 0.85, { extra: true }),
          t.put('outdoorTable', [360, 332], 90, 0.9, 0.5, { extra: true }),
          t.put('outdoorChair', [424, 292], 240, 0.75, 0.75, { extra: true }),
          t.put('lounger', [800, 330], 0, 0.7, 1.9, { extra: true }),
          t.put('outdoorTable', [752, 290], 0, 0.4, 0.4, { extra: true }),
          t.put('lantern', [254, 414], 0, 0.25, 0.25, { extra: true }),
          t.put('lantern', [560, 304], 0, 0.25, 0.25, { extra: true }),
        ],
        hotspot: [536, 352],
        stand: { at: [536, 372], heading: 0 },
      }),
    ],
  });
})();

// ───────────────────────────────────────── shared spaces ────────────────────────────────────────
// The site publishes NO plans of the 7 shared services: it describes them and shows three renders
// (the rooftop lounge, the pergola at sunset, the Technogym gym). The layouts below are OUR plausible
// plans, consistent with the building and with those renders:
//   • the rooms on the façade end in a CONVEX GLAZED BOW towards +z (the trunks are round): a
//     sampled polyline with one `glazing` Window per segment, sliders in the middle of a segment;
//   • the two roof spaces (rooftop garden, putting green) are discs — the roof of a trunk — with a
//     glazed arrival pavilion at the back (−z) and the open-air zones towards the view (+z). Their
//     zones are separate open-air rooms joined by `opening` doors, so each has its own hotspot and
//     standing point; the edges they share are open (planters only), `railing` is the roof edge;
//   • rooms[0] is always the main room of the service (the one you land in).
// Every shared space carries `indicative: true`: layout and sizes are never to be shown as facts.

/** Convex bow through (x0, z) and (x1, z) bulging `sag` metres towards +z. */
function bowFront(x0, x1, z, sag) {
  const half = (x1 - x0) / 2;
  const R = (half * half + sag * sag) / (2 * sag);
  const cx = (x0 + x1) / 2;
  const cz = z + sag - R;
  const ang = (x) => Math.asin((x - cx) / R);
  const at = (t, inset = 0) => [round(cx + (R - inset) * Math.sin(t)), round(cz + (R - inset) * Math.cos(t))];
  return {
    R,
    /** z of the front at x */
    zAt: (x) => round(cz + Math.sqrt(R * R - (x - cx) * (x - cx))),
    /** the front between xa and xb sampled left → right in n equal segments */
    pts: (xa, xb, n) => Array.from({ length: n + 1 }, (_, i) => at(ang(xa) + ((ang(xb) - ang(xa)) * i) / n)),
    /** degrees from the axis of the bow of the radial through x (+ = towards +x) */
    deg: (x) => (ang(x) * 180) / Math.PI,
    /** { x, z, rot }: `inset` metres inside the front on the radial at `deg`, facing the glazing */
    polar: (deg, inset) => {
      const p = at((deg * Math.PI) / 180, inset);
      return { x: p[0], z: p[1], rot: round(180 - deg) };
    },
  };
}
/** One floor-to-ceiling `glazing` Window per segment of a sampled front (`skip` = solid segments). */
const glaze = (front, extra = {}, skip = []) =>
  front
    .slice(0, -1)
    .map((a, i) => ({ a, b: front[i + 1], kind: 'glazing', ...extra }))
    .filter((_, i) => !skip.includes(i));
/** Middle of segment i of a sampled front. */
const midOf = (front, i) => [round((front[i][0] + front[i + 1][0]) / 2), round((front[i][1] + front[i + 1][1]) / 2)];
/** Point of a roof disc centred on the origin: heading `deg` (0 = −z, clockwise), radius r. */
const onRing = (deg, r) => [round(Math.sin((deg * Math.PI) / 180) * r), round(-Math.cos((deg * Math.PI) / 180) * r)];
/** { x, z, rot } on a roof disc, facing outwards. */
const ringAt = (deg, r) => ({ x: onRing(deg, r)[0], z: onRing(deg, r)[1], rot: deg });
/** Arc of a roof disc from heading a0 to a1 (n segments); p0 / p1 force the exact end vertices. */
const ringArc = (r, a0, a1, n, p0, p1) => {
  const a = arcPoints(0, 0, r, a0, a1, n);
  if (p0) a[0] = p0;
  if (p1) a[n] = p1;
  return a;
};
/** Planter band between radii r0 < r1 of a roof disc, from heading a0 to a1. */
const ringBand = (a0, a1, r0, r1, n = Math.max(2, Math.round(Math.abs(a1 - a0) / 6))) => [...arcPoints(0, 0, r1, a0, a1, n), ...arcPoints(0, 0, r0, a1, a0, n)];
/** Shared space: welds the T-junctions of its rooms like the traced units. */
const sharedSpace = ({ rooms, ...rest }) => ({
  kind: 'shared',
  planRef: null,
  planRotation: 0,
  indicative: true,
  ...rest,
  rooms: weldRooms(rooms.map(({ rect, ...r }) => (rect ? { ...r, poly: rectPoly(rect) } : r))),
});

// ── Living room / Lobby ─ "Ospitalità di prima classe": staffed reception + residents' living room.
// "Una piazza sopraelevata aperta verso la città … grandi vetrate trasparenti": a 20 m glazed bow.
const LOBBY = (() => {
  const F = bowFront(0, 20, 9.0, 2.6);
  const X = 11.5; // screen wall between the reception hall and the living room
  const fl = F.pts(0, X, 5);
  const fr = F.pts(X, 20, 4);
  const door = midOf(fl, 2); // entrance portal in the middle of the reception front
  const t = F.deg(door[0]);
  const out = [Math.sin((t * Math.PI) / 180), Math.cos((t * Math.PI) / 180)];
  return sharedSpace({
    id: 'lobby',
    service: 'lobby',
    name: 'Living room / Lobby',
    ceiling: 3.95, // under the soffit of the base storey modelled by the building (4.1 m; the space is staged 5 cm above the plaza)
    entrance: { room: 'lobby', at: door, width: 1.9, heading: round((360 - t) % 360), hinge: 'right', marker: [round(door[0] + out[0] * 1.0), round(door[1] + out[1] * 1.0)] },
    rooms: [
      {
        id: 'lobby',
        name: 'Lobby',
        subtitle: 'Reception e accoglienza',
        type: 'lobby',
        floor: 'stone',
        poly: [[0, 0], [X, 0], ...[...fl].reverse()],
        doors: [{ to: 'living', at: [X, 7.4], width: 7.8, kind: 'opening', full: true }],
        windows: glaze(fl, {}, [2]),
        furniture: [
          { kind: 'marbleWall', x: 6.3, z: 0.19, rot: 180, w: 9.6, d: 0.06 },
          { kind: 'console', x: 6.0, z: 0.42, rot: 180, w: 2.4, d: 0.4, variant: 'credenza' },
          { kind: 'reception', x: 6.0, z: 2.2, rot: 0, w: 3.8, d: 0.9 },
          { kind: 'officeChair', x: 5.1, z: 1.3, rot: 180, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 6.9, z: 1.3, rot: 180, w: 0.6, d: 0.6 },
          { kind: 'pendant', x: 6.0, z: 2.2, rot: 0, w: 3.0, d: 0.3, variant: 'linear' },
          // waiting corner on the left wall
          { kind: 'sofa', x: 0.68, z: 5.2, rot: 90, w: 2.4, d: 0.95 },
          { kind: 'coffeeTable', x: 1.95, z: 5.2, rot: 90, w: 1.2, d: 0.6 },
          { kind: 'armchair', x: 3.25, z: 4.5, rot: 270, w: 0.85, d: 0.85, variant: 'burgundy' },
          { kind: 'armchair', x: 3.25, z: 5.9, rot: 270, w: 0.85, d: 0.85, variant: 'burgundy' },
          { kind: 'rug', x: 1.95, z: 5.2, rot: 90, w: 3.4, d: 3.6 },
          { kind: 'floorLamp', x: 0.55, z: 3.6, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'art', x: 0.19, z: 1.9, rot: 90, w: 1.6, d: 0.04 },
          { kind: 'plant', x: 0.75, z: 0.75, rot: 0, w: 0.7, d: 0.7, variant: 'tree' },
          // bench against the boiserie screen
          { kind: 'boiserie', x: 11.41, z: 1.75, rot: 270, w: 3.2, d: 0.05 },
          { kind: 'bench', x: 10.95, z: 1.75, rot: 270, w: 2.4, d: 0.5 },
          // greenery either side of the entrance
          { kind: 'plant', x: 3.5, z: 9.5, rot: 0, w: 0.8, d: 0.8, variant: 'tree' },
          { kind: 'plant', x: 7.9, z: 10.3, rot: 0, w: 0.8, d: 0.8, variant: 'tree' },
          { kind: 'pendant', x: 5.8, z: 6.6, rot: 0, w: 1.6, d: 1.6, variant: 'cluster' },
        ],
        hotspot: [6.0, 5.0],
        stand: { at: [6.3, 7.4], heading: 355 },
        viewpoints: [{ id: 'reception', name: 'Reception', at: [6.0, 4.0], heading: 0 }],
      },
      {
        id: 'living',
        name: 'Living room',
        subtitle: 'Il salotto dei residenti',
        type: 'common',
        poly: [[X, 0], [20, 0], ...[...fr].reverse()],
        windows: glaze(fr),
        furniture: [
          { kind: 'bookshelf', x: 11.78, z: 1.75, rot: 90, w: 3.2, d: 0.4 },
          // conversation group by the back wall
          { kind: 'sofa', x: 16.0, z: 0.68, rot: 180, w: 2.8, d: 0.95 },
          { kind: 'coffeeTable', x: 16.0, z: 2.15, rot: 0, w: 1.4, d: 0.75 },
          { kind: 'armchair', x: 15.15, z: 3.6, rot: 0, w: 0.85, d: 0.85 },
          { kind: 'armchair', x: 16.85, z: 3.6, rot: 0, w: 0.85, d: 0.85 },
          { kind: 'rug', x: 16.0, z: 2.2, rot: 0, w: 4.0, d: 3.6 },
          { kind: 'floorLamp', x: 14.1, z: 0.55, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'sideTable', x: 17.9, z: 0.6, rot: 0, w: 0.5, d: 0.5 },
          { kind: 'tableLamp', x: 17.9, z: 0.6, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'plant', x: 19.25, z: 0.75, rot: 0, w: 0.7, d: 0.7, variant: 'tree' },
          { kind: 'pendant', x: 16.0, z: 2.2, rot: 0, w: 1.2, d: 1.2 },
          // console on the side wall
          { kind: 'console', x: 19.62, z: 4.9, rot: 270, w: 1.8, d: 0.4 },
          { kind: 'art', x: 19.81, z: 4.9, rot: 270, w: 1.4, d: 0.04 },
          // two sofas face to face by the glazing
          { kind: 'sofa', x: 13.9, z: 7.4, rot: 90, w: 2.6, d: 0.95 },
          { kind: 'sofa', x: 17.7, z: 7.4, rot: 270, w: 2.6, d: 0.95 },
          { kind: 'coffeeTable', x: 15.8, z: 7.4, rot: 90, w: 1.4, d: 0.8 },
          { kind: 'pouf', x: 15.2, z: 9.3, rot: 0, w: 0.55, d: 0.55 },
          { kind: 'pouf', x: 16.4, z: 9.3, rot: 0, w: 0.55, d: 0.55 },
          { kind: 'rug', x: 15.8, z: 7.4, rot: 90, w: 3.6, d: 5.0 },
          { kind: 'pendant', x: 15.8, z: 7.4, rot: 0, w: 1.2, d: 1.2 },
          { kind: 'plant', x: 19.1, z: 8.2, rot: 0, w: 0.8, d: 0.8, variant: 'tree' },
        ],
        hotspot: [15.8, 5.0],
        stand: { at: [15.8, 5.0], heading: 165 },
        viewpoints: [{ id: 'vetrata', name: 'Vetrata', at: [15.8, 9.9], heading: 180 }],
      },
    ],
  });
})();

// ── Coworking ─ "Open space condiviso per lavoro, riunioni e studio, flessibile e attrezzato".
const COWORKING = (() => {
  const F = bowFront(0, 16, 7.5, 2.0);
  const front = F.pts(0, 16, 8);
  const desks = [];
  for (const [cx, zs] of [
    [6.9, [5.0, 6.4, 7.8]],
    [10.9, [5.0, 6.4, 7.8]],
  ]) {
    for (const z of zs) {
      desks.push({ kind: 'coworkDesk', x: cx - 0.35, z, rot: 270, w: 1.4, d: 0.7 });
      desks.push({ kind: 'officeChair', x: cx - 1.1, z, rot: 90, w: 0.6, d: 0.6 });
      desks.push({ kind: 'coworkDesk', x: cx + 0.35, z, rot: 90, w: 1.4, d: 0.7 });
      desks.push({ kind: 'officeChair', x: cx + 1.1, z, rot: 270, w: 0.6, d: 0.6 });
    }
  }
  return sharedSpace({
    id: 'coworking',
    service: 'coworking',
    name: 'Coworking',
    ceiling: 3.0, // the upper base storey is 3.05 m clear in the building model
    entrance: { room: 'open-space', at: [8.3, 0], width: 1.2, heading: 180, hinge: 'right' },
    rooms: [
      {
        id: 'open-space',
        name: 'Open space',
        subtitle: 'Postazioni condivise',
        type: 'coworking',
        poly: [[5.2, 0], [11.4, 0], [11.4, 3.6], [16, 3.6], ...[...front].reverse(), [0, 4.2], [5.2, 4.2]],
        doors: [{ to: 'area-break', at: [13.6, 3.6], width: 3.6, kind: 'opening', full: true }],
        windows: glaze(front),
        furniture: [
          ...desks,
          // personal lockers by the entrance
          { kind: 'lockerWall', x: 11.09, z: 1.6, rot: 270, w: 2.4, d: 0.45 },
          { kind: 'plant', x: 5.75, z: 0.6, rot: 0, w: 0.6, d: 0.6 },
          // lounge corner
          { kind: 'sofa', x: 2.5, z: 4.78, rot: 180, w: 2.2, d: 0.9 },
          { kind: 'coffeeTable', x: 2.5, z: 5.95, rot: 0, w: 1.1, d: 0.6 },
          { kind: 'armchair', x: 1.55, z: 7.0, rot: 20, w: 0.8, d: 0.8 },
          { kind: 'armchair', x: 3.45, z: 7.0, rot: 340, w: 0.8, d: 0.8 },
          { kind: 'rug', x: 2.5, z: 6.0, rot: 0, w: 3.6, d: 3.0 },
          { kind: 'bookshelf', x: 4.55, z: 4.44, rot: 180, w: 1.0, d: 0.35 },
          { kind: 'floorLamp', x: 0.6, z: 4.7, rot: 0, w: 0.4, d: 0.4 },
          // touch-down table
          { kind: 'diningTable', x: 14.3, z: 5.3, rot: 0, w: 2.0, d: 0.8, variant: 'high', seats: 4 },
          { kind: 'stool', x: 13.8, z: 4.6, rot: 180, w: 0.4, d: 0.4 },
          { kind: 'stool', x: 14.8, z: 4.6, rot: 180, w: 0.4, d: 0.4 },
          { kind: 'stool', x: 13.8, z: 6.0, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'stool', x: 14.8, z: 6.0, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'plant', x: 15.15, z: 6.85, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'pendant', x: 6.9, z: 6.4, rot: 90, w: 4.0, d: 0.2, variant: 'linear' },
          { kind: 'pendant', x: 10.9, z: 6.4, rot: 90, w: 4.0, d: 0.2, variant: 'linear' },
        ],
        hotspot: [8.9, 4.4],
        stand: { at: [8.9, 2.6], heading: 180 },
        viewpoints: [{ id: 'lounge', name: 'Angolo lounge', at: [4.4, 6.2], heading: 250 }],
      },
      {
        id: 'sala-riunioni',
        name: 'Sala riunioni',
        subtitle: 'Per riunioni e videochiamate',
        type: 'coworking',
        rect: [0, 0, 5.2, 4.2],
        doors: [{ to: 'open-space', at: [5.2, 3.55], width: 0.9, kind: 'hinged', hinge: 'left', swing: 'out' }],
        windows: [{ a: [5.2, 0.4], b: [5.2, 2.9], kind: 'fixed', sill: 0, head: 2.4 }],
        furniture: [
          { kind: 'meetingTable', x: 2.6, z: 2.1, rot: 0, w: 3.0, d: 1.2, seats: 7 },
          { kind: 'officeChair', x: 1.6, z: 1.15, rot: 180, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 2.6, z: 1.15, rot: 180, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 3.6, z: 1.15, rot: 180, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 1.6, z: 3.05, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 2.6, z: 3.05, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 3.6, z: 3.05, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'officeChair', x: 4.5, z: 2.1, rot: 270, w: 0.6, d: 0.6 },
          { kind: 'tvUnit', x: 0.2, z: 2.1, rot: 90, w: 1.6, d: 0.08, variant: 'wall' },
          { kind: 'pendant', x: 2.6, z: 2.1, rot: 0, w: 2.4, d: 0.2, variant: 'linear' },
          { kind: 'plant', x: 0.6, z: 3.7, rot: 0, w: 0.5, d: 0.5 },
        ],
        hotspot: [2.6, 2.1],
        stand: { at: [4.5, 3.5], heading: 285 },
      },
      {
        id: 'area-break',
        name: 'Area break',
        subtitle: 'Caffè e pausa',
        type: 'common',
        rect: [11.4, 0, 4.6, 3.6],
        furniture: [
          { kind: 'kitchenRun', x: 13.3, z: 0.48, rot: 180, w: 3.0, d: 0.62, sink: -0.8 },
          { kind: 'fridge', x: 15.35, z: 0.51, rot: 180, w: 0.7, d: 0.68 },
          // high counter along the side wall
          { kind: 'diningTable', x: 15.62, z: 2.3, rot: 270, w: 1.7, d: 0.6, variant: 'high', seats: 2 },
          { kind: 'stool', x: 15.02, z: 1.9, rot: 90, w: 0.4, d: 0.4 },
          { kind: 'stool', x: 15.02, z: 2.7, rot: 90, w: 0.4, d: 0.4 },
          { kind: 'pendant', x: 15.62, z: 2.3, rot: 90, w: 1.3, d: 0.2, variant: 'linear' },
          // sofa for the coffee break
          { kind: 'sofa', x: 11.93, z: 2.1, rot: 90, w: 1.6, d: 0.85 },
          { kind: 'coffeeTable', x: 12.85, z: 2.1, rot: 0, w: 0.5, d: 0.5, variant: 'round' },
          { kind: 'art', x: 11.49, z: 2.1, rot: 90, w: 1.2, d: 0.04 },
          { kind: 'plant', x: 11.76, z: 3.24, rot: 0, w: 0.5, d: 0.5 },
        ],
        hotspot: [13.6, 2.0],
        stand: { at: [13.7, 2.7], heading: 345 },
      },
    ],
  });
})();

// ── Palestra ─ "In partnership con Technogym … vetrate sul giardino": the cardio row faces the bow
// behind sheer curtains, the back wall is timber with vertical light bars (as in the render).
const PALESTRA = (() => {
  const F = bowFront(0, 17, 7.0, 2.2);
  const X = 11.8; // glazed partition of the class studio
  const fl = F.pts(0, X, 6);
  const fr = F.pts(X, 17, 3);
  const zX = F.zAt(X);
  const mats = [];
  for (const x of [12.95, 14.4, 15.85]) for (const z of [2.7, 5.2]) mats.push({ kind: 'mat', x, z, rot: 0, w: 0.65, d: 1.8 });
  return sharedSpace({
    id: 'palestra',
    service: 'palestra',
    name: 'Palestra',
    ceiling: 3.0,
    entrance: { room: 'sala-attrezzi', at: [10.6, 0], width: 1.1, heading: 180, hinge: 'left' },
    rooms: [
      {
        id: 'sala-attrezzi',
        name: 'Sala attrezzi',
        subtitle: 'Cardio e forza Technogym',
        type: 'palestra',
        poly: [[4.6, 0], [X, 0], ...[...fl].reverse(), [0, 3.4], [4.6, 3.4]],
        doors: [{ to: 'sala-corsi', at: [X, 4.4], width: 1.6, kind: 'sliding' }],
        windows: [...glaze(fl, { curtain: true }), { a: [X, 0.4], b: [X, 3.3], kind: 'fixed' }, { a: [X, 5.5], b: [X, round(zX - 0.4)], kind: 'fixed' }],
        furniture: [
          // cardio row, radial to the bow
          { kind: 'treadmill', ...F.polar(-22, 2.0), w: 0.9, d: 2.0, variant: 'technogym' },
          { kind: 'treadmill', ...F.polar(-16, 2.0), w: 0.9, d: 2.0, variant: 'technogym' },
          { kind: 'elliptical', ...F.polar(-10, 1.95), w: 0.75, d: 1.9, variant: 'technogym' },
          { kind: 'elliptical', ...F.polar(-4, 1.95), w: 0.75, d: 1.9, variant: 'technogym' },
          { kind: 'bike', ...F.polar(2, 1.6), w: 0.6, d: 1.2, variant: 'technogym' },
          { kind: 'bike', ...F.polar(8, 1.6), w: 0.6, d: 1.2, variant: 'technogym' },
          // strength corner against the timber wall
          { kind: 'boiserie', x: 7.3, z: 0.19, rot: 180, w: 5.0, d: 0.05, variant: 'lightBars' },
          { kind: 'weights', x: 6.4, z: 0.5, rot: 180, w: 2.4, d: 0.55, variant: 'rack' },
          { kind: 'bench', x: 5.9, z: 2.3, rot: 180, w: 0.5, d: 1.3, variant: 'gym' },
          { kind: 'bench', x: 7.5, z: 2.3, rot: 180, w: 0.5, d: 1.3, variant: 'gym' },
          { kind: 'mat', x: 6.7, z: 2.3, rot: 0, w: 3.4, d: 2.2, variant: 'rubber' },
          { kind: 'weights', x: 9.1, z: 0.46, rot: 180, w: 1.2, d: 0.5, variant: 'kettlebells' },
          // mirror wall and stretching mats
          { kind: 'mirror', x: 2.3, z: 3.48, rot: 180, w: 3.8, d: 0.04 },
          { kind: 'mat', x: 1.2, z: 4.2, rot: 90, w: 0.65, d: 1.8 },
          { kind: 'pouf', x: 3.4, z: 4.05, rot: 0, w: 0.65, d: 0.65, variant: 'gymBall' },
          { kind: 'console', x: 0.4, z: 5.2, rot: 90, w: 1.2, d: 0.4, variant: 'towels' },
        ],
        hotspot: [7.6, 4.6],
        stand: { at: [8.6, 3.6], heading: 195 },
        viewpoints: [{ id: 'cardio', name: 'Cardio', at: [5.2, 5.0], heading: 150 }],
      },
      {
        id: 'sala-corsi',
        name: 'Sala corsi',
        subtitle: 'Yoga, pilates e corpo libero',
        type: 'palestra',
        poly: [[X, 0], [17, 0], ...[...fr].reverse()],
        windows: glaze(fr, { curtain: true }),
        furniture: [
          { kind: 'mirror', x: 14.4, z: 0.19, rot: 180, w: 4.6, d: 0.04 },
          ...mats,
          { kind: 'bookshelf', x: 16.66, z: 1.6, rot: 270, w: 1.6, d: 0.35, variant: 'props' },
          { kind: 'pouf', x: 16.2, z: 6.3, rot: 0, w: 0.65, d: 0.65, variant: 'gymBall' },
          { kind: 'plant', x: 12.45, z: 7.8, rot: 0, w: 0.6, d: 0.6 },
        ],
        hotspot: [14.4, 4.0],
        stand: { at: [14.4, 3.95], heading: 160 },
      },
      {
        id: 'spogliatoio',
        name: 'Spogliatoio',
        subtitle: 'Armadietti e docce',
        type: 'common',
        floor: 'stone',
        rect: [0, 0, 4.6, 3.4],
        doors: [{ to: 'sala-attrezzi', at: [4.6, 2.5], width: 0.9, kind: 'hinged', hinge: 'right', swing: 'out' }],
        furniture: [
          { kind: 'lockerWall', x: 0.42, z: 1.7, rot: 90, w: 2.8, d: 0.5 },
          { kind: 'bench', x: 1.75, z: 1.7, rot: 90, w: 1.8, d: 0.4 },
          { kind: 'shower', x: 3.05, z: 0.62, rot: 180, w: 0.9, d: 0.9 },
          { kind: 'shower', x: 4.03, z: 0.62, rot: 180, w: 0.9, d: 0.9 },
          { kind: 'vanity', x: 2.9, z: 3.08, rot: 0, w: 1.4, d: 0.5 },
          { kind: 'mirror', x: 2.9, z: 3.32, rot: 0, w: 1.2, d: 0.04 },
        ],
        hotspot: [2.9, 1.9],
        stand: { at: [3.1, 2.0], heading: 265 },
      },
    ],
  });
})();

// ── Area relax ─ "Uno spazio raffinato per il silenzio e il relax, con aromi delicati".
const RELAX = (() => {
  const F = bowFront(0, 12, 6.0, 1.8);
  const X = 6.4;
  const fl = F.pts(0, X, 4);
  const fr = F.pts(X, 12, 3);
  const bed = (deg) => ({ kind: 'daybed', ...F.polar(deg, 1.9), w: 0.9, d: 2.0 });
  const side = (deg) => ({ kind: 'sideTable', ...F.polar(deg, 1.3), w: 0.4, d: 0.4 });
  return sharedSpace({
    id: 'relax',
    service: 'relax',
    name: 'Area relax',
    ceiling: 3.0,
    entrance: { room: 'lounge', at: [1.7, 0], width: 1.0, heading: 180, hinge: 'right' },
    rooms: [
      {
        id: 'lounge',
        name: 'Area relax',
        subtitle: 'Tisaneria e lettura',
        type: 'relax',
        poly: [[0, 0], [X, 0], ...[...fl].reverse()],
        doors: [{ to: 'sala-silenzio', at: [X, 2.6], width: 1.0, kind: 'sliding' }],
        windows: glaze(fl, { curtain: true }),
        furniture: [
          // tisaneria
          { kind: 'bar', x: 0.5, z: 2.8, rot: 90, w: 2.2, d: 0.6, variant: 'tisaneria' },
          { kind: 'stool', x: 1.25, z: 2.3, rot: 270, w: 0.4, d: 0.4 },
          { kind: 'stool', x: 1.25, z: 3.3, rot: 270, w: 0.4, d: 0.4 },
          { kind: 'tableLamp', x: 0.45, z: 1.95, rot: 0, w: 0.25, d: 0.25 },
          // sofa by the back wall
          { kind: 'sofa', x: 4.5, z: 0.66, rot: 180, w: 2.4, d: 0.9 },
          { kind: 'coffeeTable', x: 4.5, z: 1.8, rot: 0, w: 1.1, d: 0.6 },
          { kind: 'rug', x: 4.5, z: 1.5, rot: 0, w: 3.2, d: 2.4 },
          { kind: 'floorLamp', x: 3.0, z: 0.5, rot: 0, w: 0.4, d: 0.4 },
          // reading armchairs towards the glazing
          { kind: 'armchair', x: 2.2, z: 5.5, rot: 195, w: 0.85, d: 0.85 },
          { kind: 'armchair', x: 4.2, z: 5.9, rot: 170, w: 0.85, d: 0.85 },
          { kind: 'sideTable', x: 3.2, z: 5.9, rot: 0, w: 0.45, d: 0.45 },
          { kind: 'lantern', x: 3.2, z: 5.9, rot: 0, w: 0.25, d: 0.25 },
          { kind: 'bookshelf', x: 6.14, z: 5.0, rot: 270, w: 2.6, d: 0.35 },
          { kind: 'plant', x: 0.7, z: 5.2, rot: 0, w: 0.7, d: 0.7, variant: 'tree' },
          { kind: 'pendant', x: 4.5, z: 1.8, rot: 0, w: 0.9, d: 0.9 },
        ],
        hotspot: [3.3, 3.6],
        stand: { at: [3.3, 3.4], heading: 190 },
      },
      {
        id: 'sala-silenzio',
        name: 'Sala del silenzio',
        subtitle: 'Daybed affacciati sul verde',
        type: 'relax',
        poly: [[X, 0], [12, 0], ...[...fr].reverse()],
        windows: glaze(fr, { curtain: true }),
        furniture: [
          bed(8),
          bed(17),
          bed(26),
          side(12.5),
          side(21.5),
          { kind: 'lantern', ...F.polar(12.5, 1.3), w: 0.2, d: 0.2 },
          { kind: 'lantern', ...F.polar(21.5, 1.3), w: 0.2, d: 0.2 },
          // aromas on the back wall
          { kind: 'boiserie', x: 9.2, z: 0.19, rot: 180, w: 5.0, d: 0.05 },
          { kind: 'console', x: 8.6, z: 0.42, rot: 180, w: 1.8, d: 0.4, variant: 'aromi' },
          { kind: 'tableLamp', x: 8.0, z: 0.42, rot: 0, w: 0.25, d: 0.25 },
          { kind: 'armchair', x: 11.1, z: 1.1, rot: 225, w: 0.85, d: 0.85 },
          { kind: 'floorLamp', x: 11.5, z: 0.5, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'plant', x: 11.35, z: 3.2, rot: 0, w: 0.7, d: 0.7, variant: 'tree' },
          { kind: 'rug', x: 9.0, z: 3.0, rot: 0, w: 3.6, d: 2.2 },
        ],
        hotspot: [8.8, 3.0],
        stand: { at: [8.2, 2.3], heading: 160 },
      },
    ],
  });
})();

// ── Locker ─ "Ritiro e custodia di acquisti online e spesa in locali sicuri, controllati ogni giorno".
const LOCKER = (() => {
  const F = bowFront(0, 9, 5.6, 1.1);
  const X = 5.6;
  const fl = F.pts(0, X, 3);
  const fr = F.pts(X, 9, 2);
  return sharedSpace({
    id: 'locker',
    service: 'locker',
    name: 'Locker',
    ceiling: 3.0,
    entrance: { room: 'locker', at: [2.6, 0], width: 1.1, heading: 180, hinge: 'right' },
    rooms: [
      {
        id: 'locker',
        name: 'Locker',
        subtitle: 'Ritiro pacchi 24 ore su 24',
        type: 'locker',
        floor: 'stone',
        poly: [[0, 0], [X, 0], ...[...fl].reverse()],
        doors: [{ to: 'custodia', at: [X, 4.7], width: 1.0, kind: 'sliding' }],
        windows: glaze(fl),
        furniture: [
          { kind: 'lockerWall', x: 0.42, z: 2.7, rot: 90, w: 4.4, d: 0.5, variant: 'parcel' },
          { kind: 'lockerWall', x: 4.5, z: 0.42, rot: 180, w: 1.8, d: 0.5, variant: 'parcel' },
          { kind: 'lockerWall', x: 5.29, z: 2.4, rot: 270, w: 2.2, d: 0.5, variant: 'parcel' },
          { kind: 'console', x: 2.9, z: 3.0, rot: 0, w: 1.6, d: 0.7, variant: 'packing' },
          { kind: 'bench', x: 2.6, z: 5.3, rot: 0, w: 1.6, d: 0.45 },
          { kind: 'plant', x: 4.95, z: 5.85, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'pendant', x: 2.9, z: 3.0, rot: 0, w: 1.4, d: 0.2, variant: 'linear' },
        ],
        hotspot: [2.9, 4.2],
        stand: { at: [2.3, 1.5], heading: 150 },
      },
      {
        id: 'custodia',
        name: 'Custodia spesa',
        subtitle: 'Armadietti refrigerati',
        type: 'locker',
        floor: 'stone',
        poly: [[X, 0], [9, 0], ...[...fr].reverse()],
        windows: glaze(fr, { kind: 'window', sill: 1.5, head: 2.5 }),
        furniture: [
          { kind: 'lockerWall', x: 8.58, z: 2.6, rot: 270, w: 4.4, d: 0.5, variant: 'refrigerated' },
          { kind: 'lockerWall', x: 6.8, z: 0.42, rot: 180, w: 2.0, d: 0.5, variant: 'refrigerated' },
          { kind: 'bench', x: 6.0, z: 2.5, rot: 90, w: 1.4, d: 0.4 },
          { kind: 'console', x: 6.9, z: 5.75, rot: 0, w: 1.4, d: 0.45, variant: 'trolley' },
        ],
        hotspot: [7.2, 3.2],
        stand: { at: [7.1, 3.6], heading: 40 },
      },
    ],
  });
})();

// ── Rooftop garden ─ "Una grande terrazza a 40 m da terra: solarium, aria aperta, lounge e location
// per feste ed eventi … salotti all'aperto, ombrelloni e verde, accanto agli spazi vetrati comuni …
// terrazza con pergola". A roof disc: glazed pavilion at the back, lounge towards the view, the
// pergola on one side and the solarium on the other.
const ROOFTOP = (() => {
  const R = 11.4; // roof disc (the roof of a trunk)
  const HX = 6; // half width of the pavilion = position of the two green dividers
  const ZC = round(Math.sqrt(R * R - HX * HX)); // where x = ±HX meets the roof edge
  const aC = (Math.asin(HX / R) * 180) / Math.PI;
  const ZF = -3.5; // chord of the pavilion's glazed bow
  const F = bowFront(-HX, HX, ZF, 1.6);
  const bow = F.pts(-HX, HX, 6);
  const RR = R - 0.12; // railing
  const P0 = 10.55; // planter band along the roof edge
  const P1 = 11.2;
  const zP = (r) => Math.sqrt(r * r - HX * HX);
  const hd = (x, z) => ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
  // planted tips of the two side crescents (where they narrow to nothing)
  const tip = (sx, z0, front) => {
    const zEnd = zP(P1) * (front ? 1 : -1);
    const xa = -Math.sqrt(P1 * P1 - z0 * z0);
    const a0 = hd(sx * HX, zEnd);
    const a1 = hd(-sx * xa, z0);
    return [[sx * HX, z0], [sx * HX, round(zEnd)], ...arcPoints(0, 0, P1, a0, a1, 5).slice(1)];
  };
  const hedge = (sx, z0, z1, wdt = 0.42) => [[sx * HX, z0], [sx * (HX + wdt), z0], [sx * (HX + wdt), z1], [sx * HX, z1]];
  const hedgeIn = (sx, z0, z1, wdt = 0.42) => [[sx * HX, z0], [sx * (HX - wdt), z0], [sx * (HX - wdt), z1], [sx * HX, z1]];
  const lounger = (deg) => ({ kind: 'lounger', ...ringAt(deg, 8.85), w: 0.7, d: 2.0 });
  return sharedSpace({
    id: 'rooftop',
    service: 'rooftop',
    name: 'Rooftop garden',
    ceiling: 3.2,
    entrance: { room: 'sala-panoramica', at: [0, -ZC], width: 1.4, heading: 180, hinge: 'right' },
    rooms: [
      {
        id: 'lounge',
        name: 'Lounge',
        subtitle: 'I salotti all’aperto',
        type: 'rooftop',
        floor: 'paving',
        poly: [...bow, ...ringArc(R, 180 - aC, 180 + aC, 13, [HX, ZC], [-HX, ZC])],
        railing: arcPoints(0, 0, RR, 180 - aC + 0.3, 180 + aC - 0.3, 13),
        doors: [
          { to: 'pergola', at: [-HX, 4.6], width: 2.6, kind: 'opening', full: true },
          { to: 'solarium', at: [HX, 4.6], width: 2.6, kind: 'opening', full: true },
        ],
        planters: [
          { poly: ringBand(151, 171, P0, P1), height: 0.55, plants: 'lavender' },
          { poly: ringBand(189, 209, P0, P1), height: 0.55, plants: 'lavender' },
          { poly: hedgeIn(-1, -3.3, 3.2), height: 0.7, plants: 'shrub' },
          { poly: hedgeIn(-1, 6.0, 9.2), height: 0.7, plants: 'shrub' },
          { poly: hedgeIn(1, -3.3, 3.2), height: 0.7, plants: 'shrub' },
          { poly: hedgeIn(1, 6.0, 9.2), height: 0.7, plants: 'shrub' },
        ],
        furniture: [
          // two sofas face to face in front of the pavilion
          { kind: 'outdoorSofa', x: -1.75, z: 0.9, rot: 90, w: 2.4, d: 0.95 },
          { kind: 'outdoorSofa', x: 1.75, z: 0.9, rot: 270, w: 2.4, d: 0.95 },
          { kind: 'outdoorTable', x: 0, z: 0.9, rot: 0, w: 1.0, d: 1.4, variant: 'low' },
          { kind: 'outdoorRug', x: 0, z: 0.9, rot: 0, w: 5.0, d: 3.2 },
          { kind: 'parasol', x: 0, z: 0.9, rot: 0, w: 3.4, d: 3.4 },
          // left group, towards the view
          { kind: 'outdoorSofa', x: -3.2, z: 5.2, rot: 180, w: 2.4, d: 0.95 },
          { kind: 'outdoorChair', x: -4.7, z: 6.7, rot: 110, w: 0.85, d: 0.85 },
          { kind: 'outdoorChair', x: -1.7, z: 6.7, rot: 250, w: 0.85, d: 0.85 },
          { kind: 'outdoorTable', x: -3.2, z: 6.7, rot: 0, w: 1.1, d: 1.1, variant: 'low' },
          { kind: 'parasol', x: -3.2, z: 6.3, rot: 0, w: 3.2, d: 3.2 },
          // right group
          { kind: 'outdoorSofa', x: 3.2, z: 5.2, rot: 180, w: 2.4, d: 0.95 },
          { kind: 'outdoorChair', x: 1.7, z: 6.7, rot: 110, w: 0.85, d: 0.85 },
          { kind: 'outdoorChair', x: 4.7, z: 6.7, rot: 250, w: 0.85, d: 0.85 },
          { kind: 'outdoorTable', x: 3.2, z: 6.7, rot: 0, w: 1.1, d: 1.1, variant: 'low' },
          { kind: 'parasol', x: 3.2, z: 6.3, rot: 0, w: 3.2, d: 3.2 },
          // big pots and lanterns
          { kind: 'planterPot', x: -5.0, z: -2.3, rot: 0, w: 0.9, d: 0.9, variant: 'olive' },
          { kind: 'planterPot', x: 5.0, z: -2.3, rot: 0, w: 0.9, d: 0.9, variant: 'olive' },
          { kind: 'planterPot', x: 0, z: 8.3, rot: 0, w: 1.0, d: 1.0, variant: 'olive' },
          { kind: 'lantern', x: -3.3, z: 2.4, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 3.3, z: 2.4, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: -0.9, z: 9.9, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 0.9, z: 9.9, rot: 0, w: 0.3, d: 0.3 },
        ],
        hotspot: [0, 3.6],
        stand: { at: [0, 3.5], heading: 180 },
        viewpoints: [{ id: 'belvedere', name: 'Belvedere', at: [0, 10.3], heading: 180 }],
      },
      {
        id: 'pergola',
        name: 'Pergola',
        subtitle: 'All’ombra, verso il tramonto',
        type: 'rooftop',
        floor: 'paving',
        poly: [[-HX, -ZC], [-HX, ZF], [-HX, ZC], ...arcPoints(0, 0, R, 180 + aC, 360 - aC, 24).slice(1, -1)],
        railing: arcPoints(0, 0, RR, 180 + aC + 0.3, 360 - aC - 0.3, 24),
        planters: [
          { poly: tip(-1, 7.0, true), height: 0.6, plants: 'tree' },
          { poly: tip(-1, -7.4, false).reverse(), height: 0.6, plants: 'tree' },
          { poly: ringBand(240, 300, P0, P1), height: 0.55, plants: 'lavender' },
          { poly: hedge(-1, -3.3, 3.2), height: 0.7, plants: 'shrub' },
          { poly: hedge(-1, 6.0, 7.0), height: 0.7, plants: 'shrub' },
        ],
        furniture: [
          { kind: 'pergola', x: -8.45, z: 0.4, rot: 90, w: 4.6, d: 3.2, h: 2.7, variant: 'fabric' },
          { kind: 'outdoorTable', x: -8.45, z: 0.4, rot: 0, w: 1.2, d: 1.2, variant: 'stone' },
          { kind: 'outdoorChair', x: -8.45, z: -0.95, rot: 180, w: 0.8, d: 0.8, variant: 'wicker' },
          { kind: 'outdoorChair', x: -8.45, z: 1.75, rot: 0, w: 0.8, d: 0.8, variant: 'wicker' },
          { kind: 'outdoorChair', x: -9.65, z: 0.4, rot: 90, w: 0.8, d: 0.8, variant: 'wicker' },
          { kind: 'outdoorChair', x: -7.25, z: 0.4, rot: 270, w: 0.8, d: 0.8, variant: 'wicker' },
          { kind: 'lantern', x: -9.75, z: -1.5, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: -7.1, z: 2.5, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: -8.45, z: 0.4, rot: 0, w: 0.2, d: 0.2 },
          // two armchairs by the pavilion
          { kind: 'outdoorChair', x: -8.6, z: -4.5, rot: 120, w: 0.85, d: 0.85 },
          { kind: 'outdoorChair', x: -7.7, z: -6.0, rot: 60, w: 0.85, d: 0.85 },
          { kind: 'outdoorTable', x: -8.6, z: -5.5, rot: 0, w: 0.5, d: 0.5 },
          { kind: 'planterPot', x: -7.6, z: 5.2, rot: 0, w: 0.8, d: 0.8, variant: 'olive' },
        ],
        hotspot: [-8.3, 3.6],
        stand: { at: [-7.9, 4.0], heading: 340 },
      },
      {
        id: 'solarium',
        name: 'Solarium',
        subtitle: 'Lettini al sole',
        type: 'rooftop',
        floor: 'paving',
        poly: [[HX, -ZC], ...arcPoints(0, 0, R, aC, 180 - aC, 24).slice(1, -1), [HX, ZC], [HX, ZF]],
        railing: arcPoints(0, 0, RR, aC + 0.3, 180 - aC - 0.3, 24),
        planters: [
          { poly: tip(1, 7.0, true).reverse(), height: 0.6, plants: 'tree' },
          { poly: tip(1, -7.4, false), height: 0.6, plants: 'tree' },
          { poly: ringBand(60, 120, P0, P1), height: 0.55, plants: 'lavender' },
          { poly: hedge(1, -3.3, 3.2), height: 0.7, plants: 'shrub' },
          { poly: hedge(1, 6.0, 7.0), height: 0.7, plants: 'shrub' },
        ],
        furniture: [
          lounger(64),
          lounger(76),
          lounger(88),
          lounger(100),
          lounger(112),
          { kind: 'outdoorTable', ...ringAt(70, 9.4), w: 0.4, d: 0.4 },
          { kind: 'outdoorTable', ...ringAt(94, 9.4), w: 0.4, d: 0.4 },
          { kind: 'outdoorTable', ...ringAt(106, 9.4), w: 0.4, d: 0.4 },
          { kind: 'parasol', ...ringAt(82, 9.2), w: 2.6, d: 2.6 },
          { kind: 'parasol', ...ringAt(106, 9.2), w: 2.6, d: 2.6 },
          { kind: 'planterPot', x: 7.6, z: 5.3, rot: 0, w: 0.8, d: 0.8, variant: 'olive' },
          { kind: 'lantern', x: 6.8, z: -3.9, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 7.0, z: 3.6, rot: 0, w: 0.3, d: 0.3 },
        ],
        hotspot: [7.6, 0.4],
        stand: { at: [7.2, 4.4], heading: 25 },
      },
      {
        id: 'sala-panoramica',
        name: 'Sala panoramica',
        subtitle: 'Lo spazio vetrato per feste ed eventi',
        type: 'common',
        poly: [[-HX, -ZC], [HX, -ZC], ...[...bow].reverse()],
        doors: [
          { to: 'lounge', at: midOf(bow, 1), width: 1.8, kind: 'slider' },
          { to: 'lounge', at: midOf(bow, 4), width: 1.8, kind: 'slider' },
          { to: 'pergola', at: [-HX, -5.6], width: 1.6, kind: 'slider' },
          { to: 'solarium', at: [HX, -5.6], width: 1.6, kind: 'slider' },
        ],
        windows: [
          ...glaze(bow, { to: 'lounge' }),
          { a: [-HX, -8.0], b: [-HX, -3.9], kind: 'glazing', to: 'pergola' },
          { a: [HX, -8.0], b: [HX, -3.9], kind: 'glazing', to: 'solarium' },
        ],
        furniture: [
          // bar for events on the back wall
          { kind: 'bar', x: -3.3, z: -9.15, rot: 180, w: 3.4, d: 0.7 },
          { kind: 'stool', x: -4.3, z: -8.35, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'stool', x: -3.3, z: -8.35, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'stool', x: -2.3, z: -8.35, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'pendant', x: -3.3, z: -8.9, rot: 0, w: 2.6, d: 0.2, variant: 'linear' },
          // convivial table
          { kind: 'diningTable', x: 3.3, z: -7.6, rot: 0, w: 2.4, d: 1.0, seats: 6 },
          { kind: 'chair', x: 2.5, z: -8.4, rot: 180, w: 0.48, d: 0.5 },
          { kind: 'chair', x: 3.3, z: -8.4, rot: 180, w: 0.48, d: 0.5 },
          { kind: 'chair', x: 4.1, z: -8.4, rot: 180, w: 0.48, d: 0.5 },
          { kind: 'chair', x: 2.5, z: -6.8, rot: 0, w: 0.48, d: 0.5 },
          { kind: 'chair', x: 3.3, z: -6.8, rot: 0, w: 0.48, d: 0.5 },
          { kind: 'chair', x: 4.1, z: -6.8, rot: 0, w: 0.48, d: 0.5 },
          { kind: 'pendant', x: 3.3, z: -7.6, rot: 0, w: 1.8, d: 0.2, variant: 'linear' },
          // sofa group facing the view
          { kind: 'sofa', x: 0, z: -5.4, rot: 180, w: 2.6, d: 0.95 },
          { kind: 'coffeeTable', x: 0, z: -4.05, rot: 0, w: 1.3, d: 0.7 },
          { kind: 'armchair', x: -2.0, z: -4.0, rot: 110, w: 0.85, d: 0.85 },
          { kind: 'armchair', x: 2.0, z: -4.0, rot: 250, w: 0.85, d: 0.85 },
          { kind: 'rug', x: 0, z: -4.3, rot: 0, w: 5.0, d: 3.2 },
          { kind: 'plant', x: -5.35, z: -9.0, rot: 0, w: 0.6, d: 0.6 },
          { kind: 'plant', x: 5.35, z: -9.0, rot: 0, w: 0.6, d: 0.6 },
        ],
        hotspot: [0, -6.9],
        stand: { at: [0, -7.3], heading: 180 },
      },
    ],
  });
})();

// ── Putting green ─ "Una piccola area verde per allenarsi a golf, da soli o con amici". A roof disc:
// the green takes the view side inside a planted border, a small club house and its paved terrace
// sit at the back.
const PUTTING = (() => {
  const R = 9.9;
  const HX = 3.6; // half width of the club house
  const ZB = round(Math.sqrt(R * R - HX * HX));
  const aB = (Math.asin(HX / R) * 180) / Math.PI;
  const ZF = -6.0;
  const F = bowFront(-HX, HX, ZF, 0.8);
  const bow = F.pts(-HX, HX, 3);
  const aR = 97; // where the edge of the green meets the roof edge on the right
  const pR = onRing(aR, R);
  // edge between the paved terrace and the green, from the roof edge to the corner of the club house
  const edge = smoothPath([pR, [7.4, 0.9], [4.4, 1.5], [1.4, 1.3], [-1.4, -0.2], [-3.1, -2.8], [-HX, ZF]], 5);
  const RR = R - 0.12;
  const P0 = 8.5; // planted border of the green
  const P1 = 9.7;
  const deg = (v) => (v * 180) / Math.PI;
  return sharedSpace({
    id: 'putting',
    service: 'putting',
    name: 'Putting green',
    ceiling: 3.0,
    entrance: { room: 'club-house', at: [0, -ZB], width: 1.2, heading: 180, hinge: 'right' },
    rooms: [
      {
        id: 'green',
        name: 'Putting green',
        subtitle: 'Cinque buche affacciate su Roma',
        type: 'putting',
        floor: 'grass',
        poly: [[-HX, -ZB], ...[...edge].reverse(), ...arcPoints(0, 0, R, aR, 360 - aB, 48).slice(1, -1)],
        railing: arcPoints(0, 0, RR, aR + 0.4, 360 - aB - 0.4, 48),
        doors: [{ to: 'terrazza', at: edge[13], width: 3.0, kind: 'opening', full: true }],
        planters: [
          { poly: ringBand(101, 168, P0, P1), height: 0.55, plants: 'shrub' },
          { poly: ringBand(192, 304, P0, P1), height: 0.55, plants: 'shrub' },
          // clump of trees beside the club house
          { poly: [[-HX, ZF], [-HX, round(-Math.sqrt(P1 * P1 - HX * HX))], ...arcPoints(0, 0, P1, 360 - deg(Math.asin(HX / P1)), 360 - deg(Math.acos(-ZF / P1)), 5).slice(1)], height: 0.6, plants: 'tree' },
        ],
        furniture: [
          { kind: 'puttingHole', x: -6.3, z: -2.4, rot: 0, w: 0.3, d: 0.3, variant: 'flag' },
          { kind: 'puttingHole', x: -4.6, z: 2.8, rot: 0, w: 0.3, d: 0.3, variant: 'flag' },
          { kind: 'puttingHole', x: -0.8, z: 6.4, rot: 0, w: 0.3, d: 0.3, variant: 'flag' },
          { kind: 'puttingHole', x: 4.6, z: 4.6, rot: 0, w: 0.3, d: 0.3, variant: 'flag' },
          { kind: 'puttingHole', x: 1.0, z: 3.0, rot: 0, w: 0.3, d: 0.3, variant: 'flag' },
          { kind: 'bench', ...ringAt(180, 9.0), w: 1.8, d: 0.5 },
          { kind: 'lantern', ...ringAt(172, 9.1), w: 0.3, d: 0.3 },
          { kind: 'lantern', ...ringAt(188, 9.1), w: 0.3, d: 0.3 },
        ],
        hotspot: [-0.6, 4.6],
        stand: { at: [0.2, 4.4], heading: 185 },
        viewpoints: [{ id: 'belvedere', name: 'Belvedere', at: [0, 8.0], heading: 180 }],
      },
      {
        id: 'terrazza',
        name: 'Terrazza del green',
        subtitle: 'Per chi aspetta il proprio turno',
        type: 'rooftop',
        floor: 'paving',
        poly: [...bow, [HX, -ZB], ...arcPoints(0, 0, R, aB, aR, 15).slice(1, -1), ...edge.slice(0, -1)],
        railing: arcPoints(0, 0, RR, aB + 0.4, aR - 0.4, 15),
        planters: [{ poly: ringBand(27, 93, 9.0, P1), height: 0.55, plants: 'lavender' }],
        furniture: [
          // benches along the edge of the green, either side of the way in
          { kind: 'bench', x: -0.07, z: 0.02, rot: 210, w: 1.8, d: 0.5 },
          { kind: 'bench', x: 5.76, z: 0.62, rot: 166, w: 1.8, d: 0.5 },
          // lounge under the parasol
          { kind: 'outdoorSofa', x: 6.2, z: -4.5, rot: 180, w: 2.2, d: 0.9 },
          { kind: 'outdoorChair', x: 4.7, z: -2.9, rot: 110, w: 0.8, d: 0.8 },
          { kind: 'outdoorChair', x: 7.7, z: -2.9, rot: 250, w: 0.8, d: 0.8 },
          { kind: 'outdoorTable', x: 6.2, z: -2.9, rot: 0, w: 1.0, d: 1.0, variant: 'low' },
          { kind: 'parasol', x: 6.2, z: -3.4, rot: 0, w: 3.2, d: 3.2 },
          { kind: 'console', x: 4.05, z: -7.6, rot: 90, w: 1.6, d: 0.45, variant: 'golfRack' },
          { kind: 'planterPot', x: -2.4, z: -4.3, rot: 0, w: 0.8, d: 0.8, variant: 'olive' },
          { kind: 'planterPot', x: 4.3, z: -5.5, rot: 0, w: 0.7, d: 0.7, variant: 'olive' },
          { kind: 'lantern', x: 0.95, z: 0.8, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 4.3, z: 1.12, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 8.0, z: -0.3, rot: 0, w: 0.3, d: 0.3 },
          { kind: 'lantern', x: 2.9, z: -4.7, rot: 0, w: 0.3, d: 0.3 },
        ],
        hotspot: [2.2, -2.0],
        stand: { at: [1.6, -2.6], heading: 165 },
      },
      {
        id: 'club-house',
        name: 'Club house',
        subtitle: 'Sacche, putter e un caffè',
        type: 'common',
        poly: [[-HX, -ZB], [HX, -ZB], ...[...bow].reverse()],
        doors: [{ to: 'terrazza', at: midOf(bow, 1), width: 1.8, kind: 'slider' }],
        windows: glaze(bow, { to: 'terrazza' }),
        furniture: [
          { kind: 'lockerWall', x: 2.2, z: -8.8, rot: 180, w: 2.2, d: 0.5, variant: 'golfBags' },
          { kind: 'bench', x: 2.2, z: -7.8, rot: 180, w: 1.6, d: 0.4 },
          { kind: 'bar', x: -3.1, z: -7.6, rot: 90, w: 2.2, d: 0.6, variant: 'caffe' },
          { kind: 'armchair', x: -2.3, z: -6.1, rot: 150, w: 0.8, d: 0.8 },
          { kind: 'sideTable', x: -1.4, z: -5.9, rot: 0, w: 0.4, d: 0.4 },
          { kind: 'art', x: -1.6, z: -9.03, rot: 180, w: 1.2, d: 0.04 },
          { kind: 'pendant', x: 0, z: -7.4, rot: 0, w: 0.8, d: 0.8 },
        ],
        hotspot: [0, -7.5],
        stand: { at: [0, -7.9], heading: 180 },
      },
    ],
  });
})();

// ─────────────────────────────────────────── collections ────────────────────────────────────────

/** The 7 residences on sale, in the order of the listino (data/project.js). */
export const UNITS = [C21, A39, A26, C26, B29, A33, B30].filter(Boolean);

/** The 7 shared spaces: rooftop, coworking, lobby, palestra, relax, locker, putting. */
export const SHARED = [ROOFTOP, COWORKING, LOBBY, PALESTRA, RELAX, LOCKER, PUTTING].filter(Boolean);

/** The foundation sample unit (id 'DEMO'): not in UNITS, still served by getUnit('DEMO') for tests. */
export const SAMPLE_UNIT = DEMO_UNIT;

// ─────────────────────────────────────────── accessors ──────────────────────────────────────────

const cache = new Map();
function normalized(space) {
  if (!space) return null;
  let n = cache.get(space);
  if (!n) cache.set(space, (n = normalizeSpace(space)));
  return n;
}

/** Normalised unit by id, or null. */
export const getUnit = (id) => normalized(UNITS.find((u) => u.id === id) || (id === SAMPLE_UNIT.id ? SAMPLE_UNIT : undefined));
/** Normalised shared space by id (or by service id), or null. */
export const getShared = (id) => normalized(SHARED.find((s) => s.id === id || s.service === id));
/** Normalised unit or shared space by id, or null. */
export const getSpace = (id) => getUnit(id) || getShared(id);
/** Room of a space, or null. */
export const getRoom = (spaceId, roomId) => {
  const s = getSpace(spaceId);
  return (s && s.rooms.find((r) => r.id === roomId)) || null;
};
/** True when the real plan of this unit/space has been traced. */
export const hasLayout = (id) => !!getSpace(id);
/** Rooms in hotspot order (1-based numbering = index + 1). */
export const listRooms = (spaceId) => (getSpace(spaceId)?.rooms || []).map((r, i) => ({ index: i + 1, id: r.id, name: r.name, type: r.type }));

/**
 * 2D drawing data of a space in the orientation of the PUBLISHED plan (x right, z down), for
 * mini plans: { bounds, shell, rooms:[{ id, name, type, hatched, poly, hotspot }], voids, entrance }.
 */
export function planView(spaceOrId) {
  const s = typeof spaceOrId === 'string' ? getSpace(spaceOrId) : spaceOrId && (spaceOrId._normalized ? spaceOrId : normalizeSpace(spaceOrId));
  if (!s) return null;
  const tp = (p) => toPlan(s, p);
  const rooms = s.rooms.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    hatched: !!r.hatched,
    poly: r.poly.map(tp),
    hotspot: tp(r.hotspot),
    planters: (r.planters || []).map((p) => p.poly.map(tp)),
  }));
  const shell = s.shell ? s.shell.map(tp) : null;
  const all = rooms.flatMap((r) => r.poly).concat(shell || []);
  return {
    id: s.id,
    bounds: polygonBounds(all),
    shell,
    rooms,
    voids: (s.voids || []).map((v) => ({ id: v.id, name: v.name, poly: v.poly.map(tp), label: v.label ? tp(v.label) : null })),
    entrance: s.entrance ? { at: tp(s.entrance.at), heading: toPlanHeading(s, s.entrance.heading) } : null,
  };
}

export default { UNITS, SHARED, getUnit, getShared, getSpace, getRoom, validate, validateAll, planView };
