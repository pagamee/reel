// Procedural sky dome for golden hour → dusk → blue hour: gradient, sun disc + glow, two layers of
// soft clouds lit from the sun side, a few stars at night, dithered so it never bands.
import * as THREE from 'three';
import { ATMOS_GLSL } from './atmosphere.js';

const vert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize( ( modelMatrix * vec4( position, 0.0 ) ).xyz );
    vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
    gl_Position = p.xyww;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunDir;
  uniform vec3 uSunDisc;
  uniform vec3 uSunGlow;
  uniform vec3 uCloudLit;
  uniform vec3 uCloudShade;
  uniform float uCover;
  uniform float uStars;
  uniform float uTime;
  uniform float uBrightness;
  uniform float uDisc;
  varying vec3 vDir;
  ${ATMOS_GLSL}

  float hash21( vec2 p ) {
    p = fract( p * vec2( 123.34, 456.21 ) );
    p += dot( p, p + 45.32 );
    return fract( p.x * p.y );
  }
  float vnoise( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash21( i ), hash21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash21( i + vec2( 0.0, 1.0 ) ), hash21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  float fbm( vec2 p ) {
    float a = 0.5;
    float s = 0.0;
    for ( int i = 0; i < OCTAVES; i++ ) {
      s += a * vnoise( p );
      p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + vec2( 17.3, 9.1 );
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 d = normalize( vDir );
    float h = d.y;
    float up = max( h, 0.0 );
    vec3 hor = foroAtmosTint( uHorizon, d );
    vec3 mid = mix( uMid, foroAtmosTint( uMid, d ), 0.55 );
    vec3 col = mix( hor, mid, 1.0 - exp( - up * 9.0 ) );
    col = mix( col, uZenith, pow( smoothstep( 0.05, 0.8, h ), 0.75 ) );

    float sd = max( dot( d, uSunDir ), 0.0 );
    float sunUp = smoothstep( -0.09, 0.02, uSunDir.y );
    vec3 glow = uSunGlow * ( pow( sd, 5.0 ) * 0.22 + pow( sd, 28.0 ) * 0.45 + pow( sd, 220.0 ) * 0.9 );
    // afterglow hugging the horizon on the sun side
    vec2 sh = normalize( uSunDir.xz );
    float az = max( dot( normalize( d.xz + 1e-5 ), sh ), 0.0 );
    glow += uSunGlow * pow( az, 3.0 ) * exp( - up * 7.0 ) * 0.55;

    // clouds: high streaks + lower banks, lit from the sun side
    vec2 wind = vec2( uTime * 0.004, uTime * 0.0015 );
    vec2 pa = d.xz / ( up + 0.24 );
    vec2 ra = vec2( pa.x * sh.y - pa.y * sh.x, pa.x * sh.x + pa.y * sh.y ); // x across, y towards the sun
    vec2 ua = ra * vec2( 1.9, 0.62 ) + wind;
    float na = fbm( ua );
    float na2 = fbm( ua + vec2( 0.0, 0.1 ) );
    float da = smoothstep( 0.62 - uCover * 0.3, 0.92 - uCover * 0.12, na ) * smoothstep( 0.015, 0.16, h );
    vec2 ub = ( d.xz / ( up + 0.085 ) ) * 0.42 + wind * 0.6 + vec2( 3.7, 1.9 );
    ub = vec2( ub.x * sh.y - ub.y * sh.x, ( ub.x * sh.x + ub.y * sh.y ) * 0.5 );
    float nb = fbm( ub * 1.3 );
    float nb2 = fbm( ub * 1.3 + vec2( 0.0, 0.07 ) );
    float db = smoothstep( 0.66 - uCover * 0.28, 0.9, nb ) * smoothstep( 0.004, 0.05, h ) * ( 1.0 - smoothstep( 0.2, 0.5, h ) );

    float prox = pow( sd, 2.5 );
    float la = clamp( 0.3 + ( na - na2 ) * 5.0 + prox * 0.7 + az * 0.2, 0.0, 1.0 );
    float lb = clamp( 0.22 + ( nb - nb2 ) * 6.0 + prox * 0.8 + az * 0.25, 0.0, 1.0 );
    vec3 ca = mix( uCloudShade, uCloudLit, la );
    vec3 cb = mix( uCloudShade * 0.9, uCloudLit * 1.05, lb );
    // aerial perspective: low clouds take the horizon colour
    ca = mix( ca, hor * 1.05, exp( - up * 9.0 ) * 0.7 );
    cb = mix( cb, hor * 1.05, exp( - up * 16.0 ) * 0.75 );

    // stars (blue hour), hidden by clouds
    float st = step( 0.9975, hash21( floor( d.xz / ( up + 0.35 ) * 260.0 ) ) ) * smoothstep( 0.12, 0.5, h ) * uStars;

    float cloud = 1.0 - ( 1.0 - da * 0.86 ) * ( 1.0 - db * 0.9 );
    col += glow * sunUp * ( 1.0 - cloud * 0.5 ) + glow * ( 1.0 - sunUp ) * 0.35;
    col += vec3( 0.75, 0.82, 1.0 ) * st * 1.4 * ( 1.0 - cloud );
    col = mix( col, ca, da * 0.86 );
    col = mix( col, cb, db * 0.9 );

    // sun disc (soft edge), dimmed by clouds and by the horizon haze
    float disc = smoothstep( 0.99988, 0.99996, dot( d, uSunDir ) );
    col += uSunDisc * disc * uDisc * ( 1.0 - cloud * 0.85 ) * smoothstep( -0.012, 0.012, h );

    // below the horizon: the haze colour, slowly darkening
    col = mix( col, mix( hor, uGround, smoothstep( 0.0, -0.35, h ) ), smoothstep( 0.004, -0.004, h ) );

    gl_FragColor = vec4( col * uBrightness, 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += ( hash21( gl_FragCoord.xy * 0.731 ) - 0.5 ) / 255.0;
  }
`;

export function createSkyUniforms() {
  return {
    uZenith: { value: new THREE.Color() },
    uMid: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunDisc: { value: new THREE.Color() },
    uSunGlow: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() },
    uCover: { value: 0.5 },
    uStars: { value: 0 },
    uTime: { value: 0 },
  };
}

/**
 * Sky dome mesh. `shared` = uniforms from createSkyUniforms() (shared between the visible dome and
 * the copy rendered into the PMREM environment); brightness / disc / octaves are per copy.
 */
export function createSkyDome(shared, { octaves = 5, brightness = 1, disc = 1, radius = 4000, segments = 48 } = {}) {
  const mat = new THREE.ShaderMaterial({
    name: 'sky',
    vertexShader: vert,
    fragmentShader: frag,
    defines: { OCTAVES: octaves },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: true,
    uniforms: { ...shared, uBrightness: { value: brightness }, uDisc: { value: disc } },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.round(segments / 2)), mat);
  sky.scale.setScalar(radius);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  sky.name = 'sky';
  return sky;
}
