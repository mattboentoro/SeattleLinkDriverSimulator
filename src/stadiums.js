import * as T from 'three';
import { PI, Parts, faces, group, panel, random, surface, texture } from './gfx.js';
import { landmarks, stadiumDistrict } from './geography.js';
import { DOWNTOWN_I5_EDGE, STREET_Y, downtownFreeway, stadiumAvenues, stadiumOrigin } from './roads.js';
import { Buildings, parkingRow, tree } from './scenery.js';
import { depotBus, parkedDelivery } from './vehicles.js';
import { freightContainer } from './wayside.js';
import { sounder } from './sounder.js';
import { asphalt, bridge, glazing, masonry, paintedSteel, siding, surfaceFinish } from './surfaces.js';
import { asphalt as roadColor, gold, paint } from './pavement.js';

const white = 0xf5f7f6, navy = 0x123660, steel = 0x273b40, brick = 0xb7725d;
const concrete = 0xbcb7ab, shadow = 0x1c2b32;

function letters(text, color) {
  const map = texture(768, 112, (c, w, h) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 88px Arial';
    c.strokeStyle = '#242d3d';
    c.lineWidth = 11;
    c.strokeText(text, w / 2, h * .54, w - 20);
    c.strokeStyle = 'white';
    c.lineWidth = 4;
    c.strokeText(text, w / 2, h * .54, w - 20);
    c.fillStyle = color;
    c.fillText(text, w / 2, h * .54, w - 20);
  });
  return new T.MeshBasicMaterial({ map, alphaTest: .31 });
}

// The exterior wordmark has a split E and a blue FIELD on the same baseline.
function lumenWordmark() {
  const map = texture(1064, 112, c => {
    const lumen = new Path2D(`M16 17V91H94 M125 17V67Q125 91 151 91H191Q217 91 217 67V17
      M253 91V17L301 61L349 17V91 M385 17H465 M450 54H385V91H465 M501 91V17L590 91V17`);
    const field = new Path2D(`M638 99V17H711 M638 53H699 M741 9V99
      M847 17H775V91H847 M775 54H836 M875 9V91H943 M973 17H1005Q1047 17 1047 54T1005 91H973Z`);
    c.lineCap = c.lineJoin = 'round';
    c.shadowColor = '#132334';
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 6;
    c.lineWidth = 15;
    c.strokeStyle = '#f7fafb';
    c.stroke(lumen);
    c.lineCap = 'butt';
    c.lineJoin = 'miter';
    c.lineWidth = 16;
    c.strokeStyle = '#009fdf';
    c.stroke(field);
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

// Each pair of edge vertices carries the texture around the roof or facade.
function ribbon(root, sections, material) {
  const positions = [], uv = [], indices = [];
  for (const [i, [a, b]] of sections.entries()) {
    const u = i / (sections.length - 1), j = i * 2;
    positions.push(...a, ...b);
    uv.push(u, 0, u, 1);
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  root.add(new T.Mesh(geo, material));
}

function wingMaterial() {
  const map = texture(1024, 384, (c, w, h) => {
    c.fillStyle = '#164585';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#4391c650';
    for (let i = 0; i < w; i += 12) c.fillRect(i, 0, 1.5, h);
    c.fillStyle = 'white';
    c.textAlign = 'center';
    c.font = 'bold 116px Arial';
    c.fillText('L U M E N', w / 2, 186);
    c.font = 'bold 63px Arial';
    c.fillText('F I E L D', w / 2, 259);
  });
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide });
}

function curtainWall() {
  const map = texture(1536, 192, (c, w, h) => {
    const r = random(55), tint = c.createLinearGradient(0, 0, 0, h);
    for (const [y, color] of [[0, '#243b48'], [.26, '#487689'], [.62, '#62878c'], [1, '#253a42']])
      tint.addColorStop(y, color);
    c.fillStyle = tint;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      c.fillStyle = r() < .5 ? '#bce6dc29' : '#091e3130';
      c.fillRect(x, 0, 16, h);
      c.fillStyle = '#c2d1c8';
      c.fillRect(x, 0, x % 64 ? 1.1 : 2.4, h);
    }
    for (const y of [4, 57, 131, 187]) c.fillRect(0, y, w, 3);
  });
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide });
}

function field(root, baseball) {
  const map = texture(768, 768, (c, w) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#39814e' : '#428e58';
      c.fillRect(0, i * 48, w, 48);
    }
    if (baseball) {
      c.fillStyle = '#b36d48';
      c.beginPath();
      c.moveTo(219, 564);
      c.arc(219, 564, 225, -PI / 2, 0);
      c.closePath();
      c.fill();
      c.fillStyle = '#35834e';
      c.fillRect(231, 439, 112, 112);
      c.fillStyle = '#c87c55';
      c.beginPath();
      c.arc(287, 495, 20, 0, PI * 2);
      c.fill();
      c.fillStyle = 'white';
      c.fillRect(217, 81, 4, 503);
      c.fillRect(195, 562, 500, 4);
      for (const x of [219, 355]) for (const y of [427, 564]) c.fillRect(x - 4, y - 4, 8, 8);
    } else {
      c.fillStyle = '#173953';
      for (const y of [58, 650]) c.fillRect(240, y, 289, 55);
      c.fillStyle = 'white';
      for (const x of [236, 529]) c.fillRect(x, 58, 4, 652);
      for (let i = 0; i <= 100; i++) {
        const y = 114 + i * 5.4;
        if (i % 5 === 0) c.fillRect(240, y, 289, 2);
        for (const x of [353, 409]) c.fillRect(x, y, 6, 1.4);
      }
    }
  });
  const size = baseball ? 158 : 132;
  panel(root, new T.MeshBasicMaterial({ map }), 0, 4.72, 0, size, size, 0, -PI / 2);
}

function seating(root, baseball) {
  const vertices = [], colors = [];
  const span = (a, b, c, d, color) => {
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    colors.push(color, color);
  };
  const tiers = baseball ? [0x1b4546, 0x335658] : [0x1e4161, 0x345879];
  const edge = (j, row, y) => {
    const a = j * PI / 24;
    const corner = v => Math.sign(v) * Math.abs(v) ** (baseball ? .81 : .54);
    return [(baseball ? 67 + 1.19 * row : 35 + 2.16 * row) * corner(Math.cos(a)),
      y, (baseball ? 64 + row : 65 + 1.27 * row) * corner(Math.sin(a))];
  };
  for (let i = 0; i < 48; i++) {
    const angle = (i + .5) * PI / 24;
    const upper = baseball ? Math.cos(angle) < -.28 || Math.sin(angle) > .48 : Math.sin(angle) > -.81;
    for (let row = 0; row < (upper ? 26 : 10); row++) {
      const y = 4.9 + row * 1.1 + (row > 10 ? 2.4 : 0);
      const next = row === 10 ? y + 3.5 : y + 1.1;
      const c = row === 10 || row === 18 ? 0xa7b2b7 : tiers[row % 2];
      span(edge(i, row, y), edge(i + 1, row, y), edge(i + 1, row + 1, next), edge(i, row + 1, next), c);
    }
    const h = upper ? 35.9 : 15.9, row = upper ? 26 : 10;
    span(edge(i, row, h), edge(i + 1, row, h), edge(i + 1, row, 0), edge(i, row, 0), shadow);
  }
  faces(root, vertices, colors);
}

function lumenField(root) {
  const b = new Parts(root), roof = wingMaterial(), wall = curtainWall(), logo = lumenWordmark();
  b.box(0, 2, 0, 169, 5, 190, 0x706a61);
  field(root, false);
  seating(root, false);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      b.box(side * 56, 20, end * 109, 12, 40, 12, brick);
      b.box(side * 56, 40, end * 109, 14, 3.4, 14, concrete);
      b.box(side * 56, 48, end * 109, 4.3, 14, 4.3, brick);
      b.box(side * 56, 55, end * 109, 5.4, 1.2, 5.4, white);
      // Keep the concourse recessed behind the piers. The sign sits on
      // the brick lintel at each corner, not across the curved glass.
      const corner = group(root);
      corner.position.set(side * 80.2, 0, end * 96.3);
      corner.rotation.y = Math.atan2(side * 4.45, end * 5.65);
      corner.updateMatrix();
      b.transform = corner.matrix;
      b.box(0, 14.5, -.8, 39.4, 29, 9, shadow);
      for (let y = 4; y < 29; y += 6.8) b.box(0, y, 3.95, 39.6, .94, 1.6, concrete);
      for (let i = 0; i < 6; i++) b.box((i - 2.5) * 7.2, 14.5, 3.2, 3.8, 29, 5.2, brick);
      b.box(0, 31.2, 1.5, 40, 5.4, 8.8, brick);
      b.box(0, 34, 1.5, 40.4, .24, 9.1, concrete);
      b.transform = null;
      panel(corner, logo, 0, 31.2, 6.02, 34, 3.9).name = 'Lumen Field logo';
    }
    // The roof is a pair of crescent-shaped blue wings with a white
    // bowstring truss along each inner edge, not a full-width dome.
    const wing = [], glazing = [];
    const section = i => {
      const t = i / 14 - 1, rise = 1 - t * t, z = t * 110;
      const x = side * (56 + 58 * Math.sqrt(rise));
      const post = side * (54 + 51 * Math.sqrt(rise));
      return {
        top: [side * 55, 41 + 38 * rise, z],
        inner: [side * 55, 41 + 17 * rise, z],
        outer: [x, 41 + 10 * rise, z],
        frame: [post, 32, z], base: [post, 0, z]
      };
    };
    for (let i = 0; i <= 28; i++) {
      const s = section(i);
      wing.push([s.outer, s.inner]);
      if (i >= 5 && i <= 23) {
        const x = s.frame[0] + side * 3.15;
        glazing.push([[x, 18, s.frame[2]], [x, 31.6, s.frame[2]]]);
      }
    }
    ribbon(root, side > 0 ? wing.reverse() : wing, roof);
    ribbon(root, glazing, wall);
    for (let i = 0; i < 28; i++) {
      const a = section(i), c = section(i + 1);
      b.beam(a.top, c.top, 3, 2.9, white);
      b.beam(a.inner, c.inner, 2.3, 2, white);
      b.beam(a.outer, c.outer, 1.5, 2.8, 0x102d51);
      if (i % 2 === 0) b.beam(a.top, a.inner, 1, 1.05, white);
      b.beam(i % 2 ? a.top : a.inner, i % 2 ? c.inner : c.top, 1.12, .97, white);
      b.beam(a.inner, a.outer, .72, 1.3, concrete);
      b.beam(a.outer, a.frame, .86, .88, white);
      b.beam(a.outer, c.frame, .72, .72, white);
      b.beam(a.frame, c.outer, .72, .72, white);
      b.beam(a.frame, a.base, 2.6, 2.5, i % 3 ? concrete : brick);
      const band = (y, width, height, color) =>
        b.beam([a.frame[0], y, a.frame[2]], [c.frame[0], y, c.frame[2]], width, height, color);
      band(4.3, 3.3, 8.6, 0x958573);
      band(9, 5, .88, 0xd8d1bb);
      band(17.6, 6.8, 1.8, 0xcabda9);
      band(24.6, 3.4, 12, i < 5 || i >= 23 ? brick : shadow);
      band(32, 7, 1.3, 0xc5c6b9);
      if (i > 3 && i < 25) b.beam([a.frame[0] - 5 * side, 10, a.frame[2]],
        [c.frame[0] - 5 * side, 10, c.frame[2]], 6, 11, shadow);
    }
    for (const z of [-43, 43]) {
      b.box(side * 106, 24, z, 6, 5, 13, shadow);
      b.box(side * 106, 27, z, 7, 1, 14, concrete);
    }
  }
  for (let i = 0; i < 17; i++)
    b.box(0, 9 + i * 1.65, -70 - 2.15 * i, 60 - 2 * i, 1.7, 2.28, i % 2 ? 0x526371 : 0x293856);
  b.box(0, 26, -110, 13, 52, 13, brick);
  b.box(0, 42, -110, 37, 20, 9, navy);
  b.box(0, 52, -110, 38, 1.8, 10, white);
  b.box(0, 28, 102, 61, 14, 8, 0x263d52);
  for (const k of [-1, 1]) b.box(k * 27, 14, 103, 4.8, 28, 5.6, steel);
  b.finish();
}

function ballpark(root) {
  const b = new Parts(root);
  b.box(0, 2, 0, 184, 5, 177, 0x665f52);
  field(root, true);
  seating(root, true);
  for (const dir of [-1, 1]) {
    const end = dir > 0 ? 144 : 173;
    b.box(-7, 14, dir * 95, 184, 28, 7, 0x96533f);
    for (let x = -90; x < 85; x += 9) {
      for (const y of [6, 15, 23]) b.box(x, y, dir * 99, 6.45, 5.4, 1.1, 0x283d43);
      b.box(x, 28, dir * 99, 9.1, 1.6, 2.5, concrete);
    }
    b.box((end - 98) / 2, 43.5, dir * 100, end + 98, 3.1, 4.8, steel);
    b.box((end - 98) / 2, 45.5, dir * 100, end + 98, .8, 5.2, 0x919ca1);
    for (let x = -94; x < 90; x += 18) {
      b.box(x, 35, dir * 100, 1.9, 17, 2.8, steel);
      b.beam([x, 28, dir * 100], [x + 18, 42, dir * 100], 1.3, .96, steel);
    }
  }
  b.box(-100, 16, 0, 10, 32, 182, brick);
  b.cyl(-96, 18, 87, 17, 36, 0x9b5847);
  b.cyl(-96, 36, 87, 18, 1.7, concrete);
  b.box(-18, 30, -83, 65, 22, 5, 0x142b36);
  b.box(-18, 42, -83, 67, 2.7, 6, steel);
  for (const [x, z] of [[-34, -60], [63, 38]]) b.cyl(x, 28, z, .68, 47, 0xffc748);
  for (let i = -4; i <= 4; i++) {
    const z = i * 17;
    b.box(86, 10, z, 2.3, 20, 2.3, steel);
    for (const y of [5, 11, 17]) {
      b.box(82, y, z, 13, 1.15, 17.04, 0x616561);
      b.box(89, y + 1.36, z, .67, .74, 17.08, 0x365550);
      if (i % 3 === 0) b.beam([89, y - 5.4, z - 7], [89, y, z + 7], 2.5, .81, concrete);
    }
  }
  b.finish();
  const roof = group(root);
  roof.position.set(117, 0, 0);
  roof.rotation.y = -.14;
  retractableRoof(roof);
}

function retractableRoof(root) {
  const b = new Parts(root);
  const arc = (x, i, lift = 0) => {
    const t = i / 16 - 1;
    return [x, 46 + 20 * (1 - t * t) + lift, t * 101];
  };
  // Two smaller panels tuck under the middle span over the railway.
  for (let i = 0; i < 32; i++) {
    for (const [x, w, y, color] of [[-6, 88, 0, 0xb9bfc1], [-27, 49, -5, 0x828787], [19, 50, -5, 0x767f82]])
      b.beam(arc(x, i, y), arc(x, i + 1, y), w, 1.25, color);
    for (const x of [-49, -19, 10, 39]) {
      const top = j => arc(x, j, 3 + 10 * (1 - (j / 16 - 1) ** 2));
      b.beam(arc(x, i), arc(x, i + 1), 1.24, 1.34, steel);
      b.beam(top(i), top(i + 1), 1.08, 1.12, steel);
      b.beam(arc(x, i), top(i + 1), .72, .72, steel);
      b.beam(top(i), arc(x, i + 1), .72, .72, steel);
      b.beam(arc(x, i, -8), arc(x, i + 1, -8), 1.1, 1.2, steel);
      b.beam(arc(x, i, i % 2 ? 0 : -8), arc(x, i + 1, i % 2 ? -8 : 0), .93, .93, steel);
    }
    b.beam(arc(44, i, -7), arc(44, i + 1, -7), 1, 9.5, i % 2 ? 0xa6a399 : 0xb4afa3);
    b.beam(arc(44, i, -12), arc(44, i + 1, -12), 1.5, 1.38, steel);
    b.beam(arc(44, i, -2.1), arc(44, i + 1, -2.1), 1.36, .88, steel);
    b.box(...arc(0, i, -9), 88, .85, 1.1, steel);
  }
  for (const dir of [-1, 1]) {
    for (const x of [-46, -18, 9, 36]) {
      b.box(x, 22.8, dir * 98, 2.94, 45.6, 3.32, steel);
      for (const y of [0, 15, 30]) {
        b.box(x, y + 14.5, dir * 87, 2, 1.7, 23, steel);
        b.beam([x, y, dir * 98], [x, y + 15, dir * 75], 1.3, 1.3, steel);
        b.beam([x, y + 15, dir * 98], [x, y, dir * 75], 1.3, 1.3, steel);
      }
      b.box(x, 22.8, dir * 75, 2.32, 45.6, 2.32, steel);
      b.box(x, 45, dir * 97, 10, 4.7, 7, 0x455558);
      b.beam([x, 31, dir * 75], [x, 48, dir * 49], 1.6, 1.8, steel);
    }
  }
  panel(root, letters('T-MOBILE PARK', '#e64a8e'), 45.2, 59.3, 0, 74, 10.2, PI / 2);
  b.finish();
}

function yard(root) {
  const b = new Parts(root);
  b.box(-1142, -20.6, 1130, 848, 40, 2320, 0x888e8c);
  b.box(-927, 11, 751, 96, 22, 159, 0xc2b9a6);
  b.box(-927, 22, 751, 100, 3, 160, 0xe3dfd6);
  for (let z = 690; z < 820; z += 21) b.box(-924, 23.8, z, 78, .97, 5.6, 0xbfc5c5);
  b.transform = new T.Matrix4().makeRotationY(-.16).setPosition(-834, 0, 744);
  garage(b, 0, 0, 68, 155, 8, 3.13, 0xd2c8ac);
  for (const k of [-1, 1]) {
    b.box(30, 13.6, k * 67, 11, 27.2, 15, 0xc1b699);
    b.box(35.7, 14, k * 67, .6, 26, 6, 0x54636c);
    b.box(30, 27.4, k * 67, 12, .8, 16, 0xe1dbc3);
  }
  b.transform = null;
  const rail = stadiumDistrict.railway, spacing = 9.2;
  for (let i = 1; i < rail.length; i++) {
    const [x, z] = rail[i - 1], [u, v] = rail[i];
    b.beam([x, .35, z], [u, .35, v], 58, .6, 0x73695e);
    for (let track = -2; track <= 2; track++) {
      const dx = spacing * track;
      b.beam([x + dx, .78, z], [u + dx, .78, v], 6.3, .34, 0x47403b);
      for (const k of [-1.58, 1.58]) b.beam([x + dx + k, 1, z], [u + dx + k, 1, v], .63, .36, 0xc8c7bd);
    }
  }
  sounder(root,rail,-spacing);
  // South Royal Brougham Way separates the event center and the ballpark.
  const road = b.layer(bridge);
  for (const [x,y,u,h] of [[-1135,.21,-995,.21],[-995,.21,-888,4.45],[-888,4.45,-746,4.45]]) {
    road.beam([x,y-.95,844],[u,h-.95,844],17,1.9,0x6b7379);
    road.beam([x,y+.03,844],[u,h+.03,844],.28,.058,0xf1c05a);
    for (const z of [836,852]) {
      road.beam([x,y+.42,z],[u,h+.42,z],.86,1.54,concrete);
      road.beam([x,y+1.34,z],[u,h+1.34,z],.14,.14,steel);
    }
  }
  for (const [x,y] of [[-930,2.77],[-887,4.45],[-824,4.45],[-749,4.45]])
    road.box(x,y/2-1.34,844,2.24,y-.84,15.8,concrete);
  // Coach yard immediately south of the open roof.
  for (let i = 0; i < 4; i++) {
    const x = -837 - i * 8;
    b.box(x, .24, 1324, 7.8, .79, 439, 0x6c665e);
    for (const k of [-1, 1]) b.box(x + 1.42 * k, .72, 1324, .36, .21, 439, 0xc3bfb1);
    for (let j = 0; j < 7; j++) {
      const z = 1152 + i * 29 + j * 32;
      b.box(x, 2.9, z, 4.16, 4.2, 30.8, 0xbdc2be);
      b.box(x, 5.21, z, 3.36, .56, 30.5, 0xe7e6e2);
      b.box(x, 3.34, z, 4.27, 1.46, 28, 0x284259);
    }
  }
  for (let z = 879; z < 1240; z += 47) {
    b.cyl(-739, 6, z, .19, 12, steel);
    b.box(-739, 12, z, 5, .5, .68, concrete);
    for (const k of [-1, 1]) b.box(-739 + 2 * k, 11.64, z, 1.6, .46, .82, white);
  }
  b.finish();
}

function garage(b, x, z, w, d, levels, step, color) {
  const h = step * levels;
  b.box(x, h / 2, z, w - 4, h, d - 3, 0x353a41);
  for (let i = 0; i <= levels; i++) {
    b.box(x, .44 + step * i, z, w, 1.1, d, color);
    b.box(x, 1.15 + step * i, z, w + .36, .33, d + .4, 0xe1dacf);
  }
  const bays = Math.round(d / 13), posts = Math.round(w / 10);
  for (const k of [-1, 1]) {
    for (let i = 0; i <= bays; i++)
      b.box(x + k * w / 2, h / 2, z + d * (i / bays - .5), 1.66, h + 4.7, 1.53, color);
    for (let i = 1; i < posts; i++)
      b.box(x + w * (i / posts - .5), h / 2, z + k * d / 2, 1.6, h + 4.6, 1.48, color);
    b.box(x + k * (w / 2 - .55), h + 1.84, z, .59, 1, d, color);
    b.box(x, h + 1.84, z + k * (d / 2 - .55), w, 1, .59, color);
  }
  b.box(x, h + 1.28, z, w - 2.1, .22, d - 2.1, 0x878684);
}

// Both lines see the same west-facing screens and fenced staff crossing.
// The 1 Line needs a longer span to clear the full-size tracks and wires.
export function metroGarage(b, x, z, w, d, step, crossing, stairs) {
  garage(b, x, z, w, d, 5, step, 0xb9b6aa);
  const face = x - w / 2, top = 5 * step + 2.35;
  for (const [a, end] of [[z - d / 2 + 2, crossing - 2], [crossing + 2, z + d / 2 - 2]]) {
    for (let y = step + 1; y < top; y += .38)
      b.box(face - .9, y, (a + end) / 2, .12, .24, end - a, 0xa49f91);
    for (let i = a; i <= end; i += 2.7)
      b.box(face - 1, (top + step) / 2, i, .15, top - step, .12, 0xd0c9bc);
  }
  const y = 3 * step + 1, center = (face + stairs) / 2, span = face - stairs + 2;
  b.box(center, y - .44, crossing, span, .82, 2.56, concrete);
  b.box(center, y - .92, crossing, span, .24, 1.88, steel);
  for (const k of [-1, 1]) {
    const edge = crossing + 1.18 * k;
    for (let i = stairs - 1; i <= face; i += 1.36) b.box(i, y + 1, edge, .057, 2.1, .055, steel);
    for (const h of [.37, 1, 1.96]) b.box(center, y + h, edge, span, .055, .055, steel);
    for (let i = stairs + 3; i < face; i += 4.08) b.cyl(i, y + 1.2, edge, .28, .068, 0xc65045, PI / 2);
    const side = stairs + 1.02 * k;
    b.cyl(side, (y - 1) / 2, crossing, .34, y - .8, concrete);
    b.beam([side, y - .29, crossing + 1], [side, -.29, crossing + 19], .22, .49, steel);
    b.beam([side, y + 1, crossing + 1], [side, 1, crossing + 19], .09, .09, steel);
    for (let i = 0; i <= 8; i++) b.box(side, y * (1 - i / 8) + .42, crossing + 1 + 2.25 * i, .076, 1.21, .074, steel);
  }
  for (let i = 0; i < 48; i++)
    b.box(stairs, y * (47.5 - i) / 48, crossing + 1.19 + i * .375, 2.1, y / 48 + .07, .42, concrete);
  b.box(stairs,-.11,crossing+20.25,3.21,.36,3.66,concrete);
  for (const k of [-1,1]) b.cyl(stairs+k*1.36,.57,crossing+21.7,.083,1.16,steel);
}

function marinersGarage(b, x, z, w, d, levels) {
  garage(b, x, z, w, d, levels, 3.6, 0xb5b0aa);
  for (let i = 0; i < levels; i++) {
    const a = i % 2 ? 1111 : 1124, end = i % 2 ? 1124 : 1111;
    b.beam([-906, i * 3.6, a], [-906, (i + 1) * 3.6, end], 3.2, .65, concrete);
    b.box(-906, i * 3.6, a, 4.1, .6, 3.2, concrete);
  }
  for (const end of [1110, 1126]) b.box(-904, 9, end, 1.24, 19, 1.24, steel);
  b.box(-970, 11, 1117, 11, 22, 14, 0x435864);
  b.box(-970, 22, 1117, 13, .94, 15, steel);
  for (const y of [11.4, 15, 18.6, 19.5]) b.box(-972, y, 1086, 7.2, .76, 52, steel);
  for (const k of [-1, 1]) {
    const x = -972 + k * 3.4;
    for (let i = 0; i < 8; i++) {
      const a = 1060 + 6.5 * i;
      b.box(x, 15.28, a, .55, 8.16, .55, steel);
      b.beam([x, 11.4, a], [x, 18.6, a + 6.5], .46, .48, steel);
      b.beam([x, 18.6, a], [x, 11.4, a + 6.5], .46, .48, steel);
    }
  }
}

function districtBlock(b, rng, x, z, w, d, n, type) {
  if (type === 'garage') return marinersGarage(b, x, z, w, d, n);
  const glass = type === 'glass' || n > 9, shed = type === 'shed';
  const h = n * (glass ? 3.86 : 3.6) + (shed ? 2 : 0);
  const color = glass ? 0x57737c : type === 'hotel' || type === 'brick' ? 0x985947 :
    type === 'office' ? 0xa8b7bf : shed ? [0x9ba7a6, 0xb1a28e, 0xa9b2b8][Math.floor(rng() * 3)] :
    [0xb48465, 0x8e5240, 0xc6ac94, 0x875b46][Math.floor(rng() * 4)];
  b.box(x, h / 2 - .35, z, w, h + .7, d, color);
  if (shed) {
    for (let i = 8; i <= d - 5; i += 16) {
      b.box(x, h + .5, z - d / 2 + i, w * .62, .65, 2.4, 0x749399);
      for (const k of [-1, 1]) {
        const edge = x + k * w * .5, door = z - d / 2 + i;
        b.box(edge, 2.4, door, .63, 4.8, 9.1, 0x404f56);
        b.box(edge + .34 * k, 2.19, door, .18, 4.38, 8.3, 0x849299);
        b.box(edge + .47 * k, 3.16, door, .15, .65, 7.65, steel);
      }
    }
    b.box(x, h - 1.88, z, w + .86, 1.12, d + .86, 0x586b70);
  } else {
    const pitch = h / n;
    for (let i = 0; i < n; i++) b.layer(glazing).box(x, pitch * (i + .5), z, w + .44, pitch * (glass ? .84 : .58), d + .42,
      glass ? 0x386275 : type === 'hotel' ? 0x9fb6c0 : 0x334550);
    for (let u = 0; u < d; u += 5.7) b.box(x, h / 2, z + u - d / 2, w + .91, h, glass ? .32 : 1.47, color);
    for (let u = 0; u < w; u += 6) b.box(x + u - w / 2, h / 2, z, glass ? .32 : 1.46, h, d + .87, color);
    b.box(x, 3.57, z, w + 1.72, .6, d + 1.93, 0x626661);
    b.box(x - .21 * w, h + 2.2, z, w * .24, 3.8, d * .26, 0x79858b);
    if (type === 'office') {
      b.box(x, .64, z, w + 1.17, 1.32, d + 1.05, 0x697886);
      b.box(x, h - .27, z, w + 2, .65, d + 2, concrete);
    }
    if (type === 'hotel') {
      b.box(x + 5, h + 1.02, z, 10, 1, 21, 0xdbddcf);
      b.box(x + 5, h + 1.57, z, 8, .14, 19, 0x4bb9cc);
    }
  }
  b.box(x, h, z, w + 1.4, .67, d + 1.4, glass ? steel : 0xddd7c7);
  b.box(x, h + .4, z, w - 1.35, .25, d - 1.4, shed ? 0xb7c2c4 : 0x8e9796);
}

// The ramp and the gap in the west sidewalk must share the same curb.
// x, north and south are district coordinates; height and width are playable.
export function fourthExit(route) {
  const { scale } = stadiumOrigin(route), close = route.line === 1;
  const z = stadiumDistrict.ramps[0].at(-1)[1], half = close ? 4.48 : 3.25;
  const x = close ? stadiumAvenues[0][0] - 5.95/scale : -686 - 10.5;
  const y = STREET_Y + (close ? .06 : .065 + .16*scale);
  return { x, y, z, half, north:z-half/scale, south:z+half/scale };
}

function loadingHall(b,x,z,angle,depth,h,wall) {
  b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x,0,z);
  const w = 12, mid = depth/2;
  b.box(0,h/2,mid,w,h,depth,wall);
  b.box(0,.63,mid,w+.14,1.26,depth+.14,0x925b49);
  b.box(0,h,mid,w+.44,.27,depth+.48,0x636e74);
  for (let u=.3; u<w; u+=.61) b.box(u-w/2,h+.15,mid,.053,.061,depth+.42,0x99a0a1);
  b.layer(glazing).box(0,h-1.1,depth,w-.96,1.03,.13,0x374850);
  for (let u=0; u<=w; u+=2) b.box(u-w/2,h/2,depth,.15,h,.22,wall);
  for (const side of [-1,1]) {
    const edge = side*w/2;
    b.layer(glazing).box(edge,h-1.1,mid,.12,1.03,depth-1,0x374850);
    for (let v=.4; v<depth; v+=2.4) b.box(edge,h/2,v,.22,h,.15,wall);
    const u = side*w*.27;
    b.box(u,h+.52,depth*.69,1.84,.71,1.36,0xb3b8b7);
    b.cyl(u,h+.91,depth*.69,.47,.09,steel);
    b.cyl(u*.61,h+.49,depth*.78,.14,.64,0xc6cbca);
  }
  b.box(0,4.35,-.81,w+.22,.18,1.95,0xd6d4c6);
  b.box(0,4.29,-1.78,w+.29,.24,.12,0x495d64);
  for (const u of [-4,0,4]) {
    b.box(u,2,-.1,3.57,4,.28,shadow);
    b.layer(siding).box(u,1.96,-.25,3.12,3.71,.07,0x9fa6a5);
    b.layer(glazing).box(u,2.81,-.3,2.85,.51,.07,0x344453);
    b.box(u,h+.24,depth*.29,1.48,.18,2.26,0x9db0b6);
    for (const k of [-1,1]) {
      b.box(u+k*1.48,.44,-.35,.27,.76,.24,0x25282a);
      b.cyl(u+k*1.84,.56,-.6,.09,1.12,gold);
    }
  }
  b.transform = null;
}

function yardFence(b, outline) {
  const map = texture(256,192,(c,w,h) => {
    c.strokeStyle = '#849095';
    c.lineWidth = 1.35;
    c.beginPath();
    for (let x=-h; x<w; x+=16) {
      c.moveTo(x,0); c.lineTo(x+h,h);
      c.moveTo(x,h); c.lineTo(x+h,0);
    }
    c.stroke();
  });
  const mesh = new Parts(b.parent,new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}));
  const wire = new T.PlaneGeometry();
  for (let i=1; i<outline.length; i++) {
    const [x,z] = outline[i-1], [u,v] = outline[i], dx = u-x, dz = v-z;
    const length = Math.hypot(dx,dz), n = Math.ceil(length/2.8);
    b.beam([x,-.15,z],[u,-.15,v],.19,.41,concrete);
    for (const y of [.19,2.03]) b.beam([x,y,z],[u,y,v],.061,.057,steel);
    for (let j=0; j<n; j++) {
      const a = x+dx*j/n, c = z+dz*j/n;
      b.cyl(a,1.07,c,.056,2.14,steel);
      mesh.add(wire,a+dx/(2*n),1.11,c+dz/(2*n),length/n,1.84,1,white,0,Math.atan2(-dz,dx));
    }
  }
  for (const [x,z] of [outline[0],outline.at(-1)]) {
    b.cyl(x,1.12,z,.12,2.24,steel);
    b.cyl(x,.58,z,.13,.71,gold);
  }
  mesh.finish();
}

const royal = stadiumDistrict.royalBrougham[2][1], royalHalf = 8, yardWalk = 1.8;
const yardFront = route => downtownFreeway(route)[0]-DOWNTOWN_I5_EDGE-yardWalk;

// The same yard faces 6th Ave on the 1 Line and backs onto I-5 in the
// compressed 2 Line view. Local +X is west from the fence, +Z is north.
export function industrialCenter(parent,route,district) {
  const sixth = route.line===1, scale = district.scale.x, size = sixth ? .9 : .7;
  const frame = group(parent), buildings = group(frame), rng = random(1768);
  frame.name = 'Stadium industrial center';
  frame.rotation.y = PI;
  frame.scale.setScalar(size);
  // The outbound flyover sweeps farther into the corner. Run the drive
  // between its piers instead of putting a support through a loading bay.
  const lead = sixth ? 0 : route.reverse ? yardWalk : 18.6;
  const south = sixth ? 768 : royal-royalHalf;
  frame.position.set(sixth ? district.position.x+stadiumAvenues[1][0]*scale-5.95-yardWalk : yardFront(route),
    sixth ? STREET_Y+.06 : district.position.y+.48*scale, district.position.z+south*scale-lead);
  const b = new Parts(frame,masonry,true), road = b.layer(asphalt);
  const corner = [[18,0],[27.5,18]], back = [[27.5,60],[0,60]];
  const walk = yardWalk/size, width = 6.6, gate = sixth ? 18-width : 6;
  // One asphalt surface runs through the open gate to the street. The
  // concrete truck apron starts beyond the chamfered employee lot.
  const lot = [[0,0]];
  if (sixth) {
    yardFence(b,[[0,gate],[0,0],...corner,...back,[0,gate+width]]);
    lot.push(...corner,[-walk,gate+width],[-walk,gate],[0,gate]);
  } else {
    const run = lead/size, end = run+2*royalHalf*scale/size;
    yardFence(b,[[gate+width,0],...corner,...back,[0,0],[gate,0]]);
    lot.push([gate,0],[gate,-run],[gate+width,-run],[gate+width,0],...corner,[0,18]);
    b.box(-walk/2,-.15,(60-end)/2,walk,.48,60+end,concrete);
    for (const [a,c] of [[0,gate],[gate+width,18]]) b.box((a+c)/2,-.15,-walk/2,c-a,.48,walk,concrete);
    for (const k of [-1,1]) {
      const x = gate+(1+k)*width/2;
      if (run>walk) b.box(x+k*.18,-.1,-(run+walk)/2,.36,.44,run-walk,concrete);
      road.box(x-k*.24,.012,-run/2,.11,.024,run,paint);
    }
  }
  surfaceFinish(surface(frame,lot,0,0x555d62).material,'asphalt');
  b.box(13.75,-.21,39,27.5,.42,42,0x96948d);

  const shops = new Buildings(buildings);
  shops.warehouse(13.7,0,50.25,-PI/2,1,6.1,rng);
  const hall = shops.trim;
  loadingHall(hall,6.5,26,0,11,5.61,0xc4bdaf);
  loadingHall(hall,19.6,24,PI/2,7.1,5.14,0x9b9f9c);
  // Dispatch office at the end of the trackside loading dock.
  hall.box(22.5,1.61,32.4,8.4,3.22,4.8,0xb3ad9f);
  hall.box(22.5,3.29,32.4,8.77,.18,5.16,0x657277);
  hall.box(18.24,1.22,31.04,.15,2.44,1.24,steel);
  hall.layer(glazing).box(18.23,1.78,33.21,.16,1.26,2.29,0x334e5c);
  hall.layer(glazing).box(22.35,1.78,34.81,6.19,1.26,.14,0x334e5c);
  hall.box(17.86,2.59,31.04,1.22,.14,1.86,steel);
  hall.box(23.4,3.72,32.5,1.14,.68,1.87,0x949a99);
  shops.finish();
  for (const x of [2.5,10.5]) parkedDelivery(b,x,0,21.76,0,'FedEx');
  parkedDelivery(b,20.1,0,40.72,0,'USPS');
  for (let i=0; i<=3; i++) b.box(.5+i*4,.018,21.72,.09,.036,7.78,gold);
  b.box(6.5,.09,23.54,1.97,.18,1.72,0xb68c5d);
  b.box(6.5,.96,23.54,1.86,1.56,1.64,0xa44c38);
  for (const x of [5.91,7.09]) b.box(x,.96,23.54,.07,1.59,1.68,0xd3c6ad);
  for (const x of [12.94,17.61]) b.box(x,.018,36.9,.11,.036,12.4,paint);
  for (const [x,z,n] of [[.79,2.7,2],[12.94,2.7,2],[12.94,11.7,4]]) parkingRow(b,x,0,z,n,rng);
  const cargo = b.layer(paintedSteel);
  for (const [x,z,angle,color] of [[21.87,15.74,-PI/2,0x657a8b],[24.8,38.65,PI,0x99482f]]) {
    cargo.transform = new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(1,1,.5)).setPosition(x,0,z);
    freightContainer(cargo,color);
  }
  cargo.transform = null;
  for (const [x,z] of [[2.2,9],[17.67,24.6]]) {
    b.box(x,.68,z,1.31,.89,1.97,0xe5a52c);
    b.box(x,1.19,z,.77,.17,.67,shadow);
    b.box(x,1.48,z+.32,.77,.55,.15,shadow,-.13);
    b.box(x,.26,z-.89,1.28,.41,.16,steel);
    b.box(x,2.19,z,1.33,.12,1.63,steel);
    for (const k of [-1,1]) {
      b.box(x+k*.57,1.58,z+.73,.091,1.18,.091,steel);
      b.box(x+k*.57,1.25,z-.81,.12,2.5,.12,steel);
      b.box(x+k*.46,.13,z-1.58,.14,.1,1.4,steel);
      for (const v of [-.68,.68]) b.cyl(x+k*.64,.33,z+v,.33,.22,shadow,0,0,PI/2);
    }
    for (let j=0; j<3; j++) {
      b.box(x,.19+j*.24,z-3.1,1.6,.1,1.28,0xb58b5b);
      for (const k of [-1,0,1]) b.box(x+k*.67,.07+j*.24,z-3.1,.14,.14,1.19,0x917453);
    }
  }
  for (const z of [8,31,54]) {
    b.cyl(-1,3.85,z,.14,7.8,0x72543d);
    b.box(-1,7.36,z,1.88,.16,.17,0x544837);
    b.cyl(-.59,6.42,z,.29,.85,0xa1a8aa);
    for (const x of [-1.78,-1,-.22]) {
      b.cyl(x,7.5,z,.069,.22,steel);
      if (z===54) continue;
      b.beam([x,7.61,z],[x,7.2,z+11.5],.031,.031,shadow);
      b.beam([x,7.2,z+11.5],[x,7.61,z+23],.031,.031,shadow);
    }
  }
  b.finish();
  frame.updateMatrixWorld(true);
  return { buildings, north:south-(gate+width)*size/scale, south:south-gate*size/scale };
}

// The same street-side blocks seen from East Link, in geographic meters
// instead of the larger playable 1 Line platform scale.
function stadiumFrontage(root, b, lots, route, rng) {
  const roadX = (downtownFreeway(route)[0] - root.position.x) / root.scale.x;
  for (const [x, z, w, d, n] of stadiumDistrict.industrial) {
    if (Math.abs(x - roadX) - w / 2 > 54) districtBlock(b, rng, x, z, w, d, n, 'shed');
  }
  districtBlock(b, rng, -622, 1021, 65, 59, 2, 'shed');
  districtBlock(b, rng, -649, 1103, 18, 24, 2);
  districtBlock(b, rng, -647, 1165, 19, 24, 1);
  districtBlock(b, rng, -488, 1041, 44, 30, 2);
  districtBlock(b, rng, -509, 1161, 28, 28, 2);
  // Keep the east wall clear of the flyover pier beside Royal Brougham.
  districtBlock(b, rng, route.reverse ? -632 : -638, 818, route.reverse ? 67 : 55, 21, 3, 'office');
  if (!route.reverse) {
    garage(b, -650, 486, 26, 74, 7, 3, 0xb8bcb9);
    districtBlock(b, rng, -645, 556, 43, 28, 4, 'office');
    districtBlock(b, rng, -497, 883, 52, 16, 1, 'glass');
    districtBlock(b, rng, -441, 1076, 42, 46, 2, 'shed');
  }
  metroGarage(b, -495, route.reverse ? 982 : 946, 52, 77, 3.45, stadiumDistrict.metroBridge[1][1], -550);
  b.box(-647, -.46, 748, 41, 1, 111, 0x777d7c);
  for (const z of [725, 748, 770, 793]) {
    for (const x of [-656, -635, -614]) {
      if (route.reverse && (x === -614 || (x === -635 && z < 793))) continue;
      if (!route.reverse && ((x === -614 && z > 725) || (x === -635 && z === 770))) continue;
      lots.lot(x, .06, z, 0, rng);
    }
  }
  b.box(-619, -.4, 1032, 99, .92, 335, 0x848481);
  b.box(-497, -.4, 1114, 61, .92, 170, 0x828786);
  const roadway = b.layer(asphalt);
  const { north, south } = fourthExit(route);
  roadway.box(-686, .02, 979.5, 21, .28, 1911, roadColor);
  b.box(-674.5, .23, 979.5, 1.9, .42, 1911, concrete);
  for (const [a,c] of [[24,north],[south,1935]]) {
    b.box(-686, .22, (a+c)/2, .54, .13, c-a, 0xe0b355);
    b.box(-697.45, .23, (a+c)/2, 1.9, .42, c-a, concrete);
  }
  for (const k of [-1, 1]) {
    for (let z = 24; z < 1935; z += 24)
      if (z+4<north || z-4>south) b.box(-686 + k * 5.2, .22, z, .39, .12, 8, white);
  }
  const east = (yardFront(route)-root.position.x)/root.scale.x;
  roadway.box((-686 + east) / 2, .31, royal, east + 686, .34, 2*royalHalf, roadColor);
  b.box((-686 + east) / 2, .52, royal, east + 686, .15, .47, 0xe7bc65);
  roadway.beam([-749, 4.23, 844], [-686, .3, 845], 16, .49, roadColor);
  // The busway and the tracks jog west together around the Metro shops.
  const alignment = [[-540, 845], [-540, 1100], [-557, 1250], [-557, 1482]];
  for (let i = 1; i < alignment.length; i++) {
    const [x, z] = alignment[i - 1], [u, v] = alignment[i];
    const strip = (dx, y, w, h, color) => b.beam([x + dx, y, z], [u + dx, y, v], w, h, color);
    roadway.beam([x-17,.02,z],[u-17,.02,v],11,.28,roadColor);
    strip(-17, .22, .54, .13, 0xe0b355);
    for (const k of [-1, 1]) {
      strip(-17 + 6.5 * k, .23, 1.9, .42, concrete);
      strip(k * 6.3, .09, 4.45, .36, 0x726454);
      for (const offset of [-.92, .92]) strip(k * 6.3 + offset, .4, .27, .29, white);
    }
  }
  for (const k of [-1, 1]) {
    for (let z = 932; z <= 1045; z += 8) b.cyl(-540 + k * 1.55, 3.12, z, .16, 5, steel);
  }
  b.box(-540, .63, 987, 8, 1.31, 116, 0xeec777);
  b.box(-540, 5.6, 987, 5.55, .45, 114, 0xa44a43);
  for (let i = 0; i < 14; i++) {
    const x = -659 + 5.4 * i;
    for (const [row,z] of [945,972,1136].entries()) {
      b.box(x-2.7,.074,z,.17,.02,14.1,white);
      if (rng() > .19) depotBus(b,x,.064,z,row === 1 ? 0 : PI,1701+row*14+i);
    }
  }
  for (let z = 580; z < 1430; z += 16) {
    if (Math.abs(z - 845) < 23 || Math.abs(z - 1080) < 17) continue;
    tree(b, -670, 0, z, 7 + rng() * 5, rng() * .58);
    b.box(-669, 1, z, 2.49, 2.2, 15.7, 0x4a663f);
    if (z % 32 === 4 && (z<north || z>south)) {
      b.cyl(-699, 4.1, z, .21, 8.4, steel);
      b.box(-697, 8.4, z, 4.25, .37, .75, white);
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = 1068 + i * 14;
    if (Math.abs(z - 1161) > 16) depotBus(b,-503,.064,z,PI/2,1760+i);
    b.box(-625, .21, z, 58, .19, .31, 0xfde3af);
  }
}

function southBlocks(root, route) {
  const b = new Parts(root), lots = new Buildings(root), rng = random(7422);
  // Continue the urban ground under both the rail yard and the approaches.
  // Stop short of the recessed Chinatown portal and the active tracks.
  b.box(-675, -21, 1489, 97, 40, 1515, 0x9b9c92);
  if (route.line === 2) {
    b.box(-693, -21, 373, 58, 40, 739, 0x8c928d);
    b.box(-324, -21.4, 1530, 625, 40, 1310, 0x92999a);
    b.box(-439, -21.7, 792, 407, 40, 174, 0x8b9194);
    stadiumFrontage(root, b, lots, route, rng);
  } else {
    b.box(-286, -20.9, 951, 383, 40, 932, 0x91958d);
    // South of these parcels the workshops use the SODO street grid,
    // including the return run's earlier Holgate crossing.
    const westEnd = route.reverse ? 1375 : 1260;
    for (const [x, z, w, d, n] of stadiumDistrict.industrial) {
      // The full-width busway sidewalk reaches x=-601 here. Keep the
      // shed's east wall a meter farther west to clear the roof overhang.
      if ((x - w / 2 > -380 && z + d / 2 < 1384) || (x + w / 2 < -602 && z + d / 2 < westEnd))
        districtBlock(b, rng, x, z, w, d, n, 'shed');
    }
    for (const [x, z, w, d] of [[-273, 918, 39, 66], [-255, 986, 16, 24]])
      districtBlock(b, rng, x, z, w, d, 2, 'shed');
  }
  for (const lot of stadiumDistrict.buildings) {
    if (route.line===1 && route.reverse && lot[0]===-720 && lot[1]===1418) continue;
    districtBlock(b, rng, ...lot);
  }
  // Lumen's North Lot leaves the plaza open between the long brick blocks.
  b.box(-881, -.27, 332, 193, .65, 68, 0x8c9092);
  for (const z of [314, 349]) {
    for (let x = -961; x <= -800; x += 23) lots.lot(x, .06, z, 0, rng);
  }
  for (const x of [-990, -774])
    for (let z = 320; z < 416; z += 19) tree(b, x, 0, z, 8 + rng() * 3, rng());
  // The garage roof and the narrow lots between the garage and the coach
  // yard read as separate parcels from the elevated railway.
  for (const z of [1128, 1164, 1200, 1236, 1263]) {
    for (const x of [-958, -922]) lots.lot(x, 19.41, z, 0, rng);
    if (z > 1128) lots.lot(-894, 0, z, 0, rng);
  }
  for (const [x, z] of [[-1094, 877], [-1093, 986], [-1160, 1016], [-1029, 772], [-1029, 1485], [-720, 1310]])
    lots.lot(x, 0, z, 0, rng);
  lots.finish();
  const pavement = 0x4a565f;
  for (const [x, north, w] of [[-1067, 132, 21], [-1137, 1090, 13], [-996, 1080, 13], [-750, 1085, 9]]) {
    const end = route.line===1 ? 2246 : 1935;
    const length = end - north, z = north + length / 2;
    b.box(x, 0, z, w, .39, length, pavement);
    b.box(x, .21, z, .52, .09, length, 0xe7c468);
    for (const k of [-1, 1]) {
      b.box(x + k * (w / 2 + 1.36), .17, z, 2.72, .52, length, concrete);
      for (let a = north; a < 1930; a += 29) {
        b.box(x + k * w * .26, .22, a, .31, .1, 9, white);
        if (x === -1067 || x === -996) tree(b, x + k * (w / 2 + 1.5), .36, a, 8.4 + rng() * 5.1, rng());
      }
    }
  }
  for (const [z, x1, x2] of [[1080, -1284, -978], [1312, -1250, -873],
    [1541, -1137, -716], [2246,-1137,-750]]) {
    if (route.line!==1 && z===2246) continue;
    b.box((x1 + x2) / 2, .31, z, x2 - x1, .39, 19.4, pavement);
    b.box((x1 + x2) / 2, .55, z, x2 - x1, .1, .48, 0xe1aa42);
  }
  // Edgar Martinez Drive climbs over the train yard, below the skybridge.
  const deck = [[-980, .54], [-926, 4.5], [-868, 8.7], [-752, 8.7], [-726, 8.7], [-678, 8.7]];
  const road = b.layer(bridge);
  for (let i = 1; i < deck.length; i++) {
    const [x, y] = deck[i - 1], [u, v] = deck[i];
    const span = (z, h, w, depth, color) => road.beam([x, y + h, z], [u, v + h, z], w, depth, color);
    span(1080, -.79, 24, 1.53, 0x677178);
    span(1080, .05, .54, .16, 0xf4b857);
    if (u === -678) continue;
    for (const k of [-1, 1]) {
      span(1080 + k * 11.5, .21, 1.1, 2.2, concrete);
      span(1080 + k * 8.88, .05, .32, .16, white);
      span(1080+k*11.5,1.92,.18,.17,steel);
      for (let a = x; a < u; a+=4.4) {
        const h = y+(v-y)*(a-x)/(u-x);
        road.box(a,h+1.34,1080+k*11.5,.26,1.28,.24,steel);
      }
    }
    road.box(u, v / 2 - .65, 1080, 2.5, v - 1, 11.3, concrete);
  }
  // The two curved slip roads reach 4th on opposite sides of the
  // viaduct. Leave the through road and railway open below the bents.
  for (const side of [-1,1]) {
    const path = [[-727,8.7,0],[-709,8.7,3],[-697,8.24,13],[-692,7.2,29],
      [-691,4.23,79],[-690,.54,139],[-686,.43,157]];
    for (let j=1; j<path.length; j++) {
      const p = ([x,y,z],k,h) => [x+k,y+h,1080+side*z];
      const span = (k,h,w,d,tint) => road.beam(p(path[j-1],k,h),p(path[j],k,h),w,d,tint);
      span(0,-.72,11.78,1.44,0x6c757a);
      if (j > 2) {
        for (const k of [-1,1]) {
          span(k*5.68,.33,.38,.84,concrete);
          span(k*5.18,.037,.16,.065,white);
        }
      }
      if (j > 4) continue;
      const [x,y,z] = p(path[j],0,0);
      road.box(x,y-1.71,z,11.8,.83,2.22,concrete);
      road.cyl(x-3.37,y/2-1.31,z,1.14,y-1.27,concrete);
    }
  }
  b.finish();
}

function waterfront(root) {
  const b = new Parts(root);
  for (let i = 0; i < 2; i++) {
    const z = 1100 + i * 350;
    b.box(-1607, -4.8, z, 242, 8, 360, 0x747d82);
  }
  b.box(-2100, -8, 639, 1170, 9, 2110, 0x578eab);
  b.box(-1524, -7, 800, 290, 13, 1170, 0x777c80);
  for (let i = 0; i < 70; i++) {
    const h = 4 + 3 * (i % 3);
    b.box(-1260 - 27 * (i % 7), h / 2, 319 + Math.floor(i / 7) * 69, 19, h, 47,
      [0x7d9697, 0xab633f, 0x354859, 0xc3c7c4, 0x5b7781][i % 5]);
  }
  for (const [x, z] of [[-1517, 228], [-1571, 415], [-1578, 460], [-1653, 744], [-1686, 890]]) {
    const color = 0x436b7e;
    for (const k of [-1, 1]) {
      const a = [x, 75, z + k * 7];
      b.beam([x, 0, z + k * 17], a, 4, 4, color);
      b.beam([x + 32, 0, z + k * 17], [x + 30, 42, z + k * 10], 4, 4, color);
      b.beam([x - 65, 45, z + k * 5], [x + 56, 45, z + k * 5], 3.7, 4.5, color);
      for (const u of [-61, -37, 40]) b.beam(a, [x + u, 45, z + k * 5], 1.14, 1.14, steel);
    }
    b.box(x, 75, z, 6, 5, 19, color);
    b.box(x + 39, 49, z, 22, 7, 13, 0xcfcbb3);
  }
  b.finish();
}

export function buildStadiumDistrict(parent, route) {
  const {origin,scale,x,z} = stadiumOrigin(route);
  const root = group(parent);
  // One fixed local projection keeps the two venues, the open roof and
  // the tracks together as the train sweeps around the compressed curve.
  root.userData.origin = origin;
  root.scale.setScalar(scale);
  root.position.set(x, STREET_Y + .065, z);
  for (const { xy, name, kind } of landmarks) {
    if (kind !== 'football' && kind !== 'ballpark') continue;
    const site = group(root);
    site.name = name;
    site.position.set(xy[0], 0, xy[1]);
    if (kind === 'football') {
      // The pitch is south of the site center because of the north plaza.
      site.position.z += 21;
      lumenField(site);
    } else ballpark(site);
  }
  yard(root);
  southBlocks(root, route);
  waterfront(root);
  return root;
}
