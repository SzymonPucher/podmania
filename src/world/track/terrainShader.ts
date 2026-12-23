import * as THREE from 'three';
import type { MapBiome } from '../../types';
import {
  BIOME_PALETTES,
  getBiomeWallTextures,
  getTerrainDetailTexture,
  type SurfaceTextures,
} from '../BiomeTextures';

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
  wallNormalScale: number;
  /** Strength of the shared close-range detail tile (0 = off). */
  detail: number;
}

const BIOME_SHADER_PROFILES: Record<MapBiome, TerrainShaderProfile> = {
  desert: {
    strataFreq: 0.42,
    strataStrength: 0.48,
    ledgeLift: 0.08,
    slopeTopTint: 0xd9a066,
    slopeTopStrength: 0.08,
    rimSheenColor: 0xffd7a8,
    rimSheenStrength: 0.0,
    wallRoughDelta: 0.08,
    creviceRoughDelta: 0.14,
    normalPerturb: 0.24,
    wallNormalScale: 0.85,
    detail: 0.9,
  },
  volcanic: {
    strataFreq: 0.38,
    strataStrength: 0.50,
    ledgeLift: 0.06,
    slopeTopTint: 0x3b1a14,
    slopeTopStrength: 0.12,
    rimSheenColor: 0xff6229,
    rimSheenStrength: 0.05,
    wallRoughDelta: 0.02,
    creviceRoughDelta: 0.16,
    normalPerturb: 0.26,
    wallNormalScale: 0.95,
    detail: 1.0,
  },
  glacier: {
    strataFreq: 0.36,
    strataStrength: 0.42,
    ledgeLift: 0.07,
    slopeTopTint: 0xd2eefc,
    slopeTopStrength: 0.10,
    rimSheenColor: 0x7dd3fc,
    rimSheenStrength: 0.06,
    wallRoughDelta: -0.04,
    creviceRoughDelta: 0.16,
    normalPerturb: 0.20,
    wallNormalScale: 0.8,
    detail: 0.55,
  },
  skyway: {
    strataFreq: 0.48,
    strataStrength: 0.36,
    ledgeLift: 0.06,
    slopeTopTint: 0xc2b299,
    slopeTopStrength: 0.06,
    rimSheenColor: 0xbae6fd,
    rimSheenStrength: 0.0,
    wallRoughDelta: 0.02,
    creviceRoughDelta: 0.14,
    normalPerturb: 0.18,
    wallNormalScale: 0.8,
    detail: 0.45,
  },
  desert_geode: {
    strataFreq: 0.44,
    strataStrength: 0.46,
    ledgeLift: 0.08,
    slopeTopTint: 0xc9965c,
    slopeTopStrength: 0.08,
    rimSheenColor: 0xd8b4fe,
    rimSheenStrength: 0.04,
    wallRoughDelta: 0.05,
    creviceRoughDelta: 0.15,
    normalPerturb: 0.24,
    wallNormalScale: 0.85,
    detail: 0.9,
  },
  badlands: {
    strataFreq: 0.40,
    strataStrength: 0.46,
    ledgeLift: 0.07,
    slopeTopTint: 0x808c55,
    slopeTopStrength: 0.08,
    rimSheenColor: 0xbef264,
    rimSheenStrength: 0.0,
    wallRoughDelta: 0.06,
    creviceRoughDelta: 0.15,
    normalPerturb: 0.24,
    wallNormalScale: 0.8,
    detail: 0.95,
  },
  starlight: {
    strataFreq: 0.36,
    strataStrength: 0.44,
    ledgeLift: 0.07,
    slopeTopTint: 0x4c5882,
    slopeTopStrength: 0.10,
    rimSheenColor: 0xa5b4fc,
    rimSheenStrength: 0.06,
    wallRoughDelta: 0.0,
    creviceRoughDelta: 0.15,
    normalPerturb: 0.22,
    wallNormalScale: 0.8,
    detail: 0.8,
  },
};

export interface TerrainShaderOptions {
  /** Override wall PBR textures; defaults to preloaded Blender wall PBR for `biome` if available. */
  wallTextures?: SurfaceTextures | null;
  /** Disable dual wall PBR blending (e.g. for cliff buttress meshes that already bind wall PBR directly). */
  disableWallPbr?: boolean;
  /**
   * True for the main spline terrain ribbon where `uv.y` is track distance and `worldPos.y`
   * gives gravity-aligned elevation. Walls then reuse the ribbon's metric arc-length UVs.
   */
  isTrackRibbon?: boolean;
  /** Ties an instanced structure (cliff rib, landmark, gate...) to the terrain it stands on. */
  blend?: TerrainBlendOptions;
}

export interface TerrainBlendOptions {
  /** Terrain colours at the foot, middle and top of the structure. */
  low: THREE.ColorRepresentation;
  mid: THREE.ColorRepresentation;
  top: THREE.ColorRepresentation;
  /** Local heights of the foot and the top. */
  y0: number;
  y1: number;
  /** How much of the terrain colour replaces the structure's own colour at the foot / at the top. */
  foot: number;
  crown: number;
  /** Multiply the terrain colour over near-white instance colours instead of replacing them. */
  multiply?: boolean;
  /** 0..1: shade the structure like the wall behind it (instances whose local +Z points into the canyon). */
  bend?: number;
}

/**
 * Enhances a Three.js MeshStandardMaterial with:
 * - Slope-gated road / wall texture sets at the same metric scale (64 px per metre)
 * - A shared close-range detail tile, so road and walls stay crisp right in front of the camera
 * - Very light world-space tone variation and strata (the vertex colours carry the biome's look)
 * - Optional blending of instanced structures into the terrain around them (see TerrainBlendOptions)
 */
export function enhanceTerrainMaterial(
  mat: THREE.MeshStandardMaterial,
  biome: MapBiome,
  opts?: TerrainShaderOptions
): THREE.MeshStandardMaterial {
  const pal = BIOME_PALETTES[biome] ?? BIOME_PALETTES.desert;
  const prof = BIOME_SHADER_PROFILES[biome] ?? BIOME_SHADER_PROFILES.desert;
  const wallTex =
    opts?.disableWallPbr
      ? null
      : (opts?.wallTextures ?? getBiomeWallTextures(biome));
  const useWallPbr = Boolean(wallTex && mat.map);
  const isTrackRibbon = Boolean(opts?.isTrackRibbon);

  const strataTint = new THREE.Color(pal.wallStrataTint);
  const slopeTopTint = new THREE.Color(prof.slopeTopTint);
  const rimSheenCol = new THREE.Color(prof.rimSheenColor);

  const detailTex = mat.map ? getTerrainDetailTexture() : null;
  const useDetail = Boolean(detailTex && prof.detail > 0);
  const blend = opts?.blend;
  const bend = blend?.bend ?? 0;

  const cacheKey = `podmania-terrain-v5-${useWallPbr ? (isTrackRibbon ? 'ribbon' : 'dual') : 'single'}${
    useDetail ? '-d' : ''
  }${blend ? (blend.multiply ? '-bm' : '-br') : ''}${bend > 0 ? '-n' : ''}`;

  mat.customProgramCacheKey = () => cacheKey;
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
        prof.strataStrength * 0.05,
        prof.slopeTopStrength * 0.5,
        prof.normalPerturb * 0.2
      ),
    };
    shader.uniforms.uRoughDelta = {
      value: new THREE.Vector3(prof.wallRoughDelta, prof.creviceRoughDelta, prof.ledgeLift),
    };
    if (useDetail) {
      shader.uniforms.uDetailMap = { value: detailTex };
      shader.uniforms.uDetailAmt = { value: prof.detail };
    }
    if (blend) {
      shader.uniforms.uBlendLow = { value: new THREE.Color(blend.low) };
      shader.uniforms.uBlendMid = { value: new THREE.Color(blend.mid) };
      shader.uniforms.uBlendTop = { value: new THREE.Color(blend.top) };
      shader.uniforms.uBlendY = {
        value: new THREE.Vector4(blend.y0, blend.y1, blend.foot, blend.crown),
      };
      shader.uniforms.uBlendBend = { value: bend };
    }

    if (useWallPbr && wallTex) {
      shader.uniforms.uWallMap = { value: wallTex.map };
      shader.uniforms.uWallRoughMap = { value: wallTex.roughnessMap };
      shader.uniforms.uWallNormalMap = { value: wallTex.normalMap };
      shader.uniforms.uWallNormalScale = {
        value: new THREE.Vector2(prof.wallNormalScale, prof.wallNormalScale),
      };
    }

    const wallUvVertDecl = useWallPbr ? 'varying vec2 vTerrainWallUv;\n' : '';
    const wallUvVertAssign = useWallPbr
      ? isTrackRibbon
        ? 'vTerrainWallUv = vec2( uv.y, abs( uv.x ) );\n'
        : 'vTerrainWallUv = uv;\n'
      : '';

    const blendVertDecl = blend
      ? `uniform vec3 uBlendLow;
uniform vec3 uBlendMid;
uniform vec3 uBlendTop;
uniform vec4 uBlendY;
varying vec4 vTerrainBlend;
${bend > 0 ? 'varying vec3 vTerrainBendN;\n' : ''}`
      : '';
    const blendVertAssign = blend
      ? `float tBh = clamp( ( position.y - uBlendY.x ) / ( uBlendY.y - uBlendY.x ), 0.0, 1.0 );
vTerrainBlend = vec4(
  mix( mix( uBlendLow, uBlendMid, min( 1.0, tBh * 2.0 ) ), uBlendTop, max( 0.0, tBh * 2.0 - 1.0 ) ),
  mix( uBlendY.z, uBlendY.w, smoothstep( 0.0, 1.0, tBh ) )
);
${
  bend > 0
    ? `vec3 tInward = vec3( 0.0, 0.0, 1.0 );
#ifdef USE_INSTANCING
  tInward = normalize( instanceMatrix[ 2 ].xyz );
#endif
vTerrainBendN = normalize( mat3( viewMatrix ) * normalize( tInward * 0.74 + vec3( 0.0, 0.67, 0.0 ) ) );\n`
    : ''
}`
      : '';

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTerrainWorldPos;
varying vec4 vTerrainMeta;
varying vec3 vTerrainViewUp;
${wallUvVertDecl}${blendVertDecl}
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
// Roads & banked curves stay <= ~30 deg (0% wall, 0 extra texture lookups),
// while steep canyon walls blend smoothly into softened Wall PBR without harsh banding.
float tWallM = smoothstep( 0.16, 0.56, 1.0 - tUpN );
float tMacA = tVNoise2( tWp.xz * 0.021 );
float tMacB = tVNoise2( tWp.xz * 0.068 + vec2( 17.3, -11.7 ) );
float tMac = tMacA * 0.66 + tMacB * 0.34;
float tFade = 1.0 - smoothstep( 130.0, 420.0, length( mvPosition.xyz ) );
vTerrainWorldPos = tWp.xyz;
vTerrainMeta = vec4( tMac, tWallM, tUpN, tFade );
vTerrainViewUp = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
${wallUvVertAssign}${blendVertAssign}`
      );

    const wallFragUniforms = useWallPbr
      ? `uniform sampler2D uWallMap;
uniform sampler2D uWallRoughMap;
uniform sampler2D uWallNormalMap;
uniform vec2 uWallNormalScale;
varying vec2 vTerrainWallUv;
`
      : '';

    const detailFragUniforms = useDetail
      ? 'uniform sampler2D uDetailMap;\nuniform float uDetailAmt;\n'
      : '';
    const blendFragDecl = blend
      ? `varying vec4 vTerrainBlend;\n${bend > 0 ? 'varying vec3 vTerrainBendN;\nuniform float uBlendBend;\n' : ''}`
      : '';

    const mapFragmentReplacement = `vec3 tDetail = vec3( 0.0 );
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
${
  useWallPbr
    ? `  if ( vTerrainMeta.y > 0.01 ) {
    sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, texture2D( uWallMap, vTerrainWallUv ).rgb, vTerrainMeta.y );
  }\n`
    : ''
}${
      useDetail
        ? `  // Close-range grain: ~200 px per metre, gone (and not sampled) beyond 64 m
  float tNear = 1.0 - smoothstep( 20.0, 64.0, vViewPosition.z );
  if ( tNear > 0.004 ) {
    tDetail = ( texture2D( uDetailMap, vMapUv * 6.1 ).rgb - 0.5 ) * ( tNear * uDetailAmt );
    sampledDiffuseColor.rgb *= 1.0 + tDetail.b * 0.8;
  }\n`
        : ''
    }  diffuseColor *= sampledDiffuseColor;
#endif`;

    const blendFragment = blend
      ? blend.multiply
        ? 'diffuseColor.rgb *= mix( vec3( 1.0 ), vTerrainBlend.rgb, vTerrainBlend.a );'
        : `#ifdef USE_MAP
  diffuseColor.rgb = mix( diffuseColor.rgb, sampledDiffuseColor.rgb * vTerrainBlend.rgb, vTerrainBlend.a );
#endif`
      : '';

    const detailNormal = useDetail
      ? `#ifdef USE_NORMALMAP_TANGENTSPACE
  normal = normalize( normal + ( tbn[ 0 ] * tDetail.x + tbn[ 1 ] * tDetail.y ) * 1.35 );
#endif`
      : '';
    const bendNormal =
      bend > 0 ? 'normal = normalize( mix( normal, vTerrainBendN, uBlendBend ) );' : '';

    const roughnessReplacement = useWallPbr
      ? `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  float tBaseRoughTex = texture2D( roughnessMap, vRoughnessMapUv ).g;
  if ( tWallMask > 0.01 ) {
    float tWallRoughTex = texture2D( uWallRoughMap, vTerrainWallUv ).g;
    tBaseRoughTex = mix( tBaseRoughTex, tWallRoughTex, tWallMask );
  }
  roughnessFactor *= tBaseRoughTex;
#endif
roughnessFactor = clamp(
  roughnessFactor + tWallMask * uRoughDelta.x + tCrevice * tWallMask * tDetailFade * uRoughDelta.y + ( 0.5 - tMacro ) * 0.06,
  0.14,
  0.98
);`
      : `#include <roughnessmap_fragment>
roughnessFactor = clamp(
  roughnessFactor + tWallMask * uRoughDelta.x + tCrevice * tWallMask * tDetailFade * uRoughDelta.y + ( 0.5 - tMacro ) * 0.06,
  0.14,
  0.98
);`;

    const normalReplacement = useWallPbr
      ? `vec3 tWPosDx = dFdx( -vViewPosition );
vec3 tWPosDy = dFdy( -vViewPosition );
vec2 tWUvDx = dFdx( vTerrainWallUv );
vec2 tWUvDy = dFdy( vTerrainWallUv );
#include <normal_fragment_maps>
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  vec3 tWq1p = cross( tWPosDy, nonPerturbedNormal );
  vec3 tWq0p = cross( nonPerturbedNormal, tWPosDx );
  vec3 tWT = tWq1p * tWUvDx.x + tWq0p * tWUvDy.x;
  vec3 tWB = tWq1p * tWUvDx.y + tWq0p * tWUvDy.y;
  float tWDet = max( dot( tWT, tWT ), dot( tWB, tWB ) );
  if ( tWDet > 1e-10 ) {
    float tWScale = inversesqrt( tWDet );
    mat3 tWTbn = mat3( tWT * tWScale, tWB * tWScale, nonPerturbedNormal );
    #if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
      tWTbn[0] *= faceDirection;
      tWTbn[1] *= faceDirection;
    #endif
    vec3 tWMapN = texture2D( uWallNormalMap, vTerrainWallUv ).xyz * 2.0 - 1.0;
    tWMapN.xy *= uWallNormalScale;
    vec3 tWallNormal = normalize( tWTbn * tWMapN );
    normal = normalize( mix( normal, tWallNormal, tWallMask * tDetailFade ) );
  }
  float tNudge = tStrataSlope * tWallMask * tDetailFade * uStrataParams.w;
  normal = normalize( normal + vTerrainViewUp * tNudge );
}
${detailNormal}
${bendNormal}`
      : `#include <normal_fragment_maps>
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  float tNudge = tStrataSlope * tWallMask * tDetailFade * uStrataParams.w;
  normal = normalize( normal + vTerrainViewUp * tNudge );
}
${detailNormal}
${bendNormal}`;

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
${wallFragUniforms}${detailFragUniforms}${blendFragDecl}`
      )
      .replace('#include <map_fragment>', mapFragmentReplacement)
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

${blendFragment}

// Barely visible world-space tone variation hides texture tiling over long straights
diffuseColor.rgb *= mix( 0.95, 1.05, tMacro );

// Faint geological strata over the wall texture; the vertex colours already carry the banding
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  float tWarp = ( tMacro - 0.5 ) * 4.5 + sin( vTerrainWorldPos.x * 0.037 + vTerrainWorldPos.z * 0.041 ) * 1.15;
  float tStrataY = vTerrainWorldPos.y * uStrataParams.x + tWarp;
  float tW1 = sin( tStrataY * 1.65 );
  float tW2 = sin( tStrataY * 3.45 + tMacro * 3.8 );
  float tStrataWave = tW1 * 0.65 + tW2 * 0.35;

  float tFlute = sin( ( vTerrainWorldPos.x + vTerrainWorldPos.z ) * 0.12 + tMacro * 4.8 ) * 0.5 + 0.5;
  float tFluteCrack = 1.0 - smoothstep( 0.0, 0.20, tFlute );

  float tPresence = smoothstep( 0.15, 0.7, tMacro );
  tCrevice = ( 1.0 - smoothstep( -0.88, -0.32, tStrataWave ) ) * ( 0.45 + 0.55 * tPresence );
  tLedge = smoothstep( 0.45, 0.90, tStrataWave ) * tPresence;
  tStrataSlope = ( cos( tStrataY * 1.65 ) * 0.65 + cos( tStrataY * 3.45 + tMacro * 3.8 ) * 0.35 ) * ( 0.45 + 0.55 * tPresence );
  float tStrataAmt = tWallMask * tDetailFade * uStrataParams.y;

  diffuseColor.rgb = mix( diffuseColor.rgb, uStrataTint * 0.68, tCrevice * tStrataAmt * 0.36 );
  diffuseColor.rgb *= ( 1.0 - tCrevice * tStrataAmt * 0.14 ) * ( 1.0 - tFluteCrack * tWallMask * tDetailFade * 0.03 ) * ( 1.0 + tLedge * tStrataAmt * uRoughDelta.z );
}

// Upward-facing rim/ledge deposition ONLY on angled ledges/rims (never washing out flat roads)
if ( tUpN > 0.55 && tUpN < 0.93 && tDetailFade > 0.01 ) {
  float tRimCap = smoothstep( 0.55, 0.82, tUpN ) * ( 1.0 - smoothstep( 0.86, 0.93, tUpN ) ) * smoothstep( 0.36, 0.78, tMacro ) * tDetailFade;
  diffuseColor.rgb = mix( diffuseColor.rgb, uSlopeTopTint, tRimCap * uStrataParams.z );
}
`
      )
      .replace('#include <roughnessmap_fragment>', roughnessReplacement)
      .replace('#include <normal_fragment_maps>', normalReplacement)
      .replace(
        '#include <dithering_fragment>',
        `if ( uRimSheen.a > 0.001 && tDetailFade > 0.01 ) {
  float tInvNdv = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
  float tFresnel = tInvNdv * tInvNdv * tInvNdv;
  float tRimMask = smoothstep( 0.25, 0.85, tWallMask + ( 1.0 - tUpN ) * 0.5 ) * tDetailFade;
  gl_FragColor.rgb += uRimSheen.rgb * ( tFresnel * tRimMask * uRimSheen.a );
}
#include <dithering_fragment>`
      );
  };

  return mat;
}
