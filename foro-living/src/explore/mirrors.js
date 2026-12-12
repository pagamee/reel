// Real reflections for the mirror of the room being visited.
// The furniture builder merges every mirror of a room into one mesh named 'mirror'; here the largest
// flat face of that mesh that looks into the room gets one planar reflector laid over it (rounded
// corners included). One reflector at a time, rendered once per frame from the visitor's camera,
// only during the visit and never at low quality: the metallic mirror underneath stays as fallback.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const UP = new THREE.Vector3(0, 1, 0);

// The stock shader "overlays" a mid grey, which is only neutral on display-referred colours; the
// scene is rendered linear / HDR here, so the reflection is simply multiplied by the glass tint.
const MIRROR_SHADER = {
  name: 'MirrorShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: Reflector.ReflectorShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec4 base = texture2DProj( tDiffuse, vUv );
      gl_FragColor = vec4( base.rgb * color, 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createMirrors({ app }) {
  let current = null; // { source, reflector, key }
  let frame = 0, drawn = -1;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();

  function drop() {
    if (!current) return;
    current.reflector.removeFromParent();
    current.reflector.geometry.dispose();
    current.reflector.dispose();
    current = null;
  }

  /** The merged mirror mesh of a room (first-person layer). */
  function sourceOf(roomGroup) {
    const full = roomGroup.children.find((o) => o.name === 'furniture-full');
    return full ? full.children.find((o) => o.isMesh && o.name === 'mirror') || null : null;
  }

  /** Largest flat face of the mesh that looks towards `towards` (mesh-local point). */
  function faceOf(mesh, towards) {
    const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index;
    if (!pos) return null;
    const tris = (idx ? idx.count : pos.count) / 3;
    if (tris > 20000) return null;
    const faces = new Map();
    for (let t = 0; t < tris; t++) {
      const i = t * 3;
      a.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
      b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
      c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
      n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
      const area = n.length() / 2;
      if (area < 1e-7) continue;
      n.normalize();
      const d = n.dot(a);
      const key = `${Math.round(n.x * 40)},${Math.round(n.y * 40)},${Math.round(n.z * 40)},${Math.round(d * 250)}`;
      let f = faces.get(key);
      if (!f) faces.set(key, (f = { n: n.clone(), d, area: 0, pts: [] }));
      f.area += area;
      f.pts.push(a.clone(), b.clone(), c.clone());
    }
    let best = null;
    for (const f of faces.values()) {
      if (f.area < 0.1 || Math.abs(f.n.y) > 0.5) continue;
      if (f.n.dot(ab.subVectors(towards, f.pts[0])) <= 0) continue; // the back of the glass
      if (!best || f.area > best.area) best = f;
    }
    return best;
  }

  function build(source, towards) {
    const f = faceOf(source, towards);
    if (!f) return null;
    // in-plane frame: u horizontal, v up the glass
    const u = new THREE.Vector3().crossVectors(UP, f.n).normalize();
    const v = new THREE.Vector3().crossVectors(f.n, u).normalize();
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of f.pts) {
      const pu = p.dot(u), pv = p.dot(v);
      u0 = Math.min(u0, pu);
      u1 = Math.max(u1, pu);
      v0 = Math.min(v0, pv);
      v1 = Math.max(v1, pv);
    }
    const w = u1 - u0, h = v1 - v0;
    if (w < 0.2 || h < 0.2) return null;
    // corner radius from the gap between the bounding corner and the nearest vertex
    let gap = Infinity;
    for (const p of f.pts) gap = Math.min(gap, Math.hypot(p.dot(u) - u0, p.dot(v) - v0));
    const r = Math.min(gap / 0.4142, Math.min(w, h) / 2);
    const e = 0.0015; // a hair inside the glass edge
    const hw = w / 2 - e, hh = h / 2 - e, rr = Math.max(0, Math.min(r - e, hw, hh));
    const shape = new THREE.Shape();
    if (rr < 0.004) {
      shape.moveTo(-hw, -hh).lineTo(hw, -hh).lineTo(hw, hh).lineTo(-hw, hh).closePath();
    } else {
      shape.moveTo(-hw + rr, -hh);
      shape.lineTo(hw - rr, -hh).absarc(hw - rr, -hh + rr, rr, -Math.PI / 2, 0);
      shape.lineTo(hw, hh - rr).absarc(hw - rr, hh - rr, rr, 0, Math.PI / 2);
      shape.lineTo(-hw + rr, hh).absarc(-hw + rr, hh - rr, rr, Math.PI / 2, Math.PI);
      shape.lineTo(-hw, -hh + rr).absarc(-hw + rr, -hh + rr, rr, Math.PI, Math.PI * 1.5);
    }
    const size = app.renderer.getDrawingBufferSize(new THREE.Vector2());
    const k = Math.min(0.8, 1500 / Math.max(size.x, size.y));
    const reflector = new Reflector(new THREE.ShapeGeometry(shape, 14), {
      textureWidth: Math.max(256, Math.round(size.x * k)),
      textureHeight: Math.max(256, Math.round(size.y * k)),
      clipBias: 0.003,
      color: new THREE.Color(0.9, 0.925, 0.92), // a mirror gives back a little less than it gets, slightly cool
      multisample: 4,
      shader: MIRROR_SHADER,
    });
    reflector.name = 'mirror-reflection';
    reflector.material.polygonOffset = true;
    reflector.material.polygonOffsetFactor = -1;
    reflector.material.polygonOffsetUnits = -2;
    const at = new THREE.Vector3().addScaledVector(u, (u0 + u1) / 2).addScaledVector(v, (v0 + v1) / 2).addScaledVector(f.n, f.d + 0.002);
    reflector.matrix.makeBasis(u, v, f.n).setPosition(at);
    reflector.matrix.decompose(reflector.position, reflector.quaternion, reflector.scale);
    // once per frame, only for the visitor's own camera (not probes, not override passes)
    const inner = reflector.onBeforeRender;
    reflector.onBeforeRender = function (renderer, scene, camera) {
      if (camera !== app.camera || scene.overrideMaterial || drawn === frame) return;
      drawn = frame;
      inner.call(this, renderer, scene, camera);
    };
    return reflector;
  }

  return {
    get active() {
      return !!current;
    },
    /** Call every frame: view = { space, roomId } while visiting, null otherwise. */
    update(view) {
      frame++;
      const room = view && view.space && view.space.rooms ? view.space.rooms.get(view.roomId) : null;
      if (!room) {
        drop();
        return;
      }
      const source = sourceOf(room.group);
      if (current && (current.source !== source || !source)) drop();
      if (!source || current) return;
      const towards = source.worldToLocal(room.group.localToWorld(new THREE.Vector3(room.center.x, 1.4, room.center.z)));
      const reflector = build(source, towards);
      // a room without a usable mirror face is remembered through a dummy entry (no rebuild per frame)
      if (!reflector) {
        current = { source, reflector: { removeFromParent() {}, geometry: { dispose() {} }, dispose() {} } };
        return;
      }
      source.parent.add(reflector);
      reflector.position.applyMatrix4(source.matrix);
      reflector.quaternion.premultiply(source.quaternion);
      current = { source, reflector };
    },
    dispose: drop,
  };
}
