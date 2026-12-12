// Boot: renderer → environment → materials → building → explore modules → UI, plus the navigation
// state machine go(mode, opts) and the window.__foro debug hook.
import * as THREE from 'three';
import gsap from 'gsap';
import { createApp } from './core/app.js';
import { createPost } from './core/post.js';
import { createDirector } from './core/director.js';
import * as state from './core/state.js';
import { getState, setState, on, emit } from './core/state.js';
import * as project from './data/project.js';
import * as layouts from './data/layouts.js';
import * as materials from './materials/library.js';
import { createEnvironment } from './exterior/environment.js';
import { createVegetation } from './exterior/vegetation.js';
import * as buildingModule from './exterior/building.js';
import { createDollhouse } from './explore/dollhouse.js';
import { createWalk } from './explore/walk.js';
import { createUI } from './ui/hud.js';
import { showFallback } from './ui/fallback.js';

const TAB_MODES = ['exterior', 'servizi', 'arrivo'];
// camera flights must finish on wall-clock time even when frames are slow (low-end GPUs, software GL)
gsap.ticker.lagSmoothing(0);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot() {
  const stage = document.getElementById('stage');
  const uiRoot = document.getElementById('ui');
  const ui = createUI({ container: uiRoot });
  const progress = (p, label) => emit('loader:progress', { p, label });

  let app;
  try {
    app = createApp({ container: stage });
  } catch (err) {
    console.warn('[foro] WebGL non disponibile:', err.message);
    uiRoot.innerHTML = '';
    showFallback(uiRoot, { reason: err.code === 'NO_WEBGL' ? '' : err.message });
    window.__foro = { state, go: () => Promise.resolve(), app: null, fallback: true };
    return;
  }
  setState({ quality: app.quality.level });
  app.post = createPost(app);
  materials.configureMaterials({ renderer: app.renderer, quality: app.quality });
  app.addUpdate((dt) => materials.updateMaterials(dt), 0);
  const director = createDirector(app);
  progress(0.1, 'Cielo');
  await nextFrame();

  const env = createEnvironment(app);
  app.addUpdate((dt, t) => env.update(dt, t), 0);
  progress(0.3, 'Materiali');
  await nextFrame();

  const vegetation = createVegetation(app);
  const ctx = { app, director, env, vegetation, post: app.post };
  const building = buildingModule.buildBuilding(ctx);
  ctx.building = building;
  app.scene.add(building, vegetation.group);
  app.addUpdate((dt, t) => {
    building.update(dt, t);
    vegetation.update(dt, t);
  }, 0);
  // site vegetation (pines, street trees, plaza planters) is placed by the environment once the
  // building exists; the loop below is only the fallback for an environment without populate()
  if (typeof env.populate === 'function') env.populate(vegetation, { building, footprint: buildingModule.SITE?.footprint });
  else {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      vegetation.add('pine', { position: [Math.cos(a) * (70 + (i % 3) * 14), 0, Math.sin(a) * (62 + (i % 4) * 10)], scale: 0.9 + (i % 5) * 0.06, seed: i });
    }
  }
  vegetation.build();
  const site = buildingModule.SITE || {};
  env.focusShadows(new THREE.Vector3(...(site.shadowCenter || [0, 18, 4])), site.shadowRadius || 70);
  progress(0.7, 'Edificio');
  await nextFrame();

  const dollhouse = createDollhouse(ctx);
  const walk = createWalk(ctx);
  ctx.dollhouse = dollhouse;
  ctx.walk = walk;

  // ── named shots ────────────────────────────────────────────────────────────
  const portrait = () => app.size.aspect < 0.8;
  // building.js may export SHOTS = { intro | exterior | servizi | arrivo: { position, target, fov?, fovPortrait?, duration? } }
  const SHOTS = buildingModule.SHOTS || {};
  const namedShot = (name, base) => () => {
    const { fovPortrait, ...s } = { ...base, ...(SHOTS[name] || {}) };
    return { ...s, fov: portrait() ? fovPortrait ?? s.fov : s.fov };
  };
  director
    .registerShot('intro', namedShot('intro', { position: [-170, 24, 230], target: [0, 24, 0], fov: 30, fovPortrait: 46, duration: 0 }))
    .registerShot('exterior', namedShot('exterior', { position: [-105, 34, 150], target: [0, 21, 0], fov: 36, fovPortrait: 52, duration: 3.2 }))
    .registerShot('servizi', namedShot('servizi', { position: [70, 78, 150], target: [0, 26, 0], fov: 36, fovPortrait: 52, duration: 2.6 }))
    .registerShot('arrivo', namedShot('arrivo', { position: [-34, 2.4, 98], target: [-2, 19, 0], fov: 48, fovPortrait: 64, duration: 3 }));
  director.shot('intro', { instant: true });
  director.setMode('intro');
  director.setDrift({ amplitude: 2.2, speed: 0.03 });

  // ── navigation ─────────────────────────────────────────────────────────────
  let returnMode = 'exterior';
  let cut = { t: 0, floor: null };
  let navToken = 0;

  function animateCutaway(floor, to, duration = 1.6) {
    if (floor != null) cut.floor = floor;
    gsap.killTweensOf(cut);
    if (app.reducedMotion || duration <= 0) {
      cut.t = to;
      building.setCutaway(to > 0 ? cut.floor : null, to);
      return;
    }
    gsap.to(cut, {
      t: to,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => building.setCutaway(cut.floor, cut.t),
      onComplete: () => {
        if (to === 0) building.setCutaway(null, 0);
      },
    });
  }

  function resolveSpaceId(id) {
    if (id && layouts.hasLayout(id)) return id;
    const fallback = layouts.UNITS[0]?.id || null;
    if (id) console.info(`[foro] planimetria di "${id}" non ancora disponibile: uso "${fallback}"`);
    return fallback;
  }

  /**
   * go(mode, opts) → Promise<void>
   *  go('intro' | 'exterior' | 'servizi' | 'arrivo')
   *  go('unit', { unitId })                 cutaway of a unit or shared space
   *  go('room', { unitId, roomId })         first person inside a room
   *  opts.instant = true skips the camera flights (tests / deep links)
   */
  async function go(mode, opts = {}) {
    const token = ++navToken;
    const prev = getState().mode;
    const instant = !!opts.instant;
    app.holdScaler(3000);

    if (mode === 'intro' || TAB_MODES.includes(mode)) {
      if (walk.active) walk.exit();
      dollhouse.hide();
      building.mountSpace?.(null);
      animateCutaway(null, 0, instant ? 0 : 1.2);
      env.setInterior(false);
      env.setMode(mode);
      director.setEnabled(true);
      director.setDrift(mode === 'intro' ? { amplitude: 2.2, speed: 0.03 } : mode === 'arrivo' ? { amplitude: 0.25, speed: 0.04 } : null);
      if (TAB_MODES.includes(mode)) returnMode = mode;
      setState({ mode, unitId: null, roomId: null, floor: null, hoverUnit: null, hoverFloor: null });
      director.setMode(mode);
      await director.shot(mode, instant || prev === mode ? { instant: true } : {});
      return;
    }

    if (mode === 'unit' || mode === 'room') {
      const spaceId = resolveSpaceId(opts.unitId || getState().unitId);
      if (!spaceId) return;
      const view = dollhouse.show(spaceId, { mood: getState().mood });
      if (!view) return;
      building.mountSpace?.(spaceId);
      const floor = view.anchor.cutFloor ?? (view.anchor.roof ? 99 : view.anchor.floor);
      animateCutaway(floor, 1, instant || cut.t === 1 ? 0 : 1.6);
      env.setMode('unit');

      if (mode === 'unit') {
        if (walk.active) walk.exit();
        env.setInterior(false);
        director.setEnabled(true);
        director.setDrift(null);
        setState({ mode: 'unit', unitId: spaceId, roomId: null, floor: view.anchor.floor ?? null, hoverUnit: null });
        director.setMode('unit');
        director.setOrbitLimits('unit', { minDistance: view.radius * 1.2, maxDistance: view.radius * 5 });
        await director.flyTo({ ...view.shot, duration: instant ? 0 : 2.6, arc: 6 });
        return;
      }

      const roomId = view.space.rooms.some((r) => r.id === opts.roomId) ? opts.roomId : view.space.rooms[0].id;
      director.setEnabled(false);
      env.setInterior(true);
      setState({ mode: 'room', unitId: spaceId, roomId, floor: view.anchor.floor ?? null });
      if (walk.active && walk.roomId) await walk.goTo(roomId);
      else await walk.enter(view.group, roomId, { instant });
      if (token !== navToken) return;
    }
  }

  function back() {
    const s = getState();
    if (s.mode === 'room') return go('unit', { unitId: s.unitId });
    if (s.mode === 'unit') return go(returnMode);
    return Promise.resolve();
  }

  on('nav:go', (o = {}) => go(o.mode, o));
  on('nav:back', back);
  on('hotspot:click', ({ id }) => go('room', { unitId: getState().unitId, roomId: id }));
  on('change:mood', (mood) => dollhouse.setMood(mood));
  on('change:hoverUnit', (id) => building.highlightUnit(id));
  on('change:hoverFloor', (n) => building.highlightFloor(n));

  app.onQuality((q) => {
    app.post.setQuality(q.level);
    materials.configureMaterials({ renderer: app.renderer, quality: q });
    setState({ quality: q.level });
    emit('quality', { level: q.level, pixelRatio: q.pixelRatio });
  });
  app.onContextLost(() => emit('context:lost'));
  app.onContextRestored(() => emit('context:restored'));

  app.start();
  progress(0.9, 'Ultimi dettagli');
  await nextFrame();
  await nextFrame();

  window.__foro = { state, go, back, app, director, env, building, vegetation, dollhouse, walk, materials, project, layouts, ui };
  setState({ ready: true });
  emit('loader:done');

  // deep link for tests: ?go=unit&unit=C21  |  ?go=room&unit=C21&room=soggiorno  |  ?go=exterior
  const p = new URLSearchParams(location.search);
  if (p.get('go')) await go(p.get('go'), { unitId: p.get('unit'), roomId: p.get('room'), instant: true });
  if (p.get('mood')) setState({ mood: p.get('mood') });
}

boot().catch((err) => {
  console.error('[foro] avvio non riuscito', err);
  const uiRoot = document.getElementById('ui');
  if (uiRoot && !window.__foro) {
    uiRoot.innerHTML = '';
    showFallback(uiRoot, { reason: 'errore di avvio' });
  }
});
