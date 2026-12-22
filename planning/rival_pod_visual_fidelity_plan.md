# Rival Pod Visual Fidelity Plan

> **Goal:** Bring all 12 opponent pod models (`src/race/RivalPodModel.ts` + `src/race/pods/*`) close to the player pod's visual quality (`src/pod/PodMeshBuilder.ts`) while keeping frame-rate impact minimal (target **≤ 5% FPS regression** on a full 7-rival grid).

---

## 1. Current Baseline & Bottleneck Analysis

After the 12-hull redesign (`c2f49f8`), every rival already has a distinct silhouette, livery, mod hardware, custom binder style, and multi-nozzle plumes. The remaining visual gap vs. the player pod comes from **surface richness, dynamic VFX, and animated secondary parts** — not raw polygon count.

| Metric | Player Pod (`PodMeshBuilder.ts`, ×1) | Current Rival Pod (`RivalPodModel.ts`, ×1) | Why It Matters at ×7 Rivals |
|---|---:|---:|---|
| **Draw calls** | 104+ `new THREE.Mesh(...)` sites (higher at runtime due to engine/mount loops) | **18** close / **16** beyond 130 m | Draw-call & state-change overhead scales linearly with pod count |
| **Triangles** | High (multi-part detailed sub-meshes) | **1,772–2,660** pre-mod (**2,072–3,032** max w/ mod) | GPU vertex cost is already very cheap on modern hardware |
| **Shadow casters** | 34+ `castShadow = true` sites | **3** (body meshes only, culled > 130 m) | Shadow pass multiplies geometry/draw-call cost |
| **Dynamic `PointLight`s** | **1** (`damperLight`) | **0** | **Biggest trap:** every active `PointLight` is evaluated per pixel across *all* `MeshStandardMaterial` objects in the scene |
| **Custom `ShaderMaterial`s** | **7** (3 plasma + 4 exhaust) | **0** | Extra shader switches & transparent overdraw |
| **Procedural textures** | **8 `CanvasTexture`s** (dust, roughness, braided cable bump, titanium, louvers) | **0** (+1 shared `DataTexture` for wash) | High value visually; nearly free GPU-side *if shared* |
| **Per-frame CPU vertex updates** | **9 dynamic buffers** (3 plasma + 6 cable/conduit tubes) + `updateMatrixWorld(true)` | **0** (matrix/scale transforms only) | JS + GPU buffer-upload spikes if run on all 7 rivals |

### Hard Non-Negotiables (Keep Off Rivals)
To protect the ~5% FPS budget, do **not** add these to every rival:
- **No per-rival `PointLight`s** (use fake additive ground-glow decals or emissive hulls instead).
- **No unmerged sub-mesh explosions** (continue merging static geometry per material bucket).
- **No expanding shadow casters beyond body meshes** (keep ≤ 3 shadow casters per rival, culled beyond 130 m).
- **No per-frame CPU tube tessellation on distant rivals** (reserve dynamic geometry for LOD0 only, or drive wobble purely in a vertex shader).

---

## 2. Tactics to Increase Rival Visual Fidelity

Organized from **highest visual-per-FPS payoff** to **higher-cost close-up polish**:

### Tactic A — Shared Procedural PBR Textures (Near-Zero FPS Cost, High Impact)
Currently rivals use flat untextured `MeshStandardMaterial` values, making hulls look like clean plastic next to the player's dusty, brushed-metal pod.
- **Action:** Extract the procedural texture generators from `PodMeshBuilder.ts` (brushed/weathered metal color + roughness, titanium paneling, louver emissive) into a shared module (e.g., `src/pod/SharedPodTextures.ts`) created once and reused across the player and all rivals.
- **Requirement:** Give `podPrimitives.ts` helpers (`lathe`, `box`, `cyl`, `wedge`, `fin`) consistent world-scale UV tiling so textures never stretch across merged shapes.
- **Bonus:** Add a **shared normal/bump map** (panel seams, rivets, brushed grain) to simulate beveled edges and fasteners with **0 extra triangles and 0 extra draw calls**.
- **FPS cost:** ~0–1% (1 extra texture sample per pixel on rivals; zero extra draw calls; single VRAM copy shared by all 12 models).

### Tactic B — Baked Vertex Ambient Occlusion / Crevice Darkening (Zero Draw Calls)
Realism drops sharply when merged primitives meet with no darkening in crevices (under wings, inside intake cowls, around nozzles).
- **Action:** During `merge()` in `RivalPodModel.ts`, optionally bake cheap per-vertex darkening (`color` attribute + `vertexColors: true` on material) based on distance from the nacelle/cockpit core axis and nose-to-tail position (e.g., slight soot darkening around nozzles, brighter exposed ridges).
- **FPS cost:** **0% runtime** (computed once at race load; negligible vertex attribute cost).

### Tactic C — Animated Secondary Details (Low Cost, High "Aliveness")
Static engines look toy-like in close-up chases and photo-like camera angles.
- **Spinning Intake Fans:** Add 1 shared low-poly blade-disc mesh per engine (2 meshes/pod) rotating by `pLeft`/`pRight` throttle speed. Cull alongside cables beyond 130 m.
- **Reactive Heat Louvers / Glow Trim:** Upgrade the existing `glow` / `metal` material response so engine vents visibly shift from dark gunmetal → molten orange-gold → white-hot overheat pulse (driven by a single uniform/emissive color lerp — zero extra draw calls).
- **Micro-Vibration & Idle Bob:** Already present in `update()`; add subtle high-speed aero buffet roll/pitch jitter scaled by `speedMs`, matching the player pod's sense of velocity.
- **FPS cost:** ~0.5–1% (+2 draw calls/pod close-up, 0 extra draw calls > 130 m).

### Tactic D — Distance-Gated (LOD) Shader VFX (Big Close-Up Payoff, Capped Cost)
The biggest visual tell when you pull alongside a rival is their flat additive cone plumes and rigid box binder vs. the player's shimmering plasma arc and volumetric exhaust shader.
- **LOD0 (Nearest 1–2 rivals within ~45 m):**
  - Replace the flat additive binder box/shape with a **vertex-shader-animated plasma arc** (same shader look as the player's plasma binder, **zero CPU buffer uploads** — all crackle happens on the GPU via `uTime`!).
  - Replace the flat cone plumes with a **shared volumetric exhaust `ShaderMaterial`** (reusing the player's exhaust shader with per-instance color uniforms or a small fixed pool of materials).
  - Keep detailed tow cables visible; optionally swap the closest rival's cables to a slightly sagged vertex-shader curve (no CPU tessellation).
- **LOD1 (45 m – 130 m):** Keep current merged PBR meshes + spinning fans + flat additive binder/plumes.
- **LOD2 (> 130 m):** Cull shadows, cables, and spinning fans (14–16 draw calls total, ultra-light).
- **FPS cost:** ~1.5–2.5% worst-case because only **1–2 pods** pay the shader/overdraw cost at any time.

### Tactic E — Fake Underglow & Brake/Nitro Readability (Replaces `PointLight`s)
Instead of `PointLight`s (which kill fragment performance across the whole track), emulate the player's `damperLight` cheaply:
- **Action:** Add 1 small soft radial-gradient ground/belly quad under each rival (or shared projected decal) with additive blending, visible **only** during `nitroActive`, `coolantActive`, or `landingBoost`. Zero dynamic lights in the Three.js light loop.
- **FPS cost:** < 0.5% (1 tiny transparent quad only when boosting).

### Tactic F — Per-Hull Material Contrast & Weathered Livery Accents
Even without extra geometry, `MaterialPreset` in `podPrimitives.ts` can be enriched with:
- Clearcoat / higher-contrast roughness separation (matte carbon `roughness: 0.78` vs. glossy canopy `roughness: 0.05` vs. brushed chrome `metalness: 0.92`).
- Biome-aware subtle dust/frost tinting (slight ochre grit on desert tracks, frost sheen on glacier tracks) applied once at race load via `primary`/`roughness` adjustment — **0% runtime cost**.

### Tactic G — Material/Draw-Call Consolidation (Reclaiming Budget)
If you want even more headroom for Tactics A–D:
- Currently `RivalPodModel` creates **5 separate `MeshStandardMaterial`s per rival** × 7 rivals. Using shared materials + vertex colors (or a small palette/atlas texture) reduces WebGL program/uniform state switches and lets you keep total close-up frame time flat or *faster* than today even with richer visuals.

---

## 3. Blender-Generated Pods vs. Procedural Three.js Generation

### Direct Verdict
**Generating pods in Blender produces noticeably better hero geometry and baked textures, *and can run at the same or better FPS* than procedural Three.js — as long as meshes are properly merged, atlased, and LOD'd.** The tradeoff is **not FPS**; it is **asset size, tooling pipeline, and slower iteration**.

### Side-by-Side Comparison

| Dimension | Current Procedural (`podPrimitives.ts`) | Blender-Generated (`.glb` / glTF 2.0) |
|---|---|---|
| **Visual ceiling** | Good silhouettes & sharp sci-fi shapes; limited by primitive intersections, lack of smooth bevels, organic sculpting, and custom UVs | **Much higher:** smooth beveled edges, organic fuselages, sculpted intakes/vents, true UV unwrapping, crisp **baked normal maps & ambient occlusion**, painted wear/stripes/decals |
| **Runtime FPS (properly exported)** | 18 draw calls, 2k–3k tris/pod | **Equal or better!** A single UV-atlased mesh per pod + 1 PBR material can be **3–6 draw calls/pod** (body, canopy, glow/emissive, plumes, cables) at 3k–6k tris with baked normals looking like 50k tris |
| **Runtime FPS (poorly exported)** | Guardrails enforced in code | **Worse** if exported with dozens of unmerged objects, 4K uncompressed textures, or multiple unique materials |
| **Bundle / Load size** | **~0 KB binary assets** (~80 KB minified TS); instant load | **~300 KB – 1.5 MB per pod** (with Draco/meshopt + KTX2/WebP), totaling **~4–18 MB** for all 12 pods if loaded eagerly (mitigate by lazy-loading only the 1–7 rivals in the active race!) |
| **Mod & livery flexibility** | Dynamic per-rival color/mod hardware swaps in code (`addModHardware`, `MaterialPreset`) | Easy for colors (via texture/material slot), slightly more work for mod hardware (requires dedicated anchor empties/sockets inside the `.glb` or separate modular `.glb` attachments) |
| **Iteration & maintenance** | Fast for AI/devs to tweak in TypeScript, 100% diffable in Git | Requires Blender skills/scripts (`bpy`), binary asset reviews, and an export optimization pipeline |
| **Initial setup cost** | Already built and verified | Medium-high (Blender modeling/scripting, UV atlasing, compression pipeline, `GLTFLoader` + `DRACOLoader`/`KTX2Loader` integration) |

### When Blender *Definitely* Wins on Both Visuals AND FPS
If you bake **high-poly → low-poly normal maps + AO maps** in Blender:
- A **3,000-triangle** Blender mesh with a **1024×1024 baked normal + ORM (Occlusion/Roughness/Metallic) + albedo atlas** will look *dramatically* more detailed than a procedural pod — with bevels, recessed panel lines, bolts, grilles, and crevice shadows — while actually using **fewer draw calls** than today (1 merged static hull mesh + canopy + plumes + binder + cables).
- Because the game already loads Three.js on WebGL, **lazy-loading only the rivals present in a race** keeps initial page load fast.

### Recommended Strategy: **Hybrid Pipeline**
Rather than rewriting all 12 pods in Blender at once:
1. **Short term (quick win, pure code):** Ship **Tactics A–E** on the existing procedural pods. You get shared weathered PBR textures, normal/bump grain, vertex AO, spinning fans, and LOD0 shader plasma/exhaust — huge visual leap with zero new binary assets or build dependencies.
2. **Medium term (selective Blender hero pass):** Pilot Blender on **1–2 flagship pods first** (e.g., Sable's `crownline` and Nyx's `spectre` or Vex's `lancer`), exported via a repeatable script/pipeline:
   - Single static mesh per logical moving part (`leftEngine`, `rightEngine`, `cockpit`, `canopy`), plus named `Empty` sockets (`mod_anchor`, `cable_eng`, `cable_cockpit`, `nozzle_0..N`, `fan_center`).
   - **Meshopt / Draco** geometry compression.
   - **1024×1024 (or 512×512 for distant LOD)** atlas textures (`albedo`, `normal`, `ORM`, `emissive`) in **KTX2 (BasisU) or WebP**.
   - **Automatic fallback** to the existing procedural `buildRivalPodParts(id)` while loading or if an asset fails — zero risk to existing gameplay.
   - **Optional Blender → LOD1/LOD2 decimation** (e.g., Decimate modifier to ~1,200 tris for > 130 m).

---

## 4. Phased Implementation Roadmap

### Phase 1 — Shared Textures, Surface Detail & Vertex AO (Pure Code, ~0–1% FPS)
- [ ] Extract procedural texture generators from `src/pod/PodMeshBuilder.ts` into `src/pod/SharedPodTextures.ts` (singleton, cached, never disposed per rival).
- [ ] Add a shared brushed-metal/panel-seam normal or bump texture.
- [ ] Ensure consistent UV scaling across `podPrimitives.ts` helpers.
- [ ] Add subtle baked vertex AO / nozzle soot darkening during `merge()` in `src/race/RivalPodModel.ts`.
- [ ] Tune `MaterialPreset` roughness/metalness contrast across all 12 pods.

### Phase 2 — Animated Life & Cheap Readability (~1% FPS)
- [ ] Add 1 shared spinning intake-fan disc per engine (2 meshes/pod, culled > 130 m alongside cables).
- [ ] Enhance reactive heat-louver / vent emissive shift tied to `heatLeft`/`heatRight`.
- [ ] Add subtle high-speed aero buffet jitter matching the player pod.
- [ ] Add 1 lightweight additive ground-glow quad per pod (active only on nitro/coolant/landing boost) instead of `PointLight`s.

### Phase 3 — LOD0 Shader Plasma Binder & Volumetric Exhaust (~1.5–2.5% FPS)
- [ ] Build a **GPU vertex-shader plasma binder** (zero CPU buffer uploads per frame) shared across all rivals.
- [ ] Reuse a shared volumetric exhaust plume `ShaderMaterial` for the **nearest 1–2 rivals within ~45 m** (LOD0), falling back to current fast additive cones for LOD1/LOD2.
- [ ] Manage LOD assignment cleanly inside `AiRaceManager.updateVisuals()` (rank by `distSq` to camera).

### Phase 4 — Optional Blender Pilot (High Visual Ceiling, Equal/Better FPS)
- [ ] Add `GLTFLoader` support with lazy per-rival loading and procedural fallback in `RivalPodModel.ts`.
- [ ] Define the Blender socket/material export contract (`assets/models/pods/<id>.glb`, single atlas, ≤ 5k tris LOD0, ≤ 1.5k tris LOD1, baked normal + ORM + emissive).
- [ ] Pilot on **2 flagship pods** (`crownline` + `lancer` or `spectre`), benchmark FPS & bundle size, and expand to the remaining 10 only if the payoff justifies the authoring effort.

---

## 5. Verification & Profiling Checklist

Before merging each phase:
1. **`npm run build`** passes cleanly (`tsc --noEmit && vite build`).
2. **FPS budget check:** Capture median FPS & 95th-percentile frame time on a full 7-rival grid (e.g., `cc10` Crownfall Meridian starting grid + mid-race pack) **before and after** — confirm **≤ 5% regression**.
3. **Draw-call & texture check:** Verify `renderer.info.render.calls`, `renderer.info.memory.textures`, and `renderer.info.memory.geometries` stay stable across repeated race restarts (no leaked GPU resources on `dispose()`).
4. **Visual sanity check:** Verify close-up (10–25 m), mid-range (50–80 m), and distant (> 130 m) LOD transitions show no jarring popping, stretched UVs, or missing plumes/cables.
