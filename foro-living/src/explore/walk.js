// First-person visit of a staged space: look around (drag / touch / arrow keys / wheel zoom), walk
// (WASD or arrows, click or tap on the floor), collisions against walls, furniture and planters,
// glides from room to room through the doors, compass heading, door + viewpoint hotspots.
import * as THREE from 'three';
import gsap from 'gsap';
import { polygonBounds, doorGraph, findPath, EYE_HEIGHT, FLAT_KINDS, furnitureCorners, pointInPolygon, polygonCentroid, polygonArea, distToBoundary, isOpenAir } from '../data/layouts.js';
import { emit, getState, setState } from '../core/state.js';

const DEG = Math.PI / 180;
const MARGIN = 0.3; // clearance from the wall centre lines (m)
const BODY = 0.2; // clearance around furniture footprints (m)
const SPEED = 1.5; // walking speed (m/s); Shift = brisk
const FLAT = new Set([...FLAT_KINDS, 'tableLamp', 'towelRail', 'lantern']);
const REST_PITCH = -0.075; // the view rests slightly below the horizon: more room, less ceiling
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Walkable-space model of a normalised space definition (plan coordinates). */
function buildNav(def) {
  const graph = doorGraph(def);
  const rooms = def.rooms.map((r) => ({
    id: r.id,
    def: r,
    poly: r.poly,
    open: isOpenAir(r),
    doorways: (graph.get(r.id) || []).map((e) => ({ to: e.to, at: e.door.at, half: Math.max(0.34, (e.door.width || 0.9) / 2 - 0.08) })),
    obstacles: [
      ...(r.furniture || []).filter((f) => !FLAT.has(f.kind) && (f.w || 0.5) * (f.d || 0.5) > 0.03).map((f) => furnitureCorners({ ...f, w: (f.w || 0.5) + 2 * BODY, d: (f.d || 0.5) + 2 * BODY })),
      ...(r.planters || []).filter((p) => p.poly && p.poly.length > 2).map((p) => p.poly),
    ],
  }));
  const locate = (x, z) => rooms.find((r) => pointInPolygon([x, z], r.poly)) || null;
  /** The room a person can stand in at (x, z), or null when the point is blocked. */
  function clear(x, z) {
    const r = locate(x, z);
    if (!r) return null;
    const { distance, edge } = distToBoundary([x, z], r.poly);
    if (distance < MARGIN) {
      let ok = r.doorways.some((d) => Math.hypot(x - d.at[0], z - d.at[1]) < d.half);
      if (!ok && r.open) {
        // zones of the same roof / terrace share open edges (no parapet between them)
        const a = r.poly[edge], b = r.poly[(edge + 1) % r.poly.length];
        const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1;
        for (const s of [1, -1]) {
          const other = locate(x + ((s * -ez) / l) * (distance + 0.2), z + ((s * ex) / l) * (distance + 0.2));
          if (other && other !== r && other.open) ok = true;
        }
      }
      if (!ok) return null;
    }
    for (const o of r.obstacles) if (pointInPolygon([x, z], o)) return null;
    return r;
  }
  /** Nearest free point around (x, z) inside the given room (the layouts place stands by eye). */
  function settle(x, z, roomId) {
    if (clear(x, z)?.id === roomId) return [x, z];
    for (let rad = 0.15; rad <= 2.4; rad += 0.15) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (clear(px, pz)?.id === roomId) return [px, pz];
      }
    }
    return [x, z];
  }
  return { rooms, locate, clear, settle, graph };
}

/**
 * createWalk(ctx) → walk                  ctx = { app }
 *  walk.enter(builtSpace, roomId, { instant = false, pushIn = false } = {}) → Promise<void>
 *        builtSpace = group returned by buildUnit / buildShared, already staged in the scene
 *  walk.goTo(roomId, { duration? } = {}) → Promise<void>    glide through the doors to another room
 *  walk.goToPoint([x, z], headingDeg?) → Promise<void>       glide to a plan point of the space
 *  walk.exit()                              gives the camera back (the caller re-enables the director)
 *  walk.lookAt(headingDeg, pitchDeg = 0)    world compass heading (0 = north = −Z, clockwise)
 *  walk.active, walk.roomId, walk.heading (deg 0..359), walk.position ([x, z] plan), walk.space
 *  walk.update(dt)      emits 'heading' ({ deg }) and 'hotspots'
 *                       ([{ id, index, name, kind: 'door' | 'view', x, y, visible }]) while state.mode === 'room'
 */
export function createWalk(ctx) {
  const { app } = ctx;
  const { camera, canvas } = app;
  let space = null; // built group
  let def = null;
  let nav = null;
  let roomId = null;
  let active = false;
  let rotY = 0; // staging rotation of the space (world yaw = local heading − rotY)
  const pos = { x: 0, z: 0 }; // plan coordinates
  const vel = { x: 0, z: 0 };
  let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0; // world, radians (yaw 0 = looking towards −Z, clockwise)
  let fov = 68, tFov = 68, baseFov = 68;
  let eye = EYE_HEIGHT, tEye = EYE_HEIGHT; // the lens comes down a little in small rooms, as on a tripod
  let savedFov = camera.fov;
  let lastHeading = -1;
  let glide = null; // { tween }
  let bob = 0;
  const keys = new Set();
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const drag = { on: false, x: 0, y: 0, id: null, moved: 0, t: 0, type: 'mouse' };
  const navCache = new Map();

  // floor cursor: where a click / tap would take you
  const cursor = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.19, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false })
  );
  cursor.name = 'walk-cursor';
  cursor.renderOrder = 5;
  cursor.visible = false;
  app.scene.add(cursor);
  let cursorTarget = 0;

  const localYaw = (worldYaw) => worldYaw + rotY;
  const worldYaw = (localHeadingRad) => localHeadingRad - rotY;
  const toWorld = (x, z, y, out = v) => space.localToWorld(out.set(x, y, z));

  function applyCamera() {
    toWorld(pos.x, pos.z, eye + (app.reducedMotion ? 0 : Math.sin(bob) * 0.012), camera.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, -yaw, 0);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function setRoom(id, { silent = false } = {}) {
    if (!id || id === roomId) return;
    roomId = id;
    tFov = fovFor(id);
    tEye = eyeFor(id);
    space.setActiveRoom?.(id);
    if (!silent && getState().mode === 'room' && getState().roomId !== id) setState({ roomId: id });
    emit('walk:room', { roomId: id });
  }

  /** Floor point (plan coords) under a screen position, or null. */
  function floorAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const y0 = toWorld(0, 0, 0, v2).y;
    const d = ray.ray.direction, o = ray.ray.origin;
    if (d.y > -0.05) return null;
    const t = (y0 - o.y) / d.y;
    if (t < 0.4 || t > 14) return null;
    v2.copy(o).addScaledVector(d, t);
    space.worldToLocal(v2);
    return [v2.x, v2.z];
  }

  /** Furthest free point on the straight line from the current position towards (x, z). */
  function reach(x, z) {
    const dx = x - pos.x, dz = z - pos.z, len = Math.hypot(dx, dz);
    if (len < 0.05) return null;
    const n = Math.ceil(len / 0.12);
    let best = null;
    for (let i = 1; i <= n; i++) {
      const px = pos.x + (dx * i) / n, pz = pos.z + (dz * i) / n;
      if (!nav.clear(px, pz)) break;
      best = [px, pz];
    }
    return best && Math.hypot(best[0] - pos.x, best[1] - pos.z) > 0.25 ? best : null;
  }

  function stopGlide() {
    if (glide) {
      const g = glide;
      glide = null;
      g.tween.kill();
    }
  }

  /** Glides along plan points; the view follows the path and ends on endYaw (world) when given. */
  function glideAlong(points, { duration, endYaw = null, rooms = null } = {}) {
    stopGlide();
    const pts = [[pos.x, pos.z], ...points];
    const seg = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push(l);
      total += l;
    }
    if (total < 0.02) {
      if (endYaw != null) tYaw = yaw + wrap(endYaw - yaw);
      return Promise.resolve();
    }
    const dur = duration ?? THREE.MathUtils.clamp(total / 2.4, 0.9, 3.4);
    if (app.reducedMotion) {
      const last = pts[pts.length - 1];
      pos.x = last[0];
      pos.z = last[1];
      if (rooms) setRoom(rooms[rooms.length - 1]);
      else setRoom(nav.locate(pos.x, pos.z)?.id);
      if (endYaw != null) yaw = tYaw = endYaw;
      tPitch = restPitch();
      return Promise.resolve();
    }
    const s = { t: 0 };
    const p0 = tPitch;
    const p1 = restPitch(rooms ? rooms[rooms.length - 1] : roomId);
    return new Promise((resolve) => {
      const tween = gsap.to(s, {
        t: 1,
        duration: dur,
        ease: 'power2.inOut',
        onUpdate: () => {
          let d = s.t * total, i = 0;
          while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
          const k = seg[i] ? Math.min(1, d / seg[i]) : 1;
          const a = pts[i], b = pts[i + 1];
          pos.x = a[0] + (b[0] - a[0]) * k;
          pos.z = a[1] + (b[1] - a[1]) * k;
          bob += 0.2;
          const here = nav.locate(pos.x, pos.z);
          if (here) setRoom(here.id, { silent: !!rooms });
          // look where you are going, then settle on the final view
          const along = worldYaw(Math.atan2(b[0] - a[0], -(b[1] - a[1])));
          const w = endYaw == null ? 0 : THREE.MathUtils.smoothstep(s.t, 0.55, 1);
          const want = total > 1.2 ? along + wrap((endYaw ?? along) - along) * w : endYaw ?? yaw;
          tYaw = yaw + wrap(want - yaw);
          if (endYaw != null) tPitch = p0 + (p1 - p0) * s.t;
        },
        onComplete: () => {
          if (glide?.tween === tween) glide = null;
          if (rooms) setRoom(rooms[rooms.length - 1]);
          resolve();
        },
        onInterrupt: resolve,
      });
      glide = { tween };
    });
  }

  // ── input ──
  function onDown(e) {
    if (!active) return;
    drag.on = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.id = e.pointerId;
    drag.moved = 0;
    drag.t = performance.now();
    drag.type = e.pointerType || 'mouse';
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* the pointer is already gone (synthetic or cancelled events) */
    }
  }
  function onMove(e) {
    if (!active) return;
    if (drag.on && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const k = (camera.fov * DEG) / app.size.height; // drag the world, not the camera
      tYaw -= dx * k;
      tPitch = THREE.MathUtils.clamp(tPitch + dy * k, -1.25, 1.25);
      drag.x = e.clientX;
      drag.y = e.clientY;
      cursorTarget = 0;
      return;
    }
    if ((e.pointerType || 'mouse') !== 'mouse' || e.target !== canvas || glide) {
      cursorTarget = 0;
      return;
    }
    const p = floorAt(e.clientX, e.clientY);
    const r = p && reach(p[0], p[1]);
    if (r && Math.hypot(r[0] - p[0], r[1] - p[1]) < 0.3) {
      toWorld(p[0], p[1], 0.02, cursor.position);
      cursorTarget = 0.85;
    } else cursorTarget = 0;
  }
  function onUp(e) {
    if (e.pointerId !== drag.id || !drag.on) return;
    drag.on = false;
    if (!active || e.type === 'pointercancel') return;
    const tap = drag.moved < (drag.type === 'mouse' ? 5 : 12) && performance.now() - drag.t < 450;
    if (!tap) return;
    const p = floorAt(e.clientX, e.clientY);
    const r = p && reach(p[0], p[1]);
    if (!r) return;
    toWorld(r[0], r[1], 0.02, cursor.position);
    cursorTarget = 1;
    glideAlong([r], { duration: THREE.MathUtils.clamp(Math.hypot(r[0] - pos.x, r[1] - pos.z) / 2.2, 0.7, 2.6) }).then(() => {
      cursorTarget = 0;
    });
  }
  const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
  const onKey = (e) => {
    if (!active || !MOVE_KEYS.has(e.code)) return;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    if (e.type === 'keydown') {
      keys.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    } else keys.delete(e.code);
  };
  const onBlur = () => keys.clear();
  const onWheel = (e) => {
    if (!active) return;
    e.preventDefault();
    tFov = THREE.MathUtils.clamp(tFov + Math.sign(e.deltaY) * 4, 38, Math.max(baseFov + 10, fovFor(roomId)));
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);

  /** Free sight (m) from a plan point along a local heading, inside the room polygon. */
  function sight(r, x, z, a) {
    const dx = Math.sin(a), dz = -Math.cos(a);
    let d = 0;
    while (d < 12 && pointInPolygon([x + dx * (d + 0.15), z + dz * (d + 0.15)], r.poly)) d += 0.15;
    return d;
  }
  /** The authored view, unless it stares at a blank wall close by: then the longest view of the room. */
  function viewHeading(r, at, authored) {
    if (isOpenAir(r)) return authored;
    const d0 = sight(r, at[0], at[1], authored);
    if (d0 >= 2.3) return authored;
    // looking out of a window or through a door is a view, however close
    const hit = [at[0] + Math.sin(authored) * (d0 + 0.15), at[1] - Math.cos(authored) * (d0 + 0.15)];
    const near = (a, b) => {
      const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((hit[0] - a[0]) * ex + (hit[1] - a[1]) * ez) / l2));
      return Math.hypot(hit[0] - a[0] - ex * t, hit[1] - a[1] - ez * t) < 0.35;
    };
    if ((r.windows || []).some((w) => w.a && w.b && near(w.a, w.b))) return authored;
    if ((nav.graph.get(r.id) || []).some((e) => Math.hypot(hit[0] - e.door.at[0], hit[1] - e.door.at[1]) < (e.door.width || 0.9) / 2 + 0.2)) return authored;
    let best = authored, score = d0;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const sc = 0.5 * sight(r, at[0], at[1], a) + 0.25 * sight(r, at[0], at[1], a - 0.3) + 0.25 * sight(r, at[0], at[1], a + 0.3);
      if (sc > score + 0.05) {
        score = sc;
        best = a;
      }
    }
    return best;
  }
  /** Where the eye is drawn in a room: the area-weighted centre of its furniture (or of the room). */
  function interest(r) {
    let sx = 0, sz = 0, sw = 0;
    for (const f of r.furniture || []) {
      if (FLAT.has(f.kind)) continue;
      const w = (f.w || 0.5) * (f.d || 0.5);
      sx += f.x * w;
      sz += f.z * w;
      sw += w;
    }
    return sw > 0.2 ? [sx / sw, sz / sw] : polygonCentroid(r.poly);
  }
  // furniture tall enough to hide the room when it stands right in front of the lens
  const TALL = new Set(['floorLamp', 'plant', 'kitchenTall', 'fridge', 'wardrobe', 'bookshelf', 'shower', 'lockerWall', 'treadmill', 'elliptical', 'bike', 'bar', 'coworkDesk', 'planterPot']);
  // what a picture of the room is about (the rest of the furniture counts by its footprint)
  const HERO = { vanity: 3, bath: 1.8, bed: 1.3, bedSingle: 1.3, sofa: 1.3, sofaL: 1.3, kitchenRun: 1.3, kitchenIsland: 1.3, diningTable: 1.2, shower: 1, wc: 0.6, bidet: 0.6, washer: 0.6 };
  /** How good a picture of room r is from plan point p looking along local heading h. */
  function rate(r, p, h, items, leaves = []) {
    const depth = Math.min(6.5, 0.5 * sight(r, p[0], p[1], h) + 0.25 * sight(r, p[0], p[1], h - 0.35) + 0.25 * sight(r, p[0], p[1], h + 0.35));
    // a wall right beside the lens fills half the frame with nothing
    const side = Math.min(sight(r, p[0], p[1], h - 0.95), sight(r, p[0], p[1], h + 0.95));
    const flank = THREE.MathUtils.clamp((1.1 - side) / 0.8, 0, 1);
    let seen = 0, total = 0, block = 0, crowd = 0;
    for (const it of items) {
      total += it.w;
      const dx = it.x - p[0], dz = it.z - p[1];
      const dist = Math.hypot(dx, dz);
      const ang = Math.abs(wrap(Math.atan2(dx, -dz) - h));
      if (ang < 0.62 && dist > 0.9) seen += it.w * (dist < 1.4 ? 0.5 : 1);
      if (it.tall && ang < 0.8 && dist - it.rad < 0.95) block = 1;
      else if (ang < 0.9 && dist - it.rad < 0.45) crowd = 1; // a low piece right under the lens
    }
    // an open door leaf standing in the room, right in front of the lens
    for (const lf of leaves) {
      for (const t of [0.35, 0.7, 1]) {
        const dx = lf.a[0] + (lf.b[0] - lf.a[0]) * t - p[0], dz = lf.a[1] + (lf.b[1] - lf.a[1]) * t - p[1];
        if (Math.hypot(dx, dz) < 1.05 && Math.abs(wrap(Math.atan2(dx, -dz) - h)) < 0.9) block = 1;
      }
    }
    let light = 0;
    for (const w of r.windows || []) {
      if (!w.a || !w.b) continue;
      const mx = (w.a[0] + w.b[0]) / 2 - p[0], mz = (w.a[1] + w.b[1]) / 2 - p[1];
      if (Math.hypot(mx, mz) > 1.2 && Math.abs(wrap(Math.atan2(mx, -mz) - h)) < 0.6) light = 0.35;
    }
    const content = total > 0 ? seen / total : 0.5;
    return { score: depth / 6.5 + 1.5 * content + light - 1.5 * block - 0.7 * flank - 0.3 * crowd, depth, content, light, block };
  }
  const standCache = new Map();
  /**
   * Where the visitor is put down in a room. The authored stand is kept when it makes a good picture;
   * otherwise the room is "photographed" from the free spot that shows most of its furniture with the
   * longest view (doorways included: the classic property shot of a small room).
   */
  function standOf(id) {
    const r = def.rooms.find((x) => x.id === id);
    if (!r) return null;
    const key = `${def.id}/${id}`;
    if (standCache.has(key)) return standCache.get(key);
    let at = nav.settle(r.stand.at[0], r.stand.at[1], id);
    let a = r.stand.fixed ? (r.stand.heading || 0) * DEG : viewHeading(r, at, (r.stand.heading || 0) * DEG);
    if (!isOpenAir(r)) {
      const items = (r.furniture || [])
        .filter((f) => !FLAT.has(f.kind))
        .map((f) => ({ x: f.x, z: f.z, w: (f.w || 0.5) * (f.d || 0.5) * (HERO[f.kind] || 1), rad: Math.min(f.w || 0.5, f.d || 0.5) / 2, tall: TALL.has(f.kind) }));
      const leaves = (space?.userData.plan?.leaves || []).filter((l) => l.room === id && !l.folded);
      const [cx, cz] = interest(r);
      const q = rate(r, at, a, items, leaves);
      // the authored view stays unless it is a poor picture: something tall right in front of the
      // lens, a wall close by, (bedroom-sized rooms) hardly any furniture in frame; small rooms are
      // always composed, unless their stand is marked `fixed` (framed by hand, e.g. down a corridor
      // and through a door, which the rating cannot judge)
      const area = Math.abs(polygonArea(r.poly));
      const poor = !r.stand.fixed && (q.block || q.depth < 2 || area < 9 || (area < 14 && q.content < 0.3));
      if (poor) {
        let best = { sc: q.score, p: at, h: a };
        const tryAt = (p) => {
          const hs = [Math.atan2(cx - p[0], -(cz - p[1]))];
          for (let k = 0; k < 16; k++) hs.push((k / 16) * Math.PI * 2);
          for (const h of hs) {
            const sc = rate(r, p, h, items, leaves).score;
            if (sc > best.sc + 0.02) best = { sc, p, h };
          }
        };
        for (const e of nav.graph.get(id) || []) {
          const [dx, dz] = e.door.at;
          const l = Math.hypot(cx - dx, cz - dz) || 1;
          const p = nav.settle(dx + ((cx - dx) / l) * 0.3, dz + ((cz - dz) / l) * 0.3, id);
          if (Math.hypot(p[0] - dx, p[1] - dz) < 1.3) tryAt(p);
        }
        const b = polygonBounds(r.poly);
        const step = THREE.MathUtils.clamp(Math.sqrt(Math.abs(polygonArea(r.poly))) / 9, 0.4, 1.2);
        for (let x = b.minX + step / 2; x < b.maxX; x += step) {
          for (let z = b.minZ + step / 2; z < b.maxZ; z += step) if (nav.clear(x, z)?.id === id) tryAt([x, z]);
        }
        at = best.p;
        a = best.h;
      }
    }
    const stand = { at, yaw: worldYaw(a), authored: at[0] === r.stand.at[0] && at[1] === r.stand.at[1] };
    standCache.set(key, stand);
    return stand;
  }
  /** Resting tilt of the view: a small room is shot looking a little down at what furnishes it. */
  function restPitch(id = roomId) {
    const r = def?.rooms.find((x) => x.id === id);
    if (!r || isOpenAir(r)) return REST_PITCH;
    if (Number.isFinite(r.stand?.pitch)) return r.stand.pitch; // framed by hand
    const area = Math.abs(polygonArea(r.poly));
    return area < 7 ? -0.17 : area < 11 ? -0.12 : REST_PITCH;
  }
  /** Eye height: a small room is shot from chest height, which keeps its verticals upright. */
  function eyeFor(id) {
    const r = def?.rooms.find((x) => x.id === id);
    if (!r || isOpenAir(r)) return EYE_HEIGHT;
    const area = Math.abs(polygonArea(r.poly));
    return area < 7 ? 1.36 : area < 11 ? 1.47 : EYE_HEIGHT;
  }
  /** Lens for a room: wider in small rooms, as a photographer would choose. */
  function fovFor(id) {
    const r = def?.rooms.find((x) => x.id === id);
    if (!r || isOpenAir(r)) return baseFov;
    return Math.min(92, baseFov + THREE.MathUtils.clamp((11 - Math.abs(polygonArea(r.poly))) * 1.2, 0, 7));
  }

  const walk = {
    get active() {
      return active;
    },
    get roomId() {
      return roomId;
    },
    get space() {
      return space;
    },
    get heading() {
      return Math.round(((yaw / DEG) % 360) + 360) % 360;
    },
    get position() {
      return [pos.x, pos.z];
    },
    enter(builtSpace, id, { instant = false, pushIn = false } = {}) {
      stopGlide();
      space = builtSpace;
      def = space.userData.space;
      if (!navCache.has(def.id)) navCache.set(def.id, buildNav(def));
      nav = navCache.get(def.id);
      space.updateMatrixWorld(true);
      v.set(0, 0, -1).transformDirection(space.matrixWorld);
      rotY = -Math.atan2(v.x, -v.z);
      if (!active) savedFov = camera.fov;
      active = true;
      baseFov = app.size.aspect < 1 ? 84 : 70;
      fov = tFov = baseFov;
      camera.near = 0.05;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      space.setCeilings?.(true);
      roomId = null;
      vel.x = vel.z = 0;
      keys.clear();
      const target = def.rooms.some((r) => r.id === id) ? id : def.rooms[0].id;
      const stand = standOf(target);
      pos.x = stand.at[0];
      pos.z = stand.at[1];
      yaw = tYaw = stand.yaw;
      pitch = tPitch = restPitch(target);
      setRoom(target, { silent: true });
      fov = tFov;
      eye = tEye;
      if (pushIn && !instant && !app.reducedMotion) {
        // a short push-in as the view opens
        fov = tFov + 9;
        yaw = tYaw - 0.22;
      }
      applyCamera();
      lastHeading = -1;
      return Promise.resolve();
    },
    goTo(id, { duration } = {}) {
      if (!active || !space) return Promise.resolve();
      const stand = standOf(id);
      if (!stand) return Promise.resolve();
      const from = nav.locate(pos.x, pos.z)?.id || roomId;
      const path = findPath(def, from, id);
      const pts = [];
      if (path && path.length > 1) {
        for (let i = 1; i < path.length; i++) {
          const e = (nav.graph.get(path[i - 1]) || []).find((x) => x.to === path[i]);
          if (e) pts.push(e.door.at);
        }
      }
      pts.push(stand.at);
      return glideAlong(pts, { duration, endYaw: stand.yaw, rooms: path || [id] });
    },
    goToPoint(at, headingDeg) {
      if (!active || !space) return Promise.resolve();
      return glideAlong([at], { endYaw: headingDeg == null ? null : worldYaw(headingDeg * DEG) });
    },
    lookAt(headingDeg, pitchDeg = 0) {
      tYaw = yaw + wrap(headingDeg * DEG - yaw);
      tPitch = pitchDeg * DEG;
    },
    exit() {
      if (!active) return;
      active = false;
      stopGlide();
      keys.clear();
      drag.on = false;
      cursor.visible = false;
      cursorTarget = 0;
      camera.fov = savedFov;
      camera.near = 0.1;
      camera.rotation.order = 'XYZ';
      camera.updateProjectionMatrix();
      space?.setActiveRoom?.(null);
      space = null;
      def = null;
      nav = null;
      roomId = null;
      emit('hotspots', []);
    },
    update(dt) {
      if (!active || !space) return;
      const k = app.reducedMotion ? 1 : 1 - Math.exp(-dt * 11);
      // keyboard: turn + walk (ignored while a glide runs)
      const turn = (keys.has('ArrowRight') || keys.has('KeyE') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyQ') ? 1 : 0);
      if (turn) tYaw += turn * dt * 1.5;
      const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if ((f || s) && glide) stopGlide();
      if (!glide) {
        const a = localYaw(yaw);
        let wx = Math.sin(a) * f + Math.cos(a) * s, wz = -Math.cos(a) * f + Math.sin(a) * s;
        const l = Math.hypot(wx, wz);
        const speed = SPEED * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.8 : 1);
        if (l > 0) {
          wx = (wx / l) * speed;
          wz = (wz / l) * speed;
        }
        const kv = 1 - Math.exp(-dt * 9);
        vel.x += (wx - vel.x) * kv;
        vel.z += (wz - vel.z) * kv;
        const sp = Math.hypot(vel.x, vel.z);
        if (sp > 0.01) {
          const nx = pos.x + vel.x * dt, nz = pos.z + vel.z * dt;
          let r = nav.clear(nx, nz);
          if (r) {
            pos.x = nx;
            pos.z = nz;
          } else if ((r = nav.clear(nx, pos.z))) {
            pos.x = nx;
            vel.z = 0;
          } else if ((r = nav.clear(pos.x, nz))) {
            pos.z = nz;
            vel.x = 0;
          } else vel.x = vel.z = 0;
          if (r) {
            setRoom(r.id);
            bob += dt * sp * 6.5;
            cursorTarget = 0;
          }
        } else vel.x = vel.z = 0;
      }
      yaw += (tYaw - yaw) * k;
      pitch += (tPitch - pitch) * k;
      fov += (tFov - fov) * (app.reducedMotion ? 1 : 1 - Math.exp(-dt * 6));
      eye += (tEye - eye) * (app.reducedMotion ? 1 : 1 - Math.exp(-dt * 3.5));
      applyCamera();
      // floor cursor
      const cm = cursor.material;
      cm.opacity += (cursorTarget - cm.opacity) * Math.min(1, dt * 10);
      cursor.visible = cm.opacity > 0.02;
      const h = walk.heading;
      if (h !== lastHeading) {
        lastHeading = h;
        emit('heading', { deg: h });
      }
      if (getState().mode !== 'room') return;
      // hotspots: the rooms reachable from here (at their door) + the other viewpoints of this room
      const { width, height } = app.size;
      const out = [];
      const push = (id, index, name, kind, x, z, y) => {
        toWorld(x, z, y, v).project(camera);
        out.push({ id, index, name, kind, x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, visible: v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 });
      };
      const seen = new Set();
      for (const e of nav.graph.get(roomId) || []) {
        if (seen.has(e.to)) continue;
        seen.add(e.to);
        const target = def.rooms.find((r) => r.id === e.to);
        if (target) push(e.to, def.rooms.indexOf(target) + 1, target.name, 'door', e.door.at[0], e.door.at[1], 1.05);
      }
      const here = def.rooms.find((r) => r.id === roomId);
      for (const vp of here?.viewpoints || []) {
        if (Math.hypot(vp.at[0] - pos.x, vp.at[1] - pos.z) < 0.8) continue;
        push(`view:${vp.id}`, '•', vp.name, 'view', vp.at[0], vp.at[1], 0.9);
      }
      emit('hotspots', out);
    },
    /** Handles a hotspot of kind 'view' (a named standing point of the current room). */
    goToView(viewId) {
      const here = def?.rooms.find((r) => r.id === roomId);
      const vp = here?.viewpoints?.find((x) => x.id === viewId);
      if (!vp) return Promise.resolve();
      const at = nav.settle(vp.at[0], vp.at[1], roomId);
      return walk.goToPoint(at, vp.heading);
    },
    dispose() {
      walk.exit();
      cursor.removeFromParent();
      cursor.geometry.dispose();
      cursor.material.dispose();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
    },
  };
  app.addUpdate((dt) => walk.update(dt), 10);
  return walk;
}
