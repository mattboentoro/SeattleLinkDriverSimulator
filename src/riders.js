import * as T from 'three';
import { PI, TAU, Parts, ease, keep, mix, pitch, point, yaw } from './gfx.js';
import { HALF, doorCenters } from './carbody.js';
import { boardingPlaces, cabinRise } from './interior.js';
import { DOORS } from './train.js';
import { clamp } from './drive.js';
import { ultra } from './quality.js';
import { ankle, dress, elbow, knee, leg, newRider, shoulder, sides, sole, wrist } from './rider-model.js';
import { cloth, gripWrist, hand, head, luggage, phone } from './rider-details.js';

const down = new T.Vector3(0,-1,0), axis = new T.Vector3(), bend = new T.Vector3();
const start = new T.Vector3(), end = new T.Vector3(), foot = new T.Vector3();
const torso = new T.Matrix4(), grip = new T.Matrix4(), prop = new T.Matrix4(), rotate = new T.Matrix4();
const smooth = x => ease(clamp(x,0,1));
const turn = (a,b,t) => a+t*Math.atan2(Math.sin(b-a),Math.cos(b-a));

const patch = keep(new T.PlaneGeometry(1,1).rotateX(-PI/2));
const shade = keep(new T.MeshBasicMaterial({
  transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1
}));
shade.onBeforeCompile = shader => {
  shader.vertexShader = `varying vec2 atFoot;\n${shader.vertexShader}`
    .replace('#include <begin_vertex>','#include <begin_vertex>\n atFoot = uv * 2. - 1.;');
  shader.fragmentShader = `varying vec2 atFoot;\n${shader.fragmentShader}`
    .replace('#include <opaque_fragment>', `
      float d = dot(atFoot,atFoot);
      diffuseColor.a = (.34*exp(-4.*d)+.47*exp(-12.*d))*(1.-smoothstep(.68,1.,d));
      #include <opaque_fragment>`);
};

// Solve a two-bone chain in the rider's local frame. The pole selects
// the side of the line on which the elbow or knee folds.
function joint(upper,lower,a,b,px,py,pz) {
  axis.subVectors(end,start);
  const length = axis.length();
  axis.divideScalar(length);
  const along = (a*a-b*b+length*length)/(2*length);
  bend.set(px,py,pz);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  upper.position.copy(start);
  lower.position.copy(start).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  upper.quaternion.setFromUnitVectors(down,axis.subVectors(lower.position,start).normalize());
  lower.quaternion.setFromUnitVectors(down,axis.subVectors(end,lower.position).normalize());
}

function pose(riders,mesh,id,time,walk,travel,sitting,lean,sway,platform,near) {
  const b = riders.parts, bones = mesh.skeleton.bones, [hips,spine] = bones;
  const rest = (1-walk)*(1-sitting), beat = time*.87+id*1.73;
  const stance = id%2 ? 1 : -1;
  const shift = rest*(stance*.71+.29*Math.sin(beat*.51));
  const reading = id%3!==1, both = reading && id%2===0;
  const glance = reading ? 1-walk*.69 : 0, bag = id%5<3;
  const stride = travel/(.96*mesh.scale.z);
  hips.position.set(.041*shift-.024*walk*Math.sin(TAU*stride),
    mix(.92-.036*walk*Math.cos(TAU*stride)**2,.577,sitting),-.01*rest);
  hips.rotation.set(0,.089*walk*Math.cos(TAU*stride),.041*shift);
  spine.position.copy(hips.position);
  spine.rotation.set(lean+.015+.05*glance+.036*walk+(bag ? .019 : 0)+.006*Math.sin(beat*2),
    .056*Math.sin(beat*.57)-.12*walk*Math.cos(TAU*stride),sway-.05*shift,'YXZ');
  spine.updateMatrix();
  torso.multiplyMatrices(mesh.matrix,spine.matrix);
  luggage(b,torso,id,time,walk,sitting>.65);
  head(b,torso,id,time,glance,near);
  if (reading) {
    grip.makeTranslation(both ? 0 : .117,.311-.169*walk+.005*Math.sin(beat*1.7),.343-.051*walk)
      .multiply(rotate.makeRotationX((both ? .99 : .73)-.24*walk));
    prop.multiplyMatrices(torso,grip);
    phone(b,id,prop);
  }
  for (const k of sides) {
    // The stance foot travels backwards exactly as far as the body
    // advances. Only the returning foot lifts and rolls off the toe.
    const phase = (stride+(k<0 ? .5 : 0))%1;
    const lift = walk*Math.max(0,-Math.sin(phase*TAU));
    const swing = walk*.48*(phase<.5 ? .5-2*phase : smooth(2*phase-1)-.5);
    const step = leg(k), shoe = bones[step+2];
    start.set(k*.09,0,0).applyQuaternion(hips.quaternion).add(hips.position);
    end.set(k*(.091+.019*rest),sole+.105*lift,mix(swing+rest*(k*.07-.012*stance),.411,sitting));
    joint(bones[step],bones[step+1],-knee,knee-ankle,k*.058,0,1);
    shoe.position.copy(end);
    const roll = lift*(.14-.26*Math.cos(TAU*phase));
    shoe.rotation.set(roll,k*(.079+.076*rest),0,'YXZ');
    if (platform && lift<.8) {
      foot.set(0,-sole+.002,.052).applyAxisAngle(down,-shoe.rotation.y).add(end);
      foot.y = .002;
      riders.shadows.transform = mesh.matrix;
      riders.shadows.add(patch,foot.x,foot.y,foot.z,.37-.25*lift,1,.62-.38*lift,0x10141c,0,shoe.rotation.y);
    }
    const holding = reading && (both || k>0);
    start.set(k*.19,shoulder-(bag ? .009 : 0),0).applyMatrix4(spine.matrix);
    if (holding) end.set(k*gripWrist[0],gripWrist[1],gripWrist[2]).applyMatrix4(grip);
    else end.set(k*mix(.219,.168,sitting),mix(-.071+.28*Math.abs(swing),.084,sitting),
      mix(.061+.038*k*shift-swing*.88,.293,sitting));
    end.applyMatrix4(spine.matrix);
    joint(bones[step+3],bones[step+4],shoulder-elbow,elbow-wrist,k*.35,-1,-.71);
    if (holding) prop.multiplyMatrices(torso,grip);
    else {
      prop.makeRotationX(-.148-.95*sitting+.83*swing).setPosition(end);
      prop.premultiply(mesh.matrix);
    }
    hand(b,id,k,prop,holding,near);
  }
}

function person(riders,id,s,x,facing,time,walk=0,travel=0,sitting=0,lean=0,sway=0,segment) {
  const mesh = riders.pool[riders.count++] ??= newRider(riders.parent);
  mesh.visible = true;
  const size = .936+(id*13%17)*.0072;
  mesh.scale.set(size*(.933+(id*7%8)*.016),mix(size,1,sitting),size);
  if (segment) {
    // Aboard the train, follow the rigid car half, not a fresh track sample.
    const {rear,offset,pivot} = segment, sign = rear ? -1 : 1, z = sign*(s-offset);
    mesh.position.set(sign*x,.548+cabinRise(z+HALF/2),z).applyQuaternion(pivot.quaternion).add(pivot.position);
    mesh.quaternion.copy(pivot.quaternion);
    if (rear) mesh.rotateY(PI);
  } else {
    // Step onto the raised tactile strip, then down to the door sill.
    const floor = .524+.031*smooth((2.11-Math.abs(x))/.19)-.007*smooth((1.55-Math.abs(x))/.24);
    mesh.position.set(...point(s,x,floor));
    mesh.rotation.set(pitch(s),yaw(s),0,'YXZ');
  }
  mesh.rotateY(facing);
  mesh.updateMatrix();
  const near = mesh.position.distanceToSquared(riders.eye)<(ultra ? 16 : 12)**2;
  dress(mesh,id,near);
  pose(riders,mesh,id,time,walk,travel,sitting,lean,sway,!segment && Math.abs(x)>1.85,near);
}

// Keep the boarding queue beside, not inside, the island lift and stair cores.
const narrowIsland = stop => stop.side < 0 && (stop.underground || stop.services[0] === 2 && stop.code < 60);

// Stagger the people sharing a door, not just the eight doors. Reverse
// the same queue when leaving and keep the scheduled dwell unchanged.
function queueProgress(slots,slot,progress) {
  if (progress===0 || progress===1) return progress;
  const door = slot%8;
  let delay = ((door*3)%8)*.007, duration = .95;
  for (const other of slots) {
    if (other===slot || other%8!==door) continue;
    if (other<slot) delay+=.14;
    duration-=.14;
  }
  return smooth((progress-delay)/duration);
}

// The platform end stays fixed even on an imprecise stop. The doorway
// moves with the train; measure the actual distance for foot placement.
function passenger(riders,d,slot,progress,exiting) {
  const di = slot%8, row = Math.floor(slot/8);
  const doorZ = DOORS[di], doorS = d.s-doorZ, sign = d.stop.side;
  const t = queueProgress(exiting ? d.plan.leave : d.plan.board,slot,progress);
  const waitFacing = -sign*PI/2;
  const waitS = d.stop.s-doorZ+(exiting ? 1 : -1)*(.427+row*.57);
  const narrow = d.stop.ramp || d.stop.name==='SeaTac/Airport' || narrowIsland(d.stop);
  const waitX = sign*(narrow ? 2.12+(slot%3)*.1 : 2.63+(slot%3)*.42);
  if (!t) return person(riders,slot,waitS,waitX,waitFacing,d.time);

  const segment = riders.train.segments[Math.floor(di/2)], dir = segment.rear ? -1 : 1;
  const door = segment.rear ? 1-di%2 : di%2, place = boardingPlaces[door][row];
  const dist = dir*(place.z-doorCenters[door]), z = doorZ+dist, x = dir*place.x;
  const seatedFacing = place.facing+(segment.rear ? PI : 0), seat = !place.standing;
  if (t===1) {
    const lean = .074*d.accel-.29*d.jolt;
    const sway = .018*Math.sin(d.time*2.31+slot)+d.v*.00157*Math.sin(d.s/44);
    person(riders,slot,z,x,seatedFacing,d.time,0,0,Number(seat),lean,sway,segment);
    return;
  }
  // Angle toward the inward-facing benches before reaching the camera in the gangway.
  const aisleX = place.z > doorCenters[1] ? x*.4 : 0;
  const path = [[waitS,waitX],[doorS,1.92*sign],[doorS,0],[d.s-z,aisleX],[d.s-z,x]];
  const lengths = [Math.hypot(doorS-waitS,waitX-1.92*sign),1.92,Math.hypot(dist,aisleX),Math.abs(x-aisleX)];
  const total = lengths[0]+lengths[1]+lengths[2]+lengths[3];
  const at = distance => {
    let i = 0;
    while (i<3 && distance>lengths[i]) distance -= lengths[i++];
    const f = clamp(distance/lengths[i],0,1), a = path[i], b = path[i+1];
    return [mix(a[0],b[0],f),mix(a[1],b[1],f)];
  };
  const travel = total*t, direction = exiting ? -1 : 1;
  const [s,u] = at(travel), a = at(travel-.26*direction), b = at(travel+.26*direction);
  const start = smooth(travel/.39), finish = smooth((total-travel)/.77);
  const heading = turn(waitFacing,Math.atan2(b[1]-a[1],a[0]-b[0]),start);
  const aboard = travel >= lengths[0] && Math.abs(u) <= 1.34;
  person(riders,slot,aboard ? d.s-s : s,u,turn(heading,seatedFacing,1-finish),d.time,start*finish,
    exiting ? total-travel : travel,seat ? 1-finish : 0,0,0,aboard ? segment : undefined);
}

export class Riders {
  constructor(parent, train) {
    this.parent = parent;
    this.train = train;
    this.pool = [];
    // Allow seven hardware pieces per pack in a 40-slot manifest,
    // with room for the two closest platforms.
    this.parts = new Parts(parent,cloth,true,384);
    this.shadows = new Parts(parent,shade,false,128);
  }
  update(d,eye) {
    const {leave,stay,board} = d.plan;
    this.eye = eye;
    this.count = 0;
    this.parts.begin();
    this.shadows.begin();
    const split = leave.length && board.length ? .44 : leave.length ? 1 : 0;
    for (const slot of stay) passenger(this,d,slot,1,false);
    for (const slot of leave) passenger(this,d,slot,1-Math.min(1,d.transfer/split),true);
    if (d.distance<190) for (const slot of board)
      passenger(this,d,slot,Math.max(0,(d.transfer-split)/(1-split)),false);
    for (const st of d.route.stops) {
      if (Math.abs(st.s-d.s)>150) continue;
      for (let i=0; i<7; i++) {
        const offset = i<3 ? 4+i*2.33 : 17-12.8*i;
        const waiting = st.ramp || st.name==='SeaTac/Airport' ? 4.73 :
          narrowIsland(st) ? 2.32 : 2.51+(i%3)*.521;
        person(this,71+i+st.id,st.s+offset,st.side*waiting,st.side*(-PI/2+.42*Math.sin(i-.29)),d.time);
      }
    }
    for (let i=this.count; i<this.pool.length; i++) this.pool[i].visible = false;
    this.parts.finish();
    this.shadows.finish();
  }
}
