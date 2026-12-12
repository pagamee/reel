// Sky, sun, fog/mist, ground and the reflection environment map.
// FOUNDATION PLACEHOLDER: a working dusk sky + sun + PMREM env map + plain ground so the app and the
// materials page are lit correctly. The exterior engineer replaces/extends the scenery (plaza,
// pines, skyline, mist) keeping this exported API.
import * as THREE from 'three';

/** Dusk light rig shared by every scene (direction = FROM the scene TOWARDS the sun). */
export const SUN = {
  direction: new THREE.Vector3(-0.72, 0.26, 0.64).normalize(),
  color: 0xffcfa6,
  intensity: 3.2,
  skyTop: 0x2b3f6b,
  skyMid: 0xd9a08e,
  skyHorizon: 0xf6c9a0,
  ground: 0x4a4038,
  fog: 0xc9a79a,
};

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;
const skyFrag = /* glsl */ `
  uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uGround;
  uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uIntensity;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.12, h));
    col = mix(col, uTop, smoothstep(0.06, 0.5, h));
    // warm side of the sky towards the sun
    float s = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
    col += uSunColor * pow(s, 3.0) * 0.28 * (1.0 - smoothstep(0.0, 0.55, h));
    float sd = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(sd, 900.0) * 14.0 + pow(sd, 60.0) * 0.9 + pow(sd, 8.0) * 0.22);
    col = mix(col, uGround, smoothstep(0.0, -0.08, h));
    gl_FragColor = vec4(col * uIntensity, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    uniforms: {
      uTop: { value: new THREE.Color(SUN.skyTop) },
      uMid: { value: new THREE.Color(SUN.skyMid) },
      uHorizon: { value: new THREE.Color(SUN.skyHorizon) },
      uGround: { value: new THREE.Color(SUN.ground) },
      uSunDir: { value: SUN.direction.clone() },
      uSunColor: { value: new THREE.Color(SUN.color) },
      uIntensity: { value: 1 },
    },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  sky.scale.setScalar(4000);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  sky.name = 'sky';
  return sky;
}

/**
 * createEnvironment(app, { ground = true, fog = true } = {}) → env
 *  env.group                THREE.Group already added to app.scene (sky, lights, ground…)
 *  env.sun                  THREE.DirectionalLight (casts shadows; frame it with env.focusShadows)
 *  env.hemi                 THREE.HemisphereLight
 *  env.sky                  sky dome mesh
 *  env.envMap               PMREM texture (also set as scene.environment)
 *  env.sunDirection         Vector3 (scene → sun)
 *  env.focusShadows(center: Vector3, radius: number)   fit the sun shadow frustum around a region
 *  env.setMode(mode)        per-mode tuning hook (fog density, exposure…)
 *  env.setInterior(on)      true while inside a room: fog off, softer fill
 *  env.update(dt, time)     per-frame animation (mist, wind…)
 *  env.dispose()
 */
export function createEnvironment(app, { ground = true, fog = true } = {}) {
  const { scene, renderer } = app;
  const group = new THREE.Group();
  group.name = 'environment';
  scene.add(group);

  const sky = makeSky();
  group.add(sky);

  // reflection / ambient environment from the procedural sky
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = makeSky();
  envSky.material.uniforms.uIntensity.value = 1.0;
  envSky.scale.setScalar(50);
  envScene.add(envSky);
  const envRT = pmrem.fromScene(envScene, 0.02, 0.1, 200);
  envSky.geometry.dispose();
  envSky.material.dispose();
  pmrem.dispose();
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;
  scene.background = null;

  const fogColor = new THREE.Color(SUN.fog);
  if (fog) scene.fog = new THREE.FogExp2(fogColor, 0.0016);

  const sun = new THREE.DirectionalLight(SUN.color, SUN.intensity);
  sun.name = 'sun';
  sun.position.copy(SUN.direction).multiplyScalar(200);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  group.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0x9fb4e0, 0x4a3a2c, 0.55);
  hemi.name = 'hemi';
  group.add(hemi);

  function focusShadows(center, radius) {
    const size = app.quality.shadowMapSize || 2048;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(SUN.direction, radius * 2.5);
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 0.5;
    cam.far = radius * 5;
    cam.updateProjectionMatrix();
    sun.target.updateMatrixWorld();
  }
  focusShadows(new THREE.Vector3(0, 20, 0), 80);

  let groundMesh = null;
  if (ground) {
    groundMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1500, 64),
      new THREE.MeshStandardMaterial({ color: 0x3b3a33, roughness: 0.95, metalness: 0 })
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    groundMesh.name = 'ground';
    group.add(groundMesh);
  }

  const env = {
    group,
    sun,
    hemi,
    sky,
    envMap: envRT.texture,
    sunDirection: SUN.direction.clone(),
    focusShadows,
    setMode(mode) {
      if (scene.fog) scene.fog.density = mode === 'intro' ? 0.0024 : mode === 'unit' ? 0.0009 : 0.0016;
    },
    setInterior(on) {
      if (scene.fog) scene.fog.density = on ? 0.0004 : 0.0016;
      hemi.intensity = on ? 0.35 : 0.55;
    },
    update() {},
    dispose() {
      scene.remove(group);
      envRT.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      groundMesh?.geometry.dispose();
      groundMesh?.material.dispose();
      if (scene.environment === envRT.texture) scene.environment = null;
    },
  };
  app.onQuality(() => focusShadows(sun.target.position.clone(), sun.shadow.camera.right));
  return env;
}
