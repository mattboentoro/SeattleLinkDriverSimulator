import * as T from 'three';
import { random } from './gfx.js';

// Seattle, early September at 12:00 PDT. World axes are east, up, south.
// The 2K panorama's sun is at (1218,239), 48 degrees above the horizon.
const bearing = T.MathUtils.degToRad(154), altitude = T.MathUtils.degToRad(48);
export const sunDirection = new T.Vector3(Math.sin(bearing), Math.tan(altitude), -Math.cos(bearing)).normalize();
const rotation = 1.5 * Math.PI - bearing - 2 * Math.PI * 1218 / 2048;
export const skyTexture = { value: null };
export const reflectionLight = { value: 1 };
export const outdoorTime = { value: 0 };
export const rainfall = { value: 0 };
export const skySampling = `
  uniform sampler2D panorama;
  vec3 skyAt(vec3 ray) {
    vec2 uv = vec2(atan(ray.z, -ray.x) / 6.2831853 - (${rotation / (2 * Math.PI)}),
                   asin(clamp(ray.y, -1., 1.)) / 3.14159265 + .5);
    return texture2D(panorama, uv).rgb;
  }`;

export function skyDome(map) {
  map.wrapS = T.RepeatWrapping;
  skyTexture.value = map;
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { panorama: skyTexture, sun: { value: sunDirection }, rain: rainfall },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 direction;
      void main() {
        vUv = uv;
        direction = mat3(modelMatrix) * position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D panorama;
      uniform vec3 sun;
      uniform float rain;
      varying vec2 vUv;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float facing = max(dot(ray, sun), 0.);
        vec3 light = min(texture2D(panorama, vUv).rgb, vec3(12.));
        vec3 tint = mix(vec3(.83,.98,1.12), vec3(1.24,1.06,.86), pow(facing, 4.));
        vec3 horizon = vec3(.58,.69,.78) + vec3(.64,.36,.12) * pow(facing, 3.);
        vec3 color = mix(horizon, light * tint, smoothstep(-.035, .285, ray.y));
        vec3 cloud = vec3(.38,.43,.48) + .19 * min(color, vec3(1.6));
        gl_FragColor = vec4(mix(color, cloud, rain * .85), 1.);
        #include <colorspace_fragment>
      }`
  });
  const dome = new T.Mesh(new T.SphereGeometry(1370, 80, 40), material);
  dome.rotation.y = rotation;
  dome.renderOrder = -10;
  return dome;
}

export function rainStreaks(segments) {
  const rng = random(217), points = new Float32Array(4608 * 6);
  for (let i = 0; i < points.length; i += 6) {
    for (let j = 0; j < 3; j++) points[i+j] = points[i+j+3] = rng();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(points, 3));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: outdoorTime, rain: rainfall, speed: { value: 0 },
      cars: { value: segments.map(s => s.pivot.matrixWorld) } },
    vertexShader: `
      uniform float time, rain, speed;
      uniform mat4 cars[${segments.length}];
      varying float opacity;
      void main() {
        // Wrap whole drops around the eye, but let the train travel through them.
        vec3 fall = vec3(1.2, -6. - 2.7 * position.x, .35);
        vec3 p = mod(position * 28. + time * fall - cameraPosition + 14., 28.) - 14.;
        float range = length(p);
        float fade = smoothstep(1.6, 3., range) * (1. - smoothstep(7., 14., range));
        // Keep the inside of each articulated half dry, even looking down the aisle.
        for (int i = 0; i < ${segments.length}; i++) {
          vec3 local = (cameraPosition - cars[i][3].xyz + p) * mat3(cars[i]);
          if (abs(local.x) < 1.55 && abs(local.z) < 6.8 && local.y < 3.8) fade = 0.;
        }
        float tail = float(gl_VertexID % 2);
        p -= (fall + cars[0][2].xyz * speed) * .015 * tail;
        opacity = rain * fade * (.19 + .18 * position.y) * (1. - .87 * tail);
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.);
      }`,
    fragmentShader: `
      varying float opacity;
      void main() { gl_FragColor = vec4(.68, .78, .89, opacity); }`
  });
  const drops = new T.LineSegments(geometry, material);
  drops.frustumCulled = false;
  drops.layers.set(1);
  return drops;
}

// Sample the same oriented HDR sky for the glass, without a second scene
// render. Below the horizon the reflection darkens toward the track.
export function reflective(material, strength, cab = false) {
  material.onBeforeCompile = shader => {
    shader.uniforms.panorama = skyTexture;
    shader.uniforms.daylight = reflectionLight;
    shader.uniforms.gloss = { value: strength };
    shader.fragmentShader = `
      ${skySampling}
      uniform float daylight, gloss;
      ${shader.fragmentShader}`.replace('#include <envmap_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 skyRay = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      vec3 skyColor = min(skyAt(skyRay), vec3(4.)) * vec3(.89, .97, 1.);
      float fresnel = pow(1. - saturate(dot(eye, normal)), 3.);
      float shine = daylight * gloss * (.73 + fresnel) * smoothstep(-.15, .19, skyRay.y);
      ${cab ? `
        float glass = step(.1, vMapUv.x) * step(vMapUv.x, .9) * step(.34, vMapUv.y) * step(vMapUv.y, .79);
        shine *= mix(.06, 1., glass);
        if ((vMapUv.y > .79 && vMapUv.y < .88) || (vMapUv.y > .21 && vMapUv.y < .28))
          outgoingLight = max(outgoingLight, diffuseColor.rgb * 1.27);
      ` : ''}
      outgoingLight = mix(outgoingLight, skyColor, min(shine, .78));`);
  };
  material.customProgramCacheKey = () => cab ? 'cab-reflection' : 'sky-reflection';
  return material;
}

// Integrate the linear radiance into nine diffuse lighting coefficients
// once. This also lights Lambert instances, without a cube camera per frame.
export function skyLight(map) {
  const { data, width, height } = map.image;
  const sh = new T.SphericalHarmonics3(), basis = [];
  const dir = new T.Vector3(), color = new T.Vector3();
  const step = 16, decode = T.DataUtils.fromHalfFloat;
  let solidAngle = 0;
  for (let y = step / 2; y < height; y += step) {
    const theta = Math.PI * y / height, radius = Math.sin(theta);
    for (let x = step / 2; x < width; x += step) {
      const phi = 2 * Math.PI * x / width + rotation;
      dir.set(-Math.cos(phi) * radius, Math.cos(theta), Math.sin(phi) * radius);
      T.SphericalHarmonics3.getBasisAt(dir, basis);
      const i = 4 * (y * width + x);
      // The sun is already a shadow-casting directional light.
      color.set(decode(data[i]), decode(data[i+1]), decode(data[i+2])).clampScalar(0, 2.5);
      for (let j = 0; j < 9; j++) sh.coefficients[j].addScaledVector(color, basis[j] * radius);
      solidAngle += radius;
    }
  }
  return new T.LightProbe(sh.scale(4 * Math.PI / solidAngle));
}
