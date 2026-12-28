import { CatmullRomCurve3, Vector3 } from 'three';
import { PI, Parts, faces, group, lit } from './gfx.js';
import { platformAt } from './geography.js';
import { MID, STREET_Y } from './roads.js';
import { surfaceFinish } from './surfaces.js';

const concrete = 0xb8bbb6, white = 0xf6f5ed, yellow = 0xefbc52;
const pitch = 3.16;
export const roadHalfWidth = lanes => lanes * pitch / 2 + .66;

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

// Pavement, lane markings and traffic share the same sampled normals.
// The reference level for a bridge may be well below the station plaza.
export function roadNetwork(parent) {
  const paths = [], bridges = [];
  function road(name, points, lanes, { speed = 0, oneWay = false, divided = false, cover = false,
    deck = p => p.y > .32, onSpan } = {}) {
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
    const half = roadHalfWidth(lanes);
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
      const raised = deck(path[i]) || deck(path[i-1]);
      onSpan?.(a,c,half,raised);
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
        if (raised) {
          quad(a(u), c(u), c(u,-.94), a(u,-.94), concrete);
          const lip = u+k*.062;
          quad(a(lip,-.62), c(lip,-.62), c(lip,-.79), a(lip,-.79), 0x596c72);
          if (i%5===0) {
            const joint = h => a(lip,h).map((p,j) => p + .024*(c(lip,h)[j]-p));
            quad(a(lip,-.77),a(lip,.56),joint(.56),joint(-.77),0x686f6d);
          }
        }
        if (!raised && !divided) continue;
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
        const line = edges.map(e => e(offset));
        if (dir < 0) line.reverse();
        paths.push({ line, root, speed: speed - i % 3, length, cars: Math.max(1, Math.floor(length / 69)) });
      }
    }
    return root;
  }
  const traffic = () => new Parts(parent, lit, true, paths.reduce((n, p) => n + p.cars, 0));
  return { road, paths, bridges, traffic };
}
