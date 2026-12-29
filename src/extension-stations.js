import { PI, Parts, glass, panel, print, stairs, unlit } from './gfx.js';
import { platformAt } from './geography.js';
import { bridgeCover, stationCover, trackCoordinates } from './district-roads.js';
import { expressway } from './roads.js';
import { parkingRow, parkedBus } from './scenery.js';
import { parkedExpress } from './vehicles.js';
import { asphalt, bridge, glazing, masonry, railSteel } from './surfaces.js';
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

export function starLakePassage(frame,height) {
  const b = new Parts(frame,masonry,true), roof = new Parts(stationCover(frame),bridge,true);
  // Retained embankment with a lit public passage through the south end.
  const lintel = height-2.03;
  for (const [a,c] of [[-41,15],[22,45]]) {
    const d = c-a, z = (a+c)/2;
    b.box(0,lintel/2,z,16.49,lintel,d,0x939792);
    for (const k of [-1,1]) {
      for (let j=0; j<d; j+=2)
        b.box(k*8.24,lintel/2,a+j+1,.18,lintel,1.95,j%4 ? 0xb5b6ae : 0xa9aba6);
      b.box(k*8.27,lintel-.25,z,.32,.54,d,silver);
    }
  }
  b.box(.96,.01,18.5,26.45,.16,7.01,concrete);
  b.box(0,lintel-1.59,18.5,16.69,3.23,7.14,0x81898a);
  for (let i=-7; i<=7; i++) {
    b.layer(unlit).box(i,lintel-3.26,18.5,.144,.09,6.98,0xfff0c8);
    for (const k of [-1,1]) b.box(i,2.02,18.5+k*3.4,.95,3.51,.12,
      [0x3591a3,0x335885,0x74b4ac,0xdcab54][(i+7)%4]);
  }
  for (const k of [-1,1]) {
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
    const x = k*9.53;
    roof.box(x,(height+3.49)/2,26,2.66,height+3.49,4.67,0x846443);
    screen(roof,x+k*1.34,26,height+3.49,4.12,silver);
    roof.box(k*8.69,height+.27,26,3.23,.53,4.24,concrete);
    roof.box(x,height+3.52,26,3.12,.28,5.26,silver);
    stairs(roof,k*11.95,35,height+.43,1.77,-1,.09);
    roof.box(k*10.1,height+.23,36,5.71,.59,2.39,concrete);
    b.box(k*10.4,.031,18.5,3.53,.13,9.13,concrete);
    const sign = print(k>0 ? 'Freeway Station' : 'Buses & parking');
    panel(frame,sign,k*8.48,3.58,18.5,5.31,.91,k*PI/2);
    b.box(k*8.39,3.58,18.5,.16,1.02,5.49,steel);
  }
  roof.finish();
  b.finish();
}
