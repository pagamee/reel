// Furniture studio (dev only, never part of the production build).
//   ONE ITEM   /dev/furniture.html?kind=sofa&variant=&mood=chiaro|scuro&w=&d=&h=&view=three|front|side|back|top|low&q=low|medium|high
//              &seed=  &height=2.8 (room clear height)  &human=0  &lights=0  &dark=1 (dim studio: judge the glow)
//              &hints={"chaise":"left","seatDepth":0.9}   extra per-kind hints (JSON)  &roomType=bagno
//              &az=35&el=25 (custom camera angles)  &zoom=0.86 (fraction of the frame the subject may fill)
//   GALLERY    ?all=1&family=living|storage|kitchen|night|bath|outdoor|garden|shared|all&page=0&per=12&n=3&cols=
//              the kinds of a family with the variants and the most common sizes used by src/data/layouts.js
//              (n = sizes per variant; &kinds=sofa,rug restricts it), each labelled with size and triangles
//              (orange label = no builder yet, neutral generic; ⚠ = geometry outside the w × d footprint)
//   ROOM       ?room=A33/soggiorno   furnishRoom() of a real room on the studio floor (placement, lifts, lights)
//   BATCH      __dev.show({ kind:'rug', w:2, d:1.4, view:'top' }) switches the subject without reloading
//              (several screenshots in one browser session; null removes a parameter)
//   &env=site  uses src/exterior/environment.js for reflections instead of the built-in neutral studio environment
// API: __dev = { ready, app, root, items:[{ kind, variant, w, d, h, tris, meshes, bbox, fits, generic, lights, topY }],
//               pages, setMood(mood), setView(view), rebuild(mood?), show(patch) → items }
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createApp } from '../src/core/app.js';
import { createPost } from '../src/core/post.js';
import { configureMaterials, applyMood, updateMaterials } from '../src/materials/library.js';
import { createFurniture, furnishRoom, FURNITURE_KINDS, FAMILIES, BUILDERS, familyOf, setFurnitureQuality } from '../src/interiors/furniture.js';
import { triangles } from '../src/interiors/furniture/kit.js';
import { UNITS, SHARED, getSpace } from '../src/data/layouts.js';

const q = new URLSearchParams(location.search);
const num = (k, d) => (q.has(k) && Number.isFinite(parseFloat(q.get(k))) ? parseFloat(q.get(k)) : d);
let mood = q.get('mood') === 'scuro' ? 'scuro' : 'chiaro';
let view = q.get('view') || 'three';
const info = document.getElementById('info');

const app = createApp({ container: document.getElementById('stage'), autoQuality: false });
app.post = createPost(app);
configureMaterials({ renderer: app.renderer, quality: app.quality });
setFurnitureQuality(app.quality.level);
const { scene, camera, renderer } = app;

// ── studio: floor + curved backdrop, key + fill + rim, neutral environment for reflections ──
const dark = q.has('dark');
let envTex = null;
if (q.get('env') === 'site') {
  try {
    const { createEnvironment } = await import('../src/exterior/environment.js');
    const env = createEnvironment(app, { ground: false, fog: false });
    envTex = env.envMap || scene.environment;
    env.group.visible = false;
    if (env.sun) env.sun.visible = false;
    if (env.hemi) env.hemi.visible = false;
    scene.fog = null;
  } catch (e) {
    console.warn('[dev] environment module failed, using the studio environment', e);
  }
}
if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
scene.environment = envTex;
scene.environmentIntensity = dark ? 0.12 : 0.55;
scene.background = new THREE.Color(dark ? 0x1b1a18 : 0xb9b5ae);

const studioMat = new THREE.MeshStandardMaterial({ color: dark ? 0x6f6b65 : 0xa8a49c, roughness: 0.92, metalness: 0 });
function backdrop() {
  const pts = [[-40, 0], [5, 0]];
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    pts.push([5 + Math.sin(a) * 3, 3 - Math.cos(a) * 3]);
  }
  pts.push([8, 14]);
  const pos = [];
  const idx = [];
  pts.forEach(([z, y], i) => {
    pos.push(-45, y, z, 45, y, z);
    if (i < pts.length - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, studioMat);
  m.receiveShadow = true;
  return m;
}
scene.add(backdrop());
const key = new THREE.DirectionalLight(0xfff3e2, dark ? 0.25 : 2.3);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key, key.target);
const fill = new THREE.HemisphereLight(0xffffff, 0x8d8880, dark ? 0.12 : 0.75);
const rim = new THREE.DirectionalLight(0xdfe8ff, dark ? 0.05 : 0.55);
scene.add(fill, rim, rim.target);
app.post.setAO?.({ radius: 0.35, intensity: 1.4 });

function human() {
  // 1.75 m standing silhouette (half outline, mirrored)
  const half = [[0, 1.75], [0.045, 1.745], [0.08, 1.72], [0.1, 1.67], [0.105, 1.62], [0.095, 1.56], [0.07, 1.515], [0.055, 1.49], [0.07, 1.46], [0.2, 1.42], [0.235, 1.34], [0.25, 1.1], [0.27, 0.88], [0.25, 0.8], [0.205, 0.86], [0.19, 1.1], [0.17, 1.2], [0.17, 0.95], [0.19, 0.5], [0.17, 0.08], [0.2, 0.02], [0.2, 0], [0.04, 0], [0.03, 0.45], [0, 0.8]];
  const pts = [...half.map(([x, y]) => new THREE.Vector2(x, y)), ...half.slice(1, -1).reverse().map(([x, y]) => new THREE.Vector2(-x, y))];
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.02, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x4c4945, roughness: 1 }));
  m.castShadow = true;
  m.name = 'human';
  return m;
}

const root = new THREE.Group();
scene.add(root);
const items = [];
const tags = [];
const subject = new THREE.Box3();

function describe(obj, kind, variant, w, d, h) {
  let meshes = 0;
  const local = new THREE.Box3();
  // bounding box in the item's own frame (footprint check)
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    o.geometry.computeBoundingBox();
    local.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  const e = {
    kind, variant: variant || null, w, d, h,
    tris: triangles(obj), meshes,
    bbox: [local.min.x, local.min.y, local.min.z, local.max.x, local.max.y, local.max.z].map((v) => +v.toFixed(3)),
    fits: local.min.x >= -w / 2 - 0.012 && local.max.x <= w / 2 + 0.012 && local.min.z >= -d / 2 - 0.012 && local.max.z <= d / 2 + 0.012 && local.min.y >= -0.002,
    generic: !!obj.userData.generic, lights: (obj.userData.lights || []).length, topY: obj.userData.topY ?? null,
  };
  items.push(e);
  return e;
}

function addLights(obj) {
  if (q.get('lights') === '0') return;
  for (const l of obj.userData.lights || []) {
    const pl = new THREE.PointLight(l.color, l.intensity * (dark ? 2.2 : 1.2), l.distance, 2);
    pl.position.fromArray(l.position);
    obj.add(pl);
  }
}

function tag(text, sub, at, generic) {
  const el = document.createElement('div');
  el.className = 'tag' + (generic ? ' generic' : '');
  el.innerHTML = `${text}<br><small>${sub}</small>`;
  document.body.appendChild(el);
  tags.push({ el, at });
}

// kind → [{ variant, w, d, item (first instance without x / z / rot), count, height }] from the layout data
function usage() {
  const map = new Map();
  for (const s of [...UNITS, ...SHARED])
    for (const r of s.rooms)
      for (const f of r.furniture || []) {
        const { x, z, rot, extra, ...rest } = f;
        const k = JSON.stringify(rest);
        if (!map.has(f.kind)) map.set(f.kind, new Map());
        const m = map.get(f.kind);
        if (!m.has(k)) m.set(k, { variant: f.variant || null, item: rest, count: 0, height: r.height || s.ceiling || 2.8, roomType: r.type });
        m.get(k).count++;
      }
  return map;
}

function galleryEntries() {
  const family = q.get('family') || 'living';
  const perVariant = num('n', 3);
  const use = usage();
  let kinds = FURNITURE_KINDS.filter((k) => family === 'all' || familyOf(k) === family);
  for (const k of Object.keys(BUILDERS)) if (!kinds.includes(k) && (family === 'all' || familyOf(k) === family)) kinds.push(k);
  if (family !== 'all' && !kinds.length) kinds = FAMILIES[family] || [];
  if (q.get('kinds')) kinds = q.get('kinds').split(',');
  const out = [];
  for (const kind of kinds) {
    const list = [...(use.get(kind)?.values() || [])].sort((a, b) => b.count - a.count);
    const byVariant = new Map();
    for (const e of list) {
      const v = e.variant || '';
      if (!byVariant.has(v)) byVariant.set(v, []);
      if (byVariant.get(v).length < perVariant) byVariant.get(v).push(e);
    }
    const picked = [...byVariant.values()].flat();
    if (!picked.length) picked.push({ variant: null, item: {}, count: 0 });
    for (const e of picked) out.push({ kind, ...e });
  }
  return out;
}

let pages = 1;
function build() {
  root.traverse((o) => o.isMesh && o.geometry.dispose());
  root.clear();
  root.position.set(0, 0, 0);
  items.length = 0;
  tags.splice(0).forEach((t) => t.el.remove());
  subject.makeEmpty();
  const roomHeight = num('height', 2.8);
  const seed = q.get('seed') || undefined;
  if (q.get('room')) {
    const [sid, rid] = q.get('room').split('/');
    const space = getSpace(sid);
    const room = space.rooms.find((r) => r.id === rid) || space.rooms[0];
    const g = furnishRoom(room, mood, { quality: app.quality.level, height: space.ceiling });
    const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
    g.position.set(-c.x, 0, -c.z);
    root.add(g);
    g.updateMatrixWorld(true);
    for (const ch of g.children) {
      describe(ch, ch.userData.item.kind, ch.userData.item.variant, ...ch.userData.size);
      addLights(ch);
    }
    subject.setFromObject(g);
    info.textContent = `${sid}/${room.id} · ${g.children.length} arredi · ${triangles(g)} tri · luci dichiarate ${g.userData.lights.length} · mood ${mood} · q=${app.quality.level}`;
    return;
  }
  if (q.has('all')) {
    const all = galleryEntries();
    const per = num('per', 12);
    const page = num('page', 0);
    pages = Math.ceil(all.length / per);
    const list = all.slice(page * per, page * per + per);
    const objs = list.map((e) => createFurniture(e.kind, { item: e.item, mood, quality: app.quality.level, height: e.height || roomHeight, roomType: e.roomType, seed }));
    const cell = Math.max(1.0, ...objs.map((o) => Math.max(o.userData.size[0], o.userData.size[1]))) + 0.45;
    const cols = num('cols', Math.ceil(Math.sqrt(list.length * 1.9)));
    objs.forEach((o, i) => {
      const cx = -(i % cols) * cell, cz = -Math.floor(i / cols) * (cell + 0.35); // first row in front // −x = towards the right of the screen
      o.position.set(cx, 0, cz);
      root.add(o);
      o.updateMatrixWorld(true);
      const [w, d] = o.userData.size;
      const e = describe(o, list[i].kind, list[i].variant, ...o.userData.size);
      addLights(o);
      tag(`${e.kind}${e.variant ? ' · ' + e.variant : ''}${e.fits ? '' : ' ⚠'}`, `${w}×${d} · ${e.tris} tri · ×${list[i].count}`, new THREE.Vector3(cx, 0, cz - d / 2 - 0.15), e.generic);
    });
    root.updateMatrixWorld(true);
    subject.setFromObject(root);
    subject.min.y = 0;
    info.textContent = `arredi · famiglia ${q.get('family') || 'living'} · pagina ${page + 1}/${pages} · mood ${mood} · q=${app.quality.level}`;
    return;
  }
  const kind = q.get('kind') || 'sofa';
  let hints = {};
  try {
    hints = JSON.parse(q.get('hints') || '{}');
  } catch (e) {
    console.warn('[dev] hints non validi', e);
  }
  const o = createFurniture(kind, { ...hints, w: num('w'), d: num('d'), h: num('h'), variant: q.get('variant') || undefined, mood, quality: app.quality.level, height: roomHeight, seed, roomType: q.get('roomType') || undefined });
  root.add(o);
  o.updateMatrixWorld(true);
  const [w, d, h] = o.userData.size;
  const e = describe(o, kind, o.userData.variant, w, d, h);
  addLights(o);
  subject.setFromObject(o);
  if (subject.max.y > 2.4 && view !== 'top') {
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, w + 1), 0.04, Math.max(2, d + 1)), studioMat);
    ceil.position.y = roomHeight + 0.02;
    root.add(ceil);
  }
  if (q.get('human') !== '0' && view !== 'top') {
    const hm = human();
    hm.position.set(-(w / 2 + 0.55), 0, Math.min(0.2, d / 2));
    root.add(hm);
    subject.expandByPoint(new THREE.Vector3(-(w / 2 + 0.8), 1.78, 0));
  }
  info.textContent = `${kind}${e.variant ? ' · ' + e.variant : ''} · ${w} × ${d} × ${h} m · ${e.tris} triangoli · ${e.meshes} mesh · bbox x ${e.bbox[0]}…${e.bbox[3]}  y ${e.bbox[1]}…${e.bbox[4]}  z ${e.bbox[2]}…${e.bbox[5]}${e.fits ? '' : '  ⚠ FUORI INGOMBRO'} · luci ${e.lights}${e.generic ? ' · GENERICO (nessun builder)' : ''} · mood ${mood} · q=${app.quality.level}`;
}

function frame() {
  const c = subject.getCenter(new THREE.Vector3());
  const R = Math.max(0.3, subject.getSize(new THREE.Vector3()).length() / 2);
  const dirs = { three: q.has('all') ? [-0.2, 0.62, -1] : [-0.62, 0.36, -1], front: [0, 0.1, -1], side: [-1, 0.1, 0], back: [0.55, 0.45, 1], top: [0, 1, 0], low: [-0.5, 0.16, -1] };
  const dir = new THREE.Vector3(...(dirs[view] || dirs.three)).normalize();
  if (q.has('az') || q.has('el')) {
    const az = (num('az', 30) * Math.PI) / 180, el = (num('el', 25) * Math.PI) / 180;
    dir.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  }
  camera.fov = 26;
  camera.near = 0.05;
  camera.far = 400;
  camera.up.set(0, view === 'top' ? 0 : 1, view === 'top' ? -1 : 0); // top view: x to the right, z down, like the plans
  camera.updateProjectionMatrix();
  // smallest distance at which the 8 corners of the subject fit the frame
  const corners = [];
  for (const x of [subject.min.x, subject.max.x]) for (const y of [subject.min.y, subject.max.y]) for (const z of [subject.min.z, subject.max.z]) corners.push(new THREE.Vector3(x, y, z));
  const margin = num('zoom', q.has('all') ? 0.93 : 0.86);
  const p = new THREE.Vector3();
  let lo = 0.2, hi = 200;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    camera.position.copy(c).addScaledVector(dir, mid);
    camera.lookAt(c);
    camera.updateMatrixWorld(true);
    const ok = corners.every((k) => {
      p.copy(k).project(camera);
      return Math.abs(p.x) < margin && Math.abs(p.y) < margin && p.z < 1;
    });
    if (ok) hi = mid;
    else lo = mid;
  }
  camera.position.copy(c).addScaledVector(dir, hi);
  camera.lookAt(c);
  // key light from the front-left, shadow frustum fitted to the subject
  key.position.copy(c).add(new THREE.Vector3(0.55, 1, -0.75).normalize().multiplyScalar(R * 3 + 4));
  key.target.position.copy(c);
  const s = key.shadow.camera;
  s.left = s.bottom = -(R + 0.6);
  s.right = s.top = R + 0.6;
  s.near = 0.5;
  s.far = R * 6 + 10;
  s.updateProjectionMatrix();
  rim.position.copy(c).add(new THREE.Vector3(-0.8, 0.6, 1).multiplyScalar(R * 3));
  rim.target.position.copy(c);
}

build();
frame();
app.onResize(frame);
const v = new THREE.Vector3();
app.addUpdate((dt) => {
  updateMaterials(dt);
  for (const t of tags) {
    v.copy(t.at).applyMatrix4(root.matrixWorld).project(camera);
    t.el.style.left = `${((v.x + 1) / 2) * app.size.width}px`;
    t.el.style.top = `${((1 - v.y) / 2) * app.size.height}px`;
  }
});
app.start();

window.__dev = {
  ready: true, app, items, root,
  get pages() { return pages; },
  setMood(m) { mood = m; applyMood(root, m); },
  setView(vw) { view = vw; frame(); },
  rebuild(m) { if (m) mood = m; build(); frame(); },
  show(patch = {}) {
    for (const [k, val] of Object.entries(patch)) {
      if (val == null) q.delete(k);
      else q.set(k, typeof val === 'object' ? JSON.stringify(val) : String(val));
    }
    if (patch.mood) mood = patch.mood === 'scuro' ? 'scuro' : 'chiaro';
    if (patch.view) view = patch.view;
    build();
    frame();
    return items.map((i) => ({ ...i }));
  },
};
