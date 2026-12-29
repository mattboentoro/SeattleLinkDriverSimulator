import { PI, Parts, glass, lit, panel, stairs } from './gfx.js';
import { bridgeCover, stationCover } from './district-roads.js';
import { SOUTH_BELLEVUE, STREET_Y, stationCrossings } from './roads.js';
import { tree, shrub } from './vegetation.js';
import { bridge, glazing, masonry, railSteel } from './surfaces.js';
import { trailBridge, streetEntry } from './overpasses.js';
import { starLakePassage } from './extension-stations.js';
import { northgateHall } from './northgate.js';
import { pinehurstStation } from './pinehurst.js';

const silver = 0xb7c4ca, steel = 0x394d58, white = 0xeeefe9, amber = 0xe7a532, concrete = 0xb8b9b4;

// Roof profile, fascia, vertical circulation and (where elevated) the two
// entry centers. Offsets are in the fixed outbound platform frame.
const platforms = {
  'Lynnwood City Center': ['wing',0xf1ae85,0x336891,[-21,26]],
  'Mountlake Terrace': ['wing',0x9bbcb8,0xb44634,[-10,24]],
  'Shoreline North/185th': ['blade',0x83b9b4,0xe57a37],
  'Shoreline South/148th': ['wing',0xf1bc2c,0xe7b027,[-25,25]],
  Pinehurst: ['pinehurst',silver,0x138bb8],
  Northgate: ['glassHall',silver,0x567783,[-32,21]],
  Stadium: ['cable',0xa63839,steel],
  SODO: ['cable',0xa13637,steel],
  'Mount Baker': ['hall',0x657881,0x9d4f39,[-24,21]],
  'Columbia City': ['arc',0x516270,0x965e4c],
  Othello: ['arc',silver,0x555961],
  'Rainier Beach': ['arc',0x72a4b0,0x384d5a],
  'Kent Des Moines': ['clerestory',0xe9edeb,0x3f686a,[-23,23]],
  'Star Lake': ['clerestory',0xe9e4d4,0xb07143,[-24,26]],
  'Federal Way Downtown': ['clerestory',0x739497,0x41515a,[-25,21]],
  'Judkins Park': ['wing',0xb4ac7d,0x596b53],
  'Mercer Island': ['wing',0xb4c8cf,0x954e41],
  'South Bellevue': ['fold',0x9fb748,0xbba249,[-20.5,21]],
  'Spring District': ['blade',0xd1dbda,0x46616c],
  BelRed: ['lattice',0x9baf51,0x768838],
  'Overlake Village': ['blade',0x718c94,0xdaca3c],
  'Redmond Technology': ['wing',0xb5c3cd,0x526e7f],
  'Marymoor Village': ['fold',0xa7b2b8,0xbc683f],
  'Downtown Redmond': ['fold',0x5d9dba,0xb36e47,[-21,24]]
};

function roofSpans(stop, profile) {
  if (stop.ramp) return [[2,36]];
  if (stop.name === 'Mercer Island') return [[-12,8]];
  if (stop.name === 'Judkins Park') return [[-35,-9],[-8,14]];
  if (stop.name === 'Spring District') return [[-39,-26],[19,39]];
  if (stop.name === 'Shoreline North/185th') return [[-15,15]];
  if (profile === 'arc') return [[-34,-23],[-17,17],[23,34]];
  if (profile === 'cable') return [[-36,-4],[4,36]];
  if (profile === 'clerestory') return [[-35,-1],[1,35]];
  return [[-35,-12],[-11.75,11.75],[12,35]];
}

function bench(b,x,h,z) {
  b.box(x,h+1,z,.51,.12,2.31,0x506876);
  for (const k of [-1,1]) b.box(x,h+.76,z+k*.9,.31,.44,.15,steel);
}

function gate(b,x,h,z,accent) {
  b.box(x,h+.99,z,.32,1.1,.27,steel);
  b.box(x,h+1.63,z,.43,.56,.32,amber);
  b.box(x,h+1.7,z,.32,.25,.34,0x26394a);
  b.box(x,h+1.99,z,.35,.073,.28,accent);
}

function elevatedEntry(frame,b,h,stop,accent,ends,name,icon) {
  const sidePlatforms = stop.side === 1, bellevue = stop.name === 'South Bellevue';
  const cross = bellevue ? SOUTH_BELLEVUE.entries[1][1] : stationCrossings[stop.name]?.[0];
  const path = new Parts(stationCover(frame),lit,true);
  for (const k of [-1,1]) {
    if (bellevue) {
      b.box(k*8.04,.03,-25,5.74,.093,23,0xbdbdb4);
      b.box(k*8.04,.03,17,5.74,.093,39,0xbdbdb4);
    }
    for (let z = -39; z <= 39; z+=3) {
      if (bellevue && Math.abs(z)>33) continue;
      if (cross !== undefined && Math.abs(z-cross) < 7.5 || ends.some(end => Math.abs(z-end) < 7.5)) continue;
      if (!bellevue) b.box(k*8.04,.03,z,5.74,.093,2.97,0xbdbdb4);
      b.box(k*10.49,.095,z,.36,.17,3,0xe1decf);
      if (z%9 || stop.name === 'Mountlake Terrace' && z < -17) continue;
      b.box(k*9.28,.18,z,1.96,.36,3.74,0x909186);
      b.box(k*9.28,.4,z,1.76,.16,3.54,0x648047);
      tree(path,k*9.28,.47,z,4.2+.02*Math.abs(z),.5+.009*z);
      shrub(path,k*9.28,.69,z,1.04,.56,1.96);
    }
    if (stop.name === 'Downtown Redmond' || bellevue) {
      for (let i = -6; i <= 6; i++) {
        if (bellevue) {
          const x = 5.93*k, z = i*6;
          b.box(x,h-.47,z,.14,.89,5.99,0xb3a680);
          path.box(x,h+.49,z,.13,1.03,5.98,i%3 ? 0xd97127 : 0xd5992f);
          for (let j=-2; j<=2; j++) {
            const v = z+j*1.2;
            path.box(x+k*.079,h+.49,v,.047,1.04,.074,steel);
            path.beam([x+k*.099,h,v-.47],[x+k*.099,h+1,v+.47],.07,.138,
              (i+j)%3 ? 0xa84421 : 0x759226);
          }
          path.box(x,h+1.04,z,.18,.084,6,steel);
        } else {
          b.box(5.85*k,h-.54,i*6,.12,.85,5.91,0x994e37);
          path.layer(glass).box(5.82*k,h+1.54,i*6,.087,2.71,5.87,0x83adcc);
          for (const y of [1.42,2.94]) path.box(5.82*k,h+y,i*6,.12,.09,6,steel);
          path.box(5.82*k,h+1.47,i*6-2.93,.096,2.96,.11,white);
        }
      }
    }
  }
  path.finish();
  for (const z of ends) {
    const core = sidePlatforms ? 6.48 : 4.56;
    b.box(0,.026,z,21.78,.124,13,0xc1bfaf);
    b.box(0,(h-1.7)/2,z,2*core,h-1.7,7.7,0x456173);
    for (const k of [-1,1]) {
      const x = k*core;
      b.box(x,5.29,z,.27,3.11,7.83,accent);
      b.box(x+k*.8,3.88,z,3.12,.21,8.79,accent);
      b.box(x,2.93,z,.33,1.32,7.62,steel);
      for (let j = -3; j <= 3; j++) {
        b.box(x+k*.08,1.18,z+j*1.21,.15,2.35,.099,silver);
        b.box(x+k*.14,5.41,z+j*1.21,.13,2.81,.12,silver);
      }
      for (const end of [-1,1]) b.box(x,3.68,z+end*3.91,.54,7.3,.3,accent);
      panel(frame,icon,x+k*.18,2.96,z+k*3,1.08,1.08,k*PI/2);
      panel(frame,name,x+k*.18,2.96,z-k*.64,5.95,1.12,k*PI/2);
      for (const pos of [-4.62,4.62]) b.cyl(k*9.62,.61,z+pos,.091,1.17,steel);
    }
    const dir = Math.sign(z);
    stairs(b,3.59*dir,z+dir*3.86,h-2.25,2.04,dir,.07);
    for (const k of sidePlatforms ? [-1,1] : [dir]) {
      const x = (sidePlatforms ? 9.14 : 7.15)*k;
      const lift = new Parts(stationCover(frame),masonry,true);
      lift.box((x+k*core)/2,h-2.41,z,Math.abs(x)-core+.15,.34,4.3,silver);
      for (const end of [-1,1]) lift.box((x+k*core)/2,h-3.51,z+end*2.04,Math.abs(x)-core,.1,.16,steel);
      lift.box(x,(h+3.35)/2,z,2.94,h+3.35,4.43,accent);
      lift.layer(glazing).box(x+k*1.49,(h+3.31)/2,z,.074,h+2.9,3.72,0x548090);
      lift.box(x,h+3.55,z,3.55,.31,5.1,silver);
      for (const u of [-1.8,0,1.8]) lift.box(x+k*1.56,(h+3.26)/2,z+u,.1,h+3.26,.13,white);
      for (let y = 1; y < h+3.21; y += 1.57) lift.box(x+k*1.56,y,z,.09,.083,3.82,white);
      lift.finish();
    }
  }
}

function shelter(frame,h,x,profile,fascia,start,end) {
  const b = new Parts(stationCover(frame),railSteel,true), panes = b.layer(glass);
  const middle = (start+end)/2, length = end-start, side = Math.sign(x);
  const cable = profile === 'cable', glazed = ['arc','blade','lattice'].includes(profile);
  const bays = Math.max(2,Math.round(length/6)), step = length/bays;
  const z = i => start+i*step, outer = x+1.37*side;
  const ridge = profile === 'fold' ? 4.96 : profile === 'arc' ? 4.79 : 4.36;
  const slope = profile === 'fold' ? -.27 : profile === 'arc' ? -.19 : .16;
  const edge = ridge + 2.04*slope;
  const post = cable || profile === 'arc' ? 0x253943 : steel;
  for (const k of [-1,1]) {
    const u = x+1.03*k, y = (ridge+edge)/2;
    (glazed || cable ? panes : b).box(u,h+y,middle,2.1,.104,length,
      glazed ? 0xa3c8c9 : cable ? 0xd9eeee : 0xd5d8d4,0,0,k*Math.atan(slope));
    b.box(x+k*2.06,h+edge,middle,.15,.23,length+.15,fascia);
    b.box(x+k*1.69,h+edge-.16,middle,.12,.078,length,0xfff8d4);
    for (let i = 0; i <= bays*3; i++)
      b.box(u,h+y,z(i/3),2.14,.144,.098,cable ? fascia : silver,0,0,k*Math.atan(slope));
    if (profile === 'clerestory') {
      b.layer(glazing).box(x+.72*k,h+4.71,middle,.1,.82,length,0x83a5b5);
      b.box(x+.59*k,h+5.18,middle,1.23,.16,length+.57,white,0,0,k*.088);
    }
    if (profile === 'lattice') for (let i = 0; i < bays; i++) {
      b.beam([x,h+ridge,z(i)],[x+2*k,h+edge,z(i+1)],.14,.096,fascia);
      b.beam([x,h+ridge,z(i+1)],[x+2*k,h+edge,z(i)],.14,.096,fascia);
    }
  }
  b.box(x,h+ridge,middle,.25,.27,length+.31,post);
  for (let i = 0; i <= bays; i++) {
    const v = z(i);
    if (cable) {
      for (const k of [-1,1]) {
        const u = x+1.08*k;
        b.box(u,h+3.11,v,.16,5.24,.18,post);
        for (const dir of [-1,1]) {
          if ((i === 0 && dir < 0) || (i === bays && dir > 0)) continue;
          b.beam([u,h+5.65,v],[x+k*2,h+edge,v+step*.5*dir],.069,.066,0xe3c77e);
        }
      }
    } else {
      const top = ridge+Math.abs(outer-x)*slope;
      b.box(outer,h+(top+.51)/2,v,.17,top-.51,.2,post);
      for (const k of [-1,1])
        b.beam([outer,h+3.45,v],[x+k*2,h+edge-.05,v],.127,.172,silver);
    }
    if (i === bays) continue;
    const screen = x+side*1.78, center = v+step/2;
    if (side || i%3 === 1) {
      panes.box(screen,h+1.89,center,.064,2.63,step-.05,0x90c5d2);
      b.box(screen,h+1.08,center,.097,.081,step,silver);
      b.box(screen,h+3.2,center,.123,.12,step,post);
      if (profile === 'arc' || profile === 'blade') {
        for (let j = 0; j < 4; j++) b.box(screen,h+1.91,v+step*j/4,.091,2.63,.083,post);
      }
    }
  }
  b.finish();
}

function bakerHall(frame,h) {
  for (const k of [-1,1]) {
    const b = new Parts(stationCover(frame),lit,true), panes = b.layer(glass);
    const x = 9.18*k;
    panes.box(x,h+3.79,0,.086,6.97,58,0x92b8c1);
    panes.box(x/2,h+7.77,0,9.33,.08,59,0x91bace,0,0,-k*.109);
    for (const z of [-24,21]) for (const end of [-1,1])
      b.box(x,h*.5+2.85,z+end*4.61,.85,h+5.7,4.7,0xad6249);
    for (let y = 1.3; y <= 7.3; y += 1.19) b.box(x,h+y,0,.18,.136,59,steel);
    for (let i = -12; i <= 12; i++) {
      const z = i*2.45;
      b.box(x,h+3.54,z,.18,7.55,.17,steel);
      b.beam([0,h+8.27,z],[x,h+7.26,z],.15,.26,steel);
      if (i%3 === 0) b.beam([x,h+4.82,z],[k*5,h+7.66,z],.16,.17,silver);
    }
    b.box(6.94*k,h+4.48,0,.28,.28,58,steel);
    for (const z of [-28,-14,0,14,28]) b.box(6.94*k,h+6.09,z,.13,3.29,.13,steel);
    b.finish();
  }
}

// The lid, stairwells, lights and lifts share a cutaway so neither bank
// ever retains half a bridge. Both stopping marks are outside the lid.
function springPlaza(frame,h,name) {
  const deck = .15, platform = h+.53, rise = deck-platform, half = 11;
  const plaza = bridgeCover(frame);
  const center = new Parts(plaza,bridge,true);
  center.box(0,deck-.39,0,11.48,.78,2*half,0xc9c8bf);
  for (let i = -10; i <= 10; i+=2) center.box(0,deck+.005,i,11.46,.018,.039,0x918f85);
  for (const s of [-1,1]) {
    const end = half*s;
    center.box(0,deck-.54,end,11.45,.59,.41,0x78858c);
    for (const y of [.5,1.15]) center.box(0,deck+y,end,11.46,.078,.068,steel);
    for (let i = -5; i <= 5; i++) center.box(i,deck+.58,end,.074,1.19,.074,steel);
    for (const k of [-1,1]) center.box(k*3.45,deck-.86,end-s*.43,2.7,.07,.22,0xfff5db);
  }
  center.finish();
  for (const side of [-1,1]) {
    const b = new Parts(plaza,masonry,true);
    const entry = stationCover(plaza), upper = new Parts(entry,masonry,true);
    const x = 7.47*side, dir = -side, z = dir*1.5;
    const wellEnd = dir*half, landing = (z-wellEnd)/2;
    b.box(x,deck-.4,landing,3.54,.8,Math.abs(z+wellEnd),0xc9c8bf);
    b.box(side*12.8,deck-.4,0,7.18,.8,2*half,0xc9c8bf);
    b.box(side*9.4,(deck+platform)/2,0,.44,rise,2*half,0xbdbab0);
    for (const v of [-half+.54,0,half-.54]) {
      b.box(side*5.58,(deck+platform)/2,v,.44,rise,.54,0xa1a7a7);
      if ((v-z)*dir < 0) b.box(side*7.3,deck-.79,v,3.88,.42,.68,0xb2b6b2);
    }
    // The stair head is flush with the plaza edge, the toe with the
    // platform, with an open well rather than a slab through the steps.
    stairs(b,x,z,rise,2.24,dir,platform);
    for (const k of [-1,1]) {
      const edge = x+k*1.39;
      b.box(edge,deck-.39,(z+wellEnd)*.5,.54,.78,Math.abs(wellEnd-z),0xc9c8bf);
    }
    b.beam([x,deck-.25,z],[x,platform-.25,z+dir*rise*1.63],2.15,.26,0x989e9b);
    const door = z-dir*2.42, lift = side*9.83;
    b.box(lift,(deck+platform)/2,door,2.26,rise,3.57,0x6c8188);
    b.layer(glazing).box(lift-side*1.15,(deck+platform)/2,door,.12,rise,3.24,0x688899);
    upper.box(lift,deck+1.93,door,2.26,3.86,3.57,white);
    upper.layer(glazing).box(lift-side*1.15,deck+1.87,door,.12,3.52,3.24,0x688899);
    const mid = (z+wellEnd)/2;
    for (const k of [-1,1]) {
      const u = x+k*1.57;
      upper.layer(glass).box(u,deck+1.83,mid,.11,3.7,9.36,0xbce6ec);
      upper.box(u,deck+.42,mid,.14,.84,9.45,silver);
      for (let i = -4; i <= 4; i++) upper.box(u,deck+1.97,mid+i*1.15,.106,3.85,.089,white);
      upper.box(u,deck+3.32,mid,.18,.53,9.48,0x5f818a);
      upper.box(u,deck+3.88,mid,.25,.13,9.66,white);
    }
    upper.box(x,deck+3.92,mid,3.86,.26,10.1,white);
    upper.box(x,deck+4.08,mid,2.73,.12,8.9,0xb5d6de);
    upper.box(x,deck+3.42,z-dir*.17,3.47,.71,.21,steel);
    panel(entry,name,x,deck+3.42,z-dir*.29,3.36,.67,dir < 0 ? 0 : PI);
    for (const end of [-9,9]) {
      b.cyl(side*12.5,2.92,end,.097,5.65,steel);
      b.box(side*12.5,5.79,end,2.02,.132,.37,steel);
      for (const k of [-1,1]) b.box(side*12.5+.8*k,5.7,end,.39,.11,.32,white);
    }
    for (let i = -10; i <= 10; i += 2.5) b.cyl(side*15.41,.65,i,.112,1.04,silver);
    for (const end of [-1,1]) {
      const v = end*7.46;
      b.box(side*14.31,.43,v,1.61,.54,4.12,0x929592);
      b.box(side*14.31,.73,v,1.46,.09,3.97,0x5a7741);
      for (const dz of [-1,0,1]) shrub(b,side*14.31,.89,v+dz,.65,.53,.88,end>0);
      b.box(side*13.24,.59,v,.48,.13,3.9,0x926c52);
    }
    b.box(x,platform-.091,z+dir*(rise*1.63+1.11),2.45,.19,2.55,0xc9c8bf);
    upper.finish();
    b.finish();
  }
}

export function stationArchitecture(frame,route,stop,name,icon) {
  const h = route.height(stop.s)-STREET_Y, b = new Parts(frame,masonry,true);
  const sides = stop.side === 1;
  const [profile,fascia,accent,ends] = platforms[stop.name];
  const freeway = stop.name === 'Judkins Park' || stop.name === 'Mercer Island';
  if (profile==='pinehurst') pinehurstStation(frame,h,name,icon);
  else if (stop.name==='Star Lake') starLakePassage(frame,h);
  else if (ends) elevatedEntry(frame,b,h,stop,accent,ends,name,icon);
  if (profile === 'hall') bakerHall(frame,h);
  if (profile === 'glassHall') northgateHall(frame,h);
  for (const x of sides ? [-6.935,6.935] : [0]) {
    const dir = Math.sign(x), outside = x+dir*1.34;
    if (profile !== 'hall' && profile !== 'glassHall' && profile !== 'pinehurst') {
      for (const [a,c] of roofSpans(stop,profile)) shelter(frame,h,x,profile,fascia,a,c);
    }
    const seats = stop.ramp ? [12,26] : freeway || stop.code === 42 ? [-9,9] :
      stop.name === 'Spring District' ? [-31,29] : [-26,-9,9,26];
    for (const z of seats) bench(b,outside,h,z);
    if (profile === 'arc' || profile === 'lattice') {
      for (const z of [-37,-20,20,37]) {
        b.cyl(outside,h+3.44,z,.092,5.82,steel);
        for (const k of [-1,1]) {
          b.beam([outside,h+5.95,z],[outside+k*.86,h+6.79,z],.092,.092,steel);
          b.box(outside+k*.86,h+7.02,z,.137,.66,.173,white);
        }
      }
      if (sides) {
        b.box(dir*9.21,h+.37,0,.81,.85,68,0x917f70);
        b.box(dir*9.24,h+.93,0,.71,.39,66,0x526831);
      }
    }
    if (!ends && !freeway && stop.code !== 42 && profile !== 'pinehurst') {
      for (const z of stop.ramp ? [36] : [-37,37]) {
        gate(b,outside,h,z,accent);
        if (!sides || profile === 'cable' || stop.level === 'Open cut') continue;
        const u = dir*9.79;
        b.box(u,h+1.76,z,1.44,3.65,4.31,accent);
        b.box(u,h+3.76,z,2.97,.18,5.25,steel);
        panel(frame,name,u+dir*.74,h+2.82,z,3.88,.85,dir*PI/2);
      }
    }
  }
  if (['Northgate','Overlake Village','Shoreline South/148th'].includes(stop.name)) trailBridge(frame,stop);
  if (stop.code===43) {
    const ceiling = new Parts(stationCover(frame),railSteel,true);
    ceiling.box(0,h+4.28,0,2.93,.13,70,fascia);
    for (let z=-33; z<=33; z+=3) ceiling.box(0,h+4.19,z,3.12,.09,.095,accent);
    for (const k of [-1,1]) {
      ceiling.box(k*1.36,h+4.17,0,.089,.073,69.82,white);
      ceiling.box(0,h+2.36,25*k,1.62,3.79,3.32,fascia);
      ceiling.layer(glazing).box(0,h+1.94,k*23.31,1.14,2.77,.16,steel);
      ceiling.box(0,h+3.79,k*23.26,1.27,.21,.19,steel);
    }
    ceiling.finish();
  }
  if (stop.code === 42) {
    const deck = new Parts(bridgeCover(frame),bridge,true);
    deck.box(0,7.24,-31,22,.71,5.96,concrete);
    for (const k of [-1,1]) {
      const z = -31+k*2.94;
      deck.layer(glass).box(0,9.09,z,22,2.97,.11,0x99c8ca);
      deck.box(0,10.67,z,22.4,.19,.33,silver);
      for (let i=-11; i<=11; i+=2) deck.box(i,9.09,z,.13,3.07,.11,steel);
      deck.box(k*9.97,3.46,-31,1.32,7.01,5.8,concrete);
      stairs(deck,k*9.97,-34,7.58,1.66,-1);
    }
    deck.box(0,10.71,-31,22.4,.17,6.24,white);
    streetEntry(deck,h,-31,1,true,accent,7.49,2.83);
    deck.finish();
  }
  if (stop.name === 'Spring District') springPlaza(frame,h,name);
  if (freeway) {
    for (const side of [-1,1]) {
      const wall = new Parts(stationCover(frame),lit,true);
      for (let i = -15; i < 16; i++) {
        const base = Math.min(0,h);
        wall.box(side*8.36,1.48+base/2,i*3,.42,3.28-base,2.99,i%4 ? 0x99a397 : 0x89978b);
        wall.box(side*8.36,3.17,i*3,.53,.12,3,white);
        if (i%3) wall.box(side*8.62,1.44,i*3,.14,2.94,2.88,i%2 ? 0x638153 : 0x507046);
      }
      wall.finish();
    }
  }
  b.finish();
}
