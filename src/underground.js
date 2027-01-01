import { CylinderGeometry, TorusGeometry } from 'three';
import { PI, Parts, faces, group, keep, lit, panel, stairs, unlit } from './gfx.js';
import { bridgeCover, stationCover, stationFrame } from './district-roads.js';
import { glazing, masonry, paintedSteel, stationGlass, stationTile } from './surfaces.js';
import { bench, columnHardware, downspout, stripLight } from './station-details.js';
import { PIONEER_SIGN_RAIL, chinatownPlaque, pioneerInformation, westlakePlaque } from './signs.js';
import { STREET_Y } from './roads.js';
import { CHINATOWN_LID, terrainAt } from './routes.js';
import { shrub } from './vegetation.js';
import { Buildings } from './scenery.js';

const ivory = 0xeee8d9, steel = 0x374651, silver = 0xbfc8cb, lamp = 0xfff7dd;
const jade = 0x20645f, bronze = 0x674333;
const floor = .523, walk = 6.8;
const sidePlatforms = [-6.935,6.935];
const disc = keep(new CylinderGeometry(1,1,1,64));

// Rail-relative clear height, wall finish and trim. The original bus tunnel
// stations have side platforms; the newer mined stations have an island.
const halls = {
  Roosevelt: [10.4,0x998e7e,0xb6cd58],
  'U District': [9.8,0x38383d,0x75bcba],
  'University of Washington': [11.4,0x707981,0xb1cf43],
  'Capitol Hill': [12.4,0x80796f,0xc34679],
  Westlake: [9.2,0xe6d7bd,bronze],
  Symphony: [9.4,0x433d3b,0x897b67],
  'Pioneer Square': [11.7,0xe8decd,0xb47e67],
  'International District/Chinatown': [7.4,0xbcb6a7,jade],
  'Beacon Hill': [7.8,0x202f4c,0xc88c4c]
};

function lantern(b,x,y,z) {
  b.cyl(x,y,z,.235,.55,steel);
  b.layer(unlit).cyl(x,y,z,.241,.38,lamp);
  for (const k of [-1,1]) {
    b.cyl(x,y+k*.21,z,.27,.044,steel);
    b.box(x+k*.235,y,z,.032,.42,.041,steel);
    b.box(x,y,z+k*.235,.041,.42,.032,steel);
  }
  b.cyl(x,y,z,.253,.026,steel);
}

function wallBays(b,k,stop,height,accent,name) {
  const lights = b.layer(unlit), tiles = b.layer(stationTile);
  const slab = (x,y,z,w,h,d,tint) => b.box(k*x,y,z,w,h,d,tint);
  if (stop.code===53) return chinatownWall(b,k);
  for (let i=-5; i<5; i++) {
    const z = 8*i+4;
    slab(9.16,height/2,z-4,.38,height,.34,0x847e75);
    if (stop.code === 46) {
      slab(8.96,height/2,z-4,.84,height,1.17,0xbbae98);
      for (const u of [-.62,.62]) slab(8.59,height/2,z-4+u,.069,height,.064,steel);
      for (let j=1; j<=5; j++) slab(8.53,1.72*j,z-4,.021,.036,1.18,0x7c7567);
      slab(9.12,2.31,z,.18,4.17,6.74,0x685f55);
      for (let j=0; j<7; j++) {
        const t = z+j-3, h = 2.97+.49*Math.sin(t*.28);
        b.box(k*8.83,h,t,.31,.68+.25*Math.sin(t),1.16,
          [0xd678a1,0xb889dd,0xe7674b,0xbaca5d,0x78bcb5][(i+5+Math.floor(j/3))%5],.32*Math.sin(t));
      }
    } else if (stop.code === 47) {
      // Staggered, lit apartment windows with projecting grilles and ladders.
      for (let j=0; j<4; j++) for (let row=0; row<4; row++)
        slab(9.31,1.2+row*1.64,z-3+j*2,.12,1.61,1.97,[0x47444a,0x393b41,0x565158][(i+j*row+6)%3]);
      const h = i%2 ? 3.95 : 4.82;
      slab(9.12,h,z,.38,2.26,2.85,steel);
      lights.box(k*8.91,h,z,.062,1.93,2.54,[0x96c4cd,0xe9b27d,0x716b9b,0x91afbd][(i+5)%4]);
      for (const v of [-1.23,0,1.23]) slab(8.85,h,z+v,.104,2,.082,silver);
      slab(8.83,h+.18,z,.09,.079,2.55,silver);
      slab(8.62,h-1.13,z,.9,.102,3.6,steel);
      for (let j=-5; j<=5; j++) slab(8.22,h-.82,z+j*.34,.042,.64,.045,silver);
      slab(8.22,h-.5,z,.082,.073,3.49,silver);
      if (i%2) {
        for (const v of [2.23,2.77]) slab(8.97,5.86,z+v,.077,5.8,.066,silver);
        for (let j=0; j<14; j++) slab(8.97,3.14+j*.4,z+2.5,.076,.045,.56,silver);
      }
    } else if (stop.code === 48) {
      tiles.box(k*9.19,2.24,z,.13,4.21,7.96,0x7e888d);
      slab(9.01,4.39,z,.58,.34,8,accent);
      lights.box(k*8.88,4.19,z,.16,.079,8,lamp);
      // Strata of light climbing the inclined blue cladding above the escalators.
      b.box(k*8.86,7.99,z,.24,7.15,7.98,0x123957,0,0,k*.11);
      for (let j=0; j<10; j++) for (let row=0; row<5; row++) {
        const v = z-3.6+j*.8, h = 5.06+row*1.23+.34*Math.sin(v*.41+row);
        lights.box(k*(8.69-(h-7.99)*.11),h,v,.047,.07,j%3 ? .56 : .22,
          row%2 ? 0x489ac4 : 0x287cb1,-.18*Math.cos(v*.41+row));
      }
    } else if (stop.code === 49) {
      for (let j=0; j<6; j++) tiles.box(k*9.22,.69+j*1.23,z,.17,1.19,7.94,j%2 ? 0x978e85 : 0x887f75);
      slab(9.06,4.57,z,.36,.38,8,steel);
      lights.box(k*8.89,4.39,z,.13,.084,8,ivory);
      b.beam([k*9,6.49,z-4],[k*7.12,height,z-4],.61,.66,0xb9afa3);
    } else if (stop.code === 50) {
      for (let j=0; j<6; j++) tiles.box(k*9.23,1.42+j*1.36,z,.19,1.34,7.96,0xe5d7bf);
      slab(9.07,2.58,z-4,.51,5.16,.62,bronze);
      slab(8.91,4.98,z,.92,.31,8,bronze);
      for (let j=0; j<10; j++) slab(8.43,4.98,z-3.6+j*.8,.064,.23,.73,0x342e29);
      for (const y of [5.34,7.29]) slab(8.95,y,z,.38,.058,8,0xac936a);
      for (const v of [-2,2]) {
        slab(7.86,4.85,z+v,2.49,.147,.16,steel);
        slab(6.68,4.71,z+v,.07,.31,.07,steel);
        lantern(b,k*6.68,4.52,z+v);
      }
      if (Math.abs(z)===12) for (let j=0; j<9; j++)
        b.box(k*9.06,2.23,z+(j-4)*.63,.11,1.26+.76*Math.cos(j*1.7),.64,
          [0xbd8837,0x3f7c82,0xa54c39,0x42677f][j%4],.21*Math.sin(j));
    } else if (stop.code === 51) {
      tiles.box(k*9.14,2.11,z,.27,3.22,7.96,0xb4afa3);
      for (let j=0; j<8; j++) slab(9.11,6.46,z-3.5+j,.31,5.4,.93,j%2 ? 0x534d46 : 0x3b3938);
      slab(8.64,3.74,z,1.54,.24,8,steel);
      lights.box(k*7.89,3.74,z,.1,.118,8,0xfff2dc);
      if (i%3===0) {
        slab(8.87,6.52,z,.085,4.37,2.32,0x962a30);
        for (let j=-3; j<=3; j++) slab(8.8,6.52,z+j*.25,.06,1.81+.92*Math.sin(j),.105,ivory);
      }
    }
    // Roosevelt's relief dips across the two northern sign bays.
    const behindArt = stop.code===46 && z<0;
    if (!behindArt && (Math.abs(z)===4 || Math.abs(z)===28)) {
      const v = stop.code===50 && Math.abs(z)===4 ? Math.sign(z)*6 : z;
      slab(8.79,2.28,v,.18,.69,3.38,steel);
      if (stop.side>0) for (const u of [-1.46,1.46]) slab(8.79,1.24,v+u,.12,1.44,.12,steel);
      panel(b.parent,name,k*8.69,2.28,v,3.3,.64,-k*PI/2).name = 'Station wall name';
    }
  }
}

function pioneerWall(b,k,name,info) {
  const light = b.layer(unlit), metal = b.layer(paintedSteel), tiles = b.layer(stationTile);
  for (let z=-40; z<=40; z+=8) b.box(k*9.05,2.25,z,.65,3.66,1.12,0xfffaef);
  for (let z=-36; z<=36; z+=8) {
    for (let i=0; i<7; i++)
      tiles.box(k*9.15,.71+i*.36,z,.42,.36,6.92,i%2 ? 0xbb8766 : 0xf3e8dc);
    b.box(k*8.98,3.59,z,.46,.88,8,0xfff8eb);
    metal.box(k*8.89,3.105,z,.44,.16,6.9,0x1c3853);
    light.box(k*8.79,3.01,z,.21,.042,6.67,lamp);
    metal.box(k*8.91,4.07,z,.46,.105,8,silver);
    const center = z===-k*4;
    if (!center && Math.abs(z)!==20) continue;
    metal.box(k*8.72,3.59,z+k*.31,.086,.49,3.82,bronze);
    metal.add(disc,k*8.72,3.59,z-k*1.925,.268,.086,.268,bronze,0,0,PI/2);
    panel(b.parent,name,k*8.67,3.59,z,4.4,.55,-k*PI/2).name = 'Station wall name';
    if (!center) continue;
    metal.box(k*8.89,2.04,z,.15,1.7,4.9,bronze);
    panel(b.parent,info.notices,k*8.81,2.04,z,4.8,1.6,-k*PI/2).name = 'Pioneer Square information';
    const flag = z+Math.sign(z)*2.93;
    metal.box(k*8.65,3.59,flag,.32,.16,.042,steel);
    light.add(disc,k*8.4,3.59,flag,.232,.068,.232,0x045779,PI/2);
    for (const side of [-1,1])
      panel(b.parent,info.marker,k*8.4,3.59,flag+side*.039,.63,.63,side>0 ? 0 : PI);
  }
  // These grilles stay with the far wall when Orbit removes the vault.
  b.box(k*9.2,4.81,0,.36,1.52,70,0x262629);
  for (let z=-35; z<=35; z+=2) b.box(k*8.91,4.81,z,.29,1.51,.21,ivory);
  for (let z=-34; z<=34; z+=2) {
    if (z%4) {
      metal.add(disc,k*8.99,4.81,z,.7,.108,.7,0xc3a465,0,0,PI/2);
      metal.add(disc,k*8.93,4.81,z,.65,.044,.65,0x242328,0,0,PI/2);
      metal.box(k*8.88,4.81,z,.09,1.3,.052,0xb2955a);
    }
    for (let j=-2; j<=2; j++)
      metal.box(k*8.88,4.81+j*.24,z,.09,.05,z%4 ? 1.3-.105*j*j : 1.74,z%4 ? 0xb2955a : ivory);
  }
}

// The nine east-wall bays progress from open sheets at the ends to a
// pair of folded figures in the middle. Batch the facets into one mesh.
function paperChase(parent) {
  const vertices = [], colors = [];
  const fold = (a,b,c,color) => {
    vertices.push(...a,...b,...c);
    colors.push(color);
  };
  for (const end of [-1,1]) for (let i=0; i<=4; i++) {
    const ink = end<0 ? 0xc2263f : 0x223551, shade = end<0 ? 0x792336 : 0x444358;
    const size = i ? 1 : .68, z = i ? i*8 : 1.46;
    const p = (u,h,d=.03) => [9-d,3.26+h*size,end*(z+u*size)];
    const ridge = p(-.14,-.18,.46);
    if (i>=3) {
      const top = p(2,2), right = p(1.54,.5,.2), base = p(2,-2), left = p(-2,-2);
      const corner = i===4 ? p(-2,2) : p(.25,.72,.24);
      fold(top,corner,right,ivory);
      fold(right,corner,ridge,0xd6cbb1);
      fold(corner,left,ridge,0xfff8e1);
      fold(left,base,ridge,0xc5bbac);
      fold(base,right,ridge,ivory);
      fold(top,right,base,0xe2dcc8);
      fold(top,p(1.79,.86,.23),p(1.05,1.86,.17),ink);
      fold(left,p(-.38,-1.73,.19),p(-1.48,-1.03,.2),ink);
    } else {
      const tip = p(1.95,i===2 ? 2 : .58), crown = p(.66,1.32,.26);
      const wing = p(-1.56,i===2 ? .55 : 1.97), tail = p(-1.95,-1.22,.09);
      const foot = p(i===2 ? 1.68 : .62,-1.93), chest = p(.96,.19,.53);
      fold(wing,p(-.76,-.72,.18),ridge,0xe6dbbe);
      fold(wing,ridge,p(-.32,.42,.31),ink);
      fold(tail,p(-.65,.04,.37),ridge,shade);
      fold(tail,ridge,p(-1.55,-1.59,.12),ivory);
      fold(foot,tail,ridge,0xc5bca8);
      fold(foot,ridge,chest,0xfff7dc);
      fold(chest,ridge,crown,shade);
      fold(crown,ridge,p(-.54,.91,.16),ivory);
      fold(tip,crown,chest,ink);
      fold(tip,chest,p(1.61,-.2,.17),ivory);
    }
  }
  faces(parent,vertices,colors).castShadow = true;
}

function chinatownWall(b,k) {
  if (k>0) paperChase(b.parent);
  for (let i=-4; i<=4; i++) {
    const z = i*8;
    if (k<0) {
      // The west wall faces the railway yard through glazed blocks and green gates.
      const gate = Math.abs(i)>=3;
      b.layer(glazing).box(-9.17,3.41,z,.22,5.84,7.35,gate ? 0x517676 : 0x90b6bf);
      for (let j=-6; j<=6; j++) b.box(-9.02,3.41,z+j*.55,.11,5.85,gate ? .068 : .033,gate ? jade : silver);
      for (let j=0; j<=10; j++) b.box(-9.02,.68+.54*j,z,.113,.039,7.35,gate ? jade : silver);
      for (const y of [.68,3.78,6.26]) b.box(-8.94,y,z,.24,.16,7.32,jade);
    } else {
      b.layer(stationTile).box(9.08,3.02,z,.16,5,7.18,0xfff9ec);
      for (const v of [-3.51,3.51]) b.box(8.97,3.28,z+v,.06,4.48,.083,jade);
      for (const h of [1.08,5.47]) b.box(8.97,h,z,.06,.09,7.08,jade);
    }
    b.box(k*8.98,6.06,z,.56,1.12,7.14,0xa6a49a);
    b.layer(unlit).box(k*8.72,5.48,z,.18,.061,5.67,lamp);
  }
}

// The Jackson and Weller street pavilions flank two open wells. The
// plaza roofs the trains between them; the boarding edges stay covered
// alongside the wells. Orbit cuts only the portion in the sight line.
function chinatownPlaza(frame,b,height,pavilionName) {
  const jadeBlue = 0x1b5054, red = 0xb74636, stone = 0xb1b0a6;
  const grade = STREET_Y-frame.position.y, beamBottom = height-1.03;
  const plaque = chinatownPlaque(frame.name);
  const pier = (part,k,z) => {
    part.box(k*9.14,3.64,z,.8,6.44,.92,stone);
    for (let j=1; j<=6; j++) part.box(k*8.74,j*.91,z,.023,.032,.92,0x5f615d);
    part.box(k*8.57,5.29,z,.43,.28,.64,0x323536,0,0,k*.32);
  };
  // One sign per platform, hung across the seam between the two half-lids.
  for (const x of sidePlatforms) {
    const metal = new Parts(stationCover(frame),paintedSteel,true);
    const k = Math.sign(x), y = 3.32, top = y+.4, mount = height-.76;
    metal.box(x,mount-.04,0,.16,.08,1.51,jadeBlue);
    metal.box(x,y,0,.15,.8,4.94,jadeBlue);
    for (const side of [-1,1]) {
      metal.cyl(x,(mount+top)/2,side*.58,.022,mount-top,jade);
      metal.box(x,y+side*.365,0,.204,.07,4.94,jade);
      metal.box(x,y,side*2.435,.204,.66,.07,jade);
    }
    panel(metal.parent,plaque,x-k*.081,y,0,4.8,.66,-k*PI/2).name = 'Chinatown nameboard';
    metal.finish();
  }
  // Brick storefronts across 5th Avenue S, and the narrower Union
  // Station frontage between the platform and the King Street tracks.
  for (const [x,z,w,d,floors,office] of [[-17,-21,9,34,3,false],[-17,16,9,31,10,true],
    [37,15,24,41,6,false],[38,-32,27,23,3,false]]) {
    const lot = new Buildings(stationCover(frame));
    lot.lowRise(x,grade,z,0,w,d,floors,office,office ? .42 : .13);
    lot.finish();
    b.box(x,grade-.22,z,w+3.46,.55,d+4.68,stone);
  }
  b.box(-11.76,grade-.18,0,1.58,.45,85,stone);
  b.box(12.19,grade-.18,0,2.27,.45,85,stone);
  for (const z of [-38,-24,0,24,33]) {
    b.cyl(22.18,grade+2.57,z,.099,5.17,jadeBlue);
    lantern(b,22.18,grade+5.33,z);
    b.box(22.18,grade+.16,z+2,1.41,.37,2.68,stone);
    shrub(b,22.18,grade+.68,z+2,1.32,.93,2.29);
  }
  for (const end of [-1,1]) {
    const lid = new Parts(bridgeCover(frame),masonry,true), edge = end*CHINATOWN_LID;
    lid.box(0,height-.38,edge/2,19.72,.76,CHINATOWN_LID,stone);
    for (let j=0; j<5; j++) {
      const z = end*(j*3+1.52);
      lid.box(0,height+.035,z,19.68,.069,2.96,j%2 ? 0xb08676 : 0xbd9280);
      lid.box(0,beamBottom+.14,z,18.45,.28,.45,0x848987);
      for (const k of [-1,1]) {
        lid.cyl(k*6.52,beamBottom-.21,z,.164,.43,jadeBlue);
        lid.layer(unlit).cyl(k*6.52,beamBottom-.43,z,.148,.024,lamp);
      }
    }
    for (let i=-6; i<=6; i++) lid.box(i*1.44,height+.079,edge/2,.078,.029,CHINATOWN_LID,0xd6c3ab);
    lid.box(0,6.75,edge,19.68,.98,.69,stone);
    lid.box(0,7.71,edge-.31*end,10.71,.61,.63,0x9c9b91);
    for (const y of [8.07,8.59]) lid.box(0,y,edge-.35*end,10.69,.093,.112,jadeBlue);
    for (let i=-8; i<=8; i++) lid.box(i*.65,8.26,edge-.35*end,.054,.72,.061,jadeBlue);
    for (let i=-3; i<=3; i++) shrub(lid,i*1.39,7.97,edge-1.11*end,1.49,.79,1.25);
    for (const k of [-1,1]) {
      for (const v of [4,12]) pier(lid,k,end*v);
      lid.box(9.73*k,7.94,edge*.69,.32,1.14,9.31,stone);
      lid.box(9.73*k,8.61,edge*.69,.26,.13,9.31,jade);
      lid.box(k*10.69,(height+grade)/2,end*2.77,1.92,height-grade,5.54,stone);
      stairs(lid,k*10.69,end*5.54,height-grade,1.74,end,grade);
      lid.box(k*10.69,grade+.015,end*13.35,2.51,.13,3.12,stone);
      lid.box(k*11.61,height+.57,end*2.77,.083,1.14,5.54,jadeBlue);
      const lampX = k*5.54;
      lid.cyl(lampX,9.22,edge*.6,.084,3.61,jadeBlue);
      lid.cyl(lampX,10.98,edge*.6,.41,.13,jadeBlue);
      lid.layer(unlit).cyl(lampX,11.27,edge*.6,.34,.47,lamp);
      lid.cyl(lampX,11.56,edge*.6,.47,.12,jadeBlue);
    }
    lid.finish();

    for (const k of [-1,1]) {
      const shelter = bridgeCover(frame), canopy = new Parts(shelter,paintedSteel,true);
      const x = k*7.39, z = end*27.54;
      // Leave the stair flight open all the way up to its landing.
      canopy.box(x,height-.37,end*18,4.92,.74,6.05,stone);
      canopy.box(k*5.41,height-.37,end*28,.92,.74,14,stone);
      canopy.box(k*8.99,height-.37,end*28,1.72,.74,14,stone);
      for (const v of [20,28,36]) pier(canopy,k,end*v);
      canopy.box(x,height+3.77,z,5.61,.27,25.34,0x334758);
      canopy.box(x,height+3.93,z,4.54,.093,24.61,0xb9c2bb);
      for (const side of [-1,1]) {
        const u = x+side*2.27;
        canopy.layer(stationGlass).box(u,height+1.86,z,.089,3.6,24.9,0x689da5);
        for (let j=0; j<=18; j++)
          canopy.box(u,height+1.86,end*(15.09+j*1.38),.14,3.77,j%3 ? .065 : .18,jadeBlue);
        for (const h of [.13,1.17,2.63,3.52])
          canopy.box(u,height+h,z,.17,.13,25.11,h===2.63 ? red : jadeBlue);
      }
      for (let j=0; j<6; j++) {
        const v = end*(16.2+4.28*j);
        canopy.box(x,height+3.49,v,4.71,.26,.22,jadeBlue);
        columnHardware(canopy,x+2.27*k,height,v,height+3.36);
      }
      downspout(canopy,x+2.47*k,height,31*end,height+3.72);
      stripLight(canopy,x-1.87*k,height+3.26,z,24.6);
      canopy.box(x,9.71,15.12*end,4.48,.98,.13,jadeBlue);
      panel(shelter,pavilionName,x,9.71,15*end,4.39,.88,end>0 ? PI : 0);
      canopy.finish();
    }
    const cross = new Parts(bridgeCover(frame),masonry,true);
    for (const v of [20,27,34]) {
      cross.box(0,6.77,end*v,10.42,.83,.66,stone);
      for (const k of [-1,1]) cross.box(k*4.97,7.18,end*v,.42,1.33,.85,jadeBlue);
    }
    cross.finish();

    const x = 7.14*end;
    b.box(x,.531,0,3.13,.014,79.91,0xad6a54);
    for (const y of [-1.39,1.39]) b.box(x+y,.542,0,.099,.012,79.91,ivory);
    for (let j=-10; j<=10; j++) b.box(x,.542,j*3.91,2.85,.012,.093,ivory);
  }
  for (const v of [-30,-10,10,30]) {
    b.box(0,1.04,v,.075,.083,19.7,steel);
    for (let j=-4; j<=4; j++) b.cyl(0,.498,v+j*2.17,.054,1.12,j===0 ? 0xecc240 : silver);
  }
}

function vault(b,x,radius,spring,rise,length,bays,slatted=false) {
  const at = i => [x+radius*Math.sin(i*PI/16),spring+rise*Math.cos(i*PI/16)];
  for (let i=-8; i<8; i++) {
    const [u,y] = at(i), [v,h] = at(i+1), angle = Math.atan2(h-y,v-u);
    const width = Math.hypot(v-u,h-y)+.056;
    b.box((u+v)/2,(y+h)/2,0,width,.22,length,0x343d4a,0,0,angle);
    b.box(u,y-.13,0,.1,.18,length,0x97948e);
    const dx = slatted ? Math.sin(angle) : 0, dy = slatted ? -Math.cos(angle) : -1;
    if (slatted) for (let j=1; j<6; j++)
      b.box(u+(v-u)*j/6+dx*.17,y+(h-y)*j/6+dy*.17,0,.052,.17,length,0xbcb5a9,0,0,angle);
    for (let j=0; j<=bays; j++) {
      const end = slatted && (j===0 || j===bays);
      b.box((u+v)/2+dx*.25,(y+h)/2+dy*.25,length*(j/bays-.5),width,end ? .64 : .32,end ? .64 : .27,ivory,0,0,angle);
    }
  }
}

function pioneerSoffit(b,end,y) {
  const lights = b.layer(unlit);
  for (const v of [36.25,38.5,40.75]) {
    const z = end*v;
    b.box(0,y-.024,z,11.52,.06,1.97,0xafa99c);
    b.cyl(0,y-.073,z,.71,.048,steel);
    lights.cyl(0,y-.104,z,.54,.033,lamp);
    for (const k of [-1,1]) {
      b.box(k*3.37,y-.086,z,4.32,.077,1.74,0x847d72);
      for (const d of [-.44,.44]) lights.box(k*3.37,y-.137,z+d,4.12,.037,.18,0xfff4d9);
    }
  }
}

function pioneerVault(b) {
  const lights = b.layer(unlit);
  vault(b,0,9.36,4.08,7.31,70,35,true);
  // Grilles along the crown alternate with the lighter panels on either side.
  b.box(0,11.07,0,1.65,.29,70,ivory);
  for (let z=-34; z<=34; z+=2) {
    b.cyl(0,10.89,z,.69,.083,0x25282a);
    for (let i=-3; i<=3; i++) {
      const width = 2*Math.sqrt(.69**2-(i*.18)**2);
      b.box(i*.18,10.83,z,.038,.056,width,0xaba693);
    }
    if (z%4) for (const k of [-1,1]) b.cyl(k*1.63,11.03,z,.59,.16,ivory,0,0,-k*.14);
  }
  for (const end of [-1,1]) {
    b.box(0,11.31,end*38.5,19,.76,7,ivory);
    pioneerSoffit(b,end,10.93);
  }
  // The globes hang above the upper row of direction signs, not across it.
  const rail = PIONEER_SIGN_RAIL;
  for (const x of sidePlatforms) {
    b.box(x,rail,0,.09,.12,48,steel);
    for (const u of [-1.04,1.04]) b.box(x+u,rail,0,.12,.15,48,steel);
    for (let z=-20; z<=20; z+=8) b.box(Math.sign(x)*7.49,rail+.06,z,3.33,.14,.12,steel);
    for (let z=-22; z<=22; z+=4) {
      b.cyl(x,rail-.18,z,.045,.31,steel);
      b.cyl(x,rail-.36,z,.134,.12,bronze);
      lights.ball(x,rail-.55,z,.23,.22,.23,0xfff8e6);
      b.cyl(x,rail-.62,z,.238,.031,ivory);
    }
  }
}

function ceiling(b,stop,height) {
  const lights = b.layer(unlit);
  if (stop.code === 52) {
    pioneerVault(b);
  } else if (stop.code === 56) {
    for (const k of [-1,1]) {
      vault(b,k*3.52,3.56,3.31,4.12,84,14);
      stripLight(b,k*1.85,6.39,0,83);
      for (let j=-3; j<=3; j++) {
        const z = j*10+2*k, y = 4.72+.45*Math.cos(j);
        b.cyl(k*.91,(y+6.2)/2,z,.023,6.2-y,silver);
        const tint = [0x8ebae7,0xcc91ef,0xbec74e,0xeb7651][(j+4)%4];
        lights.ball(k*.91,y,z,.41,.55,.74,tint);
        for (let i=-2; i<=2; i++) b.cyl(k*.91,y,z+i*.21,.46-.035*i*i,.057,steel,PI/2);
      }
    }
  } else if (stop.code === 51) {
    for (let i=-16; i<=16; i++) b.box(0,height-.24,i*2.53,19.23,.48,.27,ivory);
    for (let j=-4; j<=4; j++) {
      b.box(j*2.12,height-.24,0,.22,.48,84,ivory);
      if (j%2) for (let i=-7; i<7; i++) lights.cyl(j*2.12+.95,height-.05,i*5.06+1.26,.21,.11,lamp);
    }
    for (const k of [-1,1]) stripLight(b,5.82*k,height-.61,0,79);
  } else {
    for (let i=-5; i<=5; i++) {
      const z = 8*i;
      if (stop.code===49) {
        b.cyl(0,7.13,z,.51,18.77,0xb9ada0,0,0,PI/2);
        for (const k of [-1,1]) {
          b.beam([k*9,10,z],[0,10,z],.32,.29,silver);
          for (let j=0; j<6; j++) b.beam([k*j*1.5,10,z],[k*(j+1)*1.5,11.24,z],.12,.12,silver);
        }
      } else if (stop.code!==46) b.box(0,height-.34,z,19,.68,.53,stop.code===50 ? bronze : 0x979998);
    }
    if (stop.code===47 || stop.code===50) {
      const pitch = stop.code===47 ? .6 : 1.5;
      for (let z=-41; z<=41; z+=pitch) b.box(0,height-.13,z,18.96,.26,pitch-.083,ivory);
    }
    if (stop.code===49) for (let j=-3; j<=3; j++) {
      const x = 3.31*Math.sin(j*1.83), y = 8.76+.36*Math.cos(j), z = j*8+4;
      for (const k of [-1,1]) {
        b.box(x+1.07*k,y,z,2.62,.135,4.49,k<0 ? 0x9f225b : 0xe75494,.17,j*.35,k*.57);
        b.rod([x,y-.57,z],[x+1.69*k,y+.94,z-1.6],.126,0xf1b532);
      }
      b.cyl(x,(height+y)/2,z,.042,height-y,steel);
    }
    for (const k of [-1,1]) {
      const x = k*(stop.code===50 ? 7.76 : 2.14);
      b.box(x,6.48,0,.46,.3,83,steel);
      for (let i=-5; i<=5; i++) b.cyl(x,(height+6.48)/2,i*8,.044,height-6.48,silver);
      if (stop.code!==50) lights.box(x,6.31,0,.22,.071,82,ivory);
    }
  }
  b.box(0,height+.26,0,19.86,.56,84.5,stop.code===51 ? 0xaaa28e : stop.code===50 ? 0x96715a : 0x252f38);
}

const clockRim = keep(new TorusGeometry(1,.065,8,64));

function pioneerBalcony(b,end) {
  const front = end*35;
  b.box(0,walk-.19,front,12.07,.87,.44,ivory);
  b.box(0,walk-.55,end*34.76,12.05,.04,.05,0xa69989);
  for (let j=-3; j<=3; j++) b.box(j*1.53,walk-.18,end*34.775,.016,.82,.015,0x958c81);
  b.box(0,walk+.3,front,12.07,.12,.23,bronze);
  b.box(0,walk+1.04,front,12.07,.11,.18,0xab8752);
  for (let j=-30; j<=30; j++) b.box(j*.2,walk+.68,front,.048,.73,.083,0x443a31);
  pioneerSoffit(b,end,walk-.58);

  const clock = group(b.parent);
  clock.name = 'Pioneer Square clock';
  clock.position.set(0,walk,front);
  clock.rotation.y = end>0 ? PI : 0;
  const casing = new Parts(clock,lit);
  casing.add(disc,0,0,.14,1.12,.33,1.12,0x44362f,PI/2);
  casing.add(disc,0,0,.304,1.02,.032,1.02,0x212329,PI/2);
  casing.add(clockRim,0,0,.34,1.06,1.06,1,0x705444);
  casing.add(clockRim,0,0,.337,.977,.977,.45,0x352e2a);
  casing.finish();
}

// Westlake's terracotta dial sits in the stepped trim above the portal
// at mezzanine level. Keep it at the same end on the return trip.
function westlakeClock(parent) {
  const clock = group(parent);
  clock.name = 'Westlake clock';
  clock.position.set(0,7.61,34.74);
  clock.rotation.y = PI;
  const b = new Parts(clock,lit);
  b.box(0,.06,-.17,12.14,2.79,.34,0xdcc8a9);
  const rim = 0x292421, red = 0x964b38;
  for (const k of [-1,1]) {
    b.box(k*2.31,0,.059,2.21,.13,.13,rim);
    b.box(k*3.41,-.21,.059,.13,.54,.13,rim);
    b.box(k*4.73,-.46,.059,2.65,.13,.13,rim);
  }
  for (const [radius,z,tint] of [[1.43,.08,rim],[1.34,.14,bronze],[1.29,.19,rim],[1.23,.23,0xffefd4],
      [.994,.26,red],[.946,.27,ivory],[.89,.28,red],[.875,.29,0xffefd4],[.43,.31,0xc6b6a2],[.422,.32,ivory]])
    b.add(disc,0,0,z,radius,.04,radius,tint,PI/2);
  const roman = ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  for (let j=0; j<60; j++) {
    const a = j*PI/30, s = Math.sin(a), c = Math.cos(a);
    b.box(s*.929,c*.929,.32,.026,j%5 ? .078 : .141,.026,red,0,0,-a);
    if (j%5) continue;
    b.box(s*.65,c*.65,.326,.007,.431,.01,0xb9a99a,0,0,-a);
    const text = roman[j/5];
    for (const [i,ch] of [...text].entries()) {
      const u = (i-(text.length-1)/2)*.125;
      const stroke = (x,y) => [s*(1.113+y)+c*(u+x),c*(1.113+y)-s*(u+x),.314];
      if (ch==='I') b.beam(stroke(0,-.084),stroke(0,.084),.025,.024,red);
      else for (const k of [-1,1]) b.beam(stroke(k*.049,.084),stroke(ch==='X' ? -k*.049 : 0,-.084),.024,.025,red);
    }
  }
  b.add(disc,0,0,.435,.08,.051,.08,rim,PI/2);
  b.finish();
  const hand = (length,width,z) => {
    const pivot = group(clock), arm = new Parts(pivot,lit);
    arm.box(0,length*.39,z,width,length*1.22,.039,0x181b1c);
    arm.finish();
    return pivot;
  };
  const hour = hand(.61,.067,.369), minute = hand(.91,.041,.407);
  return time => {
    const minutes = 10+time/60;
    hour.rotation.z = -minutes*PI/360;
    minute.rotation.z = -minutes*PI/30;
  };
}

function access(frame,stop,end,accent) {
  const b = new Parts(stationCover(frame),paintedSteel,true);
  const h = stop.code===53 ? 7.4 : walk;
  const tint = stop.code===50 || stop.code===53 ? jade : stop.code===52 ? bronze : steel;
  b.box(0,h-.29,end*38.6,19.18,.58,7.19,0xbfbcb3);
  const openings = stop.side>0 ? [-7.01,7.01] : [0];
  for (const x of openings) {
    stairs(b,x,end*35,h-floor,1.88,-end,floor);
    const toe = 35-(h-floor)*1.63;
    b.beam([x,h-.27,35*end],[x,floor-.27,toe*end],1.92,.36,steel);
    for (const k of [-1,1]) {
      const u = x+k*.94;
      b.beam([u,h+.43,35*end],[u,floor+.43,toe*end],.19,.78,stop.code===52 ? ivory : silver);
      b.beam([u,h+.96,35*end],[u,floor+.96,toe*end],.17,.12,tint);
    }
    const door = 37.22*end;
    b.layer(glazing).box(x,(h+2.77)/2,38.72*end,2.25,h+2.77,2.94,0x516a77);
    for (const u of [-1.15,0,1.15]) b.box(x+u,(h+2.83)/2,door,.086,h+2.83,.145,silver);
    for (const y of [3.1,h,h+2.72]) b.box(x,y,38.72*end,2.52,.21,3.14,accent);
  }
  const rail = (a,c) => {
    for (const y of [.24,1.11]) b.box((a+c)/2,h+y,end*35.05,c-a,.086,.1,tint);
    const n = Math.ceil((c-a)/.74);
    for (let j=0; j<=n; j++) b.box(a+(c-a)*j/n,h+.55,end*35.05,.055,1.11,.065,tint);
  };
  const westlake = stop.code===50 && end>0;
  if (stop.code===52) pioneerBalcony(b,end);
  else if (stop.side>0 && !westlake) rail(-6.03,6.03);
  for (const k of [-1,1]) rail(...(stop.side>0 ? [8.01*k,9.31*k] : [k,9.31*k]).sort((a,b)=>a-b));
  b.finish();
  if (westlake) return westlakeClock(b.parent);
}

function beaconCore(frame) {
  const b = new Parts(stationCover(frame),masonry);
  // Separate platform caverns, linked at three cross-passages.
  for (const [a,c] of [[-42,-27],[-21,-3],[3,21],[27,42]]) {
    const z = (a+c)/2;
    b.box(0,3.64,z,.71,6.29,c-a,0x997b5d);
    for (const k of [-1,1]) {
      b.box(k*.37,2.18,z,.083,3.24,c-a,0x665245);
      for (let v=a+.31; v<c; v+=.67) b.box(k*.44,2.18,v,.09,3.24,.048,silver);
      b.layer(unlit).box(k*.47,3.85,z,.066,.079,c-a,lamp);
    }
  }
  for (const z of [-24,0,24]) b.box(0,5.41,z,.71,3.58,6,0x8c7762);
  for (const z of [-33,-9,9,33]) {
    b.box(0,1.72,z,.93,2.42,2.56,steel);
    for (const k of [-1,1]) b.box(0,1.71,z+k*.54,1.01,2.32,1.04,silver);
    b.layer(unlit).box(0,3.14,z,.97,.13,.76,0x91e5d7);
  }
  b.finish();
}

export function undergroundStation(parent,route,stop,name) {
  const frame = stationFrame(parent,route,stop);
  frame.position.y = route.height(stop.s);
  frame.name = stop.name;
  const [height,finish,accent] = halls[stop.name], sign = route.reverse ? -1 : 1;
  const roof = group(frame);
  roof.name = 'ceiling';
  const top = new Parts(roof,lit), b = new Parts(frame,masonry);
  const plaque = stop.name==='Westlake' ? westlakePlaque() : null;
  const info = stop.code===52 ? pioneerInformation(stop) : null;
  if (stop.code===53) chinatownPlaza(frame,b,height,name);
  else ceiling(top,stop,height);
  let clock;
  if (stop.code===56) beaconCore(frame);
  for (const k of [-1,1]) {
    const side = group(frame);
    side.name = `wall${-sign*k}`;
    const wall = new Parts(side,masonry);
    wall.box(k*9.63,height/2,0,.58,height+1.07,84.44,finish);
    if (stop.code!==56) {
      wall.box(k*9.27,.44,0,.24,1.02,84,steel);
      if (info) pioneerWall(wall,k,name,info);
      else wallBays(wall,k,stop,height,accent,name);
      if (plaque) {
        // Only the central pilaster carries the original brown tablet.
        wall.box(k*8.93,2.65,0,.39,1.25,3.27,0x39262b);
        for (const z of [-1.46,1.46]) wall.box(k*8.79,1.28,z,.13,1.52,.16,bronze);
        panel(side,plaque,k*8.726,3.04,0,3.25,2.01,-k*PI/2).name = 'Westlake plaque';
      }
      clock = access(frame,stop,k,accent) ?? clock;
    } else {
      wall.box(k*7.19,1.71,0,.39,4.12,84,0x243553);
      for (let i=-5; i<=5; i++) {
        wall.box(k*6.94,1.83,i*8,.12,3.86,.11,silver);
        if (i%2) panel(side,name,k*6.82,2.42,i*8,4,.74,-k*PI/2);
      }
    }
    // Join the 84 m hall to the first complete eight-meter tunnel
    // section, regardless of which direction owns the boundary cell.
    for (const end of [-1,1]) {
      const open = stop.code===53 && terrainAt(route,stop.s-24+sign*end*54).area!=='tunnel';
      if (open) continue;
      wall.box(k*8,3.08,end*42,3.47,7.01,.64,finish);
      wall.box(k*6.72,3.16,end*47,.59,7.08,10.44,0x47515d);
      if (k<0) continue;
      top.box(0,(height+6.08)/2,end*42,19.64,height-5.81,.67,finish);
      top.box(0,6.55,end*47,14.36,.89,10.42,0x364451);
      top.box(0,3.09,end*47,.48,6.71,10.42,0x46515b);
    }
    wall.finish();
  }
  for (const x of stop.side>0 ? sidePlatforms : [0]) {
    const dir = Math.sign(x);
    if (stop.code!==56) for (const z of [-18,-6,6,18]) bench(b,x+dir*1.16,floor,z);
    if (stop.code===52) {
      b.box(x,.535,0,3.11,.016,80,accent);
      for (let i=-12; i<=12; i++) {
        b.box(x,.546,i*3.2,2.84,.012,2.84,ivory);
        b.box(x,.553,i*3.2,2,.01,2,0x918e87,0,PI/4);
      }
      continue;
    }
    if (stop.code===50) for (let i=-13; i<=13; i++) {
      b.box(x,.532,i*2.92,1.91,.014,1.91,accent,0,PI/4);
      b.box(x,.541,i*2.92,1.55,.011,1.55,ivory,0,PI/4);
    }
    if (stop.code===53) continue; // The signs and downlights hang directly from the plaza.
    for (const k of [-1,1]) {
      const u = x+k*1.04;
      // Service spines carry continuous lighting, speakers and wayfinding.
      for (const end of [-1,1]) {
        const tint = stop.code===47 ? (end<0 ? 0xe97935 : 0x2576a8) :
          stop.code===48 ? accent : stop.code===50 ? bronze : steel;
        top.box(u,4.54,11.25*end,.23,.22,22.5,tint);
      }
      stripLight(top,u,4.36,0,44.93);
      for (const z of [-21,-10,0,10,21]) {
        top.box(u,4.53,z,.34,.29,.39,steel);
        top.cyl(u,4.375,z,.145,.05,0x18242a);
      }
      const hang = stop.code===56 ? 6 : height;
      for (const z of [-22,-11,0,11,22]) top.cyl(u,(hang+4.54)/2,z,.036,hang-4.54,silver);
    }
  }
  top.finish();
  b.finish();
  return clock;
}
