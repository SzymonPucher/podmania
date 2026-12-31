import * as THREE from 'three';
import type { TrackBuilder } from '../../TrackBuilder';
import { getThermalStreamCenter, THERMAL_STREAM_HALF_WIDTH } from '../surfaceLanes';
import { hash2D } from '../trackMath';

// Extend the transparent margin past the lane so the bank can meander.
export const springHalfWidth = THERMAL_STREAM_HALF_WIDTH + .85;

const noise = `
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.103,.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float field(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float turbulence(vec2 p) {
    mat2 turn = mat2(1.63,1.28,-1.28,1.63);
    return .57*field(p) + .29*field(turn*p) + .14*field(turn*turn*p);
  }
`;

const surface = `
  #include <fog_pars_fragment>
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vCol;
  ${noise}
`;

// Keep the deposited minerals fixed to the banks while two currents travel
// downstream at different speeds. Only the foam crosses the waterline.
export const thermalWater = `${surface}
  void main() {
    vec2 p = vec2((vUv.x-.5)*${2 * springHalfWidth}, vUv.y);
    float edge = abs(vUv.x*2.-1.);
    float bank = turbulence(p*vec2(2.,.84));
    float shore = edge * 1.15 + .35*(bank-.5) + .08*(field(p*8.)-.5);
    vec2 flow = p * vec2(1.5,.51) - vec2(0., uTime*2.7);
    flow.x += .8*field(flow*.46) + .29*sin(p.y*.94-uTime*2.);
    float water = turbulence(flow);
    float ripple = turbulence(p*vec2(2.8,4.2) + vec2(water*2.,-uTime*4.8));
    float glint = smoothstep(.69,.86,ripple) * smoothstep(.1,.45,water);
    float lace = 1.-smoothstep(.0,.049,abs(water+.23*ripple-.64));
    vec3 col = mix(vec3(.012,.19,.25), vec3(.03,.81,.76),
                   smoothstep(.14,.94,.73*water+.48*shore+.27*ripple));
    col += vec3(.09,.24,.21)*lace*(.2+.8*ripple);
    col += vec3(.96,.94,.72)*glint;
    float foam = smoothstep(.69,.92,shore+.28*(ripple-.5));
    col = mix(col, vec3(.78,1.,.96), foam*(.45+.53*water));
    float rockSalt = field(p*16.)*.45;
    col = mix(col, vec3(.78,.60,.44)*(.26+bank+rockSalt), smoothstep(.9,.98,shore));
    gl_FragColor = vec4(col, vCol.a*(.88+.12*foam)*(1.-smoothstep(.93,1.09,shore))*(1.-smoothstep(.94,1.,edge)));
    #include <fog_fragment>
  }
`;

// The cracks between basalt plates thin out as the surface cools.
export const thermalCrust = `${surface}
  void main() {
    vec2 p = vUv*3.1;
    float warped = turbulence(p*2.4);
    p += .48*vec2(warped, turbulence(p*2.1+37.));
    vec2 cell = floor(p), f = fract(p);
    float first = 8., second = 8.;
    for (int x=-1; x<=1; ++x) for (int y=-1; y<=1; ++y) {
      vec2 k = vec2(float(x),float(y));
      vec2 delta = k+.14+.72*vec2(hash(cell+k),hash(cell+k+12.))-f;
      float d = dot(delta,delta);
      second = min(second,max(first,d));
      first = min(first,d);
    }
    float gap = sqrt(second)-sqrt(first);
    float heat = smoothstep(.27,.75,turbulence(p*.48)+.09*sin(uTime*1.6+p.x+p.y));
    float rock = turbulence(p*7.);
    float core = 1.-smoothstep(.0,.012+.057*heat+.02*rock,gap);
    float glow = exp(-gap*9.);
    vec3 col = vec3(.22,.19,.21)*(.18+.51*warped+.62*rock);
    col += vec3(.98,.14,.012)*heat*(glow*.84 + core);
    col += vec3(1.,.72,.23)*core*heat*heat;
    gl_FragColor = vec4(col, vCol.a*(.48+.5*glow));
    #include <fog_fragment>
  }
`;

/** One batch of soft billboards at the hot/cold interface. */
export function addSteam(ctx: TrackBuilder, start: number, end: number) {
  const pos: number[] = [], uv: number[] = [], seeds: number[] = [], indices: number[] = [];
  for (let i = start + 3; i < end - 3; i++) {
    const s = ctx.slices[i];
    for (const side of [-1, 1]) {
      if (hash2D(i, side) < .57) continue;
      const d = getThermalStreamCenter(s.distance, s.canyonWidth * .5)
        + side * (THERMAL_STREAM_HALF_WIDTH + hash2D(i, side + 5) * 1.4);
      const root = s.center.clone().addScaledVector(s.right, d);
      root.y = ctx.sampleGroundY(root.x, root.y + 20, root.z) ?? root.y;
      const first = seeds.length;
      for (let j = 0; j < 4; j++) {
        pos.push(root.x, root.y, root.z);
        uv.push(j % 2, Math.floor(j/2));
        seeds.push(hash2D(i, side + 8));
      }
      indices.push(first, first+1, first+2, first+2, first+1, first+3);
    }
  }
  if (!indices.length) return;
  const geo = ctx.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setIndex(indices);
  const mat = ctx.trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsLib.fog, uTime: { value: 0 } },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute float seed;
      uniform float uTime;
      varying vec3 v;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        float t = uTime*.94 + seed*35.;
        mvPosition.xy += (uv-vec2(.5,.08)) * (3.+seed*4.);
        mvPosition.x += sin(t)*uv.y*.76;
        v = vec3(uv,t);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 v;
      ${noise}
      void main() {
        float cloud = turbulence(v.xy*4.-vec2(.34,1.)*v.z);
        float mask = 1.-smoothstep(.08,.51,length(v.xy-vec2(.5,.42)));
        float alpha = mask*smoothstep(.22,.86,cloud)*(1.-v.y)*.55;
        gl_FragColor = vec4(mix(vec3(1.,.64,.42),vec3(.76,.97,1.),v.y*1.2),alpha);
        #include <fog_fragment>
      }
    `,
  }));
  ctx.animatedShaderMaterials.push(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'thermal-steam';
  mesh.renderOrder = 3;
  ctx.group.add(mesh);
}
