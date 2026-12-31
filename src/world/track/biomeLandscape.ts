import { buildLunarMist } from './lunarMist';
import * as THREE from 'three';
import type { TrackBuilder } from '../TrackBuilder';
import type { Formation } from './dustveil/kit';
import { fallbackRock } from './dustveil/landscape';
import { DustveilQuality } from './dustveil/quality';
import { buildSkywayDeck } from './elements/skywayDeck';
import { strata } from './sculptWalls';
import { fbm2D, hash2D } from './trackMath';

type Kind = Formation | 'prism' | 'basalt' | 'hoodoos' | 'moon';
interface Batch {
  mesh: THREE.InstancedMesh;
  models: THREE.BufferGeometry[];
  small: boolean;
}

// Horizontal sections of a mineral growth, with a bevel below its broken crown.
function formation(kind: Kind, ctx: TrackBuilder): THREE.BufferGeometry[] {
  const profiles = {
    prism: [[.74, 0], [1, .2], [.91, .76], [.85, .79], [.02, 1]],
    basalt: [[1, 0], [.98, .39], [.91, .4], [.96, .41], [.89, .93], [.76, .99], [.57, 1]],
    hoodoos: [[1, 0], [.88, .18], [.54, .31], [.39, .55], [.47, .61], [.32, .78],
      [.38, .82], [.78, .85], [.83, .91], [.68, .99], [.46, 1]],
    moon: [[.1, 0], [.79, .19], [.97, .44], [.91, .6], [.64, .88], [.17, 1]],
  };
  if (!(kind in profiles)) {
    const models = ctx.rockKit?.models.get(kind as Formation);
    if (models) return models;
    return [ctx.trackGeo(fallbackRock(kind as Formation))];
  }
  const rings = profiles[kind as keyof typeof profiles].map(([r, h]) => new THREE.Vector2(r, h));
  rings.unshift(new THREE.Vector2(0, 0));
  rings.push(new THREE.Vector2(0, 1));
  const geo = ctx.trackGeo(new THREE.LatheGeometry(rings, kind === 'hoodoos' ? 16 : 6));
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm2D(x * 3 + y * 4, z * 3 + y);
    const r = 1 + n * (kind === 'hoodoos' || kind === 'moon' ? .32 : .11);
    p.setXYZ(i, x * r + .09 * y, y * (1 + x * .06), z * r);
    geo.attributes.uv.setXY(i, geo.attributes.uv.getX(i) * 2, y * 2);
  }
  geo.computeVertexNormals();
  return [geo];
}

export class BiomeLandscape {
  readonly quality = new DustveilQuality();
  private readonly batches: Batch[] = [];

  constructor(private readonly ctx: TrackBuilder) {
    const { biome, slices, rockKit } = ctx;
    if (biome === 'skyway') buildSkywayDeck(ctx);
    if (biome === 'starlight') buildLunarMist(ctx);
    const [shadow, stone, mineral] = strata[biome];
    const obj = new THREE.Object3D();
    const cache = new Map<Kind, { models: THREE.BufferGeometry[], mat: THREE.MeshStandardMaterial }>();
    const chunks = new Map<string, { kind: Kind, matrices: THREE.Matrix4[], colors: THREE.Color[] }>();
    const add = (kind: Kind, i: number, x: number, y: number, z: number, r: number, h: number,
                 depth: number, angle: number, color: number, tilt = 0) => {
      const key = kind + Math.floor(i / (kind === 'shale' ? 30 : 60));
      let chunk = chunks.get(key);
      if (!chunk) chunks.set(key, chunk = { kind, matrices: [], colors: [] });
      obj.position.set(x, y, z);
      obj.rotation.set(0, angle, tilt, 'YXZ');
      obj.scale.set(r, h, depth);
      obj.updateMatrix();
      chunk.matrices.push(obj.matrix.clone());
      chunk.colors.push(new THREE.Color(color));
    };

    for (let i = 0; i < slices.length - 1; i++) {
      const s = slices[i];
      for (const side of [-1, 1]) {
        const rand = (seed: number) => hash2D(i + side * 617, seed + 82);
        const half = s.canyonWidth / 2;
        const edge = s.center.clone().addScaledVector(s.right, half * side);
        const top = side < 0 ? s.wallTopL! : s.wallTopR!;
        const foot = s.center.y + half * side * Math.tan(s.bankingRad);
        const yaw = Math.atan2(-s.right.z, s.right.x);
        const deck = s.feature === 'bridge_deck';
        const rockyEdge = ctx.sculptedWalls || s.feature === 'normal' || s.feature === 'ion_conduit';
        if (rockyEdge && !deck && top > foot + 4) {
          // Low fragments are partially buried, with the largest pieces against the wall.
          for (let j = 0; j < 2 + 5 * rand(18); j++) {
            const spread = rand(11 + j) ** 2;
            const size = .08 + (1 - spread) * rand(21 + j) ** 2 * .98;
            const d = side * (half - spread * 3.2 - .38 - size * .35);
            const p = s.center.clone().addScaledVector(s.right, d).addScaledVector(s.tangent, rand(31 + j) * 4);
            const floor = ctx.sampleGroundY(p.x, foot - 3, p.z) ?? foot;
            if (Math.abs(floor - foot) > 3) continue;
            add('shale', i, p.x, floor - .51 * size, p.z, size, size * (.6 + rand(41 + j)),
              size * 1.3, rand(51 + j) * 6, j % 3 ? stone : shadow, .22);
          }
          if (biome === 'starlight') {
            for (let j = 0; j < 12; j++) {
              const d = side * half * rand(221+j);
              const p = s.center.clone().addScaledVector(s.right, d).addScaledVector(s.tangent, rand(245+j)*4);
              const y = ctx.sampleGroundY(p.x, foot, p.z);
              if (y == null || Math.abs(y-foot) > 5) continue;
              const r = .05 + .37 * rand(270+j)**3;
              add('shale', i, p.x, y - .12*r, p.z, r, r*.91, r*1.24, j, stone);
            }
          }
          // Grow small amber fans out of the rim, leaving clear windows to the sky.
          if (biome === 'desert_geode' && s.feature !== 'cave' && rand(3) < .13) {
            const root = edge.clone().addScaledVector(s.right, side * 4.5);
            for (let j = -3; j <= 3; j++) {
              const radius = 1.2 + rand(9 + j) * 1.8;
              const h = (19 - Math.abs(j) * 3) * (.64 + rand(30 + j));
              add('prism', i, root.x, top - 5, root.z, radius, h, radius * .76,
                yaw + Math.PI / 2, j % 2 ? 0xff8a30 : mineral, j * .34 + rand(40 + j) * .17);
            }
          }
          if (biome === 'volcanic') {
            for (let j = 0; j < 2; j++) {
              const h = (top - foot) * (.44 + rand(71 + j) * 1.35);
              const p = edge.clone().addScaledVector(s.right, side * (2.7 + rand(j) * 2))
                .addScaledVector(s.tangent, (j - 1) * 2);
              add('basalt', i, p.x, foot - 2, p.z, 2.2, h, 2.2, yaw + side * .17, j ? stone : 0x645669);
            }
          }
        }
        if (s.feature === 'cave' || i % 5 !== (side > 0 ? 2 : 0)) continue;
        // Bring the near skyline down into the cliff and layer a second range
        // behind it. Reject placements crossing another arm of a tight bend.
        for (const far of [false, true]) {
          // Original circuits have their own roadside props. Add only distant moons.
          if (!ctx.sculptedWalls && !far) continue;
          if (far && rand(94) > .42) continue;
          const floating = biome === 'skyway' || (biome === 'starlight' && far);
          const radius = (far ? 38 : 10) + rand(95) * (far ? 43 : 12);
          const offset = radius * 1.55 + (far ? 94 : floating ? 26 : 2);
          const x = edge.x + side * s.right.x * offset;
          const z = edge.z + side * s.right.z * offset;
          if (slices.some(row => (x - row.center.x) ** 2 + (z - row.center.z) ** 2 <
            (row.canyonWidth / 2 + radius * 1.35 + 2) ** 2)) continue;
          const h = (far ? 68 : 15) + (far ? 95 : 44) * rand(97);
          const base = foot - 12;
          const angle = rand(98) * 6.28;
          if (floating) {
            const y = foot + rand(99) * (far ? 100 : 56) + 10;
            if (biome === 'skyway') {
              add('ridge', i, x, y, z, radius, h, radius, angle, 0x8885a2, Math.PI);
              add('mesa', i, x, y - 3, z, radius, h * .21, radius, angle, stone);
            } else {
              add('moon', i, x, y, z, radius, radius * 1.7, radius, angle, stone, angle);
              for (let j = 0; j < 19; j++) {
                const drift = (rand(130+j) - .5) * radius * 5;
                const r = radius * (.009 + .082 * rand(160+j) ** 3);
                add('moon', i, x + Math.cos(angle)*drift, y + .33*drift + radius*(rand(190+j)-.5),
                  z + Math.sin(angle)*drift, r, r*1.6, r, angle+j, stone, j);
              }
            }
          } else if (biome === 'badlands' && !far) {
            add('hoodoos', i, x, base, z, radius, h, radius * .78, angle, stone);
          } else {
            const kind = far ? 'ridge' : biome === 'glacier' ? 'fin' : rand(90) > .5 ? 'tower' : 'mesa';
            add(kind, i, x, base, z, radius, h, radius * .89, angle, rand(93) > .16 || biome === 'volcanic' ? stone : mineral);
          }
        }
      }
    }
    for (const { kind, matrices, colors } of chunks.values()) {
      let entry = cache.get(kind);
      if (!entry) {
        const models = formation(kind, ctx);
        const mat = ctx.trackMat(rockKit?.weathered.clone() ?? new THREE.MeshStandardMaterial());
        mat.flatShading = ['basalt', 'prism', 'moon'].includes(kind);
        mat.vertexColors = true;
        if (biome === 'starlight') {
          mat.normalScale.setScalar(1.3);
          // Let light catch the mineral fragments even in the shade of the rim.
          mat.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
              #include <emissivemap_fragment>
              float crystal = smoothstep(.16,.42,vColor.g-vColor.r);
              totalEmissiveRadiance += crystal*vec3(.021,.54,.63)*diffuseColor.g;
            `);
          };
        }
        if (kind === 'prism') {
          mat.roughness = .24;
          mat.normalScale.setScalar(.08);
          mat.metalness = .33;
          mat.emissive.setHex(0xff6a0a).multiplyScalar(.31);
        }
        for (const geo of models) {
          const p = geo.attributes.position;
          const color = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
          for (let j = 0; j < p.count; j++) {
            const y = p.getY(j);
            const shade = (.44 + .65 * y) * (1 + .26 * geo.attributes.normal.getY(j)
              + .36 * fbm2D(p.getX(j) * 6, p.getZ(j) * 5 + y * 9));
            if (kind === 'prism') {
              const glow = .15 + 1.9 * y + 1.6 * y ** 7;
              color.setXYZ(j, glow, glow * y, glow * y ** 3);
            } else color.setXYZ(j, shade, shade, shade * (1.19 - .18 * y));
          }
          geo.setAttribute('color', color);
        }
        cache.set(kind, entry = { models, mat });
      }
      const mesh = new THREE.InstancedMesh(entry.models[0], entry.mat, matrices.length);
      matrices.forEach((m, j) => { mesh.setMatrixAt(j, m); mesh.setColorAt(j, colors[j]); });
      mesh.name = 'biome-outcrops';
      mesh.castShadow = kind === 'shale';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      ctx.group.add(mesh);
      this.batches.push({ mesh, models: entry.models, small: kind === 'shale' });
    }
    this.update(ctx.startSlice.center);
  }

  update(pod: THREE.Vector3): void {
    const low = this.quality.level > 0;
    for (const { mesh, models, small } of this.batches) {
      const distance = pod.distanceTo(mesh.boundingSphere!.center) - mesh.boundingSphere!.radius;
      mesh.visible = distance < (small ? low ? 75 : 145 : low ? 550 : 950);
      if (models.length > 1) {
        const detailed = this.ctx.biome !== 'desert' && !small && !low;
        const near = detailed && distance < (mesh.geometry === models[0] ? 55 : 40);
        mesh.geometry = models[near ? 0 : !low && distance < (detailed ? 200 : 135) ? 1 : 2];
      }
    }
  }

  dispose(): void {
    for (const { mesh } of this.batches) mesh.dispose();
    this.ctx.rockKit?.dispose();
  }
}
