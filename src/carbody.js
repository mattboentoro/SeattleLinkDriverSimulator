import * as T from 'three';
import { PI, ease, roundedOutline } from './gfx.js';
import { opposingPoint } from './roads.js';

export const HALF = 12.6;
export const cabWall = 2.07;
export const doorCenters = [5.92, 10.44];
const doorHalfWidth = .75;

// The shell, glazing and inner wall share the same posts. The two windows
// above the end truck have a higher sill than the low-floor saloon.
function bay(start, end, sill, panes) {
  const posts = Array.from({ length: panes + 1 }, (_, i) => start + (end - start) * i / panes);
  return { start, end, sill, posts };
}
export const windowBays = [
  bay(cabWall, doorCenters[0] - doorHalfWidth, 1.62, 2),
  bay(doorCenters[0] + doorHalfWidth, doorCenters[1] - doorHalfWidth, 1.39, 2),
  bay(doorCenters[1] + doorHalfWidth, HALF, 1.39, 1)
];

// Use the rails in the active scene, not a separately smoothed reverse route.
// The outer track is longer on a bend. Measure offsets along it so the
// articulations and couplers stay together through curves and grades.
export function opposingTrack(route) {
  const { track } = route.geo, end = route.stops.at(-1).s;
  const rail = s => opposingPoint(route,s,route.height(s));
  const distance = new Float64Array(end + 1);
  const a = new T.Vector3(...rail(0)), b = new T.Vector3();
  for (let i = 1; i <= end; i++) {
    b.set(...rail(i));
    distance[i] = distance[i - 1] + a.distanceTo(b);
    a.copy(b);
  }
  const index = s => T.MathUtils.clamp(Math.floor(s), 0, end - 1);
  return (obj, s, offset, rear) => {
    const start = index(s);
    const target = distance[start] + (s - start) * (distance[start + 1] - distance[start]) + offset;
    let i = index(s + offset);
    while (i > 0 && distance[i] > target) i--;
    while (i < end - 1 && distance[i + 1] < target) i++;
    const at = i + (target - distance[i]) / (distance[i + 1] - distance[i]);
    a.set(...rail(at - 6));
    b.set(...rail(at + 6)).sub(a);
    const pitch = Math.atan2(b.y, Math.hypot(b.x, b.z));
    obj.position.set(...rail(at));
    const heading = track.gap(at-6) || track.gap(at+6) ? Math.atan2(-b.x,-b.z) : track.yaw(at);
    obj.rotation.set(rear ? pitch : -pitch, heading + (rear ? 0 : PI), 0, 'YXZ');
  };
}

// The cab glass leans back from the belt line. Both sides meet the nose
// along the same raked seam, even at the curved transition into the roof.
const rake = v => Math.max(0, v - .255) * 3.57 * Math.tan(15 * PI / 180);
const cabSeam = v => .38 + rake(v) + .064 * v;
const profile = (u, v) => {
  const edge = Math.abs(u), top = ease(Math.max(0, (v - .7) / .3));
  const half = 1.361 - .049*v - .044*top - .05*Math.max(0, 1-v*10);
  return [u*half, .19 + v*3.57 - .344*edge**2.65*top,
    -.221 + rake(v) + .35*edge**4 + .18*Math.max(0,(v-.82)/.18)**2];
};

// Elevation in (distance from the nose, height). The painted surround,
// inner molding and rubber seal all follow the same swept front edge.
export function cabSideWindow(border = 0) {
  const sill = 1.593 - border, top = 2.606 + border, back = 1.75 + border;
  const front = y => .64 + (y - 1.593) * .43 - border * 1.09;
  const r = .105 + border, bend = .206 + border;
  return new T.Shape().moveTo(back-r,sill)
    .quadraticCurveTo(back,sill,back,sill+r).lineTo(back,top-r)
    .quadraticCurveTo(back,top,back-r,top).lineTo(front(top)+bend,top)
    .quadraticCurveTo(front(top),top,front(top-bend),top-bend).lineTo(front(sill+r),sill+r)
    .quadraticCurveTo(front(sill),sill,front(sill)+r,sill).closePath();
}

// The inner glazing and its layered seal share one tapered opening.
const windowWidth = .98, windowHeight = .625;
function taper(g) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - .068 * p.getY(i)));
  g.computeVertexNormals();
  return g;
}

// Sweep the rubber lips and rolled fiberglass return around the original
// aperture. Each section gives the offset, depth toward the driver and
// baked contact light, so the recess stays shaded at oblique angles.
export function windowTrim(profile, side = 0) {
  const vertices = [], indices = [], colors = [];
  for (const [d,depth,light] of profile) {
    const path = side ? cabSideWindow(d) : roundedOutline(windowWidth+d,windowHeight+d,.028+d);
    const points = path.getPoints(12).slice(0,-1);
    if (side>0) points.reverse();
    const start = vertices.length/3, count = points.length;
    for (const [i,{x,y}] of points.entries()) {
      if (side) vertices.push(side*(1.244-depth),y,x);
      else vertices.push(x,y,depth);
      colors.push(light,light,light);
      if (!start) continue;
      const a = start+i, b = start+(i+1)%count;
      indices.push(a-count,b-count,a,b-count,b,a);
    }
  }
  const trim = new T.BufferGeometry();
  trim.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  trim.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  trim.setIndex(indices);
  if (!side) return taper(trim);
  trim.computeVertexNormals();
  return trim;
}

export function windscreen() {
  const glass = new T.PlaneGeometry(2 * windowWidth + .014, 2 * windowHeight + .014, 32, 12);
  const { position, uv } = glass.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = 2 * uv.getX(i) - 1, y = 2 * uv.getY(i) - 1;
    position.setZ(i, -.012 - .062 * (1-x*x) * (1-y*y));
  }
  return taper(glass);
}

export function cabPanels() {
  const front = new T.PlaneGeometry(1, 1, 50, 48);
  const { position, uv } = front.attributes;
  for (let i = 0; i < position.count; i++) {
    const col = i % 51;
    const u = T.MathUtils.clamp((25-col)/24, -1, 1), v = uv.getY(i);
    uv.setX(i, (1 - u) / 2);
    if (col === 0 || col === 50) position.setXYZ(i, u * 1.365, .19 + v * 3.295, cabSeam(v));
    else position.setXYZ(i, ...profile(u,v));
  }
  front.computeVertexNormals();
  const brow = new T.PlaneGeometry(1,1,48,3), roof = brow.attributes.position;
  for (let i = 0; i < roof.count; i++) {
    const u = (i%49-24)/24, t = Math.floor(i/49)/3;
    const [x,y,z] = profile(u,1);
    roof.setXYZ(i, x*(1+.05*t), y+(3.485-y)*t*t, z+(2.04-z)*t);
  }
  brow.computeVertexNormals();
  return { front, brow, lamp: profile(0,.927) };
}

// Cut openings in a single painted sheet so the roof seam and sill run
// across every doorway. Moving leaves sample the same paint at rest.
export function sidePanel(sign, dir = 0) {
  const doors = doorCenters.map(z => {
    const x = -sign * (z + .36 * dir), r = dir ? .356 : doorHalfWidth;
    return new T.Shape([
      new T.Vector2(x-r,.54), new T.Vector2(x+r,.54),
      new T.Vector2(x+r,2.748), new T.Vector2(x-r,2.748)
    ]);
  });
  const wall = new T.Shape();
  if (!dir) {
    wall.moveTo(-sign*HALF,.19);
    for (let i = 0; i <= 48; i++) {
      const v = i / 48;
      wall.lineTo(-sign*cabSeam(v), .19 + 3.295*v);
    }
    wall.lineTo(-sign*HALF,3.485);
    wall.holes = doors;
  }
  const geo = new T.ShapeGeometry(dir ? doors : wall);
  geo.rotateY(sign*PI/2).translate((dir ? 1.409 : 1.365)*sign,0,0);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = position.getZ(i)/HALF;
    uv.setXY(i, sign > 0 ? 1-u : u, (position.getY(i)-.19)/3.295);
  }
  return geo;
}
