// Sky, sun, atmosphere, reflection environment map and the whole site around the building.
//
//   sky dome        src/exterior/env/sky.js         procedural golden hour → dusk → blue hour
//   atmosphere      src/exterior/env/atmosphere.js  distance haze + low mist for EVERY material (fog chunks)
//   site            src/exterior/env/site.js        plaza, neighbours, streets, city, skyline, lamps, mist layers
//
// Time presets (blended smoothly): 'giorno' late-afternoon golden light · 'tramonto' (default) golden
// hour turning to dusk, the hero look · 'sera' blue hour, artificial lights dominant.
import * as THREE from 'three';
import { installAtmosphere, AtmosphereFog, SUN_AZIMUTH } from './env/atmosphere.js';
import { createSkyUniforms, createSkyDome } from './env/sky.js';
import { buildSite, populateSite, LAYOUT } from './env/site.js';
import { createVegetation } from './vegetation.js';

installAtmosphere();

export const TIMES = ['giorno', 'tramonto', 'sera'];
export { LAYOUT as SITE_LAYOUT };

const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
// Every colour is scene-linear radiance (it goes through ACES like the lit scene).
const PRESETS = {
  giorno: {
    elevation: 31, lightElevation: 31,
    zenith: C(0x2f66b8, 1.05), mid: C(0x9fc3ea, 1.1), horizon: C(0xf3e2cb, 1.25), ground: C(0x6f675c, 0.8),
    sunDisc: C(0xfff0d0, 22), sunGlow: C(0xffe2b0, 0.9), cloudLit: C(0xfff4e4, 1.7), cloudShade: C(0x8f9bb4, 0.95), cover: 0.42, stars: 0,
    sunColor: C(0xffe3bf), sunIntensity: 4.4,
    hemiSky: C(0xbfd6f7), hemiGround: C(0x94806a), hemiIntensity: 0.95, envIntensity: 0.95, skyBrightness: 1,
    fog: C(0xdfe2e4, 1.0), haze: 0.00075, mist: 0.0028, mistLayers: 0.5,
    silhouette: C(0x4f6276, 0.9), silhouetteLight: C(0xc9c2b4, 1.0),
    lightsOn: 0.25,
  },
  tramonto: {
    elevation: 7.5, lightElevation: 12,
    zenith: C(0x2d4c8e, 1.0), mid: C(0xe3a28e, 1.12), horizon: C(0xf0b48c, 1.2), ground: C(0x5a4c48, 0.7),
    sunDisc: C(0xffb060, 9), sunGlow: C(0xff9a50, 1.0), cloudLit: C(0xffa888, 1.75), cloudShade: C(0x7a6c90, 0.85), cover: 0.5, stars: 0,
    sunColor: C(0xffbd88), sunIntensity: 3.5,
    hemiSky: C(0xa7b3e0), hemiGround: C(0x86624e), hemiIntensity: 0.72, envIntensity: 0.9, skyBrightness: 1,
    fog: C(0xe0ae98, 1.08), haze: 0.001, mist: 0.0115, mistLayers: 1,
    silhouette: C(0x3c3a52, 0.75), silhouetteLight: C(0xb08a7c, 0.9),
    lightsOn: 0.8,
  },
  sera: {
    elevation: -5.5, lightElevation: 17,
    zenith: C(0x16245a, 0.85), mid: C(0x3a4a8a, 0.85), horizon: C(0x8f6f86, 0.72), ground: C(0x23222e, 0.7),
    sunDisc: C(0xff8050, 0), sunGlow: C(0xff7a48, 0.75), cloudLit: C(0xc77a78, 0.62), cloudShade: C(0x2a3058, 0.75), cover: 0.5, stars: 0.5,
    sunColor: C(0xa0a8e0), sunIntensity: 1.05,
    hemiSky: C(0x7088cc), hemiGround: C(0x40394e), hemiIntensity: 0.82, envIntensity: 0.8, skyBrightness: 1,
    fog: C(0x5a5878, 0.62), haze: 0.00115, mist: 0.0095, mistLayers: 0.9,
    silhouette: C(0x16182c, 0.8), silhouetteLight: C(0x4a4660, 0.8),
    lightsOn: 1,
  },
};
// neutral bounce light used inside rooms (normalised to luminance 1; see apply())
const INSIDE_SKY = new THREE.Color(1.06, 0.99, 0.9);
const INSIDE_GROUND = new THREE.Color(1.07, 0.99, 0.88);
const _inside = new THREE.Color();
const COLOR_KEYS = ['zenith', 'mid', 'horizon', 'ground', 'sunDisc', 'sunGlow', 'cloudLit', 'cloudShade', 'sunColor', 'hemiSky', 'hemiGround', 'fog', 'silhouette', 'silhouetteLight'];
const NUM_KEYS = ['elevation', 'lightElevation', 'cover', 'stars', 'sunIntensity', 'hemiIntensity', 'envIntensity', 'skyBrightness', 'haze', 'mist', 'mistLayers', 'lightsOn'];

function sunVector(elevationDeg, out) {
  const e = (elevationDeg * Math.PI) / 180;
  return out.set(SUN_AZIMUTH.x * Math.cos(e), Math.sin(e), SUN_AZIMUTH.y * Math.cos(e));
}

/**
 * Light rig shared by every scene, kept in sync with the current time preset
 * (direction = FROM the scene TOWARDS the light; colours as hex numbers).
 */
export const SUN = {
  direction: sunVector(PRESETS.tramonto.lightElevation, new THREE.Vector3()),
  color: PRESETS.tramonto.sunColor.getHex(),
  intensity: PRESETS.tramonto.sunIntensity,
  skyTop: PRESETS.tramonto.zenith.getHex(),
  skyMid: PRESETS.tramonto.mid.getHex(),
  skyHorizon: PRESETS.tramonto.horizon.getHex(),
  ground: PRESETS.tramonto.ground.getHex(),
  fog: PRESETS.tramonto.fog.getHex(),
  time: 'tramonto',
  lightsOn: PRESETS.tramonto.lightsOn,
};

// per-mode atmosphere: [haze ×, low mist ×, drifting mist layers ×]
const MODE_LOOK = {
  intro: [1.0, 1.5, 1.25],
  exterior: [0.95, 0.85, 0.8],
  servizi: [0.95, 0.8, 0.8],
  arrivo: [0.85, 0.45, 0.6],
  unit: [0.8, 0.55, 0.6],
  room: [0.8, 0.6, 0.6],
};

/**
 * createEnvironment(app, { ground = true, fog = true, site = ground, time = 'tramonto' } = {}) → env
 *  env.group                 THREE.Group already added to app.scene (sky, lights, site…)
 *  env.sun                   THREE.DirectionalLight (casts shadows; frame it with env.focusShadows)
 *  env.hemi                  THREE.HemisphereLight (sky / ground fill)
 *  env.sky                   sky dome mesh
 *  env.envMap                current PMREM texture (= scene.environment; a NEW texture after every
 *                            time change: read it from here or from scene.environment, do not cache it)
 *  env.sunDirection          Vector3 (scene → light), live
 *  env.time                  current preset name ('giorno' | 'tramonto' | 'sera')
 *  env.lightsOn              0…1, how much artificial light should be on (≈ 0.25 by day, 0.8 at
 *                            tramonto, 1 at sera; blended): read it every frame for window glow, lamps, LED
 *  env.setTime(name, { duration = 2.5 } = {})   blend to a preset (duration 0 = instant) → env
 *  env.focusShadows(center: Vector3, radius)    fit the sun shadow frustum around a region (texel-snapped)
 *  env.setMode(mode)         atmosphere per app mode: 'intro' thickest low mist (hero), 'exterior' /
 *                            'servizi' medium, 'arrivo' clear plaza, 'unit' / 'room' light haze. Smooth.
 *  env.setInterior(on, { instant = false }?)   true while the camera is inside an apartment looking out: thinner haze
 *                            and mist so the city stays readable through the glazing, the sky dome is
 *                            dimmed by 12 % (no blown-out windows next to the darker room), the sky fill
 *                            (hemisphere) is raised by 25 % and the environment light by 10 % so the
 *                            interior is never black; the fill turns near-neutral (bounce light of pale
 *                            rooms instead of sky / ground colours). Sun, shadows and time preset are
 *                            untouched. Smooth, or immediate with instant.
 *  env.populate(vegetation, { building, footprint }?)   site plants: the ones on / around the site block are
 *                            added to the given kit (NOT built here: the caller calls build()), the far woods
 *                            and street trees go to env.farVegetation (own lighter kit, built here). Deterministic;
 *                            keeps clear of `footprint` ({minX,maxX,minZ,maxZ} | [[x,z]…]; default the spec's
 *                            x ∈ [−56, 56], z ∈ [−28, 24]), the plaza centre, the neighbours and the carriageways.
 *  env.site                  { group, layout } or null;  env.layout = SITE_LAYOUT (what stands where)
 *  env.fog                   the AtmosphereFog set as scene.fog (haze, mist densities) or null
 *  env.update(dt, time)      per-frame animation (blends, clouds, mist drift)
 *  env.dispose()
 */
export function createEnvironment(app, { ground = true, fog = true, site = ground, time = 'tramonto' } = {}) {
  const { scene, renderer } = app;
  const group = new THREE.Group();
  group.name = 'environment';
  scene.add(group);
  const quality = app.quality?.level || 'medium';

  // current look (blended), starts on the requested preset
  const cur = {};
  const from = {};
  let target = PRESETS[time] ? time : 'tramonto';
  for (const k of COLOR_KEYS) {
    cur[k] = PRESETS[target][k].clone();
    from[k] = new THREE.Color();
  }
  for (const k of NUM_KEYS) cur[k] = PRESETS[target][k];
  let blend = null; // { t, duration, envAt }

  // mode / interior multipliers (smoothed)
  const mod = { haze: 1, mist: 1, layers: 1, sky: 1, hemi: 1, envI: 1, hole: 1, inside: 0 };
  const modTarget = { haze: 1, mist: 1, layers: 1, sky: 1, hemi: 1, envI: 1, hole: 1, inside: 0 };
  let mode = 'exterior';
  let interior = false;

  // ── sky ──
  const skyU = createSkyUniforms();
  const sky = createSkyDome(skyU, { octaves: quality === 'low' ? 3 : 5 });
  group.add(sky);
  const envScene = new THREE.Scene();
  const envSky = createSkyDome(skyU, { octaves: 3, disc: 0.12, radius: 50, segments: 24 });
  envScene.add(envSky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  let envDirty = true;
  let farKit = null;

  // ── lights ──
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.name = 'sun';
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.6);
  hemi.name = 'hemi';
  group.add(hemi);
  const sunDirection = new THREE.Vector3();
  const skySunDir = skyU.uSunDir.value;

  // ── atmosphere ──
  const atmosFog = fog ? new AtmosphereFog(0xffffff, 0.001, 0.006) : null;
  if (atmosFog) scene.fog = atmosFog;
  scene.background = null;

  // uniforms shared with the site
  const look = {
    lights: { value: cur.lightsOn },
    time: { value: 0 },
    fogColor: { value: new THREE.Color() },
    mist: { value: 1 },
    px: { value: 800 },
    hazeDensity: { value: 0.001 },
    silhouette: { value: new THREE.Color() },
    silhouetteLight: { value: new THREE.Color() },
    mistHole: { value: 1 },
  };

  // ── shadows ──
  const shadowCenter = new THREE.Vector3(0, 18, 4);
  let shadowRadius = 80;
  const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _c = new THREE.Vector3();
  function fitShadows() {
    const size = app.quality.shadowMapSize || 2048;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    // snap the frustum centre to shadow texels (in light space) so shadows do not swim
    const texel = (shadowRadius * 2) / size;
    _right.crossVectors(THREE.Object3D.DEFAULT_UP, sunDirection).normalize();
    _up.crossVectors(sunDirection, _right).normalize();
    const u = Math.round(shadowCenter.dot(_right) / texel) * texel;
    const v = Math.round(shadowCenter.dot(_up) / texel) * texel;
    const w = shadowCenter.dot(sunDirection);
    _c.set(0, 0, 0).addScaledVector(_right, u).addScaledVector(_up, v).addScaledVector(sunDirection, w);
    const dist = shadowRadius * 2.2 + 60;
    sun.target.position.copy(_c);
    sun.position.copy(_c).addScaledVector(sunDirection, dist);
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -shadowRadius;
    cam.right = cam.top = shadowRadius;
    cam.near = 1;
    cam.far = dist + shadowRadius * 2.2 + 60;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }
  function focusShadows(center, radius) {
    shadowCenter.copy(center);
    shadowRadius = radius;
    fitShadows();
  }

  // ── site ──
  const siteObj = site ? buildSite({ app, look }) : null;
  if (siteObj) group.add(siteObj.group);
  let groundMesh = null;
  if (ground && !siteObj) {
    groundMesh = new THREE.Mesh(new THREE.CircleGeometry(1500, 64), new THREE.MeshStandardMaterial({ color: 0x3b3a33, roughness: 0.95, metalness: 0 }));
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    groundMesh.name = 'ground';
    group.add(groundMesh);
  }

  function apply() {
    for (const k of ['zenith', 'mid', 'horizon', 'ground', 'sunDisc', 'sunGlow', 'cloudLit', 'cloudShade']) {
      skyU['u' + k[0].toUpperCase() + k.slice(1)].value.copy(cur[k]);
    }
    // the sky horizon IS the fog colour, so far objects melt into the sky
    skyU.uHorizon.value.copy(cur.fog);
    skyU.uCover.value = cur.cover;
    skyU.uStars.value = cur.stars;
    sunVector(cur.elevation, skySunDir);
    sunVector(cur.lightElevation, sunDirection);
    sky.material.uniforms.uBrightness.value = cur.skyBrightness * mod.sky;
    sun.color.copy(cur.sunColor);
    sun.intensity = cur.sunIntensity;
    hemi.color.copy(cur.hemiSky);
    hemi.groundColor.copy(cur.hemiGround);
    if (mod.inside > 0.001) {
      // Inside a room the fill light stands for what pale walls, ceilings and floors bounce around:
      // near-neutral and slightly warm instead of the colour of the open sky / ground (no pink or
      // brown cast on plaster), with the same luminance as the sky fill of the current time.
      const l = 0.2126 * cur.hemiSky.r + 0.7152 * cur.hemiSky.g + 0.0722 * cur.hemiSky.b;
      hemi.color.lerp(_inside.copy(INSIDE_SKY).multiplyScalar(l * 1.08), 0.85 * mod.inside);
      hemi.groundColor.lerp(_inside.copy(INSIDE_GROUND).multiplyScalar(l * 0.92), 0.85 * mod.inside);
    }
    hemi.intensity = cur.hemiIntensity * mod.hemi;
    scene.environmentIntensity = cur.envIntensity * mod.envI;
    if (atmosFog) {
      atmosFog.color.copy(cur.fog);
      atmosFog.haze = cur.haze * mod.haze;
      atmosFog.mist = cur.mist * mod.mist;
    }
    look.fogColor.value.copy(cur.fog);
    look.hazeDensity.value = cur.haze * mod.haze;
    look.mist.value = cur.mistLayers * mod.layers;
    look.mistHole.value = mod.hole;
    look.lights.value = cur.lightsOn;
    look.silhouette.value.copy(cur.silhouette);
    look.silhouetteLight.value.copy(cur.silhouetteLight);
    siteObj?.setLights(cur.lightsOn);
    // exported rig
    SUN.direction.copy(sunDirection);
    SUN.color = cur.sunColor.getHex();
    SUN.intensity = cur.sunIntensity;
    SUN.skyTop = cur.zenith.getHex();
    SUN.skyMid = cur.mid.getHex();
    SUN.skyHorizon = cur.fog.getHex();
    SUN.ground = cur.ground.getHex();
    SUN.fog = cur.fog.getHex();
    SUN.time = target;
    SUN.lightsOn = cur.lightsOn;
    fitShadows();
  }

  function bakeEnv() {
    const prevTarget = renderer.getRenderTarget();
    const rt = pmrem.fromScene(envScene, 0.03, 0.1, 200);
    renderer.setRenderTarget(prevTarget);
    scene.environment = rt.texture;
    envRT?.dispose();
    envRT = rt;
    envDirty = false;
  }

  apply();
  bakeEnv();

  const env = {
    group,
    sun,
    hemi,
    sky,
    sunDirection,
    fog: atmosFog,
    site: siteObj,
    layout: LAYOUT,
    get envMap() {
      return envRT.texture;
    },
    get time() {
      return target;
    },
    get lightsOn() {
      return cur.lightsOn;
    },
    get mode() {
      return mode;
    },
    get interior() {
      return interior;
    },
    focusShadows,
    setTime(name, { duration = 2.5 } = {}) {
      if (!PRESETS[name]) {
        console.warn(`[environment] orario sconosciuto: ${name}`);
        return env;
      }
      target = name;
      if (duration <= 0 || app.reducedMotion) {
        for (const k of COLOR_KEYS) cur[k].copy(PRESETS[name][k]);
        for (const k of NUM_KEYS) cur[k] = PRESETS[name][k];
        blend = null;
        apply();
        bakeEnv();
        return env;
      }
      for (const k of COLOR_KEYS) from[k].copy(cur[k]);
      for (const k of NUM_KEYS) from[k] = cur[k];
      blend = { t: 0, duration, envAt: 0.5 };
      return env;
    },
    setMode(m) {
      mode = m;
      refreshModTargets();
      return env;
    },
    setInterior(on, { instant = false } = {}) {
      interior = !!on;
      refreshModTargets();
      if (instant) {
        // cuts behind the veil: no visible blend, and room probes captured right away are correct
        Object.assign(mod, modTarget);
        apply();
      }
      return env;
    },
    populate(vegetation, { building, footprint } = {}) {
      if (!vegetation?.add) return env;
      // far plants (woods, neighbourhood street trees) live in the environment's own lighter kit:
      // fewer leaf cards, no shadow casting. It is built here; the caller builds its own kit.
      farKit?.dispose();
      farKit = createVegetation(app, { castShadow: false, receiveShadow: false, density: (app.quality?.vegetationDensity ?? 1) * 0.55, name: 'site-vegetation-far' });
      group.add(farKit.group);
      populateSite(vegetation, farKit, { app, footprint: readFootprint(footprint) || readFootprint(building?.userData?.footprint || building?.footprint) });
      farKit.build();
      return env;
    },
    get farVegetation() {
      return farKit;
    },
    update(dt, t) {
      const time = t ?? look.time.value + dt;
      look.time.value = time;
      skyU.uTime.value = time;
      let dirty = false;
      if (blend) {
        blend.t = Math.min(1, blend.t + dt / blend.duration);
        const k = blend.t * blend.t * (3 - 2 * blend.t);
        const P = PRESETS[target];
        for (const key of COLOR_KEYS) cur[key].copy(from[key]).lerp(P[key], k);
        for (const key of NUM_KEYS) cur[key] = from[key] + (P[key] - from[key]) * k;
        dirty = true;
        if (blend.t >= blend.envAt && blend.envAt < 1) {
          blend.envAt = 1;
          envDirty = true;
        }
        if (blend.t >= 1) {
          blend = null;
          envDirty = true;
        }
      }
      const a = 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
      for (const key in mod) {
        const d = modTarget[key] - mod[key];
        if (Math.abs(d) > 1e-4) {
          mod[key] += d * a;
          dirty = true;
        }
      }
      if (dirty) apply();
      if (envDirty) bakeEnv();
      siteObj?.update(dt, time);
    },
    dispose() {
      offQuality?.();
      scene.remove(group);
      siteObj?.dispose();
      farKit?.dispose();
      envRT?.dispose();
      pmrem.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      envSky.geometry.dispose();
      envSky.material.dispose();
      groundMesh?.geometry.dispose();
      groundMesh?.material.dispose();
      if (scene.fog === atmosFog) scene.fog = null;
      scene.environment = null;
    },
  };

  function refreshModTargets() {
    const m = MODE_LOOK[mode] || MODE_LOOK.exterior;
    modTarget.haze = m[0] * (interior ? 0.8 : 1);
    modTarget.mist = m[1] * (interior ? 0.75 : 1);
    modTarget.layers = m[2] * (interior ? 0.8 : 1);
    modTarget.sky = interior ? 0.88 : 1;
    modTarget.hemi = interior ? 1.25 : 1;
    modTarget.envI = interior ? 1.1 : 1;
    // the cutaway model is lit like a maquette: mostly neutral fill, so finishes read true
    modTarget.inside = interior ? 1 : mode === 'unit' ? 0.7 : 0;
    // intro: the mist layers close in around the building (it rises out of them); elsewhere they
    // stay away from the plaza
    modTarget.hole = mode === 'intro' ? 0.22 : 1;
  }
  refreshModTargets();
  Object.assign(mod, modTarget);
  apply();

  const offQuality = app.onQuality?.(() => fitShadows());
  return env;
}

/** A footprint as { minX, maxX, minZ, maxZ } or an array of [x, z] points (SITE.footprint of building.js). */
function readFootprint(fp) {
  if (!fp) return null;
  if (Array.isArray(fp) && fp.length > 2) {
    const xs = fp.map((p) => p[0] ?? p.x), zs = fp.map((p) => p[1] ?? p.z);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  }
  if (Number.isFinite(fp.minX) && Number.isFinite(fp.maxX) && Number.isFinite(fp.minZ) && Number.isFinite(fp.maxZ)) return fp;
  return null;
}
