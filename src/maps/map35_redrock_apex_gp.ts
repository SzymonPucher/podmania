import type { MapDefinition } from '../types';

/**
 * Medium 3-Lap Counter-Clockwise Suzuka-style 3D Figure-8 Overpass GP.
 * Segment 3 (`bridge_deck` at y=+26) crosses cleanly 40m above Segment 6 (`normal` at y=-14, wallHeight=18)
 * at (-320, -255). Checkpoint 3 sits inside the top loop so every lap races the full figure-8.
 */
export const MAP35_REDROCK_APEX_GP: MapDefinition = {
  id: 'map35_redrock_apex_gp',
  name: 'Redrock Apex Grand Prix',
  subtitle: '3-Lap Figure-8 Overpass GP',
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
    { pos: [0, 0, -103.5], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'normal' },

    // Climbing 90 deg left Wallride Bowl onto upper skybridge
    { pos: [-34.5, 8, -201.2], canyonWidth: 36, wallHeight: 30, bankingDeg: 20, feature: 'wallride_bowl' },
    { pos: [-115, 16, -270.2], canyonWidth: 36, wallHeight: 30, bankingDeg: 24, feature: 'wallride_bowl' },
    { pos: [-218.5, 24, -293.2], canyonWidth: 34, wallHeight: 26, bankingDeg: 14, feature: 'wallride_bowl', checkpoint: true },

    // Elevated Bridge Deck Overpass crossing 40m ABOVE (-320, -14, -255)
    { pos: [-316.2, 26, -293.2], canyonWidth: 30, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-419.7, 26, -293.2], canyonWidth: 30, wallHeight: 16, bankingDeg: 0, feature: 'bridge_deck' },
    { pos: [-517.5, 24, -293.2], canyonWidth: 32, wallHeight: 18, bankingDeg: 0, feature: 'bridge_deck' },

    // Downhill Humpback Crest + 165m straight visible landing runout
    { pos: [-603.7, 18, -293.2], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [-690, 10, -293.2], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'humpback_crest' },
    { pos: [-787.7, 4, -293.2], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'normal' },
    { pos: [-868.2, 0, -322], canyonWidth: 32, wallHeight: 24, bankingDeg: -10, feature: 'normal', checkpoint: true },

    // Clockwise 180 deg turnaround into steep-walled Chicane Apron
    { pos: [-902.7, -4, -419.7], canyonWidth: 30, wallHeight: 24, bankingDeg: -14, feature: 'normal' },
    { pos: [-845.2, -8, -511.7], canyonWidth: 30, wallHeight: 24, bankingDeg: -14, feature: 'normal' },
    { pos: [-747.5, -10, -557.7], canyonWidth: 32, wallHeight: 20, bankingDeg: -6, feature: 'normal' },

    // Steep-walled 20m Chicane Apron heading +X across upper loop
    { pos: [-638.2, -12, -557.7], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [-534.7, -13, -557.7], canyonWidth: 32, wallHeight: 20, bankingDeg: 0, feature: 'chicane_apron' },
    { pos: [-442.7, -14, -554.3], canyonWidth: 32, wallHeight: 20, bankingDeg: -4, feature: 'chicane_apron' },

    // Smooth sweeping 90 deg right turn out of chicane onto +Z Underpass straight (wallHeight <= 18)
    { pos: [-373.7, -14, -506], canyonWidth: 32, wallHeight: 18, bankingDeg: -10, feature: 'normal', checkpoint: true },
    { pos: [-365.7, -14, -408.2], canyonWidth: 32, wallHeight: 18, bankingDeg: -4, feature: 'normal' },
    { pos: [-368, -14, -293.2], canyonWidth: 30, wallHeight: 18, bankingDeg: 0, feature: 'normal' },
    { pos: [-365.7, -12, -166.7], canyonWidth: 34, wallHeight: 22, bankingDeg: 6, feature: 'normal' },

    // Climbing Asymmetric Fork (-26%/s cooling blue left groove) closing into Start/Finish
    { pos: [-327.7, -8, -46], canyonWidth: 44, wallHeight: 24, bankingDeg: 8, feature: 'asymmetric_fork' },
    { pos: [-258.7, -4, 46], canyonWidth: 44, wallHeight: 24, bankingDeg: 10, feature: 'asymmetric_fork' },
    { pos: [-161, -1, 109.2], canyonWidth: 42, wallHeight: 24, bankingDeg: 10, feature: 'asymmetric_fork' },
    { pos: [-57.5, 0, 115], canyonWidth: 36, wallHeight: 24, bankingDeg: 8, feature: 'normal' },
    { pos: [-4.6, 0, 78.2], canyonWidth: 34, wallHeight: 24, bankingDeg: 0, feature: 'finish_basin', checkpoint: true },
  ],
};
