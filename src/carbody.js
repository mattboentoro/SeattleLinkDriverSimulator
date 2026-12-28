import * as T from 'three';
import { PI, ease } from './gfx.js';

export const HALF = 12.6;
export const doorCenters = [3.55, 10.44];

// The cab glass leans back from the belt line. Both sides meet the nose
// along the same raked seam, even at the curved transition into the roof.
const rake = v => Math.max(0, v - .255) * 3.57 * Math.tan(15 * PI / 180);
const cabSeam = v => .38 + rake(v) + .064 * v;

export function cabPanels() {
  const front = new T.PlaneGeometry(1, 1, 50, 48);
  const { position, uv } = front.attributes;
  const profile = (u, v) => {
    const edge = Math.abs(u), top = ease(Math.max(0, (v - .7) / .3));
    const half = 1.361 - .049*v - .044*top - .05*Math.max(0, 1-v*10);
    return [u*half, .19 + v*3.57 - .344*edge**2.65*top,
      -.221 + rake(v) + .35*edge**4 + .18*Math.max(0,(v-.82)/.18)**2];
  };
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
    const x = -sign * (z + .36 * dir), r = dir ? .356 : .75;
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
