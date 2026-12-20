import type { PodModificationId } from '../types';

/** One rival pod as the chase camera hears it this frame. */
export interface RivalEngineSound {
  id: string;
  /** Distance to the listener (m). */
  dist: number;
  /** Where it is to the listener: -1 = hard left, 1 = hard right. */
  pan: number;
  /** 1 = straight ahead of the listener, -1 = straight behind. */
  front: number;
  /** Closing speed (m/s): positive while the pod gets nearer. */
  closing: number;
  /** Average engine power, 0..1 (up to 2 on nitro). */
  power: number;
  speedMs: number;
  mod: PodModificationId;
}

export type EngineLoopKey = 'idle' | 'roar' | 'turbine' | 'max';
export type EngineLoopBuffers = Partial<Record<EngineLoopKey, AudioBuffer>>;

/** Rivals that can be heard at the same time (the nearest ones). */
export const RIVAL_VOICES = 4;
/** Pods further away than this are silent (m). */
export const RIVAL_HEARING_RANGE_M = 190;

const LOOPS: readonly EngineLoopKey[] = ['idle', 'roar', 'turbine', 'max'];
/** Loudness of a rival right alongside, next to the player's own engines. */
const VOICE_LEVEL = 0.62;
const SPEED_OF_SOUND = 343;
/** Released voices keep their loops for a moment, then stop costing anything. */
const VOICE_LINGER_SEC = 0.8;

/** How each mod's engines differ from the stock pod: pitch, turbine whine and full-power roar. */
const MOD_TONE: Record<PodModificationId, { pitch: number; whine: number; roar: number }> = {
  none: { pitch: 1, whine: 1, roar: 1 },
  nitro: { pitch: 1.04, whine: 0.9, roar: 1.25 },
  cooled: { pitch: 0.92, whine: 0.8, roar: 1.05 },
  flying: { pitch: 1.1, whine: 1.6, roar: 0.8 },
};

interface RivalVoice {
  id: string | null;
  sources: Partial<Record<EngineLoopKey, AudioBufferSourceNode>>;
  gains: Record<EngineLoopKey, GainNode>;
  filter: BiquadFilterNode;
  out: GainNode;
  panner: StereoPannerNode | null;
  /** Context time after which a released voice's loops are stopped. */
  stopAt: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Stable pitch per rival (0.88..1.12) so two pods side by side are told apart. */
function rivalPitch(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return 0.88 + (((h >>> 0) % 1000) / 1000) * 0.24;
}

/** Loudness over distance: full alongside, about half at 25 m, gone at the hearing range. */
export function rivalDistanceGain(dist: number): number {
  const near = 1 / (1 + Math.pow(Math.max(0, dist - 5) / 20, 1.35));
  return near * (1 - smoothstep(RIVAL_HEARING_RANGE_M * 0.6, RIVAL_HEARING_RANGE_M, dist));
}

/**
 * Engine sound of the rivals around the player: the nearest few pods get a voice built from the
 * player's engine loops, placed left / right of the camera, duller and quieter with distance,
 * with a pitch that follows throttle and speed and bends as the pod goes by (Doppler).
 */
export class RivalEngineAudio {
  private readonly voices: RivalVoice[] = [];
  private buffers: EngineLoopBuffers = {};
  private ready = false;

  constructor(
    private readonly ctx: AudioContext,
    output: AudioNode
  ) {
    // Keeps a pack on the starting grid from drowning the player's own engines
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.006;
    limiter.release.value = 0.2;
    limiter.connect(output);
    for (let i = 0; i < RIVAL_VOICES; i++) this.voices.push(this.createVoice(limiter));
  }

  public setBuffers(buffers: EngineLoopBuffers): void {
    this.buffers = buffers;
    this.ready = Boolean(buffers.roar);
  }

  /** Call every frame with the audible rivals, nearest first (empty = silence). */
  public update(sounds: readonly RivalEngineSound[]): void {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (v.id !== null && !sounds.some((s) => s.id === v.id)) {
        v.id = null;
        v.stopAt = now + VOICE_LINGER_SEC;
        v.out.gain.setTargetAtTime(0, now, 0.08);
      } else if (v.id === null && v.sources.roar && now > v.stopAt) {
        this.stopLoops(v);
      }
    }
    const n = Math.min(sounds.length, this.voices.length);
    for (let i = 0; i < n; i++) {
      const s = sounds[i];
      let voice = this.voices.find((v) => v.id === s.id);
      const fresh = !voice;
      if (!voice) {
        // The free voice that has been fading out longest
        for (const v of this.voices) if (v.id === null && (!voice || v.stopAt < voice.stopAt)) voice = v;
        if (!voice) return;
        voice.id = s.id;
        this.startLoops(voice);
      }
      this.tune(voice, s, now, fresh ? 0.001 : 0.05);
    }
  }

  private tune(v: RivalVoice, s: RivalEngineSound, now: number, ease: number): void {
    const p = clamp(s.power, 0, 1);
    const over = clamp(s.power - 1, 0, 1);
    const speed = clamp(s.speedMs / 90, 0, 1.4);
    const tone = MOD_TONE[s.mod];
    const doppler = clamp(1 + s.closing / SPEED_OF_SOUND, 0.78, 1.28);
    const pitch = rivalPitch(s.id) * tone.pitch * doppler;

    const set = (param: AudioParam | undefined, value: number): void => {
      param?.setTargetAtTime(value, now, ease);
    };
    set(v.gains.idle.gain, 0.3 - 0.16 * p);
    set(v.gains.roar.gain, 0.05 + 0.68 * Math.pow(p, 0.8) + 0.2 * over);
    set(v.gains.turbine.gain, (0.03 + 0.42 * smoothstep(0.14, 0.95, p) * (0.75 + 0.3 * speed) + 0.2 * over) * tone.whine);
    set(v.gains.max.gain, (0.6 * smoothstep(0.38, 1, p) + 0.5 * over) * tone.roar);
    set(v.sources.idle?.playbackRate, pitch * (0.86 + 0.42 * p + 0.1 * speed));
    set(v.sources.roar?.playbackRate, pitch * (0.76 + 0.38 * p + 0.14 * speed + 0.16 * over));
    set(v.sources.turbine?.playbackRate, pitch * (0.72 + 0.46 * p + 0.2 * speed + 0.22 * over));
    set(v.sources.max?.playbackRate, pitch * (0.86 + 0.24 * p + 0.1 * speed + 0.18 * over));

    // Air swallows the highs with distance; pods behind the camera sound duller as well.
    const open = (900 + 5600 * Math.pow(p, 0.78) + 1400 * speed) * Math.exp(-s.dist / 85);
    set(v.filter.frequency, clamp(open * (s.front < 0 ? 1 + 0.35 * s.front : 1), 260, 9000));
    if (v.panner) set(v.panner.pan, clamp(s.pan, -0.92, 0.92));
    v.out.gain.setTargetAtTime(VOICE_LEVEL * rivalDistanceGain(s.dist), now, 0.06);
  }

  private createVoice(output: AudioNode): RivalVoice {
    const ctx = this.ctx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    filter.Q.value = 0.6;
    const out = ctx.createGain();
    out.gain.value = 0;
    const gains = {
      idle: ctx.createGain(),
      roar: ctx.createGain(),
      turbine: ctx.createGain(),
      max: ctx.createGain(),
    };
    for (const key of LOOPS) {
      gains[key].gain.value = 0;
      gains[key].connect(filter);
    }
    filter.connect(out);
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      out.connect(panner);
      panner.connect(output);
    } else {
      out.connect(output);
    }
    return { id: null, sources: {}, gains, filter, out, panner, stopAt: 0 };
  }

  private startLoops(v: RivalVoice): void {
    for (const key of LOOPS) {
      const buffer = this.buffers[key];
      if (!buffer || v.sources[key]) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(v.gains[key]);
      // Random phase, so pods never play the same loop in step
      src.start(this.ctx.currentTime, Math.random() * buffer.duration);
      v.sources[key] = src;
    }
  }

  private stopLoops(v: RivalVoice): void {
    for (const key of LOOPS) {
      const src = v.sources[key];
      if (!src) continue;
      src.stop();
      src.disconnect();
    }
    v.sources = {};
  }
}
