"""
Blender 5.3.1 headless 3D cliff-wall relief sculptor & PBR baker for PodMania.
Builds organic, photorealistic, 100% seamless 512x512 cliff-wall PBR sets
(albedo, roughness, tangent-space normal) for all 7 biomes using:
  - 4D flat-torus domain-warped Cycles Shader Nodes (FBM + RIDGED_MULTIFRACTAL + HYBRID_MULTIFRACTAL)
  - ZERO uniform chicken-wire Voronoi webs — real geological strata, irregular fractured rock blocks,
    organic erosion gullies, basalt organ-pipe ribs, glacial ice shear faces, and Skyway brutalist panels
  - True 3D multi-directional horizon-based Ambient Occlusion & upward ledge catchlight

Coordinate orientation:
  U (horizontal axis) = along canyon wall length
  V (vertical axis)   = elevation (horizontal geological strata run horizontally along U!)

The wall sets in the game now come from bake_terrain_textures.py; running this script again would
overwrite them.

Usage:
  blender --background --python scripts/blender/bake_wall_textures.py
"""
import math
import os
import time
import addon_utils
import bpy
import numpy as np

addon_utils.enable("cycles")

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "textures")
os.makedirs(OUT_DIR, exist_ok=True)

TEX_SIZE = 512
TWO_PI = math.pi * 2.0


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 4
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 0
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.margin = 0
    scene.render.bake.use_clear = True
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    bpy.ops.mesh.primitive_plane_add(size=2.0, location=(0.0, 0.0, 0.0))
    plane = bpy.context.active_object
    plane.name = "WallBakePlane"
    bpy.context.view_layer.objects.active = plane
    plane.select_set(True)
    return plane


def add_torus_4d_coords(nt, uv_socket, radius_u=0.45, radius_v=0.45):
    """
    Maps 2D UV (u, v) onto an anisotropic 4D flat torus:
      X = radius_u * cos(2*pi*u), Y = radius_u * sin(2*pi*u)
      Z = radius_v * cos(2*pi*v), W = radius_v * sin(2*pi*v)
    Changing radius_u vs radius_v produces true seamless anisotropic rock stretching!
    """
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv_socket, sep.inputs["Vector"])

    def trig_pair(val_socket, rad):
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = TWO_PI
        nt.links.new(val_socket, mul.inputs[0])

        c = nt.nodes.new("ShaderNodeMath")
        c.operation = "COSINE"
        nt.links.new(mul.outputs[0], c.inputs[0])

        s = nt.nodes.new("ShaderNodeMath")
        s.operation = "SINE"
        nt.links.new(mul.outputs[0], s.inputs[0])

        cm = nt.nodes.new("ShaderNodeMath")
        cm.operation = "MULTIPLY"
        cm.inputs[1].default_value = rad
        nt.links.new(c.outputs[0], cm.inputs[0])

        sm = nt.nodes.new("ShaderNodeMath")
        sm.operation = "MULTIPLY"
        sm.inputs[1].default_value = rad
        nt.links.new(s.outputs[0], sm.inputs[0])
        return cm.outputs[0], sm.outputs[0]

    tx, ty = trig_pair(sep.outputs["X"], radius_u)
    tz, tw = trig_pair(sep.outputs["Y"], radius_v)

    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(tx, comb.inputs["X"])
    nt.links.new(ty, comb.inputs["Y"])
    nt.links.new(tz, comb.inputs["Z"])
    return comb.outputs["Vector"], tw


def node_math(nt, op, a, b=None):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    if isinstance(a, (int, float)):
        n.inputs[0].default_value = float(a)
    else:
        nt.links.new(a, n.inputs[0])
    if b is not None:
        if isinstance(b, (int, float)):
            n.inputs[1].default_value = float(b)
        else:
            nt.links.new(b, n.inputs[1])
    return n.outputs[0]


def node_noise_4d(
    nt, vec3, w_sock, scale=4.0, detail=7.0, roughness=0.58, distortion=0.0, w_offset=0.0, noise_type="FBM"
):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.noise_dimensions = "4D"
    n.noise_type = noise_type
    n.normalize = True
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = roughness
    n.inputs["Distortion"].default_value = distortion
    nt.links.new(vec3, n.inputs["Vector"])
    if w_offset != 0.0:
        w_sock = node_math(nt, "ADD", w_sock, w_offset)
    nt.links.new(w_sock, n.inputs["W"])
    return n.outputs["Fac"]


def bake_socket_to_numpy(nt, emit_node, img_node, socket, size=TEX_SIZE):
    for link in list(emit_node.inputs["Color"].links):
        nt.links.remove(link)
    nt.links.new(socket, emit_node.inputs["Color"])

    img = bpy.data.images.new(name="WallBakeTmp", width=size, height=size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img_node.image = img
    nt.nodes.active = img_node

    bpy.ops.object.bake(type="EMIT")

    buf = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape((size, size, 4)).copy()
    bpy.data.images.remove(img)
    return arr


def save_array_as_webp(arr_rgba, filepath, quality=88):
    h, w, _ = arr_rgba.shape
    img = bpy.data.images.new(name="WallSaveTmp", width=w, height=h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    clamped = np.clip(arr_rgba, 0.0, 1.0).astype(np.float32)
    clamped[:, :, 3] = 1.0
    img.pixels.foreach_set(clamped.ravel())

    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.quality = quality
    img.save_render(filepath=filepath, scene=scene)
    bpy.data.images.remove(img)


def compute_periodic_horizon_ao(height_2d, relief_scale=32.0, radii=(2, 5, 11, 24)):
    """True 3D multi-directional horizon-based cavity AO + upward-ledge catchlight on periodic relief."""
    h = height_2d.astype(np.float64) * relief_scale
    dirs = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)]
    occ_sum = np.zeros_like(h)

    for dy, dx in dirs:
        step_len = math.hypot(dx, dy)
        max_sin = np.zeros_like(h)
        for r in radii:
            sampled = np.roll(np.roll(h, -dy * r, axis=0), -dx * r, axis=1)
            dh = sampled - h
            dist = r * step_len
            sin_el = np.where(dh > 0.0, dh / np.sqrt(dh * dh + dist * dist), 0.0)
            weight = 1.32 if dy > 0 else (0.70 if dy < 0 else 1.0)
            max_sin = np.maximum(max_sin, sin_el * weight)
        occ_sum += np.clip(max_sin, 0.0, 1.0)

    ao = 1.0 - (occ_sum / len(dirs)) * 0.88
    up_n = np.roll(h, -1, axis=0)
    dn_n = np.roll(h, 1, axis=0)
    ledge_lip = np.clip((dn_n - up_n) * 0.14, 0.0, 1.0)
    return np.clip(ao, 0.34, 1.0).astype(np.float32), ledge_lip.astype(np.float32)


def height_to_normal_rgba(height_2d, strength):
    """Converts periodic float heightfield (row 0 = bottom v=0) to OpenGL tangent-space normals."""
    h = height_2d.astype(np.float64)
    tl = np.roll(np.roll(h, -1, axis=0), 1, axis=1)
    tc = np.roll(h, -1, axis=0)
    tr = np.roll(np.roll(h, -1, axis=0), -1, axis=1)
    ml = np.roll(h, 1, axis=1)
    mr = np.roll(h, -1, axis=1)
    bl = np.roll(np.roll(h, 1, axis=0), 1, axis=1)
    bc = np.roll(h, 1, axis=0)
    br = np.roll(np.roll(h, 1, axis=0), -1, axis=1)

    gx = (3.0 * tr + 10.0 * mr + 3.0 * br) - (3.0 * tl + 10.0 * ml + 3.0 * bl)
    gy = (3.0 * tr + 10.0 * tc + 3.0 * tl) - (3.0 * br + 10.0 * bc + 3.0 * bl)

    k = strength / 32.0
    nx = -gx * k
    ny = -gy * k
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)

    out = np.ones((h.shape[0], h.shape[1], 4), dtype=np.float32)
    out[:, :, 0] = (nx * inv_len * 0.5 + 0.5).astype(np.float32)
    out[:, :, 1] = (ny * inv_len * 0.5 + 0.5).astype(np.float32)
    out[:, :, 2] = (nz * inv_len * 0.5 + 0.5).astype(np.float32)
    return out


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def bake_wall_biome(plane, name, config):
    t0 = time.perf_counter()
    mat = bpy.data.materials.new(name=f"WallMat_{name}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    uv_sock = tex_coord.outputs["UV"]
    img_node = nt.nodes.new("ShaderNodeTexImage")

    plane.data.materials.clear()
    plane.data.materials.append(mat)

    seed = config["seed"]
    # Isotropic 4D torus + Horizontally-stretched strata torus + Vertically-stretched flute/column torus!
    v_iso, w_iso = add_torus_4d_coords(nt, uv_sock, radius_u=0.45, radius_v=0.45)
    v_hband, w_hband = add_torus_4d_coords(nt, uv_sock, radius_u=0.22, radius_v=0.95)
    v_vrib, w_vrib = add_torus_4d_coords(nt, uv_sock, radius_u=0.90, radius_v=0.24)

    # Bake 5 genuinely rocky Cycles 4D multifractal / ridged / anisotropic noise fields
    macro_sock = node_noise_4d(nt, v_iso, w_iso, scale=2.8, detail=7.0, roughness=0.58, distortion=0.35, w_offset=seed, noise_type="FBM")
    strata_sock = node_noise_4d(nt, v_hband, w_hband, scale=4.2, detail=8.0, roughness=0.62, distortion=0.45, w_offset=seed + 5.1, noise_type="FBM")
    ridge_sock = node_noise_4d(nt, v_hband, w_hband, scale=5.0, detail=7.0, roughness=0.64, distortion=0.55, w_offset=seed + 11.7, noise_type="RIDGED_MULTIFRACTAL")
    vrib_sock = node_noise_4d(nt, v_vrib, w_vrib, scale=4.8, detail=7.0, roughness=0.60, distortion=0.42, w_offset=seed + 18.3, noise_type="RIDGED_MULTIFRACTAL")
    fine_sock = node_noise_4d(nt, v_iso, w_iso, scale=24.0, detail=7.0, roughness=0.66, distortion=0.15, w_offset=seed + 27.9, noise_type="FBM")

    macro = bake_socket_to_numpy(nt, emit, img_node, macro_sock)[:, :, 0]
    strata_n = bake_socket_to_numpy(nt, emit, img_node, strata_sock)[:, :, 0]
    ridge_h = bake_socket_to_numpy(nt, emit, img_node, ridge_sock)[:, :, 0]
    vrib = bake_socket_to_numpy(nt, emit, img_node, vrib_sock)[:, :, 0]
    fine = bake_socket_to_numpy(nt, emit, img_node, fine_sock)[:, :, 0]

    grid_v = np.linspace(0.0, 1.0, TEX_SIZE, endpoint=False)[:, None]
    grid_u = np.linspace(0.0, 1.0, TEX_SIZE, endpoint=False)[None, :]

    style = config["style"]

    if style == "sandstone_strata":
        # Monument Valley / Navajo layered canyon sandstone cliffs:
        # Irregular terraced horizontal rock beds, chunky weathered fractures, vertical wind gullies!
        warp = (macro - 0.5) * 0.15 + (strata_n - 0.5) * 0.08
        # Irregular multi-frequency geological bedding (non-uniform spacing!)
        b1 = np.sin((grid_v * 3.0 + warp) * TWO_PI)
        b2 = np.sin((grid_v * 7.0 + warp * 1.4 + 0.8) * TWO_PI)
        b3 = np.sin((grid_v * 13.0 + warp * 1.9 - 0.4) * TWO_PI)
        bed_raw = b1 * 0.48 + b2 * 0.34 + b3 * 0.18
        # Stepped overhanging rock terrace shelves (flat ledge tops, steep undercut crevices)
        terrace = np.tanh(bed_raw * 2.4) * 0.5 + 0.5
        # Deep natural horizontal erosion bedding recesses where soft rock weathered out
        bed_crev = (1.0 - smoothstep(0.0, 0.28, np.abs(bed_raw + 0.25))) * (0.45 + 0.55 * strata_n)
        # Organic vertical fracture & wind-flute gullies (from anisotropic ridged multifractal!)
        gully = smoothstep(0.52, 0.88, vrib) * (0.5 + 0.5 * macro)
        rock_chunks = ridge_h * 0.30 + strata_n * 0.22

        height = (
            0.40
            + terrace * 0.32
            + rock_chunks
            - bed_crev * 0.26
            - gully * 0.24
            + (fine - 0.5) * 0.11
        )
        base_rough = 0.88 - terrace * 0.05 + bed_crev * 0.09 + gully * 0.08 + (0.5 - fine) * 0.08
        normal_str = 10.8
        ao_relief = 30.0

    elif style == "basalt_columns":
        # Volcanic: Authentic Giant's Causeway irregular basalt cliff columns with STAGGERED per-column fractures!
        col_count = 7
        col_warp = (macro - 0.5) * 0.08 + (strata_n - 0.5) * 0.03
        u_w = (grid_u + col_warp) % 1.0
        col_f = u_w * col_count
        col_id = np.floor(col_f).astype(np.int32) % col_count
        col_loc = col_f - np.floor(col_f)
        # Beveled hexagonal column front face (flat broad prism face, sharp dark cleft between columns)
        col_edge = np.minimum(col_loc, 1.0 - col_loc)
        col_face = smoothstep(0.02, 0.16, col_edge)
        col_seam = 1.0 - col_face
        # Deterministic per-column depth offset & per-column staggered fracture phase (ZERO continuous horizontal grid!)
        col_depth_lut = np.array([0.85, 1.05, 0.72, 1.12, 0.78, 0.98, 0.68], dtype=np.float32)
        col_phase_lut = np.array([0.11, 0.58, 0.29, 0.82, 0.43, 0.67, 0.94], dtype=np.float32)
        col_freq_lut = np.array([3.0, 4.0, 3.0, 5.0, 4.0, 3.0, 4.0], dtype=np.float32)
        c_depth = col_depth_lut[col_id]
        c_phase = col_phase_lut[col_id]
        c_freq = col_freq_lut[col_id]

        # Staggered horizontal fracture steps per individual basalt column!
        step_p = (grid_v * c_freq + c_phase + (macro - 0.5) * 0.18) * TWO_PI
        step_wave = np.sin(step_p)
        tier = np.tanh(step_wave * 2.8) * 0.5 + 0.5
        tier_crack = (1.0 - smoothstep(0.0, 0.18, np.abs(step_wave))) * col_face

        # Rugged volcanic cinder fracture relief across each column face
        cinder = (macro - 0.5) * 0.24 + (ridge_h - 0.5) * 0.22 + (fine - 0.5) * 0.14
        height = (
            0.34
            + col_face * (0.28 * c_depth + tier * 0.20)
            + cinder
            - col_seam * 0.34
            - tier_crack * 0.18
        )
        obsidian = smoothstep(0.55, 0.85, col_face * c_depth * 0.6 + macro * 0.4)
        base_rough = 0.82 - obsidian * 0.32 + col_seam * 0.16 + tier_crack * 0.14
        normal_str = 12.2
        ao_relief = 34.0

    elif style == "glacier_serac":
        # Glacier: Broad sheared crystalline ice-cliff faces + smooth diagonal snow cornices (zero crosshatch!)
        # Bake an isotropic ridged multifractal directly via macro + warped diagonal shear bands
        shear_p = (grid_v * 3.0 + grid_u * 1.0 + (macro - 0.5) * 0.26) * TWO_PI
        shear_p2 = (grid_v * 6.0 + grid_u * 2.0 + (macro - 0.5) * 0.34 + 1.2) * TWO_PI
        shear_wave = np.sin(shear_p) * 0.64 + np.sin(shear_p2) * 0.36
        ice_ledge = np.tanh(shear_wave * 2.2) * 0.5 + 0.5
        # Smooth organic ice undulations & crisp crystalline fracture steps (from isotropic macro + fine!)
        facet_step = np.tanh((macro - 0.5) * 4.5) * 0.5 + 0.5
        crevasse = (1.0 - smoothstep(0.0, 0.22, np.abs(shear_wave + 0.28))) * (0.45 + 0.55 * macro)

        height = (
            0.40
            + ice_ledge * 0.36
            + facet_step * 0.26
            + (macro - 0.5) * 0.22
            - crevasse * 0.26
            + (fine - 0.5) * 0.06
        )
        frost = smoothstep(0.42, 0.82, ice_ledge * 0.65 + (1.0 - facet_step) * 0.35)
        base_rough = 0.20 + frost * 0.42 + crevasse * 0.22 + (0.5 - fine) * 0.06
        normal_str = 9.4
        ao_relief = 28.0

    elif style == "skyway_brutalist":
        # Skyway: Staggered 2:1 monumental brutalist architectural retaining blocks with crisp shadow reveals!
        row_idx = np.floor(grid_v * 4.0).astype(np.int32)
        u_stag = (grid_u * 2.0 + (row_idx & 1) * 0.5) % 1.0
        v_loc = (grid_v * 4.0) % 1.0
        edge_u = np.minimum(u_stag, 1.0 - u_stag)
        edge_v = np.minimum(v_loc, 1.0 - v_loc)

        # Deep chamfered horizontal shadow reveals + tight vertical masonry joints
        h_joint = 1.0 - smoothstep(0.015, 0.055, edge_v)
        v_joint = 1.0 - smoothstep(0.008, 0.026, edge_u)
        # Architectural inset horizontal rib groove across upper third of each mega-block
        rib_groove = (1.0 - smoothstep(0.0, 0.045, np.abs(v_loc - 0.76))) * smoothstep(0.04, 0.09, edge_u)
        # Subtle recessed architectural coffer panel
        coffer = smoothstep(0.08, 0.14, edge_u) * smoothstep(0.14, 0.22, edge_v) * (1.0 - smoothstep(0.60, 0.68, v_loc))

        height = (
            0.66
            - coffer * 0.10
            - rib_groove * 0.14
            - h_joint * 0.38
            - v_joint * 0.24
            + (macro - 0.5) * 0.08
            + (strata_n - 0.5) * 0.05
            + (fine - 0.5) * 0.05
        )
        base_rough = 0.46 + coffer * 0.14 + h_joint * 0.32 + v_joint * 0.22 + (0.5 - fine) * 0.10
        normal_str = 10.6
        ao_relief = 28.0

    elif style == "badlands_shale":
        # Badlands: Tightly stacked eroded alkali mudstone & shale shelves carved by organic vertical rain-rills!
        warp = (macro - 0.5) * 0.16 + (strata_n - 0.5) * 0.09
        shale_a = np.sin((grid_v * 5.0 + warp) * TWO_PI)
        shale_b = np.sin((grid_v * 11.0 + warp * 1.5 + 1.1) * TWO_PI)
        shale_c = np.sin((grid_v * 21.0 + warp * 2.0) * TWO_PI)
        shale_raw = shale_a * 0.45 + shale_b * 0.35 + shale_c * 0.20
        shale_step = np.tanh(shale_raw * 2.4) * 0.5 + 0.5
        # Organic vertical erosion rain-rills from vertically-stretched ridged multifractal
        rills = smoothstep(0.45, 0.88, vrib) * (0.45 + 0.55 * macro)
        crumble = (1.0 - smoothstep(0.0, 0.26, np.abs(shale_raw + 0.2))) * 0.65

        height = (
            0.40
            + shale_step * 0.32
            + ridge_h * 0.24
            - rills * 0.26
            - crumble * 0.20
            + (fine - 0.5) * 0.13
        )
        base_rough = 0.89 + crumble * 0.07 + rills * 0.06 + (0.5 - fine) * 0.09
        normal_str = 11.2
        ao_relief = 30.0

    else:
        # starlight_basalt: Sharp fractured dark lunar basalt cliff slabs & angular monolith ledges!
        warp = (macro - 0.5) * 0.14
        step_a = np.sin((grid_v * 4.0 + warp) * TWO_PI)
        step_b = np.cos((grid_v * 9.0 + warp * 1.6) * TWO_PI)
        tier = np.tanh((step_a * 0.62 + step_b * 0.38) * 2.5) * 0.5 + 0.5
        crag = ridge_h * 0.34 + (1.0 - vrib) * 0.16
        fissure = smoothstep(0.64, 0.92, vrib) * 0.55 + (1.0 - smoothstep(0.0, 0.20, np.abs(step_a))) * 0.45

        height = (
            0.40
            + tier * 0.30
            + crag
            - fissure * 0.26
            + (fine - 0.5) * 0.10
        )
        base_rough = 0.66 - ridge_h * 0.18 + fissure * 0.22 + (0.5 - fine) * 0.09
        normal_str = 11.2
        ao_relief = 32.0

    # Normalize cleanly to [0, 1]
    h_min, h_max = float(height.min()), float(height.max())
    h_norm = (height - h_min) / max(1e-5, h_max - h_min)

    ao, ledge = compute_periodic_horizon_ao(h_norm, relief_scale=ao_relief)
    normal_rgba = height_to_normal_rgba(h_norm, normal_str)

    tint = config["tint"]
    ledge_tint = config["ledge_tint"]
    crevice_tint = config["crevice_tint"]

    base_lum = config["base_lum"] + (h_norm - 0.5) * 0.18 + (fine - 0.5) * 0.08
    albedo = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
    for ch in range(3):
        c_val = base_lum * tint[ch]
        crev_w = np.clip((1.0 - ao) * 1.35, 0.0, 1.0)
        c_val = c_val * (1.0 - crev_w * 0.46) + crevice_tint[ch] * (crev_w * 0.26)
        c_val = c_val * (1.0 - ledge * 0.16) + ledge_tint[ch] * (ledge * 0.24)
        albedo[:, :, ch] = np.clip(c_val * (0.56 + 0.44 * ao), 0.12, 0.98)

    rough_rgba = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
    r_final = np.clip(base_rough + (1.0 - ao) * 0.14 - ledge * 0.06, 0.14, 0.98).astype(np.float32)
    rough_rgba[:, :, 0] = r_final
    rough_rgba[:, :, 1] = r_final
    rough_rgba[:, :, 2] = r_final

    albedo_path = os.path.join(OUT_DIR, f"{name}_wall_albedo.webp")
    rough_path = os.path.join(OUT_DIR, f"{name}_wall_rough.webp")
    normal_path = os.path.join(OUT_DIR, f"{name}_wall_normal.webp")

    save_array_as_webp(albedo, albedo_path, quality=88)
    save_array_as_webp(rough_rgba, rough_path, quality=86)
    save_array_as_webp(normal_rgba, normal_path, quality=94)

    kb = (os.path.getsize(albedo_path) + os.path.getsize(rough_path) + os.path.getsize(normal_path)) / 1024.0
    print(
        f"[WALL BAKE] {name:14s} | {time.perf_counter() - t0:4.2f}s | "
        f"lum={albedo[:,:,:3].mean()*255:5.1f} ao_min={ao.min():.2f} | {kb:5.1f} KB"
    )
    bpy.data.materials.remove(mat)


def main():
    t_all = time.perf_counter()
    plane = reset_scene()

    specs = [
        ("desert", {
            "style": "sandstone_strata", "seed": 2.1, "base_lum": 0.88,
            "tint": (1.02, 0.98, 0.94), "ledge_tint": (1.00, 0.96, 0.88), "crevice_tint": (0.40, 0.22, 0.14),
        }),
        ("desert_geode", {
            "style": "sandstone_strata", "seed": 9.4, "base_lum": 0.86,
            "tint": (1.01, 0.96, 0.97), "ledge_tint": (0.98, 0.92, 0.86), "crevice_tint": (0.36, 0.20, 0.34),
        }),
        ("volcanic", {
            "style": "basalt_columns", "seed": 4.7, "base_lum": 0.80,
            "tint": (1.01, 0.96, 0.95), "ledge_tint": (0.88, 0.78, 0.72), "crevice_tint": (0.18, 0.12, 0.12),
        }),
        ("glacier", {
            "style": "glacier_serac", "seed": 6.3, "base_lum": 0.90,
            "tint": (0.93, 0.97, 1.02), "ledge_tint": (0.99, 1.00, 1.00), "crevice_tint": (0.32, 0.56, 0.78),
        }),
        ("skyway", {
            "style": "skyway_brutalist", "seed": 11.2, "base_lum": 0.88,
            "tint": (0.99, 1.00, 1.02), "ledge_tint": (1.00, 0.99, 0.96), "crevice_tint": (0.34, 0.38, 0.44),
        }),
        ("badlands", {
            "style": "badlands_shale", "seed": 15.8, "base_lum": 0.86,
            "tint": (0.99, 1.01, 0.93), "ledge_tint": (0.95, 0.96, 0.82), "crevice_tint": (0.26, 0.30, 0.18),
        }),
        ("starlight", {
            "style": "starlight_basalt", "seed": 19.6, "base_lum": 0.85,
            "tint": (0.95, 0.97, 1.04), "ledge_tint": (0.90, 0.93, 1.00), "crevice_tint": (0.18, 0.22, 0.36),
        }),
    ]

    for name, cfg in specs:
        bake_wall_biome(plane, name, cfg)

    print(f"[WALL BAKE] Completed all {len(specs)} sculpted multifractal wall PBR sets in {time.perf_counter() - t_all:.2f}s")


if __name__ == "__main__":
    main()
