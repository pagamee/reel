// Dev harness for the interior shell and lighting (vite dev server only).
//   /dev/room.html?space=A33&room=soggiorno&mood=chiaro|scuro&view=fp|cut|orbit&yaw=&pitch=&q=low|medium|high
//        &time=giorno|tramonto|sera  &probe=1 (room reflection probe as scene.environment)
//        &nosite=1 (sky only: faster)  &furniture=0  &lighting=0  &vegetation=0  &fov=68  &clean=1
//   The environment and the built space are composed with the space raised to about 20 m and +z looking at the
//   horizon, so the view through the glazing shows sky, city and pines.
//   window.__dev = { ready, app, env, built, look(yaw, pitch), goto(roomId), cut(on), mood(m), time(t), probe(on), stats(), issues }
import * as THREE from 'three';
import { createApp } from '../src/core/app.js';
import { createPost } from '../src/core/post.js';
import { configureMaterials, updateMaterials } from '../src/materials/library.js';
import { createEnvironment } from '../src/exterior/environment.js';
import { createVegetation } from '../src/exterior/vegetation.js';
import { getSpace, spaceBounds } from '../src/data/layouts.js';
import { buildUnit, buildShared } from '../src/interiors/builder.js';
import { setFurnitureQuality } from '../src/interiors/furniture.js';

const p = new URLSearchParams(location.search);
const spaceId = p.get('space') || 'A33';
const mood = p.get('mood') || 'chiaro';
let view = p.get('view') || 'fp';
const app = createApp({ container: document.getElementById('stage'), autoQuality: false });
app.post = createPost(app);
configureMaterials({ renderer: app.renderer, quality: app.quality });
setFurnitureQuality?.(app.quality);

const env = createEnvironment(app, { site: !p.get('nosite'), time: p.get('time') || 'tramonto' });
let siteKit = null;
if (!p.get('nosite')) {
  siteKit = createVegetation(app);
  app.scene.add(siteKit.group);
  env.populate?.(siteKit, {});
  siteKit.build();
}

const space = getSpace(spaceId);
if (!space) throw new Error(`layout sconosciuto: ${spaceId}`);
const t0 = performance.now();
const opts = { app, quality: app.quality, furniture: p.get('furniture') !== '0', lighting: p.get('lighting') !== '0', vegetation: p.get('vegetation') !== '0' };
const built = space.kind === 'shared' ? buildShared(space, mood, opts) : buildUnit(space, mood, opts);
const buildMs = Math.round(performance.now() - t0);
const b = spaceBounds(space);
const bi = spaceBounds(space, { interiorOnly: true });
built.position.set(-10 - b.cx, 20, 21 - bi.maxZ);
app.scene.add(built);
built.updateMatrixWorld(true);
const centre = built.localToWorld(new THREE.Vector3(b.cx, 0, b.cz));
env.focusShadows(centre.clone().setY(21), Math.max(b.width, b.depth) * 0.75 + 3);

const cam = app.camera;
let roomId = p.get('room') || space.rooms[0].id;
let yaw = 0, pitch = 0;
function applyLook() {
  cam.rotation.order = 'YXZ';
  cam.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0);
}
function setView(v) {
  view = v;
  if (v === 'fp') {
    const stand = built.getStand(roomId) || built.getStand(space.rooms[0].id);
    cam.position.copy(stand.position);
    cam.fov = +p.get('fov') || 68;
    cam.near = 0.05;
    yaw = p.has('yaw') ? +p.get('yaw') : stand.heading;
    pitch = +p.get('pitch') || 0;
    applyLook();
    built.setCeilings(true);
    built.setActiveRoom(roomId);
    env.setMode('room');
    env.setInterior(true);
  } else {
    const radius = Math.max(b.width, b.depth) / 2;
    cam.rotation.order = 'XYZ';
    cam.near = 0.1;
    if (v === 'cut') {
      const az = ((+p.get('az') || 0) * Math.PI) / 180;
      const el = ((+p.get('el') || 55) * Math.PI) / 180;
      const dist = radius * (+p.get('dist') || 2.3);
      cam.position.set(centre.x + Math.sin(az) * Math.cos(el) * dist, centre.y + Math.sin(el) * dist, centre.z + Math.cos(az) * Math.cos(el) * dist);
      cam.fov = +p.get('fov') || 38;
      cam.lookAt(centre);
      built.setCeilings(false);
      built.setActiveRoom(null);
      env.setMode('unit');
    } else {
      const az = ((+p.get('az') || -35) * Math.PI) / 180;
      const dist = radius * (+p.get('dist') || 2.6);
      cam.position.set(centre.x + Math.sin(az) * dist, centre.y + (+p.get('h') || 2.2), centre.z + Math.cos(az) * dist);
      cam.fov = +p.get('fov') || 45;
      cam.lookAt(centre.x, centre.y + 1.3, centre.z);
      built.setCeilings(true);
      built.setActiveRoom(p.get('room') || null);
      env.setMode('exterior');
    }
    env.setInterior(false);
  }
  cam.updateProjectionMatrix();
  for (let i = 0; i < 40; i++) env.update(0.1);
}
setView(view);

app.addUpdate((dt, t) => {
  updateMaterials(dt);
  env.update(dt, t);
  siteKit?.update(dt, t);
});
app.start();

let skyEnv = null;
function probe(on = true) {
  if (on) {
    skyEnv = skyEnv || app.scene.environment;
    const tex = built.getProbe(roomId, { renderer: app.renderer, scene: app.scene });
    if (tex) app.scene.environment = tex;
  } else if (skyEnv) app.scene.environment = env.envMap || skyEnv;
}
function stats() {
  const r = app.renderer;
  const auto = r.info.autoReset;
  r.info.autoReset = false;
  const measure = (shadows) => {
    const prev = env.sun.castShadow;
    env.sun.castShadow = shadows;
    r.info.reset();
    r.render(app.scene, app.camera);
    env.sun.castShadow = prev;
    return { calls: r.info.render.calls, triangles: r.info.render.triangles };
  };
  const out = { space: spaceId, quality: app.quality.level, buildMs, built: built.userData.stats, frameWithShadows: measure(true), frame: measure(false), issues: built.userData.issues || [] };
  r.info.autoReset = auto;
  return out;
}

const info = document.getElementById('info');
info.textContent = `${spaceId} · ${view === 'fp' ? roomId : view} · ${mood} · ${env.time} · q=${app.quality.level} · ${buildMs} ms`;
if (p.get('clean')) info.remove();

window.__dev = {
  ready: false, app, env, built, THREE, issues: built.userData.issues || [],
  look(y, pt = 0) {
    yaw = y;
    pitch = pt;
    applyLook();
  },
  goto(id, y, pt) {
    roomId = id;
    const stand = built.getStand(id);
    if (!stand) return false;
    view = 'fp';
    cam.position.copy(stand.position);
    cam.fov = +p.get('fov') || 68;
    cam.near = 0.05;
    cam.updateProjectionMatrix();
    yaw = y ?? stand.heading;
    pitch = pt ?? 0;
    applyLook();
    built.setCeilings(true);
    built.setActiveRoom(id);
    env.setInterior(true);
    return true;
  },
  view: setView,
  cut(on = true) {
    built.setCutaway(on);
  },
  mood: (m) => built.setMood(m),
  time: (t, d = 0) => env.setTime(t, { duration: d }),
  probe, stats,
};
// two frames so shaders are compiled and the first shadow map exists
requestAnimationFrame(() => requestAnimationFrame(() => {
  if (p.get('probe')) probe(true);
  window.__dev.ready = true;
}));
