import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Reuse the main view's resolved depth. The train and the streamed city
// only render once, and the door camera keeps its own scissored viewport.
export class Occlusion {
  constructor(renderer, camera) {
    this.target = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
      colorSpace: T.SRGBColorSpace, samples: Math.min(4, renderer.capabilities.maxSamples)
    });
    this.size = new T.Vector2();
    this.quad = new FullScreenQuad(new T.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: T.NoBlending,
      uniforms: {
        image: { value: this.target.texture },
        depth: { value: this.target.depthTexture },
        size: { value: this.size },
        invProjection: { value: camera.projectionMatrixInverse }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        uniform sampler2D image;
        uniform highp sampler2D depth;
        uniform vec2 size;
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
          float radius = clamp(distance * .082, .13, 1.65);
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
          return 1. - min(.52, 2.25 * blocked / float(count)) * (1. - smoothstep(45., 115., distance));
        }
        void main() {
          gl_FragColor = vec4(texture2D(image, vUv).rgb * visibility(positionAt(vUv)), 1.);
          #include <colorspace_fragment>
        }`
    }));
  }

  resize(renderer) {
    renderer.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
  }

  render(renderer, scene, camera) {
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
  }

  dispose() {
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.dispose();
  }
}
