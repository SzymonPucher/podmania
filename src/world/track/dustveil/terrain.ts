import * as THREE from 'three';
import type { TrackBuilder } from '../../TrackBuilder';
import { CHUNK_SLICES, fbm2D, smooth01 } from '../trackMath';
import type { SampledSlice } from '../trackTypes';
import type { RockKit } from './kit';

export const SUN = new THREE.Vector3(-91, 81, -42);
export const SANDSTONE = 0xffae76;
export interface Pillar {
  foot: THREE.Vector3;
  radius: number;
  height: number;
}

export function floorY(s: SampledSlice, d: number): number {
  const edge = 2 * d / s.canyonWidth;
  const bank = Math.tan(s.bankingRad) * d;
  return s.center.y + bank + (s.feature === 'cliff_drop' ? 0 : 1.4 * edge * edge);
}

// Sweep an indexed grid. Keep the cross-section continuous when splitting it
// into independently culled chunks, including the normals on both sides.
function strip(
  ctx: TrackBuilder, start: number, end: number, cols: number, mat: THREE.Material,
  surface: 'sand' | 'rock' | 'roof' | 'outcrop', flip: boolean,
  write: (s: SampledSlice, i: number, u: number, p: THREE.Vector3, uv: THREE.Vector2, tint: THREE.Color) => void
): void {
  const n = (end - start + 1) * cols;
  const positions = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const colors = new Float32Array(n * 3);
  const indices: number[] = [];
  const p = new THREE.Vector3(), uv = new THREE.Vector2(), tint = new THREE.Color();
  const grid = surface === 'sand' ? ctx.groundGrid : surface === 'roof' ? ctx.ceilingGrid : null;
  for (let i = start; i <= end; i++) {
    for (let j = 0; j < cols; j++) {
      const a = (i - start) * cols + j;
      write(ctx.slices[i], i, j / (cols - 1), p, uv, tint);
      p.toArray(positions, a * 3);
      uv.toArray(uvs, a * 2);
      tint.toArray(colors, a * 3);
      if (i === end || j === cols - 1) continue;
      const b = a + 1, d = a + cols, e = d + 1;
      if (flip) indices.push(a, d, b, b, d, e);
      else indices.push(a, b, d, b, e, d);
    }
  }
  if (grid) {
    for (let j = 0; j < indices.length; j += 3)
      ctx.insertTriIntoGrid(grid, positions, indices[j], indices[j + 1], indices[j + 2]);
  }

  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  full.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  full.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  full.setIndex(indices);
  full.computeVertexNormals();
  for (let row = 0; row < end - start; row += CHUNK_SLICES) {
    const next = Math.min(row + CHUNK_SLICES, end - start);
    const geo = ctx.trackGeo(new THREE.BufferGeometry());
    for (const [name, attr] of Object.entries(full.attributes)) {
      const size = attr.itemSize;
      const values = attr.array.slice(row * cols * size, (next + 1) * cols * size);
      geo.setAttribute(name, new THREE.BufferAttribute(values, size));
    }
    const stride = (cols - 1) * 6;
    geo.setIndex(indices.slice(row * stride, next * stride).map(k => k - row * cols));
    const mesh = new THREE.Mesh(geo, mat);
    geo.computeBoundingSphere();
    mesh.name = 'dustveil-' + surface;
    mesh.receiveShadow = surface === 'sand';
    ctx.group.add(mesh);
  }
  full.dispose();
}

function rockHeight(s: SampledSlice, side: number): number {
  const t = s.distance;
  const erosion = .83 + .28 * fbm2D(t / 58, 12 * side) + .13 * Math.sin(t / 27 + side);
  // Cut windows in opposite rims to frame the skyline and the landings.
  const window = smooth01((s.canyonWidth - 29) / 18);
  const low = window * (.5 + .5 * side * Math.cos(t / 114));
  return Math.max(s.feature === 'cave' ? 24 : 5, s.wallHeight * erosion * (1 - low * .65));
}

export function buildTerrain(ctx: TrackBuilder, pillar: Pillar, kit?: RockKit): THREE.Mesh[] {
  const firstMesh = ctx.group.children.length;
  const sand = ctx.trackMat(kit?.sand.clone() ?? new THREE.MeshStandardMaterial());
  sand.vertexColors = true;
  sand.roughness = 1;
  sand.normalScale.setScalar(.32);
  const rock = ctx.trackMat(kit?.stone.clone() ?? new THREE.MeshStandardMaterial());
  rock.vertexColors = true;
  rock.roughness = .96;
  rock.normalScale.setScalar(.68);
  rock.side = THREE.DoubleSide;
  const rows = ctx.slices;
  const last = rows.length - 1;
  const mouth = rows.findIndex(s => s.feature === 'cave');
  const exit = rows.findIndex((s, i) => i > mouth && s.feature !== 'cave') - 1;
  const outside = (i: number) => smooth01((Math.max(mouth - i, i - exit) + 2) / 6);
  for (const s of rows) {
    s.wallTopL = floorY(s, -s.canyonWidth / 2) + rockHeight(s, -1);
    s.wallTopR = floorY(s, s.canyonWidth / 2) + rockHeight(s, 1);
  }
  // Estimate sunlight from the facing rim in metres, not from the moving
  // shadow camera. This keeps the shadow under the same shelf at race speed.
  function daylight(s: SampledSlice, d: number, y: number): number {
    const slope = SUN.dot(s.right) / SUN.y;
    const top = slope < 0 ? s.wallTopL! : s.wallTopR!;
    const shade = (top - y) * Math.abs(slope) - (s.canyonWidth / 2 - Math.sign(slope) * d);
    return smooth01(.5 - shade / 5);
  }
  const warm = new THREE.Color(0xf4bc87);
  const cool = new THREE.Color(0x826d75);
  const strata = new THREE.Color(SANDSTONE);
  const recess = new THREE.Color(0x816f98);
  const base = new THREE.Color(0xb87556);
  const caveTint = new THREE.Color(0x9c92b6);

  strip(ctx, 0, last, 29, sand, 'sand', false, (s, i, u, p, uv, tint) => {
    const d = (u - .5) * s.canyonWidth;
    p.copy(s.center).addScaledVector(s.right, d);
    p.y = floorY(s, d);
    const edge = Math.abs(u * 2 - 1);
    const ripple = fbm2D(d * .33, s.distance * .043);
    const drift = .17 * Math.sin(s.distance * .041) + .13 * ripple;
    uv.set(d / 9 + drift, -s.distance / 19);
    let lit = daylight(s, d, p.y);
    const dx = p.x - pillar.foot.x, dz = p.z - pillar.foot.z;
    if (Math.abs(dx) < 80 && Math.abs(dz) < 50) {
      const h = THREE.MathUtils.clamp(-(dx * SUN.x + dz * SUN.z) * SUN.y /
        (SUN.x ** 2 + SUN.z ** 2), 0, pillar.height);
      const r = Math.hypot(dx + h * SUN.x / SUN.y, dz + h * SUN.z / SUN.y);
      lit *= smooth01((r - pillar.radius * (1.1 - .73 * h / pillar.height)) / 3);
    }
    tint.copy(cool).lerp(warm, lit).lerp(caveTint, 1 - outside(i));
    tint.lerp(base, .65 * smooth01((edge - .67) * 3 + .24 * ripple));
    const wash = Math.sin(d * 2.1 + drift * 12) * .045 + fbm2D(d / 10, s.distance / 23) * .075;
    tint.multiplyScalar((.85 + .19 * ripple + wash) * (1 - .54 * edge ** 12));
  });

  for (const side of [-1, 1]) {
    strip(ctx, 0, last, 39, rock, 'rock', side < 0, (s, i, u, p, uv, tint) => {
      const t = s.distance;
      const border = side * s.canyonWidth / 2;
      const foot = floorY(s, border);
      const height = (side < 0 ? s.wallTopL! : s.wallTopR!) - foot;
      // Wind-carved cavities change depth and direction along the route.
      // Keep the first metre against the exact physics boundary.
      const h = height * (u * .6 + u * u * .4);
      const drift = 1.8 * Math.sin(t * .059 + side) + 1.7 * Math.sin(t * .113 + h * .16);
      const beds = h + drift + .58 * fbm2D(t / 18, h / 8 + side * 66);
      const fold = .5 + .5 * Math.cos(.55 * beds + .82 * side);
      const shelf = .5 + .5 * Math.sin(1.61 * beds + .05 * t);
      const flute = fbm2D(t / 13 + 19 * side, h / 21);
      const depth = smooth01((h - 1.2) / 4) * (.7 + (1.7 + flute) * 2.48 * fold +
        .89 * shelf ** 3 + 2.4 * flute + .48 * u);
      const d = border + side * THREE.MathUtils.clamp(depth, 0, 7.7);
      p.copy(s.center).addScaledVector(s.right, d);
      p.y = foot + h;
      uv.set(side * t / 16, -(foot + beds * .74 + h * .26) / 13);
      const facing = smooth01(.45 - .66 * side * SUN.dot(s.right) / SUN.y);
      const open = outside(i);
      const sun = daylight(s, border, p.y) * (.29 + .71 * facing);
      const rim = smooth01((u - .53) * 2.1);
      tint.copy(recess).lerp(strata, .08 + sun * .68 + .24 * rim).lerp(base, .23 * (1 - open));
      tint.lerp(caveTint, .24 * (1 - open));
      const ledge = .58 + .28 * shelf - .25 * fold + .24 * flute;
      tint.multiplyScalar(ledge * (.72 + .49 * u + .45 * sun + .55 * rim) * (1 - .49 * Math.exp(-h)));
    });

    // A fractured apron interrupts the straight wall/floor seam, below the
    // hovering engines. Its inside edge is buried in the sampled surface.
    strip(ctx, 0, last, 5, rock, 'outcrop', side < 0, (s, _i, u, p, uv, tint) => {
      const t = s.distance;
      const noise = fbm2D(t * .16, 51 * side + u * 2);
      const scale = smooth01(.4 + fbm2D(t / 15, side * 4));
      const d = side * (s.canyonWidth * .5 - (1 - u) * (1.2 + noise) * scale + .03);
      p.copy(s.center).addScaledVector(s.right, d);
      p.y = floorY(s, d) + scale * u * (.91 + .47 * noise) - .1;
      uv.set(t / 5, -p.y / 5);
      tint.copy(recess).lerp(base, daylight(s, d, p.y)).multiplyScalar(.39 + .32 * noise);
    });
  }

  // Continue the sand behind the chequered gate so the end of the gameplay
  // spline never reads as a drop into empty sky.
  const end = rows[last];
  strip(ctx, 0, 12, 23, sand, 'outcrop', false, (_s, i, u, p, uv, tint) => {
    const d = (u - .5) * (end.canyonWidth + 18 * i);
    p.copy(end.center).addScaledVector(end.right, d).addScaledVector(end.tangent, i * 19);
    p.y = floorY(end, (u - .5) * end.canyonWidth) + i * (1.7 + fbm2D(i / 4, u * 7));
    uv.set(d / 9, -(end.distance + i * 19) / 19);
    tint.copy(warm).multiplyScalar(.85);
  });

  // The actual ceiling triangles supply collision queries. Extend the arch
  // through the lateral folds so that a grazing camera cannot see a seam.
  function arch(s: SampledSlice, u: number, p: THREE.Vector3): void {
    const x = 2 * u - 1;
    const d = x * (s.canyonWidth / 2 + 8);
    p.copy(s.center).addScaledVector(s.right, d);
    p.y += 15.7 - 7 * x * x + 1.4 * Math.cos(x * 8 + s.distance * .09)
      + 1.6 * fbm2D(s.distance / 13, x * 5) + .23 * d * Math.tan(s.bankingRad);
  }
  strip(ctx, mouth, exit, 29, rock, 'roof', true, (s, _i, u, p, uv, tint) => {
    arch(s, u, p);
    uv.set(u * 3, -s.distance / 10);
    tint.setHex(0x936966);
  });
  for (const portal of [mouth, exit]) {
    // At the portals the cross section runs vertically instead of along the route.
    const s = rows[portal];
    strip(ctx, 0, 12, 29, rock, 'rock', portal === exit, (_s, i, u, p, uv, tint) => {
      arch(s, u, p);
      const rise = i / 12;
      p.y += rise * (17 + 5 * Math.sin(u * 4 + portal) + 4 * fbm2D(u * 7, portal));
      p.addScaledVector(s.tangent, (portal === exit ? 1 : -1) *
        (1 - Math.cos(rise * 10)) * (1.2 + fbm2D(u * 9, rise * 3)));
      uv.set(u * 3, -p.y / 11);
      tint.copy(base).lerp(strata, rise).multiplyScalar(.45 + .62 * rise);
    });
  }
  return ctx.group.children.slice(firstMesh) as THREE.Mesh[];
}
