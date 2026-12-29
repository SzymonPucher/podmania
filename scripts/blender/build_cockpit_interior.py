"""Builds the first person cockpit interior and exports a game-ready GLB.

Run headless (Blender 5.3+):
  blender --background --factory-startup --python-exit-code 7 \
    --python scripts/blender/build_cockpit_interior.py -- \
    --out src/assets/models/cockpit_interior.glb [--size 2048] [--samples 6]

Shapes are in the local frame of `cockpitGroup` in src/pod/PodMeshBuilder.ts, seen from the pilot's
eye at EYE. The first person near plane is 0.12 m, so nothing in view may come closer than 0.17 units.

Node names, material ("role") names and the constants marked "contract" are shared with
src/pod/CockpitInterior.ts. The lever is modelled for the right side and mirrored for the left.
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

EYE = (0.0, 0.63, 0.30)
# Instrument panel plane (contract): origin at the top edge, tilted to face the eye.
PANEL = T(0, 0.246, -0.338) @ R("X", -0.50)
DISPLAY = (0.0, -0.072, 0.300, 0.0927)  # x, y on the panel, width, height (contract)
GAUGE_X, GAUGE_Y, GAUGE_R = 0.207, -0.070, 0.045  # (contract)
LEVER = (0.365, 0.02, -0.170)  # pivot (contract)
CHARM = (-0.375, 0.705, -0.206)  # hook under the canopy bow (contract)


def quilt(n, x, y, z, pos, col):
    """Barely-there diamond quilting; the hood sits under the horizon and has to stay calm."""
    a = n.tri(n.add(x, n.mul(z, 0.62)), 0.075)
    b = n.tri(n.sub(x, n.mul(z, 0.62)), 0.075)
    line = n.m("MAXIMUM", n.below(a, 0.06, 0.03), n.below(b, 0.06, 0.03))
    return n.mix(n.mul(line, 0.55), col, srgb(0x0B0C0F))


def hazard(n, x, y, z, pos, col):
    return n.mix(n.above(n.tri(n.add(x, n.mul(y, 1.0)), 0.034), 0.5, 0.05), col, srgb(0x14161A))


start({
    "leather": P(0x23262D, 0.0, 0.78, 0.0, 0.03, quilt, painted=False, grime=0.35),
    "panel": P(0x2B323C, 0.35, 0.55, 0.10, 0.08, seams=False),
    "slate": P(0x3F5068, 0.45, 0.46, 0.18, 0.15, seams=False),
    "gunmetal": P(0x2A3039, 0.85, 0.42, 0.12, 0.08, painted=False, brushed=True),
    "titanium": P(0x8D96A2, 0.95, 0.38, 0.0, 0.10, painted=False, brushed=True),
    "copper": P(0xC8743A, 0.95, 0.32, 0.0, 0.08, painted=False),
    "orange": P(0xF0560A, 0.10, 0.50, 0.0, 0.10, seams=False),
    "cobalt": P(0x1F4FA0, 0.25, 0.45, 0.08, 0.12, seams=False),
    "bone": P(0xBDB39C, 0.05, 0.55, 0.0, 0.20, seams=False),
    "hazard": P(0xE8A017, 0.10, 0.50, 0.08, 0.12, hazard, seams=False),
    "rubber": P(0x14161A, 0.0, 0.75, 0.0, 0.2, painted=False),
}, ["hull", "lamp"])

# ---------------------------------------------------------------- cabin

C = "cabin"

# Hood: one padded roll across the whole cabin, sweeping back towards the pilot at the sides.
SECTION = [(-0.352, 0.238), (-0.332, 0.246), (-0.322, 0.258), (-0.334, 0.269), (-0.400, 0.275), (-0.480, 0.274),
           (-0.545, 0.269), (-0.610, 0.235), (-0.635, 0.110), (-0.420, 0.080), (-0.375, 0.200)]
rows = []
for i in range(29):
    u = i / 28 * 2 - 1
    x = 0.62 * u
    rows.append([(x, y - 0.050 * abs(u) ** 3.0, z + 0.115 * u * u) for z, y in SECTION])
add(C, grid(rows, cu=True), "leather", smooth=60)
# Piping along the lip.
add(C, tube([(0.61 * u, 0.2475 - 0.050 * abs(u) ** 3.0, -0.327 + 0.115 * u * u) for u in [k / 8 - 1 for k in range(17)]], 0.0055, 44, 6), "orange", smooth=80)

# Forward glare-shield cowl: fills the pocket between the padded hood and the exterior canopy sill,
# hiding the hull seam and framing the nose cleanly with a tucked rubber weather-seal.
COWL_Z = (-0.490, -0.545, -0.595, -0.645, -0.685, -0.718)
COWL_W = (0.206, 0.180, 0.148, 0.110, 0.072, 0.022)
COWL_Y = (0.272, 0.271, 0.269, 0.266, 0.263, 0.259)
cowl_rows = []
for z, hw, y0 in zip(COWL_Z, COWL_W, COWL_Y):
    top = [(hw * u, y0 - 0.003 * u * u, z) for u in [k / 7 - 1 for k in range(15)]]
    bot = [(hw * u, y0 - 0.024 - 0.003 * u * u, z) for u in [1 - k / 7 for k in range(15)]]
    cowl_rows.append(top + bot)
add(C, grid(cowl_rows, cu=True), "panel", smooth=60)
# Rubber weather-seal tucked cleanly along the inner lip of the exterior canopy sill arch.
seal_side = [(w - 0.006, y, z) for z, w, y in (
    (-0.520, 0.192, 0.262),
    (-0.575, 0.158, 0.266),
    (-0.635, 0.114, 0.264),
    (-0.685, 0.070, 0.261),
)]
seal_pts = [(-x, y, z) for x, y, z in seal_side] + [(0.0, 0.259, -0.718)] + [(x, y, z) for x, y, z in reversed(seal_side)]
add(C, tube(seal_pts, 0.0065, 36, 10), "rubber", smooth=80)

# Instrument panel: flat behind the screens, wrapping towards the pilot at the sides.


def wrap(x):
    return 0.110 * max(0.0, (abs(x) - 0.27) / 0.31) ** 2


face = []
for i in range(25):
    u = i / 24 * 2 - 1
    x, bow = 0.58 * u, wrap(0.58 * u)
    face.append([tuple(PANEL @ Vector((x, y - 0.045 * abs(u) ** 3.0, z + bow))) for y, z in ((0.0, 0.0), (-0.235, 0.0), (-0.235, -0.06), (0.0, -0.06))])
add(C, grid(face, cu=True), "panel", bevel=0.006, smooth=50)


def on_panel(x, y, z=0.0):
    slope = 0.220 / 0.31 * max(0.0, (abs(x) - 0.27) / 0.31)
    return PANEL @ T(x, y, z + wrap(x)) @ R("Y", -math.copysign(math.atan(slope), x))


def bezel(w, h, depth, rim, r=0.016, n=5):
    """Rounded rectangular frame around a w x h opening."""
    def loop(gx, gz):
        pts = []
        for cx, cy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
            for k in range(n + 1):
                a = (a0 + k / n) * PI / 2
                pts.append((cx * (w / 2 - r) + math.cos(a) * (r + gx), cy * (h / 2 - r) + math.sin(a) * (r + gx), gz))
        return pts
    return grid([loop(0.0, 0.002), loop(0.002, depth), loop(rim * 0.8, depth * 0.9), loop(rim, 0.0)], cu=True, cap=False)


add(C, bezel(DISPLAY[2] + 0.006, DISPLAY[3] + 0.006, 0.016, 0.014), "gunmetal", bevel=0.0015, smooth=40, xf=PANEL @ T(DISPLAY[0], DISPLAY[1], 0.001))
for s in (-1, 1):
    G = PANEL @ T(s * GAUGE_X, GAUGE_Y, 0.004) @ R("Y", -s * 0.10)
    add(C, lathe([(GAUGE_R, 0.0), (GAUGE_R + 0.001, 0.016), (GAUGE_R + 0.007, 0.018), (GAUGE_R + 0.013, 0.010), (GAUGE_R + 0.014, -0.02)], 36), "copper", smooth=45, xf=G)
    for k in range(4):
        a = PI / 4 + k * PI / 2
        add(C, cyl(0.0040, 0.0034, 0.006, 0.016, 6), "titanium", xf=G @ T(math.cos(a) * (GAUGE_R + 0.022), math.sin(a) * (GAUGE_R + 0.022), 0))
for sx in (-1, 1):
    for sy in (-1, 1):
        add(C, cyl(0.0038, 0.0032, 0.0, 0.010, 6), "titanium", xf=PANEL @ T(sx * 0.166, DISPLAY[1] + sy * 0.052, 0.0))

# Switch row under the display.
add(C, box(0.300, 0.034, 0.012), "gunmetal", bevel=0.004, xf=PANEL @ T(0, -0.150, 0.002))
for k in range(7):
    x = (k - 3) * 0.038
    add(C, cyl(0.0085, 0.0085, 0.006, 0.012, 10), "titanium", bevel=0.001, xf=PANEL @ T(x, -0.150, 0))
    add(C, cyl(0.0036, 0.0055, 0.010, 0.038, 8), "bone" if k % 3 else "orange", xf=PANEL @ T(x, -0.150, 0) @ R("X", 0.42 if k in (1, 2, 5) else -0.42))
for s in (-1, 1):
    for j, y in enumerate((-0.045, -0.110)):
        M = on_panel(s * 0.315, y)
        add(C, cyl(0.021, 0.019, 0.0, 0.020, 18), "rubber" if j else "gunmetal", bevel=0.002, xf=M)
        add(C, box(0.005, 0.034, 0.006), "orange" if j else "bone", bevel=0.001, xf=M @ T(0, 0, 0.022) @ R("Z", s * (0.5 - j)))
    add(C, box(0.090, 0.020, 0.010), "hazard", bevel=0.002, xf=on_panel(s * 0.430, -0.040, 0.004))
    for k in range(3):
        add(C, box(0.022, 0.030, 0.014), ("cobalt", "slate", "slate")[k], bevel=0.003, xf=on_panel(s * (0.400 + k * 0.030), -0.080, 0.004))

# Canopy frame: a rounded bow at the edge of view, with a seal and a light strip on each post.
BOW = [(0.612, 0.150, -0.215), (0.598, 0.350, -0.228), (0.525, 0.580, -0.222), (0.370, 0.728, -0.208), (0.185, 0.785, -0.202), (0.0, 0.800, -0.200)]
bow = BOW[:-1] + [(-x, y, z) for x, y, z in BOW[::-1]]


def ribbon(pts, w, d, n):
    """Rounded bar swept along pts, wide along the cabin and thin across the view."""
    ps = catmull(pts, n)
    out = []
    for i, p in enumerate(ps):
        tan = (ps[min(i + 1, n)] - ps[max(i - 1, 0)]).normalized()
        along = Vector((0, 0, 1))
        across = tan.cross(along).normalized()
        along = across.cross(tan).normalized()
        out.append([tuple(p + across * (math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)) * w) + along * (math.copysign(abs(math.sin(a)) ** 0.7, math.sin(a)) * d))
                    for a in [2 * PI * j / 14 for j in range(14)]])
    return grid(out, cu=True)


add(C, ribbon(bow, 0.0135, 0.034, 56), "slate", smooth=60)
add(C, ribbon([(x * 0.966, y - 0.017 * max(0, (y - 0.3) / 0.5), z + 0.022) for x, y, z in bow], 0.0050, 0.008, 56), "rubber", smooth=80)
for s in (-1, 1):
    add(C, tube([(s * 0.583, 0.300, -0.186), (s * 0.576, 0.385, -0.186), (s * 0.553, 0.470, -0.184)], 0.0036, 10, 8), "bone", role="lamp", smooth=80)
    for x, y in ((0.590, 0.255), (0.527, 0.525), (0.452, 0.625), (0.300, 0.735)):
        add(C, cyl(0.0050, 0.0042, 0.0, 0.006, 6), "titanium", xf=T(s * x, y, -0.190 + (0.01 if y > 0.6 else 0)))
# Grab handle on the bow.
add(C, tube([(-0.075, 0.775, -0.170), (-0.060, 0.752, -0.165), (0.060, 0.752, -0.165), (0.075, 0.775, -0.170)], 0.0075, 18, 8), "hazard", smooth=80)

# Side walls and sills hide the ground between the hood and the seat.
for s in (-1, 1):
    wall = []
    for i in range(9):
        z = -0.360 + 0.95 * i / 8
        wall.append([(s * x, y, z) for x, y in ((0.655, 0.235), (0.600, 0.235), (0.575, 0.190), (0.560, 0.020), (0.520, -0.160), (0.655, -0.160))])
    add(C, grid(wall, cu=True), "panel", bevel=0.006, smooth=40)
    add(C, tube([(s * 0.612, 0.238, -0.300), (s * 0.612, 0.246, -0.050), (s * 0.612, 0.248, 0.250), (s * 0.612, 0.248, 0.560)], 0.030, 16, 9), "leather", smooth=80)
    add(C, tube([(s * 0.560, 0.150, -0.300), (s * 0.552, 0.130, -0.180), (s * 0.548, 0.145, -0.020), (s * 0.548, 0.130, 0.300)], 0.0095, 18, 7), "copper", smooth=80)
    add(C, tube([(s * 0.556, 0.120, -0.300), (s * 0.548, 0.098, -0.160), (s * 0.543, 0.112, 0.000), (s * 0.543, 0.098, 0.300)], 0.0070, 18, 7), "rubber", smooth=80)
    # Throttle quadrant.
    Q = T(s * LEVER[0], 0.070, -0.185)
    add(C, box(0.120, 0.120, 0.230), "gunmetal", bevel=0.010, xf=Q)
    add(C, box(0.022, 0.006, 0.180), "rubber", xf=Q @ T(0, 0.061, 0))
    for j in (-1, 1):
        add(C, box(0.010, 0.010, 0.190), "orange" if j == s else "titanium", bevel=0.002, xf=Q @ T(j * 0.030, 0.062, 0))
# Floor, so a hard bounce never shows the ground through the cabin.
add(C, box(1.20, 0.02, 1.00), "rubber", xf=T(0, -0.150, 0.080))

# ---------------------------------------------------------------- throttle lever

L = "lever"
GRIP_Y = 0.222
add(L, plate([(-0.016, 0.0), (0.016, 0.0), (0.011, GRIP_Y), (-0.011, GRIP_Y)], 0.016), "titanium", bevel=0.003)
add(L, cyl(0.017, 0.017, -0.066, 0.066, 16), "rubber", bevel=0.003, xf=T(0, GRIP_Y, 0) @ R("Y", PI / 2))
for j in (-1, 1):
    add(L, cyl(0.022, 0.019, 0.064, 0.080, 16), "orange", bevel=0.003, xf=T(0, GRIP_Y, 0) @ R("Y", j * PI / 2))

# ---------------------------------------------------------------- lucky charm: a shed rattle on a cord, origin at the hook

K = "charm"
add(K, tube([(0, 0, 0), (0.002, -0.020, 0), (-0.001, -0.042, 0)], 0.0022, 6, 5), "copper", smooth=80)
for k in range(5):
    r = 0.0150 - k * 0.0014
    y = -0.050 - k * 0.0125
    add(K, lathe([(0.003, y + 0.0065), (r * 0.70, y + 0.0065), (r, y + 0.0015), (r * 0.96, y - 0.0030), (r * 0.58, y - 0.0065), (0.003, y - 0.0065)], 12), "bone" if k % 2 else "copper", smooth=50, xf=R("X", -PI / 2) @ Matrix.Diagonal((1.15, 0.80, 1, 1)))
add(K, cyl(0.0035, 0.0100, -0.118, -0.145, 8), "orange", xf=R("X", -PI / 2) @ Matrix.Diagonal((1.0, 0.5, 1, 1)))

# ---------------------------------------------------------------- bake and export

nodes = finish_nodes()
unwrap(nodes, args.size, lambda name: {"lever": 1.8, "charm": 2.0}.get(name, 1.0))
images = bake(nodes, {"color": args.size, "orm": args.size // 2, "normal": args.size}, args.samples, prefix="cockpit")
assign_roles(nodes, {
    "hull": pbr("hull", images=images),
    "lamp": pbr("lamp", srgb(0x38BDF8), 0, 0.3, srgb(0x0EA5E9)),
})
export_glb(nodes, args.out)
print("ALL_DONE", flush=True)
