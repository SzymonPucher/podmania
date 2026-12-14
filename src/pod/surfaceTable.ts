import type { TrackFeature } from '../types';
import { isHelixDeck } from '../world/track/featureShapes';
import type { SampledSlice } from '../world/track/trackTypes';

/**
 * Surface multipliers for a grounded pod: `drag` scales linear drag, `quadDrag` quadratic drag
 * (top speed), `grip` lateral grip. `coolPerSec` cools both engines (heat %/s).
 */
export interface FixedSurface {
  readonly drag: number;
  readonly quadDrag: number;
  readonly grip: number;
  readonly coolPerSec: number;
}

function surface(drag: number, grip: number, quadDrag = 1.0, coolPerSec = 0): FixedSurface {
  return { drag, quadDrag, grip, coolPerSec };
}

/**
 * Features whose surface is the same across the whole floor. Features whose surface depends on
 * where the pod is (streams, rails, craters, wide-open lanes, ...) are handled in PodPhysics.
 */
const FIXED_SURFACES: Partial<Record<TrackFeature, FixedSurface>> = {
  sand_dunes: surface(1.2, 0.85),
  rough_scree: surface(1.28, 0.9),
  half_pipe: surface(0.94, 1.25),
  wallride_bowl: surface(0.92, 1.55),
  off_camber: surface(1.0, 0.76),
  whoops_section: surface(1.12, 0.9),
  // Shallow water cools both engines (-26%/s)
  water_ford: surface(1.22, 0.88, 1.0, 26.0),
  // Black ice: glassy, fast (~441 km/h), very little lateral grip — the pod keeps sliding wide
  ice_sheet: surface(0.8, 0.35, 0.84),
  cliff_shelf: surface(0.97, 1.1),
  // Loosened lateral grip under hurricane-force crosswinds so players must crab into the gale
  crosswind_zone: surface(1.0, 0.65),
  // Walled S-chicane with firm high-grip racing surface between steep 20m walls
  chicane_apron: surface(0.94, 1.25),
  obsidian_trench: surface(0.9, 0.78, 0.9),
};

/** Ice Bridge: glassy span, fast low drag (~441 km/h), low lateral grip. */
const ICE_BRIDGE_SURFACE = surface(0.8, 0.38, 0.84);
/** Elevated decks (bridges, helix and corkscrew viaducts): smooth and grippy. */
const DECK_SURFACE = surface(0.9, 1.3);

/** The fixed surface of a slice, or null when its surface varies across the floor. */
export function getFixedSurface(feature: TrackFeature, slice: SampledSlice): FixedSurface | null {
  if (feature === 'bridge_deck' && slice.variant === 'ice_bridge') return ICE_BRIDGE_SURFACE;
  if (feature === 'bridge_deck' || isHelixDeck(feature)) return DECK_SURFACE;
  return FIXED_SURFACES[feature] ?? null;
}
