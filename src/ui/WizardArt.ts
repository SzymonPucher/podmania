import type { MapDifficulty, PodModificationId } from '../types';

export interface PodStatBar {
  label: string;
  /** Base bar fill percentage [0..100]. */
  value: number;
  /** Optional overdrive/bonus highlight segment stacked beyond base (e.g. Nitro burst, Flying air speed). */
  boostValue?: number;
}

export interface PodVisualProfile {
  role: string;
  stats: PodStatBar[];
}

export const POD_VISUAL_PROFILES: Record<PodModificationId, PodVisualProfile> = {
  none: {
    role: 'Pure Speed & Precision',
    stats: [
      { label: 'Speed', value: 100 },
      { label: 'Thermal', value: 60 },
      { label: 'Air Control', value: 50 },
      { label: 'Land Boost', value: 100 },
    ],
  },
  nitro: {
    role: '2x Overdrive Bursts',
    stats: [
      { label: 'Speed', value: 78, boostValue: 22 },
      { label: 'Thermal', value: 34 },
      { label: 'Air Control', value: 50 },
      { label: 'Land Boost', value: 30 },
    ],
  },
  cooled: {
    role: 'Endurance & Cryo Tank',
    stats: [
      { label: 'Speed', value: 94 },
      { label: 'Thermal', value: 100 },
      { label: 'Air Control', value: 50 },
      { label: 'Land Boost', value: 50 },
    ],
  },
  flying: {
    role: 'Aero Thrusters & Big Air',
    stats: [
      { label: 'Speed', value: 84, boostValue: 16 },
      { label: 'Thermal', value: 65 },
      { label: 'Air Control', value: 100 },
      { label: 'Land Boost', value: 0 },
    ],
  },
};

/**
 * Renders a crisp top-down sci-fi engineering blueprint SVG of the twin-turbine podracer
 * tailored to each pod modification (Stock, Nitro canisters + afterburners, Cryo radiator pipes,
 * or Aero stabilizer wings + lift thrusters).
 */
export function renderPodBlueprintSvg(modId: PodModificationId): string {
  // Unique gradient ID prefix per mod
  const p = `pod-${modId}`;

  // Shared twin-engine + cockpit silhouette with mod-specific hardware upgrades
  let modHardware = '';
  let exhaustColorA = '#38bdf8';
  let exhaustColorB = '#f59e0b';
  let binderColor = '#fbbf24';

  if (modId === 'nitro') {
    exhaustColorA = '#fef08a';
    exhaustColorB = '#f97316';
    binderColor = '#fb923c';
    modHardware = `
      <!-- Pressurized side-mounted Nitro canisters -->
      <g class="pod-mod-part">
        <rect x="33" y="34" width="11" height="30" rx="5" fill="#9a3412" stroke="#fb923c" stroke-width="1.3"/>
        <line x1="35" y1="42" x2="42" y2="42" stroke="#fde047" stroke-width="1.2"/>
        <line x1="35" y1="56" x2="42" y2="56" stroke="#fde047" stroke-width="1.2"/>
        <rect x="176" y="34" width="11" height="30" rx="5" fill="#9a3412" stroke="#fb923c" stroke-width="1.3"/>
        <line x1="178" y1="42" x2="185" y2="42" stroke="#fde047" stroke-width="1.2"/>
        <line x1="178" y1="56" x2="185" y2="56" stroke="#fde047" stroke-width="1.2"/>
        <!-- Flared nitro afterburner nozzles -->
        <polygon points="48,74 72,74 75,83 45,83" fill="#431407" stroke="#f97316" stroke-width="1.2"/>
        <polygon points="148,74 172,74 175,83 145,83" fill="#431407" stroke="#f97316" stroke-width="1.2"/>
      </g>
      <!-- Extended nitro afterburner flame cones (flare on hover) -->
      <g class="pod-afterburner">
        <path d="M51,83 Q60,116 69,83 Z" fill="url(#${p}-ex)"/>
        <path d="M151,83 Q160,116 169,83 Z" fill="url(#${p}-ex)"/>
      </g>
    `;
  } else if (modId === 'cooled') {
    exhaustColorA = '#e0f2fe';
    exhaustColorB = '#0284c7';
    binderColor = '#38bdf8';
    modHardware = `
      <!-- External Cryo-Coolant radiator fins & manifold pipes -->
      <g class="pod-mod-part">
        <!-- Left cryo manifold + cooling fins -->
        <path d="M44,32 L35,38 L35,64 L46,70" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="38" y1="43" x2="46" y2="43" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="38" y1="49" x2="46" y2="49" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="38" y1="55" x2="46" y2="55" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="38" y1="61" x2="46" y2="61" stroke="#bae6fd" stroke-width="1.4"/>
        <!-- Right cryo manifold + cooling fins -->
        <path d="M176,32 L185,38 L185,64 L174,70" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="174" y1="43" x2="182" y2="43" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="174" y1="49" x2="182" y2="49" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="174" y1="55" x2="182" y2="55" stroke="#bae6fd" stroke-width="1.4"/>
        <line x1="174" y1="61" x2="182" y2="61" stroke="#bae6fd" stroke-width="1.4"/>
        <!-- Cryo tank cores on nacelles -->
        <rect x="55" y="34" width="10" height="22" rx="4" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1.1"/>
        <rect x="155" y="34" width="10" height="22" rx="4" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="1.1"/>
      </g>
      <!-- Subtle cryo vapor trails (intensify on hover) -->
      <g class="pod-cryo-mist" fill="none" stroke="#bae6fd" stroke-linecap="round">
        <path d="M35,68 Q31,84 37,96" stroke-width="2" opacity="0.55"/>
        <path d="M185,68 Q189,84 183,96" stroke-width="2" opacity="0.55"/>
      </g>
    `;
  } else if (modId === 'flying') {
    exhaustColorA = '#a7f3d0';
    exhaustColorB = '#10b981';
    binderColor = '#34d399';
    modHardware = `
      <!-- Swept aero stabilizer winglets & emerald hover-lift rings -->
      <g class="pod-mod-part">
        <polygon points="46,42 18,58 22,67 48,58" fill="#064e3b" stroke="#34d399" stroke-width="1.3"/>
        <polygon points="174,42 202,58 198,67 172,58" fill="#064e3b" stroke="#34d399" stroke-width="1.3"/>
        <!-- Inner vectoring aero-vanes -->
        <polygon points="73,46 89,54 87,61 72,57" fill="#065f46" stroke="#6ee7b7" stroke-width="1.1"/>
        <polygon points="147,46 131,54 133,61 148,57" fill="#065f46" stroke="#6ee7b7" stroke-width="1.1"/>
        <!-- Hover-lift emitter rings -->
        <circle cx="32" cy="58" r="4.2" fill="#10b981" fill-opacity="0.35" stroke="#a7f3d0" stroke-width="1.1"/>
        <circle cx="188" cy="58" r="4.2" fill="#10b981" fill-opacity="0.35" stroke="#a7f3d0" stroke-width="1.1"/>
      </g>
      <!-- Emerald aero-lift glow rings under wings -->
      <g class="pod-aero-glow">
        <ellipse cx="32" cy="58" rx="9" ry="5" fill="#34d399" opacity="0.28"/>
        <ellipse cx="188" cy="58" rx="9" ry="5" fill="#34d399" opacity="0.28"/>
      </g>
    `;
  } else {
    // Stock pod: precision factory aerodynamic air-brakes & clean trim stripes
    modHardware = `
      <g class="pod-mod-part">
        <line x1="54" y1="36" x2="66" y2="36" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="154" y1="36" x2="166" y2="36" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="53" y1="54" x2="67" y2="54" stroke="#94a3b8" stroke-width="1.1"/>
        <line x1="153" y1="54" x2="167" y2="54" stroke="#94a3b8" stroke-width="1.1"/>
      </g>
    `;
  }

  return `
    <svg class="pod-blueprint-svg" viewBox="0 0 220 118" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${p}-body" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="50%" stop-color="#94a3b8"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
        <linearGradient id="${p}-ex" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${exhaustColorA}" stop-opacity="0.95"/>
          <stop offset="55%" stop-color="${exhaustColorB}" stop-opacity="0.58"/>
          <stop offset="100%" stop-color="${exhaustColorB}" stop-opacity="0"/>
        </linearGradient>
      </defs>

      <!-- Subtle technical drafting crosshairs -->
      <g stroke="rgba(148, 163, 184, 0.16)" stroke-width="0.8">
        <line x1="110" y1="6" x2="110" y2="112" stroke-dasharray="3 4"/>
        <line x1="14" y1="54" x2="206" y2="54" stroke-dasharray="3 4"/>
      </g>

      <g class="pod-craft-group">
        <!-- Twin thruster exhaust plumes -->
        <g class="pod-plumes">
          <path d="M52,75 Q60,104 68,75 Z" fill="url(#${p}-ex)"/>
          <path d="M152,75 Q160,104 168,75 Z" fill="url(#${p}-ex)"/>
        </g>

        <!-- Control tether cables linking engines to cockpit -->
        <g stroke="rgba(203, 213, 225, 0.55)" stroke-width="1.3">
          <path d="M68,66 Q84,84 100,90"/>
          <path d="M152,66 Q136,84 120,90"/>
        </g>

        <!-- Plasma energy binder arc crackling between twin turbines -->
        <path class="pod-energy-arc" d="M74,40 L89,37 L102,42 L118,37 L131,42 L146,40"
              stroke="${binderColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path class="pod-energy-arc-glow" d="M74,40 L89,37 L102,42 L118,37 L131,42 L146,40"
              stroke="${binderColor}" stroke-width="5" stroke-linecap="round" opacity="0.24"/>

        <!-- Left & Right twin turbine nacelles -->
        <g>
          <!-- Left Engine -->
          <path d="M60,14 C68,14 73,26 73,42 L71,74 L49,74 L47,42 C47,26 52,14 60,14 Z"
                fill="url(#${p}-body)" stroke="#cbd5e1" stroke-width="1.15"/>
          <ellipse cx="60" cy="23" rx="6.5" ry="3.4" fill="#0f172a" stroke="${binderColor}" stroke-width="1"/>
          <!-- Right Engine -->
          <path d="M160,14 C168,14 173,26 173,42 L171,74 L149,74 L147,42 C147,26 152,14 160,14 Z"
                fill="url(#${p}-body)" stroke="#cbd5e1" stroke-width="1.15"/>
          <ellipse cx="160" cy="23" rx="6.5" ry="3.4" fill="#0f172a" stroke="${binderColor}" stroke-width="1"/>
        </g>

        ${modHardware}

        <!-- Trailing pilot cockpit pod -->
        <g>
          <path d="M110,78 C117,78 121,85 120,96 C119,104 115,108 110,108 C105,108 101,104 100,96 C99,85 103,78 110,78 Z"
                fill="url(#${p}-body)" stroke="#cbd5e1" stroke-width="1.15"/>
          <ellipse cx="110" cy="91" rx="4.6" ry="7.2" fill="#0c192c" stroke="${binderColor}" stroke-width="1"/>
        </g>
      </g>
    </svg>
  `;
}

export interface TierShowcaseMeta {
  code: string;
  rankTitle: string;
  description: string;
  /** Difficulty intensity pips (1..4). */
  pips: number;
  /** Three iconic maps from this tier used to form the panoramic triptych header. */
  previewMapIds: [string, string, string];
}

export const TIER_SHOWCASE_META: Record<MapDifficulty, TierShowcaseMeta> = {
  easy: {
    code: 'Tier 01',
    rankTitle: 'Canyon Initiate',
    description: 'Forgiving canyon widths, sweeping banked turns & foundational terrain elements.',
    pips: 1,
    previewMapIds: ['map1_dustveil', 'map8_glacier_halfpipe', 'map9_cloudspan_causeway'],
  },
  medium: {
    code: 'Tier 02',
    rankTitle: 'Skilled Runner',
    description: 'Multi-tier split routes, banked wallrides, wind gusts & elemental hazards.',
    pips: 2,
    previewMapIds: ['map3_frostspire', 'map4_zenith_skyway', 'map11_cinder_bowl_loop'],
  },
  hard: {
    code: 'Tier 03',
    rankTitle: 'Rift Veteran',
    description: 'High-risk cliff ledges, barrier chicanes, ion rails & continental marathons.',
    pips: 3,
    previewMapIds: ['map2_crimson_rift', 'map17_reactor_gates_loop', 'map16_acid_caldera'],
  },
  expert: {
    code: 'Tier 04',
    rankTitle: 'Apex Legend',
    description: 'True void leaps, crumbling spans, razor narrows & championship gauntlets.',
    pips: 4,
    previewMapIds: ['map20_skyfall_ruins', 'map22_obsidian_vortex', 'map25_trans_planetary_marathon'],
  },
};
