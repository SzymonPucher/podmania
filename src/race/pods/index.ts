import type { RivalModelId } from '../RivalRoster';
import type { ModelParts } from './podPrimitives';
import { buildCrownlinePod, buildMantaPod, buildSpectrePod } from './tierAeroPods';
import { buildHaulerDunePod, buildHaulerPod, buildWardenPod } from './tierHeavyPods';
import { buildDartPod, buildLancerPod, buildLancerScrapPod } from './tierLightPods';
import { buildClassicPod, buildColdframePod, buildColdframeTourPod } from './tierTechPods';

export const RIVAL_POD_BUILDERS: Record<RivalModelId, () => ModelParts> = {
  dart: buildDartPod,
  lancer: buildLancerPod,
  lancer_scrap: buildLancerScrapPod,
  hauler: buildHaulerPod,
  hauler_dune: buildHaulerDunePod,
  warden: buildWardenPod,
  coldframe: buildColdframePod,
  coldframe_tour: buildColdframeTourPod,
  classic: buildClassicPod,
  manta: buildMantaPod,
  spectre: buildSpectrePod,
  crownline: buildCrownlinePod,
};

export function buildRivalPodParts(id: RivalModelId): ModelParts {
  return RIVAL_POD_BUILDERS[id]();
}
