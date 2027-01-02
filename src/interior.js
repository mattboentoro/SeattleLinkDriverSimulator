import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HALF, cabWall, doorCenters, windowBays } from './carbody.js';
import { reflective } from './daylight.js';
import { PI, Parts, group, keep, ledText, panel, print, random, texture, unlit } from './gfx.js';
import { codePill, codeWidth, lineBadge, linkServiceMap } from './signs.js';
import { displayCase } from './transit-display.js';

const cream = 0xede8dd, gray = 0x969a99, rubber = 0x1b2024, yellow = 0xffc647;
const [endDoor, centerDoor] = doorCenters;
const firstStep = endDoor-.85, tread = .25, rise = .18;
const displayZ = centerDoor-.85, displayWidth = 1.13;

// Coordinates run from the operator's end toward the articulation in both
// half-cars. Each transverse row is anchored at its window seat.
const sides = [-1,1].map(k => {
  const priority = k > 0 ? centerDoor : endDoor;
  return {
    k, priority,
    upper: [0,1,2,3].map(i => ({ x:k*.99, z:cabWall+.38+i*.67, facing:0 })),
    lower: [1.22,1.92].map(d => ({
      x:k*.99, z:k > 0 ? endDoor+d : centerDoor-d, facing:k > 0 ? 0 : PI
    })),
    bench: [1.05,1.48,1.91].map(d => ({ x:k*.94, z:centerDoor+d, facing:-k*PI/2 })),
    standing: { x:k*.66, z:priority-k*1.32, facing:-k*PI/2, standing:true }
  };
});
const [left, right] = sides;
export const boardingPlaces = [
  [left.upper[2], right.lower[0], right.upper[1], right.lower[1], left.standing],
  [left.lower[0], right.bench[1], left.lower[1], left.bench[1], right.standing]
];

export function cabinRise(z) {
  return rise * (T.MathUtils.smoothstep(firstStep-z,-tread/2,tread/2) +
    T.MathUtils.smoothstep(firstStep-tread-z,-tread/2,tread/2));
}

const steel = keep(new T.MeshPhongMaterial({
  color: 0xd9d8d1, emissive: 0x313236, shininess: 61, specular: 0xffffff
}));
steel.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
    vec3 r = reflect(-normalize(vViewPosition), normal);
    float strip = pow(max(r.y, 0.), 9.) + .4 * pow(abs(r.x), 16.);
    outgoingLight = outgoingLight * (.6 + .27*abs(r.y)) + vec3(1.,.93,.78) * strip * .56;
  `);
};
const dividerGlass = keep(reflective(new T.MeshPhongMaterial({
  color: 0xb1c8d3, specular: 0xcbe4f5, shininess: 42, side: T.DoubleSide,
  transparent: true, depthWrite: false, forceSinglePass: true, opacity: .23
}), .16));
const rounded = keep(new RoundedBoxGeometry(1,1,1,1,.075));
const vinyl = keep(new T.MeshPhongMaterial({
  specular: 0x485677, shininess: 32,
  map: keep(texture(256, 288, (c,w,h) => {
    const r = random(110);
    c.fillStyle = '#2b416c';
    c.fillRect(0,0,w,h);
    for (let i = -1; i < 7; i++) {
      for (let j = -1; j < 5; j++) {
        const x = 64*j + (i%2)*32, y = 48*i;
        c.fillStyle = ['#3d527b','#344c74','#304771','#263c64'][Math.floor(r()*4)];
        c.beginPath();
        c.moveTo(x,y); c.lineTo(x+32,y+48); c.lineTo(x-32,y+48); c.fill();
      }
    }
    c.strokeStyle = '#a3bddc56';
    c.lineWidth = 2;
    c.setLineDash([3,3]);
    c.strokeRect(9,9,w-18,h-18);
    for (const x of [89,167]) for (const y of [92,184]) {
      const dent = c.createRadialGradient(x,y,0,x,y,22);
      dent.addColorStop(0,'#0f183b');
      dent.addColorStop(1,'#11244600');
      c.fillStyle = dent;
      c.fillRect(x-22,y-22,44,44);
    }
  }))
}));
const interior = keep(new T.MeshLambertMaterial());
export const posterAtlas = keep(new T.Texture());
posterAtlas.colorSpace = T.SRGBColorSpace;
posterAtlas.anisotropy = 8;
const paper = keep(new T.MeshLambertMaterial({ map: posterAtlas }));
// The ceiling strips also illuminate the car when the external sun is
// obstructed. Keep the light proportional to the painted panel color.
paper.onBeforeCompile = vinyl.onBeforeCompile = interior.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
    'totalEmissiveRadiance += diffuseColor.rgb * vec3(.33, .307, .26);');
};

// Each atlas row pairs a wide print with its bench-sized artwork, with
// 20 px of bleed around the edges shared with other prints.
function posterFace(row, x, width) {
  const face = keep(new T.PlaneGeometry()), uv = face.attributes.uv;
  for (let j = 0; j < uv.count; j++)
    uv.setXY(j,(x+width*uv.getX(j))/1536,(row*128+20+88*uv.getY(j))/1024);
  return face;
}
const prints = Array.from({ length:8 }, (_,i) => ({
  wide: posterFace(i,0,1024), bench: posterFace(i,1064,472)
}));

export function shufflePosters(root) {
  const wide = root.getObjectsByProperty('name','Cabin poster');
  const benches = root.getObjectsByProperty('name','Bench poster');
  const stock = prints.slice(), perCar = wide.length/2;
  for (const [i, poster] of wide.entries()) {
    const [design] = stock.splice(Math.floor(Math.random()*stock.length),1);
    poster.geometry = design.wide;
    // Put the matching short print in the other car, never in the same sightline.
    benches[(i+perCar)%benches.length].geometry = design.bench;
  }
}

function framedPoster(rail, k, at, bench) {
  const width = bench ? .84 : 2.08, height = bench ? .156 : .18;
  rail.box(.951*k,2.486,at,width+.024,height+.024,.046,cream,.155,-k*PI/2);
  const poster = panel(rail.parent,paper,.926*k,2.482,at,width,height,-k*PI/2,.155);
  poster.name = bench ? 'Bench poster' : 'Cabin poster';
  poster.geometry = bench ? prints[0].bench : prints[0].wide;
}

function seat(rail, inserts, { x, z, facing }, bench = false) {
  const height = cabinRise(z), w = bench ? .423 : .454;
  if (!bench) rail.beam([Math.sign(x)*1.205,.611+height,z],[x,.91+height,z],.097,.065,gray);
  rail.transform = inserts.transform = new T.Matrix4().makeRotationY(facing).setPosition(x,height,z);
  rail.add(rounded,0,.924,0,w,.071,.477,cream);
  rail.add(rounded,0,1.264,-.236,w,.659,.067,cream,-.095);
  inserts.add(rounded,0,.985,.017,w-.025,.092,.446,0xffffff);
  inserts.add(rounded,0,1.292,-.186,w-.031,.58,.088,0xffffff,-.095);
  if (!bench) {
    for (const k of [-1,1]) {
      rail.rod([.212*k,1.493,-.259],[.212*k,1.674,-.274],.016,cream);
      rail.rod([.212*k,1.674,-.274],[.18*k,1.706,-.274],.016,cream);
    }
    rail.rod([-.18,1.706,-.274],[.18,1.706,-.274],.016,cream);
  }
  rail.transform = inserts.transform = null;
}

function wheelchair(c) {
  c.lineWidth = 16;
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  c.arc(-25,-62,16,0,2*PI);
  c.fill();
  c.stroke(new Path2D('M-40 -8 A49 49 0 1 0 27 45 M-24 -34 L-17 15 H35 L60 61 H72 M-21 -13 H17'));
}

function wheelchairDecal() {
  const map = texture(1024, 376, (c,w,h) => {
    c.fillStyle = '#10489b';
    c.beginPath();
    c.roundRect(0,0,w,h,16);
    c.fill();
    c.fillStyle = c.strokeStyle = '#f5faff';
    c.textAlign = 'center';
    c.font = 'bold 46px Arial';
    c.fillText('LIFT SEAT FOR WHEELCHAIR ACCESS',w/2,53,w-80);
    const lines = ['PASSENGERS REQUIRING','ADDITIONAL TIME TO EXIT','USE EMERGENCY INTERCOM','TO NOTIFY OPERATOR'];
    for (const [i, line] of lines.entries()) c.fillText(line,w/2,134+i*51,w-364);
    for (const x of [93,w-93]) {
      c.save();
      c.translate(x,192);
      wheelchair(c);
      c.restore();
    }
    // Raised six-dot lettering under the heading and the instructions.
    const dots = [1,3,9,25,17,11,27,19,10,26,5,7,13,29,21,15,31,23,14,30,37,39,58,45,61,53];
    c.fillStyle = '#b0d4ff';
    const emboss = (line, y) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === ' ') continue;
        const cell = dots[line.charCodeAt(i)-65];
        for (let j = 0; j < 6; j++) if (cell & (1 << j))
          c.fillRect(w/2+(i-line.length/2)*16+(j < 3 ? 2 : 8),y+(j%3)*7,4,4);
      }
    };
    emboss('LIFT SEAT FOR WHEELCHAIR ACCESS',65);
    emboss(`${lines[0]} ${lines[1]}`,302);
    emboss(`${lines[2]} ${lines[3]}`,333);
  });
  return new T.MeshBasicMaterial({ map, alphaTest: .5 });
}

const accessIcon = keep(new T.MeshBasicMaterial({
  alphaTest: .3, map: keep(texture(192,192,c => {
    c.translate(96,96);
    c.fillStyle = c.strokeStyle = '#ffffff';
    wheelchair(c);
  }))
}));
const luggage = keep(new T.MeshBasicMaterial({
  map: keep(texture(160,176,c => {
    c.fillStyle = '#101c36';
    c.fillRect(0,0,160,176);
    c.fillStyle = c.strokeStyle = '#f8fafc';
    c.lineWidth = 7;
    c.strokeRect(65,24,30,26);
    c.beginPath();
    c.roundRect(25,41,110,62,8);
    c.fill();
    c.fill(new Path2D('M74 111H86V135L102 120V135L80 156L58 135V120L74 135Z'));
    c.fillStyle = '#17223f';
    for (const x of [40,114]) c.fillRect(x,41,6,62);
  }))
}));
const badge = keep(new T.PlaneGeometry());

function prioritySeats(b, rail, inserts, k, door) {
  const marks = b.layer(accessIcon);
  for (let i = 0; i < 3; i++) {
    const z = door-k*(1.116+i*.45);
    inserts.add(rounded,k*1.162,1.364,z,.079,.541,.426,0xffffff);
    marks.add(badge,k*1.12,1.511,z,.159,.159,1,0xffffff,0,-k*PI/2);
    rail.add(rounded,k*1.104,1.038,z,.091,.544,.442,gray);
    b.add(rounded,k*1.051,1.038,z,.026,.484,.407,0x535d64);
    rail.box(k*1.034,1.291,z,.039,.042,.418,cream);
    rail.cyl(k*1.103,.783,z,.034,.437,cream,PI/2);
    for (const sign of [-1,1])
      rail.rod([k*1.04,1.177,z+sign*.153],[k*.938,1.177,z+sign*.135],.015,cream);
    rail.rod([k*.938,1.177,z-.135],[k*.938,1.177,z+.135],.015,cream);
  }
}

// A single outline keeps the bent stainless rail and the glass together.
const dividerEdge = new T.Shape().moveTo(.8,2.253).quadraticCurveTo(0,1.98,0,1.34)
  .lineTo(0,.905).quadraticCurveTo(0,.688,.217,.688).lineTo(.654,.688)
  .quadraticCurveTo(.8,.688,.8,.848).lineTo(.8,1.32);
const sweep = keep(new T.TubeGeometry(new T.CatmullRomCurve3(
  dividerEdge.getPoints(8).map(p => new T.Vector3(p.x,p.y,0))
), 32, .019, 8));
const guard = keep(new T.ShapeGeometry(dividerEdge,8));

function divider(rail, screen, k, z, narrow) {
  const edge = narrow ? .6 : .374, width = 1.207-edge, x = k*edge, turn = k > 0 ? 0 : PI;
  screen.add(guard,x,0,z,width/.8,1,1,0xe2f3ff,0,turn);
  rail.add(sweep,x,0,z,width/.8,1,1,cream,0,turn);
  for (const h of [1.295,2.248]) rail.box(k*1.202,h,z,.082,.103,.066,gray);
  for (const h of [.918,1.322]) {
    rail.add(rounded,x+k*.044,h,z,.128,.064,.052,gray);
    for (const u of [.052,.086]) rail.cyl(x+k*u,h,z,.009,.059,cream,PI/2);
  }
}

function floor(b, rail) {
  b.box(0,.534,(HALF+cabWall)/2,2.586,.02,HALF-cabWall,0xaaa9a2);
  for (const z of doorCenters) {
    b.box(0,.546,z,2.59,.009,1.39,0xb1b2ae);
    for (let i = -16; i <= 16; i++) b.box(0,.552,z+i*.041,2.585,.005,.009,0x999a95);
  }
  for (const { start, end } of windowBays) {
    const z = (start+end)/2, y = .547+cabinRise(z);
    const limit = start === cabWall ? firstStep-tread : end-.08;
    for (let i = -13; i <= 13; i++) b.box(i*.02,y,(start+limit)/2,.005,.006,limit-start,0x878982);
    for (const k of [-1,1]) rail.box(k*.321,y,(start+limit)/2,.013,.006,limit-start,gray);
  }
}

function raisedEnd(root, b, rail, screen, station) {
  const z = cabWall;
  b.box(0,2.551,z+.043,1.722,.32,.095,cream);
  b.add(rounded,0,2.55,z+.112,1.07,.204,.061,0x090b0d);
  panel(root,station,0,2.55,z+.145,1.005,.157);
  panel(root,print('119B','#f5f0e6','#292c34',240,112),-.708,2.604,z+.093,.236,.102);
  b.box(0,1.629,z+.038,.736,1.488,.077,0x24518a);
  b.box(0,1.984,z+.082,.59,.651,.029,0x1a2735);
  b.box(0,1.985,z+.099,.522,.565,.016,0x33536d);
  rail.rod([-.289,1.475,z+.128],[.289,1.475,z+.128],.022,cream);

  for (let i = 0; i < 2; i++) {
    const edge = firstStep-i*tread, top = .544+(i+1)*rise;
    b.box(0,top-rise/2,(z+edge)/2,2.58,rise,edge-z,0x8d8c86);
    rail.box(0,top-.042,edge,.713,.084,.014,gray);
    b.box(0,top,edge-.026,.713,.018,.068,yellow);
  }
  const caution = print('WATCH YOUR STEP','#1e1d1c','#ffc345',512,96);
  panel(root,caution,0,.808,firstStep-tread+.009,.475,.091);
  for (const k of [-1,1]) {
    b.box(k*.823,.814,firstStep-tread/2,.937,rise,tread,0x666966);
    b.box(k*.353,.911,(firstStep-tread+z)/2,.031,.012,firstStep-tread-z,yellow);
    b.add(rounded,k*.784,1.247,firstStep,.829,.655,.044,0x36516c);
    screen.box(k*.784,1.923,firstStep,.819,.689,.015,0xd6e8f1);
    for (const x of [.36,1.205]) rail.cyl(k*x,1.454,firstStep,.019,1.658,cream);
    for (const h of [.922,1.577,2.263]) rail.box(k*.784,h,firstStep,.867,.033,.054,cream);
    rail.rod([k*.36,1.464,firstStep],[k*.36,1.647,firstStep-.414],.021,cream);
    rail.cyl(k*.36,1.839,firstStep-.414,.021,.397,cream);
  }
}

function windows(b, rail, k) {
  const middle = (cabWall+HALF)/2;
  b.box(1.119*k,2.556,middle,.336,.32,HALF-cabWall,cream);
  b.box(1.064*k,2.393,middle,.285,.112,HALF-cabWall,0xcccac3,0,0,k*.49);
  // Stay clear of the angled door maps and the blue gangway surround.
  framedPoster(rail,k,(endDoor+centerDoor)/2-.2,false);
  framedPoster(rail,k,centerDoor+1.41,true);
  for (const { start, end, posts, sill } of windowBays) {
    const z = (start+end)/2, length = end-start;
    b.box(1.241*k,(sill+.55)/2,z,.088,sill-.53,length,cream);
    rail.box(1.236*k,sill+.012,z,.106,.04,length,gray);
    for (const h of [sill+.045,2.365]) b.box(1.244*k,h,z,.047,.036,length,rubber);
    for (const post of posts) {
      b.box(1.241*k,(sill+2.39)/2,post,.09,2.39-sill,.137,cream);
      b.box(1.254*k,(sill+2.39)/2,post,.045,2.39-sill,.181,rubber);
    }
  }
}

const portal = keep(new T.ExtrudeGeometry(new T.Shape()
  .moveTo(-1.28,.54).lineTo(-1.28,2.79).lineTo(1.28,2.79).lineTo(1.28,.54)
  .lineTo(.91,.54).lineTo(.91,2.37).quadraticCurveTo(.91,2.575,.70,2.575)
  .lineTo(-.70,2.575).quadraticCurveTo(-.91,2.575,-.91,2.37).lineTo(-.91,.54).closePath(),
{ depth:.047, bevelEnabled:false, curveSegments:8 }));

function centerSection(b, rail, inserts) {
  b.add(portal,0,0,HALF-.041,1,1,1,0x497098);
  rail.box(0,.549,HALF-.044,1.818,.011,.095,gray);
  for (const { k, bench } of sides) {
    const z = bench[1].z;
    b.add(rounded,k*.978,.727,z,.546,.37,1.286,cream);
    rail.box(k*.707,.605,z,.023,.12,1.267,gray);
    for (const place of bench) seat(rail,inserts,place,true);
  }
}

function ceiling(b, rail, light) {
  const middle = (HALF+cabWall)/2, length = HALF-cabWall;
  b.box(0,2.774,middle,2.55,.089,length,cream);
  for (const z of [3.53,8.18,centerDoor+.24]) {
    b.box(0,2.728,z,.521,.023,.524,gray);
    for (let i = -8; i <= 8; i++) b.box(.027*i,2.712,z,.013,.014,.441,0x4b5150);
    b.cyl(0,2.705,z-.442,.079,.052,0x252e36);
    b.ball(0,2.678,z-.442,.057,.045,.057,0x172638);
  }
  for (const k of [-1,1]) {
    const x = k*.76;
    rail.box(x,2.702,middle,.255,.065,length,0x92989b);
    for (let i = 0; i < 7; i++) {
      const z = cabWall+(i+.5)*length/7;
      light.box(x,2.665,z,.226,.027,length/7-.032,0xfff8e2);
      b.box(0,2.723,z+length/14,1.23,.011,.009,gray);
    }
    // Pass outside the LCD, then return inboard above the sightline to the map.
    const u = .533*k, outer = (displayWidth/2+.076)*k;
    const run = [[u,2.473,firstStep],[u,2.473,displayZ-.7],[outer,2.473,displayZ-.23],
      [outer,2.546,displayZ+.15],[u,2.51,centerDoor+.24],[u,2.473,centerDoor+.8],[u,2.473,HALF-.055]];
    for (let i = 1; i < run.length; i++) rail.rod(run[i-1],run[i],.019,cream);
    rail.rod([u,2.473,firstStep],[.632*k,2.569,firstStep-.62],.019,cream);
    rail.rod([.632*k,2.569,firstStep-.62],[.632*k,2.569,cabWall],.019,cream);
    for (const z of [firstStep,endDoor+.78,8.18,centerDoor+.8,12.33]) {
      rail.rod([u,2.473,z],[k*.603,2.538,z],.018,cream);
      rail.cyl(k*.603,2.627,z,.018,.182,cream);
      rail.cyl(k*.603,2.702,z,.042,.025,gray);
    }
    // Keep the straps to either side of the view up to the door map.
    for (const z of [7.09,7.54,7.99,8.37,8.82,11.94]) {
      b.box(u,2.449,z,.036,.063,.046,0x454645);
      for (const sign of [-1,1]) {
        b.rod([u,2.423,z],[u+sign*.041,2.233,z-k*.031*sign],.008,0x403d39);
        b.rod([u+sign*.041,2.233,z-k*.031*sign],[u+sign*.023,2.196,z-k*.018*sign],.008,0x403d39);
      }
      b.rod([u-.023,2.196,z+k*.018],[u+.023,2.196,z-k*.018],.009,0x403d39);
    }
  }
}

function stopLabel(name) {
  return name.replace('International District/Chinatown', "Int’l Dist / Chinatown")
    .replace('Tukwila International Boulevard', "Tukwila Int’l Blvd");
}

function stopScreen(c, route, next, side, open) {
  const { width:w, height:h } = c.canvas;
  const exitWidth = side ? 210 : 0, routeWidth = w-exitWidth;
  const left = side < 0 ? exitWidth : 0, right = left+routeWidth;
  const connection = route.stops[next].services.find(line => line !== route.line);
  c.fillStyle = '#0b111c';
  c.fillRect(0,0,w,h);
  c.textBaseline = 'middle';
  c.font = 'bold 30px Inter,Arial';
  lineBadge(c,route.line,left+28,23,19);
  c.textAlign = 'left';
  c.font = '600 34px Inter,Arial';
  c.fillText(`Line to ${stopLabel(route.destination)}`,left+55,24,routeWidth-(connection ? 345 : 70));
  if (connection) {
    c.textAlign = 'right';
    c.fillText('Connect to',right-58,24);
    c.font = 'bold 30px Inter,Arial';
    lineBadge(c,connection,right-28,23,19);
  }

  // The green exit tile takes the previous stop's place on approach.
  // Keep the route in travel order, including at both terminals.
  const count = side ? 2 : 3, spacing = routeWidth/count;
  const first = Math.max(0, Math.min(next-(side ? 0 : 1), route.stops.length-count));
  const backlight = c.createLinearGradient(0,46,0,h);
  backlight.addColorStop(0,'#adc8eb');
  backlight.addColorStop(.6,'#c9dcf4');
  backlight.addColorStop(1,'#bbcfe9');
  c.fillStyle = backlight;
  c.fillRect(left,46,routeWidth,h-46);
  c.fillStyle = route.line === 1 ? '#00a354' : '#0877d1';
  c.fillRect(left,78,routeWidth,22);
  c.textAlign = 'center';
  for (let i = 0; i < count; i++) {
    const index = first+i, stop = route.stops[index];
    const x = left+(i+.5)*spacing, current = index === next, size = current ? 72 : 56;
    codePill(c,stop.services,stop.code,x-codeWidth(stop.services,size)/2,89,size,true);
    const name = stopLabel(stop.name), weight = current ? 750 : 500;
    c.fillStyle = '#0b1827';
    c.font = `${weight} ${current ? 53 : 44}px Inter,Arial`;
    const split = c.measureText(name).width > spacing*1.22 ? name.indexOf(' ',Math.floor(name.length*.32)) : -1;
    if (split < 0) c.fillText(name,x,163,spacing-26);
    else {
      c.font = `${weight} 38px Inter,Arial`;
      c.fillText(name.slice(0,split),x,148,spacing-20);
      c.fillText(name.slice(split+1),x,186,spacing-20);
    }
    if (index < next) {
      c.fillStyle = '#c4d7edaa';
      c.fillRect(x-spacing/2,46,spacing,h-46);
    }
    if (current && next > 0) {
      c.save();
      c.translate(x-spacing*.37,89);
      c.fillStyle = '#def6ff';
      c.fill(new Path2D('M-13 -8H-7L-1 0L-7 8H-13L-7 0Z M-3 -8H3L9 0L3 8H-3L3 0Z'));
      c.restore();
    }
  }
  if (side) {
    const x = side < 0 ? 0 : right, center = x+exitWidth/2;
    c.fillStyle = '#007856';
    c.fillRect(x,0,exitWidth,h);
    c.fillStyle = '#f4fbff';
    c.font = `bold ${open ? 33 : 58}px Inter,Arial`;
    c.fillText(open ? 'Doors open' : 'EXIT',center,58,exitWidth-24);
    c.save();
    c.translate(center,148);
    c.scale(side,1);
    c.fill(new Path2D('M-54 -11H12L-6 -34H22L56 0L22 34H-6L12 11H-54Z'));
    c.restore();
  }
}

export class PassengerInfo {
  constructor(route) {
    this.route = route;
    this.station = print('WELCOME ABOARD', '#ffca64', '#101312', 768, 112);
    this.lcd = {};
    this.indicators = {};
    for (const k of [-1,1]) {
      this.lcd[k] = new T.MeshBasicMaterial({ map: texture(1152,216,c => stopScreen(c,route,0,0,false)) });
      this.indicators[k] = new T.MeshBasicMaterial({ color: 0x8c97a3 });
    }
  }
  update(d) {
    const side = d.approachCalled && d.state === 'driving' ? d.stop.side : 0;
    const open = d.doors === 'boarding' || d.doors === 'ready';
    const imminent = d.platform || (d.distance > 0 && d.distance < 17);
    for (const k of [-1,1]) {
      const active = d.stop.side === k && imminent;
      const blink = Math.sin(d.time * 7) > -.45;
      this.indicators[k].color.set(!active ? 0x294bcd : open ? 0x4cfbb1 : blink ? 0x479fff : 0x2756af);
    }
    if (this.next === d.next && this.side === side && this.open === open) return;
    if (this.next !== d.next) {
      const map = this.station.map, canvas = map.image, c = canvas.getContext('2d');
      c.fillStyle = '#161817';
      c.fillRect(0,0,canvas.width,canvas.height);
      ledText(c,stopLabel(d.stop.name),0,0,canvas.width,canvas.height);
      map.needsUpdate = true;
    }
    this.next = d.next;
    this.side = side;
    this.open = open;
    for (const k of [-1,1]) {
      const map = this.lcd[k].map;
      stopScreen(map.image.getContext('2d'),this.route,d.next,side*k,open);
      map.needsUpdate = true;
    }
  }
}

function routeDisplay(root, b, light, info) {
  // E-Suite retrofit: a double-sided route LCD and a dome camera.
  const width = displayWidth+.094;
  b.add(rounded,0,2.52,displayZ,width,.396,.143,0x11151c);
  b.box(0,2.715,displayZ,width-.05,.038,.12,0x23282d);
  for (const k of [-1,1]) {
    for (const y of [2.365,2.675]) {
      b.box(0,y,displayZ+.071*k,width-.035,.018,.013,0x292e33);
      b.box(0,y+.009,displayZ+.078*k,width-.038,.003,.004,0x54585b);
    }
    const face = panel(root,info.lcd[k],0,2.52,displayZ+.073*k,displayWidth,.22,k > 0 ? 0 : PI);
    face.name = `Route LCD:${k}`;
    displayCase(b,face);
  }
  b.cyl(0,2.324,displayZ,.074,.041,0x12181b);
  b.ball(0,2.298,displayZ,.052,.052,.052,0x1c2932);
  light.box(-displayWidth/2+.035,2.345,displayZ+.073,.018,.012,.005,0x69dfab);
}

let doorMap;
function doorways(root, b, rail, info, k) {
  doorMap ??= keep(new T.MeshBasicMaterial({ map: keep(linkServiceMap({ overDoor: true })), color: 0xfff8ea }));
  const indicators = group(root);
  indicators.name = `door-indicators:${k}`;
  const led = new Parts(indicators, info.indicators[k]);
  for (const z of doorCenters) {
    b.box(1.079*k,2.579,z,.417,.259,1.87,cream);
    b.box(1.11*k,2.446,z,.36,.037,1.88,gray);
    // The printed system map slopes down toward the aisle on the fixed header.
    b.add(rounded,.841*k,2.512,z,1.79,.391,.068,cream,.68,-k*PI/2);
    panel(root,doorMap,.812*k,2.488,z,1.6,.34,-k*PI/2,.68).name = 'Door service map';
    b.add(rounded,1.04*k,2.322,z,.16,.04,.26,cream);
    b.box(.956*k,2.321,z,.013,.024,.17,rubber);
    b.box(1.254*k,.558,z,.059,.009,1.411,yellow);
    led.box(1.256*k,2.417,z,.046,.042,.54,0xffffff);
    for (const dz of [-.761,.761]) {
      b.box(1.26*k,1.488,z+dz,.121,1.886,.109,cream);
      b.box(1.195*k,1.556,z+dz,.018,.116,.076,0xb8382d);
      led.box(1.193*k,1.998,z+dz,.024,.681,.021,0xffffff);
      rail.cyl(1.15*k,1.197,z+dz,.017,.496,cream);
      for (const y of [.95,1.444]) rail.cyl(1.18*k,y,z+dz,.017,.069,cream,0,0,PI/2);
    }
  }
  led.finish();
}

export function passengerCabin(body, info) {
  const root = group(body), b = new Parts(root,interior), rail = new Parts(root,steel);
  root.name = 'Passenger cabin';
  const screen = new Parts(root,dividerGlass), light = new Parts(root,unlit), inserts = new Parts(root,vinyl);
  const emergency = print('EMERGENCY', '#ffffff', '#ad392c', 372, 105), access = wheelchairDecal();
  floor(b,rail);
  raisedEnd(root,b,rail,screen,info.station);
  centerSection(b,rail,inserts);
  routeDisplay(root,b,light,info);
  for (const { k, upper, lower, priority } of sides) {
    windows(b,rail,k);
    doorways(root,b,rail,info,k);
    divider(rail,screen,k,endDoor+.85,priority === endDoor);
    divider(rail,screen,k,centerDoor-.85,priority === centerDoor);
    divider(rail,screen,k,centerDoor+.827,true);
    for (const row of [...upper,...lower]) {
      seat(rail,inserts,row);
      seat(rail,inserts,{ ...row, x:k*.534 });
    }
    b.layer(luggage).add(badge,k*.61,1.264,lower[0].z-k*.272,.16,.176,1,0xffffff,.095,k > 0 ? PI : 0);
    prioritySeats(b,rail,inserts,k,priority);
    const z = priority-k*.85, turn = k > 0 ? 0 : PI;
    panel(root,access,k*.921,1.184,z+k*.005,.49,.18,turn);
    b.add(rounded,k*1.092,1.611,z+k*.033,.191,.307,.065,cream);
    panel(root,emergency,k*1.092,1.718,z+k*.067,.18,.051,turn);
    b.box(k*1.092,1.594,z+k*.067,.142,.157,.011,gray);
    b.cyl(k*1.092,1.551,z+k*.083,.032,.026,0xda462d,PI/2);
  }
  ceiling(b,rail,light);
  b.finish();
  rail.finish();
  inserts.finish();
  light.finish();
  screen.finish();
}
