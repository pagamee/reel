// Dev swatch page: every library material on a sphere + a plane under the dusk light.
//   /dev/materials.html                    all materials (paged: ?page=0,1,2…  ?per=12)
//   /dev/materials.html?m=oakParquet,marbleLight     only these (bigger)
//   /dev/materials.html?roles=1&mood=scuro           the mood roles for a mood
//   &q=low|medium|high   &light=studio (neutral light)
import * as THREE from 'three';
import { createApp } from '../src/core/app.js';
import { createPost } from '../src/core/post.js';
import { createEnvironment } from '../src/exterior/environment.js';
import { configureMaterials, getMaterial, MATERIAL_NAMES, ROLE_NAMES, resolveMaterialName, uvMetres, updateMaterials } from '../src/materials/library.js';

const p = new URLSearchParams(location.search);
const mood = p.get('mood') || 'chiaro';
const app = createApp({ container: document.getElementById('stage'), autoQuality: false });
app.post = createPost(app);
configureMaterials({ renderer: app.renderer, quality: app.quality });
const env = createEnvironment(app, { ground: false, fog: false });

let names = p.get('m') ? p.get('m').split(',') : p.get('roles') ? ROLE_NAMES : MATERIAL_NAMES;
const per = parseInt(p.get('per') || (p.get('m') ? names.length : 12), 10);
const page = parseInt(p.get('page') || '0', 10);
const pages = Math.ceil(names.length / per);
names = names.slice(page * per, page * per + per);

const cols = parseInt(p.get('cols') || Math.min(names.length, names.length <= 3 ? names.length : names.length <= 8 ? 4 : 6), 10);
const rows = Math.ceil(names.length / cols);
const S = 2.2; // panel size in metres
const GAP = 0.35;
const root = new THREE.Group();
app.scene.add(root);

function label(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(14,18,16,0.75)';
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#f3ede2';
  g.font = '500 30px system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillText(text, 14, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(S, S / 8), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return m;
}

const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.95 }));
backdrop.position.z = -0.05;
backdrop.receiveShadow = true;
root.add(backdrop);

names.forEach((name, i) => {
  const cx = (i % cols) * (S + GAP);
  const cy = -Math.floor(i / cols) * (S + GAP + S / 8);
  const mat = getMaterial(name, mood);
  // wall panel (vertical, like a wall / slab) + floor strip (grazing view) + sphere
  const wall = new THREE.Mesh(uvMetres(new THREE.PlaneGeometry(S, S), S, S), mat);
  wall.position.set(cx, cy, 0);
  wall.receiveShadow = true;
  const sphereR = S * 0.24;
  const sphere = new THREE.Mesh(uvMetres(new THREE.SphereGeometry(sphereR, 64, 32), 2 * Math.PI * sphereR, Math.PI * sphereR), mat);
  sphere.position.set(cx + S * 0.22, cy - S * 0.2, sphereR + 0.02);
  sphere.castShadow = sphere.receiveShadow = true;
  const lbl = label(p.get('roles') ? `${name} → ${resolveMaterialName(name, mood)}` : name);
  lbl.position.set(cx, cy - S / 2 - S / 16, 0.01);
  root.add(wall, sphere, lbl);
});

const w = cols * (S + GAP) - GAP;
const hgt = rows * (S + GAP + S / 8) - GAP;
root.position.set(-w / 2 + S / 2, hgt / 2 - S / 2, 0);

const cam = app.camera;
cam.fov = 30;
cam.near = 0.1;
cam.far = 500;
function frame() {
  const vFit = hgt / 2 / Math.tan((cam.fov * Math.PI) / 360);
  const hFit = w / 2 / Math.tan((cam.fov * Math.PI) / 360) / app.size.aspect;
  cam.position.set(0, 0, Math.max(vFit, hFit) * 1.06);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}
frame();
app.onResize(frame);

// dusk key light raking across the panels (so normal maps read) + soft fill
env.sun.position.set(-9, 7, 10);
env.sun.target.position.set(0, 0, 0);
env.sun.intensity = 3.0;
const sc = env.sun.shadow.camera;
sc.left = -w;
sc.right = w;
sc.top = hgt;
sc.bottom = -hgt;
sc.near = 0.5;
sc.far = 60;
sc.updateProjectionMatrix();
env.sun.shadow.mapSize.set(2048, 2048);
app.post.setAO({ radius: 0.5, intensity: 1.6 });
if (p.get('light') === 'studio') {
  // neutral light to judge albedo; default is the dusk rig used by the experience
  env.sun.color.set(0xffffff);
  env.hemi.color.set(0xffffff);
  env.hemi.groundColor.set(0x888888);
  env.hemi.intensity = 1.2;
}

app.addUpdate((dt) => updateMaterials(dt));
app.start();
document.getElementById('info').textContent = `materiali · mood ${mood} · q=${app.quality.level} · pagina ${page + 1}/${pages} (${names.join(', ')})`;
window.__mat = { app, names, pages, ready: true };
