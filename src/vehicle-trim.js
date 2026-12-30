import * as T from 'three';
import { PI, roundedOutline } from './gfx.js';

const rubber = 0x1c1d20, alloy = 0xb4b9bc;

// The car atlas adds a second row of sheets below the original 2048 x 1024.
// UV0 is reserved for paint and plates.
export function artwork(g, [x,y,w,h], height = 1024) {
  const uv = g.attributes.uv.clone();
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x+w*uv.getX(i))/2048, 1-(y+h*(1-uv.getY(i)))/height);
  return g.setAttribute('uv1', uv);
}

export const carArtwork = (g,tile) => artwork(g,tile,2048);

// Share vertices within a panel for continuous reflections, not across a crease.
export function patch(cols, rows, at) {
  const g = new T.PlaneGeometry(1,1,cols,rows), { position,uv } = g.attributes;
  for (let i=0; i<uv.count; i++)
    position.setXYZ(i,...at(uv.getX(i),uv.getY(i),i%(cols+1),Math.floor(i/(cols+1))));
  g.computeVertexNormals();
  return g;
}

export function roundedFace(part,w,h,r,x,y,z,color,gloss,angle = 0,depth = 0) {
  const outline = roundedOutline(w/2,h/2,r);
  const g = new T.ShapeGeometry(outline,6);
  part(g.rotateY(angle).translate(x,y,z),color,gloss);
  if (depth) {
    const edge = outline.getPoints(6);
    const wall = patch(edge.length-1,1,(u,v,i)=>[edge[i].x,edge[i].y,-v*depth]);
    part(wall.rotateY(angle).translate(x,y,z),color,gloss);
  }
}

export function vehicleTrim(part) {
  const panel = (rect,x,y,z,w,h,angle,gloss = 0,tilt = 0) =>
    part(artwork(new T.PlaneGeometry(w,h).rotateX(tilt).rotateY(angle).translate(x,y,z),rect),0xfefefe,gloss);
  const tube = (a,c,r,color) => {
    const v = new T.Vector3(...c).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(r,r,v.length(),6,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    part(g.translate(...a.map((p,i) => (p+c[i])/2)),color,.08);
  };
  return { panel, tube };
}

// The front hub sits proud; the drive axle has a deep dished rim.
export function commercialWheel(part, k, z, width, r, rear, color) {
  const angle = k*PI/2, segments = r>.48 ? 24 : 20;
  const wheel = (profile, tint, gloss, detail) => {
    const points = profile.map(([radius,inset])=>new T.Vector2(r*radius,width-r*inset));
    const g = new T.LatheGeometry(points,segments);
    part(g.rotateZ(-angle).translate(0,r,z),tint,gloss,detail);
  };
  wheel([[.78,.73],[.96,.66],[1,.59],[1,.155],[.935,.074],[.82,.035],[.72,.047],[.61,.108]],
    0x282829,.011,'tire');
  const inset = rear ? .33 : 0, hub = width-r*inset;
  wheel([[.63,.102],[.62,.054],[.59,.04],[.56,.08],[.518,inset]],color,.105);
  const face = new T.CircleGeometry(r*.524,segments).rotateY(angle).translate(k*hub,r,z);
  part(artwork(face,[185,657,234,234]),color,.088);
  const cap = new T.CylinderGeometry(.117*r,.16*r,.07*r,12).rotateZ(-angle);
  part(cap.translate(k*(hub+.031*r),r,z),0x34363b,.038);
  const seam = new T.RingGeometry(.805*r,.821*r,segments);
  part(seam.rotateY(angle).translate(k*(width-.033*r),r,z),rubber);
}

export function bikeRack({ part,box },front) {
  const { tube } = vehicleTrim(part);
  for (const k of [-1,1]) {
    const bar = (a,b,r,color=alloy) =>
      tube([k*a[0],a[1],front-a[2]],[k*b[0],b[1],front-b[2]],r,color);
    bar([.544,.454,0],[.544,.558,.219],.047,0x282b30);
    bar([.544,.558,.219],[.69,1.209,.301],.025);
    bar([.774,.573,.242],[.69,1.209,.301],.021);
    bar([.69,1.209,.301],[.297,1.081,.279],.021);
    bar([.297,1.081,.279],[.41,.577,.245],.016);
    bar([.39,.711,.222],[.784,.711,.252],.015);
    bar([.39,.711,.222],[.39,.559,.327],.015);
    bar([.784,.711,.252],[.784,.559,.327],.015);
    box(k*.544,.599,front-.233,.102,.156,.118,0x474f55);
  }
  for (const y of [.555,.636,.933,1.081]) {
    const z = front-.145-y*.144;
    tube([-.786,y,z],[.786,y,z],.018,alloy);
  }
  tube([-.784,.559,front-.327],[.784,.559,front-.327],.015,alloy);
  box(0,1.086,front-.304,.249,.043,.061,0xffa500);
}
