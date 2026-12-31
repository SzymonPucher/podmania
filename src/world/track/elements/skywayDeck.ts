import * as THREE from 'three';
import type { TrackBuilder } from '../../TrackBuilder';
import { smooth01 } from '../trackMath';

/** Sweep the deck fascia along the banked road. The brass lip, inset lamps and
 * ribbed underside all taper into the same ends, outside the open drop edge. */
export function buildSkywayDeck(ctx: TrackBuilder): void {
  const { slices } = ctx;
  const metal = ctx.trackMat(new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: .48, roughness: .38, side: THREE.DoubleSide,
    normalMap: ctx.rockKit?.sand.normalMap ?? null, normalScale: new THREE.Vector2(.26, .26),
  }));
  const lamp = ctx.trackMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(.32, 1.65, 2.45), side: THREE.DoubleSide,
  }));
  const ribs: THREE.Matrix4[] = [], markers: THREE.Matrix4[] = [];
  const obj = new THREE.Object3D();
  const profile = [
    [-.12, -.04, 0x273b57], [.16, .12, 0x314663], [.28, .23, 0xffc15c],
    [.58, .36, 0xd98933], [.68, .35, 0x213451], [.76, .35, 0x142738],
    [.94, .42, 0x163252], [1.12, .55, 0x22334b], [1.42, .62, 0xffc274],
    [1.61, .49, 0xb37440], [1.78, .13, 0x344468], [1.45, -.62, 0x1e2d49],
    [.27, -2.35, 0x253650], [-1.6, -3.64, 0x15243a],
  ];
  const width = profile.length;
  for (let i = 0; i < slices.length;) {
    if (slices[i].feature !== 'bridge_deck') { i++; continue; }
    const start = i;
    while (i < slices.length && slices[i].feature === 'bridge_deck') i++;
    if (i - start < 3) continue;
    for (const side of [-1, 1]) {
      const pos: number[] = [], rgb: number[] = [], uv: number[] = [];
      const faces: number[] = [], lights: number[] = [];
      for (let r = start; r < i; r++) {
        const s = slices[r];
        const w = s.canyonWidth * .5;
        const fade = smooth01(Math.min(r - start, i - 1 - r) / 3);
        const y = s.center.y + side * w * Math.tan(s.bankingRad);
        const edge = s.center.clone().addScaledVector(s.right, side * w);
        for (let c = 0; c < width; c++) {
          const [dx, dy, color] = profile[c];
          const d = dx * side * fade;
          pos.push(edge.x + d * s.right.x, y + fade * dy, edge.z + d * s.right.z);
          new THREE.Color(color).toArray(rgb, rgb.length);
          uv.push(c / width, s.distance / 8);
          if (c === width - 1 || r === start) continue;
          const a = (r - start - 1) * width + c, b = a + width;
          const indices = c === 5 ? lights : faces;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
        if (fade < 1 || (r - start) % 3) continue;
        obj.rotation.set(0, Math.atan2(-s.right.z, s.right.x), side * .76, 'YXZ');
        obj.position.copy(edge).addScaledVector(s.right, side * .27);
        obj.position.y = y - 1.32;
        obj.updateMatrix();
        ribs.push(obj.matrix.clone());
        obj.rotation.z = s.bankingRad;
        obj.position.copy(edge).addScaledVector(s.right, side * 1.28);
        obj.position.y = y + .62;
        obj.updateMatrix();
        markers.push(obj.matrix.clone());
      }
      const geo = ctx.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(faces.concat(lights));
      geo.addGroup(0, faces.length, 0);
      geo.addGroup(faces.length, lights.length, 1);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, [metal, lamp]);
      mesh.name = 'skyway-fascia';
      mesh.receiveShadow = true;
      ctx.group.add(mesh);
    }
  }
  const rib = ctx.trackGeo(new THREE.BoxGeometry(4.5, .49, .85));
  const brace = ctx.trackMat(new THREE.MeshStandardMaterial({ color: 0xb88559, metalness: .5 }));
  ctx.createInstancedMesh(rib, brace, ribs);
  ctx.createInstancedMesh(ctx.trackGeo(new THREE.BoxGeometry(.23, .12, 1.8)), lamp, markers);
}
