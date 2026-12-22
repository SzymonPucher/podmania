import { RivalEngineAudio, type RivalEngineSound } from './RivalEngineAudio';

export type CollisionSoundKind = 'ground' | 'wall' | 'object' | 'generic';

type AudioAssetKey =
  | 'idle'
  | 'roar'
  | 'turbine'
  | 'max'
  | 'spooldown'
  | 'cutoff'
  | 'spoolup'
  | 'vector_boost'
  | 'collision_object'
  | 'collision_ground'
  | 'collision_wall'
  | 'collision_heavy'
  | 'collision_debris';

const AUDIO_ASSET_URLS: Record<AudioAssetKey, string> = {
  idle: './audio/thrusters/thruster_idle.wav',
  roar: './audio/thrusters/thruster_roar.wav',
  turbine: './audio/thrusters/thruster_turbine.wav',
  max: './audio/thrusters/thruster_max.wav',
  spooldown: './audio/thrusters/thruster_spooldown.wav',
  cutoff: './audio/thrusters/thruster_cutoff.wav',
  spoolup: './audio/thrusters/thruster_spoolup.wav',
  vector_boost: './audio/thrusters/thruster_vector_boost.wav',
  collision_object: './audio/collisions/collision_object.wav',
  collision_ground: './audio/collisions/collision_ground.wav',
  collision_wall: './audio/collisions/collision_wall.wav',
  collision_heavy: './audio/collisions/collision_heavy.wav',
  collision_debris: './audio/collisions/collision_debris.wav',
};

const IMPACT_COOLDOWN_MS: Record<CollisionSoundKind, number> = {
  wall: 110,
  object: 85,
  ground: 80,
  generic: 70,
};

const LOOP_KEYS = ['idle', 'roar', 'turbine', 'max'] as const;
type LoopKey = (typeof LOOP_KEYS)[number];

/** Ipsilateral (same-ear) vs contralateral (opposite-ear) stereo bleed gains */
export const THRUSTER_SAME_EAR_GAIN = 1.0;
export const THRUSTER_CROSS_EAR_GAIN = 0.2;

const MASTER_GAIN_UNMUTED = 0.48;
const MUSIC_DIR = './audio/music/';
const MENU_MUSIC_URL = `${MUSIC_DIR}menu.mp3`;
const RACE_MUSIC_TRACK_COUNT = 11;
const RACE_MUSIC_URLS: readonly string[] = Array.from(
  { length: RACE_MUSIC_TRACK_COUNT },
  (_, i) => `${MUSIC_DIR}race_${String(i + 1).padStart(2, '0')}.mp3`
);
const MUSIC_GAIN = 0.55;
const MUSIC_SWITCH_FADE_SEC = 0.5;

type MusicMode = 'off' | 'menu' | 'race';

interface ActiveOneShot {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

interface ThrusterTransitionState {
  prevAbsP: number;
  recentPeak: number;
  wasAtZero: boolean;
  lastUpdateTime: number;
  lastSpooldownTime: number;
  lastCutoffTime: number;
  lastSpoolupTime: number;
  activeSpooldown: ActiveOneShot | null;
  activeCutoff: ActiveOneShot | null;
  activeSpoolup: ActiveOneShot | null;
}

interface ThrusterVoice {
  side: 'left' | 'right';
  detune: number;
  offsets: Record<LoopKey, number>;
  loopSources: Partial<Record<LoopKey, AudioBufferSourceNode>>;
  loopGains: Record<LoopKey, GainNode>;
  toneFilter: BiquadFilterNode;
  rumbleEQ: BiquadFilterNode;
  presenceEQ: BiquadFilterNode;
  voiceMasterGain: GainNode;
  oneShotFilter: BiquadFilterNode;
  stereoBus: GainNode;
  transition: ThrusterTransitionState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxVolume = 0.8;
  private musicVolume = 0.5;
  private thrusterOutGain: GainNode | null = null;
  private thrusterLimiter: DynamicsCompressorNode | null = null;
  private stereoMerger: ChannelMergerNode | null = null;

  private leftVoice: ThrusterVoice | null = null;
  private rightVoice: ThrusterVoice | null = null;
  private wasEngineActive = false;
  private rivalAudio: RivalEngineAudio | null = null;

  private damperGain: GainNode | null = null;
  private damperFilter: BiquadFilterNode | null = null;

  private musicAudio: HTMLAudioElement | null = null;
  private musicGain: GainNode | null = null;
  private musicMode: MusicMode = 'off';
  private musicPaused = false;
  private musicTrackUrl: string | null = null;
  private pendingMusicUrl: string | null = null;
  private raceMusicQueue: string[] = [];
  private musicStopTimer: number | null = null;
  private musicSwitchTimer: number | null = null;

  private rawBuffersPromise: Promise<Partial<Record<AudioAssetKey, ArrayBuffer>>> | null = null;
  private decodedBuffers: Partial<Record<AudioAssetKey, AudioBuffer>> = {};
  private buffersReady = false;
  private decodeStarted = false;

  private lastImpactTimeByKind: Record<CollisionSoundKind, number> = {
    ground: 0,
    wall: 0,
    object: 0,
    generic: 0,
  };
  private muted = false;
  private initialized = false;

  constructor() {
    this.startPrefetch();
  }

  private startPrefetch(): void {
    if (this.rawBuffersPromise || typeof fetch === 'undefined') return;
    const entries = Object.entries(AUDIO_ASSET_URLS) as [AudioAssetKey, string][];
    this.rawBuffersPromise = Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return [key, undefined] as const;
          const buf = await resp.arrayBuffer();
          return [key, buf] as const;
        } catch {
          return [key, undefined] as const;
        }
      })
    ).then((pairs) => {
      const result: Partial<Record<AudioAssetKey, ArrayBuffer>> = {};
      for (const [key, buf] of pairs) {
        if (buf) result[key] = buf;
      }
      return result;
    });
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.decodeStarted) {
        void this.loadAndStartThrusterBuffers();
      }
      if (
        this.wantsMusic() &&
        this.musicAudio?.paused &&
        this.musicSwitchTimer === null &&
        this.musicStopTimer === null
      ) {
        this.syncMusic();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : MASTER_GAIN_UNMUTED;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.masterGain);
    this.rivalAudio = new RivalEngineAudio(this.ctx, this.sfxGain);

    this.initMusicGraph();

    // Stereo Matrix Merger (Channel 0 = Left Ear, Channel 1 = Right Ear)
    this.stereoMerger = this.ctx.createChannelMerger(2);

    this.thrusterLimiter = this.ctx.createDynamicsCompressor();
    this.thrusterLimiter.threshold.value = -4;
    this.thrusterLimiter.knee.value = 10;
    this.thrusterLimiter.ratio.value = 4;
    this.thrusterLimiter.attack.value = 0.004;
    this.thrusterLimiter.release.value = 0.12;

    this.thrusterOutGain = this.ctx.createGain();
    this.thrusterOutGain.gain.value = 0.85;

    this.stereoMerger.connect(this.thrusterLimiter);
    this.thrusterLimiter.connect(this.thrusterOutGain);
    this.thrusterOutGain.connect(this.sfxGain);

    this.leftVoice = this.createThrusterVoice('left', 0.988, {
      idle: 0.0,
      roar: 0.0,
      turbine: 0.0,
      max: 0.0,
    });
    this.rightVoice = this.createThrusterVoice('right', 1.012, {
      idle: 0.47,
      roar: 0.39,
      turbine: 0.53,
      max: 0.41,
    });

    // Auxiliary damper / cryo-coolant / boost hiss layer
    const noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
    const damperNoise = this.ctx.createBufferSource();
    damperNoise.buffer = noiseBuffer;
    damperNoise.loop = true;

    this.damperFilter = this.ctx.createBiquadFilter();
    this.damperFilter.type = 'bandpass';
    this.damperFilter.frequency.value = 420;
    this.damperFilter.Q.value = 1.6;

    this.damperGain = this.ctx.createGain();
    this.damperGain.gain.value = 0;

    damperNoise.connect(this.damperFilter);
    this.damperFilter.connect(this.damperGain);
    this.damperGain.connect(this.sfxGain);
    damperNoise.start();

    this.initialized = true;
    void this.loadAndStartThrusterBuffers();
    this.syncMusic();
  }

  private async loadAndStartThrusterBuffers(): Promise<void> {
    if (this.decodeStarted || !this.ctx) return;
    this.decodeStarted = true;
    this.startPrefetch();
    if (!this.rawBuffersPromise) return;

    try {
      const rawMap = await this.rawBuffersPromise;
      if (!this.ctx) return;
      const keys = Object.keys(rawMap) as AudioAssetKey[];
      await Promise.all(
        keys.map(async (key) => {
          const raw = rawMap[key];
          if (!raw || !this.ctx) return;
          try {
            // slice(0) protects against detached ArrayBuffers if called repeatedly
            this.decodedBuffers[key] = await this.ctx.decodeAudioData(raw.slice(0));
          } catch {
            /* ignore decode failure for individual asset */
          }
        })
      );

      this.buffersReady = LOOP_KEYS.every((k) => Boolean(this.decodedBuffers[k]));
      if (this.leftVoice) this.startVoiceLoops(this.leftVoice);
      if (this.rightVoice) this.startVoiceLoops(this.rightVoice);
      this.rivalAudio?.setBuffers(this.decodedBuffers);
    } catch {
      /* ignore asset loading errors */
    }
  }

  private startVoiceLoops(voice: ThrusterVoice): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const key of LOOP_KEYS) {
      const buf = this.decodedBuffers[key];
      if (!buf || voice.loopSources[key]) continue;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = buf.duration;
      src.playbackRate.setValueAtTime(voice.detune, now);
      src.connect(voice.loopGains[key]);
      const offsetSec = (voice.offsets[key] * buf.duration) % buf.duration;
      src.start(now, offsetSec);
      voice.loopSources[key] = src;
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : MASTER_GAIN_UNMUTED,
        this.ctx.currentTime,
        0.03
      );
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = clamp(volume, 0, 1);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = clamp(volume, 0, 1);
    if (this.musicGain && this.ctx && this.wantsMusic() && this.musicSwitchTimer === null) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.musicVolume * MUSIC_GAIN, now, 0.02);
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public suspend(): void {
    this.wasEngineActive = false;
    if (this.musicAudio && !this.musicAudio.paused) {
      this.musicAudio.pause();
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.leftVoice) this.resetVoiceTransitionState(this.leftVoice, 0, now);
      if (this.rightVoice) this.resetVoiceTransitionState(this.rightVoice, 0, now);
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {
          /* ignore */
        });
      }
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        /* ignore */
      });
    }
    if (this.wantsMusic() && this.musicAudio && this.musicAudio.paused && this.musicTrackUrl) {
      void this.musicAudio.play().catch(() => {
        /* ignore */
      });
    }
  }

  private wantsMusic(): boolean {
    return this.musicMode !== 'off' && !this.musicPaused;
  }

  private clearMusicTimers(): void {
    if (this.musicStopTimer !== null) {
      window.clearTimeout(this.musicStopTimer);
      this.musicStopTimer = null;
    }
    if (this.musicSwitchTimer !== null) {
      window.clearTimeout(this.musicSwitchTimer);
      this.musicSwitchTimer = null;
      this.pendingMusicUrl = null;
    }
  }

  private initMusicGraph(): void {
    if (!this.ctx || !this.masterGain || this.musicAudio) return;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.addEventListener('ended', () => {
      // Race tracks do not loop: roll straight into the next shuffled track.
      if (this.musicMode === 'race' && this.wantsMusic()) {
        this.playMusicTrack(this.nextRaceTrackUrl(), false, 0.4);
      }
    });

    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.masterGain);

    const source = this.ctx.createMediaElementSource(audio);
    source.connect(gain);

    this.musicAudio = audio;
    this.musicGain = gain;
  }

  /** Shuffle-bag playlist: every race track plays once before any repeats. */
  private nextRaceTrackUrl(): string {
    if (this.raceMusicQueue.length === 0) {
      const bag = [...RACE_MUSIC_URLS];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // Avoid replaying the track that just finished when the bag refills.
      if (bag.length > 1 && bag[bag.length - 1] === this.musicTrackUrl) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
      this.raceMusicQueue = bag;
    }
    return this.raceMusicQueue.pop() ?? RACE_MUSIC_URLS[0];
  }

  private musicTargetGain(): number {
    return Math.max(0.0001, this.musicVolume * MUSIC_GAIN);
  }

  private rampMusicGain(target: number, durationSec: number, fromSilence = false): void {
    if (!this.musicGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const param = this.musicGain.gain;
    param.cancelScheduledValues(now);
    param.setValueAtTime(fromSilence ? 0.0001 : Math.max(0.0001, param.value), now);
    param.linearRampToValueAtTime(target, now + durationSec);
  }

  private playMusicTrack(url: string, loop: boolean, fadeInSec: number): void {
    const audio = this.musicAudio;
    if (!audio) return;
    this.clearMusicTimers();
    audio.loop = loop;
    if (this.musicTrackUrl !== url) {
      audio.src = url;
      this.musicTrackUrl = url;
    } else {
      audio.currentTime = 0;
    }
    this.rampMusicGain(this.musicTargetGain(), fadeInSec, true);
    void audio.play().catch(() => {
      /* autoplay blocked until the next interaction; unlock() retries */
    });
  }

  /** Brings the music element in line with the wanted mode (menu / race / silent). */
  private syncMusic(fadeOutSec = MUSIC_SWITCH_FADE_SEC): void {
    const audio = this.musicAudio;
    if (!audio || !this.ctx) return;

    if (!this.wantsMusic()) {
      this.clearMusicTimers();
      if (audio.paused) return;
      this.rampMusicGain(0.0001, fadeOutSec);
      this.musicStopTimer = window.setTimeout(() => {
        this.musicStopTimer = null;
        if (!this.wantsMusic() && !audio.paused) audio.pause();
      }, Math.ceil(fadeOutSec * 1000) + 40);
      return;
    }

    const isRaceUrl = (url: string | null): url is string =>
      url !== null && RACE_MUSIC_URLS.includes(url);
    let url: string;
    if (this.musicMode === 'menu') {
      url = MENU_MUSIC_URL;
    } else if (isRaceUrl(this.musicTrackUrl)) {
      url = this.musicTrackUrl;
    } else if (isRaceUrl(this.pendingMusicUrl)) {
      url = this.pendingMusicUrl;
    } else {
      url = this.nextRaceTrackUrl();
    }
    const loop = this.musicMode === 'menu';

    if (this.musicSwitchTimer !== null && this.pendingMusicUrl === url) return;

    if (url === this.musicTrackUrl) {
      this.clearMusicTimers();
      audio.loop = loop;
      if (audio.paused) {
        this.rampMusicGain(this.musicTargetGain(), 0.3, true);
        void audio.play().catch(() => {
          /* ignore */
        });
      } else {
        this.rampMusicGain(this.musicTargetGain(), 0.3);
      }
      return;
    }

    // Different track wanted: fade out whatever is audible, then swap.
    this.clearMusicTimers();
    if (audio.paused) {
      this.playMusicTrack(url, loop, 1.2);
      return;
    }
    this.rampMusicGain(0.0001, fadeOutSec);
    this.pendingMusicUrl = url;
    this.musicSwitchTimer = window.setTimeout(() => {
      this.musicSwitchTimer = null;
      this.pendingMusicUrl = null;
      if (this.wantsMusic()) this.playMusicTrack(url, loop, 1.2);
    }, Math.ceil(fadeOutSec * 1000) + 40);
  }

  /** Menu theme (loops). Cross-fades from race music when leaving a race. */
  public startMenuMusic(): void {
    this.musicMode = 'menu';
    this.musicPaused = false;
    this.syncMusic();
  }

  /** Race playlist. Keeps the current race track on restarts, otherwise picks the next shuffled one. */
  public startRaceMusic(): void {
    this.unlock();
    this.musicMode = 'race';
    this.musicPaused = false;
    this.syncMusic();
  }

  public pauseRaceMusic(): void {
    if (this.musicMode !== 'race') return;
    this.musicPaused = true;
    this.clearMusicTimers();
    if (this.musicAudio && !this.musicAudio.paused) {
      this.musicAudio.pause();
    }
  }

  public resumeRaceMusic(): void {
    if (this.musicMode === 'race' && !this.musicPaused && this.musicAudio && !this.musicAudio.paused) {
      return;
    }
    this.musicMode = 'race';
    this.musicPaused = false;
    this.syncMusic();
  }

  public stopMusic(fadeSec = 0.6): void {
    this.musicMode = 'off';
    this.syncMusic(fadeSec);
  }

  public updateEngines(
    pLeft: number,
    pRight: number,
    speedMs: number,
    landingBoost: number,
    airborneOverload: boolean,
    active: boolean,
    nitroActive = false,
    coolantActive = false,
    washLevel = 0
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active) {
      if (this.wasEngineActive) {
        this.wasEngineActive = false;
        if (this.leftVoice) this.resetVoiceTransitionState(this.leftVoice, 0, now);
        if (this.rightVoice) this.resetVoiceTransitionState(this.rightVoice, 0, now);
      }
      this.leftVoice?.voiceMasterGain.gain.setTargetAtTime(0, now, 0.08);
      this.rightVoice?.voiceMasterGain.gain.setTargetAtTime(0, now, 0.08);
      this.damperGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const justActivated = !this.wasEngineActive;
    this.wasEngineActive = true;

    const speedNorm = clamp(speedMs / 90, 0, 1.4);
    const effectiveBoost = Math.max(landingBoost, nitroActive ? 0.85 : 0);

    if (this.leftVoice) {
      if (justActivated) {
        this.resetVoiceTransitionState(this.leftVoice, Math.abs(pLeft), now);
      }
      this.updateThrusterVoice(
        this.leftVoice,
        pLeft,
        speedNorm,
        effectiveBoost,
        airborneOverload,
        nitroActive,
        now,
        !justActivated
      );
    }

    if (this.rightVoice) {
      if (justActivated) {
        this.resetVoiceTransitionState(this.rightVoice, Math.abs(pRight), now);
      }
      this.updateThrusterVoice(
        this.rightVoice,
        pRight,
        speedNorm,
        effectiveBoost,
        airborneOverload,
        nitroActive,
        now,
        !justActivated
      );
    }

    // Auxiliary cryo-coolant hiss, subtle boost/overload air accent & the roar of exhaust wash
    if (this.damperGain && this.damperFilter) {
      let jetGain = 0;
      let jetFreq = 520;
      if (coolantActive) {
        jetGain = 0.19;
        jetFreq = 1850;
      } else if (nitroActive) {
        jetGain = 0.03;
        jetFreq = 920 + speedNorm * 240;
      } else if (landingBoost > 0.02) {
        jetGain = landingBoost * 0.03;
        jetFreq = 580 + landingBoost * 380;
      } else if (airborneOverload) {
        jetGain = 0.05;
        jetFreq = 960;
      }
      if (washLevel > 0.05 && jetGain < 0.06) {
        jetGain = 0.05 + 0.2 * washLevel;
        jetFreq = 210 + 130 * washLevel;
      }
      this.damperGain.gain.setTargetAtTime(jetGain, now, 0.035);
      this.damperFilter.frequency.setTargetAtTime(jetFreq, now, 0.045);
    }
  }

  /** Engine sound of the rivals around the player, nearest first. Call every frame (empty = none). */
  public updateRivals(sounds: readonly RivalEngineSound[]): void {
    this.rivalAudio?.update(sounds);
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.16));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.34 : 0.18));
  }

  public playCheckpoint(isAhead: boolean): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = isAhead ? [587.33, 880] : [523.25, 659.25];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.18, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.2);
    });
  }

  public playPerfectDamp(isHugeBoost = true): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Fade out any active spooldown/cutoff one-shots so touchdown ignition cuts cleanly in
    for (const voice of [this.leftVoice, this.rightVoice]) {
      if (!voice) continue;
      this.fadeOutOneShot(voice.transition.activeSpooldown, now, 0.04);
      this.fadeOutOneShot(voice.transition.activeCutoff, now, 0.04);
      voice.transition.activeSpooldown = null;
      voice.transition.activeCutoff = null;
    }

    if (this.decodedBuffers.vector_boost) {
      if (isHugeBoost) {
        this.playSampleOneShot('vector_boost', 0.56, 0.99, -0.55, 12000);
        this.playSampleOneShot('vector_boost', 0.56, 1.025, 0.55, 12000, {
          delaySec: 0.012,
        });
      } else {
        this.playSampleOneShot('vector_boost', 0.42, 0.9, 0, 4600, {
          fadeOutStartSec: 0.35,
          fadeOutEndSec: 0.88,
          stopAtSec: 0.92,
        });
      }
      return;
    }

    // Minimal pre-decode fallback only
    const freqs = isHugeBoost ? [260, 520] : [260];
    freqs.forEach((startFreq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(
        isHugeBoost ? startFreq * 3.1 : 620,
        now + (isHugeBoost ? 0.28 : 0.14)
      );
      gain.gain.setValueAtTime(isHugeBoost ? 0.22 : 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isHugeBoost ? 0.38 : 0.2));
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + (isHugeBoost ? 0.4 : 0.22));
    });
  }

  private playSampleOneShot(
    key: AudioAssetKey,
    gainVal: number,
    playbackRate: number,
    pan: number,
    lowpassHz: number,
    opts?: {
      delaySec?: number;
      fadeOutStartSec?: number;
      fadeOutEndSec?: number;
      stopAtSec?: number;
    }
  ): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    const buf = this.decodedBuffers[key];
    if (!buf) return false;

    const startAt = this.ctx.currentTime + (opts?.delaySec ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(clamp(playbackRate, 0.5, 2.0), startAt);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(clamp(lowpassHz, 300, 16000), startAt);
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    const clampedGain = clamp(gainVal, 0.01, 1.4);
    gain.gain.setValueAtTime(clampedGain, startAt);
    if (opts?.fadeOutStartSec !== undefined && opts?.fadeOutEndSec !== undefined) {
      gain.gain.setValueAtTime(clampedGain, startAt + opts.fadeOutStartSec);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + opts.fadeOutEndSec);
    }

    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(clamp(pan, -1, 1), startAt);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(this.sfxGain);

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
        panner.disconnect();
      } catch {
        /* ignore */
      }
    };
    src.start(startAt);
    if (opts?.stopAtSec !== undefined) {
      src.stop(startAt + opts.stopAtSec);
    }
    return true;
  }

  public playImpact(
    severity: number,
    kind: CollisionSoundKind = 'ground',
    pan = 0
  ): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const perfNow = performance.now();
    if (perfNow - this.lastImpactTimeByKind[kind] < IMPACT_COOLDOWN_MS[kind]) {
      return;
    }
    this.lastImpactTimeByKind[kind] = perfNow;

    const sev = clamp(severity, 0.15, 1.3);
    const jitter = (Math.random() - 0.5) * 0.06;

    if (kind === 'ground' && this.decodedBuffers.collision_ground) {
      this.playSampleOneShot(
        'collision_ground',
        0.45 + sev * 0.45,
        0.92 + (1 - Math.min(1, sev)) * 0.14 + jitter,
        pan * 0.4,
        2400 + sev * 5500
      );
      if (sev > 0.55) {
        this.playSampleOneShot(
          'collision_object',
          (sev - 0.35) * 0.38,
          0.88 + jitter,
          pan * 0.4,
          3800
        );
      }
      return;
    }

    if (kind === 'object' && this.decodedBuffers.collision_object) {
      this.playSampleOneShot(
        'collision_object',
        0.48 + sev * 0.44,
        0.9 + (1 - Math.min(1, sev)) * 0.18 + jitter,
        pan,
        3000 + sev * 6000
      );
      if (sev > 0.5) {
        this.playSampleOneShot(
          'collision_heavy',
          (sev - 0.35) * 0.36,
          0.95 + jitter,
          pan,
          3600
        );
      }
      return;
    }

    if (kind === 'wall' && this.decodedBuffers.collision_wall) {
      this.playSampleOneShot(
        'collision_wall',
        0.4 + sev * 0.42,
        0.92 + (1 - Math.min(1, sev)) * 0.16 + jitter,
        pan,
        2800 + sev * 6200
      );
      if (sev > 0.55) {
        this.playSampleOneShot(
          'collision_heavy',
          (sev - 0.4) * 0.35,
          0.98 + jitter,
          pan,
          4200
        );
      }
      return;
    }

    // Crisp synth fallback (for 'generic' warning/overheat shocks or pre-decode)
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.24);
    const vol = Math.min(0.42, 0.14 + sev * 0.28);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playDisassemblyExplosion(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;

    const hasHeavy = Boolean(this.decodedBuffers.collision_heavy);
    const hasGround = Boolean(this.decodedBuffers.collision_ground);
    const hasObject = Boolean(this.decodedBuffers.collision_object);

    if (hasHeavy || hasGround || hasObject) {
      if (hasHeavy) this.playSampleOneShot('collision_heavy', 0.78, 0.92, 0, 11000);
      if (hasGround) this.playSampleOneShot('collision_ground', 0.72, 0.9, 0, 9500);
      if (hasObject) this.playSampleOneShot('collision_object', 0.45, 0.95, 0, 9500);
      return;
    }

    // Minimal pre-decode fallback only
    const now = this.ctx.currentTime;
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(125, now);
    subOsc.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.8);
  }

  public playDebrisBounce(_severity: number, _pan = 0): void {
    // Intentionally silent: keep only the initial wreck impact without repeating debris bounce/whoosh sounds
  }

  private updateThrusterVoice(
    voice: ThrusterVoice,
    power: number,
    speedNorm: number,
    landingBoost: number,
    airborneOverload: boolean,
    nitroActive: boolean,
    now: number,
    allowTransitions: boolean
  ): void {
    const absP = clamp(Math.abs(power), 0, 1.5);
    const pNorm = Math.min(1.0, absP);
    const overdrive = Math.max(0, absP - 1.0);
    const isReverse = power < -0.04;

    const idleGain =
      0.26 + 0.24 * smoothstep(0.0, 0.45, pNorm) - 0.1 * smoothstep(0.7, 1.0, pNorm);
    const roarGain =
      0.04 + 0.72 * Math.pow(pNorm, 0.8) + landingBoost * 0.18 + overdrive * 0.22;
    const turbineGain =
      0.02 +
      0.38 * smoothstep(0.14, 0.95, pNorm) * (0.78 + 0.28 * speedNorm) +
      landingBoost * 0.16 +
      overdrive * 0.24 +
      (isReverse ? 0.14 * pNorm : 0);
    const maxGain =
      (0.7 * smoothstep(0.38, 1.0, pNorm) + landingBoost * 0.32 + overdrive * 0.46) *
      (isReverse ? 0.3 : 1.0);

    const overloadFlutter = airborneOverload
      ? Math.sin(now * 47) * 0.045 + Math.sin(now * 83) * 0.025
      : 0;
    const detune = voice.detune;

    const idleRate =
      detune * (0.86 + pNorm * 0.42 + speedNorm * 0.1 + overdrive * 0.14 + overloadFlutter);
    const roarRate =
      detune *
      (0.76 +
        pNorm * 0.38 +
        speedNorm * 0.14 +
        landingBoost * 0.1 +
        overdrive * 0.16 +
        (isReverse ? -0.08 : 0) +
        overloadFlutter);
    const turbineRate =
      detune *
      (0.72 +
        pNorm * 0.46 +
        speedNorm * 0.2 +
        landingBoost * 0.14 +
        overdrive * 0.22 +
        (isReverse ? -0.1 : 0) +
        overloadFlutter);
    const maxRate =
      detune *
      (0.86 +
        pNorm * 0.24 +
        speedNorm * 0.1 +
        landingBoost * 0.12 +
        overdrive * 0.18 +
        overloadFlutter);

    voice.loopGains.idle.gain.setTargetAtTime(idleGain, now, 0.045);
    voice.loopGains.roar.gain.setTargetAtTime(roarGain, now, 0.045);
    voice.loopGains.turbine.gain.setTargetAtTime(turbineGain, now, 0.045);
    voice.loopGains.max.gain.setTargetAtTime(maxGain, now, 0.045);

    voice.loopSources.idle?.playbackRate.setTargetAtTime(idleRate, now, 0.045);
    voice.loopSources.roar?.playbackRate.setTargetAtTime(roarRate, now, 0.045);
    voice.loopSources.turbine?.playbackRate.setTargetAtTime(turbineRate, now, 0.045);
    voice.loopSources.max?.playbackRate.setTargetAtTime(maxRate, now, 0.045);

    const cutoff = isReverse
      ? 1100 + pNorm * 1600
      : clamp(
          750 +
            Math.pow(pNorm, 0.78) * 5200 +
            speedNorm * 1600 +
            landingBoost * 1800 +
            overdrive * 2200,
          650,
          9200
        );
    const q = isReverse ? 2.1 : 0.7 + (airborneOverload ? 1.2 : 0);
    voice.toneFilter.frequency.setTargetAtTime(cutoff, now, 0.045);
    voice.toneFilter.Q.setTargetAtTime(q, now, 0.045);

    const rumbleGainDb = 2.5 + pNorm * 1.5 + landingBoost * 0.5 + overdrive * 0.6;
    voice.rumbleEQ.gain.setTargetAtTime(rumbleGainDb, now, 0.045);

    const presenceGainDb = 0.5 + pNorm * 2.5 + landingBoost * 0.6 + overdrive * 0.8;
    voice.presenceEQ.gain.setTargetAtTime(presenceGainDb, now, 0.045);

    const oneShotCutoff = clamp(1800 + pNorm * 6500 + speedNorm * 1800, 1400, 12000);
    voice.oneShotFilter.frequency.setTargetAtTime(oneShotCutoff, now, 0.05);

    voice.voiceMasterGain.gain.setTargetAtTime(1.0, now, 0.05);

    if (allowTransitions && this.buffersReady) {
      this.evaluateTransitions(voice, absP, speedNorm, nitroActive, now);
    }
  }

  private evaluateTransitions(
    voice: ThrusterVoice,
    absP: number,
    speedNorm: number,
    nitroActive: boolean,
    now: number
  ): void {
    const tr = voice.transition;
    const dt = Math.max(0.001, Math.min(0.1, now - tr.lastUpdateTime));
    const dpdt = (absP - tr.prevAbsP) / dt;

    tr.recentPeak = Math.max(absP, tr.recentPeak - 0.75 * dt);
    if (absP <= 0.02) {
      tr.wasAtZero = true;
    }

    const peakBeforeDrop = tr.recentPeak;

    // 1. Thruster spool-down: only when cutting from >30% thrust down to 0
    if (
      absP <= 0.06 &&
      tr.prevAbsP > 0.02 &&
      peakBeforeDrop > 0.32 &&
      now - tr.lastSpooldownTime >= 0.42
    ) {
      this.fadeOutOneShot(tr.activeSpoolup, now, 0.06);
      tr.activeSpoolup = null;
      this.fadeOutOneShot(tr.activeSpooldown, now, 0.06);

      const dropSeverity = clamp(peakBeforeDrop, 0.35, 1.0);
      const rate = voice.detune * (1.2 + (1 - dropSeverity) * 0.4);
      const gainVal = 0.18 + dropSeverity * 0.16;
      tr.activeSpooldown = this.triggerOneShot(voice, 'spooldown', rate, gainVal, now, 0.02);
      tr.lastSpooldownTime = now;
      tr.recentPeak = absP;
    }

    // 2. Deep cut to zero (e.g. 100%->0%, 70%->0%, air-coast cut, overheat shutdown)
    if (
      dpdt < -1.2 &&
      absP <= 0.14 &&
      peakBeforeDrop >= 0.58 &&
      now - tr.lastCutoffTime >= 0.5
    ) {
      this.fadeOutOneShot(tr.activeCutoff, now, 0.06);
      const rate = voice.detune * (0.95 + Math.random() * 0.07);
      tr.activeCutoff = this.triggerOneShot(voice, 'cutoff', rate, 0.36, now, 0.015);
      tr.lastCutoffTime = now;
    }

    // 3. Thruster spool-up: only when starting from 0 thrust up to >=10% thrust
    if (tr.wasAtZero && absP >= 0.1) {
      tr.wasAtZero = false;
      if (now - tr.lastSpoolupTime >= 0.45) {
        this.fadeOutOneShot(tr.activeSpooldown, now, 0.06);
        tr.activeSpooldown = null;
        this.fadeOutOneShot(tr.activeCutoff, now, 0.06);
        tr.activeCutoff = null;
        this.fadeOutOneShot(tr.activeSpoolup, now, 0.06);

        const surgeAmount = clamp(absP, 0.3, 1.0);
        const rate = voice.detune * (0.95 + speedNorm * 0.15 + (nitroActive ? 0.14 : 0));
        const gainVal = 0.2 + surgeAmount * 0.18;
        tr.activeSpoolup = this.triggerOneShot(voice, 'spoolup', rate, gainVal, now, 0.018);
        tr.lastSpoolupTime = now;
      }
    }

    tr.prevAbsP = absP;
    tr.lastUpdateTime = now;
  }

  private triggerOneShot(
    voice: ThrusterVoice,
    key: 'spooldown' | 'cutoff' | 'spoolup',
    playbackRate: number,
    targetGain: number,
    now: number,
    attackSec: number
  ): ActiveOneShot | null {
    const buf = this.decodedBuffers[key];
    if (!this.ctx || !buf) return null;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(playbackRate, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(targetGain, now + attackSec);

    src.connect(gain);
    gain.connect(voice.oneShotFilter);
    src.start(now);

    const active: ActiveOneShot = { src, gain };
    src.onended = () => {
      try {
        src.disconnect();
        gain.disconnect();
      } catch {
        /* ignore */
      }
      const tr = voice.transition;
      if (tr.activeSpooldown === active) tr.activeSpooldown = null;
      if (tr.activeCutoff === active) tr.activeCutoff = null;
      if (tr.activeSpoolup === active) tr.activeSpoolup = null;
    };
    return active;
  }

  private fadeOutOneShot(shot: ActiveOneShot | null, now: number, fadeSec: number): void {
    if (!shot || !this.ctx) return;
    try {
      shot.gain.gain.cancelScheduledValues(now);
      shot.gain.gain.setValueAtTime(Math.max(0.0001, shot.gain.gain.value), now);
      shot.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      shot.src.stop(now + fadeSec + 0.015);
    } catch {
      /* ignore if already stopped */
    }
  }

  private resetVoiceTransitionState(voice: ThrusterVoice, absP: number, now: number): void {
    const tr = voice.transition;
    this.fadeOutOneShot(tr.activeSpooldown, now, 0.05);
    this.fadeOutOneShot(tr.activeCutoff, now, 0.05);
    this.fadeOutOneShot(tr.activeSpoolup, now, 0.05);
    tr.activeSpooldown = null;
    tr.activeCutoff = null;
    tr.activeSpoolup = null;
    tr.prevAbsP = absP;
    tr.recentPeak = absP;
    tr.wasAtZero = absP <= 0.02;
    tr.lastUpdateTime = now;
  }

  private createThrusterVoice(
    side: 'left' | 'right',
    detune: number,
    offsets: Record<LoopKey, number>
  ): ThrusterVoice {
    const ctx = this.ctx!;
    const merger = this.stereoMerger!;

    const loopGains: Record<LoopKey, GainNode> = {
      idle: ctx.createGain(),
      roar: ctx.createGain(),
      turbine: ctx.createGain(),
      max: ctx.createGain(),
    };
    for (const key of LOOP_KEYS) {
      loopGains[key].gain.value = 0;
    }

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = 1200;
    toneFilter.Q.value = 0.7;

    const rumbleEQ = ctx.createBiquadFilter();
    rumbleEQ.type = 'lowshelf';
    rumbleEQ.frequency.value = 210;
    rumbleEQ.gain.value = 3.0;

    const presenceEQ = ctx.createBiquadFilter();
    presenceEQ.type = 'peaking';
    presenceEQ.frequency.value = 1150;
    presenceEQ.Q.value = 0.85;
    presenceEQ.gain.value = 1.0;

    const voiceMasterGain = ctx.createGain();
    voiceMasterGain.gain.value = 0;

    const oneShotFilter = ctx.createBiquadFilter();
    oneShotFilter.type = 'lowpass';
    oneShotFilter.frequency.value = 6000;
    oneShotFilter.Q.value = 0.6;

    const stereoBus = ctx.createGain();
    stereoBus.gain.value = 1.0;

    for (const key of LOOP_KEYS) {
      loopGains[key].connect(toneFilter);
    }
    toneFilter.connect(rumbleEQ);
    rumbleEQ.connect(presenceEQ);
    presenceEQ.connect(voiceMasterGain);
    voiceMasterGain.connect(stereoBus);
    oneShotFilter.connect(stereoBus);

    // Explicit stereo routing:
    // Left thruster -> 100% Left ear (ch 0), 20% Right ear (ch 1)
    // Right thruster -> 100% Right ear (ch 1), 20% Left ear (ch 0)
    const toLeftEar = ctx.createGain();
    const toRightEar = ctx.createGain();
    toLeftEar.gain.value = side === 'left' ? THRUSTER_SAME_EAR_GAIN : THRUSTER_CROSS_EAR_GAIN;
    toRightEar.gain.value = side === 'right' ? THRUSTER_SAME_EAR_GAIN : THRUSTER_CROSS_EAR_GAIN;

    stereoBus.connect(toLeftEar);
    stereoBus.connect(toRightEar);
    toLeftEar.connect(merger, 0, 0);
    toRightEar.connect(merger, 0, 1);

    const now = ctx.currentTime;
    return {
      side,
      detune,
      offsets,
      loopSources: {},
      loopGains,
      toneFilter,
      rumbleEQ,
      presenceEQ,
      voiceMasterGain,
      oneShotFilter,
      stereoBus,
      transition: {
        prevAbsP: 0,
        recentPeak: 0,
        wasAtZero: true,
        lastUpdateTime: now,
        lastSpooldownTime: -10,
        lastCutoffTime: -10,
        lastSpoolupTime: -10,
        activeSpooldown: null,
        activeCutoff: null,
        activeSpoolup: null,
      },
    };
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}
