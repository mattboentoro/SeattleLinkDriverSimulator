import { PI, Parts, group, random } from './gfx.js';
import { extensionDistricts } from './extension-data.js';
import { platformAt } from './geography.js';
import { MID, STREET_Y, expressway, roadReservation } from './roads.js';
import { stationCover, trackFrame } from './district-roads.js';
import { Buildings } from './scenery.js';
import { asphalt, masonry } from './surfaces.js';
import { shrub, stone, tree, woodland } from './vegetation.js';
import { lake } from './water.js';

// Fixed offsets of the parks in the shortened corridors. Fit the mapped
// shorelines to the space between streets, keeping them off the roadbed.
const { north, south } = extensionDistricts;
const shared = [
  ['Halls Lake',137,-159,12,68,61,north.water[1]],
  ['Veterans Memorial Park',425,98,21,38,47],
  ['Nile Shrine Golf Course',519,-150,2,105,112],
  ['McAleer Creek',693,95,0,58,80],
  ['Ronald Bog',1054,-135,22,56,55,north.water[0]],
  ['Twin Ponds Park',1250,-154,9,68,80]
];
const federal = [
  ['McSorley wetland',10044,-94,-5,58,51],
  ['Star Lake',10209,167,21,105,64,south.water[0]],
  ['Steel Lake',10451,-176,-36,125,69,south.water[1]]
];
const east = [
  ['Redmond West Wetlands',9392,139,-12,74,69],
  ['Marymoor Park',9700,-155,-36,62,108]
];

// Rows face their street, even where it runs at an angle to the rails.
// Each record covers part of the street's arc length, not the entire leg.
const homes = {
  '52nd Ave W frontage': [92,162,1],
  'Lakeview Dr': [20,88,1],
  '230th St SW': [20,72,-1],
  '8th Ave NE': [24,163,-1],
  '5th Ave NE north': [38,158,1],
  'Trailside neighborhood': [91,222,-1],
  '6th Ave NE': [11,111,-1],
  '8th Ave NE at 148th': [11,117,1],
  '10th Ave NE at 148th': [13,137,1],
  '1st Ave NE at Lakeside': [113,292,-1],
  'Corliss Ave N at Haller Lake': [36,314,-1],
  '3rd Ave NE at Haller Lake': [62,158,-1],
  '8th Ave NE Pinehurst': [16,181,1],
  'NE 131st Pl': [36,116,-1],
  'NE 130th St east': [18,131,-1],
  'Roosevelt Way NE': [94,211,1],
  'Pinehurst Way NE': [14,201,1],
  'NE 117th St east': [82,121,1],
  '1st Ave NE at Baldwin': [16,103,1],
  'Corliss Ave N north': [20,105,-1],
  'NE 97th St': [15,125,-1],
  '30th Ave S': [162,240,-1],
  '32nd Ave S': [161,250,1],
  '35th Ave S': [31,239,1],
  '36th Ave S': [13,164,-1],
  '39th Ave S': [100,173,1],
  '44th Ave S at Othello': [12,171,1],
  '39th Ave S at Dunlap': [22,119,-1],
  'Renton Ave S': [13,148,1],
  '46th Ave S': [33,201,1],
  'Beacon Ave S': [29,116,-1],
  'Military Rd S at Angle Lake': [325,477,1],
  'Military Rd S north': [76,187,1],
  'Military Rd S south': [90,302,1],
  'Military Rd neighborhood': [24,77,1],
  '28th Ave S south': [16,190,1],
  '156th Ave NE': [211,250,1],
  'W Lake Sammamish Pkwy': [19,67,1]
};

export function extensionBlocks(route,streets,exclusions,crossings) {
  const {point,yaw} = route.geo.track;
  const sites = shared.concat(route.line===1 ? federal : east).map(([name,marker,x,z,w,d,ring]) => {
    const s = platformAt(route,marker), [cx,,cz] = point(s,MID);
    const a = yaw(s)+(route.reverse ? 0 : PI), c = Math.cos(a), t = Math.sin(a);
    const occupies = (u,v,r) => Math.abs((u-cx)*c-(v-cz)*t-x)<w/2+r &&
      Math.abs((u-cx)*t+(v-cz)*c-z)<d/2+r;
    return {name,marker,x,z,w,d,ring,s,extent:Math.abs(x)+d,occupies};
  });
  const avoid = exclusions.concat(streets);
  for (const street of streets) {
    const row = homes[street.name];
    if (!row) continue;
    const [start,end,side] = row, {path,length} = street.samples;
    const lots = [];
    const junctions = crossings.filter(j=>Math.abs(j.s-street.s)<street.extent).map(({s})=>{
      const [x,,z] = point(s,MID), a = yaw(s);
      return (u,v)=>Math.abs((u-x)*Math.sin(a)+(v-z)*Math.cos(a))<14;
    });
    for (let at=start; at<Math.min(end,length-10); at+=16) {
      const i = Math.round(at/length*(path.length-1)), p = path[i];
      const dx = path[i+1].x-path[i-1].x, dz = path[i+1].z-path[i-1].z;
      const a = Math.atan2(dx,dz), setback = street.lanes===4 ? 17.5 : 14.5;
      const x = p.x+side*setback*Math.cos(a), z = p.z-side*setback*Math.sin(a);
      if (junctions.some(near=>near(x,z)) || avoid.some(site=>site.occupies(x,z,8.3)) ||
          sites.some(site=>site.occupies(x,z,8.3)) ||
          lots.some(l=>Math.hypot(l.x-x,l.z-z)<14)) continue;
      // The two sides of a tight bend don't have the same usable depth.
      let clear = true;
      for (let s=street.s-street.extent; s<=street.s+street.extent; s+=4) {
        const [u,,v] = point(s,MID), h = expressway(route,s);
        if (Math.hypot(x-u,z-v)<31) { clear = false; break; }
        if (h) {
          const [i,,j] = point(s,MID+h.offset);
          if (Math.hypot(x-i,z-j)<h.edge+10) { clear = false; break; }
        }
      }
      if (!clear) continue;
      const reserve = roadReservation(p.x,p.z,x,z,7.4);
      lots.push({x,z,a,setback,side,reserve});
    }
    if (lots.length) {
      const {x,z} = lots[0], span = end-start+45;
      sites.push({name:street.name+' homes',marker:street.marker,s:street.s,extent:street.extent,
        lots,occupies:(u,v,r)=>Math.abs(u-x)<span+r && Math.abs(v-z)<span+r && lots.some(lot=>lot.reserve(u,v,r))});
    }
  }
  return sites;
}

function residential(root,lots,rng) {
  const city = new Buildings(stationCover(root)), b = new Parts(root,masonry,true);
  for (const {x,z,a,setback,side} of lots) {
    city.house(x,STREET_Y,z,a,5.7+2.72*rng(),rng(),undefined,rng()<.3 ? 2 : 1);
    const p = (u,v,h=0) => [x-side*u*Math.cos(a)+v*Math.sin(a),STREET_Y+h,z+side*u*Math.sin(a)+v*Math.cos(a)];
    b.box(...p(0,0,-.24),10.83,.5,11.78,0x87887f,0,a);
    b.layer(asphalt).beam(p(4,3.41,-.18),p(setback-2.8,3.41,-.18),3.1,.48,0x747776);
    b.beam(p(4,0,-.16),p(setback-2.8,0,-.16),1.28,.46,0xb9b8b3);
    b.beam(p(-5.5,-6.52,.46),p(9,-6.52,.46),.11,1.11,0x927b5e);
    shrub(b,...p(6,-2.07,.52),1.46,.97,1.54);
    tree(b,...p(8,-4.3),4.27+3*rng(),rng());
  }
  city.finish();
  b.finish();
}

export function buildExtensionBlock(root,route,site,streets) {
  const {name,marker,s,x,z,w,d,ring,lots} = site, rng = random(marker*547);
  root.name = name;
  if (lots) return residential(root,lots,rng);
  const frame = trackFrame(root,route,s);
  const park = group(frame);
  park.position.set(x,-.31,z);
  const b = new Parts(park,masonry);
  if (ring) {
    const xs = ring.map(v=>v[0]), zs = ring.map(v=>v[1]);
    const fit = (u,values) => (u-Math.min(...values))/(Math.max(...values)-Math.min(...values))-.5;
    const edge = ring.map(([u,v])=>[fit(u,xs)*w*.77,fit(v,zs)*d*.71]);
    lake(park,edge,.08);
    for (const [u,v] of edge) {
      stone(b,u,.12,v,2.19,rng());
      shrub(b,u,.61,v,3.41,1.11,3.87);
    }
  }
  const golf = marker===519;
  if (golf) {
    for (const k of [-1,1]) {
      b.box(k*19,.035,0,24,.13,d*.69,0x769445,0,.19);
      b.cyl(k*13,.11,k*34,10,.16,0x8ead62);
      b.cyl(k*13,1.27,k*34,.074,2.16,0xf7f7ee);
      b.box(k*13+.41,2.19,k*34,.74,.41,.072,0xd9443d);
      b.cyl(k*21,.12,k*24,4.37,.19,0xd6c994);
    }
  }
  const c = Math.cos(frame.rotation.y), t = Math.sin(frame.rotation.y);
  for (let i=0; i<w*d/67; i++) {
    const u = (rng()-.5)*w, v = (rng()-.5)*d;
    if ((ring || golf) && Math.abs(u)<w*.39 && Math.abs(v)<d*.38) continue;
    const px = frame.position.x+(x+u)*c+(z+v)*t, pz = frame.position.z+(z+v)*c-(x+u)*t;
    if (streets.some(road=>road.occupies(px,pz,2))) continue;
    woodland(b,u,0,v,7+13*rng(),rng()>.33,rng());
    if (i%2) shrub(b,u,.49,v,2.94,1.57,3.52);
  }
  b.finish();
}
