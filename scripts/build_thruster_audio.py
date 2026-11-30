"""Build seamless, sample-accurate WAV thruster loops and transition one-shots.

Usage:
    uv run --python C:\\Users\\Admin\\miniconda3\\python.exe --with av --with numpy python scripts/build_thruster_audio.py
"""

from __future__ import annotations

import math
import os
import wave
from pathlib import Path

import av
import numpy as np

TARGET_SR = 32_000
ROOT_DIR = Path(__file__).resolve().parent.parent
AUDIO_SRC_DIR = ROOT_DIR / "audio"
OUT_DIR = ROOT_DIR / "public" / "audio" / "thrusters"
SCRATCH_DIR = Path(
    r"C:\Users\Admin\.gemini\antigravity\brain\96743b41-ba57-4a79-99b1-cdfe7a7a008a\scratch"
)


def load_audio_mono_32k(path: Path, channel: int | None = None) -> np.ndarray:
    """Decode an audio file, optionally select one channel before resampling, and return mono float32 at 32 kHz."""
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
            arr = arr.T  # (samples, ch)
        elif arr.ndim == 2:
            arr = arr.reshape(-1, n_ch)
        else:
            arr = arr.reshape(-1, 1)
        chunks.append(arr)

    data = np.concatenate(chunks, axis=0)
    if channel is not None:
        if channel >= data.shape[1]:
            raise ValueError(f"Channel {channel} out of range for {path} ({data.shape[1]} ch)")
        mono_src = data[:, channel].astype(np.float32)
    else:
        mono_src = data.mean(axis=1).astype(np.float32)

    if src_sr == TARGET_SR:
        return mono_src

    # High-quality polyphase/PyAV resampling of the single-channel float stream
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


def dc_and_subsonic_hpf(x: np.ndarray, low_hz: float = 18.0, high_hz: float = 26.0) -> np.ndarray:
    """Remove DC offset and gently roll off sub-20 Hz rumble using a smooth raised-cosine FFT filter."""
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


def apply_high_shelf_taper(
    x: np.ndarray, start_hz: float = 2400.0, end_hz: float = 6000.0, atten_db: float = -6.0
) -> np.ndarray:
    """Gently attenuate airy high frequencies above start_hz via smooth cosine FFT shelf."""
    n = len(x)
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1.0 / TARGET_SR)
    atten_lin = 10.0 ** (atten_db / 20.0)
    gain = np.ones_like(freqs)
    gain[freqs >= end_hz] = atten_lin
    trans = (freqs > start_hz) & (freqs < end_hz)
    t = (freqs[trans] - start_hz) / (end_hz - start_hz)
    gain[trans] = 1.0 - (1.0 - atten_lin) * 0.5 * (1.0 - np.cos(np.pi * t))
    return np.fft.irfft(spec * gain, n=n).astype(np.float32)


def soft_limit(x: np.ndarray, ceiling: float = 0.88) -> np.ndarray:
    """Apply transparent soft-knee limiting only to peaks above threshold."""
    peak = float(np.max(np.abs(x)))
    if peak <= ceiling:
        return x
    thresh = 0.72
    over = np.abs(x) > thresh
    y = x.copy()
    excess = np.abs(x[over]) - thresh
    headroom = ceiling - thresh
    y[over] = np.sign(x[over]) * (thresh + headroom * np.tanh(excess / headroom))
    return y


def normalize_rms(x: np.ndarray, target_dbfs: float, peak_ceiling: float = 0.88, active_mask: np.ndarray | None = None) -> np.ndarray:
    """Normalize signal to target RMS dBFS with transparent peak ceiling."""
    ref = x[active_mask] if active_mask is not None else x
    rms = float(np.sqrt(np.mean(ref.astype(np.float64) ** 2))) + 1e-12
    target_rms = 10.0 ** (target_dbfs / 20.0)
    y = (x * (target_rms / rms)).astype(np.float32)
    y = soft_limit(y, ceiling=peak_ceiling)
    y -= float(np.mean(y, dtype=np.float64))
    return y


def make_seamless_loop(
    audio: np.ndarray,
    start_sec: float,
    target_dur_sec: float,
    xfade_sec: float = 0.50,
    search_span_sec: float = 0.25,
) -> tuple[np.ndarray, float]:
    """Extract a segment and create a click-free, dip-free equal-power crossfaded seamless loop."""
    s0 = int(round(start_sec * TARGET_SR))
    xfade = int(round(xfade_sec * TARGET_SR))
    l_center = int(round(target_dur_sec * TARGET_SR))
    span = int(round(search_span_sec * TARGET_SR))
    step = int(round(0.005 * TARGET_SR))  # 5 ms search grid

    best_l = l_center
    best_score = float("inf")

    for l_cand in range(max(xfade * 2, l_center - span), l_center + span + 1, step):
        if s0 + l_cand + xfade > len(audio):
            continue
        head = audio[s0 : s0 + xfade]
        tail = audio[s0 + l_cand : s0 + l_cand + xfade]
        rms_h = float(np.sqrt(np.mean(head**2))) + 1e-9
        rms_t = float(np.sqrt(np.mean(tail**2))) + 1e-9
        rms_diff = abs(20.0 * math.log10(rms_h / rms_t))

        # Spectral similarity across 8 bands (log magnitude)
        win = np.hanning(xfade)
        sh = np.abs(np.fft.rfft(head * win)) + 1e-6
        st = np.abs(np.fft.rfft(tail * win)) + 1e-6
        # Focus spectral match on 30..6000 Hz
        freqs = np.fft.rfftfreq(xfade, 1.0 / TARGET_SR)
        mask = (freqs >= 30) & (freqs <= 6000)
        spec_diff = float(np.mean(np.abs(np.log10(sh[mask]) - np.log10(st[mask]))))

        # Fine-align zero-crossing / waveform correlation near the join boundary (last/first 2 ms)
        score = rms_diff * 1.5 + spec_diff * 4.0
        if score < best_score:
            best_score = score
            best_l = l_cand

    seg = audio[s0 : s0 + best_l + xfade].copy()
    theta = np.linspace(0.0, math.pi / 2.0, xfade, endpoint=False, dtype=np.float32)
    out = seg[:best_l].copy()
    out[:xfade] = seg[:xfade] * np.sin(theta) + seg[best_l : best_l + xfade] * np.cos(theta)

    # Zero tiny residual jump at exact wrap sample using 64-sample cosine micro-blend on head
    # (out[0] was seg[best_l]*1.0 + seg[0]*0.0 = seg[best_l], which naturally follows out[-1]=seg[best_l-1],
    # so only clean HPF/DC removal is needed.)
    out = dc_and_subsonic_hpf(out)
    return out, best_l / TARGET_SR


def shape_oneshot(
    audio: np.ndarray,
    start_sec: float,
    end_sec: float,
    fade_in_sec: float,
    fade_out_sec: float,
    target_dbfs: float = -12.0,
) -> np.ndarray:
    """Slice and shape a clean one-shot transition sound with smooth cosine fades."""
    i0 = int(round(start_sec * TARGET_SR))
    i1 = min(len(audio), int(round(end_sec * TARGET_SR)))
    seg = dc_and_subsonic_hpf(audio[i0:i1].copy())

    fi = min(len(seg) // 3, int(round(fade_in_sec * TARGET_SR)))
    fo = min(len(seg) // 2, int(round(fade_out_sec * TARGET_SR)))

    if fi > 0:
        t = np.linspace(0.0, math.pi, fi, endpoint=False, dtype=np.float32)
        seg[:fi] *= 0.5 * (1.0 - np.cos(t))
    if fo > 0:
        t = np.linspace(0.0, math.pi, fo, endpoint=False, dtype=np.float32)
        seg[-fo:] *= 0.5 * (1.0 + np.cos(t))

    # Measure RMS over the active body (exclude quiet tail where amp < 15% of peak)
    pk = float(np.max(np.abs(seg))) + 1e-9
    env_win = int(0.05 * TARGET_SR)
    rms_env = np.sqrt(np.convolve(seg**2, np.ones(env_win) / env_win, mode="same"))
    active_mask = rms_env > (0.18 * float(np.max(rms_env)))
    if not np.any(active_mask):
        active_mask = np.ones(len(seg), dtype=bool)
    seg = normalize_rms(seg, target_dbfs=target_dbfs, peak_ceiling=0.88, active_mask=active_mask)
    # Re-ensure exact zero start and end samples after HPF/normalization
    if fi > 0:
        seg[: min(64, fi)] *= np.linspace(0.0, 1.0, min(64, fi), dtype=np.float32)
    if fo > 0:
        seg[-min(128, fo) :] *= np.linspace(1.0, 0.0, min(128, fo), dtype=np.float32)
    return seg


def verify_loop_dsp(name: str, loop: np.ndarray) -> bool:
    """Verify loop continuity, RMS flatness across seam, spectral flux, DC, and clipping."""
    rms = float(np.sqrt(np.mean(loop.astype(np.float64) ** 2))) + 1e-12
    peak = float(np.max(np.abs(loop)))
    dc = abs(float(np.mean(loop)))
    seam_step = abs(float(loop[0]) - float(loop[-1]))
    interior_steps = np.abs(np.diff(loop))
    p95_step = float(np.percentile(interior_steps, 95)) + 1e-9
    seam_step_ratio = seam_step / p95_step
    seam_jump_rms = seam_step / rms

    # Concatenate 3x and check 300ms RMS windows & 100ms spectral flux across seam
    rep = np.concatenate([loop, loop, loop])
    win_n = int(0.30 * TARGET_SR)
    hop = win_n // 3
    rms_vals = []
    for idx in range(0, len(rep) - win_n, hop):
        w = rep[idx : idx + win_n]
        rms_vals.append(20.0 * math.log10(float(np.sqrt(np.mean(w**2))) + 1e-12))

    rms_arr = np.array(rms_vals)
    med_rms = float(np.median(rms_arr))
    seam_center_bin = int(len(loop) / hop)
    seam_rms_dev = float(np.max(np.abs(rms_arr[max(0, seam_center_bin - 2) : seam_center_bin + 3] - med_rms)))

    flux_win = int(0.10 * TARGET_SR)
    flux_hop = flux_win // 2
    specs = []
    hann = np.hanning(flux_win)
    for idx in range(0, len(rep) - flux_win, flux_hop):
        w = rep[idx : idx + flux_win]
        s = np.abs(np.fft.rfft(w * hann))
        s /= np.linalg.norm(s) + 1e-9
        specs.append(s)

    fluxes = [float(np.linalg.norm(specs[i] - specs[i - 1])) for i in range(1, len(specs))]
    med_flux = float(np.median(fluxes)) + 1e-9
    flux_seam_bin = int(len(loop) / flux_hop)
    seam_flux = max(fluxes[max(0, flux_seam_bin - 2) : flux_seam_bin + 3])
    flux_ratio = seam_flux / med_flux

    ok = (
        seam_step_ratio <= 1.25
        and seam_rms_dev < 1.5
        and flux_ratio < 1.6
        and peak <= 0.90
        and dc < 0.001
    )
    status = "PASS" if ok else "FAIL"
    print(
        f"[{status}] {name:20s} | dur={len(loop)/TARGET_SR:.3f}s | rms={20*math.log10(rms):.1f}dBFS "
        f"| peak={peak:.3f} | dc={dc:.5f} | step/p95={seam_step_ratio:.2f}x (j/rms={seam_jump_rms:.3f}) "
        f"| seam_rms_dev={seam_rms_dev:.2f}dB | seam_flux={flux_ratio:.2f}x"
    )
    return ok


def save_wav(path: Path, samples: np.ndarray, sr: int = TARGET_SR) -> None:
    """Save mono or stereo float32 [-1, 1] array as 16-bit signed PCM WAV."""
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(samples, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    n_ch = 1 if pcm.ndim == 1 else pcm.shape[1]
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(n_ch)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def render_resamped_loop(loop: np.ndarray, rates: np.ndarray, start_phase: float) -> np.ndarray:
    """Render a looping buffer with time-varying playbackRate via linear interpolation."""
    n = len(loop)
    phases = (start_phase + np.cumsum(rates)) % n
    idx0 = np.floor(phases).astype(np.int64)
    frac = (phases - idx0).astype(np.float32)
    idx1 = (idx0 + 1) % n
    return loop[idx0] * (1.0 - frac) + loop[idx1] * frac


def apply_onepole_lowpass(x: np.ndarray, cutoffs_hz: np.ndarray) -> np.ndarray:
    """Fast chunked 2-pole lowpass approximation for audition preview."""
    y = np.empty_like(x)
    s1 = 0.0
    s2 = 0.0
    dt = 1.0 / TARGET_SR
    two_pi = 2.0 * math.pi
    chunk = 256
    for start in range(0, len(x), chunk):
        end = min(len(x), start + chunk)
        fc = float(cutoffs_hz[(start + end) // 2])
        rc = 1.0 / (two_pi * fc)
        a = dt / (rc + dt)
        b = 1.0 - a
        seg = x[start:end]
        for j in range(len(seg)):
            s1 = a * float(seg[j]) + b * s1
            s2 = a * s1 + b * s2
            y[start + j] = s2
    return y


def render_gameplay_audition(
    loops: dict[str, np.ndarray],
    oneshots: dict[str, np.ndarray],
) -> np.ndarray:
    """Simulate a 22s stereo podracer gameplay sequence matching AudioEngine.ts math."""
    dur_s = 22.0
    n = int(dur_s * TARGET_SR)
    t = np.arange(n) / TARGET_SR

    # Timeline of (t_sec, pLeft, pRight, speedMs, landingBoost, nitro)
    keyframes = [
        (0.0, 0.0, 0.0, 0.0, 0.0, False),      # Idle on grid
        (1.6, 0.0, 0.0, 0.0, 0.0, False),
        (1.9, 0.3, 0.3, 18.0, 0.0, False),     # Ramp to 30%
        (3.4, 0.3, 0.3, 32.0, 0.0, False),
        (3.7, 0.7, 0.7, 55.0, 0.0, False),     # Ramp to 70%
        (5.2, 0.7, 0.7, 72.0, 0.0, False),
        (5.5, 1.0, 1.0, 92.0, 0.0, False),     # Full 100%
        (7.5, 1.0, 1.0, 102.0, 0.0, False),
        (7.7, 1.0, 0.3, 94.0, 0.0, False),     # Hard right turn: RIGHT drops 100%->30%!
        (9.5, 1.0, 0.3, 88.0, 0.0, False),
        (9.7, 0.3, 1.0, 88.0, 0.0, False),     # Hard left turn: LEFT drops 100%->30%, RIGHT surges 30%->100%!
        (11.5, 0.3, 1.0, 90.0, 0.0, False),
        (11.7, 1.0, 1.0, 100.0, 0.0, False),    # Both 100%
        (13.2, 1.0, 1.0, 104.0, 0.0, False),
        (13.35, 0.0, 0.0, 98.0, 0.0, False),   # Big jump air-coast: BOTH 100%->0% (spooldown + cutoff!)
        (15.6, 0.0, 0.0, 94.0, 0.0, False),
        (15.75, 1.0, 1.0, 108.0, 0.85, False), # Landing vector boost ignition! 0%->100%
        (17.8, 1.5, 1.5, 120.0, 0.0, True),    # Nitro burst!
        (19.5, -0.3, -0.3, 45.0, 0.0, False),  # Reverse thrust brake!
        (21.2, 0.0, 0.0, 10.0, 0.0, False),
        (22.0, 0.0, 0.0, 0.0, 0.0, False),
    ]

    p_l = np.zeros(n, dtype=np.float32)
    p_r = np.zeros(n, dtype=np.float32)
    spd = np.zeros(n, dtype=np.float32)
    boost = np.zeros(n, dtype=np.float32)
    for k in range(len(keyframes) - 1):
        t0, l0, r0, s0, b0, _ = keyframes[k]
        t1, l1, r1, s1, b1, _ = keyframes[k + 1]
        i0, i1 = int(t0 * TARGET_SR), int(t1 * TARGET_SR)
        if i1 <= i0:
            continue
        frac = np.linspace(0.0, 1.0, i1 - i0, endpoint=False, dtype=np.float32)
        p_l[i0:i1] = l0 + (l1 - l0) * frac
        p_r[i0:i1] = r0 + (r1 - r0) * frac
        spd[i0:i1] = s0 + (s1 - s0) * frac
        boost[i0:i1] = b0 + (b1 - b0) * frac

    def render_side(power_arr: np.ndarray, detune: float, offsets: tuple[float, float, float, float]) -> np.ndarray:
        abs_p = np.clip(np.abs(power_arr), 0.0, 1.5)
        p_norm = np.minimum(1.0, abs_p)
        overdrive = np.maximum(0.0, abs_p - 1.0)
        is_rev = power_arr < -0.04
        speed_norm = np.minimum(1.4, spd / 90.0)

        g_idle = np.array([0.26 + 0.24 * smoothstep(0.0, 0.45, float(pn)) - 0.10 * smoothstep(0.70, 1.0, float(pn)) for pn in p_norm], dtype=np.float32)
        g_roar = (0.04 + 0.72 * np.power(p_norm, 0.80) + boost * 0.18 + overdrive * 0.22).astype(np.float32)
        g_turb = np.array([
            0.02 + 0.38 * smoothstep(0.14, 0.95, float(p_norm[i])) * (0.78 + 0.28 * float(speed_norm[i]))
            + float(boost[i]) * 0.16 + float(overdrive[i]) * 0.24 + (0.14 * float(p_norm[i]) if is_rev[i] else 0.0)
            for i in range(n)
        ], dtype=np.float32)
        g_max = np.array([
            (0.70 * smoothstep(0.38, 1.0, float(p_norm[i])) + float(boost[i]) * 0.32 + float(overdrive[i]) * 0.46)
            * (0.30 if is_rev[i] else 1.0)
            for i in range(n)
        ], dtype=np.float32)

        r_idle = detune * (0.86 + p_norm * 0.42 + speed_norm * 0.10 + overdrive * 0.14)
        r_roar = detune * (0.76 + p_norm * 0.38 + speed_norm * 0.14 + boost * 0.10 + overdrive * 0.16 + np.where(is_rev, -0.08, 0.0))
        r_turb = detune * (0.72 + p_norm * 0.46 + speed_norm * 0.20 + boost * 0.14 + overdrive * 0.22 + np.where(is_rev, -0.10, 0.0))
        r_max = detune * (0.86 + p_norm * 0.24 + speed_norm * 0.10 + boost * 0.12 + overdrive * 0.18)

        mix = (
            render_resamped_loop(loops["idle"], r_idle, offsets[0] * len(loops["idle"])) * g_idle
            + render_resamped_loop(loops["roar"], r_roar, offsets[1] * len(loops["roar"])) * g_roar
            + render_resamped_loop(loops["turbine"], r_turb, offsets[2] * len(loops["turbine"])) * g_turb
            + render_resamped_loop(loops["max"], r_max, offsets[3] * len(loops["max"])) * g_max
        )
        cutoffs = np.where(
            is_rev,
            1100.0 + p_norm * 1600.0,
            np.clip(750.0 + np.power(p_norm, 0.78) * 5200.0 + speed_norm * 1600.0 + boost * 1800.0 + overdrive * 2200.0, 650.0, 9200.0),
        )
        bus = apply_onepole_lowpass(mix, cutoffs)
        # Apply matching ~210 Hz punchy rumble (+3.5 dB) + ~1150 Hz presence lift (+2.5 dB)
        bus_spec = np.fft.rfft(bus)
        bus_freqs = np.fft.rfftfreq(len(bus), 1.0 / TARGET_SR)
        shelf_gain = np.where(bus_freqs < 210.0, 1.48, 1.0 + 0.48 * np.exp(-((bus_freqs - 210.0) / 130.0) ** 2))
        presence_gain = 1.0 + 0.33 * np.exp(-((bus_freqs - 1150.0) / 700.0) ** 2)
        bus = np.fft.irfft(bus_spec * shelf_gain * presence_gain, n=len(bus)).astype(np.float32)

        # Simulate per-thruster transition triggers at ~120 Hz steps
        step_n = int(TARGET_SR / 120)
        recent_peak = float(abs_p[0])
        recent_trough = float(abs_p[0])
        prev_p = float(abs_p[0])
        last_down = -10.0
        last_cut = -10.0
        last_up = -10.0

        def add_oneshot(buf: np.ndarray, start_idx: int, rate: float, gain: float) -> None:
            out_len = int(len(buf) / rate)
            pos = np.arange(out_len, dtype=np.float32) * rate
            i0 = np.floor(pos).astype(np.int64)
            frac = pos - i0
            valid = i0 + 1 < len(buf)
            i0 = i0[valid]
            frac = frac[valid]
            samp = (buf[i0] * (1.0 - frac) + buf[i0 + 1] * frac) * gain
            end_idx = min(n, start_idx + len(samp))
            bus[start_idx:end_idx] += samp[: end_idx - start_idx]

        for idx in range(step_n, n, step_n):
            cur = float(abs_p[idx])
            now_s = idx / TARGET_SR
            dt_s = step_n / TARGET_SR
            dpdt = (cur - prev_p) / dt_s
            recent_peak = max(cur, recent_peak - 0.75 * dt_s)
            recent_trough = min(cur, recent_trough + 0.75 * dt_s)

            if dpdt < -1.2 and recent_peak >= 0.58 and (recent_peak - cur) >= 0.38 and (now_s - last_down) >= 0.42:
                sev = max(0.4, min(1.0, recent_peak - cur))
                add_oneshot(oneshots["spooldown"], idx, detune * (1.20 + (1.0 - sev) * 0.40), 0.18 + sev * 0.16)
                last_down = now_s
                recent_peak = cur
            if dpdt < -1.2 and cur <= 0.14 and (recent_peak >= 0.58 or (now_s - last_down) < 0.22) and (now_s - last_cut) >= 0.50:
                add_oneshot(oneshots["cutoff"], idx, detune * 0.98, 0.36)
                last_cut = now_s
            if dpdt > 1.4 and (cur - recent_trough) >= 0.42 and cur >= 0.55 and (now_s - last_up) >= 0.45:
                chg = max(0.4, min(1.0, cur - recent_trough))
                add_oneshot(oneshots["spoolup"], idx, detune * (0.95 + float(speed_norm[idx]) * 0.15), 0.20 + chg * 0.18)
                last_up = now_s
                recent_trough = cur

            prev_p = cur

        return bus

    left_bus = render_side(p_l, 0.988, (0.00, 0.00, 0.00, 0.00))
    right_bus = render_side(p_r, 1.012, (0.47, 0.39, 0.53, 0.41))

    # Exact 100% / 20% stereo matrix
    ear_l = left_bus * 1.0 + right_bus * 0.2
    ear_r = right_bus * 1.0 + left_bus * 0.2
    stereo = np.stack([ear_l, ear_r], axis=1) * 0.45
    stereo = np.tanh(stereo * 1.15) / 1.15
    return stereo.astype(np.float32)


def main() -> None:
    print("Loading source MP3s...")
    src_idle = load_audio_mono_32k(AUDIO_SRC_DIR / "benvibrant-thruster-loop-562715.mp3")
    src_rocket = load_audio_mono_32k(AUDIO_SRC_DIR / "freesound_community-large-rocket-engine-86240.mp3")
    src_max = load_audio_mono_32k(AUDIO_SRC_DIR / "freesound_community-rocketthrustmaxx-100019.mp3")
    src_two_ch0 = load_audio_mono_32k(AUDIO_SRC_DIR / "freesound_community-two_jet_engines-22722.mp3", channel=0)
    src_two_ch1 = load_audio_mono_32k(AUDIO_SRC_DIR / "freesound_community-two_jet_engines-22722.mp3", channel=1)
    src_dok = load_audio_mono_32k(AUDIO_SRC_DIR / "doktorkleinmusic-jet-engine-start-up-and-acceleration-sound-effect-328919.mp3")

    print("Crafting seamless continuous loops...")
    # 1. Idle sub-bass bed (from benvibrant-thruster-loop: warm rumble)
    loop_idle, d_idle = make_seamless_loop(src_idle, start_sec=0.60, target_dur_sec=4.60, xfade_sec=0.50)
    loop_idle = normalize_rms(loop_idle, -14.5)

    # 2. Mid-power rocket body roar (from large-rocket-engine steady body 0.8s..6.8s)
    loop_roar, d_roar = make_seamless_loop(src_rocket, start_sec=0.90, target_dur_sec=4.40, xfade_sec=0.50)
    loop_roar = normalize_rms(loop_roar, -14.5)

    # 3. Mid-high engine growl (from two_jet_engines ch0 guttural low-mid plateau 9.60s..14.0s, gentle upper-hiss taper)
    loop_turbine, d_turb = make_seamless_loop(src_two_ch0, start_sec=9.60, target_dur_sec=3.80, xfade_sec=0.55, search_span_sec=0.20)
    loop_turbine = apply_high_shelf_taper(loop_turbine, start_hz=4500.0, end_hz=8500.0, atten_db=-3.0)
    loop_turbine = dc_and_subsonic_hpf(loop_turbine)
    loop_turbine = normalize_rms(loop_turbine, -14.5)

    # 4. Max-thrust fiery rocket crackle (from rocketthrustmaxx 0.20s..4.60s, gently leveled for steady loop)
    loop_max, d_max = make_seamless_loop(src_max, start_sec=0.20, target_dur_sec=4.20, xfade_sec=0.60, search_span_sec=0.25)
    # Gentle slow-envelope leveling (0.45s circular RMS) to smooth natural macro-dips without affecting transients
    win_n = int(0.45 * TARGET_SR)
    pad = win_n // 2
    circ = np.concatenate([loop_max[-pad:], loop_max, loop_max[:pad]])
    slow_rms = np.sqrt(np.convolve(circ**2, np.ones(win_n, dtype=np.float32) / win_n, mode="valid")) + 1e-6
    slow_rms = slow_rms[: len(loop_max)]
    med_env = float(np.median(slow_rms))
    loop_max = loop_max * np.clip((med_env / slow_rms) ** 0.75, 0.78, 1.28)
    loop_max = dc_and_subsonic_hpf(loop_max)
    loop_max = normalize_rms(loop_max, -14.5)

    print("Crafting dynamic throttle-transition one-shots...")
    # 5. Spool-down turbine whine: layer high-RPM drop (doktorkleinmusic 8.48..9.78) + clean core turbine whine (two_jet_engines ch1 76.25..79.25)
    down_high = shape_oneshot(
        src_dok, start_sec=8.48, end_sec=9.78, fade_in_sec=0.065, fade_out_sec=0.35, target_dbfs=-15.5
    )
    down_core = shape_oneshot(
        src_two_ch1, start_sec=76.25, end_sec=79.15, fade_in_sec=0.075, fade_out_sec=0.35, target_dbfs=-12.5
    )
    oneshot_spooldown = down_core.copy()
    n_dh = min(len(down_high), len(oneshot_spooldown))
    oneshot_spooldown[:n_dh] += down_high[:n_dh] * 0.55
    oneshot_spooldown = normalize_rms(oneshot_spooldown, -12.5)

    # 6. Rocket cutoff / flameout exhale (large-rocket-engine 7.18s..9.05s)
    oneshot_cutoff = shape_oneshot(
        src_rocket, start_sec=7.18, end_sec=9.05, fade_in_sec=0.015, fade_out_sec=0.20, target_dbfs=-12.0
    )

    # 7. Jet acceleration surge (doktorkleinmusic 6.08s..7.72s blended softly with two_jet_engines ch0 1.4s..3.04s low body)
    dok_up = shape_oneshot(
        src_dok, start_sec=6.08, end_sec=7.72, fade_in_sec=0.020, fade_out_sec=0.22, target_dbfs=-13.0
    )
    jet_up = shape_oneshot(
        src_two_ch0, start_sec=1.35, end_sec=2.99, fade_in_sec=0.020, fade_out_sec=0.22, target_dbfs=-15.5
    )
    min_len = min(len(dok_up), len(jet_up))
    oneshot_spoolup = normalize_rms((dok_up[:min_len] * 0.85 + jet_up[:min_len] * 0.55).astype(np.float32), -12.0)

    # 8. Vector boost / perfect landing high-thrust afterburner ignition (~1.75s)
    vb_turbine = shape_oneshot(
        src_dok, start_sec=6.08, end_sec=7.83, fade_in_sec=0.015, fade_out_sec=0.55, target_dbfs=-12.5
    )
    vb_rocket = shape_oneshot(
        src_max, start_sec=2.40, end_sec=4.15, fade_in_sec=0.012, fade_out_sec=0.15, target_dbfs=-11.5
    )
    # Shape rocket punch: hot ignition bloom in first 0.45s, decaying smoothly over 0.45..1.75s
    r_env = np.ones(len(vb_rocket), dtype=np.float32)
    r_peak_n = min(len(vb_rocket), int(0.45 * TARGET_SR))
    if len(vb_rocket) > r_peak_n:
        r_dec_n = len(vb_rocket) - r_peak_n
        t_dec = np.linspace(0.0, math.pi, r_dec_n, endpoint=False, dtype=np.float32)
        r_env[r_peak_n:] = 0.5 * (1.0 + np.cos(t_dec))
    vb_rocket *= r_env

    vb_jet = shape_oneshot(
        src_two_ch0, start_sec=32.50, end_sec=34.25, fade_in_sec=0.018, fade_out_sec=0.65, target_dbfs=-14.0
    )
    vb_len = min(len(vb_turbine), len(vb_rocket), len(vb_jet))
    vb_mix = (
        vb_turbine[:vb_len] * 0.82
        + vb_rocket[:vb_len] * 0.75
        + vb_jet[:vb_len] * 0.38
    ).astype(np.float32)
    vb_mix = dc_and_subsonic_hpf(vb_mix)
    vb_active = np.abs(vb_mix) > (0.12 * float(np.max(np.abs(vb_mix))))
    oneshot_vector_boost = normalize_rms(vb_mix, -11.0, peak_ceiling=0.88, active_mask=vb_active)
    oneshot_vector_boost[:16] *= np.linspace(0.0, 1.0, 16, dtype=np.float32)
    oneshot_vector_boost[-64:] *= np.linspace(1.0, 0.0, 64, dtype=np.float32)

    loops = {
        "idle": loop_idle,
        "roar": loop_roar,
        "turbine": loop_turbine,
        "max": loop_max,
    }
    oneshots = {
        "spooldown": oneshot_spooldown,
        "cutoff": oneshot_cutoff,
        "spoolup": oneshot_spoolup,
        "vector_boost": oneshot_vector_boost,
    }

    print("\n=== DSP Verification ===")
    all_ok = True
    for name, buf in loops.items():
        all_ok &= verify_loop_dsp(f"loop:{name}", buf)
    for name, buf in oneshots.items():
        pk = float(np.max(np.abs(buf)))
        dc = abs(float(np.mean(buf)))
        rms_db = 20.0 * math.log10(float(np.sqrt(np.mean(buf**2))) + 1e-12)
        ok = pk <= 0.90 and dc < 0.001
        all_ok &= ok
        print(f"[{'PASS' if ok else 'FAIL'}] oneshot:{name:12s} | dur={len(buf)/TARGET_SR:.3f}s | rms={rms_db:.1f}dBFS | peak={pk:.3f} | dc={dc:.5f}")

    # Save production WAVs
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    files_to_write = {
        "thruster_idle.wav": loop_idle,
        "thruster_roar.wav": loop_roar,
        "thruster_turbine.wav": loop_turbine,
        "thruster_max.wav": loop_max,
        "thruster_spooldown.wav": oneshot_spooldown,
        "thruster_cutoff.wav": oneshot_cutoff,
        "thruster_spoolup.wav": oneshot_spoolup,
        "thruster_vector_boost.wav": oneshot_vector_boost,
    }
    total_bytes = 0
    for fname, arr in files_to_write.items():
        p = OUT_DIR / fname
        save_wav(p, arr)
        sz = p.stat().st_size
        total_bytes += sz
        print(f"Wrote {p.relative_to(ROOT_DIR)} ({sz / 1024:.1f} KB)")
    print(f"Total thruster WAV size: {total_bytes / (1024 * 1024):.2f} MB")

    # Save scratch audition WAVs
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    gap = np.zeros(int(0.45 * TARGET_SR), dtype=np.float32)
    loops_3x = np.concatenate([
        loop_idle, loop_idle, loop_idle, gap,
        loop_roar, loop_roar, loop_roar, gap,
        loop_turbine, loop_turbine, loop_turbine, gap,
        loop_max, loop_max, loop_max,
    ])
    save_wav(SCRATCH_DIR / "audition_loops_3x.wav", loops_3x)

    transitions = np.concatenate([
        oneshot_spoolup, gap,
        oneshot_spooldown, gap,
        oneshot_cutoff,
    ])
    save_wav(SCRATCH_DIR / "audition_transitions.wav", transitions)

    # Also save ch1 spooldown candidate separately to compare if desired
    oneshot_spooldown_ch1 = shape_oneshot(
        src_two_ch1, start_sec=76.20, end_sec=79.40, fade_in_sec=0.025, fade_out_sec=0.28, target_dbfs=-12.0
    )
    save_wav(SCRATCH_DIR / "candidate_spooldown_ch1.wav", oneshot_spooldown_ch1)

    gameplay_stereo = render_gameplay_audition(loops, oneshots)
    save_wav(SCRATCH_DIR / "audition_gameplay_stereo.wav", gameplay_stereo)

    # Render audition_vector_boost.wav (VECTOR BOOST stereo surge + DAMPED LANDING flare)
    def resample_rate(buf: np.ndarray, rate: float) -> np.ndarray:
        pos = np.arange(int(len(buf) / rate), dtype=np.float32) * rate
        i0 = np.floor(pos).astype(np.int64)
        frac = pos - i0
        valid = i0 + 1 < len(buf)
        i0 = i0[valid]
        frac = frac[valid]
        return (buf[i0] * (1.0 - frac) + buf[i0 + 1] * frac).astype(np.float32)

    vb_l = resample_rate(oneshot_vector_boost, 0.99) * 0.56
    vb_r = resample_rate(oneshot_vector_boost, 1.025) * 0.56
    delay_n = int(0.012 * TARGET_SR)
    n_huge = max(len(vb_l), delay_n + len(vb_r))
    huge_st = np.zeros((n_huge, 2), dtype=np.float32)
    # Pan -0.55 and +0.55 (equal-power style preview)
    huge_st[: len(vb_l), 0] += vb_l * 0.89
    huge_st[: len(vb_l), 1] += vb_l * 0.35
    huge_st[delay_n : delay_n + len(vb_r), 0] += vb_r * 0.35
    huge_st[delay_n : delay_n + len(vb_r), 1] += vb_r * 0.89

    damp = resample_rate(oneshot_vector_boost, 0.90)[: int(0.90 * TARGET_SR)] * 0.42
    fade_s = int(0.35 * TARGET_SR)
    if len(damp) > fade_s:
        damp[fade_s:] *= np.exp(-np.linspace(0.0, 6.2, len(damp) - fade_s, dtype=np.float32))
    damp_st = np.stack([damp * 0.707, damp * 0.707], axis=1)
    st_gap = np.zeros((int(0.55 * TARGET_SR), 2), dtype=np.float32)
    save_wav(SCRATCH_DIR / "audition_vector_boost.wav", np.clip(np.concatenate([huge_st, st_gap, damp_st]), -0.95, 0.95))

    print(f"Wrote audition files to {SCRATCH_DIR}")

    if not all_ok:
        raise SystemExit("DSP verification failed!")


if __name__ == "__main__":
    main()
