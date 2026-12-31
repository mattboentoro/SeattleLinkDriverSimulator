import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, TAU, keep, mix, random, unlit } from './gfx.js';
import { detail } from './surfaces.js';
import { reflectionLight, reflective, sunDirection } from './daylight.js';
import { rings, sides, tube } from './rider-model.js';
import heads from './rider-meshes.json' with { type: 'json' };

export const portraits = keep(new T.Texture());
portraits.colorSpace = T.SRGBColorSpace;
portraits.anisotropy = 4;
export const cloth = keep(new T.MeshStandardMaterial({roughness:.83}));
cloth.onBeforeCompile = shader => {
  shader.uniforms.grain = {value:detail};
  shader.vertexShader = `varying vec3 weave;\n${shader.vertexShader}`
    .replace('#include <begin_vertex>','#include <begin_vertex>\n weave = position;');
  shader.fragmentShader = `varying vec3 weave; uniform sampler2D grain;\n${shader.fragmentShader}`
    .replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      float nap = texture2D(grain, (weave.xy + weave.z*vec2(.63,.36)) * 1.8).b-.5;
      diffuseColor.rgb *= 1.+nap*.79;
      normal = normalize(normal-vec3(dFdx(nap),dFdy(nap),0.)*.3);`)
    .replace('#include <opaque_fragment>', `
      float rim = pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
      outgoingLight += diffuseColor.rgb*(.24+rim*.52)*vec3(.87,.95,1.12);
      #include <opaque_fragment>`);
};
const hair = keep(new T.MeshStandardMaterial({vertexColors:true, roughness:.62, side:T.DoubleSide}));
const lenses = keep(reflective(new T.MeshPhongMaterial({shininess:96,specular:0x656973}),.087));
const black = 0x151619, steel = 0x636767, white = 0xffffff;
const skinTones = [0xb47b5d,0xd5997c,0x784b35,0xc98b63,0x995d41,0xe6b69a,0x704432];
const hairTones = [0x2b201d,0x281d19,0x765739,0x191719,0x837b71,0x35231d];
const packs = [0x27282d,0x2d384b,0x30312c];
const local = new T.Matrix4(), turn = new T.Matrix4(), euler = new T.Euler();
const rounded = keep(new RoundedBoxGeometry(1,1,1,1,.146));
const ball = keep(new T.SphereGeometry(1,12,9));
const tones = [0xe3c5b6,0xe5d8c6,0xffefdf,0xeccbb8,0xc79174,white,white].map((c,i)=>
  new T.Color(c).multiplyScalar(i===6 || i===2 ? 1.5 : 1));

// A warm, wrapped diffuse lobe approximates light travelling through skin.
// Retain the simulator's shadowed directional light and cool sky fill.
function skin(map=null) {
  const m = keep(new T.MeshStandardMaterial({map,roughness:.62,vertexColors:!!map}));
  m.onBeforeCompile = shader => {
    shader.uniforms.sunward = {value:sunDirection};
    shader.uniforms.grain = {value:detail};
    shader.uniforms.daylight = reflectionLight;
    shader.vertexShader = `varying vec3 skinPoint;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n skinPoint = position;');
    shader.fragmentShader = `varying vec3 skinPoint;
      uniform sampler2D grain;
      uniform vec3 sunward;
      uniform float daylight;
      ${shader.fragmentShader}`
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec2 p = skinPoint.xy+vec2(.73,.45)*skinPoint.z;
        float pore = texture2D(grain,p*2.7).b-.5;
        float flush = texture2D(grain,p*.74).r-.5;
        diffuseColor.rgb *= 1.+pore*.26+vec3(.05,.26,.28)*flush;
        #ifdef USE_MAP
          vec2 swatch = (floor(vMapUv*2.)+vec2(.647,.595))*.5;
          float neck = smoothstep(.092,.14,-skinPoint.y);
          diffuseColor.rgb = mix(diffuseColor.rgb,vColor*texture2D(map,swatch).rgb*.73,neck);
          diffuseColor.rgb *= 1.-.37*smoothstep(.142,.204,-skinPoint.y);
          float cheek = 1.-smoothstep(.014,.039,abs(abs(skinPoint.x)-.039)+abs(skinPoint.y+.028));
          diffuseColor.rgb *= vec3(1.,.955,.933)+vec3(.08,-.052,-.043)*cheek;
        #endif
        normal = normalize(normal-vec3(dFdx(pore),dFdy(pore),0.)*.18);`)
      .replace('#include <opaque_fragment>', `
        vec3 L = mat3(viewMatrix)*sunward;
        float rim = pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);
        float wrap = saturate((dot(normal,L)+.6)/1.6);
        float through = daylight*rim*saturate(-dot(normal,L));
        outgoingLight += diffuseColor.rgb*(vec3(.23,.27,.33)
          + vec3(.31,.19,.12)*wrap + vec3(.48,.13,.04)*through);
        #include <opaque_fragment>`);
  };
  return m;
}
const face = skin(portraits), flesh = skin();

function headMesh(shape,near,beard) {
  const g = new T.BufferGeometry(), points = heads.shapes[shape], uv = [], indices = [];
  for (let i=0; i<heads.uv.length; i+=2)
    uv.push((shape%2+heads.uv[i]/768)/2,1-(Math.floor(shape/2)+heads.uv[i+1]/1536)/2);
  const vertex = i => near ? heads.index[i] : heads.distant[heads.index[i]];
  for (let i=0; i<heads.index.length; i+=3) {
    const a = vertex(i), b = vertex(i+1), c = vertex(i+2);
    if (a!==b && b!==c && c!==a) indices.push(a,b,c);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.scale(.0001,.0001,.0001);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const tint = [];
  for (let i=0; i<points.length; i+=3) {
    const x = Math.abs(points[i]), y = points[i+1], z = points[i+2];
    const edge = -852+.82*x+24*Math.cos(x*.18);
    const stubble = beard && y<edge && y>-1270 && z>-524 && z>-.85*x;
    const shade = stubble ? .23 : 1-.28*Math.max(0,-g.attributes.normal.getY(i/3));
    tint.push(shade,shade,shade);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  return keep(g);
}

const headMeshes = [];
const eyes = keep(rings([[-.012,.006],[.004,.015],[.012,.01],[.014,.0068],[.0142,.0063],
  [.0145,.0055],[.015,.003],[.0151,.0028],[.0153,0]],20,([z,r],s,c)=>[s*r,z,c*r]).rotateX(PI/2));
const eyeColor = [];
for (const tint of [0x44302c,0x98827b,0xc9b7a9,0xd9ccc0,0x211818,0x493225,0x332019,0x100e10,0x151315])
  for (let i=0; i<20; i++) eyeColor.push(...new T.Color(tint).toArray());
eyes.setAttribute('color',new T.Float32BufferAttribute(eyeColor,3));
const cornea = keep(new T.MeshStandardMaterial({vertexColors:true,roughness:.24}));
const brows = sides.map(k=>keep(rings(Array.from({length:17},(_,i)=>i/16),8,(t,s,c)=>{
  const arc = Math.sin(PI*t), w = (.0021+.0011*arc)*(1-t**3);
  return [(.012+.046*t)*k,.013+.006*arc-k*w*s,.023-.014*t*t*t+.0018*c];
})));

// A fitted hairline around the temples, ears and nape. The short curls
// and swept locks follow the scalp, including when the rider nods.
function hairstyle(style,near) {
  const short = style===0, long = style===2, underCap = style===3;
  const rand = random(624+style);
  const coords = (a,t,extra=0) => {
    const c = Math.cos(a), s = Math.sin(a);
    const front = Math.max(0,c);
    const fade = short ? .019*(1-front) : 0;
    const hairline = .011+fade+.053*Math.min(1,front**1.8*1.24)-.074*Math.max(0,-c)
      -.027*Math.exp(-((front-.38)**2)/.009)+.003*Math.cos(7*a);
    const phi = mix(Math.asin(hairline/.12),PI/2,t);
    const sweep = short || underCap ? 0 : .025*front*Math.sin((t+.16)*PI)*(1-.69*s);
    const wave = short ? .003*Math.sin(31*a+29*t)*Math.cos(46*t-9*a) : .002*Math.cos(a*15+9*t);
    const taper = .018*Math.max(0,1-t*6)**2;
    const crop = short ? .011*Math.max(0,-c)*(1-t) : 0;
    const r = wave+extra+(underCap ? 0 : .008+.003*t)+sweep-taper-crop;
    const flow = Math.cos(phi), fall = long ? .146*(1-t)**3*Math.max(0,.37-c) : 0;
    const crown = short ? .007*Math.sin(PI*t)**2 : 0;
    const height = short ? .113 : .12;
    return [(r+.079+crown)*s*flow,(height+r)*Math.sin(phi)-fall,-.077+(.11+r+crown)*c*flow-.22*fall];
  };
  const pos = [], shades = [], indices = [];
  function strip(points,cols,base) {
    const first = pos.length/3;
    for (let j=0; j<points.length; j++) {
      pos.push(...points[j]);
      const f = base*(.82+.35*rand());
      shades.push(f,f,f);
      if (j<cols || !(j%cols)) continue;
      const b = first+j;
      indices.push(b-cols-1,b-cols,b,b-cols-1,b,b-1);
    }
  }
  const nx = near ? 64 : 22, ny = near ? 22 : 8;
  const scalp = [];
  for (let j=0; j<=ny; j++) for (let i=0; i<=nx; i++) scalp.push(coords(i*TAU/nx,j/ny));
  strip(scalp,nx+1,.73);
  if (near && !underCap) for (let i=0; i<(short ? 720 : 560); i++) {
    const a = TAU*rand(), t = rand()*.9, width = .006+rand()*.015;
    const length = short ? .037+rand()*.088 : .15+rand()*.34;
    const points = [], drift = short ? .081 : long ? .08 : .72;
    for (let j=0; j<=5; j++) {
      const f = j/5, u = a+drift*f+.034*Math.sin(f*PI*(short ? 2 : 1)), v = Math.min(.999,t+f*length);
      const y = -.0005+Math.sin(PI*f)*(short ? .005 : .006);
      for (const k of sides) points.push(coords(u+k*width*(1-f*.94),v,y));
    }
    strip(points,2,.53+2.02*rand());
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return keep(g);
}
const styles = [];
const crown = [[.013,.84],[.015,1],[.023,1],[.034,.996],[.066,.976],[.103,.84],[.124,.56],[.132,.21],[.133,0]];
const cap = keep(rings(crown,36,([y,r],s,c,a)=>[s*.092*r,y+.009*c*r,-.077+c*.121*r*(1-.014*Math.cos(6*a))]));
const visor = keep(rings([[0,0,0],[0,.071,.054],[.002,.088,.064],[.007,.088,.064],[.009,.071,.054],[.009,0,0]],36,
  ([y,w,d],s,c)=>[s*w,.024+y-.023*(s*w/.088)**2-.095*d*c,.041+d*c]));
const lens = keep(rings([[-.003,.021,.012],[0,.027,.017],[.003,.026,.016],[.006,.014,.011],[.007,0,0]],
  24,([z,w,h],s,c)=>[w*Math.sign(s)*Math.abs(s)**.79*(1-.19*c),z,Math.sign(c)*Math.abs(c)**.79*h]).rotateX(PI/2));
const bridge = keep(tube([[-.012,0,0],[0,.004,.002],[.012,0,0]],.0027,6));

export function head(b,spine,id,time,reading,near) {
  const tone = id%7, hat = tone===1, dark = tone===6 || tone===2;
  const long = !hat && id%3===0, shape = dark ? 0 : long ? 3 : tone===3 || tone===4 ? 2 : 1;
  const style = hat ? 3 : long ? 2 : dark || id%3===1 ? 0 : 1;
  const color = dark ? 0x171518 : hairTones[id%hairTones.length];
  const look = (.139-.105*reading)*Math.sin(time*.59+id*3);
  const nod = .012+.361*reading+.019*Math.sin(time*.87+id);
  local.copy(spine).multiply(turn.makeTranslation(0,.601-.016*reading,.006))
    .multiply(turn.makeRotationFromEuler(euler.set(nod,look,-look*.15,'YXZ')))
    .multiply(turn.makeTranslation(0,.127,.091));
  b.transform = local;
  const beard = !hat && id%3===1 && id%5===4;
  const key = shape*2+Number(near)+(beard ? 8 : 0), cut = style*2+Number(near);
  const mesh = headMeshes[key] ??= headMesh(shape,near,beard);
  const locks = styles[cut] ??= hairstyle(style,near);
  b.layer(face).add(mesh,0,0,0,1,1,1,tones[tone]);
  b.layer(hair).add(locks,0,0,0,1,1,shape===3 ? .95 : 1,color);
  if (long) b.layer(hair).add(styles[0] ??= hairstyle(0,false),0,0,0,.97,.95,.98,color);
  if (style===1 && id%2) b.add(ball,0,.046,-.182,.047,.044,.049,color);
  if (hat) {
    b.add(cap,0,0,0,1,1,1,0x1e314a);
    b.add(visor,0,0,0,1,1,1,0x1a2b46);
    b.add(ball,0,.133,-.077,.007,.003,.007,0x25344b);
  }
  const glass = id%4===2;
  if (glass) b.add(bridge,0,.008,.035,1,1,1,black);
  for (const k of sides) {
    const x = k*(shape===3 ? .0288 : .0293);
    if (near) {
      b.layer(cornea).add(eyes,x,-.0015,0,1,1,1,white,.073+reading*.29);
      b.add(brows[k<0 ? 0 : 1],0,0,0,1,1,1,dark ? 0x321e19 : color);
    }
    if (glass) {
      b.add(lens,k*.035,.001,.029,1.1,1.14,1,black,0,k*.16);
      b.layer(lenses).add(lens,k*.035,.001,.032,1,1,1,0x18181d,0,k*.16);
      b.rod([k*.064,.011,.023],[k*.076,.005,-.082],.0038,black);
    }
  }
}

const bagPanel = keep(rings([[.027,0,0],[.028,.116,.057],[.048,.147,.078],[.083,.153,.085],
  [.3,.15,.085],[.391,.143,.082],[.447,.11,.065],[.479,.061,.046],[.486,0,0]],28,
  ([y,w,d],s,c)=>[w*Math.sign(s)*Math.abs(s)**.66,y,d*Math.sign(c)*Math.abs(c)**.66]));
const bagZip = keep(tube([[-.155,.14,0],[-.154,.335,0],[-.126,.44,0],[0,.485,0],
  [.126,.44,0],[.154,.335,0],[.155,.14,0]],.0055,28));
const handle = keep(tube([[-.044,.47,.009],[-.031,.507,0],[.031,.507,0],[.044,.47,.009]],.009,12));
const hood = keep(rings([[.313,.023,.014],[.337,.078,.04],[.392,.097,.054],
  [.411,.101,.05],[.424,.113,.061],[.471,.128,.072],[.504,.13,.063],[.521,.114,.051],
  [.517,.098,.035],[.449,.069,.024],[.405,0,0]],24,([y,w,d],s,c,a)=>
  [w*s,y+.026*s*s+.004*Math.cos(5*a),-.128+c*d+.24*(y-.41)]));
const straps = sides.map(k=>{
  const path = new T.CatmullRomCurve3([[.103,.411,-.172],[.11,.501,-.077],[.126,.523,.022],
    [.139,.463,.097],[.157,.344,.103],[.166,.241,.085],[.175,.142,.036],[.146,.132,-.147]]
    .map(([x,y,z])=>new T.Vector3(x*k,y,z)));
  return keep(rings(Array.from({length:37},(_,i)=>i/36),10,(t,s,c)=>{
    const p = path.getPointAt(t), d = path.getTangentAt(t);
    const width = t<.64 ? .026 : .014;
    return [p.x+s*width,p.y-c*d.z*.01,p.z+c*d.y*.01];
  }));
});

export function luggage(b,spine,id,time,walk,sitting) {
  b.transform = spine;
  if (id%5>=3) {
    if (id%2===0) b.add(hood,0,0,0,1,1,1,0x252a30);
    return;
  }
  if (sitting) return;
  const pack = packs[id%5];
  for (const k of sides) {
    b.add(straps[k<0 ? 0 : 1],0,0,0,1,1,id%4===1 ? 1.08 : 1,pack);
    b.box(k*.163,.266,.096,.05,.031,.022,steel,.15,k*.53);
    b.box(k*.163,.266,.098,.032,.016,.024,black,.15,k*.53);
  }
  local.copy(spine).multiply(turn.makeTranslation(0,.417,-.199))
    .multiply(turn.makeRotationX(-.027+.047*walk*Math.cos(time*8)))
    .multiply(turn.makeTranslation(0,-.417,0));
  b.transform = local;
  b.add(bagPanel,0,0,0,1,1,1,pack);
  b.add(bagZip,0,0,0,1,1,1,black);
  b.add(handle,0,0,0,1,1,1,black);
  b.box(-.154,.292,0,.009,.043,.009,steel,0,0,-.15);
  b.add(rounded,0,.184,-.092,.246,.224,.079,pack);
  b.box(0,.254,-.132,.221,.009,.008,black);
  b.box(.087,.239,-.138,.009,.033,.008,steel);
  for (const k of sides) b.add(rounded,k*.144,.137,0,.051,.18,.118,0x202127);
}

export const gripWrist = heads.hand.wrist;
function hands(pose) {
  return sides.map(k=>{
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position',new T.Float32BufferAttribute(pose,3));
    mesh.scale(k*.0001,.0001,.0001);
    mesh.setIndex(k<0 ? heads.hand.index.slice().reverse() : heads.hand.index);
    mesh.computeVertexNormals();
    return keep(mesh);
  });
}
const relaxed = hands(heads.hand.relaxed), holding = hands(heads.hand.grip);

export function hand(b,id,k,matrix,grip,near) {
  const skin = b.layer(flesh), tone = skinTones[id%7], side = k<0 ? 0 : 1;
  skin.transform = matrix;
  if (near) skin.add(grip ? holding[side] : relaxed[side],0,0,0,1,1,1,tone);
  else if (grip) skin.add(ball,k*.055,-.039,-.023,.035,.064,.044,tone,-.51);
  else skin.add(ball,-k*.012,-.065,0,.029,.083,.044,tone);
}

export function phone(b,id,matrix) {
  b.transform = matrix;
  b.add(rounded,0,0,0,.076,.153,.011,0x12151b);
  b.add(rounded,.019,.053,.006,.026,.033,.005,0x212632);
  for (const y of [.046,.06]) b.add(ball,.019,y,.009,.005,.005,.002,black);
  b.layer(unlit).box(0,0,-.006,.068,.141,.001,[0x91b3cd,0xc4d0db,0x8caad4,0xc1c4b8][id%4]);
}
