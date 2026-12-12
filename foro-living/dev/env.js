// Dev harness for the environment and the vegetation kit (vite dev server only).
//   /dev/env.html?shot=hero|plaza|plaza2|aerial|street|terrace|back|plants|trees
//        &time=giorno|tramonto|sera   &q=low|medium|high
//        &building=1    builds the current src/exterior/building.js instead of the grey stand-in
//        &cam=x,y,z&tgt=x,y,z&fov=40  free camera      &interior=1   env.setInterior(true)
//        &mode=intro|exterior|arrivo|unit|room         &nosite=1     sky + plain ground only
//   window.__dev = { ready, app, env, vegetation, info(), shot(name), setTime(name) }
import * as THREE from 'three';
import { createApp } from '../src/core/app.js';
import { createPost } from '../src/core/post.js';
import { configureMaterials, updateMaterials, getMaterial } from '../src/materials/library.js';
import { createEnvironment } from '../src/exterior/environment.js';
import { createVegetation, PLANT_KINDS, PLANT_SIZES } from '../src/exterior/vegetation.js';

const p = new URLSearchParams(location.search);
const shotName = p.get('shot') || 'hero';
const plantsPage = shotName === 'plants' || shotName === 'trees';
const app = createApp({ container: document.getElementById('stage'), autoQuality: false });
app.post = createPost(app);
configureMaterials({ renderer: app.renderer, quality: app.quality });

const env = createEnvironment(app, { site: !plantsPage && !p.get('nosite'), time: p.get('time') || 'tramonto' });
const vegetation = createVegetation(app);
app.scene.add(vegetation.group);

const SHOTS = {
  hero: { position: [-170, 24, 230], target: [0, 24, 0], fov: 30, mode: 'intro' },
  exterior: { position: [-105, 34, 150], target: [0, 21, 0], fov: 36, mode: 'exterior' },
  plaza: { position: [-34, 2.4, 98], target: [-2, 19, 0], fov: 48, mode: 'arrivo' },
  plaza2: { position: [34, 1.7, 90], target: [-30, 9, 30], fov: 55, mode: 'arrivo' },
  plaza3: { position: [-44, 1.7, 44], target: [60, 6, 70], fov: 55, mode: 'arrivo' },
  aerial: { position: [150, 170, 290], target: [0, 5, 20], fov: 40, mode: 'exterior' },
  street: { position: [-150, 1.7, 100.5], target: [60, 9, 121], fov: 50, mode: 'arrivo' },
  terrace: { position: [-6, 30, 22], target: [-40, 24, 300], fov: 58, mode: 'room', interior: true },
  terrace2: { position: [20, 30, 22], target: [200, 22, 220], fov: 58, mode: 'room', interior: true },
  back: { position: [150, 30, -190], target: [0, 18, 0], fov: 38, mode: 'exterior' },
  plants: { position: [0.4, 1.5, 6.4], target: [0.4, 0.55, 0], fov: 42, mode: 'unit' },
  trees: { position: [4, 5, 44], target: [4, 7.4, 0], fov: 40, mode: 'unit' },
};

let building = null;
if (plantsPage) buildPlantsPage();
else {
  if (p.get('building')) {
    try {
      const mod = await import('../src/exterior/building.js');
      building = mod.buildBuilding({ app, env, vegetation });
      app.scene.add(building);
      app.addUpdate((dt, t) => building.update?.(dt, t));
    } catch (err) {
      console.error('[dev/env] building.js non costruibile, uso il volume grigio', err);
    }
  }
  if (!building) building = standIn();
  env.populate(vegetation, { building });
}
vegetation.build();

function standIn() {
  // grey stand-in of the building: base 108 × 9 × 48 m and towers 95 × 31 × 32 m (top at 40 m)
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.85 });
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(108, 9, 48), mat);
  base.position.set(0, 4.5, -2);
  g.add(base);
  const xs = [-38, -19, 0, 19, 38];
  xs.forEach((x, i) => {
    const h = 26 + (i % 3) * 2.5;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, h, 28), mat);
    t.scale.z = 1.35;
    t.position.set(x, 9 + h / 2, -2 + (i % 2) * 3);
    g.add(t);
  });
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  g.name = 'stand-in';
  app.scene.add(g);
  return g;
}

function buildPlantsPage() {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), getMaterial('stonePaving'));
  ground.geometry.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 400));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.01;
  ground.receiveShadow = true;
  app.scene.add(ground);
  // 1.75 m human silhouette
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#23262b';
  g.beginPath();
  g.arc(64, 44, 30, 0, 6.3);
  g.fill();
  g.beginPath();
  g.roundRect(22, 82, 84, 200, 26);
  g.fill();
  g.fillRect(30, 260, 30, 250);
  g.fillRect(68, 260, 30, 250);
  const tex = new THREE.CanvasTexture(c);
  const human = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.75), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }));
    m.position.y = 0.875 + 0.01;
    return m;
  };
  const stone = getMaterial('travertine');
  if (shotName === 'plants') {
    const h = human();
    h.position.x = -3.6;
    app.scene.add(h);
    // planter 0.55 m tall for the cascade and a mixed composition, as on the terraces
    const planter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.6), stone);
    planter.position.set(3.1, 0.285, -0.3);
    planter.castShadow = planter.receiveShadow = true;
    app.scene.add(planter);
    const row = [['shrub', -2.7, 1], ['shrub', -1.7, 2], ['lavender', -0.8, 3], ['grassTuft', 0, 4], ['fern', 0.9, 5]];
    for (const [k, x, s] of row) vegetation.add(k, { position: [x, 0.01, 0.6], seed: s * 3.3 });
    for (let i = 0; i < 3; i++) vegetation.add('hedge', { position: [-2.4 + i, 0.01, -1.6], seed: 40 + i });
    // on the planter: cascades over the front rim (+Z), shrubs and grasses behind
    for (let i = 0; i < 3; i++) vegetation.add('cascade', { position: [2.05 + i * 1.05, 0.56, 0], scale: [1, 0.8 + i * 0.3, 1], rotation: 0, seed: 7 + i });
    for (let i = 0; i < 4; i++) vegetation.add(i % 2 ? 'shrub' : 'grassTuft', { position: [1.9 + i * 0.8, 0.52, -0.3], scale: 0.8, seed: 20 + i });
    vegetation.add('lavender', { position: [4.5, 0.52, -0.3], seed: 30 });
    env.focusShadows(new THREE.Vector3(0.5, 0.5, 0), 6);
  } else {
    const h = human();
    h.position.set(-14.5, 0.885, 2);
    app.scene.add(h);
    vegetation.add('tree', { position: [-11, 0.01, 0], seed: 1 });
    vegetation.add('tree', { position: [-6, 0.01, 0], seed: 2 });
    vegetation.add('olive', { position: [-1, 0.01, 0], seed: 3 });
    vegetation.add('oak', { position: [5, 0.01, 0], seed: 4 });
    vegetation.add('pine', { position: [16, 0.01, -2], seed: 5 });
    vegetation.add('pine', { position: [30, 0.01, -6], scale: 1.2, seed: 6 });
    env.focusShadows(new THREE.Vector3(6, 6, 0), 30);
  }
}

function applyShot(name) {
  const s = SHOTS[name] || SHOTS.hero;
  const num = (k) => p.get(k)?.split(',').map(Number);
  const pos = (name === shotName && num('cam')) || s.position;
  const tgt = (name === shotName && num('tgt')) || s.target;
  app.camera.position.set(...pos);
  app.camera.fov = (name === shotName && +p.get('fov')) || s.fov;
  app.camera.updateProjectionMatrix();
  app.camera.lookAt(...tgt);
  env.setMode(p.get('mode') || s.mode);
  env.setInterior(p.has('interior') ? p.get('interior') === '1' : !!s.interior);
  if (!plantsPage) env.focusShadows(new THREE.Vector3(0, 18, 4), 75);
  // settle the smoothed mode multipliers at once
  for (let i = 0; i < 60; i++) env.update(0.1);
}
applyShot(shotName);

app.addUpdate((dt, t) => {
  updateMaterials(dt);
  env.update(dt, t);
  vegetation.update(dt, t);
});
app.start();

function info() {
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
  const all = measure(true);
  const noShadow = measure(false);
  const vis = vegetation.group.visible;
  vegetation.group.visible = false;
  if (env.farVegetation) env.farVegetation.group.visible = false;
  if (building) building.visible = false;
  const envOnly = measure(false);
  vegetation.group.visible = vis;
  if (env.farVegetation) env.farVegetation.group.visible = true;
  if (building) building.visible = true;
  r.info.autoReset = auto;
  return { quality: app.quality.level, time: env.time, lightsOn: +env.lightsOn.toFixed(2), withShadows: all, colour: noShadow, environmentOnly: envOnly, vegetation: vegetation.stats(), farVegetation: env.farVegetation?.stats(), fps: Math.round(app.stats?.fps || 0) };
}

document.getElementById('info').textContent = `ambiente · ${shotName} · ${env.time} · q=${app.quality.level}${p.get('building') ? ' · building.js' : ''}`;
if (p.get('clean')) document.getElementById('info').remove();
window.__dev = { ready: true, app, env, vegetation, building, info, shot: applyShot, setTime: (n, d = 0) => env.setTime(n, { duration: d }), THREE, PLANT_KINDS, PLANT_SIZES };
