import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import { hash2D } from './trackMath';

// A shallow drifting layer at the foot of the cliff and intermittent vents
// over the rim. Batch the camera-facing quads in one transparent draw.
export function buildLunarMist(ctx: TrackBuilder) {
  const pos: number[] = [], uv: number[] = [], sizes: number[] = [], indices: number[] = [];
  for (let i = 0; i < ctx.slices.length - 1; i += 3) {
    const s = ctx.slices[i];
    if (s.feature === 'cave' || s.feature === 'bridge_deck') continue;
    for (const side of [-1, 1]) {
      const seed = hash2D(i, side * 92);
      const vent = seed > .935;
      const half = s.canyonWidth * .5;
      const p = s.center.clone().addScaledVector(s.right, side * (half + (vent ? 9 : -2)));
      const base = s.center.y + side * half * Math.tan(s.bankingRad);
      const top = side < 0 ? s.wallTopL : s.wallTopR;
      if (top == null || top < base + 4) continue;
      p.y = vent ? top - 1 : base + .4;
      const first = pos.length / 3;
      for (let j = 0; j < 4; j++) {
        pos.push(p.x, p.y, p.z);
        uv.push(j % 2, Math.floor(j/2));
        sizes.push(vent ? 9 : 32, vent ? 23 : 4 + seed*6, seed);
      }
      indices.push(first, first+1, first+2, first+2, first+1, first+3);
    }
  }
  if (!indices.length) return;
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('dimensions', new THREE.Float32BufferAttribute(sizes, 3));
  geo.setIndex(indices);
  const mat = ctx.trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 dimensions;
      varying vec4 mist;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position,1.);
        float vent = step(15.,dimensions.y);
        float fade = smoothstep(5.,29.,-mv.z)*(1.-smoothstep(145.,360.,-mv.z));
        mist = vec4(uv,dimensions.z,fade);
        mv.xy += (uv-vec2(.5,.4-.35*vent))*dimensions.xy;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec4 mist;
      float hash(vec2 p) {
        vec3 q = fract(p.xyx*vec3(.1031,.11369,.13787));
        q += dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float noiseAt(vec2 p) {
        vec2 i = floor(p), f = smoothstep(0.,1.,fract(p));
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        float vent = step(.935,mist.z);
        vec2 p = mist.xy;
        vec2 q = p*vec2(5.,3.+vent*5.) + mist.z*52. - uTime*vec2(.12,.06+vent*.52);
        float dust = .52*noiseAt(q)+.32*noiseAt(q*2.1)+.16*noiseAt(q*5.);
        float dx = abs(p.x-.5 + vent*.14*sin(q.y*.86));
        float mask = 1.-smoothstep(.0,.5,dx*(1.+vent*(2.-1.85*p.y)));
        mask *= smoothstep(.0,.16,p.y)*(1.-smoothstep(.21,.98,p.y));
        gl_FragColor = vec4(.46,.79,.85, mask*mist.w*dust*(.37+.51*vent));
      }`,
  }));
  ctx.animatedShaderMaterials.push(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 4;
  ctx.group.add(mesh);
}
