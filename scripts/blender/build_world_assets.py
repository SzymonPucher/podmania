"""
Blender 5.3.1 headless sculptor & glTF exporter for PodMania world assets:
  1. public/assets/models/biome_landmarks.glb  (20 sculpted landmarks across all 7 biomes)
  2. public/assets/models/world_props.glb      (3 sculpted rocks, sculpted rock arch,
                                                architectural checkpoint gate pillar,
                                                fortified barrier hurdle modules)

Every mesh has:
  - Game-ready decimated / beveled Blender geometry
  - Clean box/triplanar UVs scaled for world textures
  - Real raycast-baked vertex Ambient Occlusion (COLOR_0) using BVHTree

Usage:
  blender --background --python scripts/blender/build_world_assets.py
"""
import math
import os
import random
import time
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "models")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_object_from_bm(name, bm, smooth=False, uv_scale=14.0, bake_ao=True, ao_min=0.48, ground_z=0.0):
    """Finalizes a BMesh into a Blender Object with UVs and baked BVH vertex AO."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Triplanar box-projected UVs scaled by uv_scale (meters per tile)
    uv_layer = bm.loops.layers.uv.verify()
    inv_s = 1.0 / max(1e-4, uv_scale)
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * inv_s, co.y * inv_s)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * inv_s, co.z * inv_s)
            else:
                loop[uv_layer].uv = (co.x * inv_s, co.z * inv_s)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)

    # Bake raycast hemisphere Ambient Occlusion into vertex color attribute "Col" (glTF COLOR_0)
    if bake_ao:
        bvh = BVHTree.FromBMesh(bm)
        # Deterministic Fibonacci hemisphere directions (28 rays per vertex)
        ray_count = 28
        golden = math.pi * (3.0 - math.sqrt(5.0))
        hemi_dirs = []
        for i in range(ray_count):
            z = (i + 0.5) / ray_count
            r = math.sqrt(max(0.0, 1.0 - z * z))
            theta = golden * i
            hemi_dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))

        # Compute per-vertex AO
        v_ao = [1.0] * len(bm.verts)
        # Adaptive ray distance based on mesh size
        xs = [v.co.x for v in bm.verts]
        ys = [v.co.y for v in bm.verts]
        zs = [v.co.z for v in bm.verts]
        diag = math.sqrt(
            (max(xs) - min(xs)) ** 2 + (max(ys) - min(ys)) ** 2 + (max(zs) - min(zs)) ** 2
        )
        max_dist = max(0.8, diag * 0.38)
        eps = max(0.008, diag * 0.0015)

        for idx, v in enumerate(bm.verts):
            n = v.normal.normalized()
            if n.length_squared < 1e-6:
                n = Vector((0.0, 0.0, 1.0))
            up = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            tan = up.cross(n).normalized()
            bitan = n.cross(tan).normalized()
            origin = v.co + n * eps

            occluded = 0.0
            for d in hemi_dirs:
                wdir = tan * d.x + bitan * d.y + n * d.z
                hit_loc, _, _, hit_dist = bvh.ray_cast(origin, wdir, max_dist)
                if hit_loc is not None:
                    # Closer hits occlude more strongly
                    occluded += 1.0 - (hit_dist / max_dist) * 0.45
                elif ground_z is not None and wdir.z < -0.05 and origin.z > ground_z:
                    t_ground = (ground_z - origin.z) / wdir.z
                    if 0.0 < t_ground < max_dist * 0.65:
                        occluded += (1.0 - t_ground / (max_dist * 0.65)) * 0.55

            ao_raw = 1.0 - (occluded / ray_count)
            # Subtle height gradient lift so tops read crisper than grounded roots
            ao = ao_min + (1.0 - ao_min) * max(0.0, min(1.0, ao_raw))
            v_ao[idx] = ao

        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                a = v_ao[vi]
                col_attr.data[li].color = (a, a, a, 1.0)

    bm.free()

    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    else:
        mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))

    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def add_tapered_column(
    bm,
    radii_z,
    sides=10,
    center_xy=(0.0, 0.0),
    tilt_xy=(0.0, 0.0),
    rot_z=0.0,
    flute_amp=0.0,
    flute_freq=0,
    noise_amp=0.0,
    noise_scale=0.14,
    seed_vec=Vector((0.0, 0.0, 0.0)),
    cap_top=True,
    cap_bottom=False,
):
    """
    Creates a sculpted stacked ring column along +Z (Blender up).
    `radii_z` is a list of (z, radius_x, radius_y) tuples from bottom to top.
    """
    cx0, cy0 = center_xy
    tx, ty = tilt_xy
    z_base = radii_z[0][0]
    rings = []
    for z, rx, ry in radii_z:
        ring = []
        dz = z - z_base
        cx = cx0 + tx * dz
        cy = cy0 + ty * dz
        for i in range(sides):
            ang = rot_z + (i / sides) * math.tau
            flute = 1.0 + flute_amp * math.cos(ang * flute_freq) if flute_freq > 0 else 1.0
            px = math.cos(ang) * rx * flute
            py = math.sin(ang) * ry * flute
            wx = cx + px
            wy = cy + py
            wz = z
            if noise_amp > 0.0:
                p = Vector((wx * noise_scale, wy * noise_scale, wz * noise_scale * 0.7)) + seed_vec
                n1 = noise.noise(p)
                n2 = noise.noise(p * 2.15 + Vector((11.3, 4.7, 8.2))) * 0.45
                disp = (n1 + n2) * noise_amp
                r_len = math.hypot(px, py) or 1.0
                wx += (px / r_len) * disp
                wy += (py / r_len) * disp
                wz += disp * 0.25
            ring.append(bm.verts.new((wx, wy, wz)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        r0 = rings[r]
        r1 = rings[r + 1]
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))

    if cap_top and len(rings[-1]) >= 3:
        bm.faces.new(rings[-1])
    if cap_bottom and len(rings[0]) >= 3:
        bm.faces.new(list(reversed(rings[0])))
    return rings


def add_prism_shard(bm, base_pos, height, radius_x, radius_y, sides=5, rot_euler=(0.0, 0.0, 0.0), tip_pinch=0.14):
    """Creates a faceted crystalline / volcanic shard prism with a tapered pyramid tip."""
    mat = Matrix.Translation(base_pos) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    z_levels = [
        (0.0, 1.0),
        (height * 0.28, 0.96),
        (height * 0.74, 0.80),
        (height * 0.90, 0.42),
    ]
    rings = []
    for z, sc in z_levels:
        ring = []
        for i in range(sides):
            ang = (i / sides) * math.tau
            p = Vector((math.cos(ang) * radius_x * sc, math.sin(ang) * radius_y * sc, z))
            ring.append(bm.verts.new(mat @ p))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]))

    tip = bm.verts.new(mat @ Vector((0.0, 0.0, height)))
    top_ring = rings[-1]
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((top_ring[i], top_ring[j], tip))


def add_box_beveled(bm, size, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0), bevel_w=0.0, bevel_segs=1):
    """Adds a beveled box into an existing BMesh."""
    mat = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    res = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = res["verts"]
    if bevel_w > 0.0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_w,
            offset_type="OFFSET",
            segments=bevel_segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )


def add_torus_mesh(bm, major_r, minor_r, maj_segs=16, min_segs=6, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0)):
    mat = Matrix.Translation(loc) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    rings = []
    for i in range(maj_segs):
        phi = (i / maj_segs) * math.tau
        cp, sp = math.cos(phi), math.sin(phi)
        ring = []
        for j in range(min_segs):
            th = (j / min_segs) * math.tau
            r = major_r + minor_r * math.cos(th)
            p = Vector((cp * r, sp * r, minor_r * math.sin(th)))
            ring.append(bm.verts.new(mat @ p))
        rings.append(ring)
    for i in range(maj_segs):
        ni = (i + 1) % maj_segs
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))


def triangulate_and_decimate(obj, target_ratio=1.0):
    bpy.context.view_layer.objects.active = obj
    if target_ratio < 0.99:
        mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
        mod.ratio = target_ratio
        bpy.ops.object.modifier_apply(modifier=mod.name)


# ==============================================================================
# PACK 1: SCULPTED BIOME LANDMARKS (ALL 7 BIOMES)
# ==============================================================================

def build_biome_landmarks():
    clear_scene()
    objs = []

    # 1. DESERT: Sculpted 3-tier Monument Valley mesa + twin wind-carved sandstone spires
    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 21.5, 19.5),
            (-1.0, 18.2, 16.5),
            (4.5, 13.8, 12.6),
            (7.0, 12.2, 11.4),
            (13.5, 10.6, 9.8),
            (17.5, 9.4, 8.9),
            (19.2, 11.4, 10.6),  # overhanging caprock ledge!
            (22.8, 11.0, 10.2),
            (24.2, 9.6, 8.8),
        ],
        sides=14,
        flute_amp=0.09,
        flute_freq=5,
        noise_amp=1.35,
        noise_scale=0.09,
        seed_vec=Vector((1.3, 4.1, 2.2)),
    )
    # Side eroded shoulder buttress
    add_tapered_column(
        bm,
        [
            (-8.0, 11.0, 10.0),
            (0.0, 9.2, 8.4),
            (7.5, 6.8, 6.2),
            (12.2, 7.6, 6.8),
            (14.0, 6.4, 5.8),
        ],
        sides=10,
        center_xy=(10.5, 3.8),
        noise_amp=0.95,
        noise_scale=0.11,
        seed_vec=Vector((7.1, 2.3, 5.9)),
    )
    objs.append(make_object_from_bm("desert_primary", bm, smooth=False, uv_scale=14.0, ao_min=0.45))

    bm = bmesh.new()
    # Sculpted twin wind-carved sandstone monolith spires on wide talus base
    add_tapered_column(
        bm,
        [
            (-8.0, 14.5, 13.5),
            (-1.5, 11.5, 10.5),
            (4.0, 8.2, 7.6),
            (11.0, 5.6, 5.1),
            (18.5, 4.2, 3.8),
            (25.5, 2.9, 2.6),
            (30.5, 1.4, 1.2),
        ],
        sides=11,
        center_xy=(-2.0, 0.0),
        tilt_xy=(-0.03, 0.02),
        flute_amp=0.12,
        flute_freq=4,
        noise_amp=0.95,
        noise_scale=0.12,
        seed_vec=Vector((13.4, 6.2, 1.9)),
    )
    add_tapered_column(
        bm,
        [
            (-8.0, 9.5, 8.8),
            (0.0, 7.2, 6.6),
            (7.5, 4.8, 4.3),
            (15.0, 3.4, 3.0),
            (21.5, 1.7, 1.5),
        ],
        sides=9,
        center_xy=(6.2, 2.1),
        tilt_xy=(0.05, -0.02),
        noise_amp=0.75,
        noise_scale=0.13,
        seed_vec=Vector((21.7, 8.5, 3.1)),
    )
    objs.append(make_object_from_bm("desert_secondary", bm, smooth=False, uv_scale=14.0, ao_min=0.45))

    # 2. VOLCANIC: 7-column Giant's Causeway basalt organ pipes + obsidian shard cluster + magma vent rim
    bm = bmesh.new()
    basalt_cols = [
        (0.0, 0.0, 4.7, 27.5, 0.0),
        (6.4, 0.2, 3.5, 20.5, 0.52),
        (-6.2, 1.1, 3.6, 18.8, 1.04),
        (3.1, 5.5, 3.3, 15.6, 1.57),
        (-3.3, 5.3, 3.7, 23.2, 2.09),
        (3.2, -5.4, 3.4, 17.2, 2.61),
        (-3.1, -5.5, 3.2, 13.8, 3.14),
    ]
    for idx, (ox, oy, rad, top_z, rz) in enumerate(basalt_cols):
        add_tapered_column(
            bm,
            [
                (-8.0, rad * 1.16, rad * 1.16),
                (top_z * 0.45, rad * 1.04, rad * 1.04),
                (top_z - 0.8, rad * 0.98, rad * 0.98),
                (top_z, rad * 0.84, rad * 0.84),  # crisp chamfered hexagonal basalt cap!
            ],
            sides=6,
            center_xy=(ox, oy),
            rot_z=rz,
            noise_amp=0.18,
            noise_scale=0.15,
            seed_vec=Vector((idx * 5.3, 1.7, 3.9)),
        )
    objs.append(make_object_from_bm("volcanic_primary", bm, smooth=False, uv_scale=12.0, ao_min=0.42))

    bm = bmesh.new()
    add_tapered_column(bm, [(-8.0, 12.0, 11.2), (1.0, 9.0, 8.2), (4.5, 6.2, 5.8)], sides=9, noise_amp=1.0, seed_vec=Vector((3.2, 7.1, 4.4)))
    add_prism_shard(bm, Vector((0.0, 0.0, -3.0)), 29.0, 4.4, 3.6, sides=5, rot_euler=(0.08, -0.14, 0.2))
    add_prism_shard(bm, Vector((5.2, 1.5, -4.0)), 22.5, 3.3, 2.8, sides=5, rot_euler=(-0.15, 0.28, 0.9))
    add_prism_shard(bm, Vector((-4.5, -1.8, -4.0)), 19.0, 2.9, 2.5, sides=5, rot_euler=(0.14, -0.25, 1.7))
    objs.append(make_object_from_bm("volcanic_secondary", bm, smooth=False, uv_scale=12.0, ao_min=0.45))

    bm = bmesh.new()
    add_torus_mesh(bm, 3.1, 0.78, maj_segs=12, min_segs=6, loc=(0.0, 0.0, 27.6))
    objs.append(make_object_from_bm("volcanic_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    # 3. GLACIER: Sculpted jagged glacial serac pinnacles + sheared ice-fin monolith + prism crystal
    bm = bmesh.new()
    add_tapered_column(bm, [(-8.0, 13.0, 11.8), (1.5, 9.6, 8.8), (5.0, 6.8, 6.2)], sides=8, noise_amp=0.9, seed_vec=Vector((8.2, 1.4, 6.6)))
    add_prism_shard(bm, Vector((0.0, 0.0, -2.0)), 34.0, 5.4, 4.2, sides=5, rot_euler=(0.06, -0.12, 0.25))
    add_prism_shard(bm, Vector((5.6, 2.0, -3.0)), 25.5, 4.2, 3.5, sides=5, rot_euler=(-0.09, 0.20, 1.15))
    add_prism_shard(bm, Vector((-5.0, -2.0, -3.0)), 22.0, 3.8, 3.1, sides=5, rot_euler=(0.11, -0.24, 2.25))
    add_prism_shard(bm, Vector((1.4, -4.4, -3.5)), 17.5, 3.2, 2.8, sides=5, rot_euler=(-0.18, 0.08, 0.6))
    objs.append(make_object_from_bm("glacier_primary", bm, smooth=False, uv_scale=14.0, ao_min=0.52))

    bm = bmesh.new()
    add_prism_shard(bm, Vector((-1.6, 0.0, -5.0)), 27.5, 7.6, 3.8, sides=6, rot_euler=(0.06, -0.18, 0.35))
    add_prism_shard(bm, Vector((4.8, 1.2, -5.0)), 20.5, 5.8, 3.2, sides=6, rot_euler=(-0.08, 0.16, 0.85))
    objs.append(make_object_from_bm("glacier_secondary", bm, smooth=False, uv_scale=14.0, ao_min=0.52))

    bm = bmesh.new()
    add_prism_shard(bm, Vector((0.0, 0.0, 29.5)), 5.8, 1.6, 1.6, sides=6, rot_euler=(0.0, 0.0, 0.3))
    add_prism_shard(bm, Vector((0.0, 0.0, 29.5)), 4.0, 1.6, 1.6, sides=6, rot_euler=(math.pi, 0.0, 0.3))
    objs.append(make_object_from_bm("glacier_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    # 4. SKYWAY: Sculpted architectural fluted sky-tower + cantilevered monument pylon + beacon finial
    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 9.2, 9.2),
            (2.0, 7.8, 7.8),
            (3.2, 6.4, 6.4),
            (18.0, 4.8, 4.8),
            (21.5, 4.4, 4.4),
            (22.4, 7.6, 7.6),  # cantilevered observation deck!
            (25.2, 7.2, 7.2),
            (26.0, 4.0, 4.0),
            (32.5, 2.8, 2.8),
            (39.8, 0.35, 0.35),
        ],
        sides=8,
        flute_amp=0.06,
        flute_freq=8,
        noise_amp=0.0,
    )
    # 4 structural Art-Deco vertical buttress fins around lower tower shaft
    for k in range(4):
        ang = k * math.pi * 0.5 + math.pi * 0.25
        add_box_beveled(
            bm,
            size=(1.8, 3.6, 22.0),
            loc=(math.cos(ang) * 5.6, math.sin(ang) * 5.6, 7.0),
            rot=(0.0, 0.0, ang + math.pi * 0.5),
            bevel_w=0.22,
            bevel_segs=1,
        )
    objs.append(make_object_from_bm("skyway_primary", bm, smooth=False, uv_scale=12.0, ao_min=0.46))

    bm = bmesh.new()
    add_box_beveled(bm, size=(9.2, 9.2, 12.0), loc=(0.0, 0.0, -2.0), bevel_w=0.45, bevel_segs=1)
    add_box_beveled(bm, size=(6.4, 6.4, 22.0), loc=(0.0, 0.0, 14.0), bevel_w=0.35, bevel_segs=1)
    add_box_beveled(bm, size=(12.2, 4.8, 3.4), loc=(0.0, 0.0, 22.8), bevel_w=0.30, bevel_segs=1)
    add_box_beveled(bm, size=(3.8, 3.8, 4.6), loc=(0.0, 0.0, 26.8), bevel_w=0.24, bevel_segs=1)
    objs.append(make_object_from_bm("skyway_secondary", bm, smooth=False, uv_scale=12.0, ao_min=0.46))

    bm = bmesh.new()
    add_prism_shard(bm, Vector((0.0, 0.0, 41.2)), 4.0, 2.2, 2.2, sides=6)
    add_prism_shard(bm, Vector((0.0, 0.0, 41.2)), 3.2, 2.2, 2.2, sides=6, rot_euler=(math.pi, 0.0, 0.0))
    add_torus_mesh(bm, 3.8, 0.36, maj_segs=16, min_segs=6, loc=(0.0, 0.0, 41.2))
    objs.append(make_object_from_bm("skyway_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    # 5. DESERT_GEODE: Cracked sandstone geode mesa + bursting giant crystal cluster + crystal crown
    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 18.8, 17.5),
            (-1.0, 15.2, 14.2),
            (6.0, 11.4, 10.6),
            (13.0, 9.2, 8.6),
            (17.5, 7.6, 7.0),
        ],
        sides=11,
        center_xy=(-2.0, 0.0),
        tilt_xy=(-0.05, 0.02),
        noise_amp=1.25,
        noise_scale=0.10,
        seed_vec=Vector((14.1, 3.8, 9.2)),
    )
    add_tapered_column(
        bm,
        [
            (-8.0, 12.6, 11.8),
            (0.0, 10.2, 9.4),
            (8.0, 7.6, 7.0),
            (14.5, 6.2, 5.8),
        ],
        sides=9,
        center_xy=(4.8, 1.4),
        tilt_xy=(0.07, -0.02),
        noise_amp=0.95,
        noise_scale=0.11,
        seed_vec=Vector((19.7, 8.2, 2.5)),
    )
    objs.append(make_object_from_bm("desert_geode_primary", bm, smooth=False, uv_scale=14.0, ao_min=0.45))

    bm = bmesh.new()
    add_tapered_column(bm, [(-6.0, 10.5, 9.8), (1.0, 7.6, 7.2), (3.5, 5.2, 4.8)], sides=8, noise_amp=0.8, seed_vec=Vector((5.1, 9.4, 1.2)))
    add_prism_shard(bm, Vector((0.0, 0.0, -1.0)), 26.5, 3.4, 3.2, sides=6, rot_euler=(0.06, -0.10, 0.2))
    add_prism_shard(bm, Vector((4.6, 1.5, -2.0)), 21.0, 2.7, 2.5, sides=6, rot_euler=(-0.16, 0.28, 0.8))
    add_prism_shard(bm, Vector((-4.5, -1.7, -2.0)), 18.5, 2.4, 2.2, sides=6, rot_euler=(0.18, -0.32, 1.9))
    add_prism_shard(bm, Vector((1.2, -3.8, -2.0)), 14.5, 2.0, 1.9, sides=6, rot_euler=(-0.28, -0.14, 2.6))
    objs.append(make_object_from_bm("desert_geode_secondary", bm, smooth=False, uv_scale=12.0, ao_min=0.48))

    bm = bmesh.new()
    add_prism_shard(bm, Vector((0.4, 0.2, 15.0)), 11.2, 1.9, 1.8, sides=6, rot_euler=(0.06, 0.12, 0.3))
    add_prism_shard(bm, Vector((3.2, -1.0, 13.5)), 8.8, 1.5, 1.4, sides=6, rot_euler=(-0.15, 0.34, 1.2))
    add_prism_shard(bm, Vector((-2.2, 1.6, 14.2)), 7.6, 1.35, 1.3, sides=6, rot_euler=(0.18, -0.26, 2.1))
    objs.append(make_object_from_bm("desert_geode_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    # 6. BADLANDS: Sculpted eroded mushroom hoodoo + alkali fumarole chimneys + glowing vent ring
    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 13.2, 12.4),
            (-1.0, 10.6, 9.8),
            (4.5, 6.2, 5.8),
            (10.5, 3.6, 3.4),  # wind-scoured pinched hoodoo stalk!
            (15.5, 4.1, 3.9),
            (17.8, 7.6, 7.1),  # heavy overhanging shale caprock!
            (20.6, 9.6, 8.9),
            (23.0, 8.8, 8.2),
            (24.2, 6.8, 6.2),
        ],
        sides=12,
        flute_amp=0.08,
        flute_freq=5,
        noise_amp=0.82,
        noise_scale=0.11,
        seed_vec=Vector((25.3, 4.2, 7.7)),
    )
    objs.append(make_object_from_bm("badlands_primary", bm, smooth=False, uv_scale=13.0, ao_min=0.44))

    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 12.2, 11.6),
            (0.0, 9.8, 9.2),
            (9.0, 6.4, 6.0),
            (17.5, 4.4, 4.1),
            (21.5, 3.8, 3.6),
        ],
        sides=10,
        noise_amp=0.88,
        noise_scale=0.12,
        seed_vec=Vector((31.2, 6.8, 2.4)),
    )
    add_tapered_column(
        bm,
        [
            (-8.0, 8.0, 7.4),
            (0.0, 6.2, 5.8),
            (8.5, 3.9, 3.6),
            (14.5, 2.6, 2.4),
        ],
        sides=8,
        center_xy=(6.4, 2.2),
        tilt_xy=(0.05, 0.04),
        noise_amp=0.65,
        noise_scale=0.13,
        seed_vec=Vector((38.9, 1.5, 9.3)),
    )
    objs.append(make_object_from_bm("badlands_secondary", bm, smooth=False, uv_scale=13.0, ao_min=0.44))

    bm = bmesh.new()
    add_torus_mesh(bm, 3.8, 0.78, maj_segs=12, min_segs=6, loc=(0.3, -0.2, 24.3))
    objs.append(make_object_from_bm("badlands_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    # 7. STARLIGHT: Sculpted twin-blade astral monolith + ringed celestial obelisk + levitating core ring
    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 10.6, 10.6),
            (0.5, 9.0, 9.0),
            (2.2, 7.4, 7.4),
            (3.4, 6.8, 6.8),
        ],
        sides=6,
        noise_amp=0.0,
    )
    # Twin beveled angled monolith blades framing central levitation gap
    add_box_beveled(bm, size=(2.9, 5.8, 31.5), loc=(-3.5, 0.0, 17.5), rot=(0.0, 0.06, 0.0), bevel_w=0.38, bevel_segs=1)
    add_box_beveled(bm, size=(2.9, 5.8, 31.5), loc=(3.5, 0.0, 17.5), rot=(0.0, -0.06, 0.0), bevel_w=0.38, bevel_segs=1)
    # Horizontal collar ribs across lower third
    add_box_beveled(bm, size=(9.8, 3.8, 1.8), loc=(0.0, 0.0, 8.2), bevel_w=0.22, bevel_segs=1)
    objs.append(make_object_from_bm("starlight_primary", bm, smooth=False, uv_scale=12.0, ao_min=0.46))

    bm = bmesh.new()
    add_tapered_column(
        bm,
        [
            (-8.0, 7.8, 7.8),
            (0.0, 6.4, 6.4),
            (26.0, 2.5, 2.5),
            (34.5, 0.35, 0.35),
        ],
        sides=4,
        rot_z=math.pi * 0.25,
        noise_amp=0.0,
    )
    add_torus_mesh(bm, 6.9, 0.85, maj_segs=16, min_segs=6, loc=(0.0, 0.0, 20.5), rot=(0.62, 0.25, 0.2))
    objs.append(make_object_from_bm("starlight_secondary", bm, smooth=False, uv_scale=12.0, ao_min=0.46))

    bm = bmesh.new()
    add_torus_mesh(bm, 3.3, 0.52, maj_segs=16, min_segs=6, loc=(0.0, 0.0, 26.5), rot=(math.pi * 0.5, 0.0, 0.0))
    add_prism_shard(bm, Vector((0.0, 0.0, 26.5)), 2.2, 1.1, 1.1, sides=4)
    add_prism_shard(bm, Vector((0.0, 0.0, 26.5)), 2.2, 1.1, 1.1, sides=4, rot_euler=(math.pi, 0.0, 0.0))
    objs.append(make_object_from_bm("starlight_accent", bm, smooth=False, uv_scale=6.0, bake_ao=False))

    out_path = os.path.join(OUT_DIR, "biome_landmarks.glb")
    export_scene_glb(out_path)
    total_tris = sum(len(o.data.polygons) for o in objs)
    print(f"[WORLD] Exported {len(objs)} biome landmarks ({total_tris} polys) -> {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")


# ==============================================================================
# PACK 2: WORLD PROPS (BOULDERS, ROCK ARCH, CHECKPOINT GATE, BARRIER HURDLE)
# ==============================================================================

def build_sculpted_rock(name, seed_vec, stretch=(1.0, 1.0, 1.0), strata_freq=3.2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    # Sculpt multi-octave rock cleavage planes + angular facets
    # Deterministic cleavage planes for natural angular geological faces
    rng = random.Random(int(seed_vec.x * 1000 + seed_vec.y * 100))
    planes = []
    for _ in range(5):
        n = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.7, 1.0))).normalized()
        d = rng.uniform(0.72, 0.94)
        planes.append((n, d))

    for v in bm.verts:
        p = v.co.copy()
        n1 = noise.noise(p * 1.45 + seed_vec)
        n2 = noise.noise(p * 3.1 + seed_vec * 2.3) * 0.35
        strata = math.sin(p.z * strata_freq + n1 * 1.8) * 0.08
        r_scale = 0.92 + (n1 + n2) * 0.28 + strata
        p *= r_scale
        # Flatten gently against cleavage planes so rocks read as real angular boulders
        for pn, pd in planes:
            proj = p.dot(pn)
            if proj > pd:
                p -= pn * (proj - pd) * 0.55
        # Flatten underside slightly for solid seating
        if p.z < -0.55:
            p.z = -0.55 + (p.z + 0.55) * 0.45
        p.x *= stretch[0]
        p.y *= stretch[1]
        p.z *= stretch[2]
        v.co = p

    return make_object_from_bm(name, bm, smooth=False, uv_scale=2.2, ao_min=0.52, ground_z=-0.9)


def build_rock_arch(name="rock_arch", radius=14.0, tube=2.4):
    """
    Sculpted natural stone bridge arch (Three.js XY plane arch -> Blender XZ plane arch!).
    In Three.js: arch spans X in [-radius, +radius], Y in [0, +radius], thickness along Z.
    With export_yup=True: Blender X -> Three X, Blender Z -> Three Y, Blender -Y -> Three Z.
    """
    bm = bmesh.new()
    arch_segs = 20
    tube_segs = 9
    rings = []
    seed = Vector((4.7, 9.1, 2.3))

    for i in range(arch_segs + 1):
        t = i / arch_segs  # 0..1 across arch
        ang = t * math.pi  # 0 (right base) -> pi/2 (crown) -> pi (left base)
        ca, sa = math.cos(ang), math.sin(ang)

        # Thicker grounded buttresses near canyon walls, weathered sculpted span at crown
        buttress = 1.0 + 0.52 * ((1.0 - sa) ** 1.6)
        # Extend base legs slightly down below Z=0 so arch seats deep into walls/ground
        z_drop = -2.2 * ((1.0 - sa) ** 3.0)
        cx = ca * radius
        cz = sa * radius * 1.02 + z_drop
        # Radial outward vector in XZ plane
        rad_dir = Vector((ca, 0.0, sa))
        side_dir = Vector((0.0, 1.0, 0.0))

        ring = []
        for j in range(tube_segs):
            th = (j / tube_segs) * math.tau
            ct, st = math.cos(th), math.sin(th)
            # Slightly taller radial cross-section at shoulders, flatter rocky underside
            rx = tube * buttress * (0.95 if ct < 0 else 1.15)
            ry = tube * buttress * 1.12
            p = Vector((cx, 0.0, cz)) + rad_dir * (ct * rx) + side_dir * (st * ry)
            # Sculpt craggy stone stratification & noise
            n1 = noise.noise(p * 0.16 + seed)
            n2 = noise.noise(p * 0.38 + seed * 1.7) * 0.4
            strata = math.sin(p.z * 0.55 + n1 * 2.0) * 0.25
            disp = (n1 + n2) * 0.78 + strata
            p += (rad_dir * ct + side_dir * st) * disp
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(arch_segs):
        for j in range(tube_segs):
            nj = (j + 1) % tube_segs
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][nj], rings[i][nj]))

    # Cap ends
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    return make_object_from_bm(name, bm, smooth=False, uv_scale=12.0, ao_min=0.45, ground_z=-2.5)


def build_checkpoint_gate_pillar():
    """
    High-craft beveled architectural checkpoint gate obelisk pillar.
    Dimensions match CheckpointSystem.ts:
      X (width): ~1.5m
      Y (depth): ~2.0m (along track tangent)
      Z (height): -1.1m (grounded plinth) .. +13.7m (stepped obelisk cap)
    Replaces 14 separate stacked box instances per pillar with 1 stone + 1 glowing accent mesh!
    """
    bm_stone = bmesh.new()
    # Grounded stepped chamfered plinth (buried to -1.15m for banked terrain)
    add_box_beveled(bm_stone, size=(1.68, 2.34, 1.55), loc=(0.0, 0.0, -0.38), bevel_w=0.10, bevel_segs=1)
    add_box_beveled(bm_stone, size=(1.54, 2.12, 0.55), loc=(0.0, 0.0, 0.62), bevel_w=0.07, bevel_segs=1)

    # 5 carved ashlar architectural tiers with recessed shadow courses (rich light catch!)
    tier_specs = [
        (0.90, 3.05, 1.48, 1.98),
        (3.18, 5.30, 1.44, 1.92),
        (5.42, 7.55, 1.40, 1.86),
        (7.68, 9.75, 1.36, 1.80),
        (9.88, 11.45, 1.34, 1.76),
    ]
    for z0, z1, sx, sy in tier_specs:
        zc = 0.5 * (z0 + z1)
        h = z1 - z0
        add_box_beveled(bm_stone, size=(sx, sy, h), loc=(0.0, 0.0, zc), bevel_w=0.065, bevel_segs=1)
        # Recessed inner neck joint between courses so zero gaps exist
        add_box_beveled(bm_stone, size=(sx * 0.86, sy * 0.86, 0.24), loc=(0.0, 0.0, z1 + 0.05), bevel_w=0.02, bevel_segs=1)

    # Twin tapered vertical structural flank ribs along front/back faces
    for sy_sign in (-1.0, 1.0):
        add_box_beveled(bm_stone, size=(0.42, 0.24, 10.6), loc=(0.0, sy_sign * 0.96, 6.1), bevel_w=0.045, bevel_segs=1)

    # Core spine passing through glowing accent collar notch (z = 11.45 .. 12.15)
    add_box_beveled(bm_stone, size=(1.10, 1.48, 0.85), loc=(0.0, 0.0, 11.82), bevel_w=0.04, bevel_segs=1)

    # Cantilevered beveled cornice & stepped obelisk crown
    add_box_beveled(bm_stone, size=(1.56, 2.18, 0.48), loc=(0.0, 0.0, 12.42), bevel_w=0.08, bevel_segs=1)
    add_box_beveled(bm_stone, size=(1.22, 1.66, 0.56), loc=(0.0, 0.0, 12.92), bevel_w=0.07, bevel_segs=1)
    add_box_beveled(bm_stone, size=(0.76, 1.02, 0.62), loc=(0.0, 0.0, 13.46), bevel_w=0.06, bevel_segs=1)

    stone_obj = make_object_from_bm("cp_gate_stone", bm_stone, smooth=False, uv_scale=2.8, ao_min=0.52, ground_z=0.0)

    # Luminous accent beacon collar + twin vertical light pips
    bm_acc = bmesh.new()
    add_box_beveled(bm_acc, size=(1.54, 2.02, 0.36), loc=(0.0, 0.0, 11.82), bevel_w=0.04, bevel_segs=1)
    for sx_sign in (-1.0, 1.0):
        add_box_beveled(bm_acc, size=(0.14, 0.34, 2.2), loc=(sx_sign * 0.72, 0.0, 9.2), bevel_w=0.02, bevel_segs=1)
    acc_obj = make_object_from_bm("cp_gate_accent", bm_acc, smooth=False, uv_scale=2.0, bake_ao=False)
    return stone_obj, acc_obj


def build_barrier_hurdle_modules():
    """
    Fortified blast-wall barrier hurdle units (unit 1x1x1 centered at origin so they drop
    cleanly into buildBarrierHurdles' existing matrix transforms!).
    """
    # 1. Beveled trapezoidal Jersey-barrier concrete/stone block with recessed face
    bm_s = bmesh.new()
    add_tapered_column(
        bm_s,
        [
            (-0.50, 0.707, 0.707),  # rotated 45 deg square -> exact width/depth ~1.0
            (-0.22, 0.68, 0.68),
            (0.36, 0.58, 0.58),
            (0.50, 0.50, 0.50),
        ],
        sides=4,
        rot_z=math.pi * 0.25,
        cap_top=True,
        cap_bottom=True,
    )
    # Normalize exact bounding box to [-0.5, +0.5] in X, Y, Z
    xs = [v.co.x for v in bm_s.verts]
    ys = [v.co.y for v in bm_s.verts]
    sx = 1.0 / max(1e-4, max(xs) - min(xs))
    sy = 1.0 / max(1e-4, max(ys) - min(ys))
    for v in bm_s.verts:
        v.co.x *= sx
        v.co.y *= sy
    # Bevel edges for crisp highlight catch
    bmesh.ops.bevel(
        bm_s,
        geom=list(bm_s.edges),
        offset=0.04,
        offset_type="OFFSET",
        segments=1,
        profile=0.5,
        affect="EDGES",
        clamp_overlap=True,
    )
    stone_obj = make_object_from_bm("hurdle_stone", bm_s, smooth=False, uv_scale=1.0, ao_min=0.55, ground_z=-0.5)

    # 2. Chamfered armored steel beam / pilaster frame (unit 1x1x1)
    bm_st = bmesh.new()
    add_box_beveled(bm_st, size=(1.0, 1.0, 1.0), loc=(0.0, 0.0, 0.0), bevel_w=0.09, bevel_segs=1)
    steel_obj = make_object_from_bm("hurdle_steel", bm_st, smooth=False, uv_scale=1.0, ao_min=0.55, ground_z=None)

    # 3. Chamfered prismatic glowing hazard cap (unit 1x1x1)
    bm_cap = bmesh.new()
    add_box_beveled(bm_cap, size=(1.0, 1.0, 1.0), loc=(0.0, 0.0, 0.0), bevel_w=0.14, bevel_segs=1)
    cap_obj = make_object_from_bm("hurdle_cap", bm_cap, smooth=False, uv_scale=1.0, bake_ao=False)
    return stone_obj, steel_obj, cap_obj


def build_world_props():
    clear_scene()
    objs = []
    objs.append(build_sculpted_rock("rock_0", Vector((1.7, 3.2, 5.1)), stretch=(1.08, 0.96, 1.02), strata_freq=3.4))
    objs.append(build_sculpted_rock("rock_1", Vector((11.4, 7.8, 2.6)), stretch=(0.94, 1.12, 1.12), strata_freq=4.0))
    objs.append(build_sculpted_rock("rock_2", Vector((23.1, 14.5, 9.3)), stretch=(1.15, 1.02, 0.88), strata_freq=2.8))
    objs.append(build_rock_arch("rock_arch", radius=14.0, tube=2.4))
    objs.extend(build_checkpoint_gate_pillar())
    objs.extend(build_barrier_hurdle_modules())

    out_path = os.path.join(OUT_DIR, "world_props.glb")
    export_scene_glb(out_path)
    total_tris = sum(len(o.data.polygons) for o in objs)
    print(f"[WORLD] Exported {len(objs)} world props ({total_tris} polys) -> {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")


def export_scene_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_attributes=True,
        export_materials="NONE",
        export_lights=False,
        export_cameras=False,
    )


def main():
    t0 = time.perf_counter()
    build_biome_landmarks()
    build_world_props()
    print(f"[WORLD] All world asset packs built in {time.perf_counter() - t0:.2f}s")


if __name__ == "__main__":
    main()
