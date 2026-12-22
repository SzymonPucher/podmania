import * as THREE from 'three';

export type Geo = THREE.BufferGeometry;

export interface PartSet {
  body: Geo[];
  accent: Geo[];
  metal: Geo[];
  glow: Geo[];
}

export interface NozzleSpec {
  x: number;
  y: number;
  z: number;
  r: number;
}

export type BinderStyle = 'bar' | 'chevron' | 'twin' | 'yoke' | 'arch' | 'crown' | 'jagged';

export interface MaterialPreset {
  bodyMetalness?: number;
  bodyRoughness?: number;
  accentMetalness?: number;
  accentRoughness?: number;
  metalColor?: number;
  metalMetalness?: number;
  metalRoughness?: number;
  canopyColor?: number;
  canopyRoughness?: number;
  canopyEmissiveIntensity?: number;
}

export interface ModelParts {
  engine: PartSet;
  leftEngine?: PartSet;
  cockpit: PartSet;
  canopy: Geo[];
  nozzleR: number;
  nozzleZ: number;
  nozzles?: NozzleSpec[];
  leftNozzles?: NozzleSpec[];
  cockpitScale: number;
  engineX?: number;
  engineY?: number;
  engineZ?: number;
  cockpitY?: number;
  cockpitZ?: number;
  binderStyle?: BinderStyle;
  binderY?: number;
  binderZ?: number;
  cableEngineAnchor?: [number, number, number];
  cableCockpitAnchor?: [number, number, number];
  modAnchor?: [number, number, number];
  materials?: MaterialPreset;
}

/** Where a pod's parts sit and where its exhaust and cables attach, without the bodywork itself. */
export type PodStance = Omit<ModelParts, 'engine' | 'leftEngine' | 'cockpit' | 'canopy' | 'materials'>;

const STRUT_UP = new THREE.Vector3(0, 1, 0);
const STRUT_FLIP_AXIS = new THREE.Vector3(1, 0, 0);

export function parts(): PartSet {
  return { body: [], accent: [], metal: [], glow: [] };
}

/** Lathe along the Z axis: profile points are [radius, distance back from the nose]. */
export function lathe(
  profile: [number, number][],
  segs: number,
  zNose: number,
  sx = 1,
  sy = 1,
  phase = 0
): Geo {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const g = new THREE.LatheGeometry(pts, segs, phase);
  g.rotateX(Math.PI / 2);
  g.scale(sx, sy, 1);
  g.translate(0, 0, zNose);
  return g;
}

export function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): Geo {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  }
  g.translate(x, y, z);
  return g;
}

export function cyl(
  rTop: number,
  rBot: number,
  len: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  alongZ = true,
  rx = 0,
  ry = 0,
  rz = 0
): Geo {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  if (alongZ) g.rotateX(Math.PI / 2);
  if (rx || ry || rz) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  }
  g.translate(x, y, z);
  return g;
}

export function ring(
  r: number,
  tube: number,
  z: number,
  segs = 14,
  sx = 1,
  sy = 1,
  radialSegs = 5,
  x = 0,
  y = 0,
  rx = 0,
  ry = 0,
  rz = 0
): Geo {
  const g = new THREE.TorusGeometry(r, tube, radialSegs, segs);
  if (sx !== 1 || sy !== 1) g.scale(sx, sy, 1);
  if (rx || ry || rz) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  }
  g.translate(x, y, z);
  return g;
}

export function sphere(
  r: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  wSegs = 10,
  hSegs = 7
): Geo {
  const g = new THREE.SphereGeometry(r, wSegs, hSegs);
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

type Vec3Tuple = [number, number, number];
type Vec2Tuple = [number, number];

function buildFlatMesh(
  tris: [Vec3Tuple, Vec3Tuple, Vec3Tuple][],
  uvs: [Vec2Tuple, Vec2Tuple, Vec2Tuple][],
  flipWinding: boolean,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number
): Geo {
  const posArr = new Float32Array(tris.length * 9);
  const uvArr = new Float32Array(tris.length * 6);
  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const [ua, ub, uc] = uvs[i];
    const p1 = flipWinding ? c : b;
    const p2 = flipWinding ? b : c;
    const uv1 = flipWinding ? uc : ub;
    const uv2 = flipWinding ? ub : uc;
    const pi = i * 9;
    posArr[pi] = a[0];
    posArr[pi + 1] = a[1];
    posArr[pi + 2] = a[2];
    posArr[pi + 3] = p1[0];
    posArr[pi + 4] = p1[1];
    posArr[pi + 5] = p1[2];
    posArr[pi + 6] = p2[0];
    posArr[pi + 7] = p2[1];
    posArr[pi + 8] = p2[2];
    const ui = i * 6;
    uvArr[ui] = ua[0];
    uvArr[ui + 1] = ua[1];
    uvArr[ui + 2] = uv1[0];
    uvArr[ui + 3] = uv1[1];
    uvArr[ui + 4] = uv2[0];
    uvArr[ui + 5] = uv2[1];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  if (rx || ry || rz) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  }
  if (x || y || z) g.translate(x, y, z);
  g.computeVertexNormals();
  return g;
}

/**
 * Low-poly sloped wedge/ramp prism centered at (x, y, z), full height `h` at rear (+d/2)
 * tapering to 0 at front (-d/2). 8 triangles with flat outward normals and UVs.
 */
export function wedge(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): Geo {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  const fbl: Vec3Tuple = [-hw, -hh, -hd];
  const fbr: Vec3Tuple = [hw, -hh, -hd];
  const rbl: Vec3Tuple = [-hw, -hh, hd];
  const rbr: Vec3Tuple = [hw, -hh, hd];
  const rtl: Vec3Tuple = [-hw, hh, hd];
  const rtr: Vec3Tuple = [hw, hh, hd];

  const tris: [Vec3Tuple, Vec3Tuple, Vec3Tuple][] = [
    // Bottom (0, -1, 0)
    [fbl, fbr, rbr],
    [fbl, rbr, rbl],
    // Rear (0, 0, +1)
    [rbl, rbr, rtr],
    [rbl, rtr, rtl],
    // Sloped top (0, +d, -h)
    [fbl, rtl, rtr],
    [fbl, rtr, fbr],
    // Left (-1, 0, 0)
    [fbl, rbl, rtl],
    // Right (+1, 0, 0)
    [fbr, rtr, rbr],
  ];
  const uvs: [Vec2Tuple, Vec2Tuple, Vec2Tuple][] = [
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [1, 1], [0, 1]],
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [1, 1], [0, 1]],
    [[0, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 1], [1, 0]],
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [1, 1], [1, 0]],
  ];
  const flipWinding = (w < 0 ? 1 : 0) + (h < 0 ? 1 : 0) + (d < 0 ? 1 : 0);
  return buildFlatMesh(tris, uvs, flipWinding % 2 === 1, x, y, z, rx, ry, rz);
}

/**
 * Low-poly swept trapezoidal blade/wing/fin (12 triangles).
 * Base at y = 0 spans [-rootLen/2, +rootLen/2] in Z; tip at y = height spans
 * [-tipLen/2 + sweepZ, +tipLen/2 + sweepZ] in Z; thickness along X; then rotated (YXZ) and translated.
 */
export function fin(
  thickness: number,
  height: number,
  rootLen: number,
  tipLen: number,
  sweepZ: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): Geo {
  const ht = thickness * 0.5;
  const rLen = Math.max(0.002, Math.abs(rootLen));
  const tLen = Math.max(0.002, Math.abs(tipLen));
  const rz0 = -rLen * 0.5;
  const rz1 = rLen * 0.5;
  const tz0 = -tLen * 0.5 + sweepZ;
  const tz1 = tLen * 0.5 + sweepZ;

  const lbf: Vec3Tuple = [-ht, 0, rz0];
  const lbr: Vec3Tuple = [-ht, 0, rz1];
  const ltf: Vec3Tuple = [-ht, height, tz0];
  const ltr: Vec3Tuple = [-ht, height, tz1];
  const rbf: Vec3Tuple = [ht, 0, rz0];
  const rbr: Vec3Tuple = [ht, 0, rz1];
  const rtf: Vec3Tuple = [ht, height, tz0];
  const rtr: Vec3Tuple = [ht, height, tz1];

  const tris: [Vec3Tuple, Vec3Tuple, Vec3Tuple][] = [
    // Left side (-1, 0, 0)
    [lbf, lbr, ltr],
    [lbf, ltr, ltf],
    // Right side (+1, 0, 0)
    [rbr, rbf, rtf],
    [rbr, rtf, rtr],
    // Tip cap (0, +1, 0)
    [ltf, ltr, rtr],
    [ltf, rtr, rtf],
    // Base cap (0, -1, 0)
    [lbf, rbf, rbr],
    [lbf, rbr, lbr],
    // Leading edge (-Z)
    [rbf, lbf, ltf],
    [rbf, ltf, rtf],
    // Trailing edge (+Z)
    [lbr, rbr, rtr],
    [lbr, rtr, ltr],
  ];
  const qUv: [Vec2Tuple, Vec2Tuple, Vec2Tuple][] = [
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [1, 1], [0, 1]],
  ];
  const uvs: [Vec2Tuple, Vec2Tuple, Vec2Tuple][] = [
    ...qUv,
    ...qUv,
    ...qUv,
    ...qUv,
    ...qUv,
    ...qUv,
  ];
  const flipWinding = (thickness < 0 ? 1 : 0) + (height < 0 ? 1 : 0);
  return buildFlatMesh(tris, uvs, flipWinding % 2 === 1, x, y, z, rx, ry, rz);
}

/** Cylinder connecting (x1, y1, z1) to (x2, y2, z2) via quaternion alignment from +Y. */
export function strut(
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  radius: number,
  segs = 6
): Geo {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dy, dz);
  const g = new THREE.CylinderGeometry(radius, radius, Math.max(0.001, len), segs);
  if (len > 1e-6) {
    const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
    const q = new THREE.Quaternion();
    if (dir.y < -0.9999) {
      q.setFromAxisAngle(STRUT_FLIP_AXIS, Math.PI);
    } else {
      q.setFromUnitVectors(STRUT_UP, dir);
    }
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
  }
  g.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
  return g;
}

export function nozzleCollar(r: number, z: number, len = 0.22, segs = 12, x = 0, y = 0): Geo {
  return cyl(r + 0.04, Math.max(0.01, r - 0.02), len, segs, x, y, z, true);
}

/** Standard cockpit tub (lathe) shared by most models, tuned by the arguments. */
export function tub(p: PartSet, len: number, r: number, sx: number, sy: number, segs = 12): void {
  p.body.push(
    lathe(
      [
        [0.02, 0],
        [r * 0.55, len * 0.12],
        [r * 0.95, len * 0.35],
        [r, len * 0.6],
        [r * 0.82, len * 0.86],
        [r * 0.35, len],
      ],
      segs,
      -len * 0.5,
      sx,
      sy
    )
  );
}

function countGeoTriangles(g: Geo): number {
  if (g.index) return Math.floor(g.index.count / 3);
  const pos = g.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

export function countGeosTriangles(geos: Geo[]): number {
  let total = 0;
  for (const g of geos) total += countGeoTriangles(g);
  return total;
}

function countPartSetTriangles(p: PartSet): number {
  return (
    countGeosTriangles(p.body) +
    countGeosTriangles(p.accent) +
    countGeosTriangles(p.metal) +
    countGeosTriangles(p.glow)
  );
}

export function countModelTriangles(m: ModelParts): number {
  const rightEngineTris = countPartSetTriangles(m.engine);
  const engineTris = m.leftEngine
    ? rightEngineTris + countPartSetTriangles(m.leftEngine)
    : rightEngineTris * 2;
  return engineTris + countPartSetTriangles(m.cockpit) + countGeosTriangles(m.canopy);
}
