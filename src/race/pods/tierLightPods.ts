import {
  box,
  cyl,
  fin,
  lathe,
  nozzleCollar,
  parts,
  ring,
  sphere,
  strut,
  wedge,
  type Geo,
  type ModelParts,
} from './podPrimitives';

/**
 * Light / speedster opponent pod blueprints (all tuned to <= 2,600 tris before mod hardware):
 *  - buildDartPod:        Juno Pike ("The Prodigy") — twin-needle delta interceptor
 *  - buildLancerPod:      Vex Corran ("The Hothead") — stretched twin-spear dragster
 *  - buildLancerScrapPod: Kade Rourke ("Wildcard") — asymmetric scrapyard kitbash Lancer
 */

/**
 * Dart — Twin-Needle Delta Interceptor (Juno Pike: magenta / cyan, nitro).
 * Narrow, razor-agile stance with vertically-stacked twin micro-nozzles, forward-swept
 * outboard delta canards, tall dorsal shark-fin, chevron binder, and V-tail needle cockpit.
 */
export function buildDartPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- Right Engine (mirrored to left; outboard = +X, inboard = -X) ---
  // Sleek vertically-ovaled needle-nose lathe core (feeds cleanly into twin vertical nozzles)
  e.body.push(
    lathe(
      [
        [0.015, 0.0],
        [0.16, 0.35],
        [0.31, 0.95],
        [0.38, 1.55],
        [0.39, 2.05],
        [0.36, 2.65],
        [0.32, 3.22],
      ],
      12,
      -3.4,
      0.88,
      1.12
    )
  );
  // Subtle inboard cheek fairing strake
  e.body.push(box(0.12, 0.24, 1.35, -0.3, -0.02, -1.65, 0, 0.06, 0));

  // Razor pitot spike & nose intake splitter vanes
  e.metal.push(cyl(0.085, 0.008, 0.72, 8, 0, 0, -3.68));
  e.metal.push(fin(0.03, 0.22, 0.55, 0.12, 0.18, 0, 0.14, -3.0));
  e.metal.push(fin(0.03, 0.22, 0.55, 0.12, 0.18, 0, -0.14, -3.0, 0, 0, Math.PI));

  // Glowing cyan intake collar ring + accent binder-station ring
  e.glow.push(ring(0.21, 0.028, -2.92, 12, 0.9, 1.14, 5));
  e.accent.push(ring(0.32, 0.032, -2.45, 12, 0.9, 1.14, 5));
  e.metal.push(box(0.18, 0.08, 0.24, -0.26, 0.0, -2.45));

  // Forward-swept outboard delta canard + rear anhedral winglet
  e.accent.push(fin(0.045, 0.74, 1.05, 0.26, -0.42, 0.24, -0.02, -1.75, 0, 0, -Math.PI / 2 + 0.1));
  e.glow.push(box(0.03, 0.16, 0.3, 0.97, 0.08, -2.17));
  e.body.push(fin(0.04, 0.48, 0.85, 0.18, 0.34, 0.24, -0.06, -0.62, 0, 0, -Math.PI / 2 - 0.12));

  // Glowing flank plasma strip
  e.glow.push(box(0.035, 0.04, 1.75, 0.335, 0.04, -1.55));

  // Tall swept dorsal shark-fin (aft of nitro bottles) + glowing leading edge + ventral strake
  e.accent.push(fin(0.045, 0.78, 1.15, 0.22, 0.52, 0, 0.36, -0.58));
  e.glow.push(strut(0, 0.38, -1.13, 0, 1.1, -0.17, 0.022, 5));
  e.body.push(fin(0.04, 0.42, 0.95, 0.2, 0.36, 0, -0.35, -0.65, 0, 0, Math.PI));

  // Twin vertically-stacked micro-nozzles with metallic bulkhead & dual collars
  e.metal.push(box(0.34, 0.58, 0.26, 0, 0, -0.24));
  e.metal.push(nozzleCollar(0.21, -0.08, 0.22, 10, 0, 0.15));
  e.metal.push(nozzleCollar(0.21, -0.08, 0.22, 10, 0, -0.15));
  e.glow.push(cyl(0.15, 0.15, 0.04, 8, 0, 0.15, -0.04));
  e.glow.push(cyl(0.15, 0.15, 0.04, 8, 0, -0.15, -0.04));

  // --- Cockpit (slim needle dart hull + teardrop canopy + canted V-tails) ---
  c.body.push(
    lathe(
      [
        [0.02, 0.0],
        [0.42, 0.55],
        [0.82, 1.35],
        [0.86, 2.05],
        [0.66, 2.8],
        [0.24, 3.35],
      ],
      12,
      -1.65,
      0.84,
      0.68
    )
  );
  // Chiseled dart nose prow + splinter tip + side chines + belly keel
  c.body.push(wedge(0.68, 0.34, 1.3, 0, -0.04, -1.45));
  c.accent.push(wedge(0.32, 0.16, 0.9, 0, 0.02, -1.95));
  c.accent.push(
    box(0.18, 0.22, 1.5, 0.66, -0.06, -0.15, 0, -0.14, 0),
    box(0.18, 0.22, 1.5, -0.66, -0.06, -0.15, 0, 0.14, 0)
  );
  c.metal.push(wedge(0.46, 0.24, 1.8, 0, -0.44, 0.15, 0, 0, Math.PI));

  // Low-profile elongated teardrop canopy + rim collar
  canopy.push(sphere(0.54, 0, 0.34, -0.25, 0.92, 0.58, 1.72, 10, 7));
  c.metal.push(box(0.96, 0.06, 1.45, 0, 0.28, -0.2));

  // Twin canted V-tail stabilizer fins + subtle lower fletching strakes
  c.accent.push(
    fin(0.06, 0.92, 1.05, 0.24, 0.55, 0.36, 0.22, 1.05, 0, 0, -0.46),
    fin(0.06, 0.92, 1.05, 0.24, 0.55, -0.36, 0.22, 1.05, 0, 0, 0.46)
  );
  c.body.push(
    fin(0.045, 0.38, 0.72, 0.16, 0.28, 0.32, -0.16, 1.12, 0, 0, -2.35),
    fin(0.045, 0.38, 0.72, 0.16, 0.28, -0.32, -0.16, 1.12, 0, 0, 2.35)
  );

  // Sleek dorsal spine glow strip + V-tail root accents + tailcone micro-beacon
  c.glow.push(box(0.09, 0.06, 1.35, 0, 0.38, 0.95, 0.22, 0, 0));
  c.glow.push(
    box(0.05, 0.06, 0.75, 0.36, 0.26, 1.08, 0, 0, -0.46),
    box(0.05, 0.06, 0.75, -0.36, 0.26, 1.08, 0, 0, 0.46)
  );
  c.metal.push(cyl(0.14, 0.24, 0.28, 8, 0, -0.02, 1.72));
  c.glow.push(cyl(0.1, 0.1, 0.06, 8, 0, -0.02, 1.87));

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.21,
    nozzleZ: -0.08,
    nozzles: [
      { x: 0, y: 0.15, z: -0.08, r: 0.21 },
      { x: 0, y: -0.15, z: -0.08, r: 0.21 },
    ],
    cockpitScale: 0.66,
    engineX: 1.18,
    engineY: -0.04,
    engineZ: 0,
    cockpitY: 0.78,
    cockpitZ: 4.95,
    binderStyle: 'chevron',
    binderY: 0,
    binderZ: -2.45,
    cableEngineAnchor: [-0.14, 0.04, -0.04],
    cableCockpitAnchor: [0.32, -0.04, -0.82],
    modAnchor: [0.02, 0.06, -0.1],
    materials: {
      bodyMetalness: 0.62,
      bodyRoughness: 0.26,
      accentMetalness: 0.58,
      accentRoughness: 0.28,
      metalColor: 0x242a34,
      canopyColor: 0x091a28,
      canopyRoughness: 0.06,
      canopyEmissiveIntensity: 0.18,
    },
  };
}

/**
 * Lancer — Dragster Twin-Spear Jousting Pod (Vex Corran: crimson / black / orange glow, nitro).
 * Stretched top-fuel dragster silhouette with extra-long barrels, triple-pronged jousting lance
 * nose, exposed outboard exhaust headers, huge rear knife-blade fins, and a raised twin-strut GT wing.
 */
export function buildLancerPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- Right Engine (mirrored to left; outboard = +X, inboard = -X) ---
  // Extra-long slender dragster turbine barrel (~3.85m, zNose = -3.85)
  e.body.push(
    lathe(
      [
        [0.04, 0.0],
        [0.24, 0.45],
        [0.35, 1.1],
        [0.37, 2.0],
        [0.35, 3.05],
        [0.3, 3.72],
      ],
      12,
      -3.85,
      0.96,
      1.02
    )
  );
  // Black forward intake cowl hood + twin barrel clamp rings
  e.accent.push(wedge(0.32, 0.16, 1.55, 0, 0.36, -2.55));
  e.accent.push(
    ring(0.37, 0.036, -2.75, 12, 0.97, 1.03, 4),
    ring(0.36, 0.036, -0.95, 12, 0.97, 1.03, 4)
  );

  // Menacing triple-pronged jousting lance nose (long central spear + upper/lower splitter blades)
  e.metal.push(cyl(0.065, 0.006, 1.35, 8, 0, 0, -4.38));
  e.accent.push(cyl(0.14, 0.08, 0.24, 8, 0, 0, -3.76));
  e.accent.push(
    box(0.05, 0.09, 1.15, 0, 0.26, -3.95, -0.08, 0, 0),
    wedge(0.05, 0.09, 0.42, 0, 0.2, -4.68, -0.08, 0, 0),
    box(0.05, 0.09, 1.15, 0, -0.26, -3.95, 0.08, 0, 0),
    wedge(0.05, 0.09, 0.42, 0, -0.2, -4.68, 0.08, 0, Math.PI)
  );
  e.metal.push(
    strut(0, 0.18, -3.55, 0, 0.28, -3.85, 0.025, 5),
    strut(0, -0.18, -3.55, 0, -0.28, -3.85, 0.025, 5)
  );
  e.glow.push(cyl(0.18, 0.14, 0.1, 8, 0, 0, -3.68));

  // Exposed outboard side exhaust header pipes (3 angled pipes + collector rail + hot tip)
  e.metal.push(
    strut(0.32, 0.06, -2.55, 0.56, 0.14, -1.95, 0.048, 6),
    strut(0.33, 0.02, -2.1, 0.57, 0.1, -1.5, 0.048, 6),
    strut(0.32, -0.02, -1.65, 0.56, 0.06, -1.05, 0.048, 6),
    strut(0.56, 0.14, -1.95, 0.56, 0.06, -0.95, 0.055, 6)
  );
  e.glow.push(cyl(0.042, 0.042, 0.06, 6, 0.56, 0.05, -0.93));

  // Glowing longitudinal plasma heat-vent slots along flanks
  e.glow.push(
    box(0.04, 0.075, 2.15, 0.355, -0.11, -1.85),
    box(0.035, 0.055, 1.85, -0.345, 0.0, -1.95)
  );

  // HUGE tall swept knife-blade dorsal stabilizer fin at rear + root fairing + glowing trailing edge
  e.accent.push(fin(0.045, 1.05, 1.55, 0.24, 0.72, 0, 0.34, -0.62));
  e.body.push(fin(0.075, 0.34, 1.65, 0.85, 0.32, 0, 0.32, -0.68));
  e.glow.push(strut(0, 0.36, 0.15, 0, 1.37, 0.22, 0.02, 5));
  e.accent.push(fin(0.04, 0.36, 1.05, 0.22, 0.38, 0, -0.34, -0.58, 0, 0, Math.PI));

  // Single hot tapered drag nozzle with collar, inner glow ring & 4 diffuser fins
  e.metal.push(nozzleCollar(0.31, 0.05, 0.28, 10, 0, 0));
  e.glow.push(ring(0.24, 0.032, 0.11, 10, 1, 1, 4));
  e.metal.push(
    box(0.04, 0.14, 0.34, 0.34, 0, 0.06, 0, 0.12, 0),
    box(0.04, 0.14, 0.34, -0.34, 0, 0.06, 0, -0.12, 0),
    box(0.14, 0.04, 0.34, 0, 0.34, 0.06, -0.12, 0, 0),
    box(0.14, 0.04, 0.34, 0, -0.34, 0.06, 0.12, 0, 0)
  );

  // --- Cockpit (elongated low-slung dragster + angular visor + raised twin-strut GT drag wing) ---
  c.body.push(
    lathe(
      [
        [0.04, 0.0],
        [0.38, 0.65],
        [0.78, 1.55],
        [0.88, 2.35],
        [0.78, 3.15],
        [0.42, 3.75],
      ],
      12,
      -2.0,
      0.84,
      0.62
    )
  );
  // Front splitter chin + hood cowl + low sidepod skirts + rear diffuser
  c.accent.push(
    box(0.82, 0.06, 0.68, 0, -0.22, -1.55),
    wedge(0.58, 0.16, 1.25, 0, 0.28, -1.05),
    box(0.22, 0.28, 1.85, 0.72, -0.1, 0.25),
    box(0.22, 0.28, 1.85, -0.72, -0.1, 0.25)
  );
  c.metal.push(box(0.95, 0.22, 0.45, 0, -0.24, 1.48));

  // Sharp angular visor canopy + brow frame + sloping fastback spine
  canopy.push(
    wedge(0.86, 0.36, 1.15, 0, 0.44, -0.35),
    box(0.84, 0.16, 0.62, 0, 0.49, 0.48, 0.16, 0, 0)
  );
  c.metal.push(box(0.9, 0.05, 0.12, 0, 0.58, 0.18));
  c.body.push(wedge(0.76, 0.34, 0.92, 0, 0.35, 1.2, 0, Math.PI, 0));

  // Raised rear twin-strut GT drag wing (distinctive wide horizontal blade across rear!)
  c.metal.push(
    strut(0.42, 0.26, 1.15, 0.48, 1.02, 1.48, 0.045, 6),
    strut(-0.42, 0.26, 1.15, -0.48, 1.02, 1.48, 0.045, 6)
  );
  c.accent.push(box(2.15, 0.075, 0.48, 0, 1.05, 1.5, -0.1, 0, 0));
  c.body.push(
    box(2.05, 0.045, 0.16, 0, 1.13, 1.66, -0.22, 0, 0),
    fin(0.05, 0.44, 0.62, 0.46, 0.12, 1.08, 0.86, 1.52),
    fin(0.05, 0.44, 0.62, 0.46, 0.12, -1.08, 0.86, 1.52)
  );

  // Glowing rear brake / core light bar + high-mount wing strip
  c.glow.push(
    box(0.88, 0.08, 0.06, 0, 0.08, 1.72),
    box(0.95, 0.04, 0.05, 0, 1.01, 1.73)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.31,
    nozzleZ: 0.05,
    cockpitScale: 0.68,
    engineX: 1.26,
    engineY: 0,
    engineZ: -0.35,
    cockpitY: 0.76,
    cockpitZ: 5.55,
    binderStyle: 'twin',
    binderY: 0,
    binderZ: -2.75,
    cableEngineAnchor: [-0.16, 0.06, 0.06],
    cableCockpitAnchor: [0.3, -0.06, -0.85],
    modAnchor: [0, -0.02, -0.35],
    materials: {
      bodyMetalness: 0.68,
      bodyRoughness: 0.28,
      accentMetalness: 0.48,
      accentRoughness: 0.34,
      metalColor: 0x1e222a,
      metalMetalness: 0.86,
      metalRoughness: 0.26,
      canopyColor: 0x160a08,
      canopyRoughness: 0.08,
      canopyEmissiveIntensity: 0.2,
    },
  };
}

/**
 * Lancer Scrap — Asymmetric Scrapyard Kitbash Lancer (Kade Rourke: lime / slate / raw metal, nitro).
 * Explicit asymmetric leftEngine + leftNozzles:
 *  - Right engine: salvaged patched Lancer barrel with crooked bolt-on armor slab & braced jagged fin
 *  - Left engine (scale.x = +1, outboard = -X): stripped-down OPEN SKELETAL TRUSS cage with hex rings,
 *    glowing exposed core coils, outboard strapped fuel drum, and offset extended raw exhaust pipe
 *  - Cockpit: bare-bones buggy tub with exposed 9-bar tubular roll-cage & skewed makeshift spoiler
 */
export function buildLancerScrapPod(): ModelParts {
  const rEng = parts();
  const lEng = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT Engine (outboard = +X, inboard = -X): Salvaged Patched Lancer Barrel ---
  rEng.body.push(
    lathe(
      [
        [0.06, 0.0],
        [0.25, 0.42],
        [0.35, 1.05],
        [0.37, 2.0],
        [0.34, 2.95],
        [0.29, 3.5],
      ],
      10,
      -3.55,
      0.98,
      1.0
    )
  );
  // Bent shortened salvaged lance nose spike + slightly askew intake collar ring
  rEng.metal.push(cyl(0.06, 0.015, 0.85, 7, 0.02, -0.02, -3.92, true, 0.05, -0.06, 0));
  rEng.metal.push(ring(0.32, 0.036, -2.55, 10, 1, 1, 4, 0, 0, 0.06, -0.05, 0));

  // Crooked oversized bolt-on outer armor plate + front ram patch + welded top strap
  rEng.accent.push(box(0.11, 0.64, 1.78, 0.42, -0.02, -1.65, 0.05, -0.06, -0.14));
  rEng.metal.push(
    wedge(0.18, 0.44, 0.72, 0.36, -0.08, -2.75, 0.06, -0.18, -0.12),
    box(0.76, 0.06, 0.32, 0.02, 0.37, -2.42, 0, 0.08, -0.06)
  );
  rEng.body.push(box(0.1, 0.34, 0.95, 0.44, -0.26, -0.95, -0.06, 0.08, 0.16));

  // Mismatched crooked welded jagged fin + steel diagonal turnbuckle brace + stub ventral fin
  rEng.accent.push(fin(0.05, 0.76, 0.92, 0.38, 0.28, 0.06, 0.34, -0.6, 0, 0.04, -0.2));
  rEng.metal.push(
    strut(0.32, 0.16, -0.58, 0.18, 0.74, -0.42, 0.028, 5),
    fin(0.045, 0.3, 0.64, 0.26, 0.15, -0.04, -0.34, -0.68, 0, 0, Math.PI + 0.18)
  );

  // Glowing patched external fuel line + glowing crack behind crooked armor slab
  rEng.glow.push(
    strut(-0.34, 0.14, -2.55, -0.38, 0.04, -1.45, 0.036, 5),
    strut(-0.38, 0.04, -1.45, -0.3, 0.18, -0.35, 0.036, 5),
    box(0.04, 0.1, 1.1, 0.37, 0.18, -1.55, 0.04, -0.04, 0)
  );

  // Rough collar nozzle + oversized welded flange + hot core
  rEng.metal.push(nozzleCollar(0.3, 0.0, 0.24, 10, 0, 0));
  rEng.accent.push(ring(0.33, 0.038, -0.14, 10, 1, 1, 4));
  rEng.glow.push(cyl(0.22, 0.22, 0.05, 8, 0, 0, 0.04));

  // --- LEFT Engine (explicit scale.x = +1 -> outboard = -X, inboard = +X): Open Skeletal Truss ---
  // Stripped smaller bare-metal inner turbine core + nose hub
  lEng.metal.push(
    lathe(
      [
        [0.06, 0.0],
        [0.2, 0.35],
        [0.22, 1.4],
        [0.2, 2.55],
        [0.18, 3.05],
      ],
      10,
      -3.15
    )
  );
  lEng.accent.push(cyl(0.16, 0.08, 0.35, 8, 0, 0, -3.25));

  // Exposed 4-bar welded tubular cage + 3 hexagonal steel frame rings + X-cross weld struts
  lEng.metal.push(
    ring(0.38, 0.036, -2.85, 6, 1, 1, 4),
    ring(0.4, 0.036, -1.65, 6, 1, 1, 4),
    ring(0.37, 0.036, -0.45, 6, 1, 1, 4),
    strut(-0.29, 0.28, -2.95, -0.27, 0.27, -0.32, 0.032, 5),
    strut(0.29, 0.28, -2.95, 0.27, 0.27, -0.32, 0.032, 5),
    strut(-0.29, -0.28, -2.95, -0.27, -0.27, -0.32, 0.032, 5),
    strut(0.29, -0.28, -2.95, 0.27, -0.27, -0.32, 0.032, 5),
    strut(-0.29, 0.28, -2.85, 0.27, 0.27, -1.65, 0.024, 5),
    strut(-0.29, -0.28, -1.65, -0.27, 0.27, -0.45, 0.024, 5),
    box(0.18, 0.14, 0.24, 0.36, 0.0, -2.45)
  );
  // Partial salvaged lime cowling scraps riveted to the open truss
  lEng.body.push(
    box(0.34, 0.06, 1.05, 0.05, 0.36, -2.25, 0, 0, -0.14),
    box(0.06, 0.3, 0.85, 0.38, 0.02, -1.05, 0, 0, 0.08)
  );

  // Exposed bright side fuel drum strapped outboard (-X) with domed end-caps, clamp rings & feed hose
  lEng.body.push(cyl(0.17, 0.17, 1.45, 10, -0.56, -0.05, -1.68));
  lEng.accent.push(
    cyl(0.175, 0.12, 0.14, 10, -0.56, -0.05, -2.44),
    cyl(0.12, 0.175, 0.14, 10, -0.56, -0.05, -0.92)
  );
  lEng.metal.push(
    ring(0.185, 0.026, -2.1, 8, 1, 1, 4, -0.56, -0.05),
    ring(0.185, 0.026, -1.25, 8, 1, 1, 4, -0.56, -0.05),
    strut(-0.29, 0.2, -2.1, -0.45, 0.05, -2.1, 0.026, 5),
    strut(-0.28, -0.2, -1.25, -0.45, -0.12, -1.25, 0.026, 5)
  );
  lEng.glow.push(strut(-0.56, 0.1, -1.0, -0.18, 0.08, -0.62, 0.028, 5));

  // Glowing exposed plasma core coils visible right through the open truss
  lEng.glow.push(
    ring(0.245, 0.032, -2.35, 10, 1, 1, 4),
    ring(0.255, 0.032, -1.85, 10, 1, 1, 4),
    ring(0.245, 0.032, -1.35, 10, 1, 1, 4),
    box(0.05, 0.05, 1.35, 0, -0.23, -1.85)
  );

  // Raw extended offset open exhaust stove-pipe + collar + diagonal prop strut
  lEng.metal.push(
    cyl(0.24, 0.21, 0.56, 10, 0.04, -0.03, -0.06),
    nozzleCollar(0.26, 0.24, 0.22, 10, 0.04, -0.03),
    strut(0.27, 0.25, -0.42, 0.16, 0.16, 0.14, 0.024, 5)
  );
  lEng.glow.push(cyl(0.19, 0.19, 0.06, 8, 0.04, -0.03, 0.26));

  // --- Cockpit (bare-bones faceted buggy tub + exposed 9-bar roll-cage + skewed makeshift spoiler) ---
  c.body.push(
    lathe(
      [
        [0.12, 0.0],
        [0.55, 0.45],
        [0.88, 1.25],
        [0.92, 2.15],
        [0.7, 2.95],
        [0.42, 3.25],
      ],
      6,
      -1.65,
      0.94,
      0.66
    )
  );
  // Front skid bumper + belly pan + single mismatched right side hood panel + welded left side bumper bar
  c.metal.push(
    box(0.86, 0.14, 0.22, 0, -0.18, -1.68),
    box(1.1, 0.12, 1.9, 0, -0.48, 0.15),
    strut(-0.96, -0.05, -0.95, -0.96, -0.05, 0.95, 0.042, 6),
    strut(-0.72, -0.05, -0.75, -0.96, -0.05, -0.75, 0.032, 5),
    strut(-0.78, -0.05, 0.75, -0.96, -0.05, 0.75, 0.032, 5)
  );
  c.accent.push(box(0.1, 0.34, 1.3, 0.78, 0.06, -0.15, 0, -0.08, -0.12));

  // Compact open-frame visor canopy tucked cleanly inside the exposed tubular roll-cage
  canopy.push(
    wedge(0.76, 0.34, 0.84, 0, 0.42, -0.36),
    box(0.74, 0.14, 0.44, 0, 0.49, 0.24, 0.14, 0, 0)
  );

  // Exposed tubular steel roll-cage arching over the visor + diagonal rear X-brace + roof work-light
  c.metal.push(
    strut(-0.56, 0.24, -0.95, -0.46, 0.86, -0.12, 0.036, 6),
    strut(0.56, 0.24, -0.95, 0.46, 0.86, -0.12, 0.036, 6),
    strut(-0.46, 0.86, -0.12, -0.48, 0.88, 0.76, 0.036, 6),
    strut(0.46, 0.86, -0.12, 0.48, 0.88, 0.76, 0.036, 6),
    strut(-0.46, 0.86, -0.12, 0.46, 0.86, -0.12, 0.034, 6),
    strut(-0.48, 0.88, 0.76, 0.48, 0.88, 0.76, 0.034, 6),
    strut(-0.48, 0.88, 0.76, -0.62, 0.24, 1.28, 0.036, 6),
    strut(0.48, 0.88, 0.76, 0.62, 0.24, 1.28, 0.036, 6),
    strut(-0.48, 0.88, 0.76, 0.56, 0.3, 1.22, 0.028, 5)
  );
  c.glow.push(box(0.54, 0.06, 0.07, 0, 0.92, -0.14));

  // Mismatched skewed rear makeshift sheet-metal spoiler with uneven endplates & struts
  c.accent.push(
    box(1.72, 0.06, 0.42, 0.06, 0.78, 1.48, -0.16, -0.05, 0.09),
    box(0.05, 0.44, 0.44, -0.78, 0.72, 1.44, 0, -0.05, -0.08)
  );
  c.body.push(box(0.58, 0.05, 0.38, 0.64, 0.84, 1.52, -0.14, -0.05, 0.12));
  c.metal.push(
    box(0.05, 0.34, 0.48, 0.92, 0.82, 1.5, 0, -0.05, 0.14),
    strut(-0.42, 0.28, 1.18, -0.45, 0.72, 1.44, 0.032, 5),
    strut(0.38, 0.26, 1.16, 0.46, 0.8, 1.5, 0.032, 5)
  );

  // Exposed glowing rear power cell + crooked tail lamp
  c.glow.push(
    cyl(0.14, 0.14, 0.52, 8, -0.16, 0.26, 1.15),
    box(0.56, 0.08, 0.06, 0.08, 0.04, 1.62, 0, 0, -0.06)
  );

  return {
    engine: rEng,
    leftEngine: lEng,
    cockpit: c,
    canopy,
    nozzleR: 0.3,
    nozzleZ: 0,
    nozzles: [{ x: 0, y: 0, z: 0, r: 0.3 }],
    leftNozzles: [{ x: 0.04, y: -0.03, z: 0.24, r: 0.26 }],
    cockpitScale: 0.7,
    engineX: 1.32,
    engineY: 0.02,
    engineZ: -0.2,
    cockpitY: 0.84,
    cockpitZ: 5.35,
    binderStyle: 'jagged',
    binderY: 0.02,
    binderZ: -2.45,
    cableEngineAnchor: [-0.18, 0.06, 0.02],
    cableCockpitAnchor: [0.35, -0.06, -0.82],
    modAnchor: [0, 0.04, -0.15],
    materials: {
      bodyMetalness: 0.38,
      bodyRoughness: 0.56,
      accentMetalness: 0.42,
      accentRoughness: 0.52,
      metalColor: 0x3b3f45,
      metalMetalness: 0.74,
      metalRoughness: 0.46,
      canopyColor: 0x101c16,
      canopyRoughness: 0.16,
      canopyEmissiveIntensity: 0.14,
    },
  };
}
