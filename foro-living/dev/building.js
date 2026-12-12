// Dev harness for the building (vite dev server only): environment + vegetation + building in the
// composition order of the spec.
//   /dev/building.html?shot=hero|plaza|elevation|close|up|top|back|intro|exterior|servizi|arrivo
//        &q=low|medium|high   &time=giorno|tramonto|sera
//        &cut=<floor>         building.setCutaway(floor, 1)
//        &mount=<spaceId>     building.mountSpace(id) + cutaway at its cutFloor + camera on its focus
//        &hi=<unitId>         building.highlightUnit(id)      &hf=<floor>  highlightFloor
//        &cam=x,y,z&tgt=x,y,z&fov=40   free camera            &noenv=1     no site plants
//        &markers=1           debug markers: unit shells / lobes / deck outlines
//   window.__dev = { ready, app, building, env, info(), shot(name), view(pos, tgt, fov), mod }
import * as THREE from 'three';
import { createApp } from '../src/core/app.js';
import { createPost } from '../src/core/post.js';
import { configureMaterials, updateMaterials } from '../src/materials/library.js';
import { createEnvironment } from '../src/exterior/environment.js';
import { createVegetation } from '../src/exterior/vegetation.js';
import * as mod from '../src/exterior/building.js';
import { getSpace } from '../src/data/layouts.js';

const p = new URLSearchParams(location.search);
const app = createApp({ container: document.getElementById('stage'), autoQuality: false });
app.post = createPost(app);
configureMaterials({ renderer: app.renderer, quality: app.quality });

const env = createEnvironment(app, { time: p.get('time') || 'tramonto' });
const vegetation = createVegetation(app);
const t0 = performance.now();
const building = mod.buildBuilding({ app, env, vegetation });
const buildMs = performance.now() - t0;
app.scene.add(building, vegetation.group);
if (!p.get('noenv')) env.populate?.(vegetation, { building, footprint: mod.SITE.footprint });
vegetation.build();
env.focusShadows(new THREE.Vector3(...mod.SITE.shadowCenter), mod.SITE.shadowRadius);

const SHOTS = {
  hero: { ...mod.SHOTS.intro, mode: 'intro' },
  intro: { ...mod.SHOTS.intro, mode: 'intro' },
  exterior: { ...mod.SHOTS.exterior, mode: 'exterior' },
  servizi: { ...mod.SHOTS.servizi, mode: 'servizi' },
  arrivo: { ...mod.SHOTS.arrivo, mode: 'arrivo' },
  plaza: { position: [-58, 1.7, 92], target: [-4, 19, 2], fov: 47, mode: 'arrivo' }, // ref A.jpg top-left
  elevation: { position: [0, 24, 150], target: [0, 21, 0], fov: 37, mode: 'exterior' }, // ref r6
  close: { position: [-12.5, 31.5, 24.5], target: [1.5, 27.2, 9], fov: 42, mode: 'unit' }, // ref img-021
  up: { position: [-14, 10.6, 22], target: [-4, 30, 6], fov: 62, mode: 'arrivo' }, // ref img-000
  top: { position: [0, 150, 30], target: [0, 9, 0], fov: 40, mode: 'exterior' },
  back: { position: [110, 36, -150], target: [0, 18, 0], fov: 36, mode: 'exterior' },
  base: { position: [-30, 7, 62], target: [-14, 6, 10], fov: 46, mode: 'arrivo' },
};

function view(pos, tgt, fov) {
  app.camera.position.set(...pos);
  if (fov) app.camera.fov = fov;
  app.camera.updateProjectionMatrix();
  app.camera.lookAt(...tgt);
}
function shot(name) {
  const s = SHOTS[name] || SHOTS.hero;
  env.setMode?.(s.mode || 'exterior');
  view(s.position, s.target, s.fov);
}
shot(p.get('shot') || 'hero');
const nums = (k) => p.get(k)?.split(',').map(Number);
if (p.get('cam')) view(nums('cam'), nums('tgt') || [0, 20, 0], +p.get('fov') || undefined);

function mount(id) {
  building.mountSpace(id || null);
  if (!id) return building.setCutaway(null, 0);
  const a = building.getUnitAnchor(id) || building.getServiceAnchor(id);
  if (!a) return null;
  building.setCutaway(a.cutFloor, 1);
  env.setMode?.('unit');
  const r = 16;
  const pos = a.focus.clone().addScaledVector(a.normal, r * 1.5).add(new THREE.Vector3(0, r * 1.7, 0));
  view(pos.toArray(), a.focus.toArray(), 40);
  return a;
}
if (p.get('cut')) building.setCutaway(+p.get('cut'), 1);
if (p.get('mount')) mount(p.get('mount'));
if (p.get('hi')) building.highlightUnit(p.get('hi'));
if (p.get('hf')) building.highlightFloor(+p.get('hf'));

if (p.get('markers')) {
  // debug: staged unit shells (red), lobes (yellow), roof deck outlines (cyan)
  const line = (pts, y, color) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((q) => new THREE.Vector3(q[0], y, q[1])));
    const l = new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color, depthTest: false }));
    l.renderOrder = 20;
    app.scene.add(l);
  };
  for (const st of Object.values(mod.UNIT_STAGING)) {
    line(st.shell, st.y + 0.3, 0xff4040);
    for (const l of st.lobes) line(Array.from({ length: 40 }, (_, i) => [l.x + l.r * Math.cos(i * 0.157), l.z + l.r * Math.sin(i * 0.157)]), st.y + 0.3, 0xffe040);
  }
  for (const d of Object.values(mod.ROOF_DECKS)) {
    const c = Math.cos(d.rotationY), s = Math.sin(d.rotationY);
    line(d.outline.map(([x, z]) => [d.center[0] + x * c + z * s, d.center[1] - x * s + z * c]), d.y + 0.2, 0x40e0ff);
  }
  for (const st of Object.values(mod.SERVICE_STAGING)) if (st.outline) for (const o of st.outline) line(o, st.y + 0.4, 0x40ff80);
}

app.addUpdate((dt, t) => {
  updateMaterials(dt);
  env.update(dt, t);
  building.update(dt, t);
  vegetation.update(dt, t);
});
app.start();

/** renderer.info of ONE frame: whole scene and the building alone (colour pass + shadow pass). */
function info() {
  const r = app.renderer;
  const auto = r.info.autoReset;
  r.info.autoReset = false;
  const measure = () => {
    r.info.reset();
    r.render(app.scene, app.camera);
    return { calls: r.info.render.calls, triangles: r.info.render.triangles };
  };
  const all = measure();
  building.visible = false;
  const without = measure();
  building.visible = true;
  r.info.autoReset = auto;
  return {
    quality: app.quality.level,
    scene: all,
    building: { calls: all.calls - without.calls, triangles: all.triangles - without.triangles },
    buildMs: Math.round(buildMs),
    stats: building.stats(),
    geometries: r.info.memory.geometries,
    textures: r.info.memory.textures,
  };
}
document.getElementById('info').textContent = `edificio · ${p.get('shot') || 'hero'} · ${env.time} · q=${app.quality.level} · build ${Math.round(buildMs)} ms`;
if (p.get('clean')) document.getElementById('info').remove();
window.__dev = { ready: true, app, env, building, vegetation, info, shot, view, mount, mod, THREE, getSpace };
