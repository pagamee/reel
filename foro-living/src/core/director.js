// Camera choreography: fly-throughs, named shots, per-mode orbit limits, idle drift.
//
// The director owns the camera in every mode except 'room' (first-person walk controller):
// call director.setEnabled(false) before taking over the camera and setEnabled(true) to give it back.
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const DEG = Math.PI / 180;

/** Default orbit limits per mode (radians / metres). Override with director.setOrbitLimits(mode, limits). */
export const ORBIT_LIMITS = {
  intro: { enabled: false },
  exterior: {
    enabled: true,
    minDistance: 70,
    maxDistance: 260,
    minPolar: 52 * DEG,
    maxPolar: 88 * DEG,
    minAzimuth: -Infinity,
    maxAzimuth: Infinity,
    pan: false,
    rotateSpeed: 0.45,
    zoomSpeed: 0.6,
  },
  servizi: {
    enabled: true,
    minDistance: 60,
    maxDistance: 240,
    minPolar: 35 * DEG,
    maxPolar: 86 * DEG,
    minAzimuth: -Infinity,
    maxAzimuth: Infinity,
    pan: false,
    rotateSpeed: 0.45,
    zoomSpeed: 0.6,
  },
  arrivo: {
    enabled: true,
    minDistance: 20,
    maxDistance: 120,
    minPolar: 70 * DEG,
    maxPolar: 96 * DEG,
    azimuthRange: 28 * DEG, // relative to the azimuth of the shot that was flown to
    pan: false,
    rotateSpeed: 0.3,
    zoomSpeed: 0.5,
  },
  unit: {
    enabled: true,
    minDistance: 10,
    maxDistance: 60,
    minPolar: 12 * DEG,
    maxPolar: 62 * DEG,
    azimuthRange: 75 * DEG,
    pan: false,
    rotateSpeed: 0.5,
    zoomSpeed: 0.7,
  },
  room: { enabled: false },
};

const toV3 = (v, fallback) => {
  if (!v) return fallback ? fallback.clone() : new THREE.Vector3();
  if (v.isVector3) return v.clone();
  if (Array.isArray(v)) return new THREE.Vector3(v[0], v[1], v[2]);
  return new THREE.Vector3(v.x || 0, v.y || 0, v.z || 0);
};

/**
 * createDirector(app) → director
 *
 * director.flyTo({ position, target, fov?, duration?, ease?, arc?, delay?, onUpdate? }) → Promise<void>
 * director.registerShot(name, shot | (opts) => shot)        shot = { position, target, fov?, duration?, mode? }
 * director.shot(name, overrides?) → Promise<void>
 * director.getShot(name, opts?) → shot | null
 * director.setMode(mode)                 applies ORBIT_LIMITS[mode]
 * director.setOrbitLimits(mode, limits)  merge custom limits (re-applied if mode is current)
 * director.setEnabled(bool)              false = director hands the camera to someone else (walk mode)
 * director.setDrift({ amplitude, speed } | null)   subtle idle camera drift (disabled with reduced motion)
 * director.stop()                        kill the running fly-through
 * director.lookFrom(position, target, fov?)        instant cut
 * director.update(dt, time)              registered on the app loop by createDirector
 * director.controls (OrbitControls), director.target (Vector3, live), director.isFlying (bool)
 */
export function createDirector(app) {
  const { camera, canvas } = app;

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.screenSpacePanning = false;
  controls.enabled = false;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
  controls.target.set(0, 22, 0);

  const shots = new Map();
  const customLimits = {};
  let mode = 'intro';
  let enabled = true;
  let tween = null;
  let flying = false;
  let drift = null;
  let userActive = 0; // seconds since last user interaction
  const driftOffset = new THREE.Vector3();
  const appliedDrift = new THREE.Vector3();

  controls.addEventListener('start', () => {
    userActive = 0;
  });

  function limitsFor(m) {
    return { ...(ORBIT_LIMITS[m] || { enabled: false }), ...(customLimits[m] || {}) };
  }

  function applyLimits() {
    const l = limitsFor(mode);
    const on = enabled && !flying && !!l.enabled;
    controls.enabled = on;
    if (!l.enabled) return;
    controls.minDistance = l.minDistance ?? 1;
    controls.maxDistance = l.maxDistance ?? 1000;
    controls.minPolarAngle = l.minPolar ?? 0;
    controls.maxPolarAngle = l.maxPolar ?? Math.PI;
    if (l.azimuthRange != null) {
      const az = controls.getAzimuthalAngle();
      controls.minAzimuthAngle = az - l.azimuthRange;
      controls.maxAzimuthAngle = az + l.azimuthRange;
    } else {
      controls.minAzimuthAngle = l.minAzimuth ?? -Infinity;
      controls.maxAzimuthAngle = l.maxAzimuth ?? Infinity;
    }
    controls.enablePan = !!l.pan;
    controls.rotateSpeed = l.rotateSpeed ?? 0.5;
    controls.zoomSpeed = l.zoomSpeed ?? 0.7;
  }

  function removeDrift() {
    if (appliedDrift.lengthSq() > 0) {
      camera.position.sub(appliedDrift);
      appliedDrift.set(0, 0, 0);
    }
  }

  function stop() {
    if (tween) {
      tween.kill();
      tween = null;
    }
    if (flying) {
      flying = false;
      applyLimits();
    }
  }

  function lookFrom(position, target, fov) {
    stop();
    removeDrift();
    camera.position.copy(toV3(position, camera.position));
    controls.target.copy(toV3(target, controls.target));
    if (fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(controls.target);
    // free the azimuth clamp of the previous shot before re-deriving limits
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.update();
    applyLimits();
  }

  function flyTo(opts = {}) {
    const endPos = toV3(opts.position, camera.position);
    const endTarget = toV3(opts.target, controls.target);
    const endFov = opts.fov || camera.fov;
    let duration = opts.duration != null ? opts.duration : 2.4;
    if (app.reducedMotion) duration = 0;

    stop();
    removeDrift();

    if (duration <= 0) {
      lookFrom(endPos, endTarget, endFov);
      opts.onUpdate?.(1);
      return Promise.resolve();
    }

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const startFov = camera.fov;
    // The camera travels on a gentle arc: positions are interpolated in spherical coordinates
    // around the moving target so the building stays framed, plus an optional vertical lift.
    const sOff = new THREE.Spherical().setFromVector3(startPos.clone().sub(startTarget));
    const eOff = new THREE.Spherical().setFromVector3(endPos.clone().sub(endTarget));
    let dTheta = eOff.theta - sOff.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    const arc = opts.arc != null ? opts.arc : 0;
    const state = { t: 0 };
    const sph = new THREE.Spherical();
    const tmp = new THREE.Vector3();

    flying = true;
    controls.enabled = false;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    app.holdScaler?.(duration * 1000 + 500);

    return new Promise((resolve) => {
      const apply = () => {
        const t = state.t;
        controls.target.lerpVectors(startTarget, endTarget, t);
        sph.radius = THREE.MathUtils.lerp(sOff.radius, eOff.radius, t);
        sph.phi = THREE.MathUtils.lerp(sOff.phi, eOff.phi, t);
        sph.theta = sOff.theta + dTheta * t;
        sph.makeSafe();
        tmp.setFromSpherical(sph).add(controls.target);
        tmp.y += Math.sin(t * Math.PI) * arc;
        camera.position.copy(tmp);
        if (endFov !== startFov) {
          camera.fov = THREE.MathUtils.lerp(startFov, endFov, t);
          camera.updateProjectionMatrix();
        }
        camera.lookAt(controls.target);
        opts.onUpdate?.(t);
      };
      tween = gsap.to(state, {
        t: 1,
        duration,
        delay: opts.delay || 0,
        ease: opts.ease || 'power3.inOut',
        onUpdate: apply,
        onComplete: () => {
          tween = null;
          flying = false;
          camera.position.copy(endPos);
          controls.target.copy(endTarget);
          camera.lookAt(endTarget);
          controls.update();
          applyLimits();
          resolve();
        },
        onInterrupt: () => resolve(),
      });
    });
  }

  function getShot(name, opts) {
    const s = shots.get(name);
    if (!s) return null;
    return typeof s === 'function' ? s(opts || {}) : s;
  }

  const director = {
    controls,
    get target() {
      return controls.target;
    },
    get isFlying() {
      return flying;
    },
    get mode() {
      return mode;
    },
    get enabled() {
      return enabled;
    },
    flyTo,
    lookFrom,
    stop,
    registerShot(name, shot) {
      shots.set(name, shot);
      return director;
    },
    getShot,
    hasShot: (name) => shots.has(name),
    shot(name, overrides = {}) {
      const s = getShot(name, overrides);
      if (!s) {
        console.warn(`[director] shot "${name}" non registrato`);
        return Promise.resolve();
      }
      const o = { ...s, ...overrides };
      if (o.instant) {
        lookFrom(o.position, o.target, o.fov);
        return Promise.resolve();
      }
      return flyTo(o);
    },
    setMode(m) {
      mode = m;
      applyLimits();
    },
    setOrbitLimits(m, limits) {
      customLimits[m] = { ...(customLimits[m] || {}), ...limits };
      if (m === mode) applyLimits();
    },
    setEnabled(v) {
      enabled = !!v;
      if (!enabled) {
        stop();
        removeDrift();
      }
      applyLimits();
    },
    setDrift(cfg) {
      removeDrift();
      drift = cfg ? { amplitude: 1.2, speed: 0.08, ...cfg } : null;
    },
    update(dt, time) {
      if (!enabled) return;
      removeDrift();
      if (!flying && controls.enabled) controls.update(dt);
      userActive += dt;
      if (drift && !flying && !app.reducedMotion) {
        // ease the drift in after the user stops interacting
        const k = THREE.MathUtils.smoothstep(userActive, 0.5, 3);
        const a = drift.amplitude * k;
        const s = drift.speed;
        driftOffset.set(Math.sin(time * s * 6.283) * a, Math.sin(time * s * 4.1 + 1.3) * a * 0.35, Math.cos(time * s * 5.2) * a * 0.6);
        driftOffset.applyQuaternion(camera.quaternion);
        camera.position.add(driftOffset);
        appliedDrift.copy(driftOffset);
        camera.lookAt(controls.target);
      }
    },
    dispose() {
      stop();
      controls.dispose();
    },
  };

  app.addUpdate((dt, t) => director.update(dt, t), -10);
  return director;
}
