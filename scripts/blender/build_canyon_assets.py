"""
Blender 5.3.1 headless sculptor & glTF exporter for PodMania canyon wall dressing,
road-to-wall seam trims, and sculpted track feature set pieces:

  1. public/assets/models/canyon_dressing.glb (18 sculpted meshes):
       - cliff_{biome}_0, cliff_{biome}_1 for all 7 biomes (14 overhanging 3D cliff buttresses)
       - trim_talus_0, trim_talus_1       (natural canyon floor-to-wall rocky talus skirts)
       - trim_kerb_bank                   (beveled aerodynamic banked-turn apex kerb)
       - trim_viaduct_curb                (chamfered Skyway/bridge alloy guard-curb)

  2. public/assets/models/track_setpieces.glb (8 sculpted meshes):
       - cave_portal_frame                (sculpted jagged rock tunnel mouth archway)
       - cave_stalactite                  (fluted organic cave stalactite, tip at +Y matching ConeGeometry)
       - cave_crystal                     (multi-shard hexagonal glowing crystal cluster)
       - bridge_pier_truss                (viaduct underside cross-truss + twin structural piers)
       - fork_prow_monument               (beveled armored fork splitter totem base)
       - fork_prow_chevron                (beveled directional chevron wing arm)
       - track_pylon_base                 (chamfered hexagonal guide pylon post)
       - track_pylon_cap                  (faceted beacon crystal head)

Coordinate convention:
  Helpers accept Three.js local coordinates (tx, ty, tz) and convert via
  to_bl(tx, ty, tz) = (tx, -tz, ty) so glTF export_yup=True lands every part
  in exact Three.js metric coordinates.

Usage:
  blender --background --python scripts/blender/build_canyon_assets.py
"""
import math
import os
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


def to_bl(tx, ty, tz):
    """Three.js (X right, Y up, Z forward/inward) -> Blender (X right, Y=-tz, Z=+ty)."""
    return Vector((tx, -tz, ty))


def finalize_mesh_obj(
    name,
    bm,
    smooth=False,
    uv_scale=14.0,
    wall_uv=False,
    bake_ao=True,
    ao_min=0.44,
    ground_y=0.0,
    wall_back_z=None,
):
    """
    Recalculates normals, creates world-scaled UVs (with V = Three.js Y elevation when wall_uv=True
    so Wall PBR horizontal strata line up perfectly!), and bakes raycast BVH vertex AO into COLOR_0.
    """
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    uv_layer = bm.loops.layers.uv.verify()
    inv_s = 1.0 / max(1e-4, uv_scale)
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co  # Blender space: co.x = tx, co.y = -tz, co.z = ty
            if wall_uv:
                # U = horizontal wrap (tx or tz), V = vertical elevation (ty = co.z)
                if ax > ay * 1.15:
                    loop[uv_layer].uv = (co.y * inv_s, co.z * inv_s)
                else:
                    loop[uv_layer].uv = (co.x * inv_s, co.z * inv_s)
            else:
                if az >= ax and az >= ay:
                    loop[uv_layer].uv = (co.x * inv_s, co.y * inv_s)
                elif ax >= ay:
                    loop[uv_layer].uv = (co.y * inv_s, co.z * inv_s)
                else:
                    loop[uv_layer].uv = (co.x * inv_s, co.z * inv_s)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)

    if bake_ao and len(bm.verts) > 0:
        bvh = BVHTree.FromBMesh(bm)
        ray_count = 26
        golden = math.pi * (3.0 - math.sqrt(5.0))
        hemi_dirs = []
        for i in range(ray_count):
            z = (i + 0.5) / ray_count
            r = math.sqrt(max(0.0, 1.0 - z * z))
            theta = golden * i
            hemi_dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))

        xs = [v.co.x for v in bm.verts]
        ys = [v.co.y for v in bm.verts]
        zs = [v.co.z for v in bm.verts]
        diag = math.sqrt((max(xs) - min(xs)) ** 2 + (max(ys) - min(ys)) ** 2 + (max(zs) - min(zs)) ** 2)
        max_dist = max(0.8, diag * 0.36)
        eps = max(0.01, diag * 0.0018)

        v_ao = [1.0] * len(bm.verts)
        for idx, v in enumerate(bm.verts):
            n = v.normal.normalized()
            if n.length_squared < 1e-6:
                n = Vector((0.0, 0.0, 1.0))
            up = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
            tan = up.cross(n).normalized()
            bitan = n.cross(tan).normalized()
            origin = v.co + n * eps

            occ = 0.0
            for d in hemi_dirs:
                wdir = tan * d.x + bitan * d.y + n * d.z
                hit_loc, _, _, hit_dist = bvh.ray_cast(origin, wdir, max_dist)
                if hit_loc is not None:
                    occ += 1.0 - (hit_dist / max_dist) * 0.42
                elif ground_y is not None and wdir.z < -0.06 and origin.z > ground_y:
                    t_g = (ground_y - origin.z) / wdir.z
                    if 0.0 < t_g < max_dist * 0.65:
                        occ += (1.0 - t_g / (max_dist * 0.65)) * 0.55
                elif wall_back_z is not None and wdir.y > 0.08:
                    # Virtual canyon wall plane behind the cliff buttress (Blender +Y = Three -Z)
                    wall_y = -wall_back_z
                    if origin.y < wall_y:
                        t_w = (wall_y - origin.y) / wdir.y
                        if 0.0 < t_w < max_dist * 0.55:
                            occ += (1.0 - t_w / (max_dist * 0.55)) * 0.45

            ao_raw = 1.0 - (occ / ray_count)
            # Subtle vertical lift so cliff overhangs darken undersides while crowns catch sky light
            v_ao[idx] = ao_min + (1.0 - ao_min) * max(0.0, min(1.0, ao_raw))

        col_attr = mesh.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
        for poly in mesh.polygons:
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                a = v_ao[vi]
                col_attr.data[li].color = (a, a, a, 1.0)

    bm.free()
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def add_beveled_box_three(bm, size_three, loc_three, rot_three=(0.0, 0.0, 0.0), bevel_w=0.0, bevel_segs=1):
    sx, sy, sz = size_three
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    for v in verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    if bevel_w > 0.0:
        edges = list({e for v in verts if v.is_valid for e in v.link_edges})
        b_res = bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_w,
            offset_type="OFFSET",
            segments=bevel_segs,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
        verts = [v for v in (set(verts) | set(b_res.get("verts", []))) if v.is_valid]
    eul = Euler(rot_three, "XYZ").to_matrix()
    tx0, ty0, tz0 = loc_three
    for v in verts:
        p = eul @ v.co
        v.co = to_bl(p.x + tx0, p.y + ty0, p.z + tz0)


def add_prism_col_three(bm, base_three, top_three, r_base, r_top, sides=6, rot_y=0.0, cap_top=True, cap_bottom=True):
    """Creates a tapered polygonal prism between two Three.js points (axis mostly vertical)."""
    a = Vector(base_three)
    b = Vector(top_three)
    ring0 = []
    ring1 = []
    for i in range(sides):
        ang = rot_y + (i / sides) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        ring0.append(bm.verts.new(to_bl(a.x + ca * r_base, a.y, a.z + sa * r_base)))
        ring1.append(bm.verts.new(to_bl(b.x + ca * r_top, b.y, b.z + sa * r_top)))
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((ring0[i], ring0[ni], ring1[ni], ring1[i]))
    if cap_top:
        bm.faces.new(ring1)
    if cap_bottom:
        bm.faces.new(list(reversed(ring0)))


def add_cleaved_rock_mass_three(
    bm,
    center_three,
    scale_three,
    seed_vec,
    rot_three=(0.0, 0.0, 0.0),
    subdiv=1,
    ledge_amp=0.18,
    strata_freq=2.6,
    cleave_planes=4,
    clamp_low_z=True,
):
    """
    Creates an organic cleaved rocky crag/spur mass (icosphere sculpted with strata shelves +
    directional geological cleavage planes, strictly clamped at Z <= +0.35m below Y=5.8m when
    clamp_low_z=True so cliff buttresses NEVER protrude into the pod driving corridor!).
    """
    res = bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    verts = res["verts"]
    sx, sy, sz = scale_three
    cx, cy, cz = center_three
    eul = Euler(rot_three, "XYZ").to_matrix()

    # Deterministic geological cleavage planes that slice flat faceted rock faces
    planes = []
    for k in range(cleave_planes):
        ang = noise.noise(seed_vec + Vector((k * 3.7, 1.3, 5.1))) * math.tau
        pitch = 0.25 + abs(noise.noise(seed_vec + Vector((k * 2.1, 7.4, 0.9)))) * 0.65
        n = Vector((math.cos(ang) * math.cos(pitch), math.sin(pitch) * (1 if k % 2 == 0 else -0.4), math.sin(ang) * math.cos(pitch))).normalized()
        dist = 0.62 + abs(noise.noise(seed_vec + Vector((k * 5.3, 2.9, 4.2)))) * 0.24
        planes.append((n, dist))

    for v in verts:
        p = v.co.copy()
        # Directional planar rock cleavage for crisp sculpted rock facets
        for n, d in planes:
            proj = p.dot(n)
            if proj > d:
                p -= n * (proj - d) * 0.72
        # Organic geological strata stepping + macro crag noise
        n1 = noise.noise(p * 1.45 + seed_vec)
        n2 = noise.noise(p * 3.1 + seed_vec * 1.7) * 0.35
        strata = math.sin(p.y * strata_freq + n1 * 1.4) * ledge_amp
        p.x *= sx * (1.0 + n1 * 0.16 + strata * 0.55)
        p.y *= sy * (1.0 + n2 * 0.12)
        p.z *= sz * (1.0 + n1 * 0.18 + strata)
        p = eul @ p
        tx, ty, tz = p.x + cx, p.y + cy, p.z + cz
        # Safety corridor guard on lower cliff wall
        if clamp_low_z and ty < 5.8:
            low_t = max(0.0, min(1.0, (ty + 1.0) / 6.8))
            tz = min(tz, -0.30 + low_t * 0.65)
        v.co = to_bl(tx, ty, tz)


def add_sculpted_cliff_slab(bm, style, variant, seed_vec):
    """
    Sculpts a dramatic 3D geological cliff-face buttress / overhanging canyon spur in Three.js space:
      X in [-10.5 .. +10.5]  (tapered organic/architectural rock formation, zero boxy edges!)
      Y in [-4.5  .. +25.5]  (buried root at -4.5m up to broken overhanging skyline at +25.5m!)
      Z in [-9.0  .. +3.6]   (+Z = protruding INWARD toward canyon center; strictly <= +0.35m
                              below Y=5.8m so pods NEVER snag, overhanging cleanly at Y=12..24m!)
    """
    if style == "skyway_buttress":
        # Architectural beveled Art-Deco / Brutalist canyon retaining buttress
        w_main = 15.5 if variant == 0 else 13.0
        add_beveled_box_three(bm, (w_main + 4.5, 27.5, 7.5), (0.0, 9.5, -5.2), bevel_w=0.35)
        for sx in (-1, 1):
            px = sx * (w_main * 0.34)
            add_beveled_box_three(bm, (3.6, 25.0, 4.2), (px, 9.0, -1.5), bevel_w=0.28)
            add_beveled_box_three(bm, (2.4, 15.5, 3.8), (px, 14.5, 0.2), bevel_w=0.22)
        add_beveled_box_three(bm, (w_main + 1.2, 3.6, 5.4), (0.0, 19.2, 0.4), bevel_w=0.32)
        if variant == 0:
            add_beveled_box_three(bm, (w_main * 0.62, 2.2, 4.8), (0.0, 22.8, -0.4), bevel_w=0.25)
            add_beveled_box_three(bm, (4.2, 11.5, 3.4), (0.0, 11.8, -0.8), bevel_w=0.22)
        else:
            add_beveled_box_three(bm, (w_main * 0.92, 2.6, 4.0), (0.0, 11.2, -0.4), bevel_w=0.24)
            add_beveled_box_three(bm, (2.2, 21.0, 4.4), (0.0, 13.0, 0.1), bevel_w=0.22)
        return

    if style == "basalt_columns":
        # Clustered hexagonal volcanic basalt cliff organ pipes protruding from canyon wall!
        cols = (
            [
                (-7.6, -2.6, 17.5, 2.8),
                (-4.2, -0.8, 22.5, 3.3),
                (-0.4, 0.2, 25.2, 3.6),
                (3.6, -0.4, 21.0, 3.2),
                (7.2, -2.2, 16.5, 2.9),
                (-2.4, -3.5, 26.8, 3.8),
                (2.2, -3.6, 24.4, 3.5),
            ]
            if variant == 0
            else [
                (-6.8, -2.2, 19.5, 3.0),
                (-2.8, -0.2, 24.5, 3.4),
                (1.6, 0.1, 22.0, 3.3),
                (5.8, -1.6, 18.2, 2.9),
                (0.0, -3.4, 27.0, 4.0),
                (-5.0, -4.0, 23.0, 3.6),
            ]
        )
        for idx, (cx, cz, top_y, rad) in enumerate(cols):
            lean_z = 1.65 if cz > -1.5 else 0.75
            mid_y = top_y * 0.52
            add_prism_col_three(
                bm,
                (cx, -4.5, cz - 2.6),
                (cx, mid_y, cz - 1.2 + lean_z * 0.35),
                rad * 1.15,
                rad * 1.04,
                sides=6,
                rot_y=idx * 0.52,
            )
            add_prism_col_three(
                bm,
                (cx, mid_y - 0.5, cz - 1.2 + lean_z * 0.35),
                (cx, top_y, cz - 0.8 + lean_z),
                rad * 1.02,
                rad * 0.88,
                sides=6,
                rot_y=idx * 0.52,
            )
        add_beveled_box_three(bm, (17.5, 24.0, 6.5), (0.0, 9.0, -6.2), bevel_w=0.6)
        return

    if style == "sandstone_overhang":
        # Monument Valley stepped sandstone crag: grounded flared foot + tiered spurs + cantilevered caprock brow!
        flip = 1.0 if variant == 0 else -1.0
        tiers = [
            # Buried base crags (flared rock feet anchored deep into canyon wall)
            ((0.0, 1.5, -4.2), (8.8, 7.2, 4.5), (0.0, 0.0, 0.0), 0.14),
            ((-5.6 * flip, 6.2, -3.6), (5.2, 8.8, 4.2), (0.0, 0.18, 0.06), 0.20),
            ((5.2 * flip, 7.5, -3.8), (4.8, 9.4, 4.0), (0.0, -0.22, -0.05), 0.20),
            # Mid-height stepped overhanging sandstone ledges
            ((-1.2 * flip, 12.2, -1.8), (7.6, 5.2, 4.4), (0.06, 0.10, 0.03), 0.24),
            ((3.6 * flip, 15.2, -2.0), (6.0, 4.4, 4.2), (0.08, -0.14, -0.04), 0.24),
            # Dramatic cantilevered upper caprock shelf thrusting out at Y=18..24m!
            ((-0.8 * flip, 19.8, -0.4), (8.4, 3.9, 4.6), (0.10, 0.06, 0.02), 0.22),
            ((1.8 * flip, 23.0, -2.6), (5.6, 3.0, 4.2), (0.04, -0.10, 0.0), 0.18),
        ]
        for idx, (loc, sc, rot, la) in enumerate(tiers):
            add_cleaved_rock_mass_three(
                bm, loc, sc, seed_vec + Vector((idx * 4.1, idx * 2.3, 1.7)), rot_three=rot, subdiv=1, ledge_amp=la, strata_freq=3.4, cleave_planes=4
            )
        return

    if style == "geode_cliff":
        # Fractured twin-spur canyon alcove buttress with overhanging jagged geode brow!
        flip = 1.0 if variant == 0 else -1.0
        tiers = [
            ((-5.4 * flip, 4.2, -3.6), (5.2, 9.8, 4.2), (0.0, 0.22, 0.08), 0.22),
            ((5.2 * flip, 3.6, -3.8), (5.0, 9.2, 4.1), (0.0, -0.20, -0.06), 0.22),
            ((0.0, 8.8, -5.0), (6.8, 10.5, 3.8), (0.0, 0.0, 0.0), 0.18),
            ((-3.2 * flip, 15.6, -1.6), (5.8, 5.4, 4.4), (0.12, 0.15, 0.05), 0.24),
            ((2.8 * flip, 17.8, -1.2), (6.4, 4.8, 4.5), (0.10, -0.16, -0.04), 0.24),
            ((0.4 * flip, 22.2, -0.6), (7.8, 3.6, 4.5), (0.08, 0.05, 0.0), 0.20),
        ]
        for idx, (loc, sc, rot, la) in enumerate(tiers):
            add_cleaved_rock_mass_three(
                bm, loc, sc, seed_vec + Vector((idx * 5.2, idx * 1.9, 2.8)), rot_three=rot, subdiv=1, ledge_amp=la, strata_freq=3.1, cleave_planes=5
            )
        return

    if style == "glacier_cornice":
        # Razor-faceted diagonal sheared ice serac slabs & overhanging crystalline fins!
        flip = 1.0 if variant == 0 else -1.0
        fins = [
            # (base_x, base_z, top_x, top_y, top_z, r_base, r_top, sides)
            (-5.8 * flip, -4.4, -3.6 * flip, 19.5, -0.6, 3.8, 2.2, 5),
            (-1.2 * flip, -4.2, 1.4 * flip, 25.4, 2.2, 4.3, 2.5, 5),
            (4.2 * flip, -4.4, 6.2 * flip, 21.8, 1.0, 4.0, 2.0, 5),
            (-3.4 * flip, -5.2, -1.2 * flip, 23.6, -0.2, 4.4, 2.4, 5),
            (2.4 * flip, -5.0, 4.8 * flip, 16.8, -0.6, 3.6, 1.8, 5),
        ]
        for idx, (bx, bz, tx, ty, tz, rb, rt, sides) in enumerate(fins):
            mid_y = ty * 0.45
            mid_x = bx + (tx - bx) * 0.42
            mid_z = min(-1.8, bz + (tz - bz) * 0.35)
            add_prism_col_three(bm, (bx, -4.5, bz - 1.0), (mid_x, mid_y, mid_z), rb, rb * 0.86, sides=sides, rot_y=0.35 + idx * 0.7)
            add_prism_col_three(bm, (mid_x, mid_y - 0.8, mid_z), (tx, ty, tz), rb * 0.88, rt, sides=sides, rot_y=0.35 + idx * 0.7)
        # Sheared overarching crystalline ice brow wedge high above pods (Y = 17..23m)
        add_cleaved_rock_mass_three(
            bm, (0.5 * flip, 19.5, 0.4), (7.6, 4.2, 3.8), seed_vec + Vector((9.1, 2.2, 4.4)), rot_three=(0.18, 0.08 * flip, -0.22 * flip), subdiv=1, ledge_amp=0.10, strata_freq=2.0, cleave_planes=6
        )
        return

    if style == "badlands_hoodoo_bluff":
        # Sculpted eroded Badlands hoodoo buttress: pinched waist + heavy overhanging caprock table!
        flip = 1.0 if variant == 0 else -1.0
        tiers = [
            # Flared eroded canyon pedestal foot
            ((0.0, 1.2, -3.8), (8.2, 6.5, 4.2), (0.0, 0.0, 0.0), 0.18),
            ((-5.0 * flip, 5.8, -4.2), (4.6, 8.2, 3.8), (0.0, 0.16, 0.05), 0.20),
            ((4.8 * flip, 5.2, -4.4), (4.4, 7.6, 3.6), (0.0, -0.18, -0.05), 0.20),
            # Pinched eroded vertical shale neck
            ((0.2 * flip, 10.6, -2.8), (4.8, 6.2, 3.4), (0.04, 0.06, 0.02), 0.24),
            # Massive overhanging shale caprock table shelf at Y=17..23m!
            ((-0.6 * flip, 18.2, 0.1), (9.2, 3.6, 4.8), (0.10, -0.06, 0.03), 0.26),
            ((2.4 * flip, 21.8, -1.6), (6.4, 2.8, 4.2), (0.06, 0.12, -0.04), 0.22),
        ]
        for idx, (loc, sc, rot, la) in enumerate(tiers):
            add_cleaved_rock_mass_three(
                bm, loc, sc, seed_vec + Vector((idx * 3.8, idx * 4.4, 0.9)), rot_three=rot, subdiv=1, ledge_amp=la, strata_freq=4.2, cleave_planes=4
            )
        return

    # starlight_monolith: dramatic canted stepped lunar/obsidian monolith cliff fins!
    flip = 1.0 if variant == 0 else -1.0
    slabs = [
        ((-5.8 * flip, 8.2, -3.8), (4.4, 25.0, 5.2), (0.04, 0.12 * flip, 0.06 * flip)),
        ((-0.8 * flip, 11.4, -2.4), (5.6, 29.0, 5.6), (0.08, -0.06 * flip, -0.04 * flip)),
        ((4.6 * flip, 9.2, -3.2), (4.8, 26.2, 5.2), (0.06, -0.14 * flip, -0.08 * flip)),
        ((0.4 * flip, 19.6, 0.4), (9.6, 4.6, 5.0), (0.14, 0.05 * flip, 0.03 * flip)),
        ((-2.2 * flip, 23.6, -1.4), (6.4, 3.4, 4.6), (0.08, -0.08 * flip, -0.04 * flip)),
    ]
    for idx, (loc, sc, rot) in enumerate(slabs):
        add_beveled_box_three(bm, sc, loc, rot_three=rot, bevel_w=0.42, bevel_segs=1)


def build_canyon_dressing_pack():
    clear_scene()
    objs = []

    biome_cliff_styles = [
        ("desert", "sandstone_overhang", 1.1),
        ("desert_geode", "geode_cliff", 7.4),
        ("volcanic", "basalt_columns", 13.7),
        ("glacier", "glacier_cornice", 19.2),
        ("skyway", "skyway_buttress", 25.5),
        ("badlands", "badlands_hoodoo_bluff", 31.8),
        ("starlight", "starlight_monolith", 38.3),
    ]

    for biome, style, seed_base in biome_cliff_styles:
        for variant in (0, 1):
            bm = bmesh.new()
            add_sculpted_cliff_slab(bm, style, variant, Vector((seed_base + variant * 4.3, variant * 7.1, 2.5)))
            objs.append(
                finalize_mesh_obj(
                    f"cliff_{biome}_{variant}",
                    bm,
                    smooth=False,
                    uv_scale=15.0,
                    wall_uv=True,
                    bake_ao=True,
                    ao_min=0.44,
                    ground_y=0.0,
                    wall_back_z=-2.5,
                )
            )

    # --- Sculpted Road-to-Wall Seam Trims ---
    # 1. Natural canyon clustered jagged rocky talus / scree bolsters (trim_talus_0, trim_talus_1)
    #    Low-profile angular cleaved rock clusters grounding walls into the road shoulder
    #    (outer wall side Z=-2.4m rises to Y=+2.5m; road-edge toe Z=+0.7m feathers strictly to Y <= +0.38m!)
    talus_layouts = [
        [
            ((-4.6, 0.45, -1.2), (2.2, 1.15, 1.35), (0.18, 0.25, -0.14)),
            ((-2.0, 0.78, -1.45), (2.6, 1.55, 1.60), (0.14, -0.18, 0.10)),
            ((0.6, 0.62, -1.25), (2.5, 1.38, 1.48), (0.20, 0.32, -0.08)),
            ((3.4, 0.85, -1.50), (2.3, 1.62, 1.55), (0.15, -0.26, 0.12)),
            ((5.4, 0.36, -1.10), (1.9, 0.96, 1.20), (0.22, 0.14, -0.18)),
            # Smaller forward scree stones right along the road crease
            ((-3.2, 0.12, -0.12), (1.35, 0.48, 0.78), (0.10, 0.45, -0.08)),
            ((0.2, 0.16, 0.02), (1.55, 0.52, 0.82), (0.08, -0.35, 0.10)),
            ((3.6, 0.10, -0.18), (1.40, 0.45, 0.74), (0.12, 0.55, -0.06)),
        ],
        [
            ((-5.0, 0.58, -1.35), (2.4, 1.30, 1.45), (0.16, -0.30, 0.12)),
            ((-2.2, 0.88, -1.55), (2.5, 1.68, 1.62), (0.14, 0.22, -0.10)),
            ((1.1, 0.72, -1.35), (2.7, 1.45, 1.55), (0.18, -0.15, 0.08)),
            ((4.2, 0.52, -1.22), (2.2, 1.18, 1.38), (0.20, 0.38, -0.14)),
            ((-3.6, 0.14, -0.05), (1.45, 0.50, 0.80), (0.08, -0.48, 0.06)),
            ((-0.4, 0.12, -0.10), (1.60, 0.48, 0.78), (0.10, 0.28, -0.08)),
            ((2.8, 0.16, 0.04), (1.42, 0.52, 0.82), (0.10, -0.22, 0.10)),
        ],
    ]
    for variant, stones in enumerate(talus_layouts):
        bm = bmesh.new()
        for idx, (loc, sc, rot) in enumerate(stones):
            add_cleaved_rock_mass_three(
                bm,
                loc,
                sc,
                Vector((44.0 + variant * 13.7 + idx * 4.3, 3.2 + idx * 1.9, 6.1)),
                rot_three=rot,
                subdiv=1,
                ledge_amp=0.14,
                strata_freq=2.8,
                cleave_planes=5,
                clamp_low_z=False,
            )
        # Flatten any bottom verts below -0.55 so roots stay crisp & buried cleanly
        for v in bm.verts:
            if v.co.z < -0.55:
                v.co.z = -0.55
            # Keep road-side edge strictly tucked behind Z = +0.75 (Blender Y = -0.75)
            if v.co.y < -0.75:
                v.co.y = -0.75
        objs.append(
            finalize_mesh_obj(
                f"trim_talus_{variant}",
                bm,
                smooth=False,
                uv_scale=6.0,
                wall_uv=True,
                bake_ao=True,
                ao_min=0.45,
                ground_y=0.0,
            )
        )

    # 2. Beveled aerodynamic banked-turn apex kerb block (trim_kerb_bank)
    bm = bmesh.new()
    # Low sloped trapezoidal motorsport/podracer kerb profile along X in [-4.0 .. +4.0]
    add_beveled_box_three(bm, (7.9, 0.46, 1.35), (0.0, 0.08, -0.20), rot_three=(0.18, 0.0, 0.0), bevel_w=0.08, bevel_segs=1)
    # 4 crisp sculpted transverse grip/drainage ribs along the kerb face
    for k in range(4):
        rx = -2.85 + k * 1.9
        add_beveled_box_three(bm, (0.72, 0.14, 1.05), (rx, 0.28, -0.14), rot_three=(0.18, 0.0, 0.0), bevel_w=0.03)
    objs.append(finalize_mesh_obj("trim_kerb_bank", bm, smooth=False, uv_scale=4.0, bake_ao=True, ao_min=0.55, ground_y=0.0))

    # 3. Architectural beveled viaduct / Skyway alloy guard-curb (trim_viaduct_curb)
    bm = bmesh.new()
    # Lower deck-anchoring base plinth
    add_beveled_box_three(bm, (10.2, 0.72, 1.10), (0.0, -0.05, 0.0), bevel_w=0.09, bevel_segs=1)
    # Cantilevered chamfered top bumper rail
    add_beveled_box_three(bm, (10.2, 0.34, 0.92), (0.0, 0.56, -0.08), bevel_w=0.07, bevel_segs=1)
    # 3 recessed structural stanchion ribs
    for rx in (-3.4, 0.0, 3.4):
        add_beveled_box_three(bm, (0.58, 0.96, 1.24), (rx, 0.22, -0.02), bevel_w=0.06, bevel_segs=1)
    objs.append(finalize_mesh_obj("trim_viaduct_curb", bm, smooth=False, uv_scale=5.0, bake_ao=True, ao_min=0.50, ground_y=0.0))

    out_path = os.path.join(OUT_DIR, "canyon_dressing.glb")
    export_scene_glb(out_path)
    total_polys = sum(len(o.data.polygons) for o in objs)
    print(f"[CANYON] Exported {len(objs)} canyon dressing meshes ({total_polys} polys) -> {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")


# ==============================================================================
# PACK B: SCULPTED TRACK FEATURE SET PIECES (CAVES, BRIDGE PIERS, FORKS, PYLONS)
# ==============================================================================

def build_cave_portal_frame():
    """
    Massive rugged sculpted rock archway framing cave entrances & exits.
    Canonical Three.js span:
      Inner opening: X in [-14..+14], Y arch crown at +14.0m
      Outer rugged cliff cheeks & brow: X in [-20..+20], Y up to +20.5m, roots buried to -4.5m
      Depth along Z: ~8.5m with overhanging sculpted brow!
    """
    bm = bmesh.new()
    arch_segs = 18
    tube_segs = 9
    radius = 14.4
    seed = Vector((61.2, 14.8, 3.7))
    rings = []

    for i in range(arch_segs + 1):
        t = i / arch_segs
        ang = t * math.pi
        ca, sa = math.cos(ang), math.sin(ang)
        # Broad grounded cliff buttress cheeks at base, rugged overhanging stone brow at crown!
        buttress = 1.0 + 0.68 * ((1.0 - sa) ** 1.5)
        y_drop = -4.0 * ((1.0 - sa) ** 2.6)
        cx = ca * radius
        cy = sa * radius * 1.03 + y_drop
        rad_dir = Vector((ca, sa, 0.0))
        z_dir = Vector((0.0, 0.0, 1.0))

        ring = []
        for j in range(tube_segs):
            th = (j / tube_segs) * math.tau
            ct, st = math.cos(th), math.sin(th)
            # Keep INNER opening (ct < 0) clean so it NEVER intrudes on the ceiling/road clearance,
            # while sculpting massive craggy rock outward & forward on the brow (ct >= 0)!
            r_rad = 1.65 if ct < 0 else (3.6 * buttress + 1.4 * sa)
            r_z = 3.8 * (1.0 + 0.32 * sa)
            p_three = Vector((cx, cy, 0.0)) + rad_dir * (ct * r_rad) + z_dir * (st * r_z)
            n1 = noise.noise(Vector((p_three.x * 0.14, p_three.y * 0.14, p_three.z * 0.18)) + seed)
            n2 = noise.noise(Vector((p_three.x * 0.32, p_three.y * 0.32, p_three.z * 0.32)) + seed * 1.5) * 0.4
            disp = (n1 + n2) * (0.45 if ct < 0 else 1.45)
            p_three += (rad_dir * ct + z_dir * st) * disp
            ring.append(bm.verts.new(to_bl(p_three.x, p_three.y, p_three.z)))
        rings.append(ring)

    for i in range(arch_segs):
        for j in range(tube_segs):
            nj = (j + 1) % tube_segs
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][nj], rings[i][nj]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    return finalize_mesh_obj(
        "cave_portal_frame", bm, smooth=False, uv_scale=14.0, wall_uv=True, bake_ao=True, ao_min=0.40, ground_y=0.0
    )


def build_cave_stalactite():
    """
    Sculpted fluted jagged cave stalactite spire matching ConeGeometry(1, 1, 6) convention:
      Base ceiling root at Three.js Y = -0.5, jagged point at Three.js Y = +0.5
      (so caves.ts rotation.x = Math.PI flips it cleanly hanging downward!).
    """
    bm = bmesh.new()
    levels = [(-0.50, 1.05), (-0.28, 0.78), (-0.02, 0.52), (0.24, 0.30), (0.42, 0.14)]
    sides = 8
    seed = Vector((71.4, 5.2, 9.1))
    rings = []
    for yv, rad in levels:
        ring = []
        for i in range(sides):
            ang = (i / sides) * math.tau
            flute = 1.0 + 0.16 * math.cos(ang * 4.0)
            n = noise.noise(Vector((math.cos(ang), yv * 3.0, math.sin(ang))) + seed) * 0.16
            r = max(0.04, rad * (flute + n))
            ring.append(bm.verts.new(to_bl(math.cos(ang) * r, yv, math.sin(ang) * r)))
        rings.append(ring)
    for r in range(len(rings) - 1):
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((rings[r][i], rings[r][ni], rings[r + 1][ni], rings[r + 1][i]))
    tip = bm.verts.new(to_bl(0.0, 0.50, 0.0))
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((rings[-1][i], rings[-1][ni], tip))
    bm.faces.new(list(reversed(rings[0])))
    return finalize_mesh_obj("cave_stalactite", bm, smooth=False, uv_scale=1.5, bake_ao=True, ao_min=0.50, ground_y=None)


def build_cave_crystal():
    """Sculpted 3-shard hexagonal glowing crystal cluster for cave walls."""
    bm = bmesh.new()
    shards = [
        ((0.0, -0.5, 0.0), 2.8, 0.56, (0.0, 0.0, 0.0)),
        ((0.46, -0.6, 0.20), 2.1, 0.42, (0.14, 0.4, -0.34)),
        ((-0.44, -0.6, -0.18), 1.85, 0.38, (-0.18, 1.3, 0.36)),
    ]
    for base, h, rad, rot in shards:
        eul = Euler(rot, "XYZ").to_matrix()
        orig = Vector(base)
        rings = []
        for frac, sc in ((0.0, 0.85), (0.30, 1.0), (0.76, 0.84)):
            ring = []
            for i in range(6):
                ang = (i / 6.0) * math.tau
                p = eul @ Vector((math.cos(ang) * rad * sc, h * frac, math.sin(ang) * rad * sc)) + orig
                ring.append(bm.verts.new(to_bl(p.x, p.y, p.z)))
            rings.append(ring)
        for r in range(len(rings) - 1):
            for i in range(6):
                ni = (i + 1) % 6
                bm.faces.new((rings[r][i], rings[r][ni], rings[r + 1][ni], rings[r + 1][i]))
        tip = bm.verts.new(to_bl(*(eul @ Vector((0.0, h, 0.0)) + orig)))
        for i in range(6):
            ni = (i + 1) % 6
            bm.faces.new((rings[-1][i], rings[-1][ni], tip))
    return finalize_mesh_obj("cave_crystal", bm, smooth=False, uv_scale=2.0, bake_ao=False)


def build_bridge_pier_truss():
    """
    Sculpted monumental viaduct underside cross-truss & twin tapered structural support piers.
    Canonical Three.js real-scale metric layout (matches canyonDressing.ts widthScale = width / 24.0):
      X in [-12.0 .. +12.0]  (24.0m nominal span; runtime scales gently by ~0.85..1.35x -> zero shear!)
      Y in [-44.0 .. -0.35]  (top cradle sits flush under deck at Y = -0.35m, twin piers descend -44m!)
      Z in [-1.8  .. +1.8]
    """
    bm = bmesh.new()
    # Main upper underside box girder cradling the bridge deck (X: -12..+12, Y: -1.85..-0.35)
    add_beveled_box_three(bm, (24.0, 1.50, 2.50), (0.0, -1.10, 0.0), bevel_w=0.22, bevel_segs=1)
    # Lower structural truss chord tying the twin piers beneath the main girder
    add_beveled_box_three(bm, (16.4, 1.05, 1.95), (0.0, -4.10, 0.0), bevel_w=0.16, bevel_segs=1)
    for sx in (-1, 1):
        # Clean diagonal cantilevered knee haunch supporting outer bridge wings
        add_beveled_box_three(
            bm,
            (5.4, 1.15, 1.75),
            (sx * 9.0, -2.65, 0.0),
            rot_three=(0.0, 0.0, sx * 0.44),
            bevel_w=0.14,
            bevel_segs=1,
        )
        # Monumental beveled vertical support pier column descending -44m into the abyss
        add_beveled_box_three(bm, (2.85, 42.0, 2.55), (sx * 6.8, -23.0, 0.0), bevel_w=0.26, bevel_segs=1)
        # Sculpted fluted pier capital collar below deck cradle
        add_beveled_box_three(bm, (3.80, 2.75, 3.10), (sx * 6.8, -4.55, 0.0), bevel_w=0.24, bevel_segs=1)
    # Two horizontal structural cross-struts tying the twin piers together
    for cy in (-14.5, -28.5):
        add_beveled_box_three(bm, (11.6, 1.35, 1.55), (0.0, cy, 0.0), bevel_w=0.14, bevel_segs=1)

    return finalize_mesh_obj("bridge_pier_truss", bm, smooth=False, uv_scale=8.0, bake_ao=True, ao_min=0.46, ground_y=None)


def build_fork_and_pylon_parts():
    objs = []

    # 1. Fork Prow Monument Base (unit height Y in [-0.5..+0.5], drops into forkBuilder.ts!)
    bm = bmesh.new()
    add_prism_col_three(bm, (0.0, -0.50, 0.0), (0.0, 0.44, 0.0), 0.72, 0.46, sides=6)
    # Armored chamfered vertical ribs along prow spine
    for k in range(3):
        ang = k * math.tau / 3.0
        add_beveled_box_three(
            bm, (0.24, 0.88, 0.42), (math.cos(ang) * 0.46, -0.02, math.sin(ang) * 0.46), rot_three=(0.0, -ang, 0.0), bevel_w=0.04
        )
    # Crown mounting capital collar at top
    add_prism_col_three(bm, (0.0, 0.40, 0.0), (0.0, 0.50, 0.0), 0.58, 0.48, sides=6)
    objs.append(finalize_mesh_obj("fork_prow_monument", bm, smooth=False, uv_scale=2.0, bake_ao=True, ao_min=0.50, ground_y=-0.5))

    # 2. Fork Prow Directional Chevron Wing Arm (unit 1x1x1 centered at origin!)
    bm = bmesh.new()
    # Sleek beveled diamond-chevron blade pointing outward along X
    add_beveled_box_three(bm, (0.96, 0.82, 0.82), (0.0, 0.0, 0.0), bevel_w=0.14, bevel_segs=1)
    objs.append(finalize_mesh_obj("fork_prow_chevron", bm, smooth=False, uv_scale=1.0, bake_ao=False))

    # 3. Sculpted Track Guide Pylon Post (unit height Y in [-0.5..+0.5], matching pushPylonInstance!)
    bm = bmesh.new()
    add_prism_col_three(bm, (0.0, -0.50, 0.0), (0.0, -0.34, 0.0), 0.48, 0.40, sides=6)
    add_prism_col_three(bm, (0.0, -0.34, 0.0), (0.0, 0.42, 0.0), 0.36, 0.24, sides=6)
    add_prism_col_three(bm, (0.0, 0.42, 0.0), (0.0, 0.50, 0.0), 0.32, 0.28, sides=6)
    objs.append(finalize_mesh_obj("track_pylon_base", bm, smooth=False, uv_scale=1.5, bake_ao=True, ao_min=0.52, ground_y=-0.5))

    # 4. Faceted Crystalline Track Pylon Beacon Head (unit ~0.55m matching pushPylonInstance cap!)
    bm = bmesh.new()
    # Double-ended beveled crystal lantern
    add_prism_col_three(bm, (0.0, -0.28, 0.0), (0.0, 0.02, 0.0), 0.22, 0.34, sides=6)
    add_prism_col_three(bm, (0.0, 0.02, 0.0), (0.0, 0.34, 0.0), 0.34, 0.10, sides=6)
    objs.append(finalize_mesh_obj("track_pylon_cap", bm, smooth=False, uv_scale=1.0, bake_ao=False))

    return objs


def build_track_setpieces_pack():
    clear_scene()
    objs = [
        build_cave_portal_frame(),
        build_cave_stalactite(),
        build_cave_crystal(),
        build_bridge_pier_truss(),
    ]
    objs.extend(build_fork_and_pylon_parts())

    out_path = os.path.join(OUT_DIR, "track_setpieces.glb")
    export_scene_glb(out_path)
    total_polys = sum(len(o.data.polygons) for o in objs)
    print(f"[SETPIECES] Exported {len(objs)} track set pieces ({total_polys} polys) -> {out_path} ({os.path.getsize(out_path)/1024:.1f} KB)")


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
    build_canyon_dressing_pack()
    build_track_setpieces_pack()
    print(f"[CANYON] All canyon dressing & setpiece packs built in {time.perf_counter() - t0:.2f}s")


if __name__ == "__main__":
    main()
