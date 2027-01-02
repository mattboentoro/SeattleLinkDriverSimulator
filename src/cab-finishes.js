import * as T from 'three';
import { keep, random } from './gfx.js';
import { reflectionLight, skySampling, skyTexture, sunDirection } from './daylight.js';
import { detail } from './surfaces.js';

// A tileable pebble grain, with the height in alpha for the matching
// speckled finish. Mips keep it from sparkling as the train moves.
function pebble() {
  const n = 256, rng = random(73);
  const height = Float32Array.from({length:n*n}, rng);
  const at = (x,y) => height[(y & 255)*n + (x & 255)];
  const pixels = new Uint8Array(n*n*4), normal = new T.Vector3();
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    normal.set(at(x-1,y)-at(x+1,y), at(x,y-1)-at(x,y+1), 1).normalize();
    const i = (y*n+x)*4;
    pixels[i] = 127.5*(1+normal.x);
    pixels[i+1] = 127.5*(1+normal.y);
    pixels[i+2] = 127.5*(1+normal.z);
    pixels[i+3] = 255*at(x,y);
  }
  const map = new T.DataTexture(pixels,n,n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return keep(map);
}

const grain = pebble();
const stipple = {normalMap:grain,normalScale:new T.Vector2(.19,.19)};
export const fiberglass = keep(cabFinish(.81,.02,stipple));
export const molding = keep(cabFinish(.8,.02,{...stipple,vertexColors:true}));
export const vinyl = keep(cabFinish(.57,.03,{normalMap:grain,normalScale:new T.Vector2(.31,.31)}));
export const powder = keep(cabFinish(.78,.24));
export const aluminum = keep(cabFinish(.33,.76));
export const diffuser = keep(cabFinish(.27,.04,{defines:{CAB_LENS:1}}));

// Bake the actual hardware footprints once per faceplate. Red is contact
// occlusion, GBA is local RGB spill from the keycaps. No light per button.
export function contactMap(width,height,center=0) {
  const w = Math.ceil(width*1000), h = Math.ceil(height*1000);
  const data = new Uint8Array(w*h*4);
  for (let i=0; i<data.length; i+=4) data[i] = 255;
  const map = new T.DataTexture(data,w,h);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  function shade(x,y,sx,sy,r,light,angle=0) {
    const u = (x-center)*1000+w/2, v = y*1000+h/2;
    const a = sx*500, b = sy*500, arc = r*1000;
    const c = Math.cos(angle), s = Math.sin(angle);
    const rx = Math.abs(a*c)+Math.abs(b*s)+32, ry = Math.abs(b*c)+Math.abs(a*s)+32;
    const left = Math.max(0,Math.floor(u-rx)), right = Math.min(w,u+rx);
    const top = Math.max(0,Math.floor(v-ry)), bottom = Math.min(h,v+ry);
    for (let j=top; j<bottom; j++) for (let i=left; i<right; i++) {
      const px = i+.5-u, py = j+.5-v;
      const dx = Math.abs(c*px+s*py)-a+arc, dy = Math.abs(c*py-s*px)-b+arc;
      const d = Math.abs(Math.sqrt(Math.max(0,dx)**2+Math.max(0,dy)**2)+Math.min(0,Math.max(dx,dy))-arc);
      if (d>32) continue;
      const p = 4*(w*j+i);
      data[p] *= 1-.86*Math.exp(-d/5);
      if (light) {
        const falloff = Math.exp(-d/9);
        data[p+1] = Math.min(255,data[p+1]+light.r*falloff*102);
        data[p+2] = Math.min(255,data[p+2]+light.g*falloff*102);
        data[p+3] = Math.min(255,data[p+3]+light.b*falloff*102);
      }
    }
  }
  shade(center,0,width,height,.006);
  return {map,shade};
}

// The sky follows the route heading; the surface grain and the projected
// window openings stay in local metres on the moving car.
export function cabFinish(roughness,metalness,options) {
  const m = new T.MeshStandardMaterial({roughness,metalness,...options});
  m.onBeforeCompile = shader => {
    shader.uniforms.panorama = skyTexture;
    shader.uniforms.daylight = reflectionLight;
    shader.uniforms.sun = {value:sunDirection};
    shader.uniforms.grain = {value:detail};
    const vary = 'varying vec3 surfacePoint, cabNormal, cabSun;\n';
    shader.vertexShader = `${vary}uniform vec3 sun;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          surfacePoint = (instanceMatrix * vec4(position,1.)).xyz;
        #else
          surfacePoint = position;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = (surfacePoint.xz + surfacePoint.y * vec2(.47,.83)) * 2.42;
        #endif
        cabNormal = normalize(transformedNormal * mat3(modelViewMatrix));
        cabSun = normalize(sun * mat3(modelMatrix));`);
    shader.fragmentShader = `${vary}${skySampling}
      uniform float daylight;
      uniform sampler2D grain;
      float skyFill(vec3 n, vec3 windowCenter, float area) {
        vec3 d = windowCenter-surfacePoint;
        return max(0.,dot(n,normalize(d))) * area/(area+dot(d,d));
      }
      ${shader.fragmentShader}`
      .replace('#include <map_fragment>', `
        #if !defined(CAB_BEZEL) && !defined(CAB_GLASS)
          #include <map_fragment>
        #endif`)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec2 p = surfacePoint.xz + surfacePoint.y * vec2(.37,.89);
        float fleck = texture2D(grain,p * 1.83).b - .5;
        float brush = texture2D(grain,p * vec2(.21,7.6)).r - .5;
        #ifdef USE_NORMALMAP
          fleck = .54*fleck + .46*(texture2D(normalMap,vNormalMapUv).a-.5);
        #endif
        float wear = mix(fleck,brush,metalness);
        diffuseColor.rgb *= 1. + .39 * wear;
        roughnessFactor = clamp(roughnessFactor + .18 * wear,.14,1.);`)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal = normalize(normal - vec3(dFdx(wear),dFdy(wear),0.) * .16);`)
      .replace('#include <aomap_fragment>', '')
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float rim = pow(1. - saturate(dot(eye,normal)),4.);
        float window = daylight * smoothstep(-.12,.22,ray.y);
        vec3 sky = mix(vec3(.08,.10,.13),min(skyAt(ray),vec3(2.2)),window);
        float strip = exp2(-26. * abs(ray.y - .4)) * daylight;
        vec3 spec = mix(vec3(.047),diffuseColor.rgb,metalnessFactor);
        outgoingLight += diffuseColor.rgb * vec3(.29,.285,.28)
          + (sky + 1.25 * strip) * (spec + .12 * rim) * (1. - .91 * roughnessFactor);
        #ifdef USE_INSTANCING
          // Intersect the sun ray with the raked windshield and the sunward
          // side wall. The soft penumbra is independent of the driver's gaze.
          vec3 n = normalize(cabNormal);
          float pane = surfacePoint.z-.588-.62*(surfacePoint.y-2.218);
          vec3 q = surfacePoint + cabSun * pane/max(.001,.62*cabSun.y-cabSun.z);
          float front = (1.-smoothstep(.89,1.06,abs(q.x))) * (1.-smoothstep(.45,.61,abs(q.y-2.218)));
          q = surfacePoint + cabSun * (1.23-sign(cabSun.x)*surfacePoint.x)/max(.001,abs(cabSun.x));
          float side = (1.-smoothstep(.43,.57,abs(q.y-2.1))) * (1.-smoothstep(1.67,1.84,q.z))
            * smoothstep(.55,.73,q.z-.43*(q.y-1.593));
          float sunlit = max(side,front)*max(0.,dot(n,cabSun));
          float opening = smoothstep(.92,1.78,surfacePoint.y);
          float fill = skyFill(n,vec3(0.,2.28,.59),1.9)
                     + skyFill(n,vec3(-1.23,2.1,1.32),.76)
                     + skyFill(n,vec3(1.23,2.1,1.32),.76);
          vec3 bounce = vec3(.19,.21,.26) + vec3(.48,.56,.66)*fill;
          outgoingLight += daylight*diffuseColor.rgb*(bounce + sunlit*opening*vec3(1.2,1.02,.82));
        #endif
        #ifdef USE_AOMAP
          vec4 contact = texture2D(aoMap,vAoMapUv);
          outgoingLight = outgoingLight*contact.r + contact.gba*.21;
        #endif
        #ifdef CAB_LENS
          float facing = saturate(dot(eye,normal));
          outgoingLight = outgoingLight*.31 + diffuseColor.rgb*(.25+.78*facing*facing) + .023*sky*rim;
        #endif
        #ifdef CAB_GLASS
          // Lift dark platform details but keep whites below the live instruments.
          vec3 video = texture2D(map,vMapUv).rgb;
          video = video*.19 + sqrt(video)*.09;
          float inset = smoothstep(.0,.065,.5-max(abs(surfacePoint.x),abs(surfacePoint.y)));
          vec3 horizon = normalize(vec3(ray.x,max(.06,ray.y),ray.z));
          vec3 tint = min(skyAt(horizon),vec3(1.4)) * (.004+.025*rim);
          outgoingLight = inset*(video + vec3(.002,.003,.005) + tint*daylight*smoothstep(-.36,.12,ray.y));
        #endif
        #ifdef CAB_BEZEL
          vec2 edge = max(abs(vMapUv-.5)-.5,vec2(0.));
          float gap = length(edge);
          vec3 glow = textureLod(map,clamp(vMapUv,.14,.86),6.8).rgb;
          outgoingLight = outgoingLight*(.31+.69*smoothstep(.0,.04,gap))
            + glow*.22*exp2(-23.*gap);
        #endif
        #include <opaque_fragment>`);
  };
  return m;
}
