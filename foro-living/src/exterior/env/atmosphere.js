// Atmosphere shared by EVERY material of the app (also the ones of other modules, also at quality
// low where there is no post-processing): the three.js fog shader chunks are replaced by
//   1. distance haze   1 − exp(−(haze · d)²)
//   2. low mist        an exponential height fog (scale height MIST_H, clear for the first
//                      MIST_START metres) integrated along the view ray, so distant ground, trees
//                      and the base of far buildings sink into mist while what is tall rises out
//   3. sky-tinted fog colour: scene-linear (it is tone-mapped like the lit scene, so the look is the
//      same with and without the composer) and warmer towards the sun azimuth, cooler away from it.
//      The sky dome uses the same function for its horizon, so far objects melt into the sky.
// Only built-in uniforms are used (fogColor, fogNear, fogFar, cameraPosition, viewMatrix), so any
// material that includes the standard fog chunks works unchanged.
//
// Use `scene.fog = new AtmosphereFog(color, haze, mist)`: it is a THREE.Fog whose `near` carries the
// haze density (1/m) and whose `far` carries the mist density (1/m). A stock FogExp2 still works
// (haze only, no mist).
import * as THREE from 'three';

/** Horizontal direction of the sun (scene → sun): front-left of the building. Fixed for every time preset. */
export const SUN_AZIMUTH = new THREE.Vector2(-0.75, 0.66).normalize();
export const MIST_H = 8.0;
export const MIST_START = 45.0;

/** GLSL shared by the fog chunks, the sky dome and the skyline: tint a base colour by view direction. */
export const ATMOS_GLSL = /* glsl */ `
  vec3 foroAtmosTint( vec3 base, vec3 dir ) {
    vec2 h = dir.xz;
    float s = dot( h / max( length( h ), 1e-4 ), vec2( ${SUN_AZIMUTH.x.toFixed(5)}, ${SUN_AZIMUTH.y.toFixed(5)} ) );
    float w = smoothstep( -0.35, 1.0, s );
    w *= w;
    return mix( base * vec3( 0.78, 0.89, 1.12 ), base * vec3( 1.24, 0.98, 0.74 ), w );
  }
`;

const fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif
`;
const fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorld = cameraPosition + mvPosition.xyz * mat3( viewMatrix );
#endif
`;
const fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${ATMOS_GLSL}
#endif
`;
const fog_fragment = /* glsl */ `
#ifdef USE_FOG
  vec3 foroRay = vFogWorld - cameraPosition;
  float foroDist = length( foroRay );
  #ifdef FOG_EXP2
    float foroHaze = fogDensity;
    float foroMist = 0.0;
  #else
    float foroHaze = fogNear;
    float foroMist = fogFar;
  #endif
  float foroHd = foroHaze * foroDist;
  float fogFactor = 1.0 - exp( - foroHd * foroHd );
  float foroYc = max( cameraPosition.y, -2.0 ) / ${MIST_H.toFixed(1)};
  float foroYp = max( vFogWorld.y, -2.0 ) / ${MIST_H.toFixed(1)};
  float foroDy = foroYp - foroYc;
  float foroInt = abs( foroDy ) > 0.02 ? ( exp( - foroYc ) - exp( - foroYp ) ) / foroDy : exp( - foroYc );
  float foroOd = foroMist * max( foroDist - ${MIST_START.toFixed(1)}, 0.0 ) * foroInt;
  fogFactor = 1.0 - ( 1.0 - fogFactor ) * exp( - foroOd );
  // fogColor arrives sRGB-encoded when rendering to the screen and linear when rendering to a target
  float foroIsSRGB = step( 0.6, linearToOutputTexel( vec4( 0.5 ) ).r );
  vec3 foroCol = mix( fogColor, sRGBTransferEOTF( vec4( fogColor, 1.0 ) ).rgb, foroIsSRGB );
  foroCol = foroAtmosTint( foroCol, foroRay / max( foroDist, 1e-4 ) );
  #ifdef TONE_MAPPING
    foroCol = toneMapping( foroCol );
  #endif
  foroCol = linearToOutputTexel( vec4( foroCol, 1.0 ) ).rgb;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, foroCol, fogFactor );
#endif
`;

let installed = false;
/** Replaces the fog shader chunks (idempotent). Must run before the first render. */
export function installAtmosphere() {
  if (installed) return;
  installed = true;
  THREE.ShaderChunk.fog_pars_vertex = fog_pars_vertex;
  THREE.ShaderChunk.fog_vertex = fog_vertex;
  THREE.ShaderChunk.fog_pars_fragment = fog_pars_fragment;
  THREE.ShaderChunk.fog_fragment = fog_fragment;
}

/** scene.fog for the atmosphere above: `haze` and `mist` are densities in 1/m (aliases of near / far). */
export class AtmosphereFog extends THREE.Fog {
  constructor(color, haze = 0.001, mist = 0.006) {
    super(color, haze, mist);
    this.isAtmosphereFog = true;
    this.name = 'atmosphere';
  }
  get haze() {
    return this.near;
  }
  set haze(v) {
    this.near = v;
  }
  /** kept for code written against FogExp2 */
  get density() {
    return this.near;
  }
  set density(v) {
    this.near = v;
  }
  get mist() {
    return this.far;
  }
  set mist(v) {
    this.far = v;
  }
}

/** CPU twin of the shader fog: how much of an object at `point` is hidden, seen from `camera` (0…1). */
export function fogAmount(fog, cameraPosition, point) {
  const dx = point.x - cameraPosition.x, dy = point.y - cameraPosition.y, dz = point.z - cameraPosition.z;
  const dist = Math.hypot(dx, dy, dz);
  const hd = fog.near * dist;
  const yc = Math.max(cameraPosition.y, -2) / MIST_H;
  const yp = Math.max(point.y, -2) / MIST_H;
  const integ = Math.abs(yp - yc) > 0.02 ? (Math.exp(-yc) - Math.exp(-yp)) / (yp - yc) : Math.exp(-yc);
  const od = fog.far * Math.max(dist - MIST_START, 0) * integ;
  return 1 - Math.exp(-hd * hd) * Math.exp(-od);
}
