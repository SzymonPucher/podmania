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
 * Heavy / armored / industrial opponent pod blueprints:
 *  - hauler       (Brakka Thul — "Old Iron", Sebulba-inspired split-jaw quad-core ore hauler)
 *  - hauler_dune  (Ossa Fenn — "Dune Hauler", desert courier twin-pannier skiff hauler)
 *  - warden       (Rook Halden — "The Wingman", catamaran bull-bar armored canyon-wall blocker)
 *
 * Coordinate convention: Forward is -Z, Rear is +Z, Up is +Y, Right is +X.
 * Right engine is built in local space (outboard = +X, inboard = -X) and mirrored for left.
 */

const PI = Math.PI;

/**
 * Brakka Thul ("Old Iron") — Sebulba-Inspired Split-Jaw Quad-Core Ore Hauler.
 * Wide industrial stance, flaring 4-vane X-mouth smelter intakes, overhead gantry rail,
 * twin side-by-side heavy nozzles per engine (4 total plumes) with exhaust guard cages,
 * and a broad hexagonal ore-barge cockpit with overhead roll-frame and lit cargo rack.
 */
export function buildHaulerPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE (mirrored for left) ---

  // 1. Broad chamfered 4-sided iron block core (flat faces at x=+-0.63, y=+-0.52)
  e.body.push(
    lathe(
      [
        [0.58, 0],
        [0.76, 0.28],
        [0.8, 1.35],
        [0.78, 2.55],
        [0.68, 3.0],
      ],
      4,
      -3.12,
      1.12,
      0.92,
      PI / 4
    )
  );
  // Rear twin-duct manifold housing block & chamfered upper shoulder trim
  e.accent.push(
    box(1.16, 0.84, 0.42, 0, 0, -0.34),
    box(0.18, 0.2, 2.35, -0.58, 0.46, -1.62, 0, 0, 0.55),
    box(0.18, 0.2, 2.35, 0.58, 0.46, -1.62, 0, 0, -0.55)
  );

  // 2. Recessed furnace intake & glowing amber core grille inside the X-mouth
  e.metal.push(
    box(0.86, 0.72, 0.34, 0, 0, -3.16),
    box(0.76, 0.09, 0.1, 0, 0, -3.4),
    box(0.09, 0.62, 0.1, 0, 0, -3.4),
    cyl(0.14, 0.1, 0.24, 6, 0, 0, -3.46)
  );
  e.glow.push(box(0.66, 0.52, 0.08, 0, 0, -3.34));

  // 3. Four flaring heavy diagonal split-jaw X-mouth intake vanes
  const jaws: [number, number, number][] = [
    [1, 1, -PI / 4],
    [-1, 1, PI / 4],
    [1, -1, (-3 * PI) / 4],
    [-1, -1, (3 * PI) / 4],
  ];
  for (const [sx, sy, rz] of jaws) {
    // Primary burnt-amber jaw vane jutting forward & flaring outward
    e.body.push(fin(0.18, 0.5, 0.92, 0.48, -0.4, sx * 0.4, sy * 0.32, -3.18, 0, 0, rz));
    // Heavy charcoal outer jaw armor cap
    e.accent.push(fin(0.24, 0.18, 0.62, 0.42, -0.16, sx * 0.58, sy * 0.5, -3.38, 0, 0, rz));
    // Glowing molten amber inner splitter edge facing the furnace core
    e.glow.push(fin(0.06, 0.32, 0.42, 0.24, -0.22, sx * 0.33, sy * 0.26, -3.33, 0, 0, rz));
  }

  // 4. Heavy armored overhead gantry rail with twin longitudinal I-beams & cross-braces
  e.metal.push(
    box(0.11, 0.11, 2.55, -0.34, 0.66, -1.62),
    box(0.11, 0.11, 2.55, 0.34, 0.66, -1.62),
    box(0.78, 0.09, 0.16, 0, 0.66, -2.55),
    box(0.78, 0.09, 0.16, 0, 0.66, -1.6),
    box(0.78, 0.09, 0.16, 0, 0.66, -0.65),
    box(0.12, 0.18, 0.18, -0.34, 0.56, -2.55),
    box(0.12, 0.18, 0.18, 0.34, 0.56, -2.55),
    box(0.12, 0.18, 0.18, -0.34, 0.56, -0.65),
    box(0.12, 0.18, 0.18, 0.34, 0.56, -0.65)
  );
  // Heavy ventral belly skid rail + front upturned skid ramp
  e.metal.push(
    box(0.76, 0.12, 2.35, 0, -0.56, -1.62),
    wedge(0.76, 0.12, 0.45, 0, -0.56, -3.02, 0, 0, PI)
  );

  // 5. Chunky outboard (+X) side armor bumper plate with iron rub-rails & smelter vents
  e.accent.push(
    box(0.18, 0.72, 1.95, 0.71, -0.02, -1.65),
    wedge(0.72, 0.18, 0.42, 0.71, -0.02, -2.83, 0, 0, -PI / 2)
  );
  e.metal.push(
    box(0.22, 0.1, 1.85, 0.74, 0.34, -1.65),
    box(0.22, 0.1, 1.85, 0.74, -0.36, -1.65)
  );
  e.glow.push(
    box(0.04, 0.08, 0.42, 0.81, 0, -2.18),
    box(0.04, 0.08, 0.42, 0.81, 0, -1.65),
    box(0.04, 0.08, 0.42, 0.81, 0, -1.12)
  );

  // Inboard (-X) yoke binder coupler & tow-cable shackle lug
  e.metal.push(
    box(0.18, 0.38, 0.46, -0.66, 0.04, -2.55),
    box(0.18, 0.16, 0.26, -0.48, 0.28, -0.26)
  );
  e.glow.push(box(0.06, 0.22, 0.28, -0.76, 0.04, -2.55));

  // 6. Twin side-by-side heavy nozzles + collars + glowing cores + rear exhaust guard cage
  e.metal.push(
    nozzleCollar(0.28, -0.12, 0.26, 10, -0.26, 0),
    nozzleCollar(0.28, -0.12, 0.26, 10, 0.26, 0)
  );
  e.glow.push(
    cyl(0.21, 0.21, 0.04, 8, -0.26, 0, -0.04),
    cyl(0.21, 0.21, 0.04, 8, 0.26, 0, -0.04)
  );
  // Welded steel rear exhaust guard cage framing both nozzles
  e.metal.push(
    box(1.18, 0.09, 0.1, 0, 0.42, 0.06),
    box(1.18, 0.09, 0.1, 0, -0.42, 0.06),
    box(0.09, 0.9, 0.1, -0.56, 0, 0.06),
    box(0.09, 0.9, 0.1, 0.56, 0, 0.06),
    box(0.07, 0.84, 0.12, 0, 0, 0.05),
    box(0.09, 0.09, 0.3, -0.56, 0.4, -0.09),
    box(0.09, 0.09, 0.3, 0.56, 0.4, -0.09),
    box(0.09, 0.09, 0.3, -0.56, -0.4, -0.09),
    box(0.09, 0.09, 0.3, 0.56, -0.4, -0.09)
  );

  // --- COCKPIT (Broad hexagonal ore-barge hull) ---

  // 1. Hexagonal barge hull with flat top & bottom decks (y = +-0.76)
  c.body.push(
    lathe(
      [
        [0.36, 0],
        [0.88, 0.42],
        [1.12, 1.25],
        [1.12, 2.55],
        [0.98, 3.25],
        [0.66, 3.55],
      ],
      6,
      -1.78,
      1.15,
      0.78,
      PI / 6
    )
  );
  // Bow plow bumper, sloped front glacis, heavy ventral skid-plate, & armored side rub-rails
  c.metal.push(
    box(1.26, 0.42, 0.32, 0, -0.14, -1.74),
    box(1.76, 0.16, 2.35, 0, -0.8, 0.12),
    wedge(1.76, 0.16, 0.46, 0, -0.8, -1.28, 0, 0, PI)
  );
  c.accent.push(
    wedge(1.18, 0.28, 0.62, 0, 0.28, -1.48),
    box(0.2, 0.34, 2.15, -1.22, -0.1, 0.1),
    box(0.2, 0.34, 2.15, 1.22, -0.1, 0.1)
  );

  // 2. Angular armored windshield box canopy + brow hood + center mullion
  canopy.push(box(1.26, 0.48, 1.02, 0, 0.92, -0.44, -0.22, 0, 0));
  c.body.push(box(1.36, 0.14, 0.78, 0, 1.18, -0.2));
  c.metal.push(box(0.09, 0.48, 0.1, 0, 0.94, -0.94, -0.22, 0, 0));

  // 3. Thick overhead roll-frame gantry arch behind canopy with twin diagonal rear braces
  c.metal.push(
    box(0.18, 0.82, 0.22, -0.82, 1.02, 0.44, 0, 0, -0.1),
    box(0.18, 0.82, 0.22, 0.82, 1.02, 0.44, 0, 0, 0.1),
    box(1.74, 0.18, 0.26, 0, 1.42, 0.44),
    strut(-0.74, 1.36, 0.44, -0.72, 0.66, 1.24, 0.065, 6),
    strut(0.74, 1.36, 0.44, 0.72, 0.66, 1.24, 0.065, 6)
  );

  // 4. Chunky rear cargo rack spoiler, stowed ore crate, & glowing amber work-lights
  c.body.push(box(1.1, 0.34, 0.66, 0, 0.74, 1.0));
  c.metal.push(
    box(0.16, 0.36, 0.28, -0.64, 0.76, 1.32),
    box(0.16, 0.36, 0.28, 0.64, 0.76, 1.32)
  );
  c.accent.push(
    box(2.16, 0.16, 0.58, 0, 0.98, 1.32),
    box(0.14, 0.42, 0.68, -1.06, 0.9, 1.32),
    box(0.14, 0.42, 0.68, 1.06, 0.9, 1.32)
  );
  c.glow.push(
    box(0.38, 0.11, 0.08, -0.62, 0.98, 1.63),
    box(0.38, 0.11, 0.08, 0.62, 0.98, 1.63),
    box(0.24, 0.1, 0.12, -0.52, 1.54, 0.46),
    box(0.24, 0.1, 0.12, 0.52, 1.54, 0.46),
    box(0.54, 0.12, 0.08, 0, 0.22, 1.76)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.28,
    nozzleZ: -0.12,
    nozzles: [
      { x: -0.26, y: 0, z: -0.12, r: 0.28 },
      { x: 0.26, y: 0, z: -0.12, r: 0.28 },
    ],
    engineX: 1.54,
    engineY: -0.05,
    engineZ: -0.05,
    cockpitZ: 5.4,
    cockpitY: 0.92,
    cockpitScale: 0.76,
    binderStyle: 'yoke',
    binderZ: -2.55,
    binderY: 0.04,
    cableEngineAnchor: [-0.48, 0.28, -0.22],
    cableCockpitAnchor: [0.58, -0.08, -0.95],
    modAnchor: [0.22, 0.18, 0],
    materials: {
      bodyMetalness: 0.42,
      bodyRoughness: 0.58,
      accentMetalness: 0.45,
      accentRoughness: 0.52,
      metalColor: 0x2a2726,
      metalMetalness: 0.78,
      metalRoughness: 0.42,
      canopyColor: 0x161210,
      canopyRoughness: 0.14,
    },
  };
}

/**
 * Ossa Fenn ("Dune Hauler") — Desert Courier Twin-Pannier Skiff Hauler.
 * Rounded 8-sided sand-filter barrel nacelles with overhanging dust-deflector cowls,
 * horizontal louvered sand-intake grilles, curved under-slung twin sand-skid runners,
 * outboard fuel/water canisters, wide slatted diffuser nozzles, and a skiff cockpit
 * sporting twin oversized saddlebag pannier crates, slatted sun-visor brow, and a tall beacon whip.
 */
export function buildHaulerDunePod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE (mirrored for left) ---

  // 1. Rounded 8-sided sand-filter barrel nacelle + twin leather/enamel retaining straps
  e.body.push(
    lathe(
      [
        [0.46, 0],
        [0.58, 0.26],
        [0.64, 0.95],
        [0.64, 2.3],
        [0.54, 2.86],
        [0.46, 3.04],
      ],
      8,
      -3.14,
      1.02,
      0.96,
      PI / 8
    )
  );
  e.accent.push(
    ring(0.635, 0.045, -2.25, 8, 1.02, 0.96, 4),
    ring(0.635, 0.045, -1.05, 8, 1.02, 0.96, 4)
  );

  // 2. Oversized hooded desert dust-deflector cowl + glowing horizontal louvered intake grille
  e.body.push(
    box(1.16, 0.14, 1.05, 0, 0.54, -3.28, 0.18, 0, 0),
    wedge(1.12, 0.22, 0.72, 0, 0.62, -2.42, 0, PI, 0),
    box(0.12, 0.46, 0.92, -0.56, 0.26, -3.28, 0.12, 0, 0),
    box(0.12, 0.46, 0.92, 0.56, 0.26, -3.28, 0.12, 0, 0)
  );
  e.accent.push(box(1.22, 0.1, 0.14, 0, 0.44, -3.8, 0.18, 0, 0));
  e.glow.push(box(0.86, 0.56, 0.08, 0, -0.02, -3.2));
  // Horizontal louvered sand-filter slats + lower intake chin scoop
  for (const ly of [0.2, 0.05, -0.1, -0.25]) {
    e.metal.push(box(0.94, 0.055, 0.16, 0, ly, -3.3, 0.35, 0, 0));
  }
  e.metal.push(box(0.96, 0.1, 0.42, 0, -0.44, -3.28));

  // 3. Rugged twin curved under-slung desert sand-skid runners suspended on struts
  for (const sx of [-0.34, 0.34]) {
    e.metal.push(
      box(0.11, 0.08, 2.3, sx, -0.82, -1.55),
      box(0.11, 0.08, 0.58, sx, -0.68, -2.92, -0.52, 0, 0),
      box(0.11, 0.08, 0.34, sx, -0.76, -0.28, 0.38, 0, 0),
      strut(sx * 0.9, -0.48, -2.35, sx, -0.8, -2.42, 0.048, 5),
      strut(sx * 0.9, -0.48, -0.78, sx, -0.8, -0.72, 0.048, 5)
    );
  }
  e.metal.push(
    box(0.72, 0.06, 0.1, 0, -0.78, -2.35),
    box(0.72, 0.06, 0.1, 0, -0.78, -0.75)
  );

  // 4. Outboard (+X) strapped cylindrical desert fuel/water canister with sight-glass glow
  e.accent.push(cyl(0.2, 0.2, 1.55, 8, 0.82, 0.08, -1.65));
  e.metal.push(
    cyl(0.2, 0.13, 0.14, 8, 0.82, 0.08, -2.49),
    cyl(0.13, 0.2, 0.14, 8, 0.82, 0.08, -0.81),
    box(0.24, 0.12, 0.14, 0.66, 0.08, -2.18),
    box(0.24, 0.12, 0.14, 0.66, 0.08, -1.12)
  );
  e.glow.push(box(0.04, 0.07, 0.72, 1.02, 0.12, -1.65));

  // Inboard (-X) arch-binder receptor & tow-cable lug
  e.metal.push(
    box(0.16, 0.28, 0.36, -0.64, 0.14, -2.35),
    box(0.16, 0.14, 0.22, -0.46, 0.16, -0.24)
  );
  e.glow.push(box(0.05, 0.16, 0.22, -0.73, 0.14, -2.35));

  // 5. Broad single wide turbine nozzle with slatted dust diffuser vanes
  e.metal.push(
    nozzleCollar(0.44, -0.1, 0.26, 10, 0, 0),
    box(0.06, 0.72, 0.3, -0.48, 0, 0.02, 0, -0.12, 0),
    box(0.06, 0.72, 0.3, 0.48, 0, 0.02, 0, 0.12, 0),
    box(0.76, 0.045, 0.18, 0, 0.18, 0.06),
    box(0.76, 0.045, 0.18, 0, -0.18, 0.06)
  );
  e.accent.push(
    box(0.84, 0.07, 0.34, 0, 0.48, 0.02, 0.14, 0, 0),
    box(0.84, 0.07, 0.34, 0, -0.48, 0.02, -0.14, 0, 0)
  );
  e.glow.push(ring(0.32, 0.035, -0.02, 8, 1, 1, 4));

  // --- COCKPIT (Wide desert courier skiff with twin saddlebag panniers & sun-visor brow) ---

  // 1. Rounded 8-sided wide desert skiff hull + sand-skid keel & front nudge bumper
  c.body.push(
    lathe(
      [
        [0.32, 0],
        [0.82, 0.36],
        [1.14, 1.15],
        [1.16, 2.45],
        [0.96, 3.15],
        [0.58, 3.45],
      ],
      8,
      -1.72,
      1.14,
      0.74,
      PI / 8
    )
  );
  c.metal.push(
    box(1.1, 0.14, 2.25, 0, -0.82, 0.08),
    box(1.12, 0.24, 0.34, 0, -0.34, -1.68, -0.35, 0, 0)
  );

  // 2. Twin oversized saddlebag courier pannier crates on left & right flanks
  for (const s of [-1, 1]) {
    const tilt = -s * 0.08;
    c.accent.push(box(0.56, 0.68, 1.48, s * 1.38, 0.04, 0.52, 0, 0, tilt));
    c.body.push(box(0.6, 0.11, 1.54, s * 1.39, 0.42, 0.52, 0, 0, tilt));
    c.metal.push(
      box(0.6, 0.72, 0.11, s * 1.38, 0.04, 0.08, 0, 0, tilt),
      box(0.6, 0.72, 0.11, s * 1.38, 0.04, 0.96, 0, 0, tilt)
    );
    c.glow.push(box(0.28, 0.12, 0.07, s * 1.38, 0.14, 1.28));
  }
  c.metal.push(box(2.35, 0.1, 0.26, 0, 0.62, 0.68));

  // 3. Wide panoramic armored windshield shaded by a protruding slatted sun-visor brow roof
  canopy.push(
    box(1.38, 0.46, 0.96, 0, 0.94, -0.44, -0.18, 0, 0),
    box(0.2, 0.42, 0.68, -0.73, 0.92, -0.34, -0.12, -0.3, 0),
    box(0.2, 0.42, 0.68, 0.73, 0.92, -0.34, -0.12, 0.3, 0)
  );
  c.body.push(box(1.44, 0.48, 0.76, 0, 0.96, 0.34));
  c.accent.push(
    box(1.66, 0.1, 1.48, 0, 1.24, -0.08),
    box(1.52, 0.05, 0.14, 0, 1.22, -0.9, 0.26, 0, 0),
    box(1.52, 0.05, 0.14, 0, 1.18, -1.08, 0.26, 0, 0),
    box(1.52, 0.05, 0.14, 0, 1.14, -1.26, 0.26, 0, 0)
  );
  c.metal.push(
    box(0.08, 0.08, 0.64, -0.78, 1.18, -1.04, 0.18, 0, 0),
    box(0.08, 0.08, 0.64, 0.78, 1.18, -1.04, 0.18, 0, 0),
    box(0.1, 0.48, 0.14, -0.72, 0.98, 0.64),
    box(0.1, 0.48, 0.14, 0.72, 0.98, 0.64)
  );

  // 4. Rear desert bedroll pack, tail bumper, & tall whip-antenna strut with glowing beacon tip
  c.accent.push(cyl(0.22, 0.22, 1.28, 8, 0, 0.76, 1.18, false, 0, 0, PI / 2));
  c.metal.push(
    box(0.08, 0.46, 0.46, -0.42, 0.76, 1.18),
    box(0.08, 0.46, 0.46, 0.42, 0.76, 1.18),
    cyl(0.09, 0.11, 0.24, 6, 0.82, 0.64, 1.36, false),
    strut(0.82, 0.74, 1.36, 0.85, 1.62, 1.48, 0.036, 5),
    strut(0.85, 1.62, 1.48, 0.88, 2.42, 1.66, 0.022, 5),
    box(1.16, 0.14, 0.18, 0, 0.05, 1.72)
  );
  c.glow.push(
    sphere(0.1, 0.88, 2.46, 1.67, 1, 1.2, 1, 8, 5),
    box(0.44, 0.1, 0.07, 0, 0.24, 1.74)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.44,
    nozzleZ: -0.1,
    engineX: 1.48,
    engineY: 0.04,
    cockpitZ: 5.2,
    cockpitY: 0.9,
    cockpitScale: 0.74,
    binderStyle: 'arch',
    binderZ: -2.35,
    binderY: 0.14,
    cableEngineAnchor: [-0.46, 0.16, -0.22],
    cableCockpitAnchor: [0.54, -0.06, -0.92],
    modAnchor: [0.24, 0.18, 0],
    materials: {
      bodyMetalness: 0.25,
      bodyRoughness: 0.68,
      accentMetalness: 0.22,
      accentRoughness: 0.6,
      metalColor: 0x3d352c,
      metalMetalness: 0.65,
      metalRoughness: 0.48,
      canopyColor: 0x1c1713,
      canopyRoughness: 0.14,
    },
  };
}

/**
 * Rook Halden ("The Wingman") — Catamaran Bull-Bar Armored Wall.
 * Maximum legal width Vantorre security fortress: flat-sided hex catamaran engines,
 * massive protruding front bull-bar ram-bumper cages with hazard collision lights,
 * layered overlapping outboard armor shields, twin vertically stacked armored nozzles
 * framed by rear blast-shields, and a bunker cockpit crowned by a tall twin-pillar rear wing gate.
 */
export function buildWardenPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  // --- RIGHT ENGINE (mirrored for left) ---

  // 1. Broad flat-sided armored hexagonal catamaran hull (flat vertical walls at x = +-0.67)
  e.body.push(
    lathe(
      [
        [0.36, 0],
        [0.6, 0.32],
        [0.66, 1.15],
        [0.66, 2.65],
        [0.58, 3.12],
      ],
      6,
      -3.24,
      1.18,
      0.92,
      0
    ),
    wedge(0.66, 0.18, 0.54, 0, 0.54, -3.02)
  );
  // Flat armored dorsal cap & ventral catamaran keel rib
  e.metal.push(
    box(0.68, 0.1, 2.35, 0, 0.58, -1.68),
    box(0.56, 0.14, 2.4, 0, -0.6, -1.68)
  );
  // Forward armored intake cheek cowls behind bull-bar
  e.accent.push(
    box(0.14, 0.44, 0.62, -0.56, 0, -3.02),
    box(0.14, 0.44, 0.62, 0.56, 0, -3.02)
  );

  // 2. Massive protruding front bull-bar ram-bumper cage with glowing collision strips
  e.metal.push(
    box(1.56, 0.15, 0.22, 0.04, 0.3, -3.76),
    box(1.56, 0.17, 0.24, 0.04, -0.26, -3.82),
    box(0.84, 0.44, 0.16, 0, 0.02, -3.74),
    box(0.15, 0.76, 0.24, -0.66, 0.02, -3.78, -0.1, 0, 0),
    box(0.15, 0.76, 0.24, 0.74, 0.02, -3.78, -0.1, 0, 0),
    box(0.12, 0.68, 0.2, -0.28, 0.02, -3.82, -0.1, 0, 0),
    box(0.12, 0.68, 0.2, 0.28, 0.02, -3.82, -0.1, 0, 0),
    // 4 heavy longitudinal push-frame arms anchoring cage into hull
    box(0.14, 0.14, 0.72, -0.56, 0.26, -3.38),
    box(0.14, 0.14, 0.72, 0.56, 0.26, -3.38),
    box(0.14, 0.14, 0.72, -0.56, -0.26, -3.38),
    box(0.14, 0.14, 0.72, 0.56, -0.26, -3.38)
  );
  e.accent.push(
    box(0.18, 0.22, 0.28, -0.66, 0.3, -3.76),
    box(0.18, 0.22, 0.28, 0.74, 0.3, -3.76)
  );
  e.glow.push(
    box(1.24, 0.08, 0.06, 0.04, 0.3, -3.89),
    box(1.24, 0.08, 0.06, 0.04, -0.26, -3.96)
  );

  // 3. Wide layered overlapping outboard (+X) armor shield plates + high-vis hazard top trim
  e.body.push(
    box(0.18, 0.82, 1.38, 0.86, -0.02, -2.32, 0, 0.05, 0),
    box(0.18, 0.86, 1.36, 0.94, -0.02, -1.06, 0, 0.04, 0)
  );
  e.metal.push(
    box(0.16, 0.86, 2.55, 0.72, 0, -1.72),
    wedge(0.82, 0.2, 0.44, 0.8, -0.02, -3.2, 0, 0, -PI / 2),
    box(0.24, 0.14, 2.56, 0.88, -0.45, -1.68),
    box(0.08, 0.46, 0.36, 1.0, -0.04, -2.42),
    box(0.08, 0.46, 0.36, 1.0, -0.04, -1.68),
    box(0.08, 0.46, 0.36, 1.0, -0.04, -0.94)
  );
  e.accent.push(box(0.26, 0.14, 2.66, 0.88, 0.44, -1.68));
  e.glow.push(box(0.05, 0.12, 2.2, 1.04, 0.24, -1.68));

  // Inboard (-X) heavy yoke-binder ram coupler & tow-cable anchor block
  e.metal.push(
    box(0.18, 0.42, 0.44, -0.72, 0.02, -2.65),
    box(0.16, 0.2, 0.24, -0.58, 0, -0.24)
  );
  e.glow.push(box(0.06, 0.26, 0.26, -0.82, 0.02, -2.65));

  // 4. Twin vertically stacked armored nozzles framed by chunky rear armor blast-shields
  e.metal.push(
    nozzleCollar(0.26, -0.12, 0.26, 10, 0, 0.22),
    nozzleCollar(0.26, -0.12, 0.26, 10, 0, -0.22),
    // Rectangular armored thruster box shroud & horizontal splitter
    box(0.68, 0.09, 0.36, 0, 0.52, -0.06),
    box(0.68, 0.07, 0.36, 0, 0, -0.06),
    box(0.68, 0.09, 0.36, 0, -0.52, -0.06),
    // Left & right chunky rear blast-shield walls
    box(0.16, 1.12, 0.56, 0.48, 0, -0.06, 0, 0.08, 0),
    box(0.14, 1.06, 0.52, -0.44, 0, -0.06, 0, -0.08, 0)
  );
  e.accent.push(box(0.18, 0.96, 0.14, 0.52, 0, 0.22));
  e.glow.push(
    box(0.36, 0.28, 0.05, 0, 0.22, -0.05),
    box(0.36, 0.28, 0.05, 0, -0.22, -0.05),
    box(0.08, 0.22, 0.06, 0.52, 0.26, 0.3),
    box(0.08, 0.22, 0.06, 0.52, -0.26, 0.3)
  );

  // --- COCKPIT (Armored Vantorre security bunker + twin-pillar tall rear wing gate) ---

  // 1. Chiseled flat-topped command hull + armored bunker superstructure
  c.body.push(
    lathe(
      [
        [0.42, 0],
        [0.92, 0.38],
        [1.14, 1.15],
        [1.16, 2.65],
        [1.02, 3.32],
        [0.76, 3.56],
      ],
      6,
      -1.78,
      1.12,
      0.78,
      PI / 6
    ),
    box(1.56, 0.56, 1.85, 0, 0.98, 0.18),
    wedge(1.56, 0.52, 0.88, 0, 0.96, -1.18)
  );
  c.accent.push(
    box(0.56, 0.08, 1.78, 0, 1.29, 0.22),
    box(0.24, 0.12, 2.18, -1.2, 0.2, 0.12),
    box(0.24, 0.12, 2.18, 1.2, 0.2, 0.12)
  );
  c.metal.push(
    box(0.22, 0.54, 2.3, -1.18, -0.1, 0.12),
    box(0.22, 0.54, 2.3, 1.18, -0.1, 0.12),
    box(1.68, 0.16, 2.45, 0, -0.82, 0.12)
  );

  // 2. Wide reinforced front ram-bar across cockpit nose
  c.metal.push(
    box(2.36, 0.18, 0.24, 0, 0.06, -1.86),
    box(2.16, 0.18, 0.24, 0, -0.34, -1.9),
    box(0.14, 0.62, 0.22, -1.04, -0.14, -1.88),
    box(0.14, 0.62, 0.22, -0.44, -0.14, -1.88),
    box(0.14, 0.62, 0.22, 0.44, -0.14, -1.88),
    box(0.14, 0.62, 0.22, 1.04, -0.14, -1.88),
    box(0.18, 0.26, 0.56, -0.84, -0.14, -1.58),
    box(0.18, 0.26, 0.56, 0.84, -0.14, -1.58)
  );
  c.accent.push(
    box(0.2, 0.22, 0.28, -1.14, 0.06, -1.86),
    box(0.2, 0.22, 0.28, 1.14, 0.06, -1.86)
  );
  c.glow.push(box(1.48, 0.07, 0.06, 0, 0.06, -2.0));

  // 3. Slit-style armored visor canopy + overhanging eyebrow + blast-bars
  canopy.push(
    box(1.36, 0.22, 0.56, 0, 1.04, -0.76, -0.14, 0, 0),
    box(0.16, 0.18, 0.84, -0.74, 1.04, -0.22),
    box(0.16, 0.18, 0.84, 0.74, 1.04, -0.22)
  );
  c.metal.push(
    box(1.62, 0.14, 0.44, 0, 1.22, -0.84, 0.1, 0, 0),
    box(0.08, 0.24, 0.1, -0.34, 1.04, -1.05, -0.14, 0, 0),
    box(0.08, 0.24, 0.1, 0.34, 1.04, -1.05, -0.14, 0, 0)
  );

  // 4. Twin-pillar tall rear wing gate (rolling canyon wall silhouette from chase cam!)
  c.body.push(
    fin(0.18, 1.62, 1.28, 0.92, 0.22, -0.95, 0.26, 1.28),
    fin(0.18, 1.62, 1.28, 0.92, 0.22, 0.95, 0.26, 1.28)
  );
  c.metal.push(
    box(0.1, 1.56, 0.34, -1.06, 1.06, 1.38, 0.1, 0, 0),
    box(0.1, 1.56, 0.34, 1.06, 1.06, 1.38, 0.1, 0, 0),
    box(2.36, 0.12, 0.16, 0, 1.86, 1.88),
    box(1.86, 0.14, 0.22, 0, 1.18, 1.46)
  );
  c.accent.push(
    box(0.22, 0.26, 0.96, -0.95, 1.84, 1.5),
    box(0.22, 0.26, 0.96, 0.95, 1.84, 1.5),
    box(2.32, 0.16, 0.72, 0, 1.8, 1.48, 0.08, 0, 0)
  );
  c.glow.push(
    box(0.14, 1.1, 0.07, -0.95, 1.1, 1.97),
    box(0.14, 1.1, 0.07, 0.95, 1.1, 1.97),
    box(1.56, 0.09, 0.06, 0, 1.86, 1.98)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR: 0.26,
    nozzleZ: -0.12,
    nozzles: [
      { x: 0, y: 0.22, z: -0.12, r: 0.26 },
      { x: 0, y: -0.22, z: -0.12, r: 0.26 },
    ],
    engineX: 1.58,
    engineY: 0,
    engineZ: -0.1,
    cockpitZ: 5.35,
    cockpitY: 0.96,
    cockpitScale: 0.76,
    binderStyle: 'yoke',
    binderZ: -2.65,
    binderY: 0.02,
    cableEngineAnchor: [-0.56, 0, -0.22],
    cableCockpitAnchor: [0.6, -0.06, -0.96],
    modAnchor: [0.28, 0.18, 0],
    materials: {
      bodyMetalness: 0.58,
      bodyRoughness: 0.42,
      accentMetalness: 0.45,
      accentRoughness: 0.36,
      metalColor: 0x20252d,
      metalMetalness: 0.84,
      metalRoughness: 0.3,
      canopyColor: 0x0e141b,
      canopyRoughness: 0.1,
      canopyEmissiveIntensity: 0.18,
    },
  };
}
