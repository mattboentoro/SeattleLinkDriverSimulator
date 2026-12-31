import { PI, Parts, panel, point, stairs, yaw } from './gfx.js';
import { MID, STREET_Y } from './roads.js';
import { stationCover, stationFrame } from './district-roads.js';
import { glazing, masonry, paintedSteel, stationGlass } from './surfaces.js';
import { bench, columnHardware, downspout, stripLight } from './station-details.js';
import { eastSidePlatforms, raisedIsland } from './east-stations.js';

const graphite = 0x263c49, silver = 0xb8c8ce, white = 0xf3f4ed, buff = 0xd7bb91, red = 0xe64a2d, concrete = 0xbcbdb4;

export function bellevuePortal(top, walls, s, entrance, route) {
  const downtown = route.geo.outbound(s) > 7100;
  const inside = entrance ? 1 : -1;
  const pos = (x, h, z = 0) => point(s + inside * z, MID + x, h);
  top.box(...pos(0,7.11),22,1.34,2.3,downtown ? buff : 0xc6cec6,0,yaw(s));
  top.box(...pos(0,6.53,-1.16),14,.24,.23,graphite,0,yaw(s));
  top.box(...pos(0,7.82),22.5,.19,2.7,white,0,yaw(s));
  for (const k of [-1,1]) {
    const wall = walls[k], edge = k * 6.75;
    wall.box(...pos(k*8.77,3.05),4.54,7.14,2.22,downtown ? buff : silver,0,yaw(s));
    wall.beam(pos(edge,0,-1.15),pos(edge,6.44,-1.15),.35,.43,graphite);
    wall.beam(pos(edge,4.96,-1.19),pos(edge-k*1.38,6.41,-1.19),.38,.43,graphite);
    if (!downtown) {
      // Flare into the park bank beyond the north foot crossing at East Main.
      for (let i = 0; i < 5; i++) {
        const u = 7.13 + i * .36 + .04 * i * i, h = 6.63 - i * 1.12;
        const z = -1.76-i*1.25, angle = yaw(s)-inside*k*Math.atan((.36+.08*i)/1.25);
        wall.box(...pos(u*k,h/2-.1,z),.56,h,1.54,0xc9c6b4,0,angle);
        wall.box(...pos(u*k,h-.05,z),.73,.18,1.57,white,0,angle);
      }
    }
  }
}

function cover(frame, build) {
  const root = stationCover(frame);
  const up = new Parts(root,paintedSteel,true), windows = new Parts(root,stationGlass);
  build(up, windows);
  up.finish();
  windows.finish();
}

function downtown(frame, b, h, name) {
  for (const k of [-1,1]) {
    const wall = 9.36*k;
    cover(frame, (up, windows) => {
      for (let i = 0; i < 11; i++) {
        const z = -40 + i*4;
        up.box(wall,h+2.89,z,1.05,6.68,3.97,buff);
        for (const y of [1.24,2.63,4.02,5.41]) up.box(8.82*k,h+y,z,.055,.044,3.98,0x9c866c);
      }
      up.box(6.99*k,h+4.98,4,4.33,.28,65.5,0x7e939d,0,0,-k*.075);
      up.box(4.82*k,h+5.13,4,.18,.42,65.81,graphite);
      stripLight(up,5.07*k,h+4.9,4,65.38);
      for (const z of [-20,28]) downspout(up,8.36*k,h+.523,z,h+4.67);
      for (let z = -28; z <= 36; z += 2) {
        up.box(7*k,h+4.83,z,4.28,.19,.115,graphite,0,0,-k*.075);
        if (z % 4) continue;
        up.box(8.54*k,h+2.62,z,.19,4.24,.23,silver);
        columnHardware(up,8.54*k,h+.523,z,h+3.4);
        up.beam([8.54*k,h+3.4,z],[5.15*k,h+4.9,z],.14,.15,graphite);
        if (z < -20 || z >= 36) continue;
        windows.box(8.76*k,h+2.58,z+2,.064,4.02,3.93,0xc1e5f2);
        for (const y of [1.35,2.43,3.55,4.54]) up.box(8.71*k,h+y,z+2,.09,.078,4,0x657c82);
        up.beam([8.73*k,h+1.3,z],[8.73*k,h+3.55,z+4],.033,.053,white);
      }
      stairs(up,10.42*k,-32,7.47,2.38,1,h+.53);
      up.box(10.46*k,h+4.04,-39,3.35,7.99,8.3,buff);
      up.box(11.91*k,h+5.67,-29,.12,4.39,11.12,0x59899a);
      for (let z = -34; z < -23; z += 2) up.box(11.99*k,h+5.67,z,.14,4.55,.12,silver);
    });
    for (const z of [-17,4,27]) bench(b,7.85*k,h+.523,z);
    b.box(7.95*k,h+1.58,14,.56,2.07,.94,0xacc144);
    b.box(7.66*k,h+1.66,14,.075,.88,.52,0x304a59);
    // Glass elevator and stairs to the lower east entrance on 112th.
    b.layer(glazing).box(10.49*k,h-3.02,35,3.62,10.27,4.96,0x598090);
    b.box(10.49*k,h+2.22,35,4.12,.28,5.37,graphite);
    for (const x of [8.78,10.5,12.2]) b.box(x*k,h-3.02,37.54,.16,10.26,.18,silver);
    stairs(b,10.49*k,32.47,h+.53+11.56,2.42,-1,-11.56);
    b.box(10.43*k,h+.32,37.9,3.74,.31,2.71,concrete);
  }
  b.box(0,-11.88,30,26,.58,25,0xc0b8a2);
  b.box(0,h-4.72,37,14.63,6.49,3.26,buff);
  b.box(0,-9.82,38.68,12.84,3.76,.17,0x537185);
  for (let i = -6; i <= 6; i += 1.5) b.box(i,-9.84,38.81,.095,3.84,.14,silver);
  b.box(0,-7.78,39.89,21.42,.23,2.97,graphite);
  panel(frame,name,0,-7.04,38.67,6.04,1.23);
  cover(frame, (up, windows) => {
    // The entrance is above both tracks at the tunnel mouth, not at
    // platform height. Branching columns carry the folded glass roof.
    up.box(0,h+7.49,-42.95,23.84,1.04,21,0xd1c7af);
    up.box(0,h+7.99,-42.95,23.91,.105,21.1,0xe1d8c8);
    up.box(0,h+8.61,-32.41,17.37,.08,.084,graphite);
    windows.box(0,h+8.35,-32.41,17.37,.64,.065,0x82c6cf);
    for (const k of [-1,1]) {
      const tip = 11.8*k;
      for (let i = 0; i < 6; i++) {
        const x = k*(i+.5)*1.96;
        const y = h+15.22-(i+.5)*.41;
        windows.box(x,y,-39,2.01,.1,28,0x8ed0e4,0,0,-k*.206);
        up.box(x+k*.98,y-.205,-39,.088,.19,28.4,graphite);
      }
      for (let z = -53; z <= -25; z += 2) {
        up.beam([0,h+15.22,z],[tip,h+12.76,z],.13,.19,graphite);
        if ((z+51)%8) continue;
        const foot = [7.95*k,h+10.6,z];
        const footY = z > -32 ? .5 : 7.9;
        up.cyl(7.95*k,h+(10.6+footY)/2,z,.167,10.6-footY,graphite);
        for (const dz of [-2,2]) {
          up.rod(foot,[tip,h+12.71,z+dz],.106,graphite);
          up.rod(foot,[2.48*k,h+14.6,z+dz],.129,graphite);
        }
      }
    }
    up.box(0,h+15.26,-39,.22,.26,28.47,graphite);
    up.cyl(0,h+13.73,-43,.063,2.87,graphite);
    up.cyl(0,h+12.53,-43,3.12,.81,0xf9ca64);
    for (const y of [12.09,12.97]) up.cyl(0,h+y,-43,3.17,.09,graphite);
  });
}

function wilburton(frame, b, h, name) {
  const entries = [-22,20];
  raisedIsland(frame,b,h,entries,true);
  b.box(0,.06,0,26,.24,79,0xc3c1b0);
  for (const z of entries) {
    b.layer(glazing).box(0,3.88,z,8.6,7.53,9.4,0x486876);
    for (const k of [-1,1]) {
      b.box(4.39*k,2.15,z,.31,4.02,9.74,red);
      b.box(5.52*k,4.32,z,3.51,.31,11.48,red);
      stripLight(b,6.32*k,4.06,z,10.98);
      b.box(4.58*k,1.84,z,.125,3.39,6.02,0x375667);
      for (const v of [-2.85,-1.45,0,1.45,2.85]) b.box(4.67*k,1.84,z+v,.092,3.45,.084,silver);
      panel(frame,name,4.84*k,3.72,z,4.63,.98,k*PI/2);
      for (const t of [-4,-2,0,2,4]) b.box(4.74*k,3.92,z+t,.116,7.55,.14,silver);
      for (const t of [-4.94,4.94]) b.box(6.69*k,2.09,z+t,.22,4.26,.22,red);
    }
  }
  stairs(b,-3.27,15,7.41,2.42,-1,.19);
  // Four mirrored fins around the light column on the eastern forecourt.
  b.box(-10.4,.32,-26,1.52,.32,1.52,graphite);
  for (const angle of [PI/4,-PI/4]) {
    b.layer(glazing).box(-10.4,6.56,-26,1.77,12.16,.18,0xb8d0d4,0,angle);
    for (const k of [-1,1]) for (let i=0; i<16; i++) {
      b.box(-10.4+k*.64,.86+.76*i,-26-k*Math.sin(angle)*.91,.063,.737,.195,
        [0x88baca,0xe9f4ed,0xbcd4d3,0x8db3b9][i%4],0,angle);
    }
  }
}

export function bellevuePlatform(root, route, stop, name) {
  const frame = stationFrame(root,route,stop), b = new Parts(frame,masonry,true);
  const h = route.height(stop.s) - STREET_Y;
  if (stop.code === 57) eastSidePlatforms(frame,b,h,stop,name);
  if (stop.code === 58) downtown(frame,b,h,name);
  if (stop.code === 59) wilburton(frame,b,h,name);
  b.finish();
}
