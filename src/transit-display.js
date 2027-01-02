import * as T from 'three';
import { PI, keep, roundedOutline } from './gfx.js';
import { reflectionLight, skySampling, skyTexture } from './daylight.js';
import { detail, surfaceFinish } from './surfaces.js';

const aluminum = keep(surfaceFinish(new T.MeshPhongMaterial({
  specular: 0x3b4248, shininess: 21
}), 'worn'));
const w = 1.5, rims = new Map();

// Cut the vents through the lower lip and keep one opening for the LCD.
function bezel(h) {
  const rim = roundedOutline(w + .088, h + .074, .044);
  rim.holes.push(new T.Path(roundedOutline(w + .012, h + .012, .019).getPoints(4).reverse()));
  for (const k of [-1, 1]) for (let i = 0; i < 8; i++) {
    const x = k * (.78 + i * .085), y = -h - .044;
    rim.holes.push(new T.Path().moveTo(x - .031, y - .012).lineTo(x + .031, y - .012)
      .lineTo(x + .031, y + .012).lineTo(x - .031, y + .012).closePath());
  }
  return keep(new T.ExtrudeGeometry(rim, {
    depth: .06, bevelSize: .006, bevelThickness: .007, bevelSegments: 2, curveSegments: 4
  }).translate(0, 0, -.043));
}

// Use one extrusion per aspect ratio. Platform cases hang from a separate
// frame; the car's two faces are inset into its existing ceiling housing.
export function displayCase(parts, face, hanger) {
  face.material.onBeforeCompile = displayGlass;
  const b = parts.layer(aluminum), scale = face.scale.x / (2 * w), h = face.scale.y / (2 * scale);
  if (!rims.has(h)) rims.set(h, bezel(h));
  b.transform = new T.Matrix4().compose(face.position, face.quaternion, new T.Vector3(scale, scale, hanger ? 1 : scale));
  if (hanger) {
    hanger.updateMatrix();
    b.transform.premultiply(hanger.matrix);
    b.box(0, 0, -.07, 3.16, .94, .124, 0x0b0e11);
  }
  b.add(rims.get(h), 0, 0, 0, 1, 1, 1, 0x252a30);
  b.box(0, -h - .008, .005, 3, .012, .015, 0x514d45);
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const x = side * (w + .05), y = end * (h + .04);
    b.cyl(x, y, .025, .023, .006, 0x0a0c10, PI / 2);
    b.cyl(x, y, .029, .016, .008, 0x939a9e, PI / 2);
    b.box(x, y, .034, .021, .005, .002, 0x16191c, 0, 0, side * end * .52);
  }
  b.transform = null;
}

// Composite the LCD and its cover glass in the live map's opaque pass.
// The sky is world-aligned; the soffit and lamps run along the platform.
export function displayGlass(shader) {
  shader.uniforms.panorama = skyTexture;
  shader.uniforms.daylight = reflectionLight;
  shader.uniforms.detail = { value: detail };
  const vary = 'varying vec3 panelEye, panelRay;\n';
  shader.vertexShader = vary + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    vec3 n = normalize(modelViewMatrix[2].xyz);
    panelEye = -mvPosition.xyz * mat3(normalize(modelViewMatrix[0].xyz), normalize(modelViewMatrix[1].xyz), n);
    panelRay = reflect(mvPosition.xyz, n) * mat3(viewMatrix);`);
  shader.fragmentShader = `${vary}${skySampling}
    uniform float daylight;
    uniform sampler2D detail;
    ${shader.fragmentShader}`.replace('#include <envmap_fragment>', `
    vec2 uv = vMapUv, size = vec2(textureSize(map, 0)), px = uv * size;
    vec2 aspect = vec2(size.x / size.y, 1.);
    float footprint = max(fwidth(px.x), fwidth(px.y));
    // Resolve the pixel matrix only up close. A softer mip follows both
    // the route disks and the changing white glyphs without a blur pass.
    float grid = dot(cos(px * PI), vec2(.5)) * (1. - smoothstep(.55, 1.1, footprint));
    vec3 halo = textureLod(map, uv, log2(max(6., 3. * footprint))).rgb;
    vec3 lcd = outgoingLight * (1.24 - .061 * grid) + .093 * halo;

    vec3 eye = normalize(panelEye), ray = normalize(panelRay);
    float fresnel = pow(1. - saturate(eye.z), 3.);
    vec3 sky = min(skyAt(ray), vec3(1.7)) * daylight * smoothstep(-.32, .19, ray.y);
    #ifdef CAB_LCD
    // The operator's glass reflects the windshield, not the station canopy.
    float band = uv.x - .23*uv.y + .28*eye.x - .55;
    vec2 thumb = (uv - vec2(.79,.23)) * aspect;
    float print = (.5 + .5*cos(320.*length(thumb))) * exp(-90.*dot(thumb,thumb));
    vec3 reflection = sky * (.008 + .04 * fresnel + .029 * exp(-84.*band*band))
      + vec3(.003 * print * daylight);
    // Sharpen the small lettering on the angled instruments, not their reflections.
    vec3 ink = texture2D(map,uv,-.48).rgb;
    lcd = mix(lcd,ink*1.69 + .061*halo,smoothstep(1.,3.,footprint))*(1.-.18*fresnel);
    #else
    float d = uv.x - .24 * uv.y - .34 + .36 * eye.x;
    float glint = 1. - smoothstep(0., .009 + fwidth(d), abs(d));
    float band = smoothstep(-.008, .01, d) * (1. - smoothstep(.012, .16, d));
    vec3 reflection = sky * (.036 + .09 * fresnel)
      + vec3(.68, .84, 1.) * (.12 * glint + .08 * band) * (.44 + .56 * uv.y);

    float across = uv.x - .5 - .38 * eye.x, above = uv.y - .62 - .42 * eye.y;
    float slat = across * 5. / max(.22, .22 + above);
    float wood = smoothstep(.04, .31, abs(fract(slat) - .5));
    float strip = abs(abs(across) - .12 - .66 * above);
    vec3 lights = vec3(1., .98, .91) * (.075 * exp2(-105. * strip) + .022 * exp2(-27. * strip));
    float canopy = smoothstep(0., .34, above);
    reflection += (lights + vec3(.018, .011, .006) * wood) * canopy;
    lcd *= 1. - .12 * canopy * (1. - wood) - .14 * fresnel;
    #endif

    // Water marks stay on the glass, unlike the reflections behind them.
    vec2 cells = px / 21.;
    vec3 seed = fract(textureLod(detail, (floor(cells) + .5) / 43., 0.).rgb * 37.);
    float radius = length(fract(cells) - .24 - .52 * seed.xy);
    float drops = (1. - smoothstep(.008, .05, abs(radius - .04 - .054 * seed.x))) * smoothstep(.68, .98, seed.z);
    float dust = texture2D(detail, uv * aspect).b * (1. - smoothstep(0., .036, uv.y));
    vec2 edge = min(uv, 1. - uv) * aspect;
    float recess = smoothstep(0., .034, min(edge.x, edge.y));
    outgoingLight = (lcd + reflection) * (.57 + .43 * recess)
      + vec3(.072, .062, .048) * dust + (.012 + .018 * daylight) * drops * (1. - smoothstep(1., 4., footprint));`);
}
