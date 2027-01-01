import * as T from 'three';
import { PI, groundPoint, group, keep, panel, random, texture, yaw } from './gfx.js';
import { I5_SOUTH, INNER, MID, RAMP_TAPER, STAR_LAKE_EXIT, STREET_Y, WATER_Y, downtownFreeway, expressway, freewayDrop, freewayFrontage,
  crossingHeight, freewayCrossing, frontage, northRamps, riverAt, roadCenter, trail520, trailHeight } from './roads.js';
import { highwayFont, highwayGuides, routeShield } from './road-guides.js';
import { roadSignal } from './road-signal.js';
import { terrainAt } from './routes.js';
import { platformAt } from './geography.js';
import { asphalt, ballast, bridge, paintedSteel, railSteel } from './surfaces.js';
import { asphalt as roadColor } from './pavement.js';
import { fir, shrub, stone, tree, verge } from './vegetation.js';

const steel = 0x657887, white = 0xe7eeed, concrete = 0xb0b8b8;
const signFaces = new Map();

function signFace(key, w, h, paint) {
  if (signFaces.has(key)) return signFaces.get(key);
  const map = keep(texture(w,h, c => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    paint(c,w,h);
    c.lineWidth = 3;
    c.strokeStyle = '#f4f6ef';
    c.beginPath();
    c.roundRect(4,4,w-8,h-8,9);
    c.stroke();
  }));
  const material = keep(new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x888888 }));
  signFaces.set(key, material);
  return material;
}

const bladeWidth = name => Math.min(5.1, Math.max(2.6, .234 * name.length + .57));

export function streetBlade(b, name, x, y, z, angle, subtitle = '', width = bladeWidth(name)) {
  const height = subtitle ? 1.01 : .676;
  const material = signFace(`${name}:${subtitle}`, 512, subtitle ? 186 : 124, (c,w,h) => {
    c.fillStyle = '#08714d';
    c.fillRect(0,0,w,h);
    c.fillStyle = '#fff';
    c.font = highwayFont(102);
    c.fillText(name,w/2,64,w-34);
    if (subtitle) {
      c.fillStyle = '#814731';
      c.fillRect(0,122,w,64);
      c.fillStyle = '#ffffff';
      c.fillRect(0,121,w,3);
      c.font = highwayFont(54);
      c.fillText(subtitle,w/2,156,w-24);
    }
  });
  b.box(x,y,z,width+.046,height+.04,.076,0x687677,0,angle);
  const blade = panel(b.parent,material,x+.041*Math.sin(angle),y,z+.041*Math.cos(angle),width,height,angle);
  blade.name = name;
}

// From the driver's right curb the arm extends left: pole, name, then lights.
// Derive the facing from that span, including on curved and reversed routes.
export function signalArm(b,pole,tip,name,offsets,{stop=false,subtitle}={}) {
  const [x,y,z] = pole, dx = tip[0]-x, dz = tip[2]-z, length = Math.hypot(dx,dz);
  const angle = Math.atan2(dz,-dx);
  const at = (d,h=0,front=0) => [x+dx*d/length+front*Math.sin(angle),y+h,z+dz*d/length+front*Math.cos(angle)];
  const first = Math.min(...offsets), inset = .6;
  const width = Math.min(bladeWidth(name),first-inset-.85);
  const detector = (inset+width+first)/2;
  b.rod(pole,tip,.083,0x393b42);
  streetBlade(b,name,...at(inset+width/2,-.07,.11),angle,subtitle,width);
  b.cyl(...at(detector,.12),.028,.16,0x393b42);
  b.box(...at(detector,.243),.106,.16,.113,0x393b42);
  for (const d of offsets) roadSignal(b,...at(d),angle,stop);
}

function arrow(c, x, y, direction) {
  c.save();
  c.translate(x,y);
  c.scale(.82,.82);
  if (direction) c.rotate(direction * PI/4);
  else c.rotate(PI);
  c.fill(new Path2D('M-9 25V-7L-26 1V-11L0 -35L26 -11V1L9 -7V25Z'));
  c.restore();
}

function guideFace(spec) {
  const { lines, shield, direction, exit, airport, only, turn = exit ? 1 : 0 } = spec;
  return signFace(JSON.stringify(spec), 512, 256, (c,w,h) => {
    c.fillStyle = airport ? '#155299' : '#08644f';
    c.fillRect(0,0,w,h);
    c.fillStyle = '#fffff7';
    const top = exit ? 53 : 8;
    if (exit) {
      c.font = highwayFont(49);
      c.fillText(`EXIT  ${exit}`,w/2,31);
      c.fillRect(3,52,w-6,3);
    }
    if (spec.split) {
      routeShield(c,shield,256,97,73);
      c.font = highwayFont(43);
      c.fillText('NORTH',129,89);
      c.fillText('SOUTH',383,89);
      c.fillRect(254,136,4,114);
      c.font = highwayFont(53);
      c.fillText(lines[0],128,163);
      c.fillText(lines[1],384,163);
      arrow(c,128,219,0);
      c.fillStyle = '#ffbd21';
      c.fillRect(258,190,249,60);
      c.fillStyle = '#151813';
      c.font = highwayFont(37);
      c.fillText('EXIT',310,222);
      c.fillText('ONLY',456,222);
      arrow(c,382,223,0);
      return;
    }
    if (shield === 'plane') {
      c.fillStyle = '#144e9a';
      c.fillRect(19,43,127,125);
      c.fillStyle = '#ffffff';
      c.fill(new Path2D('M77 86 Q83 38 90 86 L90 99 L135 127 L135 136 L90 122 L88 145 L99 154 L99 160 L83 156 L67 160 L67 154 L78 145 L76 122 L30 136 L30 127 L76 99Z'));
    } else if (shield) routeShield(c,shield,84,(top+187)/2,115);
    const words = direction ? [direction, ...lines] : lines;
    const stride = (185-top)/words.length;
    for (const [i,line] of words.entries()) {
      c.font = highwayFont(Math.min(81,stride));
      c.fillText(line,shield ? 327 : w/2,top+stride*(i+.53),shield ? 329 : w-35);
    }
    if (spec.action) {
      c.font = highwayFont(49);
      c.fillText(spec.action,w/2,219,w-37);
      return;
    }
    if (only) {
      c.fillStyle = '#ffbd21';
      c.fillRect(4,185,w-8,66);
      c.fillStyle = '#151813';
      c.font = highwayFont(55);
      c.fillText('EXIT',117,222);
      c.fillText('ONLY',395,222);
    }
    arrow(c,w/2,219,turn);
  });
}

// The origin is the center of one carriageway at pavement height. All
// panels face approaching traffic, including on a return train journey.
export function gantry(b, position, angle, span, signs) {
  const root = group(b.parent);
  root.position.set(...position);
  root.rotation.y = angle;
  root.updateMatrix();
  b.transform = root.matrix;
  const half = span/2, message = signs[0].messageBoard;
  const boxBeam = message || signs[0].split, steel = boxBeam ? 0x625752 : 0x96a3a6;
  for (const k of [-1,1]) {
    if (boxBeam) b.box(k*half,3.45,0,.35,6.9,.36,steel);
    else b.cyl(k*half,3.7,0,.135,7.44,steel);
    b.cyl(k*half,.42,0,.26,.9,concrete);
    b.cyl(k*half,.912,0,.201,.074,0x48565a);
    if (!boxBeam) b.box(0,6.85+k*.43,0,span+.32,.173,.19,steel);
  }
  if (boxBeam) b.box(0,6.85,0,span+.38,.48,.35,steel);
  else {
    const n = Math.ceil(span/1.29);
    for (let i = 0; i < n; i++) {
      const a = i%2 ? -.43 : .43;
      b.beam([i*span/n-half,6.85+a,0],[(i+1)*span/n-half,6.85-a,0],.082,.08,steel);
    }
  }
  // The westbound East Channel gantry has an unlit variable-message
  // board over the through lanes, not a second green destination sign.
  if (message) {
    b.box(-1.92,6.85,.21,5.94,1.99,.55,0x41474e);
    b.box(-1.92,6.85,.51,5.72,1.79,.066,0x141821);
    b.box(-1.92,5.81,-.36,7.1,.12,1.25,steel);
    for (const x of [-4.62,-1.92,.78]) b.box(x,7.89,.23,.23,.2,.38,0x252b34);
    b.box(half,7.2,0,.13,1.14,.13,steel);
    b.box(half-.84,7.74,0,1.81,.13,.14,steel);
    b.box(half-1.58,7.66,0,.56,.16,.29,white);
    const lane = signFace('RIGHT LANE MUST EXIT',232,276,(c,w,h) => {
      c.fillStyle='#f9f8ee';
      c.fillRect(0,0,w,h);
      c.fillStyle='#181d21';
      c.font=highwayFont(41);
      c.fillText('RIGHT LANE',w/2,46,w-22);
      c.font=highwayFont(69);
      c.fillText('MUST',w/2,127);
      c.fillText('EXIT',w/2,215);
    });
    panel(root,lane,half,2.91,.203,.81,.97);
  }
  const width = Math.min(6.77,(span-.69)/signs.length-.1);
  for (const [i,spec] of signs.entries()) {
    const w = message ? 4.78 : spec.narrow ? 3.06 : width;
    const x = boxBeam ? half-.44-w/2-(spec.split ? 3.32 : 0) :
      signs.length === 1 && spec.exit ? (span-width)*.37 : (i-(signs.length-1)/2)*(width+.11);
    const h = message ? 2.73 : spec.narrow ? 2.57 : Math.min(3.26, width * (spec.airport ? .72 : .505));
    b.box(x,6.85,.19,w+.06,h+.06,.13,0x657171);
    for (const k of [-1,1]) {
      b.box(x+w*.38*k,6.85,.08,.09,h,.112,steel);
      b.box(x+w*.32*k,6.78-h/2,.47,.094,.083,1.1,steel);
      b.box(x+w*.32*k,6.81-h/2,1,.58,.103,.26,0x393f43);
    }
    const board = panel(root,guideFace(spec),x,6.85,.263,w,h);
    board.name = [spec.exit && `Exit ${spec.exit}`,spec.direction,...spec.lines].filter(Boolean).join(' ');
  }
  b.transform = null;
}

const compass = { N:'NORTH', S:'SOUTH', E:'EAST', W:'WEST' };

export function guideLocations(route) {
  const { north, south, lake, redmond } = highwayGuides;
  const placements = [];
  for (const corridor of route.line === 1 ? [north,south] : [north,lake,redmond]) {
    for (const [marker,heading,exit,first,second,shield] of corridor) {
      const s = route.geo.outbound(marker);
      const hwy = expressway(route,s);
      if (terrainAt(route,s).area === 'tunnel') continue;
      const along = heading === 'S' || heading === 'E';
      const dir = along !== route.reverse ? 1 : -1;
      const span = (hwy.edge-hwy.median)/hwy.stretch-.52;
      const u = MID + hwy.offset + dir * (hwy.edge + hwy.median)/2;
      const headingY = route.geo.track.yaw(s)+(dir<0 ? PI : 0)-(hwy.stretch>1 ? Math.atan(hwy.slope) : 0);
      const position = route.geo.track.point(s,u,STREET_Y-freewayDrop(route,s));
      const city = hwy.number === 90 ? (along ? 'Spokane' : 'Seattle') :
        hwy.number === 520 ? (along ? 'Redmond' : 'Seattle') :
        along ? (marker < 3000 ? 'Seattle' : 'Tacoma') : (marker < 3000 ? 'Everett' : 'Seattle');
      const through = { shield:hwy.number, direction:compass[heading], lines:[city] };
      const branch = { exit, lines:second ? [first,second] : [first], shield, turn:1 };
      let signs = [through,branch];
      if (!exit && first === city) signs = [through];
      if (marker === 5281) signs = [
        { exit:'3A', lines:['Rainier Ave','South'],turn:0 },branch
      ];
      if (marker === 6256) signs = [{...branch,only:true,messageBoard:true}];
      if (marker === 6368) signs = [
        { exit:'10A', shield:405, lines:['Everett','Renton'], split:true },
        { exit, lines:['Bellevue','Way'], narrow:true, action:'NEXT RIGHT' }
      ];
      if (marker === 9007) signs = [{ lines:['NE 51st St'] },{...branch,only:true}];
      if (hwy.number === 599) signs = [{lines:[first,second,'Interurban Ave S'], turn:1}];
      if (marker === 1272) signs = [{ exit:'173', lines:['Northgate Way','1st Ave NE'], turn:0 },branch];
      if ([696,1605,5564,9912].includes(marker)) branch.action = 'NEXT EXIT';
      if (marker === 9520) branch.action = 'TOLL ROAD';
      placements.push({ s, position, headingY, span, signs });
    }
  }
  return placements;
}

export function highwayDetails(b, route, s, lake, guides, overhead, length = 8) {
  // Stop each barrier at the same two-meter boundary as its pavement.
  for (let a = s; a < s + length; a += 4) {
    const left = expressway(route,a+1), right = expressway(route,a+3);
    const hwy = left ?? right;
    if (!hwy) continue;
    const at = left ? a : a+2, end = right ? a+4 : a+2;
    const first = expressway(route,at), last = expressway(route,end);
    const drop = freewayDrop(route,at), endDrop = freewayDrop(route,end);
    const beam = (offset,y,w,h,c,final=offset) => b.beam(
      groundPoint(at,MID+(first ?? hwy).offset+offset,y-drop),
      groundPoint(end,MID+(last ?? hwy).offset+final,y-endDrop),w,h,c);
    const marker = route.geo.outbound((at+end)/2+24);
    if (!hwy.split && (marker<404 || marker>423)) beam(0,.23,.53,.9,concrete);
    // Along North Creek the path shares the highway deck over 140th
    // and NE 24th, with a fence separating cyclists from traffic.
    if (hwy.number===520 && (trailHeight(route,at)>STREET_Y+.1 || trailHeight(route,end)>STREET_Y+.1)) {
      const x = trail520(route,at), z = trail520(route,end);
      if (x!==null && z!==null) {
        const a = (u,h) => groundPoint(at,MID+x+u,trailHeight(route,at)+h);
        const c = (u,h) => groundPoint(end,MID+z+u,trailHeight(route,end)+h);
        for (const k of [-1,1]) {
          const u = k*1.68, h = k*x>0 ? 1.32 : 2.02;
          b.beam(a(u,.18),c(u,.18),.24,.4,concrete);
          b.beam(a(u,h),c(u,h),.069,.074,steel);
          b.box(...a(u,h/2),.084,h,.09,steel);
        }
      }
    }
    for (const side of [-1, 1]) {
      if (route.line===1 && side*hwy.offset<0 && marker>=STAR_LAKE_EXIT-2 && marker<STAR_LAKE_EXIT+RAMP_TAPER) continue;
      if (northRamps.some(([m,,k])=>marker>=m-RAMP_TAPER && marker<m+3 && side*hwy.offset*k>0)) continue;
      const edge = (first ?? hwy).edge-.19, next = (last ?? hwy).edge-.19;
      beam(side*edge,.12,.33,.68,concrete,side*next);
      beam(side*edge,.49,.22,.079,white,side*next);
      if (hwy.split) beam(side * (hwy.median + .16), .14, .28, .73, concrete);
      if (lake) {
        const half = (hwy.edge - hwy.median) / 2;
        beam(side * (hwy.median + half), -.85, half * 2 + .012, 1.19, 0x828f9a);
        beam(side * edge, -.73, .4, .54, 0xb5c2c8);
        beam(side*(edge+.13),-1.06,.216,.16,0x566465);
        if (at%24 === 0) {
          const center = MID+side*(hwy.median+half);
          b.box(...groundPoint(at,center,STREET_Y+.007-drop),half*2-.43,.017,.092,0x484749,0,yaw(at));
          b.box(...groundPoint(at,MID+side*edge,.124-drop),.385,.76,.065,0x575a57,0,yaw(at));
        }
        const north = route.reverse ? 1 : -1;
        if (side === north) {
          const outer = side*(edge+3.16);
          beam(outer-side*1.48,-.456,3.2,.49,0xadaaa0);
          for (const h of [.02,.97]) beam(outer,h,.093,.067,steel);
          for (let j=0; j<8; j++) {
            const a = at+j*.5;
            b.box(...groundPoint(a,MID+outer,.39-freewayDrop(route,a)),.051,1.16,.051,steel,0,yaw(a));
          }
        }
      }
    }
  }
  const at = route.geo.outbound(s), mid = s+length/2, hwy = expressway(route,mid);
  const drop = freewayDrop(route,mid);
  const raised = route.line===1 && at>=I5_SOUTH && drop<0;
  if (!hwy || overhead || !lake && !raised && drop || Math.abs(hwy.slope) > .16 || (at > 287 && at < 412) ||
    (hwy.number === 520 && Math.abs(at - 9146) < 14)) return;
  if (s % 48 === 0 && !guides.some(g => Math.abs(g.s-mid)<5)) {
    for (const side of hwy.split ? [-1, 1] : [0]) {
      const x = MID + hwy.offset + side * (hwy.edge - .25);
      b.cyl(...groundPoint(mid, x, 4.42-drop), .084, 9, steel);
      for (const k of side ? [-side] : [-1, 1]) {
        b.rod(groundPoint(mid, x, 8.62-drop), groundPoint(mid, x + k * 2.46, 9.21-drop), .065, steel);
        b.box(...groundPoint(mid, x + k * 2.57, 9.2-drop), 1.08, .131, .35, white, 0, yaw(mid));
      }
    }
  }
}

export function riverBridge(deck,route,s) {
  for (let a=s; a<s+8; a+=2) {
    if (!riverAt(route,a+1)) continue;
    const hwy = expressway(route,a+1);
    const spans = [];
    if (hwy) spans.push([MID+hwy.offset,hwy.edge,true]);
    for (const side of [-1,1]) {
      const kind = frontage(route,a+1,side,hwy);
      if (kind === 'street') spans.push([roadCenter(side),5.5]);
      if (kind === 'trail') spans.push([roadCenter(side)-side*1.83,1.68]);
    }
    const p = (u,h,d=0) => groundPoint(a+d,u,STREET_Y+h);
    for (const [x,w,freeway] of spans) {
      if (!freeway) {
        deck.beam(p(x,-.51),p(x,-.51,2),w*2,.96,concrete);
        for (const k of [-1,1]) {
          const edge = x+k*(w-.09);
          deck.beam(p(edge,.19),p(edge,.19,2),.22,.44,concrete);
          deck.beam(p(edge,1.04),p(edge,1.04,2),.095,.1,steel);
          deck.box(...p(edge,.68),.083,.71,.09,steel);
        }
      }
      for (const [d,dir] of [[0,-1],[2,1]]) {
        if (riverAt(route,a+d+dir)) continue;
        const top = freeway ? -freewayDrop(route,a+d)-1.1 : -.05;
        const end = freeway ? MID+expressway(route,a+d).offset : x;
        deck.box(...p(end,(top-3.47)/2,d),w*2+.29,top+3.47,1.23,concrete,0,yaw(a+d));
      }
    }
    for (const [d,k] of [[0,-1],[2,1]]) {
      if (riverAt(route,a+d+k)) continue;
      const south = (k>0) !== route.reverse;
      const rng = random(Math.round(route.geo.outbound(a+d+24))*529);
      for (let u=-76; u<=76; u+=2.4+rng()*3.1) {
        const x = MID+u;
        if (spans.some(([center,w])=>Math.abs(x-center)<w+2.2)) continue;
        const freeway = expressway(route,a+d+k*1.48);
        if (freeway && Math.abs(u-freeway.offset)<freeway.edge+3.2+Math.abs(freeway.slope)*2) continue;
        stone(deck,...groundPoint(a+d-k*(1.73+rng()),x,WATER_Y+.24),.48+rng()*1.06,rng());
        if (Math.abs(u)<7 || route.line===1 && (u>0)!==route.reverse && (south || Math.abs(u)<24)) continue;
        shrub(deck,...p(x,.52,d+k*1.48),1.8+1.75*rng(),1.09+rng(),2.13+1.37*rng(),rng()<.25);
        if (route.line === 1 && south || Math.abs(u)<24) continue;
        if (freeway && Math.abs(u-freeway.offset)<freeway.edge+7+Math.abs(freeway.slope)*5) continue;
        const seed = .5+.5*Math.sin(u*3.72);
        if (seed < .34) continue;
        (seed>.75 ? fir : tree)(deck,...p(x,0,d+k*4.3),5.5+seed*6,seed);
      }
    }
  }
}

// The Redmond Central Connector crosses Bear Creek on its own red
// bowstring span alongside Link. Follow the trail through the rail bend.
function bearCreekTrail(b, route) {
  const side = route.reverse ? -1 : 1, truss = b.layer(railSteel);
  const x = roadCenter(side)-side*1.83;
  const at = (v,u,h) => groundPoint(platformAt(route,9851+v),x+side*u,STREET_Y+h);
  for (let v=-10; v<10; v+=2) {
    b.beam(at(v,0,.012),at(v+2,0,.012),3.28,.083,0xc9c2b6);
    for (const k of [-1,1])
      b.beam(at(v,k*1.36,.069),at(v+2,k*1.36,.069),.072,.018,white);
  }
  for (const k of [-1,1]) {
    const arch = v => at(v,k*1.71,1.1+1.23*(1-(v/10)**2));
    for (let v=-10; v<10; v+=2) {
      truss.beam(arch(v),arch(v+2),.19,.23,0x974530);
      truss.beam(at(v,k*1.71,.23),arch(v+2),.11,.12,0x8d3b28);
      truss.beam(at(v,k*1.71,.19),arch(v),.12,.12,0x8d3b28);
      truss.beam(at(v,k*1.71,.24),at(v+2,k*1.71,.24),.2,.34,0x984735);
      truss.beam(at(v,k*1.71,1.12),at(v+2,k*1.71,1.12),.13,.1,0x984735);
      for (let i=1; i<7; i++)
        truss.box(...at(v+i*2/7,k*1.71,.73),.034,.74,.034,0x753d31);
    }
    for (const end of [-1,1]) {
      b.beam(at(end*6,k*1.69,-.49),at(end*10,k*1.69,-.49),.29,1.1,concrete);
      for (let v=10; v<38; v+=2) {
        const post = (v,h) => at(end*v,k*1.86,h);
        truss.beam(post(v,.01),post(v,1.21),.078,.078,0x363f40);
        for (const h of [.23,1.16]) truss.beam(post(v,h),post(v+2,h),.083,.074,0x363f40);
      }
    }
  }
}

const circle = keep(new T.CylinderGeometry(1,1,1,48));
const apron = keep(new T.CylinderGeometry(.84,1,1,48));
function shorelineRoundabout(b,x,z) {
  const road = b.layer(asphalt);
  const disk = (layer,r,y,h,color) => layer.add(circle,x,STREET_Y+y-h/2,z,r,h,r,color);
  disk(road,11.8,.02,.46,roadColor);
  road.add(apron,x,STREET_Y+.088,z,11.8,.136,11.8,roadColor);
  disk(b,5.34,.207,.13,0xc3b9a3);
  disk(b,5.04,.229,.11,0xac7053);
  disk(b,4.12,.37,.18,0xc4c3bd);
  disk(b,3.87,.39,.18,0x727c49);
  for (let i=0; i<24; i++) {
    const a = i*PI/12;
    road.box(x+8.55*Math.sin(a),STREET_Y+.169,z+8.55*Math.cos(a),1.04,.018,.11,white,0,a);
    if (i%3===0) shrub(b,x+2.69*Math.sin(a),STREET_Y+.68,z+2.69*Math.cos(a),1.72,.87,1.72);
  }
  for (const k of [-1,0,1]) stone(b,x+k*1.14,STREET_Y+.59,z-k*.7,1.39,.53+k*.21);
}

function overInterstate(b,route,s,name,through=false,wide=false) {
  const highway = expressway(route,s), {offset,edge} = highway, side = Math.sign(offset);
  const shore = name==='NE 145th St', spur = name==='N 92nd St', federal = name==='S 320th St';
  const curb = wide || federal ? 9.1 : 6;
  const center = Math.abs(freewayFrontage(highway,freewayDrop(route,s)));
  const street = through && (frontage(route,s-7,side)==='street' || frontage(route,s+7,side)==='street');
  const a = spur ? 25 : street || federal ? INNER+9.41 : INNER-.4;
  const end = center+(shore ? -8 : wide ? .44 : through ? -.12 : -3.7);
  const deck = b.layer(bridge), metal = b.layer(railSteel), road = b.layer(asphalt);
  // Carry the cross street's tangent across the whole bridge. Offsetting
  // each railing along the curved track pinches the outside lane at I-5.
  const dx = -Math.sin(yaw(s)), dz = -Math.cos(yaw(s));
  const p = (x,z,h) => {
    if (!wide) return groundPoint(s+z,MID+side*x,STREET_Y+h);
    const [u,y,v] = groundPoint(s,MID+side*x,STREET_Y+h);
    return [u+dx*z,y,v+dz*z];
  };
  const span = (batch,z,h,w,d,tint) => batch.beam(p(a,z,h),p(end,z,h),w,d,tint);
  span(deck,0,-.49,2*curb+.26,.94,concrete);
  span(road,0,.024,2*curb-3.1,.11,roadColor);
  for (const k of [-1,1]) {
    span(deck,k*(curb-.68),.11,1.77,.21,0xbec3bf);
    span(deck,k*curb,.33,.37,.72,concrete);
    span(road,k*.11,.098,.13,.022,0xf2bd52);
    span(road,k*(curb-1.82),.098,.12,.022,white);
    span(metal,k*curb,1.21,.084,.092,steel);
    span(metal,k*(curb-.05),-.72,.15,.22,0x536165);
    if (wide || federal) for (let u=a; u<end-3; u+=8)
      road.beam(p(u,k*3.68,.095),p(u+3,k*3.68,.095),.14,.028,white);
    for (let u = a; u < end; u+=1.84)
      deck.box(...p(u,k*curb,.91),.074,.69,.072,steel,0,yaw(s));
    const x = Math.abs(offset)+k*(edge+1.12);
    deck.beam(p(x,.18-curb,-3.41),p(x,curb-.18,-3.41),1.48,6.89,0x979b99);
  }
  deck.beam(p(end-1,-curb,-.49),p(end-1,curb,-.49),3.11,1.01,concrete);
  for (let i = 2-curb; i <= curb-2; i++) road.box(...p(end-2,i,.12),2.51,.03,.44,white,0,yaw(s));
  if (shore) {
    for (const offset of [center,MID-roadCenter(1)]) {
      const [x,,z] = p(offset,0,0);
      shorelineRoundabout(b,x,z);
    }
  }
  if (spur || federal) {
    const angle = yaw(s)+(side < 0 ? PI : 0);
    const support = groundPoint(s+side*(curb+1),MID+side*(a+1),STREET_Y+2.21);
    b.cyl(...support,.088,4.55,steel);
    streetBlade(b,name,support[0],3.91,support[2],angle);
    streetBlade(b,federal ? 'Gateway Center Blvd S' : '1st Ave NE',support[0],3.14,support[2],angle+PI/2);
    for (const k of [-1,1]) {
      const x = a+3.88;
      shrub(b,...p(x,k*(curb+3.26),.6),3,1.53,3.76);
      deck.box(...p(x,k*(curb+1.18),3.4),.14,6.93,.16,steel,0,angle);
      deck.beam(p(x,k*(curb+1.18),6.77),p(x,k*(curb-1.49),7.62),.12,.13,steel);
      deck.box(...p(x,k*(curb-1.49),7.59),.52,.11,.92,white,0,angle);
    }
  }
  if (through) return;
  // Continue past the back wall to the local street and its sidewalk.
  road.beam(p(center,-19,.021),p(center,19,.021),7.64,.11,roadColor);
  deck.beam(p(center,-19,-.39),p(center,19,-.39),7.67,.72,concrete);
  deck.beam(p(end+8.36,-19,-.29),p(end+8.36,19,-.29),1.73,.86,concrete);
  for (const k of [-1,1]) {
    road.beam(p(center,k*(curb-1.3),.09),p(center,k*19,.09),.135,.028,0xf2bd52);
    deck.box(...p(end+7.81,k*6.1,.64),.24,1.17,.24,white);
  }
}

function underInterstate(b,route,s) {
  const deck = b.layer(bridge);
  for (const k of [-1,1]) {
    const at = s+k*6.55, {offset,edge} = expressway(route,at);
    const seat = -freewayDrop(route,at)-1.16;
    const p = y => groundPoint(at,MID+offset,STREET_Y+y);
    deck.box(...p(seat/2-.12),edge*2,seat+.28,1.22,concrete,0,yaw(at));
    deck.box(...p(seat-.28),edge*2+.36,.59,1.76,0x878e8e,0,yaw(at));
    for (const side of [-1,1]) {
      const x = MID+offset+side*edge;
      deck.box(...groundPoint(at,x,STREET_Y+seat/2),.77,seat,1.86,0x979a92,0,yaw(at));
    }
  }
}

export function corridorDetails(b,route,s,terrain) {
  const marker = route.geo.outbound(s+28), sign = route.reverse ? -1 : 1;
  const pos = (d,u,h) => groundPoint(s+d,MID+sign*u,STREET_Y+h);
  const hwy = expressway(route,s+4);
  const south = marker > 9350 && marker < 10530;
  if (hwy?.number === 5 && (south || !freewayDrop(route,s+4)) && Math.abs(hwy.slope) < .18 &&
      !northRamps.some(([m,,side])=>side>0 && marker>m-58 && marker<m+6) &&
      (marker > 585 && marker < 1117 || marker > 1209 && marker < 1865 || south)) {
    // On the elevated section seat the panels on the outside parapet,
    // not on the verge several meters below it.
    const wall = b.layer(bridge), side = Math.sign(hwy.offset);
    const at = (d,h) => {
      const road = expressway(route,s+d) ?? hwy;
      const edge = road.edge+(south ? -.19 : 1.13);
      return groundPoint(s+d,MID+road.offset+side*edge,STREET_Y+h-freewayDrop(route,s+d));
    };
    for (let i=0; i<8; i+=4) {
      wall.beam(at(i,1.54),at(i+4,1.54),.28,3.1,0xb5afa2);
      wall.beam(at(i,3.16),at(i+4,3.16),.44,.19,concrete);
      wall.box(...at(i,1.64),.4,3.29,.28,0x8e8d84,0,yaw(s+i));
      for (const y of [.74,1.51,2.28]) wall.beam(at(i,y),at(i+4,y),.31,.042,0x716f65);
      if (!south && s%24 === 0) shrub(b,...at(i+1.8,2.32),1.04,1.32,2.94);
    }
  }
  const valley = route.line === 1 && marker > 6570 && marker < 7680;
  if (valley) {
    if (!terrain.station && s%24 === 0) {
      b.cyl(...pos(4,0,3.49),.12,7.31,0x424d50);
      for (const k of [-1,1]) {
        b.rod(pos(4,0,6.48),pos(4,4.13*k,6.43),.064,steel);
        b.rod(pos(4,0,5.22),pos(4,3.74*k,6.43),.045,steel);
      }
    }
    for (const k of [-1,1]) {
      const run = (u,h,w,d,color) => b.beam(pos(0,k*u,h),pos(8,k*u,h),w,d,color);
      run(10.16,.093,1.37,.16,0xb0aca3);
      run(10.74,.19,.2,.23,0xcbc7be);
      if (terrain.station) continue;
      run(7.6,.027,3.71,.07,0x92805f);
      if ((s/8+k)%3) {
        shrub(b,...pos(3,k*8.69,.41),1.21,.82,2.68,marker%5===0);
        verge(b,...pos(6,k*8.11,.04),.57);
      }
    }
    // Along Brighton the west sidewalk is cut into a residential bank.
    if (marker > 6960 && marker < 7170 && !terrain.station) {
      const wall = b.layer(bridge), rail = b.layer(railSteel);
      const span = (u,h,w,d,tint) => wall.beam(pos(0,u,h),pos(8,u,h),w,d,tint);
      span(22.26,.88,.42,1.96,0xa1a39e);
      span(22.26,1.89,.58,.163,0xd0cfbf);
      span(22.26,2.84,.066,.074,steel);
      for (let i=0; i<8; i+=.4) {
        wall.box(...pos(i,22.012,.9),.095,1.79,.124,0x898e88,0,yaw(s+i));
        rail.cyl(...pos(i,22.26,2.38),.027,.91,steel);
      }
      for (const d of [1.5,3.6,6.2]) shrub(b,...pos(d,21.53,.51),.73,1.04,1.73);
    }
  }
  if (hwy?.number === 599 && marker >= 7920 && marker < 8020) {
    const edge = (d,h) => pos(d,-Math.abs(expressway(route,s+d).offset)-hwy.edge-1.2,h);
    for (const k of [0,4]) {
      b.beam(edge(k,.67),edge(k+4,.67),.11,.27,steel);
      b.cyl(...edge(k,.33),.06,.87,0x989992);
    }
  }
  const sodo = route.line === 1 && marker >= 5360 && marker < 5710;
  if (valley || sodo) {
    const u = sodo ? -20.08 : 21.63;
    if (s%24 === 0) {
      b.cyl(...pos(0,u,4.92),.139,10.04,0x75614e);
      b.beam(pos(0,u-1.38,9.38),pos(0,u+1.38,9.38),.14,.14,0x51473b);
      b.cyl(...pos(0,u+.51,8.36),.246,.74,0x89918e);
    }
    for (const v of [-1.16,0,1.16]) {
      const wire = d => pos(d,u+v,9.5-Math.sin((s+d)%24*PI/24)*.34);
      b.beam(wire(0),wire(8),.027,.028,0x313c40);
    }
  }
}

export function roadFurniture(b, side, s, kind) {
  const x = roadCenter(side);
  if (kind === 'median') {
    const edge = x - side * 5.31;
    for (const y of [.33, .84])
      b.beam(groundPoint(s, edge, y), groundPoint(s + 8, edge, y), .056, .07, steel);
    for (let j = 0; j < 8; j += 2) b.cyl(...groundPoint(s + j, edge, .34), .052, 1.1, steel);
  }
  if (kind === 'bank' || kind === 'freeway' || s % 32 !== 0) return;
  const trail = kind === 'trail', loc = x + side * (trail ? .46 : 4.94);
  const h = trail ? 3.54 : 6.45;
  b.cyl(...groundPoint(s, loc, STREET_Y + h / 2), .084, h, steel);
  b.rod(groundPoint(s, loc, STREET_Y + h), groundPoint(s, loc - 1.34 * side, h + .25), .073, steel);
  b.box(...groundPoint(s, loc - side * 1.41, h + .26), .88, .128, .282, white, 0, yaw(s));
}

function sportsField(b, route, s) {
  const side = route.reverse ? -1 : 1;
  b.transform = new T.Matrix4().makeRotationY(yaw(s)).setPosition(...groundPoint(s, MID + side * 44, STREET_Y));
  for (let i = 0; i < 10; i++) b.box(0, .061, (i - 4.5) * 5.2, 37, .14, 5.2, i % 2 ? 0x4f8b49 : 0x599753);
  const chalk = (x, z, w, d) => b.box(x, .145, z, w, .031, d, white);
  chalk(0, 0, 34, .14);
  for (let i = 0; i < 24; i++) b.box(4.9 * Math.sin(i * PI / 12), .146, 4.9 * Math.cos(i * PI / 12),
    1.31, .034, .13, white, 0, i * PI / 12);
  for (const k of [-1, 1]) {
    chalk(k * 17, 0, .14, 49);
    chalk(0, k * 24.5, 34, .14);
    chalk(0, k * 17, 17, .14);
    for (const dir of [-1, 1]) {
      chalk(dir * 8.5, k * 20.75, .14, 7.5);
      b.cyl(dir * 3.45, 1.37, k * 24.5, .092, 2.5, white);
      b.rod([dir * 3.45, .17, k * 25.95], [dir * 3.45, 2.59, k * 24.5], .077, white);
    }
    b.box(0, 2.6, k * 24.5, 7, .16, .16, white);
  }
  b.transform = null;
}

// The cleared site west of Link between S 246th and S 252nd has a
// perimeter service track and a fenced green strip, not another block.
function kentField(b,route) {
  const sign = route.reverse ? -1 : 1;
  const at = (m,x,h=0) => groundPoint(platformAt(route,m),MID+sign*x,STREET_Y+h);
  const rng = random(9855), path = b.layer(asphalt);
  const loop = [[9817,64],[9817,37],[9822,34],[9826,21],[9833,17],[9878,16],
    [9890,22],[9894,42],[9889,51],[9870,52],[9850,47],[9842,38],[9826,36],[9817,37]];
  for (let i=1; i<loop.length; i++) {
    const [a,u] = loop[i-1], [c,v] = loop[i];
    path.beam(at(a,u,.033),at(c,v,.033),2.44,.087,0xb2a17a);
    for (const k of [-1,1])
      path.beam(at(a,u+k*.72,.081),at(c,v+k*.72,.081),.31,.018,0xc7b895);
  }
  for (let m=9810; m<9898; m+=4) {
    for (const x of [12.1,57.6]) {
      if (x>50 && Math.abs(m-9817)<5) continue;
      b.cyl(...at(m,x,.73),.06,1.47,steel);
      for (const h of [.51,1.42]) b.beam(at(m,x,h),at(m+4,x,h),.049,.051,steel);
      shrub(b,...at(m,x-1.22,.42),1.29,.66+rng(),1.16+2*rng(),rng()<.44);
    }
    for (let i=0;i<8;i++) verge(b,...at(m+3.77*rng(),22+11*rng()),rng());
  }
  for (const x of [16,26,38,46,57]) tree(b,...at(9901,x),6.4+rng()*4,rng());
}

export function localFeatures(b, route, start, end, guides, crossings) {
  const at = (anchor, draw) => {
    const s = route.geo.outbound(anchor);
    if (s >= start && s < end) draw(s);
  };
  for (const {s,position,headingY,span,signs} of guides)
    if (s >= start && s < end) gantry(b,position,headingY,span,signs);
  const north = platformAt(route,2116);
  if (north >= start && north < end) overInterstate(b,route,north,'N 92nd St',true);
  for (const {s,name,other,frontage:turnout,shortSide,through,wide,station,under} of crossings) {
    if (!name || s < start || s >= end) continue;
    const drop = freewayDrop(route,s);
    if (drop > 6) overInterstate(b,route,s,name,through,wide);
    if (name==='NE 145th St') continue;
    if (drop < -6 && turnout!==undefined) underInterstate(b,route,s);
    if (drop < -6 && turnout!==undefined && !through && expressway(route,s).number !== 599) {
      // Continue the far end under the freeway to the local frontage,
      // except where the full Interurban Avenue is already modeled.
      const road = b.layer(asphalt), x = MID+turnout;
      const point = (v,u,h) => groundPoint(s+v,x+u,STREET_Y+h);
      road.beam(point(-14,0,-.036),point(14,0,-.036),7.62,.18,roadColor);
      for (const k of [-1,1]) {
        road.beam(point(k*5,0,.072),point(k*14,0,.072),.14,.026,0xeabc52);
        b.beam(point(-14,k*4.36,-.082),point(14,k*4.36,-.082),1.26,.41,concrete);
      }
    }
    for (const k of [-1,1]) {
      const kind = frontage(route,s,k);
      if (kind === 'freeway' || k === shortSide) continue;
      // At a T-junction the sidewalk ends at the near stop bar.
      const half = wide ? 10 : 6;
      const near = kind==='street' && frontage(route,s+k*(half+1),k)!=='street';
      const mark = s+(near ? -k : k)*(half+.31), u = roadCenter(k), angle = yaw(mark) + (k < 0 ? PI : 0);
      const edge = u+k*5.04;
      const first = (k > 0) !== route.reverse;
      const label = first || !other ? name : other;
      // roadSurface paints the approaches. Only extend the station
      // sidewalks across the cross street, following its slope and bend.
      if (station && kind!=='trail') for (const offset of wide ? [-6.97,6.97] : [-6.97]) {
        const stripe = (d,x) => groundPoint(s+d,x,(under ? STREET_Y : crossingHeight(x))+.018);
        const center = u+k*offset;
        for (let d=2.5-half; d<half-2; d++)
          b.beam(stripe(d,center-1.1),stripe(d,center+1.1),.5,.021,white);
      }
      if (kind === 'trail' || kind === 'bank') {
        b.cyl(...groundPoint(mark,edge,1.77),.081,4.01,steel);
        streetBlade(b,label,...groundPoint(mark-k*.13,edge,3.41),angle);
        continue;
      }
      b.cyl(...groundPoint(mark,edge,2.88),.104,6.18,steel);
      signalArm(b,groundPoint(mark,edge,5.84),groundPoint(mark,u-k*4.08,5.84),label,[5.52,8.53]);
      if (kind === 'median' || kind === 'busway')
        streetBlade(b,kind === 'median' ? 'MLK Jr Way S' : 'SODO Busway',
          ...groundPoint(mark,edge-k*.23,5.04),angle-PI/2);
    }
  }
  if (route.line === 1) {
    const field = platformAt(route,9855);
    if (field >= start && field < end) kentField(b,route);
  } else {
    const [x,,z] = downtownFreeway(route);
    at(freewayCrossing(route), () => {
      gantry(b,[x+6,STREET_Y+.115,z+111],0,11.57,[
        {shield:5,direction:'NORTH',lines:['Vancouver BC']},
        {exit:'164B',lines:['Edgar Martinez Dr'],turn:1}
      ]);
      gantry(b,[x-6,STREET_Y+.115,z-67],PI,11.57,[
        {shield:5,direction:'SOUTH',lines:['Tacoma','Portland']},
        {exit:'164',shield:90,lines:['Bellevue','Spokane'],turn:1}
      ]);
    });
    const field = platformAt(route,9612);
    if (field >= start && field < end) sportsField(b,route,field);
    const creek = platformAt(route,9851);
    if (creek >= start && creek < end) bearCreekTrail(b,route);
  }
}

// Form the side and roof flutes in one shared sheet, not overlapping
// panels. Flat normals keep each angled fold visible in grazing light.
function containerBody() {
  const shell = new T.BoxGeometry(2.4, 2.72, 12, 1, 1, 160).toNonIndexed();
  const p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const fold = Math.round((z + 6) / .075) % 4;
    if (fold === 1 || fold === 2)
      p.setXYZ(i, x * .96, y > 0 ? y - .038 : y, z + (fold === 1 ? -.033 : .033));
  }
  shell.computeVertexNormals();
  return keep(shell);
}

const container = containerBody(), iron = 0x343638;
const freightWheel = keep(new T.LatheGeometry([
  [0, -.09], [.45, -.09], [.45, -.07], [.425, -.054], [.425, .071],
  [.35, .071], [.307, .019], [.174, .019], [.15, .119], [0, .119]
].map(p => new T.Vector2(...p)), 16).rotateZ(-PI / 2));
const yardStart = 5530, yardEnd = 5694, freightPitch = 13.25;
const loads = [0xd4472c, 0x1a61a0, 0x316dae, 0x9e4632, 0xb87142, 0xc7c7bb,
  0x3c777d, 0xac4e36, 0xb98b58, 0x296694, 0x1c5994, 0xc84228];

export function freightContainer(b, paint, center = 1.36) {
  const latch = 0x929a9b;
  b.add(container, 0, center, 0, 1, 1, 1, paint);
  // Doors and locking rods at one end, pressed steel at the other.
  for (const k of [-1, 1]) {
    b.box(k * .555, center, 6.013, 1.08, 2.49, .041, paint);
    for (const u of [.2, .95]) {
      b.cyl(k * u, center, 6.06, .024, 2.55, latch);
      b.box(k * u, center - .51, 6.092, .28, .04, .042, iron);
    }
    for (const y of [-.91, 0, .91]) b.box(k * 1.092, center + y, 6.09, .19, .099, .045, latch);
    for (let j = 0; j < 4; j++) b.box(k * (.14 + j * .27), center, -6.018, .129, 2.6, .065, paint);
  }
}

function containerCar(b, paint, frame) {
  const axle = 0x24282d;
  const wheels = b.layer(railSteel);
  freightContainer(b, paint, 2.68);
  b.box(0, 1.152, 0, 2.62, .214, 12.68, frame);
  b.box(0, .92, 0, .43, .265, 12.68, iron);
  for (const k of [-1, 1]) {
    b.box(0, .92, k * 6.38, .26, .19, .36, axle);
    b.box(0, .92, k * (freightPitch / 2 - .086), .38, .24, .184, iron);
    // Corner posts, lifting sockets, top rails and twist locks.
    const x = k * 1.17;
    for (const y of [1.36, 4.01]) {
      b.box(x, y, 0, .106, .102, 12.1, paint);
      b.box(0, y, k * 6.028, 2.36, .102, .107, paint);
    }
    for (const z of [-6, 6]) {
      b.box(x, 2.68, z, .123, 2.68, .168, paint);
      b.box(x, 1.287, z, .2, .087, .235, iron);
      for (const y of [1.37, 4]) {
        b.box(x, y, z, .143, .143, .203, paint);
        b.box(k * 1.244, y, z, .009, .061, .092, iron);
      }
    }
    // Deep side sills taper up over the two bogies.
    const sill = k * 1.233;
    b.box(sill, .897, 0, .148, .36, 5.95, frame);
    b.box(sill, .71, 0, .175, .052, 5.98, iron);
    for (const end of [-1, 1]) {
      b.beam([sill, .87, end * 2.94], [sill, 1.09, end * 3.88], .145, .32, frame);
      b.box(sill, .91, end * 2.63, .205, .422, .084, frame);
      b.box(k * 1.319, 1.16, end * 5.74, .023, .091, .39, 0xf7c052);
    }
    b.box(k * 1.314, .98, -.94, .017, .17, .56, 0xddd7be);

    const truck = k * 4.68;
    b.box(0, .908, truck, 1.82, .3, .65, axle);
    for (const end of [-1, 1]) {
      const z = truck + end * .87;
      b.cyl(0, .502, z, .093, 2.04, axle, 0, 0, PI / 2);
      for (const side of [-1, 1]) {
        wheels.add(freightWheel, side * .72, .502, z, 1, 1, 1, iron, 0, side < 0 ? PI : 0);
        b.cyl(side * 1.014, .502, z, .141, .133, 0x625a50, 0, 0, PI / 2);
        b.beam([side, .51, z], [side, .828, truck + end * .46], .15, .188, iron);
      }
    }
    for (const side of [-1, 1]) {
      b.box(side, .839, truck, .169, .157, 1.11, iron);
      b.box(side, .386, truck, .203, .144, .72, iron);
      b.box(side, .61, truck, .155, .39, .52, axle);
      for (let j = 0; j < 4; j++) b.box(side, .487 + j * .078, truck, .19, .035, .49, steel);
    }
  }
}

export function freightYard(b, route, s) {
  const marker = route.geo.outbound(s + 28);
  if (marker < yardStart || marker >= yardEnd) return;
  const side = route.reverse ? -1 : 1;
  const bed = MID + side * 27.5, rails = b.layer(railSteel);
  b.layer(ballast).beam(groundPoint(s, bed, -.15), groundPoint(s + 8, bed, -.15), 9.7, .18, 0x635e56);
  for (const dist of [25, 30]) {
    const x = MID + side * dist;
    for (const dir of [-1, 1]) {
      const rail = x + dir * .72;
      b.beam(groundPoint(s, rail, .02), groundPoint(s + 8, rail, .02), .115, .061, 0x724e38);
      rails.beam(groundPoint(s, rail, .059), groundPoint(s + 8, rail, .059), .092, .036, 0xb5b5a9);
    }
    for (let i = 0; i < 8; i++) b.box(...groundPoint(s + i, x, -.033), 2.29, .06, .22, 0x867568, 0, yaw(s + i));
  }
  // Close both sidings on their final rendered tie, clear of the
  // loading court and the Lander crossing in either direction.
  if (marker < yardStart + 8 || marker >= yardEnd - 8) {
    const end = marker < yardStart + 8 ? -1 : 1, a = s + 4 + side * end * 3;
    for (const dist of [25, 30]) {
      const offset = MID + side * dist;
      b.box(...groundPoint(a, offset, .49), 2.31, 1.01, .34, steel, 0, yaw(a));
      b.box(...groundPoint(a, offset, .94), 2.48, .36, .49, 0xc94a33, 0, yaw(a));
    }
    return;
  }
  // Only the span containing a car's center owns it. Keep the same loads
  // on the west siding when the route reverses and stream boundaries shift.
  for (const [i, paint] of loads.entries()) {
    const at = platformAt(route, yardStart + 9 + i * freightPitch);
    if (at < s || at >= s + 8) continue;
    const car = b.layer(paintedSteel);
    car.transform = new T.Matrix4().makeRotationY(yaw(at) + (route.reverse ? 0 : PI))
      .setPosition(...groundPoint(at, MID + 30 * side));
    containerCar(car, paint, i % 5 < 2 ? 0x428293 : 0xc69c5e);
    car.transform = null;
  }
}
