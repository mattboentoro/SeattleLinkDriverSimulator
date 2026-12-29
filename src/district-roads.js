import { CatmullRomCurve3, Vector3 } from 'three';
import { PI, Parts, ease, faces, group, lit, mix } from './gfx.js';
import { platformAt } from './geography.js';
import { MID, STREET_Y } from './roads.js';
import { CURB, LANE, WALK, asphalt, carriageway, gold as yellow, paint as white, street } from './pavement.js';
import { surfaceFinish } from './surfaces.js';

const concrete = 0xb8bbb6;
export const streetLane = 3.16;
export const roadHalfWidth = lanes => lanes * streetLane / 2 + .66;
export const streetEdge = (at,marker,offset,lanes) => (u,h=0) => at(marker,offset+u*CURB/roadHalfWidth(lanes),h);

// Local +Z follows outbound travel, +X points to its left. The frame is
// identical on departure and arrival, including on a return run.
export function stationFrame(parent, route, stop) {
  return trackFrame(parent, route, stop.s - 24);
}

export function trackFrame(parent, route, s) {
  const frame = group(parent);
  frame.position.set(...route.geo.track.point(s, MID, STREET_Y));
  frame.rotation.y = route.geo.track.yaw(s) + (route.reverse ? 0 : PI);
  frame.updateMatrix();
  return frame;
}

export function stationCover(parent) {
  const part = group(parent);
  part.name = 'station-cover';
  return part;
}

export function bridgeCover(parent) {
  const span = stationCover(parent);
  span.userData.bridge = true;
  return span;
}

export function trackCoordinates(route, frame) {
  const inverse = frame.matrix.clone().invert(), sign = route.reverse ? -1 : 1;
  return (marker, right = 0, h = 0) => {
    const p = route.geo.track.point(platformAt(route, marker), MID + sign * right, STREET_Y + h);
    return new Vector3(...p).applyMatrix4(inverse).toArray();
  };
}

export function roadPath(points,step) {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const length = curve.getLength(), count = Math.ceil(length/step);
  // A spline otherwise dips below grade at a merge and lifts the
  // intersecting street where it should be flat.
  const path = Array.from({ length: count + 1 }, (_, i) => {
    const t = curve.getUtoTmapping(i / count);
    const j = Math.min(points.length - 2, Math.floor(t * (points.length - 1)));
    const a = points[j][1], b = points[j + 1][1], p = curve.getPoint(t);
    p.y = Math.max(Math.min(a, b), Math.min(p.y, Math.max(a, b)));
    return p;
  });
  return {path,length};
}

// Pavement, lane markings and traffic share the same sampled normals.
// The reference level for a bridge may be well below the station plaza.
export function roadNetwork(parent) {
  const paths = [], bridges = [];
  function road(name, points, lanes, { speed = 0, oneWay = false, divided = false, cover = false, marked = true,
    deck = p => p.y > .32, onSpan, opening, startEdge, endEdge, frontage = false, samples } = {}) {
    const root = group(parent);
    root.name = name;
    if (cover) bridges.push(root);
    const joined = !!(startEdge || endEdge);
    const through = (oneWay || divided) && joined;
    const highway = (oneWay || divided) && (joined || speed>=14);
    const step = through ? 2 : frontage || !marked || joined ? 1.5 : 3.5;
    const {path,length} = samples ?? roadPath(points,step), count = path.length-1;
    const wide = frontage && lanes===4;
    const pitch = wide ? 3.54 : frontage ? 3.84 : through ? LANE : streetLane;
    const median = divided && through ? 1.5 : 0;
    const half = frontage ? WALK+(wide ? LANE : 0) : median ? lanes*pitch/2+median+1.2 : roadHalfWidth(lanes);
    const edges = path.map((p, i) => {
      // A join to the track-relative freeway has a fixed cross section,
      // which is not necessarily normal to the last spline segment.
      if (i === 0 && startEdge) return startEdge;
      if (i === count && endEdge) return endEdge;
      // On short, staggered blocks the inside radius can be smaller than
      // the road width. Interpolate the two intersection faces instead.
      if (wide && startEdge && endEdge) {
        const t = ease(i/count);
        return (u,h=0) => {
          const a = startEdge(u), b = endEdge(u);
          return [p.x+mix(a[0]-path[0].x,b[0]-path[count].x,t),p.y+h,
            p.z+mix(a[2]-path[0].z,b[2]-path[count].z,t)];
        };
      }
      const a = path[Math.max(0, i - 1)], z = path[Math.min(count, i + 1)];
      const angle = Math.atan2(z.x - a.x, z.z - a.z);
      const dx = -Math.cos(angle), dz = Math.sin(angle);
      const blend = divided ? 24 : frontage ? 10 : 5;
      const tie = i < blend && startEdge || count-i < blend && endEdge;
      if (!tie) return (u, h = 0) => [p.x+dx*u,p.y+h,p.z+dz*u];
      // Rotate the cross-section gradually. Changing its normal in a
      // single step can fold the inside shoulder back over the next lane.
      const [x,,v] = tie(0), t = ease((tie===startEdge ? i : count-i)/blend);
      return (u,h=0) => {
        const [tx,,tz] = tie(u);
        return [p.x+mix(tx-x,dx*u,t),p.y+h,p.z+mix(tz-v,dz*u,t)];
      };
    });
    const vertices = [], colors = [];
    const quad = (a, c, d, e, color) => {
      vertices.push(...a, ...c, ...d, ...a, ...d, ...e);
      colors.push(color, color);
    };
    for (let i = 1; i <= count; i++) {
      const a = edges[i - 1], c = edges[i];
      const strip = (left, right, h, color) => quad(a(left, h), a(right, h), c(right, h), c(left, h), color);
      const raised = deck(path[i]) || deck(path[i-1]);
      onSpan?.(a,c,half,raised);
      if (frontage) street((l,r,tint) => strip(l,r,0,tint),yellow,wide,i%5<2);
      else if (highway) {
        const radius = lanes*pitch/2, shoulder = half-radius-median;
        const dashed = through ? (startEdge ? i-1 : count-i)%4===1 : i%3===0;
        if (oneWay) {
          carriageway((l,r,tint) => strip(l-radius,r-radius,0,tint),lanes,dashed,pitch,shoulder,shoulder);
        } else {
          if (median) strip(-.5,.5,0,asphalt);
          for (const k of [-1,1])
            carriageway((l,r,tint) => strip(k*(median+l),k*(median+r),0,tint),lanes/2,dashed,pitch,median ? 1 : 0,shoulder);
        }
      } else strip(-half, half, 0, asphalt);
      if (marked && !highway && !frontage) for (let j = 0; j <= lanes; j++) {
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
        if (raised) {
          quad(a(u), c(u), c(u,-.94), a(u,-.94), concrete);
          const lip = u+k*.062;
          quad(a(lip,-.62), c(lip,-.62), c(lip,-.79), a(lip,-.79), 0x596c72);
          if (i%5===0) {
            const joint = h => a(lip,h).map((p,j) => p + .024*(c(lip,h)[j]-p));
            quad(a(lip,-.77),a(lip,.56),joint(.56),joint(-.77),0x686f6d);
          }
        }
        if (!raised && (!divided || median) || opening?.(path[i-1],path[i],k)) continue;
        const edge = divided && !raised ? k * .22 : u;
        quad(a(edge), c(edge), c(edge,.67), a(edge,.67), concrete);
        strip(edge, edge - k * (raised ? .27 : .22), .67, white);
      }
    }
    const surface = faces(root, vertices, colors);
    surfaceFinish(surface.material, 'asphalt');
    surface.castShadow = path.some(deck);
    if (speed) {
      for (let i = 0; i < lanes; i++) {
        const offset = (i - lanes / 2 + .5) * pitch;
        const dir = oneWay || offset > 0 ? 1 : -1;
        const line = edges.map(e => e(offset+dir*median));
        if (dir < 0) line.reverse();
        paths.push({ line, root, speed: speed - i % 3, length, cars: Math.max(1, Math.floor(length / 69)) });
      }
    }
    return root;
  }
  const traffic = () => new Parts(parent, lit, true, paths.reduce((n, p) => n + p.cars, 0));
  return { road, paths, bridges, traffic };
}
