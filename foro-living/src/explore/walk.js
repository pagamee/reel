// First-person look / walk controller for room mode.
// FOUNDATION PLACEHOLDER with the final API: drag to look (mouse + touch), arrow keys to turn,
// glide to another room, compass heading, door hotspots. The explore engineer adds WASD walking,
// collision against the room polygon and floor markers.
import * as THREE from 'three';
import gsap from 'gsap';
import { doorGraph, EYE_HEIGHT } from '../data/layouts.js';
import { emit, getState } from '../core/state.js';

const DEG = Math.PI / 180;

/**
 * createWalk(ctx) → walk                  ctx = { app, director }
 *  walk.enter(builtSpace, roomId, { instant = false } = {}) → Promise<void>
 *        builtSpace = group returned by buildUnit/buildShared (already in the scene)
 *  walk.goTo(roomId, { duration = 1.4 } = {}) → Promise<void>      glide to another room
 *  walk.exit()                              gives the camera back (caller re-enables the director)
 *  walk.lookAt(headingDeg, pitchDeg = 0)    world compass heading (0 = north = −Z, clockwise)
 *  walk.active (bool), walk.roomId, walk.heading (deg 0..359)
 *  walk.update(dt)      emits 'heading' ({ deg }) and 'hotspots'
 *                       ([{ id, index, name, kind:'door', x, y, visible }]) while state.mode === 'room'
 */
export function createWalk(ctx) {
  const { app } = ctx;
  const { camera, canvas } = app;
  let space = null; // built group
  let roomId = null;
  let active = false;
  let yaw = 0; // radians, 0 = looking towards −Z, positive = clockwise from above
  let pitch = 0;
  let tYaw = 0;
  let tPitch = 0;
  let savedFov = camera.fov;
  let lastHeading = -1;
  let tween = null;
  const keys = new Set();
  const v = new THREE.Vector3();
  const drag = { on: false, x: 0, y: 0, id: null };

  const worldHeading = (localDeg) => {
    // layout heading (local) → world yaw, accounting for the staging rotation of the space
    const d = new THREE.Vector3(Math.sin(localDeg * DEG), 0, -Math.cos(localDeg * DEG)).transformDirection(space.matrixWorld);
    return Math.atan2(d.x, -d.z);
  };

  function onDown(e) {
    if (!active) return;
    drag.on = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.id = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onMove(e) {
    if (!active || !drag.on || e.pointerId !== drag.id) return;
    const k = (camera.fov * DEG) / app.size.height; // drag the world, not the camera
    tYaw -= (e.clientX - drag.x) * k;
    tPitch = THREE.MathUtils.clamp(tPitch + (e.clientY - drag.y) * k, -1.2, 1.2);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  function onUp(e) {
    if (e.pointerId === drag.id) drag.on = false;
  }
  const onKey = (e) => {
    if (!active) return;
    if (e.type === 'keydown') keys.add(e.code);
    else keys.delete(e.code);
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  function applyCamera() {
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitch, -yaw, 0);
  }

  function place(id, instant, duration = 1.4) {
    const stand = space.getStand(id);
    if (!stand) return Promise.resolve();
    roomId = id;
    space.setActiveRoom?.(id);
    const endYaw = worldHeading(stand.heading);
    tween?.kill();
    if (instant || app.reducedMotion) {
      camera.position.copy(stand.position);
      yaw = tYaw = endYaw;
      pitch = tPitch = 0;
      applyCamera();
      return Promise.resolve();
    }
    // shortest turn
    let dy = endYaw - tYaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const s = { t: 0 };
    const from = camera.position.clone();
    const y0 = tYaw;
    const p0 = tPitch;
    return new Promise((resolve) => {
      tween = gsap.to(s, {
        t: 1,
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          camera.position.lerpVectors(from, stand.position, s.t);
          tYaw = y0 + dy * s.t;
          tPitch = p0 * (1 - s.t);
        },
        onComplete: resolve,
        onInterrupt: resolve,
      });
    });
  }

  const walk = {
    get active() {
      return active;
    },
    get roomId() {
      return roomId;
    },
    get heading() {
      return Math.round(((yaw / DEG) % 360) + 360) % 360;
    },
    enter(builtSpace, id, { instant = false } = {}) {
      space = builtSpace;
      if (!active) savedFov = camera.fov;
      active = true;
      camera.fov = app.size.aspect < 1 ? 82 : 68;
      camera.near = 0.05;
      camera.updateProjectionMatrix();
      space.setCeilings?.(true);
      if (!instant && !app.reducedMotion) {
        // start the glide from the current camera orientation
        const d = camera.getWorldDirection(v);
        yaw = tYaw = Math.atan2(d.x, -d.z);
        pitch = tPitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      }
      return place(id, instant, 1.8);
    },
    goTo(id, { duration = 1.4 } = {}) {
      if (!active || !space) return Promise.resolve();
      return place(id, false, duration);
    },
    lookAt(headingDeg, pitchDeg = 0) {
      tYaw = headingDeg * DEG;
      tPitch = pitchDeg * DEG;
    },
    exit() {
      if (!active) return;
      active = false;
      tween?.kill();
      keys.clear();
      drag.on = false;
      camera.fov = savedFov;
      camera.near = 0.1;
      camera.rotation.order = 'XYZ';
      camera.updateProjectionMatrix();
      space?.setCeilings?.(false);
      space?.setActiveRoom?.(null);
      space = null;
      roomId = null;
      emit('hotspots', []);
    },
    update(dt) {
      if (!active || !space) return;
      const turn = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      if (turn) tYaw += turn * dt * 1.4;
      const k = app.reducedMotion ? 1 : 1 - Math.exp(-dt * 12);
      yaw += (tYaw - yaw) * k;
      pitch += (tPitch - pitch) * k;
      applyCamera();
      const h = walk.heading;
      if (h !== lastHeading) {
        lastHeading = h;
        emit('heading', { deg: h });
      }
      if (getState().mode !== 'room') return;
      // door hotspots: the rooms reachable from here, drawn at their standing point
      const def = space.userData.space;
      const edges = doorGraph(def).get(roomId) || [];
      const { width, height } = app.size;
      const seen = new Set();
      const out = [];
      for (const e of edges) {
        if (seen.has(e.to)) continue;
        seen.add(e.to);
        const target = def.rooms.find((r) => r.id === e.to);
        v.set(e.door.at[0], 1.0, e.door.at[1]);
        space.localToWorld(v);
        v.project(camera);
        out.push({
          id: e.to,
          index: def.rooms.indexOf(target) + 1,
          name: target.name,
          kind: 'door',
          x: (v.x * 0.5 + 0.5) * width,
          y: (-v.y * 0.5 + 0.5) * height,
          visible: v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1,
        });
      }
      emit('hotspots', out);
    },
    dispose() {
      walk.exit();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    },
  };
  app.addUpdate((dt) => walk.update(dt), 10);
  return walk;
}
