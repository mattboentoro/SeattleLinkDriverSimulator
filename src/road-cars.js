import * as T from 'three';
import { PI, mix } from './gfx.js';
import { backlight, flank, frontWindow, rearWindow, wheel, windshield } from './street-cars.js';
import { carArtwork, patch, roundedFace, vehicleTrim } from './vehicle-trim.js';

const rubber = 0x171b20, trim = 0x30363b, silver = 0xbac2cd, white = 0xfefefe;
const copper = 0xf1ab35, red = 0xc61323;
const { smoothstep } = T.MathUtils;

// Metres, with the nose at -Z. The four glass stations are the windshield
// foot and header, rear header and backlight foot. The belt heights follow
// the nose, front and rear of the cabin, and the tail.
const crosstrek = {
  length:4.48, width:1.8, roof:1.548, base:.222, axles:[-1.34,1.33], tire:.355,
  glass:[-1.098,-.325,1.303,1.903], post:.068, belt:[.861,.937,1.083,1.062],
  sheet:0, plate:[188,109], rim:0,
  colors:[0x487b9f,0x4e6052,0x9ca7af,0xf1f2ee,0x24292e,0x50555b,0xb52e33]
};
const crv = {
  length:4.695, width:1.866, roof:1.677, base:.205, axles:[-1.401,1.299], tire:.373,
  glass:[-1.121,-.388,1.591,2.039], post:.063, belt:[.953,1.023,1.146,1.13],
  sheet:1, plate:[181,83], rim:1,
  colors:[0x384754,0x8b949d,0xf5f4eb,0x171b22,0x9c1b26,0xbec3c7,0x1c4783]
};
const civic = {
  length:4.674, width:1.801, roof:1.414, base:.143, axles:[-1.411,1.325], tire:.326,
  glass:[-1.032,-.143,.914,1.848], post:.165, belt:[.751,.882,.999,.982],
  sheet:2, plate:[166,98], rim:2,
  colors:[0x1557b8,0x818b95,0x13181e,0xb72028,0xeb6026,0xf5f5f2,0xbfc5c9]
};
const rav4 = {
  length:4.6, width:1.855, roof:1.651, base:.213, axles:[-1.356,1.334], tire:.365,
  glass:[-1.062,-.342,1.402,1.963], post:.097, belt:[.957,1.027,1.138,1.122],
  sheet:3, plate:[190,93], rim:2,
  colors:[0xa2afa7,0x566f89,0xf3f3ef,0xa41e2b,0xb3b9bf,0x4e525b,0x1c252b]
};
const tacoma = {
  length:5.41, width:1.953, roof:1.873, base:.323, axles:[-1.773,1.577], tire:.404,
  glass:[-1.324,-.692,.735,.931], post:-.167, belt:[1.156,1.221,1.285,1.285],
  sheet:4, plate:[188,215], rim:3,
  colors:[0xcf3c2a,0x897359,0x527797,0x232529,0x515b61,0xb6bbc0,0xeeeeeb]
};
const f150 = {
  length:5.885, width:2.029, roof:1.945, base:.325, axles:[-1.981,1.712], tire:.404,
  glass:[-1.476,-.817,.875,1.063], post:-.171, belt:[1.231,1.305,1.353,1.353],
  sheet:5, plate:[207,217], rim:3,
  colors:[0x1d436e,0x585f68,0x9d202d,0xecefeb,0x121619,0xb9bfc1,0x827b71]
};
const challenger = {
  length:5.027, width:1.923, roof:1.465, base:.149, axles:[-1.568,1.384], tire:.361,
  glass:[-.854,-.201,.853,1.632], post:.486, belt:[.899,.979,1.091,1.036],
  sheet:6, plate:[180,166], rim:1,
  colors:[0xf4b51a,0xeb5518,0x573373,0xc21525,0x15181e,0x52616e,0xecece5]
};

export const roadCars = {
  'Subaru Crosstrek':crosstrek, 'Honda CR-V':crv, 'Honda Civic':civic, 'Toyota RAV4':rav4,
  'Toyota Tacoma':tacoma, 'Ford F-150':f150, 'Dodge Challenger':challenger
};

// Use the same cross-section for the pillars, roof, door glass and the
// inner edge of each deck. Rounded headers keep the highlights continuous.
function cabin({ part,box,shell,body },car,near,belt,half,cols) {
  const { glass:[foot,brow,header,back],post,roof } = car;
  const pickup = car===tacoma || car===f150, coupe = car===challenger;
  const hatch = !pickup && !coupe && car!==civic;
  const { tube } = vehicleTrim(part);
  const rows = near ? 10 : 3;
  const rail = pickup ? .125 : hatch ? .161 : .207;
  const crown = pickup ? .043 : .06, slope = car===civic ? .081 : pickup ? .016 : .04;
  const front = t => mix(foot,brow,t)-.117*(t-t**7);
  const rear = t => mix(back,header,t)+(pickup ? .071 : .128)*(t-t**7);
  const roofColor = car===rav4 ? rubber : body;
  const point = (x,t,s) => {
    const z = mix(front(t),rear(t),s), round = 1-x*x;
    const width = half-rail*(.67*t+.33*t**7);
    const y = mix(belt(z)+.021*round,roof-crown*x*x-slope*(2*s-1)**2,t);
    return [x*width,y,z+round*mix(-.157,pickup ? .038 : .113,s)*(1-.51*t)];
  };
  const side = (k,z,t,d) => {
    const p = point(k,t,(z-front(t))/(rear(t)-front(t)));
    p[0] += k*d;
    return p;
  };
  part(patch(cols,near ? 8 : 2,(u,v)=>point(2*u-1,1,1-v)),roofColor,.115);
  for (const k of [-1,1]) {
    const s = k<0 ? 0 : 1;
    part(patch(cols,rows,(u,v)=>point(k*(2*u-1),v,s)),roofColor,.105);
    const screen = (x,t,d) => {
      const p = point(x,t,s);
      p[2] += k*d;
      return p;
    };
    const pane = patch(near ? 16 : 6,near ? 8 : 3,(u,v) => {
      const x = k*(2*u-1)*(.937-.052*(2*v-1)**8);
      return screen(x,.063+.854*v,near ? .012 : .026);
    });
    part(carArtwork(pane,k<0 ? windshield : backlight),k>0 && hatch ? 0x99a2aa : white,.206);
    if (near && k<0) for (const x of [-1,1])
      tube(screen(.8*x,.113,.033),screen(.044*x,.139,.034),.012,rubber);
    if (near && k>0 && hatch) tube(screen(.04,.137,.034),screen(.671,.187,.034),.014,rubber);
    if (k>0 && (pickup || hatch)) {
      const [x,y,z] = screen(0,.959,.022);
      box(x,y,z,.284,.034,.028,red,-.41);
    }

    const across = u => k<0 ? u : 1-u;
    part(patch(near ? 6 : 3,rows,(u,v)=>point(k,v,across(u))),roofColor,.104);
    const border = (v,edge) => {
      const t = .086+v*.804;
      const radius = .024*(1-v)**6+.066*v**9;
      const a = front(t)+.088+radius;
      const b = rear(t)-(coupe ? .247 : hatch ? .191 : .108)-radius;
      const z = post+.046*t, quarter = mix(z,b,car===civic ? .745 : .657);
      const kick = car===rav4 ? .34*(1-v)**2 : hatch ? .16*(1-v)**4 : 0;
      return [a,z-.048,z+.048,quarter-.023,quarter+.023,b-kick][edge];
    };
    const panes = [[0,1,frontWindow],[1,2]];
    if (pickup || coupe) panes.push([2,5,rearWindow]);
    else panes.push([2,3,rearWindow],[3,4],[4,5]);
    for (const [a,b,tile] of panes) {
      const pane = patch(tile ? near ? 6 : 2 : 1,rows,(u,v) => {
        const f = across(u);
        const drop = car===f150 && a===0 ? .107*(1-smoothstep(f,.19,.39))*(1-v) : 0;
        return side(k,mix(border(v,a),border(v,b),f),.086+v*.804-drop,near ? .009 : .022);
      });
      if (tile) part(carArtwork(pane,tile),a && hatch ? 0xb3bbc5 : white,a ? .155 : .193);
      else part(pane,a===4 ? 0x17212b : rubber,a===4 ? .154 : .052);
    }
    if (near) {
      for (const v of [0,1]) {
        const color = car===crv || car===civic || car===rav4 && v ? silver : rubber;
        part(patch(20,1,(u,f) => {
          const z = mix(border(v,0),border(v,5),across(u));
          const step = !v && car===f150 ? .107*(1-smoothstep(z,foot+.35,foot+.59)) : 0;
          return side(k,z,.086+.804*v-step+.018*(f-.5),.016);
        }),color,.121);
      }
    }
    if (car===crv) {
      // Tall L-shaped tail lamps continue up the edges of the rear glass.
      for (const [span,shade] of [[.083,0x541826],[.042,0xee2235]]) {
        part(patch(2,near ? 10 : 3,(u,v) => {
          const p = point(k*(.957-.109*(1-v)**6)+(u-.5)*span,.851*v,1);
          p[2] += .028-span*.1;
          return p;
        }),shade,-.36);
      }
    }
    if (hatch) {
      const a = point(k*.88,1,.117), b = point(k*.88,1,.896);
      const lift = car===crosstrek ? .066 : .035;
      for (const p of [a,b]) {
        p[1] += lift;
        box(p[0],p[1]-lift/2,p[2],.075,lift+.031,.156,car===crosstrek ? copper : rubber,.089);
      }
      tube(a,b,.026,trim);
    }
    const size = pickup ? 1.23 : 1, z = foot+.214, y = belt(z)+(pickup ? .106 : .068);
    const x = k*(car.width/2+.061*size);
    tube([k*(half-.02),y-.043,z+.037],[x,y,z],.026*size,rubber);
    const mirror = shell([[-.066,.081,-.036,.058,.029],[-.016,.121,-.087,.066,.058],
      [.051,.112,-.069,.063,.049],[.074,.072,-.037,.039,.028]],near ? 3 : 1);
    part(mirror.scale(size,size,size).translate(x,y,z),pickup || car===rav4 ? rubber : body,.105);
    if (near) {
      roundedFace(part,.192*size,.097*size,.033,x,y,z+.067*size,0x94a1b0,.34);
      box(x,y-.011,z-.086*size,.135,.012,.008,silver,-.13);
    }
  }
  if (hatch) {
    const z = header+.046;
    part(shell([[roof-.108,.674,z-.152,z+.093,.064],[roof-.053,.694,z-.146,z+.133,.061],
      [roof-.039,.608,z-.114,z+.109,.065]],near ? 4 : 1),roofColor,.109);
    box(0,roof-.092,z+.113,.286,.022,.023,red,-.38);
  }
  return (x,k) => point(x,0,k<0 ? 0 : 1);
}

function truckBed({ part,box,shell },car,near,half,join) {
  const front = car.glass[3]+.067, y = car.belt[3], floor = y-.477;
  const center = (front+join)/2, length = join-front, inner = half-.118;
  box(0,floor-.027,center,inner*2,.054,length,rubber);
  for (const z of [front,join])
    box(0,(y+floor)/2,z,half*2,y-floor,.11,trim);
  for (const k of [-1,1]) {
    box(k*(half-.059),(y+floor)/2,center,.118,y-floor,length,rubber);
    box(k*(half-.058),y+.005,center,.132,.032,length+.074,trim,.042);
    box(k*(half-.185),floor+.082,car.axles[1],.177,.167,1.02,trim);
    if (near) {
      const pipe = new T.CylinderGeometry(.049,.052,.405,12,1,true);
      part(pipe.rotateZ(PI/2).translate(k*(half-.144),.307,car.axles[1]+.697),silver,.145);
    }
  }
  if (near) for (let i=-7; i<=7; i++) box(i*.094,floor+.009,center,.047,.024,length-.13,trim);
  part(shell([[y,.866,join-.079,join+.141,.066],[y+.031,.843,join-.062,join+.123,.061]],near ? 4 : 1),rubber);
}

export function roadCar(model,name,{ near }) {
  const { part,box,shell,body,registration } = model, car = roadCars[name];
  const { length,width,base,axles,tire,glass:[front,,,back],belt:heights } = car;
  const pickup = car===tacoma || car===f150, sport = car===challenger;
  const suv = car===crosstrek || car===crv || car===rav4;
  const clad = suv || car===tacoma, square = car===rav4 || car===tacoma;
  const corner = sport ? .184 : pickup ? .239 : .299, join = length/2-corner;
  const w = width/2, half = w-.052, cols = near ? 24 : 12;
  const belt = z => z<front ? mix(heights[0],heights[1],(z+join)/(front+join)) :
    z>back ? mix(heights[2],heights[3],(z-back)/(join-back)) :
    mix(heights[1],heights[2],(z-front)/(back-front));
  const radius = (z,t) => {
    const distance = Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
    const waist = smoothstep(distance,.32,.81);
    const crease = .013*Math.exp(-560*(t-.824)**2)-.021*Math.exp(-91*(t-.345)**2);
    return w-.052*t**8-.048*(1-t)**6 + Math.sin(PI*t)*(crease+(.017-.044*waist));
  };
  const side = (k,z,y,d=0) => [k*(radius(z,(y-base)/(belt(z)-base))+d),y,z];
  const arch = tire+(pickup ? .112 : suv ? .066 : .038);
  const flare = car===tacoma || car===crosstrek ? .099 : car===rav4 ? .079 : car===crv ? .044 : .027;
  const steps = near ? 16 : 6, power = square ? .535 : car===crosstrek ? .791 : 1;
  const well = (z,i,out=0) => {
    const angle = PI*(i-1)/steps, r = arch+out;
    if (i===0 || i===steps+2) return [z+(i ? 1 : -1)*(r+.009),base];
    const c = Math.cos(angle);
    return [z-r*Math.sign(c)*Math.abs(c)**power,tire+r*Math.sin(angle)**power];
  };
  const edge = [[-join,base]];
  for (const z of axles) {
    for (let j=0; j<=steps+2; j++) edge.push(well(z,j));
    if (z<0) for (const p of [z+arch+.127,car.post,axles[1]-arch-.138]) edge.push([p,base]);
  }
  edge.push([join,base]);
  const shoulder = [-join,axles[0],front,car.post,axles[1],back,join];
  if (near) for (const z of axles) shoulder.push(z-.34,z+.34,z-.595,z+.595);
  shoulder.sort((a,b)=>a-b);
  const levels = near ? [1,.944,.877,.823,.73,.45,.32,.19,.084,0] : [1,.823,.31,0];
  const rim = [1026+256*car.rim,1794,252,252];
  box(0,base+.154,0,2*w-.49,.308,length-.344,rubber);
  for (const k of [-1,1]) {
    const along = u => k<0 ? u : 1-u;
    const panels = levels.map(t => t>=.823 ?
      shoulder.map(z=>side(k,z,mix(base,belt(z),t))) :
      edge.map(([z,low])=>side(k,z,mix(base,belt(z),t)+(low-base)*(1-t/.823))));
    part(flank(k,panels),body,.109);
    for (const z of axles) {
      wheel(part,k,z,w-.014,tire,rim,{ near },[.592,.683,.657,.578][car.rim]);
      const lip = (i,out) => well(z,k<0 ? i : steps+2-i,out);
      part(patch(steps+2,1,(u,v,i) => {
        const [p,y] = lip(i,0);
        return [k*mix(w-.238,radius(p,(y-base)/(belt(p)-base)),v),y,p];
      }),rubber);
      // Close the back of the wheel tub above the tire. The opposite
      // wheel opening must not show through a truck's raised suspension.
      part(patch(steps+2,1,(u,v,i) => {
        const [p,y] = lip(i,0);
        return [k*(w-.238),mix(base,y,v),p];
      }),rubber);
      part(patch(steps+2,near ? 4 : 1,(u,v,i) => {
        const [p,y] = lip(i,flare*v-.005);
        return side(k,p,y,.009+(square ? .029 : .016)*Math.sin(PI*v));
      }),clad ? trim : body,clad ? .033 : .097);
    }
    const start = axles[0]+arch, end = axles[1]-arch;
    const rocker = (a,b,h,color) => part(patch(near ? 12 : 2,near ? 3 : 1,(u,v) => {
      const z = mix(a,b,along(u));
      return side(k,z,base+h*v,.012);
    }),color,.051);
    rocker(start,end,suv ? .094 : .053,clad || sport ? trim : body);
    if (car===crosstrek) {
      // The Wilderness door cladding rises between the two wheel arches.
      part(patch(near ? 16 : 6,near ? 4 : 1,(u,v) => {
        const t = along(u), rise = smoothstep(t,.061,.228)*(1-smoothstep(t,.776,.935));
        return side(k,mix(start,end,t),base+.08+v*(.073+.132*rise),.026-.007*v);
      }),0x454950,.057);
      if (near) {
        const tag = patch(6,1,(u,v)=>side(k,-.444+.416*along(u),.411+.055*v,.032));
        part(carArtwork(tag,[870,265,146,21]),copper,-.19);
      }
    }
    if (clad) {
      rocker(-join,axles[0]-arch,.081,trim);
      rocker(axles[1]+arch,join,.108,trim);
    }
    if (pickup) {
      box(k*(w-.017),base-.039,(start+back)/2,.162,.063,back-start+.159,rubber,.039);
      box(k*(w+.062),base-.044,(start+back)/2,.012,.025,back-start+.126,silver,.136);
    }
    if (!near) continue;
    const lastDoor = pickup ? back-.122 : axles[1]-.178;
    const doors = [front+.077,car.post];
    if (!sport) doors.push(lastDoor);
    if (pickup) doors.push(back+.046);
    for (const z of doors) {
      const bottom = z===lastDoor && !pickup ? end-flare-.046 : Math.max(start+flare+.012,z+.032);
      part(patch(1,12,(u,v) => {
        const p = mix(z,bottom,(1-v)**1.63)-k*(u-.5)*(z>back ? .022 : .007);
        return side(k,p,mix(base+.054,belt(p),v),.01);
      }),rubber);
      if (z<=front+.078 || z>back) continue;
      const [x,y,p] = side(k,z-.163,belt(z)-.117,.019);
      roundedFace(part,.178,.047,.02,x,y,p,rubber,.049,k*PI/2,.02);
      roundedFace(part,.161,.031,.015,x+.009*k,y+.007,p,pickup ? trim : body,.135,k*PI/2);
    }
    if (sport && k<0) {
      const pos = side(k,1.782,.946,.009);
      for (const [r,d,c] of [[.083,0,silver],[.066,.006,rubber]])
        part(new T.CircleGeometry(r,20).rotateY(-PI/2).translate(pos[0]-d,pos[1],pos[2]),c,.11);
    }
    if (car===f150) roundedFace(part,.117,.229,.025,...side(k,-1.538,1.078,.016),trim,.091,k*PI/2);
  }

  const sill = cabin(model,car,near,belt,half,cols);
  if (pickup) truckBed(model,car,near,half,join);
  for (const k of [-1,1]) {
    const nose = k<0, end = nose ? 0 : 1, bed = pickup && !nose;
    // Wrap the fascia and its artwork over identical facets at both LODs.
    const bend = sport ? .833 : pickup ? .708 : .625;
    const face = (f,v,d=0) => {
      const turn = Math.max(0,(Math.abs(f)-bend)/(1-bend))*PI/2;
      const x = turn ? Math.sign(f)*(bend+(1-bend)*Math.sin(turn)) : f;
      const drop = (nose ? .063 : .038)*(1-v)**6+(nose ? .059 : .022)*v**8;
      const recess = .021*Math.exp(-96*(v-.45)**2);
      return [x*(radius(k*join,v)+d),mix(base,belt(k*join),v),
        k*(join+(corner-drop-recess-.047*f*f+d)*Math.cos(turn))];
    };
    const skin = d => patch(cols,levels.length-1,(u,v,i,j)=>face(k*(2*u-1),levels[j],d));
    part(skin(0),body,.084);
    const tile = [(car.sheet%2*2+end)*512+2,1026+Math.floor(car.sheet/2)*256,508,252];
    const decals = skin(near ? .007 : .016), uv = decals.attributes.uv;
    for (let i=0; i<uv.count; i++) uv.setY(i,levels[Math.floor(i/(cols+1))]);
    part(carArtwork(decals,tile),white,nose ? -.24 : -.32);
    const [,y,z] = face(0,1-car.plate[end]/256,.024);
    registration(k,y,z);
    const lid = (f,v) => {
      const a = bed ? [f*half,heights[3],join] : sill(f,k), b = face(f,1);
      const ridge = Math.exp(-92*(Math.abs(f)-.69)**2);
      const height = (1-f*f)*Math.sin(PI*v)*(nose ? .044+ridge*(pickup ? .094 : .056) : .017);
      return [mix(a[0],b[0],v),mix(a[1],b[1],v)+height,mix(a[2],b[2],v)];
    };
    part(patch(cols,near ? 8 : 2,(u,v)=>lid(-k*(2*u-1),v)),body,.118);
    if (car===crv && !nose) for (const side of [-1,1]) {
      part(patch(2,4,(u,v) => {
        const p = lid(side*(.848+.069*v)-.081*(u-.5),v);
        p[1] += .008;
        return p;
      }),red,-.42);
      part(patch(2,2,(u,v)=>face(side*.917+.081*(u-.5),.848+.152*v,.012)),red,-.42);
    }
    if (near && (nose || !bed)) for (const side of [-1,1]) {
      part(patch(1,8,(u,v) => {
        const p = lid(side*mix(.893,.71,v)-k*(u-.5)*.008,v);
        p[1] += .005;
        return p;
      }),trim);
    }
    if (sport && nose) {
      part(patch(near ? 14 : 6,near ? 8 : 2,(u,v) => {
        const p = lid((2*u-1)*.548,v);
        p[1] += .006;
        return p;
      }),0x22252b,.071);
      part(shell([[.951,.345,-1.825,-1.211,.102],[1.033,.242,-1.826,-1.223,.058],
        [1.079,.201,-1.774,-1.468,.045]],near ? 4 : 1),body,.091);
      if (near) for (const x of [-.106,.106])
        roundedFace(part,.187,.041,.019,x,1.026,-1.833,rubber,.026,PI);
    }
    if (sport && !nose)
      part(shell([[1.032,.781,2.263,2.451,.077],[1.111,.809,2.369,2.487,.048]],near ? 4 : 1),trim,.071);
  }
  return axles;
}
