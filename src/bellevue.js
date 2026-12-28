import { PI, Parts, faces, group, lit, panel, print, random, surface } from './gfx.js';
import { bellevueDistrict as district } from './bellevue-data.js';
import { bellevueFrame, bellevueStructures } from './bellevue-roads.js';
import { stationFrame, trackCoordinates } from './district-roads.js';
import { Buildings, fir, parkedBus, parkingRow, tree } from './scenery.js';
import { asphalt, glazing, masonry } from './surfaces.js';
import { asphalt as roadColor } from './pavement.js';
import { gantry, streetBlade } from './wayside.js';
import { lake } from './water.js';
import { shrub } from './vegetation.js';

const white = 0xeff1e9, concrete = 0xbcc6c5, steel = 0x516673, ink = 0x263d4e, brick = 0xb75736;

// City blocks on either side of 110th. Leave room for the widened platforms
// and compress the blocks between NE 4th and Main more than the central core.
function downtown(x, z) {
  const u = x < 9496 ? -89 + (x-9496)*.396 : -75 + (x-9502)*.49;
  const v = z < -1930 ? -108 + (z+1930)*.37 : z < -1725 ? -27 + (z+1738)*.29 :
    z < -1526 ? (z+1692)*.38 : 73 + (z+1526)*.092;
  return [u,v];
}

function cityCenterPlaza(b, x, y, z, w, h, d) {
  const glass = b.layer(glazing);
  glass.box(x-w*.14,y+h/2,z,w*.71,h,d,0x7bb6cb);
  b.box(x-w*.29,y+h+.79,z-d*.04,w*.48,1.69,d*.89,0xadc2c8);
  const bow = (i, height) => {
    const t = i/7-1;
    return [x+w*(.56-.34*t*t),y+height,z+t*d*.5];
  };
  const cap = Array.from({ length: 15 }, (_,i) => {
    const [u,,v] = bow(i,h);
    return [u,v];
  });
  surface(b.parent,cap,y+h,0xb2c4ca);
  for (let i = 0; i <= 14; i++) {
    b.box(...bow(i,h*.5),.34,h+.27,.21,white);
    if (i === 14) break;
    const pane = [0x85c6d9,0x77b5d2,0x6eaccb,0x90cada,0x65a6c0][Math.floor(i/3)];
    glass.beam(bow(i,h*.5),bow(i+1,h*.5),.15,h,pane);
    for (let f = 1; f <= 24; f++) {
      const dy = f*h/24;
      b.beam(bow(i,dy),bow(i+1,dy),.24,f === 24 ? .69 : .112,f === 24 ? white : 0xc4dbe3);
    }
  }
  for (const k of [-1,1]) {
    for (let i = 1; i <= 7; i++) b.box(x-w*.5+i*w*.09,y+h*.5,z+k*d*.5,.21,h,.37,white);
    for (let i = 1; i < 24; i++) b.box(x-w*.14,y+i*h/24,z+k*d*.5,w*.71,.12,.24,0xd6e7ed);
  }
}

function tower(b, [east,south,width,depth,height,style]) {
  const [x,z] = downtown(east,south), w = width*.387;
  const d = depth*(south < -1725 ? .265 : south > -1526 ? .153 : .362);
  const h = height*.51, base = 4.41 + Math.max(0,z-52)*.065;
  if (style === 'bow') return cityCenterPlaza(b,x,base,z,w,h,d);
  const stone = style === 'stone', red = style === 'brick', balcony = style === 'balcony';
  const trim = red ? 0xb6694a : stone ? 0xe4dccb : balcony ? 0xc9d8d9 : 0x9eb7c4;
  const pane = red ? 0x3c5063 : stone ? 0x527185 : balcony ? 0x568798 :
    style === 'terrace' ? 0x5086a4 : style === 'blade' ? 0x386388 : 0x436b80;
  const tier = (lo, hi, width, depth, shift = 0) => {
    const cx = x + shift, y = base+lo, span = hi-lo;
    b.layer(glazing).box(cx,y+span/2,z,width,span,depth,pane);
    const floors = Math.round(span/(balcony ? 1.63 : 2.02));
    for (let f = 1; f < floors; f++) {
      const lip = balcony ? .98 : red ? .41 : .13;
      b.box(cx,y+span*f/floors,z,width+lip,red ? .78 : balcony ? .19 : .105,depth+lip,
        red || balcony ? trim : 0x7895a3);
    }
    const step = stone ? 2.61 : 3.21;
    for (const side of [-1,1]) {
      const wide = stone ? .58 : red ? .19 : .15;
      for (let i = step; i < depth/2; i += step) {
        b.box(cx,y+span/2,z+side*(depth/2-i),width+.32,span,wide,trim);
      }
      for (let i = step; i < width/2; i += step) {
        b.box(cx+side*(width/2-i),y+span/2,z,wide,span,depth+.32,trim);
      }
      for (const k of [-1,1])
        b.box(cx+side*width/2,y+span/2,z+k*depth/2,wide+.16,span,wide+.16,trim);
    }
    b.box(cx,y+span,z,width+.51,.48,depth+.51,trim);
  };
  if (stone || style === 'step') {
    tier(0,h*.81,w,d);
    tier(h*.81,h*.94,w*.76,d*.84,w*.074);
    tier(h*.94,h,w*.5,d*.58,w*.11);
    for (const k of [-1,1]) b.box(x+w*.36,base+h*.495,z+k*d*.27,.77,h*.99,.77,trim);
  } else if (style === 'terrace') {
    tier(0,h*.52,w,d);
    tier(h*.52,h*.61,w*.73,d*.74,-w*.13);
    tier(h*.61,h*.94,w*.94,d*.94);
    tier(h*.94,h,w*.83,d*.8,-w*.08);
    for (const k of [-1,1]) {
      b.box(x+w*.44,base+h*.56,z+k*d*.43,.49,h*.09,.56,white);
      b.box(x-w*.48,base+h*.49,z+k*d*.47,.77,h*.99,.68,0x7598ae);
    }
  } else {
    tier(0,h*.963,w,d);
    b.box(x-w*.09,base+h*.978,z,w*.68,h*.045,d*.69,0x90a2a7);
    if (style === 'blade') {
      b.box(x+w*.35,base+h*.504,z-d*.36,w*.32,h*1.008,d*.36,0x618dac);
      for (let i = 0; i < 4; i++) b.box(x+w*.52,base+h*.504,z-d*(.52-i*.11),.29,h*1.008,.18,0xc2d4db);
      b.box(x,base+h,z-d*.36,w*1.06,.42,d*.42,white);
    } else if (balcony) {
      b.box(x+w*.46,base+h*.52,z+d*.23,1.97,h*.92,d*.35,0x83adbd);
    }
  }
}

function skyline(root) {
  const city = new Buildings(root), b = new Parts(root,masonry,true), rng = random(1106);
  for (const [x,z,w,d,h] of district.blocks) {
    const [u,v] = downtown(x,z), y = 4.36 + Math.max(0,v-52)*.065;
    if (v > 103 || (u > -78 && v > 60)) continue;
    const width = w*.313, depth = d*(z > -1526 ? .09 : .26);
    const floor = 4.4 - Math.max(0,u+width/2+48)*.19;
    if (floor < y) b.box(u,(y+floor)/2,v,width+.45,y-floor,depth+.45,0x8a9599);
    city.tower(u,y,v,width,h*.46,depth,rng(),h >= 35);
  }
  b.box(-2,-.66,-70,33,10.2,19,0xb9aa91);
  for (const y of [-3.45,-.28,2.95]) b.layer(glazing).box(-2,y,-70,33.33,1.81,19.32,0x536f7d);
  b.box(-2,4.31,-70,34,.51,19.88,0xe5dac6);
  for (const block of district.towers) tower(b,block);
  // Retail levels at the base of the two stone Bravern towers.
  for (const [x,z,w,d] of [[-62,-43,25,31],[-40,-55,20,16],[-41,-73,61,15]]) {
    b.box(x,5.28,z,w,14.64,d,0xc0ab8b);
    for (const y of [6.26,9.7]) b.layer(glazing).box(x,y,z,w+.17,2.4,d+.17,0x496580);
    for (let i = 0; i <= w; i += 3.2) b.box(x-w/2+i,8.5,z,.64,8.6,d+.53,0xdbc6ae);
    b.box(x,12.6,z,w+.91,.48,d+.91,white);
  }
  const park = district.park.map(([x,z]) => downtown(x,z));
  surface(root,park,8.33,0x799351);
  const [px,pz] = downtown(8694,-1394);
  for (let i = 0; i < 36; i++) {
    const a = i*PI/18;
    tree(b,px+55*Math.cos(a),8.3,pz+13*Math.sin(a),5+rng()*3,rng());
  }
  for (const x of [-323,-258,-239,-178,-160,-94]) {
    for (let z = -143; z < 52; z += 13) {
      if (Math.abs(z+19) > 8 && Math.abs(z+97) > 10) tree(b,x,4.38,z,5+rng()*4,rng());
    }
    for (let i = 0; i < 51; i++) {
      const x = 23+rng()*16, z = -242+178*rng();
      if (Math.abs(z+97) < 14) continue;
      (i%3 ? tree : fir)(b,x,4.21-(x+48)*.187,z,5.1+rng()*8,rng());
    }
  }
  b.finish();
  city.finish();
}

function civicCenter(hall, convention, hub) {
  const b = new Parts(hall,masonry,true);
  for (const [x,z,w,angle] of [[-44,34,40,.66],[-9,37,52,-.43]]) {
    b.box(x,2.2,z,w,23.6,15,0xbbc1bc,0,angle);
    for (let i = 0; i < 5; i++) {
      b.layer(glazing).box(x,2.1+i*2.53,z,w+.27,1.62,15.29,0x455f72,0,angle);
      b.box(x,2.98+i*2.53,z,w+1.21,.24,16.13,0xdde3dc,0,angle);
    }
    b.box(x,14.16,z,w+1.34,.59,16.47,white,0,angle);
    b.box(x,14.98,z,w*.38,1.38,6.13,0x8e9b9b,0,angle);
    b.box(x,-3.9,z,w+.14,8.98,15.49,0xae6243,0,angle);
    for (let i = 1; i <= 2; i++) b.layer(glazing).box(x,.7-i*2.83,z,w+.21,1.26,15.58,0x57707d,0,angle);
  }
  b.box(-32,10.16,20,10.8,21.65,8.8,brick);
  for (let i = 0; i <= 8; i++) b.box(-37.1+1.28*i,10.09,20,.16,21.94,9.02,0xdd7951);
  b.box(-29.8,10.28,15.43,.79,21.66,.27,ink);
  b.box(-26.49,10.45,19,.29,21.29,1.01,0x863a26);
  b.box(13.9,1.6,42.2,6.75,20.21,9.25,brick,0,-.43);
  for (let i = 0; i < 5; i++) b.box(17.46-i*.7,1.88,42.31+i*1.53,.17,19.97,.43,0xf0996d,0,-.43);
  b.box(-44,4,16.2,13,.56,11,0xe2d6b8);
  b.box(-28,1.77,12.7,15.51,4.45,3.05,brick);
  panel(hall,print('Bellevue City Hall','#fdf9e9','#9e4227'),-27,3.04,11.13,10.21,1.52,PI);
  b.finish();

  const m = new Parts(convention,masonry,true);
  m.box(-6,-.54,-42,51,25,26,0xc4b699);
  m.layer(glazing).box(-6,8.5,-42,51.5,3.18,26.5,0x4a6878);
  m.box(-6,12.14,-42,52,.65,26.9,0xe0d6ba);
  m.box(-12,13.05,-41,27,1.49,15,0xa7a799);
  for (let i = 0; i < 11; i++) {
    m.box(-31+i*5,2,-28.55,.43,18.4,.87,0xe2d7bc);
    m.box(-28.5+i*5,7.88,-28.72,.16,2.93,.13,steel);
  }
  m.box(19.93,-1.56,-40,1.08,21,20.1,0xaa9172);
  m.layer(glazing).box(20.52,1.06,-40,.3,7.13,19.97,0x4a6673);
  for (let i = 0; i < 6; i++) m.box(20.72,.95,-50+i*4,.55,18.03,.57,0xe0d6ba);
  for (const y of [-3,5,8.51]) m.box(20.86,y,-40,1.33,.31,20.78,0xd6d6c6);
  panel(convention,print('MEYDENBAUER','#fdf7e3','#2b4656',780,120),21.14,6.72,-40,13.55,2.09,PI/2);
  m.box(-6,5.74,-28.18,52.4,.89,2.25,0xd4d8cc);
  m.layer(glazing).box(-7,2.13,-28.72,32.9,6.42,.86,0x486a78);
  panel(convention,print('MEYDENBAUER  CENTER','#fff7db','#334e5c',1024,105),-6,8.54,-28.01,21.5,2.16);
  m.finish();

  const t = new Parts(hub);
  t.box(-65.95,4.42,1.8,25.77,.22,26.97,0xdad1b9);
  for (let i = 0; i < 9; i++) t.box(-77+i*2.85,4.549,1.8,.12,.038,26.94,0xb0a693);
  for (const k of [-1,1]) {
    t.box(-125,4.71,-19+k*8.74,59,.39,4.25,0xd5d4c6);
    for (let x = -150; x <= -101; x += 10) {
      const z = -19+k*8.89;
      t.cyl(x,6.79,z,.15,3.98,ink);
      for (const s of [-1,1]) {
        t.beam([x,7.59,z],[x+s*4.3,9.43,z],.19,.21,steel);
        t.box(x+s*2.16,9.19,z,4.45,.17,3.66,0x9ecbd1,0,0,s*.13);
      }
    }
    parkedBus(t,-124+13*k,4.72,-19+4.68*k,k*PI/2);
  }
  t.finish();
}

function lamp(b, x, y, z, k) {
  b.cyl(x,y+3.5,z,.075,7,steel);
  b.rod([x,y+7,z],[x+2*k,y+7.4,z],.067,steel);
  b.box(x+2*k,y+7.43,z,1.24,.15,.39,white);
}

function intersection(b, x, y, z, radius, street, avenue) {
  for (const k of [-1,1]) {
    const u = x+8.43*k, v = z+(radius+1.13)*k;
    b.cyl(u,y+3.26,v,.115,6.62,steel);
    b.rod([u,y+6.53,v],[x-5*k,y+6.53,v],.1,steel);
    b.rod([u,y+5.45,v],[x+2.16*k,y+6.5,v],.066,steel);
    streetBlade(b,street,x+6.13*k,y+6.39,v-.17*k,k > 0 ? PI : 0,
      street === 'NE 6th St' ? 'Ofc Jordan Jackson Way' : '');
    b.rod([u,y+6.53,v],[u,y+6.53,z-4.85*k],.104,steel);
    streetBlade(b,avenue,u-.17*k,y+6.42,v-2.89*k,-k*PI/2);
    for (const offset of [-3.5,1.16]) {
      b.box(u,y+5.94,z+offset*k,.38,1.29,.52,ink);
      for (let i = 0; i < 3; i++)
        b.cyl(u-.21*k,y+6.32-.39*i,z+offset*k,.14,.08,i === (k > 0 ? 0 : 2) ? (k > 0 ? 0xfb5d43 : 0x31cb94) : 0x384342,0,0,PI/2);
    }
    for (const lane of [-4.3,-1.52,3.52]) {
      b.box(x+lane,y+5.93,v,.52,1.29,.38,ink);
      for (let i = 0; i < 3; i++)
        b.cyl(x+lane,y+6.32-i*.39,v,.141,.45,i === (k > 0 ? 2 : 0) ? (k > 0 ? 0x31cb94 : 0xfb5d43) : 0x384342,PI/2);
    }
  }
}

function stationBlocks(root, sixth) {
  const b = new Parts(root), sidewalk = new Parts(sixth), rng = random(610);
  const lawn = x => 4.4-(x+48)*16.62/89;
  for (const side of [-1,1]) {
    const retaining = side < 0 ? sidewalk : b;
    for (let x = -48; x < 36; x += 4) {
      const h = lawn(x);
      retaining.box(x+2,(h-12.22)/2,side*9.81,4.07,12.22+h,.58,0xb5ad97);
      retaining.box(x+2,h+.04,side*9.81,4.12,.21,.74,concrete);
    }
    for (let z = -66; z < 58; z += 8) {
      if (Math.abs(z+19) < 12 || Math.abs(z) < 11) continue;
      const x = side < 0 ? 41 : 63;
      tree(b,x,-12.1,z,6+rng()*4,rng());
      shrub(b,x,-11.86,z,1.72,1.44,3.21);
    }
  }
  for (let x = -41; x <= 32; x += 8) {
    const h = lawn(x)+.38;
    b.box(x+3.97,h-.76,15.81,8.04,1.84,7.6,0xaa6b4b);
    b.box(x+3.97,h+.23,15.81,8.09,.37,7.64,0x7fa657);
    if (x > -24) tree(b,x+4,h+.34,15.52,5.3+rng()*3.11,rng());
    for (const dz of [13.2,18.31]) shrub(b,x+4,h+.78,dz,3.46,1.03,1.26);
    if (x > 18) tree(b,x+2,h-.2,-31,7+rng()*2,rng());
  }
  for (let z = -53; z <= 41; z += 7) {
    if (Math.abs(z+19) < 12 || Math.abs(z) < 11) continue;
    tree(b,33,lawn(33),z,6.64+rng()*3,rng());
  }
  for (const x of [-74,-65,-56]) for (const z of [-8,12]) {
    b.box(x,4.96,z,5.73,.84,2.76,0x99998a);
    b.box(x,5.39,z,5.12,.13,2.37,0x668c48);
    tree(b,x,5.41,z,5.15+rng()*2.5,rng());
  }
  intersection(b,52,-11.51,-19,7.35,'NE 6th St','112th Ave NE');
  intersection(b,-84,4.76,-19,7.35,'NE 6th St','110th Ave NE');
  intersection(b,-84,8.58,114,7.35,'Main St','110th Ave NE');
  for (const k of [-1,1]) for (let i = 0; i < 12; i++)
    b.box(52+i-5.5,-11.65,-19+9.25*k,.49,.042,2.6,white);
  sidewalk.finish();
  b.finish();
}

function eastMain(parent, route, cutaways) {
  const stop = route.stops.find(st => st.code === 57);
  const frame = stationFrame(parent,route,stop);
  const block = name => {
    const part = group(frame);
    part.name = name;
    cutaways.push(part);
    return part;
  };
  const b = new Parts(frame), city = new Buildings(block('112th hotels'));
  const at = trackCoordinates(route,frame);
  const rng = random(112);
  // Trees have their own per-instance cutaway. A single fir in front
  // of the lens must not hide four streets of homes and yards.
  for (const [x,...row] of district.homes) {
    const u = (stop.xy[0]-x)*.55;
    const homes = new Buildings(block('East Main homes'));
    const street = u < 55 ? 33 : 76, side = Math.sign(street-u);
    for (const z of row) {
      const v = (stop.xy[1]-z)*.581;
      if (Math.abs(v) > 98 || u > 33 && [11,-38,-103].some(c => Math.abs(v-c)<10)) continue;
      homes.house(u,0,v,0,5+rng()*2.5,rng());
      const entry = at(6960+v,-street+side*3.5,.031);
      b.beam([u+side*4.2,.031,v],entry,2.91,.08,0xb9bab1);
      fir(b,u+side*5.35,0,v+5.94,5.26+rng()*2.2,rng());
      shrub(b,u+side*5.7,.61,v-3.4,1.39,1.21,2.46);
    }
    homes.finish();
  }
  const post = (v,h) => at(6960+v,-28.34,h);
  const poles = [-91,-62,-34,-8,7,34];
  for (const [i,z] of poles.entries()) {
    b.cyl(...post(z,4.37),.127,8.86,0x705440);
    b.box(...post(z,8.6),2.27,.13,.15,steel);
    if (i) for (const k of [-1,1]) {
      const wire = (v,h) => at(6960+v,-28.34+k*.9,h);
      const mid = wire((z+poles[i-1])/2,8.21);
      b.beam(wire(poles[i-1],8.68),mid,.029,.029,ink);
      b.beam(mid,wire(z,8.68),.029,.029,ink);
    }
  }
  for (const [x,z,w,d,h] of district.eastMain.slice(0,7)) {
    const u = (stop.xy[0]-x)*.589, v = (stop.xy[1]-z)*.45;
    city.lowRise(u,0,v,0,w*.438,d*.41,h > 15 ? 6 : 2,h > 15,rng(),h*.91);
  }
  for (const [x,z] of [[-40,2],[-40,-22],[-40,-45],[-40,-68],[-63,-13],[-66,-38],[-62,29]]) city.lot(x,.02,z,0,rng);
  b.box(-82,.03,-9,12,.13,21,0x5bafc6);
  b.box(-29,.03,-21,2.16,.12,169,0xb8bcac);
  for (const x of [-12,12]) b.box(x,.055,-16,1.66,.17,156,concrete);
  for (let z = -98; z < 56; z += 7.5) {
    if (Math.abs(Math.abs(z)-36) > 6) tree(b,-29.5,0,z,5+rng()*2.1,rng());
    (rng() < .62 ? fir : tree)(b,14+rng()*2,0,z,7+rng()*9,rng());
    shrub(b,10.35,.89,z,1.55,1.43,3.65,rng()>.5);
  }
  for (let z = -87; z < 52; z += 26) lamp(b,-27.45,0,z,1);
  for (let z = -94; z < 47; z += 3) {
    if (Math.abs(Math.abs(z)-36) < 5) continue;
    b.box(9.56,1.26,z,.33,2.66,3,0xafa794);
    b.box(9.56,1.27,z+1.39,.51,2.77,.18,0x8d9990);
    b.box(-10.04,.79,z,.11,1.48,2.96,0x955436);
    b.box(-10.04,.76,z+1.44,.19,1.63,.15,ink);
  }
  b.finish();
  city.finish();

  // The park covers the two bores. The splayed retaining walls remain
  // open toward the platforms; nothing crosses the rails below the lid.
  const hill = block('Isan Park'), green = new Parts(hill);
  green.box(5,7.94,73,34,.83,34,0x73984e);
  for (const k of [-1,1]) {
    const far = k < 0 ? -12 : 22;
    green.box((10.4*k+far)/2,4.09,71,Math.abs(far)-10.4,8.45,30,0x959d85);
    const a = [7.11*k,7.87,56], c = [9.56*k,.02,43], d = [far,.02,43], e = [far,8.31,56];
    faces(hill,[...a,...c,...d,...a,...d,...e],[0x61854a,0x6f9655]);
    for (let i = 0; i < 10; i++) {
      const x = k*(9.8+rng()*(Math.abs(far)-10.2));
      shrub(green,x,i*.83+.45,43+i*1.37,1.18,1.25,1.29,i%3===0);
    }
  }
  for (let j = 0; j < 33; j++) {
    const x = -11 + rng()*32, z = 57+rng()*24;
    (j%3 ? tree : fir)(green,x,8.27,z,3.3+rng()*6,rng());
  }
  green.box(5,8.38,70,35,.09,2.8,0xccbc9e,0,.19);
  green.finish();
  const backdrop = new Buildings(hill);
  backdrop.lowRise(-13,6.14,129,0,31,18,6,false,.29,15);
  backdrop.lowRise(-9,21.04,129,0,21,14,16,true,.46,30);
  backdrop.lowRise(58,6.25,128,0,17,14,4,false,.56,12);
  backdrop.finish();
  return frame;
}

function freeway(root, cross) {
  const b = new Parts(root,lit,true);
  const north = { shield:405,direction:'NORTH',lines:['Everett'] };
  const south = { shield:405,direction:'SOUTH',lines:['Renton'] };
  gantry(b,[90,-12.11,cross-73],PI,14.1,[south,{exit:'13B',lines:['NE 8th St']}]);
  gantry(b,[90,-12.11,cross-13],PI,14.1,[{exit:'13A',lines:['NE 4th St']}]);
  gantry(b,[119,-12.11,115],0,14.1,[north,{exit:'13A-B',lines:['NE 4th St','NE 8th St']}]);
  gantry(b,[119,-12.11,-43],0,14.1,[north,{exit:'14',shield:520,lines:['Redmond','Seattle']}]);
  gantry(b,[90,-12.11,36],PI,14.1,[south,{exit:'12',lines:['SE 8th St']}]);
  for (const x of [69,139,148]) for (let z = -201; z <= 190; z += 9) {
    if (Math.abs(z+19) < 16 || Math.abs(z) < 10 || Math.abs(z+96) < 19 || Math.abs(z-63) < 17 ||
      (x > 130 && z < -41 && z > -103)) continue;
    shrub(b,x,x < 140 ? -11.5 : -8.84,z,1.97,1.87,3.12);
  }
  b.finish();
}

// The vacant-looking spaces at NE 8th are mostly surface parking and
// service drives. Keep the dealer forecourts low under the rail curve.
function commercialFrontage(root, plot, x, z, cross) {
  const rng = random(1168);
  const pavement = new Parts(root,asphalt), edges = new Parts(root,masonry,true);
  const cars = new Parts(root,lit,true), frontage = plot('116th service buildings');
  const shops = new Buildings(frontage), service = new Parts(frontage,masonry,true);
  const lot = (u, v, n, rows, y = 0) => {
    const w = 2.24*n+1.25;
    pavement.box(u,y-.108,v,w,.22,rows*9.5,0x636969);
    for (let i = 0; i < rows; i++)
      parkingRow(cars,u-n*1.12,y+.012,v+9.5*(i-(rows-1)/2),n,rng);
    for (const k of [-1,1]) edges.box(u+k*w/2,y+.071,v,.22,.16,rows*9.5,concrete);
  };
  const drive = (u,v,w,d) => pavement.box(u,-.048,v,w,.125,d,roadColor);
  // Service station with a striped canopy, shop and two dispenser islands.
  const fuel = (u,v,k) => {
    drive(u,v,12.8,13.7);
    service.box(u,4.36,v,10.8,.76,6.53,white);
    service.box(u,4.48,v,10.85,.312,6.59,k > 0 ? 0x165993 : 0xdd8c32);
    for (const t of [-1,1]) {
      service.box(u+t*2.74,1.99,v,.29,4,.39,white);
      service.box(u+t*2.74,.167,v,.97,.31,4.9,concrete);
      for (const end of [-1,1]) {
        service.box(u+t*2.74,1.054,v+end*1.3,.62,1.61,.75,steel);
        service.box(u+t*2.74,1.414,v+end*1.3,.65,.47,.61,white);
        service.cyl(u+t*2.74,.66,v+end*2.32,.06,1.03,0xf0b332);
      }
    }
    shops.lowRise(u+10*k,0,v+1,0,7.5,8.26,1,true,.43,4.84);
    service.box(u-5*k,2.44,v-5.1,.32,4.91,.38,steel);
    service.box(u-5*k,4.2,v-5.1,2.52,2.36,.34,0x12588e);
    for (const h of [3.65,4.05,4.45]) service.box(u-5*k,h,v-5.1,2.09,.11,.36,white);
  };
  fuel(192.5,cross+20,1);
  fuel(x+76,cross+21,-1);
  shops.lowRise(x-29,0,cross+25,0,6.37,11.9,1,true,.34,4.5);
  shops.lowRise(x+15,0,cross+22,0,7.71,9.34,1,false,.26,4.88);
  lot(x-29,cross+37.8,3,1);
  lot(x+15,cross+37.2,6,1);
  // Ribbed service garage, bays and a fenced auto yard on the outside
  // of the bend, bounded by Eastrail and the 119th Ave access drive.
  const u = x+5.5, v = -32;
  service.box(u,2.91,v,22.39,5.91,12.28,0xbdc2bb);
  service.box(u,5.92,v,23.13,.33,12.9,0x69767e);
  service.box(u,5.24,v,22.57,.51,12.59,0x3d6a79);
  for (let i = -2; i <= 2; i++) {
    const bay = u+i*4.18;
    service.box(bay,2.13,v+6.22,3.48,4.33,.16,0x45525d);
    service.box(bay,2,v+6.33,3.13,3.97,.11,0x91a2a8);
    for (let j = 1; j < 7; j++) service.box(bay,j*.57,v+6.4,3.14,.061,.05,steel);
    service.box(bay,3.18,v+6.42,3.16,.52,.075,0x344f61);
    service.box(bay,6.28,v-2,1.76,.52,2.21,0x89979a);
  }
  drive(x+19,-25,38,34);
  drive(x+36,-42,43,6);
  drive(x+58,-8,6,101);
  drive(x+108,-42,8,184);
  drive(x+81,-20,51,5);
  drive(201,-35,34,5.1);
  drive(x+8,44,92,5.75);
  for (const k of [-1,1]) {
    edges.box(x+58+k*3.41,.07,-8,.71,.27,101,concrete);
    edges.box(x+108+k*4.57,.07,-36,.97,.27,172,concrete);
    for (let i = 0; i < 10; i++)
      pavement.box(x+108+k*.19,.032,-78+i*8,.105,.025,5.56,0xd2b962);
  }
  for (let i = 0; i < 10; i++) {
    const a = x+11+i*4.5;
    edges.cyl(a,1.02,-40,.043,2.04,steel);
    if (i < 9) {
      edges.box(a+2.25,2,-40,4.51,.068,.073,steel);
      edges.box(a+2.25,.79,-40,4.51,.085,.067,steel);
    }
  }
  for (const [dx,v,n,rows] of [[24,-17,6,1],[38,-30,11,1],[41,-51,12,1],
    [83,-34,12,2],[79,-6,13,2],[19,18,6,3],[43,36,9,1],
    [66,z+13,9,3],[92,z+20,10,3],[73,86,12,2],[-45,z-64,9,2]]) lot(x+dx,v,n,rows);
  lot(191,cross+36,5,1);
  lot(190,z,4,4);
  // The service drives on the east side lead to the Lake Bellevue
  // shops, with the access aisle between the two parking courts.
  drive(x+39,z+17,5.8,62);
  drive(x+28,z-14,28,5.3);
  drive(x+65,z+2,49,5.3);
  lot(x+25,z-25,8,1);
  lot(x+76,z-12,15,2);
  for (const v of [-31,-21,-9,9,21]) {
    tree(edges,x+35,.01,z+v,5.45+rng()*1.9,rng());
    shrub(edges,x+35,.52,z+v+2,1.11,1.2,2.72);
  }
  for (const dx of [16,49,72,98]) {
    lamp(edges,x+dx,0,-48,1);
    for (const w of [-24,8,38]) tree(edges,x+dx,0,w,4+rng()*3,rng());
  }
  // Raised concrete islands in the divided stretch of NE 8th.
  for (const [a,end] of [[190,x-23],[x+3,x+46],[x+69,x+96]]) {
    edges.box((a+end)/2,.287,cross,end-a,.2,1.46,0xb9b8aa);
    edges.box((a+end)/2,.399,cross,end-a-.81,.09,1.24,0x587545);
    for (let u = a+1.5; u < end-1; u += 2.34) {
      shrub(edges,u,.635,cross,1.31,.49,.61);
      if (u < a+2) tree(edges,u,.42,cross,3.8,rng());
    }
  }
  // The narrow three-storey 700 block between 112th and the HOV ramp.
  const lower = new Buildings(plot('112th frontage'));
  lower.lowRise(65.81,-12.25,-36.4,0,9.91,11.1,3,true,.06,9.6);
  lower.lowRise(66.32,-12.25,18,0,9.56,10.71,1,false,.13,4.9);
  lower.lowRise(66.23,-12.25,32,0,9.65,8.4,2,true,.46,6.7);
  lower.lowRise(66.87,-12.25,45,0,11.57,11.8,5,true,.7,13.9);
  lower.lowRise(63,-12.25,88,0,17,19,3,true,.23,9.8);
  lot(65.5,-46.78,4,1,-12.2);
  lot(63.7,104,6,1,-12.2);
  for (let i = 0; i < 23; i++) {
    const v = -237+i*5.1;
    (i%3 ? tree : fir)(edges,64.1+3*rng(),-12.27,v,7+rng()*7,rng());
  }
  shops.finish();
  lower.finish();
  pavement.finish();
  cars.finish();
  service.finish();
  edges.finish();
}

function wilburton(root, route, plot) {
  const at = trackCoordinates(route, root), [x,,z] = at(7615), cross = at(7560)[2];
  commercialFrontage(root,plot,x,z,cross);
  const medical = plot('Overlake'), shops = plot('Wilburton shops');
  const rng = random(8008), b = new Parts(root,masonry,true), west = new Buildings(medical), lots = new Buildings(shops);
  const foundations = new Parts(medical);
  for (const [east,south,w,d,h] of district.medical) {
    const u = 147+(east-9995)*.195, v = z+(south+2028)*.345;
    west.lowRise(u,-5,v,0,w*.23,d*.285,Math.round(h/3.7),true,rng(),h*.84+5);
    foundations.box(u,-8.57,v,w*.23,7.44,d*.285,0x96a0a0);
  }
  west.garage(151,0,z-151,0,5);
  foundations.box(151,-6.14,z-151,20,12.43,21.67,0x96a0a0);
  west.finish();
  panel(medical,print('OVERLAKE','#ffffff','#126073',512,102),150,13,z-.77,12,2.43);
  foundations.box(150,19.21,z-6,13.25,2.82,5.67,concrete);
  foundations.box(150,19.27,z-3.07,2.37,.76,.3,0x196e83);
  foundations.box(150,19.27,z-3.07,.76,2.37,.3,0x196e83);
  foundations.finish();
  for (const [east,south,w,d,h] of district.wilburton) {
    if (east < 10100) continue;
    const u = x+(east-10241)*.433-(east < 10200 && south < -2010 ? 14 : 0);
    const v = south > -1400 ? 90 : south > -1600 ? (south+1500)*.23+33 :
      south > -1917 ? Math.max(cross+23, z+(south+2028)*.421) : Math.min(cross-22,z+(south+2028)*.421);
    lots.lowRise(u,0,v,0,w*.338,d*.312,h > 10 ? 3 : 1,true,rng(),h*.72);
  }
  lots.finish();
  const parking = new Buildings(root);
  for (const [u,v] of [[192,8],[206,-16],[x+1,-2],[x+24,z],[x+25,z+24],[x-42,z+26]]) {
    parking.lot(u,0,v,0,rng);
  }
  parking.finish();
  const frontage = new Buildings(plot('116th frontage'));
  frontage.lowRise(150,-7,23,0,27,19,3,true,.62,17);
  frontage.lowRise(151,-6,-44,0,21,31,5,false,.27,16);
  frontage.lowRise(158,-5,cross+23,0,13,11,1,false,.42,7.4);
  frontage.trim.box(150,-9.44,23,27,5.73,19,0x858f8a);
  frontage.trim.box(151,-9.07,-44,21,6.56,31,0x858f8a);
  frontage.finish();
  intersection(b,176,.23,cross,10.5,'NE 8th St','116th Ave NE');
  intersection(b,177,.23,63,7.35,'NE 4th St','116th Ave NE');
  for (const v of [cross-12,cross+12]) b.box(298,.08,v,226,.2,2.02,concrete);
  for (const u of [167.78,184.22]) b.box(u,.025,z-33,2.12,.2,140,concrete);
  b.box(x+12.87,.065,z-5,3.64,.19,82,concrete);
  b.box(x+21.54,.069,z+38,16.4,.15,5.96,0x667575);
  for (let i = 0; i < 12; i++) b.box(x+18+i*.64,.16,z+38,.33,.06,3.12,white);
  b.box(x-28,-.05,z,29,.11,101,0x91968d);
  b.layer(asphalt).box(x-26,.034,z,7,.11,101,roadColor);
  for (let i = -4; i <= 4; i++) b.box(x-26,.098,z+i*10,.12,.02,3.34,white);
  for (const v of [z-34,z+34]) {
    b.box(x-24,.1,v,32,.12,2.76,0xd4c8af);
    for (let i = 0; i < 7; i++) b.box(x-26,.14,v+i*.46-1.4,6.73,.026,.23,white);
  }
  for (let i = -3; i <= 3; i++) {
    tree(b,x-21,.1,z+i*9,5+rng()*2.53,rng());
    b.box(x-21,.16,z+i*9,4.92,.46,4.52,0x739356);
  }
  // Lake Bellevue keeps its irregular outline northeast of the island.
  const shore = district.lake.map(([u,v]) => [x+(u-10241)*.433,z+(v+2028)*.421]);
  lake(root,shore,.04);
  for (const [u,v] of shore) {
    shrub(b,u,.43,v,3.15,1.66,2.04);
    tree(b,u,0,v,5+rng()*5,rng());
  }
  for (const [u,v] of [[32,-123],[22,-112],[48,-130],[61,-133],[82,-132],[97,-122],[108,-111],[122,-87],[124,-72]]) {
    shrub(b,x+u,.61,z+v,2.32,1.55,3.83);
    tree(b,x+u,.04,z+v,6.81+rng()*3.6,rng());
  }
  for (const u of [-31,-6,71]) {
    const n = u===71 ? 11 : 7;
    const lot = b.layer(asphalt), v = z-(u===71 ? 152 : 109.5);
    lot.box(x+u,.013,v,n*2.24+1,.095,12,roadColor);
    parkingRow(b,x+u-n*1.12,.071,v+(u===71 ? -2.71 : 2.71),n,rng);
    lot.box(x+u,.025,v+(u===71 ? 7 : -7),6.1,.1,6.71,roadColor);
  }
  for (let i = 0; i < 42; i++) {
    const v = -250 + i*10;
    if (Math.abs(v-cross) < 14 || Math.abs(v-63) < 12 || Math.abs(v-114) < 12 || Math.abs(v+12) < 13) continue;
    (i%2 ? tree : fir)(b,166+rng(),0,v,6+rng()*6,rng());
    if (i%3 === 1) lamp(b,184,0,v,-1);
  }
  for (let i = 0; i < 75; i++) {
    const u = x+132+rng()*74, v = -275+rng()*395;
    if ([cross,63,114].some(a => Math.abs(v-a) < 14) || (u < x+153 && v < 55)) continue;
    (i%3 ? fir : tree)(b,u,0,v,8+rng()*13,rng());
  }
  for (const k of [-1,1]) {
    for (let i = 0; i < 9; i++) {
      const u = x+k*(k>0 ? 14.42 : 9.94), v = z-38+i*9;
      if (Math.abs(v-z-26) < 5) continue;
      tree(b,u,.02,v,4+rng()*3.5,rng());
      b.box(u,.18,v,2.64,.42,5.27,0x74914c);
    }
  }
  for (let u = 202; u < x+135; u += 23) {
    if (Math.abs(u-x) < 27) continue;
    lamp(b,u,0,cross+12,-1);
  }
  for (let i = 0; i < 140; i++) {
    const x = 400 + rng()*65, z = -74 + rng()*216;
    if (Math.abs(z-63) < 14 || Math.abs(z-114) < 13) continue;
    fir(b,x,0,z,12+rng()*17,rng());
  }
  for (let i = 0; i < 24; i++) {
    const u = 431+rng()*21, v = cross-54+i*4.3;
    fir(b,u,0,v,12+rng()*15,rng());
  }
  for (let i = 0; i < 14; i++) {
    const u = 194+i*9;
    if (u > 218 && u < 255) continue;
    tree(b,u,0,cross+16,5+rng()*3.28,rng());
    tree(b,u,0,34,6+rng()*3.34,rng());
  }
  b.finish();
}

export function buildBellevue(parent, route, ground) {
  const root = bellevueFrame(parent, route);
  const { paths, cutaways, vehicles, sixth } = bellevueStructures(root,route,ground);
  const plot = name => {
    const part = group(root);
    part.name = name;
    cutaways.push(part);
    return part;
  };
  const towers = group(root);
  towers.name = 'Bellevue skyline';
  skyline(towers);
  civicCenter(plot('Bellevue City Hall'),plot('Meydenbauer Center'),plot('Transit Center'));
  stationBlocks(plot('Plaza terraces'),sixth);
  // Preserve East Main's own station frame inside the Downtown batch.
  root.attach(eastMain(parent,route,cutaways));
  freeway(root,trackCoordinates(route,root)(7560)[2]);
  wilburton(root,route,plot);
  root.updateMatrixWorld(true);
  return { root, paths, cutaways, vehicles, skyline: towers };
}
