import * as T from 'three';
import { PI, mix } from './gfx.js';
import { artwork, bikeRack, commercialWheel, patch, roundedFace, vehicleTrim } from './vehicle-trim.js';

const white = 0xfefefe, rubber = 0x171b21, alloy = 0xb3bcc2, amber = 0xff9619, blue = 0x1c4593;
const windowPane = [1735,509,302,179], windshield = [1,385,510,254];
const cabGlass = [1559,185,270,105], grille = [677,652,339,197];
const roundLight = [1637,94,82,82], squareLight = [1725,94,108,82];
const agency = [1028,734,524,130], amazon = [1635,0,192,86];
const postalStripes = [[1.128,0xcd2533],[1.04,0x194592]];
const logos = {
  Amazon: [1024,0,602,177], UPS: [1836,1,205,237], FedEx: [1024,296,654,205], USPS: [1026,508,308,210]
};

// Reuse the train's vector wordmark in the bus atlas, without stretching
// the ST symbol or introducing a separate material for each sign.
export function busLivery(atlas, mark) {
  const canvas = document.createElement('canvas');
  canvas.width = atlas.naturalWidth;
  canvas.height = atlas.naturalHeight;
  const ctx = canvas.getContext('2d'), [x,y,width] = agency;
  ctx.drawImage(atlas,0,0);
  ctx.drawImage(mark,x+6,y+6,width-12,(width-12)*mark.naturalHeight/mark.naturalWidth);
  return canvas;
}

// Cut the wheel wells into the painted skirt. The coach waves span the
// complete panel, including the narrow strips above the wheels.
function chassis({part,box,shell}, { front,rear,w,r,axles,paint,rim,corner,waves=false,skirt=false }) {
  const bottom = .29, belt = 2*r+.12, length = rear-front;
  box(0,(belt+bottom)/2,(front+rear)/2,2*w-.59,belt-bottom,length-.21,rubber);
  for (const z of [front+corner,rear-corner]) {
    part(shell([[bottom,w-.041,z-corner+.032,z+corner-.032,corner-.039],
      [bottom+.079,w-.004,z-corner,z+corner,corner],[belt,w-.004,z-corner,z+corner,corner]],6),paint,.075);
  }
  for (const k of [-1,1]) {
    const angle = k*PI/2, a = front+corner-.014, b = rear-corner+.014;
    const edge = [[a,bottom]];
    for (const z of axles) {
      const arch = r+.054;
      commercialWheel(part,k,z,w-.009,r,z!==axles[0],rim);
      box(k*(w-.15),.243,z+arch,.29,.285,.027,rubber);
      edge.push([z-arch,bottom]);
      if (skirt && z===axles.at(-1)) {
        edge.push([z-arch,.461],[z+arch,.461],[z+arch,bottom]);
        continue;
      }
      for (let j=0; j<=16; j++) edge.push([z-arch*Math.cos(j*PI/16),r+arch*Math.sin(j*PI/16)]);
      edge.push([z+arch,bottom]);
      part(patch(16,1,(u,v)=>[k*(w-.32*(1-v)),r+arch*Math.sin(u*PI),z+k*arch*Math.cos(u*PI)]),rubber);
      const flare = patch(16,2,(u,v) => {
        const a = arch-.012+.049*v;
        return [k*(w+.024-.022*v*v),r+a*Math.sin(PI*u),z+k*a*Math.cos(PI*u)];
      });
      part(flare,waves || skirt ? 0x373c46 : paint,.049);
    }
    edge.push([b,bottom],[b,belt],[a,belt]);
    const skin = new T.ShapeGeometry(new T.Shape(edge.map(([z,y]) => new T.Vector2(-k*z,y))));
    if (waves) {
      const { position,uv } = skin.attributes;
      for (let i=0; i<uv.count; i++)
        uv.setXY(i,(-k*position.getX(i)-front)/length,(position.getY(i)-bottom)/(belt-bottom));
      artwork(skin,[1026,898,1020,124]);
    }
    part(skin.rotateY(angle).translate(k*w,0,0),waves ? white : paint,.039);
  }
  return belt;
}

function screen(part,tile,half,low,high,frontZ,gloss) {
  const pane = patch(20,5,(u,v) => {
    const x = half*(1-2*u), y = mix(low,high,v);
    return [x,y,frontZ(x,y)];
  });
  part(artwork(pane,tile),white,gloss);
}

// Rivian EDV-700: the 4.75 m wheelbase leaves a short, rounded cab in
// front of the sliding door. The windshield wraps into both A-pillars.
function amazonVan(model) {
  const { part,box,shell,registration } = model, { panel,tube } = vehicleTrim(part);
  const paint = 0x506478, trim = 0x262e37, door = 0x138ec4, led = 0xff2830;
  const front = -3.448, rear = 3.416, w = 1.107, axles = [-2.413,2.337];
  const belt = chassis(model,{front,rear,w,r:.388,axles,paint,rim:0x666d75,corner:.294,skirt:true});
  const sill = 1.288, header = 2.574, nose = front+.363, brow = nose+.605;
  const roof = [[header,w,brow,rear,.332],
    [2.684,1.089,brow+.072,rear-.013,.322],[2.782,1.034,brow+.173,rear-.043,.316],
    [2.851,.953,brow+.278,rear-.101,.31],[2.899,.833,brow+.407,rear-.188,.292],
    [2.917,.704,brow+.562,rear-.298,.257]];
  part(shell([[belt-.012,w,front,rear,.294],[1.01,w,front+.007,rear,.313],
    [1.079,w,front+.045,rear,.321],[1.136,w,front+.119,rear,.321],
    [sill,w,nose,rear,.332],...roof],10),paint,.099);
  const glassZ = (x,y) => {
    const dx = Math.max(0,Math.abs(x)-w+.332), t = (y-sill)/(header-sill);
    const bulge = .058*Math.sin(PI*t)*(1-(x/w)**2);
    return mix(nose,brow,t)+.332-Math.sqrt(.332**2-dx*dx)-.015-bulge;
  };
  screen(part,cabGlass,1.046,sill,header,glassZ,.226);
  part(patch(18,1,(u,v) => {
    const x = 1.046*(1-2*u), y = sill+.034*v;
    return [x,y,glassZ(x,y)-.008];
  }),rubber,.051);
  box(0,header-.054,glassZ(0,header-.054)-.007,.173,.103,.027,rubber,0,.44);
  part(shell([[.255,.921,front+.006,front+.619,.213],[.311,1.001,front-.048,front+.619,.283],
    [.502,1.065,front-.048,front+.623,.308],[.647,1.089,front-.036,front+.626,.317],
    [.687,1.074,front-.008,front+.632,.319]],8),trim,.041);
  roundedFace(part,1.831,.415,.206,0,.871,front-.011,rubber,.085,PI,.08);
  panel(amazon,0,.871,front-.019,.356,.159,PI,-.31);
  roundedFace(part,1.14,.069,.034,0,.581,front-.056,0x0b0e13,0,PI);
  registration(-1,.407,front-.065);
  for (const k of [-1,1]) {
    const angle = k*PI/2, x = k*w;
    const pos = (a,y) => [k*a,y,glassZ(a,y)-.015];
    tube(pos(.763,1.322),pos(.157,1.352),.014,rubber);
    tube(pos(.442,1.311),pos(.698,1.359),.012,rubber);
    const light = k*.714;
    const lens = new T.CircleGeometry(.161,32).rotateY(PI).translate(light,.878,front-.02);
    part(artwork(lens,roundLight),alloy,.158);
    part(new T.RingGeometry(.116,.143,32).rotateY(PI).translate(light,.878,front-.025),0xfff6de,-1.1);
    box(light,.871,front-.029,.289,.041,.014,trim);
    part(new T.CircleGeometry(.042,16).rotateY(PI).translate(light,.871,front-.04),0x53606e,.213);
    part(new T.BoxGeometry(.104,.048,.03).rotateY(-k*.433).translate(k*.894,.55,front-.018),amber,-.64);
    const pane = patch(5,3,(u,v) => [x+k*.009,sill+.024+v*(header-sill-.044),
      mix(nose+.357+v*(brow-nose),-2.023,k>0 ? 1-u : u)]);
    part(artwork(pane,windowPane),white,.168);
    roundedFace(part,.979,2.199,.083,x+k*.012,1.492,-1.494,rubber,.079,angle);
    panel(windowPane,x+k*.02,1.954,-1.494,.859,1.179,angle,.217);
    if (k>0) {
      panel(windowPane,x+.021,.986,-1.494,.846,.735,angle,.139);
      tube([x+.033,.737,-1.816],[x+.033,1.639,-1.816],.019,door);
    } else roundedFace(part,.911,.909,.048,x-.02,.885,-1.494,paint,.084,angle);
    box(x+k*.029,1.268,-1.123,.043,.237,.056,trim);
    box(x,.363,-1.483,.164,.078,1.071,trim);
    box(x+k*.086,.394,-1.483,.014,.017,.981,door);
    tube([x,1.344,-2.578],[k*1.221,1.414,-2.556],.033,rubber);
    const mirror = shell([[1.393,.065,-.039,.047,.033],[1.448,.094,-.081,.059,.059],
      [1.716,.089,-.074,.06,.053],[1.752,.053,-.028,.043,.028]]);
    part(mirror.translate(k*1.219,0,-2.566),trim,.086);
    roundedFace(part,.157,.289,.041,k*1.219,1.58,-2.503,alloy,.335);
    panel(logos.Amazon,x+k*.009,1.846,1.071,3.426,1.006,angle,-.19);
    box(x,2.613,1.057,.014,.014,4.021,trim);
    box(x,.552,1.068,.031,.197,4.105,trim,.029);
    box(x+k*.011,.669,1.068,.029,.044,4.105,0x424a54,.08);
    box(x,.377,.439,.018,.171,2.884,trim,.029);
    box(x,.377,2.945,.018,.171,.35,trim,.029);
    box(x+k*.024,.626,-.829,.022,.042,.146,amber,-.59);
    for (const z of [-.963,.431,1.825]) part(patch(1,roof.length-1,(u,v,i,j) => {
      const [y,width] = roof.at(-1-j);
      return [k*(width+.003),y+.003,z-k*(u-.5)*.011];
    }),trim,.046);
  }
  for (const z of [-.963,.431,1.825]) box(0,2.918,z,1.414,.005,.011,trim);
  for (const x of [-.852,-.163,0,.163,.852])
    box(x,2.684,brow+.081,.099,.036,.061,amber,-.69);

  // A continuous red hoop frames the blue roll-up door, including both
  // rounded roof corners and the short inward returns above the step.
  roundedFace(part,2.028,2.454,.248,0,1.596,rear+.019,trim,.067,0,.181);
  roundedFace(part,1.616,2.045,.104,0,1.648,rear+.026,door,.065);
  roundedFace(part,1.429,1.856,.091,0,1.58,rear+.032,0x087eb3,.059);
  for (const y of [.958,1.334,1.71,2.086]) box(0,y,rear+.04,1.416,.012,.009,0x0d5778);
  panel(amazon,0,1.972,rear+.046,.551,.247,0,-.17);
  box(0,.813,rear+.045,.157,.069,.024,0x114864);
  for (const k of [-1,1]) {
    box(k*.965,1.772,rear+.04,.064,1.604,.046,led,-.46);
    box(k*.896,.974,rear+.04,.201,.057,.046,led,-.46);
    const turn = new T.TorusGeometry(.21,.031,8,12,PI/2);
    part(turn.rotateZ(k<0 ? PI/2 : 0).translate(k*.755,2.572,rear+.04),led,-.46);
    box(k*.591,.5,rear+.04,.188,.039,.036,0xac1227,-.31);
  }
  for (const x of [-.154,0,.154]) box(x,2.829,rear+.014,.078,.032,.052,0xfa1413,-.7);
  box(0,2.782,rear+.04,1.511,.063,.046,led,-.46);
  part(shell([[.235,.899,rear-.391,rear+.103,.138],[.311,1.018,rear-.421,rear+.116,.19],
    [.395,1.036,rear-.417,rear+.093,.196]]),trim,.032);
  box(0,.397,rear+.098,1.558,.016,.019,door);
  registration(1,.513,rear+.036);
  return axles;
}

export function deliveryTruck(model, carrier) {
  if (carrier==='Amazon') return amazonVan(model);
  const { part, box, shell, registration } = model, { panel, tube } = vehicleTrim(part);
  const mail = carrier==='USPS', ups = carrier==='UPS', fedex = carrier==='FedEx';
  const paint = ups ? 0x503426 : 0xf5f5f1, trim = ups ? 0x31241f : 0xbfc3c3;
  const rear = mail ? 2.19 : 3.57, front = -rear, w = mail ? .975 : 1.16;
  const roof = mail ? 2.249 : 3.08, r = mail ? .347 : .445;
  const axles = [front+(mail ? .89 : 1.05),rear-(mail ? .83 : 1.68)];
  const corner = mail ? .157 : ups ? .224 : .175;
  const belt = chassis(model,{front,rear,w,r,axles,paint,rim:fedex ? white : 0x9c9994,corner});
  const sill = mail ? 1.332 : 1.54, top = roof-(mail ? .167 : ups ? .43 : .363);
  const nose = front+(mail ? .92 : .835), brow = nose+(ups ? .249 : mail ? .334 : .434);
  const door = front+(mail ? 2.35 : 2.485), logo = logos[carrier];
  const hood = mail ? .977 : ups ? 1.278 : 1.175;
  const number = mail ? [875,856,146,33] : ups ? [882,891,136,33] : [882,925,136,32];
  part(shell([[belt-.01,w,front,rear,corner],[hood-.096,w,front+.013,rear,corner],
    [hood,w,front+.087,rear,corner],[sill,w,nose,rear,corner],
    [top,w,brow,rear,corner],[roof-.124,w-.009,brow+.074,rear-.003,.157],
    [roof-.069,w-.034,brow+.118,rear-.025,.154],[roof-.019,w-.093,brow+.215,rear-.053,.156],
    [roof,w-.164,brow+.299,rear-.114,.156]],7),paint,ups ? .102 : .067);
  const slope = (brow-nose)/(top-sill);
  const glassZ = (x,y) => nose+slope*(y-sill)-.019-.031*(1-(x/w)**2)+
    corner-Math.sqrt(corner**2-Math.max(0,Math.abs(x)-w+corner)**2);
  screen(part,mail ? [1829,185,-270,105] : cabGlass,w-.099,sill+.013,top,glassZ,.178);
  if (!mail) box(0,(top+sill)/2,glassZ(0,(top+sill)/2)-.005,.043,
    Math.hypot(brow-nose,top-sill),.031,rubber,0,Math.atan(slope));
  for (const k of [-1,1]) {
    const end = k*rear;
    part(shell([[.302,w-.061,end-.131,end+.131,.129],[.347,w+.021,end-.158,end+.158,.151],
      [.503,w+.021,end-.158,end+.158,.151],[.537,w-.019,end-.123,end+.123,.122]]),
      k<0 && ups ? 0x352319 : rubber,.043);
  }
  registration(-1,.421,front-.171);
  registration(1,.406,rear+.171);
  if (mail) {
    for (let i=0; i<3; i++)
      roundedFace(part,.632,.065,.024,0,.607+i*.105,front-.011,0x181c21,.017,PI);
    panel(number,0,top+.061,brow+.026,.453,.104,PI,-.11,-.26);
    panel(number,-.538,top+.081,rear+.014,.354,.074,0,-.11);
    for (let i=-6; i<=6; i++) box(i*.039,sill+.004,nose-.057,.018,.01,.066,rubber);
  } else {
    panel([1842,243,201,96],0,.846,front-.025,ups ? .892 : 1.039,.584,PI,.055);
    if (fedex) {
      const tilt = -Math.atan2(nose-front-.087,sill-hood);
      panel(logo,0,(hood+sill)/2+.012,(front+.087+nose)/2-.014,1.103,.348,PI,-.15,tilt);
    } else panel(number,0,1.189,front-.011,.22,.054,PI,-.42);
    for (const x of [-.881,-.157,0,.157,.881]) {
      box(x,top+.184,brow+.014,.141,.068,.069,rubber);
      box(x,top+.184,brow-.024,.103,.039,.016,amber,-.86);
    }
  }

  const gate = w-.268;
  for (let y=.861; y<roof-.25; y+=.278) box(0,y,rear+.002,gate*2,.008,.006,trim);
  box(0,roof-.151,rear+.015,gate*2+.115,.056,.054,trim,.069);
  box(0,.618,rear+.013,gate*2,.133,.041,alloy,.078);
  box(0,.787,rear+.028,.117,.157,.046,rubber);
  box(0,.789,rear+.057,.084,.044,.017,alloy,.143);
  box(0,roof-.083,rear+.014,.194,.056,.056,0xc91419,-.45);
  for (const k of [-1,1]) {
    const x = k*w, angle = k*PI/2;
    const decal = (rect,y,z,width,height=width*rect[3]/rect[2]) =>
      panel(rect,x+k*.022,y,z,width,height,angle,-.185);
    const split = door-(mail ? .817 : .924);
    const side = patch(5,3,(u,v) => [x+k*.012,mix(sill+.02,top-.044,v),
      mix(nose+corner+.026+(brow-nose)*v,split-.032,k>0 ? 1-u : u)]);
    part(artwork(side,windowPane),white,.17);
    const doorHeight = top-.329;
    for (const z of [split,door]) {
      box(x+k*.007,.331+doorHeight/2,z,.023,doorHeight,.021,rubber);
      box(x+k*.021,.331+doorHeight/2,z+.014,.016,doorHeight,.013,trim,.049);
    }
    const glassBase = mail ? 1.185 : 1.486;
    panel(windowPane,x+k*.012,(glassBase+top-.099)/2,(split+door)/2,door-split-.154,top-.099-glassBase,angle,.18);
    if (ups) panel(windowPane,x+k*.012,1.061,(split+door)/2,.625,.499,angle,.144);
    box(x+k*.033,mail ? 1.43 : 1.383,split+.048,.038,.201,.048,rubber);
    box(x+k*.046,mail ? 1.437 : 1.391,split+.048,.039,.123,.02,alloy,.116);
    box(x,.321,(split+door)/2,.145,.067,door-split+.048,alloy,.088);
    box(x+k*.013,top+.019,(split+door)/2,.045,.039,door-split+.084,trim,.052);
    const stem = nose+corner+.132, mx = x+k*.204;
    for (const y of [sill+.044,top-.04])
      tube([x,y,split-.041],[mx,y,stem],.017,alloy);
    tube([mx,sill+.044,stem],[mx,top-.04,stem],.016,alloy);
    for (const [offset,height] of [[.193,.149],[.457,.314]]) {
      const y = sill+offset*(mail ? .86 : 1.24), h = height*(mail ? .84 : 1.075);
      const housing = shell([[y-h/2,.065,stem-.064,stem+.044,.04],
        [y-h/2+.021,.087,stem-.081,stem+.052,.056],[y+h/2-.021,.087,stem-.081,stem+.052,.056],
        [y+h/2,.065,stem-.064,stem+.044,.04]],3);
      part(housing.translate(mx,0,0),mail ? alloy : rubber,.096);
      roundedFace(part,.146,h-.029,.026,mx,y,stem+.056,alloy,.33);
    }
    const wipeY = ups ? top-.044 : sill+.061;
    const wipe = (x,h) => [k*x,h,glassZ(x,h)-.032];
    tube(wipe(.711,wipeY),wipe(.226,wipeY+(ups ? -.172 : .086)),.013,rubber);
    tube(wipe(.109,wipeY+(ups ? -.193 : .118)),wipe(.845,wipeY+(ups ? -.076 : .068)),.016,rubber);
    const light = k*(mail ? .521 : .762), level = mail ? .773 : ups ? .889 : .949;
    panel(ups ? roundLight : squareLight,light,level,front-.033,mail ? .239 : .267,
      mail ? .18 : ups ? .267 : .204,PI,-.72);
    roundedFace(part,ups ? .119 : .197,.085,.04,ups ? k*.954 : light,ups ? level : level-.183,
      front-.035,amber,-.41,PI);
    box(x+k*.009,mail ? .806 : .914,front+.342,.036,.068,.122,amber,-.49);
    box(k*gate,roof/2+.192,rear+.014,.036,roof-.69,.031,trim);
    for (let i=0; i<4; i++) {
      const y = (mail ? 1.094 : .766)+i*(mail ? .224 : .173);
      const color = i%2 ? amber : i===2 && !mail ? 0xecefe7 : 0xe01b1b;
      roundedFace(part,.126,.181,.047,k*(w-.158),y,rear+.026,rubber);
      roundedFace(part,.088,.145,.034,k*(w-.158),y,rear+.031,color,-.39);
    }
    box(x+k*.008,roof-.15,(door+rear-.19)/2,.035,.046,rear-door-.19,trim,.071);
    if (mail) {
      // This LLV has paired convex fender mirrors and a high rear lookout.
      const pole = [x+k*.079,1.233,front+.346];
      tube([x,.971,front+.244],pole,.014,alloy);
      for (const d of [-1,1]) {
        const center = [pole[0]+d*.109,1.269,pole[2]];
        tube(pole,center,.011,alloy);
        part(new T.SphereGeometry(1,12,8).scale(.099,.099,.022).translate(...center),alloy,.268);
      }
      decal(logo,1.635,.975,1.108,.756);
      decal([1340,626,372,70],.911,.953,.835,.141);
      decal([1340,514,372,90],.841,(door+split)/2,.537,.14);
      for (const [y,color] of postalStripes) {
        const stop = rear-corner;
        part(patch(1,1,(u,v) => {
          const h = y+.061*(v-.5);
          const start = mix(front+.087,nose,(h-hood)/(sill-hood))+corner+.015;
          return [x+k*.029,h,mix(start,stop,k<0 ? u : 1-u)];
        }),color);
        part(patch(8,1,(u,v)=>{
          const a = (k<0 ? u : 1-u)*PI/2;
          return [k*(w-corner+(corner+.029)*Math.cos(a)),y+.061*(v-.5),stop+(corner+.029)*Math.sin(a)];
        }),color);
      }
      box(x+k*.029,1.113,1.831,.047,.082,.152,0xbf131e,-.43);
    } else {
      const span = rear-door-.236;
      box(x,1.39,door+span/2,.064,.081,span,trim,.079);
      box(x,1.304,door+span/2,.039,.059,span,ups ? 0xffbf46 : alloy,ups ? -.23 : .099);
      for (const [a,b] of [[door,axles[1]-.566],[axles[1]+.566,rear-.227]])
        box(x,.443,(a+b)/2,.052,.044,b-a,trim,.063);
      decal(number,1.418,split-.243,.339,.077);
      for (let i=0; i<5; i++) box(x+k*.006,1.12+i*.035,split-.157,.024,.015,.166,rubber);
      box(x,roof-.25,rear-.243,.054,.053,.123,0xd91519,-.33);
      if (ups) {
        decal(logo,1.974,door+.728,.733);
        decal([1029,203,510,64],1.811,2.311,1.728);
      } else {
        decal(logo,2.303,1.189,3.634);
        decal([1688,347,340,90],1.585,1.189-k*1.044,1.478,.289);
        decal([1694,434,330,57],1.187,door-.481,.592,.105);
      }
    }
  }
  const width = mail ? .876 : ups ? .786 : 1.544;
  panel(logo,0,mail ? 1.612 : 2.119,rear+.016,width,width*logo[3]/logo[2],0,-.18);
  if (mail) {
    for (const [y,color] of postalStripes)
      box(0,y,rear+.021,2*(w-corner),.061,.017,color);
    panel([1340,626,372,70],0,1.236,rear+.021,.788,.108,0,-.15);
    tube([.698,2.179,rear-.01],[1.048,2.201,rear+.142],.017,alloy);
    part(new T.SphereGeometry(1,16,8).scale(.137,.031,.098).rotateX(-.62)
      .translate(1.056,2.175,rear+.148),alloy,.31);
  } else if (ups) panel([688,918,166,27],0,1.409,rear+.023,.875,.141,0,-.31);
  else panel([1688,347,340,90],.455,1.791,rear+.016,.646,.155,0,-.18);
  return axles;
}

export function expressCoach(model, kind) {
  const { part,box,shell,registration } = model, { panel,tube } = vehicleTrim(part);
  const tall = kind==='Sound Transit double-decker';
  const rear = tall ? 6.42 : 9.01, front = -rear, w = 1.276, roof = tall ? 4.17 : 3.023;
  const sign = [1570,tall ? 710 : 798,476,79], number = [880,tall ? 958 : 990,137,33];
  const logoHeight = width => width*agency[3]/agency[2];
  const rake = y => .061*(y-1.1);
  const frontZ = (x,y) => front+rake(y)-.046+.032*(x/w)**2+
    .239-Math.sqrt(.239**2-Math.max(0,Math.abs(x)-w+.239)**2);
  const sections = tall ? [[front,rear,[-3.95,3.2,4.64]]] :
    [[front,.98,[-6.44,-.61]],[2.18,rear,[6.11]]];
  for (const [a,c,axles] of sections) {
    const sill = chassis(model,{front:a,rear:c,w,r:.49,axles,paint:blue,rim:white,corner:.239,waves:true});
    const brow = a===front ? a+rake(roof-.222) : a;
    part(shell([[sill-.01,w,a,c,.239],[roof-.222,w,brow,c,.239],
      [roof-.123,w-.019,brow+.048,c-.018,.252],[roof-.054,w-.072,brow+.123,c-.044,.25],
      [roof-.012,w-.146,brow+.226,c-.108,.239],[roof,w-.235,brow+.324,c-.17,.24]],7),white,.072);
    for (const k of [-1,1]) {
      const x = k*w, angle = k*PI/2;
      const side = (rect,y,z,width,height,gloss = .16,offset = .021) =>
        panel(rect,x+k*offset,y,z,width,height,angle,gloss);
      const row = (start,end,bottom,top,upper = false) => {
        const n = Math.round((end-start)/(upper ? 1.37 : 1.59)), step = (end-start)/n, y = (top+bottom)/2;
        box(x,y,(start+end)/2,.025,top-bottom+.047,end-start+.041,rubber);
        for (let i=0; i<n; i++) {
          const z = start+step*(i+.5);
          const pane = new T.PlaneGeometry(step-.039,top-bottom,2,2);
          if (i===n-1 && !upper) {
            const p = pane.attributes.position, j = k>0 ? 6 : 8;
            p.setX(j,p.getX(j)+k*.247);
          }
          const rect = [513+256*(i%2),upper ? 464 : 390,253,upper ? 166 : 243];
          part(artwork(pane.rotateY(angle).translate(x+k*.021,y,z),rect),white,upper ? .194 : .152);
        }
        if (upper) box(x+k*.022,bottom+.155,(start+end)/2,.009,.023,end-start-.074,0x121b24);
      };
      const door = a===front ? front+1.054 : a+1.021, high = tall ? 2.202 : 2.385;
      const start = k>0 ? door+.671 : a+.31, end = c===rear ? c-.881 : c-.25;
      if (k>0 && tall) {
        row(start,.34,1.137,high);
        row(1.702,end,1.137,high);
      } else row(start,end,1.137,high);
      if (tall) row(a+.461,c-.294,2.974,3.946,true);
      if (a===front) {
        const width = tall ? 2.527 : 2.417;
        side(agency,tall ? 2.595 : 2.705,a+(tall ? 2.138 : 4.45),width,logoHeight(width),-.19,.011);
        side(number,high-.142,a+2.117,.617,.157,-.57,.028);
        side(sign,high-.183,a+3.592,1.641,.242,-1.23,.033);
        side([646,330,114,56],1.043,a+1.836,.182,.088,0,.029);
        side([641,229,176,86],1.28,a+1.912,.238,.117,0,.029);
      } else side([677,853,191,32],2.687,a+2.335,1.713,.287,-.14,.011);
      if (c===rear) {
        side([693,885,158,32],1.244,c-2.164,.866,.176,-.5,.034);
        side([850,331,94,51],1.116,c-1.191,.168,.104);
        side(grille,tall ? 1.854 : .896,c-.538,.462,tall ? 1.667 : .774,.055);
        if (tall) side(grille,.657,c-.538,.466,.592,.051);
        else side(number,high-.148,c-1.364,.473,.118,-.57,.031);
        box(x,1.094,c-.858,.043,.019,1.079,alloy);
      }
      if (k>0) for (const z of tall ? [door,1.02] : [door]) {
        const h = high-.219;
        box(x+.033,high-h/2,z,.042,h,1.289,0x121820);
        for (const d of [-1,1]) {
          side(windowPane,high-h/2+.039,z+.317*d,.578,h-.158,.172,.061);
          tube([x+.067,1.055,z+d*.541],[x+.067,1.351,z+d*.274],.014,alloy);
        }
        box(x+.055,.257,z,.059,.044,1.28,alloy);
        box(x+.063,.315,z,.041,.019,1.216,amber);
        side([644,232,80,80],1.121,z+.316,.153,.153,0,.079);
      }
      for (const z of [a+.621,c-.49]) box(x,roof-.135,z,.036,.055,.118,amber,-.43);
      for (const z of axles) {
        for (const d of [-1,1]) box(x+k*.011,1.043,z+d*.644,.021,.043,.119,amber,-.38);
      }
      for (const z of [a+.487,c-.285]) box(x+k*.006,1.538,z,.011,2.371,.016,alloy);
    }
    if (tall) {
      for (const z of [-3.16,.53,3.74]) {
        box(0,roof+.021,z,1.317,.061,.793,alloy,.049);
        box(0,roof+.061,z,1.245,.026,.729,0xdcdfe0);
      }
    } else {
      const z = (a+c)/2;
      part(shell([[2.931,1.222,a+.353,c-.274,.251],[3.151,1.216,a+.705,c-.407,.258],
        [3.249,1.184,a+.926,c-.563,.211],[3.288,1.097,a+1.13,c-.72,.154]]),white,.069);
      box(0,3.288,z,1.9,.054,c-a-2.58,0xbac4ca);
      for (const k of [-1,1]) panel([435,650,230,230],k*.47,3.323,z+.69,.803,.803,0,.024,-PI/2);
    }
  }
  if (!tall) {
    box(0,1.718,1.58,2.347,2.843,1.331,rubber);
    for (let i=0; i<13; i++) {
      const z = .984+i*.099;
      part(shell([[.32,1.171,z-.044,z+.044,.038],[.387,1.254,z-.047,z+.047,.046],
        [3.078,1.254,z-.047,z+.047,.046],[3.211,1.146,z-.038,z+.038,.035]],2),0x62676c,.056);
    }
  }
  const brow = tall ? 2.259 : 2.385;
  screen(part,windshield,1.209,1.095,brow,frontZ,.177);
  screen(part,sign,1.212,brow,brow+.411,frontZ,-1.31);
  if (tall) {
    screen(part,[1559,185,270,63],1.146,2.769,3.933,frontZ,.195);
    for (const [y,h,tint] of [[2.717,.099,white],[2.95,.025,0xd6ba4f]]) {
      part(patch(18,1,(u,v) => {
        const x = (1-2*u)*(tint===white ? 1.205 : 1.093);
        return [x,y+(v-.5)*h,frontZ(x,y)-.01];
      }),tint,.071);
    }
  }
  part(shell([[.256,1.167,front-.088,front+.337,.163],[.311,1.253,front-.142,front+.335,.221],
    [.502,1.269,front-.131,front+.337,.226],[.587,1.222,front-.069,front+.325,.183]]),rubber,.042);
  box(0,.405,rear+.038,2.48,.259,.175,rubber);
  registration(-1,.418,front-.158);
  registration(1,.634,rear+.026);
  panel(grille,0,1.367,rear+.02,1.754,1.067,0);
  panel(sign,0,2.62,rear+.022,1.81,.301,0,-1.21);
  panel(agency,0,tall ? 3.45 : 2.155,rear+.021,1.658,logoHeight(1.658),0,-.22);
  panel(number,.771,1.039,front-.042,.403,.099,PI,-.5);
  panel([826,230,104,88],-.996,2.219,rear+.031,.248,.213,0);
  bikeRack(model,front-.109);
  for (const k of [-1,1]) {
    if (tall) {
      for (let i=0; i<3; i++) {
        const x = k*(.951+i*.056), y = .659+i*.154;
        panel(roundLight,x,y,front-.014,.151,.151,PI,-.48);
        if (i===2) part(new T.CircleGeometry(.061,16).rotateY(PI).translate(x,y,front-.018),amber,-.43);
      }
    } else panel([k>0 ? 700 : 857,948,k*157,75],k*.959,.791,front-.026,.431,.238,PI,-.72);
    const blade = (x,y) => [k*x,y,frontZ(x,y)-.024];
    tube(blade(.416,1.109),blade(.669,1.812),.013,rubber);
    tube(blade(.631,1.499),blade(.741,2.179),.019,rubber);
    for (const y of [2.269,2.358])
      tube([k*w,y,front+.515],[k*1.468,y,front-.062],.021,rubber);
    tube([k*1.468,2.361,front-.062],[k*1.468,2.042,front-.079],.022,rubber);
    const mirror = shell([[1.641,.061,front-.107,front-.028,.032],
      [1.688,.089,front-.159,front+.017,.064],[2.041,.089,front-.159,front+.017,.059],
      [2.089,.071,front-.132,front-.015,.045]],3);
    part(mirror.translate(k*1.468,0,0),rubber,.076);
    roundedFace(part,.146,.363,.038,k*1.468,1.865,front+.019,alloy,.289);
    box(k*1.051,1.403,rear+.018,.212,1.53,.071,rubber);
    for (const y of [.87,1.17,1.47,1.77]) {
      part(new T.CircleGeometry(.08,12).translate(k*1.051,y,rear+.06),y===1.47 ? amber : 0xfa2323,-.56);
    }
  }
  for (const x of [-.92,-.19,0,.19,.92]) {
    box(x,roof-.135,front+rake(roof-.222)+.031,.118,.052,.091,amber,-.68);
    box(x,roof-.111,rear-.007,.107,.051,.072,0xff1f22,-.64);
  }
  return sections.flatMap(([, , axles]) => axles);
}
