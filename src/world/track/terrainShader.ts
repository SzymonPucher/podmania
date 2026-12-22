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
}

const BIOME_SHADER_PROFILES: Record<MapBiome, TerrainShaderProfile> = {
  desert: {
    strataFreq: 0.62,
    strataStrength: 0.85,
    ledgeLift: 0.12,
    slopeTopTint: 0xd9a066,
    slopeTopStrength: 0.12,
    rimSheenColor: 0xffd7a8,
    rimSheenStrength: 0.0,
    wallRoughDelta: 0.06,
    creviceRoughDelta: 0.18,
    normalPerturb: 0.42,
    wallNormalScale: 1.05,
  },
  volcanic: {
    strataFreq: 0.52,
    strataStrength: 0.88,
    ledgeLift: 0.08,
    slopeTopTint: 0x3b1a14,
    slopeTopStrength: 0.18,
    rimSheenColor: 0xff6229,
    rimSheenStrength: 0.05,
    wallRoughDelta: -0.02,
    creviceRoughDelta: 0.22,
    normalPerturb: 0.46,
    wallNormalScale: 1.18,
  },
  glacier: {
    strataFreq: 0.46,
    strataStrength: 0.8,
    ledgeLift: 0.1,
    slopeTopTint: 0xd2eefc,
    slopeTopStrength: 0.18,
    rimSheenColor: 0x7dd3fc,
    rimSheenStrength: 0.06,
    wallRoughDelta: -0.1,
    creviceRoughDelta: 0.22,
    normalPerturb: 0.38,
    wallNormalScale: 0.92,
  },
  skyway: {
    strataFreq: 0.72,
    strataStrength: 0.65,
    ledgeLift: 0.1,
    slopeTopTint: 0xc2b299,
    slopeTopStrength: 0.12,
    rimSheenColor: 0xbae6fd,
    rimSheenStrength: 0.0,
    wallRoughDelta: -0.02,
    creviceRoughDelta: 0.18,
    normalPerturb: 0.30,
    wallNormalScale: 0.98,
  },
  desert_geode: {
    strataFreq: 0.64,
    strataStrength: 0.86,
    ledgeLift: 0.12,
    slopeTopTint: 0xc9965c,
    slopeTopStrength: 0.12,
    rimSheenColor: 0xd8b4fe,
    rimSheenStrength: 0.04,
    wallRoughDelta: 0.02,
    creviceRoughDelta: 0.2,
    normalPerturb: 0.44,
    wallNormalScale: 1.08,
  },
  badlands: {
    strataFreq: 0.58,
    strataStrength: 0.86,
    ledgeLift: 0.1,
    slopeTopTint: 0x808c55,
    slopeTopStrength: 0.14,
    rimSheenColor: 0xbef264,
    rimSheenStrength: 0.0,
    wallRoughDelta: 0.04,
    creviceRoughDelta: 0.2,
    normalPerturb: 0.44,
    wallNormalScale: 1.12,
  },
  starlight: {
    strataFreq: 0.5,
    strataStrength: 0.82,
    ledgeLift: 0.1,
    slopeTopTint: 0x4c5882,
    slopeTopStrength: 0.14,
    rimSheenColor: 0xa5b4fc,
    rimSheenStrength: 0.06,
    wallRoughDelta: -0.04,
    creviceRoughDelta: 0.2,
    normalPerturb: 0.4,
    wallNormalScale: 1.05,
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
      ? 'podmania-terrain-dual-ribbon-v3'
      : 'podmania-terrain-dual-uv-v3'
    : 'podmania-terrain-strata-v3';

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
        useWallPbr ? prof.strataStrength * 0.58 : prof.strataStrength,
        prof.slopeTopStrength,
        useWallPbr ? prof.normalPerturb * 0.65 : prof.normalPerturb
      ),
    };
    shader.uniforms.uRoughDelta = {
      value: new THREE.Vector3(prof.wallRoughDelta, prof.creviceRoughDelta, prof.ledgeLift),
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
        ? 'vTerrainWallUv = vec2( uv.y * 0.92, tWp.y * 0.0625 );\n'
        : 'vTerrainWallUv = uv;\n'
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
// Roads & banked curves stay <= ~25 deg (1 - tUpN <= 0.094 -> 0% wall, 0 extra texture lookups),
// while 42-50+ deg canyon walls reach 85-100% sculpted Wall PBR cleanly!
float tWallM = smoothstep( 0.10, 0.34, 1.0 - tUpN );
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
    sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, tWallAlb, vTerrainMeta.y );
  }
  diffuseColor *= sampledDiffuseColor;
#endif`
      : '#include <map_fragment>';

    const roadGroovePolish = isTrackRibbon
      ? `#ifdef USE_MAP
if ( tWallMask < 0.35 ) {
  float tGrooveU = abs( vMapUv.x );
  float tCenterTrack = 1.0 - smoothstep( 0.10, 0.55, tGrooveU );
  float tOuterDust = smoothstep( 0.58, 0.95, tGrooveU );
  roughnessFactor += ( -0.065 * tCenterTrack + 0.045 * tOuterDust ) * ( 1.0 - tWallMask );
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

// World-space macro geological strata + vertical cliff flutes layered over sculpted wall PBR
if ( tWallMask > 0.01 && tDetailFade > 0.01 ) {
  float tWarp = ( tMacro - 0.5 ) * 4.5 + sin( vTerrainWorldPos.x * 0.037 + vTerrainWorldPos.z * 0.041 ) * 1.15;
  float tStrataY = vTerrainWorldPos.y * uStrataParams.x + tWarp;
  float tW1 = sin( tStrataY * 1.85 );
  float tW2 = sin( tStrataY * 4.37 + tMacro * 4.2 );
  float tStrataWave = tW1 * 0.58 + tW2 * 0.42;

  float tFlute = sin( ( vTerrainWorldPos.x + vTerrainWorldPos.z ) * 0.16 + tMacro * 5.2 ) * 0.5 + 0.5;
  float tFluteCrack = 1.0 - smoothstep( 0.0, 0.22, tFlute );

  float tPresence = smoothstep( 0.1, 0.65, tMacro );
  tCrevice = ( 1.0 - smoothstep( -0.88, -0.32, tStrataWave ) ) * ( 0.55 + 0.45 * tPresence );
  tLedge = smoothstep( 0.42, 0.88, tStrataWave ) * tPresence;
  tStrataSlope = ( cos( tStrataY * 1.85 ) * 0.58 + cos( tStrataY * 4.37 + tMacro * 4.2 ) * 0.42 ) * ( 0.55 + 0.45 * tPresence );
  float tStrataAmt = tWallMask * tDetailFade * uStrataParams.y;

  diffuseColor.rgb *= mix( 1.0, ${useWallPbr ? '0.92' : '0.84'}, tWallMask );
  diffuseColor.rgb = mix( diffuseColor.rgb, uStrataTint * 0.58, tCrevice * tStrataAmt * 0.64 );
  diffuseColor.rgb *= ( 1.0 - tCrevice * tStrataAmt * 0.28 ) * ( 1.0 - tFluteCrack * tWallMask * tDetailFade * 0.20 ) * ( 1.0 + tLedge * tStrataAmt * uRoughDelta.z );
}

// Upward-facing rim/ledge deposition (frost/snow on glacier rims, sand dust on desert ledges)
if ( tUpN > 0.55 && tDetailFade > 0.01 ) {
  float tRimCap = smoothstep( 0.55, 0.88, tUpN ) * smoothstep( 0.36, 0.78, tMacro ) * tDetailFade;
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
