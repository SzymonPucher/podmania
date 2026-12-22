"""Shared Blender toolkit for the pod builders (build_player_pod.py, build_rival_pods.py).

Shapes are written in GAME space (X right, Y up, -Z forward, metres). `add` collects pieces per
exported node; `finish_nodes` joins them, `unwrap` packs one atlas, `bake` fills it and
`export_glb` writes a compressed GLB.
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

PI = math.pi
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

# ---------------------------------------------------------------- materials


def srgb(h):
    out = []
    for s in (16, 8, 0):
        c = ((h >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


class N:
    """Tiny expression helper over shader nodes."""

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

    def add(self, a, b):
        return self.m("ADD", a, b)

    def sub(self, a, b):
        return self.m("SUBTRACT", a, b)

    def mul(self, a, b):
        return self.m("MULTIPLY", a, b)

    def abs(self, a):
        return self.m("ABSOLUTE", a)

    def inv(self, a):
        return self.m("SUBTRACT", 1.0, a)

    def sin(self, a):
        return self.m("SINE", a)

    def tri(self, v, pitch):
        """Triangle wave: 0 at multiples of `pitch`, 1 halfway between."""
        return self.sub(1.0, self.mul(self.abs(self.sub(self.m("FRACT", self.m("DIVIDE", v, pitch)), 0.5)), 2.0))

    def step(self, v, lo, hi):
        n = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP")
        self.put(n.inputs["Value"], v)
        self.put(n.inputs["From Min"], lo)
        self.put(n.inputs["From Max"], hi)
        return n.outputs[0]

    def above(self, v, at, soft=0.002):
        return self.step(v, at - soft, at + soft)

    def below(self, v, at, soft=0.002):
        return self.inv(self.step(v, at - soft, at + soft))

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

    def cells(self, vec, scale):
        """Random value per voronoi cell."""
        n = self.node("ShaderNodeTexVoronoi")
        self.put(n.inputs["Vector"], vec)
        n.inputs["Scale"].default_value = scale
        s = self.node("ShaderNodeSeparateColor")
        self.put(s.inputs[0], n.outputs["Color"])
        return s.outputs[0]

    def spots(self, vec, scale):
        """Distance to the nearest voronoi point."""
        n = self.node("ShaderNodeTexVoronoi")
        self.put(n.inputs["Vector"], vec)
        n.inputs["Scale"].default_value = scale
        return n.outputs["Distance"]

    def ramp(self, v, stops):
        ramp = self.node("ShaderNodeValToRGB")
        cr = ramp.color_ramp
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, h) in zip(cr.elements, stops):
            e.position, e.color = p, srgb(h)
        self.put(ramp.inputs[0], v)
        return ramp.outputs[0]


class P:
    """Paint. livery(n, x, y, z, pos, col) may return a new colour socket."""

    def __init__(self, color, metal, rough, wear=1.0, dust=0.5, livery=None, seams=True, painted=True,
                 brushed=False, heat=0.0, grime=0.70):
        self.color, self.metal, self.rough, self.wear, self.dust = color, metal, rough, wear, dust
        self.livery, self.seams, self.painted, self.brushed = livery, seams and painted, painted, brushed
        self.heat, self.grime = heat, grime


BURNT_STOPS = [(0.0, 0xA9AEB8), (0.30, 0xC79A4E), (0.45, 0xA8543C), (0.58, 0x6A3E86), (0.74, 0x2C5FA6), (0.88, 0x3A3F4A), (1.0, 0x191A1E)]


def burnt_livery(z0, z1):
    """Heat-tinted titanium, straw to blue to soot between z0 and z1."""
    def f(n, x, y, z, pos, col):
        w = n.mul(n.sub(n.noise(pos, 7.0), 0.5), 0.16)
        return n.ramp(n.add(n.step(z, z0, z1), w), BURNT_STOPS)
    return f


PASS_SOCKETS = {}
paint_mats = {}


def make_paint(name, p, occlusion_in_color=0.0, heat_in_red=False, dust_color=0xB98F5E):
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
    col = srgb(p.color)
    if p.livery:
        col = p.livery(n, x, y, z, pos, col)

    big, fine = n.noise(pos, 3.2), n.noise(pos, 38.0, 5.0)
    geo = n.node("ShaderNodeNewGeometry")

    # Panel seams on painted shells, staggered per ring so they read as separate plates.
    height = n.m("MULTIPLY", fine, 0.05)
    if p.seams:
        ring = n.m("DIVIDE", z, 0.37)
        fz = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", ring), 0.5))
        seam = n.step(fz, 0.489, 0.494)
        lon = n.m("ADD", n.m("MULTIPLY", n.m("ARCTAN2", x, n.m("SUBTRACT", y, 0.02)), 1.6), n.m("MULTIPLY", n.m("FLOOR", n.m("ADD", ring, 0.0)), 0.37))
        fl = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("FRACT", lon), 0.5))
        seam = n.m("MAXIMUM", seam, n.m("MULTIPLY", n.step(fl, 0.488, 0.493), 0.8))
        col = n.mix(n.m("MULTIPLY", seam, 0.72), col, srgb(0x12151A))
        height = n.m("SUBTRACT", height, seam)
    if p.brushed:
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
    chips = n.m("MULTIPLY", n.step(n.m("ADD", edge, n.m("MULTIPLY", n.m("SUBTRACT", fine, 0.5), 0.14)), 0.035, 0.075), p.wear)
    if p.painted:
        col = n.mix(chips, col, srgb(0xA9B0BA))
        metal_v = n.lerp(chips, p.metal, 0.95)
        rough_v = n.lerp(chips, p.rough, 0.32)
    else:
        col = n.mix(n.m("MULTIPLY", chips, 0.5), col, srgb(0xD5DAE0))
        metal_v, rough_v = p.metal, n.lerp(chips, p.rough, 0.25)

    # Crevice grime and wind-blown canyon dust.
    ao = n.node("ShaderNodeAmbientOcclusion", samples=8)
    ao.inputs["Distance"].default_value = 0.16
    occ = ao.outputs["AO"]
    grime = n.m("MULTIPLY", n.m("SUBTRACT", 1.0, n.step(occ, 0.15, 0.85)), p.grime)
    col = n.mix(grime, col, srgb(0x2A211A))
    settle = n.m("MULTIPLY", n.step(n.m("ADD", n.m("MULTIPLY", big, 0.7), n.m("MULTIPLY", fine, 0.3)), 0.50, 0.68), p.dust * 0.62)
    col = n.mix(settle, col, srgb(dust_color))
    metal_v = n.m("MULTIPLY", metal_v, n.m("SUBTRACT", 1.0, n.m("MULTIPLY", settle, 0.8)))
    rough_v = n.lerp(n.m("MAXIMUM", settle, n.m("MULTIPLY", grime, 0.7)), n.m("ADD", rough_v, n.m("MULTIPLY", n.m("SUBTRACT", fine, 0.5), 0.12)), 0.88)
    if occlusion_in_color:
        col = n.mix(n.mul(n.inv(n.step(occ, 0.0, 0.92)), occlusion_in_color), col, (0, 0, 0, 1))

    orm = n.node("ShaderNodeCombineColor")
    n.put(orm.inputs[0], p.heat if heat_in_red else n.step(occ, 0.0, 0.92))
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


# ---------------------------------------------------------------- geometry kit

PARTS = {}  # node -> list of piece objects
ROLES = []


def start(paints, roles, **paint_opts):
    """Fresh scene with the given paints; call before adding geometry."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    PARTS.clear()
    PASS_SOCKETS.clear()
    paint_mats.clear()
    ROLES[:] = roles
    for k, p in paints.items():
        paint_mats[k] = make_paint(k, p, **paint_opts)


def add(node, bm, paint, role="hull", bevel=0.0, segs=1, smooth=38, xf=None):
    if xf is not None:
        bm.transform(xf)
    bm.transform(TO_BLENDER)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(node)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(node + "_piece", me)
    bpy.context.scene.collection.objects.link(ob)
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


def foil(secs, n=5):
    """Wing or fin through sections (x, y, z front, z back, half thickness); lens-shaped profile."""
    rows = []
    for i, (x, y, z0, z1, th) in enumerate(secs):
        a, b = secs[max(i - 1, 0)], secs[min(i + 1, len(secs) - 1)]
        d = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized()
        nx, ny = -d.y * th, d.x * th
        side = [(z0 + (z1 - z0) * j / n, math.sin(PI * (0.05 + 0.90 * j / n)) ** 0.7) for j in range(n + 1)]
        rows.append([(x + nx * t, y + ny * t, z) for z, t in side] + [(x - nx * t, y - ny * t, z) for z, t in reversed(side)])
    return grid(rows, cu=True)


def blades(count, r0, r1, chord, twist0, twist1, sweep, th=0.007, z=0.0, steps=4):
    """Bladed rotor around Z as one mesh."""
    out = bmesh.new()
    for i in range(count):
        rows = []
        for k in range(steps + 1):
            t = k / steps
            r = r0 + (r1 - r0) * t
            tw, ch = twist0 + (twist1 - twist0) * t, chord * (0.72 + 0.28 * t)
            loop = [(r, q * ch * math.cos(tw) + h * math.sin(tw), z + q * ch * math.sin(tw) - h * math.cos(tw))
                    for q, h in ((-1, 0), (0, th), (1, 0), (0, -th))]
            rows.append([R("Z", 2 * PI * i / count + sweep * t * t) @ Vector(p) for p in loop])
        join_into(out, grid(rows, cu=True))
    return out


def join_into(dst, src):
    me = bpy.data.meshes.new("tmp")
    src.to_mesh(me)
    src.free()
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)
    return dst


def ball(r, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    return bm


# ---------------------------------------------------------------- join, unwrap, bake, export


def join(obs):
    with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_objects=obs, selected_editable_objects=obs):
        bpy.ops.object.join()
    return obs[0]


def finish_nodes():
    """Joins and triangulates every node. Pieces with a "place" matrix stay separate until `place`."""
    nodes = {}
    for name, obs in PARTS.items():
        if any(ob.get("place") for ob in obs):  # livery uses local coordinates, so bake before placing
            for ob in obs:
                nodes[f"{name}_{len(nodes)}"] = ob
            continue
        nodes[name] = join(obs)
    for name, ob in nodes.items():
        ob.name = ob.data.name = name
        mod = ob.modifiers.new("tri", "TRIANGULATE")
        mod.keep_custom_normals = True
        ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        ob.modifiers.clear()
    tris = {k: len(o.data.polygons) for k, o in nodes.items()}
    print("TRIS", tris, "file total", sum(tris.values()), flush=True)
    return nodes


def unwrap(nodes, size, density):
    """One shared atlas. density(node name) scales a node's texels."""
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
        k = density(name)
        if k != 1.0:
            uv = ob.data.uv_layers.active.data
            buf = [0.0] * (len(uv) * 2)
            uv.foreach_get("uv", buf)
            uv.foreach_set("uv", [c * k for c in buf])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=2.0 / size, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")
    print("UV_DONE", flush=True)


def bake(nodes, sizes, samples, prefix="pod"):
    """Bakes colour, ORM and normal maps. sizes: dict pass -> pixels. Returns pass -> image."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = False
    images = {}
    # Spread nodes out so neighbours in the shared origin don't occlude each other.
    for i, ob in enumerate(nodes.values()):
        ob.location = (i * 20.0, 0, 0)
    for pname, kind, data in (("color", "EMIT", False), ("orm", "EMIT", True), ("normal", "NORMAL", True)):
        size = sizes[pname]
        scene.render.bake.margin = max(3, size // 340)
        img = bpy.data.images.new(f"{prefix}_{pname}", size, size, alpha=False)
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
        scene.cycles.samples = samples if kind == "EMIT" else max(2, samples // 3)
        for i, ob in enumerate(nodes.values()):
            bpy.ops.object.select_all(action="DESELECT")
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type=kind, use_clear=(i == 0))
        img.pack()
        print("BAKED", pname, flush=True)
    for ob in nodes.values():
        ob.location = (0, 0, 0)
    return images


def pbr(name, color=(1, 1, 1, 1), metal=0.5, rough=0.4, emit=None, images=None):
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
    if images:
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


def assign_roles(nodes, role_mats):
    """Swaps bake paints for the runtime materials."""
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


def place(nodes, prefix, body):
    """Moves locally painted pieces into position and joins them into `body`."""
    group = [o for k, o in nodes.items() if k.startswith(prefix)]
    for ob in group:
        v = ob["place"]
        m = Matrix([v[0:4], v[4:8], v[8:12], v[12:16]])
        ob.data.transform(TO_BLENDER @ m @ TO_BLENDER.inverted())
        del ob["place"]
    join([nodes[body]] + group)
    return {k: o for k, o in nodes.items() if not k.startswith(prefix)}


def export_glb(nodes, out, quality=86, extras=False):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in nodes.values():
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), use_selection=True, export_format="GLB", export_yup=True,
                              export_apply=False, export_animations=False, export_skins=False, export_morph=False,
                              export_extras=extras, export_image_format="WEBP", export_image_quality=quality,
                              export_meshopt_compression_enable=True)
    print("EXPORTED", out, os.path.getsize(out), flush=True)
