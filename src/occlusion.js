import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { outdoorTime, sunDirection } from './daylight.js';
import { ultra } from './quality.js';

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

// Both effects reuse the resolved main view. The door monitor and HUD
// are drawn afterwards, without the lens response.
export class Occlusion {
  constructor(renderer, camera) {
    const gl = renderer.getContext();
    const hdr = renderer.extensions.has('EXT_color_buffer_float') &&
      gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.includes(4);
    this.target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      type: hdr ? T.HalfFloatType : T.UnsignedByteType,
      colorSpace: hdr ? T.LinearSRGBColorSpace : T.SRGBColorSpace,
      samples: Math.min(4, renderer.capabilities.maxSamples)
    });
    this.glow = new T.WebGLRenderTarget(1, 1, {
      depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter
    });
    this.size = new T.Vector2();
    const image = { value: this.target.texture }, size = { value: this.size };
    this.highlights = new FullScreenQuad(new T.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: T.NoBlending,
      uniforms: { image, size },
      vertexShader,
      fragmentShader: `
        uniform sampler2D image;
        uniform vec2 size;
        varying vec2 vUv;
        vec3 bright(vec2 delta) {
          vec3 rgb = texture2D(image, vUv + delta / size).rgb;
          float luma = dot(rgb, vec3(.2126, .7152, .0722));
          return min(rgb * .42, vec3(1.)) * smoothstep(.65, 1.15, luma);
        }
        void main() {
          vec3 sum = bright(vec2(-1., -1.)) + bright(vec2(1., -1.))
                   + bright(vec2(-1., 1.)) + bright(vec2(1., 1.));
          gl_FragColor = vec4(sum * .25, 1.);
        }`
    }));
    this.quad = new FullScreenQuad(new T.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: T.NoBlending,
      defines: ultra ? { ULTRA: 1 } : {},
      uniforms: {
        image, size,
        glow: { value: this.glow.texture },
        depth: { value: this.target.depthTexture },
        sun: { value: new T.Vector3() },
        worldSun: { value: sunDirection },
        daylight: { value: 1 },
        time: outdoorTime,
        invProjection: { value: camera.projectionMatrixInverse },
        viewToWorld: { value: camera.matrixWorld }
      },
      vertexShader,
      fragmentShader: `
        uniform sampler2D image, glow;
        uniform highp sampler2D depth;
        uniform vec2 size;
        uniform vec3 sun, worldSun;
        uniform float daylight, time;
        uniform mat4 invProjection, viewToWorld;
        varying vec2 vUv;
        vec3 bounce = vec3(0.);

        vec3 positionAt(vec2 uv) {
          float z = textureLod(depth, uv, 0.).x;
          vec4 p = invProjection * vec4(uv * 2. - 1., z * 2. - 1., 1.);
          return p.xyz / p.w;
        }

        // Pick the continuous side of an edge, not the background behind
        // a thin handrail or the near edge of the windscreen.
        vec3 tangentAt(vec3 p, vec2 pixel) {
          vec3 a = p - positionAt(vUv - pixel);
          vec3 b = positionAt(vUv + pixel) - p;
          return abs(a.z) < abs(b.z) ? a : b;
        }

        float visibility(vec3 p) {
          float distance = -p.z;
          if (distance > 115.) return 1.;
          vec2 pixel = 1. / size;
          vec3 normal = normalize(cross(tangentAt(p, vec2(pixel.x, 0.)), tangentAt(p, vec2(0., pixel.y))));
          float radius = clamp(distance * .09, .13, 2.3);
          float pixels = min(32., radius * .5 * size.y / (distance * invProjection[1][1]));
          float angle = 6.2831853 * fract(dot(mod(gl_FragCoord.xy, 4.), vec2(.375, .25)));
          vec2 dir = vec2(cos(angle), sin(angle));
          float blocked = 0.;
          const int count = 16;
          for (int i = 0; i < count; i++) {
            float t = (float(i) + .5) / float(count);
            vec2 uv = vUv + pixel * dir * (1.5 + pixels * t * t);
            vec3 delta = positionAt(uv) - p;
            float length2 = max(dot(delta, delta), .0000001);
            float facing = max(dot(normal, delta) * inversesqrt(length2) - .12, 0.);
            float weight = facing * max(1. - length2 / (radius * radius), 0.);
            blocked += weight;
            #ifdef ULTRA
            // One diffuse bounce from what the occluders show on screen.
            if ((i & 1) == 0) bounce += textureLod(image, uv, 0.).rgb * min(weight * 2.2, 1.);
            #endif
            dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
          }
          bounce *= (2. / float(count)) * (1. - smoothstep(30., 90., distance));
          return 1. - min(.64, 2.85 * blocked / float(count)) * (1. - smoothstep(45., 115., distance));
        }

        float hash(vec2 q) {
          return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 q) {
          vec2 i = floor(q), f = fract(q);
          f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                     mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
        }

        // Shadows of the partly cloudy sky, projected along the sun from a
        // 1.2 km cloud deck and drifting with the westerly wind.
        float cloudShade(vec3 world) {
          vec2 q = world.xz + worldSun.xz / worldSun.y * (1200. - world.y);
          q = (q + vec2(7.2, -2.1) * time) / 620.;
          float n = noise(q) * .55 + noise(q * 2.13 + 4.7) * .28 + noise(q * 4.41 + 9.1) * .17;
          return smoothstep(.56, .7, n);
        }

        vec3 aces(vec3 v) {
          v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v;
          vec3 a = v * (v + .0245786) - .000090537;
          vec3 b = v * (.983729 * v + .4329510) + .238081;
          return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.);
        }

        vec3 daylightFilm(vec3 rgb, vec3 p, float sky) {
          vec3 world = (viewToWorld * vec4(p, 1.)).xyz;
          float shade = (1. - sky) * cloudShade(world) * (1. - smoothstep(600., 1100., -p.z));
          rgb *= mix(vec3(1.), vec3(.66, .7, .77), shade);
          float facing = max(0., dot(normalize(p), sun));
          float haze = smoothstep(8., 260., -p.z);
          vec3 air = vec3(.47,.56,.64) + vec3(.62,.44,.24) * pow(facing, 4.);
          rgb = mix(rgb, air, haze * mix(.2,.07,smoothstep(900.,1250.,-p.z)));
          // Two radii of bloom, sampled from the quarter-resolution light pyramid.
          rgb += textureLod(glow, vUv, 1.2).rgb * .22 + textureLod(glow, vUv, 3.45).rgb * .17;
          vec2 edge = vUv * 2. - 1.;
          rgb *= 1. - .16 * dot(edge, edge);
          // Cool-neutral midday balance: muted concrete, rich evergreens.
          rgb *= vec3(.965, 1., 1.035);
          float luma = dot(rgb, vec3(.2126, .7152, .0722));
          float foliage = smoothstep(.0, .06, rgb.g - max(rgb.r, rgb.b) * .92);
          rgb = max(mix(vec3(luma), rgb, mix(.86, 1.22, foliage)), 0.);
          vec3 film = aces(rgb * 1.52);
          film = mix(film, film * film * (3. - 2. * film), .2);
          return film + vec3(.0015, .002, .0035);
        }
        void main() {
          float z = textureLod(depth, vUv, 0.).x;
          vec3 p = positionAt(vUv);
          vec2 texel = 1. / size;
          vec3 centre = texture2D(image, vUv).rgb;
          // Restore texture crispness lost to MSAA resolve and mip filtering.
          vec3 ring = texture2D(image, vUv + vec2(texel.x, 0.)).rgb + texture2D(image, vUv - vec2(texel.x, 0.)).rgb
                    + texture2D(image, vUv + vec2(0., texel.y)).rgb + texture2D(image, vUv - vec2(0., texel.y)).rgb;
          vec3 sharp = max(centre + (centre * 4. - ring) * .11 * daylight, 0.);
          vec3 rgb = sharp * visibility(p);
          float luma = dot(rgb, vec3(.2126, .7152, .0722));
          rgb += bounce * .22 * mix(vec3(1.), rgb / max(max(rgb.r, max(rgb.g, rgb.b)), .05), .65) * daylight;
          vec3 color = mix(rgb, daylightFilm(rgb, p, step(.99999, z)), daylight);
          #ifdef ULTRA
          color += (hash(gl_FragCoord.xy + fract(time * 7.13) * 91.) - .5) * .012 * daylight;
          #endif
          gl_FragColor = vec4(color, 1.);
          #include <colorspace_fragment>
        }`
    }));
  }

  standard() {
    this.quad.material.defines = {};
    this.quad.material.needsUpdate = true;
  }

  resize(renderer) {
    renderer.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
    this.glow.setSize(Math.ceil(this.size.x / 4), Math.ceil(this.size.y / 4));
  }

  render(renderer, scene, camera, daylight) {
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    const uniforms = this.quad.material.uniforms;
    uniforms.sun.value.copy(sunDirection).transformDirection(camera.matrixWorldInverse);
    uniforms.daylight.value = daylight;
    renderer.setRenderTarget(this.glow);
    this.highlights.render(renderer);
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
  }

  dispose() {
    this.target.dispose();
    this.glow.dispose();
    this.highlights.material.dispose();
    this.highlights.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}
