import { Matrix4, MeshLambertMaterial, PlaneGeometry } from 'three';
import { PI, Parts, group, lit, texture } from './gfx.js';
import { shell } from './vehicles.js';

const white = 0xf1f4f3, navy = 0x17377a, teal = 0x00a8af, dark = 0x192231;
const steel = 0x64717b, glass = 0x172c42, silver = 0xc0cad2;

function livery(coach) {
  const map = texture(coach ? 1536 : 1024,256,(c,w,h) => {
    c.fillStyle = '#edf1f1';
    c.fillRect(0,0,w,h);
    for (const [i,tint] of ['#13bac1','#087689','#17377a'].entries()) {
      c.beginPath();
      c.moveTo(0,h);
      for (let x=0; x<=w; x+=3) {
        const wave = Math.cos(x / w * PI * (coach ? 8 : 6));
        c.lineTo(x,(coach ? 80 : 92) + i*15 + wave*23);
      }
      c.lineTo(w,h);
      c.fillStyle = tint;
      c.fill();
    }
    for (let x=0; x<w; x+=47) {
      c.fillStyle = '#102e461a';
      c.fillRect(x,0,1,h);
    }
    const pane = (x,y,width,height) => {
      c.beginPath();
      c.roundRect(x-width/2,y,width,height,8);
      c.fillStyle = '#0d1725';
      c.fill();
      c.fillStyle = '#264057';
      c.fillRect(x-width/2+5,y+5,width-10,height*.45);
    };
    if (coach) {
      for (let i=-5; i<=5; i++) pane(w/2+i*92,9,79,44);
      for (let i=-3; i<=3; i++) pane(w/2+i*98,127,84,47);
      for (const end of [-1,1]) {
        for (const x of [550,649]) pane(w/2+end*x,81,79,49);
        const door = w/2+end*436;
        c.fillStyle = '#0e2759';
        c.fillRect(door-48,100,96,156);
        for (const k of [-1,1]) {
          c.fillStyle = '#224998';
          c.fillRect(door+22*k-21,103,42,147);
          pane(door+22*k,112,27,59);
        }
        c.fillStyle = '#e2c264';
        c.fillRect(door-47,249,94,5);
        c.clearRect(w/2+end*504,210,end*264,46);
      }
    } else {
      for (const x of [175,424,849]) {
        c.fillStyle = '#253645';
        c.fillRect(x-90,6,180,51);
        c.fillStyle = '#778797';
        for (let y=11; y<57; y+=6) c.fillRect(x-89,y,178,2);
      }
      c.fillStyle = '#0a2252';
      for (let y=223; y<256; y+=8) c.fillRect(0,y,w,3);
    }
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = '900 66px Arial, sans-serif';
    c.fillText('SOUNDER',w/2,coach ? 237 : 197,415);
  });
  return new MeshLambertMaterial({map,alphaTest:.5,polygonOffset:true,polygonOffsetUnits:-2});
}

function trucks(b,z,centers) {
  for (const end of [-1,1]) {
    const pivot = z+end*centers;
    b.box(0,.78,pivot,2.42,.46,3.55,dark);
    for (const k of [-1,1]) {
      b.box(k*1.24,.63,pivot,.18,.4,3.32,steel);
      for (const axle of [pivot-1.24,pivot+1.24]) {
        b.cyl(k*.77,.42,axle,.42,.19,dark,0,0,PI/2);
        b.cyl(k*1.26,.51,axle,.24,.29,dark,0,0,PI/2);
        b.cyl(k*1.42,.51,axle,.13,.04,steel,0,0,PI/2);
      }
    }
  }
}

function locomotive(b,plane,z) {
  trucks(b,z,5.47);
  const body = (rows,color) => b.add(shell(rows),0,0,z,1,1,1,color);
  const belt = [2.42,1.52,-8.38,8.36,.45], brow = [2.91,1.52,-8.15,8.36,.42];
  body([[1.04,1.4,-8.57,8.33,.38],[1.35,1.52,-8.68,8.36,.45],belt],navy);
  body([belt,brow],teal);
  body([brow,[4.22,1.52,-7.12,8.36,.35],[4.5,1.25,-6.94,8.27,.38],[4.62,.96,-6.8,8.17,.31]],white);
  const sides = b.layer(livery(false));
  b.box(0,.72,z,2.42,.86,7.3,dark);
  b.box(0,.63,z-8.54,2.67,.93,.39,dark);
  b.box(0,.84,z-8.84,.52,.39,.79,steel);
  for (const k of [-1,0,1]) {
    b.box(k*.84,3.65,z-7.64,.77,1.16,.082,glass,.664);
    b.cyl(0,4.61,z+2.65+k*2.16,.88,.17,steel);
    b.cyl(0,4.72,z+2.65+k*2.16,.72,.07,dark);
  }
  const number = new MeshLambertMaterial({map:texture(160,64,c => {
    c.fillStyle = '#112032';
    c.fillRect(0,0,160,64);
    c.fillStyle = 'white';
    c.font = 'bold 51px Arial';
    c.fillText('903',37,50);
  })});
  for (const k of [-1,1]) {
    sides.add(plane,k*1.525,2.77,z+1.86,12.14,2.86,1,white,0,k*PI/2);
    b.box(k*1.53,3.64,z-5.97,.04,.94,1.21,glass);
    for (const dz of [-5.7,-4.9]) b.rod([k*1.57,1.12,z+dz],[k*1.57,3.09,z+dz],.04,silver);
    for (let i=0; i<4; i++) b.box(k*1.42,.44+i*.27,z-5.29,.38,.065,.77,silver);
    b.layer(number).add(plane,k*.82,2.99,z-8.15,.57,.224,1,white,-.56,PI);
    for (const x of [.15,.99]) {
      const y = x<.5 ? 2.96 : 1.43, front = z-(x<.5 ? 8.17 : 8.68);
      b.cyl(k*x,y,front,.163,.18,dark,PI/2);
      b.cyl(k*x,y,front-.099,.112,.05,0xffedb5,PI/2);
    }
    for (let i=0;i<3;i++) b.box(k*(.46+i*.35),.65,z-8.75,.152,.96,.036,white,0,0,-k*.55);
  }
  const badge = new MeshLambertMaterial({map:texture(256,144,c => {
    c.fillStyle = 'white';
    c.fill(new Path2D('M14 11H242V32H111C83 32 79 68 108 68H132V83H14Z M242 44H122V56H142C172 56 174 95 143 95H80V132H161V76H242Z'));
  }),alphaTest:.5});
  b.layer(badge).add(plane,0,1.92,z-8.559,1.13,.69,1,white,-.273,PI);
}

// Put the two coach pairs either side of the first bend and the diesel on
// the next tangent. Scale the entire set to the siding's wider drawn gauge.
export function sounder(parent,rail,offset) {
  const root = group(parent), b = new Parts(root,lit,true), plane = new PlaneGeometry();
  const heading = i => Math.atan2(rail[i+1][0]-rail[i][0],rail[i+1][1]-rail[i][1]);
  const [, [x,z], [u,v]] = rail;
  root.name = 'Sounder';
  root.position.set(x+offset,1.18,z);
  root.rotation.y = PI+heading(1);
  root.scale.setScalar(1.58/.77);
  const bend = Math.hypot(u-x,v-z)/root.scale.z;
  b.transform = new Matrix4().makeRotationY(heading(2)-heading(1)).setPosition(0,0,-bend);
  locomotive(b,plane,bend-60.54);
  const sides = livery(true);
  const coach = shell([[1.13,1.46,-12.52,12.52,.19],[1.26,1.52,-12.52,12.52,.19],
    [4.27,1.52,-12.52,12.52,.19],[4.56,1.34,-12.47,12.47,.23],[4.82,.95,-12.39,12.39,.27]]);
  const north = new Matrix4().makeRotationY(heading(0)-heading(1));
  for (const center of [-38.7,-12.9,12.9,38.7]) {
    b.transform = center>0 ? north : null;
    trucks(b,center,9.74);
    b.add(coach,0,0,center,1,1,1,white);
    b.box(0,.863,center,3.04,.78,16.16,navy);
    b.box(0,2.1,center-12.9,1.47,2.38,.84,dark);
    b.box(0,4.832,center,1.34,.12,16.1,silver);
    for (const k of [-1,1]) {
      b.layer(sides).add(plane,k*1.526,2.378,center,24.62,3.78,1,white,0,k*PI/2);
      b.box(0,4.806,center+k*10.39,1.86,.36,3.27,silver);
      b.box(0,4.99,center+k*10.39,1.34,.052,2.67,steel);
    }
  }
  // Full-width control cab at the Seattle end, diesel at the Tacoma end.
  b.box(0,2.05,51.24,2.99,1.76,.24,navy);
  b.box(0,2.99,51.25,2.97,.29,.26,teal);
  b.box(0,3.79,51.19,2.71,1.31,.46,glass,-.19);
  b.box(0,3.79,51.43,.047,1.3,.047,steel,-.19);
  b.box(0,.93,51.29,2.54,.58,.38,dark);
  for (const k of [-1,1]) {
    b.cyl(k*1.02,2.17,51.39,.205,.15,dark,PI/2);
    b.cyl(k*1.02,2.17,51.48,.115,.082,0xf14338,PI/2);
    b.cyl(k*.17,2.55,51.39,.132,.13,white,PI/2);
  }
  b.finish();
}
