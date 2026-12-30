import * as T from 'three';
import { PI, TAU, Parts, faces, group, keep, mix, panel, random, texture } from './gfx.js';
import { project } from './geography.js';
import { skyDome } from './daylight.js';
import { masonry as concrete, ballast, glazing, railSteel, siding, surfaceFinish } from './surfaces.js';
import { vehicle } from './vehicles.js';
import { lake } from './water.js';
import { fir, shrub, stone, tree, woodland } from './vegetation.js';
import { BANK_Y, EAST_CHANNEL, MID, STREET_Y, WATER_Y, expressway } from './roads.js';
export { fir, tree } from './vegetation.js';
export { depotBus as parkedBus } from './vehicles.js';
const shade = new T.Color();

// Small, north-aligned relief inside the sky dome. The two ridges move by
// the same geographic offset as the observer, not by the compressed track.
function cascades(parent) {
  const range = group(parent), rng = random(981);
  range.name = 'cascades';
  range.scale.set(.007, .007 * .67, .007);
  function ridge(points, snow) {
    const vertices = [], colors = [], edge = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = project(...points[i - 1]), [bx, bz] = project(...points[i]);
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / (snow ? 820 : 1350));
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const h = mix(points[i - 1][2], points[i][2], t) * (1 - (j ? rng() * (snow ? .17 : .066) : 0));
        edge.push([mix(ax, bx, t), h * (snow ? 3.94 : 2.52), mix(az, bz, t)]);
      }
    }
    const [x, z] = project(...points.at(-1));
    edge.push([x, 0, z]);
    const haze = 0xc6dfef, foothill = snow ? 0x9cbfd6 : 0x80adbd;
    // Share each snow line and sloping spur between adjacent facets.
    const profile = edge.map(([x,h,z], i) => {
      const ice = Math.min(h, 4930 + rng()*1190 + 465*Math.cos(i*.41));
      const toe = z - h*(.18+.12*Math.sin(i*.58));
      return [[x,h,z], [x,ice,z-(h-ice)*.17], [x,h*(.29+rng()*.23),toe], [x,-1700,toe]];
    });
    for (let i = 1; i < profile.length; i++) {
      const [a,left,u,base] = profile[i-1], [b,right,v,end] = profile[i];
      const sunny = b[1] < a[1];
      const tint = snow ? (sunny ? 0x96bbd6 : 0x7199bb) : (sunny ? 0x709dad : 0x588496);
      const ice = sunny ? 0xfffcf2 : 0xcde3f2;
      if (snow && (a[1] > left[1] || b[1] > right[1])) {
        const t = .24+rng()*.37;
        const mid = left.map((p,j) => mix(p,right[j],t));
        mid[1] = mix(mid[1], mix(a[1],b[1],t), .61);
        vertices.push(...a, ...b, ...mid, ...a, ...mid, ...left, ...b, ...right, ...mid, ...left, ...mid, ...right);
        colors.push(ice, [ice, 0xb0cfe4, ice], [ice, ice, 0x9ebfd9], tint);
      }
      vertices.push(...left, ...right, ...u, ...right, ...v, ...u, ...u, ...v, ...base, ...v, ...end, ...base);
      colors.push([tint, tint, foothill], [tint, foothill, foothill], [foothill, foothill, haze], [foothill, haze, haze]);
    }
    const m = faces(range, vertices, colors, true);
    m.material.depthWrite = false;
    m.renderOrder = snow ? -9 : -8;
  }
  // Stylized crests from Three Fingers past Index and Snoqualmie Pass.
  ridge([[48.38,-121.85,0],[48.17,-121.688,2090],[48.1,-121.56,1450],[47.94,-121.47,2140],
    [47.86,-121.43,1420],[47.774,-121.58,1826],[47.73,-121.39,1360],[47.67,-121.26,2400],
    [47.585,-121.24,1670],[47.56,-121.17,2330],[47.51,-121.31,1570],[47.46,-121.41,1914],
    [47.411,-121.42,1260],[47.33,-121.45,1880],[47.22,-121.48,1120],[47.12,-121.47,1660],
    [46.98,-121.56,0]], true);
  // Closer wooded foothills, including Pilchuck, Mount Si and Tiger.
  ridge([[48.18,-121.91,0],[48.058,-121.798,1629],[47.92,-121.81,610],[47.83,-121.77,920],
    [47.71,-121.76,462],[47.64,-121.77,850],[47.59,-121.77,655],[47.508,-121.74,1242],
    [47.48,-121.86,370],[47.49,-121.95,915],[47.417,-121.928,548],[47.362,-121.889,726],
    [47.24,-121.81,421],[47.1,-121.78,0]], false);
}

export function sky(parent, { rainier, panorama }) {
  const object = group(parent);
  object.add(skyDome(panorama));
  cascades(object);
  // Face the camera from the south. Rotation and distance scaling apply
  // to this one illustration, not to the sky or the world around the player.
  const mountain = group(object);
  mountain.name = 'rainier';
  const map = new T.Texture(rainier);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map, fog: false, transparent: true, depthWrite: false });
  panel(mountain, material, 0, 121, 850, 1080, 242, PI).renderOrder = -9;
  return object;
}

export function parkingRow(b, x, y, z, count, rng) {
  for (let i = 0; i <= count; i++) {
    const across = x + i * 2.24;
    b.box(across, y + .018, z, .074, .036, 4.2, 0xf1f3f2);
    if (i === count || rng() < .24) continue;
    const id = Math.floor(rng() * 1000);
    vehicle(b, [across+1.12,y+.03,z], id % 2 ? PI : 0, id, false, 0, .83);
  }
}

function sailboat(root, x, z, angle, height = WATER_Y) {
  const hull = group(root), b = new Parts(hull,concrete,true);
  hull.position.set(x,height,z);
  hull.rotation.y = angle;
  b.ball(0,.07,0,1.23,.68,3.74,0xe1e3db);
  b.box(0,.68,0,1.51,.4,2.62,0xece9db);
  b.box(0,.75,0,1.53,.143,2.4,0x31434d);
  b.cyl(0,5,-.57,.048,9.7,0x64635c);
  b.rod([0,1.5,-.57],[0,1.5,2.65],.057,0x43423c);
  b.rod([0,9.3,-.57],[0,.51,-3.43],.018,0x414446);
  const vertices = [], colors = [];
  for (const k of [-1,1]) {
    const edge = (t,f) => [.55*Math.sin(f*PI)*(1-t),1.57+t*(k>0 ? 7.89 : 6.46),
      -.57 + k*(.12+f*(1-t)*(k>0 ? 3.12 : 2.56))];
    for (let i = 0; i < 6; i++) {
      const a = i/6, c = (i+1)/6;
      for (const j of [0,.5]) {
        const color = i === 1 && k>0 ? 0x295078 : j ? 0xefe8d6 : 0xfffdf7;
        vertices.push(...edge(a,j),...edge(a,j+.5),...edge(c,j));
        colors.push(color);
        if (i < 5) {
          vertices.push(...edge(c,j),...edge(a,j+.5),...edge(c,j+.5));
          colors.push(color);
        }
      }
    }
  }
  faces(hull,vertices,colors);
  b.finish();
}

export function lakeCrossing(parent, route, span, overpasses = []) {
  const root = group(parent), b = new Parts(root,concrete,true);
  const start = span.deckStart ?? Math.round(span.start/8)*8, end = span.deckEnd ?? Math.round(span.end/8)*8;
  const track = route.geo.track, angle = track.yaw((start+end)/2);
  const dx = Math.cos(angle), dz = -Math.sin(angle);
  const channel = span===route.geo.eastChannel, level = channel ? EAST_CHANNEL.water : WATER_Y;
  const [cx,,cz] = track.point((start+end)/2,MID);
  // A fixed normal keeps the shoreline and water continuous even where
  // the track curves sharply on the approach to Mercer Island.
  const corner = (s,side) => {
    const [x,,z] = track.point(s,MID);
    return [x+side*440*dx,z+side*440*dz];
  };
  lake(root,[corner(start-24,-1),corner(start-24,1),corner(end+24,1),corner(end+24,-1)],level,true);
  const houses = new Buildings(root);
  for (const side of [-1,1]) {
    const physical = route.reverse ? -side : side;
    for (const s of [start,end]) {
      const direction = s === start ? 1 : -1, east = direction === (route.reverse ? 1 : -1);
      const beach = channel && east && physical > 0;
      const docks = physical < 0 ? (east ? [176,192,216] : [64,88,112,144,168]) :
        (east ? [56,72,104,128] : [96,112,144]);
      const rng = random(317+physical*457+(east ? 935 : 0));
      const edge = expressway(route,s).edge;
      const [x,,z] = track.point(s,MID+side*edge);
      if (channel && side>0)
        b.box(...track.point(s,MID,(level+STREET_Y)/2-.34),2*edge+.26,STREET_Y-level,.95,0x909a9f,0,track.yaw(s));
      const at = (u,v,y) => {
        // Taper the back slope where the highway bends toward the bank.
        const along = direction * Math.max(v,-.64*u);
        if (channel) {
          // Match the road cut at each abutment, then turn the banks
          // independently. The Enatai point narrows the channel north
          // of the trail; south of the park it opens into the lake.
          const [a,,c] = track.point(s,MID+side*(edge+u));
          const t = T.MathUtils.smoothstep(u,36,112);
          const inlet = east && physical<0 ? 11+49*T.MathUtils.smoothstep(u,160,330) :
            physical>0 ? 14-19*T.MathUtils.smoothstep(u,80,216) : 4;
          const setback = direction*((end-start)/2-inlet-4*Math.sin(u*.052));
          return [mix(a,cx+side*(edge+u)*dx-dz*setback,t)+dz*along,y,
            mix(c,cz+side*(edge+u)*dz+dx*setback,t)-dx*along];
        }
        return [x+dx*side*u+dz*along,y,z+dz*side*u-dx*along];
      };
      const vertices = [], colors = [];
      let previous;
      for (let u = 0; u <= 376; u += 8) {
        const [px,,pz] = at(u,-9,0);
        const road = overpasses.some(o => o.occupies(px,pz,18));
        const slope = Math.min(1,u/92);
        const rise = road ? -.64 : beach && u<96 ? -.32 : slope*(9+5*Math.sin(u*.056)+4*rng())-.35;
        const toe = (channel ? 12 : 2)+5*slope+Math.sin(u*.13)*slope*4;
        const row = [at(u,toe+4,level-1.445),at(u,toe,level+1.125),at(u,1,rise*.22-.28),
          at(u,-8,rise),at(u,-18,rise),at(u,-39,-8.3)];
        if (channel) row.push(at(u,-109,-8.3));
        if (previous) for (let i=1; i<row.length; i++) {
          vertices.push(...previous[i-1],...row[i-1],...row[i],...previous[i-1],...row[i],...previous[i]);
          const tint = i<3 ? 0xa9a094 : 0x7a8e5d;
          colors.push(tint,tint);
        }
        previous = row;
        if (u<8 || road && !channel) continue;
        for (let j=0; j<4; j++) stone(b,...at(u-j*1.8,toe+1.5*rng(),level+.895),.65+1.55*rng(),rng());
        if (channel && docks.includes(u)) {
          const pier = (v,h) => at(u,toe+v,level+h);
          b.beam(pier(-2,.58),pier(11,.58),1.65,.38,0xa39889);
          b.box(...pier(10,.58),6.8,.39,2.1,0xc3bcb0,0,angle);
          for (const v of [2,7,11]) b.cyl(...pier(v,.42),.16,1.94,0x534f46);
        }
        shrub(b,...at(u,toe*.51,rise*.12-(channel ? 3.31 : .77)),4.83,2.23,3.69);
        if (u<16 || road) continue;
        (rng()>.4 ? fir : tree)(b,...at(u,-4,rise*.48-.65),6.4+rng()*11,rng());
        if (beach && u<96) continue;
        if (u>72 && u%24===0 && rng()>.34)
          houses.house(...at(u,-13,rise-.35),angle+PI/2,5.65+rng()*2.45,rng());
        else fir(b,...at(u,-12,rise-.36),10+rng()*13,rng());
      }
      surfaceFinish(faces(root,vertices,colors).material,'rock');
    }
    if (channel) {
      const d = physical<0 ? 94 : 125;
      sailboat(root,cx+dx*d*side,cz+dz*d*side,angle+physical*.95,level);
      continue;
    }
    for (let i=0; i<3; i++) {
      const [x,,z] = track.point(start+68+90*i,MID+side*(86+38*i));
      sailboat(root,x,z,angle+i*1.26);
    }
    // The distant, low wooded shore is separate from the Cascade peaks.
    const [x,,z] = track.point((start+end)*.5,MID);
    const rng = random(18+physical), vertices = [], colors = [];
    const bank = (u,d,y) => [x+dx*d*side+dz*u,y,z+dz*d*side-dx*u];
    const crest = u => 14+6*Math.sin(u*.042)+8*Math.cos(u*.022);
    for (let u=-216; u<216; u+=8) {
      const a = bank(u,255,-4), c = bank(u+8,255,-4);
      const left = bank(u,295,crest(u)), right = bank(u+8,295,crest(u+8));
      vertices.push(...a,...c,...left,...left,...c,...right);
      colors.push(0x354d41,0x3d5344);
      fir(b,...bank(u,294,crest(u)-2),8+rng()*11,rng());
    }
    faces(root,vertices,colors);
  }
  houses.finish();
  b.finish();
  return {root,start,end};
}

export function riverBend(parent, {s,marker,path}, overpasses) {
  const root = group(parent), b = new Parts(root,concrete);
  const rng = random(marker);
  const sides = [-1,1].map(k => path.map(([x,z,w],i) => {
    const [ax,az] = path[Math.max(0,i-1)], [cx,cz] = path[Math.min(i+1,path.length-1)];
    const r = k*w/Math.hypot(cx-ax,cz-az);
    return [x+(cz-az)*r,z-(cx-ax)*r];
  }));
  lake(root,[...sides[0],...sides[1].slice().reverse()],BANK_Y);
  for (const side of sides) for (let i=1; i<side.length; i++) {
    const [a,c] = side[i-1], [u,v] = side[i];
    const n = Math.ceil(Math.hypot(u-a,v-c)/4.6);
    b.beam([a,BANK_Y,c],[u,BANK_Y,v],1.41,.4,0x798061);
    for (let j=0; j<n; j++) {
      const x = mix(a,u,j/n), z = mix(c,v,j/n);
      if (overpasses.some(o => o.occupies(x,z,4))) continue;
      stone(b,x,BANK_Y,z,.82+rng(),rng());
      shrub(b,x,BANK_Y+.74,z,3.1,1.8+rng(),3.78,rng()<.21);
      if (rng()<.73) woodland(b,x,BANK_Y,z,6+10*rng(),rng()<.31,rng());
    }
  }
  b.finish();
  return {root,start:s-400,end:s+400};
}

function masonryFacade() {
  const map = keep(texture(384, 768, (c, w, h) => {
    const rng = random(88);
    c.fillStyle = '#d0d1cd';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = -12; x < w; x += 12) {
      c.fillStyle = `rgba(255,245,238,${rng()*.8})`;
      c.fillRect(x+(y%8 ? 6 : 0),y,11,3.5);
    }
    const dx = 48, dy = 64;
    for (let x = 0; x < w; x += dx) for (let y = 0; y < h; y += dy) {
      c.fillStyle = '#192d39';
      c.fillRect(x+6,y+4,36,48);
      c.fillStyle = ['#466274','#6b8290','#354e61','#4d626f'][Math.floor(rng()*4)];
      if (rng() < .06) c.fillStyle = '#ffdfaa';
      c.fillRect(x+8,y+9,32,41);
      c.fillStyle = '#bac4bd';
      c.fillRect(x+23,y+7,2,42);
      c.fillRect(x+6,y+23,36,2);
      c.fillStyle = '#faf8ed';
      c.fillRect(x+3,y+51,42,4);
      // Rain carries grime from each sill down the brick below it.
      const streak = c.createLinearGradient(0, y+55, 0, y+55+18+rng()*30);
      streak.addColorStop(0, `rgba(40,44,42,${.12+rng()*.18})`);
      streak.addColorStop(1, 'rgba(40,44,42,0)');
      c.fillStyle = streak;
      c.fillRect(x+6+rng()*8, y+55, 20+rng()*14, 48);
    }
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#c6e5ff69');
    gradient.addColorStop(.48, '#b6d7ef0d');
    gradient.addColorStop(1, '#12253f85');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  }));
  return keep(new T.MeshLambertMaterial({ map }));
}
let masonry;
export const hip = keep(new T.ConeGeometry(Math.SQRT1_2,1,4).rotateY(PI/4));
export const gable = keep(new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-.5,0),new T.Vector2(.5,0),new T.Vector2(0,1)
]),{depth:1,bevelEnabled:false}).translate(0,0,-.5));

export class Buildings {
  constructor(parent) {
    this.trim = new Parts(parent, concrete, true);
  }
  tower(x, y, z, w, h, d, seed, glass = true) {
    const paint = glass ? [0x6795a3, 0x3e5974, 0x6988a0, 0x486370, 0x787f80] :
      [0xdaa785, 0xacbabd, 0xf9e9cf, 0xf5dbc6, 0xc77b62];
    const walls = this.trim.layer(glass ? glazing : (masonry ??= masonryFacade()));
    walls.box(x, y + h / 2, z, w, h, d, paint[Math.floor(seed * 5)]);
    this.trim.box(x, y + h + .14, z, w * 1.025, .28, d * 1.025, glass ? 0xa6c1cd : 0x696e74);
    this.trim.box(x + w * .12, y + h * 1.035, z, w * .61, .07 * h, d * .51, 0x899ea9);
    for (const k of [-1,1]) {
      this.trim.box(x-w*.27,y+h+.49,z+d*k*.27,w*.21,.74,d*.22,0x6a777b);
      this.trim.box(x-w*.27,y+h+.87,z+d*k*.27,w*.17,.07,d*.17,0x303e42);
    }
    if (glass) for (let k = -1; k <= 1; k += 2) {
      this.trim.box(x + k * w * .487, y + h * .5, z, w * .05, h, d * 1.017, 0xa3b8c9);
      this.trim.box(x,y+h*.85,z+k*d*.51,w*1.026,.4,d*.035,0x8a9699);
    }
  }
  lowRise(x, y, z, angle, width, length, floors, office, seed, roof, roofColor = 0xb4bdc0) {
    // Model each floor, rather than shrinking a high-rise texture with
    // dozens of rows of windows onto a neighborhood-scale building.
    const b = this.trim;
    const walls = office ? [0xd7e2de, 0xa7b6bd, 0xd0c6b3] : [0xb26449, 0xebe0c8, 0xa44735, 0xcab9a4, 0x778995];
    const wall = walls[Math.floor(seed * walls.length)];
    const frame = office ? 0x526b75 : 0x394c5a;
    const pane = office ? (seed < .5 ? 0x346478 : 0x48899e) : 0x405f74;
    const step = office ? 3.75 : 3.12;
    const height = 4 + (floors - 1) * step;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    if (roof) b.transform.scale(new T.Vector3(1, roof / (height + .4), 1));
    b.box(0, height / 2, 0, width, height, length, wall);
    const windows = b.layer(glazing);
    windows.box(0, 1.87, 0, width + .1, 2.7, length + .1, pane);
    b.box(0,.295,0,width+.21,.59,length+.2,0x666868);
    b.box(0, 3.59, 0, width + 1.24, .26, length + .61, office ? frame : seed > .5 ? 0x166761 : 0x953e30);
    for (let i = 1; i < floors; i++) {
      const center = 4 + (i - .5) * step;
      const win = step * (office ? .71 : .55);
      windows.box(0,center,0,width+.12,win,length+.12,pane);
      b.box(0,center-win*.5,0,width+.44,.103,length+.47,0xc7c5bf);
      b.box(0,center+win*.5,0,width+.28,.089,length+.28,frame);
      if (office) b.box(0, center + .63, 0, width + .17, .12, length + .17, frame);
    }
    const bays = Math.round(length / (office ? 2.7 : 3.2));
    const posts = Math.round(width / 3);
    for (let i = 1; i < bays; i++) {
      const offset = (i / bays - .5) * length;
      b.box(0, height / 2, offset, width + .23, height, office ? .16 : .88, wall);
      if (i % 3 === 0 && !office) b.box(0, height / 2, offset, width + .5, height, .43, frame);
    }
    for (let i = 1; i < posts; i++) {
      b.box((i / posts - .5) * width, height / 2, 0, office ? .18 : .82, height, length + .26, wall);
    }
    for (const dx of [-1, 1]) for (const dz of [-1, 1])
      b.box(dx * width / 2, height / 2, dz * length / 2, .43, height, .43, wall);
    for (const side of [-1,1]) {
      const x = side*(width/2+.18);
      b.box(x,1.27,0,.31,2.54,2.66,frame);
      for (const k of [-1,1]) {
        windows.box(x+side*.18,1.29,k*.583,.065,2.28,1.076,0x324950);
        b.box(x+side*.25,1.12,k*.149,.052,.43,.046,0xc2c9c9);
        b.box(x,3.07,k*1.21,.9,.077,.057,frame,0,0,.41*side);
      }
      b.box(x,2.79,0,1.68,.14,3.82,seed>.44 ? frame : 0x99715a);
      b.box(x,.095,0,1.82,.18,3.56,0x9ea3a3);
    }
    if (floors >= 4 && !office) {
      for (let i = 1; i < floors; i++) {
        b.box(0, 4 + (i - 1) * step, length * .21, width + 2.04, .22, 3.81, 0xd9d5c7);
        b.box(0, 4.84 + (i - 1) * step, length * .21, width + 2.03, .11, 3.8, frame);
      }
    }
    b.box(0, height + .12, 0, width + .55, .34, length + .61, frame);
    b.box(0, height + .33, 0, width - .56, .14, length - .56, roofColor);
    b.box(width * .18, height + .84, length * -.23, width * .24, .95, length * .23, 0x879798);
    for (const k of [-1,1]) {
      if (width>10) b.cyl(width*(.18+k*.061),height+1.34,length*-.23,.45,.079,0x333e45);
      b.box(width*k*.482,height+.5,0,.156,.37,length-.19,wall);
      b.box(0,height+.5,length*k*.485,width-.22,.37,.169,wall);
    }
    // Rooftop clutter seen from the elevated guideway: a stair bulkhead,
    // packaged HVAC units, vents and a conduit run, stained by the rain.
    const r = random(Math.floor(seed * 1e5));
    b.box(-width*.24,height+1.38,length*.24,2.6,2.1,3.1,wall);
    b.box(-width*.24,height+2.48,length*.24,2.8,.12,3.3,frame);
    for (let i = 0; i < 2 + Math.floor(r()*3); i++) {
      const ux = (r()-.5)*width*.6, uz = (r()-.5)*length*.55;
      b.box(ux,height+.78,uz,1.4+r()*.8,.85,2.1,[0xb7bcb8,0x9aa3a5,0xc5c3b9][i%3]);
      b.cyl(ux,height+1.24,uz,.36,.06,0x2a3135);
    }
    for (let i = 0; i < 4; i++) b.cyl((r()-.5)*width*.7,height+.62,(r()-.5)*length*.7,.11,.48,0x6d7477);
    b.box(width*.3,height+.48,0,.12,.1,length*.7,0x8a8f90);
    for (let i = 0; i < 5; i++)
      b.box((r()-.5)*(width-1.5),height+.405,(r()-.5)*(length-1.5),.6+r()*2.4,.012,.4+r()*1.6,
        shade.set(roofColor).multiplyScalar(.78).getHex(),0,r()*PI);
    b.transform = null;
  }
  house(x, y, z, angle, roof, seed, roofColor = [0x484d50,0x625953,0x344354,0x564542][Math.floor(4*seed)], kind = 1) {
    const b = this.trim;
    const color = [0xc0c9bc, 0xe5d3af, 0x97b1bc, 0xc3b09d, 0x8199a2][Math.floor(seed * 5)];
    const width = 8.4 + seed * 2, length = 11.3;
    const peak = kind ? Math.min(1.95, roof * .34) : 0, eaves = roof - peak;
    const levels = roof > 6.35 ? 2 : 1;
    const slope = Math.atan2(peak, width / 2);
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    const clapboard = b.layer(siding), windows = b.layer(glazing);
    clapboard.box(0, eaves / 2, 0, width, eaves, length, color);
    b.box(0,.146,0,width+.14,.31,length+.19,0x86847c);
    if (kind===1) {
      clapboard.add(gable,0,eaves,0,width,peak,length,color);
      b.box(0,roof+.11,0,.31,.14,length+.85,0x434748);
    } else {
      b.box(0,eaves,0,width+.54,.19,length+.8,kind ? 0xe2ddcd : roofColor);
      if (kind) b.add(hip,0,eaves+peak/2,0,width+.6,peak,length+.84,roofColor);
    }
    if (seed>.42) {
      b.box(1.54,roof-.22,2.48,.65,2.12,.75,0x905644);
      b.box(1.54,roof+.85,2.48,.77,.18,.87,0xb8b0a3);
    }
    for (const side of [-1, 1]) {
      const eave = side*(width/2+.23);
      if (kind===1) b.box(side * width / 4, eaves + peak / 2, 0, Math.hypot(width / 2, peak) + .56,
        .26, length + .78, roofColor, 0, 0, -side * slope);
      b.box(eave,eaves-.15,0,.14,.205,length+.8,0xe2ddcd);
      b.box(side*(width/2+.052),eaves*.5,length*.47,.107,eaves,.11,0x747c7c);
      b.box(side * (width / 2 + .07), 1.05, 0, .19, 2.1, 1.04, 0x915a45);
      b.box(eave,2.31,0,1.47,.144,2.13,roofColor,0,0,-side*.11);
      b.box(eave,.084,0,1.85,.18,1.88,0x918e85);
      for (const k of [-1,1]) b.box(eave+side*.56,1.18,.825*k,.093,2.13,.103,0xe7e2d9);
      for (let floor = 0; floor < levels; floor++) {
        const center = eaves * (floor + .54) / levels;
        b.box(0,center,side*3.38,width+.17,1.46,2.15,0xf4ede2);
        windows.box(0,center,side*3.38,width+.2,1.25,1.97,0x365365);
        b.box(0,center,side*3.38,width+.251,1.35,.084,0xd7d6cb);
        b.box(side*2.15,center,0,1.81,1.48,length+.15,0xefe7cf);
        windows.box(side*2.15,center,0,1.6,1.26,length+.175,0x476276);
        b.box(side*2.15,center,0,.086,1.38,length+.21,0xdbdcd0);
      }
    }
    b.transform = null;
  }
  garage(x, y, z, angle, levels, roofParking = true) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    const height = levels * 2.96;
    b.box(0, height / 2, 0, 18.8, height, 20.7, 0x28394a);
    for (let i = 0; i <= levels; i++) {
      b.box(0, i * 2.96 + .18, 0, 20.05, .89, 21.75, 0xbcc6c8);
      b.box(0, i * 2.96 + .67, 0, 20.14, .13, 21.82, 0xebefed);
      if (i < levels) b.box(0,i*2.96+2.3,0,18.93,.055,20.81,0xf5eacd);
    }
    for (let i = -2; i <= 2; i++) {
      b.box(i * 4.88, height / 2, 0, .47, height, 21.56, 0x99a7af);
      b.box(0, height / 2, i * 5.29, 19.84, height, .44, 0xb9c4c4);
    }
    // A separately fitted parking deck spans the top of this shaft.
    b.box(6.9, height / 2, -9.27, 4.17, roofParking ? height + 2.16 : height, 4.56, 0x688497);
    b.layer(glazing).box(6.9,height*.5,-11.6,3.67,height+.89,.16,0x43657b);
    if (roofParking) for (const side of [-1,1]) for (let i=0;i<5;i++)
      vehicle(b,[side*5.81,height+.359,4*i-7],side*PI/2,i+6,false,0,.92);
    b.transform = null;
  }
  lot(x, y, z, angle, r) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    b.box(0, .013, 0, 18.2, .035, 20, 0x59626a);
    for (const side of [-1, 1]) {
      b.box(8.84 * side, .09, 0, .28, .16, 19.8, 0xd5d4ca);
      for (let i = 0; i <= 7; i++) {
        const row = (i - 3.5) * 2.67;
        b.box(5.92 * side, .041, row, 5.39, .024, .105, 0xe3e6d8);
        if (i === 7 || r() < .29) continue;
        const id = Math.floor(r() * 1000);
        const px = side * (6.04 + r() * .27), pz = row + 1.34;
        vehicle(b, [px,.032,pz], side * PI/2, id, false, 0, .94);
      }
    }
    b.cyl(8.8, 2.47, 0, .067, 5, 0x445462);
    b.box(8.28, 5, 0, 1.32, .12, .51, 0xd9e1e0);
    b.transform = null;
  }
  warehouse(x, y, z, angle, side, h, r) {
    const b = this.trim;
    b.transform = new T.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    b.box(side, h * .5, 0, 15.5, h, 21.4, 0xbab7a9);
    b.box(side, h, 0, 16.1, .38, 21.8, r() < .6 ? 0xd8dcda : 0x798895);
    b.box(-6.86 * side, h - .49, 0, .33, .52, 21.55, 0x416578);
    for (let i = -1; i <= 1; i++) {
      b.box(-6.84 * side, 1.62, i * 6.4, .2, 3.22, 4.6, 0x405363);
      b.box(-6.99 * side, 1.54, i * 6.4, .12, 2.94, 4.1, 0x97a3a9);
      b.box(-7.07 * side, 2.19, i * 6.4, .11, .52, 3.49, 0x354c5b);
      for (const k of [-1, 1]) {
        b.box(-7.18 * side, .55, i * 6.4 + k * 2.28, .24, 1.08, .24, 0xe4b43a);
        b.box(k * 3.67, h + .27, i * 6.4, 1.52, .24, 4.34, 0x92adba);
      }
    }
    b.transform = null;
  }
  finish() { this.trim.finish(); }
}

export function needle(b, x, y, z, h) {
  const white = 0xeae9e3, gray = 0xa7b9bd;
  const at = (angle, radius, t) => [x + radius * h * Math.cos(angle), y + t * h, z + radius * h * Math.sin(angle)];
  for (let j = 0; j < 3; j++) {
    const a = TAU * j / 3;
    for (const off of [-.15, .15]) {
      const path = [[.118, 0], [.053, .32], [.021, .55], [.032, .673], [.084, .794]];
      for (let k = 1; k < path.length; k++)
        b.rod(at(a + off, ...path[k - 1]), at(a + off, ...path[k]), .0077 * h, white);
    }
  }
  const ring = (t, radius, thick, c) => b.cyl(x, y + t * h, z, h * radius, h * thick, c);
  ring(.404, .015, .808, gray);
  ring(.764, .061, .038, gray);
  ring(.787, .091, .014, white);
  ring(.799, .101, .015, 0x354f60);
  ring(.811, .126, .009, white);
  ring(.83, .09, .03, 0x304e63);
  ring(.846, .113, .009, white);
  ring(.855, .078, .012, 0xefae73);
  ring(.87, .049, .015, white);
  ring(.922, .005, .15, white);
  ring(.98, .003, .06, 0xd36047);
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32;
    b.rod(at(a, .041, .748), at(a, .128, .81), .00155 * h, white);
    b.rod(at(a, .096, .807), at(a, .092, .846), .00152 * h, white);
    b.rod(at(a, .114, .848), at(a, .041, .88), .00192 * h, white);
  }
}

export function wheel(b, x, y, z, radius) {
  const center = [x, y, z];
  const p = i => [x + radius * Math.cos(i * TAU / 32), y + radius * Math.sin(i * TAU / 32), z];
  for (let i = 0; i < 32; i++) {
    b.rod(p(i), p(i + 1), radius * .023, 0xfff4dc);
    b.rod(p(i), center, radius * .009, 0xffffff);
    b.box(...p(i), radius * .105, radius * .085, radius * .128, 0x508198);
  }
  for (const sign of [-1, 1]) b.rod(center, [x + sign * .43 * radius, y - 1.29 * radius, z], radius * .059, 0xeeeeec);
}

export function ferry(b, x, y, z, k) {
  b.box(x, y + .4 * k, z, 21 * k, .96 * k, 7 * k, 0x135555);
  b.box(x, y + 1.45 * k, z, 18 * k, 1.28 * k, 6.8 * k, 0xfefdf7);
  b.box(x, y + 2.56 * k, z, 15 * k, k, 6.4 * k, 0x1b515c);
  b.box(x, y + 3.25 * k, z, 18 * k, .44 * k, 6.75 * k, 0xffffff);
  for (let i = -5; i <= 5; i++) b.box(x + i * k * 1.3, y + 2.61 * k, z, .25 * k, k, 6.55 * k, 0xe9fff8);
  for (const side of [-1, 1]) {
    b.box(x + side * k * 6.42, y + 3.87 * k, z, 3.18 * k, k, 4 * k, 0xf1f1ec);
    b.box(x + side * k * 6.42, y + 4.1 * k, z, 3.21 * k, .43 * k, 4.05 * k, 0x32647f);
    b.box(x + side * k * 6.42, y + 4.47 * k, z, 3.48 * k, .19 * k, 4.13 * k, 0xfafbf9);
    b.box(x + side * k * 1.73, y + 4.53 * k, z, k * .78, 2.18 * k, k, 0x1a4a49);
  }
}

export function mast(b, x, z, sign = 1) {
  const end = x - 3.82 * sign;
  b.box(x, 3.18, z, .135, 6.96, .176, 0x526573);
  b.box(x, .065, z, .39, .64, .36, 0x8d9ca2);
  b.rod([x, 6.24, z], [end, 5.91, z], .047, 0x576575);
  b.rod([x, 5.01, z], [end + sign * 1.1, 5.97, z], .039, 0x465364);
  b.rod([end + .93 * sign, 5.96, z], [end + 1.14 * sign, 5.56, z], .027, 0x516477);
  b.box(end + .96 * sign, 5.57, z, 1.12, .03, .041, 0x383d44);
  for (let i = 0; i < 5; i++) b.cyl(x - .46 * sign, 6.26 + i * .055, z, .076, .034, 0x3c5169);
}

export function titleScene(parent) {
  const root = group(parent), towers = new Buildings(root);
  const b = new Parts(root), rail = new Parts(root, concrete, true), rng = random(31441);
  lake(root,[[-600,-585],[600,-585],[600,615],[-600,615]],-11.175,true);
  b.box(-22, -12, 158, 410, 3.6, 126, 0x6f8785);
  for (let i = 0; i < 87; i++) {
    const x = rng() * 227 - 144, z = 102 + 64 * rng();
    const w = 5 + rng() * 9, h = 7 + rng() ** 1.8 * 27;
    towers.tower(x, -10, z, w, h, w * .87, rng(), h > 14);
  }
  for (let i = 0; i < 30; i++) {
    const x = rng() * 140 - 92;
    towers.tower(x, -10, 97 + rng() * 9, rng() * 7 + 4, rng() * 8 + 4, 5.8, rng(), false);
  }
  towers.tower(-43, -10, 110, 11, 45, 9, .78);
  towers.tower(-48, -10, 106, 7, 42.5, 8, .72);
  towers.tower(-25, -10, 102, 11.43, 36, 12, .2);
  b.cone(-25, 28.64, 102, 8.03, 6.7, 0x76a5c8);
  towers.tower(-62, -10, 109, 9, 39, 9, .57);
  b.box(-62, 29, 109, 5.5, 2.51, 6.4, 0x7d919f);
  b.cyl(-62, 33.4, 109, .12, 7.4, 0x3e6976);
  towers.finish();
  const landmark = group(root);
  landmark.name = 'landmark';
  const park = new Parts(landmark);
  needle(park, 0, 0, 0, 48);
  park.box(0, -1.87, 6, 66, 3.47, 34, 0x526c72);
  park.box(0, -.15, 5.6, 66.7, .65, 34.05, 0x809957);
  park.box(0, -.37, -11.7, 66.7, .92, .93, 0xc5b6a1);
  park.cyl(0, .17, 0, 6.48, .54, 0xe6e5df);
  for (let i = 0; i < 36; i++) {
    const x = rng() * 64 - 32;
    const z = rng() * 22 - 9;
    if (Math.abs(x) > 5 || z < -4) fir(park, x, .1, z, 3.4 + 6 * rng(), rng());
  }
  for (let i = -15; i < 16; i++) park.box(i * 2, -1.6, -11.66, .32, 3.24, .42, 0x584b47);
  park.finish();
  b.box(10, -10.17, 84, 23, .84, 35, 0x8b7b71);
  for (let i = 0; i < 11; i++) b.box(i * 2, -11.12, 67, .46, 2.28, .51, 0x66594e);
  wheel(b, 10, -1.24, 72, 8.38);
  for (let i = 0; i < 72; i++) fir(b, rng() * 195 - 115, -11.2, 89 + 8 * rng(), 4 + 5 * rng(), rng());
  ferry(b, -52, -11.05, 34, .62);
  for (let i = 0; i < 13; i++) {
    const x = -31 - rng() * 107, z = rng() * 84;
    b.cyl(x, -6.3, z, .063, 10, 0xf2f6f0);
    b.box(x, -10.9, z, 4.74, .65, 1.47, 0xfcf9ef);
  }
  for (let i = 0; i < 33; i++) {
    const x = -11 - rng() * 21, z = -11 + rng() * 7;
    fir(b, x, -13, z, 6.2 + rng() * 6.3, rng());
  }
  b.finish();
  rail.box(0, -1.14, 45, 5.57, 1.37, 146, 0x8a9ca8);
  const bed = new Parts(root, ballast), rails = new Parts(root,railSteel);
  bed.box(0, -.33, 45, 5.42, .23, 146, 0x77726f);
  for (const x of [-2.59, 2.59]) {
    rail.box(x, -.19, 45, .37, .46, 146, 0xb6bfbe);
    rail.box(x, .064, 45, .405, .064, 146, 0xe7ebeb);
    rail.box(x, .112, 63, .113, .108, 90, 0x47556a);
  }
  for (let i = -20; i < 125; i++) {
    const z = i * .72;
    rail.box(0, -.16, z, 2.47, .156, .279, 0xa3a9af);
    for (const k of [-1, 1]) rail.box(k * .725, -.059, z, .362, .062, .237, 0x504b4b);
  }
  for (const x of [-.725, .725]) {
    rail.box(x, -.052, 45, .133, .104, 146, 0x624838);
    rails.box(x, -.008, 45, .088, .058, 146, 0xe3e8ec);
  }
  for (let z = 16; z < 121; z += 26) {
    mast(rail, -2.48, z, -1);
    rail.rod([0, 6.37, z], [0, 5.98, z + 13], .014, navyWire);
    rail.rod([0, 5.98, z + 13], [0, 6.37, z + 26], .014, navyWire);
  }
  for (let i = -4; i < 28; i++) {
    rail.rod([0, 6.14, i * 4], [0, 5.55, i * 4], .013, navyWire);
  }
  rail.box(0, 5.557, 39, .039, .029, 150, navyWire);
  rail.box(0, 6.147, .01, .026, .026, 32, navyWire);
  rail.finish();
  bed.finish();
  rails.finish();
  return root;
}
const navyWire = 0x324252;
