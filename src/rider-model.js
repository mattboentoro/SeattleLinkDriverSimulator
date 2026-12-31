import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PI, TAU, ease, keep, mix } from './gfx.js';
import { reflectionLight } from './daylight.js';
import { detail } from './surfaces.js';

// All measurements are in metres relative to the pelvis in the bind pose.
export const knee = -.421, ankle = -.841, sole = .089;
export const shoulder = .47, elbow = .174, wrist = -.09;
export const sides = [-1,1];
const rest = [[0,0],[0,0]];
// Hips, spine, then thigh, shin, shoe, upper arm and forearm on each side.
for (const k of sides) rest.push([k*.09,0],[k*.09,knee],[k*.09,ankle],[k*.19,shoulder],[k*.19,elbow]);
const inverse = rest.map(([x,y]) => new T.Matrix4().makeTranslation(-x,-y,0));
export const leg = k => k<0 ? 2 : 7;

const coats = [0x1d2733,0x3a4634,0x15181b,0x5a5f63,0x7a3b26,0x3c4f5f,
  0x856a48,0x173330,0x60636a,0x4a2f3a,0xa4763c,0x2b2f45,0x56664a];
const pants = [0x30353c,0x2e455c,0x232226,0x443a35];
const white = 0xffffff, black = 0x202122;

// Weave and wear use bind-space coordinates so they move with the cloth.
// The jacket is tinted per passenger; shoes and trousers retain their colors.
function clothing(color) {
  const material = keep(new T.MeshStandardMaterial({ color, vertexColors:true }));
  material.onBeforeCompile = shader => {
    shader.uniforms.fabric = {value:detail};
    shader.uniforms.daylight = reflectionLight;
    const vary = 'varying vec3 garment, sewing;\n';
    shader.vertexShader = `${vary}attribute vec3 finish;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        garment = position;
        sewing = finish;`);
    shader.fragmentShader = `${vary}uniform sampler2D fabric; uniform float daylight;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        if (sewing.y < .5 || sewing.y > 1.5) diffuseColor.rgb = vColor;
        vec2 cloth = garment.xy*vec2(1.,1.37)+garment.z*vec2(.61,.43);
        vec4 thread = texture2D(fabric, cloth * vec2(1.9,1.2));
        float fuzz = thread.b-.5;
        float stitch = abs(fract(sewing.z)-.5);
        float seam = 1.-smoothstep(.006,.024+fwidth(sewing.z)*.6,stitch);
        float threadPhase = (garment.x+garment.z+garment.y)*1430.;
        float holes = smoothstep(.26,.74,cos(threadPhase))*(1.-smoothstep(.8,3.14,fwidth(threadPhase)));
        float close = 1.-smoothstep(4.,17.,vViewPosition.z);
        float nap = mix(fuzz,thread.a-.5,.21);
        float twill = sin((cloth.y+cloth.x*.62)*2370.) * (1.-smoothstep(.003,.008,fwidth(cloth.y)));
        float wear = texture2D(fabric,cloth*.34).b-.5;
        float relief = .63*nap + .046*twill - .37*seam;
        diffuseColor.rgb *= max(.18,1.+close*(relief+.47*wear-.24*seam*holes));
        if (sewing.y > 1.5) diffuseColor.rgb += vec3(.052,.039,.021)*seam*holes*close;
        if (garment.y < -.813) {
          float scuff = smoothstep(.08,.26,wear+nap*.49)*smoothstep(.087,.19,garment.z);
          diffuseColor.rgb += vec3(.034,.031,.028)*scuff;
        }`)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(sewing.x + nap*.26,.24,.98);`)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal = normalize(normal - vec3(dFdx(relief),dFdy(relief),0.)*.32*close);`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);
        outgoingLight += diffuseColor.rgb * (.26 + rim*.44) * vec3(.87,.95,1.12);
        outgoingLight += vec3(.018,.021,.027)*rim*daylight;
        #include <opaque_fragment>`);
  };
  return material;
}

const materials = coats.map(clothing);
const smooth = (a,b,x) => ease(T.MathUtils.clamp((x-a)/(b-a),0,1));
const square = v => Math.sign(v)*Math.pow(Math.abs(v),.68);
const crease = t => Math.exp(-t*t);

// A closed run of cross sections shares normals all the way around each
// ring. The last two values, when present, are occlusion and stitch phase.
export function rings(rows,segments,point) {
  const positions = [], indices = [], shading = [];
  for (const [j,row] of rows.entries()) for (let i=0; i<segments; i++) {
    const a = i*TAU/segments;
    const [x,y,z,light=1,seam=0] = point(row,Math.sin(a),Math.cos(a),a);
    positions.push(x,y,z);
    shading.push(light,seam);
    if (!j) continue;
    const u = (j-1)*segments+i, v = (j-1)*segments+(i+1)%segments;
    indices.push(u,v,v+segments,u,v+segments,u+segments);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.userData.shading = shading;
  return g;
}

export function tube(points,radius,steps = points.length*2,sides = 5) {
  const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return new T.TubeGeometry(path,steps,radius,sides);
}

// Bind whole panels to the same skeleton. A cuff follows the forearm,
// while the rows on both sides of a joint interpolate between bones.
function outfit(style,near,crew) {
  const pieces = [], puff = style===1;
  function panel(g,tint,roughness,bone,next=bone,weight,dyed=0) {
    const p = g.attributes.position, count = p.count, color = new T.Color(tint);
    const colors = [], finish = [], joints = [], weights = [];
    const { shading } = g.userData;
    for (let i=0; i<count; i++) {
      const y = p.getY(i);
      const upper = rest[bone][1]===shoulder && y>.39;
      const w = upper ? smooth(.39,.525,y) : weight ? weight(y) : 0;
      const light = shading ? shading[i*2] : 1;
      joints.push(bone,upper ? 1 : next,0,0);
      weights.push(1-w,w,0,0);
      colors.push(color.r*light,color.g*light,color.b*light);
      finish.push(roughness,dyed,shading ? shading[i*2+1] : 0);
    }
    g.deleteAttribute('uv');
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(finish,3));
    g.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    pieces.push(g);
  }
  const rows = (lo,hi,n) => Array.from({length:n+1},(_,j)=>mix(lo,hi,j/n));
  const chest = (g,tint=white,roughness=puff ? .71 : .87) =>
    panel(g,tint,roughness,0,1,y=>smooth(-.08,.25,y),1);
  const fabric = (y,a,sleeve) => {
    const phase = (y+(sleeve ? .073 : .049)+.005*Math.sin(a*2+y*8)+.005*Math.cos(a*3-y*4))*(sleeve ? 9.2 : 9.7);
    const seam = Math.abs(Math.sin(PI*phase)), quilt = puff ? Math.sqrt(seam) : 0;
    const fold = Math.sin(86*y+3.2*Math.sin(2*a+4*y))+.48*Math.sin(143*y-4*a);
    const bunch = .42+crease((y-(sleeve ? elbow : .05))/.082)+(sleeve ? .59*crease((y+.047)/.057) : 0);
    return [.0032*fold*bunch + .009*quilt, .88+.1*fold*bunch+(puff ? .16*quilt-.25*(1-seam)**4 : 0),
      puff ? phase+.5 : 0];
  };
  const jacket = (y,s,c,a) => {
    const [r,l,seam] = fabric(y,a,false);
    const waist = crease((y-.12)/.133), taper = smooth(.455,.545,y);
    const width = .188-.015*waist+.011*crease((y-.394)/.1)-.108*taper;
    const depth = .138-.013*waist-.055*taper;
    const hem = smooth(-.079,-.052,y), zip = crew ? 0 : crease(s/.077)*Math.max(0,c);
    return [s*(width+r-.008*(1-hem)),y-.015*s*s*taper,
      c*(depth+r-.007*zip)+.009*crease((y-.297)/.117),l*(.68+.32*hem)*(.99-.24*zip-.24*Math.abs(s)**6),seam];
  };
  chest(rings(rows(-.077,.538,near ? 60 : 19),near ? 32 : 14,jacket));
  const trim = 0xb4b0a8;
  chest(rings([[-.082,.161,.117],[-.077,.188,.136],[-.068,.189,.137],[-.049,.19,.135],[-.046,.177,.123]],
    26,([y,w,d],s,c)=>[w*s,y,d*c]),trim);
  const collar = crew ? [[.487,.121,.098],[.511,.108,.096],[.554,.091,.086],[.562,.078,.076],[.539,.045,.04]] :
    [[.437,.148,.113],[.48,.133,.112],[.53,.114,.11],[.577,.115,.11],[.59,.108,.1],[.579,.092,.087],[.496,.061,.054]];
  chest(rings(collar,near ? 36 : 16,([y,w,d],s,c)=>[s*w,y-(crew ? .027 : .064)*Math.max(0,c)**4,
    c*d+.006,.89-.16*c,crew ? 0 : .5+(y-.561)*16]),0xe4e0d9);
  if (!crew) {
    const zip = rows(-.078,.524,near ? 50 : 15).map(y=>{
      const z = jacket(y,0,1,0)[2];
      return [0,y,Math.max(.118,z+.003)];
    });
    chest(tube(zip,.007,zip.length),0x61594e);
    if (near) {
      chest(tube(zip.map(([x,y,z])=>[x,y,z+.006]),.0023,zip.length),0xd2c9b5,.38);
      panel(new T.BoxGeometry(.011,.032,.009).rotateZ(-.21).translate(.002,.488,zip.at(-2)[2]+.008),0x746c62,.4,1);
      for (const k of sides) {
        const pocket = rows(0,1,15).map(t=>{
          const a = k*(.89-.37*t);
          const [x,y,z] = jacket(.038+.113*t,Math.sin(a),Math.cos(a),a);
          return [x,y,z+.002];
        });
        chest(tube(pocket,.0055,15),0x736e65);
        if (style===3) {
          chest(new T.BoxGeometry(.1,.092,.016).rotateY(k*.36).translate(k*.093,.306,.123),0xe3e4e1);
          chest(new T.BoxGeometry(.105,.028,.022).rotateY(k*.36).translate(k*.093,.352,.13),0xdadcd9);
        }
      }
    }
  }
  panel(rings([[-.117,.055,.044],[-.068,.148,.101],[-.021,.155,.108],[.035,.143,.098]],18,
    ([y,w,d],s,c)=>[w*s,y,d*c-.004,.68]),pants[style],.9,0);
  for (const k of sides) {
    const thigh = leg(k), calf = thigh+1, foot = thigh+2, arm = thigh+3;
    const x = .19*k;
    panel(rings(rows(wrist-.006,shoulder+.066,near ? 54 : 18),near ? 18 : 10,(y,s,c,a)=>{
      const [r,l,seam] = fabric(y,a,true);
      const cap = Math.max(0,(y-shoulder+.016)/.082);
      const radius = (.046+.024*smooth(wrist,.38,y)+r)*Math.sqrt(Math.max(0,1-cap*cap));
      return [x+s*radius-.067*k*cap*cap,y-.018*cap,c*radius*1.04,l*(1-.25*Math.max(0,-k*s)),seam];
    }),white,puff ? .7 : .86,arm,arm+1,y=>smooth(elbow+.067,elbow-.067,y),1);
    panel(rings([[-.019,.018],[-.017,.038],[-.013,.05],[.015,.052],[.023,.047]],16,
      ([y,r],s,c)=>[x+r*s,wrist+y,r*c]),trim,.85,arm+1,arm+1,null,1);

    const u = k*.09;
    panel(rings(rows(ankle-.036,.039,near ? 68 : 25),near ? 18 : 10,(y,s,c,a)=>{
      const t = (y-ankle)/-ankle;
      const thighSize = smooth(.43,.91,t), shin = crease((t-.34)/.149);
      const folds = .43+1.04*crease((t-.49)/.065)+1.3*crease((t-.065)/.095);
      const ripple = Math.sin(t*83+Math.sin(2*a-t*7)*2.7) + .58*Math.cos(t*151+a*4);
      const r = (style===2 ? .052 : .059)+.028*thighSize+.009*shin+.0034*ripple*folds-.047*smooth(-.15,.04,y);
      const seam = crease(c/.095), fade = crease((t-.52)/.105)*Math.max(c,0);
      const wear = puff ? .58*fade+.24*Math.cos(a*2)*Math.sin(t*PI) : 0;
      return [u+s*r,y,c*(r+.009+.011*thighSize)-shin*.012,
        .89+wear+.106*ripple*folds-.29*seam-.32*thighSize*Math.max(0,-s*k),.5+.46*c];
    }),pants[style],.87,thigh,calf,y=>smooth(knee+.09,knee-.09,y),puff ? 2 : 0);
    if (near && style===3) {
      panel(new T.BoxGeometry(.02,.143,.116).translate(k*.17,-.245,.002),0x383431,.86,thigh);
      panel(new T.BoxGeometry(.024,.036,.119).translate(k*.171,-.183,.002),0x53483e,.82,thigh);
    }
    const shoe = profile => rings(profile,near ? 24 : 12,([y,w,d,z],s,c)=>{
      const toe = square(c);
      return [u+square(s)*w*(1+.11*toe),ankle-sole+y, z+d*toe,.81+.18*s];
    });
    panel(shoe([[0,0,0,.052],[0,.055,.136,.052],[.008,.06,.143,.052],[.026,.06,.143,.052],[.031,.058,.141,.052]]),
      style===1 ? 0x323235 : 0x6d6c69,.9,foot);
    panel(shoe([[.025,.059,.14,.052],[.049,.059,.137,.05],[.064,.055,.127,.04],
      [.079,.052,.089,.009],[.114,.052,.067,-.005],[.123,.046,.062,-.005]]),black,.64,foot);
    if (near) {
      for (let i=0; i<5; i++) {
        const y = ankle+.022-i*.009, z = .057+i*.014;
        panel(tube([[u-.038,y-.012,z],[u,y,z+.006],[u+.038,y-.012,z+.012]],.0032,5),0x666362,.79,foot);
      }
      panel(tube([[u+k*.054,ankle-.031,-.074],[u+k*.061,ankle-.032,.027],
        [u+k*.061,ankle-.041,.12],[u+k*.043,ankle-.04,.171]],.002),0x534e4b,.8,foot);
      panel(tube([[u+k*.059,ankle-.034,-.038],[u+k*.057,ankle+.006,.018],
        [u+k*.049,ankle+.012,.053]],.006),0x414043,.74,foot);
    }
  }
  return keep(mergeGeometries(pieces));
}

const outfits = [];
export function dress(mesh,id,near) {
  const style = id%4, crew = id%3===2;
  const key = style+(near ? 4 : 0)+(crew ? 8 : 0);
  mesh.geometry = outfits[key] ??= outfit(style,near,crew);
  mesh.material = materials[id%materials.length];
}

export function newRider(parent) {
  const mesh = new T.SkinnedMesh();
  mesh.name = 'Commuter';
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0,.89,0),1.17);
  mesh.castShadow = mesh.receiveShadow = true;
  const bones = rest.map(()=>new T.Bone());
  mesh.add(...bones);
  mesh.bind(new T.Skeleton(bones,inverse),new T.Matrix4());
  parent.add(mesh);
  return mesh;
}
