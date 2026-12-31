import { PI, Parts, panel, unlit } from './gfx.js';
import { stationCover } from './district-roads.js';
import { glazing, masonry, paintedSteel, railSteel, stationGlass } from './surfaces.js';
import { bench, columnHardware, downspout, stripLight } from './station-details.js';
import { shrub } from './vegetation.js';

const dark = 0x2a3942, silver = 0xb4c1c5, white = 0xedefeb, concrete = 0xb9b9b0;

// The two inward tips rise over the boarding edges. The glass behind
// the seats stops at the ends of the shelter, well short of the fare bays.
function butterfly(frame,h,k,main) {
  const b = new Parts(stationCover(frame),paintedSteel,true), glass = b.layer(stationGlass);
  const post = main ? silver : dark, x = k*6.935, back = k*8.64;
  const length = main ? 27 : 30, edge = length/2;
  b.box(x,h+4.58,0,4.14,.13,length,white,0,0,-k*.115);
  b.box(4.9*k,h+4.79,0,.15,.19,length+.15,silver);
  b.box(8.96*k,h+4.49,0,.19,.39,length+.14,white);
  b.box(8.57*k,h+4.59,0,.83,.115,length,white,0,0,k*.25);
  stripLight(b,k*5.18,h+4.61,0,length);
  for (const dx of [-1.04,1.04]) b.box(x+dx,h+4.37,0,.12,.16,length,silver);
  for (let i=-10; i<=10; i++) {
    const z = i*edge/10;
    b.box(x,h+4.53,z,4.12,.147,.055,silver,0,0,-k*.115);
    b.box(back,h+2.43,z,.087,3.78,.08,post);
    if (i%5) continue;
    const u = k*8.39;
    b.box(u,h+2.46,z,.21,3.86,.23,post);
    columnHardware(b,u,h+.523,z,h+3.77);
    b.beam([u,h+3.77,z],[k*4.96,h+4.73,z],.139,.156,post);
    b.box(x,h+4.46,z,3.77,.22,.167,post,0,0,-k*.106);
    if (Math.abs(i)===10) {
      downspout(b,u+k*.16,h+.523,z,h+4.36);
      glass.box(k*7.88,h+2.33,z,1.52,3.48,.062,0xaccdd2);
      b.box(k*7.13,h+2.42,z,.095,3.72,.11,post);
      b.box(k*7.88,h+1.5,z,1.56,.072,.1,silver);
    }
  }
  glass.box(back,h+2.44,0,.051,3.64,length,0xb2d7de);
  for (const y of [.76,1.5,3.32,4.26]) b.box(back,h+y,0,.107,.082,length,post);
  b.finish();
}

function fareBay(frame,h,k,end,name,main,belred) {
  const b = new Parts(stationCover(frame),paintedSteel,true);
  const z = end*34.5, trim = main ? silver : belred ? 0x879544 : 0x42545d;
  const x = k*7.97, roof = h+4.14;
  b.layer(stationGlass).box(x,roof,z,5.56,.087,8.53,0xb6e0e4,0,0,-k*.065);
  for (const side of [-1,1]) {
    b.box(x+k*side*2.74,roof-side*.18,z,.155,.26,8.7,trim);
    const v = z+side*3.84;
    b.box(k*9.07,h+1.98,v,.23,4.2,.24,trim);
    b.box(x,roof-.11,v,5.63,.18,.24,trim,0,0,-k*.065);
    b.beam([k*9.07,roof-.97,v],[k*5.4,roof+.11,v],.14,.13,trim);
  }
  stripLight(b,k*5.42,roof+.015,z,8.42);
  for (let i=-4; i<=4; i++) {
    const v = z+i;
    b.box(x,roof,v,5.52,.11,.072,trim,0,0,-k*.065);
    if (belred && i<4) {
      for (const side of [-1,1]) b.beam([x+k*side*2.68,roof-side*.175,v],
        [x-k*side*2.68,roof+side*.175,v+1],.083,.13,trim);
    }
  }
  b.box(k*9.52,h+1.7,z,1.08,3.61,7.17,main ? 0xb7613a : silver);
  b.box(k*9.52,h+3.68,z,1.25,.49,7.25,trim);
  panel(b.parent,name,k*10.08,h+2.61,z,4.83,.96,k*PI/2);
  for (let j=-13; j<=13; j++) {
    const v = z+.26*j;
    if (main) b.box(k*8.94,h+1.77,v,.15,3.31,.082,j%2 ? 0xde8754 : 0x833925,0,k*.6);
    else if (j%4===0) b.box(k*8.95,h+1.79,v,.086,3.39,.043,dark);
  }
  for (const side of [-1,1]) {
    const v = z+side*.52;
    b.box(k*8.77,h+1.59,v,.52,2.13,.95,dark);
    b.box(k*8.49,h+1.82,v,.055,.58,.71,0x5994ac);
    b.box(k*8.47,h+1.19,v,.15,.11,.63,silver);
    b.box(k*8.48,h+2.53,v,.094,.11,.87,0xeeb73e);
    const map = z+side*2.13;
    b.box(k*8.81,h+1.97,map,.065,1.81,1.64,white);
    b.box(k*8.77,h+2.76,map,.043,.21,1.64,dark);
    for (let j=-3; j<=3; j++) b.box(k*8.77,h+1.91,map+j*.2,.033,1.25,.042,
      j===0 ? 0x1191b6 : j===2 ? 0x65a247 : 0xb3bcc1);
  }
  b.finish();
}

// Low folded fins catch the light along the exposed parts of BelRed.
function belredRail(b,h,k,end) {
  const z = 22.8*end, metal = b.layer(railSteel);
  for (let i=-3; i<=3; i++) metal.box(k*8.79,h+.59,z+i*2.57,.18,.15,.137,dark);
  for (const y of [.65,1.61]) metal.box(k*8.79,h+y,z,.135,.081,15.6,silver);
  for (let i=-43; i<=43; i++) {
    const y = h+1.14+.22*Math.sin(i*.17+end), v = z+i*.18;
    metal.box(k*8.74,(h+.64+y)/2,v,.24,y-h-.64,.035,silver);
    metal.box(k*8.81,(h+1.62+y)/2,v,.19,h+1.62-y,.035,white);
  }
  for (const dz of [-.95,.95]) metal.box(k*8.03,h+.73,z+dz,.58,.41,.12,dark);
  b.layer(unlit).box(k*8.03,h+.91,z,.42,.08,2.21,0xbcf8ef);
  for (let i=-7; i<=7; i++) metal.box(k*8.03,h+1,z+i*.155,.56,.131,.137,
    [0x3a8591,0x92c9b9,0x467480,0x74b1bf][(i+7)%4]);
}

// End ramps meet the crossing flush with the rail heads. Leave flangeways
// on both sides of each rail, including at the single-track Rainier entrance.
function ramp(base,b,h,x,end,post) {
  const width = x ? 3.86 : 2.74;
  base.beam([x,h+.423,end*40],[x,h-.109,end*45.5],width,.2,concrete);
  for (const side of [-1,1]) {
    const u = x+side*(width/2-.14);
    b.beam([u,h+1.56,end*40],[u,h+1.03,end*45.5],.07,.072,post);
    for (let i=0; i<=3; i++) b.box(u,h+1.01-i*.177,end*(40+i*5.5/3),.061,1.09,.071,post);
  }
  const k = x<0 ? -1 : 1;
  for (const [a,c] of [[x ? 0 : -1.37,2.58],[2.88,4.02],[4.32,x ? 8.86 : 8.15]]) {
    base.box(k*(a+c)/2,h-.111,46.8*end,c-a,.2,2.64,concrete);
    for (const v of [45.61,47.99]) b.box(k*(a+c)/2,h-.007,end*v,c-a,.012,.134,0xbc4834);
  }
}

export function eastSidePlatforms(frame,base,h,stop,name) {
  const main = stop.name==='East Main', belred = stop.name==='BelRed';
  const b = base.layer(paintedSteel), post = main ? silver : dark;
  base.box(0,h-.113,0,.64,.32,80,concrete);
  for (let z=-40; z<=40; z+=2) b.box(0,h+.55,z,.075,1.1,.079,dark);
  for (const y of [.25,.73,1.08]) b.box(0,h+y,0,.075,.063,80,dark);
  for (const k of [-1,1]) {
    butterfly(frame,h,k,main);
    base.box(k*9.94,.012,0,main ? 2.62 : 2.31,.23,96,concrete);
    for (const end of [-1,1]) {
      bench(base,k*7.98,h+.523,end*8.8);
      if (belred) belredRail(base,h,k,end);
      else {
        const a = main ? 13.5 : 15, c = k<0 ? 30.66 : 35.18;
        for (let i=0; i<=12; i++) b.box(k*8.77,h+1.04,end*(a+(c-a)*i/12),.06,1.1,.077,post);
        for (const y of [.81,1.17,1.56]) b.box(k*8.77,h+y,end*(a+c)/2,.08,.068,c-a,post);
      }
      if (k<0 || belred) fareBay(frame,h,k,end,name,main,belred);
      for (const v of [16.5,26.6,39]) {
        const z = v*end;
        b.box(k*8.51,h+2.54,z,.117,4.1,.126,post);
        b.box(k*7.87,h+4.58,z,1.42,.121,.21,post);
        b.layer(unlit).box(k*7.49,h+4.51,z,.61,.049,.194,0xfff6db);
      }
      ramp(base,b,h,k*6.935,end,post);
    }
  }
}

function islandLift(frame,h,z,trim) {
  const b = new Parts(stationCover(frame),paintedSteel,true), floor = h+.523;
  b.box(0,floor-1.21,z,1.55,2.42,2.81,concrete);
  b.box(0,floor+1.42,z,.97,2.84,2.35,0x526975);
  b.box(0,floor+3.28,z,1.87,.18,3.15,silver);
  for (const k of [-1,1]) {
    b.layer(stationGlass).box(k*.75,floor+1.61,z,.067,3.18,2.76,0x9ac6d8);
    for (const dz of [-1.37,0,1.37]) b.box(k*.75,floor+1.61,z+dz,.116,3.22,.1,trim);
    for (const y of [.22,1.28,2.53,3.11]) b.box(k*.75,floor+y,z,.11,.078,2.77,silver);
    const door = z+k*1.36;
    b.box(0,floor+1.6,door,1.48,3.19,.14,trim);
    for (const side of [-1,1]) b.layer(glazing).box(side*.29,floor+1.12,door+k*.082,.56,2.22,.06,0x60838d);
    b.box(0,floor+2.46,door+k*.085,1.22,.29,.072,dark);
    b.layer(unlit).box(0,floor+2.46,door+k*.124,.35,.074,.019,0xffe9a5);
  }
  b.finish();
}

// Each elevator rises within the island, between the long central roof
// and a shorter end roof. Keep the sightlines to the end screens open.
export function raisedIsland(frame,base,h,ends,wilburton) {
  const trim = wilburton ? white : 0x77905d;
  for (const z of ends) islandLift(frame,h,z,trim);
  for (const z of [-28.6,-8.4,8.4,28.6]) bench(base,0,h+.523,z);
  for (const [start,end,posts] of [[-37,-26,[-34.6,-26.6]],[-16,16,[-13.4,-6.7,0,6.7,13.4]],[26,37,[26.6,34.6]]]) {
    const b = new Parts(stationCover(frame),paintedSteel,true);
    const length = end-start, mid = (start+end)/2;
    const tip = z => wilburton ? Math.max(0,1-Math.min(z-start,end-z)/4)**2 : 0;
    const point = (z,x,y) => [x,h+y+.54*tip(z),z];
    const glass = b.layer(stationGlass);
    // Only the upturned ends need subdivision. The flat center is continuous.
    const steps = wilburton ? [start,start+1,start+2,start+3,start+4,end-4,end-3,end-2,end-1,end] : [start,end];
    for (let i=1; i<steps.length; i++) {
      const a = steps[i-1], c = steps[i];
      glass.beam(point(a,0,4.95),point(c,0,4.95),1.22,.091,0x9bcbd6);
      if (wilburton) for (const k of [-1,1]) {
        const edge = z => point(z,k*(2.15-.23*tip(z)),4.96);
        const wing = z => point(z,k*(1.35-.115*tip(z)),4.91);
        b.beam(wing(a),wing(c),1.61-.23*tip((a+c)/2),.28,white);
        b.beam(edge(a),edge(c),.133,.31,silver);
      }
    }
    for (let z=start; z<=end; z++) b.box(...point(z,0,4.93),1.31,.147,.068,silver);
    for (const k of [-1,1]) {
      if (!wilburton) {
        b.box(k*1.36,h+4.82,mid,1.64,.165,length,white,0,0,k*.18);
        b.box(k*2.15,h+4.96,mid,.133,.31,length,silver);
        glass.box(k*.56,h+4.81,mid,.071,.28,length,0xa4d3d2);
        for (let z=start; z<=end; z+=.5) b.box(k*1.36,h+4.74,z,1.64,.077,.041,silver,0,0,k*.18);
      }
      const y = h+(wilburton ? 4.79 : 4.69);
      b.box(k*1.04,y,mid,.158,.17,length-(wilburton ? 4 : 0),silver);
      stripLight(b,k*1.81,h+4.68,mid,length-(wilburton ? 6 : 0));
    }
    for (const z of posts) {
      const top = h+4.88+.54*tip(z);
      b.box(0,(h+.52+top)/2,z,.28,top-h-.52,.38,trim);
      columnHardware(b,0,h+.523,z,h+3.74);
      b.box(0,top,z,4.1,.14,.19,silver);
      for (const k of [-1,1]) {
        b.beam([0,h+3.74,z],[k*1.95,top-.071,z],.158,.21,trim);
        b.cyl(k*1.35,top-.24,z,.126,.088,dark);
      }
    }
    downspout(b,.21,h+.523,posts[0],h+4.77+.54*tip(posts[0]));
    b.finish();
  }
}

function islandShelter(frame,h,park,start,end,posts) {
  const b = new Parts(stationCover(frame),paintedSteel,true);
  const glass = b.layer(stationGlass), mid = (start+end)/2, length = end-start;
  const trim = park ? 0x384646 : white, ceiling = h+(park ? 4.36 : 4.53);
  const bays = Math.round(length/1.48);
  glass.box(0,ceiling+.36,mid,1.25,.084,length,0x96b8c5);
  for (const k of [-1,1]) {
    const x = k*1.34;
    (park ? b : glass).box(x,ceiling+.21,mid,1.51,.15,length,park ? 0xd9d9d0 : 0x98c6d4,0,0,-k*.16);
    b.box(k*.61,ceiling+.26,mid,.1,.32,length,trim);
    b.box(k*2.09,ceiling+.07,mid,.124,.236,length,silver);
    b.box(k*1.04,ceiling+.06,mid,.157,.176,length,trim);
    stripLight(b,k*1.84,ceiling-.062,mid,length);
    for (let j=0; j<=bays; j++) {
      const z = start+j*length/bays;
      b.box(x,ceiling+.203,z,1.53,.21,.077,trim,0,0,-k*.16);
      if (k>0) b.box(0,ceiling+.32,z,1.23,.15,.084,trim);
    }
  }
  for (const z of posts) {
    b.box(0,(h+.523+ceiling)/2,z,.205,ceiling-h-.523,.264,trim);
    columnHardware(b,0,h+.523,z,h+3.49);
    b.box(0,ceiling,z,4.1,.18,.22,trim);
    for (const k of [-1,1]) {
      b.beam([0,h+3.49,z],[1.73*k,ceiling,z],.103,.16,trim);
      if (park) b.box(k*.113,h+1.75,z,.031,.53,.174,silver);
    }
  }
  downspout(b,.17,h+.523,posts[0],ceiling);
  b.finish();
}

function islandScreen(base,h,z,park) {
  const b = base.layer(paintedSteel), floor = h+.523;
  base.box(0,floor+.19,z,.18,.38,3.51,concrete);
  b.layer(stationGlass).box(0,floor+1.24,z,.042,1.78,3.46,0xb8d6db);
  for (const y of [.4,1.21,2.12]) b.box(0,floor+y,z,.091,.066,3.51,silver);
  for (let j=-2; j<=2; j++) b.box(0,floor+1.24,z+j*.86,.097,1.82,.055,white);
  if (park) {
    // A monochrome grove on the laminated glass, drawn in silhouette.
    for (let i=-3; i<=3; i++) {
      const v = z+i*.44, height = 1.25+.38*Math.cos(i*2.2);
      b.beam([0,floor+.4,v],[0,floor+height,v+.096],.065,.046,dark);
      for (const k of [-1,1]) {
        b.beam([0,floor+height-.41,v],[0,floor+height,v+.27*k],.06,.037,dark);
        b.ball(0,floor+height,v+.18*k,.04,.21,.126,dark,k*.79);
      }
    }
  }
  for (const k of [-1,1]) bench(base,k*.41,floor,z,-k);
}

export function i90Platform(frame,base,h,stop,name) {
  const park = stop.name==='Judkins Park';
  if (park) {
    ramp(base,base.layer(paintedSteel),h,0,-1,dark);
    islandShelter(frame,h,true,-34.6,-7.8,[-33,-26,-19,-13.7,-8.4]);
    islandShelter(frame,h,true,-6.5,14.2,[-5.7,1.3,6.4,13.4]);
  } else islandShelter(frame,h,false,-11.85,10.6,[-11.25,-5.8,.6,6.6]);
  for (const z of park ? [-22.5,-11,10] : [-8.6,3.6]) islandScreen(base,h,z,park);
  for (const k of [-1,1]) {
    const wall = new Parts(stationCover(frame),masonry,true), metal = wall.layer(paintedSteel);
    const bottom = Math.min(0,h)-.23;
    wall.box(k*6.55,h-.171,0,3.21,.19,93,0x8c9392);
    for (let i=-15; i<=15; i++) {
      const z = i*3;
      wall.box(k*8.36,(bottom+3.15)/2,z,.42,3.15-bottom,3,i%3 ? 0x999e99 : 0xa5aaa6);
      metal.box(k*8.14,(bottom+3.15)/2,z-1.48,.108,3.15-bottom,.096,silver);
      if (park) {
        for (const j of [-.75,.75]) shrub(wall,k*8.55,3.26+.113*Math.sin(i+j),z+j,.49,.47,1.18);
      } else {
        metal.box(k*8.09,1.67,z,.082,2.71,2.8,0x6b8086);
        for (let j=-4; j<=4; j++) metal.box(k*8.02,1.67,z+j*.31,.12,2.73,.061,silver);
      }
    }
    wall.box(k*8.36,3.19,0,.53,.146,93,white);
    for (const y of [.29,1.34,2.8]) metal.box(k*8.13,h+y,0,.127,.087,93,silver);
    for (const offset of [-28,-8,12,34]) {
      const z = -k*offset, y = h+2.1;
      metal.box(k*8.09,y,z,.14,1.18,5.52,dark);
      panel(wall.parent,name,k*8.012,y,z,5.44,1.11,-k*PI/2).name = stop.name;
    }
    wall.finish();
  }
}
