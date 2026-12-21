import * as THREE from 'three';
import type { MapBiome } from '../../types';
import { BIOME_PALETTES } from '../BiomeTextures';

interface TerrainShaderProfile {
  strataFreq: number;
  strataStrength: number;
  ledgeLift: number;
  slopeTopTint: number;
  slopeTopStrength: number;
  rimSheenColor: number;
  rimSheenStrength: number;
  wallRoughDelta: number;
  creviceRoughDelta: number;
  normalPerturb: number;
}

const BIOME_SHADER_PROFILES: Record<MapBiome, TerrainShaderProfile> = {
  desert: {
    strataFreq: 0.56,
    strataStrength: 0.54,
    ledgeLift: 0.16,
    slopeTopTint: 0xdba46c,
    slopeTopStrength: 0.18,
    rimSheenColor: 0xffd7a8,
    rimSheenStrength: 0.06,
    wallRoughDelta: 0.04,
    creviceRoughDelta: 0.14,
    normalPerturb: 0.18,
  },
  volcanic: {
    strataFreq: 0.48,
    strataStrength: 0.52,
    ledgeLift: 0.12,
    slopeTopTint: 0x45221b,
    slopeTopStrength: 0.16,
    rimSheenColor: 0xff6229,
    rimSheenStrength: 0.14,
    wallRoughDelta: -0.05,
    creviceRoughDelta: 0.18,
    normalPerturb: 0.2,
  },
  glacier: {
    strataFreq: 0.42,
    strataStrength: 0.42,
    ledgeLift: 0.14,
    slopeTopTint: 0xd8f3ff,
    slopeTopStrength: 0.28,
    rimSheenColor: 0x7dd3fc,
    rimSheenStrength: 0.2,
    wallRoughDelta: -0.16,
    creviceRoughDelta: 0.2,
    normalPerturb: 0.14,
  },
  skyway: {
    strataFreq: 0.68,
    strataStrength: 0.42,
    ledgeLift: 0.14,
    slopeTopTint: 0xc2b299,
    slopeTopStrength: 0.18,
    rimSheenColor: 0xbae6fd,
    rimSheenStrength: 0.08,
    wallRoughDelta: -0.04,
    creviceRoughDelta: 0.14,
    normalPerturb: 0.14,
  },
  desert_geode: {
    strataFreq: 0.6,
    strataStrength: 0.54,
    ledgeLift: 0.16,
    slopeTopTint: 0xc9965c,
    slopeTopStrength: 0.18,
    rimSheenColor: 0xd8b4fe,
    rimSheenStrength: 0.14,
    wallRoughDelta: -0.04,
    creviceRoughDelta: 0.16,
    normalPerturb: 0.2,
  },
  badlands: {
    strataFreq: 0.54,
    strataStrength: 0.54,
    ledgeLift: 0.14,
    slopeTopTint: 0x8d9960,
    slopeTopStrength: 0.18,
    rimSheenColor: 0xbef264,
    rimSheenStrength: 0.08,
    wallRoughDelta: 0.03,
    creviceRoughDelta: 0.16,
    normalPerturb: 0.2,
  },
  starlight: {
    strataFreq: 0.46,
    strataStrength: 0.46,
    ledgeLift: 0.14,
    slopeTopTint: 0x5c6896,
    slopeTopStrength: 0.16,
    rimSheenColor: 0xa5b4fc,
    rimSheenStrength: 0.18,
    wallRoughDelta: -0.08,
    creviceRoughDelta: 0.16,
    normalPerturb: 0.16,
  },
};

/**
 * Enhances a Three.js MeshStandardMaterial with vertex-evaluated macro anti-tiling breakup,
 * wall-gated world-space organic geological strata, recessed bedding crevices, upward-ledge
 * deposition, and fast cubic Fresnel rim sheen.
 *
 * Uses a single shared shader program across all 7 biomes (0 extra texture fetches and zero
 * strata ALU cost on flat floor pixels).
 */
export function enhanceTerrainMaterial(
  mat: THREE.MeshStandardMaterial,
  biome: MapBiome
): THREE.MeshStandardMaterial {
  const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
  const prof = BIOME_SHADER_PROFILES[biome] ?? BIOME_SHADER_PROFILES.desert;

  const strataTint = new THREE.Color(pal.wallStrataTint);
  const slopeTopTint = new THREE.Color(prof.slopeTopTint);
  const rimSheenCol = new THREE.Color(prof.rimSheenColor);

  mat.customProgramCacheKey = () => 'podmania-terrain-strata-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStrataTint = { value: strataTint };
    shader.uniforms.uSlopeTopTint = { value: slopeTopTint };
    shader.uniforms.uRimSheen = {
      value: new THREE.Vector4(
        rimSheenCol.r,
        rimSheenCol.g,
        rimSheenCol.b,
        prof.rimSheenStrength
      ),
    };
    shader.uniforms.uStrataParams = {
      value: new THREE.Vector4(
        prof.strataFreq,
        prof.strataStrength,
        prof.slopeTopStrength,
        prof.normalPerturb
      ),
    };
    shader.uniforms.uRoughDelta = {
      value: new THREE.Vector3(prof.wallRoughDelta, prof.creviceRoughDelta, prof.ledgeLift),
    };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTerrainWorldPos;
varying vec4 vTerrainMeta;
varying vec3 vTerrainViewUp;

float tVHash2( vec2 p ) {
  vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
  p3 += dot( p3, p3.yzx + 33.33 );
  return fract( ( p3.x + p3.y ) * p3.z );
}

float tVNoise2( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( tVHash2( i ), tVHash2( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( tVHash2( i + vec2( 0.0, 1.0 ) ), tVHash2( i + vec2( 1.0, 1.0 ) ), f.x ),
    f.y
  );
}
`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 tWp = vec4( transformed, 1.0 );
vec3 tWn = objectNormal;
#ifdef USE_INSTANCING
  tWp = instanceMatrix * tWp;
  tWn = mat3( instanceMatrix ) * tWn;
#endif
tWp = modelMatrix * tWp;
vec3 tWorldN = normalize( mat3( modelMatrix ) * tWn );
float tUpN = clamp( tWorldN.y, 0.0, 1.0 );
float tWallM = smoothstep( 0.16, 0.62, 1.0 - tUpN );
float tMacA = tVNoise2( tWp.xz * 0.021 );
float tMacB = tVNoise2( tWp.xz * 0.068 + vec2( 17.3, -11.7 ) );
float tMac = tMacA * 0.66 + tMacB * 0.34;
float tFade = 1.0 - smoothstep( 130.0, 420.0, length( mvPosition.xyz ) );
vTerrainWorldPos = tWp.xyz;
vTerrainMeta = vec4( tMac, tWallM, tUpN, tFade );
vTerrainViewUp = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uStrataTint;
uniform vec3 uSlopeTopTint;
uniform vec4 uRimSheen;
uniform vec4 uStrataParams;
uniform vec3 uRoughDelta;
varying vec3 vTerrainWorldPos;
varying vec4 vTerrainMeta;
varying vec3 vTerrainViewUp;
`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float tMacro = vTerrainMeta.x;
float tWallMask = vTerrainMeta.y;
float tUpN = vTerrainMeta.z;
float tDetailFade = vTerrainMeta.w;
float tCrevice = 0.0;
float tLedge = 0.0;
float tStrataSlope = 0.0;

// Cheap vertex-interpolated macro world-space breakup eliminates UV tiling across floors & cliffs
diffuseColor.rgb *= mix( 0.88, 1.12, tMacro );

// Organic geological strata gated strictly to steep wall/cliff faces (zero cost on flat floor)
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  float tWarp = ( tMacro - 0.5 ) * 4.2 + sin( vTerrainWorldPos.x * 0.037 + vTerrainWorldPos.z * 0.041 ) * 1.15;
  float tStrataY = vTerrainWorldPos.y * uStrataParams.x + tWarp;
  float tW1 = sin( tStrataY * 1.85 );
  float tW2 = sin( tStrataY * 4.37 + tMacro * 4.2 );
  float tStrataWave = tW1 * 0.58 + tW2 * 0.42;
  // Macro-modulated strata presence prevents repetitive contour zebra stripes on tall cliffs
  float tPresence = smoothstep( 0.16, 0.72, tMacro );
  tCrevice = ( 1.0 - smoothstep( -0.92, -0.44, tStrataWave ) ) * ( 0.45 + 0.55 * tPresence );
  tLedge = smoothstep( 0.48, 0.90, tStrataWave ) * tPresence;
  tStrataSlope = ( cos( tStrataY * 1.85 ) * 0.58 + cos( tStrataY * 4.37 + tMacro * 4.2 ) * 0.42 ) * ( 0.45 + 0.55 * tPresence );
  float tStrataAmt = tWallMask * tDetailFade * uStrataParams.y;

  // Multiplicative crevice darkening & subtle sunlit ledge lift preserves natural dark chasm tones
  diffuseColor.rgb = mix( diffuseColor.rgb, uStrataTint * 0.74, tCrevice * tStrataAmt * 0.62 );
  diffuseColor.rgb *= ( 1.0 - tCrevice * tStrataAmt * 0.28 ) * ( 1.0 + tLedge * tStrataAmt * uRoughDelta.z );
}

// Upward-facing rim/ledge deposition (frost/snow on glacier rims, sand dust on desert ledges)
if ( tUpN > 0.55 && tDetailFade > 0.01 ) {
  float tRimCap = smoothstep( 0.55, 0.88, tUpN ) * smoothstep( 0.36, 0.78, tMacro ) * tDetailFade;
  diffuseColor.rgb = mix( diffuseColor.rgb, uSlopeTopTint, tRimCap * uStrataParams.z );
}
`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor + tWallMask * uRoughDelta.x + tCrevice * tWallMask * tDetailFade * uRoughDelta.y + ( 0.5 - tMacro ) * 0.06,
  0.08,
  1.0
);
`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  normal = normalize( normal + vTerrainViewUp * ( tStrataSlope * tWallMask * tDetailFade * uStrataParams.w ) );
}
`
      )
      .replace(
        'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',
        `vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
if ( tWallMask > 0.01 && tDetailFade > 0.01 && uRimSheen.w > 0.001 ) {
  float tF1 = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
  float tFresnel = tF1 * tF1 * tF1 * tWallMask * tDetailFade;
  outgoingLight += uRimSheen.rgb * tFresnel * uRimSheen.w * ( 0.45 + 0.55 * tLedge );
}
`
      );
  };

  return mat;
}
