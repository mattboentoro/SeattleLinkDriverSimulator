import { CatmullRomCurve3, Matrix4, Vector3 } from 'three';
import { PI, Parts, ease, faces, groundPoint, group, lit, mix, panel, point, print, random, trackStrip, yaw } from './gfx.js';
import { flyoverSpread, leadLength, leadWidth, stadiumDistrict } from './geography.js';
import { MID, OTHER, RIZAL, STREET_Y, downtownFreeway, expressway, freewaySeam, opposingPoint,
  overFreeway, roadCenter, stadiumAvenues } from './roads.js';
import { LANE, asphalt as roadColor, carriageway, paint } from './pavement.js';
import { Buildings, tree } from './scenery.js';
import { depotBus } from './vehicles.js';
import { fourthExit, industrialCenter, metroGarage } from './stadiums.js';
import { signalArm } from './wayside.js';
import { asphalt, bridge, surfaceFinish } from './surfaces.js';
import { shrub, woodland } from './vegetation.js';
import { trackFrame } from './district-roads.js';

const concrete = 0xabaeab, beam = 0x77808a, pale = 0xd0cec5, dark = 0x344858;
const whiteRail = 0xd4d9dd, railLevel = .136;
const flyoverOffset = leadWidth - MID;

// Each ramp follows its own centerline. Offset the edges along its local
// normal, not the active train's, especially where East Link turns away.
function ramp(parent, points, rail, supports, freeway, half = rail ? 2.39 : 4.48, tie, exit) {
  const root = group(parent), b = new Parts(root,bridge,true);
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const subdivisions = 4;
  const path = curve.getPoints((points.length - 1) * subdivisions).map(p => p.toArray());
  const vertices = [], colors = [];
  const quad = (a, p, q, c, color) => {
    vertices.push(...a, ...p, ...q, ...a, ...q, ...c);
    colors.push(color, color);
  };
  const edges = path.map(([x, y, z], i) => {
    // Fan out to the exact I-90 cross-section while Link turns away.
    const left = path.length-1-i;
    if (exit && left<=subdivisions) {
      // A spline through the last flat section would dip below the curb.
      const [u,h,v] = path.at(-1);
      const at = mix(u,points.at(-2)[0],left/subdivisions);
      return (offset,rise) => [at,h+rise,v-offset*exit.half/half];
    }
    const scale = exit && left<5*subdivisions ? mix(exit.half/half,1,ease((left-subdivisions)/(4*subdivisions))) :
      tie ? mix(tie.half/half,1,ease(Math.min(1,i/8))) : 1;
    if (tie && !i) return (u,h) => tie.at(u*scale,h);
    const a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)];
    const dx = c[0] - a[0], dz = c[2] - a[2], length = Math.hypot(dx, dz);
    return (offset, h) => [x + offset * scale * dz / length, y + h, z - offset * scale * dx / length];
  });
  // The stadium flyover narrows to two lanes. Merge the outer lanes
  // progressively rather than restarting the stripes at the joint.
  const merge = tie && half < 2*LANE;
  const offset = (u,i) => {
    const main = (u+1-tie.half)*half/tie.half;
    if (!merge) return main;
    const lane = Math.min(2*LANE,Math.max(0,u-LANE));
    const shoulder = Math.min(0,u)+Math.max(0,u-4*LANE);
    const ramp = (lane+shoulder-LANE-.1)*half/(LANE+1.1);
    return mix(main,ramp,ease(Math.min(1,i/8)));
  };
  let distance = 0;
  for (const [i, p] of edges.entries()) {
    if (supports.includes(i / subdivisions) && !(freeway && overFreeway(path[i], freeway, 1.6))) {
      const height = path[i][1] - STREET_Y - 1.4;
      b.cyl(...p(0, -1.4 - height / 2), rail ? .82 : 1.18, height, concrete);
      b.beam(p(.82 * half, -1.39), p(-.82 * half, -1.39), 2.62, .88, concrete);
    }
    if (i === 0) continue;
    const prev = edges[i - 1];
    const run = (x, y, w, h, color) => b.beam(prev(x, y), p(x, y), w, h, color);
    if (rail) quad(prev(half,0),prev(-half,0),p(-half,0),p(half,0),0x907864);
    else {
      const lanes = tie && (!merge || i<=8) ? 4 : 2;
      const across = (u,j) => lanes===4 ? tie.side*offset(u,j) : (u-LANE-.1)*half/(LANE+1.1);
      const length = Math.hypot(...path[i].map((v,j) => v-path[i-1][j]));
      // Keep dash length independent of spline control-point spacing.
      const band = (left,right,color) => {
        const u = prev(across(left,i-1),0), v = prev(across(right,i-1),0);
        const a = p(across(left,i),0), c = p(across(right,i),0);
        if (tie?.side===-1) quad(u,v,c,a,color);
        else quad(v,u,a,c,color);
      };
      if (exit && i>=path.length-subdivisions) {
        const stop = i===path.length-3;
        quad(prev(half,0),prev(-half,0),p(-half,0),p(half,0),stop ? paint : roadColor);
      } else carriageway(band,lanes,Math.floor((distance+length/2)/4)%2===1);
      distance += length;
    }
    quad(prev(half, -.44), p(half, -.44), p(-half, -.44), prev(-half, -.44), 0x797875);
    run(0, -.9, 1.66 * half, .99, 0x969692);
    // End the barriers before the flat apron, not in a through lane.
    if (exit && i>=path.length-subdivisions) continue;
    for (const k of [-1, 1]) {
      const u = k * half;
      // Open the inner barrier where the approach joins I-5 at grade.
      if (freeway && path[i][1] < 1 && (overFreeway(p(u,0),freeway,1) || overFreeway(prev(u,0),freeway,1))) continue;
      quad(prev(u, -.44), prev(u, .62), p(u, .62), p(u, -.44), concrete);
      run(k * (half - .14), .3, .28, .64, concrete);
      run(k * (half - .14), .65, .28, .08, pale);
      if (rail) {
        run(k * .72, .064, .138, .135, 0x7f5643);
        run(k * .72, .14, .106, .038, whiteRail);
        run(k * 1.49, -.92, .31, 1.04, 0x737979);
      }
    }
    if (!rail) continue;
    run(0, 5.55+railLevel, .043, .041, dark);
    run(0, 6.31, .032, .034, dark);
    if (i % (5 * subdivisions) === 0) {
      b.cyl(...p(2.16, 3.47), .091, 6.94, dark);
      b.rod(p(2.16, 6.51), p(-.48, 6.36), .058, dark);
      b.rod(p(2.16, 5.18), p(.33, 6.34), .052, dark);
    }
  }
  const surface = faces(root,vertices,colors);
  surfaceFinish(surface.material,rail ? 'bridge' : 'asphalt');
  surface.castShadow = true;
  b.finish();
  return edges[0];
}

// Use outbound markers for the two fixed flyovers in either direction.
export function stadiumTurnout(route) {
  const toe = route.geo.outbound(route.junction.switchAt);
  return { toe, rise:toe+leadLength };
}

export function pointBlades(b,route,x=0,throwOffset=0) {
  const side = (x===0 ? 1 : -1) * (route.line===1 ? 1 : -1);
  const at = (d,u,h) => {
    const s = route.junction.switchAt + (route.reverse ? -d : d);
    if (x===0) return point(s,side*(u+throwOffset),h);
    const [a,y,z] = opposingPoint(route,s,route.height(s)+h);
    return [a+side*(u+throwOffset)*Math.cos(yaw(s)),y,z-side*(u+throwOffset)*Math.sin(yaw(s))];
  };
  for (const u of [-.57,.57]) b.beam(at(0,u,.017),at(5,u+.13,.017),.09,.079,0xcbd6da);
  b.beam(at(1,-.91,-.028),at(1,.91,-.028),.093,.077,0xf6bf38);
}

function opposingPoints(b,route) {
  pointBlades(b,route,OTHER,-.15);
  const s = route.junction.switchAt + (route.reverse ? -1 : 1);
  b.box(...point(s,OTHER-1.78,.087),.57,.38,1.05,0xe1a22b,0,yaw(s));
}

// Keep the running rails continuous. The 2 Line view tapers its diverging
// track down to the smaller scale of the mapped Stadium district.
function turnout(b, points, flyover) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const n = Math.ceil(curve.getLength()), path = curve.getSpacedPoints(n);
  const scale = i => flyover ? 1 : mix(.31, 1, ease(Math.min(1, (n - i) / 36)));
  const at = (i, x, h) => {
    // Both rails end on the ramp's first cross section, not the slightly
    // different normal of the last chord of the diverging track.
    if (i===n && flyover) return flyover(x,h+railLevel);
    const a = path[Math.max(0, i - 1)], c = path[Math.min(n, i + 1)], p = path[i];
    const angle = Math.atan2(c.x - a.x, c.z - a.z);
    const size = scale(i);
    return [p.x + size * x * Math.cos(angle), p.y + h * size, p.z - size * x * Math.sin(angle)];
  };
  for (let i = 1; i <= n; i++) {
    const k = scale(i);
    const rail = (x, y, w, h, color) => b.beam(at(i - 1, x, y), at(i, x, y), w*k, h*k, color);
    if (i > 6) {
      rail(0, flyover ? -.27 : -.155, 2.8, .11, 0x726a62);
      const y = flyover ? -.156 : -.097;
      b.beam(at(i, -1.15, y), at(i, 1.15, y), .25*k, .1*k, concrete);
    }
    for (const x of [-.72, .72]) {
      rail(x, -.065, .137, .12, 0x745243);
      rail(x, .004, .09, .031, whiteRail);
    }
    rail(0, 5.55, .031, .031, dark);
    if (!flyover && i>28 && (n-i)%23===5) {
      b.rod(at(i,1.7,-.17),at(i,1.7,6.15),.081*k,dark);
      b.rod(at(i,1.7,5.92),at(i,-.27,5.92),.046*k,dark);
      b.rod(at(i,0,5.92),at(i,0,5.55),.026*k,dark);
    }
  }
}

function eastLink(parent, b, pos, route, {toe,rise}) {
  const at = route.geo.outbound, dir = route.reverse ? -1 : 1;
  const deck = route.height(at(rise))-railLevel;
  for (const side of [-1, 1]) {
    const flank = side*dir, x = flank>0 ? 0 : OTHER;
    const lead = [], path = [];
    for (let i=0; i<=10; i++) {
      const t = i/10;
      lead.push(point(at(mix(toe,rise,t)),x+flank*flyoverSpread(t*leadLength)));
      path.push(pos(mix(rise,5134,t),side*flyoverOffset,mix(deck,11.38,ease(t))));
    }
    const radius = side > 0 ? 37 : 30;
    for (let i = 1; i <= 12; i++) {
      const a = i * PI / 24;
      path.push(pos(5134 + radius * Math.sin(a), side * flyoverOffset - radius * (1 - Math.cos(a)), 11.38));
    }
    for (let i = 1; i <= 16; i++) {
      const d = 8 * i;
      path.push(pos(5134 + radius - .0016 * d * d, side * flyoverOffset - radius - d, 11.38 - i * .18));
    }
    // Continue the non-driven line east onto the approach beyond the yard.
    const end = 5134+radius-.0016*128**2;
    for (let i=1; i<=14; i++) {
      const u = i/14;
      path.push(pos(end-27*u,side*flyoverOffset-radius-128-112*u,
        mix(8.5,STREET_Y+.11,ease(u))));
    }
    const join = ramp(parent,path,true,[6,10,22,28,33,38,41,44,47,49]);
    turnout(b,lead,join);
  }
}

// From East Link, the Stadium tracks stay in the middle while the two
// flyovers climb outside them. Both leads meet the scaled SODO rail yard.
function stadiumTracks(b, route, mapped) {
  const dir = route.reverse ? -1 : 1, at = route.geo.outbound;
  const toe = route.junction.switchAt, a = yaw(toe);
  const [u,v] = stadiumDistrict.royalBrougham[2];
  const supports = route.reverse ? [5025,5041,5054,5078,5092,5135] : [5001,5022,5033,5066,5085,5126];
  for (const side of [-1,1]) {
    const x = side === dir ? 0 : OTHER, [px,,pz] = point(toe,x), lead = [];
    for (let d=0; d<=leadLength; d+=2) {
      const y = Math.min(-.055,route.height(toe+dir*d));
      lead.push([px-dir*d*Math.sin(a),y,pz-dir*d*Math.cos(a)]);
    }
    lead.push(mapped([u-side*6.3,v],-.018));
    turnout(b,lead);

    // Single-track piers leave the ground tracks, Royal Brougham and
    // both I-5 carriageways clear below the curve.
    for (const m of supports) {
      const s = at(m), [cx,,cz] = x===0 ? point(s) : opposingPoint(route,s,0);
      if (overFreeway([cx,0,cz],downtownFreeway(route),2.5)) continue;
      const h = route.height(s)-STREET_Y-2.32;
      b.cyl(cx,STREET_Y+h/2,cz,.82,h,concrete);
      b.box(cx,STREET_Y+.13,cz,2.41,.4,2.41,beam,0,yaw(s));
      b.box(cx,route.height(s)-2.29,cz,3.95,.75,2.12,concrete,0,yaw(s));
    }
  }
}

function royalBrougham(b, pos, route, branch) {
  const at = route.geo.outbound;
  const crossing = at(2*Math.round(at(5184)/2));
  for (const side of [-1, 1]) {
    const x = 7.1 * side, s = crossing + 6.2 * side;
    // Opposing drivers need separate right-hand masts, not back-to-back
    // lights on the crossbuck beside the tracks.
    const center = roadCenter(side)-MID;
    for (const dir of [-1,1]) {
      const mark = crossing+(dir>0 ? 6.31 : -5), edge = center+dir*5.04;
      b.box(...pos(mark,edge),.82,.16,.82,concrete,0,yaw(at(mark)));
      b.cyl(...pos(mark,edge,2.7),.117,5.82,beam);
      signalArm(b,pos(mark,edge,5.45),pos(mark,center-dir*4.08,5.45),'S Royal Brougham Way',[6.16,8.53],{stop:true});
    }
    b.cyl(...pos(s, x, 2.2), .117, 4.82, beam);
    for (const dx of [-.36, .36]) {
      b.cyl(...pos(s, x + dx, 2.64), .29, .21, 0x202834, PI / 2);
      b.cyl(...pos(s + .12 * side, x + dx, 2.64), .18, .038, 0x7d302e, PI / 2);
    }
    b.box(...pos(s, x, 1.04), .36, 2.31, .37, 0xf4c949);
    for (const k of [-1, 1])
      b.beam(pos(s, x - .98, 4.03 + k * .49), pos(s, x + .98, 4.03 - k * .49), .19, .08, whiteRail);
    for (const k of [-1, 1]) {
      const u = 5.77 * k;
      b.cyl(...pos(s, u, .48), .14, 1.36, 0xf3c431);
      b.box(...pos(s + side * 1.6, u, .45), .88, .94, 1.91, 0x383c37, 0, yaw(at(s)));
      for (let i = 0; i < 3; i++) {
        const start = u - .42 + i * .29, z = s + side * .625;
        b.beam(pos(z, start, .04), pos(z, start + .24, .84), .151, .049, 0xedb844);
      }
    }
    // The track climbs out of the Chinatown cut below street level.
    // Follow its grade and seat the concrete below the rail bed.
    const barrier = MID + side * 6.31;
    for (let a = 5028; a < 5176; a += 4) {
      if (a<branch.rise && (route.reverse || a+4>branch.toe)) continue;
      const start = Math.min(at(a), at(a + 4));
      trackStrip(b, start, start + 4, barrier, .2, .34, 1.18, concrete);
      trackStrip(b, start, start + 4, barrier, .84, .36, .11, pale);
    }
  }
}

function busBase(b, pos, heading, reverse) {
  const facing = s => heading(s) + (reverse ? PI : 0);
  b.box(...pos(5274, -65.7, STREET_Y - .017), 21.8, .061, 90, 0x828786, 0, heading(5274));
  for (let s = 5238; s < 5310; s += 14) for (let i = 0; i < 5; i++) {
    const u = -57.5 - 4.1 * i;
    b.box(...pos(s, u + 2.05, STREET_Y + .024), .125, .027, 13.8, 0xf5ead0, 0, heading(s));
    if ((s + i) % 6 === 1) continue;
    depotBus(b, ...pos(s, u, STREET_Y + .015), facing(s), 1701 + (s-5238)/14*5+i);
  }
  // Ryerson Base is west of the busway. Leave its central drive aisle
  // open and put the coaches in rows rather than filling it with houses.
  b.box(...pos(5266, 38.4, STREET_Y - .017), 29.4, .061, 119, 0x827f78, 0, heading(5266));
  for (const [row,s] of [5234,5252,5298,5316].entries()) {
    for (let i = 0; i < 6; i++) {
      const u = 28 + i * 4.3;
      if (s === 5298 && i >= 4) continue;
      b.box(...pos(s, u - 2, STREET_Y + .024), .15, .028, 13.6, 0xf5ead0, 0, heading(s));
      if ((s + i) % 5) depotBus(b, ...pos(s, u, STREET_Y + .015), facing(s)+(row<2 ? 0 : PI), 1760+row*6+i);
    }
  }
  for (let s = 5223; s < 5321; s += 8) {
    b.box(...pos(s, 54, .57), 1.4, 1.49, 7.84, 0x476342, 0, heading(s));
    b.cyl(...pos(s, 52.7, 1.02), .064, 2.42, beam);
    b.beam(pos(s, 52.7, 2.21), pos(s + 8, 52.7, 2.21), .082, .074, dark);
  }
  for (const s of [5218, 5261]) {
    const x = 10.34;
    b.box(...pos(s, x, 1.14), .12, 2.44, 4.96, 0x77939b, 0, heading(s));
    b.box(...pos(s, x, .44), .64, .16, 4.76, 0x45615f, 0, heading(s));
    b.box(...pos(s, x, 2.49), 1.74, .18, 5.33, 0x173a50, 0, heading(s));
    for (const k of [-2.4, 0, 2.4]) b.cyl(...pos(s + k, x, 1.1), .069, 2.77, dark);
  }
}

function sodo(b, route, pos, cutaways) {
  const at = route.geo.outbound, city = new Buildings(group(cutaways)), rng = random(67332);
  const heading = s => yaw(at(s));
  // Union Station parking and the four-story Inscape building flank the
  // south portal. The bus terminal and Metro garage are east of the island.
  const union = group(cutaways), stalls = new Buildings(union);
  union.position.set(...pos(5035, 19.2));
  union.rotation.y = heading(5035);
  union.scale.set(.67, .8, 1.25);
  stalls.garage(0, 0, 0, 0, 7);
  stalls.finish();
  city.lowRise(...pos(5064, 20.5), heading(5064), 14, 15, 4, false, .94);
  city.lowRise(...pos(5067, -32), heading(5067) + .64, 13, 30, 4, false, .72, 13);
  city.finish();
  const west = new Buildings(group(cutaways));
  for (const s of [5092, 5116, 5140]) west.lot(...pos(s, 23.5), heading(s), rng);
  west.lowRise(...pos(5167, 34), heading(5167) + PI / 2, 10.2, 30, 3, false, .9, 8.3);
  west.warehouse(...pos(5275, 37), heading(5275), 1, 7.1, rng);
  for (const s of [5300, 5329])
    west.lowRise(...pos(s, 49), heading(s), 7.6, 9.9, s === 5300 ? 2 : 1, false, .61);
  west.lot(...pos(5339, 34), heading(5339), rng);
  west.finish();
  const depot = group(cutaways), garages = new Buildings(depot);
  garages.lowRise(...pos(5215, -28), heading(5215) + PI / 2, 7, 23, 1, true, .34, 5.7);
  garages.finish();
  const parking = group(cutaways), garage = new Parts(parking, lit, true);
  parking.name = 'Metro employee garage';
  garage.transform = new Matrix4().makeRotationY(heading(5243) + (route.reverse ? 0 : PI))
    .setPosition(...pos(5243, -27.25));
  metroGarage(garage, 0, 0, 19.8, 42.8, 3, -6, -36.55);
  garage.finish();
  busBase(b, pos, heading, route.reverse);
  for (const s of [5066, 5074, 5082, 5090, 5142, 5150, 5160])
    tree(b, ...pos(s, s<5100 ? -20 : -18), 5.3 + rng() * 2, rng());
  for (let s = 5083; s < 5320; s += 9) {
    if (s > 5154 && s < 5217) continue;
    const u = s < 5110 ? 33 : s < 5180 ? 38.2 : 53;
    tree(b, ...pos(s, u), 5.1 + rng() * 2, rng() * .58);
    b.ball(...pos(s, u + .9, .62), 1.7, 1.14, 1.65, 0x4f7140);
  }
  for (const side of [-1, 1]) {
    const u = side > 0 ? 23.4 : -15.8;
    for (let a = 5194; a < 5326; a += 4) {
      b.cyl(...pos(a, u, .82), .047, 2, beam);
      for (const h of [.39, 1.7]) b.beam(pos(a, u, h), pos(a + 4, u, h), .058, .053, dark);
    }
  }
  const label = group(depot);
  label.position.set(...pos(5215, -23.78, 3.1));
  label.rotation.y = heading(5215) + (route.reverse ? -PI : PI) / 2;
  panel(label, print('GREYHOUND', '#ffffff', '#16375e', 512, 77), 0, 0, .11, 11, 1.38);
  const branch = stadiumTurnout(route);
  eastLink(cutaways,b,pos,route,branch);
  royalBrougham(b,pos,route,branch);
}

function rizalBridge(parent,route,freeway) {
  const frame = trackFrame(parent,route,route.geo.outbound(RIZAL));
  const b = new Parts(frame,bridge,true), green = 0x526b5a, rail = 0x84ac99;
  const rng = random(5111);
  // Use the street's own tangent. Offsetting the rails' changing heading
  // would fold the sidewalk back on itself at the foot of the hillside.
  const street = (u,offset=0,y=0) => {
    const v = Math.max(0,Math.min(80,u));
    const z = .006*v*v+Math.max(0,u-80)*.5;
    const angle = Math.atan(u>80 ? .5 : .012*v);
    const h = mix(23.75,.12,ease(Math.max(0,(Math.abs(u)-80)/84)));
    return [-u+offset*Math.sin(angle),h+y,z+offset*Math.cos(angle)];
  };
  // The approaches sit on wooded hillsides, not freestanding columns
  // of earth. Keep the west bank inside the shoulder of I-5.
  for (const end of [-1,1]) {
    const vertices = [], colors = [];
    let previous;
    for (let d=68; d<=164; d+=4) {
      const u = end*d, h = street(u)[1], crest = h*ease(Math.min(1,(d-68)/12));
      const slope = (k,run,y) => street(u,k*run,y-h);
      const row = [slope(-1,18,-.72),slope(-1,12,crest*.47-.41),slope(-1,6,crest-.57),
        slope(1,6,crest-.57),slope(1,13,crest*.54-.41),slope(1,22,-.72)];
      if (previous) for (let j=1; j<row.length; j++) {
        vertices.push(...previous[j-1],...row[j-1],...row[j],...previous[j-1],...row[j],...previous[j]);
        colors.push(0x62794f,0x60754a);
      }
      previous = row;
      if (d<76 || d>152) continue;
      for (const k of [-1,1]) {
        const base = slope(k,k<0 ? 12 : 13,crest*(k<0 ? .47 : .54)-.96);
        woodland(b,...base,7.4+rng()*8,rng()>.73,rng());
        shrub(b,...slope(k,7.64,crest*.86+.31),3.38,2.12,4.6,rng()<.17);
        if (d%8===0) woodland(b,...slope(k,16,crest*.16-.83),9+5*rng(),false,rng());
      }
    }
    surfaceFinish(faces(frame,vertices,colors).material,'rock');
  }
  for (let u=-164; u<164; u+=4) {
    const truss = u>=-80 && u<80;
    const span = (x,y,w,h,c) => b.beam(street(u,x,y),street(u+4,x,y),w,h,c);
    span(0,-.59,11.44,1.11,concrete);
    b.layer(asphalt).beam(street(u),street(u+4),9.53,.09,roadColor);
    span(0,.064,.15,.036,0xdbb455);
    for (const k of [-1,1]) {
      const x = k*5.38;
      span(k*4.84,.078,1.28,.18,concrete);
      span(k*3.21,.067,.104,.032,pale);
      span(x,.26,.3,.42,green);
      span(x,1.09,.13,.16,rail);
      span(x,.73,.086,.089,rail);
      b.cyl(...street(u,x,.68),.078,1.04,green);
      for (let i=0; i<4; i++) for (const dir of [-1,1])
        b.beam(street(u+i,x,.71+dir*.34),street(u+i+1,x,.71-dir*.34),.044,.061,rail);
      if (u%24===0) {
        b.cyl(...street(u,k*4.5,3.91),.092,7.83,rail);
        b.beam(street(u,k*4.5,7.72),street(u,k*2.64,8.1),.094,.107,green);
        b.box(...street(u,k*2.43,8.06),.54,.14,1.02,0x596463);
        b.box(...street(u,k*2.43,7.98),.37,.061,.88,pale);
      }
      if (truss) {
        span(x,-5.2,.28,.45,green);
        b.beam(street(u,x,-5.2),street(u+4,x,-.99),.21,.22,green);
        b.beam(street(u,x,-.99),street(u+4,x,-5.2),.21,.22,green);
      }
    }
    if (truss ? ![-64,-32,32,64].includes(u) : u%12 || Math.abs(u)>152) continue;
    const [x,h,z] = street(u,0,truss ? -5.2 : -.94);
    const base = frame.localToWorld(new Vector3(x,h,z));
    if (overFreeway(base.toArray(),freeway,2.3)) continue;
    b.cyl(x,(h-.53)/2,z,1.32,h+.69,concrete);
    b.beam(street(u,-5.56,truss ? -5.21 : -1),street(u,5.56,truss ? -5.21 : -1),1.98,.85,concrete);
  }
  for (const k of [-1,1]) {
    const p = street(k*164);
    b.layer(asphalt).box(p[0],-.29,p[2],8,.77,44,roadColor);
    for (const side of [-1,1]) {
      b.box(p[0],.14,p[2]+14*side,.16,.031,15,0xdbb455);
      tree(b,p[0]+5.7*k,-.16,p[2]+11*side,8.46,.5);
    }
  }
  b.finish();
}

function streets(b, pos, mapped, exit, yard) {
  // Connect the grade crossing to the two arterials and the short bridge
  // over the railway. These streets do not bend with the Link tracks.
  const pavement = b.layer(asphalt);
  const lane = (p, q, width, color, height = .032) => pavement.beam(p, q, width, height, color);
  for (const [x,end] of stadiumAvenues) {
    const fourth = x===stadiumAvenues[0][0];
    const curb = fourth ? exit : yard;
    const p = (dx, z, h = .044) => mapped([x + dx, z], STREET_Y + h);
    lane(p(0, 344), p(0, end), 11.9, roadColor);
    for (const k of [-1, 1]) {
      const walk = k<0 ? [[344,curb.north],[curb.south,end]] : [[344,end]];
      for (const [a,z] of walk) lane(p(k*15.8,a),p(k*15.8,z),1.8,0xb9b5aa,.14);
      const north = fourth ? [[344,exit.north],[exit.south,829]] : [[344,829]];
      for (const [a, z] of [...north, [858, end]]) {
        lane(p(k * .48, a, .073), p(k * .48, z, .073), .124, 0xeeb64a);
        for (let i = a; i < z; i += 21) lane(p(k*7.6,i,.073),p(k*7.6,Math.min(i+7,z),.073),.126,pale);
      }
    }
  }
  for (const [side, x] of [[1, -685], [-1, -424]]) {
    const start = pos(5184, 53.6 * side, STREET_Y + .026);
    const end = mapped([x, 845], STREET_Y + .091);
    lane(start, end, 8.18, roadColor);
    for (const k of [-1, 1])
      lane(pos(5184 + k * 5, 53.6 * side, STREET_Y + .046), mapped([x - side * 15, 845 + k * 11], STREET_Y + .108), 1.9, 0xc1beb4);
  }
  lane(mapped([-685,845],STREET_Y+.09),mapped([-751,844],STREET_Y+.065+4.45*.43-.11),8.1,roadColor,.22);
}

export function junction(parent, route, district) {
  const b = new Parts(parent, lit, true);
  const cutaways = group(parent);
  const at = route.geo.outbound, sign = route.reverse ? -1 : 1;
  const pos = (s, u, h = STREET_Y) => groundPoint(at(s), MID + u * sign, h);
  const mapped = ([x, z], y) => [district.position.x + x * district.scale.x, y, district.position.z + z * district.scale.z];
  const fourth = fourthExit(route);
  const yard = industrialCenter(parent,route,district);
  const offRamp = (road,supports,freeway,tie) => {
    const [x,y,z] = mapped([fourth.x,fourth.z],fourth.y);
    const [west,high] = road.at(-4), radius = x-west-1.5;
    // Turn through a quarter circle and ease down to the street surface.
    road.length -= 3;
    for (let i=0; i<=4; i++) {
      const a = i*PI/8;
      road.push([x-1.5-radius*Math.cos(a),mix(y,high,.58*(1-Math.sin(a))),z+radius*(1-Math.sin(a))]);
    }
    road.push([x,y,z]);
    ramp(cutaways,road,false,supports,freeway,4.48,tie,fourth);
  };
  opposingPoints(b,route);
  if (route.line === 1) {
    sodo(b,route,pos,cutaways);
    streets(b, pos, mapped, fourth, yard);
    for (const [i, pts] of stadiumDistrict.ramps.slice(0, 2).entries()) {
      const end = i ? district.position.y + 8.7 * district.scale.y : 0;
      const road = pts.map((p, j) => mapped(p, end + ((i ? 10.65 : 8.47) - end) * Math.min(1, (pts.length - j - 1) / 6)));
      road.unshift(mapped([245,592+i*24],STREET_Y+.11),mapped([150,611+i*24],5+i),
        mapped([32,649+i*24],10+i*2),mapped([-114,711+i*20],9+i*2));
      if (i) ramp(cutaways,road,false,[1,2,4,8,10,11]);
      else offRamp(road,[1,2,3,5,8,12,14]);
    }
  } else {
    stadiumTracks(b,route,mapped);
    const freeway = downtownFreeway(route);
    rizalBridge(cutaways,route,freeway);
    const { edge, median } = expressway(route,at(5144));
    const seam = at(freewaySeam(route,at(5144))), center = (edge+median)/2;
    const tie = side => ({side, half:(edge-median)/2, at:(u,h) => pos(seam,side*center+u,STREET_Y+h)});
    const east = tie(1), west = tie(-1);
    // Cross I-5 on a single westbound arc, clear of both rail ramps.
    const approach = [east.at(0,0),pos(seam-10,center,3.58),mapped([-316,route.reverse ? 1071 : 953],6.6),
      mapped([-384,route.reverse ? 1052 : 938],7.35),mapped([-506,route.reverse ? 963 : 896],7.35),
      mapped([-593,866],6.64)];
    const exit = stadiumDistrict.ramps[0].slice(5).map((p, i) => mapped(p, Math.max(0, 6.1 - i * .685)));
    offRamp([...approach,...exit],[1,2,5,8,10,12],freeway,east);
    const [x,,z] = freeway;
    const merge = STREET_Y+.13;
    const start = west.at(0,0), north = [start];
    const radius = start[0]-3.5-(x+13);
    for (let i=0; i<=4; i++) {
      const a = i*PI/8;
      north.push([x+13+radius*(1-Math.sin(a)),merge,start[2]-radius*(1-Math.cos(a))]);
    }
    north.push([x+12,merge,z-55],[x+9,merge,z-93]);
    ramp(cutaways,north,false,[],freeway,6.94,west);
    for (const side of [-1,1]) {
      for (const s of [5122,5132,5141]) {
        const u = side*(37+(s-5122)*.52);
        if (overFreeway(pos(s,u),freeway,5)) continue;
        tree(b,...pos(s,u),7.87,.58);
        shrub(b,...pos(s+2,u,.77),3.35,1.82,4.45);
      }
    }
  }
  b.finish();
  cutaways.updateMatrixWorld(true);
  return [...cutaways.children, yard.buildings];
}
