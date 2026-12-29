"""Build the Dustveil sandstone kit. Units: 1 m radius, 1 m high, origin at foot.

blender -b -t 4 --factory-startup --python-exit-code 1 --python scripts/blender/build_dustveil.py -- --out src/assets/models/environment/dustveil.glb
Pass --source working.blend to also save an editable, packed Blender scene.
"""
import argparse
from math import cos, sin, tau
import os
import sys
import tempfile

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from podkit import export_glb


def noise(x, y, nx, ny, rng):
    """Periodic value noise. Sample the same lattice across displaced UV seams."""
    X, Y = x * nx, y * ny
    i, j = np.floor(X).astype(int), np.floor(Y).astype(int)
    a, b = X - i, Y - j
    a, b = a*a*(3-2*a), b*b*(3-2*b)
    p = rng.uniform(-1, 1, (ny, nx))
    lo = (1-a)*p[j % ny, i % nx] + a*p[j % ny, (i+1) % nx]
    hi = (1-a)*p[(j+1) % ny, i % nx] + a*p[(j+1) % ny, (i+1) % nx]
    return lo*(1-b) + hi*b


def bake(stone, n):
    """Tileable sediment, erosion and tangent normals from the same height field."""
    rng = np.random.default_rng(745 if stone else 322)
    y, x = np.indices((n, n), dtype=float) / n
    grit = rng.normal(0, 1, x.shape)
    broad = noise(x, y, 4, 5, rng)
    crust = sum(noise(x, y, k, k, rng) for k in (19, 39, 81, 170, 340))
    if stone:
        bed = y + .021*broad + .006*noise(x, y, 10, 12, rng) + .0007*crust
        lamina = sum(noise(x, bed, i, j, rng) for i, j in ((4, 18), (6, 55), (12, 118), (18, 245)))
        fissure = np.maximum(0, -lamina - 1.65)
        pits = np.maximum(0, -crust - 1.3) * (.6 + .4*broad)
        height = lamina*1.35 + crust*.45 - fissure*2.9 - pits + grit*.10
        value = .79 + .055*lamina + .032*crust + .04*broad - .22*fissure - .09*pits + .025*grit
        tint = (.99, .94, .88)
    else:
        dune = np.sin(tau*(31*y + 4*broad + .13*noise(x, y, 12, 8, rng)))
        streaks = noise(x, y, 55, 3, rng) + noise(x, y, 137, 6, rng)
        gritstones = np.maximum(0, crust - 1.8)
        height = .40*dune + .50*crust + gritstones*2 + .16*grit
        value = .86 + .05*broad + .025*dune + .028*streaks + .032*crust - .19*gritstones + .05*grit
        tint = (1, .95, .89)
    normal = np.stack([np.roll(height, 1, i) - np.roll(height, -1, i) for i in [1, 0]]
                      + [np.full_like(height, 2.)], axis=-1)
    normal = .5 + .5 * normal / np.linalg.norm(normal, axis=-1, keepdims=True)
    return np.clip(value[..., None]*tint, 0, 1), normal


def material(name, directory, stone):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = .95 if stone else 1.
    for i, data in enumerate(bake(stone, 1024)):
        n = data.shape[0]
        key = name + ("_normal" if i else "_albedo")
        image = bpy.data.images.new(key, width=n, height=n, alpha=False)
        image.colorspace_settings.name = "Non-Color" if i else "sRGB"
        rgba = np.ones((n, n, 4), dtype=np.float32)
        rgba[:, :, :3] = data
        image.pixels.foreach_set(rgba.ravel())
        image.filepath_raw = os.path.join(directory, key + ".png")
        image.file_format = "PNG"
        image.save()
        image.pack()
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = image
        tex.location = (-780, 300-360*i)
        if i:
            normal = tree.nodes.new("ShaderNodeNormalMap")
            normal.location = (-450, -100)
            tree.links.new(tex.outputs["Color"], normal.inputs["Color"])
            tree.links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
        else:
            tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


# Irregular ledges and recesses at fixed elevations keep the silhouettes at every LOD.
PROFILES = {
    "needle": [(0, 1), (.12, .88), (.27, .61), (.34, .58), (.36, .51), (.59, .46),
               (.62, .34), (.79, .37), (.82, .28), (.97, .20), (1, .11)],
    "tower": [(0, 1), (.17, .84), (.24, .69), (.43, .71), (.5, .61), (.53, .64),
              (.72, .51), (.76, .43), (.90, .44), (.94, .38), (1, .26)],
    "mesa": [(0, 1), (.20, .84), (.45, .68), (.51, .65), (.55, .57), (.65, .60),
             (.77, .52), (.93, .53), (.95, .55), (1, .49)],
    "shale": [(0, .66), (.34, 1), (.52, .94), (.81, .69), (1, .34)],
}


def sculpt(kind, lod, mat):
    seed = list(PROFILES).index(kind)*1.57 + .45
    small = kind == "shale"
    count = (10, 7, 5)[lod] if small else (40, 22, 12)[lod]
    steps = 1 if small else (4, 2, 1)[lod]
    profile = PROFILES[kind]
    rings = []
    for (a, r), (b, s) in zip(profile, profile[1:]):
        for j in range(steps):
            t = j / steps
            rings.append((a+(b-a)*t, r+(s-r)*t))
    rings.append(profile[-1])
    points, faces, uvs = [], [], []
    for j, (h, radius) in enumerate(rings):
        for i in range(count):
            u = i/count
            a = tau*u
            # Vertical joints eroded into flutes and fractured blocks.
            gully = max(0, sin(a*8+seed+.7*h))**4
            cut = .12*sin(a*3+seed) + .064*sin(a*5+4*h) - .16*gully
            r = radius*(.94 + cut + .044*sin(a*17-19*h)) + .019*sin(97*h+3*a)
            z = h*(1 + .026*cos(3*a+seed) + .018*sin(a*7+seed))
            lean = .21 if kind == "needle" else .05
            points.append((r*cos(a) + h*lean, r*sin(a) + .07*sin(h*5), z))
            if j:
                k = j*count+i
                l = j*count+(i+1) % count
                faces.append((k-count, l-count, l, k))
                v, w = rings[j-1][0], h
                uvs.extend(((u, v), (u+1/count, v), (u+1/count, w), (u, w)))
    for k, order in [(0, reversed(range(count))), (len(points)-count, range(count))]:
        face = tuple(k+i for i in order)
        faces.append(face)
        uvs.extend([(points[v][0]*.45+.5, points[v][1]*.45+.5) for v in face])
    name = f"{kind}_lod{lod}"
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(mat)
    layer = mesh.uv_layers.new(name="Sediment")
    for loop, uv in zip(layer.data, uvs):
        loop.uv = uv
    for p in mesh.polygons:
        p.use_smooth = not small and len(p.vertices) == 4
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--source")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory() as directory:
        stone, sand = material("sandstone", directory, True), material("sand", directory, False)
        nodes = {}
        for kind in PROFILES:
            for level in range(3):
                obj = sculpt(kind, level, sand if kind == "shale" else stone)
                nodes[obj.name] = obj
        export_glb(nodes, args.out, quality=89)
        if args.source:
            for i, obj in enumerate(nodes.values()):
                obj.location = (3*(i//3), 3*(i%3), 0)
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.source))


main()
