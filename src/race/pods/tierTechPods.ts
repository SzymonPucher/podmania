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
  tub,
  wedge,
  type Geo,
  type ModelParts,
} from './podPrimitives';

/**
 * Engineering, endurance cryo-touring, and vintage Grand Prix opponent pods:
 * - buildColdframePod:     Ilsa Marrow ("The Engineer") — open-frame cryo-ribbed ring-turbine
 * - buildColdframeTourPod: Tamsin Vey ("Journeyman")    — endurance twin-drum cryo-tourer
 * - buildClassicPod:       Oro Vantis ("The Old Champion") — retro-chrome tri-vane Grand Prix
 *
 * Coordinate convention: Forward = -Z, Rear = +Z, Up = +Y, Outboard = +X (mirrored for left).
 */

const VTAIL_ANGLE = (38 * Math.PI) / 180;

/**
 * Ilsa Marrow ("The Engineer"): Open-frame cryo-ribbed ring-turbine.
 * Glossy ceramic white core encircled by floating double condenser rings, radial heatsink ribs,
 * twin glowing liquid-coolant conduits, and unmistakable +-38 deg canted V-tail radiator vanes.
 */
export function buildColdframePod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  const nozzleR = 0.34;
  const nozzleZ = -0.1;

  // --- Right Engine (mirrored for left) ---
  // Slender central precision turbine core (z = -3.35 nose to -0.10 rear)
  e.body.push(
    lathe(
      [
        [0.02, 0],
        [0.16, 0.24],
        [0.29, 0.62],
        [0.32, 1.15],
        [0.32, 2.55],
        [0.27, 3.25],
      ],
      12,
      -3.35
    )
  );

  // Titanium central intake needle probe
  e.metal.push(cyl(0.11, 0.02, 0.42, 8, 0, 0, -3.42));

  // Signature floating cryo-condenser intake shroud: 2 bold torus rings at z=-2.85 and z=-2.15, r=0.58
  e.body.push(ring(0.58, 0.072, -2.85, 12, 1, 1, 4));
  e.accent.push(ring(0.58, 0.064, -2.15, 12, 1, 1, 4));

  // Glowing inner cryo-condenser halo anchored along the shroud tie-bars
  e.glow.push(ring(0.545, 0.024, -2.5, 10, 1, 1, 3));

  // 4 diagonal radial spoke struts + 4 longitudinal ring tie-bars linking shroud rings to core
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const cx = Math.cos(a);
    const sy = Math.sin(a);
    // Radial spoke strut from central core out to forward shroud ring
    e.metal.push(strut(cx * 0.22, sy * 0.22, -2.58, cx * 0.56, sy * 0.56, -2.83, 0.032, 6));
    // Axial structural tie-bar bridging front and rear shroud rings
    e.metal.push(box(0.052, 0.052, 0.72, cx * 0.57, sy * 0.57, -2.5, 0, 0, Math.PI / 4));
  }
  // Inboard binder-receiver lug on the shroud ring for the crisp 'twin' energy rails
  e.accent.push(box(0.12, 0.22, 0.46, -0.57, 0, -2.5));

  // 5 thin machined radial titanium heatsink radiator collar fins along the mid-body (r = 0.46)
  for (let k = 0; k < 5; k++) {
    e.metal.push(cyl(0.46, 0.46, 0.036, 10, 0, 0, -1.68 + k * 0.26));
  }

  // Two exposed glowing teal liquid-coolant transfer conduits: top & outboard flank into diffuser
  // Top conduit running straight out of the rear shroud ring over the heatsink fins into rear elbow
  e.glow.push(
    cyl(0.032, 0.032, 1.76, 6, 0, 0.52, -1.29),
    strut(0, 0.52, -0.42, 0, 0.34, -0.18, 0.032, 6)
  );
  // Outboard flank conduit running straight out of the rear shroud ring into rear diffuser elbow
  e.glow.push(
    cyl(0.032, 0.032, 1.76, 6, 0.52, 0, -1.29),
    strut(0.52, 0, -0.42, 0.34, 0, -0.18, 0.032, 6)
  );
  // Teal manifold clamp blocks anchoring the coolant pipes fore & aft of the heatsink stack
  e.accent.push(
    box(0.11, 0.1, 0.14, 0, 0.5, -1.84),
    box(0.11, 0.1, 0.14, 0, 0.5, -0.44),
    box(0.1, 0.11, 0.14, 0.5, 0, -1.84),
    box(0.1, 0.11, 0.14, 0.5, 0, -0.44)
  );

  // Sleek ventral keel stabilizer & inboard tow-cable lug
  e.accent.push(fin(0.04, 0.24, 0.88, 0.34, 0.34, 0, -0.31, -0.78, 0, 0, Math.PI));
  e.metal.push(box(0.14, 0.1, 0.24, -0.33, 0.06, -0.3));

  // Precision rear cryo-diffuser cuff, nozzle collar, and subtle inner diffuser glow
  e.body.push(cyl(0.35, 0.39, 0.28, 10, 0, 0, -0.28));
  e.metal.push(nozzleCollar(nozzleR, nozzleZ, 0.24, 10));
  e.glow.push(ring(0.28, 0.02, -0.09, 10, 1, 1, 3));

  // --- Cockpit ---
  // Clean sculpted surgical teardrop hull (z = -1.72 to +1.60)
  c.body.push(
    lathe(
      [
        [0.02, 0],
        [0.46, 0.42],
        [0.84, 1.15],
        [0.94, 1.9],
        [0.76, 2.72],
        [0.28, 3.32],
      ],
      12,
      -1.72,
      0.94,
      0.78
    )
  );

  // Surgical teal side trim strakes & ventral titanium keel skid
  c.accent.push(
    box(0.09, 0.11, 2.05, 0.82, 0.02, 0.15),
    box(0.09, 0.11, 2.05, -0.82, 0.02, 0.15)
  );
  c.metal.push(
    box(0.32, 0.1, 1.9, 0, -0.68, 0.18),
    // Forward titanium cable tow-lugs (aligned with cableCockpitAnchor at 0.72 cockpitScale)
    box(0.16, 0.12, 0.28, 0.47, -0.07, -1.0),
    box(0.16, 0.12, 0.28, -0.47, -0.07, -1.0)
  );

  // Glowing dorsal cryo-spine strip running down the upper rear deck
  c.glow.push(box(0.11, 0.055, 1.32, 0, 0.61, 0.84, 0.21, 0, 0));

  // 4 crisp horizontal titanium cooling louver slats across the upper rear deck
  for (let k = 0; k < 4; k++) {
    const w = 0.96 - k * 0.11;
    c.metal.push(box(w, 0.04, 0.11, 0, 0.74 - k * 0.055, 0.3 + k * 0.26, -0.28, 0, 0));
  }

  // Unmistakable twin outward-canted V-tail radiator vanes (+-38 deg at rear)
  // Note: negative rz tilts +Y toward +X (right outboard); positive rz tilts +Y toward -X (left outboard).
  c.accent.push(
    fin(0.055, 0.94, 0.96, 0.44, 0.44, 0.48, 0.32, 1.02, 0, 0, -VTAIL_ANGLE),
    fin(0.055, 0.94, 0.96, 0.44, 0.44, -0.48, 0.32, 1.02, 0, 0, VTAIL_ANGLE)
  );
  // Glowing cryo edge strips embedded on the V-tail blades for instant chase-cam readability
  c.glow.push(
    fin(0.068, 0.86, 0.14, 0.1, 0.4, 0.48, 0.34, 1.18, 0, 0, -VTAIL_ANGLE),
    fin(0.068, 0.86, 0.14, 0.1, 0.4, -0.48, 0.34, 1.18, 0, 0, VTAIL_ANGLE)
  );

  // Sleek smoked cyan teardrop canopy
  canopy.push(sphere(0.58, 0, 0.44, -0.42, 0.9, 0.66, 1.58, 10, 7));

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR,
    nozzleZ,
    cockpitScale: 0.72,
    engineX: 1.4,
    engineY: 0.04,
    cockpitY: 0.86,
    cockpitZ: 5.25,
    binderStyle: 'twin',
    binderY: 0.04,
    binderZ: -2.5,
    cableEngineAnchor: [-0.32, 0.06, -0.3],
    cableCockpitAnchor: [0.34, -0.05, -0.72],
    modAnchor: [0.1, 0.09, 0],
    materials: {
      bodyMetalness: 0.35,
      bodyRoughness: 0.22,
      accentMetalness: 0.55,
      accentRoughness: 0.28,
      metalColor: 0x3b4856,
      metalMetalness: 0.78,
      metalRoughness: 0.26,
      canopyColor: 0x06202a,
      canopyRoughness: 0.08,
      canopyEmissiveIntensity: 0.22,
    },
  };
}

/**
 * Tamsin Vey ("Journeyman"): Endurance twin-drum cryo-tourer.
 * Smooth sky-blue touring nacelles wrapped in crisp white aero cheek-fairings, crowned with
 * twin saddle-mounted external cryo-drums, forward protective intake hoop, rear-quarter scoops,
 * and a tidy low wrap-around rear aero spoiler.
 */
export function buildColdframeTourPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  const nozzleR = 0.36;
  const nozzleZ = -0.12;

  // --- Right Engine (mirrored for left) ---
  // Smooth rounded touring nacelle body (z = -3.15 nose to -0.12 rear)
  e.body.push(
    lathe(
      [
        [0.03, 0],
        [0.28, 0.22],
        [0.42, 0.65],
        [0.45, 1.35],
        [0.44, 2.25],
        [0.39, 2.75],
        [0.34, 3.03],
      ],
      12,
      -3.15,
      1.04,
      0.94
    )
  );

  // Tidy white aero cheek-fairings hugging the outboard & inboard flanks + smooth belly fairing
  e.accent.push(
    box(0.14, 0.34, 1.65, 0.44, -0.04, -1.55),
    wedge(0.14, 0.34, 0.56, 0.44, -0.04, -2.655),
    wedge(0.14, 0.34, 0.44, 0.44, -0.04, -0.505, 0, Math.PI, 0),
    box(0.1, 0.26, 1.55, -0.43, -0.04, -1.55),
    box(0.36, 0.1, 1.75, 0, -0.42, -1.55)
  );

  // TWIN prominent cylindrical EXTERNAL CRYO-DRUMS mounted saddle-style along upper shoulders
  for (const side of [-1, 1] as const) {
    const dx = side * 0.29;
    // Main white cryo-drum barrel
    e.accent.push(cyl(0.145, 0.145, 1.56, 10, dx, 0.44, -1.55));
    // Tapered dark-metal dome end-caps (rBot = front -Z, rTop = rear +Z)
    e.metal.push(
      cyl(0.145, 0.08, 0.16, 8, dx, 0.44, -2.41),
      cyl(0.08, 0.145, 0.16, 8, dx, 0.44, -0.69)
    );
    // Glowing coolant level gauge strip along upper crest + rear circular sight-gauge
    e.glow.push(
      box(0.042, 0.042, 1.18, dx, 0.595, -1.55),
      cyl(0.055, 0.055, 0.04, 8, dx, 0.44, -0.6)
    );
  }
  // Twin cross-saddle mounting straps securing both drums onto the nacelle
  e.metal.push(
    box(0.68, 0.14, 0.13, 0, 0.35, -2.05),
    box(0.68, 0.14, 0.13, 0, 0.35, -1.05)
  );

  // Protective curved forward intake hoop ring + intake mouth + glowing cryo halo
  e.accent.push(ring(0.46, 0.048, -2.92, 12, 1.08, 0.96, 4));
  e.metal.push(
    box(0.08, 0.09, 0.36, 0.46, 0, -2.8),
    box(0.08, 0.09, 0.36, -0.46, 0, -2.8),
    cyl(0.28, 0.24, 0.18, 10, 0, 0, -3.12)
  );
  e.glow.push(ring(0.22, 0.022, -3.2, 10, 1, 1, 3));

  // Neat hooded rear exhaust cowling + nozzle collar + inboard tow-lug
  e.body.push(box(0.6, 0.1, 0.48, 0, 0.39, -0.26, 0.14, 0, 0));
  e.accent.push(
    fin(0.045, 0.36, 0.5, 0.3, 0.12, 0.4, -0.15, -0.26, 0, 0, -0.14),
    fin(0.045, 0.36, 0.5, 0.3, 0.12, -0.4, -0.15, -0.26, 0, 0, 0.14)
  );
  e.metal.push(
    nozzleCollar(nozzleR, nozzleZ, 0.24, 12),
    box(0.14, 0.1, 0.24, -0.38, 0.06, -0.28)
  );

  // --- Cockpit ---
  // Rounded friendly endurance-racer tub
  tub(c, 3.25, 1.02, 1.04, 0.84, 12);

  // Crisp white touring hood stripe & lower flank trim rails
  c.accent.push(
    box(0.3, 0.05, 1.28, 0, 0.54, -0.88, -0.22, 0, 0),
    box(0.1, 0.14, 1.8, 0.94, -0.1, 0.05),
    box(0.1, 0.14, 1.8, -0.94, -0.1, 0.05)
  );

  // Twin side-mounted curved cooling intake scoops on the rear quarters
  for (const side of [-1, 1] as const) {
    c.accent.push(cyl(0.2, 0.26, 0.95, 8, side * 0.88, 0.16, 0.65, true, 0, side * 0.1, 0));
    c.metal.push(ring(0.22, 0.032, 0.18, 10, 0.86, 1.05, 4, side * 0.93, 0.16));
    c.glow.push(box(0.04, 0.14, 0.48, side * 1.06, 0.16, 0.74));
  }

  // Tidy low wrap-around rear aero spoiler with twin small end-tips
  c.accent.push(box(1.78, 0.065, 0.36, 0, 0.72, 1.24, -0.14, 0, 0));
  c.metal.push(
    box(0.06, 0.34, 0.22, 0.56, 0.52, 1.18, -0.15, 0, 0),
    box(0.06, 0.34, 0.22, -0.56, 0.52, 1.18, -0.15, 0, 0)
  );
  c.body.push(
    fin(0.045, 0.34, 0.42, 0.24, 0.14, 0.89, 0.55, 1.24, 0, 0, -0.18),
    fin(0.045, 0.34, 0.42, 0.24, 0.14, -0.89, 0.55, 1.24, 0, 0, 0.18)
  );
  c.glow.push(box(1.08, 0.048, 0.05, 0, 0.54, 1.46));

  // Bright clear-tinted bubble-teardrop canopy
  canopy.push(sphere(0.65, 0, 0.46, -0.34, 0.96, 0.78, 1.42, 10, 7));

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR,
    nozzleZ,
    cockpitScale: 0.72,
    engineX: 1.36,
    engineY: 0.0,
    cockpitY: 0.88,
    cockpitZ: 5.15,
    binderStyle: 'arch',
    binderY: 0.1,
    binderZ: -2.25,
    cableEngineAnchor: [-0.3, 0.06, -0.26],
    cableCockpitAnchor: [0.38, -0.05, -0.88],
    modAnchor: [0.08, 0.1, 0],
    materials: {
      bodyMetalness: 0.45,
      bodyRoughness: 0.28,
      accentMetalness: 0.28,
      accentRoughness: 0.24,
      metalColor: 0x475569,
      metalMetalness: 0.72,
      metalRoughness: 0.3,
      canopyColor: 0x0e2a42,
      canopyRoughness: 0.06,
      canopyEmissiveIntensity: 0.26,
    },
  };
}

/**
 * Oro Vantis ("The Old Champion"): Retro-chrome tri-vane radial Grand Prix podracer.
 * Bulbous royal-blue torpedo-barrel turbines with brass/chrome triple rib bands, flared chrome
 * intake mouths housing a 3-vane radial star spinner, curved twin side exhaust headers, a
 * classic boat-tail cockpit, raised chrome roll-hoop behind a tall bubble canopy, and twin
 * upright retro-chrome tailfins.
 */
export function buildClassicPod(): ModelParts {
  const e = parts();
  const c = parts();
  const canopy: Geo[] = [];

  const nozzleR = 0.36;
  const nozzleZ = -0.08;

  // --- Right Engine (mirrored for left) ---
  // Sculpted bulbous torpedo-barrel turbine with recessed concave intake throat & boat-tail rear
  e.body.push(
    lathe(
      [
        [0.04, 0.32],
        [0.42, 0],
        [0.55, 0.42],
        [0.56, 1.28],
        [0.51, 2.08],
        [0.42, 2.74],
        [0.33, 3.18],
      ],
      14,
      -3.28
    )
  );

  // Wide flared polished-chrome intake lip ring
  e.metal.push(ring(0.45, 0.065, -3.26, 14, 1, 1, 4));

  // Iconic brass/chrome TRIPLE RIB BANDS encircling the torpedo barrel + brass dorsal pinstripe
  e.accent.push(ring(0.555, 0.042, -2.65, 12, 1, 1, 3));
  e.metal.push(ring(0.562, 0.045, -1.85, 12, 1, 1, 3));
  e.accent.push(ring(0.472, 0.04, -0.92, 12, 1, 1, 3));
  e.accent.push(box(0.08, 0.045, 2.05, 0, 0.56, -1.82, 0.04, 0, 0));

  // Protruding central chrome spinner nose-cone + brass collar + 3 radial intake stator vanes (tri-vane star)
  e.metal.push(cyl(0.16, 0.015, 0.62, 10, 0, 0, -3.38));
  e.accent.push(cyl(0.11, 0.07, 0.1, 8, 0, 0, -3.48));
  for (let k = 0; k < 3; k++) {
    const angle = (k * Math.PI * 2) / 3;
    e.metal.push(fin(0.036, 0.43, 0.26, 0.16, -0.05, 0, 0, -3.18, 0, 0, angle));
  }

  // Twin curved vintage chrome side exhaust collector manifolds sweeping down the outboard flank
  e.metal.push(
    // Upper exhaust header pipe
    strut(0.46, -0.06, -2.42, 0.6, -0.1, -2.18, 0.036, 6),
    strut(0.6, -0.1, -2.18, 0.56, -0.18, -0.95, 0.036, 6),
    strut(0.56, -0.18, -0.95, 0.42, -0.14, -0.45, 0.036, 6),
    // Lower parallel exhaust header pipe
    strut(0.44, -0.2, -2.28, 0.57, -0.24, -2.02, 0.034, 6),
    strut(0.57, -0.24, -2.02, 0.53, -0.3, -0.82, 0.034, 6),
    strut(0.53, -0.3, -0.82, 0.4, -0.24, -0.35, 0.034, 6)
  );

  // Tapered chrome exhaust bell, brass bell trim ring, recessed warm-gold turbine glow ring, tow lug
  e.metal.push(
    nozzleCollar(nozzleR, nozzleZ, 0.26, 12),
    box(0.14, 0.1, 0.22, -0.38, 0.06, -0.28)
  );
  e.accent.push(ring(0.38, 0.028, -0.21, 10, 1, 1, 3));
  e.glow.push(ring(0.28, 0.035, -0.06, 10, 1, 1, 3));

  // --- Cockpit ---
  // Classic vintage BOAT-TAIL TORPEDO hull (z = -1.78 rounded cigar nose to +1.84 tapered boat-tail)
  c.body.push(
    lathe(
      [
        [0.04, 0],
        [0.56, 0.3],
        [0.92, 0.88],
        [1.0, 1.55],
        [0.88, 2.32],
        [0.56, 3.05],
        [0.12, 3.62],
      ],
      12,
      -1.78,
      0.94,
      0.84
    )
  );

  // Vintage oval chrome nose radiator bezel
  c.metal.push(ring(0.32, 0.04, -1.68, 10, 1.05, 0.85, 3));

  // Brass racing pinstripe down the hood, rear boat-tail spine, and side waistlines
  c.accent.push(
    box(0.11, 0.045, 1.12, 0, 0.68, -1.02, -0.24, 0, 0),
    box(0.1, 0.045, 1.15, 0, 0.64, 0.95, 0.26, 0, 0),
    box(0.05, 0.07, 2.1, 0.91, 0.06, -0.05),
    box(0.05, 0.07, 2.1, -0.91, 0.06, -0.05)
  );

  // Tall classic BUBBLE CANOPY
  canopy.push(sphere(0.68, 0, 0.56, -0.24, 0.94, 0.88, 1.18, 10, 7));

  // Iconic raised chrome ROLL-HOOP arch right behind the bubble canopy + classic rear brace strut
  c.metal.push(
    ring(0.72, 0.058, 0.52, 12, 1.0, 1.16, 4, 0, 0.34),
    strut(0, 1.14, 0.52, 0, 0.52, 1.26, 0.036, 6)
  );

  // Twin upright RETRO-CHROME TAILFINS rising cleanly off the rear flanks + brass moldings + warm-gold lamps
  c.metal.push(
    fin(0.05, 0.84, 1.12, 0.42, 0.44, 0.64, 0.16, 1.05, 0, 0, -0.1),
    fin(0.05, 0.84, 1.12, 0.42, 0.44, -0.64, 0.16, 1.05, 0, 0, 0.1)
  );
  c.accent.push(
    box(0.08, 0.1, 0.96, 0.64, 0.18, 1.02),
    box(0.08, 0.1, 0.96, -0.64, 0.18, 1.02)
  );
  c.glow.push(
    cyl(0.055, 0.055, 0.1, 6, 0.68, 0.48, 1.56),
    cyl(0.055, 0.055, 0.1, 6, -0.68, 0.48, 1.56)
  );

  return {
    engine: e,
    cockpit: c,
    canopy,
    nozzleR,
    nozzleZ,
    cockpitScale: 0.72,
    engineX: 1.44,
    engineY: -0.02,
    cockpitY: 0.86,
    cockpitZ: 5.3,
    binderStyle: 'arch',
    binderY: 0.08,
    binderZ: -2.4,
    cableEngineAnchor: [-0.32, 0.06, -0.26],
    cableCockpitAnchor: [0.36, -0.04, -0.9],
    modAnchor: [0.08, 0.16, 0],
    materials: {
      bodyMetalness: 0.72,
      bodyRoughness: 0.24,
      accentMetalness: 0.85,
      accentRoughness: 0.22,
      metalColor: 0x9ca3af,
      metalMetalness: 0.92,
      metalRoughness: 0.18,
      canopyColor: 0x101828,
      canopyRoughness: 0.06,
      canopyEmissiveIntensity: 0.18,
    },
  };
}
