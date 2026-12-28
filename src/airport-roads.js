import { CatmullRomCurve3, Vector3 } from 'three';
import { PI, Parts, ease, faces, group, lit, point, yaw } from './gfx.js';
import { airportAt } from './geography.js';
import { MID, OTHER, STREET_Y } from './roads.js';

const concrete = 0xb8bbb6, white = 0xf6f5ed, yellow = 0xefbc52;

// Local +Z follows the train toward Federal Way, +X points to its left.
// The frame is identical on departure and arrival, including on a return run.
export function stationFrame(parent, route, stop) {
  const frame = group(parent), s = stop.s - 24;
  frame.position.set(...route.geo.track.point(s, MID, STREET_Y));
  frame.rotation.y = route.geo.track.yaw(s) + (route.reverse ? 0 : PI);
  frame.updateMatrix();
  return frame;
}

export function airportLayout(route, frame) {
  const inverse = frame.matrix.clone().invert(), sign = route.reverse ? -1 : 1;
  const at = (marker, right = 0, h = 0) => {
    const p = route.geo.track.point(airportAt(route, marker), MID + sign * right, STREET_Y + h);
    return new Vector3(...p).applyMatrix4(inverse).toArray();
  };
  const angle = marker => route.geo.track.yaw(airportAt(route, marker)) - route.geo.track.yaw(airportAt(route, 8745));
  return { at, angle };
}

export function airportPierGap(route, s) {
  if (route.line !== 1) return false;
  const m = route.geo.outbound(s + 24);
  return (m >= 8314 && m < 8364) || Math.abs(m - 8633) < 12 || Math.abs(m - 8835) < 18 ||
    Math.abs(m - 8880) < 4 || Math.abs(m - 8921) < 12 || Math.abs(m - 8979) < 9 || Math.abs(m - 9118) < 10 ||
    Math.abs(m - 8745) < 44 || Math.abs(m - 8270) < 37;
}

// Model the fixed special trackwork independently of the two running
// lines. Keep the points outside the longer playable station envelopes.
export function airportSwitches(parts, route, start, end) {
  const at = marker => airportAt(route, marker);
  const sign = route.reverse ? -1 : 1;
  for (const [first, last, pocket] of [[8660,8698,false],[8792,8856,true],[9041,9079,false]]) {
    const mid = (first + last) / 2;
    if (at(mid) < start || at(mid) >= end) continue;
    if (pocket) {
      for (let a = first; a < last; a += 2) {
        parts.beam(point(at(a),MID,-.24), point(at(a+2),MID,-.24), 3.46,.08,0x736f6b);
        for (let i = 0; i < 2; i++)
          parts.box(...point(at(a+i),MID,-.159),2.3,.11,.24,concrete,0,yaw(at(a+i)));
        parts.beam(point(at(a),MID,5.55), point(at(a+2),MID,5.55),.031,.034,0x374853);
      }
    }
    for (const side of [-1,1]) {
      const offset = a => {
        const t = (a - first) / (last - first);
        const f = pocket ? ease(Math.max(0, 1 - Math.min(t, 1-t) * 4.5)) * (t < .5 ? 1 : -1) :
          1 - 2 * ease(t);
        return MID + sign * side * OTHER / 2 * f;
      };
      for (let a = first; a < last; a++) {
        if (pocket && side < 0 && a >= first + 15 && a < last - 15) continue;
        for (const k of [-.72,.72]) {
          const rail = (s,y) => point(at(s),offset(s)+k,y);
          parts.beam(rail(a,-.068),rail(a+1,-.068),.139,.127,0x715849);
          parts.beam(rail(a,-.005),rail(a+1,-.005),.089,.042,white);
        }
      }
    }
  }
}

// Pavement, lane markings and traffic share the same sampled normals; the
// terminal loop stops following the train when it curves around the garage.
export function airportRoads(parent, { at }) {
  const paths = [], bridges = [];
  const b = new Parts(parent, lit, true);
  function road(name, points, lanes, { speed = 0, oneWay = false, divided = false, cover = false } = {}) {
    const root = group(parent);
    root.name = name;
    if (cover) bridges.push(root);
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const length = curve.getLength(), count = Math.ceil(length / 3.5);
    // A spline otherwise dips below grade at a merge and lifts the
    // intersecting street where it should be flat.
    const path = Array.from({ length: count + 1 }, (_, i) => {
      const t = curve.getUtoTmapping(i / count);
      const j = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
      const a = points[j][1], b = points[j + 1][1], p = curve.getPoint(t);
      p.y = Math.max(Math.min(a, b), Math.min(p.y, Math.max(a, b)));
      return p;
    });
    const pitch = 3.16, half = lanes * pitch / 2 + .66;
    const edges = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], z = path[Math.min(count, i + 1)];
      const angle = Math.atan2(z.x - a.x, z.z - a.z);
      return (u, h = 0) => [p.x - Math.cos(angle) * u, p.y + h, p.z + Math.sin(angle) * u];
    });
    const vertices = [], colors = [];
    const quad = (a, c, d, e, color) => {
      vertices.push(...a, ...c, ...d, ...a, ...d, ...e);
      colors.push(color, color);
    };
    for (let i = 1; i <= count; i++) {
      const a = edges[i - 1], c = edges[i];
      const strip = (left, right, h, color) => quad(a(left, h), a(right, h), c(right, h), c(left, h), color);
      const raised = Math.max(path[i].y, path[i - 1].y) > .32;
      strip(-half, half, 0, speed >= 15 ? 0x525e67 : 0x61696c);
      for (let j = 0; j <= lanes; j++) {
        const u = (j - lanes / 2) * pitch;
        const center = !oneWay && u === 0;
        if (!center && j && j < lanes && i % 3 !== 0) continue;
        const gold = center || (oneWay && j === 0);
        strip(u - .078, u + .078, .025, gold ? yellow : white);
        if (center) strip(u + .21, u + .34, .025, yellow);
      }
      if (raised) strip(-half, half, -.94, 0x848a8f);
      for (const k of [-1, 1]) {
        const u = k * half;
        if (raised) quad(a(u), c(u), c(u,-.94), a(u,-.94), concrete);
        if (!raised && !divided) continue;
        const edge = divided && !raised ? k * .22 : u;
        quad(a(edge), c(edge), c(edge,.67), a(edge,.67), concrete);
        strip(edge, edge - k * (raised ? .27 : .22), .67, white);
      }
    }
    const surface = faces(root, vertices, colors);
    surface.castShadow = points.some(p => p[1] > .32);
    if (speed) {
      for (let i = 0; i < lanes; i++) {
        const offset = (i - lanes / 2 + .5) * pitch;
        const dir = oneWay || offset > 0 ? 1 : -1;
        const line = edges.map(e => e(offset));
        if (dir < 0) line.reverse();
        paths.push({ line, root, speed: speed - i % 3, length, cars: Math.max(1, Math.floor(length / 69)) });
      }
    }
    return root;
  }

  const p = (x, z, y = .08) => [x, y, z];
  const lane = (s, u, y = .08) => at(s, u, y);
  const column = ([x, y, z], w = 1.3, parts = b) => parts.cyl(x, (y - 1) / 2, z, w / 2, y - .8, concrete);
  // SR 518 is beside the south side of Tukwila, then crosses below Link.
  road('SR 518', [p(394,-197), lane(8184,-31), lane(8240,-30), lane(8300,-34), lane(8324,-27), lane(8347,0),
    lane(8364,35), lane(8380,79), lane(8392,190)], 6, { speed: 21, divided: true });
  road('S 154th St', [p(364,-241), lane(8210,70), lane(8270,70), lane(8320,79), lane(8354,99),
    p(51,-415,5.7), p(1,-421,5.7), p(-40,-428), p(-140,-436)], 4, { speed: 12 });
  for (const x of [50,0]) column(p(x,-421 + x * .12,5.7),1.7);
  road('Tukwila bus loop', [lane(8210,70), lane(8206,26), lane(8217,15), lane(8296,15),
    lane(8307,22), lane(8308,77)], 2);

  // International Boulevard is a separate arterial, east of the airport.
  const overpass = lane(8326,0,5.9), southPier = p(105,-247,3.4);
  const blvd = [p(154,-457), p(143,-377), p(135,-350), overpass, p(110,-264,5.9), southPier, p(102,-236), p(98,-224),
    p(73,-162), p(48,-106), p(38,-61), p(37,6), p(39,85), p(44,172), p(45,238),
    p(40,283), p(30,337), p(26,381), p(20,439), p(16,499)];
  road('International Blvd', blvd, 4, { speed: 13 });
  column(overpass, 1.68);
  column(southPier, 1.86);
  for (const k of [-1, 1]) {
    const path = [lane(8384, k * 15), lane(8416, k * 15), lane(8442, k * 14),
      lane(8480, k * 13.5), lane(8515, k * 13.5), lane(8558, k * 13.5), lane(8590, k * 13.5)];
    if (k > 0) {
      path.unshift(lane(8375,48,.11), lane(8368,23,.11));
      path.push(p(-44,-133,3.2), p(-42,-111,5.8), p(-41,-97,5.8), p(-34,-85,3.75), p(-25,-79,3.75),
        p(-17,-54), p(-20,-34), p(-47,-14), p(-84,7), p(-117,35), p(-119,47),
        p(-104,65), p(-70,95), p(-45,101), p(-28,98), p(-16,85), p(9,80), p(15,65));
    } else {
      path.unshift(lane(8300,-41,.12), lane(8323,-39,.12), lane(8357,-25));
      path.push(p(-3,-126,4.4), p(1,-110,5.8), p(7,-95,5.8), p(14,-71), p(15,-26), p(15,65));
      path.reverse();
    }
    road(k > 0 ? 'Airport Expressway to terminal' : 'Airport Expressway to Seattle',
      path, 3, { speed: k > 0 ? 14 : 18, oneWay: true });
    for (const z of [-125,-96]) column(p(k > 0 ? -42 : z === -125 ? -3 : 7, z, z < -110 ? 4.5 : 5.8), 2);
  }
  // S 160th and the narrower return ramp go OVER the median; at S 170th
  // it is the rail and both airport carriageways that go over the street.
  const street = road('S 160th St', [lane(8437,93), lane(8437,57,7), lane(8437,27,8.94), lane(8437,0,8.94),
    lane(8437,-28,8.94), lane(8437,-51,6.2), p(83,-227,.16), p(99,-224,.16), p(177,-224,.16)], 4,
    { speed: 11, cover: true });
  const ramp = road('Return to terminal', [lane(8498,-16), lane(8487,-22), lane(8477,-24,3.6),
    lane(8462,-20,8.35), lane(8453,0,8.7), lane(8457,20,8.35), lane(8476,25,3.6),
    lane(8498,22), lane(8508,17)], 1, { oneWay: true, cover: true });
  const streetPiers = new Parts(street, lit, true), rampPiers = new Parts(ramp, lit, true);
  for (const k of [-1, 1]) {
    for (const u of [7.22,24.5]) column(lane(8437,k*u,8.94),1.3,streetPiers);
    column(lane(8454,7.3*k,8.5),1.3,rampPiers);
  }
  streetPiers.finish();
  rampPiers.finish();
  road('S 170th St', [p(-68,-110,.15), p(-14,-110,.15), p(49,-110,.15), p(280,-110,.15)], 4, { speed: 10 });
  road('Air Cargo Rd', [lane(8420,36), lane(8480,31), lane(8530,24), lane(8570,27), p(-67,-111)], 2);
  road('S 176th St', [p(37,3,.16), p(268,3,.16)], 2, { speed: 9 });
  road('S 182nd St', [p(-17,85,.17), p(7,91,.17), p(40,91,.17)], 2);
  road('Departures Drive', [p(-37,-83,3.75), p(-36,-75,3.75), p(-31,-58,3.75), p(-35,-37,3.75),
    p(-53,-16,3.75), p(-84,7,3.75),
    p(-117,35,3.75), p(-119,47,3.75), p(-104,65,3.75), p(-70,95,3.75), p(-45,101,3.75),
    p(-20,99,3.75), p(5,99,3.75), p(22,86,3.75), p(22,65,.09), p(18,46,.09)], 2, { speed: 9, oneWay: true });
  for (const [x,z] of [[-31,-58],[-45,-27],[-71,-9],[-97,9],[-120,29],[-124,52],[-100,76],[-75,97],[-51,106],
    [-15,99],[11,98]])
    column(p(x,z,3.8), .87);
  road('Garage entry', [p(-18,-48,.13), p(-15,-11,.13), p(-19,4,.13), p(-39,16,.13)], 2);
  road('Garage exit', [p(-45,55,.13), p(-29,63,.13), p(-16,77,.13), p(9,80,.13)], 2);
  road('Over-height parking', [p(-29,63,.14), p(-20,44,.14), p(-20,17,.14), p(-18,-5,.14)], 2);
  // South of the terminal the guideway hugs Air Cargo Rd and 28th Ave S.
  road('28th Ave S', [p(-18,140), p(-24,152), p(-28,174), p(-30,209), p(-32,263), p(-33,291),
    p(-58,305), p(-82,327), p(-86,378), p(-84,520)], 4, { speed: 11 });
  for (const [z, start, end, n, name] of [[174,-187,313,6,'S 188th St'], [233,-33,211,4,'S 192nd St'], [372,-294,331,4,'S 200th St']]) {
    road(name, [p(start,z,.18), p(13,z,.18), p(end,z,.18)], n, { speed: 10 });
  }
  b.box(-192, 3.05, 174, 3.7, 6.31, 22.3, concrete);
  b.box(-190.1, 2.4, 174, .36, 5.05, 19.93, 0x233545);
  b.box(-182, 5.48, 174, 17.8, .97, 22.3, concrete);
  for (const k of [-1,1]) b.box(-182, 2.43, 174 + k * 10.78, 17.8, 5.2, .83, concrete);
  road('Angle Lake access', [p(-7,345), p(-9,372), p(-8,435), p(-3,479)], 2);
  b.finish();
  return { paths, bridges };
}
