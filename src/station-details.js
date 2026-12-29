import { Color } from 'three';
import { PI, Parts, keep, panel, print, unlit } from './gfx.js';
import { paintedSteel, railSteel, stationGlass } from './surfaces.js';

const graphite = 0x293943, silver = 0xb4bec1, steel = 0x62717a;
const diffuser = new Color(0xfff5db).multiplyScalar(2.4);

export function stripLight(b,x,y,z,length) {
  b.box(x,y+.047,z,.162,.115,length,graphite);
  b.layer(unlit).box(x,y-.019,z,.103,.043,length-.1,diffuser);
  for (let v=3; v<length; v+=3) b.box(x,y,z+v-length/2,.169,.094,.052,silver);
}

// The base plate and knee connection stay on the post's own cutaway.
export function columnHardware(b,x,floor,z,knee) {
  b.box(x,floor+.044,z,.38,.089,.42,steel);
  b.box(x,knee,z,.32,.39,.24,graphite);
  for (const k of [-1,1]) {
    b.cyl(x+.142*k,floor+.107,z+.159*k,.033,.058,silver);
    for (const dy of [-.113,.113]) b.cyl(x+.093*k,knee+dy,z,.026,.272,silver,PI/2);
  }
}

export function downspout(b,x,floor,z,top) {
  b.cyl(x,(floor+top)/2,z,.064,top-floor,steel);
  for (let y=floor+.32; y<top; y+=1.77) b.cyl(x,y,z,.083,.078,silver);
  b.cyl(x,floor+.16,z,.094,.29,graphite);
  b.box(x,floor+.021,z,.32,.046,.38,steel);
}

export function bench(base,x,floor,z,side=Math.sign(x)) {
  const b = base.layer(railSteel);
  // Island seats are backless so riders can face either track.
  for (let j=-2; j<=2; j++)
    b.box(x+.104*j,floor+.45-.013*(2-Math.abs(j)),z,.093,.051,2.26,j%2 ? silver : 0x9daaae);
  for (const k of [-1,1]) {
    const v = z+.88*k;
    b.box(x,floor+.031,v,.4,.066,.19,steel);
    b.box(x,floor+.211,v,.114,.368,.116,graphite);
    b.box(x,floor+.368,v,.51,.083,.12,steel);
    if (side) {
      b.box(x+.24*side,floor+.65,v,.052,.61,.066,graphite,0,0,-side*.13);
      b.box(x+.24*side,floor+.79+.088*k,z,.042,.146,2.26,silver,0,0,-side*.13);
    }
  }
  for (const dz of [-1.06,-.35,.35,1.06]) {
    b.box(x,floor+.67,z+dz,.43,.044,.052,silver);
    for (const k of [-1,1]) b.box(x+.19*k,floor+.55,z+dz,.043,.23,.051,steel);
  }
}

function validator(b,x,floor,z) {
  b.box(x,floor+.041,z,.34,.084,.34,steel);
  b.box(x,floor+.56,z,.178,1.06,.174,graphite);
  b.box(x,floor+1.19,z,.307,.48,.24,0xf7be35);
  b.box(x,floor+1.43,z,.316,.065,.251,graphite);
  for (const k of [-1,1]) {
    b.box(x,floor+1.207,z+k*.124,.257,.357,.035,0x17202b);
    b.layer(unlit).box(x,floor+1.29,z+k*.146,.2,.081,.012,0x9de7da);
    b.cyl(x,floor+1.13,z+k*.147,.078,.017,0x2587a1,PI/2);
    b.cyl(x,floor+1.13,z+k*.16,.054,.01,0xc7e3de,PI/2);
  }
}

let helpLabel;
function helpPoint(b,x,floor,z,side) {
  const lights = b.layer(unlit);
  b.box(x,floor+.06,z,.357,.12,.363,steel);
  b.box(x,floor+1.44,z,.152,2.83,.176,graphite);
  b.box(x,floor+1.16,z,.234,.84,.337,0xc1362e);
  b.box(x,floor+1.6,z,.275,.048,.372,graphite);
  helpLabel ??= keep(print('SOS','#ffffff','#b72520',128,54));
  for (const k of side ? [-side] : [-1,1]) {
    panel(b.parent,helpLabel,x+k*.121,floor+1.463,z,.283,.12,k*PI/2);
    b.box(x+k*.122,floor+1.123,z,.024,.474,.244,silver);
    for (let i=0; i<5; i++) b.box(x+k*.137,floor+1.21+i*.021,z,.01,.012,.14,graphite);
    b.cyl(x+k*.143,floor+1.007,z,.068,.041,0xd52e28,0,0,PI/2);
    lights.box(x+k*.14,floor+1.122,z,.018,.023,.075,0x7bffc5);
  }
  // Cantilevered PTZ dome, drip hood and cable entry.
  const arm = side ? -side : 1;
  b.box(x+arm*.18,floor+2.77,z,.5,.072,.095,silver);
  b.cyl(x+arm*.39,floor+2.68,z,.135,.148,0xe5e7e4);
  b.cyl(x+arm*.39,floor+2.621,z,.148,.039,silver);
  b.ball(x+arm*.39,floor+2.619,z,.121,.127,.121,0x122031);
  lights.cyl(x,floor+2.89,z,.086,.094,0x8adfff);
}

function railing(b,x,y,z,length) {
  for (const k of [-1,0,1]) {
    const v = z+k*length/2;
    b.box(x,y+.06,v,.164,.12,.176,steel);
    b.box(x,y+.55,v,.059,1.11,.064,graphite);
  }
  for (const h of [.22,.63,1.07]) b.box(x,y+h,z,.076,.064,length+.07,graphite);
  for (const k of [-1,1]) b.box(x,y+1.07,z+k*(length/2-.13),.079,.068,.24,0xe6ae37);
}

// Positions are in the outbound station frame, not relative to the player's
// cab. Keep the ends of underground escalators and the Technology ramp open.
export function platformEquipment(frame,stop,h) {
  const b = new Parts(frame,paintedSteel,true), floor = h+.523;
  const beacon = stop.name==='Beacon Hill', island = stop.side<0;
  const short = stop.name==='Stadium' || stop.name==='Rainier Beach';
  const ends = stop.ramp ? [1] : [-1,1];
  const help = stop.underground || stop.code===42 ? 12 :
    stop.name==='Judkins Park' || stop.name==='Mount Baker' ? 15 :
    stop.name==='Mercer Island' ? 34 :
    stop.ramp || stop.name==='Rainier Beach' ? 24 : island ? 22.8 :
    stop.name==='Spring District' ? 23.4 : stop.name==='SODO' ? 27.8 : 30.4;
  const reader = stop.underground ? 20.9 : stop.ramp ? 37.6 : stop.name==='Angle Lake' ? 34.5 : 36.4;
  for (const k of island && !beacon ? [0] : [-1,1]) {
    const x = k*(beacon ? .68 : 8.07);
    for (const end of ends) {
      validator(b,x,floor,reader*end);
      helpPoint(b,x,floor,help*end,beacon ? -k : k);
      if (stop.underground) continue;
      if (island) {
        if (stop.name==='Judkins Park' && end<0) continue;
        // Open access from the ends, with a short rail beside each landing.
        for (const side of [-1,1]) railing(b,side*1.18,floor,end*38.55,2.58);
      } else if (stop.name!=='Star Lake' && stop.level!=='Open cut') {
        railing(b,k*8.5,floor,end*37.48,4.71);
      }
    }
    if (beacon) {
      for (const z of [-17,17]) bench(b,k*.795,floor,z,-k);
    } else if (island && !stop.underground && stop.name!=='Mercer Island') {
      const glass = b.layer(stationGlass);
      for (const end of stop.name==='Judkins Park' ? [0] : ends) {
        const v = end*(stop.name==='SeaTac/Airport' ? 26 : stop.ramp ? 5.3 :
          stop.name==='Wilburton' && end<0 ? 11.5 : short ? 13.7 : 15.3);
        glass.box(0,floor+1.21,v,.046,2.13,2.46,0x96c2ce);
        for (const s of [-1,1]) b.box(0,floor+1.16,v+1.23*s,.092,2.32,.068,steel);
        for (const y of [.24,2.29]) b.box(0,floor+y,v,.089,.065,2.54,steel);
        b.box(0,floor+1.24,v,.054,.041,2.42,0xb5d6d3);
      }
    }
  }
  b.finish();
}
