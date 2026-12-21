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
 * Tier Aero / Stealth / Champion opponent pod blueprints:
 * - buildMantaPod():     Dusk Teral ("The Showboat") — Broad-winged swept-crescent sky ray
 * - buildSpectrePod():   Nyx ("The Ghost") — Faceted reverse-swept stealth prototype
 * - buildCrownlinePod(): Sable Vantorre ("The Champion") — Halo-ringed sovereign royal pod
 *
 * Coordinate convention: Forward is -Z, Rear is +Z, Up is +Y, Right is +X.
 * Right engine is authored in local space (outboard = +X, inboard = -X) and mirrored for left.
 * Cockpit local space has nose toward -Z, rear toward +Z, symmetric across X = 0.
 */

export function buildMantaPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE: Flattened manta hydrofoil with 2-stage crescent ray wings & twin flat thrusters ---
  e.body.push(
    lathe(
      [
        [0.04, 0.0],
        [0.30, 0.35],
        [0.48, 1.05],
        [0.50, 1.95],
        [0.46, 2.75],
        [0.38, 3.16],
      ],
      12,
      -3.28,
      1.35,
      0.52
    )
  );

  // Flattened wide manta mouth intake cowl + luminous electric-violet intake core + cephalic vanes
  e.metal.push(ring(0.29, 0.045, -2.95, 12, 1.35, 0.55, 4));
  e.glow.push(ring(0.21, 0.025, -2.99, 10, 1.32, 0.50, 4));
  e.accent.push(
    // Outboard & inboard forward cephalic horn lobes
    fin(0.045, 0.44, 0.65, 0.20, -0.22, 0.34, -0.02, -2.80, 0, 0, -Math.PI / 2 - 0.12),
    fin(0.04, 0.30, 0.55, 0.16, -0.18, -0.34, 0.0, -2.80, 0, 0, Math.PI / 2 + 0.12)
  );

  // 2-stage swept crescent ray-wing extending dramatically outboard (+X) with upturned golden winglet
  e.body.push(
    // Inner broad ray-wing panel: root x=0.45 -> tip (1.37, 0.03, -1.13)
    fin(0.075, 0.92, 2.05, 1.15, 0.42, 0.45, -0.02, -1.55, 0, 0, -Math.PI / 2 + 0.05),
    // Outer crescent ray-wing panel curving upward: root x=1.34 -> tip (2.10, 0.20, -0.51)
    fin(0.055, 0.78, 1.12, 0.34, 0.62, 1.34, 0.025, -1.13, 0, 0, -Math.PI / 2 + 0.22)
  );
  // Upturned golden wingtip winglet + mid-wing aero fence + golden trim strakes
  e.accent.push(
    // Upturned crescent wingtip: root (2.07, 0.19, -0.50) -> tip (2.24, 0.57, -0.24)
    fin(0.04, 0.42, 0.36, 0.12, 0.26, 2.07, 0.19, -0.50, 0, 0, -0.42),
    // Mid-wing vertical aero fence at crescent joint
    fin(0.035, 0.24, 0.92, 0.30, 0.22, 1.35, 0.05, -1.12, 0, 0, -0.18),
    // Sleek low dorsal gold spine strake
    fin(0.06, 0.18, 2.35, 1.35, 0.35, 0, 0.22, -1.55),
    // Golden chevron rib strake sweeping across upper inner ray wing
    fin(0.04, 0.88, 0.24, 0.14, 0.36, 0.48, 0.04, -1.35, 0, 0, -Math.PI / 2 + 0.06),
    // Wing-root gold shoulder fairing
    box(0.14, 0.06, 1.95, 0.54, 0.09, -1.55, 0, 0, -0.18),
    // Sleek inboard hydrofoil canard pointing toward the arch binder
    fin(0.04, 0.36, 0.85, 0.28, 0.28, -0.52, -0.02, -1.65, 0, 0, Math.PI / 2 - 0.10)
  );

  // Glowing neon-violet leading-edge light strips running along the entire swept crescent wing
  e.glow.push(
    strut(0.46, 0.01, -2.57, 1.37, 0.04, -1.71, 0.028, 6),
    strut(1.37, 0.04, -1.71, 2.09, 0.20, -0.68, 0.024, 6),
    strut(2.09, 0.20, -0.68, 2.24, 0.57, -0.30, 0.018, 6)
  );

  // Wide twin side-by-side flat-slotted thrusters + flat aero diffuser cowls
  e.metal.push(
    nozzleCollar(0.22, -0.10, 0.24, 10, -0.20, 0),
    nozzleCollar(0.22, -0.10, 0.24, 10, 0.20, 0),
    // Upper & lower flat aero diffuser hood plates
    box(0.96, 0.055, 0.44, 0, 0.23, -0.18, -0.08, 0, 0),
    box(0.92, 0.05, 0.48, 0, -0.23, -0.16, 0.08, 0, 0),
    // Inboard tow-cable anchor lug
    box(0.12, 0.10, 0.26, -0.42, 0.06, -0.24)
  );
  // Gilded diffuser side cheeks & central thruster splitter vane
  e.accent.push(
    box(0.055, 0.44, 0.46, -0.47, 0, -0.18),
    box(0.055, 0.44, 0.46, 0.47, 0, -0.18),
    box(0.045, 0.42, 0.42, 0, 0, -0.14)
  );
  // Rear twin-slot horizontal light bars framing the flat thrusters
  e.glow.push(
    box(0.86, 0.022, 0.03, 0, 0.195, 0.02),
    box(0.82, 0.022, 0.03, 0, -0.195, 0.02)
  );

  // --- COCKPIT: Flattened wide stingray fuselage, sweeping broad twin wings & whip-tail keel ---
  c.body.push(
    lathe(
      [
        [0.04, 0.0],
        [0.52, 0.45],
        [0.95, 1.25],
        [1.02, 2.05],
        [0.78, 2.95],
        [0.22, 3.65],
      ],
      12,
      -1.85,
      1.45,
      0.52
    ),
    // Long slender stingray whip-tail boom trailing cleanly behind (+Z tip = rTop, root = rBot)
    cyl(0.025, 0.15, 1.55, 8, 0, 0.02, 2.32)
  );
  c.metal.push(
    box(0.85, 0.08, 2.15, 0, -0.46, 0.05),
    // Rear tail diffuser slot & ventral counter-keel
    box(0.68, 0.16, 0.35, 0, -0.08, 1.62),
    fin(0.05, 0.32, 1.0, 0.16, 0.55, 0, -0.18, 1.25, 0, 0, Math.PI)
  );

  // Sweeping broad twin cockpit ray-wings (+-1.5m world span after 0.74 cockpitScale)
  for (const s of [-1, 1] as const) {
    c.body.push(
      fin(0.08, 1.05, 1.85, 0.72, 0.62, s * 0.92, -0.02, 0.25, 0, 0, s * (-Math.PI / 2 + 0.08))
    );
    c.accent.push(
      // Upturned golden cockpit wingtips
      fin(0.055, 0.48, 0.70, 0.16, 0.36, s * 1.93, 0.06, 0.86, 0, 0, s * -0.48),
      // Golden upper wing chevron strakes
      fin(0.05, 0.96, 0.28, 0.14, 0.56, s * 0.98, 0.05, 0.42, 0, 0, s * (-Math.PI / 2 + 0.09))
    );
    c.glow.push(
      // Glowing neon-violet cockpit wing leading edges
      strut(s * 0.96, 0.01, -0.66, s * 1.95, 0.08, 0.52, 0.032, 6)
    );
    c.metal.push(
      // Forward tow-cable pylons
      box(0.16, 0.14, 0.42, s * 0.50, -0.08, -1.22, 0, s * -0.25, 0)
    );
  }

  // Tall sweeping whip-tail dorsal keel fin + glowing dorsal spine + rear tail light bar
  c.accent.push(
    fin(0.065, 0.88, 1.55, 0.24, 1.05, 0, 0.36, 0.95),
    // Golden panoramic canopy brow arch hugging the bubble dome
    ring(0.69, 0.04, -0.22, 12, 1.28, 0.52, 4, 0, 0.30, 0.26, 0, 0)
  );
  c.glow.push(
    strut(0, 0.44, 0.22, 0, 1.23, 1.90, 0.026, 6),
    box(0.58, 0.055, 0.04, 0, -0.08, 1.80)
  );

  // Sleek low panoramic bubble canopy
  canopy.push(sphere(0.66, 0, 0.32, -0.32, 1.28, 0.50, 1.75, 10, 7));

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.22,
    nozzleZ: -0.10,
    nozzles: [
      { x: -0.20, y: 0, z: -0.10, r: 0.22 },
      { x: 0.20, y: 0, z: -0.10, r: 0.22 },
    ],
    cockpitScale: 0.74,
    engineX: 1.54,
    engineY: 0.08,
    engineZ: 0,
    cockpitY: 0.90,
    cockpitZ: 5.20,
    binderStyle: 'arch',
    binderY: 0.14,
    binderZ: -2.20,
    cableEngineAnchor: [-0.40, 0.06, -0.22],
    cableCockpitAnchor: [0.37, -0.06, -0.90],
    modAnchor: [0.06, -0.14, -0.15],
    materials: {
      bodyMetalness: 0.65,
      bodyRoughness: 0.22,
      accentMetalness: 0.78,
      accentRoughness: 0.25,
      metalColor: 0x201e2c,
      metalMetalness: 0.85,
      metalRoughness: 0.26,
      canopyColor: 0x140b2a,
      canopyRoughness: 0.06,
      canopyEmissiveIntensity: 0.20,
    },
  };
}

export function buildSpectrePod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE: Faceted 5-sided stealth diamond prism, reverse-swept knife wing & V-scissor tail ---
  // phase = PI/5 puts a sharp stealth dorsal ridge at +Y, lateral chines at +-X, and flat radar belly at -Y.
  e.body.push(
    lathe(
      [
        [0.02, 0.0],
        [0.24, 0.45],
        [0.45, 1.10],
        [0.48, 2.00],
        [0.44, 2.75],
        [0.37, 3.25],
        [0.33, 3.38],
      ],
      5,
      -3.45,
      1.05,
      0.80,
      Math.PI / 5
    ),
    // Angular wedge stealth nose-chines flanking the forward facet hull
    wedge(0.28, 0.14, 1.65, 0.44, 0.02, -2.35, 0, -0.14, -0.22),
    wedge(0.24, 0.12, 1.55, -0.40, 0.02, -2.38, 0, 0.12, 0.22)
  );

  // Faceted carbon-obsidian stealth shrouds, intake hood, ventral radar chin & mid-hull armor carapace
  e.metal.push(
    wedge(0.54, 0.18, 0.95, 0, 0.28, -2.65, 0.08, 0, 0),
    wedge(0.56, 0.14, 1.15, 0, -0.28, -2.50, 0, 0, Math.PI),
    wedge(0.58, 0.14, 1.35, 0, 0.34, -1.55),
    wedge(0.58, 0.14, 0.95, 0, 0.34, -0.40, 0, Math.PI, 0),
    box(0.42, 0.16, 1.45, 0, -0.34, -1.75),
    // Faceted side boom rib tying the knife-wing root into the aft V-scissor assembly
    box(0.16, 0.16, 1.55, 0.38, -0.06, -0.95, 0, 0, 0.40),
    // 5-sided angular stealth intake ring & mid-hull bulkhead band (subtle Crownline prototype lineage!)
    // Note: ring() scales (sx, sy) before rz = PI/2, so swap (0.80, 1.05) to match lathe (1.05, 0.80).
    ring(0.30, 0.038, -2.95, 5, 0.80, 1.05, 4, 0, 0, 0, 0, Math.PI / 2),
    ring(0.44, 0.035, -1.35, 5, 0.82, 1.06, 4, 0, 0, 0, 0, Math.PI / 2)
  );
  // Crisp neon-lime 5-sided stealth chine accent band
  e.accent.push(ring(0.42, 0.022, -2.35, 5, 0.82, 1.06, 4, 0, 0, 0, 0, Math.PI / 2));
  // Recessed glowing lime 5-sided stealth intake baffle slit
  e.glow.push(ring(0.22, 0.018, -2.98, 5, 0.80, 1.05, 4, 0, 0, 0, 0, Math.PI / 2));

  // REVERSE-SWEPT stealth knife-wing jutting forward-outboard (negative sweepZ!) + downward stealth fang
  e.body.push(
    fin(0.065, 1.28, 1.35, 0.34, -0.92, 0.42, 0.06, -1.15, 0, 0, -Math.PI / 2 - 0.08)
  );
  e.accent.push(
    // Razor neon-lime leading-edge blade trim on the reverse-swept wing
    fin(0.032, 1.30, 0.14, 0.09, -0.92, 0.42, 0.065, -1.78, 0, 0, -Math.PI / 2 - 0.08)
  );
  e.metal.push(
    // Downward-canted forward stealth wingtip dagger + inboard reverse-swept twin-boom strake
    fin(0.04, 0.32, 0.38, 0.10, -0.22, 1.68, -0.04, -2.06, 0, 0, -(Math.PI - 0.25)),
    fin(0.05, 0.34, 1.05, 0.36, -0.35, -0.42, 0.05, -1.35, 0, 0, Math.PI / 2 + 0.10)
  );

  // SPLIT DUAL-BLADE vertical stabilizers canted outward in an aggressive V-scissor at the rear
  e.body.push(
    // Upper outward-canted stealth stabilizer blade
    fin(0.055, 0.92, 1.25, 0.28, 0.62, 0.14, 0.30, -0.78, 0, 0, -0.44),
    // Lower outward-canted stealth stabilizer blade (opens '>' V-scissor from rear chase-cam)
    fin(0.05, 0.62, 1.05, 0.22, 0.48, 0.18, -0.26, -0.72, 0, 0, -(Math.PI - 0.52))
  );
  e.accent.push(
    strut(0.14, 0.32, -1.39, 0.53, 1.12, -0.29, 0.022, 6),
    strut(0.18, -0.27, -1.23, 0.49, -0.79, -0.35, 0.018, 6)
  );

  // Recessed glowing neon-lime energy slit vents along faceted flanks, spine, knife-wing & V-scissor
  e.glow.push(
    box(0.028, 0.042, 1.95, 0.46, 0.09, -1.70, 0, 0, 0.28),
    box(0.026, 0.036, 1.65, -0.44, 0.09, -1.78, 0, 0, -0.28),
    box(0.028, 0.028, 1.45, 0, 0.37, -1.90),
    strut(0.46, 0.06, -1.78, 1.66, -0.03, -2.20, 0.020, 6),
    strut(0.14, 0.30, -0.18, 0.51, 1.10, -0.04, 0.018, 6)
  );
  // Angled metallic radar-baffle louvers breaking up the outboard energy vent slit
  for (let k = 0; k < 3; k++) {
    e.metal.push(box(0.08, 0.14, 0.08, 0.47, 0.06, -2.25 + k * 0.42, 0.35, 0, 0.28));
  }

  // Angular hexagonal stealth nozzle + 4 faceted sawtooth shroud plates + glowing lime hex rim
  e.metal.push(
    nozzleCollar(0.31, -0.10, 0.26, 6, 0, 0),
    box(0.34, 0.045, 0.44, 0.18, 0.27, -0.10, -0.10, 0.08, -0.58),
    box(0.34, 0.045, 0.44, -0.18, 0.27, -0.10, -0.10, -0.08, 0.58),
    box(0.34, 0.045, 0.44, 0.18, -0.27, -0.10, 0.10, 0.08, 0.58),
    box(0.34, 0.045, 0.44, -0.18, -0.27, -0.10, 0.10, -0.08, -0.58),
    // Inboard tow-cable anchor lug
    box(0.12, 0.10, 0.26, -0.32, 0.08, -0.20)
  );
  e.glow.push(ring(0.285, 0.018, 0.01, 6, 1, 1, 4));

  // --- COCKPIT: Chiseled 5-sided stealth fuselage, angular flat-panel canopy & twin V-tail ---
  c.body.push(
    lathe(
      [
        [0.02, 0.0],
        [0.46, 0.55],
        [0.88, 1.30],
        [0.96, 2.15],
        [0.76, 3.05],
        [0.36, 3.65],
      ],
      5,
      -1.95,
      1.05,
      0.78,
      Math.PI / 5
    )
  );
  c.metal.push(
    box(1.15, 0.10, 2.35, 0, -0.58, 0.05),
    wedge(0.46, 0.18, 0.95, 0, -0.18, -1.65, 0, 0, Math.PI),
    wedge(0.46, 0.22, 0.72, 0, 0.52, 0.82),
    box(0.76, 0.26, 0.34, 0, 0.02, 1.68),
    // Center stealth windshield mullion strut
    strut(0, 0.36, -1.38, 0, 0.78, -0.24, 0.028, 5)
  );

  // Subtle prototype Crownline lineage: tilted 5-sided stealth lime collar around the cockpit waist
  c.accent.push(ring(0.98, 0.034, 0.28, 5, 0.82, 1.08, 4, 0, 0.02, 0.22, 0, Math.PI / 2));

  // Angular faceted flat-panel stealth canopy (two opposing wedges + tilted side glass cheeks)
  canopy.push(
    wedge(0.78, 0.42, 1.15, 0, 0.56, -0.82),
    wedge(0.74, 0.42, 0.96, 0, 0.56, 0.235, 0, Math.PI, 0)
  );

  for (const s of [-1, 1] as const) {
    // Faceted side glass cheek panels
    canopy.push(box(0.06, 0.38, 1.18, s * 0.46, 0.51, -0.30, 0, s * -0.10, s * 0.46));

    // Forward chine flares, dramatic outward-canted twin V-tail fins & reverse-swept mini-stabs
    c.body.push(
      wedge(0.36, 0.16, 1.85, s * 0.88, 0.04, -0.45, 0, s * -0.22, s * -0.24),
      fin(0.065, 1.18, 1.55, 0.34, 0.85, s * 0.56, 0.28, 0.82, 0, 0, s * -0.58),
      fin(0.05, 0.82, 0.92, 0.24, -0.42, s * 0.78, -0.04, 1.15, 0, 0, s * (-Math.PI / 2 - 0.14))
    );

    // Aft hip booms, windshield side mullions, ventral keels & tow-cable pylons
    c.metal.push(
      box(0.28, 0.24, 1.65, s * 0.82, 0.02, 0.92, 0, s * 0.08, s * 0.35),
      strut(s * 0.42, 0.36, -1.32, s * 0.38, 0.77, -0.24, 0.025, 5),
      fin(0.045, 0.34, 0.95, 0.20, 0.42, s * 0.42, -0.45, 1.05, 0, 0, s * -(Math.PI - 0.30)),
      box(0.18, 0.14, 0.48, s * 0.54, -0.06, -1.28, 0, s * -0.28, s * 0.25)
    );

    // Neon-lime V-tail leading edges & canopy sill trim
    c.accent.push(
      strut(s * 0.56, 0.30, 0.06, s * 1.21, 1.26, 1.51, 0.028, 6),
      strut(s * 0.52, 0.34, -1.24, s * 0.46, 0.38, 0.65, 0.022, 5)
    );

    // Glowing lime dorsal spine flanking slits & flank chine slits
    c.glow.push(
      box(0.032, 0.032, 1.12, s * 0.16, 0.48, 1.05, -0.14, 0, 0),
      box(0.03, 0.04, 1.55, s * 0.92, 0.08, -0.10, 0, s * -0.06, s * 0.32)
    );
  }

  // Segmented central glowing spine dashes + stealth rear vent slits
  for (let k = 0; k < 3; k++) {
    c.glow.push(box(0.045, 0.035, 0.22, 0, 0.54 - k * 0.06, 0.82 + k * 0.32));
  }
  c.glow.push(
    box(0.64, 0.045, 0.04, 0, 0.06, 1.86),
    box(0.50, 0.035, 0.04, 0, -0.04, 1.86)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.31,
    nozzleZ: -0.10,
    cockpitScale: 0.70,
    engineX: 1.38,
    engineY: 0.02,
    engineZ: -0.15,
    cockpitY: 0.80,
    cockpitZ: 5.40,
    binderStyle: 'twin',
    binderY: 0.04,
    binderZ: -2.45,
    cableEngineAnchor: [-0.32, 0.08, -0.20],
    cableCockpitAnchor: [0.38, -0.04, -0.90],
    modAnchor: [0.0, -0.06, -0.10],
    materials: {
      bodyMetalness: 0.22,
      bodyRoughness: 0.72,
      accentMetalness: 0.55,
      accentRoughness: 0.30,
      metalColor: 0x14171c,
      metalMetalness: 0.72,
      metalRoughness: 0.38,
      canopyColor: 0x050a0f,
      canopyRoughness: 0.08,
      canopyEmissiveIntensity: 0.25,
    },
  };
}

export function buildCrownlinePod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE: Elongated piano-black hyper-nacelle, floating golden crown halo & cathedral thrusters ---
  e.body.push(
    lathe(
      [
        [0.06, 0.0],
        [0.28, 0.30],
        [0.42, 0.75],
        [0.49, 1.55],
        [0.47, 2.55],
        [0.43, 3.25],
        [0.38, 3.57],
      ],
      14,
      -3.65,
      0.96,
      1.06
    )
  );

  // FLOATING GOLDEN CROWN INTAKE HALO: bold outer ring r=0.54 + 6 tapered golden spire-vanes + inner plasma ring
  e.accent.push(ring(0.54, 0.058, -3.15, 14, 1, 1, 4));
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + (k / 6) * Math.PI * 2;
    const isPeak = k === 0;
    const len = isPeak ? 0.68 : 0.56;
    const zCenter = -3.15 - len * 0.5;
    // cyl along Z: rTop is rear (+Z) base on halo ring, rBot is forward (-Z) crown spire tip
    e.accent.push(
      cyl(isPeak ? 0.058 : 0.048, 0.008, len, 5, Math.cos(a) * 0.54, Math.sin(a) * 0.54, zCenter)
    );
  }
  // 3 slender beveled gold radial pylon struts anchoring the floating halo to the intake nose
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + (k / 3) * Math.PI * 2;
    e.accent.push(
      strut(
        Math.cos(a) * 0.28,
        Math.sin(a) * 0.28,
        -2.98,
        Math.cos(a) * 0.53,
        Math.sin(a) * 0.53,
        -3.15,
        0.022,
        4
      )
    );
  }
  // Glowing golden plasma intake core ring floating inside the crown halo
  e.glow.push(ring(0.41, 0.026, -3.22, 12, 1, 1, 4));

  // Sweeping sculpted 24k gold aero strake ribs, aft collar ring & outboard luxury aero flare
  e.accent.push(
    box(0.055, 0.055, 2.55, 0.45, 0.18, -1.68, 0, -0.02, -0.36),
    box(0.055, 0.055, 2.45, 0.45, -0.18, -1.65, 0, -0.02, 0.36),
    box(0.05, 0.06, 2.35, -0.46, 0.0, -1.68),
    ring(0.46, 0.036, -0.82, 12, 0.96, 1.06, 4),
    fin(0.05, 0.58, 1.35, 0.30, 0.55, 0.44, -0.04, -1.25, 0, 0, -Math.PI / 2 + 0.24)
  );
  // Recessed royal-gold plasma side filament running between the outboard gold ribs
  e.glow.push(box(0.025, 0.038, 2.25, 0.47, 0.0, -1.65));

  // Tall aristocratic gilded dorsal fin (placed aft so adaptive nitro tanks sit cleanly forward of it)
  e.body.push(fin(0.065, 0.86, 1.30, 0.28, 0.56, 0, 0.44, -0.82));
  e.accent.push(
    // Gleaming 24k gold leading-edge crest spine & crown finial cap
    strut(0, 0.44, -1.47, 0, 1.30, -0.40, 0.042, 6),
    box(0.075, 0.055, 0.36, 0, 1.30, -0.26),
    // Sculpted gilded ventral counter-keel
    fin(0.05, 0.38, 1.05, 0.20, 0.42, 0, -0.44, -0.80, 0, 0, Math.PI)
  );

  // Cathedral-style TWIN VERTICAL-STACKED ROYAL THRUSTERS framed by gilded aero exhaust shrouds
  e.metal.push(
    nozzleCollar(0.24, -0.06, 0.24, 10, 0, 0.17),
    nozzleCollar(0.24, -0.06, 0.24, 10, 0, -0.17),
    // Inboard tow-cable lug
    box(0.12, 0.12, 0.26, -0.34, 0.08, -0.22)
  );
  e.accent.push(
    // Cathedral vertical cheek arches, crown arch lip, keel lip & central golden thruster divider
    box(0.065, 0.84, 0.46, 0.28, 0, -0.14),
    box(0.065, 0.84, 0.46, -0.28, 0, -0.14),
    box(0.56, 0.065, 0.42, 0, 0.44, -0.16, -0.12, 0, 0),
    box(0.56, 0.065, 0.42, 0, -0.44, -0.16, 0.12, 0, 0),
    box(0.54, 0.048, 0.38, 0, 0, -0.10)
  );
  // Glowing vertical royal-gold trim bars flanking the cathedral thruster shroud
  e.glow.push(
    box(0.022, 0.72, 0.03, 0.305, 0, 0.06),
    box(0.022, 0.72, 0.03, -0.305, 0, 0.06)
  );

  // --- COCKPIT: Regal sculpted obsidian fuselage, tilted gold royal collar & aristocratic gull-wings ---
  c.body.push(
    lathe(
      [
        [0.04, 0.0],
        [0.48, 0.55],
        [0.92, 1.40],
        [0.98, 2.25],
        [0.76, 3.20],
        [0.28, 3.90],
      ],
      14,
      -2.05,
      0.98,
      0.80
    ),
    // Gilded dorsal crest core
    fin(0.065, 0.92, 1.35, 0.26, 0.78, 0, 0.48, 1.02)
  );
  c.metal.push(
    box(0.74, 0.10, 2.35, 0, -0.64, 0.02),
    box(0.56, 0.24, 0.34, 0, -0.02, 1.72)
  );

  // Tilted burnished-gold ROYAL COLLAR RING sweeping high behind the canopy waist + inner plasma halo
  c.accent.push(
    ring(1.08, 0.064, 0.24, 14, 1.04, 0.88, 5, 0, 0.04, 0.36, 0, 0),
    // Gilded dorsal crest leading-edge spine & crown finial + rear tail trim + canopy brow spine
    strut(0, 0.48, 0.36, 0, 1.39, 1.67, 0.04, 6),
    box(0.07, 0.07, 0.34, 0, 1.39, 1.80),
    box(0.62, 0.045, 0.36, 0, 0.12, 1.72),
    box(0.045, 0.045, 0.85, 0, 0.78, -0.25, -0.24, 0, 0)
  );
  c.glow.push(
    ring(1.00, 0.024, 0.24, 12, 1.04, 0.88, 4, 0, 0.04, 0.36, 0, 0),
    box(0.48, 0.05, 0.04, 0, -0.02, 1.90)
  );

  // Twin sweeping aristocratic 2-stage GULL-WING rear aero-fins, nose pinstripes & collar stanchions
  for (const s of [-1, 1] as const) {
    // Stage 1: Inner piano-black gull-wing shoulder sweeping outward -> elbow (s*1.46, 0.23, 1.20)
    c.body.push(
      fin(0.075, 0.76, 1.25, 0.64, 0.42, s * 0.72, 0.08, 0.78, 0, 0, s * (-Math.PI / 2 + 0.20))
    );
    // Stage 2: Outer burnished-gold gull-wing blade soaring up & out -> tip (s*2.02, 0.94, 1.76)
    c.accent.push(
      fin(0.055, 0.92, 0.64, 0.16, 0.56, s * 1.44, 0.225, 1.20, 0, 0, s * -0.68),
      // Forward golden nose pinstripe ribs & lateral collar stanchions
      strut(s * 0.14, 0.08, -1.92, s * 0.68, 0.28, -0.68, 0.024, 5),
      strut(s * 0.90, 0.04, 0.22, s * 1.10, 0.04, 0.24, 0.032, 4)
    );
    c.glow.push(
      strut(s * 0.74, 0.10, 0.18, s * 1.45, 0.24, 0.90, 0.022, 5)
    );
    c.metal.push(
      box(0.16, 0.14, 0.44, s * 0.48, -0.06, -1.25, 0, s * -0.22, 0)
    );
  }

  // Sleek smoked-gold teardrop canopy
  canopy.push(sphere(0.62, 0, 0.42, -0.44, 0.96, 0.62, 1.78, 10, 7));

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.24,
    nozzleZ: -0.06,
    nozzles: [
      { x: 0, y: 0.17, z: -0.06, r: 0.24 },
      { x: 0, y: -0.17, z: -0.06, r: 0.24 },
    ],
    cockpitScale: 0.74,
    engineX: 1.46,
    engineY: 0.04,
    engineZ: -0.25,
    cockpitY: 0.88,
    cockpitZ: 5.45,
    binderStyle: 'crown',
    binderY: 0.06,
    binderZ: -2.75,
    cableEngineAnchor: [-0.34, 0.08, -0.22],
    cableCockpitAnchor: [0.36, -0.04, -0.92],
    modAnchor: [0.02, 0.0, -0.25],
    materials: {
      bodyMetalness: 0.82,
      bodyRoughness: 0.16,
      accentMetalness: 0.92,
      accentRoughness: 0.18,
      metalColor: 0x1a1c22,
      metalMetalness: 0.88,
      metalRoughness: 0.22,
      canopyColor: 0x181408,
      canopyRoughness: 0.05,
      canopyEmissiveIntensity: 0.22,
    },
  };
}
