"""
Blender 5.3.1 headless Cycles PBR texture baker for PodMania.
Bakes 100% seamless 512x512 WebP (albedo, roughness, tangent-space normal) sets
using Blender Shader Node trees (4D torus-mapped Noise/Voronoi + Brick + Wave)
baked through Cycles EMIT into public/assets/textures/.

Only stone_gate still comes from this script. The biome sets and floating_rock now come from
bake_terrain_textures.py, and running this script again would overwrite them.

Usage:
  blender --background --python scripts/blender/bake_textures.py
"""
import math
import os
import sys
import time
import addon_utils
import bpy
import numpy as np

# Ensure Cycles is enabled in headless mode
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
    # Linear view transform for exact value extraction; we encode sRGB explicitly when saving albedo
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    # Create unit XY plane with exact [0, 1] UVs
    bpy.ops.mesh.primitive_plane_add(size=2.0, location=(0.0, 0.0, 0.0))
    plane = bpy.context.active_object
    plane.name = "BakePlane"
    bpy.context.view_layer.objects.active = plane
    plane.select_set(True)
    return plane


def add_torus_4d_coords(nt, uv_socket, radius=0.45):
    """
    Maps 2D UV (u, v) in [0, 1]^2 onto a 4D flat torus:
      X = R * cos(2*pi*u)
      Y = R * sin(2*pi*u)
      Z = R * cos(2*pi*v)
      W = R * sin(2*pi*v)
    Any 4D Noise or 4D Voronoi evaluated at (Vector=(X, Y, Z), W=W) is
    mathematically 100% seamless across all tile boundaries.
    """
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv_socket, sep.inputs["Vector"])

    def trig_pair(val_socket):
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
        cm.inputs[1].default_value = radius
        nt.links.new(c.outputs[0], cm.inputs[0])

        sm = nt.nodes.new("ShaderNodeMath")
        sm.operation = "MULTIPLY"
        sm.inputs[1].default_value = radius
        nt.links.new(s.outputs[0], sm.inputs[0])
        return cm.outputs[0], sm.outputs[0]

    tx, ty = trig_pair(sep.outputs["X"])
    tz, tw = trig_pair(sep.outputs["Y"])

    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    nt.links.new(tx, comb.inputs["X"])
    nt.links.new(ty, comb.inputs["Y"])
    nt.links.new(tz, comb.inputs["Z"])
    return comb.outputs["Vector"], tw, sep.outputs["X"], sep.outputs["Y"]


def node_math(nt, op, a, b=None, clamp=False):
    n = nt.nodes.new("ShaderNodeMath")
    n.operation = op
    n.use_clamp = clamp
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


def node_map_range(nt, val, fmin, fmax, tmin, tmax, smooth=False, clamp=True):
    n = nt.nodes.new("ShaderNodeMapRange")
    n.interpolation_type = "SMOOTHSTEP" if smooth else "LINEAR"
    n.clamp = clamp
    n.inputs["From Min"].default_value = fmin
    n.inputs["From Max"].default_value = fmax
    n.inputs["To Min"].default_value = tmin
    n.inputs["To Max"].default_value = tmax
    nt.links.new(val, n.inputs["Value"])
    return n.outputs["Result"]


def node_noise_4d(nt, vec3, w_sock, scale=4.0, detail=6.0, roughness=0.55, distortion=0.0, w_offset=0.0):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.noise_dimensions = "4D"
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = roughness
    n.inputs["Distortion"].default_value = distortion
    nt.links.new(vec3, n.inputs["Vector"])
    if w_offset != 0.0:
        w_sock = node_math(nt, "ADD", w_sock, w_offset)
    nt.links.new(w_sock, n.inputs["W"])
    return n.outputs["Fac"]


def node_voronoi_4d(nt, vec3, w_sock, scale=6.0, feature="DISTANCE_TO_EDGE", randomness=1.0, w_offset=0.0):
    n = nt.nodes.new("ShaderNodeTexVoronoi")
    n.voronoi_dimensions = "4D"
    n.feature = feature
    n.inputs["Scale"].default_value = scale
    n.inputs["Randomness"].default_value = randomness
    nt.links.new(vec3, n.inputs["Vector"])
    if w_offset != 0.0:
        w_sock = node_math(nt, "ADD", w_sock, w_offset)
    nt.links.new(w_sock, n.inputs["W"])
    return n.outputs["Distance"]


def node_rgb_scale(nt, scalar_sock, rgb_mult):
    comb = nt.nodes.new("ShaderNodeCombineColor")
    r = node_math(nt, "MULTIPLY", scalar_sock, rgb_mult[0], clamp=True)
    g = node_math(nt, "MULTIPLY", scalar_sock, rgb_mult[1], clamp=True)
    b = node_math(nt, "MULTIPLY", scalar_sock, rgb_mult[2], clamp=True)
    nt.links.new(r, comb.inputs["Red"])
    nt.links.new(g, comb.inputs["Green"])
    nt.links.new(b, comb.inputs["Blue"])
    return comb.outputs["Color"]


def node_mix_float(nt, fac, a, b, clamp=True):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "FLOAT"
    n.clamp_factor = True
    n.clamp_result = clamp
    if isinstance(fac, (int, float)):
        n.inputs["Factor"].default_value = float(fac)
    else:
        nt.links.new(fac, n.inputs["Factor"])
    if isinstance(a, (int, float)):
        n.inputs["A"].default_value = float(a)
    else:
        nt.links.new(a, n.inputs["A"])
    if isinstance(b, (int, float)):
        n.inputs["B"].default_value = float(b)
    else:
        nt.links.new(b, n.inputs["B"])
    return n.outputs["Result"]


def node_mix_color(nt, fac, col_a, col_b):
    n = nt.nodes.new("ShaderNodeMix")
    n.data_type = "RGBA"
    n.clamp_factor = True
    n.clamp_result = True
    if isinstance(fac, (int, float)):
        n.inputs["Factor"].default_value = float(fac)
    else:
        nt.links.new(fac, n.inputs["Factor"])
    if isinstance(col_a, tuple):
        n.inputs[6].default_value = col_a
    else:
        nt.links.new(col_a, n.inputs[6])
    if isinstance(col_b, tuple):
        n.inputs[7].default_value = col_b
    else:
        nt.links.new(col_b, n.inputs[7])
    return n.outputs[2]


def bake_socket_to_numpy(plane, nt, emit_node, img_node, socket, size=TEX_SIZE):
    """Links `socket` -> Emission -> Material Output, bakes with Cycles EMIT, returns float32 (H, W, 4)."""
    for link in list(emit_node.inputs["Color"].links):
        nt.links.remove(link)
    nt.links.new(socket, emit_node.inputs["Color"])

    img = bpy.data.images.new(name="BakeTmp", width=size, height=size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img_node.image = img
    nt.nodes.active = img_node

    bpy.ops.object.bake(type="EMIT")

    buf = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape((size, size, 4)).copy()
    bpy.data.images.remove(img)
    return arr


def save_array_as_webp(arr_rgba, filepath, quality=88, is_srgb_input=False):
    """
    Saves a float32 (H, W, 4) array in [0, 1] as WebP via Blender's native encoder.
    Note: Blender image pixel buffer starts bottom-left (row 0 = bottom, matching UV v=0).
    When saving with view_transform='Raw', pixel values are written directly without extra gamma!
    """
    h, w, _ = arr_rgba.shape
    img = bpy.data.images.new(name="SaveTmp", width=w, height=h, alpha=False, float_buffer=False)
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


def height_to_normal_rgba(height_2d, strength):
    """
    Converts seamless (H, W) float heightfield (row 0 = UV v=0 bottom) into
    OpenGL tangent-space normal map (+X right, +Y up/v, +Z out) matching Three.js flipY=true.
    Uses periodic wrapped 3x3 Scharr gradient filter (zero edge seams!).
    """
    h = height_2d.astype(np.float64)
    # np.roll(h, shift, axis): axis=0 is +v (up), axis=1 is +u (right)
    # Row y+1 is above y (higher v), row y-1 is below y (lower v)
    tl = np.roll(np.roll(h, -1, axis=0), 1, axis=1)   # (y+1, x-1)
    tc = np.roll(h, -1, axis=0)                       # (y+1, x)
    tr = np.roll(np.roll(h, -1, axis=0), -1, axis=1)  # (y+1, x+1)
    ml = np.roll(h, 1, axis=1)                        # (y, x-1)
    mr = np.roll(h, -1, axis=1)                       # (y, x+1)
    bl = np.roll(np.roll(h, 1, axis=0), 1, axis=1)    # (y-1, x-1)
    bc = np.roll(h, 1, axis=0)                        # (y-1, x)
    br = np.roll(np.roll(h, 1, axis=0), -1, axis=1)   # (y-1, x+1)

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


# ==============================================================================
# Biome & Surface Shader Graph Builders (Cycles 4D Seamless Procedural Nodes)
# ==============================================================================

def build_desert_graph(nt, vec3, w, u, v, is_geode=False):
    """
    Clean, smooth, wind-swept desert sand & sandstone striations.
    Honors user preference: smooth, fast-reading racing surface with subtle
    wind ripples and micro-grain (NO busy Voronoi floor tile grid!).
    """
    seed = 7.3 if is_geode else 1.1
    macro = node_noise_4d(nt, vec3, w, scale=3.2, detail=5.0, roughness=0.52, w_offset=seed)
    warp = node_noise_4d(nt, vec3, w, scale=4.5, detail=3.0, roughness=0.5, w_offset=seed + 3.7)
    fine = node_noise_4d(nt, vec3, w, scale=28.0, detail=6.0, roughness=0.62, w_offset=seed + 9.2)
    micro = node_noise_4d(nt, vec3, w, scale=72.0, detail=4.0, roughness=0.55, w_offset=seed + 14.5)

    # Subtle longitudinal racing striations along U (gentle & organic, never stripey)
    u_phase = node_math(nt, "ADD", node_math(nt, "MULTIPLY", u, TWO_PI * 6.0), node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", warp, 0.5), 2.6))
    streak = node_map_range(nt, node_math(nt, "SINE", u_phase), -1.0, 1.0, 0.0, 1.0)

    # Gentle wind-swept sand ripples in patchy zones
    v_phase = node_math(nt, "ADD", node_math(nt, "MULTIPLY", v, TWO_PI * 9.0), node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", warp, 0.5), 2.8))
    ripple = node_map_range(nt, node_math(nt, "SINE", v_phase), -1.0, 1.0, 0.0, 1.0)
    ripple_mask = node_map_range(nt, macro, 0.44, 0.84, 0.0, 0.36, smooth=True)
    ripple_term = node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", ripple, 0.5), ripple_mask)

    # Very subtle occasional weathered hairline seam (barely there, never a grid)
    vor = node_voronoi_4d(nt, vec3, w, scale=4.8 if is_geode else 3.8, feature="DISTANCE_TO_EDGE", w_offset=seed + 21.0)
    faint_seam = node_math(nt, "MULTIPLY", node_map_range(nt, vor, 0.0, 0.025, 1.0, 0.0, smooth=True), 0.12)

    grain = node_mix_float(nt, 0.42, fine, micro)

    # Height
    h = node_math(nt, "ADD", 0.5, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.28))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", ripple_term, 0.24))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", streak, 0.5), 0.04))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", grain, 0.5), 0.16))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", faint_seam, 0.10))

    # Albedo luminance (~0.88-0.92 average so vertex color multiplies cleanly!)
    lum = node_math(nt, "ADD", 0.90, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.10))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", ripple_term, 0.045))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", streak, 0.5), 0.015))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", grain, 0.5), 0.075))
    lum = node_math(nt, "SUBTRACT", lum, node_math(nt, "MULTIPLY", faint_seam, 0.06))

    albedo = node_rgb_scale(nt, lum, (1.012, 0.992, 0.958))

    # Tiny mineral crystal glint flecks
    fleck_n = node_noise_4d(nt, vec3, w, scale=145.0, detail=1.0, roughness=0.5, w_offset=seed + 31.0)
    fleck_mask = node_map_range(nt, fleck_n, 0.77 if is_geode else 0.80, 0.86, 0.0, 1.0, smooth=True)
    if is_geode:
        albedo = node_mix_color(nt, node_math(nt, "MULTIPLY", fleck_mask, 0.55), albedo, (0.86, 0.76, 1.0, 1.0))
    else:
        albedo = node_mix_color(nt, node_math(nt, "MULTIPLY", fleck_mask, 0.35), albedo, (1.0, 0.98, 0.92, 1.0))

    base_rough = 0.80 if is_geode else 0.87
    rough = node_math(nt, "ADD", base_rough, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, grain), 0.09))
    rough = node_math(nt, "SUBTRACT", rough, node_math(nt, "MULTIPLY", fleck_mask, 0.55), clamp=True)

    return albedo, rough, h, (4.3 if is_geode else 3.7)


def build_volcanic_graph(nt, vec3, w, u, v):
    """Dark cooled cinder basalt & organic pahoehoe lava flows (no Voronoi cobblestone grid!)."""
    macro = node_noise_4d(nt, vec3, w, scale=3.2, detail=6.0, roughness=0.58, distortion=0.45, w_offset=3.1)
    flow = node_noise_4d(nt, vec3, w, scale=5.8, detail=6.0, roughness=0.56, distortion=1.15, w_offset=8.4)
    cinder = node_noise_4d(nt, vec3, w, scale=14.0, detail=6.0, roughness=0.65, distortion=0.35, w_offset=11.8)
    fine = node_noise_4d(nt, vec3, w, scale=38.0, detail=6.0, roughness=0.66, w_offset=15.2)

    # Organic cooling-crease ridges derived from distorted multifractal flow (zero polygon grid!)
    ridge = node_map_range(nt, node_math(nt, "ABSOLUTE", node_math(nt, "SUBTRACT", flow, 0.5)), 0.0, 0.06, 0.42, 0.0, smooth=True)
    ridge = node_math(nt, "MULTIPLY", ridge, node_map_range(nt, macro, 0.35, 0.82, 0.0, 1.0, smooth=True))

    h = node_math(nt, "ADD", 0.52, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.28))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", flow, 0.5), 0.16))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", cinder, 0.5), 0.14))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.14))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", ridge, 0.22))

    lum = node_math(nt, "ADD", 0.78, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.16))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", flow, 0.5), 0.10))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", cinder, 0.5), 0.08))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.07))
    lum = node_math(nt, "SUBTRACT", lum, node_math(nt, "MULTIPLY", ridge, 0.16))
    albedo = node_rgb_scale(nt, lum, (1.02, 0.96, 0.95))

    obsidian_patch = node_map_range(nt, macro, 0.62, 0.85, 0.0, 0.30, smooth=True)
    rough = node_math(nt, "SUBTRACT", 0.82, obsidian_patch)
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, fine), 0.12))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", ridge, 0.14), clamp=True)

    return albedo, rough, h, 5.2


def build_glacier_graph(nt, vec3, w, u, v):
    """Smooth glacial blue-white ice & wind-packed snow with wispy swept shear streaks."""
    macro = node_noise_4d(nt, vec3, w, scale=3.0, detail=5.0, roughness=0.5, distortion=0.25, w_offset=5.2)
    warp = node_noise_4d(nt, vec3, w, scale=4.8, detail=4.0, roughness=0.5, w_offset=11.7)
    fine = node_noise_4d(nt, vec3, w, scale=36.0, detail=5.0, roughness=0.58, w_offset=19.3)
    vor = node_voronoi_4d(nt, vec3, w, scale=5.2, feature="DISTANCE_TO_EDGE", w_offset=27.6)

    # Diagonal swept wind shear streaks (periodic: 6*u + 2*v)
    shear_arg = node_math(nt, "ADD", node_math(nt, "MULTIPLY", u, TWO_PI * 6.0), node_math(nt, "MULTIPLY", v, TWO_PI * 2.0))
    shear_arg = node_math(nt, "ADD", shear_arg, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", warp, 0.5), 2.4))
    shear = node_map_range(nt, node_math(nt, "SINE", shear_arg), -1.0, 1.0, 0.0, 1.0)

    snow_drift = node_map_range(nt, node_mix_float(nt, 0.32, macro, shear), 0.44, 0.78, 0.0, 1.0, smooth=True)
    wisp_vein = node_math(
        nt,
        "MULTIPLY",
        node_map_range(nt, vor, 0.0, 0.022, 0.28, 0.0, smooth=True),
        node_map_range(nt, macro, 0.45, 0.85, 0.0, 1.0, smooth=True),
    )

    h = node_math(nt, "ADD", 0.5, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.16))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", snow_drift, 0.11))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", shear, 0.5), 0.06))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.06))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", wisp_vein, 0.12))

    base_lum = node_math(nt, "ADD", 0.89, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.07))
    base_lum = node_math(nt, "ADD", base_lum, node_math(nt, "MULTIPLY", snow_drift, 0.06))
    base_lum = node_math(nt, "ADD", base_lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", shear, 0.5), 0.03))
    base_lum = node_math(nt, "ADD", base_lum, node_math(nt, "MULTIPLY", wisp_vein, 0.06))
    albedo = node_rgb_scale(nt, base_lum, (0.94, 0.975, 1.01))

    sparkle = node_map_range(nt, node_noise_4d(nt, vec3, w, scale=140.0, detail=1.0, w_offset=39.0), 0.79, 0.87, 0.0, 1.0, smooth=True)
    albedo = node_mix_color(nt, node_math(nt, "MULTIPLY", sparkle, 0.65), albedo, (1.0, 1.0, 1.0, 1.0))

    rough = node_math(nt, "ADD", 0.28, node_math(nt, "MULTIPLY", snow_drift, 0.44))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.07))
    rough = node_math(nt, "SUBTRACT", rough, node_math(nt, "MULTIPLY", sparkle, 0.22), clamp=True)

    return albedo, rough, h, 3.6


def build_skyway_graph(nt, vec3, w, u, v, uv_socket):
    """Architectural staggered travertine/alloy ashlar deck slabs using Blender Brick Texture + veining."""
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.offset_frequency = 2
    brick.squash = 1.0
    brick.squash_frequency = 2
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.0055
    brick.inputs["Mortar Smooth"].default_value = 0.55
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Brick Width"].default_value = 0.25
    brick.inputs["Row Height"].default_value = 0.25
    brick.inputs["Color1"].default_value = (0.85, 0.86, 0.88, 1.0)
    brick.inputs["Color2"].default_value = (0.92, 0.93, 0.95, 1.0)
    brick.inputs["Mortar"].default_value = (0.68, 0.70, 0.74, 1.0)
    nt.links.new(uv_socket, brick.inputs["Vector"])

    mortar_fac = brick.outputs["Fac"]  # 1 inside mortar, 0 on slab
    brick_col = brick.outputs["Color"]

    macro = node_noise_4d(nt, vec3, w, scale=4.0, detail=5.0, roughness=0.52, w_offset=9.4)
    vein = node_noise_4d(nt, vec3, w, scale=7.5, detail=4.0, roughness=0.5, distortion=1.2, w_offset=16.8)
    fine = node_noise_4d(nt, vec3, w, scale=42.0, detail=5.0, roughness=0.6, w_offset=23.5)

    # Extract brick scalar luminance
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(brick_col, bw.inputs["Color"])
    slab_tone = bw.outputs["Val"]

    h = node_math(nt, "ADD", 0.58, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", slab_tone, 0.85), 0.35))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.14))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.07))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", mortar_fac, 0.32))

    lum = node_math(nt, "ADD", slab_tone, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.07))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", vein, 0.5), 0.055))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.05))
    albedo = node_rgb_scale(nt, lum, (0.99, 1.0, 1.02))

    rough = node_math(nt, "ADD", 0.50, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, fine), 0.12))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", mortar_fac, 0.36), clamp=True)

    return albedo, rough, h, 6.2


def build_badlands_graph(nt, vec3, w, u, v):
    """Dry alkali shale & weathered olive-ochre badlands earth (clean organic earth, no polygon tile grid!)."""
    macro = node_noise_4d(nt, vec3, w, scale=3.4, detail=6.0, roughness=0.58, distortion=0.30, w_offset=6.7)
    strata = node_noise_4d(nt, vec3, w, scale=6.8, detail=5.0, roughness=0.56, distortion=0.85, w_offset=13.4)
    fine = node_noise_4d(nt, vec3, w, scale=34.0, detail=6.0, roughness=0.62, w_offset=20.9)

    faint_seam = node_math(
        nt,
        "MULTIPLY",
        node_map_range(nt, node_math(nt, "ABSOLUTE", node_math(nt, "SUBTRACT", strata, 0.5)), 0.0, 0.045, 0.28, 0.0, smooth=True),
        node_map_range(nt, macro, 0.36, 0.82, 0.0, 1.0, smooth=True),
    )

    h = node_math(nt, "ADD", 0.52, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.22))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", strata, 0.5), 0.12))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.14))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", faint_seam, 0.14))

    lum = node_math(nt, "ADD", 0.85, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.12))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", strata, 0.5), 0.06))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.07))
    lum = node_math(nt, "SUBTRACT", lum, node_math(nt, "MULTIPLY", faint_seam, 0.08))
    albedo = node_rgb_scale(nt, lum, (0.99, 1.015, 0.945))

    rough = node_math(nt, "ADD", 0.85, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, fine), 0.10))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", faint_seam, 0.08), clamp=True)

    return albedo, rough, h, 4.4


def build_starlight_graph(nt, vec3, w, u, v):
    """Smooth lunar regolith with subtle Voronoi impact micro-craters & mineral starlight flecks."""
    macro = node_noise_4d(nt, vec3, w, scale=3.4, detail=5.0, roughness=0.54, w_offset=10.5)
    fine = node_noise_4d(nt, vec3, w, scale=36.0, detail=6.0, roughness=0.60, w_offset=17.9)
    # 4D Voronoi F1 creates smooth seamless circular impact bowls!
    craters_big = node_voronoi_4d(nt, vec3, w, scale=4.5, feature="F1", randomness=0.92, w_offset=24.2)
    craters_small = node_voronoi_4d(nt, vec3, w, scale=11.0, feature="F1", randomness=0.95, w_offset=33.8)

    # Convert F1 distance into gentle recessed bowl with slightly raised rim
    bowl_b = node_map_range(nt, craters_big, 0.0, 0.30, -0.16, 0.0, smooth=True)
    rim_b = node_math(
        nt,
        "MULTIPLY",
        node_map_range(nt, craters_big, 0.24, 0.34, 0.0, 1.0, smooth=True),
        node_map_range(nt, craters_big, 0.34, 0.46, 1.0, 0.0, smooth=True),
    )
    bowl_s = node_map_range(nt, craters_small, 0.0, 0.26, -0.09, 0.0, smooth=True)

    crater_h = node_math(nt, "ADD", bowl_b, node_math(nt, "ADD", bowl_s, node_math(nt, "MULTIPLY", rim_b, 0.055)))

    h = node_math(nt, "ADD", 0.54, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.18))
    h = node_math(nt, "ADD", h, crater_h)
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.12))

    lum = node_math(nt, "ADD", 0.85, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.09))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", crater_h, 0.24))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", rim_b, 0.05))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.065))
    albedo = node_rgb_scale(nt, lum, (0.96, 0.98, 1.045))

    fleck = node_map_range(nt, node_noise_4d(nt, vec3, w, scale=135.0, detail=1.0, w_offset=41.5), 0.78, 0.86, 0.0, 1.0, smooth=True)
    albedo = node_mix_color(nt, node_math(nt, "MULTIPLY", fleck, 0.55), albedo, (0.82, 0.90, 1.0, 1.0))

    rough = node_math(nt, "ADD", 0.74, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, fine), 0.10))
    rough = node_math(nt, "SUBTRACT", rough, node_math(nt, "MULTIPLY", rim_b, 0.10))
    rough = node_math(nt, "SUBTRACT", rough, node_math(nt, "MULTIPLY", fleck, 0.48), clamp=True)

    return albedo, rough, h, 4.8


def build_stone_gate_graph(nt, vec3, w, u, v, uv_socket):
    """Chiseled beveled ashlar stone masonry for checkpoint gates and fortified barrier hurdles."""
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.offset_frequency = 2
    brick.squash = 1.0
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.015
    brick.inputs["Mortar Smooth"].default_value = 0.55
    brick.inputs["Brick Width"].default_value = 0.5
    brick.inputs["Row Height"].default_value = 0.25
    brick.inputs["Color1"].default_value = (0.78, 0.78, 0.77, 1.0)
    brick.inputs["Color2"].default_value = (0.92, 0.92, 0.90, 1.0)
    brick.inputs["Mortar"].default_value = (0.38, 0.38, 0.37, 1.0)
    nt.links.new(uv_socket, brick.inputs["Vector"])

    mortar_fac = brick.outputs["Fac"]
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    nt.links.new(brick.outputs["Color"], bw.inputs["Color"])
    block_tone = bw.outputs["Val"]

    stone_fbm = node_noise_4d(nt, vec3, w, scale=6.5, detail=7.0, roughness=0.62, distortion=0.18, w_offset=2.7)
    fine = node_noise_4d(nt, vec3, w, scale=36.0, detail=6.0, roughness=0.65, w_offset=14.1)

    h = node_math(nt, "ADD", 0.58, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", block_tone, 0.85), 0.30))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", stone_fbm, 0.5), 0.24))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.12))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", mortar_fac, 0.44))

    lum = node_math(nt, "ADD", block_tone, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", stone_fbm, 0.5), 0.14))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.08))
    albedo = node_rgb_scale(nt, lum, (1.0, 1.0, 0.985))

    rough = node_math(nt, "ADD", 0.78, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, stone_fbm), 0.14))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", mortar_fac, 0.18), clamp=True)

    return albedo, rough, h, 8.0


def build_floating_rock_graph(nt, vec3, w, u, v):
    """Stratified fractured canyon bedrock for caves, floating spans, and rock formations."""
    macro = node_noise_4d(nt, vec3, w, scale=4.2, detail=6.0, roughness=0.60, distortion=0.32, w_offset=4.4)
    warp = node_noise_4d(nt, vec3, w, scale=5.5, detail=4.0, roughness=0.55, w_offset=12.6)
    fine = node_noise_4d(nt, vec3, w, scale=38.0, detail=6.0, roughness=0.64, w_offset=25.1)
    vor = node_voronoi_4d(nt, vec3, w, scale=6.2, feature="DISTANCE_TO_EDGE", w_offset=31.9)

    strata_arg = node_math(nt, "ADD", node_math(nt, "MULTIPLY", v, TWO_PI * 7.0), node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", warp, 0.5), 3.4))
    strata = node_map_range(nt, node_math(nt, "SINE", strata_arg), -1.0, 1.0, 0.0, 1.0)
    crevice = node_map_range(nt, vor, 0.014, 0.085, 1.0, 0.0, smooth=True)

    h = node_math(nt, "ADD", 0.52, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.26))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", strata, 0.5), 0.18))
    h = node_math(nt, "ADD", h, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.14))
    h = node_math(nt, "SUBTRACT", h, node_math(nt, "MULTIPLY", crevice, 0.36))

    lum = node_math(nt, "ADD", 0.82, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", macro, 0.5), 0.12))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", strata, 0.5), 0.10))
    lum = node_math(nt, "ADD", lum, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", fine, 0.5), 0.08))
    lum = node_math(nt, "SUBTRACT", lum, node_math(nt, "MULTIPLY", crevice, 0.26))
    albedo = node_rgb_scale(nt, lum, (1.0, 1.0, 1.0))

    rough = node_math(nt, "ADD", 0.84, node_math(nt, "MULTIPLY", node_math(nt, "SUBTRACT", 0.5, fine), 0.10))
    rough = node_math(nt, "ADD", rough, node_math(nt, "MULTIPLY", crevice, 0.14), clamp=True)

    return albedo, rough, h, 9.2


def bake_material_set(plane, name, builder_fn):
    t0 = time.perf_counter()
    mat = bpy.data.materials.new(name=f"Mat_{name}")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    uv_sock = tex_coord.outputs["UV"]
    vec3, w, u, v = add_torus_4d_coords(nt, uv_sock, radius=0.45)

    img_node = nt.nodes.new("ShaderNodeTexImage")

    plane.data.materials.clear()
    plane.data.materials.append(mat)

    albedo_sock, rough_sock, height_sock, normal_strength = builder_fn(nt, vec3, w, u, v, uv_sock)

    albedo_arr = bake_socket_to_numpy(plane, nt, emit, img_node, albedo_sock, TEX_SIZE)
    rough_arr = bake_socket_to_numpy(plane, nt, emit, img_node, rough_sock, TEX_SIZE)
    height_arr = bake_socket_to_numpy(plane, nt, emit, img_node, height_sock, TEX_SIZE)

    normal_arr = height_to_normal_rgba(height_arr[:, :, 0], normal_strength)

    albedo_path = os.path.join(OUT_DIR, f"{name}_albedo.webp")
    rough_path = os.path.join(OUT_DIR, f"{name}_rough.webp")
    normal_path = os.path.join(OUT_DIR, f"{name}_normal.webp")

    save_array_as_webp(albedo_arr, albedo_path, quality=88)
    save_array_as_webp(rough_arr, rough_path, quality=86)
    save_array_as_webp(normal_arr, normal_path, quality=94)

    mean_lum = float(albedo_arr[:, :, :3].mean() * 255.0)
    mean_rough = float(rough_arr[:, :, 0].mean() * 255.0)
    dt = time.perf_counter() - t0
    kb = (os.path.getsize(albedo_path) + os.path.getsize(rough_path) + os.path.getsize(normal_path)) / 1024.0
    print(f"[BAKE] {name:14s} | {dt:4.2f}s | lum={mean_lum:5.1f} rough={mean_rough:5.1f} | {kb:5.1f} KB")

    bpy.data.materials.remove(mat)


def main():
    t_all = time.perf_counter()
    plane = reset_scene()

    specs = [
        ("desert", lambda nt, v3, w, u, v, uv: build_desert_graph(nt, v3, w, u, v, is_geode=False)),
        ("desert_geode", lambda nt, v3, w, u, v, uv: build_desert_graph(nt, v3, w, u, v, is_geode=True)),
        ("volcanic", lambda nt, v3, w, u, v, uv: build_volcanic_graph(nt, v3, w, u, v)),
        ("glacier", lambda nt, v3, w, u, v, uv: build_glacier_graph(nt, v3, w, u, v)),
        ("skyway", lambda nt, v3, w, u, v, uv: build_skyway_graph(nt, v3, w, u, v, uv)),
        ("badlands", lambda nt, v3, w, u, v, uv: build_badlands_graph(nt, v3, w, u, v)),
        ("starlight", lambda nt, v3, w, u, v, uv: build_starlight_graph(nt, v3, w, u, v)),
        ("stone_gate", lambda nt, v3, w, u, v, uv: build_stone_gate_graph(nt, v3, w, u, v, uv)),
        ("floating_rock", lambda nt, v3, w, u, v, uv: build_floating_rock_graph(nt, v3, w, u, v)),
    ]

    for name, fn in specs:
        bake_material_set(plane, name, fn)

    print(f"[BAKE] Completed all {len(specs)} PBR texture sets in {time.perf_counter() - t_all:.2f}s -> {OUT_DIR}")


if __name__ == "__main__":
    main()
