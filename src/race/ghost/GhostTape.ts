import * as THREE from 'three';
import type { PodModificationId } from '../../types';

/**
 * A recorded run, sampled from the 120 Hz physics at 30 Hz. The file holds poses instead of inputs
 * because trigonometry differs in the last digits between browsers: re-simulating inputs could end
 * up in a wall on another machine, while a tape always shows the run that was driven.
 */
export const TAPE_HZ = 30;
const MAGIC = 0x31474750; // "PGG1"
const HEADER_BYTES = 36;
const SAMPLE_BYTES = 15;
const POS_STEP = 1 / 200;
const ANGLE_STEP = Math.PI / 32767;
const POWER_STEP = 1 / 60;
const MODS: readonly PodModificationId[] = ['none', 'nitro', 'cooled', 'flying'];

export interface GhostSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Engine power, -0.3..1 (up to 2 on nitro). */
  left: number;
  right: number;
  nitro: boolean;
  coolant: boolean;
}

export interface GhostPose {
  readonly pos: THREE.Vector3;
  readonly rot: THREE.Euler;
  left: number;
  right: number;
  nitro: boolean;
  coolant: boolean;
}

export function newGhostPose(): GhostPose {
  return {
    pos: new THREE.Vector3(),
    rot: new THREE.Euler(0, 0, 0, 'YXZ'),
    left: 0,
    right: 0,
    nitro: false,
    coolant: false,
  };
}

function wrapAngle(a: number): number {
  return a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
}

export function encodeGhostTape(
  mod: PodModificationId,
  goldMs: number,
  finishMs: number,
  samples: readonly GhostSample[]
): Uint8Array {
  const bytes = new Uint8Array(HEADER_BYTES + samples.length * SAMPLE_BYTES);
  const v = new DataView(bytes.buffer);
  v.setUint32(0, MAGIC, true);
  v.setUint8(4, TAPE_HZ);
  v.setUint8(5, MODS.indexOf(mod));
  v.setUint16(6, samples.length, true);
  v.setUint32(8, goldMs, true);
  v.setFloat64(16, finishMs, true);
  const quantize = (s: GhostSample): number[] => [s.x, s.y, s.z].map((c) => Math.round(c / POS_STEP));
  let prev = quantize(samples[0]);
  prev.forEach((q, i) => v.setInt32(24 + i * 4, q, true));
  samples.forEach((s, i) => {
    let o = HEADER_BYTES + i * SAMPLE_BYTES;
    const cur = quantize(s);
    for (let a = 0; a < 3; a++, o += 2) {
      const d = cur[a] - prev[a];
      if (Math.abs(d) > 32767) throw new Error(`Ghost moved ${d * POS_STEP} m between samples`);
      v.setInt16(o, d, true);
    }
    prev = cur;
    for (const angle of [s.yaw, s.pitch, s.roll]) {
      v.setInt16(o, Math.round(wrapAngle(angle) / ANGLE_STEP), true);
      o += 2;
    }
    v.setInt8(o, Math.round(s.left / POWER_STEP));
    v.setInt8(o + 1, Math.round(s.right / POWER_STEP));
    v.setUint8(o + 2, (s.nitro ? 1 : 0) | (s.coolant ? 2 : 0));
  });
  return bytes;
}

export class GhostTape {
  private constructor(
    public readonly mod: PodModificationId,
    /** Gold time the run was tuned for: a tape from before a medal change must not be shown. */
    public readonly goldMs: number,
    public readonly finishMs: number,
    private readonly samples: readonly GhostSample[]
  ) {}

  /** Null for anything that is not a ghost tape (a missing file may come back as an HTML page). */
  public static decode(buffer: ArrayBuffer): GhostTape | null {
    if (buffer.byteLength < HEADER_BYTES) return null;
    const v = new DataView(buffer);
    const count = v.getUint16(6, true);
    if (v.getUint32(0, true) !== MAGIC || v.getUint8(4) !== TAPE_HZ) return null;
    if (count < 2 || buffer.byteLength !== HEADER_BYTES + count * SAMPLE_BYTES) return null;
    const at = [v.getInt32(24, true), v.getInt32(28, true), v.getInt32(32, true)];
    const samples: GhostSample[] = [];
    for (let i = 0; i < count; i++) {
      const o = HEADER_BYTES + i * SAMPLE_BYTES;
      for (let a = 0; a < 3; a++) at[a] += v.getInt16(o + a * 2, true);
      const flags = v.getUint8(o + 14);
      samples.push({
        x: at[0] * POS_STEP,
        y: at[1] * POS_STEP,
        z: at[2] * POS_STEP,
        yaw: v.getInt16(o + 6, true) * ANGLE_STEP,
        pitch: v.getInt16(o + 8, true) * ANGLE_STEP,
        roll: v.getInt16(o + 10, true) * ANGLE_STEP,
        left: v.getInt8(o + 12) * POWER_STEP,
        right: v.getInt8(o + 13) * POWER_STEP,
        nitro: (flags & 1) !== 0,
        coolant: (flags & 2) !== 0,
      });
    }
    return new GhostTape(MODS[v.getUint8(5)] ?? 'none', v.getUint32(8, true), v.getFloat64(16, true), samples);
  }

  /** End of the recording, a moment past the finish line. */
  public get endMs(): number {
    return ((this.samples.length - 1) * 1000) / TAPE_HZ;
  }

  /** Pose at a race clock time, smooth between samples (Catmull-Rom position, linear angles). */
  public poseAt(ms: number, out: GhostPose): GhostPose {
    const s = this.samples;
    const last = s.length - 1;
    const f = Math.min(last, Math.max(0, (ms * TAPE_HZ) / 1000));
    const i = Math.min(last - 1, Math.floor(f));
    const u = f - i;
    const a = s[i];
    const b = s[i + 1];
    const p = s[Math.max(0, i - 1)];
    const n = s[Math.min(last, i + 2)];
    const curve = (c0: number, c1: number, c2: number, c3: number): number =>
      c1 + 0.5 * u * (c2 - c0 + u * (2 * c0 - 5 * c1 + 4 * c2 - c3 + u * (3 * (c1 - c2) + c3 - c0)));
    out.pos.set(curve(p.x, a.x, b.x, n.x), curve(p.y, a.y, b.y, n.y), curve(p.z, a.z, b.z, n.z));
    const turn = (from: number, to: number): number => from + wrapAngle(to - from) * u;
    out.rot.set(turn(a.pitch, b.pitch), turn(a.yaw, b.yaw), turn(a.roll, b.roll), 'YXZ');
    out.left = a.left + (b.left - a.left) * u;
    out.right = a.right + (b.right - a.right) * u;
    out.nitro = a.nitro;
    out.coolant = a.coolant;
    return out;
  }
}
