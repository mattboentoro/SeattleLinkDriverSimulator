import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { sunDirection } from './daylight.js';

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
      uniforms: {
        image, size,
        glow: { value: this.glow.texture },
        depth: { value: this.target.depthTexture },
        sun: { value: new T.Vector3() },
        daylight: { value: 1 },
        invProjection: { value: camera.projectionMatrixInverse }
      },
      vertexShader,
      fragmentShader: `
        uniform sampler2D image, glow;
        uniform highp sampler2D depth;
        uniform vec2 size;
        uniform vec3 sun;
        uniform float daylight;
        uniform mat4 invProjection;
        varying vec2 vUv;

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
            vec3 delta = positionAt(vUv + pixel * dir * (1.5 + pixels * t * t)) - p;
            float length2 = max(dot(delta, delta), .0000001);
            float facing = max(dot(normal, delta) * inversesqrt(length2) - .12, 0.);
            blocked += facing * max(1. - length2 / (radius * radius), 0.);
            dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
          }
          return 1. - min(.64, 2.85 * blocked / float(count)) * (1. - smoothstep(45., 115., distance));
        }

        vec3 daylightFilm(vec3 rgb, vec3 p) {
          float facing = max(0., dot(normalize(p), sun));
          float haze = smoothstep(8., 210., -p.z);
          vec3 air = vec3(.45,.56,.66) + vec3(.78,.49,.21) * pow(facing, 4.);
          rgb = mix(rgb, air, haze * mix(.13,.045,smoothstep(900.,1250.,-p.z)));
          // Two radii of bloom, sampled from the quarter-resolution light pyramid.
          rgb += textureLod(glow, vUv, 1.2).rgb * .25 + textureLod(glow, vUv, 3.45).rgb * .18;
          vec2 edge = vUv * 2. - 1.;
          rgb *= 1. - .14 * dot(edge, edge);
          float luma = dot(rgb, vec3(.2126, .7152, .0722));
          rgb = mix(vec3(luma), rgb, .91);
          vec3 film = rgb * (1.65 * rgb + .078) / (rgb * (1.52 * rgb + .39) + .20);
          return film + vec3(.002, .003, .005);
        }
        void main() {
          vec3 p = positionAt(vUv);
          vec3 rgb = texture2D(image, vUv).rgb * visibility(p);
          gl_FragColor = vec4(mix(rgb, daylightFilm(rgb, p), daylight), 1.);
          #include <colorspace_fragment>
        }`
    }));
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
