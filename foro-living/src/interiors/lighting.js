// Lighting rig of a built space. Believable at golden hour and dusk without baking:
//  • the sun of the environment enters through the glazing (the shell is closed and casts);
//  • sky light through the windows of the ACTIVE room: RectAreaLights at the glazing, tinted by the sky;
//  • warm artificial light for the active room (downlights as spots, lamps / bounce as points) plus
//    dimmed neighbours through the doorways; every other fixture is emissive (bloom picks it up);
//  • a cheap warm overview rig for the cutaway.
// The rig is a FIXED POOL of 8 real lights (2 rect + 4 spot + 2 point) that are re-aimed and faded:
// the number of lights never changes, so switching rooms neither recompiles shaders nor pops.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { polygonCentroid, isOpenAir, doorGraph, polygonBounds, polygonArea, distToBoundary } from '../data/layouts.js';
import { SUN } from '../exterior/environment.js';

export const LIGHT_BUDGET = { rect: 2, spot: 4, point: 2 };
const WARM = 0xffe2c0; // warm white as a camera balanced for the room would see it (not orange)
const TUNE = { spot: 6.5, neighbour: 0.5, fill: 1.3, lamp: 2.6, rect: 1.6, cutSpot: 9, cutPoint: 4 };
let rectInit = false;

/**
 * buildRoomLighting(roomDef, { shadows = false } = {}) → THREE.Group (one warm point light)
 * Kept from the foundation for stand-alone previews of a single room; the space rig below is what
 * the builder uses.  group.setEnabled(on), group.setIntensity(k)
 */
export function buildRoomLighting(roomDef, { shadows = false } = {}) {
  const g = new THREE.Group();
  g.name = `lights-${roomDef.id}`;
  const lights = [];
  if (!isOpenAir(roomDef)) {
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

function farthest(points, first, n) {
  // farthest-point sampling: spreads n picks over the candidates
  const out = [];
  if (!points.length) return out;
  let start = 0, best = Infinity;
  points.forEach((p, i) => {
    const d = Math.hypot(p[0] - first[0], p[2] - first[1]);
    if (d < best) {
      best = d;
      start = i;
    }
  });
  out.push(points[start]);
  while (out.length < Math.min(n, points.length)) {
    let bi = -1, bd = -1;
    points.forEach((p, i) => {
      if (out.includes(p)) return;
      const d = Math.min(...out.map((q) => Math.hypot(p[0] - q[0], p[2] - q[2])));
      if (d > bd) {
        bd = d;
        bi = i;
      }
    });
    if (bi < 0) break;
    out.push(points[bi]);
  }
  return out;
}

/**
 * buildSpaceLighting(spaceDef, opts) → THREE.Group
 *   opts = { plan?: analysePlan() result with r.fixtures, furnitureLights?: Map<roomId, [light declarations]>, quality? }
 *   group.setActiveRoom(roomId | null)   aims the pool at a room (null = overview rig)
 *   group.setCutaway(on)                 cutaway state: overview rig, no window lights
 *   group.update(dt, lightsOn = SUN.lightsOn)   fades (call every frame; without it changes apply at once)
 *   group.rigs: Map<roomId, descriptor>  (what each room would light: { rects, spots, points })
 *   group.userData.budget = 8;  group.dispose()
 */
export function buildSpaceLighting(spaceDef, opts = {}) {
  if (!rectInit) {
    RectAreaLightUniformsLib.init();
    rectInit = true;
  }
  const g = new THREE.Group();
  g.name = `lights-${spaceDef.id}`;
  const plan = opts.plan || null;
  const furnitureLights = opts.furnitureLights || new Map();
  const graph = doorGraph(spaceDef);
  const roomOf = (id) => spaceDef.rooms.find((r) => r.id === id);
  const planRoom = (id) => (plan ? plan.byId.get(id) : null);

  // ── pool ──
  const slots = [];
  const make = (type) => {
    let light;
    if (type === 'rect') light = new THREE.RectAreaLight(0xffffff, 0, 1, 1);
    else if (type === 'spot') {
      light = new THREE.SpotLight(WARM, 0, 7, 1.05, 1, 2);
      g.add(light.target);
    } else light = new THREE.PointLight(WARM, 0, 8, 2);
    light.castShadow = false;
    g.add(light);
    const s = { type, light, desc: null, pending: undefined, k: 0 };
    slots.push(s);
    return s;
  };
  for (let i = 0; i < LIGHT_BUDGET.rect; i++) make('rect');
  for (let i = 0; i < LIGHT_BUDGET.spot; i++) make('spot');
  for (let i = 0; i < LIGHT_BUDGET.point; i++) make('point');
  g.userData.budget = slots.length;

  // ── what a room lights ──
  function fixturesOf(id) {
    const pr = planRoom(id);
    const out = [];
    if (pr && pr.fixtures) {
      for (const p of pr.fixtures.down) out.push([p[0], p[1], p[2]]);
      for (const l of pr.fixtures.linear) {
        for (const t of [0.2, 0.5, 0.8]) out.push([l.a[0] + (l.b[0] - l.a[0]) * t, l.y, l.a[1] + (l.b[1] - l.a[1]) * t]);
      }
    }
    if (!out.length) {
      const r = roomOf(id);
      if (r && !isOpenAir(r)) {
        const [cx, cz] = polygonCentroid(r.poly);
        out.push([cx, (r.height || 2.8) - 0.05, cz]);
      }
    }
    return out;
  }
  function windowsOf(id) {
    const pr = planRoom(id);
    const out = [];
    if (!pr || pr.open) return out;
    for (const run of pr.runs) {
      const w = run.wall;
      if (!w || w.kind === 'interior') continue;
      for (const o of w.openings) {
        if (o.kind !== 'glazing' && o.kind !== 'window') continue;
        const sc = (o.s0 + o.s1) / 2;
        const width = o.s1 - o.s0, height = o.y1 - o.y0;
        out.push({
          id: `rect:${id}:${out.length}`,
          position: [w.a[0] + w.d[0] * sc + w.n[0] * (w.tIn + 0.02), (o.y0 + o.y1) / 2, w.a[1] + w.d[1] * sc + w.n[1] * (w.tIn + 0.02)],
          n: w.n, width: Math.max(0.3, width - 0.1), height: Math.max(0.3, height - 0.1), area: width * height,
        });
      }
    }
    out.sort((a, b) => b.area - a.area);
    return out;
  }
  const rigs = new Map();
  function rigFor(id) {
    if (rigs.has(id)) return rigs.get(id);
    const r = roomOf(id);
    const rig = { rects: [], spots: [], points: [] };
    if (!r) return rig;
    const stand = r.stand?.at || polygonCentroid(r.poly);
    // sky light at the two largest glazings (boosted when more glazing exists)
    const wins = windowsOf(id);
    const total = wins.reduce((s, w) => s + w.area, 0);
    const chosen = wins.slice(0, LIGHT_BUDGET.rect);
    const boost = chosen.length ? Math.min(2, total / chosen.reduce((s, w) => s + w.area, 0)) : 1;
    for (const w of chosen) rig.rects.push({ ...w, intensity: TUNE.rect * boost });
    // downlights of the room, then one each for the neighbours through the doorways
    const own = fixturesOf(id);
    const nOwn = Math.min(own.length, 3);
    const mid = polygonCentroid(r.poly);
    // a small room needs less light for the same exposure (its walls are all close to the lamps)
    const small = isOpenAir(r) ? 1 : Math.min(1, Math.max(0.5, Math.abs(polygonArea(r.poly)) / 10));
    farthest(own, stand, nOwn).forEach((p0, i) => {
      // keep the real light off the walls (a downlight 30 cm from a wall burns a hot spot on it)
      let p = p0, clear = distToBoundary([p[0], p[2]], r.poly).distance;
      for (let k = 1; k <= 4 && clear < 0.95; k++) {
        const q = [p0[0] + (mid[0] - p0[0]) * k * 0.25, p0[1], p0[2] + (mid[1] - p0[2]) * k * 0.25];
        const c = distToBoundary([q[0], q[2]], r.poly).distance;
        if (c > clear) { p = q; clear = c; }
      }
      const tame = Math.min(1, Math.max(0.35, clear / 0.95)) ** 1.4;
      rig.spots.push({ id: `spot:${id}:${i}`, position: p, intensity: TUNE.spot * tame * small * (nOwn < 3 && own.length <= 2 ? 1.25 : 1), angle: 1.05, distance: 7.5 });
    });
    const edges = (graph.get(id) || []).slice().sort((a, b) => (b.door.full ? 1 : 0) - (a.door.full ? 1 : 0));
    const seen = new Set([id]);
    for (const e of edges) {
      if (rig.spots.length >= LIGHT_BUDGET.spot) break;
      if (seen.has(e.to)) continue;
      seen.add(e.to);
      const fx = fixturesOf(e.to);
      if (!fx.length) continue;
      const p = farthest(fx, e.door.at, 1)[0];
      rig.spots.push({ id: `spot:${e.to}:n`, position: p, intensity: TUNE.spot * TUNE.neighbour * (roomOf(e.to) && isOpenAir(roomOf(e.to)) ? 0.8 : 1), angle: 1.1, distance: 7 });
    }
    // bounce fill + the strongest declared lamp
    const H = r.height || spaceDef.ceiling || 2.8;
    const open = isOpenAir(r);
    const [cx, cz] = polygonCentroid(r.poly);
    const bb = polygonBounds(r.poly);
    const reach = Math.max(5, Math.hypot(bb.width, bb.depth) * 0.9);
    if (!open) rig.points.push({ id: `fill:${id}`, position: [cx, Math.min(H - 0.7, 2.1), cz], intensity: TUNE.fill * Math.min(2.2, Math.max(0.3, Math.abs(polygonArea(r.poly)) / 15)), distance: reach, color: WARM });
    const lamps = (furnitureLights.get(id) || []).slice().sort((a, b) => (b.intensity || 1) - (a.intensity || 1));
    for (const l of lamps) {
      if (rig.points.length >= LIGHT_BUDGET.point) break;
      rig.points.push({ id: `lamp:${id}:${rig.points.length}`, position: l.position, intensity: TUNE.lamp * (l.intensity || 1), distance: Math.max(4, (l.distance || 5) * 1.2), color: l.color ?? WARM });
    }
    if (open && !rig.points.length) {
      // a terrace at dusk: warm spill from the home behind the glazing
      rig.points.push({ id: `fill:${id}`, position: [stand[0], 1.9, stand[1]], intensity: TUNE.fill * 0.8, distance: 7, color: WARM });
    }
    rigs.set(id, rig);
    return rig;
  }
  let overview = null;
  function overviewRig(cut) {
    if (overview && overview.cut === cut) return overview;
    const rooms = spaceDef.rooms.filter((r) => !isOpenAir(r)).sort((a, b) => Math.abs(polygonArea(b.poly)) - Math.abs(polygonArea(a.poly)));
    const rig = { cut, rects: [], spots: [], points: [] };
    rooms.slice(0, LIGHT_BUDGET.spot).forEach((r, i) => {
      const [cx, cz] = polygonCentroid(r.poly);
      const H = r.height || spaceDef.ceiling || 2.8;
      rig.spots.push({ id: `ov:${i}`, position: [cx, cut ? 2.7 : H - 0.1, cz], intensity: TUNE.cutSpot, angle: 1.15, distance: 8 });
    });
    if (rooms.length) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const r of rooms) {
        const b = polygonBounds(r.poly);
        x0 = Math.min(x0, b.minX);
        x1 = Math.max(x1, b.maxX);
        z0 = Math.min(z0, b.minZ);
        z1 = Math.max(z1, b.maxZ);
      }
      const alongX = x1 - x0 >= z1 - z0;
      for (const t of [0.27, 0.73]) {
        const p = alongX ? [x0 + (x1 - x0) * t, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + (z1 - z0) * t];
        rig.points.push({ id: `ovp:${t}`, position: [p[0], 1.9, p[1]], intensity: TUNE.cutPoint, distance: Math.max(8, Math.max(x1 - x0, z1 - z0) * 0.8), color: WARM });
      }
    }
    overview = rig;
    return rig;
  }

  // ── state machine ──
  let active = null, cut = false, lastUpdate = -1e9;
  const _c = new THREE.Color(), _c2 = new THREE.Color();
  function applyDesc(s, d) {
    const l = s.light;
    s.desc = d;
    if (!d) return;
    l.position.set(d.position[0], d.position[1], d.position[2]);
    if (s.type === 'rect') {
      l.width = d.width;
      l.height = d.height;
      l.rotation.set(0, Math.atan2(-d.n[0], -d.n[1]), 0);
    } else if (s.type === 'spot') {
      l.target.position.set(d.position[0], 0, d.position[2]);
      l.angle = d.angle || 1.05;
      l.distance = d.distance || 7;
      l.position.y -= 0.03;
    } else {
      l.distance = d.distance || 8;
      l.color.set(d.color ?? WARM);
    }
  }
  function assign() {
    const rig = active && roomOf(active) && !cut ? rigFor(active) : overviewRig(cut);
    const instant = performance.now() - lastUpdate > 500;
    for (const type of ['rect', 'spot', 'point']) {
      const list = type === 'rect' ? rig.rects : type === 'spot' ? rig.spots : rig.points;
      const pool = slots.filter((s) => s.type === type);
      const want = list.slice(0, pool.length);
      const free = [];
      const taken = new Set();
      // keep the lights that stay where they are
      for (const s of pool) {
        const cur = s.pending !== undefined ? s.pending : s.desc;
        const same = cur && want.find((d) => d.id === cur.id && !taken.has(d));
        if (same) {
          taken.add(same);
          if (s.pending !== undefined) s.pending = same;
          else s.desc = same;
        } else free.push(s);
      }
      const rest = want.filter((d) => !taken.has(d));
      for (const s of free) {
        const d = rest.shift() || null;
        if (instant) {
          applyDesc(s, d);
          s.pending = undefined;
          s.k = d ? 1 : 0;
        } else s.pending = d;
      }
    }
    if (instant) level(SUN.lightsOn ?? 0.8);
  }
  function level(on) {
    const art = Math.min(1, Math.max(0.12, on * 1.15));
    const sky = Math.max(0.08, 1.12 - on);
    _c.setHex(SUN.skyHorizon ?? 0xffe0c0).lerp(_c2.setHex(SUN.skyMid ?? 0xd0d8ff), 0.45).lerp(_c2.setHex(SUN.color ?? 0xffffff), 0.25).lerp(_c2.setHex(0xfff6ec), 0.68);
    for (const s of slots) {
      const d = s.desc;
      if (!d) {
        s.light.intensity = 0;
        continue;
      }
      if (s.type === 'rect') {
        s.light.color.copy(_c);
        s.light.intensity = d.intensity * sky * s.k;
      } else s.light.intensity = d.intensity * art * s.k;
    }
  }

  g.rigs = rigs;
  g.setActiveRoom = (roomId) => {
    active = roomId ?? null;
    assign();
  };
  g.setCutaway = (on) => {
    if (cut === !!on) return;
    cut = !!on;
    assign();
  };
  g.update = (dt = 0.016, on = SUN.lightsOn ?? 0.8) => {
    lastUpdate = performance.now();
    const step = Math.min(1, dt / 0.22);
    for (const s of slots) {
      if (s.pending !== undefined) {
        s.k = Math.max(0, s.k - step);
        if (s.k <= 0.001) {
          applyDesc(s, s.pending);
          s.pending = undefined;
        }
      } else if (s.desc) s.k = Math.min(1, s.k + step);
      else s.k = 0;
    }
    level(on);
  };
  g.dispose = () => {
    for (const s of slots) s.light.dispose?.();
    g.removeFromParent();
  };
  for (const r of spaceDef.rooms) rigFor(r.id);
  assign();
  return g;
}
