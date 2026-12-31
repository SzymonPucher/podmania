import type { MeshStandardMaterial } from 'three';
import type { RockKit } from './dustveil/kit';

// The sculpted bank already blends two textures. Keep that blend and add
// the same mineral emission used on the original circuits' combined mesh.
export function applyStarlightSeams(mat: MeshStandardMaterial, kit?: RockKit, bank = false, roadOnly = false) {
  const prior = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + ':starlight:' + bank + ':' + roadOnly;
  mat.onBeforeCompile = (shader, renderer) => {
    prior.call(mat, shader, renderer);
    if (!bank) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float d = vMapUv.x * 16.;
        float track = abs(abs(d + .43*sin(vMapUv.y*1.6)) - 2.45);
        float rut = exp(-track*track*1.6);
        float scuff = texture2D(map, vMapUv*vec2(2.4,.31)).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.37+.39*scuff), .72*rut);
        diffuseColor.rgb *= .89 + rut*(.38 + .18*sin(22.*track))*(.48+scuff);
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edgeLight = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight += vec3(.018,.034,.064)*edgeLight;
      #include <opaque_fragment>
    `);
    if (roadOnly) return;
    shader.uniforms.lunarDust = { value: kit?.sand.map ?? mat.map };
    shader.uniforms.lunarStone = { value: kit?.stone.map ?? mat.map };
    if (!bank && kit?.stone.normalMap) {
      // The original courses use one material for the road and the cliff.
      // Fade to the rock's tangent frame as the surface turns upright.
      shader.uniforms.lunarRelief = { value: kit.stone.normalMap };
      shader.fragmentShader = 'uniform sampler2D lunarRelief;\n' +
        shader.fragmentShader.replace('#include <normal_fragment_maps>', `
          vec2 cliffUv = vec2(vLunar.x,-vLunar.y/14.);
          mat3 cliffFrame = getTangentFrame(-vViewPosition, normal, cliffUv);
          vec3 relief = texture2D(lunarRelief, cliffUv).xyz*2.-1.;
          relief.xy *= .54;
          #include <normal_fragment_maps>
          float slope = vLunar.z*smoothstep(.15,5.5,vLunar.y);
          normal = normalize(mix(normal, normalize(cliffFrame*relief), slope*.84));
        `);
    }
    const varyings = 'varying vec3 vLunar; varying vec2 vLunarXZ;\n';
    shader.vertexShader = 'attribute vec3 lunar; ' + varyings + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvLunar = lunar; vLunarXZ = position.xz;'
    );
    shader.fragmentShader = 'uniform sampler2D lunarStone, lunarDust; ' + varyings +
      shader.fragmentShader.replace('#include <color_fragment>', `
        if (vLunar.z > .001) {
          float h = vLunar.y;
          vec2 uvRock = vec2(vLunar.x,-h/14.);
          float sweep = dot(vLunarXZ, vec2(.051,.067));
          float fold = sin(sweep) + .53*sin(dot(vLunarXZ,vec2(.17,-.085))+.16*h);
          float detail = texture2D(lunarStone, uvRock*3.47).r;
          vec3 rock = texture2D(lunarStone, uvRock).rgb;
          float bed = h + 1.75*fold + .46*(rock.r-.5) + .22*(detail-.5);
          float seam = abs(sin(.35*bed + .65*sin(.37*sweep)));
          float vein = 1.-smoothstep(.01,.265,seam);
          float glow = (vein*vein + .13*exp(-seam*4.))*smoothstep(.5,2.2,h);
          glow *= .68 + .32*sin(.29*h + sweep);
          // Smaller grain and broad fractures distinguish the cliffs from the rutted road.
          vec3 grit = texture2D(lunarDust, uvRock*1.63).rgb;
          float cover = 1.-smoothstep(.6,7.2,h-1.6*fold);
          ${bank ? '' : `
            vec3 bedrock = mix(rock, diffuseColor.rgb, .58*cover);
            diffuseColor.rgb = mix(diffuseColor.rgb, bedrock, vLunar.z);
          `}
          float powder = clamp(.24+.27*cover+.18*(detail-.5),.08,.61);
          diffuseColor.rgb = mix(diffuseColor.rgb, grit, powder*vLunar.z);

          diffuseColor.rgb *= 1. - .6*vein*vLunar.z;
          totalEmissiveRadiance += vec3(.004,.46,.54)*glow*vLunar.z*rock.r*(.11+2.3*detail);
        }
        #include <color_fragment>
      `);
  };
}
