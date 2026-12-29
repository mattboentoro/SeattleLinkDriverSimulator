import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { doorCenters } from './carbody.js';
import { PI, Parts, group, keep, ledText, panel, print, random, texture, unlit } from './gfx.js';
import { codePill, codeWidth, lineBadge } from './signs.js';
import { displayCase } from './transit-display.js';

const cream = 0xede8dd, gray = 0x969a99, rubber = 0x1b2024;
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
const dividerGlass = keep(new T.MeshPhongMaterial({
  color: 0xb1c8d3, specular: 0xcbe4f5, shininess: 42, side: T.DoubleSide,
  transparent: true, depthWrite: false, opacity: .145
}));
const rounded = keep(new RoundedBoxGeometry(1,1,1,1,.075));
const vinyl = keep(new T.MeshPhongMaterial({
  specular: 0x485677, shininess: 32,
  map: keep(texture(256, 288, (c,w,h) => {
    const r = random(110);
    c.fillStyle = '#283c69';
    c.fillRect(0,0,w,h);
    for (let i = -1; i < 7; i++) {
      for (let j = -1; j < 5; j++) {
        const x = 64*j + (i%2)*32, y = 48*i;
        c.fillStyle = ['#364d79','#304874','#2e4370','#243762'][Math.floor(r()*4)];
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
// The ceiling strips also illuminate the car when the external sun is
// obstructed. Keep the light proportional to the painted panel color.
interior.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
    'totalEmissiveRadiance += diffuseColor.rgb * vec3(.33, .307, .26);');
};

function lineDiagram(route) {
  const map = texture(2048, 352, (c, w, h) => {
    c.fillStyle = '#fffdf3';
    c.fillRect(0,0,w,h);
    c.fillStyle = '#183852';
    c.fillRect(0,0,w,46);
    c.font = 'bold 32px Arial';
    c.fillStyle = '#ffffff';
    c.fillText(`${route.line} LINE   /   ${route.stops[0].name}  to  ${route.destination}`, 22,35);
    c.fillStyle = route.color;
    c.fillRect(58,265,w-155,11);
    for (const [i,st] of route.stops.entries()) {
      const x = 58+i*(w-155)/(route.stops.length-1);
      c.save();
      c.translate(x,270);
      c.fillStyle = '#ffffff';
      c.strokeStyle = route.color;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0,0,12,0,2*PI);
      c.fill();
      c.stroke();
      c.fillStyle = '#182c47';
      c.font = 'bold 23px Arial';
      c.fillText(st.code, -13,45);
      c.rotate(-1.13);
      c.fillText(st.name,22,5,197);
      c.restore();
    }
  });
  return new T.MeshBasicMaterial({ map, color: 0xfff4dd });
}

function notice() {
  const map = texture(512, 364, (c,w,h) => {
    c.fillStyle = '#fffdf5';
    c.fillRect(0,0,w,h);
    c.fillStyle = '#194b6c';
    c.fillRect(0,0,w,58);
    c.fillStyle = '#ffffff';
    c.font = 'bold 35px Arial';
    c.fillText('Riding Link',21,43);
    const rows = [['01','Let riders exit first'],['02','Keep the aisle clear'],['03','Hold on while moving']];
    c.font = 'bold 29px Arial';
    for (const [i,[code,line]] of rows.entries()) {
      const y = 112+77*i;
      c.fillStyle = '#b3422e';
      c.fillText(code,21,y);
      c.fillStyle = '#1f3544';
      c.fillText(line,84,y);
      c.fillStyle = '#a8b1ae';
      c.fillRect(20,y+21,w-42,2);
    }
    c.fillStyle = '#168e91';
    c.fillRect(0,h-26,w,26);
  });
  return new T.MeshBasicMaterial({ map, color: 0xf0e9dd });
}

function seat(b, rail, inserts, x, z, dir) {
  const back = z - dir * .235;
  rail.beam([Math.sign(x)*1.225,.611,z],[x,.91,z],.113,.07,gray);
  rail.add(rounded,x,.917,z,.465,.078,.486,cream);
  rail.add(rounded,x,1.292,back,.466,.727,.082,cream,-dir*.087);
  for (const y of [1.128,1.464])
    b.add(rounded,x,y,back-(.052+(y-1.29)*.087)*dir,.403,.275,.021,0x74797d,-dir*.087);
  inserts.add(rounded,x,.983,z+.028*dir,.442,.102,.449,0xffffff);
  inserts.add(rounded,x,1.299,back+.058*dir,.428,.631,.095,0xffffff,-dir*.087);
  const y = 1.638;
  for (const k of [-1,1]) {
    rail.rod([x+.217*k,1.049,back],[x+.217*k,y,back-.028*dir],.019,cream);
    rail.rod([x+.217*k,y,back-.028*dir],[x+.179*k,y+.038,back-.028*dir],.019,cream);
  }
  rail.rod([x-.179,y+.038,back-.028*dir],[x+.179,y+.038,back-.028*dir],.019,cream);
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
    c.lineWidth = 16;
    c.lineJoin = c.lineCap = 'round';
    for (const x of [93,w-93]) {
      c.save();
      c.translate(x,192);
      c.beginPath();
      c.arc(-25,-62,16,0,2*PI);
      c.fill();
      c.stroke(new Path2D('M-40 -8 A49 49 0 1 0 27 45 M-24 -34 L-17 15 H35 L60 61 H72 M-21 -13 H17'));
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

function divider(b, rail, screen, x, z, direction) {
  const k = Math.sign(x);
  b.add(rounded,x,1.054,z,.79,.78,.041,0x174853);
  screen.box(x,1.779,z,.774,.641,.021,0xc7e4eb);
  for (const h of [.656,1.444,2.105]) rail.box(x,h,z,.805,.033,.056,cream);
  for (const u of [.451,1.247]) rail.cyl(k*u,1.351,z,.021,1.57,cream);
  rail.rod([k*.451,2.084,z],[k*.67,2.197,z],.021,cream);
  rail.cyl(k*.67,2.447,z,.022,.518,cream);
  rail.cyl(k*.451,.566,z,.052,.029,gray);
  rail.box(k*.454,2.078,z,.089,.098,.055,gray);
  rail.rod([k*1.183,1.039,z],[k*1.183,1.11,z+direction*.095],.018,cream);
  rail.cyl(k*1.183,1.346,z+direction*.095,.018,.488,cream);
  rail.rod([k*1.183,1.586,z+direction*.095],[k*1.183,1.639,z],.018,cream);
}

function ceiling(b, rail, light) {
  b.box(0,2.774,7.5,2.55,.089,10.24,cream);
  for (const z of [3.53,7.01,10.39]) {
    b.box(0,2.728,z,.521,.023,.524,gray);
    for (let i = -8; i <= 8; i++) b.box(.027*i,2.712,z,.013,.014,.441,0x4b5150);
    b.cyl(0,2.705,z-.442,.079,.052,0x252e36);
    b.ball(0,2.678,z-.442,.057,.045,.057,0x172638);
  }
  for (const k of [-1,1]) {
    const x = k*.76;
    rail.box(x,2.702,7.51,.298,.065,10.19,0x92989b);
    for (let i = 0; i < 7; i++) {
      light.box(x,2.665,3.154+i*1.45,.272,.027,1.42,0xfff9e5);
      b.box(0,2.723,3.886+i*1.45,.938,.011,.009,gray);
    }
    rail.rod([.533*k,2.473,5.49],[.533*k,2.473,12.55],.022,cream);
    rail.rod([.533*k,2.473,5.49],[.677*k,2.473,4.41],.022,cream);
    rail.rod([.677*k,2.473,4.41],[.677*k,2.473,3.97],.022,cream);
    for (const z of [5.99,8.016,11.27]) {
      rail.cyl(.533*k,2.581,z,.022,.274,cream);
      rail.cyl(.533*k,2.702,z,.05,.025,gray);
      rail.cyl(.533*k,2.48,z,.033,.061,gray);
    }
    for (const z of [5.83,6.29,6.73,7.54,8.04,9.29,10.48,11.31]) {
      const u = .533*k;
      b.box(u,2.449,z,.039,.067,.052,rubber);
      for (const sign of [-1,1]) {
        b.rod([u,2.423,z],[u+sign*.044,2.23,z+.031*sign],.009,rubber);
        b.rod([u+sign*.044,2.23,z+.031*sign],[u+sign*.025,2.196,z+.018*sign],.01,rubber);
      }
      b.rod([u-.025,2.196,z-.018],[u+.025,2.196,z+.018],.01,rubber);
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
      this.indicators[k].color.set(!active ? 0x8996a3 : open ? 0x4cfbb1 : blink ? 0x479fff : 0x2756af);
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

export function passengerCabin(body, route, info) {
  const root = group(body), b = new Parts(root,interior), rail = new Parts(root,steel);
  root.name = 'Passenger cabin';
  const screen = new Parts(root,dividerGlass), light = new Parts(root,unlit), inserts = new Parts(root,vinyl);
  const diagram = lineDiagram(route), instructions = notice();
  const emergency = print('EMERGENCY', '#ffffff', '#ad392c', 372, 105);
  const number = print('119B', '#f5f0e6', '#292c34', 240, 112);
  b.box(0,2.551,2.42,1.722,.32,.095,cream);
  b.add(rounded,0,2.55,2.489,1.07,.204,.061,0x090b0d);
  panel(root,info.station,0,2.55,2.522,1.005,.157);
  // E-Suite retrofit: a double-sided route LCD and a dome camera.
  const overhead = 9.588;
  b.add(rounded,0,2.52,overhead,1.03,.384,.143,0x11151c);
  b.box(0,2.715,overhead,.98,.038,.12,0x23282d);
  for (const k of [-1,1]) {
    for (const y of [2.39,2.65]) {
      b.box(0,y,overhead+.071*k,.999,.018,.013,0x292e33);
      b.box(0,y+.009,overhead+.078*k,.995,.003,.004,0x54585b);
    }
    const face = panel(root,info.lcd[k],0,2.52,overhead+.073*k,.946,.183,k > 0 ? 0 : PI);
    face.name = `Route LCD:${k}`;
    displayCase(b,face);
  }
  b.cyl(0,2.324,overhead,.074,.041,0x12181b);
  b.ball(0,2.298,overhead,.052,.052,.052,0x1c2932);
  light.box(-.439,2.358,overhead+.073,.018,.012,.005,0x69dfab);
  panel(root,number,-.708,2.604,2.471,.236,.102);
  b.box(0,1.629,2.459,.873,1.488,.091,0x325783);
  b.box(0,1.984,2.508,.638,.651,.029,0x1a2735);
  b.box(0,1.985,2.525,.559,.574,.016,0x33536d);
  rail.rod([-.315,1.475,2.561],[.315,1.475,2.561],.022,cream);
  for (let i = 0; i < 2; i++) {
    const z = 2.723 - .197*i, y = .634+.18*i;
    rail.box(0,y,z,1.32,.179,.195,cream);
    b.box(0,y+.083,z+.066,1.32,.032,.076,0xffc647);
  }
  b.box(0,.534,7.52,2.586,.016,10.185,0xabb7bf);
  for (const z of doorCenters) {
    b.box(0,.546,z,2.59,.009,1.39,0xbac1c3);
    for (let i = -16; i <= 16; i++) b.box(0,.553,z+i*.041,2.585,.006,.009,0x9ba4aa);
  }
  for (let i = -13; i <= 13; i++) b.box(i*.02,.549,6.995,.005,.008,5.4,0x899495);
  for (const k of [-1,1]) {
    const indicators = group(root);
    indicators.name = `door-indicators:${k}`;
    const led = new Parts(indicators, info.indicators[k]);
    b.box(k*.321,.554,7.5,.013,.008,10.1,0x8a949b);
    b.box(1.241*k,1.034,6.995,.088,.985,5.36,cream);
    b.box(1.119*k,2.556,7.51,.336,.32,10.13,cream);
    b.box(1.064*k,2.393,7.51,.285,.112,10.13,0xbabbb7,0,0,k*.49);
    for (const z of doorCenters) {
      b.box(1.079*k,2.579,z,.417,.259,1.87,cream);
      b.box(1.079*k,2.446,z,.422,.037,1.88,gray);
      rail.add(rounded,.86*k,2.559,z,.039,.084,.186,cream);
      b.box(.834*k,2.559,z,.016,.044,.108,rubber);
      b.add(rounded,1.115*k,2.421,z,.15,.026,.26,cream);
      b.box(1.115*k,2.401,z,.069,.025,.139,rubber);
      led.box(1.256*k,2.417,z,.046,.042,.54,0xffffff);
      for (const dz of [-.761,.761]) {
        b.box(1.272*k,1.488,z+dz,.095,1.886,.109,cream);
        b.box(1.222*k,1.558,z+dz,.013,.174,.087,0xb8382d);
        led.box(1.216*k,1.973,z+dz,.025,.548,.033,0xffffff);
      }
    }
    led.finish();
    b.box(1.089*k,2.482,6.995,.359,.393,5.288,cream);
    panel(root,diagram,.904*k,2.493,5.736,2.267,.365,-k*PI/2);
    if (k > 0) panel(root,diagram,.904,2.493,8.246,2.267,.365,-PI/2);
    else for (const z of [7.72,8.28,8.84]) panel(root,instructions,-.904,2.493,z,.487,.36,PI/2);
    for (const z of [4.39,5.68,6.98,8.27,9.57]) {
      b.box(1.254*k,1.906,z,.067,.887,.141,cream);
      b.box(1.199*k,1.92,z,.046,.875,.02,gray);
    }
    for (const y of [1.517,2.276]) rail.box(1.236*k,y,6.995,.103,.043,5.27,gray);
    divider(b,rail,screen,.848*k,4.408,-1);
    divider(b,rail,screen,.848*k,9.588,1);
    for (const z of [4.94,5.78,8.21,9.05]) {
      for (const x of [.536,.993]) seat(b,rail,inserts,x*k,z,z < 7 ? 1 : -1);
    }
    // Stainless doglegs rise from the seat backs, leaving the aisle open.
    for (const z of [5.49,8.51]) {
      rail.cyl(.315*k,1.787,z,.021,.484,cream);
      rail.rod([.315*k,2.022,z],[.533*k,2.138,z],.021,cream);
      rail.cyl(.533*k,2.425,z,.021,.587,cream);
      rail.rod([.315*k,1.716,z],[.649*k,1.716,z],.018,cream);
    }
    for (const v of [6.73,7.26]) {
      const y = .983;
      rail.add(rounded,.95*k,y-.066,v,.563,.079,.514,gray);
      inserts.add(rounded,.96*k,y,v,.52,.092,.495,0xffffff);
      inserts.add(rounded,1.166*k,1.307,v,.084,.559,.495,0xffffff);
      rail.rod([1.19*k,.986,v-.25],[1.19*k,1.62,v-.25],.017,cream);
      rail.rod([1.19*k,1.62,v-.25],[1.19*k,1.62,v+.25],.017,cream);
    }
    b.box(.611*k,1.636,2.426,.089,1.397,.073,gray);
    b.box(.89*k,1.321,2.408,.314,.573,.054,cream);
    panel(root,emergency,.89*k,1.514,2.438,.304,.093);
    b.box(.885*k,1.315,2.453,.198,.231,.035,0x6c7476);
    b.cyl(.883*k,1.234,2.492,.037,.052,0xda462d,PI/2);
  }
  panel(root,wheelchairDecal(),.822,1.28,9.612,.64,.235);
  ceiling(b,rail,light);
  b.finish();
  rail.finish();
  inserts.finish();
  light.finish();
  screen.finish();
}
