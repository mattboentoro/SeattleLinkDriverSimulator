import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONTACT_HEIGHT, PI, TAU, Parts, keep, panel, print, roundedOutline, texture, unlit } from './gfx.js';
import { reflective } from './daylight.js';
import { paintedSteel, railSteel, stationGlass } from './surfaces.js';

const graphite = 0x293943, silver = 0xb4bec1, steel = 0x62717a;
const diffuser = new T.Color(0xfff5db).multiplyScalar(2.4);

export function medianMast(b,h,z) {
  const clamp = h+CONTACT_HEIGHT+.04;
  b.cyl(0,h+3.62,z,.128,7.24,0x45545d);
  b.cyl(0,h+.39,z,.178,.78,steel);
  b.rod([0,h+7.21,z],[0,h+7.86,z-.23],.082,0x55787c);
  b.box(0,h+6.17,z,7.96,.075,.081,silver);
  for (const k of [-1,1]) {
    b.rod([0,h+4.88,z],[k*3.26,h+6.17,z],.047,silver);
    b.rod([k*1.71,clamp,z],[k*3.55,clamp,z],.026,steel);
    for (const x of [1.83,1.93,2.03]) b.cyl(k*x,clamp,z,.066,.043,steel,0,0,PI/2);
  }
}

export function stripLight(b,x,y,z,length) {
  b.box(x,y+.047,z,.162,.115,length,graphite);
  b.layer(unlit).box(x,y-.019,z,.103,.043,length-.1,diffuser);
  for (let v=3; v<length; v+=3) b.box(x,y,z+v-length/2,.169,.094,.052,silver);
}

// The base plate and knee connection stay on the post's own cutaway.
export function columnHardware(b,x,floor,z,knee) {
  b.box(x,floor+.044,z,.38,.089,.42,steel);
  b.box(x,knee,z,.32,.39,.24,graphite);
  for (const k of [-1,1]) {
    b.cyl(x+.142*k,floor+.107,z+.159*k,.033,.058,silver);
    for (const dy of [-.113,.113]) b.cyl(x+.093*k,knee+dy,z,.026,.272,silver,PI/2);
  }
}

export function downspout(b,x,floor,z,top) {
  b.cyl(x,(floor+top)/2,z,.064,top-floor,steel);
  for (let y=floor+.32; y<top; y+=1.77) b.cyl(x,y,z,.083,.078,silver);
  b.cyl(x,floor+.16,z,.094,.29,graphite);
  b.box(x,floor+.021,z,.32,.046,.38,steel);
}

export function bench(base,x,floor,z,side=Math.sign(x)) {
  const b = base.layer(railSteel);
  // Island seats are backless so riders can face either track.
  for (let j=-2; j<=2; j++)
    b.box(x+.104*j,floor+.45-.013*(2-Math.abs(j)),z,.093,.051,2.26,j%2 ? silver : 0x9daaae);
  for (const k of [-1,1]) {
    const v = z+.88*k;
    b.box(x,floor+.031,v,.4,.066,.19,steel);
    b.box(x,floor+.211,v,.114,.368,.116,graphite);
    b.box(x,floor+.368,v,.51,.083,.12,steel);
    if (side) {
      b.box(x+.24*side,floor+.65,v,.052,.61,.066,graphite,0,0,-side*.13);
      b.box(x+.24*side,floor+.79+.088*k,z,.042,.146,2.26,silver,0,0,-side*.13);
    }
  }
  for (const dz of [-1.06,-.35,.35,1.06]) {
    b.box(x,floor+.67,z+dz,.43,.044,.052,silver);
    for (const k of [-1,1]) b.box(x+.19*k,floor+.55,z+dz,.043,.23,.051,steel);
  }
}

const yellow = 0xffb612;
const enamel = keep(new T.MeshPhongMaterial({ emissive:0x734500, specular:0x696150, shininess:42 }));
const readerPost = keep(new T.LatheGeometry([
  [.158,0],[.158,.043],[.15,.056],[.094,.066],[.064,.087],[.048,.115],[.048,1.23],[0,1.23]
].map(([r,y]) => new T.Vector2(r,y)),20));
const readerBody = keep(new T.ExtrudeGeometry(roundedOutline(.103,.157,.026), {
  depth:.052, bevelSize:.008, bevelThickness:.008, bevelSegments:2, curveSegments:5
}).translate(0,0,-.026));
const readerGlass = keep(new T.PlaneGeometry(.206,.314));

// The yellow rain hood wraps the LCD, but sweeps back above the tap target.
function readerHood() {
  const rim = new T.Shape().moveTo(-.12,-.008).quadraticCurveTo(-.148,.016,-.148,.157)
    .quadraticCurveTo(-.148,.202,-.103,.202).lineTo(.103,.202)
    .quadraticCurveTo(.148,.202,.148,.157).quadraticCurveTo(.148,.016,.12,-.008)
    .lineTo(.11,-.008).quadraticCurveTo(.138,.016,.138,.157)
    .quadraticCurveTo(.138,.192,.103,.192).lineTo(-.103,.192)
    .quadraticCurveTo(-.138,.192,-.138,.157).quadraticCurveTo(-.138,.016,-.11,-.008).closePath();
  const hood = new T.ExtrudeGeometry(rim,{depth:.124,bevelEnabled:false,curveSegments:7}).translate(0,0,-.014);
  const p = hood.attributes.position;
  for (let i=0; i<p.count; i++) if (p.getZ(i)>0) p.setZ(i,.11-.096*((.202-p.getY(i))/.21)**3);
  hood.computeVertexNormals();
  const back = new T.ExtrudeGeometry(roundedOutline(.142,.098,.041),{depth:.01,bevelEnabled:false})
    .translate(0,.099,-.02);
  return mergeGeometries([hood,back]);
}
const hood = keep(readerHood());

function readerFace() {
  const map = keep(texture(384,576,c => {
    function rect(x,y,w,h,r,color) {
      c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle = color; c.fill();
    }
    function label(text,x,y,size,color='#f4ffff') {
      c.textAlign = 'center';
      c.font = `bold ${size}px Inter,Arial,sans-serif`;
      c.fillStyle = color;
      c.fillText(text,x,y);
    }
    const glass = c.createLinearGradient(58,140,267,545);
    glass.addColorStop(0,'#101316'); glass.addColorStop(.57,'#353e43'); glass.addColorStop(1,'#181b1f');
    rect(0,0,384,576,44,'#232629');
    rect(13,16,358,544,31,glass);
    rect(187,26,10,10,5,'#90969b');
    const lcd = c.createLinearGradient(40,74,318,256);
    lcd.addColorStop(0,'#374147'); lcd.addColorStop(1,'#0a1014');
    rect(37,69,310,193,10,lcd);
    label('Feb 23, 2026',77,81,8);
    label('ORCA',192,81,7);
    label('10:52 am',311,81,8);
    c.fillStyle = '#63dace';
    c.fill(new Path2D('M139 127 Q168 101 212 107 Q218 107 214 91 Q231 104 244 127 Q199 101 139 127'));
    c.strokeStyle = '#f4ffff';
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.stroke(new Path2D('M165 142 A11 11 0 1 1 143 142 A11 11 0 1 1 165 142 M173 153 V142 Q173 126 187 133 M211 134 A11 11 0 1 0 211 150 M241 142 A11 11 0 1 0 219 142 A11 11 0 1 0 241 142 V153'));
    label('VISA',126,184,19);
    for (const [x,color] of [[167,'#ff484e'],[181,'#ffb337']]) {
      c.beginPath(); c.arc(x,177,11,0,TAU); c.fillStyle = color; c.fill();
    }
    rect(199,165,28,24,2,'#3199cb');
    label('AMEX',213,180,8);
    rect(233,165,42,24,2,'#fff8ed');
    label('DISCOVER',254,180,7,'#222524');
    label('G Pay   Apple Pay   Samsung Pay',192,208,11);
    c.fillStyle = '#ffdd39';
    c.fill(new Path2D('M165 221 H219 L192 249 Z'));
    rect(148,354,88,88,44,'#050607');
    rect(151,357,82,82,41,'#30353a');
    c.strokeStyle = '#f1f6f6';
    c.lineWidth = 2;
    c.stroke(new Path2D('M217 395 A27 19 0 1 0 211 411 M205 400 L207 391 L223 396 L231 409 M216 412 L206 403 L210 401 L217 404'));
    c.lineWidth = 3;
    for (let i=0; i<4; i++) {
      c.beginPath(); c.arc(172,398,6+5*i,-.57,.57); c.stroke();
    }
    label('init',319,548,21,'#a5dc71');
  }));
  return keep(reflective(new T.MeshPhongMaterial({
    map, alphaTest:.5, color:0x77818b, emissiveMap:map, emissive:0xffffff, emissiveIntensity:.78,
    specular:0x46505b, shininess:76
  }),.066));
}

let orca;
function validator(base,x,floor,z) {
  const b = base.layer(railSteel);
  b.layer(enamel).add(readerPost,x,floor,z,1,1,1,yellow);
  b.box(x,floor+1.15,z,.128,.166,.155,0x25282c);
  orca ??= readerFace();
  for (const k of [-1,1]) {
    b.cyl(x+k*.125,floor+.056,z,.012,.015,steel);
    b.transform = new T.Matrix4().makeRotationX(-k*.3).setPosition(x,floor+1.15,z+k*.086);
    const yaw = k>0 ? 0 : PI;
    b.add(readerBody,0,0,0,1,1,1,0x17191e,0,yaw);
    b.layer(enamel).add(hood,0,0,0,1,1,1,yellow,0,yaw);
    b.layer(orca).add(readerGlass,0,0,k*.037,1,1,1,0xffffff,0,yaw);
    b.transform = null;
  }
}

let helpLabel;
function helpPoint(b,x,floor,z,side) {
  const lights = b.layer(unlit);
  b.box(x,floor+.06,z,.357,.12,.363,steel);
  b.box(x,floor+1.44,z,.152,2.83,.176,graphite);
  b.box(x,floor+1.16,z,.234,.84,.337,0xc1362e);
  b.box(x,floor+1.6,z,.275,.048,.372,graphite);
  helpLabel ??= keep(print('SOS','#ffffff','#b72520',128,54));
  for (const k of side ? [-side] : [-1,1]) {
    panel(b.parent,helpLabel,x+k*.121,floor+1.463,z,.283,.12,k*PI/2);
    b.box(x+k*.122,floor+1.123,z,.024,.474,.244,silver);
    for (let i=0; i<5; i++) b.box(x+k*.137,floor+1.21+i*.021,z,.01,.012,.14,graphite);
    b.cyl(x+k*.143,floor+1.007,z,.068,.041,0xd52e28,0,0,PI/2);
    lights.box(x+k*.14,floor+1.122,z,.018,.023,.075,0x7bffc5);
  }
  // Cantilevered PTZ dome, drip hood and cable entry.
  const arm = side ? -side : 1;
  b.box(x+arm*.18,floor+2.77,z,.5,.072,.095,silver);
  b.cyl(x+arm*.39,floor+2.68,z,.135,.148,0xe5e7e4);
  b.cyl(x+arm*.39,floor+2.621,z,.148,.039,silver);
  b.ball(x+arm*.39,floor+2.619,z,.121,.127,.121,0x122031);
  lights.cyl(x,floor+2.89,z,.086,.094,0x8adfff);
}

function railing(b,x,y,z,length) {
  for (const k of [-1,0,1]) {
    const v = z+k*length/2;
    b.box(x,y+.06,v,.164,.12,.176,steel);
    b.box(x,y+.55,v,.059,1.11,.064,graphite);
  }
  for (const h of [.22,.63,1.07]) b.box(x,y+h,z,.076,.064,length+.07,graphite);
  for (const k of [-1,1]) b.box(x,y+1.07,z+k*(length/2-.13),.079,.068,.24,0xe6ae37);
}

// Positions are in the outbound station frame, not relative to the player's
// cab. Keep the ends of underground escalators and the Technology ramp open.
export function platformEquipment(frame,stop,h) {
  const b = new Parts(frame,paintedSteel,true), floor = h+.523;
  const beacon = stop.name==='Beacon Hill', island = stop.side<0;
  const street = !island && stop.level==='At grade' && stop.services[0]===2;
  if (street) for (const z of [-26,0,26]) medianMast(b,h,z);
  const short = stop.name==='Stadium' || stop.name==='Rainier Beach';
  const ends = stop.ramp ? [1] : [-1,1];
  const help = stop.underground || stop.code===42 ? 12 :
    stop.name==='Judkins Park' || stop.name==='Mount Baker' ? 15 :
    stop.name==='Mercer Island' ? 34 :
    stop.ramp || ['Rainier Beach','Wilburton','South Bellevue'].includes(stop.name) ? 24 : island ? 22.8 :
    stop.name==='Spring District' ? 23.4 : stop.name==='SODO' ? 27.8 : 30.4;
  // Leave tapping room on both sides of each post, clear of the end
  // lights at 37 m and beyond the Wilburton canopy columns.
  const reader = stop.underground ? 20.9 : stop.ramp || stop.name==='Wilburton' ? 37.6 :
    stop.name==='Angle Lake' ? 34.5 : stop.area==='street' ? 36 : 36.4;
  for (const k of island && !beacon ? [0] : [-1,1]) {
    const x = k*(beacon ? .68 : 8.07);
    for (const end of ends) {
      validator(b,x,floor,reader*end);
      helpPoint(b,x,floor,help*end,beacon ? -k : k);
      if (stop.underground) continue;
      if (island) {
        if (stop.name==='Judkins Park' && end<0) continue;
        // Open access from the ends, with a short rail beside each landing.
        for (const side of [-1,1]) railing(b,side*1.18,floor,end*38.55,2.58);
      } else if (stop.name!=='Star Lake' && stop.name!=='Mount Baker' && stop.level!=='Open cut') {
        if (street && (k<0 || stop.name==='BelRed')) railing(b,k*8.77,floor,end*38.54,2.61);
        else railing(b,k*8.5,floor,end*37.48,4.71);
      }
    }
    if (beacon) {
      for (const z of [-17,17]) bench(b,k*.795,floor,z,-k);
    } else if (island && !stop.underground && stop.name!=='Mercer Island' && stop.name!=='Judkins Park') {
      const glass = b.layer(stationGlass);
      for (const end of ends) {
        const v = end*(stop.name==='SeaTac/Airport' ? 26 : stop.ramp ? 5.3 :
          stop.name==='Wilburton' && end<0 ? 11.5 : short ? 13.7 : 15.3);
        glass.box(0,floor+1.21,v,.046,2.13,2.46,0x96c2ce);
        for (const s of [-1,1]) b.box(0,floor+1.16,v+1.23*s,.092,2.32,.068,steel);
        for (const y of [.24,2.29]) b.box(0,floor+y,v,.089,.065,2.54,steel);
        b.box(0,floor+1.24,v,.054,.041,2.42,0xb5d6d3);
      }
    }
  }
  b.finish();
}
