import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlayerPodModel, PlayerPodPart } from '../../pod/PlayerPodModel';
import type { GhostPose } from './GhostTape';

/**
 * A pod as a holo-projection: a see-through blue shell with bright edges, scan lines, a refresh
 * band rolling through it, grain, flicker and the odd tracking glitch. The pod's bodywork is
 * reduced to one mesh per engine and one for the cockpit, drawn after a depth-only pass so that the
 * surfaces behind the nearest one do not add up to a white blur.
 */
const ENGINE_X = 1.62;
const COCKPIT_Y = 0.85;
const COCKPIT_Z = 5.325;
const COCKPIT_SCALE = 0.72;
/** Nozzle exit behind the engine's origin, and the plume's radius there. */
const PLUME_Z = 0.05;
const PLUME_PROFILE = [[0.3, 0], [0.33, 0.25], [0.24, 1.1], [0.12, 1.9], [0.01, 2.5]];

/** Over this range (m) the hologram trades its fine detail for a shape that stands out. */
const FAR_FROM_M = 25;
const FAR_TO_M = 110;

const VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;
  attribute float aPlume;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vHeight;
  varying float vPlume;
  varying float vAxial;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    // Height above the pod's own origin: scan lines stay level with the projection, not the bodywork
    vHeight = wp.y - uOrigin.y;
    // Tracking error: a slab of the image slips sideways for a moment
    float slab = step(0.55, sin(vHeight * 7.0 + uTime * 31.0)) * uGlitch;
    wp.xyz += uSide * slab * 0.22;
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vPlume = aPlume;
    vAxial = uv.y;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;
  uniform float uOpacity;
  uniform float uFar;
  uniform vec3 uColor;
  uniform vec3 uRim;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying float vHeight;
  varying float vPlume;
  varying float vAxial;
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }
  void main() {
    vec3 view = normalize(cameraPosition - vWorldPos);
    vec3 n = normalize(vNormalW);
    float facing = clamp(abs(dot(n, view)), 0.0, 1.0);

    // Scan lines, faded out where they would be thinner than a pixel
    float rows = vHeight * 15.0 - uTime * 1.3;
    float blur = clamp(fwidth(rows) * 1.6, 0.0, 1.0);
    float scan = mix(smoothstep(0.12, 0.42, abs(fract(rows) - 0.5) * 2.0), 0.72, blur);
    // Refresh band rolling up through the projection
    float band = exp(-pow((fract(vHeight * 0.22 - uTime * 0.42) - 0.5) * 9.0, 2.0));
    float grain = 0.86 + 0.28 * hash(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 24.0));
    float flicker = 0.93 + 0.05 * sin(uTime * 47.0) + 0.04 * sin(uTime * 19.3) - 0.3 * uGlitch * step(0.5, fract(uTime * 17.0));

    vec3 col;
    float light;
    float cover;
    if (vPlume > 0.5) {
      float tip = pow(max(0.0, 1.0 - vAxial), 1.3);
      col = mix(uColor, uRim, facing * tip);
      light = tip * (0.35 + 0.65 * facing) * (0.8 + 0.2 * sin(vAxial * 26.0 - uTime * 40.0)) * 0.95;
      cover = tip * 0.35;
    } else {
      float rim = pow(1.0 - facing, 2.2);
      // A soft light from above keeps the panel shapes readable
      float shade = 0.5 + 0.5 * n.y;
      col = mix(uColor, uRim, clamp(rim * 0.8 + band * 0.25, 0.0, 1.0));
      light = 0.2 + 0.34 * shade + rim * 0.75 + band * 0.25;
      cover = 0.5 + rim * 0.2;
      // Far away the fine structure is gone: a solid, brighter shape stays readable
      light = mix(light, 0.75 + 0.35 * shade, uFar * 0.8);
      cover = mix(cover, 0.95, uFar);
    }
    light *= scan * grain * flicker * uOpacity;
    // Premultiplied: covers part of the background, so the blue survives over bright sand and snow
    gl_FragColor = vec4(col * light, cover * uOpacity * mix(0.7, 1.0, scan));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Soft light around the projection, never smaller on screen than a few percent of its height. */
const HALO_VERTEX = /* glsl */ `
  uniform vec3 uOrigin;
  uniform float uFar;
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vec4 center = viewMatrix * vec4(uOrigin + vec3(0.0, 0.6, 0.0), 1.0);
    float size = max(5.0, -center.z * 0.035);
    gl_Position = projectionMatrix * (center + vec4(position.xy * size * vec2(1.35, 1.0), 0.0, 0.0));
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFar;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    float glow = pow(max(0.0, 1.0 - r), 2.0);
    float pulse = 0.92 + 0.08 * sin(uTime * 5.0);
    float a = glow * pulse * uOpacity * mix(0.07, 0.75, uFar);
    gl_FragColor = vec4(uColor * a * 1.3, a * 0.7);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

type Uniforms = Record<
  'uTime' | 'uGlitch' | 'uOpacity' | 'uFar' | 'uColor' | 'uRim' | 'uOrigin' | 'uSide',
  THREE.IUniform
>;

/** Bakes everything under `source` into one mesh geometry with only positions, normals and uv.y. */
function bake(source: THREE.Object3D): THREE.BufferGeometry {
  source.updateMatrixWorld(true);
  const baked: THREE.BufferGeometry[] = [];
  const normalMatrix = new THREE.Matrix3();
  const p = new THREE.Vector3();
  source.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const src = obj.geometry as THREE.BufferGeometry;
    const pos = src.getAttribute('position');
    const nor = src.getAttribute('normal');
    const n = pos.count;
    const positions = new Float32Array(n * 3);
    const normals = new Float32Array(n * 3);
    normalMatrix.getNormalMatrix(obj.matrixWorld);
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld).toArray(positions, i * 3);
      p.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize().toArray(normals, i * 3);
    }
    const index = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
    if (obj.matrixWorld.determinant() < 0) {
      for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('aPlume', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(index);
    baked.push(g);
  });
  const merged = mergeGeometries(baked, false);
  for (const g of baked) g.dispose();
  if (!merged) throw new Error('Hologram bodywork could not be merged');
  return merged;
}

/** Unit-length exhaust cone along +Z, uv.y running from the nozzle to the tip. */
function plumeGeometry(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    PLUME_PROFILE.map(([r, z]) => new THREE.Vector2(r, z)),
    18
  ).rotateX(Math.PI / 2);
  g.setAttribute('aPlume', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(1), 1));
  return g;
}

export class HoloPodModel {
  public readonly root = new THREE.Group();
  private readonly engines: THREE.Group[] = [];
  private readonly plumes: THREE.Mesh[] = [];
  private readonly cockpit = new THREE.Group();
  private readonly uniforms: Uniforms = {
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uOpacity: { value: 1 },
    uFar: { value: 0 },
    uColor: { value: new THREE.Color(0x0a74ff) },
    uRim: { value: new THREE.Color(0x7fdcff) },
    uOrigin: { value: this.root.position },
    uSide: { value: new THREE.Vector3(1, 0, 0) },
  };
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly glow: THREE.ShaderMaterial;
  private readonly depth: THREE.ShaderMaterial;
  private readonly halo: THREE.ShaderMaterial;

  constructor(pod: PlayerPodModel) {
    this.root.name = 'gold-ghost';
    const vertexShader = `uniform vec3 uOrigin;\nuniform vec3 uSide;\n${VERTEX}`;
    this.glow = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.depth = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      transparent: true,
      colorWrite: false,
    });

    this.halo = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const haloPlane = new THREE.PlaneGeometry(2, 2);
    this.geometries.push(haloPlane);
    const halo = new THREE.Mesh(haloPlane, this.halo);
    // The shader turns and sizes it, so its own bounds mean nothing
    halo.frustumCulled = false;
    halo.renderOrder = 4;
    this.root.add(halo);

    const part = (name: PlayerPodPart, mirrored: boolean, into: THREE.Object3D): THREE.Object3D => {
      const node = pod.instantiate(name, mirrored, false);
      into.add(node);
      return node;
    };
    const plume = plumeGeometry();
    this.geometries.push(plume);
    for (const side of [-1, 1]) {
      const mirrored = side < 0;
      const parts = new THREE.Group();
      part('engine_body', mirrored, parts);
      part('belly_tank', mirrored, parts).position.set(0, -0.52, -2.05);
      part('fan', mirrored, parts).position.set(0, 0, -3.13);
      const outer = side * THREE.MathUtils.degToRad(123);
      [0, outer, -outer].forEach((turn, i) => {
        const angle = Math.PI / 2 + turn;
        const blade = part(`flap_${i}` as PlayerPodPart, mirrored, parts);
        blade.position.set(Math.cos(angle) * 0.49, Math.sin(angle) * 0.49, -3.1);
        blade.rotation.z = turn;
      });
      const engine = new THREE.Group();
      engine.position.x = side * ENGINE_X;
      this.addShell(engine, bake(parts));
      const flame = new THREE.Mesh(plume, this.glow);
      flame.position.z = PLUME_Z;
      flame.renderOrder = 7;
      engine.add(flame);
      this.engines.push(engine);
      this.plumes.push(flame);
      this.root.add(engine);
    }

    const parts = new THREE.Group();
    part('cockpit_body', false, parts);
    part('rattle', false, parts).position.set(0, 0.05, 1.36);
    for (const side of [-1, 1]) {
      part('cheek', side < 0, parts).position.set(side * 0.44, 0.06, 0.02);
      part('arm', side < 0, parts).position.set(side * 0.34, 0.06, -0.82);
    }
    this.cockpit.position.set(0, COCKPIT_Y, COCKPIT_Z);
    this.cockpit.scale.setScalar(COCKPIT_SCALE);
    this.addShell(this.cockpit, bake(parts));
    this.root.add(this.cockpit);
    this.addLinks();
  }

  private addShell(group: THREE.Group, geometry: THREE.BufferGeometry): void {
    this.geometries.push(geometry);
    const depth = new THREE.Mesh(geometry, this.depth);
    const glow = new THREE.Mesh(geometry, this.glow);
    depth.renderOrder = 5;
    glow.renderOrder = 6;
    group.add(depth, glow);
  }

  /** Energy binder between the engines and the two tow cables. */
  private addLinks(): void {
    const line = (from: THREE.Vector3, sag: number, to: THREE.Vector3, radius: number): THREE.Mesh => {
      const mid = from.clone().add(to).multiplyScalar(0.5);
      mid.y += sag;
      return new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 14, radius, 6)
      );
    };
    const links = new THREE.Group();
    links.add(line(new THREE.Vector3(-1.1, 0, -2.25), 0, new THREE.Vector3(1.1, 0, -2.25), 0.05));
    for (const s of [-1, 1]) {
      links.add(
        line(new THREE.Vector3(s * 1.48, 0.59, -0.82), -0.35, new THREE.Vector3(s * 0.29, 0.89, 4.55), 0.035)
      );
    }
    const baked = bake(links);
    links.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.geometries.push(baked);
    const mesh = new THREE.Mesh(baked, this.glow);
    mesh.renderOrder = 6;
    this.root.add(mesh);
  }

  /**
   * `opacity` 0..1; `cameraDist` in metres; `elapsed` is wall time, so the projection shimmers even
   * when it stands still.
   */
  public update(pose: GhostPose, opacity: number, cameraDist: number, elapsed: number): void {
    this.root.visible = opacity > 0.004;
    if (!this.root.visible) return;
    this.root.position.copy(pose.pos);
    this.root.rotation.copy(pose.rot);
    const u = this.uniforms;
    // Wrapped so the shader's noise keeps its precision in long sessions
    u.uTime.value = elapsed % 600;
    u.uOpacity.value = opacity;
    u.uFar.value = THREE.MathUtils.smoothstep(cameraDist, FAR_FROM_M, FAR_TO_M);
    (u.uSide.value as THREE.Vector3).set(Math.cos(pose.rot.y), 0, -Math.sin(pose.rot.y));
    // A short tracking glitch every few seconds
    const beat = Math.sin(elapsed * 1.9) + Math.sin(elapsed * 3.1 + 1.3);
    u.uGlitch.value = THREE.MathUtils.smoothstep(beat, 1.72, 1.95);

    const sway = Math.sin(elapsed * 1.45) * 0.05;
    this.cockpit.position.set(sway - pose.rot.z * 0.35, COCKPIT_Y + Math.sin(elapsed * 2.15) * 0.04, COCKPIT_Z);
    this.cockpit.rotation.z = -pose.rot.z * 0.25;
    this.engines.forEach((engine, i) => {
      const power = Math.max(0, i === 0 ? pose.left : pose.right);
      engine.position.y = Math.sin(elapsed * 2.3 + i * 2.6) * 0.03;
      const flame = this.plumes[i];
      flame.visible = power > 0.02;
      const wide = 0.75 + 0.3 * Math.min(1, power);
      flame.scale.set(wide, wide, 0.35 + 0.95 * power + 0.06 * Math.sin(elapsed * 61 + i));
    });
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    this.glow.dispose();
    this.depth.dispose();
    this.halo.dispose();
  }
}
