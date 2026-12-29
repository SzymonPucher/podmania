"""Builds the player pod ("Diamondback") and exports a game-ready GLB.

Run headless (Blender 5.3+):
  blender --background --factory-startup --python-exit-code 7 \
    --python scripts/blender/build_player_pod.py -- --out src/assets/models/player_pod.glb \
    [--size 2048] [--samples 6]

Shapes are in the local frame of the matching THREE.Group in src/pod/PodMeshBuilder.ts. Side parts
are modelled for the RIGHT side only; the game mirrors them for the left.

Node names and material ("role") names are the contract with src/pod/PlayerPodModel.ts.
"""
import argparse
import math
import os
import sys

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from podkit import *  # noqa: E402,F403

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--size", type=int, default=2048)
ap.add_argument("--samples", type=int, default=6)
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

ORANGE, BONE, COBALT, SLATE = srgb(0xF0560A), srgb(0xE6DCC6), srgb(0x1F4FA0), srgb(0x3F5068)


def diamonds(n, x, y, z, pos, col):
    """Diamondback pattern for the engine scales."""
    f = n.abs(n.sub(n.m("FRACT", n.m("DIVIDE", z, 0.46)), 0.5))
    d = n.sub(1.0, n.add(n.m("DIVIDE", n.abs(x), 0.25), n.mul(f, 2.0)))
    col = n.mix(n.step(d, -0.02, 0.0), col, BONE)
    col = n.mix(n.step(d, 0.14, 0.16), col, ORANGE)
    return n.mix(n.step(d, 0.60, 0.62), col, srgb(0x1B222C))


def cockpit_livery(n, x, y, z, pos, col):
    """Slate jaw, orange blade down the nose, twin cobalt pinstripes sweeping to the canopy."""
    ax = n.abs(x)
    col = n.mix(n.inv(n.step(y, 0.018, 0.024)), col, SLATE)
    col = n.mix(n.band(y, 0.020, 0.048), col, ORANGE)
    upper = n.step(y, 0.05, 0.055)
    fr = n.mul(n.inv(n.step(z, -0.52, -0.515)), upper)
    d = n.sub(ax, n.add(0.012, n.mul(n.add(z, 1.62), 0.115)))
    col = n.mix(n.mul(n.inv(n.step(d, -0.002, 0.002)), fr), col, ORANGE)
    col = n.mix(n.mul(n.band(d, 0.018, 0.050), fr), col, COBALT)
    rear = n.mul(n.step(z, 0.60, 0.605), upper)
    chev = n.add(z, n.mul(ax, 0.9))
    col = n.mix(n.mul(rear, n.band(chev, 1.02, 1.09)), col, ORANGE)
    return n.mix(n.mul(rear, n.band(chev, 1.12, 1.15)), col, COBALT)


def spine_livery(n, x, y, z, pos, col):
    """A calm back: one slim orange line on plain slate."""
    return n.mix(n.below(n.abs(x), 0.016), col, ORANGE)


def fin_livery(n, x, y, z, pos, col):
    col = n.mix(n.band(y, 0.545, 0.575), col, COBALT)
    col = n.mix(n.step(y, 0.598, 0.602), col, ORANGE)
    return n.mix(n.inv(n.step(y, 0.30, 0.304)), col, SLATE)


def fang_livery(n, x, y, z, pos, col):
    col = n.mix(n.inv(n.step(z, -1.18, -1.176)), col, ORANGE)
    col = n.mix(n.band(z, -1.17, -1.13), col, BONE)
    return n.mix(n.inv(n.step(z, -1.64, -1.636)), col, BONE)


start({
    "slate": P(0x3F5068, 0.45, 0.46, 1.0, 0.55),
    "scale": P(0x36465C, 0.45, 0.42, 1.0, 0.45, diamonds, seams=False),
    "hull": P(0xD8CFBF, 0.25, 0.50, 0.8, 0.7, cockpit_livery),
    "spine": P(0x3A4A61, 0.45, 0.44, 0.35, 0.12, spine_livery, seams=False, grime=0.35),
    "fin": P(0xD8CFBF, 0.25, 0.48, 0.9, 0.5, fin_livery),
    "fang": P(0x3F5068, 0.45, 0.44, 1.0, 0.45, fang_livery, seams=False),
    "orange": P(0xF0560A, 0.20, 0.40, 1.0, 0.45),
    "cobalt": P(0x1F4FA0, 0.40, 0.36, 1.0, 0.4),
    "bone": P(0xE6DCC6, 0.05, 0.50, 0.5, 0.5, seams=False),
    "titanium": P(0xAEB7C2, 0.95, 0.34, 0.3, 0.35, painted=False, brushed=True),
    "burnt": P(0x9A9AA6, 0.95, 0.30, 0.2, 0.0, burnt_livery(-0.46, 0.44), painted=False, brushed=True),
    "copper": P(0xC8743A, 0.95, 0.28, 0.2, 0.15, painted=False),
    "gunmetal": P(0x2A3039, 0.85, 0.42, 0.35, 0.35, painted=False, brushed=True),
    "rubber": P(0x14161A, 0.0, 0.75, 0.0, 0.4, painted=False),
}, ["hull", "nozzle", "louver", "afterburner", "plasma", "glass", "glow", "repulsor"])

# ---------------------------------------------------------------- engine (right side)

E = "engine_body"
# Intake cowl: a flared cobra hood with a fat orange lip.
add(E, lathe([(0.445, -2.62), (0.445, -3.02), (0.47, -3.12), (0.515, -3.13), (0.565, -2.98), (0.570, -2.86), (0.540, -2.66), (0.520, -2.58), (0.445, -2.62)], 40), "slate")
add(E, lathe([(0.455, -3.10), (0.452, -3.17), (0.475, -3.225), (0.510, -3.225), (0.535, -3.17), (0.530, -3.10), (0.455, -3.10)], 40), "orange")
add(E, torus(0.572, 0.014, -2.84, 40, 6), "copper")
for i in range(16):
    a = 2 * PI * (i + 0.5) / 16
    add(E, cyl(0.013, 0.011, 0, 0.012, 6), "titanium", xf=R("Z", a) @ T(0.545, 0, -2.70) @ R("Y", PI / 2))
# Compressor core with machined ribs.
core = [(0.02, -3.10), (0.43, -3.04), (0.43, -2.66), (0.36, -2.54)]
for k in range(5):
    z = -2.40 + k * 0.26
    core += [(0.345, z - 0.035), (0.375, z - 0.02), (0.375, z + 0.02), (0.345, z + 0.035)]
core += [(0.36, -1.18), (0.44, -1.06), (0.44, -0.40), (0.36, -0.12), (0.02, -0.12)]
add(E, lathe(core, 28), "titanium")
for k in range(6):
    add(E, torus(0.415, 0.044 if k % 2 == 0 else 0.030, -2.44 + k * 0.24, 26, 6), "copper", smooth=70)
for zb in (-2.58, -1.12):
    add(E, lathe([(0.40, zb - 0.045), (0.50, zb - 0.045), (0.515, zb), (0.50, zb + 0.045), (0.40, zb + 0.045), (0.40, zb - 0.045)], 36), "gunmetal", bevel=0.006)
for a in (0.30, -0.30, PI - 0.30, PI + 0.30):
    add(E, cyl(0.026, 0.026, -2.60, -1.10, 8), "gunmetal", xf=T(math.cos(a) * 0.475, math.sin(a) * 0.475, 0))
    for z in (-2.2, -1.85, -1.5):
        add(E, box(0.075, 0.05, 0.07), "titanium", bevel=0.008, xf=T(math.cos(a) * 0.46, math.sin(a) * 0.46, z) @ R("Z", a))
# Snaking coolant and fuel lines in the open bay.
for a, r, wob, paint in ((0.10, 0.020, 0.09, "copper"), (-0.10, 0.016, 0.07, "cobalt"), (PI + 0.16, 0.018, -0.08, "copper")):
    pts = [(math.cos(a + wob * math.sin(k * 1.9)) * 0.475, math.sin(a + wob * math.sin(k * 1.9)) * 0.475, -2.56 + k * 0.205) for k in range(8)]
    add(E, tube(pts, r, 26, 5), paint)
# Diamondback scale armour: overlapping plates, each lifting its chevron tail over the next.
for k in range(6):
    z0 = -2.66 + k * 0.215
    half = math.radians(52 - k * 1.2)
    add(E, shell(lambda t, u: 0.512 + 0.034 * t, PI / 2 - half, PI / 2 + half,
                 lambda u, z0=z0: z0 + 0.05 * (1 - abs(u)),
                 lambda u, z0=z0: z0 + 0.20 + 0.115 * (1 - abs(u) ** 1.2), 0.020, 12, 3), "scale")
for k in range(3):
    z0 = -2.60 + k * 0.42
    add(E, shell(lambda t, u: 0.492 + 0.026 * t, -PI / 2 - 0.80, -PI / 2 + 0.80,
                 lambda u, z0=z0: z0, lambda u, z0=z0: z0 + 0.40 + 0.09 * (1 - abs(u)), 0.020, 10, 2), "slate")
# Rear cowl, trim rings.
add(E, lathe([(0.44, -1.10), (0.500, -1.08), (0.512, -0.98), (0.500, -0.62), (0.465, -0.36), (0.430, -0.33), (0.44, -1.10)], 40), "slate", bevel=0.005)
add(E, torus(0.468, 0.020, -0.37, 36, 7), "copper")
add(E, lathe([(0.49, -1.07), (0.520, -1.05), (0.522, -1.01), (0.505, -0.99), (0.49, -1.07)], 40), "orange")
# Heat-sink gills: a glowing core behind real slats, like a viper's heat pits.
for fs in (-1, 1):
    M = T(fs * 0.485, 0.03, -0.75)
    add(E, box(0.05, 0.225, 0.50), "gunmetal", role="louver", xf=M @ T(fs * 0.012, 0, 0))
    for yy in (-0.125, 0.125):
        add(E, box(0.115, 0.032, 0.58), "gunmetal", bevel=0.008, xf=M @ T(fs * 0.012, yy, 0))
    for zz in (-0.275, 0.275):
        add(E, box(0.115, 0.25, 0.034), "gunmetal", bevel=0.008, xf=M @ T(fs * 0.012, 0, zz))
    for k in range(7):
        add(E, box(0.040, 0.225, 0.010), "titanium", xf=M @ T(fs * 0.050, 0, -0.21 + k * 0.07) @ R("Y", fs * -0.80))
# Two-layer iris nozzle in heat-tinted titanium.
for layer, (cnt, r0, r1, z0, z1, frac) in enumerate(((16, 0.452, 0.372, -0.33, 0.29, 0.44), (16, 0.415, 0.345, -0.28, 0.36, 0.44))):
    for i in range(cnt):
        a = 2 * PI * (i + layer * 0.5) / cnt
        h = 2 * PI / cnt * frac
        add(E, shell(lambda t, u: r0 + (r1 - r0) * t + 0.022 * math.sin(PI * t) + 0.008 * (1 - u * u), a - h, a + h,
                     lambda u: z0, lambda u: z1 + 0.030 * (1 - u * u), 0.016, 3, 3), "burnt", role="nozzle")
add(E, lathe([(0.225, -0.14), (0.235, -0.02), (0.205, 0.03), (0.200, 0.10), (0.170, 0.13), (0.160, 0.24), (0.120, 0.29), (0.105, 0.40), (0.012, 0.66)], 20), "burnt", role="nozzle")
add(E, torus(0.300, 0.026, -0.01, 32, 8), "gunmetal", role="afterburner")
for i in range(8):
    add(E, box(0.13, 0.016, 0.05), "gunmetal", role="afterburner", xf=R("Z", 2 * PI * i / 8) @ T(0.265, 0, -0.03))
# Plasma emitter: cup, focus ring and three claws reaching for the arc (inner side is -X).
M = T(-0.47, 0, -2.25) @ R("Y", -PI / 2)
add(E, lathe([(0.235, -0.09), (0.215, 0.02), (0.185, 0.075), (0.135, 0.075), (0.120, 0.02), (0.02, 0.0), (0.02, -0.09), (0.235, -0.09)], 24), "gunmetal", bevel=0.006, xf=M)
add(E, torus(0.196, 0.020, 0.055, 26, 7), "copper", xf=M)
add(E, torus(0.140, 0.022, 0.080, 26, 8), "copper", role="plasma", xf=M)
for i in range(3):
    c = M @ R("Z", 2 * PI * i / 3 + PI / 2)
    add(E, tube([(0.205, 0, 0.0), (0.225, 0, 0.08), (0.175, 0, 0.145), (0.095, 0, 0.165)], 0.030, 9, 6, lambda t: 1.0 - 0.72 * t), "bone", xf=c)
# Tether pylon: forked clevis on a contoured saddle.
M = T(-0.14, 0.47, -1.06)
add(E, box(0.25, 0.10, 0.58), "gunmetal", bevel=0.022, xf=M)
for s in (-1, 1):
    add(E, plate([(-0.24, 0.02), (-0.06, 0.20), (0.07, 0.20), (0.15, 0.13), (0.16, 0.02)], 0.038), "titanium", bevel=0.010, xf=M @ T(s * 0.090, 0, 0))
    add(E, cyl(0.040, 0.034, 0, 0.022, 6), "copper", xf=M @ T(s * 0.110, 0.125, 0) @ R("Y", s * PI / 2))
add(E, cyl(0.070, 0.074, -0.06, 0.14, 16), "gunmetal", bevel=0.008, xf=M @ T(0, 0.125, 0))
for k in range(4):
    add(E, torus(0.054 - k * 0.003, 0.013, 0.15 + k * 0.026, 14, 6), "rubber", xf=M @ T(0, 0.125, 0))
add(E, box(0.026, 0.05, 0.30), "orange", bevel=0.008, xf=M @ T(0.128, 0.045, -0.03))
# Swept guide vanes under the lip and a cobalt side blade.
for v in (-0.6, 0, 0.6):
    add(E, plate([(-0.20, 0.0), (0.16, 0.0), (0.20, 0.10), (0.04, 0.12)], 0.022), "titanium", bevel=0.005, xf=R("Z", PI + v) @ T(0, 0.555, -2.86))

B = "belly_tank"
add(B, lathe([(0.012, -1.00), (0.10, -0.92), (0.19, -0.74), (0.235, -0.48), (0.245, 0.20), (0.225, 0.52), (0.16, 0.78), (0.07, 0.92), (0.012, 0.96)], 26), "cobalt", smooth=50)
add(B, lathe([(0.226, -0.56), (0.252, -0.50), (0.257, -0.40), (0.24, -0.36), (0.226, -0.56)], 26), "orange")
for z in (-0.28, 0.36):
    add(B, lathe([(0.23, z - 0.032), (0.266, z - 0.026), (0.266, z + 0.026), (0.23, z + 0.032), (0.23, z - 0.032)], 26), "gunmetal", bevel=0.004)
    add(B, box(0.07, 0.16, 0.075), "gunmetal", bevel=0.012, xf=T(0.13, 0.225, z) @ R("Z", -0.45))
    add(B, box(0.07, 0.16, 0.075), "gunmetal", bevel=0.012, xf=T(-0.13, 0.225, z) @ R("Z", 0.45))
add(B, tube([(0.05, 0.02, 0.86), (0.16, 0.05, 0.92), (0.24, 0.16, 0.72), (0.25, 0.27, 0.46)], 0.022, 16, 7), "copper")
for a in (-0.7, 0, 0.7):
    add(B, plate([(0.42, 0.20), (0.80, 0.10), (0.94, 0.24), (0.76, 0.28)], 0.018), "slate", bevel=0.004, xf=R("Z", PI + a))

F = "fan"
for i in range(20):
    rows = []
    for k in range(5):
        t = k / 4
        r = 0.17 + 0.255 * t
        tw, sweep, ch = 0.95 - 0.45 * t, 0.30 * t * t, 0.052 + 0.020 * t
        a = 2 * PI * i / 20 + sweep
        loop = []
        for q, th in ((-1, 0), (0, 0.007), (1, 0), (0, -0.007)):
            loop.append((r, q * ch * math.cos(tw) + th * math.sin(tw), q * ch * math.sin(tw) - th * math.cos(tw)))
        rows.append([R("Z", a) @ Vector(p) for p in loop])
    add(F, grid(rows, cu=True), "titanium", smooth=60)
cone = lambda t: (0.215 * math.sqrt(max(0.0, 1 - (1 - t) ** 1.7)) + 0.004, -0.55 * (1 - t) - 0.01)
add(F, lathe([cone(t / 9) for t in range(10)] + [(0.205, 0.05)], 28), "orange", smooth=60)
sw = []
for k in range(15):
    t = 0.10 + 0.86 * k / 14
    r, z = cone(t)
    sw.append(((r + 0.006) * math.cos(k * 0.46), (r + 0.006) * math.sin(k * 0.46), z))
add(F, tube(sw, 0.026, 34, 6, lambda t: 0.45 + 0.75 * t), "bone")

# Fang airbrakes, in flap-pivot space for a 12 o'clock flap (radial = +Y); game rotates per flap.
for name, width in (("flap_0", 0.48), ("flap_1", 0.37), ("flap_2", 0.35)):
    rows = []
    for k in range(13):
        t = k / 12
        hw = width * 0.5 * (1 - t ** 2.6) ** 0.8 * (1 + 0.16 * math.sin(PI * min(1, t * 1.6))) + 0.006
        lift = 0.055 * math.sin(PI * min(1, t * 1.25)) - 0.115 * t ** 2.4
        th = 0.054 * (1 - 0.70 * t)
        top, bot = [], []
        for j in range(9):
            u = j / 8 * 2 - 1
            crown = -0.24 * (u * hw) ** 2 / 0.5 + 0.020 * (1 - abs(u)) ** 2 * (1 - t)
            edge = th * (0.35 + 0.65 * (1 - u * u))
            top.append((u * hw, lift + crown + edge, -1.86 * t))
            bot.append((u * hw, lift + crown - 0.008, -1.86 * t))
        rows.append(top + bot[::-1])
    add(name, grid(rows, cu=True), "fang", bevel=0.004, smooth=48)
    add(name, box(width * 0.42, 0.030, 0.84), "titanium", bevel=0.010, xf=T(0, 0.012, -0.62))
    add(name, cyl(0.034, 0.034, -width * 0.42, width * 0.42, 12), "gunmetal", bevel=0.006, xf=T(0, 0.012, -0.01) @ R("Y", PI / 2))
    add(name, cyl(0.030, 0.030, -0.40, 0.0, 10), "gunmetal", xf=T(0, -0.040, -0.04))
    add(name, cyl(0.017, 0.017, -0.74, -0.40, 8), "copper", xf=T(0, -0.040, -0.04))

# ---------------------------------------------------------------- cockpit (viper head)

C = "cockpit_body"
HULL = [  # z, half width, top, bottom, waist, top power, bottom power
    (-1.66, 0.012, 0.058, 0.020, 0.038, 2.0, 2.0),
    (-1.50, 0.105, 0.125, -0.030, 0.036, 2.1, 2.0),
    (-1.20, 0.215, 0.195, -0.085, 0.034, 2.3, 2.1),
    (-0.86, 0.300, 0.245, -0.115, 0.034, 2.5, 2.2),
    (-0.45, 0.425, 0.272, -0.135, 0.034, 2.7, 2.3),
    (0.05, 0.505, 0.275, -0.145, 0.034, 2.7, 2.3),
    (0.50, 0.485, 0.262, -0.140, 0.034, 2.6, 2.3),
    (0.95, 0.365, 0.225, -0.115, 0.034, 2.5, 2.2),
    (1.30, 0.265, 0.170, -0.075, 0.036, 2.4, 2.1),
]
add(C, loft(HULL, 52, 48), "hull", smooth=55)
add(C, loft([(z, w * 0.80 + 0.004, 0.0, b - 0.055, -0.02, 2.0, 2.6) for z, w, t, b, m, p, q in HULL[1:]], 24, 28), "gunmetal", smooth=50)
# Jaw chine and brow ridges give the head its scowl.
for s in (-1, 1):
    add(C, tube([(s * 0.045, 0.036, -1.62), (s * 0.222, 0.034, -1.20), (s * 0.306, 0.034, -0.86), (s * 0.432, 0.034, -0.45), (s * 0.512, 0.034, 0.05), (s * 0.492, 0.034, 0.50), (s * 0.372, 0.034, 0.95), (s * 0.275, 0.036, 1.26)], 0.020, 36, 12, lambda t: 0.55 + 0.6 * math.sin(PI * t)), "gunmetal", smooth=70)
    add(C, tube([(s * 0.085, 0.125, -1.46), (s * 0.175, 0.170, -1.17), (s * 0.255, 0.208, -0.85), (s * 0.322, 0.238, -0.46), (s * 0.352, 0.250, -0.02)], 0.026, 44, 16, lambda t: 0.45 + 0.68 * math.sin(PI * min(1, 0.12 + t * 0.95))), "slate", smooth=75)
    # Eyes: slit lamps tucked under the brow.
    add(C, tube([(s * 0.150, 0.128, -1.345), (s * 0.196, 0.140, -1.215), (s * 0.235, 0.156, -1.075), (s * 0.262, 0.178, -0.950)], 0.027, 12, 10, lambda t: 0.18 + 0.95 * math.sin(PI * t)), "bone", role="glow", smooth=70)
    # Fang pitot probes.
    add(C, tube([(s * 0.095, -0.010, -1.42), (s * 0.100, -0.050, -1.55), (s * 0.088, -0.095, -1.68), (s * 0.072, -0.150, -1.76)], 0.024, 12, 10, lambda t: 1.05 - 0.92 * t), "bone", smooth=70)
    add(C, torus(0.028, 0.008, 0, 12, 6), "copper", xf=T(s * 0.096, -0.018, -1.45) @ R("X", -0.3))

# Mirrored teardrop canopy with a proper frame.
CAN = [(-0.70, 0.020, 0.262, 0.20, 0.245, 2.0, 2.0), (-0.52, 0.165, 0.400, 0.20, 0.250, 2.0, 2.0), (-0.22, 0.268, 0.570, 0.20, 0.252, 2.1, 2.0),
       (0.08, 0.292, 0.628, 0.20, 0.252, 2.1, 2.0), (0.38, 0.255, 0.590, 0.20, 0.250, 2.1, 2.0), (0.66, 0.180, 0.500, 0.20, 0.240, 2.0, 2.0)]
add(C, loft(CAN, 20, 30), "gunmetal", role="glass", smooth=80)


def can_at(z):
    for a, b in zip(CAN, CAN[1:]):
        if a[0] <= z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            t = t if a is not CAN[0] else math.sqrt(t)
            return [a[i] + (b[i] - a[i]) * t for i in range(1, 5)]


# Single continuous sculpted canopy sill (no colliding V-seam at the nose apex).
sill_side = [(w + 0.010, y, z) for z, w, y in (
    (0.64, 0.190, 0.256),
    (0.38, 0.262, 0.256),
    (0.08, 0.300, 0.256),
    (-0.22, 0.274, 0.254),
    (-0.46, 0.205, 0.248),
    (-0.60, 0.132, 0.247),
    (-0.69, 0.068, 0.246),
)]
sill_pts = [(-x, y, z) for x, y, z in sill_side] + [(0.0, 0.245, -0.735)] + [(x, y, z) for x, y, z in reversed(sill_side)]
add(C, tube(sill_pts, 0.022, 72, 16, lambda t: 0.85 + 0.22 * abs(2 * t - 1)), "gunmetal", smooth=75)
for zc, rr in ((-0.24, 0.018), (0.30, 0.022)):
    w, top, _, mid = can_at(zc)
    arc = [(math.cos(a) * (w + 0.006), mid + math.sin(a) * (top - mid + 0.010), zc + 0.05 * math.sin(a)) for a in [PI * i / 10 for i in range(11)]]
    add(C, tube(arc, rr, 28, 6), "gunmetal")

# Smooth spine from canopy to tail; the busy pattern stays on the engines.
SP = [(0.50, 0.185, 0.560, 0.16, 0.24, 2.2, 2.0), (0.74, 0.175, 0.500, 0.14, 0.22, 2.2, 2.0), (1.02, 0.150, 0.385, 0.10, 0.19, 2.2, 2.0), (1.32, 0.120, 0.235, 0.06, 0.14, 2.2, 2.0)]
add(C, loft(SP, 14, 24), "spine", smooth=60)

# Canted V-tail with a light blade in the trailing edge, and ventral fins.
def fin(outline, th):
    """outline: (root z0, z1, y) -> tip; thin lens section."""
    rows = []
    for (z0, z1, y, k) in outline:
        n = 5
        side = [(z0 + (z1 - z0) * i / n, th * k * math.sin(PI * (0.06 + 0.90 * i / n)) ** 0.7) for i in range(n + 1)]
        rows.append([(t, y, z) for z, t in side] + [(-t, y, z) for z, t in reversed(side)])
    return grid(rows, cu=True)


for s in (-1, 1):
    M = T(s * 0.25, 0.17, 0.56) @ R("Y", s * -0.04) @ R("Z", s * -0.38)
    f = add("cockpit_fins", fin([(-0.10, 0.70, -0.04, 1.3), (0.10, 0.76, 0.14, 1.0), (0.36, 0.86, 0.42, 0.85), (0.60, 0.97, 0.68, 0.65), (0.74, 0.99, 0.80, 0.4)], 0.026), "fin", bevel=0.003, smooth=50)
    f["place"] = [c for r in M for c in r]
    g = add("cockpit_fins", tube([(0, 0.16, 0.775), (0, 0.42, 0.872), (0, 0.66, 0.972)], 0.012, 8, 6), "bone", role="glow")
    g["place"] = [c for r in M for c in r]
    add(C, box(0.090, 0.075, 0.62), "gunmetal", bevel=0.020, xf=M @ T(0, 0.01, 0.34))
    M = T(s * 0.26, -0.08, 0.66) @ R("Z", s * 0.42)
    add(C, fin([(0.0, 0.50, 0.02, 1.1), (0.16, 0.56, -0.16, 0.9), (0.36, 0.66, -0.36, 0.5)], 0.020), "slate", bevel=0.003, smooth=50, xf=M)
    add(C, fin([(0.34, 0.655, -0.335, 0.62), (0.42, 0.69, -0.40, 0.45)], 0.022), "orange", bevel=0.003, xf=M)

# Stern: bulkhead, swallowtail prongs cradling the rattle.
add(C, box(0.40, 0.19, 0.08), "gunmetal", bevel=0.020, xf=T(0, 0.05, 1.315))
for s in (-1, 1):
    add(C, grid([[(s * x, y, z) for x, z in ((0.125, 1.22), (0.285, 1.16), (0.275, 1.46), (0.195, 1.64), (0.135, 1.55))] for y in (-0.02, 0.115)], cu=True), "slate", bevel=0.018)
    add(C, box(0.045, 0.022, 0.26), "orange", bevel=0.007, xf=T(s * 0.232, 0.122, 1.42) @ R("Y", s * -0.20))
    add(C, tube([(s * 0.262, 0.045, 1.475), (s * 0.198, 0.045, 1.632)], 0.013, 4, 6), "bone", role="glow")
    add(C, tube([(s * 0.150, 0.14, 1.16), (s * 0.155, 0.17, 1.26), (s * 0.120, 0.14, 1.34), (s * 0.075, 0.08, 1.37)], 0.015, 14, 6), "copper")
add(C, lathe([(0.03, -0.055), (0.235, -0.055), (0.250, -0.03), (0.215, 0.03), (0.03, 0.03)], 28), "gunmetal", bevel=0.008, xf=T(0, -0.215, 0.08) @ R("X", PI / 2) @ Matrix.Diagonal((0.88, 1.18, 1, 1)))
add(C, torus(0.205, 0.012, 0.055, 28, 6), "copper", xf=T(0, -0.215, 0.08) @ R("X", PI / 2) @ Matrix.Diagonal((0.88, 1.18, 1, 1)))
add(C, cyl(0.175, 0.165, 0.050, 0.066, 24), "gunmetal", role="repulsor", xf=T(0, -0.215, 0.08) @ R("X", PI / 2) @ Matrix.Diagonal((0.88, 1.18, 1, 1)))

# The rattle, pivoting at its root (game places it at 0, 0.05, 1.36 and shakes it).
for k in range(6):
    r = 0.094 - k * 0.010
    z = 0.030 + k * 0.050
    add("rattle", lathe([(0.02, z - 0.026), (r * 0.72, z - 0.026), (r, z - 0.008), (r * 0.96, z + 0.012), (r * 0.60, z + 0.026), (0.02, z + 0.026)], 14), "bone" if k % 2 else "copper", smooth=50, xf=Matrix.Diagonal((1.12, 0.82, 1, 1)))
add("rattle", cyl(0.026, 0.008, 0.31, 0.37, 10), "orange")

# Side intake cheek (right), origin (0.44, 0.06, 0.02).
K = "cheek"
tilt = R("Z", -0.18)
CH = [(-0.44, 0.092, 0.098, -0.098, 0, 3.4, 3.2), (-0.20, 0.106, 0.112, -0.106, 0, 3.2, 3.0), (0.14, 0.098, 0.100, -0.098, 0, 2.8, 2.8), (0.46, 0.030, 0.045, -0.045, 0, 2.3, 2.3)]
add(K, loft(CH, 12, 24), "slate", smooth=50, xf=tilt @ T(0.03, 0, 0))
ring = []
for (g, z) in ((1.06, -0.40), (1.10, -0.455), (0.98, -0.475), (0.80, -0.455), (0.78, -0.42)):
    ring.append([(0.03 + math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)) * 0.092 * g, math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a)) * 0.098 * g, z) for a in [2 * PI * j / 24 for j in range(24)]])
add(K, grid(ring, cu=True, cap=False), "orange", smooth=50, xf=tilt)
add(K, box(0.135, 0.145, 0.02), "rubber", xf=tilt @ T(0.03, 0, -0.438))
for v in (-1, 0, 1):
    add(K, box(0.14, 0.012, 0.04), "copper", bevel=0.003, xf=tilt @ T(0.03, v * 0.042, -0.458) @ R("X", 0.35))
for k in range(3):
    add(K, box(0.018, 0.085, 0.048), "gunmetal", bevel=0.006, xf=tilt @ T(0.132 - k * 0.004, 0.0, -0.10 + k * 0.095) @ R("Y", 0.5) @ R("X", 0.35))
add(K, box(0.12, 0.020, 0.36), "cobalt", bevel=0.007, xf=tilt @ T(0.03, 0.106, -0.12) @ R("X", 0.03))

# Tether arm (right), origin (0.34, 0.06, -0.82) and yawed by the game.
A = "arm"
add(A, box(0.13, 0.115, 0.26), "gunmetal", bevel=0.020)
add(A, box(0.05, 0.022, 0.20), "orange", bevel=0.006, xf=T(0, 0.062, 0))
for j in (-1, 1):
    add(A, plate([(-0.23, -0.045), (-0.23, 0.045), (-0.04, 0.062), (-0.04, -0.062)], 0.030), "titanium", bevel=0.007, xf=T(j * 0.054, 0, 0))
    add(A, cyl(0.032, 0.028, 0, 0.016, 6), "copper", xf=T(j * 0.070, 0, -0.16) @ R("Y", j * PI / 2))
    add(A, cyl(0.018, 0.022, -0.25, -0.12, 8), "copper" if j < 0 else "titanium", xf=T(j * 0.035, -0.060, 0))
add(A, cyl(0.045, 0.060, -0.29, -0.13, 14), "gunmetal", bevel=0.006)
for k in range(3):
    add(A, torus(0.050, 0.010, -0.275 + k * 0.022, 14, 6), "copper" if k == 0 else "rubber")

# ---------------------------------------------------------------- bake and export

nodes = finish_nodes()
# The cockpit fills the chase camera, so it gets denser texels than the engines.
unwrap(nodes, args.size, lambda name: 2.0 if name.startswith(("cockpit", "rattle", "cheek")) else 1.0)
images = bake(nodes, dict.fromkeys(("color", "orm", "normal"), args.size), args.samples)
assign_roles(nodes, {
    "hull": pbr("hull", images=images),
    "nozzle": pbr("nozzle", images=images),
    "louver": pbr("louver", srgb(0x15181D), 0.6, 0.5),
    "afterburner": pbr("afterburner", srgb(0xFFBA52), 0.2, 0.2, srgb(0xFF7722)),
    "plasma": pbr("plasma", srgb(0xE040FB), 0, 0.3, srgb(0xE040FB)),
    "glass": pbr("glass", srgb(0xA8641E), 0.95, 0.06),
    "glow": pbr("glow", srgb(0x38BDF8), 0, 0.3, srgb(0x0EA5E9)),
    "repulsor": pbr("repulsor", srgb(0x67E8F9), 0, 0.2, srgb(0x38BDF8)),
})
nodes = place(nodes, "cockpit_fins", C)
export_glb(nodes, args.out)
print("ALL_DONE", flush=True)
