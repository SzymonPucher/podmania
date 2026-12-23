"""
Bakes the seamless road and canyon-wall texture sets used by src/world/track/terrainShader.ts:
crisp 1024 px albedo + tangent-space normal and 512 px roughness per biome, plus one shared
close-range detail tile.

The look follows the original procedural ground textures (same mean tone per biome, low contrast)
but adds real fine structure: grit, pebbles, hairline cracks, thin sediment layers, panel seams.
Everything is generated on a 16 m x 16 m torus with numpy (64 px per metre), so tiles never show a seam.

Usage (all sets, or only the named ones):
  blender --background --factory-startup --python scripts/blender/bake_terrain_textures.py -- [desert desert_wall ...]
Outside Blender (any Python with numpy) it writes PNG files instead: --png <dir>
"""
import os
import struct
import sys
import zlib

import numpy as np

try:
    import bpy
except ImportError:
    bpy = None

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "textures")

S = 1024
TILE_M = 16.0
PX_M = TILE_M / S


# --------------------------------------------------------------------------- noise helpers
def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def noise(seed, beta=2.0, lo=0.0, hi=0.0, ax=1.0, ay=1.0, shear=0.0, size=S):
    """Seamless unit-variance noise with a 1/f^beta spectrum between lo and hi cycles per tile.
    ax / ay > 1 stretch the features along x / y."""
    white = np.random.default_rng(seed).standard_normal((size, size))
    fy = np.fft.fftfreq(size)[:, None] * size
    fx = np.fft.rfftfreq(size)[None, :] * size
    k = np.sqrt((fx * ax) ** 2 + ((fy + shear * fx) * ay) ** 2)
    k[0, 0] = 1.0
    k = np.maximum(k, 1e-3)
    amp = k ** (-beta / 2.0)
    if lo:
        amp = amp / (1.0 + (lo / k) ** 6)
    if hi:
        amp = amp / (1.0 + (k / hi) ** 6)
    amp[0, 0] = 0.0
    n = np.fft.irfft2(np.fft.rfft2(white) * amp, (size, size))
    n -= n.mean()
    return n / max(n.std(), 1e-9)


def layers(seed, beta, lo, hi, warp):
    """Thin horizontal layers: a seamless 1D profile up the wall, bent by `warp` (in pixels)."""
    white = np.random.default_rng(seed).standard_normal(S * 4)
    k = np.fft.rfftfreq(S * 4) * S * 4
    k[0] = 1.0
    amp = k ** (-beta / 2.0) / (1.0 + (lo / k) ** 6) / (1.0 + (k / hi) ** 6)
    amp[0] = 0.0
    prof = np.fft.irfft(np.fft.rfft(white) * amp, S * 4)
    prof = (prof - prof.mean()) / prof.std()
    y = (np.arange(S)[:, None] + warp) * 4.0
    i0 = np.floor(y).astype(np.int64)
    f = y - i0
    return prof[i0 % (S * 4)] * (1.0 - f) + prof[(i0 + 1) % (S * 4)] * f


def cells(seed, nx, ny, warp=None, jitter=0.92):
    """Seamless Voronoi. Returns nearest distance and crack distance (both in metres) and a cell id."""
    r = np.random.default_rng(seed)
    px = 0.5 + (r.random((ny, nx)) - 0.5) * jitter
    py = 0.5 + (r.random((ny, nx)) - 0.5) * jitter
    cid = r.random((ny, nx))
    x = np.arange(S)[None, :] / S * nx * np.ones((S, 1))
    y = np.arange(S)[:, None] / S * ny * np.ones((1, S))
    if warp is not None:
        x = x + warp[0] / TILE_M * nx
        y = y + warp[1] / TILE_M * ny
    ix = np.floor(x).astype(np.int64)
    iy = np.floor(y).astype(np.int64)
    f1 = np.full((S, S), 1e9)
    f2 = np.full((S, S), 1e9)
    ident = np.zeros((S, S))
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            cx, cy = ix + ox, iy + oy
            gx, gy = cx % nx, cy % ny
            dx = (cx + px[gy, gx] - x) * TILE_M / nx
            dy = (cy + py[gy, gx] - y) * TILE_M / ny
            d = np.sqrt(dx * dx + dy * dy)
            near = d < f1
            f2 = np.where(near, f1, np.minimum(f2, d))
            ident = np.where(near, cid[gy, gx], ident)
            f1 = np.where(near, d, f1)
    return f1, f2 - f1, ident


def grad(h):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    return gx, gy


def lines(n, level, width_m):
    """Hairlines of constant width along the contour n == level."""
    gx, gy = grad(n)
    d = np.abs(n - level) / np.maximum(np.sqrt(gx * gx + gy * gy), 1e-5) * PX_M
    return 1.0 - smooth(width_m * 0.45, width_m, d)


def stones(seed, n, rmin, rmax, share, warp=None):
    """Crisp embedded grit / pebbles. Returns dome height (0..1), mask and per-stone tone (-1..1)."""
    f1, _, ident = cells(seed, n, n, warp, 0.8)
    pick = np.modf(ident * 7.31)[0]
    rad = np.where(pick < share, rmin + (rmax - rmin) * np.modf(ident * 31.7)[0] ** 2, 0.0)
    dome = np.sqrt(np.clip(1.0 - (f1 / np.maximum(rad, 1e-6)) ** 2, 0.0, 1.0)) * (rad > 0)
    return dome, smooth(0.0, 0.35, dome), np.modf(ident * 113.3)[0] * 2.0 - 1.0


def pack(name, lum, rough, height, strength, tint, mean, sd, mean_rough, colour=None):
    """Normalises tone to the biome's target mean / contrast and derives the normal map from height (m)."""
    lum = (lum - lum.mean()) / lum.std()
    lum = np.clip(lum, -4.2, 3.0) * sd
    rgb = np.stack([mean[i] + lum * tint[i] for i in range(3)], -1)
    if colour is not None:
        rgb = rgb + colour
    rgb += (np.array(mean) - rgb.reshape(-1, 3).mean(0))
    gx, gy = grad(height)
    nx, ny = -gx / PX_M * strength, gy / PX_M * strength
    lim = np.maximum(1.0, np.sqrt(nx * nx + ny * ny) / 1.15)
    nx, ny = nx / lim, ny / lim
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + 1.0)
    normal = np.stack([nx * inv, ny * inv, inv], -1) * 127.5 + 127.5
    rough = mean_rough + (rough - rough.mean())
    rough = rough.reshape(S // 2, 2, S // 2, 2).mean((1, 3))
    save(name + "_albedo", rgb, 82)
    save(name + "_normal", normal, 84)
    save(name + "_rough", np.repeat(rough[..., None], 3, -1), 70)


# --------------------------------------------------------------------------- road surfaces
def road_base(seed, grit=0.5, pebble=0.32):
    """Fine grain, grit and pebbles shared by every natural road."""
    warp = (noise(seed + 1, 2.4, hi=60) * 0.05, noise(seed + 2, 2.4, hi=60) * 0.05)
    macro = noise(seed + 3, 3.0, hi=10)
    grain = noise(seed + 4, 0.7, lo=90)
    streak = noise(seed + 5, 1.5, lo=5, hi=190, ax=1.0, ay=16.0)
    g_h, g_m, g_t = stones(seed + 6, 120, 0.012, 0.036, grit, warp)
    p_h, p_m, p_t = stones(seed + 7, 46, 0.03, 0.095, pebble, warp)
    lum = macro * 1.0 + grain * 1.15 + streak * 0.85
    lum = lum + g_m * (g_t * 2.4 - 1.5) + p_m * (p_t * 2.0 - 1.1)
    # Contact shadow on the lee side of each stone keeps them readable at speed
    lum = lum - np.clip(np.roll(p_m, (3, 2), (0, 1)) - p_m, 0, 1) * 2.6
    h = grain * 0.0011 + macro * 0.002 + streak * 0.0011 + g_h * 0.010 + p_h * 0.022
    rough = grain * 5.0 + macro * 6.0 - p_m * 14.0
    return macro, grain, streak, warp, lum, rough, h


def road_desert(name, seed, geode):
    macro, grain, _, _, lum, rough, h = road_base(seed)
    phase = np.arange(S)[:, None] / S * np.pi * 2 * 34 + noise(seed + 20, 3.0, hi=14) * 2.3
    ripple = np.sin(phase) * 0.72 + np.sin(phase * 2 + 0.7) * 0.2
    where = smooth(-0.2, 1.1, macro)
    lum += ripple * where * 1.15
    h += ripple * where * 0.0075
    crack = lines(noise(seed + 21, 2.6, hi=26), 0.15, 0.022) * smooth(0.35, 1.0, noise(seed + 22, 3.0, hi=12))
    lum -= crack * 4.6
    h -= crack * 0.010
    colour = None
    if geode:
        f = np.random.default_rng(seed + 30).random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
        violet, teal = f > 0.9982, f < 0.0014
        colour = violet[..., None] * np.array([12, -16, 26.0]) + teal[..., None] * np.array([-22, 14, 10.0])
        rough = rough - (violet | teal) * 130.0
    mean = (226.9, 226.0, 224.0) if geode else (225.6, 224.6, 222.6)
    pack(name, lum, rough, h, 1.0, (1.0, 1.02, 1.08), mean, 9.6, 198 if geode else 223, colour)


def road_volcanic(name, seed):
    macro, grain, _, warp, lum, rough, h = road_base(seed, 0.55, 0.36)
    w2 = (noise(seed + 10, 2.6, hi=40) * 0.22, noise(seed + 11, 2.6, hi=40) * 0.22)
    _, e1, c1 = cells(seed + 12, 9, 9, w2)
    _, e2, c2 = cells(seed + 13, 25, 25, w2)
    keep = smooth(-0.7, 0.5, noise(seed + 14, 3.0, hi=14))
    crack = (1 - smooth(0.012, 0.036, e1)) * (0.45 + 0.55 * keep)
    fine = (1 - smooth(0.007, 0.022, e2)) * smooth(-0.1, 0.9, noise(seed + 15, 3.0, hi=16)) * 0.8
    lum += (c1 - 0.5) * 1.5 + (c2 - 0.5) * 0.8 - crack * 7.0 - fine * 4.6
    h += (c1 - 0.5) * 0.008 - crack * 0.026 - fine * 0.012
    rough += crack * 40 - smooth(0.6, 1.6, macro) * 55
    pack(name, lum, rough, h, 1.0, (1.0, 0.99, 0.98), (213.1, 212.4, 211.8), 12.5, 192)


def road_glacier(name, seed):
    macro, grain, _, _, lum, rough, h = road_base(seed, 0.3, 0.14)
    lum = lum * 0.55
    h = h * 0.55
    shear = noise(seed + 10, 2.5, hi=30, ax=5.5, ay=1.0, shear=0.28)
    veins = lines(shear, 0.0, 0.030) + lines(shear, 0.9, 0.020) * 0.8 + lines(shear, -1.0, 0.018) * 0.7
    veins = veins * smooth(-0.5, 0.7, noise(seed + 11, 3.0, hi=14))
    frost = smooth(-0.1, 1.2, macro + noise(seed + 12, 1.6, lo=8, hi=160) * 0.35)
    dark = lines(noise(seed + 13, 2.6, hi=22), 0.4, 0.020) * smooth(0.0, 0.9, noise(seed + 14, 3.0, hi=12))
    lum += veins * 3.4 + frost * 1.6 - dark * 3.4
    h += veins * 0.007 + frost * 0.006 - dark * 0.010
    rough += frost * 60 - veins * 40
    pack(name, lum, rough, h, 1.0, (1.12, 1.0, 0.86), (230.7, 233.4, 236.0), 8.8, 132)


def road_skyway(name, seed):
    macro, grain, streak, _, lum, rough, h = road_base(seed, 0.22, 0.05)
    lum = lum * 0.55 + streak * 0.6
    h = h * 0.4
    panel = TILE_M / 4
    x = (np.arange(S)[None, :] * PX_M) % panel
    y = (np.arange(S)[:, None] * PX_M) % panel
    d = np.minimum(np.minimum(x, panel - x) * np.ones((S, 1)), np.minimum(y, panel - y) * np.ones((1, S)))
    seam = 1 - smooth(0.012, 0.030, d)
    bevel = smooth(0.026, 0.042, d) * (1 - smooth(0.05, 0.085, d))
    tone = np.random.default_rng(seed + 9).random((4, 4)).repeat(S // 4, 0).repeat(S // 4, 1)
    lum += (tone - 0.5) * 2.4 - seam * 8.5 + bevel * 2.0
    h -= seam * 0.018
    h += smooth(0.03, 0.09, d) * 0.004
    rough += seam * 50 + (tone - 0.5) * 24
    pack(name, lum, rough, h, 1.0, (1.03, 1.0, 0.96), (225.1, 228.2, 232.7), 9.0, 162)


def road_badlands(name, seed):
    macro, grain, _, _, lum, rough, h = road_base(seed, 0.5, 0.3)
    w2 = (noise(seed + 10, 2.5, hi=46) * 0.2, noise(seed + 11, 2.5, hi=46) * 0.2)
    _, e1, c1 = cells(seed + 12, 13, 13, w2)
    _, e2, _ = cells(seed + 13, 34, 34, w2)
    keep = smooth(-0.6, 0.6, noise(seed + 14, 3.0, hi=14))
    crack = (1 - smooth(0.010, 0.030, e1)) * keep
    fine = (1 - smooth(0.006, 0.018, e2)) * smooth(0.2, 1.1, noise(seed + 15, 3.0, hi=16)) * 0.7
    lum += (c1 - 0.5) * 1.1 - crack * 6.0 - fine * 3.6
    h += keep * smooth(0.02, 0.12, e1) * 0.006 - crack * 0.020 - fine * 0.008
    pack(name, lum, rough + crack * 20, h, 1.0, (1.0, 0.98, 1.04), (220.5, 222.9, 215.6), 9.8, 213)


def road_starlight(name, seed):
    macro, grain, _, warp, lum, rough, h = road_base(seed, 0.42, 0.22)
    f1, _, ident = cells(seed + 10, 15, 15, warp, 0.7)
    rad = np.where(ident < 0.26, 0.10 + 0.30 * np.modf(ident * 17.7)[0] ** 1.6, 0.0)
    q = f1 / np.maximum(rad, 1e-6)
    rim = np.exp(-((q - 1.0) / 0.14) ** 2) * (rad > 0)
    bowl = (1 - smooth(0.55, 1.0, q)) * (rad > 0)
    lum += rim * 1.3 - bowl * 0.9
    h += rim * rad * 0.045 - bowl * rad * 0.07
    f2, _, id2 = cells(seed + 40, 6, 6, warp, 0.8)
    r2 = np.where(id2 < 0.6, 0.55 + 1.0 * np.modf(id2 * 23.3)[0], 0.0)
    lum += (1 - smooth(0.72, 1.0, f2 / np.maximum(r2, 1e-6))) * (r2 > 0) * 1.7
    crack = lines(noise(seed + 21, 2.6, hi=24), 0.1, 0.018) * smooth(0.3, 1.0, noise(seed + 22, 3.0, hi=12))
    lum -= crack * 3.6
    h -= crack * 0.008
    f = np.random.default_rng(seed + 30).random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    glint = f > 0.9975
    colour = glint[..., None] * np.array([-14, 6, 24.0])
    pack(name, lum, rough - glint * 110, h, 1.0, (1.04, 1.0, 0.94), (218.7, 221.3, 230.2), 8.6, 171, colour)


# --------------------------------------------------------------------------- canyon walls (x = along track, y = up)
def wall_sediment(name, seed, mean, sd, rough_mean, tint, flute=0.35, joint=0.7, lam=1.0, glints=None, strength=1.0):
    """Layered rock: soft beds, crisp thin laminations, sparse vertical joints, pits and grain."""
    bend = noise(seed + 1, 3.2, hi=9, ax=1.6) * 26 + noise(seed + 2, 2.2, lo=6, hi=70, ax=2.0) * 3.2
    beds = layers(seed + 3, 1.6, 2, 26, bend)
    thin = layers(seed + 4, 0.9, 26, 190, bend * 1.02 + noise(seed + 5, 2.0, lo=20, hi=200, ax=2.4) * 1.1)
    fade = smooth(-1.1, 0.9, noise(seed + 6, 2.6, hi=14, ax=2.2))
    thin = thin * (0.35 + 0.65 * fade)
    grain = noise(seed + 7, 0.75, lo=70)
    macro = noise(seed + 8, 3.0, hi=8)
    rills = noise(seed + 9, 1.8, lo=5, hi=120, ax=1.0, ay=9.0)
    cracks = lines(noise(seed + 10, 2.6, hi=22, ax=1.0, ay=3.4), 0.2, 0.034)
    cracks *= smooth(0.15, 0.95, noise(seed + 11, 3.0, hi=12, ay=1.8))
    ledge = lines(beds + noise(seed + 12, 2.0, lo=10, hi=90) * 0.10, 0.75, 0.040) * smooth(-0.1, 0.9, noise(seed + 13, 2.8, hi=12, ax=2.0))
    pit_h, pit_m, _ = stones(seed + 14, 74, 0.02, 0.065, 0.30)
    pit_m = pit_m * smooth(-0.2, 1.0, noise(seed + 15, 2.8, hi=16))
    lum = macro * 0.8 + beds * 1.0 + thin * 1.05 * lam + grain * 1.0 + rills * flute * 1.6
    lum = lum - cracks * 4.4 * joint - ledge * 3.0 * lam - pit_m * 2.6
    h = beds * 0.022 + thin * 0.0085 * lam + grain * 0.0012 + rills * 0.012 * flute
    h = h - cracks * 0.032 * joint - ledge * 0.024 * lam - pit_h * pit_m * 0.018
    rough = grain * 6 + beds * 5 + cracks * 20
    colour = None
    if glints is not None:
        f = np.random.default_rng(seed + 30).random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
        colour = (f > 0.9986)[..., None] * np.array(glints[0], float) + (f < 0.0012)[..., None] * np.array(glints[1], float)
        rough = rough - ((f > 0.9986) | (f < 0.0012)) * 120
    pack(name, lum, rough, h, strength, tint, mean, sd, rough_mean, colour)


def wall_volcanic(name, seed):
    w = (noise(seed + 1, 2.6, hi=34) * 0.24, noise(seed + 2, 2.6, hi=34) * 0.34)
    _, e1, c1 = cells(seed + 3, 11, 4, w)
    _, e2, c2 = cells(seed + 4, 24, 13, w)
    grain = noise(seed + 5, 0.75, lo=70)
    macro = noise(seed + 6, 3.0, hi=9)
    rills = noise(seed + 7, 1.7, lo=6, hi=130, ax=1.0, ay=7.0)
    crack = (1 - smooth(0.016, 0.050, e1)) * (0.5 + 0.5 * smooth(-0.8, 0.5, noise(seed + 8, 3.0, hi=12)))
    fine = (1 - smooth(0.009, 0.027, e2)) * smooth(-0.3, 0.8, noise(seed + 9, 3.0, hi=16)) * 0.85
    ves_h, ves_m, _ = stones(seed + 10, 90, 0.012, 0.045, 0.34)
    ves_m = ves_m * smooth(0.0, 1.0, noise(seed + 11, 2.8, hi=14))
    lum = macro * 0.9 + (c1 - 0.5) * 2.2 + (c2 - 0.5) * 1.2 + grain * 1.1 + rills * 0.9
    lum = lum - crack * 5.6 - fine * 3.6 - ves_m * 2.4
    h = (c1 - 0.5) * 0.05 + (c2 - 0.5) * 0.02 + grain * 0.0012 + rills * 0.008 - crack * 0.045 - fine * 0.018 - ves_h * ves_m * 0.012
    pack(name, lum, grain * 6 + crack * 34 - smooth(0.6, 1.6, macro) * 8, h, 0.85, (1.0, 0.98, 0.97), (208, 206, 205), 14.5, 196)


def wall_glacier(name, seed):
    bend = noise(seed + 1, 3.2, hi=8, ax=1.4) * 44
    beds = layers(seed + 2, 1.8, 2, 30, bend)
    grain = noise(seed + 3, 0.8, lo=60)
    macro = noise(seed + 4, 3.0, hi=8)
    shear = noise(seed + 5, 2.5, hi=28, ax=4.2, ay=1.0, shear=0.42)
    veins = lines(shear, 0.0, 0.036) + lines(shear, 0.95, 0.024) * 0.8 + lines(shear, -0.95, 0.022) * 0.8
    veins *= smooth(-0.5, 0.7, noise(seed + 6, 3.0, hi=13))
    w = (noise(seed + 7, 2.6, hi=30) * 0.3, noise(seed + 8, 2.6, hi=30) * 0.3)
    _, e1, c1 = cells(seed + 9, 6, 5, w)
    crack = (1 - smooth(0.012, 0.040, e1)) * smooth(-0.2, 0.8, noise(seed + 10, 3.0, hi=12))
    frost = smooth(0.0, 1.3, macro + noise(seed + 11, 1.5, lo=8, hi=180) * 0.4)
    rills = noise(seed + 12, 1.8, lo=5, hi=110, ax=1.0, ay=8.0)
    lum = macro * 0.8 + beds * 0.8 + (c1 - 0.5) * 1.4 + grain * 0.75 + rills * 0.25 + veins * 2.3 + frost * 1.4 - crack * 4.2
    h = beds * 0.016 + (c1 - 0.5) * 0.035 + rills * 0.0025 + veins * 0.007 + frost * 0.006 + grain * 0.0008 - crack * 0.030
    pack(name, lum, frost * 60 - veins * 30 + grain * 6, h, 0.9, (1.14, 1.0, 0.86), (224, 229, 234), 10.5, 140)


def wall_skyway(name, seed):
    grain = noise(seed + 1, 0.75, lo=70)
    macro = noise(seed + 2, 3.0, hi=8)
    stain = noise(seed + 3, 1.8, lo=4, hi=120, ax=1.0, ay=10.0)
    panel = TILE_M / 4
    row = (np.arange(S) * PX_M // panel).astype(int)
    x = (np.arange(S)[None, :] * PX_M + (row % 2)[:, None] * panel * 0.5) % panel
    y = (np.arange(S)[:, None] * PX_M) % panel * np.ones((1, S))
    d = np.minimum(np.minimum(x, panel - x), np.minimum(y, panel - y))
    seam = 1 - smooth(0.014, 0.036, d)
    bevel = smooth(0.03, 0.05, d) * (1 - smooth(0.06, 0.10, d))
    col = ((np.arange(S)[None, :] * PX_M + (row % 2)[:, None] * panel * 0.5) // panel).astype(int) % 4
    tone = np.random.default_rng(seed + 4).random((4, 4))[row[:, None], col]
    chip = lines(noise(seed + 5, 2.6, hi=24), 0.2, 0.022) * smooth(0.5, 1.2, noise(seed + 6, 3.0, hi=12))
    pit_h, pit_m, _ = stones(seed + 7, 80, 0.012, 0.04, 0.2)
    lum = macro * 0.8 + stain * 0.95 + grain * 0.9 + (tone - 0.5) * 2.2 - seam * 6.0 + bevel * 1.4 - chip * 3.0 - pit_m * 1.8
    h = smooth(0.03, 0.10, d) * 0.010 - seam * 0.022 - chip * 0.010 - pit_h * 0.010 + grain * 0.0009 + stain * 0.003 + (tone - 0.5) * 0.004
    pack(name, lum, seam * 40 + grain * 6 + (tone - 0.5) * 24, h, 0.9, (1.03, 1.0, 0.96), (222, 224, 227), 9.6, 166)


def bedrock(name, seed):
    """Dark rock below the road: broad uneven layers, blocks of slightly different tone, a few cracks."""
    w = (noise(seed + 1, 2.6, hi=30) * 0.30, noise(seed + 2, 2.6, hi=30) * 0.30)
    _, e1, c1 = cells(seed + 3, 7, 7, w)
    beds = layers(seed + 5, 1.6, 2, 22, noise(seed + 4, 3.0, hi=8) * 40)
    grain = noise(seed + 6, 0.8, lo=60)
    macro = noise(seed + 7, 3.0, hi=9)
    lumps = noise(seed + 8, 1.7, lo=4, hi=90)
    crack = (1 - smooth(0.014, 0.046, e1)) * smooth(-0.3, 0.8, noise(seed + 9, 3.0, hi=12))
    pit_h, pit_m, _ = stones(seed + 10, 70, 0.02, 0.07, 0.3)
    lum = macro * 1.1 + beds * 0.8 + (c1 - 0.5) * 1.6 + lumps * 0.9 + grain * 0.9 - crack * 3.6 - pit_m * 1.6
    h = (c1 - 0.5) * 0.05 + beds * 0.02 + lumps * 0.010 + grain * 0.0012 - crack * 0.035 - pit_h * pit_m * 0.015
    pack(name, lum, grain * 6 + crack * 20, h, 0.9, (1.0, 1.0, 1.0), (189, 188, 189), 17.0, 226)


def detail(name, seed):
    """Shared close-range tile: rg = surface slope, b = brightness (128 = neutral)."""
    warp = (noise(seed + 1, 2.2, hi=120) * 0.10, noise(seed + 2, 2.2, hi=120) * 0.10)
    g_h, g_m, g_t = stones(seed + 3, 84, 0.03, 0.085, 0.6, warp)
    p_h, p_m, p_t = stones(seed + 4, 34, 0.09, 0.22, 0.4, warp)
    grain = noise(seed + 5, 0.9, lo=50)
    crack = lines(noise(seed + 6, 2.4, hi=34), 0.1, 0.045) * smooth(0.1, 0.9, noise(seed + 7, 3.0, hi=16))
    lum = grain * 0.9 + g_m * g_t * 1.5 + p_m * (p_t * 1.3 - 0.3) - crack * 3.2
    lum -= np.clip(np.roll(p_m, (4, 3), (0, 1)) - p_m, 0, 1) * 1.8
    h = grain * 0.005 + g_h * 0.030 + p_h * 0.062 - crack * 0.04
    gx, gy = grad(h)
    lum = np.clip((lum - lum.mean()) / lum.std(), -3, 3)
    out = np.stack([127.5 - gx / PX_M * 72, 127.5 + gy / PX_M * 72, 127.5 + lum * 30], -1)
    save(name, out.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)), 84)


SETS = {
    "desert": lambda n: road_desert(n, 1337, False),
    "desert_geode": lambda n: road_desert(n, 2117, True),
    "volcanic": lambda n: road_volcanic(n, 3091),
    "glacier": lambda n: road_glacier(n, 4411),
    "skyway": lambda n: road_skyway(n, 5507),
    "badlands": lambda n: road_badlands(n, 6637),
    "starlight": lambda n: road_starlight(n, 7919),
    "desert_wall": lambda n: wall_sediment(n, 11337, (222, 220, 217), 11.5, 220, (0.98, 1.02, 1.08)),
    "desert_geode_wall": lambda n: wall_sediment(n, 12117, (223, 220, 221), 11.5, 204, (0.98, 1.03, 1.0), 0.25, 0.8, 0.65,
                                                 ((14, -18, 28), (-22, 14, 10))),
    "badlands_wall": lambda n: wall_sediment(n, 16637, (217, 220, 211), 12.5, 214, (1.0, 0.98, 1.05), 0.35, 0.6, 0.7),
    "starlight_wall": lambda n: wall_sediment(n, 17919, (215, 218, 228), 11.0, 178, (1.04, 1.0, 0.94), 0.3, 0.9, 0.85,
                                              ((-14, 6, 24), (-10, 2, 18))),
    "volcanic_wall": lambda n: wall_volcanic(n, 13091),
    "glacier_wall": lambda n: wall_glacier(n, 14411),
    "skyway_wall": lambda n: wall_skyway(n, 15507),
    "floating_rock": lambda n: bedrock(n, 18917),
    "terrain_detail": lambda n: detail(n, 9001),
}

PNG_DIR = None


def save(name, arr, quality):
    a = np.clip(np.round(arr), 0, 255).astype(np.uint8)
    h, w = a.shape[:2]
    if PNG_DIR or bpy is None:
        raw = np.concatenate([np.zeros((h, 1), np.uint8), a.reshape(h, w * 3)], 1).tobytes()

        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

        with open(os.path.join(PNG_DIR or ".", f"{name}.{quality}.png"), "wb") as f:
            f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)))
            f.write(chunk(b"IDAT", zlib.compress(raw, 1)) + chunk(b"IEND", b""))
        return
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = a[::-1] / 255.0
    img.pixels.foreach_set(px.ravel())
    img.file_format = "WEBP"
    img.save(filepath=os.path.join(OUT_DIR, name + ".webp"), quality=quality)
    bpy.data.images.remove(img)


def main():
    global PNG_DIR
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ([] if bpy else sys.argv[1:])
    if "--png" in args:
        i = args.index("--png")
        PNG_DIR = args[i + 1]
        args = args[:i] + args[i + 2:]
    for name in args or SETS:
        SETS[name](name)
        print("baked", name, flush=True)


main()
