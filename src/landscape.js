import { Raycaster } from 'three';
import { PI, Parts, group, point, random } from './gfx.js';
import { landmarks, nearBellevue } from './geography.js';
import { Buildings, needle, wheel } from './scenery.js';
import { buildStadiumDistrict } from './stadiums.js';
import { junction } from './junction.js';
import { LENGTH } from './train.js';
import { buildAirport } from './airport.js';
import { buildBellevue } from './bellevue.js';
import { hasPlantCutaway } from './vegetation.js';

const sightline = new Raycaster();

function huskyStadium(b) {
  const roof = 0x594984;
  b.box(0, 3, 0, 166, 8, 202, 0x879497);
  b.box(0, 7, 0, 96, 1, 120, 0x70ad5a);
  for (const sign of [-1, 1]) {
    b.box(65 * sign, 19, 0, 41, 36, 192, 0xa59d94);
    b.box(64 * sign, 37, 0, 46, 8, 208, 0x435769);
    b.box(63 * sign, 42, 0, 61, 4, 210, roof);
    b.box(0, 12, sign * 87, 111, 19, 28, 0x36495b);
    const at = (i, h) => [53 * sign, 42 + h + 34 * Math.sin(PI * i / 18), 102 - i * 204 / 18];
    for (let i = 0; i < 18; i++) {
      b.rod(at(i, 0), at(i + 1, 0), 1.55, roof);
      b.rod(at(i, -8), at(i + 1, -8), 1.03, roof);
      b.rod(at(i, -8), at(i + 1, 0), .74, roof);
    }
  }
}

function model(parent, kind) {
  const obj = group(parent), b = new Parts(obj), city = new Buildings(obj);
  const rng = random(7182);
  if (kind === 'needle') needle(b, 0, 0, 0, 184);
  if (kind === 'wheel') wheel(b, 0, 28, 0, 26.5);
  if (kind === 'husky') {
    huskyStadium(b);
    obj.rotation.y = PI / 2;
  }
  if (kind === 'tower') {
    for (let i = 0; i < 3; i++) city.tower(i * 17 - 17, 0, i * 11, 26, 286 - i * 10, 38, .73);
    for (let i = 0; i < 28; i++) city.tower(123 - rng() * 569, 0, -38 - rng() * 627, 41, 74 + 144 * rng(), 44, rng());
  }
  if (kind === 'smith' || kind === 'clock') {
    const smith = kind === 'smith';
    city.tower(0, 0, 0, 28, smith ? 83 : 23, 41, .4, false);
    b.box(0, smith ? 99 : 37, 0, 14, 44, 14, smith ? 0xf2dfc5 : 0xb8754d);
    b.cone(0, smith ? 136 : 67, 0, 11, 31, 0x708d8b);
    if (!smith) b.cyl(0, 51, 7.1, 5, .61, 0xfff2d2, PI / 2);
  }
  if (kind === 'market') {
    b.box(0, 9, 0, 43, 19, 95, 0xd8b697);
    b.box(0, 19, 0, 45, 6, 103, 0xaa5241);
  }
  b.finish();
  city.finish();
  return obj;
}

export class Landscape {
  constructor(parent, route, ground) {
    this.root = group(parent);
    this.ground = ground;
    this.items = [];
    for (const p of landmarks) {
      // The Redmond campus and park are built into the blocks. A second,
      // distance-scaled copy would slide across SR 520 and the bridge.
      if (p.kind === 'mountain' || p.kind === 'campus' || p.kind === 'park') continue;
      if (p.kind === 'football' || p.kind === 'ballpark' || p.kind === 'airport') continue;
      if (p.kind === 'cityHall' || p.kind === 'bellevue') continue;
      this.items.push({ ...p, obj: model(this.root, p.kind) });
    }
  }
  cutaway(camera, s, items, mode, northgate) {
    const district = this.airport ?? this.bellevue;
    const indoors = !this.root.visible;
    // The camera can pass inside a deck or garage. Cast from the train out
    // so we still hit front faces, and cut away just that obstruction.
    const { origin, direction } = sightline.ray;
    const aim = offset => {
      origin.set(...point(s-offset,0,mode === 3 && offset !== 8.2 ? -.36 : 1.64));
      direction.subVectors(camera.position, origin);
      sightline.far = direction.length() + .45;
      direction.normalize();
    };
    // Leave the far platform roof in place. An obstruction can be a single
    // lift shaft or apartment block as well as an entire road deck.
    // The vegetation shader already clears individual plants. A hit on
    // a transparent leaf card must not cut away the entire street.
    const obstructs = part => sightline.intersectObject(part).some(hit => !hasPlantCutaway(hit.object));
    const hide = part => {
      if (part.visible && obstructs(part)) part.visible = false;
    };
    for (const offset of mode === 1 ? [LENGTH-4] : [1,8.2,LENGTH-7]) {
      aim(offset);
      // Keep a whole bridge in view when it covers just the nose or tail.
      const blocksTrain = part => mode !== 3 || !part.userData.bridge || offset === 8.2 || sightline.far < 14;
      if (!indoors && district?.root.visible) for (const part of district.cutaways) {
        if (blocksTrain(part)) hide(part);
      }
      for (const { covers, ceiling, left, right, roof } of items.values()) {
        if (indoors && !roof) continue;
        for (const { part, bounds } of covers) {
          if (blocksTrain(part) && bounds.distanceToPoint(origin) <= sightline.far && sightline.ray.intersectsBox(bounds)) {
            hide(part);
          }
        }
        // Orbit can pass through the portal before the train reaches it.
        if (mode===3 && ceiling && !roof && !indoors) {
          if (northgate && offset===8.2) {
            // Let the nose enter the portal. Cutting the bank for just
            // the nose leaves the planted roof suspended over bare rails.
            hide(left);
            hide(right);
            if (left.visible && right.visible) hide(ceiling);
            else ceiling.visible = false;
          } else if (this.bellevue?.root.visible) {
            for (const part of [ceiling,left,right]) hide(part);
          }
        }
      }
    }
    if (indoors || mode !== 3 || !this.sodo?.visible) return;
    aim(8.2);
    for (const part of this.cutaways) part.visible = !obstructs(part);
    // At either end of the garage the center ray can miss a wall that
    // still covers one of the two cars.
    if (this.garage?.visible) {
      for (const offset of [1, LENGTH - 1]) {
        aim(offset);
        if (sightline.intersectObject(this.garage).length) {
          this.garage.visible = false;
          break;
        }
      }
    }
  }
  update(d, enclosed, underground, orbitRange) {
    this.root.visible = !enclosed;
    if (enclosed) {
      if (this.bellevue) this.bellevue.skyline.visible = false;
      return;
    }
    const [east, south] = d.route.geo.locate(d.s);
    const [x, , z] = point(d.s);
    const at = d.route.geo.outbound(d.s);
    const southLine = d.route.line === 1;
    const nearby = at >= Math.min(4600,4915-orbitRange) &&
      at <= Math.max(southLine ? 5890 : 5400,(southLine ? 5480 : 5200)+orbitRange);
    if (nearby && !this.district) {
      this.sodo = group(this.root);
      this.district = buildStadiumDistrict(this.sodo, d.route);
      this.cutaways = junction(this.sodo, d.route, this.district);
      this.garage = this.sodo.getObjectByName('Metro employee garage');
    }
    if (this.sodo) this.sodo.visible = nearby;
    if (nearby) for (const part of this.cutaways) part.visible = true;
    const eastside = nearBellevue(d.route,d.s) || !southLine && at > 6856-orbitRange && at < 7744+orbitRange;
    if (eastside && !this.bellevue) this.bellevue = buildBellevue(this.root, d.route, this.ground);
    if (this.bellevue) this.bellevue.root.visible = eastside;
    if (eastside) {
      this.bellevue.skyline.visible = !underground;
      for (const part of this.bellevue.cutaways) part.visible = true;
    }
    const sea = southLine && at > Math.min(7420,7710-orbitRange) && at < Math.max(9690,9232+orbitRange);
    if (sea && !this.airport) this.airport = buildAirport(this.root, d.route, this.ground);
    if (this.airport) this.airport.root.visible = sea;
    if (sea) {
      const { plane, cutaways } = this.airport;
      for (const part of cutaways) part.visible = true;
      // Runway-relative takeoff, independent of train position or direction.
      const run = (d.time * 19 + 45) % 1200;
      plane.position.z = 239 - run;
      plane.position.y = .11 + Math.max(0, run - 274) * .155;
      plane.rotation.x = Math.min(.14, Math.max(0, (run - 251) / 160));
    }
    for (const { obj, xy, kind } of this.items) {
      const dx = xy[0] - east, dz = xy[1] - south;
      const distance = Math.hypot(dx, dz);
      obj.visible = distance < 8500;
      if (!obj.visible) continue;
      if (nearby && ['clock', 'smith', 'tower', 'wheel', 'market', 'needle'].includes(kind)) {
        const { position, scale, userData } = this.district;
        const [cx, cz] = userData.origin;
        const dx = xy[0] - cx, dz = xy[1] - cz;
        const k = kind === 'clock' ? scale.x : Math.min(scale.x, .23 / (1 + Math.hypot(dx, dz) / 2000));
        obj.position.set(position.x + cx * scale.x + dx * k, position.y, position.z + cz * scale.z + dz * k);
        obj.scale.setScalar(k);
        continue;
      }
      // Compress range and size together: bearings and angular sizes survive
      // both the reduced running distance and the renderer's far plane.
      const scale = .225 / (1 + distance / 2550);
      obj.position.set(x + dx * scale, -1.2, z + dz * scale);
      obj.scale.setScalar(scale);
    }
  }
}
