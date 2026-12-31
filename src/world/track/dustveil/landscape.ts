import * as THREE from 'three';
import type { MapDefinition } from '../../../types';
import type { TrackBuilder } from '../../TrackBuilder';
import { fbm2D, hash2D, lerp } from '../trackMath';
import type { Formation, RockKit } from './kit';
import { DustveilQuality } from './quality';
import { buildTerrain, floorY, SANDSTONE, SUN } from './terrain';
import { buildBeacons } from './beacons';

interface Batch {
  mesh: THREE.InstancedMesh;
  models: THREE.BufferGeometry[];
  center: THREE.Vector3;
  range: number;
  small: boolean;
  distant: boolean;
  landmark: boolean;
  lod: number;
}

interface Placement {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

type Basin = NonNullable<MapDefinition['dustveil']>;

// Keep the flared foot and ledges readable even when the network times out.
// The same radial profile is shared by every instance of a formation.
export function fallbackRock(kind: Formation): THREE.BufferGeometry {
  const profile = {
    tower:  [1, .84, .68, .73, .62, .55, .48, .43, .26],
    needle: [1, .85, .62, .52, .47, .34, .35, .22, .1],
    fin:    [1, .92, .85, .69, .58, .48, .32, .35, .21],
    mesa:   [1, .91, .79, .71, .59, .63, .51, .55, .49],
    ridge:  [1, .93, .88, .83, .74, .55, .61, .38, .2],
    shale:  [.77, 1, .94, .64, .29],
  }[kind];
  const rings = profile.length - 1;
  const geo = new THREE.CylinderGeometry(1, 1, 1, kind === 'shale' ? 6 : 14, rings);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i) + .5, z = pos.getZ(i);
    const angle = Math.atan2(x, z);
    const r = profile[Math.round(y * rings)] * (.94 + .1 * Math.cos(angle * 3 + y * 4)
      + .07 * Math.sin(angle * 5 + y * 11));
    pos.setXYZ(i, x * r + .09 * y, y * (1 + .03 * Math.cos(angle * 4)), z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/** One static, deterministic landscape per race scene. Only the scenery LOD
 * and visibility change during flight, never the corridor or obstacles. */
export class DustveilLandscape {
  readonly quality = new DustveilQuality();
  private readonly batches: Batch[] = [];
  private readonly crystals: THREE.InstancedMesh;
  private readonly beacons: THREE.InstancedMesh[];
  private readonly terrain: THREE.Mesh[];

  constructor(ctx: TrackBuilder, basin: Basin, private readonly kit?: RockKit) {
    const [entrance, exit] = ctx.checkpoints;
    const distance = lerp(entrance.distance, exit.distance, basin.sectorFraction);
    const s = ctx.slices[Math.round(distance / ctx.sliceStepM)];
    const foot = s.center.clone().addScaledVector(s.right, basin.offset);
    foot.y = floorY(s, basin.offset) - 1;
    const { radius, height, rotation } = basin;
    const terrain = buildTerrain(ctx, { foot, radius, height }, kit);
    this.terrain = terrain.meshes;
    this.beacons = buildBeacons(ctx);
    for (const [bottom, top, width] of [[0, .23, .96], [.23, .69, .67], [.69, 1, .44]]) {
      ctx.registerObstacle({
        x: foot.x, y: foot.y + bottom * height, z: foot.z,
        radius: radius * width, height: (top - bottom) * height,
      });
    }

    const groups = new Map<number, Map<Formation, Placement[]>>();
    const obj = new THREE.Object3D();
    function add(kind: Formation, pos: THREE.Vector3, r: number, h: number, angle: number,
                 color: number, depth = r, landmark = false): void {
      const key = landmark ? 500 : Math.floor(pos.z / (kind === 'shale' ? 110 : 180))
        + (kind === 'mesa' || kind === 'ridge' ? Math.sign(pos.x) * 100 : 0);
      let chunk = groups.get(key);
      if (!chunk) groups.set(key, chunk = new Map());
      let list = chunk.get(kind);
      if (!list) chunk.set(kind, list = []);
      obj.position.copy(pos);
      const tilt = kind === 'shale' ? .23 : 0;
      obj.rotation.set(tilt * Math.sin(3 * angle), angle, tilt * Math.cos(5 * angle), 'YXZ');
      obj.scale.set(r, h, depth);
      obj.updateMatrix();
      list.push({ matrix: obj.matrix.clone(), color: new THREE.Color(color) });
    }

    add('tower', foot, radius, height, rotation, 0xffca93, radius, true);
    // Break the single pillar silhouette with a second peak inside the
    // collision volume and a fan of small, half-buried erosion fragments.
    const toe = foot.clone().addScaledVector(s.right, -3.1).addScaledVector(s.tangent, 1.8);
    add('needle', toe, 5.3, height * .78, rotation - 1.7, 0xe99362, 5.3, true);
    for (let j = 0; j < 115; j++) {
      const angle = j * 2.4;
      const spread = hash2D(j, 22) ** 1.4;
      const r = .12 + (1 - spread) ** 2 * hash2D(j, 23) * 2.28;
      const extent = radius - 1.22 + spread * (3.4 + 1.6 * Math.sin(5 * angle));
      toe.set(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(extent).add(foot);
      toe.y = (ctx.sampleGroundY(toe.x, foot.y + 8, toe.z) ?? foot.y) - .45 * r;
      add('shale', toe, r, r * 1.16, angle, j % 3 ? 0xb36943 : 0xecad74);
    }
    const shards: Placement[] = [];
    const pos = new THREE.Vector3();
    const rows = ctx.slices;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const half = row.canyonWidth * .5;
      for (const side of [-1, 1]) {
        const rand = (seed: number) => hash2D(i + 157, 17 * side + seed * 101);
        const ridge = side < 0 ? row.wallTopL! : row.wallTopR!;
        if (row.feature !== 'cave' && i % 6 === (side < 0 ? 0 : 3)) {
          const r = 10 + rand(0) * 17;
          pos.copy(row.center).addScaledVector(row.right, side * (half + r * 1.37 + 5))
            .addScaledVector(row.tangent, (rand(1) - .5) * 16);
          pos.y = row.center.y - 17;
          const ridgeHeight = ridge - pos.y;
          const accent = rand(5) > .89;
          add(accent ? 'fin' : 'tower', pos, r,
            ridgeHeight * (.71 + .66 * rand(2)) + (accent ? 23 : 0), rand(3) * 6,
            rand(7) < .33 ? 0xc98b75 : side > 0 ? SANDSTONE : 0xe59a75, r * (.62 + .61 * rand(8)));
        }

        // Larger slabs rest against the cliff. Scatter smaller debris farther
        // onto the sand and break up the edge in short, irregular fans.
        const surface = terrain.banks.get(side)!;
        const bank = surface.profiles[i];
        const count = i === rows.length - 1 ? 0 : Math.floor((1.5 + 13 * bank.mass) * rand(4));
        const shadow = row.feature === 'cave' || side * SUN.dot(row.right) > 0;
        for (let j = 0; j < count; j++) {
          const spread = rand(11 + j) ** 1.4;
          const r = .095 + (.2 + 1.24 * bank.mass) * (1 - .86 * spread) * rand(30 + j) ** 2;
          const inset = .32 + .6 * r + spread * Math.min(bank.spread, bank.width - .6);
          surface.anchor(pos, i, rand(50 + j), inset, r);
          const h = r * (.72 + .62 * rand(70 + j));
          pos.y -= .52 * h;
          add('shale', pos, r, h, rand(90 + j) * 6,
            shadow ? (j % 2 ? 0x625776 : 0x866d71) : (j % 2 ? 0xa96950 : 0xe7a567),
            r * (.61 + rand(110 + j)));
        }

        if (row.feature !== 'cave' || i % 7 !== (side > 0 ? 0 : 4)) continue;
        pos.copy(row.center).addScaledVector(row.right, side * (half - .85));
        pos.y = floorY(row, side * half) + 1;
        const color = new THREE.Color(side > 0 ? 0x44d9ff : 0xff9244);
        ctx.caveAnchors.push({ pos: pos.clone().addScaledVector(row.right, -side * 1.8), color });
        for (let j = 0; j < 6; j++) {
          const h = 1.2 + 3.8 * rand(j);
          obj.position.copy(pos).addScaledVector(row.tangent, rand(j + 8) * 3.4 - 1.7);
          obj.position.y += .23 * h - 1.15;
          obj.rotation.set(.66 * (rand(j + 15) - .5), Math.atan2(-row.right.z, row.right.x),
            side * (.12 + .45 * rand(j + 22)), 'YXZ');
          obj.scale.set(.22 + .06 * h, h, .41);
          obj.updateMatrix();
          shards.push({ matrix: obj.matrix.clone(), color: color.clone().multiplyScalar(.7 + rand(j + 30)) });
        }
      }
    }

    // Distinct silhouettes on the main sight lines. Keep their foundations
    // well below the lowest basin so a jump never reveals a floating mesa.
    for (const [x, z, r, top, kind] of [
      [-68, -280, 24, 76, 'needle'], [62, -197, 15, 58, 'needle'], [70, -191, 10, 39, 'fin'],
      [395, -411, 23, 75, 'fin'], [465, -609, 29, 68, 'needle'], [213, -649, 22, 65, 'fin'],
      [295, -1194, 25, 82, 'fin'], [173, -1488, 24, 57, 'fin'], [-234, -1849, 29, 32, 'needle'],
      [-114, -1996, 25, 26, 'fin'], [-266, -2303, 18, -1, 'needle'], [-91, -2397, 16, -2, 'needle'],
    ] as const) {
      add(kind, pos.set(x, top - 108, z), r * 1.2, 108, x, 0xffbd8a);
      add('tower', pos.set(x + 4, top - 108, z + r * .38), r * 1.25,
        63 + hash2D(x, z) * 36, z, 0xffb47c, r * 1.55);
    }
    // Alternate long escarpments with broken ridgelines. Stagger the peaks
    // in depth so adjacent silhouettes separate in the dust haze.
    for (let i = 0; i < 46; i++) {
      const z = 155 - (i % 23) * 145 - hash2D(i, 1) * 77;
      const x = i < 23 ? -638 + hash2D(i, 2) * 210 : 839 + hash2D(i, 4) * 205;
      const r = 103 + hash2D(i, 7) * 99;
      const flat = hash2D(i, 8) > .56;
      add(flat ? 'mesa' : 'ridge', pos.set(x, -138, z), r, 150 + hash2D(i, 9) * 141,
        i * 2.4, flat ? 0xefaf87 : 0xd8957d, r * (.79 + hash2D(i, 13) * .68));
    }
    for (const [x, z, r, top] of [
      [-40, -611, 157, 114], [49, -857, 177, 82], [839, -100, 235, 133],
      [-299, -1380, 138, 108], [299, -1910, 212, 125], [-124, -2850, 171, 33],
      [-313, -2801, 142, -4], [-5, -2803, 99, -13],
    ]) {
      add('mesa', pos.set(x, -143, z), r, top + 143, z, 0xedab89, .91 * r);
      add('ridge', pos.set(x + .52 * r, -143, z + .37 * r), r * .8,
        (top + 143) * .88, x, 0xd59176, .64 * r);
    }

    const mat = ctx.trackMat(kit?.weathered.clone() ?? new THREE.MeshStandardMaterial());
    mat.normalScale.setScalar(.83);
    mat.color.setHex(0xe4cdd1);
    mat.vertexColors = true;
    // Keep fractures in register between the albedo and normal maps while
    // offsetting each instance. Translation stays constant across LOD swaps.
    if (kit) mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec2 shift = fract(instanceMatrix[3].xz * vec2(.037, .071));
        vMapUv += shift;
        vNormalMapUv += shift;
      `);
    };
    const tinted = new Set<THREE.BufferGeometry>();
    const fallback = new Map<Formation, THREE.BufferGeometry[]>();
    for (const [key, chunk] of groups) {
      for (const [kind, instances] of chunk) {
        let models = kit?.models.get(kind) ?? fallback.get(kind);
        if (!models) {
          const geo = ctx.trackGeo(fallbackRock(kind));
          fallback.set(kind, models = [geo, geo, geo]);
        }
        for (const geo of models) {
          if (tinted.has(geo)) continue;
          tinted.add(geo);
          const p = geo.getAttribute('position'), normal = geo.getAttribute('normal');
          const color = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
          for (let j = 0; j < p.count; j++) {
            const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
            const up = normal.getY(j);
            const facing = (normal.getX(j) * x + normal.getZ(j) * z) / Math.max(.1, Math.hypot(x, z));
            const shade = Math.min(1, .53 + .49 * Math.max(facing, up));
            const stain = fbm2D(7 * x + 3 * z, 5 * y - 2 * z);
            const light = (.48 + .65 * y) * (1 + .39 * up + .44 * stain) * shade;
            color.setXYZ(j, light, light * (.75 + .27 * y), light * (1.22 - .28 * y));
          }
          geo.setAttribute('color', color);
        }
        const mesh = this.populate(ctx, models[2], mat, instances);
        mesh.name = 'dustveil-' + kind;
        mesh.castShadow = kind === 'shale';
        mesh.computeBoundingSphere();
        const { center, radius: range } = mesh.boundingSphere!;
        this.batches.push({ mesh, models, center, range, small: kind === 'shale',
          distant: kind === 'mesa' || kind === 'ridge', landmark: key === 500, lod: 2 });
      }
    }
    const crystal = ctx.trackGeo(new THREE.CylinderGeometry(.07, 1, 1, 5));
    const glow = ctx.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.7) }));
    this.crystals = this.populate(ctx, crystal, glow, shards);
    this.update(ctx.startSlice.center);
  }

  private populate(ctx: TrackBuilder, geo: THREE.BufferGeometry, mat: THREE.Material,
                   items: Placement[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    ctx.group.add(mesh);
    return mesh;
  }

  update(pod: THREE.Vector3): void {
    const low = this.quality.level > 0;
    for (const mesh of this.terrain) {
      const sphere = mesh.geometry.boundingSphere!;
      mesh.visible = sphere.center.distanceTo(pod) < sphere.radius + (low ? 330 : 530);
    }
    for (const batch of this.batches) {
      const dist = pod.distanceTo(batch.center) - batch.range;
      batch.mesh.visible = dist < (batch.small ? low ? 78 : 150 : low ? 780 : 1100);
      if (!batch.mesh.visible) continue;
      // Separate thresholds on approach and departure prevent oscillation.
      // Only the split spire needs the close sculpt at full resolution.
      const close = batch.lod === 0 ? 136 : 112;
      const mid = (low ? 80 : 155) + (batch.lod < 2 ? 24 : 0);
      if (low && (batch.distant || batch.small)) batch.lod = 2;
      else if (batch.landmark && !low && dist < close) batch.lod = 0;
      else batch.lod = dist < mid ? 1 : 2;
      batch.mesh.geometry = batch.models[batch.lod];
    }
  }

  dispose(): void {
    for (const mesh of this.beacons) mesh.dispose();
    for (const { mesh } of this.batches) mesh.dispose();
    this.crystals.dispose();
    this.kit?.dispose();
  }
}
