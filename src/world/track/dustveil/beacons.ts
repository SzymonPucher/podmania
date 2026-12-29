import * as THREE from 'three';
import type { TrackBuilder } from '../../TrackBuilder';
import { floorY } from './terrain';

/** Paired lights sit outside the racing line. Gold counts down to a drop,
 * turquoise leads out of the landing. The finish has a double chequer. */
export function buildBeacons(ctx: TrackBuilder): THREE.InstancedMesh[] {
  const box = ctx.trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const steel = ctx.trackMat(new THREE.MeshStandardMaterial({ metalness: .34, roughness: .49 }));
  const light = ctx.trackMat(new THREE.MeshBasicMaterial());
  const frame: THREE.Matrix4[] = [], lamps: THREE.Matrix4[] = [];
  const paint: THREE.Color[] = [], lights: THREE.Color[] = [];
  const transform = new THREE.Object3D();
  const origin = new THREE.Vector3();
  const right = new THREE.Vector3();
  const gold = new THREE.Color(0xffaf47).multiplyScalar(3.1);
  const cyan = new THREE.Color(0x5bfcff).multiplyScalar(2.4);
  const white = new THREE.Color(0xfff5dc).multiplyScalar(1.7);
  const bronze = new THREE.Color(0xa56543);
  const dark = new THREE.Color(0x393040);

  function part(x: number, y: number, w: number, h: number, depth: number,
                color: THREE.Color, lit = false): void {
    transform.position.copy(origin).addScaledVector(right, x);
    transform.position.y += y;
    transform.rotation.set(0, Math.atan2(-right.z, right.x), 0);
    transform.scale.set(w, h, depth);
    transform.updateMatrix();
    (lit ? lamps : frame).push(transform.matrix.clone());
    (lit ? lights : paint).push(color);
  }

  for (const cp of [ctx.startSlice, ...ctx.checkpoints]) {
    const pos = 'position' in cp ? cp.position : cp.center;
    const finish = 'isFinish' in cp && cp.isFinish;
    const span = cp.canyonWidth * .5 - .7;
    right.set(-cp.tangent.z, 0, cp.tangent.x).normalize();
    const row = ctx.findNearestSlice(pos.x, pos.z, pos.y);
    for (const side of [-1, 1]) {
      origin.copy(pos);
      const x = side * span;
      origin.y = floorY(row, x);
      const height = finish ? 18 : 8.6;
      part(x, height / 2 - .45, .8, height + 1.2, 1.2, dark);
      part(x, .65, 1.1, 2.4, 1.5, bronze);
      part(x, height - .3, 1.02, .76, 1.42, finish ? gold : white, true);
      part(x - side * .41, height * .54, .16, height * .65, 1.26, finish ? gold : cyan, true);
      for (let j = 0; j < 3; j++) {
        part(x, height - 1.4 - .42 * j, .99, .21, 1.26, bronze);
      }
    }
    if (finish) {
      origin.copy(pos);
      part(0, 17.5, span * 2 + 1, 2.5, .65, dark);
      part(0, 16.3, span * 2, .14, .8, gold, true);
      const size = span * 2 / 42;
      for (let i = 0; i < 42; i++) {
        part((i + .5) * size - span, 17.1 + (i % 2) * size, size, size, .75, white, true);
      }
    }
  }

  for (const [i, s] of ctx.slices.entries()) {
    const launch = s.feature === 'cliff_drop' || s.feature === 'jump_lip';
    if (!launch && s.feature !== 'landing_slope') continue;
    if (i % 4 !== 0 && ctx.slices[i + 1]?.feature === s.feature) continue;
    right.copy(s.right);
    for (const side of [-1, 1]) {
      const x = (s.canyonWidth * .5 - .48) * side;
      origin.copy(s.center);
      origin.y = floorY(s, x);
      part(x, .66, .47, 2.6, .69, dark);
      part(x, 1.78, .61, .57, .81, launch ? gold : cyan, true);
    }
  }

  return [frame, lamps].map((transforms, k) => {
    const mesh = new THREE.InstancedMesh(box, k ? light : steel, transforms.length);
    transforms.forEach((m, j) => {
      mesh.setMatrixAt(j, m);
      mesh.setColorAt(j, k ? lights[j] : paint[j]);
    });
    ctx.group.add(mesh);
    return mesh;
  });
}
