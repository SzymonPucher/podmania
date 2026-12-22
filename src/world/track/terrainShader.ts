import * as THREE from 'three';
import type { MapBiome } from '../../types';
import {
  BIOME_PALETTES,
  getBiomeWallTextures,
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
  roadValueMult: number;
  roadSaturation: number;
  roadRoughLift: number;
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
    wallNormalScale: 0.42,
    roadValueMult: 0.72,
    roadSaturation: 1.24,
    roadRoughLift: 0.06,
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
    wallNormalScale: 0.48,
    roadValueMult: 0.90,
    roadSaturation: 1.15,
    roadRoughLift: 0.02,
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
    wallNormalScale: 0.38,
    roadValueMult: 0.76,
    roadSaturation: 1.26,
    roadRoughLift: 0.08,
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
    wallNormalScale: 0.40,
    roadValueMult: 0.76,
    roadSaturation: 1.18,
    roadRoughLift: 0.06,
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
    wallNormalScale: 0.44,
    roadValueMult: 0.75,
    roadSaturation: 1.22,
    roadRoughLift: 0.05,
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
    wallNormalScale: 0.44,
    roadValueMult: 0.80,
    roadSaturation: 1.18,
    roadRoughLift: 0.04,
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
    wallNormalScale: 0.42,
    roadValueMult: 0.88,
    roadSaturation: 1.16,
    roadRoughLift: 0.03,
  },
};

export interface TerrainShaderOptions {
  /** Override wall PBR textures; defaults to preloaded Blender wall PBR for `biome` if available. */
  wallTextures?: SurfaceTextures | null;
  /** Disable dual wall PBR blending (e.g. for cliff buttress meshes that already bind wall PBR directly). */
  disableWallPbr?: boolean;
  /**
   * True for the main spline terrain ribbon where `uv.y` is track distance and `worldPos.y`
   * gives gravity-aligned elevation, enabling crisp level wall strata + subtle road centerline sheen.
   */
  isTrackRibbon?: boolean;
}

/**
 * Enhances a Three.js MeshStandardMaterial with:
 * - Vertex-evaluated macro world-space anti-tiling breakup
 * - Slope-gated Dual PBR blending: clean high-speed Road PBR on flat floors vs. dedicated
 *   Blender-sculpted 3D Wall PBR (albedo, roughness, tangent-space normal) on steep canyon walls
 *   (zero extra texture samples on flat road pixels!)
 * - Subtle hover-scoured centerline racing groove specular polish on the driving surface
 * - World-space geological strata, upward-ledge deposition, and fast cubic Fresnel rim sheen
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

  const cacheKey = useWallPbr
    ? isTrackRibbon
      ? 'podmania-terrain-dual-ribbon-v4'
      : 'podmania-terrain-dual-uv-v4'
    : 'podmania-terrain-strata-v4';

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
        useWallPbr ? prof.strataStrength * 0.26 : prof.strataStrength * 0.55,
        prof.slopeTopStrength,
        useWallPbr ? prof.normalPerturb * 0.28 : prof.normalPerturb * 0.55
      ),
    };
    shader.uniforms.uRoughDelta = {
      value: new THREE.Vector3(prof.wallRoughDelta, prof.creviceRoughDelta, prof.ledgeLift),
    };
    shader.uniforms.uRoadTune = {
      value: new THREE.Vector3(prof.roadValueMult, prof.roadSaturation, prof.roadRoughLift),
    };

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
        ? 'vTerrainWallUv = vec2( uv.y * 0.55, tWp.y * 0.038 );\n'
        : 'vTerrainWallUv = uv * 0.62;\n'
      : '';

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vTerrainWorldPos;
varying vec4 vTerrainMeta;
varying vec3 vTerrainViewUp;
${wallUvVertDecl}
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
${wallUvVertAssign}`
      );

    const wallFragUniforms = useWallPbr
      ? `uniform sampler2D uWallMap;
uniform sampler2D uWallRoughMap;
uniform sampler2D uWallNormalMap;
uniform vec2 uWallNormalScale;
varying vec2 vTerrainWallUv;
`
      : '';

    const mapFragmentReplacement = useWallPbr
      ? `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  if ( vTerrainMeta.y > 0.01 ) {
    vec3 tWallAlb = texture2D( uWallMap, vTerrainWallUv ).rgb;
    // Soften wall texture contrast by keeping a generous share of the smooth base rock tone
    sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, mix( vec3( 0.80 ), tWallAlb, 0.52 ), vTerrainMeta.y * 0.72 );
  }
  diffuseColor *= sampledDiffuseColor;
#endif`
      : '#include <map_fragment>';

    const roadGroovePolish = isTrackRibbon
      ? `#ifdef USE_MAP
if ( tWallMask < 0.35 ) {
  float tGrooveU = abs( vMapUv.x );
  float tOuterDust = smoothstep( 0.52, 0.95, tGrooveU );
  roughnessFactor += ( uRoadTune.z + 0.055 * tOuterDust ) * ( 1.0 - tWallMask );
}
#endif`
      : '';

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
${roadGroovePolish}
roughnessFactor = clamp(
  roughnessFactor + tWallMask * uRoughDelta.x + tCrevice * tWallMask * tDetailFade * uRoughDelta.y + ( 0.5 - tMacro ) * 0.06,
  0.14,
  0.98
);`
      : `#include <roughnessmap_fragment>
${roadGroovePolish}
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
}`
      : `#include <normal_fragment_maps>
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  float tNudge = tStrataSlope * tWallMask * tDetailFade * uStrataParams.w;
  normal = normalize( normal + vTerrainViewUp * tNudge );
}`;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uStrataTint;
uniform vec3 uSlopeTopTint;
uniform vec4 uRimSheen;
uniform vec4 uStrataParams;
uniform vec3 uRoughDelta;
uniform vec3 uRoadTune;
varying vec3 vTerrainWorldPos;
varying vec4 vTerrainMeta;
varying vec3 vTerrainViewUp;
${wallFragUniforms}`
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

// Cheap vertex-interpolated macro world-space breakup eliminates UV tiling across floors & cliffs
diffuseColor.rgb *= mix( 0.88, 1.12, tMacro );

// Ground washed-out driving roads with richer saturation, deeper value, and subtle longitudinal tire/hover tracks
${isTrackRibbon ? `if ( tWallMask < 0.99 ) {
  float tRoadMask = 1.0 - tWallMask;
  float tLuma = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 tRichRoad = mix( vec3( tLuma ), diffuseColor.rgb, uRoadTune.y ) * uRoadTune.x;
  #ifdef USE_MAP
    float tU = abs( vMapUv.x );
    float tCenterLine = 1.0 - smoothstep( 0.0, 0.22, tU );
    float tTrackPair = exp( -pow( ( tU - 0.32 ) / 0.11, 2.0 ) );
    float tShoulder = smoothstep( 0.56, 0.96, tU );
    float tWear = 1.0 - tCenterLine * 0.06 - tTrackPair * 0.10 + tShoulder * 0.05;
    tRichRoad *= tWear;
  #endif
  diffuseColor.rgb = mix( diffuseColor.rgb, max( tRichRoad, vec3( 0.0 ) ), tRoadMask );
}` : ''}

// Restrained macro geological strata layered over softened wall PBR (prevents busy/noisy wall striping)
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

  diffuseColor.rgb *= mix( 1.0, ${useWallPbr ? '0.94' : '0.88'}, tWallMask );
  diffuseColor.rgb = mix( diffuseColor.rgb, uStrataTint * 0.68, tCrevice * tStrataAmt * 0.36 );
  diffuseColor.rgb *= ( 1.0 - tCrevice * tStrataAmt * 0.14 ) * ( 1.0 - tFluteCrack * tWallMask * tDetailFade * 0.07 ) * ( 1.0 + tLedge * tStrataAmt * uRoughDelta.z );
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
