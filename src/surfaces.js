import * as T from 'three';
import { keep } from './gfx.js';
import { reflectionLight, skySampling, skyTexture } from './daylight.js';

// The four linear channels hold asphalt, grass, concrete and ballast scans.
// Project in world meters so the grain doesn't stretch with a scaled instance.
export const detail = new T.Texture();
detail.wrapS = detail.wrapT = T.RepeatWrapping;
detail.anisotropy = 4;
export const cover = new T.Texture();
cover.colorSpace = T.SRGBColorSpace;
cover.anisotropy = 4;

export function surfaceFinish(material, kind) {
  const finish = {
    concrete: `
      float stain = texture2D(detail, sampleAt * vec2(.74,.18)).b;
      diffuseColor.rgb *= (.51 + .96 * grain.b) * (.7 + .56 * stain);
      relief = grain.b * .006;`,
    bridge: `
      vec2 face = vec2(world.x + world.z, world.y);
      vec2 seams = abs(fract(face / vec2(3.72,1.19)) - .5);
      vec2 line = smoothstep(vec2(.493,.488) - fwidth(seams), vec2(.5), seams);
      float runoff = texture2D(detail, vec2(face.x*.51,face.y*.027)).b;
      float weathering = .61 + .68 * grain.b + .19 * (runoff-.5);
      weathering *= 1. - .13 * max(line.x, line.y) * (1. - smoothstep(23., 84., vViewPosition.z));
      diffuseColor.rgb *= vec3(1.03,1.,.945) * weathering;
      relief = grain.b * .007;`,
    ballast: `
      vec4 stone = sampleCover(vec2(.5,0.), world.xz * .32);
      diffuseColor.rgb = mix(diffuseColor.rgb, stone.rgb, .82) * (.45 + grain.a * 1.12);
      relief = stone.a * .063 + grain.a * .012;`,
    asphalt: `
      diffuseColor.rgb *= asphaltGrain;
      relief = grain.r * .006;`,
    rock: `
      vec4 stone = sampleCover(vec2(0.), sampleAt*.71);
      diffuseColor.rgb *= stone.rgb * (3.48 + grain.b);
      relief = .147 * stone.a + .012 * grain.b;`,
    siding: `
      float lap = fract(world.y * 5.);
      float strength = 1. - smoothstep(13.,65.,vViewPosition.z);
      diffuseColor.rgb *= (.86 + .25*grain.b) * (1. - strength*.25*pow(lap,5.));
      relief = .004 * grain.b;`,
    land: `
      if (vMapUv.x > 0.) {
        vec3 photo = texture2D(map, vMapUv).rgb;
        // At street scale the aerial is coarser than the road and lot
        // meshes. Let the surface scans carry the foreground detail.
        float amount = mix(.09, .85, smoothstep(69., 206., vViewPosition.z));
        float grass = smoothstep(.005,.07, diffuseColor.g - diffuseColor.b);
        float mask = texture2D(detail, sampleAt*.21).g;
        vec4 grassland = sampleCover(vec2(0.,.5), world.xz*.22);
        vec4 soil = sampleCover(vec2(.5), world.zx*.26);
        float patches = smoothstep(.12,.72,mask + .33*(grain.g-.5));
        vec4 pasture = mix(soil,grassland,patches);
        vec3 paved = diffuseColor.rgb * asphaltGrain;
        vec3 meadow = (.24 + 1.42*grain.g) * pasture.rgb * (.28 + 3.63*diffuseColor.rgb);
        diffuseColor.rgb = mix(mix(paved,meadow,grass),photo*.89,amount);
        relief = mix(.007*grain.r,.043*pasture.a+.012*grain.g,grass);
      } else {
        diffuseColor.rgb *= asphaltGrain;
        relief = grain.r * .006;
      }`
  }[kind];
  material.onBeforeCompile = shader => {
    shader.uniforms.detail = { value: detail };
    shader.uniforms.cover = { value: cover };
    shader.vertexShader = 'varying vec3 world;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      world = (mvPosition.xyz * mat3(viewMatrix)) + cameraPosition;`);
    shader.fragmentShader = `
      varying vec3 world;
      uniform sampler2D detail, cover;
      vec4 sampleCover(vec2 tile, vec2 uv) {
        vec2 dx = dFdx(uv)*.5, dy = dFdy(uv)*.5;
        vec2 pad = clamp(abs(dx)+abs(dy), vec2(.002), vec2(.16));
        return textureGrad(cover, tile + clamp(fract(uv)*.5, pad, .5-pad), dx, dy);
      }
      ${shader.fragmentShader}`
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 sampleAt = (world.xz + world.y * vec2(.79, 1.)) * .235;
        vec4 grain = texture2D(detail, sampleAt);
        float asphaltGrain = (.54 + .91 * grain.r) * (.86 + .27 * texture2D(detail, sampleAt*.28).r);
        float relief;
        ${finish}`)
      .replace('#include <normal_fragment_maps>', `
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 a = cross(dy, normal), b = cross(normal, dx);
        float det = dot(dx,a);
        vec3 slope = (dFdx(relief) * a + dFdy(relief) * b) * sign(det);
        float fade = 1. - smoothstep(10.,65.,vViewPosition.z);
        normal = normalize(normal - fade * slope / max(abs(det), length(slope) * 1.12 + 1.e-8));`);
  };
  material.customProgramCacheKey = () => kind;
  return material;
}

export const masonry = keep(surfaceFinish(new T.MeshLambertMaterial(), 'concrete'));
export const bridge = keep(surfaceFinish(new T.MeshLambertMaterial(), 'bridge'));
export const rock = keep(surfaceFinish(new T.MeshLambertMaterial(), 'rock'));
export const siding = keep(surfaceFinish(new T.MeshLambertMaterial(), 'siding'));
export const ballast = keep(surfaceFinish(new T.MeshLambertMaterial(), 'ballast'));
export const asphalt = keep(surfaceFinish(new T.MeshLambertMaterial(), 'asphalt'));
export const railSteel = keep(new T.MeshPhongMaterial({ specular: 0x77858c, shininess: 53 }));

// Derive window bays from the physical dimensions of each instanced
// facade. A narrow house window stays a single pane, not a tiny tower.
export const glazing = keep(new T.MeshPhongMaterial({ specular:0x677888, shininess:83 }));
glazing.onBeforeCompile = shader => {
  shader.uniforms.panorama = skyTexture;
  shader.uniforms.daylight = reflectionLight;
  const vary = 'varying vec2 bay; varying float building, elevation;\n';
  shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec3 extent = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    float width = abs(normal.x) > .5 ? extent.z : extent.x;
    float rows = max(1.,floor(extent.y / 2.14 + .5));
    bay = uv * vec2(max(1.,floor(width / 1.65 + .5)),rows);
    building = dot(instanceMatrix[3].xz, vec2(.1373,.63113));
    elevation = uv.y;`);
  shader.fragmentShader = `${vary}${skySampling}
    uniform float daylight;
    float variation(vec2 id) {
      vec3 p = fract(vec3(id.xyx) * vec3(.157,.103,.133));
      p += dot(p, p.yzx + 31.32);
      return fract((p.x+p.y)*p.z);
    }
    ${shader.fragmentShader}`.replace('#include <envmap_fragment>', `
      vec2 pane = fract(bay), delta = min(pane,1.-pane);
      float id = variation(floor(bay) + building);
      float row = variation(vec2(building,floor(bay.y)));
      vec3 eye = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      ray.y += (id-.5)*.027;
      float rim = pow(1.-saturate(dot(eye,normal)), 3.);
      vec3 cloud = min(skyAt(ray),vec3(3.));
      float skyWeight = smoothstep(-.09,.24,ray.y);
      vec3 city = vec3(.041,.067,.081) * (.52+row);
      vec3 reflection = mix(city,cloud,skyWeight);
      float closeUp = 1.-smoothstep(48.,203.,vViewPosition.z);
      float blind = step(.66,id)*step(1.-(id-.66)*2.8,pane.y);
      float slats = .91 + .09*cos(108.*pane.y)*closeUp;
      vec3 shade = mix(vec3(.46,.53,.57),vec3(1.51,1.32,1.04)*slats,blind);
      vec3 room = outgoingLight * (.47+.8*id+.29*row) * shade;
      room += step(.939,id)*vec3(.38,.243,.118)*smoothstep(.18,.62,pane.y);
      float reveal = smoothstep(.0,.11,delta.y) * smoothstep(.0,.084,delta.x);
      vec3 windowColor = room * (.43+.57*reveal);
      windowColor += (reflection + .23*diffuseColor.rgb) * daylight * (.27 + rim*.29) * (.68+.41*elevation);
      vec2 antialias = min(fwidth(bay)*.45, .12);
      vec2 bars = smoothstep(vec2(.023,.049)-antialias,vec2(.026,.055)+antialias,delta);
      outgoingLight = mix(windowColor,vec3(.023,.035,.04),(.39+.61*closeUp)*(1.-bars.x*bars.y));`);
};
