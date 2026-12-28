import * as T from 'three';
import { keep } from './gfx.js';

// The four linear channels hold asphalt, grass, concrete and ballast scans.
// Project in world meters so the grain doesn't stretch with a scaled instance.
export const detail = new T.Texture();
detail.wrapS = detail.wrapT = T.RepeatWrapping;
detail.anisotropy = 4;

export function surfaceFinish(material, kind) {
  const finish = {
    concrete: 'diffuseColor.rgb *= .68 + .64 * grain.b;',
    ballast: 'diffuseColor.rgb *= .13 + 1.74 * grain.a;',
    asphalt: 'diffuseColor.rgb *= .62 + .76 * grain.r;',
    land: `
      vec3 photo = texture2D(map, vMapUv).rgb;
      if (vMapUv.x > 0.) {
        float amount = mix(.27, .94, smoothstep(22., 175., vViewPosition.z));
        float grass = smoothstep(.0, .06, diffuseColor.g - diffuseColor.b);
        float pattern = mix(grain.r, grain.g, grass);
        diffuseColor.rgb = mix(diffuseColor.rgb, photo * .91, amount) * (.37 + 1.26 * pattern);
      } else {
        diffuseColor.rgb *= .62 + .76 * grain.r;
      }`
  }[kind];
  material.onBeforeCompile = shader => {
    shader.uniforms.detail = { value: detail };
    shader.vertexShader = 'varying vec2 sampleAt;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 p = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      p = modelMatrix * p;
      sampleAt = (p.xz + p.y * vec2(.79, 1.)) / ${kind === 'ballast' ? '1.74' : '4.25'};`);
    shader.fragmentShader = 'varying vec2 sampleAt;\nuniform sampler2D detail;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec4 grain = texture2D(detail, sampleAt);
        ${finish}`);
  };
  material.customProgramCacheKey = () => kind;
  return material;
}

export const masonry = keep(surfaceFinish(new T.MeshLambertMaterial(), 'concrete'));
export const ballast = keep(surfaceFinish(new T.MeshLambertMaterial(), 'ballast'));
export const asphalt = keep(surfaceFinish(new T.MeshLambertMaterial(), 'asphalt'));
export const railSteel = keep(new T.MeshPhongMaterial({ specular: 0x77858c, shininess: 53 }));
