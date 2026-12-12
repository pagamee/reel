// Renderer, scene, camera, render loop, resize handling and the quality scaler.
import * as THREE from 'three';

export const QUALITY_LEVELS = ['low', 'medium', 'high'];

// Everything that depends on the quality level lives here so modules can read it
// through app.quality (a live object: { level, pixelRatio, ...preset }).
export const QUALITY = {
  low: {
    maxPixelRatio: 1,
    minPixelRatio: 0.6,
    shadows: false,
    shadowMapSize: 1024,
    post: false, // direct render, tone mapping in the renderer
    ao: false,
    bloom: false,
    smaa: false,
    transmission: false, // glass / water use cheap transparency
    textureSize: 256,
    anisotropy: 2,
    vegetationDensity: 0.45,
  },
  medium: {
    maxPixelRatio: 1.5,
    minPixelRatio: 0.75,
    shadows: true,
    shadowMapSize: 2048,
    post: true,
    ao: true,
    aoHalfRes: true,
    bloom: true,
    smaa: true,
    transmission: false,
    textureSize: 384,
    anisotropy: 4,
    vegetationDensity: 0.75,
  },
  high: {
    maxPixelRatio: 2,
    minPixelRatio: 1,
    shadows: true,
    shadowMapSize: 4096,
    post: true,
    ao: true,
    aoHalfRes: false,
    bloom: true,
    smaa: true,
    transmission: true,
    textureSize: 512, // base size; hero materials (marble, parquet, paving) bake at 2×
    anisotropy: 8,
    vegetationDensity: 1,
  },
};

export function isWebGLAvailable() {
  try {
    if (new URLSearchParams(window.location.search).has('nowebgl')) return false; // test hook for the fallback
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

function readQuery() {
  const out = { q: null, dpr: null, rm: null, auto: null };
  try {
    const p = new URLSearchParams(window.location.search);
    const q = (p.get('q') || '').toLowerCase();
    if (QUALITY_LEVELS.includes(q)) out.q = q;
    const dpr = parseFloat(p.get('dpr'));
    if (Number.isFinite(dpr) && dpr > 0) out.dpr = Math.min(3, Math.max(0.3, dpr));
    if (p.has('rm')) out.rm = p.get('rm') !== '0';
    if (p.has('auto')) out.auto = p.get('auto') !== '0';
  } catch (e) {
    /* ignore */
  }
  return out;
}

function guessLevel() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  if (mem <= 2 || cores <= 2) return 'low';
  if (coarse || small || mem <= 4 || cores <= 4) return 'medium';
  return 'high';
}

/**
 * createApp({ container, canvas?, quality?, autoQuality? })
 * Throws an Error with code 'NO_WEBGL' when WebGL2 is unavailable.
 */
export function createApp({ container, canvas, quality, autoQuality } = {}) {
  container = container || document.body;
  const query = readQuery();

  if (!isWebGLAvailable()) {
    const err = new Error('WebGL2 non disponibile');
    err.code = 'NO_WEBGL';
    throw err;
  }

  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'foro-canvas';
    container.appendChild(canvas);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false, // AA is done in post (SMAA); low quality trades it for speed
      alpha: false,
      stencil: false,
      depth: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    const err = new Error('Impossibile creare il contesto WebGL');
    err.code = 'NO_WEBGL';
    err.cause = e;
    throw err;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft filtering is built in (PCFSoft was removed from three)
  renderer.setClearColor(0x0e1210, 1);
  renderer.info.autoReset = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 6000);
  camera.position.set(0, 30, 160);
  camera.lookAt(0, 22, 0);

  // ---- reduced motion -------------------------------------------------------
  const rmQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = { value: query.rm != null ? query.rm : !!rmQuery?.matches };

  // ---- quality ---------------------------------------------------------------
  const locked = !!(query.q || quality);
  const startLevel = query.q || quality || guessLevel();
  const q = { level: startLevel, pixelRatio: 1, locked, ...QUALITY[startLevel] };
  const autoEnabled = query.auto != null ? query.auto : autoQuality != null ? autoQuality : !locked;

  const listeners = { quality: new Set(), resize: new Set(), lost: new Set(), restored: new Set() };
  const fire = (type, ...a) => {
    for (const fn of [...listeners[type]]) {
      try {
        fn(...a);
      } catch (e) {
        console.error(`[app] ${type} listener failed`, e);
      }
    }
  };
  const sub = (type) => (fn) => {
    listeners[type].add(fn);
    return () => listeners[type].delete(fn);
  };

  const size = { width: 1, height: 1, aspect: 1 };
  const deviceRatio = () => query.dpr || window.devicePixelRatio || 1;

  function applyPixelRatio(pr) {
    q.pixelRatio = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(size.width, size.height, false);
    if (app.post?.setSize) app.post.setSize(size.width, size.height);
  }

  function setQuality(level, { silent = false } = {}) {
    if (!QUALITY_LEVELS.includes(level)) return;
    Object.assign(q, QUALITY[level], { level });
    renderer.shadowMap.enabled = q.shadows;
    renderer.shadowMap.needsUpdate = true;
    applyPixelRatio(Math.min(deviceRatio(), q.maxPixelRatio));
    scene.traverse((o) => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.needsUpdate = true;
      }
    });
    if (!silent) fire('quality', q);
  }

  // ---- resize ----------------------------------------------------------------
  function resize() {
    const w = Math.max(1, Math.floor(container.clientWidth || window.innerWidth));
    const h = Math.max(1, Math.floor(container.clientHeight || window.innerHeight));
    if (w === size.width && h === size.height && renderer.getPixelRatio() === q.pixelRatio) return;
    size.width = w;
    size.height = h;
    size.aspect = w / h;
    camera.aspect = size.aspect;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(q.pixelRatio);
    renderer.setSize(w, h, false);
    if (app.post?.setSize) app.post.setSize(w, h);
    fire('resize', size);
    needsRender = true;
  }

  // ---- loop ------------------------------------------------------------------
  const updates = []; // { fn, priority }
  let running = false;
  let contextLost = false;
  let needsRender = true;
  let last = 0;
  let renderOverride = null;

  // frame-time based auto scaler
  const scaler = { ema: 16.7, sinceCheck: 0, warmup: 2.5, holdUntil: 0, downs: 0 };

  function autoScale(dtMs, now) {
    if (!autoEnabled || now < scaler.holdUntil) return;
    if (dtMs > 250) return; // tab switch / hitch, not representative
    scaler.ema += (dtMs - scaler.ema) * 0.06;
    if (scaler.warmup > 0) {
      scaler.warmup -= dtMs / 1000;
      return;
    }
    scaler.sinceCheck += dtMs / 1000;
    if (scaler.sinceCheck < 1.5) return;
    scaler.sinceCheck = 0;
    const cap = Math.min(deviceRatio(), q.maxPixelRatio);
    if (scaler.ema > 30) {
      // below ~33 fps: first shed pixels, then effects
      if (q.pixelRatio > q.minPixelRatio + 0.01) {
        applyPixelRatio(Math.max(q.minPixelRatio, q.pixelRatio * 0.85));
        fire('quality', q);
      } else {
        const i = QUALITY_LEVELS.indexOf(q.level);
        if (i > 0) {
          setQuality(QUALITY_LEVELS[i - 1]);
          scaler.downs++;
        }
      }
      scaler.ema = 20;
      scaler.warmup = 1.5;
    } else if (scaler.ema < 13 && q.pixelRatio < cap - 0.01 && scaler.downs < 3) {
      applyPixelRatio(Math.min(cap, q.pixelRatio * 1.1));
      fire('quality', q);
      scaler.warmup = 1;
    }
  }

  function renderFrame(dt) {
    if (renderOverride) renderOverride(dt);
    else if (app.post && app.post.enabled) app.post.render(dt);
    else renderer.render(scene, camera);
  }

  function frame(now) {
    if (!running || contextLost) return;
    if (!last) last = now;
    const dtMs = now - last;
    last = now;
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    app.time += dt;
    app.frame++;
    app.stats.ms += (dtMs - app.stats.ms) * 0.1;
    app.stats.fps = 1000 / Math.max(1, app.stats.ms);
    for (let i = 0; i < updates.length; i++) {
      try {
        updates[i].fn(dt, app.time);
      } catch (e) {
        if (!updates[i].failed) console.error('[app] update failed', e);
        updates[i].failed = true;
      }
    }
    renderFrame(dt);
    needsRender = false;
    autoScale(dtMs, now);
  }

  function addUpdate(fn, priority = 0) {
    const entry = { fn, priority, failed: false };
    updates.push(entry);
    updates.sort((a, b) => a.priority - b.priority);
    return () => {
      const i = updates.indexOf(entry);
      if (i >= 0) updates.splice(i, 1);
    };
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    renderer.setAnimationLoop(frame);
  }

  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }

  // ---- context loss ----------------------------------------------------------
  const onLost = (e) => {
    e.preventDefault();
    contextLost = true;
    fire('lost');
  };
  const onRestored = () => {
    contextLost = false;
    last = 0;
    scaler.warmup = 2.5;
    setQuality(q.level, { silent: true });
    fire('restored');
  };
  canvas.addEventListener('webglcontextlost', onLost, false);
  canvas.addEventListener('webglcontextrestored', onRestored, false);

  const onVisibility = () => {
    last = 0; // avoid a huge dt after returning to the tab
    scaler.warmup = Math.max(scaler.warmup, 1);
  };
  document.addEventListener('visibilitychange', onVisibility);

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(resize);
    ro.observe(container);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  const onRM = (e) => {
    if (query.rm == null) reduced.value = e.matches;
  };
  rmQuery?.addEventListener?.('change', onRM);

  const app = {
    renderer,
    scene,
    camera,
    canvas,
    container,
    size,
    quality: q,
    time: 0,
    frame: 0,
    stats: { ms: 16.7, fps: 60 },
    post: null, // set by main.js: app.post = createPost(app)
    get reducedMotion() {
      return reduced.value;
    },
    get contextLost() {
      return contextLost;
    },
    get running() {
      return running;
    },
    setQuality,
    setPixelRatio: applyPixelRatio,
    /** pause the auto scaler for `ms` (use around heavy transitions / scene builds) */
    holdScaler(ms = 2000) {
      scaler.holdUntil = Math.max(scaler.holdUntil, performance.now() + ms);
      scaler.warmup = Math.max(scaler.warmup, 1);
    },
    addUpdate,
    onQuality: sub('quality'),
    onResize: sub('resize'),
    onContextLost: sub('lost'),
    onContextRestored: sub('restored'),
    /** replace the render call (fn(dt)) or pass null to restore the default */
    setRenderOverride(fn) {
      renderOverride = fn || null;
    },
    resize,
    start,
    stop,
    renderOnce() {
      renderFrame(0);
    },
    dispose() {
      stop();
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      rmQuery?.removeEventListener?.('change', onRM);
      app.post?.dispose?.();
      renderer.dispose();
    },
  };

  renderer.shadowMap.enabled = q.shadows;
  q.pixelRatio = Math.min(deviceRatio(), q.maxPixelRatio);
  size.width = 0; // force first resize
  resize();

  return app;
}
