import type { MeshStandardMaterial } from 'three';
import type { RockKit } from './dustveil/kit';

// The original circuits share a single road and wall mesh. Evaluate the mineral
// layer per fragment so it stays continuous across widely spaced wall vertices.
export function applyStarlightSeams(mat: MeshStandardMaterial, kit?: RockKit) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.lunarStone = { value: kit?.stone.map ?? mat.map };
    shader.vertexShader = 'attribute vec3 lunar; varying vec3 vLunar; varying vec2 vLunarXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvLunar = lunar; vLunarXZ = position.xz;'
    );
    shader.fragmentShader = 'uniform sampler2D lunarStone; varying vec3 vLunar; varying vec2 vLunarXZ;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        if (vLunar.z > .001) {
          float h = vLunar.y;
          vec3 rock = texture2D(lunarStone, vec2(vLunar.x,-h/14.)).rgb;
          float sweep = dot(vLunarXZ, vec2(.051,.067));
          float fold = sin(sweep) + .53*sin(dot(vLunarXZ,vec2(.17,-.085))+.16*h);
          float bed = h + 2.3*fold + .69*(rock.r-.5);
          float seam = abs(sin(.255*bed + .65*sin(.37*sweep)));
          float glow = (1.-smoothstep(.0,.26,seam)) * smoothstep(.3,2.7,h);
          glow *= .68 + .32*sin(.29*h + sweep);
          diffuseColor.rgb = mix(diffuseColor.rgb, rock, vLunar.z);
          totalEmissiveRadiance += vec3(.002,.135,.21)*glow*vLunar.z*(.4+rock.r);
        }
      `);
  };
}
