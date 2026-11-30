"""Build realistic, instant-attack collision WAV assets from audio/collisions/.

Usage:
    uv run --python C:\\Users\\Admin\\miniconda3\\python.exe --with av --with numpy python scripts/build_collision_audio.py
"""

from __future__ import annotations

import math
import wave
from pathlib import Path

import av
import numpy as np

TARGET_SR = 32_000
ROOT_DIR = Path(__file__).resolve().parent.parent
COLLISION_SRC_DIR = ROOT_DIR / "audio" / "collisions"
OUT_DIR = ROOT_DIR / "public" / "audio" / "collisions"
SCRATCH_DIR = Path(
    r"C:\Users\Admin\.gemini\antigravity\brain\96743b41-ba57-4a79-99b1-cdfe7a7a008a\scratch"
)


def load_audio_mono_32k(path: Path) -> np.ndarray:
    """Decode audio file and resample cleanly to mono float32 at 32 kHz."""
    container = av.open(str(path))
    stream = container.streams.audio[0]
    src_sr = stream.rate
    n_ch = stream.channels

    chunks: list[np.ndarray] = []
    for frame in container.decode(audio=0):
        arr = frame.to_ndarray()
        if arr.dtype == np.int16:
            arr = arr.astype(np.float32) / 32768.0
        elif arr.dtype == np.int32:
            arr = arr.astype(np.float32) / 2147483648.0
        elif arr.dtype != np.float32:
            arr = arr.astype(np.float32)

        if arr.ndim == 2 and arr.shape[0] <= 8:
            arr = arr.T
        elif arr.ndim == 2:
            arr = arr.reshape(-1, n_ch)
        else:
            arr = arr.reshape(-1, 1)
        chunks.append(arr)

    mono_src = np.concatenate(chunks, axis=0).mean(axis=1).astype(np.float32)
    if src_sr == TARGET_SR:
        return mono_src

    resampler = av.audio.resampler.AudioResampler(
        format="fltp",
        layout="mono",
        rate=TARGET_SR,
    )
    out_parts: list[np.ndarray] = []
    block = 32768
    for i in range(0, len(mono_src), block):
        seg = np.ascontiguousarray(mono_src[i : i + block][np.newaxis, :], dtype=np.float32)
        f = av.AudioFrame.from_ndarray(seg, format="fltp", layout="mono")
        f.sample_rate = src_sr
        for rf in resampler.resample(f):
            out_parts.append(rf.to_ndarray().reshape(-1))
    for rf in resampler.resample(None):
        out_parts.append(rf.to_ndarray().reshape(-1))

    return np.concatenate(out_parts).astype(np.float32)


def fft_highpass(x: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    """Remove DC offset and apply smooth raised-cosine FFT highpass filter."""
    x = x - np.mean(x, dtype=np.float64)
    n = len(x)
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1.0 / TARGET_SR)
    gain = np.ones_like(freqs)
    gain[freqs <= low_hz] = 0.0
    trans = (freqs > low_hz) & (freqs < high_hz)
    t = (freqs[trans] - low_hz) / (high_hz - low_hz)
    gain[trans] = 0.5 * (1.0 - np.cos(np.pi * t))
    y = np.fft.irfft(spec * gain, n=n).astype(np.float32)
    y -= float(np.mean(y, dtype=np.float64))
    return y


def slice_and_shape(
    audio: np.ndarray,
    start_sec: float,
    end_sec: float,
    fade_in_sec: float,
    fade_out_sec: float,
    hpf_hz: tuple[float, float] = (20.0, 30.0),
) -> np.ndarray:
    """Extract slice, apply HPF, and shape with fast cosine attack & smooth tail fade-out."""
    i0 = int(round(start_sec * TARGET_SR))
    i1 = min(len(audio), int(round(end_sec * TARGET_SR)))
    seg = fft_highpass(audio[i0:i1].copy(), hpf_hz[0], hpf_hz[1])

    fi = min(len(seg) // 4, max(1, int(round(fade_in_sec * TARGET_SR))))
    fo = min(len(seg) // 2, max(1, int(round(fade_out_sec * TARGET_SR))))

    t_in = np.linspace(0.0, math.pi, fi, endpoint=False, dtype=np.float32)
    seg[:fi] *= 0.5 * (1.0 - np.cos(t_in))

    t_out = np.linspace(0.0, math.pi, fo, endpoint=False, dtype=np.float32)
    seg[-fo:] *= 0.5 * (1.0 + np.cos(t_out))
    return seg


def finalize_impact(seg: np.ndarray, target_peak: float) -> np.ndarray:
    """Normalize to target_peak, remove DC, and taper final 32 samples to exact zero."""
    seg = seg - float(np.mean(seg, dtype=np.float64))
    pk = float(np.max(np.abs(seg))) + 1e-12
    seg = (seg * (target_peak / pk)).astype(np.float32)
    seg[-32:] *= np.linspace(1.0, 0.0, 32, dtype=np.float32)
    seg[:16] *= np.linspace(0.0, 1.0, 16, dtype=np.float32)
    seg -= float(np.mean(seg, dtype=np.float64))
    return seg


def mix_layers(base: np.ndarray, extra: np.ndarray, weight: float) -> np.ndarray:
    """Overlay extra buffer onto base from sample 0."""
    out = base.copy()
    n = min(len(out), len(extra))
    out[:n] += extra[:n] * weight
    return out


def verify_impact_dsp(name: str, buf: np.ndarray, is_scrape: bool = False) -> bool:
    """Verify peak range, near-zero DC, instant onset, and zero-tapered tail."""
    pk = float(np.max(np.abs(buf)))
    pk_idx = int(np.argmax(np.abs(buf)))
    pk_ms = (pk_idx / TARGET_SR) * 1000.0
    dc = abs(float(np.mean(buf)))
    tail_max = float(np.max(np.abs(buf[-32:])))
    rms_db = 20.0 * math.log10(float(np.sqrt(np.mean(buf**2))) + 1e-12)

    # Check 80ms onset energy vs peak 80ms window
    w = int(0.08 * TARGET_SR)
    onset_rms = float(np.sqrt(np.mean(buf[:w] ** 2))) + 1e-9
    max_win_rms = max(
        float(np.sqrt(np.mean(buf[i : i + w] ** 2)))
        for i in range(0, max(1, len(buf) - w), w // 2)
    ) + 1e-9
    onset_ratio = onset_rms / max_win_rms

    onset_ok = onset_ratio >= 0.55 if is_scrape else pk_ms <= 130.0
    ok = 0.80 <= pk <= 0.90 and dc < 0.001 and onset_ok and tail_max < 0.02
    status = "PASS" if ok else "FAIL"
    print(
        f"[{status}] {name:20s} | dur={len(buf)/TARGET_SR:.3f}s | rms={rms_db:5.1f}dBFS "
        f"| peak={pk:.3f} @ {pk_ms:5.1f}ms | onset80={onset_ratio:.2f}x | dc={dc:.5f} | tail32_max={tail_max:.4f}"
    )
    return ok


def save_wav(path: Path, samples: np.ndarray, sr: int = TARGET_SR) -> None:
    """Save mono float32 [-1, 1] array as 16-bit signed PCM WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def main() -> None:
    print("Loading collision source MP3s...")
    src_crash = load_audio_mono_32k(COLLISION_SRC_DIR / "freesound_community-car-crash_ext-6388.mp3")
    src_wall = load_audio_mono_32k(COLLISION_SRC_DIR / "freesound_community-collision-83248.mp3")
    src_titanic = load_audio_mono_32k(COLLISION_SRC_DIR / "freesound_community-titanic-collision-34260.mp3")
    src_rock = load_audio_mono_32k(COLLISION_SRC_DIR / "lordsonny-rock-cinematic-161648.mp3")

    # 1. Object collision (~1.00s): metallic smash onset (3.645-4.65s) + stone pillar weight (2.22-2.85s * 0.22)
    obj_metal = slice_and_shape(src_crash, start_sec=3.645, end_sec=4.65, fade_in_sec=0.002, fade_out_sec=0.14)
    obj_rock = slice_and_shape(src_rock, start_sec=2.22, end_sec=2.85, fade_in_sec=0.003, fade_out_sec=0.14)
    obj_rock *= (float(np.max(np.abs(obj_metal))) / (float(np.max(np.abs(obj_rock))) + 1e-9)) * 0.22
    collision_object = finalize_impact(mix_layers(obj_metal, obj_rock, 1.0), target_peak=0.88)

    # 2. Ground hard landing (~1.50s): seismic rock slam (2.21-3.72s) + metallic chassis jolt (3.645-4.10s * 0.30)
    gnd_rock = slice_and_shape(src_rock, start_sec=2.21, end_sec=3.72, fade_in_sec=0.003, fade_out_sec=0.22)
    gnd_metal = slice_and_shape(src_crash, start_sec=3.645, end_sec=4.10, fade_in_sec=0.002, fade_out_sec=0.12)
    gnd_metal *= (float(np.max(np.abs(gnd_rock))) / (float(np.max(np.abs(gnd_metal))) + 1e-9)) * 0.30
    collision_ground = finalize_impact(mix_layers(gnd_rock, gnd_metal, 1.0), target_peak=0.88)

    # 3. Wall scrape (~0.80s): crisp metallic side-wall graze (0.025-0.84s)
    wall_raw = slice_and_shape(src_wall, start_sec=0.025, end_sec=0.84, fade_in_sec=0.006, fade_out_sec=0.14)
    collision_wall = finalize_impact(wall_raw, target_peak=0.86)

    # 4. Heavy catastrophic hull crunch (~1.14s): dry tearing metal (9.38-10.52s, tight slam onset, before horn/splash)
    heavy_raw = slice_and_shape(src_titanic, start_sec=9.38, end_sec=10.52, fade_in_sec=0.004, fade_out_sec=0.20)
    collision_heavy = finalize_impact(heavy_raw, target_peak=0.88)

    # 5. Debris bounce (~0.41s): crisp HPF (>160 Hz) metallic clang/crunch (3.675-4.085s)
    debris_raw = slice_and_shape(
        src_crash,
        start_sec=3.675,
        end_sec=4.085,
        fade_in_sec=0.002,
        fade_out_sec=0.10,
        hpf_hz=(145.0, 180.0),
    )
    collision_debris = finalize_impact(debris_raw, target_peak=0.85)

    assets = {
        "collision_object.wav": (collision_object, False),
        "collision_ground.wav": (collision_ground, False),
        "collision_wall.wav": (collision_wall, True),
        "collision_heavy.wav": (collision_heavy, False),
        "collision_debris.wav": (collision_debris, False),
    }

    print("\n=== Collision DSP Verification ===")
    all_ok = True
    total_bytes = 0
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for fname, (buf, is_scrape) in assets.items():
        all_ok &= verify_impact_dsp(fname, buf, is_scrape=is_scrape)
        p = OUT_DIR / fname
        save_wav(p, buf)
        sz = p.stat().st_size
        total_bytes += sz
        print(f"  Wrote {p.relative_to(ROOT_DIR)} ({sz / 1024:.1f} KB)")

    print(f"Total collision WAV size: {total_bytes / 1024:.1f} KB")
    if total_bytes >= 500 * 1024:
        print("[FAIL] Total collision WAV size exceeds 500 KB!")
        all_ok = False

    # Render audition_collisions.wav:
    # 5 isolated assets + 3 simulated layered gameplay impacts (light wall, heavy pillar, severe ground)
    gap = np.zeros(int(0.50 * TARGET_SR), dtype=np.float32)

    def make_sim(primary: np.ndarray, p_gain: float, secondary: np.ndarray | None = None, s_gain: float = 0.0) -> np.ndarray:
        n = max(len(primary), len(secondary) if secondary is not None else 0)
        out = np.zeros(n, dtype=np.float32)
        out[: len(primary)] += primary * p_gain
        if secondary is not None:
            out[: len(secondary)] += secondary * s_gain
        return np.clip(out * 0.75, -0.95, 0.95).astype(np.float32)

    sim_light_wall = make_sim(collision_wall, 0.55)
    sim_heavy_pillar = make_sim(collision_object, 0.92, collision_heavy, 0.25)
    sim_severe_ground = make_sim(collision_ground, 0.92, collision_object, 0.26)

    audition = np.concatenate([
        collision_object, gap,
        collision_ground, gap,
        collision_wall, gap,
        collision_heavy, gap,
        collision_debris, gap,
        sim_light_wall, gap,
        sim_heavy_pillar, gap,
        sim_severe_ground,
    ])
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    aud_path = SCRATCH_DIR / "audition_collisions.wav"
    save_wav(aud_path, audition)
    print(f"Wrote audition file to {aud_path}")

    if not all_ok:
        raise SystemExit("Collision DSP verification failed!")


if __name__ == "__main__":
    main()
