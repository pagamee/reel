// Post-processing chain: scene → N8AO (ambient occlusion) → bloom + vignette + grain + ACES tone mapping (+ SMAA).
// On 'low' the composer is bypassed entirely and the renderer tone-maps directly.
import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
  NoiseEffect,
  ToneMappingEffect,
  ToneMappingMode,
  SMAAEffect,
  SMAAPreset,
  BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

/**
 * createPost(app) → {
 *   enabled, composer, effects:{bloom,vignette,noise,tone,smaa}, aoPass,
 *   setQuality(level), setSize(w,h), render(dt),
 *   setAO({radius,intensity,distanceFalloff,color}), setBloom({intensity,threshold,smoothing,radius}),
 *   setVignette({offset,darkness}), setGrain(opacity), setExposure(v), dispose()
 * }
 */
export function createPost(app) {
  const { renderer, scene, camera } = app;

  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
    multisampling: 0,
  });

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const aoPass = new N8AOPostPass(scene, camera, app.size.width, app.size.height);
  aoPass.configuration.aoRadius = 1.6;
  aoPass.configuration.distanceFalloff = 1.2;
  aoPass.configuration.intensity = 2.2;
  aoPass.configuration.color = new THREE.Color(0x1a1410);
  aoPass.configuration.gammaCorrection = false; // tone mapping/encoding happens in the last pass
  composer.addPass(aoPass);

  const bloom = new BloomEffect({
    mipmapBlur: true,
    luminanceThreshold: 1.0,
    luminanceSmoothing: 0.25,
    intensity: 0.55,
    radius: 0.72,
  });
  const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.52 });
  const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
  noise.blendMode.opacity.value = 0.055;
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const smaa = new SMAAEffect({ preset: SMAAPreset.MEDIUM });

  let effectPass = null;
  let smaaPass = null;

  function rebuildPasses(preset) {
    if (effectPass) {
      composer.removePass(effectPass);
      effectPass.dispose?.();
      effectPass = null;
    }
    if (smaaPass) {
      composer.removePass(smaaPass);
      smaaPass.dispose?.();
      smaaPass = null;
    }
    const fx = [];
    if (preset.bloom) fx.push(bloom);
    fx.push(vignette, tone, noise);
    effectPass = new EffectPass(camera, ...fx);
    composer.addPass(effectPass);
    if (preset.smaa) {
      smaaPass = new EffectPass(camera, smaa);
      composer.addPass(smaaPass);
    }
  }

  const post = {
    enabled: true,
    composer,
    aoPass,
    effects: { bloom, vignette, noise, tone, smaa },

    setQuality(level) {
      const preset = app.quality.level === level ? app.quality : null;
      const p = preset || { post: level !== 'low', ao: level !== 'low', bloom: level !== 'low', smaa: level !== 'low', aoHalfRes: level === 'medium' };
      post.enabled = !!p.post;
      if (post.enabled) {
        renderer.toneMapping = THREE.NoToneMapping; // done by ToneMappingEffect
        aoPass.enabled = !!p.ao;
        aoPass.configuration.halfRes = !!p.aoHalfRes;
        aoPass.setQualityMode(level === 'high' ? 'Medium' : 'Low');
        rebuildPasses(p);
      } else {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
      }
      post.setSize(app.size.width, app.size.height);
    },

    setSize(w, h) {
      composer.setSize(w, h);
    },

    render(dt) {
      composer.render(dt);
    },

    setAO(cfg = {}) {
      const c = aoPass.configuration;
      if (cfg.radius != null) c.aoRadius = cfg.radius;
      if (cfg.intensity != null) c.intensity = cfg.intensity;
      if (cfg.distanceFalloff != null) c.distanceFalloff = cfg.distanceFalloff;
      if (cfg.color != null) c.color = new THREE.Color(cfg.color);
      if (cfg.enabled != null) aoPass.enabled = cfg.enabled && !!app.quality.ao;
    },

    setBloom(cfg = {}) {
      if (cfg.intensity != null) bloom.intensity = cfg.intensity;
      if (cfg.threshold != null) bloom.luminanceMaterial.threshold = cfg.threshold;
      if (cfg.smoothing != null) bloom.luminanceMaterial.smoothing = cfg.smoothing;
      if (cfg.radius != null && bloom.mipmapBlurPass) bloom.mipmapBlurPass.radius = cfg.radius;
    },

    setVignette(cfg = {}) {
      if (cfg.offset != null) vignette.offset = cfg.offset;
      if (cfg.darkness != null) vignette.darkness = cfg.darkness;
    },

    setGrain(opacity) {
      noise.blendMode.opacity.value = opacity;
    },

    setExposure(v) {
      renderer.toneMappingExposure = v;
    },

    dispose() {
      composer.dispose();
    },
  };

  post.setQuality(app.quality.level);
  return post;
}
