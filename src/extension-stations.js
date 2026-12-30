import { DoubleSide, MeshLambertMaterial } from 'three';
import { PI, Parts, glass, panel, print, stairs, texture, unlit } from './gfx.js';
import { platformAt } from './geography.js';
import { bridgeCover, stationCover, trackCoordinates } from './district-roads.js';
import { INNER, expressway, stationCrossingAt } from './roads.js';
import { parkingRow, parkedBus } from './scenery.js';
import { parkedExpress } from './vehicles.js';
import { asphalt, bridge, glazing, masonry, paintedSteel, railSteel, stationGlass } from './surfaces.js';
import { columnHardware, downspout, stripLight } from './station-details.js';
import { shrub } from './vegetation.js';
import { asphalt as paving, paint } from './pavement.js';

const steel = 0x465867, concrete = 0xb8bab3, silver = 0xcdd1cc;

function screen(b,x,z,height,depth,accent) {
  b.layer(glazing).box(x,height/2,z,.2,height,depth,0x486979);
  const n = Math.ceil(depth/1.48);
  for (let i=0; i<=n; i++) b.box(x,height/2,z-depth/2+i*depth/n,.28,height,.114,i%4 ? silver : accent);
  for (let y=.17; y<height; y+=1.23) b.box(x,y,z,.24,.089,depth,steel);
  b.box(x,height,z,.76,.24,depth+.53,accent);
}

// The flyer stop is in the I-5 median, six meters below 236th. Its
// platform and the two yellow curbs follow the actual freeway bend.
export function terraceFlyer(frame,route) {
  const at = trackCoordinates(route,frame), fly = bridgeCover(frame);
  const b = new Parts(fly,bridge,true), rail = b.layer(railSteel);
  const highway = m => expressway(route,platformAt(route,m));
  const p = (m,x,h) => {
    const {offset,stretch} = highway(m);
    return at(m,(route.reverse ? -offset : offset)+x*stretch,h-6.54);
  };
  for (let m=402; m<424; m++) {
    b.beam(p(m,0,.07),p(m+1,0,.07),3.21,.22,concrete);
    for (const k of [-1,1]) b.beam(p(m,k*1.38,.19),p(m+1,k*1.38,.19),.27,.035,0xf8c84c);
    if (m<410) continue;
    rail.beam(p(m,0,3.16),p(m+1,0,3.16),3.23,.16,0x447386);
    if (m%3===0) rail.box(...p(m,0,1.59),.17,3.04,.17,steel);
  }
  const [x,,z] = p(408,0,0), landing = -27;
  b.box((x+landing)/2,.59,z,landing-x,.51,3.62,concrete);
  b.box(x,-2.07,z,2.34,8.96,3.16,steel);
  screen(b,x+1.17,z,3.21,3.15,silver);
  b.box(x,3.25,z,3.81,.31,4.1,silver);
  for (const k of [-1,1]) {
    const edge = z+k*1.76;
    b.box((x+landing)/2,1.02,edge,landing-x,.36,.24,concrete);
    for (const h of [1.2,2.15,2.97]) rail.box((x+landing)/2,h,edge,landing-x,.075,.1,steel);
    for (let u=x; u<landing; u+=1.27) rail.box(u,2.11,edge,.064,1.87,.087,steel);
  }
  b.box(landing,.39,z,2.61,.93,4,concrete);
  const bay = p(416,3.19,.011);
  parkedExpress(b,...bay,PI-Math.atan(highway(416).slope));
  b.finish();
}

// Shoreline's bus plaza is the roof, not an adjacent surface lot. The
// northern pedestrian bridge and the southern vehicle throat share it.
export function shorelineTransit(frame) {
  const root = bridgeCover(frame), b = new Parts(root,masonry,true);
  const top = 7.9, x = 27, z = -8;
  for (const y of [0,top/2,top]) {
    b.box(x,y-.31,z,32,.62,68,concrete);
    b.box(x,y-.34,z,32.38,.15,68.2,0x765748);
    if (y===top) continue;
    for (const u of [12,27,42]) for (let v=-41; v<=25; v+=6)
      b.box(u,y+1.67,v,.52,3.5,.53,concrete);
    for (const side of [-1,1]) {
      const edge = x+side*15.76;
      for (let v=-40; v<26; v+=2.1) {
        if (side>0 && !y && Math.abs(v)<3.84) continue;
        b.box(edge,y+1.83,v,.21,3.62,.31,v%4>2 ? 0xbc6643 : 0x90816b);
      }
    }
    b.box(27,y+1.47,-9,19,2.96,55,0x343d42);
  }
  b.layer(asphalt).box(x,top+.022,z,31.75,.044,67.77,paving);
  b.layer(asphalt).box(x,top-.18,29,17,.41,7.5,paving);
  b.beam([10.6,7.47,-31],[15.07,top-.065,-31],5.71,.25,concrete);
  for (const k of [-1,1]) {
    const u = x+14.71*k;
    b.box(u,top+.141,z,2.31,.21,67.91,concrete);
    for (let v=-41; v<=26; v+=2.27) {
      if (k<0 && Math.abs(v+31)<3.04) continue;
      b.box(u+k,top+.58,v,.083,1.14,.083,steel);
    }
    for (const y of [.55,1.09]) {
      if (k<0) {
        b.box(u+k,top+y,-5, .09,.072,46,steel);
        b.box(u+k,top+y,-38,.09,.072,8,steel);
        b.box(u+k,top+y,22,.09,.072,8,steel);
      } else b.box(u+k,top+y,z,.09,.072,68,steel);
      b.box(x,top+y,-41.8,31.6,.086,.08,steel);
    }
    b.box(x+k*11.94,top+.5,25.84,7.87,1.04,.26,concrete);
    b.box(x+k*8.36,top+.31,29,.41,.58,6.2,concrete);
    for (const v of [-31,18]) {
      for (let j=-6; j<=6; j++) b.box(x+k*7.93+j*.74,top+.065,v,.37,.024,2.01,paint);
    }
    for (const v of [-18,1]) parkedBus(b,x+k*5,top+.05,v,k>0 ? PI : 0,420+v+k);
  }
  b.box(x,top+.14,z,5.78,.24,41.58,concrete);
  for (let v=-26; v<13; v+=6.14) {
    b.box(x,top+1.84,v,.18,3.39,.27,steel);
    for (const k of [-1,1]) {
      b.box(x+k*1.46,top+3.61,v,3.02,.16,6.07,0x789499,0,0,k*.076);
      b.beam([x,top+2.62,v],[x+k*2.74,top+3.61,v],.11,.14,steel);
      b.box(x+k*.67,top+.71,v,.53,.12,2.91,steel);
      for (const end of [-1,1]) b.box(x+k*.67,top+.45,v+end*1.2,.35,.49,.11,steel);
    }
    b.layer(glass).box(x,top+1.61,v+1.59,.067,2.61,2.91,0x83b6bb);
  }
  b.finish();
}

// At both Eastside garages the lower level is a working bus street.
// At Marymoor the trains pass through as well, below the parking floors.
export function transferGarage(frame,route,stop,rng) {
  const park = stop.name==='Marymoor Village';
  const root = bridgeCover(frame), b = new Parts(root,masonry,true);
  const x = park ? -1 : -40, z = park ? 43 : -2;
  const w = park ? 47 : 31, d = park ? 47 : 58;
  const base = park ? 7.91 : 5.36, floors = park ? 4 : 3;
  const top = base+floors*2.94, color = park ? 0xad5538 : 0x597585;
  const front = z-d/2, back = z+d/2;
  const at = trackCoordinates(route,frame);
  for (const u of park ? [-23.77,-9.26,10.48,21.86] : [-54.52,-40,-25.48]) {
    for (let i=0; i<=6; i++) {
      const v = front+1+(d-2)*i/6;
      if (!park && (i===0 || i===6) || park && u===-9.26 && i===3) continue;
      b.box(u,base/2-.25,v,.66,base,.73,concrete);
      b.box(u,.63,v,.8,1.34,.88,0x899291);
      b.box(u,base-.65,v,1.48,.62,1.63,concrete);
    }
    b.box(u,base-.57,z,.98,.46,d,concrete);
  }
  for (let i=0; i<=floors; i++) {
    const h = base+i*2.94;
    b.box(x,h-.21,z,w,.42,d,concrete);
    if (i===floors) break;
    b.box(x,h+1.23,z,w-1.51,2.6,d-1.5,0x252f36);
    for (const k of [-1,1]) {
      b.box(x+k*w/2,h+.32,z,.22,.71,d,0x959d9b);
      b.box(x,h+.32,z+k*d/2,w,.71,.22,concrete);
      b.box(x+k*w/2,h+2.22,z,.061,.063,d,paint);
    }
  }
  for (const k of [-1,1]) {
    for (let v=front; v<=back; v+=1.42)
      b.box(x+k*w/2,base+floors*1.47,v,.43,top-base,.17,Math.abs(v-z)<5 ? color : silver);
    for (let u=x-w/2; u<x+w/2; u+=2.71)
      b.box(u,base+floors*1.47,z+k*d/2,.25,top-base,.41,silver);
    b.box(x+k*w/2,top+.45,z,.25,.96,d,concrete);
    b.box(x,top+.45,z+k*d/2,w,.96,.25,concrete);
    for (let i=0; i<6; i++) {
      const v = front+4+i*7.45;
      b.layer(unlit).box(park ? k*4.28 : x+k*4,base-.48,v,.24,.082,4.27,0xfff6d4);
    }
  }
  const lift = park ? -10.9 : -27.03;
  b.box(lift,top/2,front,3.53,top,4.02,color);
  screen(b,lift+1.79,front,top,3.86,0x93a748);
  b.box(lift,top+.22,front,4.74,.36,4.88,silver);
  const stalls = Math.floor((w-5)/2.24);
  for (let v=front+6; v<back-2.6; v+=9.4) {
    parkingRow(b,x-stalls*1.12,top,v,stalls,rng);
    if (!park) continue;
    b.box(x,top+2.47,v,w-2,.17,5.87,0x274565,.1);
    for (let j=-4; j<=4; j++) {
      b.box(x+j*4.91,top+2.57,v,.061,.05,5.88,silver,.1);
      if (j%2===0) b.box(x+j*4.91,top+1.21,v,.118,2.54,.13,steel);
    }
  }
  const site = new Parts(frame,masonry,true);
  if (park) {
    site.box(-10.28,.042,44,4.03,.18,44,concrete);
    for (let j=-4; j<=4; j++) site.box(-16.45+j*.92,.03,43,.48,.038,2.59,paint);
    for (const v of [29,55]) {
      parkedBus(site,-18.71,.024,v,PI,640+v);
      site.box(-12.12,.164,v,.33,.074,13.4,0xf3b52d);
    }
    b.box(0,1.85,36,1.67,2.64,3.14,steel);
    b.layer(glazing).box(0,4.75,36,1.63,6.12,3.09,0x577f8c);
    b.box(0,1.65,34.39,1.38,2.24,.14,silver);
    for (const k of [-1,1]) b.box(k*.81,4.03,36,.13,7.85,3.32,color);
    const trail = at(9774,14.62,.066);
    site.beam([-10.28,.045,65],trail,3.21,.108,concrete);
    site.beam(at(9670,14.62,.04),[-15.91,.074,-19],3.19,.092,concrete);
    for (const v of [-38,-34,-30,2,7,12]) {
      site.box(-11.12,.38,v,.13,.78,.14,steel);
      site.box(-11.12,.83,v,.17,.21,.2,silver);
    }
  } else {
    for (const v of [-27,22]) site.layer(asphalt).box(-43,.048,v,53,.113,6.09,paving);
    site.box(-24.53,.044,-1,3.79,.14,41,concrete);
  }
  // Board crossing at the end of the island. The flangeways remain open.
  const m = route.geo.outbound(stop.s)+42;
  for (const k of park ? [-1,1] : [1]) {
    for (const [u,w] of [[1.3,2.59],[3.45,1.12],[7.67,6.67]])
      site.box(...at(m,k*u,.105),w,.16,3.6,0xb7ae9f);
    for (const u of [5.43,1.52]) {
      site.cyl(-k*u,.87,40.44,.086,1.47,0xf1bc43);
      site.box(-k*u,1.48,40.44,.22,.32,.21,steel);
    }
  }
  site.beam([0,.67,39.96],[0,.125,41.96],2.46,.131,concrete);
  if (park) site.box(11.86,.072,42,3.71,.18,3.6,concrete);
  site.finish();
  b.finish();
}

// Share a single painted texture across the glass bays at each station.
function artPanel(star) {
  const map = texture(768,256,(c,w,h) => {
    const colors = star ? ['#ffda52','#f39832','#e56030','#248493','#12537a'] :
      ['#164755','#256975','#77b3a2','#a5bd68','#efae47','#ba6045','#46557f'];
    const step = star ? 32 : 12;
    c.fillStyle = '#213e43';
    c.fillRect(0,0,w,h);
    for (let x=0; x<w; x+=step) for (let y=0; y<h; y+=step) {
      const wave = Math.sin(x*2*PI/w+y/90)+Math.cos(x*4*PI/w-y/103);
      const index = Math.round((.5+.25*wave)*(colors.length-1));
      c.fillStyle = colors[index];
      c.fillRect(x,y,step-1,step-1);
      if (!star) continue;
      c.fillStyle = colors[(index+2)%colors.length];
      for (let i=0;i<6;i++) {
        const angle = i*PI/3+wave;
        c.beginPath();
        c.arc(x+16+8*Math.cos(angle),y+16+8*Math.sin(angle),3.5,0,2*PI);
        c.fill();
      }
    }
  });
  return new MeshLambertMaterial({ map, side:DoubleSide, emissiveMap:map, emissive:0x777777,
    transparent:star, opacity:star ? .82 : 1 });
}

// Both termini have two glazed entry halls under the island. Keep the
// stair runs and lifts inside those halls, clear of the street between.
export function downtownStation(frame,b,h,route,stop,name,icon) {
  const federal = stop.name==='Federal Way Downtown';
  const cross = (stationCrossingAt(route,stop)-(stop.s-24))*(route.reverse ? -1 : 1);
  const roof = new Parts(stationCover(frame),paintedSteel,true);
  const white = 0xecece5, charcoal = 0x324350, timber = 0xb57646;
  const soffit = h-1.94, floor = h+.523;
  const title = print(`${stop.name.toUpperCase()} STATION`,'#ffffff','#243137',1152,86);
  const art = federal ? null : artPanel(false);
  for (const k of [-1,1]) {
    const front = cross+k*10, far = k*34, z = (front+far)/2, depth = Math.abs(far-front);
    const hall = new Parts(stationCover(frame),masonry,true), windows = hall.layer(stationGlass);
    // Cover the sidewalk up to the street, including its rounded 2 m seam.
    b.box(0,.021,z,2*INNER,.14,depth+10,0xc9c5b8);
    b.box(0,soffit-.25,z,11.93,.5,depth+.62,concrete);
    for (const side of [-1,1]) {
      const x = side*5.8;
      for (const v of [front,far]) {
        b.box(x*.89,soffit/2,v,.66,soffit,.89,concrete);
        b.box(x*.89,soffit+.32,v,.78,.87,1.13,concrete);
      }
      windows.box(x,soffit/2,z,.055,soffit-.12,depth,0x8ab7c8);
      const bays = Math.round(depth/1.47);
      for (let i=0;i<=bays;i++) hall.box(x,soffit/2,front+k*i*depth/bays,.13,soffit,.096,silver);
      for (const y of [.26,2.49,3.5,4.82,6.18]) hall.box(x,y,z,.16,.089,depth,silver);
      hall.box(side*6.55,3.69,z,1.91,.24,depth+.49,charcoal);
      stripLight(hall,side*6.89,3.53,z,depth);
      panel(hall.parent,name,side*5.92,2.98,z,5.07,1,side*PI/2);
      if (federal) {
        for (let i=0;i<bays;i++) {
          const v = front+k*(i+.5)*depth/bays;
          hall.box(x-side*.16,5.63,v,.16,3.12,depth/bays-.13,
            [0x406c8d,0x5aa4bf,0xa8c8cb,0xe2b766,0xb78e55][i%5],0,side*.43);
        }
      } else {
        panel(hall.parent,art,side*5.91,5.61,front+k*4.48,8.76,3.09,side*PI/2);
        b.box(side*8.94,.28,z,1.75,.46,depth-1,0x848a7c);
        for (let v=2;v<depth-1;v+=2.15) shrub(b,side*8.94,.66,front+k*v,1.57,.97,2.07);
      }
      // Concrete edge beams are below the nameboards on both tracks.
      b.box(side*5.86,h-.85,k*20,.22,1.56,40,0xc7c5b9);
      hall.box(side*5.98,h-.17,k*20,.14,.19,40,silver);
    }
    // Flank the central lift, leaving its ground-floor doors accessible.
    const start = front+k*1.64, rise = soffit-.5, head = start+k*rise*1.63;
    for (const x of [-2.38,2.38]) {
      stairs(hall,x,head,rise,1.94,-k,.1);
      hall.beam([x,0,start],[x,rise,head],2.08,.31,steel);
      for (const side of [-1,1]) {
        const edge = x+side*1.05;
        windows.beam([edge,.61,start],[edge,rise+.61,head],.09,.97,0x98c3d1);
        hall.beam([edge,1.15,start],[edge,rise+1.15,head],.117,.12,charcoal);
      }
    }
    const lift = k*26;
    b.box(0,soffit/2,lift,2.43,soffit,3.74,0x777d7d);
    hall.box(0,1.39,lift-k*1.91,1.96,2.72,.12,charcoal);
    for (const side of [-1,1]) {
      hall.box(side*.43,1.29,lift-k*1.98,.84,2.43,.055,silver);
      hall.box(0,floor+1.4,lift+side*1.34,1.67,2.82,.13,steel);
      hall.layer(glazing).box(0,floor+1.16,lift+side*1.412,1.39,2.28,.044,0x7098ab);
      for (const dz of [-1.34,0,1.34]) hall.box(side*.82,floor+1.39,lift+dz,.11,2.82,.095,silver);
      windows.box(side*.825,floor+1.56,lift,.06,2.49,2.63,0x96cbd8);
    }
    hall.box(0,floor+2.91,lift,1.94,.2,3.04,white);
    const face = k>0 ? PI : 0;
    hall.box(0,4.02,front-k*.94,13.54,.39,3.07,federal ? charcoal : timber);
    hall.box(0,4.39,front-k*2.38,13.62,.95,.21,charcoal);
    panel(hall.parent,title,0,4.39,front-k*2.494,12.43,.89,face);
    windows.box(0,5.64,front,11.54,3.12,.075,0x92bdca);
    for (let j=-4;j<=4;j++) hall.box(j*1.43,5.64,front,.08,3.12,.15,silver);
    for (const side of [-1,1]) {
      windows.box(side*4.61,1.94,front,2.27,3.71,.081,0x8ab8c4);
      hall.box(side*3.46,1.97,front,.17,3.95,.24,silver);
      panel(hall.parent,icon,side*4.42,2.8,front-k*.136,1.16,1.16,face);
      hall.box(side*4.42,1.12,front-k*.37,.75,2.12,.56,steel);
      hall.layer(unlit).box(side*4.42,1.45,front-k*.66,.58,.39,.036,0x90c8d9);
      for (const x of [2.9,6.23,9.66]) b.cyl(side*x,.68,front-k*2.12,.095,1.2,steel);
    }
    hall.finish();
  }

  // The Federal Way clerestory stands above two lower metal eaves.
  // Redmond has a low, continuous white brow and a strip of roof glass.
  const top = h+(federal ? 5.89 : 4.98);
  for (const k of [-1,1]) {
    const x = k*(federal ? 1.55 : 1.37), width = federal ? 1.67 : 1.94;
    roof.box(x,h+4.79,0,width,.21,74,white,0,0,k*(federal ? .037 : -.135));
    roof.box(k*2.36,h+(federal ? 4.82 : 4.65),0,.15,.29,74.34,silver);
    stripLight(roof,k*1.84,h+4.49,0,73.68);
    if (federal) {
      roof.layer(stationGlass).box(k*.81,h+5.28,0,.074,1.25,73.96,0x92bfd1);
      roof.box(k*.54,top,0,1.09,.16,74.5,white);
      for (let j=-30;j<=30;j++) roof.box(k*.82,h+5.28,j*1.22,.118,1.22,.079,silver);
      for (let j=0;j<6;j++) roof.box(k*(.067+j*.132),top-.13,0,.121,.12,74,timber);
    } else {
      roof.layer(stationGlass).box(k*.24,top-.064,0,.48,.083,74,0x99c7d1);
      for (let j=-18;j<=18;j++) roof.box(k*1.17,h+4.77,j*2,2.35,.16,.09,white,0,0,-k*.128);
      for (const end of [-1,1]) for (let j=0;j<3;j++) {
        const z = end*(11.8+2.07*j);
        roof.box(k*.055,floor+.56,z,.09,1.07,2.04,0x346995);
        roof.box(k*.072,floor+.56,z-.93,.095,1.09,.083,0xc65b36);
      }
    }
  }
  for (const z of [-32,-21,-13,-10,-6,-4,4,6,10,13,21,32]) {
    roof.box(0,h+4.58,z,4.54,.19,.17,steel);
    if (![6,13,21].includes(Math.abs(z))) continue;
    for (const k of [-1,1]) {
      const x = k*(federal ? .78 : .28);
      roof.box(x,h+2.56,z,.149,4.12,.21,federal ? silver : charcoal);
      roof.beam([x,h+3.86,z],[k*2.23,h+4.66,z],.108,.15,silver);
      columnHardware(roof,x,floor,z,h+3.9);
    }
  }
  roof.finish();
}

function starLakeCanopy(frame,h,k,pattern) {
  const b = new Parts(stationCover(frame),paintedSteel,true), glass = b.layer(stationGlass);
  const x = k*6.935, back = k*8.73;
  b.box(x,h+4.77,0,4.67,.18,77,0xdadeda,0,0,-k*.063);
  b.box(k*4.64,h+4.93,0,.16,.27,77.25,silver);
  b.box(back,h+4.63,0,.33,.35,77.19,0xf1f1ed);
  stripLight(b,k*5.42,h+4.58,0,76.86);
  for (const z of [-10,-4,4,10]) b.box(x,h+4.57,z,3.46,.21,.16,silver);
  for (const z of [-36,-30,-24,-18,-12,-6,0,6,12,18,24,30,36]) {
    b.box(k*8.48,h+2.58,z,.17,4.12,.2,silver);
    b.beam([k*8.5,h+4.49,z],[k*4.69,h+4.77,z],.17,.21,steel);
    columnHardware(b,k*8.48,h+.523,z,h+4.33);
  }
  downspout(b,k*8.32,h+.523,-30,h+4.52);
  for (let i=-6;i<6;i++) {
    if (i===-6 || i===4 || i===5) continue;
    const z = 6*i+3;
    glass.box(back,h+2.54,z,.071,3.97,5.99,0x92bbcf);
    if (i!==-3 && i!==1) panel(b.parent,pattern,back,h+2.56,z,5.99,3.46,k*PI/2);
    for (const y of [.69,1.33,3.98,4.45]) b.box(back,h+y,z,.156,.087,6,silver);
    for (const d of [-3,-1.5,0,1.5]) b.box(back,h+2.52,z+d,.177,4.07,.079,silver);
  }
  b.finish();
}

export function starLakePassage(frame,height) {
  const b = new Parts(frame,masonry,true), roof = new Parts(stationCover(frame),bridge,true);
  const pattern = artPanel(true);
  // Retained embankment with a lit public passage through the south end.
  const lintel = height-2.03;
  for (const [a,c] of [[-41,15],[22,45]]) {
    const d = c-a, z = (a+c)/2;
    b.box(0,lintel/2,z,16.49,lintel,d,0x939792);
    for (const k of [-1,1]) {
      for (let j=0; j<d; j+=2) {
        const w = Math.min(2,d-j);
        b.box(k*8.24,lintel/2,a+j+w/2,.18,lintel,w-.04,j%4 ? 0x9da5a5 : 0x959d9e);
      }
      b.box(k*8.27,lintel-.25,z,.32,.54,d,silver);
    }
  }
  b.box(.96,.01,18.5,26.45,.16,7.01,concrete);
  b.box(0,lintel-1.59,18.5,16.69,3.23,7.14,0x81898a);
  for (let i=-7; i<=7; i++) {
    b.layer(unlit).box(i,lintel-3.26,18.5,.144,.09,6.98,0xfff0c8);
    for (const k of [-1,1]) {
      b.box(i,2.02,18.5+k*3.4,.99,3.51,.12,0x514943);
      for (const y of [1.21,2.5])
        b.layer(unlit).box(i,y,18.5+k*3.33,.47,.47,.048,(i+k)%3 ? 0xffc878 : 0xffe2ac,0,0,i*.46);
    }
  }
  for (const k of [-1,1]) {
    starLakeCanopy(frame,height,k,pattern);
    b.box(k*8.36,height-1.56,2,.56,1.08,85.8,0x8d9899);
    for (const [a,c] of [[-33,23.6],[28.4,34]]) {
      b.box(k*8.91,height+.7,(a+c)/2,.17,.39,c-a,silver);
      b.box(k*8.91,height+1.53,(a+c)/2,.11,.11,c-a,steel);
      for (let z=a;z<c;z+=1.8) b.box(k*8.91,height+1.15,z,.073,.95,.079,steel);
    }
    // North ramps wrap around the end of the retained platform. The
    // southern stairs land beside, rather than inside, the lift towers.
    const ramp = k*9.58;
    roof.box(k*8.74,height+.29,-35,3.59,.47,3.03,concrete);
    roof.beam([ramp,height+.32,-35],[ramp,-.13,11.5],2.16,.42,concrete);
    for (const u of [-1,1]) {
      for (const h of [.24,1.21]) roof.beam([ramp+u,height+.31+h,-35],[ramp+u,h-.12,11.5],.091,.114,steel);
      for (let j=0; j<=20; j++)
        roof.box(ramp+u,height+.96-(height+.45)*j/20,-35+j*2.325,.075,1.04,.082,steel);
    }
    b.box(ramp,.026,13,2.25,.14,5.71,concrete);
    // Fit the stairs and lift inside the 12.2 m curb on the garage side.
    const x = k*9.21;
    roof.box(x,(height+4.48)/2,26,2.12,height+4.48,4.67,steel);
    screen(roof,x+k*1.07,26,height+4.48,4.12,silver);
    roof.box(k*8.69,height+.27,26,3.23,.53,4.24,concrete);
    roof.box(k*9.85,height+4.62,28.88,4.56,.28,18.68,silver);
    for (let i=0;i<=24;i++) {
      const z = 19.84+i*.75;
      roof.box(k*12.02,height+2.41,z,.32,4.42,.085,0xe0e3e4,0,k*.38);
      if (i%8===0) roof.box(k*12.02,(height+.21)/2,z,.18,height+.21,.2,silver);
    }
    roof.box(k*11.98,height+.17,28.84,.38,.36,18.39,silver);
    stairs(roof,k*11.19,36.25,height+.43,1.47,-1,.09);
    roof.box(k*9.69,height+.23,37.21,4.81,.59,2.39,concrete);
    b.box(k*10.4,.031,18.5,3.53,.13,9.13,concrete);
    const sign = print(k>0 ? 'Freeway Station' : 'Buses & parking');
    panel(frame,sign,k*8.48,3.58,18.5,5.31,.91,k*PI/2);
    b.box(k*8.39,3.58,18.5,.16,1.02,5.49,steel);
  }
  roof.finish();
  b.finish();
}
