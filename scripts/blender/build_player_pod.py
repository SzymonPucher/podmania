"""Builds the player pod ("Diamondback") and exports a game-ready GLB.

Run headless (Blender 5.3+):
  blender --background --factory-startup --python-exit-code 7 \
    --python scripts/blender/build_player_pod.py -- --out src/assets/models/player_pod.glb \
    [--size 2048] [--samples 16] [--render DIR] [--no-bake]

All shapes are written in GAME space (X right, Y up, -Z forward, metres), in the local
frame of the matching THREE.Group in src/pod/PodMeshBuilder.ts. Side parts are modelled
for the RIGHT side only; the game mirrors them for the left.

Node names and material ("role") names are the contract with src/pod/PlayerPodModel.ts.
"""
import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--size", type=int, default=2048)
ap.add_argument("--samples", type=int, default=16)
ap.add_argument("--render", default="")
ap.add_argument("--no-bake", action="store_true")
args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
PI = math.pi
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

# ---------------------------------------------------------------- materials

PAINTS = {  # sRGB hex, metalness, roughness, edge wear, dust, livery
    "slate": (0x3F5068, 0.45, 0.46, 1.0, 0.55, ""),
    "scale": (0x36465C, 0.45, 0.42, 1.0, 0.45, "engine_diamonds"),
    "hull": (0xD8CFBF, 0.25, 0.50, 0.8, 0.7, "cockpit"),
    "spine": (0x36465C, 0.45, 0.42, 1.0, 0.45, "cockpit_diamonds"),
    "fin": (0xD8CFBF, 0.25, 0.48, 0.9, 0.5, "fin"),
    "fang": (0x3F5068, 0.45, 0.44, 1.0, 0.45, "fang"),
    "orange": (0xF0560A, 0.20, 0.40, 1.0, 0.45, ""),
    "cobalt": (0x1F4FA0, 0.40, 0.36, 1.0, 0.4, ""),
    "bone": (0xE6DCC6, 0.05, 0.50, 0.5, 0.5, ""),
    "titanium": (0xAEB7C2, 0.95, 0.34, 0.3, 0.35, ""),
    "burnt": (0x9A9AA6, 0.95, 0.30, 0.2, 0.0, "burnt"),
    "copper": (0xC8743A, 0.95, 0.28, 0.2, 0.15, ""),
    "gunmetal": (0x2A3039, 0.85, 0.42, 0.35, 0.35, ""),
    "rubber": (0x14161A, 0.0, 0.75, 0.0, 0.4, ""),
}
# Face roles that need their own runtime material. Everything else is "hull" (baked atlas).
ROLES = ["hull", "nozzle", "louver", "afterburner", "plasma", "glass", "glow", "repulsor"]


def srgb(h):
    out = []
    for s in (16, 8, 0):
        c = ((h >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class N:
    """Tiny expression helper over shader math nodes."""

    def __init__(self, tree):
        self.t = tree

    def node(self, kind, **props):
        n = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def m(self, op, a, b=0.0, c=0.0):
        n = self.node("ShaderNodeMath", operation=op)
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        self.put(n.inputs[2], c)
        return n.outputs[0]

    def step(self, v, lo, hi):
        n = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        self.put(n.inputs["Value"], v)
        self.put(n.inputs["From Min"], lo)
        self.put(n.inputs["From Max"], hi)
        return n.outputs[0]

    def band(self, v, lo, hi, soft=0.002):
        return self.m("MULTIPLY", self.step(v, lo - soft, lo + soft),
                      self.m("SUBTRACT", 1.0, self.step(v, hi - soft, hi + soft)))

    def mix(self, f, a, b):
        n = self.node("ShaderNodeMix", data_type="RGBA")
        cols = [s for s in n.inputs if s.type == "RGBA"]
        self.put(n.inputs[0], f)
        self.put(cols[0], a)
        self.put(cols[1], b)
        return next(s for s in n.outputs if s.type == "RGBA")

    def lerp(self, f, a, b):
        return self.m("ADD", self.m("MULTIPLY", self.m("SUBTRACT", 1.0, f), a), self.m("MULTIPLY", f, b))

    def noise(self, vec, scale, detail=3.0):
        n = self.node("ShaderNodeTexNoise")
        self.put(n.inputs["Vector"], vec)
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        return n.outputs[0]


def diamonds(n, across, along, half_w, pitch):
    """0 at a diamond's edge, growing towards its centre."""
    f = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", n.m("DIVIDE", along, pitch)), 0.5))
    return n.m("SUBTRACT", 1.0, n.m("ADD", n.m("DIVIDE", n.m("ABSOLUTE", across), half_w), n.m("MULTIPLY", f, 2.0)))


PASS_SOCKETS = {}


def make_paint(name):
    hexcol, metal, rough, wear, dust, livery = PAINTS[name]
    mat = bpy.data.materials.new("paint_" + name)
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    n = N(t)
    pos = n.node("ShaderNodeTexCoord").outputs["Object"]
    sep = n.node("ShaderNodeSeparateXYZ")
    n.put(sep.inputs[0], pos)
    x, y = sep.outputs[0], sep.outputs[2]
    z = n.m("MULTIPLY", sep.outputs[1], -1.0)
    ax = n.m("ABSOLUTE", x)
    col = srgb(hexcol)
    orange, bone, cobalt, dark = srgb(0xF0560A), srgb(0xE6DCC6), srgb(0x1F4FA0), srgb(0x1B222C)
    painted = name not in ("titanium", "burnt", "copper", "gunmetal", "rubber")

    if livery in ("engine_diamonds", "cockpit_diamonds"):
        d = diamonds(n, x, z, *((0.25, 0.46) if livery[0] == "e" else (0.17, 0.30)))
        col = n.mix(n.step(d, -0.02, 0.0), col, bone)
        col = n.mix(n.step(d, 0.14, 0.16), col, orange)
        col = n.mix(n.step(d, 0.60, 0.62), col, dark)
    elif livery == "cockpit":
        # Slate jaw, orange blade down the nose, twin cobalt pinstripes sweeping to the canopy.
        col = n.mix(n.m("SUBTRACT", 1.0, n.step(y, 0.018, 0.024)), col, srgb(0x3F5068))
        col = n.mix(n.band(y, 0.020, 0.048), col, orange)
        front = n.m("SUBTRACT", 1.0, n.step(z, -0.52, -0.515))
        blade = n.m("ADD", 0.012, n.m("MULTIPLY", n.m("ADD", z, 1.62), 0.115))
        upper = n.step(y, 0.05, 0.055)
        fr = n.m("MULTIPLY", front, upper)
        d = n.m("SUBTRACT", ax, blade)
        col = n.mix(n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.step(d, -0.002, 0.002)), fr), col, orange)
        col = n.mix(n.m("MULTIPLY", n.band(d, 0.018, 0.050), fr), col, cobalt)
        rear = n.m("MULTIPLY", n.step(z, 0.60, 0.605), upper)
        chev = n.m("ADD", z, n.m("MULTIPLY", ax, 0.9))
        col = n.mix(n.m("MULTIPLY", rear, n.band(chev, 1.02, 1.09)), col, orange)
        col = n.mix(n.m("MULTIPLY", rear, n.band(chev, 1.12, 1.15)), col, cobalt)
    elif livery == "fin":
        col = n.mix(n.band(y, 0.545, 0.575), col, cobalt)
        col = n.mix(n.step(y, 0.598, 0.602), col, orange)
        col = n.mix(n.m("SUBTRACT", 1.0, n.step(y, 0.30, 0.304)), col, srgb(0x3F5068))
    elif livery == "fang":
        k = n.m("ADD", z, n.m("MULTIPLY", ax, 0.0))
        col = n.mix(n.m("SUBTRACT", 1.0, n.step(k, -1.18, -1.176)), col, orange)
        col = n.mix(n.band(k, -1.17, -1.13), col, bone)
        col = n.mix(n.m("SUBTRACT", 1.0, n.step(k, -1.64, -1.636)), col, bone)
    elif livery == "burnt":
        ramp = n.node("ShaderNodeValToRGB")
        cr = ramp.color_ramp
        stops = [(0.0, 0xA9AEB8), (0.30, 0xC79A4E), (0.45, 0xA8543C), (0.58, 0x6A3E86), (0.74, 0x2C5FA6), (0.88, 0x3A3F4A), (1.0, 0x191A1E)]
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, h) in zip(cr.elements, stops):
            e.position, e.color = p, srgb(h)
        w = n.m("MULTIPLY", n.m("SUBTRACT", n.noise(pos, 7.0), 0.5), 0.16)
        n.put(ramp.inputs[0], n.m("ADD", n.step(z, -0.46, 0.44), w))
        col = ramp.outputs[0]

    big, fine = n.noise(pos, 3.2), n.noise(pos, 38.0, 5.0)
    geo = n.node("ShaderNodeNewGeometry")

    # Panel seams on painted shells, staggered per ring so they read as separate plates.
    height = n.m("MULTIPLY", fine, 0.05)
    if painted and name not in ("fang", "scale", "bone", "spine"):
        ring = n.m("DIVIDE", z, 0.37)
        fz = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", ring), 0.5))
        seam = n.step(fz, 0.489, 0.494)
        lon = n.m("ADD", n.m("MULTIPLY", n.m("ARCTAN2", x, n.m("SUBTRACT", y, 0.02)), 1.6), n.m("MULTIPLY", n.m("FLOOR", n.m("ADD", ring, 0.0)), 0.37))
        fl = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", lon), 0.5))
        seam = n.m("MAXIMUM", seam, n.m("MULTIPLY", n.step(fl, 0.488, 0.493), 0.8))
        col = n.mix(n.m("MULTIPLY", seam, 0.72), col, srgb(0x12151A))
        height = n.m("SUBTRACT", height, seam)
    if name in ("titanium", "gunmetal", "burnt"):
        mp = n.node("ShaderNodeMapping")
        n.put(mp.inputs[0], pos)
        mp.inputs["Scale"].default_value = (60, 2.5, 60)
        height = n.m("ADD", height, n.m("MULTIPLY", n.noise(mp.outputs[0], 1.0, 2.0), 0.10))

    # Slight tonal variation keeps big panels from looking like plastic.
    hsv = n.node("ShaderNodeHueSaturation")
    n.put(hsv.inputs["Color"], col)
    n.put(hsv.inputs["Value"], n.lerp(big, 0.82, 1.16))
    col = hsv.outputs[0]

    # Chipped edges: compare the rounded-corner normal with the true one.
    bev = n.node("ShaderNodeBevel", samples=6)
    bev.inputs["Radius"].default_value = 0.014
    dot = n.node("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    n.put(dot.inputs[0], bev.outputs[0])
    n.put(dot.inputs[1], geo.outputs["Normal"])
    edge = n.m("SUBTRACT", 1.0, dot.outputs["Value"])
    chips = n.m("MULTIPLY", n.step(n.m("ADD", edge, n.m("MULTIPLY", n.m("SUBTRACT", fine, 0.5), 0.14)), 0.035, 0.075), wear)
    if painted:
        col = n.mix(chips, col, srgb(0xA9B0BA))
        metal_v = n.lerp(chips, metal, 0.95)
        rough_v = n.lerp(chips, rough, 0.32)
    else:
        col = n.mix(n.m("MULTIPLY", chips, 0.5), col, srgb(0xD5DAE0))
        metal_v, rough_v = metal, n.lerp(chips, rough, 0.25)

    # Crevice grime and wind-blown canyon dust.
    ao = n.node("ShaderNodeAmbientOcclusion", samples=8)
    ao.inputs["Distance"].default_value = 0.16
    occ = ao.outputs["AO"]
    grime = n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.step(occ, 0.15, 0.85)), 0.70)
    col = n.mix(grime, col, srgb(0x2A211A))
    settle = n.m("MULTIPLY", n.step(n.m("ADD", n.m("MULTIPLY", big, 0.7), n.m("MULTIPLY", fine, 0.3)), 0.50, 0.68), dust * 0.62)
    col = n.mix(settle, col, srgb(0xB98F5E))
    metal_v = n.m("MULTIPLY", metal_v, n.m("SUBTRACT", 1.0, n.m("MULTIPLY", settle, 0.8)))
    rough_v = n.lerp(n.m("MAXIMUM", settle, n.m("MULTIPLY", grime, 0.7)), n.m("ADD", rough_v, n.m("MULTIPLY", n.m("SUBTRACT", fine, 0.5), 0.12)), 0.88)

    orm = n.node("ShaderNodeCombineColor")
    n.put(orm.inputs[0], n.step(occ, 0.0, 0.92))
    n.put(orm.inputs[1], rough_v)
    n.put(orm.inputs[2], metal_v)

    bump = n.node("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.55
    bump.inputs["Distance"].default_value = 0.006
    n.put(bump.inputs["Height"], height)
    diff = n.node("ShaderNodeBsdfDiffuse")
    n.put(diff.inputs["Normal"], bump.outputs[0])
    emit = n.node("ShaderNodeEmission")
    out = n.node("ShaderNodeOutputMaterial")
    tex = n.node("ShaderNodeTexImage")
    t.nodes.active = tex
    PASS_SOCKETS[mat.name] = dict(color=col, orm=orm.outputs[0], emit=emit, diff=diff, out=out, tex=tex)
    return mat


paint_mats = {k: make_paint(k) for k in PAINTS}

# ---------------------------------------------------------------- geometry kit

PARTS = {}  # node -> list of (Mesh object)


def add(node, bm, paint, role="hull", bevel=0.0, segs=1, smooth=38, xf=None):
    if xf is not None:
        bm.transform(xf)
        if xf.determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.transform(TO_BLENDER)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(node)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(node + "_piece", me)
    scene.collection.objects.link(ob)
    me.materials.append(paint_mats[paint])
    if bevel > 0:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, segs, "ANGLE", math.radians(32)
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data = me = me2
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    attr = me.attributes.new("role", "INT", "FACE")
    attr.data.foreach_set("value", [ROLES.index(role)] * len(me.polygons))
    PARTS.setdefault(node, []).append(ob)
    return ob


def T(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def R(axis, a):
    return Matrix.Rotation(a, 4, axis)


def box(w, h, d):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bm.transform(Matrix.Diagonal((w, h, d, 1)))
    return bm


def grid(rows, cu=False, cap=True):
    """Skin rows of points; cu closes each row into a loop."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rows]
    c = len(rows[0])
    for i in range(len(rows) - 1):
        for j in range(c if cu else c - 1):
            k = (j + 1) % c
            bm.faces.new((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]))
    if cu and cap:
        bm.faces.new(vs[0])
        bm.faces.new(vs[-1])
    return bm


def lathe(pts, segs=32):
    """Revolve (radius, z) points around the Z axis. Repeat the first point to close a ring."""
    closed = pts[0] == pts[-1]
    return grid([[(r * math.cos(2 * PI * i / segs), r * math.sin(2 * PI * i / segs), z) for i in range(segs)]
                 for r, z in pts], cu=True, cap=not closed)


def torus(R0, r, z=0, a=28, b=8):
    return lathe([(R0 + r * math.cos(2 * PI * (i % b) / b), z + r * math.sin(2 * PI * (i % b) / b)) for i in range(b + 1)], a)


def cyl(r0, r1, z0, z1, segs=14):
    return lathe([(r0, z0), (r1, z1)], segs)


def catmull(pts, n):
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    spans = len(P) - 3
    for i in range(n + 1):
        u = i / n * spans
        k = min(int(u), spans - 1)
        t = u - k
        a, b, c, d = P[k:k + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def tube(pts, r, n=16, sides=7, taper=None):
    ps = catmull(pts, n)
    rows, nrm = [], None
    for i, p in enumerate(ps):
        tan = (ps[min(i + 1, n)] - ps[max(i - 1, 0)]).normalized()
        if nrm is None:
            nrm = tan.orthogonal().normalized()
        nrm = (nrm - tan * nrm.dot(tan)).normalized()
        bi = tan.cross(nrm)
        rr = r * (taper(i / n) if taper else 1)
        rows.append([p + (nrm * math.cos(2 * PI * j / sides) + bi * math.sin(2 * PI * j / sides)) * rr for j in range(sides)])
    return grid(rows, cu=True)


def shell(rf, a0, a1, z0f, z1f, th, na=12, nz=4):
    """Curved armour plate. rf(t, u) is the outer radius; z0f/z1f shape the front/rear edge."""
    outer, inner = [], []
    for i in range(nz + 1):
        t = i / nz
        ro, ri = [], []
        for j in range(na + 1):
            u = j / na * 2 - 1
            a = a0 + (a1 - a0) * j / na
            z = z0f(u) * (1 - t) + z1f(u) * t
            r = rf(t, u)
            ro.append((r * math.cos(a), r * math.sin(a), z))
            ri.append(((r - th) * math.cos(a), (r - th) * math.sin(a), z))
        outer.append(ro)
        inner.append(ri)
    return grid([o + i[::-1] for o, i in zip(outer, inner)], cu=True)


def plate(pts, th):
    """Extrude a YZ outline (z, y) symmetrically along X."""
    return grid([[(s * th / 2, y, z) for z, y in pts] for s in (-1, 1)], cu=True)


def loft(keys, rings, around, ends=True):
    """Smooth hull. keys: (z, half width, top, bottom, waist y, top power, bottom power)."""
    ks = sorted(keys)
    zs = [ks[0][0] + (ks[-1][0] - ks[0][0]) * (i / rings) for i in range(rings + 1)]

    def at(z):
        for k in range(len(ks) - 1):
            if z <= ks[k + 1][0] + 1e-9:
                break
        a, b, c, d = ks[max(k - 1, 0)], ks[k], ks[k + 1], ks[min(k + 2, len(ks) - 1)]
        h = c[0] - b[0]
        t = (z - b[0]) / h
        res = []
        for i in range(1, 7):
            m0 = (c[i] - a[i]) / (c[0] - a[0]) * h
            m1 = (d[i] - b[i]) / (d[0] - b[0]) * h
            res.append((2 * t**3 - 3 * t * t + 1) * b[i] + (t**3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t**3) * c[i] + (t**3 - t * t) * m1)
        return res

    rows = []
    for z in zs:
        w, top, bot, mid, pt, pb = at(z)
        row = []
        for j in range(around):
            a = 2 * PI * j / around
            c, s = math.cos(a), math.sin(a)
            p = 2 / (pt if s >= 0 else pb)
            xx = math.copysign(abs(c) ** p, c) * w
            yy = abs(s) ** p
            row.append((xx, mid + yy * ((top - mid) if s >= 0 else (bot - mid)), z))
        rows.append(row)
    return grid(rows, cu=True, cap=ends)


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
add(C, loft(HULL, 28, 40), "hull", smooth=55)
add(C, loft([(z, w * 0.80 + 0.004, 0.0, b - 0.055, -0.02, 2.0, 2.6) for z, w, t, b, m, p, q in HULL[1:]], 20, 28), "gunmetal", smooth=50)
# Jaw chine and brow ridges give the head its scowl.
for s in (-1, 1):
    add(C, tube([(s * 0.045, 0.036, -1.62), (s * 0.222, 0.034, -1.20), (s * 0.306, 0.034, -0.86), (s * 0.432, 0.034, -0.45), (s * 0.512, 0.034, 0.05), (s * 0.492, 0.034, 0.50), (s * 0.372, 0.034, 0.95), (s * 0.275, 0.036, 1.26)], 0.020, 34, 6, lambda t: 0.55 + 0.6 * math.sin(PI * t)), "gunmetal")
    add(C, tube([(s * 0.085, 0.125, -1.46), (s * 0.175, 0.172, -1.17), (s * 0.255, 0.215, -0.85), (s * 0.325, 0.262, -0.46), (s * 0.352, 0.268, -0.02)], 0.032, 20, 7, lambda t: 0.45 + 0.75 * math.sin(PI * min(1, 0.12 + t * 0.95))), "slate")
    # Eyes: slit lamps tucked under the brow.
    add(C, tube([(s * 0.150, 0.128, -1.345), (s * 0.196, 0.140, -1.215), (s * 0.235, 0.156, -1.075), (s * 0.262, 0.178, -0.950)], 0.027, 12, 7, lambda t: 0.18 + 0.95 * math.sin(PI * t)), "bone", role="glow")
    # Fang pitot probes.
    add(C, tube([(s * 0.095, -0.010, -1.42), (s * 0.100, -0.050, -1.55), (s * 0.088, -0.095, -1.68), (s * 0.072, -0.150, -1.76)], 0.024, 12, 7, lambda t: 1.05 - 0.92 * t), "bone")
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


sill = [(0.0, 0.262, -0.735)] + [(w + 0.010, 0.258, z) for z, w in ((-0.62, 0.118), (-0.46, 0.205), (-0.22, 0.274), (0.08, 0.300), (0.38, 0.262), (0.64, 0.190))]
for s in (-1, 1):
    add(C, tube([(s * x, y, z) for x, y, z in sill], 0.030, 26, 7), "gunmetal")
for zc, rr in ((-0.24, 0.018), (0.30, 0.022)):
    w, top, _, mid = can_at(zc)
    arc = [(math.cos(a) * (w + 0.006), mid + math.sin(a) * (top - mid + 0.010), zc + 0.05 * math.sin(a)) for a in [PI * i / 10 for i in range(11)]]
    add(C, tube(arc, rr, 28, 6), "gunmetal")

# Scaled spine: the diamondback continues from canopy to tail.
SP = [(0.50, 0.185, 0.560, 0.16, 0.24, 2.2, 2.0), (0.74, 0.175, 0.500, 0.14, 0.22, 2.2, 2.0), (1.02, 0.150, 0.385, 0.10, 0.19, 2.2, 2.0), (1.32, 0.120, 0.235, 0.06, 0.14, 2.2, 2.0)]
add(C, loft(SP, 14, 24), "spine", smooth=60)
for k in range(5):
    z = 0.60 + k * 0.145
    f = (z - 0.5) / 0.82
    w, top, mid = 0.192 - 0.066 * f, 0.545 - 0.30 * f ** 1.15, 0.24 - 0.10 * f
    rows = []
    for i, (dz, g) in enumerate(((0.0, 0.000), (0.10, 0.012), (0.175, 0.026))):
        o, q = [], []
        for j in range(13):
            a = PI * (0.10 + 0.80 * j / 12)
            u = abs(j / 6 - 1)
            zz = z + dz + (0.055 * (1 - u) if i == 2 else 0.03 * (1 - u) * i)
            drop = (zz - z) * 0.40
            for lst, th in ((o, g), (q, g - 0.016)):
                lst.append((math.cos(a) * (w + th), mid + math.sin(a) * (top - mid + th) - drop, zz))
        rows.append(o + q[::-1])
    add(C, grid(rows, cu=True), "spine")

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

# ---------------------------------------------------------------- join pieces per node

nodes = {}
for name, obs in PARTS.items():
    places = [ob.get("place") for ob in obs]
    if any(places):  # livery uses local coordinates, so bake paint before placing
        for ob in obs:
            m = ob["place"]
            nodes[f"{name}_{len(nodes)}"] = ob
        continue
    with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs):
        bpy.ops.object.join()
    nodes[name] = obs[0]
for name, ob in nodes.items():
    ob.name = ob.data.name = name
    mod = ob.modifiers.new("tri", "TRIANGULATE")
    mod.keep_custom_normals = True
    ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
tris = {k: len(o.data.polygons) for k, o in nodes.items()}
print("TRIS", tris, "file total", sum(tris.values()), flush=True)

# ---------------------------------------------------------------- unwrap one shared atlas

bpy.ops.object.select_all(action="DESELECT")
for ob in nodes.values():
    ob.data.uv_layers.new(name="UVMap")
    ob.select_set(True)
bpy.context.view_layer.objects.active = next(iter(nodes.values()))
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0, area_weight=0.2, scale_to_bounds=False)
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
for name, ob in nodes.items():
    # The cockpit fills the chase camera, so it gets denser texels than the engines.
    k = 2.0 if name.startswith(("cockpit", "rattle", "cheek")) else 1.0
    if k != 1.0:
        uv = ob.data.uv_layers.active.data
        buf = [0.0] * (len(uv) * 2)
        uv.foreach_get("uv", buf)
        uv.foreach_set("uv", [c * k for c in buf])
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=2.0 / args.size, shape_method="AABB")
bpy.ops.object.mode_set(mode="OBJECT")
print("UV_DONE", flush=True)

# ---------------------------------------------------------------- bake

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = args.samples
scene.cycles.use_denoising = False
scene.render.bake.margin = 6
images = {}
if not args.no_bake:
    # Spread nodes out so neighbours in the shared origin don't occlude each other.
    for i, ob in enumerate(nodes.values()):
        ob.location = (i * 20.0, 0, 0)
    for pname, kind, data in (("color", "EMIT", False), ("orm", "EMIT", True), ("normal", "NORMAL", True)):
        img = bpy.data.images.new("pod_" + pname, args.size, args.size, alpha=False)
        img.colorspace_settings.name = "Non-Color" if data else "sRGB"
        images[pname] = img
        for mat in paint_mats.values():
            p = PASS_SOCKETS[mat.name]
            t = mat.node_tree
            p["tex"].image = img
            t.nodes.active = p["tex"]
            if kind == "EMIT":
                t.links.new(p[pname], p["emit"].inputs[0])
                t.links.new(p["emit"].outputs[0], p["out"].inputs[0])
            else:
                t.links.new(p["diff"].outputs[0], p["out"].inputs[0])
        scene.cycles.samples = args.samples if kind == "EMIT" else max(4, args.samples // 3)
        for i, ob in enumerate(nodes.values()):
            bpy.ops.object.select_all(action="DESELECT")
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type=kind, use_clear=(i == 0))
        img.pack()
        print("BAKED", pname, flush=True)
    for ob in nodes.values():
        ob.location = (0, 0, 0)

# ---------------------------------------------------------------- runtime materials

def pbr(name, color=(1, 1, 1, 1), metal=0.5, rough=0.4, emit=None, atlas=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = next(q for q in t.nodes if q.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = color
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = emit
        b.inputs["Emission Strength"].default_value = 1.5
    if atlas and images:
        def tex(k):
            q = t.nodes.new("ShaderNodeTexImage")
            q.image = images[k]
            return q.outputs[0]
        t.links.new(tex("color"), b.inputs["Base Color"])
        s = t.nodes.new("ShaderNodeSeparateColor")
        t.links.new(tex("orm"), s.inputs[0])
        t.links.new(s.outputs[1], b.inputs["Roughness"])
        t.links.new(s.outputs[2], b.inputs["Metallic"])
        nm = t.nodes.new("ShaderNodeNormalMap")
        t.links.new(tex("normal"), nm.inputs["Color"])
        t.links.new(nm.outputs[0], b.inputs["Normal"])
    return m


role_mats = {
    "hull": pbr("hull", atlas=True),
    "nozzle": pbr("nozzle", atlas=True),
    "louver": pbr("louver", srgb(0x15181D), 0.6, 0.5),
    "afterburner": pbr("afterburner", srgb(0xFFBA52), 0.2, 0.2, srgb(0xFF7722)),
    "plasma": pbr("plasma", srgb(0xE040FB), 0, 0.3, srgb(0xE040FB)),
    "glass": pbr("glass", srgb(0xA8641E), 0.95, 0.06),
    "glow": pbr("glow", srgb(0x38BDF8), 0, 0.3, srgb(0x0EA5E9)),
    "repulsor": pbr("repulsor", srgb(0x67E8F9), 0, 0.2, srgb(0x38BDF8)),
}
for ob in nodes.values():
    me = ob.data
    roles = [0] * len(me.polygons)
    me.attributes["role"].data.foreach_get("value", roles)
    used = sorted(set(roles))
    me.materials.clear()
    for r in used:
        me.materials.append(role_mats[ROLES[r]])
    me.polygons.foreach_set("material_index", [used.index(r) for r in roles])
    me.attributes.remove(me.attributes["role"])

# Fins were painted in local space; place and join them into the cockpit now.
fins = [o for k, o in nodes.items() if k.startswith("cockpit_fins")]
for ob in fins:
    v = ob["place"]
    m = Matrix([v[0:4], v[4:8], v[8:12], v[12:16]])
    ob.data.transform(TO_BLENDER @ m @ TO_BLENDER.inverted())
    del ob["place"]
body = nodes[C]
group = [body] + fins
with bpy.context.temp_override(active_object=body, object=body, selected_objects=group, selected_editable_objects=group):
    bpy.ops.object.join()
nodes = {k: o for k, o in nodes.items() if not k.startswith("cockpit_fins")}

# ---------------------------------------------------------------- export

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for ob in nodes.values():
    ob.select_set(True)
props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
opts = dict(filepath=os.path.abspath(args.out), use_selection=True, export_format="GLB", export_yup=True, export_apply=False,
            export_animations=False, export_skins=False, export_morph=False, export_extras=False,
            export_image_format="WEBP", export_image_quality=86)
print("MESH_COMPRESSION_OPTIONS", [p for p in props if "meshopt" in p.lower() or "draco" in p.lower()], flush=True)
if "export_meshopt_compression_enable" in props:
    opts["export_meshopt_compression_enable"] = True
bpy.ops.export_scene.gltf(**{k: v for k, v in opts.items() if k in props})
print("EXPORTED", args.out, os.path.getsize(args.out), flush=True)

# ---------------------------------------------------------------- optional preview render

if args.render:
    os.makedirs(args.render, exist_ok=True)
    root = {}

    def inst(name, m, mirror=False):
        ob = bpy.data.objects.new("view_" + name, nodes[name].data)
        scene.collection.objects.link(ob)
        ob.matrix_world = TO_BLENDER @ m @ (Matrix.Diagonal((-1, 1, 1, 1)) if mirror else Matrix()) @ TO_BLENDER.inverted()

    for ob in nodes.values():
        ob.hide_render = True
    for s in (-1, 1):
        e, mir = T(s * 1.35, 0, 0), s < 0
        inst("engine_body", e, mir)
        inst("belly_tank", e @ T(0, -0.52, -2.05), mir)
        inst("fan", e @ T(0, 0, -3.13), mir)
        for i, a in enumerate((PI / 2, PI / 2 + s * math.radians(123), PI / 2 - s * math.radians(123))):
            inst(f"flap_{i}", e @ T(math.cos(a) * 0.49, math.sin(a) * 0.49, -3.10) @ R("Z", a - PI / 2), mir)
    ck = T(0, 0.85, 5.325) @ Matrix.Scale(0.72, 4)
    inst("cockpit_body", ck)
    inst("rattle", ck @ T(0, 0.05, 1.36))
    for s in (-1, 1):
        inst("cheek", ck @ T(s * 0.44, 0.06, 0.02), s < 0)
        inst("arm", ck @ T(s * 0.34, 0.06, -0.82) @ R("Y", s * -0.22), s < 0)
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.52, 0.68, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.8
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 4.0, 0.03, (1, 0.90, 0.76)
    sun.rotation_euler = (0.75, 0.25, 0.7)
    scene.collection.objects.link(sun)
    fl = bpy.data.meshes.new("floor")
    fl.from_pydata([(-60, -60, -1.4), (60, -60, -1.4), (60, 60, -1.4), (-60, 60, -1.4)], [], [(0, 1, 2, 3)])
    fl.materials.append(pbr("floor", srgb(0xA9794F), 0, 0.95))
    scene.collection.objects.link(bpy.data.objects.new("floor", fl))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.view_settings.view_transform = "AgX"
    scene.render.resolution_x, scene.render.resolution_y = 1280, 760
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    for vname, eye, tgt, lens in (("chase", (1.6, 3.4, 10.6), (0, 0.4, 1.0), 38), ("front", (-4.6, 2.2, -8.2), (0, 0.1, -0.6), 40),
                                  ("engine", (3.9, 1.5, 1.6), (1.35, 0.05, -1.7), 42), ("cockpit", (2.0, 2.0, 7.7), (0, 0.95, 5.35), 48)):
        e, g = TO_BLENDER @ Vector(eye), TO_BLENDER @ Vector(tgt)
        cam.location, cam.data.lens = e, lens
        cam.rotation_euler = (g - e).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(args.render, vname + ".png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", vname, flush=True)
print("ALL_DONE", flush=True)
