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
import { createMirrors } from './explore/mirrors.js';
import { createTour } from './explore/tour.js';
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
  // the mirror of the room being visited reflects for real (not at low quality)
  const mirrors = createMirrors({ app });
  app.addUpdate(() => {
    const s = getState();
    mirrors.update(walk.active && s.mode === 'room' && s.quality !== 'low' ? { space: walk.space, roomId: walk.roomId } : null);
  }, 2);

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
    .registerShot('arrivo', namedShot('arrivo', { position: [-34, 2.4, 98], target: [-2, 19, 0], fov: 48, fovPortrait: 64, duration: 3 }))
    .registerShot('contesto', namedShot('contesto', { position: [-150, 132, 236], target: [6, 6, -10], fov: 40, fovPortrait: 58, duration: 3.4 }));
  director.shot('intro', { instant: true });
  director.setMode('intro');
  director.setDrift({ amplitude: 2.2, speed: 0.03 });

  // The HUD reports how much of the canvas a docked panel covers ('ui:inset'): the optical centre
  // of the camera moves to the middle of the free area, so shots and orbits stay centred on it.
  const inset = { x: 0, y: 0 };
  const applyInset = () => {
    const { width, height } = app.size;
    if (Math.abs(inset.x) < 1 && Math.abs(inset.y) < 1) {
      if (app.camera.view) app.camera.clearViewOffset();
    } else app.camera.setViewOffset(width, height, -inset.x / 2, inset.y / 2, width, height);
  };
  on('ui:inset', ({ left = 0, bottom = 0 } = {}) => {
    gsap.killTweensOf(inset);
    if (app.reducedMotion || !getState().ready) {
      inset.x = left;
      inset.y = bottom;
      applyInset();
    } else gsap.to(inset, { x: left, y: bottom, duration: 1.1, ease: 'power2.inOut', onUpdate: applyInset });
  });
  app.onResize(applyInset);

  // ── navigation ─────────────────────────────────────────────────────────────
  const DEG = Math.PI / 180;
  let returnMode = 'exterior';
  let cut = { t: 0, floor: null };
  let navToken = 0;

  // dark veil used for the cuts between the overview and the first-person view
  const veil = document.createElement('div');
  veil.className = 'foro-veil';
  stage.appendChild(veil);
  const fade = (on, ms = 340) =>
    new Promise((resolve) => {
      if (app.reducedMotion) ms = Math.min(ms, 120);
      veil.style.transitionDuration = `${ms}ms`;
      veil.classList.toggle('on', on);
      setTimeout(resolve, ms + 40);
    });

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

  // Inside a room the image-based light comes from a probe of the room itself (warm bounce, real
  // reflections of the interior) instead of the open sky.
  const useProbe = () => getState().quality !== 'low' && !new URLSearchParams(location.search).has('noprobe');
  let probeTimer = null;
  function applyProbe() {
    probeTimer = null;
    if (getState().mode !== 'room' || !walk.active || !useProbe()) return;
    const tex = dollhouse.view?.group.getProbe?.(walk.roomId, { renderer: app.renderer, scene: app.scene });
    if (tex) app.scene.environment = tex;
  }
  function scheduleProbe(delay = 60) {
    clearTimeout(probeTimer);
    probeTimer = setTimeout(applyProbe, delay);
  }
  function restoreEnvironment() {
    clearTimeout(probeTimer);
    probeTimer = null;
    if (env.envMap && app.scene.environment !== env.envMap) app.scene.environment = env.envMap;
  }

  /**
   * go(mode, opts) → Promise<void>
   *  go('intro' | 'exterior' | 'servizi' | 'arrivo')
   *  go('unit', { unitId })                 cutaway of a unit or shared space
   *  go('room', { unitId, roomId })         first person inside a room
   *  opts.instant = true skips the camera flights and fades (tests / deep links)
   */
  async function go(mode, opts = {}) {
    const token = ++navToken;
    const stale = () => token !== navToken;
    const prev = getState().mode;
    const instant = !!opts.instant;
    const fromRoom = prev === 'room';
    app.holdScaler(3000);

    if (mode === 'intro' || TAB_MODES.includes(mode)) {
      if (fromRoom && !instant) {
        await fade(true);
        if (stale()) return;
      }
      if (walk.active) walk.exit();
      dollhouse.hide();
      building.mountSpace?.(null);
      restoreEnvironment();
      animateCutaway(null, 0, instant || fromRoom ? 0 : 1.2);
      env.setInterior(false, { instant: fromRoom });
      env.setMode(mode);
      director.setEnabled(true);
      director.setDrift(mode === 'intro' ? { amplitude: 2.2, speed: 0.03 } : mode === 'arrivo' ? { amplitude: 0.25, speed: 0.04 } : null);
      if (TAB_MODES.includes(mode)) returnMode = mode;
      setState({ mode, unitId: null, roomId: null, floor: null, hoverUnit: null, hoverFloor: null });
      if (mode === 'arrivo') {
        // the street-level stop looks up at the towers, the "contesto" stop is a bird's-eye view
        director.setOrbitLimits('arrivo', opts.shot === 'contesto' ? { minDistance: 140, maxDistance: 420, minPolar: 28 * DEG, maxPolar: 78 * DEG } : { minDistance: 20, maxDistance: 120, minPolar: 70 * DEG, maxPolar: 96 * DEG });
      }
      director.setMode(mode);
      const shot = director.shot(opts.shot || mode, instant || fromRoom || (prev === mode && !opts.shot) ? { instant: true } : {});
      if (fromRoom && !instant) fade(false, 520);
      await shot;
      return;
    }

    if (mode !== 'unit' && mode !== 'room') return;
    const spaceId = resolveSpaceId(opts.unitId || getState().unitId);
    if (!spaceId) return;
    const space = layouts.getSpace(spaceId);

    if (mode === 'unit') {
      if (fromRoom && !instant) {
        await fade(true);
        if (stale()) return;
      }
      if (walk.active) walk.exit();
      restoreEnvironment();
      const view = dollhouse.show(spaceId, { mood: getState().mood, full: false });
      if (!view) {
        fade(false);
        return;
      }
      building.mountSpace?.(spaceId);
      const floor = view.anchor.cutFloor ?? (view.anchor.roof ? 99 : view.anchor.floor);
      const snap = instant || fromRoom || (cut.t === 1 && cut.floor === floor);
      animateCutaway(floor, 1, snap ? 0 : 1.6);
      env.setMode('unit');
      env.setInterior(false, { instant: fromRoom });
      director.setEnabled(true);
      director.setDrift(null);
      setState({ mode: 'unit', unitId: spaceId, roomId: null, floor: view.anchor.floor ?? null, hoverUnit: null });
      director.setMode('unit');
      // pull the camera back when the free area of the canvas is narrow (portrait, docked sheet)
      const { width, height } = app.size;
      const narrow = width <= 760;
      const freeW = narrow ? width : Math.max(320, width - 410);
      const freeH = narrow ? height * 0.32 : height;
      const base = view.shot.position.distanceTo(view.shot.target);
      const k = Math.max(1, (Math.max(3.2 * (height / freeW), 2.6 * (height / freeH)) * view.radius) / base);
      const shot = { ...view.shot, position: view.shot.target.clone().lerp(view.shot.position, k) };
      director.setOrbitLimits('unit', { minDistance: view.radius * 1.2, maxDistance: view.radius * 5 * k });
      const fly = director.flyTo({ ...shot, duration: instant || fromRoom ? 0 : 2.6, arc: 6 });
      if (fromRoom && !instant) fade(false, 520);
      await fly;
      return;
    }

    // ── room: first person ──
    const roomId = space.rooms.some((r) => r.id === opts.roomId) ? opts.roomId : space.rooms[0].id;
    if (fromRoom && walk.active && dollhouse.view?.spaceId === spaceId) {
      // same space: walk there through the doors
      setState({ roomId });
      await walk.goTo(roomId);
      if (!stale()) scheduleProbe();
      return;
    }
    if (!instant) {
      // dive towards the room while the view closes
      const hs = prev === 'unit' && dollhouse.view?.spaceId === spaceId ? dollhouse.getHotspots().find((x) => x.id === roomId) : null;
      if (hs) director.flyTo({ position: app.camera.position.clone().lerp(hs.world, 0.3), target: hs.world, duration: 0.7, ease: 'power2.in' });
      await fade(true, 400);
      if (stale()) return;
      director.stop?.();
    }
    if (walk.active) walk.exit();
    const view = dollhouse.show(spaceId, { mood: getState().mood, full: true });
    if (!view) {
      fade(false);
      return;
    }
    building.mountSpace?.(spaceId);
    animateCutaway(null, 0, 0); // the whole building stands again around the visitor
    env.setMode('room');
    env.setInterior(true, { instant: true });
    director.setEnabled(false);
    director.setDrift(null);
    setState({ mode: 'room', unitId: spaceId, roomId, floor: view.anchor.floor ?? null, hoverUnit: null });
    await walk.enter(view.group, roomId, { instant, pushIn: !instant });
    if (instant) applyProbe();
    else {
      scheduleProbe(30);
      setTimeout(() => !stale() && fade(false, 560), 90);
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
  on('hotspot:click', ({ id, kind }) => {
    if (kind === 'view') walk.goToView(String(id).replace(/^view:/, ''));
    else go('room', { unitId: getState().unitId, roomId: id });
  });
  on('walk:room', () => getState().mode === 'room' && scheduleProbe(700));
  on('change:mood', (mood) => {
    dollhouse.setMood(mood);
    if (getState().mode === 'room') scheduleProbe(900);
  });
  on('change:hoverUnit', (id) => building.highlightUnit(id));
  on('change:hoverFloor', (n) => building.highlightFloor(n));
  on('quality:request', ({ level } = {}) => level && app.setQuality(level));
  // guided tour: started from the intro or the settings menu, stopped by any input or navigation
  const tour = createTour({ go, walk, setState, emit });
  on('tour:request', () => tour.toggle());
  on('nav:go', () => tour.stop());
  on('nav:back', () => tour.stop());
  on('time:request', ({ time } = {}) => {
    if (!time || time === env.time) return;
    env.setTime(time);
    setState({ time });
    if (getState().mode === 'room') {
      dollhouse.view?.group.clearProbes?.();
      scheduleProbe(2800);
    }
  });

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

  window.__foro = { state, go, back, app, director, env, building, vegetation, dollhouse, walk, mirrors, tour, materials, project, layouts, ui };
  setState({ ready: true });
  emit('loader:done');

  // ── deep links: #/residenze · #/servizi · #/arrivo · #/spazio/<id> · #/spazio/<id>/<stanza> ──
  const TAB_SLUG = { exterior: 'residenze', servizi: 'servizi', arrivo: 'arrivo' };
  const routeOf = (s) => (s.mode === 'unit' ? `#/spazio/${s.unitId}` : s.mode === 'room' ? `#/spazio/${s.unitId}/${s.roomId}` : TAB_SLUG[s.mode] ? `#/${TAB_SLUG[s.mode]}` : '');
  const parseRoute = (hash) => {
    const [a, b, c] = String(hash).replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (a === 'spazio' && layouts.hasLayout(b)) return c ? { mode: 'room', unitId: b, roomId: c } : { mode: 'unit', unitId: b };
    const tab = Object.keys(TAB_SLUG).find((k) => TAB_SLUG[k] === a);
    return tab ? { mode: tab } : null;
  };
  let fromHistory = false;
  on('change', ({ keys }) => {
    if (!keys.some((k) => k === 'mode' || k === 'unitId' || k === 'roomId')) return;
    const r = routeOf(getState());
    if (!r || r === location.hash) return;
    // rooms visited on foot replace the entry, a new space or section adds one (browser "back" works)
    const push = !fromHistory && !!location.hash && (keys.includes('mode') || keys.includes('unitId'));
    history[push ? 'pushState' : 'replaceState'](null, '', r);
  });
  window.addEventListener('popstate', async () => {
    const r = parseRoute(location.hash);
    if (!r) return;
    fromHistory = true;
    try {
      await go(r.mode, r);
    } finally {
      fromHistory = false;
    }
  });

  // tests: ?go=unit&unit=C21  |  ?go=room&unit=C21&room=soggiorno  |  ?go=exterior ; visitors: the hash route
  const p = new URLSearchParams(location.search);
  const route = parseRoute(location.hash);
  if (p.get('go')) await go(p.get('go'), { unitId: p.get('unit'), roomId: p.get('room'), instant: true });
  else if (route) await go(route.mode, { ...route, instant: true });
  if (p.get('mood')) setState({ mood: p.get('mood') });
  if (p.get('time')) emit('time:request', { time: p.get('time') });
}

boot().catch((err) => {
  console.error('[foro] avvio non riuscito', err);
  const uiRoot = document.getElementById('ui');
  if (uiRoot && !window.__foro) {
    uiRoot.innerHTML = '';
    showFallback(uiRoot, { reason: 'errore di avvio' });
  }
});
