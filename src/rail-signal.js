import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, TAU, Parts, group, keep, panel, place } from './gfx.js';
import { reflective } from './daylight.js';
import { railSteel } from './surfaces.js';

const charcoal = 0x252a30, black = 0x11151a, steel = 0x84929d;
const cabinet = keep(new RoundedBoxGeometry(1, 1, 1, 2, .032));
const enamel = keep(reflective(new T.MeshPhongMaterial({ specular: 0x516071, shininess: 65 }), .16));
const turned = (points, start = 0, length = TAU) =>
  keep(new T.LatheGeometry(points.map(p => new T.Vector2(...p)), 40, start, length).rotateX(PI / 2));
const bezel = turned([[.94,0],[.99,.03],[1,.12],[.96,.18],[.79,.2],[.74,.16],[.74,0]]);
const guard = turned([[.17,0],[.17,.037],[.164,.042],[.16,.037],[.16,0]]);

// A rolled sheet above each lens, with a long brow and swept-back cheeks.
// Leave the underside open so the lamp is visible from the cab below.
function visor() {
  const g = turned([[1,0],[1,.98],[.99,1],[.964,.99],[.964,0]], .36*PI, 1.28*PI);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const rise = (1 - p.getY(i)) / 1.43;
    p.setZ(i, p.getZ(i) * (.08 + .92 * Math.sqrt(Math.max(0, 1 - rise*rise))));
  }
  g.computeVertexNormals();
  return g;
}
const hood = visor();
const lens = keep(new T.RingGeometry(0, 1, 40, 10));
const surface = lens.attributes.position;
for (let i = 0; i < surface.count; i++)
  surface.setZ(i, .22 * (1 - surface.getX(i)**2 - surface.getY(i)**2));
lens.computeVertexNormals();

// Mipmaps blend the individual LED cells or Fresnel ribs into a solid
// aspect at braking distance, without a draw call for each emitter.
function diffuser(led) {
  const n = 192, pixels = new Uint8Array(n*n*4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + .5 - n/2, y + .5 - n/2) / (n/2);
    const u = (x + .5) / 9 + .5 * (Math.floor(y/8) % 2), v = (y + .5) / 8;
    const dot = Math.hypot(u % 1 - .5, v % 1 - .5);
    const gain = led ? .12 + .88 * T.MathUtils.smoothstep(.5-dot, .03, .33) :
      .28 + .72 * (1 - (r * 9 % 1)**3);
    const i = (y*n+x)*4;
    pixels[i] = pixels[i+1] = pixels[i+2] = 255 * gain * (1 - .54*r*r);
    pixels[i+3] = 255;
  }
  const map = keep(new T.DataTexture(pixels, n, n));
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
const fresnel = diffuser(false), leds = diffuser(true);
export { bezel, hood, leds };

export function railSignal(parent, s, plate, junction) {
  const height = 2.84, head = place(group(parent), s, 2.11, height);
  const b = new Parts(head, railSteel, true), shades = b.layer(enamel);
  const w = junction ? .63 : .68, h = junction ? 1.24 : 1.43;
  const r = junction ? .291 : .207, spacing = junction ? .302 : .45;
  const bottom = -h/2, foot = -height - .29;
  b.cyl(0, (foot+bottom)/2, 0, .105, bottom-foot, steel);
  b.box(0, foot+.19, 0, .39, .38, .41, 0x737c81);
  b.box(0, bottom-.074, 0, w*.73, .166, .255, steel);
  b.cyl(0, bottom-.195, 0, .139, .11, 0x49535d);
  b.add(cabinet, 0, 0, -.015, w, h, .306, charcoal);
  b.box(0, 0, .138, w-.021, h-.024, .025, 0x24282e);
  b.box(0, h/2, 0, w+.015, .023, .338, 0x414850);
  for (const k of [-1, 1]) {
    b.box(w/2, k*h*.32, .062, .029, .134, .104, black);
    b.cyl(w/2, k*h*.32, .11, .018, .144, steel);
    for (const y of [-1,0,1]) b.cyl(k*(w/2-.037), y*(h/2-.046), .155, .009, .013, steel, PI/2);
  }
  const cable = -w/2-.049;
  b.cyl(cable+.033, h/2-.164, 0, .032, .093, black, 0, 0, PI/2);
  b.cyl(cable, -.108, 0, .019, h-.09, black);
  for (let y = bottom; y < h/2-.17; y += .031) b.cyl(cable, y, 0, .021, .009, 0x39414b);
  b.rod([cable,bottom-.06,0],[-.09,bottom-.47,0],.019,black);
  const px = junction ? .55 : 0, py = junction ? -spacing : h/2+.162;
  b.box(px, py, .078, .422, .191, .044, charcoal);
  if (junction) b.box(px/2, py, .04, px, .092, .08, charcoal);
  else b.box(0, h/2+.061, .04, .19, .134, .08, charcoal);
  panel(head, plate, px, py, .102, .409, .18);
  for (const k of [-1,1]) b.cyl(px+k*.19, py-.07, .105, .007, .011, steel, PI/2);

  function lamp(y, tint, light) {
    b.add(bezel, 0, y, .149, r, r, r, black);
    shades.add(hood, 0, y, .164, r, r, r*1.63, 0x1d232c);
    for (let i = 0; i < 3; i++) {
      const angle = TAU*i/3;
      b.cyl(.86*r*Math.sin(angle), y-.86*r*Math.cos(angle), .15+.2*r, .009, .014, steel, PI/2);
    }
    const map = junction ? leds : fresnel;
    const glass = new T.MeshPhongMaterial({ map, color: tint, specular: 0x3a434d, shininess: 42,
      emissive: light, emissiveMap: map, emissiveIntensity: 0 });
    const face = new T.Mesh(lens, reflective(glass, .065));
    face.position.set(0, y, .15+.14*r);
    face.scale.setScalar(.76*r);
    head.add(face);
    if (!junction) {
      b.add(guard,0,y,.186,1,1,1,black);
      for (let i = -2; i <= 2; i++) {
        const v = i*.056, u = Math.sqrt(.166**2 - v*v);
        b.rod([-u,y+v,.221],[u,y+v,.221],.0032,black);
        if (i%2) b.rod([v,y-u,.225],[v,y+u,.225],.0032,black);
      }
    }
    return glass;
  }
  const red = lamp(spacing, 0x58171e, 0xff0712);
  if (!junction) lamp(0, 0x513518, 0);
  const green = lamp(-spacing, 0x104039, 0x08ff75);
  b.finish();
  return stop => {
    red.emissiveIntensity = stop ? 4 : 0;
    green.emissiveIntensity = stop ? 0 : 2.5;
  };
}
