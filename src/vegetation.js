import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, TAU, keep, random } from './gfx.js';
import { outdoorTime } from './daylight.js';
import { rock } from './surfaces.js';
import { ultra } from './quality.js';

export const leaves = keep(new T.Texture());
leaves.colorSpace = T.SRGBColorSpace;
leaves.anisotropy = 4;
export const sightline = { value: 0 };
function cutaway(shader) {
  shader.uniforms.focusDepth = sightline;
  shader.vertexShader = 'uniform float focusDepth;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    #include <project_vertex>
    if (focusDepth > 0.) {
      mat4 plant = modelViewMatrix * instanceMatrix;
      vec3 center = (plant * vec4(0., .51, 0., 1.)).xyz;
      vec3 radius = .55*vec3(length(plant[0].xyz),length(plant[1].xyz),length(plant[2].xyz));
      if (-center.z < focusDepth && length(center.xy / (radius.xy + .46)) < 1.18)
        gl_Position = vec4(2.,2.,2.,1.);
    }`);
}
const crown = keep(new T.MeshLambertMaterial({
  map: leaves, side: T.DoubleSide, alphaTest: .31, alphaToCoverage: true
}));
crown.onBeforeCompile = shader => {
  cutaway(shader);
  shader.uniforms.windTime = outdoorTime;
  shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    vec2 base = (modelMatrix * instanceMatrix[3]).xz;
    float gust = dot(base, vec2(.62,.26)) + windTime * 1.65;
    transformed.xz += position.y * position.y * vec2(.012*sin(gust), .007*cos(gust*1.33));`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <normal_fragment_maps>', 'normal *= faceDirection;')
    .replace('#include <color_fragment>', `
      #include <color_fragment>
      diffuseColor.rgb *= mix(vec3(.41,.51,.55), vec3(1.29,1.15,.83), smoothstep(.04,.9,vMapUv.y));`)
    .replace('#include <envmap_fragment>', `
      float backlight = max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.);
      outgoingLight += diffuseColor.rgb * vec3(.68,.57,.22) * backlight * backlight;`);
};

// Keep the uninterrupted silhouette, then add tilted branch fans at
// different depths so elevated and side views see volume rather than an X.
function canopy(index, shrub = false, distant = false) {
  const pos = [], uv = [], normals = [], faces = [];
  const fan = (a,x,y,z,w,h,tilt,low,high) => {
    const i = pos.length/3, dx = Math.cos(a), dz = Math.sin(a);
    for (const t of [0,1]) for (const k of [-1,1]) {
      const u = x + k*w*dx - t*tilt*dz, v = z + k*w*dz + t*tilt*dx;
      pos.push(u,y+t*h,v);
      normals.push(u*1.73,.3+.67*t,v*1.73);
      uv.push((index+(k>0 ? .996 : .004))*.25,t ? high : low);
    }
    faces.push(i,i+1,i+2,i+1,i+3,i+2);
  };
  const fir = index < 2;
  for (let i = 0; i < 3; i++)
    fan(PI*i/3,0,0,0,.5,1,0,shrub ? .47 : 0,.998);
  const count = distant ? (ultra ? 4 : 2) : shrub ? 5 : fir ? (ultra ? 18 : 11) : (ultra ? 13 : 8);
  for (let i = 0; i < count; i++) {
    const t = i/count, a = 2.4*i + index, r = fir ? .38*(1-t) : .23 + .05*Math.sin(i*1.7);
    // Douglas fir and cedar boughs droop from the trunk in short tiers;
    // broadleaf fans spread through the full crown rather than one shell.
    const y = shrub ? -.04 : fir ? .1+t*.74 : .24+t*.36;
    fan(a,-Math.sin(a)*r,y,Math.cos(a)*r,(fir ? .35*(1-t*.78) : .29+.06*Math.cos(i)),
      shrub ? .82 : fir ? .19 : .44, -r*(fir ? 1.06 : .96), fir ? .15 : .35, fir ? .51 : .998);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  shape.setIndex(faces);
  return keep(shape);
}

const trees = [0,1,2,3].map(index => canopy(index));
const hedge = canopy(3,true);
const woods = [canopy(0,false,true),canopy(3,false,true)];

// Beyond the streetside lots the complete silhouettes still sway and
// backlight, but do not need individual branch cylinders or trunk shadows.
export function woodland(b,x,y,z,h,conifer,seed) {
  const w = h*((conifer ? .4 : .77)+.15*seed);
  b.layer(crown).add(woods[conifer ? 0 : 1],x,y-.08,z,w,h,w,
    conifer ? (seed < .4 ? 0xaec4bc : 0xc8d7ce) : seed < .23 ? 0xfed790 : 0xfdfdf1,0,TAU*seed);
}
const wood = keep(new T.MeshLambertMaterial());
wood.onBeforeCompile = cutaway;
export const hasPlantCutaway = mesh => mesh.material === crown || mesh.material === wood;
const trunk = keep(new T.CylinderGeometry(.008,.038,.53,7).translate(0,.26,0));
const fork = keep(mergeGeometries([trunk,...[-1,1].map(k =>
  new T.CylinderGeometry(.008,.022,.33,6).rotateZ(k*.77).translate(-k*.113,.338,0))]));

export function fir(b, x, y, z, h, seed) {
  const w = h*(.4+.11*seed);
  b.layer(wood).add(trunk,x,y,z,w,h,w,0x483429,0,TAU*seed);
  b.layer(crown).add(trees[seed > .72 ? 1 : 0],x,y-.035,z,w,h,w,seed > .5 ? 0xf7f1df : 0xc4d4cd,0,TAU*seed);
}

export function tree(b, x, y, z, h, seed) {
  const w = h*(.74+.23*seed);
  b.layer(wood).add(fork,x,y,z,w,h,w,0x5c493c,0,TAU*seed);
  b.layer(crown).add(trees[seed > .59 ? 2 : 3],x,y-.05,z,w,h,w,seed > .86 ? 0xffdf9d : 0xfffcef,0,TAU*seed);
}

export function shrub(b,x,y,z,w,h,d,light = false) {
  b.layer(crown).add(hedge,x,y-h*.69,z,w*2,h*1.79,d*2,light ? 0xffda7e : 0xe8f8d7,0,.25*Math.sin(x+z));
}

const boulder = keep(new T.IcosahedronGeometry(1,1));
const vertices = boulder.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
  const k = 1 + .18*Math.sin(x*19+y*13+z*37);
  vertices.setXYZ(i,x*k+y*.17,Math.min(y*k,.73),z*k);
}
boulder.computeVertexNormals();

export function stone(b,x,y,z,size,seed) {
  b.layer(rock).add(boulder,x,y,z,size,size*(.53+.43*seed),size*.77,
    seed > .6 ? 0xc6c1b3 : 0x9a9895,.21*seed,seed*TAU,.2);
}

const grass = keep(new T.MeshLambertMaterial({ side:T.DoubleSide,vertexColors:true }));
grass.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
    'normal = normalize(normal * .34 + (viewMatrix * vec4(0.,1.,0.,0.)).xyz);');
};
function tussock() {
  const p = [], colors = [], rng = random(813);
  for (let i = 0; i < 74; i++) {
    const a = rng()*TAU, r = Math.sqrt(rng()), x = r*Math.sin(a), z = r*Math.cos(a);
    const h = (.56+rng()*.61)*(1-r*.49), w = .019+rng()*.021;
    p.push(x-w,0,z-w,x+w,0,z+w,x*1.25+.09,h,z*1.28);
    colors.push(.32,.33,.18,.54,.55,.29,1,.99,.79);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(p,3));
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape.computeVertexNormals();
  return keep(shape);
}
const blades = tussock();

export function verge(b,x,y,z,seed) {
  b.layer(grass).add(blades,x,y-.038,z,.47+.49*seed,.18+.48*seed,.63+.62*seed,
    seed < .29 ? 0xd7b979 : 0x9da750,0,TAU*seed);
}
