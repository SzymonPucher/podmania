import type { MapBiome } from '../types';

export interface BiomeTileMeta {
  /** Short, easily-localizable biome label. */
  label: string;
  /** Compact 14x14 inline SVG emblem representing the biome. */
  iconSvg: string;
}

export const BIOME_TILE_META: Record<MapBiome, BiomeTileMeta> = {
  desert: {
    label: 'Desert',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<circle cx="11.5" cy="4.2" r="2.2" fill="currentColor" opacity="0.9"/>' +
      '<path d="M1 12.5 Q5 8.5 8.5 11 T15 10.2 L15 14 L1 14 Z" fill="currentColor" opacity="0.85"/>' +
      '</svg>',
  },
  volcanic: {
    label: 'Volcanic',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<path d="M8.3 1.5 C9.4 4.2 12.2 5.7 12.2 9.1 A4.2 4.2 0 1 1 3.8 9.1 C3.8 7 5 5.4 6 4.4 C6 6.2 7.1 6.7 7.6 5.9 C8 5.2 7.4 3.4 8.3 1.5 Z" fill="currentColor"/>' +
      '</svg>',
  },
  glacier: {
    label: 'Glacier',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<path d="M8 1.4 V14.6 M2.3 4.7 L13.7 11.3 M13.7 4.7 L2.3 11.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
      '<circle cx="8" cy="8" r="1.8" fill="currentColor"/>' +
      '</svg>',
  },
  skyway: {
    label: 'Skyway',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<path d="M4.2 12.2 H12.4 A2.4 2.4 0 0 0 12.6 7.4 A3.5 3.5 0 0 0 5.9 6.2 A2.6 2.6 0 0 0 4.2 12.2 Z" fill="currentColor"/>' +
      '</svg>',
  },
  desert_geode: {
    label: 'Geode',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<polygon points="8,1.2 13,6.2 10.6,14.2 5.4,14.2 3,6.2" fill="currentColor" opacity="0.9"/>' +
      '<polyline points="8,1.2 7.2,6.5 10.6,14.2" stroke="rgba(255,255,255,0.55)" stroke-width="1"/>' +
      '</svg>',
  },
  badlands: {
    label: 'Badlands',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<path d="M2 13 L5.2 6.8 L8.1 9.6 L11.4 4.5 L14 13 Z" fill="currentColor" opacity="0.88"/>' +
      '<circle cx="6.5" cy="4" r="1.1" fill="currentColor"/>' +
      '<circle cx="9.2" cy="2.6" r="0.85" fill="currentColor" opacity="0.75"/>' +
      '</svg>',
  },
  starlight: {
    label: 'Starlight',
    iconSvg:
      '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">' +
      '<path d="M8 1.5 L9.5 6.5 L14.5 8 L9.5 9.5 L8 14.5 L6.5 9.5 L1.5 8 L6.5 6.5 Z" fill="currentColor"/>' +
      '</svg>',
  },
};

/**
 * Generates biome-inspired decorative SVG artwork for a Step 3 map tile.
 * Uses `uid` to keep gradient/filter IDs unique per rendered tile and `variant`
 * (e.g. track number 1..15) for subtle organic variation across adjacent tiles.
 */
export function renderBiomeTileArtSvg(
  biome: MapBiome,
  uid: string,
  variant: number
): string {
  const v = ((variant - 1) % 3 + 3) % 3; // 0, 1, 2
  const flipX = v === 1;
  const xShift = v === 2 ? -10 : 0;

  switch (biome) {
    case 'glacier':
      return renderGlacierSvg(uid, flipX, xShift);
    case 'volcanic':
      return renderVolcanicSvg(uid, flipX, xShift);
    case 'desert':
      return renderDesertSvg(uid, flipX, xShift);
    case 'desert_geode':
      return renderGeodeSvg(uid, flipX, xShift);
    case 'skyway':
      return renderSkywaySvg(uid, flipX, xShift);
    case 'badlands':
      return renderBadlandsSvg(uid, flipX, xShift);
    case 'starlight':
      return renderStarlightSvg(uid, flipX, xShift);
  }
}

function wrapTransform(inner: string, flipX: boolean, xShift: number): string {
  if (!flipX && xShift === 0) return inner;
  const parts: string[] = [];
  if (flipX) parts.push('translate(240 0) scale(-1 1)');
  if (xShift !== 0) parts.push(`translate(${xShift} 0)`);
  return `<g transform="${parts.join(' ')}">${inner}</g>`;
}

function renderGlacierSvg(uid: string, flipX: boolean, xShift: number): string {
  const sheenId = `gl-sheen-${uid}`;
  const icicleId = `gl-ice-${uid}`;
  const content = `
    <!-- Diagonal frosted specular ice sheen -->
    <polygon points="-10,130 92,-10 132,-10 30,130" fill="url(#${sheenId})" opacity="0.28"/>
    <polygon points="122,190 226,-10 250,-10 146,190" fill="url(#${sheenId})" opacity="0.16"/>

    <!-- Frozen icicles & frost rime hanging along top rim -->
    <path d="M0,0 L240,0 L240,12 L226,24 L216,10 L198,29 L186,11 L166,18 L154,8 L132,26 L120,10 L96,20 L84,8 L58,31 L46,12 L26,22 L12,9 L0,18 Z"
          fill="url(#${icicleId})" opacity="0.52"/>

    <!-- Cracked frozen ice fissures -->
    <g stroke="#bae6fd" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M0,96 L38,84 L66,98 L104,84 L132,96" stroke-width="1.35" opacity="0.52"/>
      <path d="M38,84 L50,62 L70,52" stroke-width="1" opacity="0.4"/>
      <path d="M240,56 L202,70 L178,58 L152,78" stroke-width="1.3" opacity="0.48"/>
      <path d="M202,70 L190,98" stroke-width="0.95" opacity="0.36"/>
    </g>

    <!-- Crystalline snowflake / frost facet emblem -->
    <g transform="translate(188, 56)" stroke="#e0f2fe" stroke-linecap="round" opacity="0.5">
      <line x1="0" y1="-24" x2="0" y2="24" stroke-width="1.45"/>
      <line x1="-21" y1="-12" x2="21" y2="12" stroke-width="1.45"/>
      <line x1="21" y1="-12" x2="-21" y2="12" stroke-width="1.45"/>
      <polyline points="-4.5,-16 0,-11.5 4.5,-16" stroke-width="1.1" fill="none"/>
      <polyline points="-4.5,16 0,11.5 4.5,16" stroke-width="1.1" fill="none"/>
      <polyline points="12,-12 9.5,-5.5 16,-4.5" stroke-width="1.1" fill="none"/>
      <polyline points="-12,12 -9.5,5.5 -16,4.5" stroke-width="1.1" fill="none"/>
      <polygon points="0,-6.5 5.5,-3.2 5.5,3.2 0,6.5 -5.5,3.2 -5.5,-3.2" fill="#7dd3fc" fill-opacity="0.42" stroke-width="1"/>
    </g>

    <!-- Bottom glacial ice shelf facets -->
    <polygon points="0,180 0,148 48,162 94,146 154,166 206,144 240,158 240,180" fill="#7dd3fc" opacity="0.16"/>
    <circle cx="38" cy="48" r="1.4" fill="#ffffff" opacity="0.65"/>
    <circle cx="152" cy="36" r="1.1" fill="#e0f2fe" opacity="0.55"/>
    <circle cx="212" cy="118" r="1.5" fill="#ffffff" opacity="0.5"/>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${sheenId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e0f7ff" stop-opacity="0.95"/>
          <stop offset="50%" stop-color="#7dd3fc" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${icicleId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#e0f7ff" stop-opacity="0.95"/>
          <stop offset="65%" stop-color="#7dd3fc" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderVolcanicSvg(uid: string, flipX: boolean, xShift: number): string {
  const magmaId = `vl-magma-${uid}`;
  const veinId = `vl-vein-${uid}`;
  const content = `
    <!-- Basalt rock fracture plates -->
    <polygon points="0,180 0,134 52,150 112,138 176,154 240,130 240,180" fill="url(#${magmaId})" opacity="0.55"/>

    <!-- Glowing molten lava veins (outer orange-red heat glow + incandescent core) -->
    <g class="art-lava-pulse" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <!-- Primary diagonal magma river crack across hero band -->
      <path d="M-4,132 L40,104 L76,112 L116,74 L160,82 L204,42 L246,48"
            stroke="#ff3b00" stroke-width="8" opacity="0.38"/>
      <path d="M-4,132 L40,104 L76,112 L116,74 L160,82 L204,42 L246,48"
            stroke="url(#${veinId})" stroke-width="2.6" opacity="0.95"/>
      <path d="M-4,132 L40,104 L76,112 L116,74 L160,82 L204,42 L246,48"
            stroke="#fef08a" stroke-width="1.1" opacity="0.9"/>

      <!-- Upper-right branching molten fissure -->
      <path d="M116,74 L132,40 L166,24 L194,0"
            stroke="#ff4500" stroke-width="5.5" opacity="0.32"/>
      <path d="M116,74 L132,40 L166,24 L194,0"
            stroke="url(#${veinId})" stroke-width="1.9" opacity="0.88"/>
      <path d="M116,74 L132,40 L166,24 L194,0"
            stroke="#fde047" stroke-width="0.8" opacity="0.82"/>

      <!-- Lower-right basalt lava crack -->
      <path d="M160,82 L192,108 L236,96"
            stroke="#ff4500" stroke-width="4.5" opacity="0.3"/>
      <path d="M160,82 L192,108 L236,96"
            stroke="#fb923c" stroke-width="1.4" opacity="0.82"/>
    </g>

    <!-- Rising glowing volcanic embers -->
    <g class="art-ember-glow">
      <circle cx="92" cy="54" r="2.2" fill="#fbbf24" opacity="0.9"/>
      <circle cx="152" cy="58" r="1.8" fill="#ff6b2b" opacity="0.92"/>
      <circle cx="212" cy="24" r="2.3" fill="#fde047" opacity="0.85"/>
      <circle cx="118" cy="26" r="1.4" fill="#fb923c" opacity="0.78"/>
      <circle cx="222" cy="74" r="1.7" fill="#fbbf24" opacity="0.85"/>
      <circle cx="176" cy="48" r="1.3" fill="#fef08a" opacity="0.82"/>
    </g>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${magmaId}" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#ff4500" stop-opacity="0.88"/>
          <stop offset="55%" stop-color="#dc2626" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#1b0e12" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${veinId}" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ff4d00"/>
          <stop offset="50%" stop-color="#ff8c1a"/>
          <stop offset="100%" stop-color="#fbbf24"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderDesertSvg(uid: string, flipX: boolean, xShift: number): string {
  const sunId = `ds-sun-${uid}`;
  const dune1Id = `ds-d1-${uid}`;
  const dune2Id = `ds-d2-${uid}`;
  // Keep sun disk on the right side so it never sits behind the left-aligned tier label
  const sunEl = `
    <circle cx="${198 + xShift * 0.4}" cy="38" r="46" fill="url(#${sunId})" opacity="0.72"/>
    <circle cx="${198 + xShift * 0.4}" cy="38" r="13" fill="#fef3c7" opacity="0.44"/>
  `;
  const content = `
    <!-- Distant terraced canyon mesa silhouette -->
    <path d="M0,104 L24,104 L34,84 L76,84 L88,102 L138,102 L150,88 L188,88 L202,106 L240,106 L240,180 L0,180 Z"
          fill="#7c3318" opacity="0.45"/>

    <!-- Sweeping wind-carved sand dunes -->
    <path d="M-8,122 C48,96 108,130 166,104 C198,92 222,98 248,110 L248,184 L-8,184 Z"
          fill="url(#${dune1Id})" opacity="0.64"/>
    <path d="M-8,148 C56,128 124,160 188,134 C214,124 230,128 248,136 L248,184 L-8,184 Z"
          fill="url(#${dune2Id})" opacity="0.74"/>

    <!-- Fine wind-swept sand ripple lines -->
    <g stroke="#fde68a" fill="none" stroke-linecap="round" opacity="0.32">
      <path d="M16,118 Q68,106 116,122" stroke-width="1.15"/>
      <path d="M132,130 Q182,114 228,126" stroke-width="1.05"/>
      <path d="M108,68 Q156,56 212,68" stroke-width="0.95" opacity="0.65"/>
    </g>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="${sunId}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.88"/>
          <stop offset="45%" stop-color="#f59e0b" stop-opacity="0.36"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${dune1Id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ea9a50"/>
          <stop offset="100%" stop-color="#8c3f1d"/>
        </linearGradient>
        <linearGradient id="${dune2Id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#c97236"/>
          <stop offset="100%" stop-color="#5c2410"/>
        </linearGradient>
      </defs>
      ${sunEl}
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderGeodeSvg(uid: string, flipX: boolean, xShift: number): string {
  const glowId = `gd-glow-${uid}`;
  const amethId = `gd-am-${uid}`;
  const tealId = `gd-tl-${uid}`;
  const content = `
    <!-- Geode crystalline ambient glow -->
    <circle cx="196" cy="94" r="76" fill="url(#${glowId})" opacity="0.68"/>

    <!-- Sandstone cavern arch framing -->
    <path d="M0,180 L0,126 Q42,144 96,152 L240,180 Z" fill="#6b341b" opacity="0.45"/>

    <!-- Jutting faceted amethyst & turquoise crystal cluster (right side, rising into hero band) -->
    <g opacity="0.88">
      <polygon points="184,180 202,48 222,60 216,180" fill="url(#${amethId})"/>
      <polygon points="202,48 212,62 204,180 184,180" fill="#f3e8ff" opacity="0.3"/>
      <polygon points="212,180 228,78 244,88 240,180" fill="url(#${amethId})" opacity="0.86"/>
      <polygon points="162,180 176,84 192,94 188,180" fill="url(#${tealId})" opacity="0.88"/>
      <polygon points="176,84 184,95 178,180 162,180" fill="#ccfbf1" opacity="0.34"/>
    </g>

    <!-- Upper-left crystal shard accent -->
    <g opacity="0.68">
      <polygon points="0,0 34,0 18,46 0,34" fill="url(#${amethId})"/>
      <polygon points="24,0 50,0 36,26 22,18" fill="url(#${tealId})"/>
    </g>

    <!-- Specular crystal sparkle glints -->
    <g fill="#f5d0fe" opacity="0.9">
      <path d="M202,40 L203.6,46 L209.6,47.6 L203.6,49.2 L202,55.2 L200.4,49.2 L194.4,47.6 L200.4,46 Z"/>
      <path d="M176,77 L177.2,81.5 L181.7,82.7 L177.2,83.9 L176,88.4 L174.8,83.9 L170.3,82.7 L174.8,81.5 Z" fill="#5eead4"/>
      <circle cx="146" cy="48" r="1.5" opacity="0.72"/>
      <circle cx="226" cy="54" r="1.3" fill="#99f6e4" opacity="0.8"/>
    </g>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="${glowId}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#c084fc" stop-opacity="0.75"/>
          <stop offset="55%" stop-color="#7e22ce" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#2e1065" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${amethId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#d8b4fe"/>
          <stop offset="48%" stop-color="#a855f7"/>
          <stop offset="100%" stop-color="#4c1d95"/>
        </linearGradient>
        <linearGradient id="${tealId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#99f6e4"/>
          <stop offset="55%" stop-color="#14b8a6"/>
          <stop offset="100%" stop-color="#115e59"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderSkywaySvg(uid: string, flipX: boolean, xShift: number): string {
  const rayId = `sk-ray-${uid}`;
  const cloudId = `sk-cld-${uid}`;
  const content = `
    <!-- Sunlit high-altitude sky beams -->
    <polygon points="150,-10 240,-10 240,120 96,180" fill="url(#${rayId})" opacity="0.24"/>
    <circle cx="204" cy="28" r="24" fill="#fef08a" opacity="0.24"/>

    <!-- Sleek aerial wind-streamlines / viaduct arcs -->
    <g fill="none" stroke-linecap="round">
      <path d="M-10,74 Q72,44 152,62 T252,38" stroke="#bae6fd" stroke-width="1.35" opacity="0.38"/>
      <path d="M-10,92 Q84,64 166,80 T252,58" stroke="#fde68a" stroke-width="1" opacity="0.3"/>
      <path d="M36,42 Q112,22 184,36" stroke="#ffffff" stroke-width="0.9" opacity="0.25"/>
    </g>

    <!-- Drifting high-altitude cloud banks -->
    <path d="M-10,152 Q16,130 44,142 Q66,120 102,134 Q130,124 158,140 Q188,122 220,138 Q236,132 250,144 L250,186 L-10,186 Z"
          fill="url(#${cloudId})" opacity="0.52"/>
    <path d="M-10,168 Q28,148 68,160 Q112,140 156,158 Q196,144 250,160 L250,186 L-10,186 Z"
          fill="#ffffff" opacity="0.26"/>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${rayId}" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fef3c7" stop-opacity="0.95"/>
          <stop offset="60%" stop-color="#93c5fd" stop-opacity="0.3"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${cloudId}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fff7e6" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#93c5fd" stop-opacity="0.2"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderBadlandsSvg(uid: string, flipX: boolean, xShift: number): string {
  const acidId = `bd-acid-${uid}`;
  const mistId = `bd-mist-${uid}`;
  const content = `
    <!-- Caustic acid-lime vapor glow -->
    <ellipse cx="164" cy="96" rx="98" ry="52" fill="url(#${mistId})" opacity="0.58"/>

    <!-- Jagged weathered shale spires & cliffs -->
    <path d="M0,180 L0,108 L26,86 L48,110 L78,72 L106,112 L144,92 L176,62 L208,100 L228,78 L240,96 L240,180 Z"
          fill="#202c15" opacity="0.64"/>

    <!-- Glowing sulfur/acid fissures visible in mid/upper band -->
    <g class="art-acid-pulse" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18,128 L66,104 L102,116 L146,84 L188,96 L236,68"
            stroke="#84cc16" stroke-width="6.5" opacity="0.34"/>
      <path d="M18,128 L66,104 L102,116 L146,84 L188,96 L236,68"
            stroke="url(#${acidId})" stroke-width="2.1" opacity="0.94"/>
      <path d="M146,84 L162,54 L188,38"
            stroke="#d9f99d" stroke-width="1.35" opacity="0.78"/>
    </g>

    <!-- Rising acid vent bubbles / spores -->
    <g fill="#bef264">
      <circle cx="94" cy="64" r="2.2" opacity="0.74"/>
      <circle cx="156" cy="48" r="2" opacity="0.82"/>
      <circle cx="198" cy="34" r="1.6" opacity="0.68"/>
      <circle cx="122" cy="36" r="1.3" opacity="0.58"/>
      <circle cx="218" cy="62" r="2.1" opacity="0.72"/>
    </g>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="${mistId}" cx="50%" cy="70%" r="55%">
          <stop offset="0%" stop-color="#a3e635" stop-opacity="0.72"/>
          <stop offset="60%" stop-color="#4d7c0f" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#182214" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${acidId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#84cc16"/>
          <stop offset="50%" stop-color="#d9f99d"/>
          <stop offset="100%" stop-color="#2dd4bf"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}

function renderStarlightSvg(uid: string, flipX: boolean, xShift: number): string {
  const nebId = `st-neb-${uid}`;
  const railId = `st-rail-${uid}`;
  const content = `
    <!-- Cosmic nebula wash -->
    <ellipse cx="182" cy="48" rx="84" ry="52" fill="url(#${nebId})" opacity="0.55"/>

    <!-- Ringed alien planet silhouette in upper-right -->
    <g transform="translate(194, 42)" opacity="0.56">
      <circle cx="0" cy="0" r="17" fill="#312e81" stroke="#818cf8" stroke-width="1"/>
      <ellipse cx="0" cy="1" rx="30" ry="7" transform="rotate(-18)" fill="none" stroke="#a5b4fc" stroke-width="1.3" opacity="0.8"/>
    </g>

    <!-- Glowing ion-conduit parallel energy rails -->
    <g fill="none" stroke-linecap="round">
      <path d="M-8,166 C66,144 128,128 248,96" stroke="#38bdf8" stroke-width="4.2" opacity="0.22"/>
      <path d="M-8,166 C66,144 128,128 248,96" stroke="url(#${railId})" stroke-width="1.5" opacity="0.88"/>
      <path d="M18,184 C92,158 150,142 248,116" stroke="#818cf8" stroke-width="3.2" opacity="0.22"/>
      <path d="M18,184 C92,158 150,142 248,116" stroke="url(#${railId})" stroke-width="1.2" opacity="0.72"/>
    </g>

    <!-- Twinkling starfield -->
    <g class="art-star-twinkle" fill="#e0e7ff">
      <circle cx="28" cy="34" r="1.4" opacity="0.9"/>
      <circle cx="62" cy="22" r="1" opacity="0.65"/>
      <circle cx="104" cy="46" r="1.6" fill="#7dd3fc" opacity="0.85"/>
      <circle cx="144" cy="24" r="1.1" opacity="0.75"/>
      <circle cx="48" cy="76" r="1.2" fill="#a5b4fc" opacity="0.7"/>
      <circle cx="132" cy="86" r="1" opacity="0.6"/>
      <circle cx="218" cy="88" r="1.3" fill="#bae6fd" opacity="0.8"/>
      <path d="M90,26 L91,29.5 L94.5,30.5 L91,31.5 L90,35 L89,31.5 L85.5,30.5 L89,29.5 Z" fill="#ffffff" opacity="0.85"/>
    </g>
  `;

  return `
    <svg class="map-tile-art-svg" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="${nebId}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.75"/>
          <stop offset="50%" stop-color="#38bdf8" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#090d24" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${railId}" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="55%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#e0e7ff"/>
        </linearGradient>
      </defs>
      ${wrapTransform(content, flipX, xShift)}
    </svg>
  `;
}
