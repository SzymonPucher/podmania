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


def fractures(x, y, nx, ny, rng):
    """Periodic Voronoi edges and the relative height of each block."""
    x, y = x*nx, y*ny
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    centers = rng.uniform(.09, .91, (3, ny, nx))
    first, second = np.full_like(x, 10), np.full_like(x, 10)
    relief = np.zeros_like(x)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            i, j = ix+dx, iy+dy
            u, v, h = centers[:, j % ny, i % nx]
            d = (x-i-u)**2 + (y-j-v)**2
            relief = np.where(d < first, 2*h-1, relief)
            second = np.minimum(second, np.maximum(first, d))
            first = np.minimum(first, d)
    return np.sqrt(second) - np.sqrt(first), relief


def bake(name, n):
    """Tileable sediment, erosion and tangent normals from the same height field."""
    stone = name != "sand"
    rng = np.random.default_rng(745 if stone else 322)
    y, x = np.indices((n, n), dtype=float) / n
    grit = rng.normal(0, 1, x.shape)
    broad = noise(x, y, 4, 5, rng)
    crust = sum(noise(x, y, k, k, rng) for k in (19, 39, 81, 170, 340))
    if name == "weathered":
        # Two directions of jointing through blocks of unequal size. Bend the
        # beds around resistant rock and interrupt them at the vertical cuts.
        bend = noise(x, y, 5, 3, rng)
        fault = x + .014*bend + .007*noise(x, y, 16, 9, rng) + .0016*crust
        block = noise(fault, y, 14, 4, rng)
        bed = y + .032*broad + .014*block + .008*bend + .0013*crust
        joints, faces = fractures(fault, bed, 10, 5, rng)
        chips, flake = fractures(fault, bed, 15, 23, rng)
        crack = np.exp(-25*joints) * np.clip(.62 + block, .15, 1)
        split = np.exp(-18*chips) * np.clip(.42 - broad, 0, 1)
        ledge = noise(x, bed, 6, 15, rng) + .28*noise(x, bed, 17, 58, rng)
        breaks = np.maximum(0, -ledge - .63)
        flakes = noise(fault, bed, 32, 23, rng) + noise(fault, bed, 64, 77, rng)
        streak = noise(fault, y, 67, 8, rng)
        height = (3.2*block + 2.4*ledge - 9*crack - 6*breaks + flakes + .58*crust + .1*grit
                  + 4*faces + 1.8*flake - 4*split)
        value = (.82 + .076*block + .065*ledge + .037*streak + .043*flakes + .036*crust
                 + .055*faces + .04*flake - .25*split + .052*broad - .51*crack - .44*breaks + .032*grit)
        tint = (1, .95, .89)
    elif stone:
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


def material(name, directory, textures=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 1. if name == "sand" else .95
    for i, data in enumerate(textures if textures is not None else bake(name, 1024)):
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
    "mesa": [(0, 1), (.29, .92), (.44, .89), (.57, .71), (.61, .65), (.635, .67),
             (.73, .64), (.76, .60), (.79, .61), (.83, .51), (.85, .49), (.96, .50),
             (.972, .53), (.99, .51), (1, .46)],
    "shale": [(0, 1), (.36, .98), (.75, .83), (1, .62)],
    "ridge": [(0, 1), (.35, .91), (.48, .85), (.5, .76), (.55, .8), (.66, .62),
              (.69, .58), (.75, .6), (.78, .45), (.87, .43), (.89, .34), (.92, .35),
              (.94, .29), (.98, .28), (1, .22)],
    "fin": [(0, 1), (.26, .92), (.42, .65), (.48, .59), (.58, .50), (.65, .52),
            (.69, .36), (.81, .32), (.83, .34), (.90, .28), (.97, .27), (1, .21)],
}


def sculpt(kind, lod, mat, profiles=PROFILES, relief=1., facets=0):
    seed = list(profiles).index(kind)*1.57 + .45
    small = kind == "shale"
    wide = kind in ("mesa", "ridge")
    count = (9, 6, 5)[lod] if small else (72, 48, 24)[lod] if wide else (64, 32, 16)[lod]
    steps = 1 if small else (4, 2, 1)[lod]
    profile = profiles[kind]
    rings = []
    for (a, r), (b, s) in zip(profile, profile[1:]):
        for j in range(steps):
            t = j / steps
            rings.append((a+(b-a)*t, r+(s-r)*t))
    rings.append(profile[-1])
    points, faces, uvs, wrapped = [], [], [], []
    repeats = 7 if wide else 1 if small else 3
    for j, (h, radius) in enumerate(rings):
        for i in range(count):
            u = i/count
            a = tau*u
            # Cut deep ravines into the talus, with inclined shelves that
            # pinch out on one side. All levels sample the same carving.
            joint = a + .04*sin(8*h+seed) + .07*sin(3*a+seed)
            gully = max(0, cos(joint*7+seed))**3
            rib = abs(sin(5*joint+seed+.4*h))
            fold = sin(3*a+seed+1.7*h)
            ledge = sin(29*h+2*fold) + .53*cos(77*h+4*a)
            cut = .103*fold + .082*cos(5*a+2*h) + .115*(rib-.6) - .19*gully
            if wide:
                cut += .16*sin(2*a+seed) + .074*cos(12*a+seed+3*h)
            elif kind == "fin":
                cut += .22*cos(2*a+.48) - .14*cos(3*a+5*h)
            chip = .032*sin(17*a-13*h) + .027*cos(12*a+55*h) + .019*sin(6*a+94*h)
            r = radius*(.96 + relief*(cut + .051*ledge + chip))
            if facets and not small:
                r *= cos(tau/(2*facets))/cos((a % (tau/facets)) - tau/(2*facets))
            # Broad caprock, stepped saddles on ridges, split crowns on spires.
            saddle = max(0, cos(3*a+seed))**2
            drop = {"mesa": .009, "ridge": .105, "needle": .06, "shale": .032}.get(kind, .024)
            # Keep the cap intact while breaking the large horizontal terraces.
            z = h*(1 + .022*fold + .011*sin(6*a+seed) - drop*saddle*h**3
                   + (1-h)*(.061*sin(4*a+6*h) + .033*cos(9*a+seed)))
            lean = {"needle": .18, "fin": -.23, "shale": .42}.get(kind, .06)
            points.append((r*cos(a) + h*lean, r*sin(a) + .065*sin(h*5), z))
            # Cylindrical tiling with a local warp, continuous across the wrap.
            wrapped.append((u*repeats + .047*sin(3*a+7*h),
                            z*(5.2 if wide else 3.2) + .044*fold + .081*cut))
        if j == 0:
            continue
        for i in range(count):
            k = j*count+i
            l = j*count+(i+1) % count
            faces.append((k-count, l-count, l, k))
            shift = repeats if i == count-1 else 0
            for v, offset in zip(faces[-1], (0, shift, shift, 0)):
                x, y = wrapped[v]
                uvs.append((x+offset, y))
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
    if not small:
        mesh.set_sharp_from_angle(angle=.94)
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
        stone, sand = material("sandstone", directory), material("sand", directory)
        weathered = material("weathered", directory)
        nodes = {}
        for kind in PROFILES:
            for level in range(3):
                mat = {"shale": sand, "tower": stone}.get(kind, weathered)
                obj = sculpt(kind, level, mat)
                nodes[obj.name] = obj
        export_glb(nodes, args.out, quality=89)
        if args.source:
            for i, obj in enumerate(nodes.values()):
                obj.location = (3*(i//3), 3*(i%3), 0)
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.source))


if __name__ == "__main__":
    main()
