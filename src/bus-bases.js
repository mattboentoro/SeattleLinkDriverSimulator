import { PI, Parts, random } from './gfx.js';
import { platformAt } from './geography.js';
import { MID } from './roads.js';
import { roadNetwork, stationCover, trackCoordinates, trackFrame } from './district-roads.js';
import { asphalt as roadColor } from './pavement.js';
import { asphalt, glazing, masonry, railSteel } from './surfaces.js';
import { fir, shrub, tree } from './vegetation.js';
import { depotBus, vehicle } from './vehicles.js';

// The maintenance campuses are much longer than the space between the
// compressed cross streets. Keep the rows and the clear service aisle,
// rather than shrinking the vehicles to the footprint of the real yard.
export function busBases(route) {
  const sites = [['North Base', 1163, -140, -56, -36, 33]];
  if (route.line === 1) sites.push(['Airport Way layover', 5857, -64, -25, 9, 43],
    ['South Base', 7936, -126, -24, -56, 22]);
  else sites.push(['East Campus', 8005, 65, 164, -42, 199]);
  return sites.map(([name, marker, left, right, start, end]) => {
    const s = platformAt(route, marker), [x,,z] = route.geo.track.point(s, MID);
    const angle = route.geo.track.yaw(s) + (route.reverse ? 0 : PI);
    const c = Math.cos(angle), t = Math.sin(angle);
    function occupies(u, v, r) {
      const a = (u-x)*c - (v-z)*t, b = (u-x)*t + (v-z)*c;
      if (name === 'North Base' && b > end-r && b < 96+r && a > -76-r && a < -57+r) return true;
      return a > left-r && a < right+r && b > start-r && b < end+r;
    }
    const extent = name === 'North Base' ? 96 : Math.max(-start,end);
    return { name, marker, s, left, right, start, end, extent, occupies };
  });
}

export function buildBusBase(parent, route, site) {
  const { name, marker, s, left, right, start, end } = site;
  const frame = trackFrame(parent,route,s);
  frame.name = name;
  const at = trackCoordinates(route,frame);
  const { road } = roadNetwork(frame);
  const b = new Parts(frame,masonry,true), pavement = b.layer(asphalt), steel = b.layer(railSteel);
  const rng = random(marker), paint = 0xf3eee0;
  const apron = (edge,from,to) => pavement.box((left+edge)/2,-.36,(from+to)/2,edge-left,.79,to-from,0x777b7b);
  // The north corner at Tukwila is clipped by the diagonal SR 599 shoulder.
  if (name === 'South Base') {
    apron(-36,start,-25);
    apron(right,-25,end);
  } else apron(right,start,end);
  const row = (x,z,n,heading,first) => {
    const c = Math.cos(heading), t = Math.sin(heading);
    for (let i=0; i<=n; i++) {
      const u = (i-n/2)*4.12;
      pavement.box(x+u*c,.047,z-u*t,.119,.018,13.96,paint,0,heading);
      if (i === n || (first+i)%9 === 0) continue;
      depotBus(b,x+(u+2.06)*c,.041,z-(u+2.06)*t,heading,first+i);
    }
  };
  const shed = (x,z,w,d,face) => {
    const shop = new Parts(stationCover(frame),masonry,true);
    const h = 6.3 + rng()*1.2;
    shop.box(x,h/2,z,w,h,d,0xbfc2bc);
    shop.box(x,h+.08,z,w+.7,.29,d+.7,0xe5e5dc);
    const doors = Math.floor(d/5.6);
    for (let i=0; i<doors; i++) {
      const u = x+face*w/2, v = z+(i-(doors-1)/2)*5.6;
      shop.box(u,2.46,v,.21,4.92,4.7,0x414e55);
      shop.box(u+face*.11,2.32,v,.073,4.61,4.22,0x7e898e);
      shop.layer(glazing).box(u+face*.16,3.06,v,.069,.82,4.16,0x354958);
      for (const k of [-1,1]) shop.cyl(u+face*.59,.56,v+2.3*k,.102,1.13,0xf1b031);
      if (i%2) shop.box(x,h+.49,v,w*.66,.65,1.91,0x9dabae);
    }
    shop.box(x+face*w/2,h-.67,z,.24,.33,d,0x1b4384);
    shop.layer(glazing).box(x-face*w/2,4.68,z,.11,1.45,d-1.7,0x445b69);
    for (let v=z-d/2+1; v<z+d/2; v+=3.1)
      shop.box(x-face*w/2,3.2,v,.23,6.4,.17,0xaaaead);
    shop.finish();
  };
  const fence = (x,from,to) => {
    const mid = (from+to)/2, length = to-from;
    b.box(x,.2,mid,.24,.45,length,0xbbbcb4);
    for (const h of [.81,2.22]) steel.box(x,h,mid,.074,.079,length,0x414e51);
    for (let z=from; z<=to; z+=2.7) steel.cyl(x,1.31,z,.047,2.04,0x424d53);
  };
  const island = (x,z,w,d) => {
    b.box(x,.13,z,w,.24,d,0xb5b6b2);
    b.box(x,.25,z,w-.44,.11,d-.44,0x607844);
    for (let v=z-d/2+3; v<z+d/2-1; v+=5.5) {
      (rng()>.44 ? tree : fir)(b,x,.26,v,5.4+5*rng(),rng());
      shrub(b,x,.66,v-1.28,1.86,1.23,2.69);
    }
  };
  if (name === 'North Base') {
    // White service hall between the freeway and the apron at N 163rd.
    shed(-82,-2,16,42,1);
    b.box(-96,4.73,2,13,.66,5.94,0xd2d3c8);
    for (const x of [-91,-101]) b.box(x,2.31,2,.38,4.65,5.79,0x707775);
    row(-105,-16,5,PI,1701);
    row(-105,14,5,0,1707);
    row(-65,-7,3,0,1713);
    row(-65,10,3,0,1716);
    island(-128,-1,15,53);
    pavement.box(-118,.048,-1,5.86,.02,60,0x5b6064);
    for (const v of [-31,28]) {
      pavement.box(-98,.055,v,80,.031,6.1,0x555f65);
      pavement.box(-98,.079,v,80,.017,.123,0xf3bc48);
    }
    road('North Base access',[[-65,.085,28],[-65,.09,43],at(1225,65,.088),at(1250,65,.085)],2);
    for (let z=36; z<=72; z+=6) {
      fir(b,-74,0,z,8+rng()*4,rng());
      shrub(b,-59,.66,z,2.21,1.67,4.65);
    }
    fence(-57,-33,24);
    for (let z=-30; z<22; z+=7) {
      fir(b,-55,0,z,5+rng()*5.2,rng());
      shrub(b,-55,.84,z+2,2.2,1.37,3.01);
    }
  } else if (name === 'Airport Way layover') {
    // The small paved yard is east of Airport Way, south of the flyover.
    row(-43,23,6,0,1742);
    pavement.box(-58,.052,13,7.5,.021,15,0x666b6b);
    pavement.box(-31,.052,13,7.5,.021,15,0x666b6b);
    pavement.box(-44,.054,36,32,.028,6.8,0x626769);
    fence(-63,10,42);
    fence(-25.6,10,42);
    island(-44,11,14,3.45);
    for (const x of [-49,-46,-43,-40]) shrub(b,x,.51,11,2.32,.98,1.32);
    for (const x of [-61,-54,-35,-27]) {
      steel.cyl(x,.58,9,.091,1.14,0xf3bc48);
      b.box(x,.87,9,.19,.18,.19,paint);
    }
    for (const x of [-62,-42,-23]) {
      b.cyl(x,4.47,8,.16,9.01,0x72513a);
      b.box(x,8.76,8,.17,.16,2.69,0x594634);
    }
    for (const x of [-62,-42]) for (const z of [6.98,8,9.02]) {
      steel.beam([x,8.89,z],[x+10,8.38,z],.033,.033,0x34373a);
      steel.beam([x+10,8.38,z],[x+(x===-62?20:19),8.89,z],.033,.033,0x34373a);
    }
  } else if (name === 'South Base') {
    // Keep the entrance and coach rows visible from the guideway.
    shed(-38,-12,15,18,1);
    shed(-109,-3,14,36,1);
    row(-75,-12,9,PI,1721);
    row(-75,11,9,0,1730);
    pavement.box(-74,.048,0,55,.021,6.32,0x61696b);
    pavement.box(-50,.048,1,6.32,.021,48,0x61696b);
    pavement.box(-35,.052,8,30,.028,7.6,0x61696b);
    for (const k of [-1,1]) {
      pavement.box(-34,.078,8+k*3.47,24,.016,.13,paint);
      steel.cyl(-25,.61,8+k*3.91,.14,1.23,0xf2bc44);
    }
    island(-26,-10,3.91,25);
    fence(-24,-23,3);
    island(-26,17,3.91,8);
    fence(-24,13,21);
    // Service and repair shops north of the staging lanes on E Marginal.
    shed(-110,-40,25,24,1);
    shed(-72,-43,33,18,1);
    pavement.box(-92,.06,-38,7,.06,36,0x586268);
    pavement.box(-42,.063,-39,8,.058,35,0x586268);
    pavement.box(-67,.062,-28,44,.056,6.32,0x586268);
    for (let i=0; i<6; i++) {
      const z = -50+i*3.71;
      pavement.box(-50,.065,z,5.54,.019,.13,paint);
      if (i!==2) vehicle(b,[-50,.06,z+1.64],-PI/2,i+41,i===3);
    }
    for (let x=-117; x<-43; x+=6.7) {
      if (Math.abs(x+92)<5 || Math.abs(x+42)<5) continue;
      tree(b,x,.04,-55,5+rng()*5.7,rng());
      shrub(b,x,.6,-54,3.73,1.19,2.73);
    }
    for (let z=-42; z<19; z+=18) {
      b.cyl(-23,4.74,z,.14,9.59,0x705346);
      b.box(-23,9.24,z,2.89,.162,.172,0x51453a);
      if (z>0) continue;
      for (const x of [-24,-23,-22]) {
        steel.beam([x,9.32,z],[x,8.97,z+9],.029,.031,0x272f37);
        steel.beam([x,8.97,z+9],[x,9.32,z+18],.029,.031,0x272f37);
      }
    }
  } else {
    // 124th runs north from the bridge landing between East and Bellevue
    // bases. The raised pavement meets NE 16th even on the return curve.
    road('124th Ave NE', [at(8103,-40,.11),at(8103,-164,.11)], 4, {onSpan(a,c,w) {
      const x = a(0)[0];
      b.beam(a(0,-.34),c(0,-.34),w*2+.19,.64,0x878f93);
      for (const k of [-1,1]) {
        const curb = k*(w+1.09);
        if (x<46 || Math.abs(x-132)<6) continue;
        b.beam(a(curb,-.065),c(curb,-.065),2.2,.29,0xbdbcb3);
        if (k<0 || x>117) continue;
        b.beam(a(curb+1.4,.82),c(curb+1.4,.82),.46,1.91,0xe3e1d9);
        steel.beam(a(curb+1.4,2.45),c(curb+1.4,2.45),.082,.09,0x444e52);
        steel.box(...a(curb+1.4,2.03),.087,.86,.087,0x444e52);
        const u = a(curb+1.4,2.07), v = c(curb+1.4,2.07);
        for (let i=1; i<7; i++) {
          steel.box(u[0]+(v[0]-u[0])*i/7,u[1],u[2]+(v[2]-u[2])*i/7,.029,.78,.029,0x525e61);
        }
      }
    }});
    shed(84,4,23,68,1);
    row(116,11,10,PI/2,1740);
    row(144,11,10,-PI/2,1760);
    row(116,60,7,PI/2,1770);
    island(156,38,7,103);
    fence(66,-40,49);
    island(72,67,10,47);
    shed(109,180,31,24,1);
    row(124,142,8,-PI/2,1780);
    row(147,142,8,PI/2,1790);
    island(79,158,21,75);
    fence(66,122,198);
    for (const z of [61,70,79]) {
      steel.cyl(91,4.38,z,3.51,8.72,0xb9babc);
      steel.cyl(91,8.8,z,3.57,.22,0xe1e1d9);
    }
    for (const z of [40,165]) pavement.box(122,.052,z,56,.027,5.64,roadColor);
    for (const [x,z] of [[130,-30],[135,193]]) {
      const [,,v] = at(8103,-x,.11);
      pavement.beam([x,.045,z],[x,.098,v],6.42,.025,roadColor);
      for (const k of [-1,1]) steel.cyl(x+k*3.42,.68,v+Math.sign(z-v)*9,.12,1.24,0xf2bc44);
    }
  }
  for (const z of [start+2,end-2]) for (const x of [left+2,name==='South Base' && z<0 ? -38 : right-2]) {
    steel.cyl(x,5.47,z,.093,11,0x555e65);
    steel.box(x,10.98,z,3.2,.149,.18,0x636a6e);
    for (const k of [-1,1]) b.box(x+k*1.37,10.81,z,.88,.23,.71,paint);
  }
  b.finish();
  return frame;
}
