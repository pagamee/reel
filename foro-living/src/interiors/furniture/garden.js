// Roof-garden family: planterPot, pergola, puttingHole.
// Builder contract: see ../furniture.js.
import * as THREE from 'three';
import { box, declareLight, lathe, parts, pottedPlant, rod, sheet, slab, wrinkle } from './kit.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function planterPot(g, p) {
  const { w, d, mood, quality: q } = p;
  const P = parts(mood);
  const s = Math.min(w, d);
  const olive = p.variant === 'olive';
  // a large terracotta pot with a small tree (olive: silvery foliage) or a shrub
  P.addObject(pottedPlant({ h: olive ? clamp(s * 2.9, 1.9, 2.7) : clamp(s * 1.8, 0.9, 1.5), w: s, variant: olive ? 'tree' : 'bush', seed: p.seed, mood, quality: q, potStyle: 'taper', potMaterial: 'terracotta', foliage: olive ? 'foliageLight' : 'foliageDark' }));
  P.into(g);
}

function pergola(g, p) {
  const { w, d, mood, quality: q } = p;
  const H = clamp(p.h, 2.4, 3.2);
  const P = parts(mood);
  const post = 0.09, beam = 0.14;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add('blackMetal', box(post, H - beam, post), [sx * (w / 2 - post / 2), (H - beam) / 2, sz * (d / 2 - post / 2)]);
  for (const sz of [-1, 1]) P.add('blackMetal', box(w, beam, post), [0, H - beam / 2, sz * (d / 2 - post / 2)]);
  for (const sx of [-1, 1]) P.add('blackMetal', box(post, beam, d - 2 * post), [sx * (w / 2 - post / 2), H - beam / 2, 0]);
  if (p.variant === 'fabric') {
    // sail cloth sagging between three cross beams, under a few timber louvres
    const n = 3;
    for (let i = 1; i < n; i++) P.add('blackMetal', box(0.05, beam * 0.7, d - 2 * post), [-w / 2 + (w * i) / n, H - beam * 0.35, 0]);
    const wr = wrinkle(p.seed, 2);
    const bay = w / n;
    const sag = (x, z) => H - beam - 0.03 - 0.16 * Math.sin((((x + w / 2) % bay) / bay) * Math.PI) + 0.012 * wr(x, z);
    P.add('linen', sheet(w - 2 * post, d - 2 * post - 0.06, { y: sag, quality: q }), null, null, { matOpts: { color: 0xeee6d6, side: THREE.DoubleSide, key: 'parasolCanvas' } });
  } else {
    const n = Math.max(6, Math.round(w / 0.16));
    for (let i = 0; i < n; i++) P.add('oakVeneer', slab(0.03, 0.1, d - 2 * post - 0.01, { r: 0.004, grain: 'z', quality: q }), [-w / 2 + post + ((w - 2 * post) * (i + 0.5)) / n, H - beam / 2, 0]);
  }
  // warm line of light under the long beams
  for (const sz of [-1, 1]) {
    P.add('led', box(w - 2 * post - 0.2, 0.005, 0.008), [0, H - beam - 0.003, sz * (d / 2 - post / 2)]);
    declareLight(g, { position: [0, H - beam - 0.15, sz * (d / 2 - post - 0.2)], intensity: 0.6, distance: 5, name: 'pergola' });
  }
  P.into(g);
}

function puttingHole(g, p) {
  const { mood } = p;
  const P = parts(mood);
  const R = 0.054;
  P.add('lacquerDark', lathe([[0, 0.0015], [R, 0.0015], [R, 0.003], [0, 0.003]], { segments: 18, creases: [1, 2] }), null, null, { cast: false, matOpts: { color: 0x050505, roughness: 0.95, key: 'holeBlack' } });
  P.add('lacquerWhite', lathe([[R, 0.001], [R + 0.007, 0.001], [R + 0.007, 0.0045], [R, 0.0045]], { segments: 18 }), null, null, { cast: false });
  if (p.variant === 'flag' || !p.variant) {
    const top = 1.95;
    P.add('lacquerWhite', rod([0, 0.003, 0], [0, top, 0], 0.006, 0.005, { radial: 8 }));
    P.add('linen', box(0.3, 0.2, 0.003), [0.156, top - 0.11, 0], null, { matOpts: { color: 0xb5492f, side: THREE.DoubleSide, key: 'flagRed' } });
  }
  P.into(g);
}

export const BUILDERS = { planterPot, pergola, puttingHole };
