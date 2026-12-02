import * as THREE from 'three';

const CHUNK_LENGTH = 160;
const CHUNK_SEGS_Z = 52;
const CHUNK_SEGS_X = 26;
const HALF_WIDTH = 42;
const GATE_INTERVAL = 32;
const FLY_SPEED = 24;

/**
 * Periodic canyon centerline so chunks tile seamlessly end-to-end over CHUNK_LENGTH.
 */
function canyonCenterX(z: number): number {
  const k = (Math.PI * 2) / CHUNK_LENGTH;
  return Math.sin(z * k) * 5.2 + Math.cos(z * k * 2.0) * 2.4;
}

/**
 * Periodic deterministic ridge height for crisp faceted low-poly canyon walls.
 */
function ridgeNoise(x: number, z: number): number {
  const k = (Math.PI * 2) / CHUNK_LENGTH;
  const a = Math.sin(x * 0.27 + z * k * 3.0) * Math.cos(x * 0.14 - z * k * 2.0);
  const b = Math.sin(x * 0.53 - z * k * 5.0 + 1.4) * 0.5;
  const c = Math.cos(x * 0.19 + z * k * 4.0 + 2.7) * 0.35;
  return (a + b + c) * 0.5 + 0.5;
}

function sampleCanyonY(x: number, z: number): number {
  const cx = canyonCenterX(z);
  const dx = Math.abs(x - cx);
  // Wide central trench floor (~11m wide) rising into dramatic jagged canyon cliffs on left & right
  if (dx < 5.5) {
    return 0;
  }
  const t = THREE.MathUtils.clamp((dx - 5.5) / 14.0, 0, 1);
  const smoothWall = t * t * (3 - 2 * t);
  const outer = THREE.MathUtils.clamp((dx - 16.0) / 18.0, 0, 1);
  const n = ridgeNoise(x, z);
  const rawH = smoothWall * (4.2 + n * 13.5) + outer * (3.5 + n * 8.0);
  // Slight terracing for iconic vector trench-run silhouette
  return Math.round(rawH * 1.25) / 1.25;
}

/**
 * Proposition #2: "Vector Canyon Trench Run (Wireframe Flyby)" main menu backdrop.
 * Pure 3D hidden-line-removed wireframe canyon flight — zero track loaded at boot,
 * never disappears, and frames the always-centered menu card cleanly:
 * - Crisp glowing cyan 3D wireframe canyon walls rushing past on left and right
 * - Dark navy occluder mesh for clean hidden-line removal (no tangled back-face lines)
 * - Glowing amber wireframe checkpoint gate arches flying past around the screen edges
 * - Subtle distant vector speed streaks & horizon glow fading into deep navy fog
 */
export class MenuBackdrop {
  public readonly scene = new THREE.Scene();
  public readonly camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 260);

  private readonly chunks: THREE.Group[] = [];
  private readonly speedLines: THREE.LineSegments;
  private readonly speedLinePositions: Float32Array;
  private readonly speedLineCount = 48;

  private readonly disposableGeos: THREE.BufferGeometry[] = [];
  private readonly disposableMats: THREE.Material[] = [];

  private flyDist = 0;

  constructor() {
    const bgHex = 0x040812;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.0105);

    // Build shared tileable canyon chunk geometry (dark occluder + crisp cyan wireframe + amber floor centerlines)
    const { occluderGeo, wireGeo, floorTrackGeo, gateGeo } = this.buildChunkGeometries();

    const occluderMat = new THREE.MeshBasicMaterial({
      color: bgHex,
      polygonOffset: true,
      polygonOffsetFactor: 1.5,
      polygonOffsetUnits: 1.5,
    });
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    });
    const floorTrackMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
    });
    const gateMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.95,
    });
    this.disposableMats.push(occluderMat, wireMat, floorTrackMat, gateMat);

    // Two seamlessly tiling chunks leapfrogging forward
    for (let c = 0; c < 2; c++) {
      const group = new THREE.Group();
      const occMesh = new THREE.Mesh(occluderGeo, occluderMat);
      const wireLines = new THREE.LineSegments(wireGeo, wireMat);
      const trackLines = new THREE.LineSegments(floorTrackGeo, floorTrackMat);
      const gateLines = new THREE.LineSegments(gateGeo, gateMat);
      group.add(occMesh, wireLines, trackLines, gateLines);
      group.position.z = -c * CHUNK_LENGTH;
      this.scene.add(group);
      this.chunks.push(group);
    }

    // Subtle high-altitude vector speed streaks rushing overhead & flanking the trench
    const speedGeo = new THREE.BufferGeometry();
    this.speedLinePositions = new Float32Array(this.speedLineCount * 6);
    for (let i = 0; i < this.speedLineCount; i++) {
      this.resetSpeedLine(i, -Math.random() * 180);
    }
    speedGeo.setAttribute('position', new THREE.BufferAttribute(this.speedLinePositions, 3));
    const speedMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.34,
    });
    this.disposableGeos.push(speedGeo);
    this.disposableMats.push(speedMat);
    this.speedLines = new THREE.LineSegments(speedGeo, speedMat);
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);

    this.update(0, 0.016);
  }

  private buildChunkGeometries(): {
    occluderGeo: THREE.BufferGeometry;
    wireGeo: THREE.BufferGeometry;
    floorTrackGeo: THREE.BufferGeometry;
    gateGeo: THREE.BufferGeometry;
  } {
    const cols = CHUNK_SEGS_X + 1;
    const rows = CHUNK_SEGS_Z + 1;
    const positions = new Float32Array(cols * rows * 3);

    for (let iz = 0; iz < rows; iz++) {
      const z = -(iz / CHUNK_SEGS_Z) * CHUNK_LENGTH;
      const cx = canyonCenterX(z);
      for (let ix = 0; ix < cols; ix++) {
        // Non-uniform X distribution: denser near canyon rim & walls, clean flat corridor in center
        const u = (ix / CHUNK_SEGS_X) * 2 - 1; // [-1..1]
        const shaped = Math.sign(u) * Math.pow(Math.abs(u), 1.32);
        const x = cx + shaped * HALF_WIDTH;
        const y = sampleCanyonY(x, z);

        const idx = (iz * cols + ix) * 3;
        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
      }
    }

    // Triangle indices for hidden-line occluder mesh
    const triIndices: number[] = [];
    // Clean quad wireframe line indices (longitudinal + cross-section ribs — cleaner than diagonal triangulated soup)
    const wireVerts: number[] = [];

    for (let iz = 0; iz < CHUNK_SEGS_Z; iz++) {
      for (let ix = 0; ix < CHUNK_SEGS_X; ix++) {
        const a = iz * cols + ix;
        const b = a + 1;
        const c = (iz + 1) * cols + ix;
        const d = c + 1;

        triIndices.push(a, b, c, b, d, c);

        // Longitudinal segment (a -> c)
        wireVerts.push(
          positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2],
          positions[c * 3], positions[c * 3 + 1], positions[c * 3 + 2]
        );
        // Cross-section rib (a -> b)
        wireVerts.push(
          positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2],
          positions[b * 3], positions[b * 3 + 1], positions[b * 3 + 2]
        );
      }
      // Rightmost longitudinal edge
      const aRight = iz * cols + CHUNK_SEGS_X;
      const cRight = (iz + 1) * cols + CHUNK_SEGS_X;
      wireVerts.push(
        positions[aRight * 3], positions[aRight * 3 + 1], positions[aRight * 3 + 2],
        positions[cRight * 3], positions[cRight * 3 + 1], positions[cRight * 3 + 2]
      );
    }

    const occluderGeo = new THREE.BufferGeometry();
    occluderGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    occluderGeo.setIndex(triIndices);

    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));

    // Twin bright canyon floor racing edge rails + center dashed line
    const floorVerts: number[] = [];
    for (let iz = 0; iz < CHUNK_SEGS_Z; iz++) {
      const z0 = -(iz / CHUNK_SEGS_Z) * CHUNK_LENGTH;
      const z1 = -((iz + 1) / CHUNK_SEGS_Z) * CHUNK_LENGTH;
      const cx0 = canyonCenterX(z0);
      const cx1 = canyonCenterX(z1);

      // Left & right floor curb lines
      floorVerts.push(cx0 - 4.8, 0.06, z0, cx1 - 4.8, 0.06, z1);
      floorVerts.push(cx0 + 4.8, 0.06, z0, cx1 + 4.8, 0.06, z1);

      // Dashed centerline
      if (iz % 2 === 0) {
        floorVerts.push(cx0, 0.06, z0, cx1, 0.06, z1);
      }
    }
    const floorTrackGeo = new THREE.BufferGeometry();
    floorTrackGeo.setAttribute('position', new THREE.Float32BufferAttribute(floorVerts, 3));

    // Glowing amber wireframe checkpoint gate arches spaced cleanly along the trench
    const gateVerts: number[] = [];
    const gateCount = Math.floor(CHUNK_LENGTH / GATE_INTERVAL);
    for (let g = 0; g < gateCount; g++) {
      const gz = -(g * GATE_INTERVAL + GATE_INTERVAL * 0.5);
      const cx = canyonCenterX(gz);
      const wOuter = 6.2;
      const wTop = 4.4;
      const hMid = 6.2;
      const hTop = 8.4;
      const depth = 0.65;

      // Double-frame arch (front & back ring connected by struts for crisp 3D depth)
      for (const dz of [-depth * 0.5, depth * 0.5]) {
        const z = gz + dz;
        // Left pylon -> angled shoulder -> top crossbar -> right shoulder -> right pylon
        gateVerts.push(
          cx - wOuter, 0.05, z, cx - wOuter, hMid, z,
          cx - wOuter, hMid, z, cx - wTop, hTop, z,
          cx - wTop, hTop, z, cx + wTop, hTop, z,
          cx + wTop, hTop, z, cx + wOuter, hMid, z,
          cx + wOuter, hMid, z, cx + wOuter, 0.05, z
        );
      }

      // Struts linking front and back frames
      const zF = gz - depth * 0.5;
      const zB = gz + depth * 0.5;
      gateVerts.push(
        cx - wOuter, hMid, zF, cx - wOuter, hMid, zB,
        cx - wTop, hTop, zF, cx - wTop, hTop, zB,
        cx + wTop, hTop, zF, cx + wTop, hTop, zB,
        cx + wOuter, hMid, zF, cx + wOuter, hMid, zB
      );

      // Inner chevron accent ticks on the pylons
      for (const side of [-1, 1]) {
        const px = cx + side * wOuter;
        const inward = -side * 0.9;
        for (const cy of [2.2, 4.2]) {
          gateVerts.push(
            px, cy, gz, px + inward, cy + 0.55, gz,
            px + inward, cy + 0.55, gz, px, cy + 1.1, gz
          );
        }
      }
    }
    const gateGeo = new THREE.BufferGeometry();
    gateGeo.setAttribute('position', new THREE.Float32BufferAttribute(gateVerts, 3));

    this.disposableGeos.push(occluderGeo, wireGeo, floorTrackGeo, gateGeo);
    return { occluderGeo, wireGeo, floorTrackGeo, gateGeo };
  }

  private resetSpeedLine(index: number, zPos: number): void {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * (6 + Math.random() * 24);
    const y = 3.5 + Math.random() * 14;
    const len = 3.5 + Math.random() * 6.5;
    const i6 = index * 6;
    this.speedLinePositions[i6] = x;
    this.speedLinePositions[i6 + 1] = y;
    this.speedLinePositions[i6 + 2] = zPos;
    this.speedLinePositions[i6 + 3] = x;
    this.speedLinePositions[i6 + 4] = y;
    this.speedLinePositions[i6 + 5] = zPos - len;
  }

  public setSize(width: number, height: number): void {
    const aspect = Math.max(0.35, width / Math.max(1, height));
    this.camera.aspect = aspect;
    // Slightly wider FOV on portrait mobile so both canyon walls & amber gates frame the card
    this.camera.fov = aspect < 1.0 ? 74 : 60;
    this.camera.updateProjectionMatrix();
  }

  public update(elapsed: number, dt: number): void {
    this.flyDist = (this.flyDist + dt * FLY_SPEED) % CHUNK_LENGTH;

    // Position the two seamless canyon chunks so they glide smoothly past the camera
    this.chunks[0].position.z = this.flyDist;
    this.chunks[1].position.z = this.flyDist - CHUNK_LENGTH;

    // Sample the exact canyon centerline at the camera's current local Z along the repeating tile
    const localZ = -this.flyDist;
    const camX = canyonCenterX(localZ);
    const lookZ = localZ - 26;
    const lookX = canyonCenterX(lookZ);
    const slope = (lookX - camX) / 26;

    this.camera.position.set(
      camX,
      3.5 + Math.sin(elapsed * 0.85) * 0.16,
      0
    );
    this.camera.lookAt(lookX, 2.85, -26);
    // Gentle bank into canyon bends (never rotating!)
    this.camera.rotation.z += THREE.MathUtils.clamp(-slope * 0.22, -0.075, 0.075);

    // Advance subtle overhead vector speed streaks
    const pos = this.speedLinePositions;
    const dz = dt * FLY_SPEED * 1.45;
    for (let i = 0; i < this.speedLineCount; i++) {
      const i6 = i * 6;
      pos[i6 + 2] += dz;
      pos[i6 + 5] += dz;
      if (pos[i6 + 5] > 4) {
        this.resetSpeedLine(i, -165 - Math.random() * 40);
      }
    }
    (this.speedLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
  }
}
