import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { PI, TAU, keep, random } from './gfx.js';
import { outdoorTime, skySampling, skyTexture, sunDirection } from './daylight.js';

// Integer wave counts close exactly at tile boundaries. Store slopes,
// not heights, so the mip chain averages distant ripples toward flat water.
function ripples() {
  const n = 256, rng = random(90), slope = new Float32Array(2*n*n);
  const sine = Float32Array.from({length:n}, (_,i) => Math.sin(TAU*i/n));
  for (let i = 0; i < 40; i++) {
    const f = 3 + rng()**2 * 40, phase = Math.floor(rng()*n);
    const a = Math.round(f*Math.cos(i*2.4)), b = Math.round(f*Math.sin(i*2.4));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const j = (y*n+x)*2, t = sine[(a*x+b*y+phase) & 255] / f;
      slope[j] += a*t;
      slope[j+1] += b*t;
    }
  }
  const data = Uint8Array.from(slope, v => T.MathUtils.clamp(128+v*15,0,255));
  const map = new T.DataTexture(data,n,n,T.RGFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const uniforms = {
  time: outdoorTime, panorama: skyTexture, wind: { value: ripples() }, sun: { value: sunDirection }
};
const vertexShader = `
  varying vec3 point;
  #ifdef MIRROR
    uniform mat4 textureMatrix;
    varying vec4 projected;
  #endif
  void main() {
    point = (modelMatrix * vec4(position, 1.)).xyz;
    #ifdef MIRROR
      projected = textureMatrix * vec4(position, 1.);
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
  }`;
const fragmentShader = `
  ${skySampling}
  varying vec3 point;
  uniform sampler2D wind;
  uniform vec3 sun;
  uniform float time;
  #ifdef MIRROR
    varying vec4 projected;
    uniform sampler2D tDiffuse;
  #endif
  void main() {
    vec3 eye = cameraPosition - point;
    float range = length(eye);
    eye /= range;
    vec2 p = point.xz;
    vec2 waves = texture2D(wind, p * vec2(.022,.036) + time*vec2(.016,-.024)).rg - .5;
    waves += .57*(texture2D(wind, p.yx * vec2(.094,.056) + time*vec2(.053,.028)).gr - .5);
    waves += .32*(texture2D(wind, p*.242 - time*vec2(.039,.083)).rg - .5);
    vec3 n = normalize(vec3(waves.x * .31, 1., waves.y * .43));
    vec3 ray = reflect(-eye, n);
    vec3 reflection = min(skyAt(ray), vec3(1.8)) * vec3(.8,.89,.96);
    #ifdef MIRROR
      vec2 uv = projected.xy / projected.w;
      vec2 offset = vec2(waves.x, waves.y * 1.9) * (.019 + .18/max(range, 4.));
      vec3 reflected = texture2D(tDiffuse, clamp(uv+offset,.001,.999)).rgb;
      reflection = mix(reflected, reflection, .22 + .45*smoothstep(.03,.24,ray.y));
    #endif
    float fresnel = .066 + .79 * pow(1. - clamp(dot(n,eye),0.,1.), 4.);
    vec3 scatter = vec3(.01,.062,.069) * (.74 + .45 * dot(n,sun));
    vec3 rgb = mix(scatter, reflection, fresnel);
    float spec = max(dot(n, normalize(eye+sun)), 0.);
    rgb += vec3(1.,.87,.61) * (.58*pow(spec, 75.) + 11.*pow(spec, 680.));
    rgb = mix(rgb, vec3(.59,.69,.76), smoothstep(88.,403.,range));
    gl_FragColor = vec4(rgb,1.);
    #include <colorspace_fragment>
  }`;

export const water = keep(new T.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, side: T.DoubleSide
}));

// A single low-resolution reflection per large crossing, never one per
// streamed road chunk. Small waterways sample the same sky and waves.
export function lake(parent, ring, height, mirror = false) {
  const shape = new T.Shape(ring.map(([x,z]) => new T.Vector2(x,-z)));
  const geometry = new T.ShapeGeometry(shape);
  let surface;
  if (mirror) {
    surface = new Reflector(geometry, {
      textureWidth: 512, textureHeight: 320, multisample: 0, clipBias: .001,
      shader: { uniforms: Reflector.ReflectorShader.uniforms, vertexShader, fragmentShader }
    });
    surface.material.defines.MIRROR = 1;
    Object.assign(surface.material.uniforms, uniforms);
    const image = surface.getRenderTarget().texture;
    image.type = T.UnsignedByteType;
    image.colorSpace = T.SRGBColorSpace;
    // The reflected camera sees only layer zero, never another mirror.
    surface.layers.set(1);
  } else surface = new T.Mesh(geometry,water);
  surface.rotation.x = -PI/2;
  surface.position.y = height;
  parent.add(surface);
  return surface;
}
