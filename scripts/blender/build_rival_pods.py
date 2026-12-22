"""Builds the 12 rival pods and exports one small game-ready GLB each.

Run headless (Blender 5.3+):
  blender --background --factory-startup --python-exit-code 7 \\
    --python scripts/blender/build_rival_pods.py -- --out src/assets/models/rivals \\
    [--only dart,hauler] [--size 1024] [--samples 4]

Engines are modelled for the RIGHT side (outboard = +X, inboard = -X) and mirrored by the game, also
for "engine_left", which only asymmetric pods have. Every pod is one "hull" atlas plus additive "glow"
lamps, with decimated "*_lod1" and "*_lod2" copies for distance and shadows. Stance, nozzles and cable anchors
travel in the "spec" property of the cockpit node (see src/race/pods/RivalSculpt.ts).
"""
import argparse
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from podkit import *  # noqa: E402,F403

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--only", default="")
ap.add_argument("--size", type=int, default=1024)
ap.add_argument("--samples", type=int, default=4)
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

WHITE, INK = srgb(0xF1F5F9), srgb(0x14171C)
SIDES = (-1, 1)

# ---------------------------------------------------------------- shared pieces


def begin(paints, dust=0xB98F5E):
    """Starts a pod: its own paints on top of the common metals, glass and lamp."""
    base = {
        "steel": P(0xAEB7C2, 0.95, 0.32, 0.3, 0.25, painted=False, brushed=True),
        "dark": P(0x2B313A, 0.85, 0.42, 0.35, 0.3, painted=False),
        "burnt": P(0x9A9AA6, 0.95, 0.30, 0.2, 0.0, burnt_livery(-0.62, 0.12), painted=False, brushed=True, heat=1.0),
        "rubber": P(0x15171B, 0.0, 0.75, 0.0, 0.35, painted=False),
        "glass": P(0x10222E, 0.92, 0.07, 0.0, 0.06, painted=False, grime=0.2),
        "lamp": P(0xFFFFFF, 0.0, 0.5, 0.0, 0.0, painted=False),
    }
    base.update(paints)
    start(base, ["hull", "glow"], occlusion_in_color=0.55, heat_in_red=True, dust_color=dust)


def E(bm, paint, **k):
    add("engine", bm, paint, **k)


def L(bm, paint, **k):
    add("engine_left", bm, paint, **k)


def C(bm, paint, **k):
    add("cockpit", bm, paint, **k)


def lamp(bm, node="engine", xf=None):
    add(node, bm, "lamp", role="glow", xf=xf)


def beam(p0, p1, s0, s1=None, roll=0.0):
    """Tapered rectangular bar from p0 to p1; sizes are (width, height)."""
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    sx = d.cross(Vector((0, 1, 0)) if abs(d.y) < 0.95 else Vector((0, 0, 1))).normalized()
    sy = sx.cross(d)
    c, s = math.cos(roll), math.sin(roll)
    sx, sy = sx * c + sy * s, sy * c - sx * s
    return grid([[p + sx * (a * w / 2) + sy * (b * h / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                 for p, (w, h) in ((p0, s0), (p1, s1 or s0))], cu=True)


def facet(rows):
    """Flat-panel hull from (z, [(x, y), ...]) loops."""
    return grid([[(x, y, z) for x, y in pts] for z, pts in rows], cu=True)


def band(r, z, w=0.022, th=0.020, segs=16):
    """Flat strap around a round body; far cheaper than a torus."""
    return grid([[(q * math.cos(2 * PI * i / segs), q * math.sin(2 * PI * i / segs), v) for i in range(segs)]
                 for q, v in ((r - th, z - w), (r, z - w * 0.6), (r, z + w * 0.6), (r - th, z + w))], cu=True, cap=False)


def sym(pts):
    """Mirrors right-side loop points (top to bottom) into a closed loop."""
    return pts + [(-x, y) for x, y in reversed(pts) if abs(x) > 1e-6]


def nozzle(node, x, y, z, r, paint="burnt", segs=14, sy=1.0, core=True):
    M = T(x, y, z) @ Matrix.Diagonal((1, sy, 1, 1))
    add(node, lathe([(r * 1.02, -0.36), (r * 1.20, -0.26), (r * 1.14, -0.10), (r * 1.0, 0.0), (r * 0.88, 0.0), (r * 0.78, -0.24), (0.01, -0.24)], segs), paint, xf=M)
    if core:
        lamp(lathe([(r * 0.74, -0.22), (r * 0.35, -0.17), (0.01, -0.12)], 10), node, M)


def kit(top, side, wing, bottle="accent", r=0.12, gap=0.15):
    """The three bolt-on modification kits, seated on this engine's shoulder, flank and wing root."""
    x, y, z = top
    for k in SIDES:
        M = T(x + k * gap, y + r, z)
        add("mod_nitro", lathe([(0.02, -0.66), (r * 0.62, -0.60), (r, -0.46), (r, 0.40), (r * 0.7, 0.52), (0.03, 0.56)], 10), bottle, xf=M)
        add("mod_nitro", cyl(0.035, 0.05, -0.74, -0.62, 8), "steel", xf=M)
        for zb in (0.18, -0.30):
            add("mod_nitro", lathe([(r - 0.004, zb - 0.024), (r + 0.012, zb - 0.020), (r + 0.012, zb + 0.020), (r - 0.004, zb + 0.024)], 12), "dark", xf=M)
        lamp(cyl(0.03, 0.03, -0.79, -0.74, 6), "mod_nitro", M)
    add("mod_nitro", box(gap * 2.6, 0.05, 0.62), "dark", xf=T(x, y - 0.005, z - 0.05))
    x, y, z = side
    add("mod_cooled", box(0.10, 0.40, 0.86), "dark", bevel=0.012, xf=T(x + 0.02, y, z))
    for k in range(6):
        add("mod_cooled", box(0.17, 0.022, 0.78), "steel", xf=T(x + 0.10, y - 0.16 + k * 0.064, z))
    for k in SIDES:
        add("mod_cooled", cyl(0.05, 0.05, -0.22, 0.22, 8), "accent", xf=T(x + 0.10, y, z + k * 0.43) @ R("X", PI / 2))
    lamp(box(0.012, 0.018, 0.72), "mod_cooled", T(x + 0.19, y + 0.0, z))
    lamp(box(0.012, 0.018, 0.72), "mod_cooled", T(x + 0.19, y - 0.128, z))
    x, y, z = wing
    add("mod_flying", foil([(x - 0.08, y, z - 0.42, z + 0.34, 0.035), (x + 0.40, y + 0.09, z - 0.18, z + 0.34, 0.024), (x + 0.70, y + 0.22, z + 0.04, z + 0.38, 0.016), (x + 0.82, y + 0.54, z + 0.24, z + 0.46, 0.006)]), "accent", smooth=40)
    lamp(tube([(x + 0.02, y + 0.012, z + 0.355), (x + 0.40, y + 0.09, z + 0.355), (x + 0.70, y + 0.22, z + 0.395), (x + 0.82, y + 0.53, z + 0.47)], 0.012, 6, 4), "mod_flying")



def disc(n, u, v, u0, v0, r):
    du, dv = n.sub(u, u0), n.sub(v, v0)
    return n.below(n.m("SQRT", n.add(n.mul(du, du), n.mul(dv, dv))), r)


def hazard(n, u, v, pitch):
    return n.above(n.tri(n.add(u, v), pitch), 0.5, 0.02)


# ---------------------------------------------------------------- 1. Juno, "dart": ring-wing hummingbird


def dart():
    cyan, plum = srgb(0x22D3EE), srgb(0x5B1670)

    def liv(n, x, y, z, pos, col):
        bolt = n.add(y, n.mul(n.sub(n.tri(z, 0.62), 0.5), 0.30))
        col = n.mix(n.below(bolt, -0.02), col, plum)
        col = n.mix(n.band(bolt, -0.02, 0.045), col, cyan)
        col = n.mix(n.below(z, -2.62), col, WHITE)
        return n.mix(n.band(z, -2.62, -2.54), col, cyan)

    def cab(n, x, y, z, pos, col):
        d = n.sub(y, n.mul(z, 0.10))
        col = n.mix(n.below(d, 0.02), col, WHITE)
        col = n.mix(n.band(d, 0.02, 0.06), col, cyan)
        return n.mix(n.mul(n.above(d, 0.06), n.band(n.add(z, n.mul(n.abs(x), 0.8)), 0.92, 1.02)), col, cyan)

    def fin(n, x, y, z, pos, col):
        return n.mix(n.above(n.add(y, n.mul(z, 0.35)), 0.42), col, cyan)

    begin({
        "body": P(0xD02BE6, 0.35, 0.30, 0.7, 0.3, liv, seams=False),
        "cab": P(0xD02BE6, 0.35, 0.30, 0.7, 0.3, cab, seams=False),
        "fin": P(0xD02BE6, 0.35, 0.32, 0.8, 0.3, fin, seams=False),
        "accent": P(0x22D3EE, 0.35, 0.28, 0.8, 0.3, seams=False),
        "glass": P(0x1D7F96, 0.92, 0.07, 0.0, 0.05, painted=False, grime=0.2),
    })
    # A needle with a floating ring wing and two stacked micro-jets.
    E(loft([(-3.05, 0.012, 0.014, -0.014, 0, 2, 2), (-2.62, 0.085, 0.10, -0.10, 0, 2, 2), (-2.0, 0.175, 0.22, -0.22, 0, 2, 2), (-1.2, 0.225, 0.33, -0.33, 0, 2.2, 2.2), (-0.55, 0.205, 0.345, -0.345, 0, 2.4, 2.4), (-0.26, 0.175, 0.32, -0.32, 0, 2.6, 2.6)], 15, 18), "body", smooth=50)
    E(cyl(0.006, 0.014, -3.62, -3.02, 6), "steel")
    E(lathe([(0.545, -1.10), (0.585, -1.05), (0.580, -0.74), (0.552, -0.62), (0.545, -1.10)], 26), "accent", smooth=50)
    lamp(lathe([(0.552, -0.622), (0.570, -0.625), (0.570, -0.600), (0.552, -0.597), (0.552, -0.622)], 26))
    for a in (-0.35, PI + 0.35, -PI / 2):
        E(beam((math.cos(a) * 0.18, math.sin(a) * 0.24, -1.02), (math.cos(a) * 0.56, math.sin(a) * 0.56, -0.86), (0.035, 0.20), (0.025, 0.14)), "dark")
    E(foil([(0, 0.26, -1.62, -0.52, 0.045), (0, 0.62, -1.12, -0.42, 0.032), (0, 1.06, -0.62, -0.24, 0.010)]), "fin", smooth=30)
    # Forward-swept canards, like wings caught mid-beat.
    E(foil([(0.14, 0.00, -2.02, -1.52, 0.030), (0.46, 0.05, -2.24, -1.94, 0.020), (0.80, 0.16, -2.56, -2.40, 0.007)]), "fin", smooth=30)
    E(foil([(-0.14, 0.00, -1.96, -1.62, 0.026), (-0.40, 0.03, -2.12, -1.94, 0.010)]), "fin", smooth=30)
    for s in SIDES:
        E(loft([(-1.98, 0.050, 0.10, -0.10, 0, 3, 3), (-1.70, 0.075, 0.13, -0.13, 0, 3, 3), (-1.05, 0.020, 0.05, -0.05, 0, 2, 2)], 5, 10), "dark", xf=T(s * 0.175, 0, 0))
        lamp(box(0.090, 0.17, 0.012), xf=T(s * 0.178, 0, -1.985))
        nozzle("engine", 0, s * 0.165, -0.02, 0.145)
    kit((0.0, 0.26, -1.95), (0.18, -0.03, -1.05), (0.20, -0.04, -1.15), r=0.10, gap=0.13)
    # Cabin: a glass-nosed capsule on a wasp waist with a high swallow tail.
    C(loft([(-1.52, 0.02, 0.03, -0.03, 0.0, 2, 2), (-1.25, 0.24, 0.10, -0.17, 0, 2, 2), (-0.70, 0.42, 0.17, -0.27, 0, 2.2, 2.1), (-0.05, 0.42, 0.24, -0.27, 0, 2.2, 2.1), (0.60, 0.25, 0.24, -0.15, 0.03, 2, 2), (1.20, 0.115, 0.17, -0.02, 0.07, 2, 2), (1.78, 0.05, 0.13, 0.05, 0.09, 2, 2)], 18, 20), "cab", smooth=55)
    C(loft([(-1.46, 0.02, 0.05, -0.02, 0.01, 2, 2), (-1.18, 0.225, 0.25, 0.0, 0.04, 2, 2), (-0.70, 0.355, 0.49, 0.0, 0.06, 2, 2), (-0.20, 0.335, 0.52, 0.0, 0.06, 2, 2), (0.25, 0.20, 0.40, 0.0, 0.06, 2, 2), (0.58, 0.05, 0.26, 0.05, 0.10, 2, 2)], 12, 18), "glass", smooth=60)
    C(torus(0.355, 0.020, 0, 18, 5), "accent", xf=T(0, 0.10, -0.34) @ R("X", 0.10) @ Matrix.Diagonal((1.0, 1.22, 1, 1)))
    for s in SIDES:
        C(foil([(s * 0.05, 0.12, 1.02, 1.78, 0.030), (s * 0.42, 0.50, 1.34, 1.84, 0.020), (s * 0.80, 0.98, 1.78, 2.06, 0.007)]), "fin", smooth=30)
        lamp(beam((s * 0.10, 0.155, 1.795), (s * 0.78, 0.94, 2.07), (0.022, 0.022)), "cockpit")
        C(foil([(s * 0.30, -0.10, -0.42, 0.30, 0.040), (s * 0.78, -0.20, 0.06, 0.40, 0.010)]), "fin", smooth=30)
        C(beam((s * 0.36, -0.06, -1.05), (s * 0.52, -0.06, -1.30), (0.09, 0.07), (0.05, 0.05)), "steel")
    nozzle("cockpit", 0, 0.09, 1.90, 0.055, "steel", 8)
    return dict(engineX=1.18, engineY=-0.04, engineZ=0, cockpitY=0.78, cockpitZ=4.95, cockpitScale=0.66, binderStyle="chevron", binderY=0, binderZ=-1.9,
                cableEngineAnchor=[-0.15, 0.04, -0.35], cableCockpitAnchor=[0.33, -0.04, -0.84], nozzles=[[0, 0.165, -0.02, 0.145], [0, -0.165, -0.02, 0.145]])


# ---------------------------------------------------------------- 2. Brakka, "hauler": furnace block with chimneys


def hauler():
    iron, rust = srgb(0x2E2F33), srgb(0x6B2F12)

    def liv(n, x, y, z, pos, col):
        col = n.mix(n.mul(n.above(n.noise(pos, 2.4, 5.0), 0.58, 0.03), 0.85), col, rust)
        band = n.band(z, -0.92, -0.62)
        return n.mix(n.mul(band, hazard(n, n.add(x, y), z, 0.24)), col, iron)

    def crate(n, x, y, z, pos, col):
        return n.mix(n.above(n.tri(z, 0.16), 0.88, 0.03), col, srgb(0x3A2412))

    begin({
        "body": P(0xB4530F, 0.35, 0.60, 1.0, 0.75, liv),
        "accent": P(0x3F4046, 0.65, 0.52, 1.0, 0.6),
        "crate": P(0x8A5A2B, 0.0, 0.80, 0.4, 0.6, crate, seams=False),
        "glass": P(0x2A2118, 0.90, 0.12, 0.0, 0.15, painted=False),
    })
    # A riveted firebox on its side, jaws open on the coals, two chimneys behind.
    E(loft([(-2.52, 0.50, 0.44, -0.44, 0, 7, 7), (-2.32, 0.60, 0.53, -0.53, 0, 7, 7), (-0.80, 0.60, 0.53, -0.53, 0, 7, 7), (-0.42, 0.52, 0.42, -0.42, 0, 6, 6)], 6, 24), "body", smooth=35)
    lamp(box(0.80, 0.70, 0.012), xf=T(0, 0, -2.535))
    for k in range(5):
        E(box(0.90, 0.045, 0.07), "dark", xf=T(0, -0.30 + k * 0.15, -2.58))
    for sx in SIDES:
        E(box(0.05, 0.80, 0.09), "dark", xf=T(sx * 0.22, 0, -2.60))
        for sy in SIDES:
            d, t = Vector((sx, sy, 0)).normalized(), Vector((-sy, sx, 0)).normalized()
            jaw = [(0.58, -2.32, 0.40, 0.14), (0.90, -3.00, 0.36, 0.10), (0.885, -3.08, 0.32, 0.10), (0.74, -3.52, 0.04, 0.04)]
            rows = [[d * (q + h / 2 * j) + t * (w / 2 * i) + Vector((0, 0, z)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z, w, h in jaw]
            E(grid(rows[:2], cu=True), "body", smooth=20)
            E(grid(rows[2:], cu=True), "steel", smooth=20)
        # Riveted ribs around the firebox.
    for z in (-2.12, -1.50, -1.02):
        E(loft([(z - 0.045, 0.635, 0.565, -0.565, 0, 7, 7), (z + 0.045, 0.635, 0.565, -0.565, 0, 7, 7)], 1, 24), "accent", smooth=35)
    for z in (-2.12, -1.50, -1.02):
        for y in (-0.34, 0, 0.34):
            E(cyl(0.030, 0.020, 0, 0.025, 6), "steel", xf=T(0.632, y, z) @ R("Y", PI / 2))
    for x, h in ((0.30, 1.22), (-0.10, 1.06)):
        E(lathe([(0.125, 0.0), (0.105, 0.10), (0.095, h - 0.70), (0.135, h - 0.62), (0.135, h - 0.54), (0.085, h - 0.54), (0.085, h - 0.72), (0.01, h - 0.72)], 12), "burnt", xf=T(x, 0.46, -0.78) @ R("X", -PI / 2 + 0.42))
        lamp(cyl(0.080, 0.080, h - 0.70, h - 0.69, 10), xf=T(x, 0.46, -0.78) @ R("X", -PI / 2 + 0.42))
    E(beam((0.30, 0.60, -2.42), (0.30, 0.60, -1.00), (0.08, 0.10)), "accent")
    E(beam((-0.30, 0.60, -2.42), (-0.30, 0.60, -1.00), (0.08, 0.10)), "accent")
    E(beam((0, -0.60, -2.72), (0, -0.60, -0.60), (0.34, 0.10), (0.26, 0.10)), "accent")
    E(beam((0, -0.60, -2.70), (0, -0.40, -3.06), (0.34, 0.08), (0.24, 0.05)), "accent")
    for s in SIDES:
        nozzle("engine", s * 0.26, 0, -0.10, 0.215)
        E(beam((s * 0.52, 0.36, -0.55), (s * 0.52, 0.30, 0.02), (0.06, 0.06)), "accent")
        E(beam((s * 0.52, -0.36, -0.55), (s * 0.52, -0.30, 0.02), (0.06, 0.06)), "accent")
        E(beam((s * 0.52, -0.33, 0.0), (s * 0.52, 0.33, 0.0), (0.06, 0.06)), "accent")
    kit((0.0, 0.62, -1.75), (0.62, -0.02, -1.62), (0.60, -0.10, -1.30), r=0.12, gap=0.16)
    # Cabin: a mining truck cab on a barge, plow in front, ore box behind.
    C(facet([(-1.52, sym([(0.0, 0.02), (0.42, 0.02), (0.50, -0.14), (0.40, -0.30), (0.0, -0.30)])), (-1.05, sym([(0.0, 0.16), (0.60, 0.16), (0.74, -0.06), (0.60, -0.36), (0.0, -0.36)])),
             (0.95, sym([(0.0, 0.16), (0.60, 0.16), (0.74, -0.06), (0.60, -0.36), (0.0, -0.36)])), (1.45, sym([(0.0, 0.10), (0.48, 0.10), (0.58, -0.06), (0.46, -0.26), (0.0, -0.26)]))]), "body", smooth=20, bevel=0.018)
    C(facet([(-0.90, sym([(0.0, 0.17), (0.50, 0.17), (0.52, 0.14), (0.0, 0.14)])), (-0.52, sym([(0.0, 0.66), (0.42, 0.66), (0.52, 0.14), (0.0, 0.14)])),
             (0.12, sym([(0.0, 0.68), (0.42, 0.68), (0.52, 0.14), (0.0, 0.14)])), (0.22, sym([(0.0, 0.60), (0.42, 0.60), (0.52, 0.14), (0.0, 0.14)]))]), "body", smooth=20, bevel=0.015)
    C(beam((0, 0.300, -0.845), (0, 0.580, -0.625), (0.76, 0.03), (0.66, 0.03)), "glass")
    for s in SIDES:
        C(beam((s * 0.500, 0.46, -0.46), (s * 0.500, 0.46, 0.04), (0.03, 0.22)), "glass")
        C(beam((s * 0.62, -0.06, -1.62), (s * 0.02, -0.10, -1.86), (0.05, 0.46), (0.05, 0.56)), "steel")
        C(beam((s * 0.70, -0.10, -0.95), (s * 0.70, -0.10, 0.90), (0.12, 0.12)), "accent")
        C(tube([(s * 0.56, 0.10, 0.34), (s * 0.56, 0.62, 0.36), (s * 0.44, 0.84, 0.36), (0, 0.86, 0.36)], 0.042, 8, 6), "accent")
        C(tube([(s * 0.44, 0.82, 0.38), (s * 0.50, 0.44, 0.95), (s * 0.52, 0.12, 1.32)], 0.034, 5, 6), "accent")
        C(cyl(0.085, 0.07, -0.56, -0.44, 10), "dark", xf=T(s * 0.22, 0.75, 0))
        C(box(0.05, 0.10, 0.07), "dark", xf=T(s * 0.22, 0.68, -0.48))
        lamp(cyl(0.062, 0.062, -0.575, -0.56, 10), "cockpit", T(s * 0.22, 0.75, 0))
        lamp(box(0.14, 0.05, 0.02), "cockpit", T(s * 0.36, -0.03, 1.46))
    C(box(0.86, 0.36, 0.72), "crate", bevel=0.02, xf=T(0, 0.34, 0.82))
    for z in (0.62, 1.02):
        C(box(0.90, 0.40, 0.05), "dark", xf=T(0, 0.34, z))
    for x, y, z, r in ((-0.22, 0.54, 0.74, 0.17), (0.16, 0.56, 0.90, 0.19), (0.05, 0.55, 0.64, 0.14)):
        C(ball(r, 7, 4), "dark", smooth=10, xf=T(x, y, z))
    lamp(ball(0.06, 6, 4), "cockpit", T(-0.05, 0.68, 0.80))
    return dict(engineX=1.54, engineY=-0.05, engineZ=-0.05, cockpitY=0.92, cockpitZ=5.4, cockpitScale=0.74, binderStyle="yoke", binderY=0.04, binderZ=-1.75,
                cableEngineAnchor=[-0.48, 0.10, -0.50], cableCockpitAnchor=[0.50, -0.08, -0.72], nozzles=[[-0.26, 0, -0.10, 0.215], [0.26, 0, -0.10, 0.215]])


# ---------------------------------------------------------------- 3. Vex, "lancer": ramjet spear with side pipes


def flames(n, x, y, z, pos, col, z0, lick, base, mid):
    """Fire running back from the nose."""
    f = n.add(z, n.mul(n.sub(n.noise(pos, 3.6, 1.0), 0.5), lick))
    f = n.add(f, n.mul(n.sub(n.tri(n.m("ARCTAN2", x, y), 0.70), 0.5), lick * 0.34))
    col = n.mix(n.below(f, z0 + 0.16), col, mid)
    return n.mix(n.below(f, z0), col, base)


def lancer():
    ink, orange = srgb(0x17171B), srgb(0xF97316)

    def liv(n, x, y, z, pos, col):
        col = flames(n, x, y, z, pos, col, -1.75, 0.95, ink, orange)
        return n.mix(n.band(z, -0.80, -0.70), col, ink)

    def cab(n, x, y, z, pos, col):
        col = flames(n, x, y, z, pos, col, -0.95, 0.9, ink, orange)
        return n.mix(n.mul(n.above(z, 0.3), n.band(n.abs(x), 0.05, 0.11)), col, ink)

    begin({
        "body": P(0xDC1F1F, 0.40, 0.30, 0.8, 0.35, liv, seams=False),
        "cab": P(0xDC1F1F, 0.40, 0.30, 0.8, 0.35, cab, seams=False),
        "accent": P(0x18181B, 0.45, 0.32, 0.9, 0.3, seams=False),
        "red": P(0xDC1F1F, 0.40, 0.30, 1.0, 0.3, seams=False),
        "glass": P(0x3A1408, 0.92, 0.08, 0.0, 0.05, painted=False, grime=0.2),
    })
    # Long barrel, inlet spike like a lance, four side pipes spitting outboard.
    E(lathe([(0.300, -2.74), (0.330, -2.78), (0.345, -2.70), (0.335, -2.40), (0.300, -1.70), (0.315, -1.20), (0.345, -0.80), (0.330, -0.45), (0.290, -0.20), (0.05, -0.20)], 20), "body", smooth=45)
    E(lathe([(0.004, -4.10), (0.030, -3.70), (0.070, -3.30), (0.160, -2.96), (0.215, -2.76), (0.200, -2.50), (0.31, -2.50)], 14), "steel", smooth=50)
    E(lathe([(0.092, -3.24), (0.112, -3.22), (0.150, -3.06), (0.135, -3.05), (0.092, -3.24)], 14), "red")
    lamp(lathe([(0.222, -2.62), (0.296, -2.62), (0.296, -2.60), (0.222, -2.60), (0.222, -2.62)], 18))
    for a in (PI / 6, 5 * PI / 6, -PI / 2):
        E(plate([(-3.10, 0.34), (-2.70, 0.30), (-1.30, 0.29), (-1.60, 0.375), (-2.50, 0.41)], 0.030), "accent", xf=R("Z", a - PI / 2))
    for k in range(4):
        z = -1.86 + k * 0.30
        E(tube([(0.25, 0.06, z - 0.02), (0.42, 0.08, z + 0.02), (0.52, 0.16, z + 0.16), (0.58, 0.27, z + 0.36)], 0.052, 6, 7, lambda t: 0.85 + 0.35 * t), "burnt", smooth=60)
        lamp(ball(0.040, 6, 4), xf=T(0.575, 0.262, z + 0.345))
    E(foil([(0, 0.30, -1.30, -0.16, 0.040), (0, 0.72, -0.62, 0.06, 0.026), (0, 1.22, -0.06, 0.26, 0.008)]), "accent", smooth=30)
    lamp(beam((0, 0.42, -0.055), (0, 1.16, 0.262), (0.020, 0.024)))
    E(foil([(-0.05, -0.28, -1.10, -0.24, 0.034), (-0.16, -0.62, -0.52, -0.10, 0.008)]), "red", smooth=30)
    E(lathe([(0.31, -0.42), (0.335, -0.30), (0.300, -0.08), (0.345, 0.12), (0.320, 0.12), (0.250, -0.10), (0.01, -0.12)], 12), "burnt", smooth=12)
    lamp(lathe([(0.245, -0.09), (0.12, -0.02), (0.01, 0.03)], 12))
    kit((0.0, 0.31, -1.85), (0.30, -0.12, -1.35), (0.30, -0.02, -0.95), "red", r=0.115, gap=0.14)
    # Cabin: slingshot dragster, driver far back behind an endless nose.
    C(loft([(-2.30, 0.02, 0.0, -0.06, -0.03, 2, 2), (-1.90, 0.105, 0.06, -0.11, -0.02, 2.4, 3), (-1.10, 0.205, 0.13, -0.17, 0, 2.6, 3), (-0.30, 0.34, 0.22, -0.20, 0, 2.6, 3), (0.40, 0.42, 0.28, -0.21, 0, 2.6, 3), (1.00, 0.34, 0.24, -0.17, 0, 2.6, 3), (1.45, 0.24, 0.16, -0.10, 0, 2.6, 3)], 18, 18), "cab", smooth=50)
    C(facet([(-0.62, sym([(0.0, 0.17), (0.12, 0.16), (0.16, 0.12)])), (-0.10, sym([(0.0, 0.46), (0.17, 0.40), (0.30, 0.16)])), (0.26, sym([(0.0, 0.53), (0.18, 0.47), (0.33, 0.22)])), (0.66, sym([(0.0, 0.44), (0.12, 0.40), (0.26, 0.22)]))]), "glass", smooth=15)
    C(facet([(0.60, sym([(0.0, 0.50), (0.13, 0.44), (0.27, 0.20)])), (0.74, sym([(0.0, 0.50), (0.14, 0.44), (0.28, 0.20)])), (1.42, sym([(0.0, 0.20), (0.06, 0.18), (0.12, 0.10)]))]), "accent", smooth=20)
    C(foil([(-0.62, -0.12, -1.96, -1.66, 0.012), (0, -0.09, -2.12, -1.76, 0.026), (0.62, -0.12, -1.96, -1.66, 0.012)]), "accent", smooth=30)
    for s in SIDES:
        C(plate([(-2.06, -0.20), (-1.62, -0.20), (-1.62, 0.02), (-1.90, 0.0)], 0.022), "red", xf=T(s * 0.62, 0, 0))
        C(loft([(-0.55, 0.05, 0.10, -0.10, 0, 4, 4), (-0.35, 0.13, 0.15, -0.14, 0, 4, 4), (0.70, 0.13, 0.13, -0.14, 0, 4, 4), (1.10, 0.05, 0.08, -0.08, 0, 3, 3)], 6, 12), "accent", xf=T(s * 0.44, -0.04, 0), smooth=40)
        for k in range(3):
            C(tube([(s * 0.44, 0.07, -0.10 + k * 0.20), (s * 0.58, 0.11, 0.0 + k * 0.20), (s * 0.66, 0.20, 0.20 + k * 0.20)], 0.036, 4, 6), "burnt")
        C(beam((s * 0.22, 0.14, 1.12), (s * 0.26, 0.74, 1.52), (0.05, 0.20), (0.04, 0.16)), "accent")
        C(plate([(1.32, 0.60), (1.86, 0.60), (1.90, 0.98), (1.42, 0.92)], 0.026), "red", xf=T(s * 0.92, 0, 0))
        C(beam((s * 0.17, -0.02, -1.30), (s * 0.40, -0.04, -1.36), (0.08, 0.05)), "steel")
    C(foil([(-0.92, 0.80, 1.40, 1.82, 0.020), (0, 0.77, 1.32, 1.80, 0.030), (0.92, 0.80, 1.40, 1.82, 0.020)]), "red", smooth=30)
    lamp(box(1.70, 0.022, 0.018), "cockpit", T(0, 0.795, 1.825))
    lamp(box(0.30, 0.045, 0.02), "cockpit", T(0, 0.02, 1.46))
    return dict(engineX=1.26, engineY=0, engineZ=-0.35, cockpitY=0.76, cockpitZ=5.6, cockpitScale=0.68, binderStyle="twin", binderY=0, binderZ=-1.95,
                cableEngineAnchor=[-0.24, 0.06, -0.35], cableCockpitAnchor=[0.27, -0.03, -0.92], nozzles=[[0, 0, 0.06, 0.29]])


# ---------------------------------------------------------------- 4. Ilsa, "coldframe": open turbine around a glowing coil


def coldframe():
    teal = srgb(0x0D9488)

    def liv(n, x, y, z, pos, col):
        a = n.m("ARCTAN2", y, x)
        return n.mix(n.above(n.tri(a, PI / 2), 0.86, 0.01), col, teal)

    def cab(n, x, y, z, pos, col):
        col = n.mix(n.band(n.add(y, n.mul(z, 0.05)), -0.05, 0.02), col, teal)
        return n.mix(n.mul(n.above(z, 0.72), hazard(n, y, z, 0.20)), col, teal)

    begin({
        "body": P(0xE6EFF3, 0.10, 0.24, 0.35, 0.15, liv, seams=False),
        "cab": P(0xE6EFF3, 0.10, 0.24, 0.4, 0.15, cab),
        "accent": P(0x0D9488, 0.45, 0.28, 0.6, 0.15, seams=False),
        "white": P(0xE6EFF3, 0.10, 0.24, 0.4, 0.15, seams=False),
        "glass": P(0x1C7F86, 0.92, 0.05, 0.0, 0.02, painted=False, grime=0.15),
    })
    # Three ceramic hoops, a bare spindle and a helix of coolant: no bodywork at all.
    for z, r, d in ((-2.86, 0.60, 0.20), (-1.86, 0.56, 0.15), (-0.86, 0.52, 0.18)):
        E(lathe([(r - 0.055, z - d * 0.7), (r - 0.01, z - d), (r + 0.03, z - d * 0.6), (r + 0.02, z + d * 0.6), (r - 0.03, z + d), (r - 0.055, z - d * 0.7)], 20), "body", smooth=50)
    E(blades(9, 0.13, 0.54, 0.10, 0.95, 0.45, 0.25, z=-2.88, steps=2), "steel", smooth=50)
    E(lathe([(0.01, -3.30), (0.07, -3.22), (0.135, -3.02), (0.150, -2.80), (0.095, -2.62), (0.095, -0.95), (0.20, -0.72), (0.27, -0.40), (0.255, -0.20), (0.05, -0.20)], 14), "steel", smooth=45)
    for k in range(5):
        z = -2.34 + k * 0.29
        E(lathe([(0.09, z - 0.012), (0.27, z - 0.012), (0.27, z + 0.012), (0.09, z + 0.012), (0.09, z - 0.012)], 11), "steel", smooth=20)
    coil = [(0.375 * math.cos(k * 1.05), 0.375 * math.sin(k * 1.05), -2.58 + k * 0.066) for k in range(27)]
    lamp(tube(coil, 0.030, 38, 3))
    for i in range(4):
        a = PI / 4 + i * PI / 2
        cx, cy = math.cos(a), math.sin(a)
        E(beam((cx * 0.575, cy * 0.575, -2.90), (cx * 0.505, cy * 0.505, -0.80), (0.055, 0.055)), "accent")
        E(beam((cx * 0.52, cy * 0.52, -0.86), (cx * 0.24, cy * 0.24, -0.52), (0.05, 0.12), (0.04, 0.16)), "accent")
        E(beam((cx * 0.54, cy * 0.54, -1.88), (cx * 0.12, cy * 0.12, -1.94), (0.035, 0.06)), "dark")
    nozzle("engine", 0, 0, -0.02, 0.255, "burnt", 16)
    # Twin radiator blades, slatted.
    for a in (0.62, -0.62):
        M = T(0, 0, 0) @ R("Z", -a)
        for k in range(3):
            E(plate([(-1.02 + k * 0.05, 0.54 + k * 0.13), (-0.42 + k * 0.05, 0.54 + k * 0.13), (-0.34 + k * 0.05, 0.63 + k * 0.13), (-0.94 + k * 0.05, 0.63 + k * 0.13)], 0.024), "white" if k < 2 else "accent", xf=M)
        E(beam((0, 0.52, -0.78), (0, 0.90, -0.58), (0.035, 0.05)), "dark", xf=M)
    kit((0.0, 0.58, -1.95), (0.55, 0.0, -1.85), (0.52, 0.0, -0.95), "white", r=0.11, gap=0.14)
    # Cabin: a glass sphere in a ceramic cradle, instrument boom and radiator tail.
    C(ball(0.46, 16, 9), "glass", smooth=70, xf=T(0, 0.12, -0.55))
    C(torus(0.468, 0.030, 0, 18, 5), "white", xf=T(0, 0.12, -0.55) @ R("X", 0.30))
    C(torus(0.468, 0.022, 0, 18, 4), "accent", xf=T(0, 0.12, -0.55) @ R("X", PI / 2))
    C(loft([(-1.12, 0.10, -0.10, -0.26, -0.18, 2, 2), (-0.80, 0.34, -0.06, -0.34, -0.12, 2.2, 2.2), (-0.20, 0.50, 0.10, -0.36, -0.04, 2.4, 2.4), (0.20, 0.46, 0.44, -0.32, 0, 2.4, 2.4), (0.75, 0.32, 0.36, -0.22, 0.02, 2.4, 2.4), (1.35, 0.17, 0.20, -0.08, 0.04, 2.4, 2.4)], 11, 18), "cab", smooth=50)
    C(cyl(0.02, 0.05, -1.86, -1.05, 6), "steel", xf=T(0, -0.18, 0))
    C(box(0.22, 0.02, 0.10), "accent", xf=T(0, -0.18, -1.72))
    lamp(ball(0.035, 6, 4), "cockpit", T(0, -0.18, -1.88))
    for s in SIDES:
        C(lathe([(0.02, -0.52), (0.10, -0.46), (0.135, -0.32), (0.135, 0.34), (0.10, 0.46), (0.02, 0.50)], 12), "white", xf=T(s * 0.56, -0.12, 0.30), smooth=50)
        for z in (0.10, 0.50):
            C(band(0.150, z, 0.022, 0.02, 12), "accent", xf=T(s * 0.56, -0.12, 0))
        lamp(box(0.014, 0.022, 0.56), "cockpit", T(s * 0.698, -0.12, 0.30))
        for k in range(4):
            t = k * 0.17
            C(foil([(s * (0.12 + t), 0.18 + t * 1.15, 0.72 + t * 0.65, 1.36 + t * 0.50, 0.016), (s * (0.24 + t), 0.18 + t * 1.15 + 0.138, 0.80 + t * 0.65, 1.42 + t * 0.50, 0.014)], 3), "white" if k < 3 else "accent", smooth=30)
        lamp(beam((s * 0.16, 0.22, 1.42), (s * 0.70, 0.84, 1.70), (0.018, 0.018)), "cockpit")
        C(beam((s * 0.34, -0.10, -0.90), (s * 0.47, -0.08, -1.02), (0.08, 0.08), (0.05, 0.05)), "steel")
    nozzle("cockpit", 0, 0.06, 1.46, 0.10, "steel", 10)
    return dict(engineX=1.40, engineY=0.04, engineZ=0, cockpitY=0.86, cockpitZ=5.15, cockpitScale=0.74, binderStyle="twin", binderY=0, binderZ=-1.86,
                cableEngineAnchor=[-0.36, 0.0, -0.80], cableCockpitAnchor=[0.35, -0.06, -0.74], nozzles=[[0, 0, -0.02, 0.24]])


# ---------------------------------------------------------------- 5. Oro, "classic": radial aero-engine Grand Prix


def classic():
    gold, cream = srgb(0xCA8A04), srgb(0xF3E7C8)

    def liv(n, x, y, z, pos, col):
        col = n.mix(n.mul(n.band(n.abs(x), 0.0, 0.055), n.above(y, 0.1)), col, cream)
        return n.mix(n.band(z, -1.10, -0.98), col, cream)

    def cab(n, x, y, z, pos, col):
        r = disc(n, z, y, 0.42, 0.02, 0.22)
        col = n.mix(n.mul(n.below(n.abs(n.sub(n.abs(x), 0.075)), 0.030), n.above(y, 0.08)), col, cream)
        col = n.mix(r, col, cream)
        ring = n.mul(disc(n, z, y, 0.42, 0.02, 0.185), n.inv(disc(n, z, y, 0.42, 0.02, 0.165)))
        col = n.mix(ring, col, gold)
        # A hand-painted "1" for the old champion.
        one = n.m("MAXIMUM", n.mul(n.band(z, 0.395, 0.445), n.band(y, -0.10, 0.14)), n.mul(n.band(z, 0.355, 0.485), n.band(y, -0.115, -0.080)))
        return n.mix(one, col, srgb(0x1E3A8A))

    begin({
        "fin": P(0x1F3F9A, 0.45, 0.24, 0.6, 0.2, lambda n, x, y, z, pos, col: n.mix(n.above(n.m("SQRT", n.add(n.mul(x, x), n.mul(y, y))), 0.70), col, gold), seams=False),
        "body": P(0x1F3F9A, 0.45, 0.24, 0.5, 0.25, liv, seams=False),
        "cab": P(0x1F3F9A, 0.45, 0.24, 0.5, 0.25, cab, seams=False),
        "accent": P(0xD29A2C, 0.95, 0.24, 0.3, 0.15, painted=False),
        "chrome": P(0xD4DAE2, 0.98, 0.12, 0.1, 0.1, painted=False),
        "leather": P(0x5B3219, 0.0, 0.70, 0.3, 0.3, painted=False),
        "glass": P(0x33424F, 0.92, 0.06, 0.0, 0.05, painted=False, grime=0.2),
    })
    # Seven finned cylinders behind a chrome spinner, all in the open.
    E(lathe([(0.02, -3.22), (0.09, -3.14), (0.155, -2.98), (0.185, -2.80), (0.20, -2.72), (0.20, -2.50), (0.40, -2.42), (0.52, -2.26), (0.555, -1.90), (0.535, -1.40), (0.455, -0.80), (0.350, -0.34), (0.05, -0.34)], 20), "body", smooth=45)
    E(lathe([(0.02, -3.30), (0.10, -3.18), (0.17, -2.98), (0.20, -2.78), (0.02, -2.78)], 16), "chrome", smooth=60)
    for i in range(7):
        M = R("Z", 2 * PI * i / 7 + PI / 2) @ T(0.17, 0, -2.60) @ R("Y", PI / 2)
        E(lathe([(0.075, 0.02), (0.115, 0.08), (0.115, 0.12), (0.072, 0.15), (0.115, 0.19), (0.115, 0.23), (0.085, 0.26), (0.085, 0.36), (0.01, 0.37)], 7), "steel", xf=M, smooth=30)
        E(cyl(0.012, 0.012, 0.02, 0.33, 4), "accent", xf=T(0, 0, -0.105) @ M)
    E(lathe([(0.565, -2.78), (0.600, -2.82), (0.625, -2.74), (0.610, -2.50), (0.580, -2.46), (0.565, -2.78)], 22), "chrome", smooth=60)
    lamp(lathe([(0.215, -2.50), (0.40, -2.46), (0.40, -2.455), (0.215, -2.495), (0.215, -2.50)], 12))
    for z, r in ((-2.12, 0.548), (-1.55, 0.550), (-0.82, 0.462)):
        E(band(r + 0.018, z, 0.026, 0.03, 20), "accent")
    for y, dz in ((0.10, 0.0), (-0.08, 0.10)):
        E(tube([(0.42, y * 1.6, -2.36 + dz), (0.62, y, -2.14 + dz), (0.64, y, -1.40), (0.58, y - 0.02, -0.60), (0.60, y - 0.03, -0.12)], 0.052, 11, 6), "chrome", smooth=70)
        lamp(cyl(0.036, 0.036, -0.125, -0.115, 8), xf=T(0.60, y - 0.03, 0))
    for a in (0, 2 * PI / 3, -2 * PI / 3):
        E(foil([(0, 0.34, -1.02, -0.40, 0.030), (0, 0.66, -0.72, -0.30, 0.020), (0, 0.80, -0.50, -0.26, 0.010)], 4), "fin", smooth=35, xf=R("Z", a))
    nozzle("engine", 0, 0, -0.04, 0.30, "chrome", 16)
    kit((0.0, 0.55, -1.70), (0.40, -0.38, -1.55), (0.52, -0.05, -1.25), "accent", r=0.115, gap=0.15)
    # Cabin: 1930s boat-tail racer: louvred bonnet, oval grille, headrest fairing.
    C(loft([(-1.72, 0.20, 0.17, -0.19, -0.01, 2.2, 2.2), (-1.40, 0.27, 0.23, -0.23, 0, 2.2, 2.2), (-0.60, 0.37, 0.29, -0.28, 0, 2.2, 2.2), (0.10, 0.43, 0.30, -0.30, 0, 2.2, 2.2), (0.75, 0.38, 0.27, -0.26, 0, 2.1, 2.1), (1.35, 0.20, 0.19, -0.15, 0.01, 2, 2), (1.95, 0.02, 0.07, 0.02, 0.045, 2, 2)], 14, 18), "cab", smooth=55)
    C(torus(0.185, 0.034, 0, 16, 5), "chrome", smooth=70, xf=T(0, -0.01, -1.735) @ Matrix.Diagonal((1.05, 1.0, 1, 1)))
    for k in range(7):
        x = -0.135 + k * 0.045
        h = 2 * math.sqrt(max(0.0, 0.17 ** 2 - x * x))
        C(box(0.012, h, 0.03), "chrome", xf=T(x, -0.01, -1.74))
    for s in SIDES:
        for k in range(6):
            C(box(0.012, 0.13, 0.03), "dark", xf=T(s * (0.300 + k * 0.0135), 0.09, -1.18 + k * 0.105) @ R("Y", s * 0.5))
        C(tube([(s * 0.30, -0.08, -1.10), (s * 0.45, -0.10, -0.85), (s * 0.50, -0.10, 0.0), (s * 0.46, -0.10, 0.85), (s * 0.40, -0.08, 1.25)], 0.045, 10, 6), "chrome", smooth=70)
        lamp(cyl(0.033, 0.033, 1.24, 1.252, 8), "cockpit", T(s * 0.40, -0.08, 0))
        C(lathe([(0.01, -0.09), (0.07, -0.07), (0.10, 0.0), (0.02, 0.10)], 10), "chrome", xf=T(s * 0.29, 0.10, -1.50), smooth=60)
        lamp(cyl(0.060, 0.070, -0.082, -0.066, 10), "cockpit", T(s * 0.29, 0.10, -1.50))
        C(foil([(s * 0.12, 0.10, 1.10, 1.72, 0.026), (s * 0.34, 0.50, 1.46, 1.90, 0.018), (s * 0.38, 0.72, 1.70, 1.96, 0.010)], 4), "cab", smooth=35)
        C(beam((s * 0.30, -0.05, -1.18), (s * 0.48, -0.05, -1.24), (0.07, 0.07)), "chrome")
    C(loft([(-0.42, 0.10, 0.30, 0.18, 0.25, 2, 2), (-0.20, 0.23, 0.48, 0.18, 0.26, 2, 2), (0.06, 0.26, 0.58, 0.18, 0.26, 2, 2), (0.34, 0.22, 0.54, 0.18, 0.26, 2, 2), (0.52, 0.12, 0.44, 0.18, 0.26, 2, 2)], 7, 14), "glass", smooth=65)
    C(torus(0.262, 0.017, 0, 16, 4), "accent", xf=T(0, 0.27, 0.06) @ Matrix.Diagonal((1.0, 1.20, 1, 1)), smooth=70)
    C(loft([(0.42, 0.14, 0.50, 0.18, 0.28, 2, 2), (0.56, 0.17, 0.54, 0.18, 0.28, 2, 2), (0.95, 0.10, 0.42, 0.14, 0.24, 2, 2), (1.60, 0.02, 0.17, 0.08, 0.12, 2, 2)], 6, 12), "cab", smooth=55)
    C(box(0.20, 0.10, 0.05), "leather", bevel=0.015, xf=T(0, 0.47, 0.44))
    for z in (-0.95, -0.62):
        C(loft([(z - 0.022, 0.352 + (z + 0.6) * 0.10, 0.283 + (z + 0.6) * 0.06, -0.27, 0, 2.2, 2.2), (z + 0.022, 0.355 + (z + 0.6) * 0.10, 0.285 + (z + 0.6) * 0.06, -0.27, 0, 2.2, 2.2)], 1, 14), "leather", smooth=50)
    return dict(engineX=1.44, engineY=-0.02, engineZ=0, cockpitY=0.86, cockpitZ=5.3, cockpitScale=0.72, binderStyle="arch", binderY=0.08, binderZ=-1.55,
                cableEngineAnchor=[-0.34, 0.06, -0.50], cableCockpitAnchor=[0.35, -0.04, -0.89], nozzles=[[0, 0, -0.04, 0.29]])


# ---------------------------------------------------------------- 6. Rook, "warden": ram-prow siege wall


def warden():
    orange, ink = srgb(0xF97316), srgb(0x20242B)

    def liv(n, x, y, z, pos, col):
        col = n.mix(n.mul(n.band(z, -0.86, -0.56), hazard(n, y, z, 0.26)), col, orange)
        return n.mix(n.below(y, -0.30), col, ink)

    def ram(n, x, y, z, pos, col):
        return n.mix(hazard(n, y, z, 0.30), col, ink)

    begin({
        "body": P(0x55606E, 0.55, 0.46, 1.0, 0.5, liv),
        "plate": P(0x475260, 0.60, 0.44, 1.0, 0.5),
        "accent": P(0xF97316, 0.30, 0.40, 1.0, 0.4, ram, seams=False),
        "orange": P(0xF97316, 0.30, 0.40, 1.0, 0.4, seams=False),
        "glass": P(0x3A2A18, 0.92, 0.08, 0.0, 0.08, painted=False),
    })
    # Tall slab nacelle behind a plough-shaped ram; shingled armour outboard.
    hexa = lambda w, h, c: [(-w + c, h), (w - c, h), (w, h - c * 1.6), (w, -h + c * 1.6), (w - c, -h), (-w + c, -h), (-w, -h + c * 1.6), (-w, h - c * 1.6)]
    E(facet([(-2.62, hexa(0.36, 0.52, 0.14)), (-2.35, hexa(0.44, 0.62, 0.15)), (-0.85, hexa(0.44, 0.62, 0.15)), (-0.36, hexa(0.34, 0.52, 0.12))]), "body", smooth=20, bevel=0.018)
    for s in SIDES:  # the V of the ram
        E(grid([[(s * 0.62, 0.56, -2.56), (s * 0.62, -0.56, -2.56)], [(0.02 * s, 0.72, -3.26), (0.02 * s, -0.72, -3.26)], [(0.02 * s, 0.70, -3.12), (0.02 * s, -0.70, -3.12)], [(s * 0.56, 0.52, -2.46), (s * 0.56, -0.52, -2.46)]], cap=False), "accent", smooth=15)
        E(beam((s * 0.40, 0.30, -2.30), (s * 0.34, 0.30, -2.90), (0.08, 0.10)), "dark")
        E(beam((s * 0.40, -0.30, -2.30), (s * 0.34, -0.30, -2.90), (0.08, 0.10)), "dark")
        lamp(beam((s * 0.60, 0.585, -2.585), (s * 0.05, 0.740, -3.235), (0.030, 0.030)))
    E(beam((0, 0.76, -3.24), (0, -0.76, -3.24), (0.09, 0.09), (0.09, 0.09), PI / 4), "steel")
    lamp(box(0.54, 0.70, 0.012), xf=T(0, 0, -2.635))
    for k in range(6):
        E(box(0.60, 0.030, 0.10), "dark", xf=T(0, -0.32 + k * 0.128, -2.66) @ R("X", 0.5))
    for k in range(4):  # shingles
        E(facet([(-2.30 + k * 0.42, [(0.40, 0.44), (0.47 + 0.0, 0.42), (0.47, -0.42), (0.40, -0.44)]), (-1.84 + k * 0.42, [(0.40, 0.50), (0.58, 0.46), (0.58, -0.46), (0.40, -0.50)])]), "plate", smooth=15, bevel=0.010)
        E(box(0.012, 0.050, 0.16), "orange", xf=T(0.560, 0.34, -1.98 + k * 0.42) @ R("Y", 0.24))
    E(beam((0, 0.66, -2.30), (0, 0.66, -0.70), (0.42, 0.10), (0.34, 0.10)), "plate")
    E(beam((0, -0.66, -2.40), (0, -0.66, -0.60), (0.22, 0.12)), "dark")
    for s in SIDES:
        nozzle("engine", 0, s * 0.235, -0.10, 0.195, "burnt", 6)
        E(facet([(-0.66, [(s * 0.30, 0.52), (s * 0.42, 0.52), (s * 0.42, -0.52), (s * 0.30, -0.52)]), (0.10, [(s * 0.36, 0.40), (s * 0.41, 0.40), (s * 0.41, -0.40), (s * 0.36, -0.40)])]), "plate", smooth=15)
    kit((0.0, 0.70, -1.55), (0.58, 0.0, -1.45), (0.55, 0.0, -1.10), "orange", r=0.115, gap=0.15)
    # Cabin: an armoured car with a slit visor and a fortress-gate wing.
    C(facet([(-1.50, sym([(0.0, 0.00), (0.22, -0.02), (0.30, -0.12), (0.24, -0.26), (0.0, -0.26)])), (-0.95, sym([(0.0, 0.20), (0.42, 0.18), (0.62, -0.04), (0.46, -0.36), (0.0, -0.36)])),
             (0.75, sym([(0.0, 0.26), (0.46, 0.24), (0.70, -0.04), (0.50, -0.38), (0.0, -0.38)])), (1.40, sym([(0.0, 0.20), (0.36, 0.18), (0.54, -0.04), (0.38, -0.28), (0.0, -0.28)]))]), "body", smooth=15, bevel=0.018)
    C(facet([(-0.82, sym([(0.0, 0.21), (0.34, 0.20), (0.40, 0.15)])), (-0.42, sym([(0.0, 0.60), (0.26, 0.58), (0.44, 0.20)])), (0.46, sym([(0.0, 0.60), (0.26, 0.58), (0.46, 0.22)])), (0.80, sym([(0.0, 0.34), (0.24, 0.32), (0.40, 0.22)]))]), "plate", smooth=15, bevel=0.014)
    C(beam((0, 0.415, -0.655), (0, 0.505, -0.560), (0.56, 0.03), (0.50, 0.03)), "glass")
    C(beam((0, 0.545, -0.660), (0, 0.620, -0.420), (0.62, 0.035), (0.56, 0.035)), "accent")
    for s in SIDES:
        C(beam((s * 0.395, 0.44, -0.36), (s * 0.395, 0.44, 0.30), (0.03, 0.11), roll=s * -0.45), "glass")
        C(tube([(s * 0.10, -0.22, -1.74), (s * 0.52, -0.20, -1.60), (s * 0.66, -0.10, -1.20), (s * 0.66, -0.06, -0.85)], 0.045, 7, 6), "steel")
        C(tube([(s * 0.10, 0.02, -1.70), (s * 0.44, 0.03, -1.56), (s * 0.62, 0.0, -1.10)], 0.035, 5, 6), "steel")
        C(beam((s * 0.28, -0.24, -1.70), (s * 0.28, 0.06, -1.64), (0.05, 0.05)), "steel")
        C(facet([(0.86, [(s * 0.54, 0.02), (s * 0.70, 0.02), (s * 0.70, 0.98), (s * 0.60, 0.98)]), (1.44, [(s * 0.54, 0.02), (s * 0.70, 0.02), (s * 0.70, 1.04), (s * 0.60, 1.04)])]), "plate", smooth=15, bevel=0.014)
        C(facet([(-0.60, [(s * 0.62, 0.06), (s * 0.76, 0.02), (s * 0.76, -0.28), (s * 0.62, -0.32)]), (0.70, [(s * 0.66, 0.10), (s * 0.80, 0.06), (s * 0.80, -0.28), (s * 0.66, -0.32)])]), "accent", smooth=15, bevel=0.012)
        lamp(box(0.016, 0.62, 0.03), "cockpit", T(s * 0.65, 0.56, 1.455))
        lamp(box(0.14, 0.05, 0.02), "cockpit", T(s * 0.20, -0.07, -1.47))
    C(box(1.50, 0.13, 0.44), "accent", bevel=0.018, xf=T(0, 1.00, 1.14))
    C(box(0.96, 0.05, 0.30), "plate", xf=T(0, 0.70, 1.16))
    lamp(box(1.10, 0.03, 0.016), "cockpit", T(0, 1.00, 1.368))
    nozzle("cockpit", 0, -0.04, 1.52, 0.12, "steel", 6)
    return dict(engineX=1.56, engineY=0, engineZ=-0.1, cockpitY=0.96, cockpitZ=5.35, cockpitScale=0.74, binderStyle="yoke", binderY=0.02, binderZ=-1.65,
                cableEngineAnchor=[-0.42, 0, -0.55], cableCockpitAnchor=[0.48, -0.06, -0.86], nozzles=[[0, 0.235, -0.10, 0.195], [0, -0.235, -0.10, 0.195]])


# ---------------------------------------------------------------- 7. Dusk, "manta": flying ray


def manta():
    gold, pink, deep = srgb(0xFACC15), srgb(0xF062C0), srgb(0x2E1065)

    def liv(n, x, y, z, pos, col):
        col = n.mix(n.step(n.add(z, n.mul(n.sub(n.noise(pos, 2.0), 0.5), 0.5)), -2.6, -0.6), pink, col)
        col = n.mix(n.mul(n.below(n.spots(pos, 7.0), 0.20, 0.02), n.above(y, 0.03)), col, gold)
        return n.mix(n.below(y, -0.02), col, deep)

    def cab(n, x, y, z, pos, col):
        ax = n.abs(x)
        col = n.mix(n.step(n.add(z, ax), -1.2, 0.9), pink, col)
        col = n.mix(n.mul(n.below(n.spots(pos, 5.6), 0.21, 0.02), n.above(ax, 0.26)), col, gold)
        return n.mix(n.below(y, -0.03), col, deep)

    begin({
        "body": P(0x6D28D9, 0.55, 0.22, 0.4, 0.15, liv, seams=False),
        "cab": P(0x6D28D9, 0.55, 0.22, 0.4, 0.15, cab, seams=False),
        "accent": P(0xE8B923, 0.92, 0.22, 0.3, 0.1, painted=False),
        "glass": P(0x5A2A86, 0.92, 0.05, 0.0, 0.02, painted=False, grime=0.15),
    })
    # A flat ray with a wide mouth, curled horns and one great crescent wing.
    E(loft([(-2.78, 0.38, 0.09, -0.09, 0, 2.6, 2.6), (-2.40, 0.50, 0.17, -0.15, 0, 2.4, 2.4), (-1.60, 0.54, 0.25, -0.18, 0, 2.2, 2.2), (-0.80, 0.46, 0.22, -0.16, 0, 2.2, 2.4), (-0.24, 0.40, 0.14, -0.12, 0, 2.6, 2.6)], 10, 20), "body", smooth=55)
    lamp(loft([(-2.80, 0.33, 0.060, -0.060, 0, 2.6, 2.6), (-2.775, 0.33, 0.060, -0.060, 0, 2.6, 2.6)], 1, 16))
    for s in SIDES:
        E(tube([(s * 0.40, 0.02, -2.50), (s * 0.47, 0.02, -2.86), (s * 0.40, 0.0, -3.18), (s * 0.24, -0.04, -3.36)], 0.080, 9, 8, lambda t: 1.0 - 0.75 * t), "body", smooth=70)
        E(torus(0.076, 0.014, 0, 10, 4), "accent", xf=T(s * 0.462, 0.02, -2.80))
    E(foil([(0.44, 0.02, -2.20, -0.62, 0.085), (0.86, 0.04, -1.86, -0.58, 0.055), (1.26, 0.12, -1.34, -0.42, 0.036), (1.58, 0.28, -0.80, -0.18, 0.022), (1.76, 0.52, -0.28, 0.08, 0.008)], 6), "body", smooth=50)
    E(tube([(0.52, 0.02, -2.20), (0.88, 0.04, -1.88), (1.27, 0.12, -1.36), (1.59, 0.28, -0.82), (1.765, 0.52, -0.29)], 0.026, 12, 5, lambda t: 1.1 - 0.5 * t), "accent", smooth=70)
    lamp(tube([(0.50, 0.02, -0.60), (0.88, 0.04, -0.565), (1.27, 0.12, -0.405), (1.59, 0.28, -0.165), (1.76, 0.52, 0.09)], 0.014, 10, 4))
    E(foil([(-0.40, 0.0, -1.70, -0.80, 0.040), (-0.72, 0.02, -1.30, -0.74, 0.012)]), "body", smooth=40)
    E(foil([(0, 0.20, -1.45, -0.40, 0.040), (0, 0.42, -0.86, -0.22, 0.012)]), "accent", smooth=35)
    for s in SIDES:
        nozzle("engine", s * 0.19, 0, -0.02, 0.170, "burnt", 14, 0.68)
        for k in range(3):
            E(box(0.10, 0.012, 0.035), "dark", xf=T(s * 0.30, 0.225 - k * 0.006, -1.30 + k * 0.11) @ R("Z", s * -0.35))
    kit((0.0, 0.21, -1.85), (0.40, 0.18, -1.30), (0.34, 0.10, -0.52), r=0.10, gap=0.15)
    # Cabin: one blended body-wing with a low dome and a whip tail.
    C(foil([(-1.22, 0.24, 0.62, 0.98, 0.010), (-0.86, 0.09, 0.02, 0.86, 0.040), (-0.42, 0.02, -0.72, 0.94, 0.105), (0, 0.01, -1.34, 1.08, 0.165), (0.42, 0.02, -0.72, 0.94, 0.105), (0.86, 0.09, 0.02, 0.86, 0.040), (1.22, 0.24, 0.62, 0.98, 0.010)], 8), "cab", smooth=60)
    C(loft([(-1.20, 0.05, 0.06, -0.06, 0, 2, 2), (-0.80, 0.24, 0.17, -0.16, 0, 2, 2), (-0.10, 0.34, 0.24, -0.22, 0, 2, 2), (0.60, 0.25, 0.22, -0.16, 0, 2, 2), (1.20, 0.09, 0.10, -0.05, 0.02, 2, 2)], 13, 18), "cab", smooth=60)
    C(loft([(-0.92, 0.03, 0.17, 0.10, 0.14, 2, 2), (-0.66, 0.20, 0.33, 0.10, 0.15, 2, 2), (-0.20, 0.28, 0.46, 0.12, 0.17, 2, 2), (0.22, 0.23, 0.41, 0.12, 0.17, 2, 2), (0.56, 0.05, 0.25, 0.14, 0.19, 2, 2)], 9, 14), "glass", smooth=65)
    C(tube([(0, 0.20, 0.40), (0, 0.235, 0.62), (0, 0.14, 1.10), (0, 0.10, 1.70), (0, 0.18, 2.35), (0, 0.34, 2.85)], 0.070, 14, 6, lambda t: 1.0 - 0.86 * t), "cab", smooth=70)
    for k in range(3):
        C(torus(0.060 - k * 0.012, 0.014, 0, 10, 4), "accent", xf=T(0, 0.118 + (k == 2) * 0.03, 1.36 + k * 0.36))
    lamp(ball(0.040, 6, 4), "cockpit", T(0, 0.35, 2.88))
    C(foil([(0, 0.22, 0.52, 1.24, 0.030), (0, 0.52, 0.98, 1.42, 0.010)]), "accent", smooth=35)
    for s in SIDES:
        C(tube([(s * 0.14, 0.0, -1.12), (s * 0.20, -0.02, -1.42), (s * 0.15, -0.05, -1.66)], 0.050, 6, 7, lambda t: 1.0 - 0.7 * t), "cab", smooth=70)
        C(tube([(s * 0.06, 0.02, -1.26), (s * 0.43, 0.025, -0.72), (s * 0.87, 0.095, 0.02), (s * 1.225, 0.245, 0.62)], 0.022, 9, 4), "accent", smooth=70)
        lamp(tube([(s * 0.30, 0.02, 1.02), (s * 0.86, 0.09, 0.875), (s * 1.21, 0.24, 0.99)], 0.014, 6, 4), "cockpit")
        lamp(ball(0.036, 6, 4), "cockpit", T(s * 0.215, 0.10, -0.93))
        C(beam((s * 0.34, -0.05, -0.74), (s * 0.49, -0.07, -0.92), (0.07, 0.06), (0.05, 0.05)), "steel")
    return dict(engineX=1.42, engineY=0.08, engineZ=0, cockpitY=0.88, cockpitZ=5.1, cockpitScale=0.80, binderStyle="arch", binderY=0.10, binderZ=-1.60,
                cableEngineAnchor=[-0.34, 0.03, -0.40], cableCockpitAnchor=[0.39, -0.055, -0.72], nozzles=[[-0.19, 0, -0.02, 0.145], [0.19, 0, -0.02, 0.145]])


# ---------------------------------------------------------------- 8. Nyx, "spectre": faceted ghost


def spectre():
    lime = srgb(0x6FAF14)

    def liv(n, x, y, z, pos, col):
        c = n.cells(pos, 5.5)
        col = n.mix(n.above(c, 0.62), col, srgb(0x1B1F24))
        return n.mix(n.mul(n.band(n.add(z, n.mul(n.abs(x), 1.0)), -1.42, -1.395), n.above(y, 0.0)), col, lime)

    begin({
        "body": P(0x08090B, 0.30, 0.50, 0.25, 0.03, liv, seams=False, grime=0.4),
        "panel": P(0x15181C, 0.60, 0.34, 0.35, 0.03, seams=False, grime=0.4),
        "accent": P(0x5E8F16, 0.40, 0.36, 0.6, 0.1, seams=False),
        "glass": P(0x0E1D12, 0.95, 0.05, 0.0, 0.0, painted=False, grime=0.1),
    })
    # Every surface is flat. A sharp-chined blade with a wing swept the wrong way.
    hull = lambda w, t, b: [(0, t), (w * 0.62, t * 0.42), (w, 0.0), (w * 0.44, -b), (-w * 0.44, -b), (-w, 0.0), (-w * 0.62, t * 0.42)]
    E(facet([(-3.42, hull(0.02, 0.02, 0.01)), (-2.62, hull(0.28, 0.20, 0.10)), (-1.70, hull(0.52, 0.44, 0.24)), (-0.90, hull(0.46, 0.40, 0.26)), (-0.12, hull(0.30, 0.22, 0.18))]), "body", smooth=8)
    for s in SIDES:  # slash intakes
        E(facet([(-2.30, [(s * 0.22, 0.26), (s * 0.46, 0.08), (s * 0.50, 0.02), (s * 0.24, 0.12)]), (-1.30, [(s * 0.20, 0.44), (s * 0.60, 0.14), (s * 0.58, 0.0), (s * 0.24, 0.18)])]), "panel", smooth=8)
        lamp(facet([(-2.315, [(s * 0.25, 0.225), (s * 0.43, 0.085), (s * 0.45, 0.045), (s * 0.27, 0.13)]), (-2.300, [(s * 0.25, 0.225), (s * 0.43, 0.085), (s * 0.45, 0.045), (s * 0.27, 0.13)])]))
    E(foil([(0.40, 0.00, -1.70, -0.62, 0.045), (0.92, 0.05, -2.02, -1.34, 0.022), (1.42, 0.12, -2.44, -2.12, 0.005)], 2), "body", smooth=8)
    lamp(beam((0.46, 0.02, -0.66), (1.40, 0.12, -2.10), (0.016, 0.018)))
    E(foil([(0.98, 0.06, -1.90, -1.50, 0.018), (1.06, -0.26, -1.72, -1.52, 0.004)], 2), "panel", smooth=8)
    for a, h in ((0.72, 0.92), (-0.72, 0.62)):  # scissor tails, both canted outboard
        c, d = math.sin(abs(a)), math.copysign(math.cos(a), a)
        E(foil([(0.18, d * 0.20, -1.02, -0.20, 0.034), (0.18 + c * h, d * (0.20 + math.cos(a) * h), -0.36, 0.10, 0.006)], 2), "body", smooth=8)
        lamp(beam((0.22, d * 0.24, -0.185), (0.16 + c * h, d * (0.18 + math.cos(a) * h), 0.095), (0.014, 0.014)))
    for s in SIDES:  # sawtooth exhaust shroud
        for k in range(3):
            x = -0.22 + k * 0.22
            E(facet([(-0.30, [(x - 0.11, s * 0.20), (x + 0.11, s * 0.20), (x + 0.11, s * 0.17), (x - 0.11, s * 0.17)]), (0.14, [(x - 0.01, s * 0.155), (x + 0.01, s * 0.155), (x + 0.01, s * 0.145), (x - 0.01, s * 0.145)])]), "panel", smooth=8)
    nozzle("engine", 0, 0, -0.08, 0.215, "burnt", 6, 0.72)
    kit((0.0, 0.40, -1.30), (0.42, 0.10, -1.05), (0.34, 0.02, -0.42), "panel", r=0.10, gap=0.14)
    # Cabin: an arrowhead cut from plate, sawtooth at the back, canted tails.
    top = lambda w, t, b, r: sym([(0.0, t), (w * r, t * 0.62), (w, 0.0), (w * 0.5, -b)])
    C(facet([(-1.86, top(0.02, 0.01, 0.01, 0.4)), (-0.90, top(0.38, 0.22, 0.12, 0.4)), (0.05, top(0.70, 0.34, 0.20, 0.34)), (0.80, top(0.86, 0.24, 0.16, 0.34)), (1.10, top(0.60, 0.14, 0.10, 0.34))]), "body", smooth=8)
    C(facet([(-1.02, sym([(0.0, 0.20), (0.03, 0.19), (0.05, 0.17)])), (-0.42, sym([(0.0, 0.46), (0.11, 0.40), (0.23, 0.20)])), (0.02, sym([(0.0, 0.52), (0.12, 0.45), (0.27, 0.22)])), (0.62, sym([(0.0, 0.30), (0.06, 0.28), (0.16, 0.18)]))]), "glass", smooth=8)
    C(facet([(0.02, sym([(0.0, 0.535), (0.125, 0.465), (0.285, 0.225)])), (0.10, sym([(0.0, 0.535), (0.125, 0.465), (0.285, 0.225)])), (1.12, sym([(0.0, 0.20), (0.05, 0.18), (0.14, 0.10)]))]), "panel", smooth=8)
    for s in SIDES:
        for x0, x1 in ((0.04, 0.42), (0.42, 0.82)):
            C(grid([[(s * x0, 0.06, 0.92), (s * x1, 0.03, 0.80)], [(s * (x0 + x1) / 2, 0.02, 1.52 - x0 * 0.5), (s * (x0 + x1) / 2 + 0.01, 0.02, 1.52 - x0 * 0.5)], [(s * x0, -0.05, 0.92), (s * x1, -0.04, 0.80)]], cap=False), "panel", smooth=8)
        C(foil([(s * 0.30, 0.16, 0.42, 1.12, 0.026), (s * 0.80, 0.86, 1.02, 1.46, 0.005)], 2), "body", smooth=8)
        lamp(beam((s * 0.31, 0.17, 1.135), (s * 0.79, 0.84, 1.468), (0.014, 0.014)), "cockpit")
        C(foil([(s * 0.52, -0.02, -0.52, 0.16, 0.026), (s * 0.98, 0.03, -0.88, -0.62, 0.005)], 2), "panel", smooth=8)
        lamp(beam((s * 0.10, 0.115, -1.40), (s * 0.35, 0.02, -0.92), (0.012, 0.016)), "cockpit")
        C(beam((s * 0.34, -0.05, -0.92), (s * 0.52, -0.05, -1.14), (0.06, 0.05), (0.04, 0.04)), "steel")
    lamp(box(0.40, 0.022, 0.02), "cockpit", T(0, 0.02, 1.115))
    return dict(engineX=1.38, engineY=0.02, engineZ=-0.15, cockpitY=0.80, cockpitZ=5.35, cockpitScale=0.74, binderStyle="twin", binderY=0, binderZ=-1.55,
                cableEngineAnchor=[-0.32, 0.0, -0.50], cableCockpitAnchor=[0.385, -0.04, -0.84], nozzles=[[0, 0, -0.06, 0.18]])


# ---------------------------------------------------------------- 9. Sable, "crownline": royal gondola


def crownline():
    gold = srgb(0xE3B23C)

    def liv(n, x, y, z, pos, col):
        a = n.m("ARCTAN2", y, x)
        vine = n.abs(n.sub(n.sin(n.mul(z, 7.0)), n.mul(n.sub(n.tri(a, PI / 2), 0.5), 3.6)))
        col = n.mix(n.mul(n.below(vine, 0.10, 0.04), n.band(z, -2.30, -0.95)), col, gold)
        return n.mix(n.m("MAXIMUM", n.band(z, -2.40, -2.36), n.band(z, -0.90, -0.86)), col, gold)

    def cab(n, x, y, z, pos, col):
        ax = n.abs(x)
        line = n.band(n.sub(y, n.mul(n.mul(z, z), 0.05)), 0.015, 0.042)
        vine = n.below(n.abs(n.sub(n.sub(y, 0.12), n.mul(n.sin(n.mul(z, 9.0)), 0.045))), 0.010, 0.004)
        col = n.mix(n.m("MAXIMUM", line, n.mul(vine, n.above(z, -0.9))), col, gold)
        return n.mix(n.mul(n.band(ax, 0.030, 0.050), n.above(y, 0.12)), col, gold)

    begin({
        "body": P(0x0C0C10, 0.70, 0.12, 0.10, 0.06, liv, seams=False, grime=0.35),
        "cab": P(0x0C0C10, 0.70, 0.12, 0.10, 0.06, cab, seams=False, grime=0.35),
        "black": P(0x0C0C10, 0.70, 0.12, 0.10, 0.06, seams=False, grime=0.35),
        "accent": P(0xDDA62E, 0.96, 0.20, 0.15, 0.04, painted=False, grime=0.5),
        "glass": P(0x6A4E14, 0.95, 0.05, 0.0, 0.0, painted=False, grime=0.1),
    })
    # Lacquered spindle, a floating crown and a pointed-arch thruster gate.
    E(loft([(-2.98, 0.02, 0.02, -0.02, 0, 2, 2), (-2.62, 0.17, 0.18, -0.18, 0, 2, 2), (-1.90, 0.31, 0.34, -0.34, 0, 2, 2), (-1.20, 0.34, 0.40, -0.38, 0, 2, 2), (-0.55, 0.27, 0.40, -0.38, 0, 2.2, 2.2), (-0.22, 0.23, 0.37, -0.36, 0, 2.4, 2.4)], 12, 18), "body", smooth=60)
    E(lathe([(0.49, -2.72), (0.54, -2.76), (0.585, -2.66), (0.575, -2.46), (0.53, -2.40), (0.50, -2.48), (0.49, -2.72)], 22), "accent", smooth=60)
    for i in range(8):
        a = 2 * PI * i / 8 + PI / 8
        h = 0.62 if i % 2 == 0 else 0.40
        E(lathe([(0.050, -2.70), (0.040, -2.80), (0.052, -2.84), (0.006, -2.76 - h)], 6), "accent", xf=R("Z", a) @ T(0.540, 0, 0), smooth=50)
        E(ball(0.026, 5, 3), "accent", xf=R("Z", a) @ T(0.540, 0, -2.78 - h))
    lamp(torus(0.462, 0.018, -2.56, 18, 3))
    for i in range(4):
        a = i * PI / 2 + PI / 4
        E(foil([(0.18, 0, -2.42, -1.86, 0.018), (0.51, 0, -2.66, -2.42, 0.012)], 3), "accent", xf=R("Z", a), smooth=40)
    E(foil([(0, 0.36, -1.35, -0.28, 0.036), (0, 0.78, -0.76, -0.10, 0.024), (0, 1.14, -0.30, 0.02, 0.008)]), "black", smooth=35)
    E(tube([(0, 0.34, -1.42), (0, 0.60, -1.02), (0, 0.86, -0.64), (0, 1.17, -0.28)], 0.022, 8, 5), "accent", smooth=70)
    E(foil([(0.30, -0.08, -1.62, -0.70, 0.034), (0.66, -0.20, -0.98, -0.52, 0.010)]), "accent", smooth=35)
    for s in SIDES:
        nozzle("engine", 0, s * 0.185, -0.04, 0.155, "accent", 12)
        E(tube([(s * 0.25, -0.44, -0.20), (s * 0.27, -0.10, -0.12), (s * 0.22, 0.24, -0.06), (0.0, 0.52, 0.02)], 0.034, 7, 5), "accent", smooth=70)
        lamp(tube([(s * 0.205, -0.34, -0.10), (s * 0.22, -0.08, -0.06), (s * 0.175, 0.20, -0.02), (0.0, 0.43, 0.04)], 0.012, 6, 4))
    E(box(0.54, 0.05, 0.16), "accent", xf=T(0, -0.45, -0.18), bevel=0.012)
    kit((0.0, 0.38, -1.75), (0.32, 0.02, -1.35), (0.32, 0.02, -1.00), "accent", r=0.11, gap=0.14)
    # Cabin: a gondola with a curled golden prow, tilted halo and gull wings.
    C(loft([(-1.52, 0.02, 0.10, 0.00, 0.05, 2, 2), (-1.10, 0.18, 0.15, -0.10, 0.03, 2, 2), (-0.45, 0.37, 0.22, -0.20, 0.01, 2, 2.1), (0.25, 0.46, 0.27, -0.23, 0, 2, 2.1), (0.90, 0.36, 0.25, -0.18, 0.01, 2, 2.1), (1.50, 0.13, 0.17, -0.03, 0.06, 2, 2)], 14, 18), "cab", smooth=60)
    C(tube([(0, 0.03, -1.36), (0, 0.06, -1.66), (0, 0.20, -1.92), (0, 0.44, -1.98), (0, 0.56, -1.80), (0, 0.46, -1.66), (0, 0.36, -1.74)], 0.048, 15, 6, lambda t: 1.15 - 0.70 * t), "accent", smooth=70)
    lamp(ball(0.045, 8, 5), "cockpit", T(0, 0.40, -1.78))
    C(loft([(-0.72, 0.03, 0.24, 0.12, 0.18, 2, 2), (-0.42, 0.20, 0.42, 0.14, 0.20, 2, 2), (0.02, 0.275, 0.56, 0.16, 0.22, 2, 2), (0.40, 0.23, 0.52, 0.16, 0.22, 2, 2), (0.74, 0.06, 0.34, 0.18, 0.24, 2, 2)], 9, 14), "glass", smooth=65)
    H = T(0, 0.34, 0.62) @ R("X", -0.42)
    C(torus(0.56, 0.030, 0, 26, 5), "accent", xf=H, smooth=70)
    lamp(torus(0.505, 0.012, 0, 20, 3), "cockpit", H)
    for i in range(7):
        a = PI * (i + 1) / 8
        C(lathe([(0.030, 0.0), (0.004, 0.17 + 0.07 * math.sin(a))], 5), "accent", xf=H @ R("Z", a) @ T(0.57, 0, 0) @ R("Y", PI / 2))
    for s in SIDES:
        C(foil([(s * 0.32, 0.10, 0.34, 1.12, 0.044), (s * 0.74, 0.34, 0.66, 1.26, 0.028), (s * 1.00, 0.28, 0.98, 1.42, 0.018)]), "black", smooth=40)
        C(foil([(s * 0.99, 0.28, 0.98, 1.42, 0.020), (s * 1.26, 0.56, 1.28, 1.60, 0.013), (s * 1.38, 0.98, 1.62, 1.80, 0.004)]), "accent", smooth=40)
        lamp(tube([(s * 0.36, 0.12, 1.13), (s * 0.74, 0.34, 1.275), (s * 1.00, 0.28, 1.435)], 0.012, 6, 4), "cockpit")
        C(tube([(s * 0.04, 0.05, -1.50), (s * 0.19, 0.03, -1.10), (s * 0.38, 0.01, -0.45), (s * 0.47, 0.0, 0.25), (s * 0.37, 0.01, 0.90), (s * 0.14, 0.05, 1.48)], 0.020, 10, 4), "accent", smooth=70)
        C(beam((s * 0.30, -0.04, -0.94), (s * 0.48, -0.05, -1.14), (0.07, 0.06), (0.05, 0.05)), "accent")
    nozzle("cockpit", 0, 0.065, 1.60, 0.075, "accent", 10)
    return dict(engineX=1.46, engineY=0.04, engineZ=-0.25, cockpitY=0.88, cockpitZ=5.4, cockpitScale=0.76, binderStyle="crown", binderY=0.02, binderZ=-1.50,
                cableEngineAnchor=[-0.26, 0.04, -0.50], cableCockpitAnchor=[0.365, -0.04, -0.86], nozzles=[[0, 0.185, -0.04, 0.155], [0, -0.185, -0.04, 0.155]])


# ---------------------------------------------------------------- 10. Tamsin, "coldframe_tour": friendly touring camper


def coldframe_tour():
    cream = srgb(0xF8FAFC)

    def liv(n, x, y, z, pos, col):
        d = n.sub(y, n.mul(n.sin(n.mul(n.add(z, 2.6), 1.3)), 0.12))
        col = n.mix(n.below(d, -0.06), col, cream)
        return n.mix(n.band(d, -0.06, -0.025), col, srgb(0xF59E0B))

    def cab(n, x, y, z, pos, col):
        v = n.sub(y, n.mul(n.below(z, -0.9, 0.35), n.sub(0.30, n.mul(n.abs(x), 0.8))))  # camper-van "V" on the nose
        col = n.mix(n.above(v, 0.04), col, cream)
        return n.mix(n.band(v, 0.0, 0.04), col, srgb(0xF59E0B))

    def luggage(n, x, y, z, pos, col):
        return n.mix(n.above(n.tri(z, 0.26), 0.90, 0.02), col, srgb(0x4A2C14))

    begin({
        "body": P(0x2FA8E8, 0.25, 0.26, 0.4, 0.12, liv, seams=False, grime=0.5),
        "cab": P(0x2FA8E8, 0.25, 0.26, 0.4, 0.12, cab, seams=False, grime=0.5),
        "accent": P(0xF1F5F9, 0.15, 0.26, 0.4, 0.12, seams=False, grime=0.5),
        "blue": P(0x2FA8E8, 0.25, 0.26, 0.4, 0.12, seams=False, grime=0.5),
        "case": P(0x9A6B3A, 0.0, 0.70, 0.3, 0.2, luggage, seams=False),
        "glass": P(0x2A5D7C, 0.92, 0.05, 0.0, 0.02, painted=False, grime=0.15),
    }, dust=0xC9B08A)
    # Egg-shaped nacelle, bumper hoop and two frosty saddle drums.
    E(lathe([(0.36, -2.62), (0.42, -2.70), (0.48, -2.62), (0.535, -2.20), (0.545, -1.60), (0.50, -0.95), (0.40, -0.42), (0.34, -0.26), (0.05, -0.26)], 22), "body", smooth=50)
    E(lathe([(0.36, -2.60), (0.34, -2.30), (0.05, -2.24), (0.02, -2.24)], 18), "dark")
    E(blades(8, 0.10, 0.34, 0.11, 0.9, 0.5, 0.2, z=-2.40, steps=1), "steel", smooth=50)
    E(lathe([(0.01, -2.66), (0.07, -2.58), (0.11, -2.40), (0.11, -2.30)], 12), "accent", smooth=60)
    lamp(torus(0.350, 0.016, -2.50, 16, 3))
    E(torus(0.53, 0.030, -2.86, 22, 5), "steel", smooth=70)
    for a in (PI / 4, 3 * PI / 4, -PI / 4, -3 * PI / 4):
        E(beam((math.cos(a) * 0.53, math.sin(a) * 0.53, -2.86), (math.cos(a) * 0.49, math.sin(a) * 0.49, -2.46), (0.045, 0.045)), "steel")
    for s in SIDES:
        M = T(s * 0.31, 0.56, -1.42)
        E(lathe([(0.02, -0.70), (0.13, -0.64), (0.185, -0.48), (0.185, 0.48), (0.13, 0.64), (0.02, 0.70)], 14), "accent", xf=M, smooth=50)
        for z in (-0.40, 0.0, 0.40):
            E(band(0.198, z, 0.020, 0.018, 14), "blue" if z == 0 else "dark", xf=M)
        lamp(box(0.024, 0.012, 0.70), xf=M @ R("Z", s * -0.5) @ T(0, 0.188, 0))
        E(tube([(s * 0.31, 0.56, -0.74), (s * 0.32, 0.54, -0.54), (s * 0.27, 0.36, -0.44), (s * 0.24, 0.30, -0.52)], 0.032, 7, 6), "steel")
    for z in (-1.86, -0.98):
        E(tube([(-0.52, 0.22, z), (-0.51, 0.62, z), (-0.30, 0.765, z), (0.0, 0.62, z), (0.30, 0.765, z), (0.51, 0.62, z), (0.52, 0.22, z)], 0.024, 12, 4), "dark")
    E(loft([(-1.70, 0.05, 0.10, -0.10, 0, 2, 2), (-1.45, 0.13, 0.17, -0.15, 0, 2.4, 2.4), (-0.80, 0.03, 0.06, -0.06, 0, 2, 2)], 5, 12), "blue", xf=T(0.50, -0.06, 0), smooth=55)
    nozzle("engine", 0, 0, -0.02, 0.29, "burnt", 16)
    E(lathe([(0.36, -0.40), (0.405, -0.38), (0.385, -0.10), (0.355, -0.10), (0.36, -0.40)], 20), "accent", smooth=40)
    kit((0.0, -0.80, -1.45), (0.52, -0.16, -1.30), (0.50, -0.05, -1.20), "accent", r=0.11, gap=0.15)
    # Cabin: a rounded retro camper with panoramic glass, a roof rack and luggage.
    C(loft([(-1.36, 0.20, 0.10, -0.18, -0.04, 2.4, 2.4), (-1.18, 0.40, 0.24, -0.28, -0.04, 2.6, 2.6), (-0.60, 0.53, 0.32, -0.33, -0.04, 2.8, 2.8), (0.30, 0.55, 0.34, -0.33, -0.04, 2.8, 2.8), (1.00, 0.47, 0.30, -0.28, -0.04, 2.6, 2.6), (1.42, 0.26, 0.17, -0.15, -0.02, 2.4, 2.4)], 12, 18), "cab", smooth=60)
    C(loft([(-1.04, 0.20, 0.30, 0.16, 0.22, 2.4, 2), (-0.78, 0.40, 0.52, 0.18, 0.26, 2.6, 2), (-0.30, 0.46, 0.66, 0.18, 0.28, 2.8, 2), (0.42, 0.44, 0.66, 0.18, 0.28, 2.8, 2), (0.78, 0.32, 0.50, 0.18, 0.28, 2.6, 2)], 8, 16), "glass", smooth=60)
    C(loft([(-0.66, 0.30, 0.625, 0.56, 0.59, 2.6, 2), (-0.30, 0.40, 0.705, 0.58, 0.62, 2.8, 2), (0.44, 0.39, 0.705, 0.58, 0.62, 2.8, 2), (0.80, 0.27, 0.56, 0.46, 0.50, 2.6, 2)], 5, 16), "accent", smooth=60)
    for z in (-0.34, 0.10, 0.52):
        C(tube([(-0.470, 0.30, z), (-0.455, 0.52, z), (-0.36, 0.665, z)], 0.022, 3, 4), "accent")
        C(tube([(0.470, 0.30, z), (0.455, 0.52, z), (0.36, 0.665, z)], 0.022, 3, 4), "accent")
    for s in SIDES:
        C(beam((s * 0.30, 0.755, -0.30), (s * 0.30, 0.755, 0.56), (0.024, 0.024)), "steel")
        lamp(cyl(0.080, 0.080, -0.012, 0.004, 12), "cockpit", T(s * 0.275, 0.02, -1.325) @ R("Y", s * 0.35))
        C(torus(0.092, 0.020, 0, 12, 4), "steel", xf=T(s * 0.275, 0.02, -1.315) @ R("Y", s * 0.35))
        C(loft([(0.10, 0.07, 0.13, -0.13, 0, 3, 3), (0.24, 0.13, 0.17, -0.16, 0, 3, 3), (1.00, 0.03, 0.06, -0.06, 0, 2, 2)], 6, 12), "blue", xf=T(s * 0.54, 0.06, 0), smooth=50)
        C(box(0.14, 0.20, 0.02), "dark", xf=T(s * 0.555, 0.06, 0.10))
        lamp(box(0.08, 0.09, 0.02), "cockpit", T(s * 0.20, 0.03, 1.415))
        C(beam((s * 0.40, 0.24, 1.14), (s * 0.44, 0.46, 1.36), (0.05, 0.14), (0.04, 0.12)), "accent")
        C(beam((s * 0.34, -0.10, -1.16), (s * 0.50, -0.09, -1.26), (0.08, 0.07), (0.05, 0.05)), "steel")
    C(foil([(-0.62, 0.44, 1.18, 1.46, 0.014), (0, 0.50, 1.14, 1.52, 0.024), (0.62, 0.44, 1.18, 1.46, 0.014)]), "blue", smooth=40)
    C(box(0.40, 0.15, 0.30), "case", bevel=0.02, xf=T(-0.07, 0.84, -0.08))
    C(box(0.30, 0.12, 0.26), "blue", bevel=0.02, xf=T(0.09, 0.825, 0.28))
    C(cyl(0.075, 0.075, -0.24, 0.24, 10), "accent", xf=T(0, 0.835, 0.50) @ R("Y", PI / 2), smooth=50)
    return dict(engineX=1.36, engineY=0, engineZ=0, cockpitY=0.90, cockpitZ=5.1, cockpitScale=0.72, binderStyle="arch", binderY=0.06, binderZ=-1.45,
                cableEngineAnchor=[-0.36, 0.06, -0.40], cableCockpitAnchor=[0.36, -0.065, -0.90], nozzles=[[0, 0, -0.02, 0.27]])


# ---------------------------------------------------------------- 11. Kade, "lancer_scrap": two engines that never met


def lancer_scrap():
    lime, slate, primer, rust, red = srgb(0x84CC16), srgb(0x334155), srgb(0x8B8F94), srgb(0x7A3A18), srgb(0xB91C1C)

    def patch(n, x, y, z, pos, col):
        c = n.cells(pos, 2.7)
        for lo, hi, h in ((0.30, 0.46, slate), (0.46, 0.60, primer), (0.60, 0.70, rust), (0.70, 0.76, red)):
            col = n.mix(n.band(c, lo, hi, 0.001), col, h)
        return n.mix(n.mul(n.above(n.noise(pos, 5.0, 5.0), 0.62, 0.02), 0.8), col, rust)

    begin({
        "body": P(0x84CC16, 0.30, 0.52, 1.0, 0.6, patch),
        "accent": P(0x84CC16, 0.30, 0.48, 1.0, 0.5, seams=False),
        "slate": P(0x334155, 0.40, 0.52, 1.0, 0.5),
        "rust": P(0x8A4A22, 0.60, 0.70, 1.0, 0.4, seams=False),
        "drum": P(0xB91C1C, 0.35, 0.48, 1.0, 0.6, lambda n, x, y, z, pos, col: n.mix(n.band(z, -1.62, -1.48), col, WHITE), seams=False),
        "tape": P(0xC9CDD2, 0.30, 0.45, 0.0, 0.4, painted=False),
        "glass": P(0x3B4F1C, 0.90, 0.12, 0.0, 0.12, painted=False),
    })
    # Right engine: Vex's old barrel, dented and patched.
    E(lathe([(0.28, -2.74), (0.335, -2.78), (0.35, -2.66), (0.34, -2.30), (0.31, -1.70), (0.33, -1.10), (0.35, -0.75), (0.31, -0.36), (0.27, -0.22), (0.05, -0.22)], 12), "body", smooth=25)
    E(lathe([(0.004, -3.62), (0.05, -3.30), (0.15, -2.95), (0.20, -2.72), (0.19, -2.55), (0.30, -2.55)], 10), "rust", smooth=25, xf=R("X", 0.045))
    lamp(lathe([(0.215, -2.62), (0.275, -2.62), (0.275, -2.60), (0.215, -2.60), (0.215, -2.62)], 12))
    E(facet([(-2.42, [(0.30, 0.36), (0.42, 0.34), (0.42, -0.24), (0.30, -0.26)]), (-1.18, [(0.32, 0.42), (0.45, 0.40), (0.46, -0.30), (0.32, -0.32)])]), "accent", smooth=15, bevel=0.012, xf=R("Z", 0.10))
    E(facet([(-1.24, [(0.32, 0.30), (0.40, 0.30), (0.40, -0.36), (0.32, -0.36)]), (-0.52, [(0.33, 0.24), (0.41, 0.24), (0.41, -0.30), (0.33, -0.30)])]), "slate", smooth=15, bevel=0.012, xf=R("Z", -0.14))
    for x, y, z in ((0.44, 0.30, -2.30), (0.46, -0.16, -2.30), (0.46, 0.34, -1.30), (0.485, -0.20, -1.30)):
        E(cyl(0.030, 0.022, 0, 0.022, 6), "steel", xf=T(x, y, z) @ R("Y", PI / 2))
    for z in (-1.92, -0.92):
        E(lathe([(0.325, z - 0.06), (0.365, z - 0.05), (0.365, z + 0.05), (0.325, z + 0.06), (0.325, z - 0.06)], 12), "tape", smooth=25, xf=R("X", 0.03))
    E(plate([(-1.20, 0.28), (-0.22, 0.28), (0.02, 0.86), (-0.14, 0.80), (-0.22, 0.98), (-0.44, 0.76), (-0.56, 0.84), (-0.80, 0.52)], 0.030), "accent", xf=R("Z", 0.10), smooth=20)
    E(beam((0.04, 0.60, -0.42), (0.30, 0.20, -0.52), (0.030, 0.030)), "steel")
    E(tube([(-0.30, 0.10, -2.30), (-0.40, 0.18, -1.90), (-0.34, 0.05, -1.40), (-0.42, 0.12, -0.80), (-0.30, 0.10, -0.40)], 0.030, 12, 5), "drum")
    nozzle("engine", 0, 0, 0.0, 0.265, "burnt", 9)
    # Left engine: a bare turbine in a welded cage, fuel drum strapped to the outside.
    L(lathe([(0.02, -2.86), (0.12, -2.74), (0.17, -2.50), (0.17, -2.10), (0.23, -2.04), (0.23, -1.70), (0.17, -1.64), (0.17, -1.00), (0.24, -0.92), (0.26, -0.50), (0.20, -0.30), (0.05, -0.30)], 12), "steel", smooth=30)
    L(blades(6, 0.12, 0.36, 0.13, 0.9, 0.5, 0.2, z=-2.62, steps=1), "rust", smooth=30)
    for z in (-1.46, -1.30, -1.14):
        lamp(torus(0.205, 0.024, z, 12, 4), "engine_left")
    hexr = lambda r, z: [(r * math.cos(PI / 6 + k * PI / 3), r * math.sin(PI / 6 + k * PI / 3), z) for k in range(6)]
    for z in (-2.66, -1.62, -0.50):
        p = hexr(0.44, z)
        for k in range(6):
            L(beam(p[k], p[(k + 1) % 6], (0.055, 0.055)), "accent" if z < -2 else "rust")
    a, b, c = hexr(0.44, -2.66), hexr(0.44, -1.62), hexr(0.44, -0.50)
    for k in range(6):
        L(beam(a[k], c[k], (0.050, 0.050)), "slate" if k % 2 else "accent")
    for k in (1, 2, 4):
        L(beam(a[k], b[(k + 1) % 6], (0.032, 0.032)), "steel")
        L(beam(b[(k + 1) % 6], c[k], (0.032, 0.032)), "steel")
    L(shell(lambda t, u: 0.475, PI / 2 - 0.55, PI / 2 + 0.55, lambda u: -2.52, lambda u: -1.72 + 0.12 * u, 0.018, 4, 1), "body", smooth=20)
    M = T(0.60, -0.04, 0)
    L(lathe([(0.02, -2.08), (0.18, -2.06), (0.20, -2.00), (0.20, -1.12), (0.18, -1.06), (0.02, -1.04)], 14), "drum", xf=M, smooth=30)
    for z in (-1.86, -1.26):
        L(torus(0.205, 0.016, z, 14, 4), "steel", xf=M)
        L(beam((0.40, -0.04, z), (0.44, 0.20, z), (0.05, 0.05)), "steel")
    L(tube([(0.60, 0.16, -1.24), (0.56, 0.30, -1.08), (0.36, 0.24, -0.86), (0.20, 0.10, -0.80)], 0.026, 7, 5), "rubber")
    L(tube([(-0.02, 0.0, -0.36), (-0.02, 0.0, -0.10), (0.0, 0.02, 0.14), (0.02, 0.05, 0.30)], 0.185, 6, 10, lambda t: 1.0 + 0.12 * t), "burnt", smooth=40)
    lamp(lathe([(0.17, 0.0), (0.01, 0.03)], 10), "engine_left", T(0.02, 0.05, 0.285))
    kit((0.0, 0.34, -1.85), (0.46, 0.02, -1.50), (0.38, -0.02, -0.95), "drum", r=0.115, gap=0.14)
    # Cabin: beach-buggy tub, roll cage, one big lamp and a bent sign for a wing.
    C(facet([(-1.46, sym([(0.0, 0.02), (0.20, 0.0), (0.26, -0.12), (0.0, -0.18)])), (-0.95, sym([(0.0, 0.18), (0.34, 0.14), (0.44, -0.08), (0.0, -0.28)])), (-0.45, sym([(0.0, 0.24), (0.40, 0.22), (0.54, -0.06), (0.0, -0.32)])),
             (0.60, sym([(0.0, 0.22), (0.42, 0.20), (0.54, -0.06), (0.0, -0.30)])), (1.05, sym([(0.0, 0.12), (0.30, 0.10), (0.38, -0.06), (0.0, -0.20)]))]), "body", smooth=20, bevel=0.014)
    C(facet([(-0.62, sym([(0.0, 0.24), (0.26, 0.22), (0.28, 0.18)])), (-0.30, sym([(0.0, 0.50), (0.22, 0.48), (0.32, 0.20)])), (0.22, sym([(0.0, 0.54), (0.22, 0.52), (0.33, 0.20)])), (0.34, sym([(0.0, 0.46), (0.20, 0.44), (0.32, 0.20)]))]), "glass", smooth=15)
    for s in SIDES:
        C(tube([(s * 0.38, 0.16, -0.72), (s * 0.34, 0.58, -0.30), (s * 0.31, 0.72, 0.10), (s * 0.33, 0.66, 0.44), (s * 0.36, 0.14, 0.92)], 0.034, 12, 6), "accent")
        C(beam((s * 0.42, 0.08, 0.40), (s * 0.32, 0.70, 0.30), (0.05, 0.05)), "steel")
        C(beam((s * 0.30, 0.66, 0.40), (s * -0.32, 0.18, 0.90), (0.036, 0.036)), "steel")
        C(tube([(0, -0.10, -1.60), (s * 0.30, -0.08, -1.52), (s * 0.46, -0.06, -1.16)], 0.036, 5, 6), "steel")
        C(beam((s * 0.22, 0.12, 0.92), (s * 0.26, 0.60, 1.26), (0.04, 0.05)), "steel")
        lamp(box(0.09, 0.06, 0.02), "cockpit", T(s * 0.24, 0.0, 1.055))
    C(beam((-0.33, 0.70, 0.02), (0.33, 0.70, 0.02), (0.05, 0.05)), "accent")
    C(beam((-0.33, 0.64, 0.46), (0.33, 0.64, 0.46), (0.05, 0.05)), "accent")
    C(lathe([(0.01, -0.11), (0.11, -0.10), (0.13, -0.05), (0.09, 0.07), (0.01, 0.10)], 12), "steel", xf=T(0.17, 0.25, -1.06), smooth=40)
    lamp(cyl(0.095, 0.095, -0.118, -0.108, 12), "cockpit", T(0.17, 0.25, -1.06))
    C(box(1.34, 0.035, 0.40), "drum", xf=T(0, 0.66, 1.30) @ R("Z", 0.09) @ R("X", 0.18), bevel=0.008)
    C(box(0.03, 0.30, 0.44), "slate", xf=T(-0.67, 0.60, 1.30) @ R("Z", 0.09))
    C(box(0.03, 0.22, 0.36), "accent", xf=T(0.67, 0.74, 1.30) @ R("Z", 0.20))
    C(box(0.06, 0.30, 0.80), "slate", bevel=0.01, xf=T(0.53, 0.02, 0.10) @ R("Z", 0.24))
    C(cyl(0.12, 0.12, -0.20, 0.20, 12), "steel", xf=T(0, 0.20, 1.02) @ R("Y", PI / 2), smooth=40)
    lamp(torus(0.124, 0.012, 0, 12, 4), "cockpit", T(0, 0.20, 1.02) @ R("Y", PI / 2))
    C(tube([(-0.40, 0.10, 0.98), (-0.44, 0.60, 1.02), (-0.50, 1.20, 1.16)], 0.010, 6, 4), "steel")
    C(ball(0.030, 6, 4), "drum", xf=T(-0.50, 1.22, 1.165))
    return dict(engineX=1.30, engineY=0.02, engineZ=-0.2, cockpitY=0.84, cockpitZ=5.3, cockpitScale=0.76, binderStyle="jagged", binderY=0.02, binderZ=-1.60,
                cableEngineAnchor=[-0.24, 0.06, -0.45], cableCockpitAnchor=[0.33, -0.05, -0.90], nozzles=[[0, 0, 0, 0.255]], leftNozzles=[[0.02, 0.05, 0.28, 0.185]])


# ---------------------------------------------------------------- 12. Ossa, "hauler_dune": desert caravan


def hauler_dune():
    brown = srgb(0x78350F)

    def liv(n, x, y, z, pos, col):
        d = n.sub(y, n.mul(n.sin(n.add(n.mul(z, 3.4), n.mul(x, 2.0))), 0.10))
        col = n.mix(n.below(d, -0.12), col, brown)
        return n.mix(n.band(d, -0.10, -0.05), col, srgb(0xB4692C))

    def cloth(n, x, y, z, pos, col):
        t = n.tri(z, 0.30)
        col = n.mix(n.above(t, 0.62, 0.01), col, srgb(0x9C4A1A))
        return n.mix(n.band(t, 0.52, 0.57), col, srgb(0x2F6F73))

    begin({
        "body": P(0xD9B66F, 0.15, 0.66, 0.9, 0.85, liv),
        "accent": P(0x8A4A1E, 0.15, 0.62, 0.9, 0.7, seams=False),
        "cloth": P(0xE4CFA0, 0.0, 0.92, 0.0, 0.5, cloth, painted=False),
        "wood": P(0x6B4423, 0.0, 0.78, 0.4, 0.5, painted=False, brushed=True),
        "green": P(0x4D5B3A, 0.20, 0.60, 1.0, 0.7, seams=False),
        "rope": P(0xC2A36B, 0.0, 0.90, 0.0, 0.3, painted=False),
        "glass": P(0x4A3A22, 0.90, 0.12, 0.0, 0.18, painted=False),
    }, dust=0xD8B27A)
    # Octagonal sand-filter barrel under a long hood, riding on curled sled runners.
    E(lathe([(0.40, -2.46), (0.50, -2.44), (0.535, -2.20), (0.545, -1.50), (0.52, -0.90), (0.42, -0.42), (0.36, -0.30), (0.05, -0.30)], 8), "body", smooth=20, bevel=0.012, xf=R("Z", PI / 8))
    E(shell(lambda t, u: 0.640 - 0.07 * t, 0.10, PI - 0.10, lambda u: -3.10 + 0.34 * abs(u) ** 2, lambda u: -2.02, 0.030, 10, 3), "accent", smooth=40)
    lamp(cyl(0.40, 0.40, -2.480, -2.470, 8), xf=R("Z", PI / 8))
    for k in range(6):
        y = -0.33 + k * 0.132
        w = 2 * math.sqrt(max(0.01, 0.47 ** 2 - y * y))
        E(box(w, 0.018, 0.13), "wood", xf=T(0, y, -2.54) @ R("X", 0.55))
    for s in SIDES:  # sled runners
        E(tube([(s * 0.30, -0.36, -3.24), (s * 0.32, -0.62, -3.14), (s * 0.34, -0.78, -2.76), (s * 0.34, -0.80, -1.60), (s * 0.34, -0.80, -0.40)], 0.046, 14, 6), "wood", smooth=60)
        for z in (-2.40, -1.40, -0.70):
            E(beam((s * 0.34, -0.79, z), (s * 0.28, -0.42, z), (0.05, 0.07)), "dark")
    for k, paint in enumerate(("green", "accent", "green")):  # jerrycans
        M = T(0.64, -0.02, -2.02 + k * 0.44)
        E(box(0.19, 0.46, 0.34), paint, bevel=0.028, xf=M)
        E(box(0.10, 0.05, 0.16), "dark", xf=M @ T(0, 0.255, 0))
    E(beam((0.745, 0.10, -2.24), (0.745, 0.10, -0.92), (0.020, 0.055)), "rope")
    E(beam((0.745, -0.14, -2.24), (0.745, -0.14, -0.92), (0.020, 0.055)), "rope")
    E(lathe([(0.525, -1.98), (0.585, -1.92), (0.590, -1.30), (0.570, -0.98), (0.525, -0.94), (0.525, -1.98)], 14), "cloth", smooth=50)
    for z in (-1.80, -1.12):
        E(band(0.612, z, 0.022, 0.02, 14), "rope")
    nozzle("engine", 0, 0, -0.06, 0.33, "burnt", 8)
    for k in range(3):
        E(box(0.60, 0.016, 0.16), "dark", xf=T(0, -0.16 + k * 0.16, -0.10))
    kit((0.0, 0.60, -1.45), (0.74, 0.0, -1.55), (0.55, -0.02, -0.80), "green", r=0.115, gap=0.15)
    # Cabin: a wooden skiff under a shade sail, saddlebags, bedroll, lantern and pennant.
    C(loft([(-1.82, 0.02, 0.24, 0.10, 0.17, 2, 2), (-1.45, 0.19, 0.18, -0.10, 0.12, 2, 1.8), (-0.80, 0.42, 0.15, -0.26, 0.10, 2.6, 1.9), (0.10, 0.52, 0.15, -0.31, 0.10, 3, 2), (0.90, 0.46, 0.16, -0.26, 0.10, 3, 2), (1.36, 0.32, 0.19, -0.13, 0.12, 3, 2)], 12, 18), "body", smooth=50)
    for s in SIDES:
        C(tube([(s * 0.03, 0.22, -1.80), (s * 0.20, 0.155, -1.45), (s * 0.43, 0.125, -0.80), (s * 0.535, 0.125, 0.10), (s * 0.475, 0.135, 0.90), (s * 0.33, 0.16, 1.36)], 0.034, 10, 5), "wood", smooth=60)
        C(box(0.22, 0.36, 0.60), "cloth", bevel=0.045, segs=1, xf=T(s * 0.62, -0.06, 0.36), smooth=60)
        C(box(0.24, 0.10, 0.62), "accent", bevel=0.02, xf=T(s * 0.62, 0.11, 0.36))
        for z in (0.20, 0.52):
            C(box(0.25, 0.32, 0.035), "wood", xf=T(s * 0.62, 0.0, z))
        for z, h in ((-0.42, 0.66), (0.34, 0.76), (1.02, 0.62)):
            C(beam((s * 0.46, 0.12, z), (s * 0.43, h, z), (0.032, 0.032)), "wood")
        C(beam((s * 0.34, 0.0, -0.98), (s * 0.52, -0.02, -1.14), (0.08, 0.07), (0.05, 0.05)), "dark")
        lamp(box(0.10, 0.05, 0.02), "cockpit", T(s * 0.18, 0.05, 1.37))
    sail = []
    for z, h in ((-0.78, 0.55), (-0.42, 0.66), (-0.04, 0.69), (0.34, 0.76), (0.68, 0.66), (1.02, 0.62), (1.24, 0.50)):
        w = 0.50 if z > -0.7 else 0.40
        up = [(w * u, h + 0.10 * (1 - u * u), z) for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)]
        sail.append(up + [(px, py - 0.018, pz) for px, py, pz in reversed(up)])
    C(grid(sail, cu=True), "cloth", smooth=60)
    C(loft([(-0.86, 0.16, 0.24, 0.10, 0.16, 2.4, 2), (-0.60, 0.29, 0.44, 0.10, 0.18, 2.6, 2), (0.00, 0.34, 0.52, 0.10, 0.20, 2.8, 2), (0.42, 0.30, 0.48, 0.10, 0.20, 2.6, 2)], 8, 14), "glass", smooth=55)
    C(cyl(0.125, 0.125, -0.38, 0.38, 12), "green", xf=T(0, 0.29, 1.12) @ R("Y", PI / 2), smooth=50)
    for x in (-0.22, 0.22):
        C(band(0.142, x, 0.020, 0.018, 12), "rope", xf=T(0, 0.29, 1.12) @ R("Y", PI / 2))
    C(tube([(-0.36, 0.16, 1.22), (-0.38, 0.80, 1.30), (-0.42, 1.50, 1.52)], 0.012, 8, 4), "dark")
    C(grid([[(-0.415, 1.48, 1.52), (-0.405, 1.26, 1.44)], [(-0.40, 1.44, 1.78), (-0.39, 1.29, 1.72)], [(-0.44, 1.38, 2.04), (-0.44, 1.36, 2.03)], [(-0.41, 1.44, 1.78), (-0.40, 1.29, 1.72)], [(-0.425, 1.48, 1.52), (-0.415, 1.26, 1.44)]], cap=False), "accent", smooth=60)
    C(tube([(0, 0.18, -1.70), (0, 0.40, -1.82), (0, 0.44, -1.98)], 0.022, 6, 5), "wood")
    C(cyl(0.05, 0.05, -0.02, 0.02, 8), "dark", xf=T(0, 0.40, -1.98) @ R("X", PI / 2))
    lamp(ball(0.055, 8, 5), "cockpit", T(0, 0.33, -1.98))
    return dict(engineX=1.46, engineY=0.04, engineZ=0, cockpitY=0.92, cockpitZ=5.2, cockpitScale=0.76, binderStyle="arch", binderY=0.10, binderZ=-1.55,
                cableEngineAnchor=[-0.36, 0.02, -0.45], cableCockpitAnchor=[0.395, -0.015, -0.86], nozzles=[[0, 0, -0.06, 0.31]])


# ---------------------------------------------------------------- bake and export

PODS = dict(dart=dart, hauler=hauler, lancer=lancer, coldframe=coldframe, classic=classic, warden=warden,
            manta=manta, spectre=spectre, crownline=crownline, coldframe_tour=coldframe_tour, lancer_scrap=lancer_scrap, hauler_dune=hauler_dune)
LOD_TRIS = {"engine": (720, 240), "engine_left": (720, 240), "cockpit": (820, 300)}


def add_lods(nodes):
    """Decimated hull-only copies for mid and far distance and for shadows; they reuse the atlas."""
    for name, targets in LOD_TRIS.items():
        if name not in nodes:
            continue
        for level, target in enumerate(targets, 1):
            me = nodes[name].data.copy()
            bm = bmesh.new()
            bm.from_mesh(me)
            lamps = [f for f in bm.faces if me.materials[f.material_index].name.startswith("glow")]
            bmesh.ops.delete(bm, geom=lamps, context="FACES")
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new(f"{name}_lod{level}", me)
            bpy.context.scene.collection.objects.link(ob)
            mod = ob.modifiers.new("lod", "DECIMATE")
            mod.ratio = min(1.0, target / len(me.polygons))
            mod.use_collapse_triangulate = True
            ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            ob.data.name = ob.name
            ob.modifiers.clear()
            nodes[ob.name] = ob
    print("LODS", {k: len(o.data.polygons) for k, o in nodes.items() if "_lod" in k}, flush=True)


for pod in [p for p in args.only.split(",") if p] or list(PODS):
    print("POD", pod, flush=True)
    spec = PODS[pod]()
    nodes = finish_nodes()
    unwrap(nodes, args.size, lambda name: 0.7 if name.startswith("mod_") else 1.0)
    # Colour carries the detail; the data maps can be half the size.
    images = bake(nodes, dict(color=args.size, orm=args.size // 2, normal=args.size // 2), args.samples, pod)
    assign_roles(nodes, {"hull": pbr("hull", images=images), "glow": pbr("glow", WHITE, 0, 0.5)})
    add_lods(nodes)
    nodes["cockpit"]["spec"] = json.dumps(spec)
    export_glb(nodes, os.path.join(args.out, pod + ".glb"), quality=82, extras=True)
print("ALL_DONE", flush=True)
