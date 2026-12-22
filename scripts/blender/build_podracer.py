"""
Blender 5.3.1 headless hero podracer modeler & glTF exporter for PodMania.
Builds beveled, chamfered, vertex-AO-baked hero geometry exported to:
  public/assets/models/podracer_parts.glb

Coordinate convention:
  All builder helpers take Three.js local coordinates (tx, ty, tz) and convert
  via to_bl(tx, ty, tz) = (tx, -tz, ty) so glTF export_yup=True lands every part
  at the EXACT millimeter-accurate coordinates of PodMeshBuilder.ts!

Every rigid assembly is merged into lean vertex-colored finish meshes (albedo * BVH AO)
so visual fidelity rises dramatically while keeping draw calls and triangle counts ultra-lean.

Usage:
  blender --background --python scripts/blender/build_podracer.py
"""
import math
import os
import time
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "models")
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def to_bl(tx, ty, tz):
    """Converts Three.js (X right, Y up, Z rear) -> Blender (X right, Y forward(-Z), Z up(+Y))."""
    return Vector((tx, -tz, ty))


def srgb_hex(hex_int):
    """Converts 0xRRGGBB sRGB hex into linear RGB tuple for glTF vertex colors."""
    r = ((hex_int >> 16) & 0xFF) / 255.0
    g = ((hex_int >> 8) & 0xFF) / 255.0
    b = (hex_int & 0xFF) / 255.0

    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b))


# PodMania 1B Desert Viper + 2B Stealth Interceptor livery palette (linear RGB)
COL_TITANIUM = srgb_hex(0xBCC6D4)
COL_TITANIUM_HEAT = srgb_hex(0x7B7496)
COL_TITANIUM_SCORCH = srgb_hex(0x3D3947)
COL_GUNMETAL = srgb_hex(0x282F3A)
COL_DARK_SLATE = srgb_hex(0x39485C)
COL_CABIN_SLATE = srgb_hex(0x4B5D74)
COL_SILVER = srgb_hex(0xD2CBBF)
COL_ORANGE = srgb_hex(0xEA580C)
COL_BLUE = srgb_hex(0x284E88)
COL_COPPER = srgb_hex(0xC87632)
COL_COPPER_BRIGHT = srgb_hex(0xD9873E)
COL_DUST = srgb_hex(0xB8966E)
COL_PLASMA = srgb_hex(0xE040FB)
COL_WHITE = (1.0, 1.0, 1.0)


def tag_faces_color(faces, col_rgb, layer):
    val = f"{col_rgb[0]:.4f},{col_rgb[1]:.4f},{col_rgb[2]:.4f}".encode("ascii")
    for f in faces:
        f[layer] = val


def add_lathe_z(bm, profile_zr, segs=24, start_ang=0.0, sweep_ang=math.tau, cap_ends=True, color_fn=None, col_layer=None):
    """
    Revolves (tz, radius) profile around Three.js Z axis (angle 0 = +X, pi/2 = +Y).
    If sweep_ang < tau, builds an open-sector thick shell or curved armor shroud.
    """
    is_closed = abs(sweep_ang - math.tau) < 1e-4
    ring_count = segs if is_closed else segs + 1
    rings = []
    for tz, rad in profile_zr:
        ring = []
        for i in range(ring_count):
            ang = start_ang + (i / segs) * sweep_ang
            tx = math.cos(ang) * rad
            ty = math.sin(ang) * rad
            ring.append(bm.verts.new(to_bl(tx, ty, tz)))
        rings.append(ring)

    new_faces = []
    for r in range(len(rings) - 1):
        z_mid = 0.5 * (profile_zr[r][0] + profile_zr[r + 1][0])
        col = color_fn(z_mid) if color_fn else COL_WHITE
        for i in range(segs):
            ni = (i + 1) % segs if is_closed else i + 1
            try:
                f = bm.faces.new((rings[r][i], rings[r][ni], rings[r + 1][ni], rings[r + 1][i]))
                new_faces.append(f)
                if col_layer is not None:
                    f[col_layer] = f"{col[0]:.4f},{col[1]:.4f},{col[2]:.4f}".encode("ascii")
            except ValueError:
                pass

    if is_closed and cap_ends:
        if profile_zr[0][1] > 1e-3:
            try:
                f0 = bm.faces.new(list(reversed(rings[0])))
                if col_layer is not None:
                    c0 = color_fn(profile_zr[0][0]) if color_fn else COL_WHITE
                    f0[col_layer] = f"{c0[0]:.4f},{c0[1]:.4f},{c0[2]:.4f}".encode("ascii")
            except ValueError:
                pass
        if profile_zr[-1][1] > 1e-3:
            try:
                f1 = bm.faces.new(rings[-1])
                if col_layer is not None:
                    c1 = color_fn(profile_zr[-1][0]) if color_fn else COL_WHITE
                    f1[col_layer] = f"{c1[0]:.4f},{c1[1]:.4f},{c1[2]:.4f}".encode("ascii")
            except ValueError:
                pass
    return new_faces


def add_curved_armor_shell(bm, profile_zr, thickness, segs, start_ang, sweep_ang, col_rgb, col_layer):
    """Builds a solid, thick, chamfered curved armor cowling plate around the Three.js Z axis."""
    outer_rings = []
    inner_rings = []
    for idx, (tz, rad) in enumerate(profile_zr):
        # Taper thickness slightly at front/rear chamfer edges
        edge_taper = 0.45 if (idx == 0 or idx == len(profile_zr) - 1) else 1.0
        t_cur = thickness * edge_taper
        o_ring = []
        i_ring = []
        for s in range(segs + 1):
            frac = s / segs
            ang = start_ang + frac * sweep_ang
            # Chamfer lateral wing edges subtly
            lat_taper = 0.55 if (s == 0 or s == segs) else 1.0
            r_out = rad + t_cur * 0.5 * lat_taper
            r_in = rad - t_cur * 0.5 * lat_taper
            ca, sa = math.cos(ang), math.sin(ang)
            o_ring.append(bm.verts.new(to_bl(ca * r_out, sa * r_out, tz)))
            i_ring.append(bm.verts.new(to_bl(ca * r_in, sa * r_in, tz)))
        outer_rings.append(o_ring)
        inner_rings.append(i_ring)

    faces = []
    n_z = len(profile_zr)
    for r in range(n_z - 1):
        for s in range(segs):
            faces.append(bm.faces.new((outer_rings[r][s], outer_rings[r][s + 1], outer_rings[r + 1][s + 1], outer_rings[r + 1][s])))
            faces.append(bm.faces.new((inner_rings[r][s + 1], inner_rings[r][s], inner_rings[r + 1][s], inner_rings[r + 1][s + 1])))
        # Left & right side walls
        faces.append(bm.faces.new((inner_rings[r][0], outer_rings[r][0], outer_rings[r + 1][0], inner_rings[r + 1][0])))
        faces.append(bm.faces.new((outer_rings[r][segs], inner_rings[r][segs], inner_rings[r + 1][segs], outer_rings[r + 1][segs])))

    # Front and rear end caps
    for s in range(segs):
        faces.append(bm.faces.new((outer_rings[0][s + 1], outer_rings[0][s], inner_rings[0][s], inner_rings[0][s + 1])))
        faces.append(bm.faces.new((outer_rings[-1][s], outer_rings[-1][s + 1], inner_rings[-1][s + 1], inner_rings[-1][s])))

    tag_faces_color(faces, col_rgb, col_layer)
    return faces


def add_torus_z(bm, tz, major_r, minor_r, maj_segs=24, min_segs=8, col_rgb=COL_WHITE, col_layer=None, center_xy=(0.0, 0.0), rot_three=(0.0, 0.0, 0.0)):
    """Adds a torus centered at Three.js (cx, cy, tz) lying in the Three.js XY plane (axis along Z)."""
    cx, cy = center_xy
    rot_m = Euler((rot_three[0], -rot_three[2], rot_three[1]), "XYZ").to_matrix().to_4x4()
    trans_m = Matrix.Translation(to_bl(cx, cy, tz)) @ rot_m
    rings = []
    for i in range(maj_segs):
        phi = (i / maj_segs) * math.tau
        cp, sp = math.cos(phi), math.sin(phi)
        ring = []
        for j in range(min_segs):
            th = (j / min_segs) * math.tau
            r = major_r + minor_r * math.cos(th)
            # Local Three.js (cp*r, sp*r, minor_r*sin(th)) -> Blender (cp*r, -minor_r*sin(th), sp*r)
            p_bl = to_bl(cp * r, sp * r, minor_r * math.sin(th))
            ring.append(bm.verts.new(trans_m @ p_bl))
        rings.append(ring)
    faces = []
    for i in range(maj_segs):
        ni = (i + 1) % maj_segs
        for j in range(min_segs):
            nj = (j + 1) % min_segs
            faces.append(bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj])))
    if col_layer is not None:
        tag_faces_color(faces, col_rgb, col_layer)
    return faces


def add_cylinder_between(bm, p0_three, p1_three, r0, r1, segs=10, col_rgb=COL_WHITE, col_layer=None):
    """Adds a solid capped tapered cylinder between two Three.js points."""
    a = to_bl(*p0_three)
    b = to_bl(*p1_three)
    axis = b - a
    length = axis.length
    if length < 1e-5:
        return []
    z_dir = axis / length
    up = Vector((0.0, 0.0, 1.0)) if abs(z_dir.z) < 0.92 else Vector((1.0, 0.0, 0.0))
    x_dir = up.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    ring0 = []
    ring1 = []
    for i in range(segs):
        ang = (i / segs) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        ring0.append(bm.verts.new(a + (x_dir * ca + y_dir * sa) * r0))
        ring1.append(bm.verts.new(b + (x_dir * ca + y_dir * sa) * r1))

    faces = []
    for i in range(segs):
        ni = (i + 1) % segs
        faces.append(bm.faces.new((ring0[i], ring0[ni], ring1[ni], ring1[i])))
    faces.append(bm.faces.new(list(reversed(ring0))))
    faces.append(bm.faces.new(ring1))
    if col_layer is not None:
        tag_faces_color(faces, col_rgb, col_layer)
    return faces


def add_beveled_box_three(bm, size_three, loc_three, rot_three=(0.0, 0.0, 0.0), bevel_w=0.01, bevel_segs=1, col_rgb=COL_WHITE, col_layer=None, euler_order="XYZ"):
    """Adds a beveled box specified in Three.js coordinates (size_x, size_y, size_z), (tx, ty, tz), Euler(rx, ry, rz)."""
    # Build in local space, rotate in Three.js euler_order, then map to Blender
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

    eul = Euler(rot_three, euler_order).to_matrix()
    tx0, ty0, tz0 = loc_three
    for v in verts:
        p = eul @ v.co
        v.co = to_bl(p.x + tx0, p.y + ty0, p.z + tz0)

    faces = list({f for v in verts if v.is_valid for f in v.link_faces if f.is_valid})
    if col_layer is not None:
        tag_faces_color(faces, col_rgb, col_layer)
    return faces


def add_extruded_poly_three(bm, pts_2d, depth, plane="XZ", offset_axis=0.0, bevel_w=0.025, bevel_segs=2, transform_fn=None, col_rgb=COL_WHITE, col_layer=None):
    """
    Creates a beveled 3D solid by extruding a 2D polygon in Three.js space.
      plane='XZ': pts are (tx, tz), extruded along ty centered around offset_axis
      plane='YZ': pts are (tz, ty), extruded along tx centered around offset_axis
      plane='XY': pts are (tx, ty), extruded along tz centered around offset_axis
    """
    half_d = depth * 0.5
    front_verts = []
    back_verts = []

    def pt_to_three(u, v, w):
        if plane == "XZ":
            p = Vector((u, offset_axis + w, v))
        elif plane == "YZ":
            p = Vector((offset_axis + w, v, u))
        else:
            p = Vector((u, v, offset_axis + w))
        if transform_fn is not None:
            p = transform_fn(p)
        return p

    for u, v in pts_2d:
        front_verts.append(bm.verts.new(to_bl(*pt_to_three(u, v, half_d))))
        back_verts.append(bm.verts.new(to_bl(*pt_to_three(u, v, -half_d))))

    new_faces = []
    n = len(pts_2d)
    for i in range(n):
        ni = (i + 1) % n
        new_faces.append(bm.faces.new((front_verts[i], front_verts[ni], back_verts[ni], back_verts[i])))
    new_faces.append(bm.faces.new(front_verts))
    new_faces.append(bm.faces.new(list(reversed(back_verts))))

    all_verts = set(front_verts) | set(back_verts)
    if bevel_w > 0.0:
        edges = list({e for v in all_verts if v.is_valid for e in v.link_edges})
        b_res = bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=bevel_w,
            offset_type="OFFSET",
            segments=bevel_segs,
            profile=0.55,
            affect="EDGES",
            clamp_overlap=True,
        )
        all_verts = {v for v in (all_verts | set(b_res.get("verts", []))) if v.is_valid}

    faces = list({f for v in all_verts if v.is_valid for f in v.link_faces if f.is_valid})
    if col_layer is not None:
        tag_faces_color(faces, col_rgb, col_layer)
    return faces


def finalize_pod_part(name, bm, col_layer, smooth=True, bake_ao=True, ao_strength=0.42, uv_scale=1.2):
    """Recalculates normals, creates clean UVs, bakes vertex AO * livery color into COLOR_0."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()

    # Triplanar UVs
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

    # Extract per-face colors before converting to mesh
    face_cols = []
    for f in bm.faces:
        raw = f[col_layer]
        if raw:
            text = raw.decode("ascii") if isinstance(raw, (bytes, bytearray)) else str(raw)
            parts = text.split(",")
            face_cols.append((float(parts[0]), float(parts[1]), float(parts[2])))
        else:
            face_cols.append((1.0, 1.0, 1.0))

    # Raycast BVH AO per vertex
    v_ao = [1.0] * len(bm.verts)
    if bake_ao and len(bm.verts) > 0:
        bvh = BVHTree.FromBMesh(bm)
        ray_count = 24
        golden = math.pi * (3.0 - math.sqrt(5.0))
        hemi_dirs = []
        for i in range(ray_count):
            z = (i + 0.5) / ray_count
            r = math.sqrt(max(0.0, 1.0 - z * z))
            theta = golden * i
            hemi_dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))

        max_dist = 0.65
        eps = 0.004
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
                    occ += 1.0 - (hit_dist / max_dist) * 0.45
            ao = 1.0 - ao_strength * (occ / ray_count)
            v_ao[idx] = max(0.42, min(1.0, ao))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    if col_layer is not None:
        # Store linear RGB * AO in FLOAT_COLOR so glTF exports accurate vertex colors
        col_attr = mesh.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")
        for pi, poly in enumerate(mesh.polygons):
            r, g, b = face_cols[pi] if pi < len(face_cols) else (1.0, 1.0, 1.0)
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                a = v_ao[vi]
                col_attr.data[li].color = (r * a, g * a, b * a, 1.0)

    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ==============================================================================
# 1. ENGINE NACELLES (LEFT & RIGHT) + NOZZLE + TAIL SPIKE + BELLY DRUM + FLAP
# ==============================================================================

def build_engine_parts(side_sign, suffix):
    objs = []

    # --- A. Engine Metallic Core + Copper Induction Bay + Truss Frame + Pylon + Emitter ---
    bm_m = bmesh.new()
    cl_m = bm_m.faces.layers.string.new("col")

    # Sculpted brushed-titanium multi-stage inner compressor barrel (with subtle heat-blued aft gradient!)
    barrel_profile = [
        (-3.20, 0.01),
        (-3.16, 0.44),
        (-2.72, 0.465),
        (-2.54, 0.365),
        (-1.18, 0.365),
        (-1.00, 0.455),
        (-0.40, 0.452),
        (-0.12, 0.39),
        (-0.12, 0.01),
    ]

    def barrel_col(tz):
        if tz > -0.45:
            return COL_TITANIUM_SCORCH
        if tz > -0.95:
            return COL_TITANIUM_HEAT
        return COL_TITANIUM

    add_lathe_z(bm_m, barrel_profile, segs=24, cap_ends=True, color_fn=barrel_col, col_layer=cl_m)

    # 5 Gleaming Copper Thermal-Transfer Induction Coils in open mid-bay
    for k in range(5):
        add_torus_z(bm_m, -2.42 + k * 0.27, 0.425, 0.039, maj_segs=22, min_segs=8, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_m)

    # 4 Axial Dark-Gunmetal Structural Truss Roll-Rails + End Bulkheads + Intake Bezel
    for ang in (0.22, -0.22, math.pi - 0.22, math.pi + 0.22):
        rx, ry = math.cos(ang) * 0.48, math.sin(ang) * 0.48
        add_cylinder_between(bm_m, (rx, ry, -2.80), (rx, ry, -0.92), 0.029, 0.029, segs=8, col_rgb=COL_GUNMETAL, col_layer=cl_m)

    for z_bulk in (-2.58, -1.14):
        add_torus_z(bm_m, z_bulk, 0.468, 0.034, maj_segs=24, min_segs=8, col_rgb=COL_GUNMETAL, col_layer=cl_m)

    # Heavy beveled outer intake bezel ring + burnished copper structural collars
    add_torus_z(bm_m, -3.12, 0.482, 0.072, maj_segs=28, min_segs=10, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    add_torus_z(bm_m, -2.86, 0.512, 0.025, maj_segs=24, min_segs=8, col_rgb=COL_COPPER, col_layer=cl_m)
    add_torus_z(bm_m, -0.42, 0.462, 0.025, maj_segs=24, min_segs=8, col_rgb=COL_COPPER, col_layer=cl_m)

    # 3 compact lower cowling titanium guide vanes
    for v in range(3):
        vang = -math.pi * 0.5 + (v - 1) * 0.55
        add_beveled_box_three(
            bm_m,
            (0.14, 0.028, 0.36),
            (math.cos(vang) * 0.535, math.sin(vang) * 0.535, -3.14),
            rot_three=(0.0, 0.0, vang - math.pi * 0.5),
            bevel_w=0.005,
            col_rgb=COL_TITANIUM,
            col_layer=cl_m,
        )

    # Shrouded inner plasma emitter dish + copper focus ring at (-sideSign * 0.47, 0, -2.25)
    ex = -side_sign * 0.47
    add_cylinder_between(bm_m, (ex - side_sign * 0.07, 0.0, -2.25), (ex + side_sign * 0.07, 0.0, -2.25), 0.17, 0.23, segs=14, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    add_torus_z(bm_m, -2.25, 0.19, 0.022, maj_segs=18, min_segs=6, col_rgb=COL_COPPER, col_layer=cl_m, center_xy=(ex - side_sign * 0.04, 0.0), rot_three=(0.0, math.pi * 0.5, 0.0))

    # Sculpted top-rear tether pylon saddle, twin cheek plates, gimbal yoke & copper pivot pin
    px, py, pz = -side_sign * 0.14, 0.47, -1.06
    add_beveled_box_three(bm_m, (0.25, 0.085, 0.58), (px, py, pz), bevel_w=0.014, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    for cs in (-1, 1):
        add_beveled_box_three(bm_m, (0.044, 0.17, 0.36), (px + cs * 0.086, py + 0.088, pz - 0.02), bevel_w=0.008, col_rgb=COL_TITANIUM, col_layer=cl_m)
    add_cylinder_between(bm_m, (px, py + 0.125, pz - 0.05), (px, py + 0.125, pz + 0.17), 0.074, 0.068, segs=12, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    add_cylinder_between(bm_m, (px - 0.13, py + 0.125, pz), (px + 0.13, py + 0.125, pz), 0.032, 0.032, segs=10, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_m)
    add_cylinder_between(bm_m, (px, py + 0.125, pz + 0.11), (px, py + 0.125, pz + 0.28), 0.066, 0.048, segs=12, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    add_torus_z(bm_m, pz + 0.24, 0.056, 0.012, maj_segs=14, min_segs=6, col_rgb=COL_COPPER, col_layer=cl_m, center_xy=(px, py + 0.125))

    objs.append(finalize_pod_part(f"engine_metal_{suffix}", bm_m, cl_m, smooth=True, bake_ao=True, ao_strength=0.45))

    # --- B. Engine Sculpted Split Viper Armor Cowling (Satin Painted Finish) ---
    bm_a = bmesh.new()
    cl_a = bm_a.faces.layers.string.new("col")

    # Thick chamfered dorsal Viper-slate armor spine (top arc around +Y = pi/2)
    dorsal_prof = [
        (-2.96, 0.495),
        (-2.68, 0.526),
        (-0.92, 0.526),
        (-0.34, 0.486),
    ]
    add_curved_armor_shell(bm_a, dorsal_prof, thickness=0.038, segs=14, start_ang=math.pi * 0.24, sweep_ang=math.pi * 0.52, col_rgb=COL_CABIN_SLATE, col_layer=cl_a)

    # Thick chamfered dark-slate ventral chin fairing (bottom arc around -Y = -pi/2)
    chin_prof = [
        (-2.88, 0.482),
        (-1.32, 0.506),
        (-0.55, 0.468),
    ]
    add_curved_armor_shell(bm_a, chin_prof, thickness=0.034, segs=12, start_ang=-math.pi * 0.74, sweep_ang=math.pi * 0.48, col_rgb=COL_DARK_SLATE, col_layer=cl_a)

    # Racing-orange dorsal hood spine + recessed inner intake collar + pylon trim + cobalt flank slash
    add_beveled_box_three(bm_a, (0.21, 0.048, 1.82), (0.0, 0.548, -1.78), bevel_w=0.012, col_rgb=COL_ORANGE, col_layer=cl_a)
    add_torus_z(bm_a, -3.20, 0.452, 0.030, maj_segs=26, min_segs=8, col_rgb=COL_ORANGE, col_layer=cl_a)
    add_beveled_box_three(bm_a, (0.088, 0.042, 1.02), (side_sign * 0.225, 0.512, -2.12), rot_three=(0.0, 0.0, -side_sign * 0.36), bevel_w=0.008, col_rgb=COL_BLUE, col_layer=cl_a)
    add_beveled_box_three(bm_a, (0.026, 0.078, 0.26), (px + side_sign * 0.118, py + 0.06, pz - 0.03), bevel_w=0.005, col_rgb=COL_ORANGE, col_layer=cl_a)

    objs.append(finalize_pod_part(f"engine_armor_{suffix}", bm_a, cl_a, smooth=True, bake_ao=True, ao_strength=0.40))

    # --- C. Sculpted Cradled Ventral Fuel Drum (local to bellyGroup at (0, -0.52, -2.05)) ---
    bm_b = bmesh.new()
    cl_b = bm_b.faces.layers.string.new("col")
    belly_prof = [
        (-0.92, 0.01),
        (-0.70, 0.22),
        (-0.52, 0.245),
        (0.52, 0.245),
        (0.78, 0.185),
        (0.92, 0.01),
    ]
    add_lathe_z(bm_b, belly_prof, segs=18, cap_ends=True, color_fn=lambda _: COL_DARK_SLATE, col_layer=cl_b)
    for zs in (-0.43, 0.39):
        add_torus_z(bm_b, zs, 0.256, 0.025, maj_segs=18, min_segs=6, col_rgb=COL_COPPER, col_layer=cl_b)
    add_cylinder_between(bm_b, (side_sign * 0.24, -0.04, 0.40), (side_sign * 0.24, 0.40, 0.40), 0.024, 0.024, segs=8, col_rgb=COL_COPPER, col_layer=cl_b)
    add_beveled_box_three(bm_b, (0.08, 0.04, 0.85), (0.0, -0.245, -0.02), bevel_w=0.008, col_rgb=COL_ORANGE, col_layer=cl_b)
    objs.append(finalize_pod_part(f"engine_belly_{suffix}", bm_b, cl_b, smooth=True, bake_ao=True, ao_strength=0.38))

    return objs


def build_shared_engine_parts():
    objs = []

    # 1. Sculpted 18-petal interlocking vectoring iris nozzle (uses heat-reactive nozzleMat!)
    bm_n = bmesh.new()
    cl_n = bm_n.faces.layers.string.new("col")
    for i in range(18):
        ang = (i / 18.0) * math.tau
        rad = 0.386 if i % 2 == 0 else 0.356
        # Overlapping tangential feather petal pitched gently inward toward rear axis
        add_beveled_box_three(
            bm_n,
            (0.128, 0.034, 0.46),
            (math.cos(ang) * rad, math.sin(ang) * rad, 0.05),
            rot_three=(0.21, 0.0, ang - math.pi * 0.5),
            bevel_w=0.006,
            col_rgb=COL_WHITE,
            col_layer=cl_n,
            euler_order="ZYX",
        )
    objs.append(finalize_pod_part("engine_nozzle", bm_n, cl_n, smooth=False, bake_ao=True, ao_strength=0.36))

    # 2. Sculpted shock-cone tail spike (uses heat-reactive tailSpikeMat!)
    bm_ts = bmesh.new()
    cl_ts = bm_ts.faces.layers.string.new("col")
    add_lathe_z(
        bm_ts,
        [(-0.12, 0.22), (0.04, 0.20), (0.20, 0.145), (0.62, 0.005)],
        segs=18,
        cap_ends=True,
        color_fn=lambda _: COL_WHITE,
        col_layer=cl_ts,
    )
    objs.append(finalize_pod_part("engine_tail_spike", bm_ts, cl_ts, smooth=True, bake_ao=True, ao_strength=0.30))

    # 3. Canonical Sculpted Airbrake Scoop Flap (12 o'clock orientation, width=0.48, extends along -Z from 0..-1.82)
    bm_f = bmesh.new()
    cl_f = bm_f.faces.layers.string.new("col")
    hw = 0.24
    # Tapered beveled scoop blade in XZ plane (tx, tz)
    flap_pts = [
        (-hw, 0.0),
        (-hw * 0.78, -1.50),
        (0.0, -1.82),
        (hw * 0.78, -1.50),
        (hw, 0.0),
    ]
    add_extruded_poly_three(bm_f, flap_pts, depth=0.046, plane="XZ", offset_axis=0.0, bevel_w=0.012, bevel_segs=2, col_rgb=COL_CABIN_SLATE, col_layer=cl_f)
    # Recessed brushed-titanium center structural rib
    add_beveled_box_three(bm_f, (0.21, 0.064, 0.92), (0.0, 0.0, -0.78), bevel_w=0.009, col_rgb=COL_TITANIUM, col_layer=cl_f)
    # Racing-orange tip aero plate
    add_beveled_box_three(bm_f, (0.30, 0.070, 0.34), (0.0, 0.0, -1.42), bevel_w=0.009, col_rgb=COL_ORANGE, col_layer=cl_f)
    # Copper hydraulic actuator piston under blade
    add_cylinder_between(bm_f, (0.0, -0.056, -0.02), (0.0, -0.056, -0.74), 0.026, 0.026, segs=8, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_f)
    objs.append(finalize_pod_part("engine_flap", bm_f, cl_f, smooth=True, bake_ao=True, ao_strength=0.36))

    return objs


# ==============================================================================
# 2. STEALTH INTERCEPTOR COCKPIT POD (HULL + CANOPY + CHEEKS + TETHER ARMS)
# ==============================================================================

def build_cockpit_parts():
    objs = []

    # --- A. Sculpted Stealth Interceptor Fuselage + V-Tail Fins + Swallowtail Shroud (Painted Satin) ---
    bm_s = bmesh.new()
    cl_s = bm_s.faces.layers.string.new("col")

    # 1. Main beveled stealth-fighter fuselage hull (y ~ -0.06 .. +0.18)
    hull_pts = [
        (0.0, -1.56),
        (0.24, -1.02),
        (0.46, -0.34),
        (0.48, 0.42),
        (0.32, 1.04),
        (0.22, 1.28),
        (-0.22, 1.28),
        (-0.32, 1.04),
        (-0.48, 0.42),
        (-0.46, -0.34),
        (-0.24, -1.02),
    ]
    add_extruded_poly_three(bm_s, hull_pts, depth=0.22, plane="XZ", offset_axis=0.05, bevel_w=0.065, bevel_segs=3, col_rgb=COL_SILVER, col_layer=cl_s)

    # 2. Sculpted beveled upper nose deck + orange chevron + twin cobalt stripes + dusty lower skirts
    nose_pts = [
        (0.0, -1.46),
        (0.21, -0.95),
        (0.34, -0.44),
        (-0.34, -0.44),
        (-0.21, -0.95),
    ]
    add_extruded_poly_three(bm_s, nose_pts, depth=0.05, plane="XZ", offset_axis=0.225, bevel_w=0.022, bevel_segs=2, col_rgb=COL_CABIN_SLATE, col_layer=cl_s)
    add_beveled_box_three(bm_s, (0.18, 0.036, 0.44), (0.0, 0.272, -1.04), bevel_w=0.008, col_rgb=COL_ORANGE, col_layer=cl_s)

    for s in (-1, 1):
        add_beveled_box_three(bm_s, (0.085, 0.026, 0.62), (s * 0.14, 0.268, -0.78), rot_three=(0.0, s * -0.14, 0.0), bevel_w=0.005, col_rgb=COL_BLUE, col_layer=cl_s)
        add_beveled_box_three(bm_s, (0.082, 0.032, 0.32), (s * 0.28, 0.258, -0.46), rot_three=(0.0, s * -0.18, 0.0), bevel_w=0.006, col_rgb=COL_ORANGE, col_layer=cl_s)
        add_beveled_box_three(bm_s, (0.062, 0.075, 1.38), (s * 0.46, -0.055, 0.12), rot_three=(0.0, s * -0.04, 0.0), bevel_w=0.010, col_rgb=COL_DUST, col_layer=cl_s)

    # 3. Sculpted beveled dorsal spine fairing (YZ profile: (tz, ty), extruded along X)
    spine_pts = [
        (0.42, 0.14),
        (1.24, 0.14),
        (1.24, 0.22),
        (0.68, 0.46),
        (0.46, 0.52),
        (0.42, 0.20),
    ]
    add_extruded_poly_three(bm_s, spine_pts, depth=0.34, plane="YZ", offset_axis=0.0, bevel_w=0.042, bevel_segs=3, col_rgb=COL_CABIN_SLATE, col_layer=cl_s)
    add_beveled_box_three(bm_s, (0.22, 0.038, 0.48), (0.0, 0.445, 0.78), rot_three=(0.38, 0.0, 0.0), bevel_w=0.008, col_rgb=COL_ORANGE, col_layer=cl_s)
    for s in (-1, 1):
        add_beveled_box_three(bm_s, (0.08, 0.030, 0.58), (s * 0.13, 0.388, 0.90), rot_three=(0.38, 0.0, 0.0), bevel_w=0.005, col_rgb=COL_BLUE, col_layer=cl_s)

    # 4. Sculpted Twin Canted V-Tail Upper Stabilizer Fins & Lower Ventral Fins
    u_fin_pts = [(0.0, 0.0), (0.68, 0.0), (0.92, 0.72), (0.62, 0.72)]
    l_fin_pts = [(0.0, 0.0), (0.46, 0.0), (0.62, -0.34), (0.38, -0.34)]

    for s in (-1, 1):
        u_rot = Euler((0.0, s * -0.04, s * -0.38), "XYZ").to_matrix()
        u_pos = Vector((s * 0.25, 0.18, 0.56))
        add_extruded_poly_three(
            bm_s, u_fin_pts, depth=0.038, plane="YZ", offset_axis=0.0, bevel_w=0.012, bevel_segs=2,
            transform_fn=lambda p, m=u_rot, o=u_pos: (m @ p) + o, col_rgb=COL_SILVER, col_layer=cl_s,
        )
        # Orange tip & blue leading stripe & dusty root
        for bsz, bloc, brot, bcol in (
            ((0.068, 0.16, 0.30), (0.0, 0.62, 0.74), (0.0, 0.0, 0.0), COL_ORANGE),
            ((0.066, 0.52, 0.13), (0.0, 0.30, 0.39), (0.62, 0.0, 0.0), COL_BLUE),
            ((0.072, 0.11, 0.56), (0.0, 0.05, 0.34), (0.0, 0.0, 0.0), COL_DUST),
        ):
            p_world = (u_rot @ Vector(bloc)) + u_pos
            add_beveled_box_three(bm_s, bsz, (p_world.x, p_world.y, p_world.z), rot_three=(brot[0], s * -0.04, s * -0.38), bevel_w=0.008, col_rgb=bcol, col_layer=cl_s)

        l_rot = Euler((0.0, 0.0, s * 0.42), "XYZ").to_matrix()
        l_pos = Vector((s * 0.26, -0.08, 0.68))
        add_extruded_poly_three(
            bm_s, l_fin_pts, depth=0.030, plane="YZ", offset_axis=0.0, bevel_w=0.009, bevel_segs=2,
            transform_fn=lambda p, m=l_rot, o=l_pos: (m @ p) + o, col_rgb=COL_CABIN_SLATE, col_layer=cl_s,
        )
        p_lw = (l_rot @ Vector((0.0, -0.17, 0.34))) + l_pos
        add_beveled_box_three(bm_s, (0.052, 0.24, 0.11), (p_lw.x, p_lw.y, p_lw.z), rot_three=(-0.46, 0.0, s * 0.42), bevel_w=0.006, col_rgb=COL_ORANGE, col_layer=cl_s)

    # 5. Split Swallowtail Rear Shroud Prongs
    prong_pts = [(0.11, 1.22), (0.26, 1.20), (0.24, 1.48), (0.17, 1.59), (0.11, 1.53)]
    for s in (-1, 1):
        ordered = [(s * x, z) for x, z in (prong_pts if s > 0 else reversed(prong_pts))]
        add_extruded_poly_three(bm_s, ordered, depth=0.11, plane="XZ", offset_axis=0.05, bevel_w=0.022, bevel_segs=2, col_rgb=COL_CABIN_SLATE, col_layer=cl_s)
        add_beveled_box_three(bm_s, (0.056, 0.028, 0.24), (s * 0.20, 0.138, 1.42), rot_three=(0.0, s * -0.16, 0.0), bevel_w=0.006, col_rgb=COL_ORANGE, col_layer=cl_s)

    objs.append(finalize_pod_part("cockpit_hull_satin", bm_s, cl_s, smooth=True, bake_ao=True, ao_strength=0.38))

    # --- B. Sculpted Cockpit Metallic Hardware (Belly Chine, Canopy Bows, Damper Bay, Repulsor Housing) ---
    bm_m = bmesh.new()
    cl_m = bm_m.faces.layers.string.new("col")

    # Dark gunmetal lower belly chine
    belly_pts = [
        (0.0, -1.40), (0.20, -0.92), (0.37, -0.28), (0.38, 0.40),
        (0.24, 1.02), (0.16, 1.20), (-0.16, 1.20), (-0.24, 1.02),
        (-0.38, 0.40), (-0.37, -0.28), (-0.20, -0.92),
    ]
    add_extruded_poly_three(bm_m, belly_pts, depth=0.12, plane="XZ", offset_axis=-0.15, bevel_w=0.04, bevel_segs=2, col_rgb=COL_GUNMETAL, col_layer=cl_m)

    # Canopy sill ring & twin structural canopy frame arches (elliptical in XZ)
    sill_segs = 32
    sill_min = 8
    sill_rings = []
    for i in range(sill_segs):
        phi = (i / sill_segs) * math.tau
        cp, sp = math.cos(phi), math.sin(phi)
        cx, cz = cp * 0.30, sp * 0.64 - 0.02
        nx, nz = cp / 0.30, sp / 0.64
        nlen = math.hypot(nx, nz) or 1.0
        nx /= nlen
        nz /= nlen
        ring = []
        for j in range(sill_min):
            th = (j / sill_min) * math.tau
            rad = 0.032
            p = to_bl(cx + nx * rad * math.cos(th), 0.245 + rad * math.sin(th), cz + nz * rad * math.cos(th))
            ring.append(bm_m.verts.new(p))
        sill_rings.append(ring)
    sill_faces = []
    for i in range(sill_segs):
        ni = (i + 1) % sill_segs
        for j in range(sill_min):
            nj = (j + 1) % sill_min
            sill_faces.append(bm_m.faces.new((sill_rings[i][j], sill_rings[ni][j], sill_rings[ni][nj], sill_rings[i][nj])))
    tag_faces_color(sill_faces, COL_GUNMETAL, cl_m)

    # Front & rear canopy framing bows
    for bow_z, tilt_x, rx, ry in ((-0.22, -0.26, 0.302, 0.398), (0.22, 0.20, 0.298, 0.382)):
        bow_segs = 18
        bow_min = 7
        rings = []
        ct, st = math.cos(tilt_x), math.sin(tilt_x)
        for i in range(bow_segs + 1):
            phi = (i / bow_segs) * math.pi
            cp, sp = math.cos(phi), math.sin(phi)
            lx, ly, lz = cp * rx, sp * ry, 0.0
            # Rotate around X by tilt_x
            ry2 = ly * ct - lz * st
            rz2 = ly * st + lz * ct
            # Normal along arch
            nx, ny = cp, sp
            ny2 = ny * ct
            nz2 = ny * st
            ring = []
            for j in range(bow_min):
                th = (j / bow_min) * math.tau
                r_tube = 0.022
                # Radial + tangent-Z offsets
                ox = lx + nx * r_tube * math.cos(th)
                oy = 0.24 + ry2 + ny2 * r_tube * math.cos(th) - st * r_tube * math.sin(th)
                oz = bow_z + rz2 + nz2 * r_tube * math.cos(th) + ct * r_tube * math.sin(th)
                ring.append(bm_m.verts.new(to_bl(ox, oy, oz)))
            rings.append(ring)
        bfaces = []
        for i in range(bow_segs):
            for j in range(bow_min):
                nj = (j + 1) % bow_min
                bfaces.append(bm_m.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][nj], rings[i][nj])))
        tag_faces_color(bfaces, COL_GUNMETAL, cl_m)

    # Copper center ridge rail along dorsal deck
    add_beveled_box_three(bm_m, (0.056, 0.040, 0.66), (0.0, 0.435, 0.88), rot_three=(0.38, 0.0, 0.0), bevel_w=0.008, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_m)

    # Recessed stern bulkhead, under-prong aero strakes, horizontal inertial damper drum & copper ribs
    add_beveled_box_three(bm_m, (0.30, 0.17, 0.09), (0.0, 0.05, 1.335), bevel_w=0.012, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    for s in (-1, 1):
        add_beveled_box_three(bm_m, (0.026, 0.056, 0.22), (s * 0.185, -0.045, 1.42), rot_three=(0.0, s * -0.12, 0.0), bevel_w=0.005, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    add_cylinder_between(bm_m, (-0.095, 0.05, 1.455), (0.095, 0.05, 1.455), 0.048, 0.048, segs=16, col_rgb=COL_GUNMETAL, col_layer=cl_m)
    for s in (-1, 1):
        add_cylinder_between(bm_m, (s * 0.071, 0.05, 1.455), (s * 0.093, 0.05, 1.455), 0.056, 0.056, segs=14, col_rgb=COL_TITANIUM, col_layer=cl_m)
        add_torus_z(bm_m, 1.455, 0.051, 0.009, maj_segs=16, min_segs=6, col_rgb=COL_COPPER, col_layer=cl_m, center_xy=(s * 0.042, 0.05), rot_three=(0.0, math.pi * 0.5, 0.0))

    # Under-belly repulsor emitter housing ring at (0, -0.23, 0.08)
    add_cylinder_between(bm_m, (0.0, -0.258, 0.08), (0.0, -0.202, 0.08), 0.23, 0.21, segs=18, col_rgb=COL_GUNMETAL, col_layer=cl_m)

    objs.append(finalize_pod_part("cockpit_hull_metal", bm_m, cl_m, smooth=True, bake_ao=True, ao_strength=0.42))

    # --- C. Sculpted Mirror-Tinted Fighter Canopy Dome (uses hudGlass MeshPhysicalMaterial) ---
    bm_c = bmesh.new()
    cl_c = bm_c.faces.layers.string.new("col")
    lat_segs = 14
    lon_segs = 28
    rings = []
    for r in range(lat_segs):
        # Elevation angle from base (0) to near-apex (pi/2)
        el = (r / lat_segs) * (math.pi * 0.48)
        ce, se = math.cos(el), math.sin(el)
        ring = []
        for i in range(lon_segs):
            az = (i / lon_segs) * math.tau
            tx = math.cos(az) * ce * 0.34 * 0.86
            ty = 0.24 + se * 0.34 * 1.16
            tz = -0.02 + math.sin(az) * ce * 0.34 * 1.86
            ring.append(bm_c.verts.new(to_bl(tx, ty, tz)))
        rings.append(ring)
    apex = bm_c.verts.new(to_bl(0.0, 0.24 + 0.34 * 1.16, -0.02))
    for r in range(lat_segs - 1):
        for i in range(lon_segs):
            ni = (i + 1) % lon_segs
            bm_c.faces.new((rings[r][i], rings[r][ni], rings[r + 1][ni], rings[r + 1][i]))
    for i in range(lon_segs):
        ni = (i + 1) % lon_segs
        bm_c.faces.new((rings[-1][i], rings[-1][ni], apex))
    objs.append(finalize_pod_part("cockpit_canopy", bm_c, cl_c, smooth=True, bake_ao=False))

    # --- D. Detachable Side Intake Cheeks (local to cockpitLeftWingGroup / cockpitRightWingGroup) ---
    cheek_prof = [(-0.08, -0.10), (0.08, -0.10), (0.10, 0.06), (0.04, 0.11), (-0.08, 0.10)]
    for s, sfx in ((-1, "l"), (1, "r")):
        bm_ck = bmesh.new()
        cl_ck = bm_ck.faces.layers.string.new("col")
        rot_ck = Euler((0.0, s * -0.05, s * -0.18), "XYZ").to_matrix()
        pts = [(s * x, y) for x, y in (cheek_prof if s > 0 else reversed(cheek_prof))]
        add_extruded_poly_three(
            bm_ck, pts, depth=0.84, plane="XY", offset_axis=0.0, bevel_w=0.026, bevel_segs=2,
            transform_fn=lambda p, m=rot_ck: m @ p, col_rgb=COL_CABIN_SLATE, col_layer=cl_ck,
        )
        # Intake throat + 3 copper louvers + orange plate + blue stripe + dusty lower lip
        add_beveled_box_three(bm_ck, (0.12, 0.14, 0.065), (s * 0.02, 0.0, -0.44), rot_three=(0.0, 0.0, s * -0.18), bevel_w=0.006, col_rgb=COL_GUNMETAL, col_layer=cl_ck)
        for v in (-1, 0, 1):
            add_beveled_box_three(bm_ck, (0.11, 0.016, 0.05), (s * 0.02, v * 0.036, -0.455), rot_three=(0.0, 0.0, s * -0.18), bevel_w=0.003, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_ck)
        add_beveled_box_three(bm_ck, (0.044, 0.086, 0.52), (s * 0.108, 0.042, -0.06), rot_three=(0.0, 0.0, s * -0.18), bevel_w=0.008, col_rgb=COL_ORANGE, col_layer=cl_ck)
        add_beveled_box_three(bm_ck, (0.038, 0.066, 0.34), (s * 0.106, -0.032, 0.22), rot_three=(0.0, 0.0, s * -0.18), bevel_w=0.006, col_rgb=COL_BLUE, col_layer=cl_ck)
        add_beveled_box_three(bm_ck, (0.052, 0.046, 0.78), (s * 0.095, -0.095, 0.02), rot_three=(0.0, 0.0, s * -0.18), bevel_w=0.007, col_rgb=COL_DUST, col_layer=cl_ck)
        objs.append(finalize_pod_part(f"cockpit_cheek_{sfx}", bm_ck, cl_ck, smooth=True, bake_ao=True, ao_strength=0.38))

        # --- E. Detachable Tether Clevis Yoke Arms (local to cockpitLeftArmGroup / cockpitRightArmGroup) ---
        bm_arm = bmesh.new()
        cl_arm = bm_arm.faces.layers.string.new("col")
        add_beveled_box_three(bm_arm, (0.14, 0.12, 0.24), (0.0, 0.0, 0.0), bevel_w=0.016, col_rgb=COL_GUNMETAL, col_layer=cl_arm)
        for jaw in (-1, 1):
            add_beveled_box_three(bm_arm, (0.034, 0.11, 0.18), (jaw * 0.052, 0.0, -0.14), bevel_w=0.006, col_rgb=COL_TITANIUM, col_layer=cl_arm)
        add_cylinder_between(bm_arm, (-0.085, 0.0, -0.15), (0.085, 0.0, -0.15), 0.026, 0.026, segs=10, col_rgb=COL_COPPER_BRIGHT, col_layer=cl_arm)
        add_cylinder_between(bm_arm, (0.0, 0.0, -0.15), (0.0, 0.0, -0.295), 0.060, 0.044, segs=12, col_rgb=COL_GUNMETAL, col_layer=cl_arm)
        add_torus_z(bm_arm, -0.26, 0.052, 0.011, maj_segs=14, min_segs=6, col_rgb=COL_COPPER, col_layer=cl_arm)
        for ps in (-1, 1):
            add_cylinder_between(bm_arm, (ps * 0.035, -0.058, -0.12), (ps * 0.035, -0.058, -0.24), 0.022, 0.018, segs=8, col_rgb=COL_COPPER if ps < 0 else COL_TITANIUM, col_layer=cl_arm)
        objs.append(finalize_pod_part(f"cockpit_arm_{sfx}", bm_arm, cl_arm, smooth=True, bake_ao=True, ao_strength=0.38))

    return objs


def main():
    t0 = time.perf_counter()
    clear_scene()
    objs = []
    objs.extend(build_engine_parts(-1, "l"))
    objs.extend(build_engine_parts(1, "r"))
    objs.extend(build_shared_engine_parts())
    objs.extend(build_cockpit_parts())

    out_path = os.path.join(OUT_DIR, "podracer_parts.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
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
    total_polys = sum(len(o.data.polygons) for o in objs)
    print(f"[POD] Exported {len(objs)} sculpted podracer parts ({total_polys} polys) -> {out_path} ({os.path.getsize(out_path)/1024:.1f} KB) in {time.perf_counter() - t0:.2f}s")
    for o in objs:
        bb = [Vector(c) for c in o.bound_box]
        xs = [p.x for p in bb]
        ys = [p.y for p in bb]
        zs = [p.z for p in bb]
        print(f"  - {o.name:20s}: {len(o.data.polygons):4d} polys | Three.js X:[{min(xs):+.2f},{max(xs):+.2f}] Y:[{min(zs):+.2f},{max(zs):+.2f}] Z:[{-max(ys):+.2f},{-min(ys):+.2f}]")


if __name__ == "__main__":
    main()
