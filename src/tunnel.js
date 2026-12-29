import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { PI, point, trackStrip as strip, yaw } from './gfx.js';
import { MID, OTHER } from './roads.js';
import { terrainAt } from './routes.js';
import { tunnelLining } from './surfaces.js';

const iron = 0x394048, alloy = 0x889398, cable = 0x191e24;
const fluorescent = new Color(0xe1f6ff).multiplyScalar(3.8);
const sodium = new Color(0xffbe68).multiplyScalar(3.3);

// Half profiles, developed from the crown to the drain. The bored sections
// use segmental rings; the I-90 lids and Bellevue cut have a much flatter soffit.
function profile(bored) {
  const arc = [];
  for (let i=0; i<=12; i++) {
    const a = i*PI/24;
    const x = bored ? 2.97*Math.sin(a) : 2.97*(1-(1-i/12)**2);
    const y = 6.04-(bored ? 3.08*(1-Math.cos(a)) : .88*(i/12)**3);
    arc.push([x,y]);
  }
  if (!bored) arc.push([2.97,4.02]);
  arc.push([2.97,1.53],[2.83,.49],[2.49,-.24]);
  let distance = 0;
  return arc.map(([x,y],i) => {
    if (i) distance += Math.hypot(x-arc[i-1][0],y-arc[i-1][1]);
    return [x,y,distance];
  });
}
const ring = profile(true), box = profile(false);

// Share the track's exact cross sections at the ends of every streamed
// chunk. UVs are meters along the track and around the inside of the bore.
export function tunnelRuns(route, spans, body, ceiling, lights, walls) {
  const vertices = [], uv = [], colors = [], indices = [];
  const continuous = at => {
    const t = terrainAt(route,at);
    return t.area==='tunnel' && !t.station;
  };
  for (const s of spans) {
    const marker = route.geo.outbound(s+28);
    const bored = route.line===1 || marker<5100, section = bored ? ring : box;
    const warm = marker>4020 && marker<5060 || route.line===1 && marker>5800;
    const tint = new Color(warm ? 0xffcd8b : bored ? 0xc9d5d7 : 0xe3e2d9);
    const lamp = warm ? sodium : fluorescent;
    const run = (parts,x,y,w,h,color) => strip(parts,s,s+8,x,y,w,h,color);
    // Structural backing is also the outside of the tunnel in the orbit cutaway.
    run(ceiling,MID,6.56,14.46,.88,0x43484a);
    run(walls[-1],MID,3.07,.48,6.74,0x53585a);
    for (const k of [-1,1]) {
      const x = k>0 ? 0 : OTHER, wall = walls[k];
      const at = (d,u,h) => point(s+d,x+k*u,h);
      const fixture = (parts,d,u,h,w,r,l,c) => parts.box(...at(d,u,h),w,r,l,c,0,yaw(s+d));
      run(wall,x+k*3.32,3.17,.59,7.03,0x555b5c);
      for (const side of [-1,1]) {
        const first = vertices.length/3, n = section.length;
        for (let j=0; j<=4; j++) {
          for (const [u,h,arc] of section) {
            vertices.push(...at(j*2,side*u,h));
            uv.push(s+j*2,side*arc);
            colors.push(tint.r,tint.g,tint.b);
          }
          if (j===4) continue;
          for (let i=0; i<n-1; i++) {
            const a = first+j*n+i, c = a+n;
            if (k===side) indices.push(a,c,a+1,c,c+1,a+1);
            else indices.push(a,a+1,c,c,a+1,c+1);
          }
        }
      }
      // Direct-fixation track, a central drainage channel and raised escape walk.
      run(body,x,-.23,5.96,.16,0x605f5b);
      run(body,x,-.147,.34,.025,0x272b2b);
      for (const side of [-1,1]) {
        run(body,x+side*.72,-.132,.54,.069,0x949288);
        for (let d=0; d<8; d++) fixture(body,d,side*.72,-.093,.37,.046,.225,iron);
      }
      run(body,x-k*2.42,.063,1.08,.58,0x9c998c);
      run(body,x-k*1.916,.358,.074,.026,0xdbc493);
      run(body,x+k*1.59,-.126,.22,.051,cable);
      for (let d=0; d<8; d+=2) {
        fixture(body,d,-2.42,.356,1.06,.016,.026,iron);
        fixture(body,d,1.59,-.09,.23,.031,.12,alloy);
      }
      // Cable trays and fire main stay behind the signal cabinets.
      for (const h of [.73,1.03,1.28,1.45]) run(wall,x+k*2.65,h,.14,.092,cable);
      run(wall,x+k*2.67,.53,.138,.139,0x80473a);
      run(wall,x-k*2.64,1.34,.077,.069,alloy);
      for (const d of [1,5]) {
        fixture(wall,d,2.8,1.06,.063,1.46,.083,alloy);
        fixture(wall,d,-2.78,1.34,.36,.058,.066,iron);
        for (const h of [.62,1.17,1.57]) fixture(wall,d,2.72,h,.43,.057,.074,alloy);
        fixture(wall,d,2.65,1.06,.048,1.23,.076,iron);
      }
      const mount = bored ? 2.68 : 2.86;
      fixture(wall,4,mount,4.04,.22,.26,2.64,iron);
      fixture(lights,4,mount-.115,4.01,.066,.113,2.42,lamp);
      for (const d of [2.81,5.19]) fixture(wall,d,mount-.06,4.04,.26,.3,.073,alloy);
      fixture(ceiling,0,0,5.93,1.63,.139,.15,iron);
      ceiling.cyl(...at(0,0,5.73),.069,.31,0x775d47);
      fixture(lights,4,-1.93,.382,.066,.032,.39,0xfed68d);
      if (s%24===0) {
        fixture(wall,2,2.78,2.28,.39,1.08,.78,0x666e70);
        fixture(wall,2,2.57,2.28,.053,.98,.69,0x98a09c);
        fixture(wall,2,2.53,2.47,.043,.144,.27,0xe5aa45);
        fixture(wall,2,2.52,2.13,.042,.13,.045,cable);
        fixture(wall,2,-2.81,1.97,.25,.69,.39,0xaf3c30);
        fixture(lights,2,-2.67,2.13,.044,.086,.28,0xffeed2);
      }
      for (const d of [0,8]) {
        if (continuous(s+(d ? 12 : -4))) continue;
        // Recessed collars at the junction of a round bore and the square station box.
        for (const side of [-1,1]) for (let i=1; i<section.length; i++) {
          const [u,y] = section[i-1], [v,h] = section[i];
          ceiling.beam(at(d,side*u,y),at(d,side*v,h),.34,.16,0x92918b);
        }
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position',new Float32BufferAttribute(vertices,3));
  shape.setAttribute('uv',new Float32BufferAttribute(uv,2));
  shape.setAttribute('color',new Float32BufferAttribute(colors,3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const lining = new Mesh(shape,tunnelLining);
  lining.name = 'Tunnel lining';
  ceiling.parent.add(lining);
}
