import type { MapDefinition } from '../types';

/**
 * Medium 3-Lap Counter-Clockwise Suzuka-style 3D Figure-8 Overpass GP.
 * Segment 3 (`bridge_deck` at y=+26) crosses cleanly 40m above Segment 6 (`normal` at y=-14, wallHeight=18)
 * at (-320, -255). Checkpoint 3 sits inside the top loop so every lap races the full figure-8.
 */
export const MAP35_REDROCK_APEX_GP: MapDefinition = {
  id: 'map35_redrock_apex_gp',
  name: 'Redrock Apex Grand Prix',
  subtitle: 'Medium • 3-Lap Figure-8 Overpass GP',
  description:
    'Counter-clockwise 3D Suzuka-inspired figure-8 desert circuit featuring a climbing wallride bowl, 40m elevated viaduct overpass, steep-walled chicane, and cooling underpass groove.',
  playable: true,
  difficulty: 'medium',
  biome: 'desert',
  isLoop: true,
  laps: 3,
  medalsMs: {
    gold: 86000,
    silver: 100000,
    bronze: 210500,
  },
  stations: [
    // Start/Finish straight heading -Z
    { pos: [0, 0, 0], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin' },
    { pos: [0, 0, -90], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'normal' },

    // Climbing 90 deg left Wallride Bowl onto upper skybridge
    { pos: [-30, 8, -175], canyonWidth: 36, wallHeight: 30, bankingDeg: 20, feature: 'wallride_bowl' },
    { pos: [-100, 16, -235], canyonWidth: 36, wallHeight: 30, bankingDeg: 24, feature: 'wallride_bowl' },
    { pos: [-190, 24, -255], canyonWidth: 34, wallHeight: 26, bankingDeg: 14, feature: 'wallride_bowl', checkpoint: true },

    // Elevated Bridge Deck Overpass crossing 40m ABOVE (-320, -14, -255)
    { pos: [-275, 26, -255], canyonWidth: 30, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-365, 26, -255], canyonWidth: 30, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-450, 24, -255], canyonWidth: 32, wallHeight: 18, bankingDeg: 0, feature: 'bridge_deck' },

    // Downhill Humpback Crest + 165m straight visible landing runout
    { pos: [-525, 18, -255], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [-600, 10, -255], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [-685, 4, -255], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [-755, 0, -280], canyonWidth: 32, wallHeight: 24, bankingDeg: -10, feature: 'normal', checkpoint: true },

    // Clockwise 180 deg turnaround into steep-walled Chicane Apron
    { pos: [-785, -4, -365], canyonWidth: 30, wallHeight: 24, bankingDeg: -14, feature: 'normal' },
    { pos: [-735, -8, -445], canyonWidth: 30, wallHeight: 24, bankingDeg: -14, feature: 'normal' },
    { pos: [-650, -10, -485], canyonWidth: 32, wallHeight: 20, bankingDeg: -6, feature: 'normal' },

    // Steep-walled 20m Chicane Apron heading +X across upper loop
    { pos: [-555, -12, -485], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [-465, -13, -485], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [-385, -14, -482], canyonWidth: 32, wallHeight: 20, bankingDeg: -4, feature: 'chicane_apron' },

    // Smooth sweeping 90 deg right turn out of chicane onto +Z Underpass straight (wallHeight <= 18)
    { pos: [-325, -14, -440], canyonWidth: 32, wallHeight: 18, bankingDeg: -10, feature: 'normal', checkpoint: true },
    { pos: [-318, -14, -355], canyonWidth: 32, wallHeight: 18, bankingDeg: -4, feature: 'normal' },
    { pos: [-320, -14, -255], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'normal' },
    { pos: [-318, -12, -145], canyonWidth: 34, wallHeight: 22, bankingDeg: 6, feature: 'normal' },

    // Climbing Asymmetric Fork (-26%/s cooling blue left groove) closing into Start/Finish
    { pos: [-285, -8, -40], canyonWidth: 44, wallHeight: 24, bankingDeg: 8, feature: 'asymmetric_fork' },
    { pos: [-225, -4, 40], canyonWidth: 44, wallHeight: 24, bankingDeg: 10, feature: 'asymmetric_fork' },
    { pos: [-140, -1, 95], canyonWidth: 42, wallHeight: 24, bankingDeg: 10, feature: 'asymmetric_fork' },
    { pos: [-50, 0, 100], canyonWidth: 36, wallHeight: 24, bankingDeg: 8, feature: 'normal' },
    { pos: [-4, 0, 68], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin', checkpoint: true },
  ],
};
