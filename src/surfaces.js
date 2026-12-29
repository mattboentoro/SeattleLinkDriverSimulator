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
// Ballast, platform concrete, tactile domes and rust; relief in alpha.
export const trackScans = new T.Texture();
trackScans.colorSpace = T.SRGBColorSpace;
trackScans.anisotropy = 8;

// Morning rain has mostly drained: damp sheen everywhere on paving and
// shallow standing water in the low spots, reflecting the noon sky.
const wetness = { asphalt: .45, land: .45, platform: .37 };

export function surfaceFinish(material, kind) {
  const finish = {
    concrete: `
      float stain = texture2D(detail, sampleAt * vec2(.74,.18)).b;
      diffuseColor.rgb *= (.51 + .96 * grain.b) * (.7 + .56 * stain);
      // Rain runoff streaks and splash grime on vertical faces.
      float streak = texture2D(detail, vec2((world.x + world.z) * .9, world.y * .045)).b;
      diffuseColor.rgb *= 1. - upright * .28 * smoothstep(.45, .8, streak);
      relief = grain.b * .006;`,
    tunnel: `
      // Unroll the bore so the gaskets and recessed fixing sockets follow
      // each ring, even when the track is on a grade through a curve.
      float ring = floor(slab.x * .5);
      vec2 tile = vec2(slab.x, slab.y + mod(ring, 2.) * .51);
      vec2 size = vec2(2., 2.56);
      vec2 gap = abs(fract(tile / size + .5) - .5) * size;
      float near = 1. - smoothstep(20., 76., vViewPosition.z);
      float joint = 1. - smoothstep(.005, .024 + .3 * fwidth(slab.x), min(gap.x,gap.y));
      float socket = length((gap - vec2(.13,.24)) * vec2(.83,1.));
      float recess = 1. - smoothstep(.046, .067, socket);
      float nut = 1. - smoothstep(.019, .027, socket);
      vec4 pour = sampleTrack(vec2(.5),slab * vec2(.32,.26));
      float leak = texture2D(detail,slab*vec2(.48,.037)).b;
      float streak = smoothstep(.48,.75,leak) * smoothstep(.7,5.3,abs(slab.y));
      float soot = smoothstep(5.1,7.7,abs(slab.y)+grain.b*.9);
      float segment = hash(floor(tile / size));
      float dirt = .8 + .27*grain.b + .16*segment - .21*streak - .48*soot;
      diffuseColor.rgb *= pour.rgb * 8.5 * dirt * (1. - near * (.57*joint + .79*recess - .42*nut));
      // Spill from the strip lights, in developed meters. No point lights
      // or extra shadow renders per bay.
      float along = max(0.,abs(mod(slab.x,8.)-4.)-1.21);
      float wall = slab.y - 3.87;
      float spill = 1. / (1. + .69*along*along + .66*wall*wall);
      float bounce = 1. / (1. + .28*along*along + .13*slab.y*slab.y);
      diffuseColor.rgb *= .14 + 1.41*spill + .46*bounce;
      diffuseColor.rgb += vec3(.017,.024,.029) * (1.-soot);
      relief = pour.a*.026 + grain.b*.008 - joint*.013 - (recess-nut)*.023;`,
    tile: `
      vec2 p = vec2(slab.y,vLocal.y);
      vec2 grout = abs(fract(p / vec2(.59,.34)+.5)-.5);
      vec2 line = 1.-smoothstep(vec2(.002),vec2(.011)+fwidth(grout)*.3,grout);
      float joint = max(line.x,line.y)*(1.-smoothstep(9.,41.,vViewPosition.z));
      float glaze = hash(floor(p/vec2(.59,.34)));
      diffuseColor.rgb *= .87+.12*glaze+.11*grain.b-.31*joint;
      relief = grain.b*.001 + glaze*.001 - joint*.003;`,
    platform: `
      vec4 slabScan = sampleTrack(vec2(.5), slab.yx / 2.7);
      vec2 joint = abs(fract(slab / vec2(1.94,2.) + .5) - .5) * vec2(1.94,2.);
      float line = min(joint.x,joint.y);
      float seam = 1.-smoothstep(.004,.018+.32*fwidth(line),line);
      float grit = 1.-smoothstep(.01,.083,line);
      float edge = smoothstep(1.07,1.69,abs(slab.x)+.23*(grain.b-.5));
      float closeUp = 1.-smoothstep(12.,43.,vViewPosition.z);
      // Curved heel marks and travel wear, rather than a repeating black dot.
      vec2 cell = world.xz*1.72;
      float spot = hash(floor(cell));
      vec2 q = fract(cell)-.5;
      float swipe = abs(length(q*vec2(.76,1.3))-.27);
      float scuff = step(.73,spot)*smoothstep(.04,.19,q.x)* (1.-smoothstep(.008,.04,swipe));
      float traffic = noise(world.xz*vec2(.94,.42));
      float wear = .12*traffic + closeUp*(.31*scuff + .42*seam + .18*grit);
      diffuseColor.rgb *= slabScan.rgb * 9.05 * (.76+.39*grain.b) * (1.-wear-.18*edge);
      dry = max(edge*.79,grit);
      relief = slabScan.a*.034 - seam*.009 - grit*.002;`,
    tactile: `
      vec4 domes = sampleTrack(vec2(0.), slab.yx / 1.83);
      float gap = abs(fract(slab.y*1.625+.5)-.5);
      float seam = 1.-smoothstep(.005,.024,gap);
      float worn = smoothstep(.58,.82,domes.a)*smoothstep(.38,.73,grain.b);
      float grime = smoothstep(.11,.19,abs(slab.x)) + .56*seam;
      vec3 yellow = domes.rgb*vec3(2.48,1.69,9.);
      diffuseColor.rgb *= mix(yellow,vec3(.64,.52,.27),worn*.46)*(.76+.34*grain.b-.23*grime);
      relief = domes.a*.015 - seam*.004;`,
    edge: `
      float runoff = texture2D(detail,vec2(slab.y*.62,vLocal.y*.35)).b;
      float drip = smoothstep(.45,.73,runoff+.14*(grain.b-.5));
      float lip = smoothstep(.24,.47,vLocal.y);
      float joint = smoothstep(3.93,4.,abs(slab.y));
      diffuseColor.rgb *= (.52 + .72*grain.b) * (1. - .33*drip - .28*joint) * (.72-.27*lip);
      relief = grain.b*.01 - joint*.004;`,
    steel: `
      float chip = smoothstep(.635,.79,texture2D(detail,world.xz*.86+world.y*vec2(.71,.43)).b);
      float rub = smoothstep(.49,.78,grain.b) * pow(abs(worldNormal.y),4.);
      diffuseColor.rgb *= .83+.3*grain.b;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.33,.35,.34),chip*.62+rub*.19);
      relief = (grain.b-chip)*.0016;`,
    worn: `
      // Object-space grain: the cab moves, so world-projected scans would slide.
      vec3 q = abs(worldNormal.y) > .7 ? vLocal.xzy : abs(worldNormal.x) > .5 ? vLocal.zyx : vLocal;
      float fleck = texture2D(detail, q.xy * 2.3).b;
      float scratch = smoothstep(.62, .9, texture2D(detail, vec2(q.x * .35 + q.y * .9, q.y * 9.)).b);
      float rubbed = smoothstep(.55, .85, noise(q.xy * 6.)) * .5;
      diffuseColor.rgb *= .78 + .38 * fleck;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .22, .22), scratch * .3 + rubbed * .2);
      relief = fleck * .0012;`,
    rust: `
      vec4 scale = sampleTrack(vec2(.5, 0.), vec2(world.x + world.z, world.y * 3.) * .9);
      vec3 oxide = scale.rgb * 10.;
      diffuseColor.rgb *= mix(vec3(dot(oxide, vec3(.333))), oxide, .55) * (.72 + .45 * grain.a);
      relief = scale.a * .02;`,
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
      vec4 stone = sampleTrack(vec2(0., .5), world.xz * .78);
      vec4 coarse = sampleCover(vec2(.5,0.), world.zx * .21);
      vec3 rock = mix(stone.rgb * 2.7, coarse.rgb * 1.2, .22) * vec3(.98, .97, 1.);
      // Brake dust and oil darken the crib between the rails.
      float oil = smoothstep(.35, .8, noise(world.xz * 1.3)) * .25;
      diffuseColor.rgb = mix(diffuseColor.rgb, rock, .9) * (.7 + grain.a * .6) * (1. - oil);
      relief = stone.a * .085 + coarse.a * .02;`,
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
        dry = max(grass, amount * .55);
      } else {
        diffuseColor.rgb *= asphaltGrain;
        relief = grain.r * .006;
      }`
  }[kind];
  if (wetness[kind]) material.defines = { ...material.defines, WET: wetness[kind] };
  material.onBeforeCompile = shader => {
    shader.uniforms.detail = { value: detail };
    shader.uniforms.cover = { value: cover };
    shader.uniforms.track = { value: trackScans };
    shader.uniforms.panorama = skyTexture;
    shader.uniforms.daylight = reflectionLight;
    shader.vertexShader = 'varying vec3 world, vLocal;\nvarying vec2 slab;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      world = (mvPosition.xyz * mat3(viewMatrix)) + cameraPosition;
      // Meters across and along each scaled box, so joints and tactile
      // domes stay square and follow the platform edge.
      #ifdef USE_INSTANCING
        slab = position.xz * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));
        vLocal = ${kind==='edge' ? 'position' : `position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz),
          length(instanceMatrix[2].xyz)) + instanceMatrix[3].xyz`};
      #else
        slab = ${kind==='tunnel' ? 'uv' : 'world.xz'};
        vLocal = position;
      #endif`);
    shader.fragmentShader = `
      varying vec3 world, vLocal;
      varying vec2 slab;
      uniform sampler2D detail, cover, track;
      uniform float daylight;
      ${skySampling}
      vec4 sampleCover(vec2 tile, vec2 uv) {
        vec2 dx = dFdx(uv)*.5, dy = dFdy(uv)*.5;
        vec2 pad = clamp(abs(dx)+abs(dy), vec2(.002), vec2(.16));
        return textureGrad(cover, tile + clamp(fract(uv)*.5, pad, .5-pad), dx, dy);
      }
      vec4 sampleTrack(vec2 tile, vec2 uv) {
        vec2 dx = dFdx(uv)*.5, dy = dFdy(uv)*.5;
        vec2 pad = clamp(abs(dx)+abs(dy), vec2(.001), vec2(.16));
        return textureGrad(track, tile + clamp(fract(uv)*.5, pad, .5-pad), dx, dy);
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
      ${shader.fragmentShader}`
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 worldNormal = inverseTransformDirection(normalize(vNormal), viewMatrix);
        float upright = 1. - abs(worldNormal.y);
        vec2 sampleAt = (world.xz + world.y * vec2(.79, 1.)) * .235;
        vec4 grain = texture2D(detail, sampleAt);
        float asphaltGrain = (.54 + .91 * grain.r) * (.86 + .27 * texture2D(detail, sampleAt*.28).r);
        float relief, dry = 0.;
        ${finish}
        float puddle = 0., damp = 0.;
        #ifdef WET
          float level = smoothstep(.86, .97, worldNormal.y) * (1. - dry) * daylight;
          float pool = noise(world.xz * .19) * .68 + noise(world.xz * .83 + 3.1) * .32 + (grain.r - .5) * .1;
          puddle = level * smoothstep(.9 - .38 * float(WET), .95 - .38 * float(WET), pool);
          damp = level * float(WET);
          diffuseColor.rgb *= 1. - .4 * puddle - .22 * damp;
          relief *= 1. - puddle;
        #endif`)
      .replace('#include <normal_fragment_maps>', `
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec3 a = cross(dy, normal), b = cross(normal, dx);
        float det = dot(dx,a);
        vec3 slope = (dFdx(relief) * a + dFdy(relief) * b) * sign(det);
        float fade = 1. - smoothstep(10.,65.,vViewPosition.z);
        normal = normalize(normal - fade * slope / max(abs(det), length(slope) * 1.12 + 1.e-8));`)
      .replace('#include <envmap_fragment>', `
        #include <envmap_fragment>
        #ifdef WET
          vec3 eye = normalize(vViewPosition);
          vec3 skyRay = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
          float fresnel = .02 + .98 * pow(1. - saturate(dot(eye, normal)), 5.);
          float sheen = fresnel * mix(damp * .5, .92, puddle) * smoothstep(-.08, .14, skyRay.y);
          outgoingLight = mix(outgoingLight, min(skyAt(skyRay), vec3(6.)) * vec3(.86, .93, 1.), sheen);
        #endif`);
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
export const tunnelLining = keep(surfaceFinish(new T.MeshLambertMaterial({vertexColors:true}), 'tunnel'));
export const stationTile = keep(surfaceFinish(new T.MeshPhongMaterial({specular:0x6c706e,shininess:64}), 'tile'));
export const platformDeck = keep(surfaceFinish(new T.MeshLambertMaterial(), 'platform'));
export const platformEdge = keep(surfaceFinish(new T.MeshLambertMaterial(), 'edge'));
export const tactile = keep(surfaceFinish(new T.MeshLambertMaterial(), 'tactile'));
export const paintedSteel = keep(surfaceFinish(new T.MeshPhongMaterial({ specular:0x6d7679, shininess:42 }), 'steel'));
export const railRust = keep(surfaceFinish(new T.MeshLambertMaterial(), 'rust'));
export const wornMetal = keep(surfaceFinish(new T.MeshLambertMaterial(), 'worn'));
export const railSteel = keep(new T.MeshPhongMaterial({ specular: 0x77858c, shininess: 53 }));

// One transparent pass for the laminated canopy and windscreen panels.
// Spotting stays on the glass; only the reflected HDR view moves with the eye.
export const stationGlass = keep(new T.MeshPhongMaterial({
  specular:0xd2e6f4, shininess:108, transparent:true, depthWrite:false, opacity:.32,
  side:T.DoubleSide, forceSinglePass:true
}));
stationGlass.onBeforeCompile = shader => {
  shader.uniforms.panorama = skyTexture;
  shader.uniforms.daylight = reflectionLight;
  shader.uniforms.detail = { value:detail };
  shader.fragmentShader = `${skySampling}
    uniform float daylight;
    uniform sampler2D detail;
    ${shader.fragmentShader}`.replace('#include <envmap_fragment>', `
    vec3 eye = normalize(vViewPosition);
    vec3 n = inverseTransformDirection(normal,viewMatrix);
    vec3 world = cameraPosition - vViewPosition*mat3(viewMatrix);
    vec2 pane = abs(n.y)>.71 ? world.xz : vec2(dot(world.xz,vec2(n.z,-n.x)),world.y);
    vec2 cell = pane*19.;
    float seed = texture2D(detail,(floor(cell)+.5)/43.).b;
    float spot = length(fract(cell)-.25-.48*seed);
    float rings = (1.-smoothstep(.009,.044,abs(spot-.14)))*smoothstep(.54,.77,seed);
    float film = texture2D(detail,pane*vec2(.57,.084)).b;
    float fleck = (rings+.14*film)*(1.-smoothstep(2.,13.,vViewPosition.z));
    float rim = pow(1.-saturate(dot(eye,normal)),3.);
    vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
    ray.y += (film-.5)*.018;
    vec3 reflection = mix(vec3(.043,.062,.077),min(skyAt(ray),vec3(3.)),daylight*smoothstep(-.19,.27,ray.y));
    outgoingLight = mix(outgoingLight*.55,reflection,.48+.44*rim)+.29*fleck;
    diffuseColor.a = min(.8,.25+.41*rim+.19*fleck+.1*film);`);
};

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
