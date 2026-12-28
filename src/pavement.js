export const asphalt = 0x636465, paint = 0xedeadf, gold = 0xf3b83f;
export const LANE = 3.25;
export const sidewalk = 0xc7c7bc;
export const CURB = 4.25, WALK = 5.5, MOUTH = 7.5;

export function street(mark, center = gold, wide = false, dashed = false) {
  const extra = wide ? LANE : 0;
  if (wide) mark(-.35,.35,asphalt);
  else mark(-.083,.083,center);
  for (const k of [-1,1]) {
    const band = (a,b,color) => mark(k<0 ? -b : a,k<0 ? -a : b,color);
    if (wide) {
      band(.35,.5,gold);
      band(.5,3.54,asphalt);
      band(3.54,3.69,dashed ? paint : asphalt);
    }
    band(wide ? 3.69 : .083,3.71+extra,asphalt);
    band(3.71+extra,3.86+extra,paint);
    band(3.86+extra,CURB+extra,asphalt);
    band(CURB+extra,WALK+extra,sidewalk);
  }
}

// Widen the approach lanes without stretching the sidewalks.
export const flared = u => u + Math.max(-1,Math.min(1,u/CURB))*LANE;

// Offsets start at the yellow line and increase toward the outer shoulder.
// Use the same bands on either side of a join, not paint laid over a second
// plane. The caller supplies the cross sections in its own coordinate frame.
export function carriageway(mark, lanes, dashed, pitch = LANE, inner = 1, outer = 1.2) {
  if (inner > .08) mark(-inner,-.08,asphalt);
  mark(Math.max(-inner,-.08),.08,gold);
  for (let i=0; i<lanes; i++) {
    const start = i*pitch, end = start+pitch, center = start+pitch/2;
    const wear = 0x565859;
    mark(start+.08,center-1.08,asphalt);
    mark(center-1.08,center-.54,wear);
    mark(center-.54,center+.54,asphalt);
    mark(center+.54,center+1.08,wear);
    mark(center+1.08,end-.08,asphalt);
    mark(end-.08,end+.08,i===lanes-1 || dashed ? paint : asphalt);
  }
  mark(lanes*pitch+.08,lanes*pitch+outer,asphalt);
}
