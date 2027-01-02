import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Group, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene, Texture, Vector2, Vector3 } from 'three';
import { makeRoute, platformDestinations, terrainAt, trackStep } from '../src/routes.js';
import { Drive, MPH, OBSTACLE_BUFFER, SIGNAL_HOLD } from '../src/drive.js';
import { airportAt, inExtension, platformAt, project, stadiumDistrict } from '../src/geography.js';
import stationBlocks from '../src/station-blocks.json' with { type: 'json' };
import { expressway, freewayDrop, freewaySeam, frontage, intersections, LANE, MID, OTHER, opposingPoint, RIM, riverBanks,
  northRamps, roadCenter, roadSurface, stadiumAvenues, STAR_LAKE_EXIT, STREET_Y, trail520 } from '../src/roads.js';
import { Parts, dispose, point, setTrack, trackStrip } from '../src/gfx.js';
import { technologyBridge } from '../src/technology.js';
import { airportLayout, airportPierGap, airportRoads, stationFrame } from '../src/airport-roads.js';
import { airfield, buildAirport, terminal } from '../src/airport.js';
import { airportPlatform, SEA_WALK } from '../src/airport-stations.js';
import { bellevueFrame, bellevueRoads, bellevueStructures, southBellevueRoads } from '../src/bellevue-roads.js';
import { bellevuePlatform, bellevuePortal } from '../src/bellevue-stations.js';
import { HALF, cabPanels, doorCenters, opposingTrack, sidePanel } from '../src/carbody.js';
import { MetroGround } from '../src/metro.js';
import { StationBlocks, frontagePlot, southBellevueBlocks } from '../src/blocks.js';
import { asphalt, gold, paint, sidewalk } from '../src/pavement.js';
import { buildBusBase, busBases } from '../src/bus-bases.js';
import { lakeCrossing, mast, riverBend } from '../src/scenery.js';
import { overheadRoads, roadBridge } from '../src/overpasses.js';
import { stationArchitecture } from '../src/station-architecture.js';
import { nameBoard, stationSigns } from '../src/signs.js';
import { platformEquipment } from '../src/station-details.js';
import { stationSite } from '../src/station-sites.js';
import { buildExtensionRoad, extensionRoads } from '../src/extension-roads.js';
import { shorelineTransit, transferGarage } from '../src/extension-stations.js';
import { undergroundStation } from '../src/underground.js';
import { tunnelRuns } from '../src/tunnel.js';
import { leds, railSignal } from '../src/rail-signal.js';
import { freightYard, gantry, guideLocations, highwayDetails, localFeatures, signalArm } from '../src/wayside.js';
import { bus, busAtlas, carAtlas, distantCar, trafficFleet, vehicle, workCar } from '../src/vehicles.js';
import { stationGlass } from '../src/surfaces.js';
import { buildStadiumDistrict } from '../src/stadiums.js';
import { junction, stadiumTurnout } from '../src/junction.js';
import { water } from '../src/water.js';
import atlas from '../src/metro-atlas.json' with { type: 'json' };

const trunk = ['Roosevelt', 'U District', 'University of Washington', 'Capitol Hill',
  'Westlake', 'Symphony', 'Pioneer Square', 'International District/Chinatown'];

// Record painted labels, but raycast the real sign and support geometry.
function signCanvas(t, textWidth = 120) {
  const gradient = () => ({ addColorStop(){} });
  const ctx = { fillRect(){}, clearRect(){}, strokeRect(){}, strokeText(){}, beginPath(){}, roundRect(){}, stroke(){}, setLineDash(){},
    moveTo(){}, lineTo(){}, bezierCurveTo(){}, arc(){}, closePath(){}, fill(){}, clip(){}, drawImage(){},
    translate(){}, scale(){}, rotate(){}, save(){}, restore(){},
    measureText: () => ({ width: textWidth }), createLinearGradient: gradient, createRadialGradient: gradient };
  globalThis.document = { createElement() {
    const canvas = { labels: [], fonts: [], getContext: () => c };
    const c = { ...ctx, canvas, fillText(value) {
      canvas.labels.push(String(value));
      canvas.fonts.push(this.font);
      canvas.ink = this.fillStyle;
    } };
    return canvas;
  } };
  globalThis.Path2D = class {};
  t.after(() => { delete globalThis.document; delete globalThis.Path2D; });
}

test('the raked Link cab meets continuous painted headers without filling the sliding doorways', () => {
  const { front, brow } = cabPanels(), cab = new Mesh(front);
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, 1));
  const noseAt = y => {
    ray.ray.origin.set(0, y, -1);
    return ray.intersectObject(cab)[0].point.z;
  };
  const angle = Math.atan((noseAt(3) - noseAt(1.5)) / 1.5) * 180 / Math.PI;
  assert.ok(Math.abs(angle - 15) < .1, `Windscreen rake: ${angle}`);
  for (const side of [-1, 1]) {
    const wall = new Mesh(sidePanel(side));
    const sample = (z, y, object = wall) => {
      ray.ray.origin.set(side * 2, y, z);
      ray.ray.direction.set(-side, 0, 0);
      return ray.intersectObject(object)[0];
    };
    for (const dir of [-1, 1]) {
      const leaf = new Mesh(sidePanel(side, dir));
      for (const center of doorCenters) {
        const z = center + dir * .36;
        assert.equal(sample(z, 1.7), undefined, 'Open door must be clear');
        const header = sample(z, 3.23), sill = sample(z, .35), closed = sample(z, 1.7, leaf);
        assert.ok(header && sill && closed, `Missing paint at ${side}, ${z}`);
        assert.ok(Math.abs(header.uv.x - closed.uv.x) < 1e-6);
        assert.ok(Math.abs(sill.uv.x - closed.uv.x) < 1e-6);
        assert.ok(Math.abs(header.uv.y - sample(center + dir * .9, 3.23).uv.y) < 1e-6);
      }
      dispose(leaf);
    }
    dispose(wall);
  }
  dispose(cab);
  brow.dispose();
});

test('rail heads follow both track curves and grades through the joins between spans', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.2);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const r = makeRoute(line,reverse), { yaw, point } = r.geo.track;
    setTrack(r);
    let bend = 0, crest = 0;
    const turn = s => Math.abs(Math.sin(yaw(s+8)-yaw(s)));
    const rise = s => Math.abs(r.height(s)+r.height(s+8)-2*r.height(s+4));
    for (let s=8; s<r.stops.at(-1).s-8; s+=8) {
      if (turn(s)>turn(bend)) bend = s;
      if (rise(s)>rise(crest)) crest = s;
    }
    for (const start of [bend,crest]) {
      const root = new Group(), rails = new Parts(root);
      for (const x of [.72,OTHER-.72]) for (let s=start-8; s<=start+8; s+=8)
        trackStrip(rails,s,s+8,x,-.01,.085,.041,0xbac2c6);
      rails.finish();
      root.updateMatrixWorld(true);
      for (const x of [.72,OTHER-.72]) for (const edge of [-.032,.032]) {
        for (let s=start-1; s<=start+9; s+=.25) {
          ray.ray.origin.set(...point(s,x+edge,r.height(s)+.1));
          const [hit] = ray.intersectObject(root);
          assert.ok(hit && Math.abs(hit.point.y-r.height(s)-.01)<.01,`Off rail at ${s}`);
        }
      }
      dispose(root);
    }
  }
});

test('stop dots flank each rail score, with dots only at the origin and in Practice', async t => {
  signCanvas(t);
  const { World } = await import('../src/world.js');
  const route = makeRoute(2);
  const index = route.stops.findIndex(st => st.name === 'Mercer Island');
  setTrack(route);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, .3);
  for (const [origin, training] of [[index, false], [index - 1, false], [index - 1, true]]) {
    const root = new Group(), d = new Drive(route, origin, { training });
    if (origin !== index) {
      d.completeStop(!training);
      d.s = d.stop.s - 12;
    }
    const world = new World(root, route, new Texture(), {});
    world.stream(d, 0);
    const markers = world.items.get(`stop${index}`).markers;
    markers.updateMatrixWorld(true);
    const hit = (offset, x = 0) => {
      ray.ray.origin.set(...route.geo.track.point(d.stop.s + offset, x, route.height(d.stop.s) + .1));
      return ray.intersectObject(markers)[0];
    };
    const dot = (offset, side) => {
      const { object, instanceId } = hit(offset, side * 1.23);
      const color = new Color();
      object.getColorAt(instanceId, color);
      return color.getHex();
    };
    const teal = dot(-5, 1), green = dot(-1, 1);
    assert.notEqual(teal, green);
    for (const side of [-1, 1]) {
      assert.deepEqual([-7, -5, -3, -1, 1, 3, 5, 7].map(z => dot(z, side)),
        [teal, teal, teal, green, green, teal, teal, teal]);
    }
    for (const [z, label, color] of [[-5, '5', teal], [0, '10', green], [5, '5', teal]]) {
      if (training || origin === index) assert.equal(hit(z), undefined);
      else {
        const { material } = hit(z).object;
        assert.deepEqual(material.map.image.labels, [label]);
        assert.equal(material.color.getHex(), color);
        assert.ok(material.transparent && material.opacity > 0 && material.opacity < 1);
        assert.ok(hit(z + .5).uv.y > hit(z - .5).uv.y, 'Numbers must face the approaching cab');
      }
    }
    dispose(root);
  }
});

test('both Stadium tracks connect to the East Link flyover outside the Chinatown portal', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, .24);
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse), root = new Group();
    setTrack(route);
    junction(root, route, buildStadiumDistrict(root, route));
    root.updateMatrixWorld(true);
    const { toe, rise } = stadiumTurnout(route);
    const at = route.geo.outbound;
    assert.notEqual(terrainAt(route, at(toe)).area, 'tunnel');
    for (const side of [-1, 1]) for (const rail of [-.72, .72]) {
      // Probe the running gauge at the toe and either side of the ramp seam.
      for (const [marker, offset] of [[toe + .2, 3.45], [rise - .15, 9.21], [rise + .15, 9.21]]) {
        const s = at(marker), x = MID + side * offset + rail;
        ray.ray.origin.set(...route.geo.track.point(s, x, route.height(s) + .2));
        const [hit] = ray.intersectObject(root);
        assert.ok(hit && hit.distance < .21, `Missing ${reverse ? 'inbound' : 'outbound'} rail at ${marker}, ${x}`);
      }
    }
    dispose(root);
  }
});

test('the 1 Line barriers meet the sloping ground at the Chinatown switch', t => {
  signCanvas(t);
  const ray = new Raycaster(), down = new Vector3(0,-1,0), up = new Vector3(0,1,0);
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), root = new Group(), barriers = new Group();
    const { stopAt } = route.junction;
    setTrack(route);
    root.add(barriers);
    junction(barriers,route,buildStadiumDistrict(root,route));
    const ground = roadSurface(root,route,stopAt-5,stopAt+5,[]);
    root.updateMatrixWorld(true);
    for (const side of [-1,1]) for (const s of [stopAt-3,stopAt+2]) {
      const probe = new Vector3(...route.geo.track.point(s,MID+side*6.31,1.5));
      ray.set(probe,down);
      const floor = ray.intersectObject(ground)[0].point.y;
      const top = ray.intersectObject(barriers)[0]?.point.y;
      ray.set(probe.setY(floor-.5),up);
      const base = ray.intersectObject(barriers)[0]?.point.y;
      assert.ok(base <= floor && top > floor+1 && top < floor+1.3,
        `Barrier at ${s}, side ${side}: base ${base}, ground ${floor}, top ${top}`);
    }
    dispose(root);
  }
});

test('both lines share a straight Chinatown approach with the same two diverging tracks', () => {
  for (const reverse of [false,true]) {
    const one = makeRoute(1,reverse), two = makeRoute(2,reverse);
    const toe = one.junction.switchAt, merge = two.junction.switchAt, dir = reverse ? -1 : 1;
    const a = one.geo.track, b = two.geo.track;
    const start = new Vector3(...a.point(toe,MID)), other = new Vector3(...b.point(merge,MID));
    const across = new Vector3(Math.cos(a.yaw(toe)),0,-Math.sin(a.yaw(toe)));
    for (let d=-20; d<=38; d++) {
      const s = toe+dir*d, t = merge+dir*d;
      const middle = new Vector3(...a.point(s,MID)).sub(start);
      assert.ok(Math.abs(middle.dot(across))<.001,'Stadium tracks should run straight through the points');
      const left = new Vector3(...opposingPoint(two,t,0)).sub(other);
      const right = new Vector3(...b.point(t)).sub(other);
      assert.ok(left.lerp(right,.5).distanceTo(middle)<.001,'The two decks should straddle the same alignment');
      if (d<=0) assert.ok(Math.abs(a.yaw(s)-b.yaw(t))<.001);
    }
  }
});

test('the Redmond flyovers straddle two Stadium leads and rejoin on both sides of the bend', async t => {
  signCanvas(t);
  const { World } = await import('../src/world.js');
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), root = new Group(), dir = reverse ? -1 : 1;
    const d = new Drive(route,route.legs.indexOf(route.junction));
    setTrack(route);
    const world = new World(root,route,new Texture(),{});
    d.s = route.junction.signal;
    world.stream(d,0);
    junction(root,route,buildStadiumDistrict(root,route));
    root.updateMatrixWorld(true);
    const place = opposingTrack(route), train = new Group();
    const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,10);
    const { point } = route.geo.track;
    for (const distance of [-8, 16, 38, 64, 96, 120, 174]) {
      const s = route.junction.switchAt + dir*distance, y = route.height(s);
      place(train,s,0,false);
      const cab = new Vector3(...point(s,0,y)), span = cab.distanceTo(train.position);
      if (distance===-8 || distance===174) assert.ok(Math.abs(span+OTHER)<.01);
      if (distance===38 || distance===64) assert.ok(span>12,'Flyovers should separate around the 1 Line');
      for (const side of [-1,1]) {
        ray.ray.origin.copy(train.localToWorld(new Vector3(side*.72,0,0)));
        ray.ray.origin.y = y+.2;
        assert.ok(Math.abs(ray.intersectObject(root)[0]?.point.y-y)<.04,`Missing running rail at ${s}`);
      }
      if (distance!==38) continue;
      ray.ray.origin.set(...point(s,-span/2,y+.2));
      assert.ok(ray.intersectObject(root)[0].point.y<0,'A shared slab still spans the gap');
      for (const side of [-1,1]) for (const rail of [-.72,.72]) {
        ray.ray.origin.set(...point(s,-span/2+side*3.45+rail,y+.2));
        const [hit] = ray.intersectObject(root);
        assert.ok(hit && Math.abs(hit.point.y+.035)<.02,'Missing or obstructed Stadium rail');
      }
    }
    dispose(root);
  }
});

test('opposing cars face back along the other rail and stay coupled through bends and grades', () => {
  const front = new Group(), rear = new Group();
  const facing = new Vector3(), along = new Vector3(), rail = new Vector3();
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), place = opposingTrack(route);
    for (let s = -48; s <= route.stops.at(-1).s; s += 17) {
      place(front, s, 0, false);
      place(rear, s, HALF, true);
      rail.set(...opposingPoint(route,s,route.height(s)));
      assert.ok(front.position.distanceTo(rail) < .001);
      along.subVectors(front.position, rear.position);
      assert.ok(Math.abs(along.length() - HALF) < .05);
      along.normalize();
      assert.ok(facing.set(0, 0, -1).applyQuaternion(front.quaternion).dot(along) > .99);
      assert.ok(facing.set(0, 0, -1).applyQuaternion(rear.quaternion).dot(along) < -.99);
    }
  }
});

test('each pantograph touches the rendered contact wire on grades and both tracks of the flyover', async t => {
  signCanvas(t);
  const { Train } = await import('../src/train.js');
  const { World } = await import('../src/world.js');
  const logo = { naturalWidth: 1, naturalHeight: 1 };
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), root = new Group(), d = new Drive(route);
    setTrack(route);
    const world = new World(root, route, new Texture(), {});
    const train = new Train(root, route, { link: logo, agency: logo, nose: logo });
    const other = opposingTrack(route), ray = new Raycaster();
    const support = new Group(), parts = new Parts(support);
    train.root.updateMatrixWorld(true);
    const shoe = train.segments[0].arm, z = shoe.getWorldPosition(new Vector3()).z;
    mast(parts, 2.33, z);
    parts.finish();
    support.updateMatrixWorld(true);
    for (const x of [.65, .8, .92, 1]) {
      ray.far = 1;
      ray.set(new Vector3(x, 6, z), new Vector3(0, -1, 0));
      const surface = ray.intersectObject(shoe)[0].point;
      ray.set(surface.add(new Vector3(0, 0, -.5)), new Vector3(0, 0, 1));
      assert.equal(ray.intersectObject(support).length, 0, `Mast clips the collector at ${x}`);
    }
    dispose(support);
    d.s = route.junction.switchAt;
    world.stream(d, 0);
    world.root.updateMatrixWorld(true);
    const spans = [...world.items].filter(([key]) => key.startsWith('world')).map(([, item]) => item.obj);
    for (const position of [undefined, other]) for (const distance of [-16, 37, 108, 192]) {
      const s = d.s + (reverse ? -distance : distance);
      train.move(s, 0, -1, position);
      train.root.updateMatrixWorld(true);
      for (const { arm, offset } of train.segments) {
        ray.far = 3;
        ray.ray.origin.copy(arm.localToWorld(new Vector3(0, 3, 0)));
        ray.ray.direction.set(0, -1, 0).transformDirection(arm.matrixWorld);
        const top = ray.intersectObject(arm)[0].point;
        // Sight along the actual top face, not the nominal rail height.
        ray.ray.direction.set(1, 0, 0).transformDirection(arm.matrixWorld);
        ray.ray.origin.copy(top).addScaledVector(ray.ray.direction, -.8);
        ray.far = 1.6;
        assert.ok(ray.intersectObjects(spans).length, `Lost contact at ${s}, half ${offset}, opposing ${!!position}`);
      }
    }
    dispose(root);
  }
});

test('waiting riders shift weight without moving their marks or lifting either sole', async t => {
  signCanvas(t);
  const { Riders } = await import('../src/riders.js');
  const route = makeRoute(1,true), drive = new Drive(route);
  const root = new Group(), crowd = new Riders(root);
  setTrack(route);
  const { s, side } = drive.stop, ground = route.height(s)+.523;
  const eye = new Vector3(...route.geo.track.point(s,0,ground+1.55));
  const soles = mesh => {
    const p = new Vector3(), left = new Box3(), right = new Box3();
    for (let i=0; i<mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i,p);
      const foot = p.x<0 ? left : right;
      p.applyMatrix4(mesh.matrixWorld);
      assert.ok(p.y>=ground-.001,'Foot below the tiles');
      if (p.y<ground+.003) foot.expandByPoint(p);
    }
    for (const box of [left,right]) {
      const size = box.getSize(p);
      assert.ok(size.x*size.z>.02,'Heel and toe must both be planted');
    }
    return [left,right];
  };
  const poses = [];
  for (const time of [0,3,6]) {
    drive.time = time;
    if (time===6) eye.y+=50;
    crowd.update(drive,eye);
    root.updateMatrixWorld(true);
    const commuters = root.children.filter(o=>o.isSkinnedMesh && o.visible);
    assert.equal(commuters.length,drive.plan.board.length+7);
    for (const [i,[at,across]] of [[4,2.51],[6.33,3.031],[8.66,3.552]].entries()) {
      const target = new Vector3(...route.geo.track.point(s+at,side*across,ground));
      const mesh = commuters.find(o=>o.position.distanceTo(target)<.004);
      assert.ok(mesh,`Missing commuter at ${at}`);
      const feet = soles(mesh), hips = mesh.skeleton.bones[0].position;
      if (!time) poses.push({ feet, hips:hips.clone(), detail:mesh.geometry.index.count });
      else {
        assert.ok(hips.distanceTo(poses[i].hips)>.001);
        for (const [j,box] of feet.entries()) {
          const before = poses[i].feet[j].getCenter(new Vector3());
          assert.ok(box.getCenter(new Vector3()).distanceTo(before)<.003);
        }
        if (time===6) assert.ok(mesh.geometry.index.count<poses[i].detail/2);
      }
    }
  }
  dispose(root);
});

test('boarding keeps a support foot planted and seated passengers follow the articulated car', async t => {
  signCanvas(t);
  const { Riders } = await import('../src/riders.js');
  const { Train } = await import('../src/train.js');
  const route = makeRoute(2), drive = new Drive(route,route.stops.findIndex(st=>st.code===53));
  const root = new Group();
  const logo = { naturalWidth:1, naturalHeight:1 };
  setTrack(route);
  const train = new Train(root,route,{link:logo,agency:logo,nose:logo});
  const riders = new Riders(root,train), eye = new Vector3(...route.geo.track.point(drive.s,0,1.8));
  const update = progress => {
    drive.transfer = progress;
    train.move(drive.s,drive.platform ? 1 : 0,drive.stop.side);
    riders.update(drive,eye);
    root.updateMatrixWorld(true);
  };
  const p = new Vector3();
  let stepped = false;
  for (let i=0; i<=20; i++) {
    update(i/20);
    const slots = drive.plan.board;
    for (const [j,slot] of slots.entries()) {
      const next = slots.indexOf(slot+8);
      if (next<0) continue;
      const gap = riders.pool[j].position.distanceTo(riders.pool[next].position);
      assert.ok(gap>.42,`Riders overlap at door ${slot%8} on step ${i}`);
    }
    const mesh = riders.pool[0], minimum = [Infinity,Infinity];
    for (let j=0; j<mesh.geometry.attributes.position.count; j++) {
      mesh.getVertexPosition(j,p);
      const k = Number(p.x>0);
      minimum[k] = Math.min(minimum[k],p.y);
    }
    assert.ok(Math.abs(Math.min(...minimum))<.001,`Lost contact at step ${i}`);
    stepped ||= Math.max(...minimum)>.04;
  }
  assert.ok(stepped,'Feet must alternate rather than slide');
  const relative = (slot,i) => train.segments[Math.floor((slot%8)/2)].pivot.worldToLocal(riders.pool[i].position.clone());
  const seats = new Map(drive.plan.board.map((slot,i)=>[slot,relative(slot,i)]));
  drive.completeStop(true);
  drive.s = route.junction.switchAt+135;
  update(0);
  for (const [i,slot] of [...drive.plan.stay,...drive.plan.leave].entries())
    assert.ok(relative(slot,i).distanceTo(seats.get(slot))<.001,'Passenger moved relative to their car');
  for (const mesh of riders.pool.slice(seats.size)) assert.equal(mesh.visible,false);
  dispose(root);
});

test('all eight boarding paths clear the open leaves and lead to real seats on both car halves', async t => {
  signCanvas(t);
  const { Riders } = await import('../src/riders.js');
  const { DOORS, Train } = await import('../src/train.js');
  const route = makeRoute(2), drive = new Drive(route), root = new Group();
  const logo = { naturalWidth:1, naturalHeight:1 }, ray = new Raycaster();
  setTrack(route);
  const train = new Train(root,route,{link:logo,agency:logo,nose:logo});
  for (const side of [-1,1]) {
    train.move(drive.s,1,side);
    root.updateMatrixWorld(true);
    for (const [i,door] of DOORS.entries()) {
      const { cabin } = train.segments[Math.floor(i/2)];
      for (const k of [-1,1]) for (const across of [-.55,.55]) {
        const s = drive.s-door+across, from = new Vector3(...point(s,0,1.08));
        ray.set(from,new Vector3(...point(s,k,1.08)).sub(from).normalize());
        ray.far = 1.8;
        assert.equal(ray.intersectObject(cabin.parent).length === 0,k === side,`Door ${i}, side ${k}`);
      }
    }
  }

  const riders = new Riders(root,train);
  drive.plan.board = Array.from({length:40},(_,i) => i);
  drive.transfer = 1;
  riders.update(drive,train.segments[0].pivot.position);
  root.updateMatrixWorld(true);
  for (const slot of drive.plan.board) {
    const { cabin } = train.segments[Math.floor((slot%8)/2)], rider = riders.pool[slot];
    const hit = (y,dir) => {
      ray.set(rider.localToWorld(new Vector3(0,y,0)),dir.transformDirection(rider.matrixWorld));
      return ray.intersectObject(cabin)[0];
    };
    const below = hit(.58,new Vector3(0,-1,0));
    if (slot >= 32) {
      assert.ok(Math.abs(below.distance-.58*rider.scale.y)<.015,`Standing place ${slot} obstructed`);
    } else {
      const behind = hit(.76,new Vector3(0,0,-1));
      assert.ok(below?.object.material.map && below.distance<.14,`Missing cushion beneath rider ${slot}`);
      assert.ok(behind?.object === below.object && behind.distance<.21,`Seat faces away from rider ${slot}`);
    }
  }
  dispose(root);
});

test('station anchors survive distance compression and route reversal', () => {
  for (const line of [1, 2]) {
    const out = makeRoute(line), back = makeRoute(line, true);
    const sum = out.stops.at(-1).s;
    for (const st of out.stops) {
      assert.deepEqual(out.geo.locate(st.s), st.xy);
      assert.deepEqual(back.geo.locate(sum - st.s), st.xy);
      assert.ok(Math.abs(out.geo.track.yaw(st.s - 62) - out.geo.track.yaw(st.s + 12)) < 1e-6);
    }
    for (let s = 0; s < sum; s += 17) {
      const [x, y] = out.geo.locate(s), [xx, yy] = back.geo.locate(sum - s);
      assert.ok(Math.hypot(x - xx, y - yy) < .01);
    }
    const [x, y] = project(47.6116, -122.337);
    const [wx, wy] = out.stops.find(st => st.name === 'Westlake').xy;
    assert.ok(Math.hypot(wx - x, wy - y) < 35);
  }
});

test('pause map and station list follow the train from a custom origin in either direction', () => {
  const length = points => points.slice(1).reduce((sum, [x, y], i) =>
    sum + Math.hypot(x - points[i][0], y - points[i][1]), 0);
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const { stops, legs, geo } = makeRoute(line, reverse);
    const i = line === 1 ? 2 : stops.findIndex(st => st.name === (reverse ? 'South Bellevue' : 'Mercer Island'));
    const origin = i - 1, s = legs[i].start + legs[i].length * .45;
    const { path, position } = geo.mapProgress(origin, s);
    assert.deepEqual(path[0], stops[origin].xy);
    assert.deepEqual(path.at(-1), geo.locate(s));
    const passed = path.indexOf(stops[i].xy);
    assert.ok(passed > 0 && !path.includes(stops[i + 1].xy));
    const fullLeg = geo.mapProgress(i, legs[i].end).path;
    assert.ok(Math.abs(position - i - length(path.slice(passed)) / length(fullLeg)) < 1e-8);
  }
});

test('Bellevue terrain samples the aerial photograph at the platform centers in either direction', () => {
  const sheets = Object.values(atlas), region = atlas.bellevue;
  const width = Math.max(...sheets.map(s => s.x + s.width)), height = Math.max(...sheets.map(s => s.y + s.height));
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), root = new Group();
    const texture = new Texture(), ground = new MetroGround(root, route, texture);
    const frame = bellevueFrame(root, route), terrain = [];
    bellevueStructures(frame, route, ground);
    frame.traverse(o => { if (o.material?.map === texture) terrain.push(o); });
    root.updateMatrixWorld(true);
    for (const st of route.stops.filter(s => s.code >= 57 && s.code <= 59)) {
      ray.ray.origin.set(...route.geo.track.point(st.s - 24, MID, 20));
      const [{ uv }] = ray.intersectObjects(terrain);
      const x = region.west + (uv.x * width - region.x) * region.meters;
      const z = region.north + ((1 - uv.y) * height - region.y) * region.meters;
      assert.ok(Math.hypot(x - st.xy[0], z - st.xy[1]) < 16, `Aerial offset at ${st.name}`);
    }
    dispose(root);
  }
});

test('roof and aerial samples follow the same physical side on return journeys, including the branches', () => {
  for (const line of [1, 2]) {
    const out = makeRoute(line), back = makeRoute(line, true);
    const length = out.stops.at(-1).s;
    for (let s = 0; s <= length; s += 17) {
      for (const side of [-1, 1]) {
        const sample = out.geo.roofsAt(s, side);
        assert.deepEqual(sample, back.geo.roofsAt(length - s, -side));
        assert.deepEqual(out.geo.surfaceAt(s, side), back.geo.surfaceAt(length - s, -side));
        if (sample.length) {
          const [count, percent, q25, median, q80, q95] = sample;
          assert.ok(count > 0 && percent >= 0 && percent <= 100);
          assert.ok(q25 > 0 && q25 <= median && median <= q80 && q80 <= q95);
        }
      }
    }
  }
});

test('the freeway crosses beneath the guideway, and the SODO busway and trail swap sides on return', () => {
  for (const reverse of [false, true]) {
    const r = makeRoute(1, reverse), right = reverse ? -1 : 1;
    const at = r.geo.outbound;
    assert.ok(expressway(r, at(200)).offset * right < 0);
    assert.ok(expressway(r, at(550)).offset * right > 0);
    for (let s = 320; s < 410; s++) {
      const hwy = expressway(r, at(s));
      if (Math.abs(hwy.offset) < hwy.edge + 5) assert.ok(r.height(at(s)) > 8);
    }
    assert.equal(frontage(r, at(5400), right), 'busway');
    assert.equal(frontage(r, at(5400), -right), 'trail');
  }
});

test('a street keeps its mapped buildings and roof bearings on the return trip', () => {
  for (const [line, marker] of [[1,7076],[2,8420]]) {
    const out = makeRoute(line), back = makeRoute(line,true);
    for (const side of [-1,1]) for (const distance of [110,226]) {
      const a = frontagePlot(out,marker,side,distance);
      const b = frontagePlot(back,back.geo.outbound(marker),-side,distance);
      assert.ok(a && b);
      assert.ok(Math.abs(a.turn-b.turn) < 1e-8);
      assert.deepEqual({...a,turn:b.turn},b);
    }
  }
});

test('highway guides stay over their own carriageway and face approaching traffic on return journeys', () => {
  for (const line of [1, 2]) {
    const out = makeRoute(line), back = makeRoute(line, true);
    const outbound = guideLocations(out);
    const inbound = guideLocations(back);
    assert.equal(outbound.length, inbound.length);
    assert.ok(outbound.some(g => g.signs.some(p => p.exit === '177')));
    assert.ok(outbound.some(g => g.signs.some(p => p.exit === (line === 1 ? '143' : '10A'))));
    for (const guide of outbound) {
      const other = inbound.find(g => back.geo.outbound(g.s) === guide.s);
      assert.deepEqual(other.signs, guide.signs);
      for (const [route, { s, headingY, position, span, signs }] of [[out,guide],[back,other]]) {
        assert.notEqual(terrainAt(route,s).area, 'tunnel');
        const road = expressway(route,s);
        const dir = Math.sign(Math.cos(headingY - route.geo.track.yaw(s)));
        const heading = signs.find(sign => sign.direction)?.direction;
        if (heading) assert.equal((dir > 0) !== route.reverse, ['SOUTH','EAST'].includes(heading));
        const offset = MID + road.offset + dir * (road.median + road.edge) / 2;
        const [x,,z] = route.geo.track.point(s,offset);
        assert.ok(Math.hypot(position[0]-x,position[2]-z) < .01);
        assert.ok(span > road.lanes*LANE && span < road.edge-road.median);
        const [a,,b] = route.geo.track.point(s-5*dir,offset);
        assert.ok((a-x)*Math.sin(headingY) + (b-z)*Math.cos(headingY) > 2);
      }
    }
  }
});

test('westbound I-90 passes Exit 8 and the Island Crest Way guide before the first island overpass', t => {
  signCanvas(t);
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), root = new Group(), b = new Parts(root);
    const guides = guideLocations(route).filter(g => terrainAt(route,g.s).eastChannel);
    const guide = guides.find(g => g.signs.some(p => p.exit==='8' && p.only));
    const crest = guides.find(g => g.signs.some(p => p.exit==='7' && p.lines.includes('Island Crest Way')));
    const crossing = overheadRoads(route).find(o => o.name==='80th Ave SE');
    const {position,headingY,span,signs,s} = guide;
    const dir = reverse ? 1 : -1, at = s-18*dir;
    assert.ok(crest && (crest.s-s)*dir>0,'Island Crest Way must follow the Exit 8 sign');
    const bridge = roadBridge(root,route,crossing);
    for (const x of [-crest.span/2,crest.span/2]) {
      const post = new Vector3(...crest.position);
      post.x += x*Math.cos(crest.headingY);
      post.z -= x*Math.sin(crest.headingY);
      assert.ok(bridge.root.worldToLocal(post).z>crossing.half,'Gantry hidden behind 80th Ave SE');
    }
    gantry(b,position,headingY,span,signs);
    b.finish();
    root.updateMatrixWorld(true);
    const board = root.getObjectByName('Exit 8 E Mercer Way');
    const face = board.material.map.image;
    assert.deepEqual(face.labels.map(text=>text.replace(/ +/g,' ')),['EXIT 8','E Mercer Way','EXIT','ONLY']);
    assert.ok(face.fonts.every(font=>font.includes('Highway Gothic')));
    const lane = MID+dir*(expressway(route,s).median+1+3.5*LANE);
    const eye = new Vector3(...route.geo.track.point(at,lane,STREET_Y-freewayDrop(route,at)+1.4));
    const target = board.getWorldPosition(new Vector3());
    const ray = new Raycaster(eye,target.sub(eye).normalize());
    assert.ok(ray.intersectObject(root)[0]?.object===board,'Exit sign is hidden from the westbound lane');
    dispose(root);
  }
});

test('the 148th Ave NE bridge clears both westbound SR 520 panels on the approach to BelRed', t => {
  signCanvas(t);
  const ray = new Raycaster();
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), root = new Group(), b = new Parts(root);
    setTrack(route);
    const crossing = intersections(route).find(j=>j.name==='148th Ave NE');
    const guide = guideLocations(route).filter(g=>g.signs[0].direction==='WEST' && g.signs[1]?.lines[0]===crossing.name)
      .sort((a,b)=>Math.abs(a.s-crossing.s)-Math.abs(b.s-crossing.s))[0];
    localFeatures(b,route,crossing.s-1,crossing.s+1,[],[crossing]);
    b.finish();
    root.updateMatrixWorld(true);
    const dir = reverse ? 1 : -1;
    for (const lane of [0,1,2]) {
      const s = guide.s-dir*35, road = expressway(route,s);
      const x = MID+road.offset+dir*(road.median+1+LANE*(lane+.5));
      const eye = new Vector3(...route.geo.track.point(s,x,STREET_Y-freewayDrop(route,s)+1.4));
      for (const u of [-3,3]) {
        const target = new Vector3(...guide.position).add(new Vector3(u*Math.cos(guide.headingY),6.85,-u*Math.sin(guide.headingY)));
        ray.far = eye.distanceTo(target);
        ray.set(eye,target.sub(eye).normalize());
        assert.equal(ray.intersectObject(root).length,0,`Bridge blocks SR 520 lane ${lane+1}`);
      }
    }
    dispose(root);
  }
});

test('dynamic traffic clears old vehicle models when the next frame has fewer cars', () => {
  const root = new Group(), traffic = new Parts(root, undefined, true, 5);
  for (const count of [4, 1, 0]) {
    traffic.begin();
    for (let i = 0; i < count; i++) vehicle(traffic,[i*6,0,0],0,i);
    if (count > 1) bus(traffic,0,0,12,0,true);
    traffic.finish();
    assert.equal(root.children.reduce((sum,mesh) => sum+mesh.count,0),count + Number(count > 1));
  }
  dispose(root);
});

test('street and parked cars keep four ground contacts and a closed fastback profile at each detail level', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for (const mode of ['near','traffic','parked','distant']) {
    const root = new Group(), moving = mode==='near' || mode==='traffic';
    const b = new Parts(root,undefined,true,moving ? 2 : 0);
    const eye = new Vector3(0,0,mode==='near' ? 5 : 90);
    if (mode==='distant') {
      for (const id of [4,6]) distantCar(b,0,0,0,0,id);
    } else {
      for (const large of [false,true]) vehicle(b,[0,0,0],0,4,large,0,1,large ? 6 : 4,eye);
    }
    b.finish();
    assert.equal(root.children.length,2,mode);
    const heights = new Map();
    for (const { geometry,material } of root.children) {
      const { position } = geometry.attributes, wheels = new Set();
      assert.equal(material.map,carAtlas);
      for (let i=0; i<position.count; i++) if (position.getY(i)<.001) {
        assert.ok(position.getY(i)>-.001);
        wheels.add(`${Math.sign(position.getX(i))},${Math.sign(position.getZ(i))}`);
      }
      assert.equal(wheels.size,4,`${mode}: ${geometry.name}`);
      const mesh = new Mesh(geometry,material);
      const top = (x,z) => {
        ray.ray.origin.set(x,3,z);
        return ray.intersectObject(mesh)[0]?.point.y;
      };
      const roof = top(0,.3);
      heights.set(geometry.name,roof);
      assert.ok(roof>1.38 && roof<1.68 && top(0,-2)<roof-.53 && top(0,2)<roof-.32,geometry.name);
      for (const [x,z] of [[.6,-1.2],[-.6,-1.29],[.4,2.02],[-.4,1.75]])
        assert.ok(top(x,z)>.82,`${mode}: gap between glass and body at ${x}, ${z}`);
      const crossover = geometry.name==='Tesla Model Y';
      for (const x of [-.32,0,.32]) {
        const front = new Raycaster(new Vector3(x,.792,-3),new Vector3(0,0,1));
        const [hit] = front.intersectObject(mesh);
        assert.equal(hit.uv1.x>0,crossover,`${mode}: only the Y has a continuous front light bar`);
      }
      const rear = new Raycaster(new Vector3(0,crossover ? .47 : .7,3),new Vector3(0,0,-1));
      assert.ok(rear.intersectObject(mesh)[0].uv.x>=2,`${mode}: rear plate hidden by the bumper`);
    }
    assert.ok(heights.get('Tesla Model Y') > heights.get('Tesla Model 3')+.14,mode);
    dispose(root);
  }
});

test('cars keep their paint and registration when changing batch slots and detail levels', () => {
  const root = new Group(), traffic = new Parts(root, undefined, true, 2);
  const render = (keys, z) => {
    traffic.begin();
    for (const key of keys) vehicle(traffic, [0, 0, z + key], 0, 2, false, 0, 1, key, new Vector3());
    traffic.finish();
    const { instanceColor } = root.children.find(mesh=>mesh.count);
    return keys.map((_, i) => [instanceColor.getX(i), instanceColor.getY(i), instanceColor.getZ(i)]);
  };
  const [a, b] = render([12, 34], 0);
  assert.notDeepEqual(a.slice(1), b.slice(1));
  for (const [,letters, digits] of [a, b]) {
    assert.ok(Number.isInteger(letters) && letters >= 0 && letters < 26 ** 3);
    assert.ok(Number.isInteger(digits) && digits >= 0 && digits < 10000);
  }
  assert.deepEqual(render([34, 12], 60), [b, a]);
  const [near, far] = root.children;
  assert.equal(near.count,0);
  assert.ok(far.geometry.index.count < near.geometry.index.count);
  dispose(root);
});

const sedans = ['BMW 2 Series Gran Coupe','BMW 3 Series',
  'BMW 4 Series Gran Coupe','BMW 5 Series','BMW 7 Series','Mercedes-Benz CLA','Mercedes-Benz C-Class',
  'Mercedes-Benz E-Class','Mercedes-Benz S-Class','Mercedes-Benz EQE Sedan','Mercedes-Benz EQS Sedan'];
const throughCars = ['Subaru Crosstrek','Honda CR-V','Honda Civic','Toyota RAV4','Toyota Tacoma',
  'Ford F-150','Dodge Challenger',...sedans,
  'BMW X1','BMW X2','BMW X3','BMW X4','BMW X5','BMW X6','BMW X7','BMW iX',
  'Mercedes-Benz GLA','Mercedes-Benz GLB','Mercedes-Benz GLC','Mercedes-Benz GLE','Mercedes-Benz GLS',
  'Mercedes-Benz G-Class','Mercedes-Benz EQB','Mercedes-Benz EQE SUV','Mercedes-Benz EQS SUV'];
const samples = 128;

test('new cars stay in through traffic, with stable paint and plates when slots reorder', t => {
  const root = new Group(), traffic = new Parts(root, undefined, true, samples), { move,intersection } = trafficFleet();
  const roads = ['street','regional','intersection','freeway'];
  const count = samples*roads.length;
  const matrix = new Matrix4();
  let roll;
  t.mock.method(Math, 'random', () => roll);
  function render(reverse) {
    traffic.begin();
    for (let i=0; i<count; i++) {
      const key = reverse ? count-1-i : i;
      roll = reverse ? .99 : (i%samples+.5)/samples;
      const road = roads[Math.floor(key/samples)], at = [key,0,reverse ? -80 : 0];
      if (road==='intersection') intersection(traffic,at,0,key,0,true);
      else move(traffic,at,0,key,false,0,key,road,new Vector3(key,0,0));
    }
    traffic.finish();
    const fleet = new Map();
    for (const mesh of root.children) {
      const { geometry, instanceColor } = mesh;
      assert.ok(geometry.attributes.uv1.array.every(v => v>=0 && v<=1),geometry.name);
      for (let i=0; i<mesh.count; i++) {
        mesh.getMatrixAt(i,matrix);
        const x = matrix.elements[12];
        fleet.set(x,[geometry.name,instanceColor.getX(i),instanceColor.getY(i),instanceColor.getZ(i)]);
      }
    }
    return fleet;
  }
  const fleet = render(false);
  assert.equal(fleet.size,count);
  const names = i => new Set([...fleet].filter(([key]) => Math.floor(key/samples)===i).map(([, [name]])=>name));
  const shared = ['UPS','FedEx','USPS','Amazon','Tesla Model 3','Tesla Model Y'];
  const regional = [...shared,'Sound Transit double-decker'];
  assert.deepEqual(names(0),new Set([...shared,...throughCars]));
  assert.deepEqual(names(1),new Set([...regional,...throughCars]));
  assert.deepEqual(names(2),new Set([...regional,'King County Metro']));
  assert.deepEqual(names(3),new Set([...regional,...throughCars,'Sound Transit articulated']));
  assert.deepEqual(render(true),fleet);
  dispose(root);
});

test('through cars vary in color and retain their silhouettes and wheel contacts at distance', t => {
  const root = new Group(), b = new Parts(root,undefined,true,512), { move } = trafficFleet();
  let roll;
  t.mock.method(Math,'random',()=>roll);
  const near = new Map();
  for (const z of [10,100]) {
    b.begin();
    for (let id=0; id<16*samples; id++) {
      roll = (id%samples+.5)/samples;
      move(b,[0,0,0],0,id,false,0,id,'street',new Vector3(0,0,z));
    }
    b.finish();
    for (const {geometry,material,count,instanceColor} of root.children) {
      const name = geometry.name;
      if (!count || !throughCars.includes(name)) continue;
      assert.equal(material.map,carAtlas);
      const paints = new Set(Array.from({length:count},(_,i)=>instanceColor.getX(i)));
      assert.ok(paints.size>1,`${name} always draws the same paint`);
      const {position,uv} = geometry.attributes, contacts = new Set();
      assert.ok(uv.array.some((v,i)=>i%2===0 && v===1),`${name} has no paintable panels`);
      for (let i=0; i<position.count; i++) if (position.getY(i)<.001) {
        assert.ok(position.getY(i)>-.001,`${name} below pavement`);
        contacts.add(`${Math.sign(position.getX(i))},${Math.sign(position.getZ(i))}`);
      }
      assert.equal(contacts.size,4,name);
      const mesh = new Mesh(geometry,material);
      const top = (x,z) => new Raycaster(new Vector3(x,3,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
      const height = top(0,.24);
      if (name==='Toyota Tacoma' || name==='Ford F-150') {
        assert.ok(height>1.8 && top(.84,1.6)>top(0,1.6)+.35,`${name} needs an open bed behind its cab`);
      } else if (name==='Honda Civic' || name==='Dodge Challenger') {
        assert.ok(height<1.5 && top(0,2)<height-.3,`${name} needs a distinct trunk`);
      } else if (sedans.includes(name)) {
        geometry.computeBoundingBox();
        const trunk = top(0,geometry.boundingBox.max.z-.21);
        assert.ok(height<1.58 && trunk<height-.3,`${name} needs a distinct trunk`);
      } else if (name==='Mercedes-Benz G-Class') {
        const rear = y => new Raycaster(new Vector3(0,y,3),new Vector3(0,0,-1)).intersectObject(mesh)[0];
        assert.ok(height>1.9 && top(0,1.95)>1.9,'G-Class needs an upright tailgate');
        assert.ok(rear(1.18).point.z>rear(.47).point.z+.15 && rear(.47).uv.x>=2,'Spare must clear the plate');
      } else assert.ok(height>1.5 && top(0,1.35)>1.3,`${name} needs a full-height hatch`);
      if (z===10) near.set(name,{height,triangles:geometry.index.count});
      else {
        assert.ok(geometry.index.count<near.get(name).triangles,name);
        assert.ok(Math.abs(height-near.get(name).height)<.04,`${name} roof jumped`);
      }
    }
  }
  assert.equal(near.size,throughCars.length);
  dispose(root);
});

test('each pass through an intersection gets a new vehicle, not a new one every frame', t => {
  const root = new Group(), traffic = new Parts(root,undefined,true,1), { intersection } = trafficFleet();
  let roll = 0;
  t.mock.method(Math,'random',()=>roll);
  function frame(pass,x) {
    traffic.begin();
    intersection(traffic,[x,0,0],0,12,pass,false);
    traffic.finish();
    const [mesh] = root.children.filter(o=>o.count);
    return [mesh.geometry.name,...mesh.instanceColor.array.slice(0,3)];
  }
  const first = frame(0,-45);
  roll = .999;
  assert.deepEqual(frame(0,45),first);
  const second = frame(1,-45);
  assert.notEqual(second[0],first[0]);
  assert.doesNotMatch(second[0],/Metro|articulated/);
  assert.deepEqual(frame(1,45),second);
  assert.notEqual(frame(2,-45)[0],second[0]);
  dispose(root);
});

test('the Rivian has a wraparound windshield and a rounded roof above the sliding door', t => {
  const root = new Group(), parts = new Parts(root,undefined,true,1);
  const { move } = trafficFleet();
  t.mock.method(Math,'random',()=>.1);
  move(parts,[0,0,0],0,0,false);
  parts.finish();
  const [van] = root.children;
  assert.equal(van.geometry.name,'Amazon');
  const nose = (x,y) => {
    const ray = new Raycaster(new Vector3(x,y,-5),new Vector3(0,0,1));
    return ray.intersectObject(van)[0].point.z;
  };
  for (const side of [-1,1]) {
    assert.ok(nose(side,1.9)>nose(0,1.9)+.1,'Glass should curve back toward the A-pillar');
    const top = x => new Raycaster(new Vector3(x,4,-1.5),new Vector3(0,-1,0)).intersectObject(van)[0].point.y;
    assert.ok(top(0)>top(side*1.04)+.12,'Roof should roll down to meet the side');
  }
  dispose(root);
});

test('Sound Transit serves both counties, but Metro coaches stay south of the county line', t => {
  signCanvas(t);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse);
    setTrack(route);
    for (const stop of route.stops.filter(st => st.code<=43)) {
      const root = new Group(), coaches = [];
      stationSite(stationFrame(root,route,stop),route,stop);
      root.traverse(o => { if (o.material?.map === busAtlas) coaches.push(o.geometry.name); });
      assert.ok(coaches.length,stop.name);
      const snohomish = ['Lynnwood City Center','Mountlake Terrace'].includes(stop.name);
      assert.equal(coaches.includes('King County Metro'),!snohomish,stop.name);
      if (snohomish || stop.name==='Shoreline South/148th')
        assert.ok(coaches.some(name => name.startsWith('Sound Transit')),stop.name);
      dispose(root);
    }
  }
});

test('the WSDOT pickup has a crowned hood, flared fenders and an open bed below the rack', t => {
  signCanvas(t);
  const root = new Group();
  workCar(root);
  const pickup = root.getObjectsByProperty('isInstancedMesh',true).find(o=>o.material.map===carAtlas);
  const top = (x,z) => new Raycaster(new Vector3(x,4,z),new Vector3(0,-1,0)).intersectObject(pickup)[0].point.y;
  const side = z => new Raycaster(new Vector3(2,.94,z),new Vector3(-1,0,0)).intersectObject(pickup)[0].point.x;
  assert.ok(top(.55,-2.4)>top(.88,-2.4)+.06,'Hood does not roll into the fender');
  assert.ok(side(-2.25)>side(.15)+.04 && side(1.92)>side(.15)+.04,'Flat wheel arches');
  assert.ok(top(.9,1.72)>top(.71,1.72)+.3,'Bed filled to the rails');
  const plate = new Raycaster(new Vector3(0,.4,4),new Vector3(0,0,-1));
  assert.ok(plate.intersectObject(pickup)[0].uv.x>=2,'Tow ball hides the rear registration');
  dispose(root);
});

test('the WSDOT pickup holds STOP through red, shows SLOW as it pulls away and blanks at a distance', t => {
  signCanvas(t);
  let roll;
  t.mock.method(Math,'random',()=>roll);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), root = new Group();
    setTrack(route);
    const move = workCar(root), index = route.legs.findIndex(l => l.hazard === 'work');
    roll = .9;
    const clear = new Drive(route,index);
    clear.completeStop(true);
    clear.s = clear.leg.stopAt;
    move(clear);
    assert.ok(!root.children[0].visible,'Truck at a clear signal');
    roll = .1;
    const d = new Drive(route,index);
    function render() {
      move(d);
      root.updateMatrixWorld(true);
      const meshes = [];
      root.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
      return meshes;
    }
    assert.equal(render().length,0);
    d.completeStop(true);
    const approach = render();
    assert.ok(approach.length && !approach.some(o => o.material.map?.image?.labels));
    const truck = approach.find(o=>o.material.map===carAtlas);
    assert.equal(truck.geometry.name,'WSDOT Incident Response Team');
    truck.geometry.computeBoundingBox();
    const limit = d.leg.obstacle-OBSTACLE_BUFFER;
    const nose = new Vector3(...route.geo.track.point(limit+.24,0,route.height(limit)+.31));
    assert.ok(truck.worldToLocal(nose).z>truck.geometry.boundingBox.max.z,'Hitch clips the nose before collision');
    d.s = d.leg.stopAt;
    const s = d.s-1.76, eye = new Vector3(...route.geo.track.point(s,0,route.height(s)+2.07));
    function read(text) {
      const meshes = render(), screens = meshes.filter(o => o.material.map?.image?.labels);
      assert.deepEqual(screens.flatMap(o => o.material.map.image.labels),[text]);
      const [face] = screens, target = face.getWorldPosition(new Vector3());
      const local = truck.worldToLocal(target.clone());
      assert.ok(local.z>0 && local.y-face.scale.y/2>truck.geometry.boundingBox.max.y,'Board must clear the pickup bed and cab');
      for (const x of [-.47,0,.47]) {
        const point = face.localToWorld(new Vector3(x,0,0));
        const ray = new Raycaster(eye,point.sub(eye).normalize());
        assert.equal(ray.intersectObjects(meshes)[0]?.object,face,'Work sign hidden from cab');
      }
      const { r,g,b } = new Color(face.material.map.image.ink);
      assert.ok(r>.8 && b<.1 && (text==='STOP' ? g<.1 : g>.65), `Wrong color for ${text}`);
      return eye.distanceTo(target);
    }
    d.tick(SIGNAL_HOLD-.1);
    const stopped = read('STOP');
    d.tick(.1);
    d.tick(1);
    assert.ok(read('SLOW') > stopped+1);
    d.tick(5);
    const far = render();
    assert.ok(far.length && !far.some(o => o.material.map?.image?.labels), 'Car remains, sign goes dark');
    d.s += 12;
    read('SLOW');
    d.completeStop(true);
    assert.equal(render().length,0);
    dispose(root);
  }
});

test('trackside LIMIT signs face the cab and show the running and approach limits in Highway Gothic', async t => {
  signCanvas(t);
  const { World } = await import('../src/world.js');
  const route = makeRoute(1), root = new Group(), d = new Drive(route, 0, { training: true });
  setTrack(route);
  d.completeStop(false);
  const world = new World(root, route, new Texture(), {});
  world.stream(d, 0);
  const signs = world.items.get('signal0').obj;
  signs.updateMatrixWorld(true);
  const at = (s, x) => new Vector3(...route.geo.track.point(s, x, route.height(s) + 2.07));
  for (const s of [d.leg.start + 25, d.leg.slowAt]) {
    d.s = s;
    const eye = at(s - 10, 0);
    const [hit] = new Raycaster(eye, at(s, 1.84).sub(eye).normalize()).intersectObject(signs);
    const face = hit?.object.material.map?.image;
    assert.deepEqual(face?.labels, ['LIMIT', String(d.limit)]);
    assert.ok(face.fonts.every(font => font.includes('Highway Gothic')));
  }
  dispose(root);
});

test('the cab sees exactly one lit aspect under the visors before and after clearance', () => {
  const ray = new Raycaster();
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse);
    setTrack(route);
    for (const leg of route.legs.filter(l => l.hazard)) {
      const root = new Group(), lamps = [];
      const setAspect = railSignal(root, leg.signal, new MeshBasicMaterial(), leg.hazard === 'switch');
      root.updateMatrixWorld(true);
      root.traverse(o => { if (o.material?.emissiveMap) lamps.push(o); });
      for (const stop of [true, false]) {
        setAspect(stop);
        const active = lamps.filter(m => m.material.emissiveIntensity > 0);
        assert.equal(active.length, 1);
        const [lamp] = active, { r, g } = lamp.material.emissive;
        assert.ok(stop ? r > g && lamp.position.y > 0 : g > r && lamp.position.y < 0);
        // Sight through a gap in the wire guard rather than along its center bar.
        for (const at of [leg.stopAt, leg.signal - 25]) {
          const s = at - 1.76;
          const eye = new Vector3(...route.geo.track.point(s, 0, route.height(s) + 2.07));
          const target = lamp.localToWorld(new Vector3(.19, .18, .2));
          ray.set(eye, target.sub(eye).normalize());
          assert.ok(ray.intersectObject(root)[0]?.object === lamp, `Obscured lamp at ${leg.signal}`);
        }
      }
      dispose(root);
    }
  }
});

test('road signal visors leave three visible lenses and only the selected lamp lit from below', t => {
  signCanvas(t);
  const root = new Group(), parts = new Parts(root), ray = new Raycaster(), color = new Color();
  signalArm(parts,[-8,5.8,0],[-1,5.8,0],'Main St',[6],{stop:true});
  signalArm(parts,[8,5.8,0],[1,5.8,0],'Main St',[6]);
  parts.finish();
  root.updateMatrixWorld(true);
  for (const [x,side] of [[-2,-1],[2,1]]) {
    const eye = new Vector3(x+.8,1.4,side*14);
    for (const offset of [.42,0,-.42]) {
      const target = new Vector3(x,5.8+offset,side*.34);
      ray.set(eye,target.sub(eye).normalize());
      const [hit] = ray.intersectObject(root);
      assert.ok(hit?.object.material.map===leds,'Housing or arm covers a lens');
      hit.object.getColorAt(hit.instanceId,color);
      if (x<0 && offset>0) assert.ok(color.r>1 && color.g<.1);
      else if (x>0 && offset<0) assert.ok(color.g>1 && color.r<.1);
      else assert.ok(Math.max(color.r,color.g,color.b)<.1);
    }
  }
  dispose(root);
});

test('drivers see the pole on the right, the street name beside it and the lights to the left', t => {
  signCanvas(t);
  const ray = new Raycaster(), down = new Vector3(0,-1,0), color = new Color();
  for (const reverse of [false,true]) for (const line of [1,2]) {
    const route = makeRoute(line,reverse), root = new Group(), pavement = [];
    setTrack(route);
    if (line===2) {
      for (const stop of route.stops.filter(s=>['South Bellevue','Spring District'].includes(s.name))) {
        const frame = stationFrame(root,route,stop);
        stationSite(frame,route,stop);
        if (stop.name==='South Bellevue')
          pavement.push(...frame.children.filter(o=>o.isMesh && !o.isInstancedMesh && o.material.customProgramCacheKey()==='asphalt'));
      }
    } else {
      junction(root,route,buildStadiumDistrict(root,route));
      const b = new Parts(root), crossings = intersections(route);
      for (const j of crossings.filter(j=>['S Alaska St','S Lander St','Boeing Access Rd'].includes(j.name))) {
        localFeatures(b,route,j.s-1,j.s+1,[],[j]);
        pavement.push(roadSurface(root,route,j.s-12,j.s+12,crossings));
      }
      b.finish();
    }
    root.updateMatrixWorld(true);
    const poles = [], heads = [], matrix = new Matrix4();
    root.traverse(mesh=>{
      if (!mesh.isInstancedMesh) return;
      const lamp = mesh.material.map===leds;
      if (!lamp && mesh.geometry.type!=='CylinderGeometry') return;
      for (let i=0; i<mesh.count; i++) {
        if (lamp && Math.max(mesh.instanceColor.getX(i),mesh.instanceColor.getY(i))<1) continue;
        mesh.getMatrixAt(i,matrix);
        // Only upright supports span more than five vertical meters.
        if (!lamp && matrix.elements[5]<5) continue;
        (lamp ? heads : poles).push(mesh.localToWorld(new Vector3().setFromMatrixPosition(matrix)));
      }
    });
    for (const name of line===2 ? ['Bellevue Way SE','South Bellevue Station','112th Ave SE','121st Ave NE','NE Spring Blvd'] :
      ['S Alaska St','MLK Jr Way S','S Lander St','Boeing Access Rd','S Royal Brougham Way']) {
      const signs = root.getObjectsByProperty('name',name).filter(o=>o.isMesh);
      assert.ok(signs.length,name);
      if (name==='S Royal Brougham Way') assert.equal(signs.length,4,'One mast per approach');
      for (const sign of signs) {
        const width = sign.scale.x;
        const local = p => sign.worldToLocal(p.clone());
        const pole = poles.map(local).find(p=>Math.abs(p.z)<.5 && Math.abs(p.x)<.5+1/width);
        assert.ok(pole,`${name} missing its support`);
        if (name==='MLK Jr Way S' || name==='NE Spring Blvd') {
          assert.ok(Math.abs(pole.x)<.5,`${name} should be mounted on the post`);
        } else {
          const arm = heads.map(local).filter(p=>Math.abs(p.z)<.5 && Math.abs(p.x*width)<14);
          assert.ok(pole.x>.5,`${name} should have its pole on the driver's right`);
          assert.equal(arm.length,2,name);
          assert.ok(arm.every(p=>p.x<-.5-.34/width),`${name} should be right of both lights`);
          if (name!=='121st Ave NE' && name!=='S Royal Brougham Way') {
            ray.set(sign.localToWorld(pole),down);
            const [base] = ray.intersectObjects(pavement,false);
            assert.ok(base && color.fromBufferAttribute(base.object.geometry.attributes.color,base.face.a).getHex()===sidewalk,
              `${name} pole off the sidewalk`);
          }
        }
        for (const side of [-.5,0,.5]) {
          const eye = sign.localToWorld(new Vector3(side,0,0));
          eye.addScaledVector(sign.getWorldDirection(new Vector3()),10);
          eye.y-=3.8;
          for (const u of [-.47,-.25,0,.25,.47]) {
            const target = sign.localToWorld(new Vector3(u,0,0));
            ray.set(eye,target.sub(eye).normalize());
            assert.ok(ray.intersectObject(root)[0]?.object===sign,`${name} blocked at ${u} from ${side}`);
          }
        }
      }
    }
    dispose(root);
  }
});

test('S Lander and BelRed have one set of stripes on each road approach, not a second straight overlay', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2);
  for (const [line,station,name] of [[1,'SODO','S Lander St'],[2,'BelRed','132nd Ave NE']]) {
    for (const reverse of [false,true]) {
      const route = makeRoute(line,reverse), root = new Group(), b = new Parts(root);
      const stop = route.stops.find(st=>st.name===station), crossings = intersections(route);
      const {s} = crossings.find(j=>j.name===name);
      setTrack(route);
      stationSite(stationFrame(root,route,stop),route,stop);
      const road = roadSurface(root,route,s-12,s+12,crossings);
      localFeatures(b,route,s-12,s+12,[],crossings);
      b.finish();
      root.updateMatrixWorld(true);
      for (const side of [-1,1]) for (const dir of [-1,1]) {
        if (frontage(route,s+dir*7,side)==='trail') continue;
        for (const d of [5.5,6.5,7.5,8.5,9.5]) {
          ray.ray.origin.set(...route.geo.track.point(s+dir*d,roadCenter(side)+side*1.25,STREET_Y+1));
          const [hit] = ray.intersectObject(root);
          assert.ok(hit?.object===road,`${name}: duplicate marking at ${d}`);
          const tint = new Color().fromBufferAttribute(road.geometry.attributes.color,hit.face.a).getHex();
          assert.equal(tint,d>6 && d<8 ? paint : asphalt,name);
        }
      }
      dispose(root);
    }
  }
});

function crossingNames(line, reverse) {
  if (line === 1) return ['S Holgate St', 'S Dakota St', 'S Columbian Way', 'S Orcas St',
    'S Graham St', 'S Rose St', 'S Cloverdale St'];
  return reverse ? ['127th Ave NE', 'NE Spring Blvd', '132nd Ave NE'] : ['127th Ave NE', '130th Ave NE'];
}

test('each run can pick either mapped crossing on a leg or leave the entire leg clear', t => {
  let roll;
  t.mock.method(Math,'random',()=>roll);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), roads = intersections(route), seen = new Set();
    for (const value of [.125,.375,.75]) {
      roll = value;
      const d = new Drive(route,0,{training: value===.375});
      const blocked = d.legs.filter(leg=>leg.hazard==='traffic');
      if (value===.75) assert.equal(blocked.length,0);
      else assert.equal(blocked.length,line===1 ? 4 : reverse ? 2 : 1);
      for (const leg of blocked) {
        const road = roads.find(j=>j.s===leg.obstacle);
        assert.ok(road && !road.under,`No level crossing at ${leg.obstacle}`);
        assert.ok(leg.start+25 < leg.stopAt && leg.stopAt < leg.signal && leg.signal < road.s-6);
        assert.ok(road.s+6 < leg.slowAt,`Speed sign in ${road.name}`);
        seen.add(road.name);
      }
    }
    assert.deepEqual(seen,new Set(crossingNames(line,reverse)));
    assert.deepEqual(intersections(route),roads,'Random events must not move the road grid');
  }
});

test('crossing vehicles stay on the player side of the median and clear the rails on green', t => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1);
  const wheels = new Vector3(), matrix = new Matrix4();
  let roll = 0;
  t.mock.method(Math,'random',()=>roll);
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), track = route.geo.track;
    setTrack(route);
    const pavement = new Group(), seen = new Set(), roads = intersections(route);
    const sites = crossingNames(line,reverse).map(name=>roads.find(j=>j.name===name).s);
    for (const s of sites) roadSurface(pavement,route,s-6,s+6,roads);
    for (const s of sites) for (let i=0; i<16; i++) {
      const local = new Matrix4().makeRotationY(track.yaw(s)).setPosition(...track.point(s)).invert();
      const root = new Group(), traffic = new Parts(root,undefined,true,1), { cross } = trafficFleet();
      let identity;
      for (const time of [0,1.2,1.7,2.2]) {
        roll = time ? .99 : (i+.5)/16;
        traffic.begin();
        cross(traffic,s,time);
        traffic.finish();
        const [vehicle] = root.children;
        assert.equal(vehicle.count,1);
        vehicle.getMatrixAt(0,matrix);
        const { geometry,instanceColor } = vehicle;
        const numbers = instanceColor.array.slice(0,3);
        identity ??= numbers;
        assert.deepEqual(numbers,identity);
        seen.add(geometry.name);
        const contacts = new Box3(), position = geometry.attributes.position;
        for (let j=0; j<position.count; j++) {
          if (position.getY(j)>.001) continue;
          wheels.fromBufferAttribute(position,j);
          contacts.expandByPoint(wheels);
          wheels.applyMatrix4(matrix);
          ray.ray.origin.copy(wheels).y += .5;
          const [hit] = ray.intersectObject(pavement);
          // A rigid tandem bogie straddles the change of grade.
          const tolerance = geometry.name==='Sound Transit double-decker' && position.getZ(j)>0 ? .03 : .01;
          assert.ok(hit && Math.abs(hit.point.y-wheels.y)<tolerance,`${geometry.name} off pavement at ${s}`);
        }
        if (geometry.name==='King County Metro')
          assert.ok(Math.abs(contacts.max.z-contacts.min.z-7.2)<.02,'XE40 wheelbase');
        geometry.computeBoundingBox();
        const bounds = geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(local));
        assert.ok(bounds.min.x>MID,`${geometry.name} reaches the opposing half of the crossing at ${s}`);
        if (!time) assert.ok(bounds.min.x< -1.5 && bounds.max.x>1.5);
        if (time>=1.7) assert.ok(bounds.min.x>1.7,'Rear bumper still fouls the train');
      }
      traffic.begin();
      cross(traffic,s,5.1);
      traffic.finish();
      assert.equal(root.children[0].count,0);
      dispose(root);
    }
    assert.deepEqual(seen,new Set(['UPS','FedEx','USPS','Amazon','King County Metro',
      'Sound Transit double-decker','Tesla Model 3','Tesla Model Y']));
    dispose(pavement);
  }
});

test('depot coaches use the Metro body and livery and fit their reserved stalls in both directions', () => {
  const root = new Group(), reference = new Parts(root);
  bus(reference,0,0,0,0,false,1,1752);
  reference.finish();
  const [coach] = root.children;
  coach.geometry.computeBoundingBox();
  const matrix = new Matrix4(), point = new Vector3();
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), sites = busBases(route);
    assert.ok(sites.some(s => s.name === 'North Base'));
    assert.ok(sites.some(s => s.name === (line === 1 ? 'South Base' : 'East Campus')));
    for (const site of sites) {
      const frame = buildBusBase(root,route,site);
      frame.updateMatrixWorld(true);
      const buses = frame.children.find(o => o.material?.map === busAtlas);
      assert.ok(buses?.count > 1,site.name);
      assert.equal(buses.geometry,coach.geometry);
      const stalls = [], fleet = new Set();
      for (let i=0; i<buses.count; i++) {
        const paint = buses.instanceColor.getX(i);
        assert.equal(Math.floor(paint),Math.floor(coach.instanceColor.getX(0)));
        fleet.add(paint);
        buses.getMatrixAt(i,matrix);
        const box = coach.geometry.boundingBox.clone().applyMatrix4(matrix);
        assert.ok(!stalls.some(other => box.intersectsBox(other)),site.name);
        stalls.push(box);
        for (const x of [box.min.x,box.max.x]) for (const z of [box.min.z,box.max.z]) {
          point.set(x,0,z).applyMatrix4(frame.matrixWorld);
          assert.ok(site.occupies(point.x,point.z,0),site.name);
        }
      }
      assert.equal(fleet.size,buses.count,site.name);
      dispose(frame);
    }
  }
  dispose(root);
});

test('mid-leg scenery fills the outer Orbit view and unloads after a station jump', () => {
  for (const [line, marker] of [[1, 7060], [2, 8622.5]]) {
    const route = makeRoute(line), root = new Group();
    const blocks = new StationBlocks(root, route, overheadRoads(route));
    const [x, , z] = route.geo.track.point(platformAt(route, marker), MID);
    blocks.update(x, z, 575);
    root.updateMatrixWorld(true);
    const before = new Set(), quadrants = new Set(), p = new Vector3();
    root.traverse(mesh => {
      if (!mesh.isInstancedMesh) return;
      before.add(mesh);
      for (let i = 0; i < mesh.count; i++) {
        p.fromArray(mesh.instanceMatrix.array, 16*i+12).applyMatrix4(mesh.matrixWorld);
        const d = Math.hypot(p.x-x, p.z-z);
        if (d > 400 && d < 550) quadrants.add(`${p.x > x}:${p.z > z}`);
      }
    });
    assert.equal(quadrants.size, 4, `Missing outer blocks on line ${line}`);
    const [u, , v] = route.geo.track.point(-24, MID);
    blocks.update(u, v, 575);
    root.traverse(mesh => assert.ok(!before.has(mesh), 'Distant tile still attached'));
    dispose(root);
  }
});

test('cross streets reach the streamed pavement across the outer terrain seam', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for (const [line,name] of [[1,'S 288th St'],[2,'NE 24th St']]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), root = new Group(), junctions = intersections(route);
    const overpasses = overheadRoads(route), blocks = new StationBlocks(root,route,overpasses,junctions);
    const {s} = junctions.find(j => j.name===name);
    const link = blocks.links.find(l => l.s===s && l.side===(reverse ? -1 : 1));
    assert.ok(link,name);
    const {x,y,z,side} = link;
    blocks.update(x,z,112);
    root.updateMatrixWorld(true);
    ray.ray.origin.set(x,2,z);
    const [street] = ray.intersectObject(blocks.root);
    assert.ok(street && Math.abs(street.point.y-y)<.04,`${name} misses its block`);
    const mesh = roadSurface(root,route,s-12,s+12,junctions,null,[...overpasses,...blocks.links],blocks.links);
    const from = new Vector3(...route.geo.track.point(s,MID+side*RIM,STREET_Y));
    const to = new Vector3(x,y,z);
    for (let i=0; i<24; i++) {
      ray.ray.origin.lerpVectors(from,to,(i+.5)/24);
      const height = ray.ray.origin.y;
      ray.ray.origin.y = 2;
      const [hit] = ray.intersectObject(mesh);
      assert.ok(hit && Math.abs(hit.point.y-height)<.095,`${name} approach, step ${i}`);
    }
    dispose(root);
  }
});

test('OSM simplification keeps the station drive, arterial and residential side streets connected', () => {
  const {size,tiles} = stationBlocks;
  // 112th Ave SE at the station, SE 30th and SE 31st. A near miss
  // after rounding is not a join.
  const edges = new Map([['9696,1552',[]],['9677,1842',[]],['9677,1938',[]]]);
  for (const [i,j,ways] of tiles) {
    for (const [kind,u,v,w,d] of ways) {
      edges.get(`${i*size+u},${j*size+v}`)?.push(kind);
      edges.get(`${i*size+w},${j*size+d}`)?.push(kind);
    }
  }
  assert.deepEqual(edges.get('9696,1552').sort(),[1,3,3,5]);
  for (const key of ['9677,1842','9677,1938']) assert.deepEqual(edges.get(key),[1,1,1]);
});

test('Pinehurst access streets turn onto mapped pavement instead of stopping at the station boundary', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.4), tint = new Color();
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), scene = new Group(), crossings = intersections(route);
    const bridges = overheadRoads(route), blocks = new StationBlocks(scene,route,bridges,crossings);
    const center = route.stops.find(st => st.name==='Pinehurst').s-24;
    const turns = blocks.links.filter(l => l.turn && Math.abs(l.s-center)<100);
    assert.equal(turns.length,2);
    for (const {s,turn,side,x,y,z} of turns) {
      const land = [], road = roadSurface(scene,route,s-24,s+24,crossings,land,
        [...bridges,...blocks.links],blocks.links);
      blocks.update(x,z,112);
      scene.updateMatrixWorld(true);
      ray.ray.origin.set(x,y+1,z);
      const [street] = ray.intersectObject(blocks.root);
      assert.ok(street && Math.abs(street.point.y-y)<.04);
      for (const [along,across] of [[14.25,0],[7,2],[2,7],[0,14],[0,29],[0,51]]) {
        ray.ray.origin.set(...route.geo.track.point(s-turn*along,roadCenter(side)+side*across,STREET_Y+1));
        const [hit] = ray.intersectObject(road);
        assert.ok(hit && !land.includes(Math.floor(hit.face.a/6)*6),`Missing turn at ${s}`);
        const color = tint.fromBufferAttribute(road.geometry.attributes.color,hit.face.a).getHex();
        assert.ok(color===asphalt || color===gold);
      }
    }
    dispose(scene);
  }
});

test('NE 130th crosses 5th before turning onto Roosevelt Way, with no diagonal road across the junction', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2), color = new Color();
  for (const reverse of [false,true]) {
    const r = makeRoute(1,reverse), root = new Group(), junctions = intersections(r);
    const {s} = junctions.find(j=>j.name==='NE 130th St'), sign = reverse ? -1 : 1;
    const bridges = overheadRoads(r), streets = extensionRoads(r,junctions,bridges);
    const crossing = roadSurface(root,r,s-16,s+16,junctions,null,bridges);
    const bend = streets.find(o=>o.name==='Roosevelt Way NE');
    buildExtensionRoad(root,bend);
    root.updateMatrixWorld(true);
    for (const lane of [-5.5,-1.9,1.9,5.5]) for (let x=11.25; x<31; x+=.5) {
      ray.ray.origin.set(...r.geo.track.point(s+sign*lane,MID-sign*x,STREET_Y+1));
      const [hit] = ray.intersectObject(root);
      assert.ok(hit && Math.abs(hit.distance-1)<.06,`Broken approach at ${x}, lane ${lane}`);
      const tint = color.fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHex();
      if (x<21.95) {
        assert.equal(hit.object,crossing,'Roosevelt Way overlaps 5th Avenue');
        assert.equal(tint,asphalt,'Markings across 5th Avenue');
      } else {
        assert.equal(hit.object.parent.name,bend.name);
        assert.notEqual(tint,sidewalk);
      }
    }
    const branch = streets.find(o=>o.name==='NE 130th St east');
    ray.ray.origin.copy(branch.samples.path[0]);
    ray.ray.origin.y++;
    assert.ok(ray.intersectObject(root.getObjectByName(bend.name)).length,'Local street misses Roosevelt');
    dispose(root);
  }
});

test('compressed frontage changes meet cross streets or turn with both painted lanes intact', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.35), color = new Color();
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const r = makeRoute(line,reverse), root = new Group(), junctions = intersections(r);
    const bridges = overheadRoads(r), streets = extensionRoads(r,junctions,bridges);
    const turns = streets.filter(o=>o.frontage);
    for (const turn of turns) buildExtensionRoad(root,turn);
    root.updateMatrixWorld(true);
    for (const side of [-1,1]) for (let s=0; s<=r.stops.at(-1).s; s+=2) {
      const m = r.geo.outbound(s+24);
      if (!inExtension(r,m) || m>1500 && m<1780) continue; // Pinehurst's mapped turns are checked separately.
      const before = frontage(r,s-1,side)==='street', after = frontage(r,s+1,side)==='street';
      if (before===after || junctions.some(j=>Math.abs(j.s-s)<6)) continue;
      const p = new Vector3(...r.geo.track.point(s,roadCenter(side),STREET_Y));
      const turn = turns.find(o=>o.samples.path[0].distanceTo(p)<.001);
      assert.ok(turn,`Street ends abruptly at ${m}, side ${side}`);
      const land = [], mesh = roadSurface(root,r,s-8,s+8,junctions,land,bridges);
      const pavement = root.getObjectByName(turn.name).children[0];
      const check = (x,y,z) => {
        ray.ray.origin.set(x,y+1,z);
        const [hit] = ray.intersectObjects([mesh,pavement]);
        assert.ok(hit && (hit.object!==mesh || !land.includes(Math.floor(hit.face.a/6)*6)),
          `${turn.name}: uncovered lane at ${x},${z}`);
        assert.ok(Math.abs(hit.point.y-y)<.07,`${turn.name}: vertical step`);
        const tint = color.fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHex();
        assert.ok(tint===asphalt || tint===paint,`${turn.name}: curb across lane`);
      };
      for (const lane of [-1.92,1.92]) {
        for (const delta of [.01,.3,1.9]) check(...r.geo.track.point(s+(before ? -delta : delta),roadCenter(side)+lane,STREET_Y));
        const {path} = turn.samples;
        for (let i=1; i<path.length; i++) {
          const a = path[i-1], b = path[i], dir = b.clone().sub(a).normalize();
          for (const f of [.01,.5,.99]) {
            const p = a.clone().lerp(b,f);
            check(p.x-lane*dir.z,p.y,p.z+lane*dir.x);
          }
        }
      }
      dispose(mesh);
    }
    dispose(root);
  }
});

test('Lynnwood, Mountlake Terrace and Northgate roads reach both sides of their junctions', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.4);
  for (const reverse of [false,true]) {
    const r = makeRoute(1,reverse), root = new Group(), crossings = intersections(r);
    const bridges = overheadRoads(r), blocks = new StationBlocks(root,r,bridges,crossings);
    const streets = new Group();
    for (const street of blocks.streets.filter(o=>o.marker<2200)) {
      buildExtensionRoad(streets,street);
    }
    for (const [code,street,points] of [
      [40,'46th Ave W',[[-68,10],[-83,10],[-97,6],[-107,-10],[-67,-51],[-67,-36],[-68,-9]]],
      [41,'236th St SW',[[66,6],[77,6],[96,-5],[111,-12.5],[132,-12],[146,-12]]],
      [41,'236th St SW',[[-88,6],[-101,5.8],[-117,-4],[-137,-15],[-151,-18],[-171,-19],[-185,-18]]],
      [45,'NE 103rd St',[[66,-16],[99,-15],[150,-14],[188,-8],[235,-6],[248,-6]]],
      [45,'NE 100th St',[[66,57],[99,57],[150,57],[194,65],[207,66]]]
    ]) {
      const stop = r.stops.find(s=>s.code===code), frame = stationFrame(root,r,stop);
      blocks.update(frame.position.x,frame.position.z,285);
      root.updateMatrixWorld(true);
      const paved = [];
      for (const part of [streets,blocks.root]) part.traverse(o=>{
        if (o.isMesh && !o.isInstancedMesh && o.material.customProgramCacheKey()==='asphalt') paved.push(o);
      });
      const j = crossings.find(j=>j.name===street);
      const land = [], entrance = roadSurface(root,r,j.s-8,j.s+8,crossings,land,bridges);
      if (points[0][0]>0 || code===40)
        points.unshift([Math.sign(points[0][0])*61,r.geo.outbound(j.s+24)-r.geo.outbound(stop.s)]);
      for (let i=1; i<points.length; i++) {
        const [x,z] = points[i-1], [u,v] = points[i];
        let previous;
        for (let j=0; j<=32; j++) {
          const p = new Vector3(x+(u-x)*j/32,1,z+(v-z)*j/32);
          ray.ray.origin.copy(frame.localToWorld(p));
          const [hit] = ray.intersectObjects([...paved,entrance]);
          assert.ok(hit && (hit.object!==entrance || !land.includes(Math.floor(hit.face.a/6)*6)),
            `${street}: missing pavement on approach ${i} at step ${j}`);
          if (code!==40 && i===points.length-1 && j)
            assert.ok(Math.abs(hit.point.y-previous)<.07,`${street}: step at the mapped curb`);
          previous = hit.point.y;
        }
      }
      dispose(entrance);
    }
    dispose(streets);
    dispose(root);
  }
});

test('I-5 keeps its lane width, bearing and grade on the northern and southern extensions', () => {
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), {point} = route.geo.track;
    const median = m => {
      const s = platformAt(route,m);
      return new Vector3(...point(s,MID+expressway(route,s).offset));
    };
    for (const [start,end,limit] of [[0,526,.18],[1250,1920,.18],[9410,10694,.06]]) for (let m=start; m<=end; m++) {
      const s = platformAt(route,m), h = expressway(route,s), p = median(m);
      const a = p.clone().sub(median(m-1)), b = median(m+1).sub(p);
      assert.ok(a.angleTo(b)<.04,`Sharp corner at ${m}`);
      const drop = freewayDrop(route,s), grade = freewayDrop(route,s+1)-drop;
      assert.ok(Math.abs(grade)<limit && Math.abs(grade+freewayDrop(route,s-1)-drop)<.01,
        `Abrupt freeway grade at ${m}`);
      if (m>=251 && m<=431) assert.ok(drop>6,`Extra crest between 220th and 236th at ${m}`);
      if (m>=9634 && m<=10322) assert.ok(drop < -6,`Dip between Kent and S 288th at ${m}`);
      if (m>10322) assert.ok(drop>=freewayDrop(route,platformAt(route,m-1)),`Secondary crest at ${m}`);
      const normal = a.add(b).normalize();
      for (const k of [-1,1]) {
        const side = u => new Vector3(...point(s,MID+h.offset+k*u));
        const width = side(h.edge).sub(side(h.median)).cross(normal).length();
        assert.ok(Math.abs(width-(4*LANE+2.2))<.21,`Narrowed lanes at ${m}: ${width}`);
      }
    }
  }
});

test('I-5 pavement stays exposed as it passes through street level near Lynnwood', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2);
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), crossings = intersections(route);
    const [start,end] = [0,251].map(m=>platformAt(route,m)).sort((a,b)=>a-b);
    for (let s=start-start%2; s<end; s+=2) {
      if (freewayDrop(route,s)*freewayDrop(route,s+2)>=0) continue;
      const road = roadSurface(new Group(),route,s,s+2,crossings);
      for (const at of [s+.2,s+1.8]) for (const k of [-1,1]) {
        const h = expressway(route,at);
        const x = MID+h.offset+k*(h.median+h.stretch*(1+LANE/2));
        ray.ray.origin.set(...route.geo.track.point(at,x,STREET_Y-freewayDrop(route,at)+1));
        const [hit] = ray.intersectObject(road);
        assert.ok(hit && Math.abs(hit.distance-1)<.01,`Step in freeway lane at ${at}`);
      }
      dispose(road);
    }
  }
});

test('the terrain stays below the outer I-5 lanes around the Mountlake Terrace bus island', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), root = new Group();
    const ground = new MetroGround(root, route, new Texture());
    const { point } = route.geo.track;
    ground.update(new Vector3(...point(platformAt(route, 425), MID)), 0);
    root.updateMatrixWorld(true);
    for (let m = 370; m <= 480; m += 4) {
      const s = platformAt(route, m), h = expressway(route, s);
      const lane = h.median + h.stretch * (1 + (h.lanes - .5) * LANE);
      for (const side of [-1, 1]) {
        ray.ray.origin.set(...point(s, MID + h.offset + side * lane, STREET_Y));
        const [hit] = ray.intersectObject(ground.mesh);
        assert.ok(hit && hit.point.y < STREET_Y - freewayDrop(route, s),
          `Terrain in I-5 lane at ${m}, line ${line}, reverse=${reverse}, side=${side}`);
      }
    }
    dispose(root);
  }
});

test('the I-5 ramps meet both the outside lane and the receiving street without a barrier or curb', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.4), tint = new Color();
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), crossings = intersections(route), bridges = overheadRoads(route);
    const streets = extensionRoads(route,crossings,bridges);
    setTrack(route);
    const starLake = [STAR_LAKE_EXIT,'S 272nd St',-1,1,'Star Lake freeway stop'];
    for (const [marker,name,side,dir=-1,label=name] of [...northRamps,starLake]) {
      const ramp = streets.find(o=>o.rampSide===side && o.name.includes(label));
      const {path} = ramp.samples, crossing = crossings.find(j=>j.name===name);
      const root = new Group(), parts = new Parts(root), land = [];
      const s = platformAt(route,marker);
      const start = Math.floor(Math.min(s,crossing.s)/8)*8-16, end = Math.ceil(Math.max(s,crossing.s)/8)*8+16;
      const pavement = roadSurface(root,route,start,end,crossings,land,bridges);
      localFeatures(parts,route,start,end,[],[crossing]);
      for (let i=start; i<end; i+=8) highwayDetails(parts,route,i,false,[]);
      parts.finish();
      if (side>0) buildExtensionRoad(root,streets.find(o=>o.name===(name==='NE 130th St' ? name+' west' : 'N 145th St')));
      root.updateMatrixWorld(true);
      const check = (p,offset,dir) => {
        ray.ray.origin.set(p.x-dir.z*offset,p.y+1.3,p.z+dir.x*offset);
        const [hit] = ray.intersectObject(root);
        const where = `${ramp.name}, reverse=${reverse}, offset=${offset} at ${p.x},${p.z}`;
        assert.ok(hit && Math.abs(hit.distance-1.3)<.075,`Gap or obstruction: ${where}`);
        if (hit.object===pavement) {
          assert.ok(!land.includes(Math.floor(hit.face.a/6)*6),`Grass across ramp: ${where}`);
          assert.notEqual(tint.fromBufferAttribute(pavement.geometry.attributes.color,hit.face.a).getHex(),
            sidewalk,`Curb across ramp: ${where}`);
        }
      };
      // Without the ramp itself, both ends must already be on pavement.
      const h = expressway(route,s);
      const lane = h.median+h.stretch*(1+LANE*(h.lanes-.5));
      const x = MID+h.offset+Math.sign(h.offset)*side*lane;
      assert.ok(path[0].distanceTo(new Vector3(...route.geo.track.point(s,x,STREET_Y-freewayDrop(route,s))))<.02);
      for (const i of [0,path.length-1]) {
        const dir = path[Math.max(1,i)].clone().sub(path[Math.max(0,i-1)]).normalize();
        for (const offset of [-1.5,0,1.5]) check(path[i],offset,dir);
      }
      buildExtensionRoad(root,ramp);
      root.updateMatrixWorld(true);
      // The ramp must stay flush until it has cleared the outer lane.
      for (let d=0; d<28; d+=2) {
        const at = platformAt(route,marker+dir*d), hwy = expressway(route,at);
        const y = STREET_Y-freewayDrop(route,at);
        for (const inset of [.5,1.5,2.8]) {
          const u = hwy.offset+Math.sign(hwy.offset)*side*(hwy.edge-hwy.stretch*inset);
          ray.ray.origin.set(...route.geo.track.point(at,MID+u,y+1));
          const [hit] = ray.intersectObject(root);
          assert.ok(hit && Math.abs(hit.distance-1)<.06,`${ramp.name}: raised lip at ${marker+dir*d}`);
        }
      }
      for (let i=1; i<path.length; i++) {
        const p = path[i-1].clone().lerp(path[i],.5), dir = path[i].clone().sub(path[i-1]).normalize();
        for (const offset of [-1.5,0,1.5]) check(p,offset,dir);
      }
      dispose(root);
    }
  }
});

test('the I-5, SR 520 and arterial continuations share every through lane with the adjoining district', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const r = makeRoute(line,reverse), root = new Group(), bridges = overheadRoads(r);
    const crossings = intersections(r), roads = extensionRoads(r,crossings,bridges);
    setTrack(r);
    const laneEnds = (parent,paths) => paths.flatMap(({line})=>
      [line[0],line.at(-1)].map(p=>parent.localToWorld(new Vector3(...p))));
    const ends = name => {
      const road = buildExtensionRoad(root,roads.find(o=>o.name===name));
      return laneEnds(root,road.paths);
    };
    const matches = (district,name,approach) => {
      const lanes = district.paths.filter(p=>p.root.name===name);
      assert.ok(lanes.length);
      for (const lane of lanes)
        assert.ok(laneEnds(district.root,[lane]).some(p=>approach.some(q=>q.distanceTo(p)<.03)),
          `Disconnected ${name} lane, reverse=${reverse}`);
    };
    if (line===1) {
      const frame = stationFrame(root,r,r.stops.find(s=>s.code===64));
      const airport = {root:frame,...airportRoads(frame,airportLayout(r,frame))};
      const south = ends('I-5 at Angle Lake');
      matches(airport,'I-5',south);
      matches(airport,'International Blvd',ends('Pacific Hwy S north'));
      matches(airport,'28th Ave S',ends('28th Ave S at Angle Lake'));
      for (const [marker,dir,approach] of [[2100,1,ends('I-5 south of Northgate')],[9400,-1,south]]) {
        const step = reverse ? -dir : dir;
        let s = platformAt(r,marker);
        while (expressway(r,s+step)) s+=step;
        const h = expressway(r,s), tie = freewaySeam(r,s), land = [];
        const mesh = roadSurface(root,r,tie-6,tie+6,crossings,land,bridges);
        for (const k of [-1,1]) for (let j=0; j<h.lanes; j++) {
          const x = MID+h.offset+k*(h.median+h.stretch*(1+LANE*(j+.5)));
          const join = new Vector3(...r.geo.track.point(tie,x,STREET_Y));
          assert.ok(approach.some(p=>p.distanceTo(join)<.03),`I-5 lane ${j} ends at ${s}`);
          for (const dx of [-1,1]) for (const ds of [-.12,.12]) {
            ray.ray.origin.set(...r.geo.track.point(tie+ds,x+dx,STREET_Y+1));
            const [hit] = ray.intersectObject(root);
            assert.ok(hit && Math.abs(hit.distance-1)<.04 &&
              (hit.object!==mesh || !land.includes(Math.floor(hit.face.a/6)*6)),`Gap at ${tie}`);
          }
        }
      }
    } else {
      const campus = technologyBridge(root,r,r.stops.find(s=>s.ramp).ramp);
      matches(campus,'156th Ave NE',ends('156th Ave NE'));
      const crossing = roadBridge(root,r,bridges.find(o=>o.name==='SR 520'));
      const approach = ends('Avondale Rd NE');
      for (const name of ['SR 520 East','SR 520 West']) matches(crossing,name,approach);
    }
    dispose(root);
  }
});

test('Northgate descends to street level before entering the bore beyond N 92nd', () => {
  for (const reverse of [false,true]) {
    const r = makeRoute(1,reverse);
    let entry = 2116;
    while (entry<2200 && terrainAt(r,platformAt(r,entry)).area!=='tunnel') entry++;
    assert.ok(entry>2116 && entry<2200);
    assert.ok(Math.abs(r.height(platformAt(r,entry)))<.2);
  }
});

test('the Shoreline roof bus lane meets NE 185th and Marymoor trains clear the garage', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for (const reverse of [false,true]) {
    const r = makeRoute(2,reverse), scene = new Group();
    const frame = stationFrame(scene,r,r.stops.find(st=>st.code===42));
    shorelineTransit(frame);
    roadBridge(scene,r,overheadRoads(r).find(o=>o.marker===974));
    scene.updateMatrixWorld(true);
    for (const x of [22,32]) for (let z=17; z<=39; z+=.5) {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,10,z)));
      const [p] = ray.intersectObject(scene);
      assert.ok(p && Math.abs(p.point.y-STREET_Y-7.9)<.11,`Interrupted roof lane at ${x},${z}`);
    }
    dispose(scene);
    const root = new Group(), stop = r.stops.find(st=>st.name==='Marymoor Village');
    transferGarage(stationFrame(root,r,stop),r,stop,()=>.81);
    root.updateMatrixWorld(true);
    for (const x of [0,OTHER]) for (let m=9721; m<=9764; m++) {
      const s = platformAt(r,m);
      ray.ray.origin.set(...r.geo.track.point(s,x,6.35));
      ray.ray.direction.set(0,1,0);
      assert.ok(ray.intersectObject(root).length,`Missing garage at ${m}`);
      ray.ray.direction.set(0,-1,0);
      ray.far = 6.04;
      assert.equal(ray.intersectObject(root).length,0,`Blocked wire at ${m}`);
      ray.far = Infinity;
    }
    dispose(root);
  }
});

test('bored and cut tunnels enclose both tracks across streamed joins without fouling the train', () => {
  const ray = new Raycaster();
  for (const [line, marker] of [[1, 3500], [2, 7120]]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), root = new Group();
    setTrack(route);
    const edge = Math.floor(route.geo.outbound(marker) / 8) * 8;
    for (const s of [edge - 8, edge]) {
      const body = new Parts(root), top = new Parts(root), lights = new Parts(root);
      const walls = { '-1': new Parts(root), '1': new Parts(root) };
      tunnelRuns(route, [s], body, top, lights, walls);
      for (const parts of [body, top, lights, ...Object.values(walls)]) parts.finish();
    }
    root.updateMatrixWorld(true);
    const lining = root.getObjectsByProperty('name', 'Tunnel lining');
    for (const x of [0, OTHER]) for (const s of [edge - 4, edge - .01, edge + .01, edge + 4]) {
      const { point, yaw } = route.geo.track, h = route.height(s);
      ray.ray.origin.set(...point(s, x, h + 2));
      for (const k of [-1, 1]) {
        ray.ray.direction.set(k * Math.cos(yaw(s)), 0, -k * Math.sin(yaw(s)));
        const [wall] = ray.intersectObjects(lining);
        assert.ok(wall && wall.distance > 2.8 && wall.distance < 3.1, `Open tunnel at ${s}`);
      }
      ray.ray.direction.set(0, 1, 0);
      assert.ok(ray.intersectObjects(lining)[0]?.distance > 3.9, `Low or missing crown at ${s}`);
      for (const dx of [-1.48, 0, 1.48]) {
        ray.ray.origin.set(...point(s, x + dx, h + .15));
        assert.ok(ray.intersectObject(root)[0]?.distance > 4.2, `Blocked tunnel at ${s}, ${x + dx}`);
      }
    }
    dispose(root);
  }
});

test('Chinatown roofs both platforms and admits daylight between the stair pavilions', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,1,0),0,6);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), stop = route.stops.find(st=>st.code===53);
    const root = new Group();
    undergroundStation(root,route,stop,new MeshBasicMaterial());
    root.updateMatrixWorld(true);
    const hall = root.getObjectByName(stop.name);
    function roof(x,z) {
      ray.ray.origin.copy(hall.localToWorld(new Vector3(x,5.91,z)));
      return ray.intersectObject(root)[0]?.object.parent.name;
    }
    for (const k of [-1,1]) {
      // The plaza is not part of the automatic tunnel ceiling cutaway.
      for (let z=-39; z<=39; z++) assert.equal(roof(k*7,z),'station-cover',`Platform at ${z}`);
      for (const x of [MID,-MID]) {
        assert.equal(roof(x,k*10),'station-cover');
        assert.equal(roof(x,k*24),undefined);
        assert.equal(roof(x,k*37),'station-cover');
        // The 2 Line emerges on the south hillside while the 1 Line
        // stays in the short bore toward Stadium.
        assert.equal(roof(x,k*46),k>0 && line===2 ? undefined : 'ceiling');
      }
    }
    dispose(root);
  }
});

function platformSigns(root, route, stop) {
  setTrack(route);
  const roof = new Group(), base = new Parts(root), canopy = new Parts(roof);
  root.add(roof);
  const platforms = stop.side < 0 ? [MID] : [3.485, OTHER - 3.485];
  const signs = stationSigns(root, roof, base, canopy, stop, route, platforms);
  base.finish();
  canopy.finish();
  return { ...signs, roof };
}

function assertCabView(root, route, stop, face, delta) {
  assert.ok(face, `No ${stop.name} sign at ${delta}`);
  const ray = new Raycaster();
  const eye = new Vector3(...route.geo.track.point(stop.s + delta - 1.759, 0, route.height(stop.s) + 2.071));
  for (const u of [-.43, 0, .43]) for (const v of [-.25, .25]) {
    const target = face.localToWorld(new Vector3(u, v, 0));
    ray.far = eye.distanceTo(target) + .01;
    ray.set(eye, target.sub(eye).normalize());
    assert.ok(ray.intersectObject(root)[0]?.object === face, `${stop.name} obstructed at ${delta}`);
  }
}

test('long platform names stay on one line beside the line badges and stop code', t => {
  signCanvas(t, 1150);
  const route = makeRoute(1);
  for (const [code, label] of [[48, 'University of Washington'], [53, "Int'l District / Chinatown"]]) {
    const stop = route.stops.find(st => st.code === code);
    const board = nameBoard(stop).map.image;
    assert.deepEqual(board.labels, ['1', '2', String(code), label]);
    assert.ok(board.fonts.every(font => font.includes('Noto Sans Condensed')));
  }
});

test('Chinatown has one inward-facing name at the center of each platform in both directions', t => {
  signCanvas(t);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), stop = route.stops.find(st=>st.code===53);
    const root = new Group(), { name } = platformSigns(root,route,stop);
    undergroundStation(root,route,stop,name);
    root.updateMatrixWorld(true);
    const boards = root.getObjectsByProperty('name','Chinatown nameboard');
    assert.equal(boards.length,2);
    assert.equal(root.getObjectsByProperty('name','Station wall name').length,0);
    for (const x of [3.485, OTHER-3.485]) {
      const middle = new Vector3(...route.geo.track.point(stop.s-24,x));
      const board = boards.find(face => {
        const pos = face.getWorldPosition(new Vector3());
        // Allow for the face being inset into the track side of the frame.
        return Math.hypot(pos.x-middle.x,pos.z-middle.z)<.1;
      });
      assert.ok(board?.material.map.image.labels.includes(stop.name));
      if (x>0) for (const delta of [-35,-28]) assertCabView(root,route,stop,board,delta);
    }
    dispose(root);
  }
});

test('Pioneer Square names, passenger guides and live arrivals are visible on both approaches', t => {
  signCanvas(t);
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), stop = route.stops.find(st => st.code === 52);
    const root = new Group(), frame = stationFrame(root, route, stop);
    const { name, arrivals } = platformSigns(root, route, stop);
    platformEquipment(frame, stop, route.height(stop.s) - STREET_Y);
    undergroundStation(root, route, stop, name);
    root.updateMatrixWorld(true);
    const dir = reverse ? -1 : 1;
    const local = face => frame.worldToLocal(face.getWorldPosition(new Vector3()));
    const onPlatform = label => root.getObjectsByProperty('name', label).filter(face => local(face).x * dir < 0);
    const names = onPlatform('Station wall name'), guides = onPlatform('Pioneer Square information');
    assert.ok(names.every(face => Math.abs(local(face).z) < 24), 'No duplicate plaques beside the stairs');
    assert.equal(guides.length, 1);
    const [info] = guides;
    assert.ok(Math.abs(local(info).z) < 8, 'Keep the printed guide in the center only');
    const plaque = names.find(face => local(face).z * dir > 12);
    const screen = onPlatform('Arrival monitor').find(face => local(face).z * dir > 12 && face.rotation.y === 0);
    assertCabView(root, route, stop, plaque, -5);
    assertCabView(root, route, stop, info, -24);
    assertCabView(root, route, stop, screen, -12);
    assert.ok(plaque.material.map.image.labels.join('').endsWith(stop.name));
    const guide = info.material.map.image.labels.join(' ');
    for (const text of ['Cherry St', 'James St', 'Yesler Way', 'Federal Way Downtown', 'Downtown Redmond'])
      assert.ok(guide.includes(text), `Missing ${text} on the station guide`);
    arrivals(new Drive(route, route.stops.indexOf(stop)));
    assert.deepEqual(screen.material.map.image.labels.slice(-2), ['Now', '2 min']);
    dispose(root);
  }
});

test('each Pioneer Square balcony has a dark recessed clock facing the stopped cab', t => {
  signCanvas(t);
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse), stop = route.stops.find(st => st.code === 52);
    const root = new Group();
    undergroundStation(root, route, stop, nameBoard(stop));
    root.updateMatrixWorld(true);
    const clocks = root.getObjectsByProperty('name', 'Pioneer Square clock');
    assert.equal(clocks.length, 2);
    const clock = clocks.find(o => reverse ? o.position.z < 0 : o.position.z > 0);
    const eye = new Vector3(...route.geo.track.point(stop.s - 1.759, 0, route.height(stop.s) + 2.071));
    const sight = (x, y) => {
      const aim = clock.localToWorld(new Vector3(x, y, 0)).sub(eye);
      return new Raycaster(eye, aim.clone().normalize(), 0, aim.length() + .1).intersectObject(root)[0];
    };
    const face = sight(0, 0), rim = sight(1, 0), color = new Color();
    assert.ok(face?.object.parent === clock && rim?.object.parent === clock);
    face.object.getColorAt(face.instanceId, color);
    assert.ok(Math.max(color.r, color.g, color.b) < .1);
    assert.ok(clock.worldToLocal(face.point).z < clock.worldToLocal(rim.point).z);
    for (const x of [-3, 3]) assert.ok(sight(x, 1.04)?.object.parent === clock.parent, 'Missing balcony rail');
    dispose(root);
  }
});

test('Cabin can turn past the rear and face forward again in either direction', async t => {
  signCanvas(t);
  const { View } = await import('../src/view.js');
  const view = Object.create(View.prototype);
  view.canvas = { clientWidth: 1280, clientHeight: 720 };
  for (const side of [-1, 1]) {
    view.setCamera(2);
    const swipe = () => view.drag(side * 450, 0); // About a quarter turn.
    swipe();
    assert.ok(side * Math.sin(view.pan) < -.99, 'Face the first side window');
    swipe();
    assert.ok(Math.cos(view.pan) < -.99, 'Look back down the aisle');
    swipe();
    assert.ok(side * Math.sin(view.pan) > .99, 'Continue to the opposite window');
    swipe();
    assert.ok(Math.cos(view.pan) > .99, 'Complete the turn');
  }
});

// Exercise the same drag limits and eye position as the game, without a renderer.
function driverCamera(View, dx=0, dy=0, width=1344, height=756, platform=0) {
  const view = Object.create(View.prototype);
  view.canvas = { clientWidth:width, clientHeight:height };
  view.camera = new PerspectiveCamera(52,width/height,.049,1560);
  view.setCamera(0);
  view.drag(dx,dy);
  view.frameDriver(platform);
  view.camera.updateProjectionMatrix();
  view.camera.updateMatrixWorld(true);
  return view.camera;
}

test('Driver frames the track above the speedometer and looks through both raked side windows', async t => {
  signCanvas(t);
  const { View } = await import('../src/view.js');
  const { Train } = await import('../src/train.js');
  const route = makeRoute(1), drive = new Drive(route), logo = { naturalWidth:1, naturalHeight:1 };
  setTrack(route);
  const train = new Train(new Group(),route,{link:logo,agency:logo,nose:logo});
  train.showCab(drive);
  train.root.updateMatrixWorld(true);
  const cab = train.cab, ray = new Raycaster(), camera = driverCamera(View);
  ray.layers.enable(1);
  function hit(camera,x,y) {
    ray.setFromCamera({x,y},camera);
    return ray.intersectObject(cab).find(h=>h.object.isMesh);
  }
  const glass = cab.getObjectByName('Cab windscreen');
  for (const x of [-.55,0,.55]) for (const y of [.96,.8,0,-.34]) {
    ray.setFromCamera({x,y},camera);
    const meshes = ray.intersectObject(cab).filter(h=>h.object.isMesh);
    assert.ok(meshes.length && meshes.every(h=>h.object===glass),`Obstructed windshield at ${x},${y}`);
  }
  const speed = cab.getObjectByName('Cab speed display'), doors = cab.getObjectByName('Cab train status');
  const center = speed.getWorldPosition(new Vector3()).project(camera);
  assert.ok(Math.abs(center.x)<.01 && center.y<-.33 && center.y>-.8 && hit(camera,0,center.y)?.object===speed);
  const status = doors.getWorldPosition(new Vector3()).project(camera);
  assert.ok(status.x>.25 && status.x<.7 && status.y>-1 && hit(camera,status.x,status.y)?.object===doors);
  for (const side of [-1,1]) {
    const phone = driverCamera(View,0,0,390,844,side);
    for (const x of [-.48,.48])
      assert.ok(Math.abs(speed.localToWorld(new Vector3(x,0,0)).project(phone).x)<1,'Speed clipped on phone');
  }
  const up = driverCamera(View,0,-250);
  assert.ok(hit(up,0,.91)?.object.material.transparent===false && hit(up,0,.67)?.object===glass);
  const down = driverCamera(View,0,350);
  const rail = new Vector3(0,1.225,.817).project(down);
  const bar = hit(down,rail.x,rail.y);
  assert.ok(bar?.object.geometry.type==='TubeGeometry' && bar.point.y<1.3,'Grab bar belongs in the footwell');
  assert.equal(hit(camera,-.835,-.36)?.object.name,'Left mirror');
  assert.equal(hit(camera,.835,-.36)?.object.name,'Right mirror');
  for (const k of [-1,1]) {
    const screen = cab.getObjectByName(k<0 ? 'Left mirror' : 'Right mirror');
    for (const eye of [down,up,driverCamera(View,k*350,0),driverCamera(View,k*350,-250)]) {
      const p = screen.getWorldPosition(new Vector3()).project(eye);
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1,'Pillar monitor out of frame');
      assert.ok(hit(eye,p.x,p.y)?.object===screen,'Bezel covers the rear view');
    }
    const front = screen.localToWorld(new Vector3(.55,0,.1));
    ray.set(front,screen.getWorldDirection(new Vector3()).negate());
    const rim = ray.intersectObject(cab).find(h=>h.object.isMesh);
    assert.ok(rim && rim.distance<.094,'Glass should sit behind the bezel');
  }
  for (const k of [-1,1]) for (const dy of [0,-250]) {
    const side = driverCamera(View,k*350,dy);
    const at = (y,z) => {
      const p = new Vector3(k*1.218,y,z).project(side);
      assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1,'Side window out of frame');
      return hit(side,p.x,p.y);
    };
    assert.ok(!at(1.93,.93) && !at(2.45,1.23),'Side window blocked by the car shell');
    assert.ok(at(2.38,.93),'The leading edge must rake back at the top');
    if (!dy) {
      assert.ok(at(1.45,1.56),'Missing sill');
      const wall = at(1.34,1.52);
      assert.ok(wall?.object.material.normalMap && !wall.object.material.transparent,'Missing molded side wall');
    }
  }
  dispose(train.root);
});

test('each cab mirror looks back along its own side while boarding and driving', async t => {
  signCanvas(t);
  const { Train } = await import('../src/train.js');
  const { outdoorTime } = await import('../src/daylight.js');
  const route = makeRoute(2,true), scene = new Scene(), logo = { naturalWidth:1, naturalHeight:1 };
  scene.background = new Color();
  const time = outdoorTime.value;
  t.after(()=>{ outdoorTime.value=time; });
  setTrack(route);
  const train = new Train(scene,route,{link:logo,agency:logo,nose:logo});
  const drive = new Drive(route,0,{training:true});
  const targets = new Set(), ray = new Raycaster();
  let target, rear, feed;
  const renderer = {
    shadowMap:{autoUpdate:true}, getRenderTarget:()=>null, setRenderTarget:t=>{ target=t; },
    render(world,camera) {
      assert.ok(world===scene);
      rear=camera;
      feed=target.texture;
      targets.add(target);
    }
  };
  function checkMirrors() {
    outdoorTime.value=drive.time;
    train.showCab(drive);
    train.move(drive.s,drive.slide,drive.stop.side);
    scene.updateMatrixWorld(true);
    for (const side of [-1,1]) {
      const screen = train.cab.getObjectByName(side<0 ? 'Left mirror' : 'Right mirror');
      const map = screen.material.map;
      rear = null;
      screen.onBeforeRender(renderer,scene);
      assert.ok(rear && feed===map && !screen.layers.test(rear.layers));
      assert.ok(!target && renderer.shadowMap.autoUpdate && scene.matrixWorldAutoUpdate && !scene.fog);
      map.updateMatrix();
      function sight(x) {
        const uv = map.transformUv(new Vector2(x,.5));
        ray.setFromCamera(uv.multiplyScalar(2).subScalar(1),rear);
        return ray.intersectObject(train.cab).find(h=>h.object.isMesh);
      }
      const hit = sight(.5-side*.25);
      assert.ok(hit,'The train should be on the inboard edge of the mirror');
      const p = train.cab.worldToLocal(hit.point);
      assert.ok(p.x*side>1.3 && p.z>3,'View must face back along its own side');
      assert.ok(!sight(.5+side*.25),'Train blocks the platform side of the mirror');
    }
  }
  checkMirrors();
  drive.toggleDoors();
  drive.tick(2.6);
  checkMirrors();
  drive.toggleDoors();
  drive.tick(3.1);
  drive.tick(2,true);
  checkMirrors();
  assert.equal(targets.size,2);
  for (const target of targets) target.addEventListener('dispose',()=>targets.delete(target));
  dispose(train.root);
  assert.equal(targets.size,0,'Release both camera buffers when replacing the train');
});

test('rain sweeps the upright wiper across the track, then parks it on the right', async t => {
  signCanvas(t);
  const { cabDetail } = await import('../src/cab-detail.js');
  const { rainfall } = await import('../src/daylight.js');
  const previous = rainfall.value;
  t.after(()=>{ rainfall.value=previous; });
  const drive = new Drive(makeRoute(1),0,{training:true});
  const cab = new Group(), update = cabDetail(cab);
  const blade = cab.getObjectByName('Wiper blade'), arms = cab.getObjectsByProperty('name','Wiper arm');
  const {wipePhase} = cab.getObjectByName('Cab windscreen').material.uniforms;
  const parked = blade.position.clone();
  const pivots = arms.map(arm=>arm.position.clone());
  drive.shower={at:drive.s,end:drive.s+200,startTime:null,duration:8};
  function frame(seconds) {
    drive.tick(seconds);
    rainfall.value=drive.rain;
    update(drive);
    return blade.position.clone();
  }
  assert.ok(parked.x>.6 && frame(1).equals(parked));
  const middle = frame(.45), phase = wipePhase.value;
  assert.ok(Math.abs(middle.x)<.1 && middle.y>parked.y && phase>0);
  assert.ok(frame(0).equals(middle) && wipePhase.value===phase,'Pause must freeze both the blade and cleared glass');
  assert.ok(frame(.45).x<-.6 && blade.rotation.z===0,'Blade must stay upright on the far stroke');
  assert.equal(arms.length,2);
  for (const [i,arm] of arms.entries())
    assert.ok(arm.position.equals(pivots[i]) && arm.rotation.z>1,'Both arms pivot at the sill');
  assert.ok(frame(.9).distanceTo(parked)<.001);
  assert.ok(frame(5.95).x<0,'Keep wiping when the train is stopped');
  assert.ok(frame(.25).x<0 && !drive.rain,'Finish the stroke rather than snapping back');
  assert.ok(frame(1.2).equals(parked));
  assert.equal(wipePhase.value,0);
  dispose(cab);
});

test('the throttle travels forward under power and back under braking without hiding the gauges', async t => {
  signCanvas(t);
  const { cabDetail } = await import('../src/cab-detail.js');
  const { View } = await import('../src/view.js');
  const cab = new Group(), update = cabDetail(cab);
  const card = cab.getObjectByName('Link service map');
  const labels = card.material.map.image.labels.join(' ');
  assert.match(labels,/1 2 40 Lynnwood City Center/);
  assert.match(labels,/1 2 53 Int'l District \/ Chinatown 1 54 Stadium/);
  assert.match(labels,/1 68 Federal Way Downtown/);
  assert.match(labels,/2 54 Judkins Park/);
  assert.match(labels,/2 65 Downtown Redmond/);
  const drive = new Drive(makeRoute(2,true),0,{training:true});
  const camera = driverCamera(View,0,350), ray = new Raycaster();
  const grip = cab.getObjectByName('Throttle grip');
  const meter = cab.getObjectByName('Cab effort meter').material.map.image.getContext('2d');
  let bars = 0;
  meter.fillRect = () => {
    const {r,g} = new Color(meter.fillStyle);
    if (g>r*3) bars++;
    if (r>g*3) bars--;
  };
  const faces = ['BRAKE','POWER','SPEED'].map(name=>cab.getObjectByName(`${name} gauge`));
  function faceAt(eye,mesh,x,y) {
    const p = mesh.localToWorld(new Vector3(x,y,0)).project(eye);
    assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1,`${mesh.name} out of frame`);
    ray.setFromCamera(p,eye);
    return ray.intersectObject(cab).find(h=>h.object.isMesh)?.object;
  }
  function position() {
    bars=0;
    update(drive);
    cab.updateMatrixWorld(true);
    assert.ok(faceAt(camera,grip,0,0)===grip,'Throttle hidden when looking down');
    for (const face of faces) {
      for (const x of [-.59,.59]) for (const y of [-.32,.32]) {
        const hit = faceAt(camera,face,x,y);
        assert.ok(hit===face || hit?.parent===face,`${face.name} covered during ${drive.traction}`);
      }
    }
    return grip.getWorldPosition(new Vector3()).z;
  }
  const neutral = position();
  assert.equal(bars,0);
  drive.tick(2,true);
  const power = position();
  const powerBars = bars;
  drive.tick(2,true);
  const fullPower = position();
  assert.ok(bars>powerBars && powerBars>0,'Green power bars should fill as the handle advances');
  assert.ok(fullPower<power && power<neutral,'More power must push the grip toward the windscreen');
  drive.v = 35/MPH;
  drive.tick(3,true,true);
  const brake = position();
  const brakeBars = bars;
  drive.tick(3,false,true);
  const fullBrake = position();
  assert.ok(bars<brakeBars && brakeBars<0,'Red brake bars should fill as the handle pulls back');
  assert.ok(fullBrake>brake && brake>neutral,'Braking must pull the grip toward the seat');
  assert.ok(fullBrake-fullPower>.15,'The grip should sweep most of the controller slot');
  drive.coast();
  assert.equal(position(),neutral);
  assert.equal(bars,0);
  const right = driverCamera(View,350,350);
  for (const x of [-.46,0,.46]) for (const y of [-.46,.46])
    assert.ok(faceAt(right,card,x,y)===card,'Console covers the side map');
  dispose(cab);
});

test('the cab door display shows two coupled cars, the platform side and a check only when secured', async t => {
  signCanvas(t);
  const { cabDetail } = await import('../src/cab-detail.js');
  const cab = new Group(), update = cabDetail(cab);
  const { map } = cab.getObjectByName('Cab train status').material;
  const ctx = map.image.getContext('2d'), leaves = [], labels = [], badges = [], cars = [];
  let layout;
  ctx.translate = (x,y) => cars.push([x,y]);
  ctx.fillText = (text,x,y) => labels.push({text,x,y,color:ctx.fillStyle});
  ctx.arc = (x,y) => badges.push({x,y});
  ctx.fillRect = (x,y,w,h) => {
    if (h>w && ctx.fillStyle===labels[0]?.color) leaves.push({x,y,w,h});
  };
  function draw(drive, label) {
    leaves.length = labels.length = badges.length = cars.length = 0;
    update(drive);
    const closed = label === 'CLOSED', side = drive.stop.side < 0 ? 'LEFT' : 'RIGHT';
    const header = closed ? 'DOORS CLOSED' : `${side} DOORS ${label}`;
    assert.deepEqual(labels.map(l=>l.text),[header,'CAR 1','CAR 2']);
    assert.equal(cars.length,2);
    const positions = [...cars,...labels.slice(1).map(({x,y})=>[x,y])];
    layout ??= positions;
    assert.deepEqual(positions,layout,'Cars and labels must stay fixed while the doors move');
    assert.equal(badges.length,closed ? 1 : 0);
    if (closed) assert.ok(badges[0].x>labels[0].x);
    const { r,g } = new Color(labels[0].color);
    assert.ok(closed ? g > r : r > g, 'Only fully closed doors should be green');
    assert.equal(leaves.length,8);
    leaves.sort((a,b)=>a.x-b.x);
    assert.ok(leaves.every((leaf,i)=>leaf.y===leaves[0].y &&
      (!i || leaf.x>leaves[i-1].x+leaves[i-1].w)));
    for (const [i,car] of labels.slice(1).entries()) {
      const first = leaves[i*4], last = leaves[i*4+3];
      assert.ok(first.x<car.x && car.x<last.x);
      assert.ok(car.y>first.y+first.h,'Car labels belong below the train');
    }
    const gaps = leaves.filter((_,i)=>i%2===0).map(({x,w},i)=>leaves[2*i+1].x-x-w);
    assert.ok(gaps.every(gap=>Math.abs(gap-gaps[0])<.001));
    return gaps[0];
  }
  for (const training of [false,true]) {
    const drive = new Drive(makeRoute(1),training ? 2 : 0,{training});
    if (!training) draw(drive,'CLOSED');
    drive.toggleDoors();
    drive.tick(1.4);
    const opening = draw(drive,'OPENING');
    drive.tick(1.2);
    const open = draw(drive,'OPEN');
    assert.ok(open>opening);
    const version = map.version;
    drive.tick(10);
    update(drive);
    assert.equal(map.version,version,'Boarding and ready have the same graphic');
    drive.toggleDoors();
    drive.tick(.7);
    assert.equal(draw(drive,'CLOSING'),open,'The closing chime precedes door motion');
    drive.tick(1.2);
    assert.equal(draw(drive,'CLOSING'),opening);
    drive.tick(1.2);
    assert.ok(draw(drive,'CLOSED')<opening);
  }
  dispose(cab);
});

test('the cab display follows speed, traction and changes of speed limit', async t => {
  signCanvas(t);
  const { cabDetail } = await import('../src/cab-detail.js');
  const cab = new Group(), update = cabDetail(cab);
  const { map } = cab.getObjectByName('Cab speed display').material;
  const ctx = map.image.getContext('2d'), text = ctx.fillText;
  let box, hold;
  ctx.strokeRect = (x,y,w,h) => { box={center:x+w/2,bottom:y+h}; };
  ctx.fillText = function(label,x,y,...args) {
    if (label==='HOLD') hold={x,y,height:parseFloat(this.font.split(' ')[1])};
    text.call(this,label,x,y,...args);
  };
  const speed = cab.getObjectByName('SPEED gauge').children[0];
  const power = cab.getObjectByName('POWER gauge').children[0];
  const drive = new Drive(makeRoute(1),0,{training:true});
  function read() {
    map.image.labels.length = 0;
    update(drive);
    return map.image.labels.join(' ');
  }
  assert.equal(read(),'0 MPH LIMIT 25 HOLD');
  assert.ok(Math.abs(hold.x-box.center)<1 && hold.y-hold.height>box.bottom,'HOLD belongs below the limit box');
  const stopped = speed.rotation.z, idle = power.rotation.z;
  const version = map.version;
  update(drive);
  assert.equal(map.version,version);
  drive.tick(.25,true);
  assert.ok(drive.mph > 0 && drive.mph < .5);
  assert.equal(read(),`1 MPH LIMIT ${drive.limit} POWER`);
  assert.ok(power.rotation.z < idle);
  drive.v = 30 / MPH;
  drive.coast();
  assert.equal(read(),`30 MPH LIMIT ${drive.leg.limit} COAST`);
  assert.equal(power.rotation.z,idle);
  assert.ok(speed.rotation.z < stopped && Math.sin(speed.rotation.z) > .999, '30 mph should point straight up');
  drive.s = drive.leg.slowAt;
  assert.equal(read(),'30 MPH LIMIT 25 COAST');
  drive.tick(.25,false,true);
  assert.match(read(),/ MPH LIMIT 25 BRAKE$/);
  dispose(cab);
});

test('the cabin has two steps to the end rows, staggered wheelchair bays and a clear center aisle', async t => {
  signCanvas(t);
  const { PassengerInfo, passengerCabin } = await import('../src/interior.js');
  const root = new Group(), ray = new Raycaster(), [end, center] = doorCenters;
  passengerCabin(root,new PassengerInfo(makeRoute(2)));
  root.updateMatrixWorld(true);
  const height = (x,z) => {
    ray.set(new Vector3(x,1.56,z),new Vector3(0,-1,0));
    return ray.intersectObject(root)[0].point.y;
  };
  const floor = height(0,end), step = height(0,end-.96), deck = height(0,end-1.36);
  assert.ok(step-floor>.15 && deck-step>.15);
  for (const k of [-1,1]) {
    const near = end+1.25, far = center-1.25;
    const row = height(k*.54,k > 0 ? near : far), bay = height(k*.72,k > 0 ? far : near);
    assert.ok(row>floor+.44 && Math.abs(bay-floor)<.02,'A folded seat blocks the wheelchair bay');
    assert.ok(Math.abs(height(k*.54,end-1.46)-deck-(row-floor))<.02,'End seats must rise with the deck');
    assert.ok(Math.abs(height(k*.94,center+1.48)-row)<.01,'Missing seat beside the gangway');
  }
  for (let z = end; z < HALF-.1; z += .1)
    assert.ok(Math.abs(height(0,z)-floor)<.02,`Obstructed aisle at ${z}`);
  dispose(root);
});

test('the cabin posters span the window bay behind the grab loops', async t => {
  signCanvas(t);
  const { PassengerInfo, passengerCabin } = await import('../src/interior.js');
  const root = new Group(), ray = new Raycaster();
  passengerCabin(root, new PassengerInfo(makeRoute(2)));
  root.updateMatrixWorld(true);
  for (const side of [-1, 1]) for (const z of [7.09, 7.54, 7.99, 8.37, 8.82]) {
    ray.set(new Vector3(0, 1.78, z), new Vector3(side, .78, 0).normalize());
    const [grip, wall] = ray.intersectObject(root);
    assert.ok(grip && Math.abs(grip.point.x) < .6, 'Missing hand strap');
    assert.ok(wall && Math.abs(wall.point.x) > .85 && wall.object.name === 'Cabin poster', `Missing print at ${z}`);
  }
  dispose(root);
});

test('both Link branches are readable above each cabin doorway, independently of the sliding leaves', async t => {
  signCanvas(t);
  const { Train } = await import('../src/train.js');
  const route = makeRoute(1, true), root = new Group(), logo = { naturalWidth: 1, naturalHeight: 1 };
  setTrack(route);
  const train = new Train(root, route, { link: logo, agency: logo, nose: logo });
  const ray = new Raycaster(), eye = new Vector3(0, 1.824, 11.93);
  const labels = train.cab.getObjectByName('Door service map').material.map.image.labels;
  for (const name of ['Lynnwood City Center', 'Stadium', 'Federal Way Downtown', 'Judkins Park', 'Downtown Redmond'])
    assert.ok(labels.includes(name), `Missing ${name} above the doors`);
  for (const slide of [0, 1]) {
    train.move(route.stops[1].s, slide, route.stops[1].side);
    root.updateMatrixWorld(true);
    for (const { cabin } of train.segments) {
      const maps = cabin.getObjectsByProperty('name', 'Door service map');
      for (const side of [-1, 1]) for (const z of doorCenters) {
        const map = maps.find(m => m.position.x * side > 0 && m.position.z === z);
        assert.ok(map && map.position.y > 2.4);
        const from = cabin.localToWorld(z === doorCenters[1] ? eye.clone() : new Vector3(0, eye.y, z));
        for (const x of [-.46, 0, .46]) for (const y of [-.46, 0, .3, .46]) {
          const target = map.localToWorld(new Vector3(x, y, 0));
          ray.set(from, target.sub(from).normalize());
          assert.ok(ray.intersectObject(cabin.parent)[0]?.object === map, 'Door hardware covers the map');
        }
      }
    }
  }
  dispose(root);
});

test('each car uses eight distinct posters and keeps the route LCD and gangway view clear', async t => {
  signCanvas(t);
  const { Train } = await import('../src/train.js');
  const route = makeRoute(1), root = new Group(), logo = { naturalWidth:1, naturalHeight:1 };
  const train = new Train(root,route,{link:logo,agency:logo,nose:logo});
  root.updateMatrixWorld(true);
  const camera = new PerspectiveCamera(54,1.6,.049,1560), ray = new Raycaster();
  camera.rotation.set(-.03,Math.PI,0,'YXZ');
  const designs = new Set();
  for (const { cabin, rear } of train.segments) {
    if (!rear) {
      camera.position.copy(cabin.localToWorld(new Vector3(0,1.824,11.93)));
      camera.updateMatrixWorld(true);
      designs.clear();
    }
    const amber = cabin.getObjectsByProperty('material',train.info.station);
    assert.ok(amber.length === 1 && amber[0].position.z < doorCenters[0],'Amber sign belongs at the cab end only');
    const posters = cabin.getObjectsByProperty('name','Cabin poster');
    const benches = cabin.getObjectsByProperty('name','Bench poster');
    for (const pair of [posters, benches]) {
      assert.equal(pair.length,2);
      assert.ok(pair[0].position.x*pair[1].position.x < 0,'Keep one poster per side');
      for (const p of pair) designs.add(p.geometry.attributes.uv.getY(0));
    }
    if (rear) assert.equal(designs.size,8,'Repeated design in one car');
    const visible = [cabin.getObjectByName('Route LCD:1'), ...posters];
    if (rear) visible.push(...benches);
    for (const face of visible) {
      for (const x of [-.49,0,.49]) for (const y of [-.46,0,.46]) {
        const target = face.localToWorld(new Vector3(x,y,0));
        if (benches.includes(face)) {
          const p = target.clone().project(camera);
          assert.ok(Math.abs(p.x)<1 && p.y>.5 && p.y<1,'Bench print cropped in the rear view');
        }
        ray.set(camera.position,target.sub(camera.position).normalize());
        assert.ok(ray.intersectObject(train.root)[0]?.object === face,`${face.name} blocked at ${x},${y}`);
      }
    }
  }
  dispose(root);
});

test('passenger LCDs wait for the arrival announcement and point to the same doors from either face', async t => {
  signCanvas(t);
  const { PassengerInfo } = await import('../src/interior.js');
  const route = makeRoute(2), info = new PassengerInfo(route);
  const drive = new Drive(route, route.stops.findIndex(st => st.name === 'Capitol Hill'));
  const [front, back] = [1, -1].map(k => {
    const canvas = info.lcd[k].map.image, c = canvas.getContext('2d');
    c.fillRect = (x, y, w, h) => {
      if (h === canvas.height) canvas.tile = w < canvas.width ? { x, w } : null;
    };
    c.scale = x => { canvas.arrow = x; };
    return canvas;
  });
  function refresh() {
    front.labels.length = back.labels.length = 0;
    drive.tick(1 / 60);
    info.update(drive);
  }
  function checkExit(label) {
    for (const [screen, side] of [[front, 1], [back, -1]]) {
      assert.ok(screen.labels.includes(label));
      assert.ok(!screen.labels.some(text => /^(left|right)$/i.test(text)));
      assert.equal(screen.arrow, side);
      assert.equal(screen.tile.x, side < 0 ? 0 : screen.width - screen.tile.w);
    }
  }
  refresh();
  assert.ok(!drive.events.some(e => e.type === 'arrive'));
  assert.ok(!front.tile && !back.tile, 'A run starting on an island has not approached it');
  drive.completeStop(true);
  drive.s = drive.leg.stopAt;
  drive.tick(SIGNAL_HOLD);
  drive.s = drive.stop.s - 100;
  refresh();
  assert.ok(drive.events.some(e => e.type === 'next'));
  assert.ok(front.labels.includes('Capitol Hill') && front.labels.includes('Westlake') && front.labels.includes('Symphony'));
  assert.ok(front.labels.includes('Connect to') && !front.tile && !back.tile);
  drive.s++;
  refresh();
  assert.ok(drive.events.some(e => e.type === 'arrive' && e.text === 'Westlake'));
  checkExit('EXIT');
  drive.s = drive.stop.s;
  drive.toggleDoors();
  drive.tick(2.6);
  refresh();
  checkExit('Doors open');
  drive.tick(10);
  drive.toggleDoors();
  drive.tick(3.1);
  refresh();
  assert.ok(front.labels.includes('Symphony') && !front.tile && !back.tile);
});

test('platforms retain their live monitors except for the center display at Marymoor Village', t => {
  signCanvas(t);
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse);
    for (const [i, stop] of route.stops.entries()) {
      const root = new Group(), frame = stationFrame(root, route, stop);
      const { name, arrivals } = platformSigns(root, route, stop);
      const local = o => frame.worldToLocal(o.getWorldPosition(new Vector3()));
      const marymoor = stop.name === 'Marymoor Village';
      const offset = stop.code === 53 ? 8 : 4;
      const at = marymoor ? -32 : stop.ramp ? 16 : reverse ? offset : -offset;
      const displays = root.getObjectsByProperty('name', 'Arrival monitor');
      const screens = displays.filter(o => Math.abs(local(o).z - at) < .25);
      assert.equal(screens.length, stop.side > 0 || stop.name === 'Beacon Hill' ? 4 : 2, stop.name);
      if (marymoor) {
        const positions = displays.map(face => Math.round(local(face.parent).z)).sort((a, b) => a - b);
        assert.deepEqual(positions, [-32, -32, 32, 38]);
        assert.ok(displays.every(face => Math.abs(local(face).x) < .01 && face.scale.x === 3));
      }
      root.traverse(o => assert.ok(!o.material?.map?.image.labels?.includes('EXIT'), stop.name));
      const names = root.getObjectsByProperty('material', name);
      const wallNames = stop.underground || stop.name === 'Judkins Park' || stop.name === 'Mercer Island';
      assert.equal(names.length === 0, wallNames, `Unexpected nameboard layout at ${stop.name}`);
      if (stop.side < 0) {
        if (stop.underground) undergroundStation(root, route, stop, name);
        else if (wallNames) stationArchitecture(frame, route, stop, name);
        const sides = new Set();
        for (const board of root.getObjectsByProperty('material', name)) {
          const x = local(board).x;
          assert.ok(Math.abs(x) > -MID + 1.9, `${stop.name} sign must be outside the tracks`);
          const toCenter = frame.position.clone().sub(board.getWorldPosition(new Vector3()));
          if (toCenter.dot(board.getWorldDirection(new Vector3())) > 0) sides.add(Math.sign(x));
        }
        assert.equal(sides.size, 2, `${stop.name} needs inward-facing names on both sides`);
      } else {
        for (const board of names) {
          const offset = Math.abs(local(board).x) - 6.935;
          assert.ok(offset > .8 && offset < 1.5, `${stop.name} name is not at the platform edge`);
        }
      }
      const drive = new Drive(route, i);
      arrivals(drive);
      const times = face => face.material.map.image.labels.slice(-2);
      const here = screens.filter(face => times(face)[0] === 'Now');
      assert.equal(here.length, screens.length / 2, stop.name);
      assert.deepEqual(times(here[0]), ['Now', '2 min']);
      assert.ok(here[0].material.map.image.fonts.every(font => font.includes('Noto Sans Condensed')));
      if ((stop.side < 0 && !wallNames) || stop.name === 'SODO') {
        const feeds = faces => faces.map(face => face.material.map.image.labels.join(' ')).sort();
        for (const end of [-1, 1]) {
          const outer = displays.filter(o => end * local(o).z > 24);
          assert.deepEqual(feeds(outer), feeds(screens), `Missing or duplicated end display at ${stop.name}`);
        }
      }
      const opposite = screens.find(face => times(face)[0] === '1 min');
      assert.ok(opposite, `Missing opposing service at ${stop.name}`);
      drive.time = 15;
      arrivals(drive);
      assert.deepEqual(times(opposite), ['Now', '2 min']);
      dispose(root);
    }
  }
});

test('the cab sees the right-hand station names and the island information boards in both directions', t => {
  signCanvas(t);
  const cases = [[1, 'Federal Way Downtown'], [1, 'SeaTac/Airport'], [1, 'Stadium'], [1, 'SODO'],
    [1, 'Angle Lake'], [2, 'Lynnwood City Center'], [2, 'Mountlake Terrace'], [2, 'Redmond Technology'],
    [2, 'Judkins Park'], [2, 'South Bellevue'], [2, 'Wilburton'], [2, 'Marymoor Village'], [2, 'Downtown Redmond']];
  for (const reverse of [false, true]) for (const [line, station] of cases) {
    const route = makeRoute(line, reverse), stop = route.stops.find(st => st.name === station);
    const root = new Group(), frame = stationFrame(root, route, stop);
    const { name, roof, arrivals } = platformSigns(root, route, stop);
    platformEquipment(frame, stop, route.height(stop.s) - STREET_Y);
    if (station === 'SeaTac/Airport' || station === 'Angle Lake') airportPlatform(root, roof, route, stop, name);
    else if (station === 'Wilburton') bellevuePlatform(root, route, stop, name);
    else {
      stationArchitecture(frame, route, stop, name, new MeshBasicMaterial());
      if (stop.ramp) technologyBridge(root, route, stop.ramp);
      if (station === 'Judkins Park') roadBridge(root, route, overheadRoads(route).find(o => o.name === '23rd Ave S'));
      stationSite(frame, route, stop);
    }
    root.updateMatrixWorld(true);
    const local = o => frame.worldToLocal(o.getWorldPosition(new Vector3()));
    const visible = (face, delta) => assertCabView(root, route, stop, face, delta);
    const dir = reverse ? -1 : 1;
    const screens = root.getObjectsByProperty('name', 'Arrival monitor').filter(face => face.rotation.y === 0);
    const display = screens.find(face => local(face).z * dir > 24 && local(face).x * dir < .01);
    visible(display, 0);
    for (const training of [true, false]) {
      arrivals(new Drive(route, route.stops.indexOf(stop), { training }));
      assert.deepEqual(display.material.map.image.labels.slice(-2), ['Now', '2 min']);
    }
    if (station === 'Marymoor Village' && reverse) {
      const approach = screens.find(face => local(face).z > 24);
      visible(approach, -70);
    }
    if (station === 'Judkins Park') {
      const approach = screens.find(face => local(face).z * dir < -24);
      assert.ok(approach.material.map.image.labels.includes(route.destination));
      visible(approach, reverse ? -70 : -61);
      const wall = root.getObjectsByProperty('material', name).find(face => local(face).x * dir < -8 && local(face).z * dir < -20);
      visible(wall, -61);
    } else if (stop.side < 0) {
      const signs = root.getObjectsByProperty('name', 'Platform name').filter(face => face.rotation.y < 0);
      for (const delta of stop.ramp ? [-17, 0] : [-60, 0]) {
        const sign = signs.find(face => {
          const p = local(face), ahead = p.z * dir - (24 + delta);
          return -p.x * dir + MID > 1.9 && ahead > 4 && ahead < 12;
        });
        visible(sign, delta);
      }
    }
    dispose(root);
  }
});

test('ORCA readers leave room to tap from either side of a platform entrance', t => {
  signCanvas(t);
  const ray = new Raycaster(), matrix = new Matrix4();
  for (const [line, station] of [[1,'Mount Baker'],[1,'Columbia City'],[2,'Wilburton'],[2,'Judkins Park'],
    [2,'South Bellevue'],[2,'East Main'],[2,'BelRed'],[2,'Overlake Village'],[2,'Redmond Technology']]) {
    const route = makeRoute(line), stop = route.stops.find(st => st.name === station);
    const root = new Group(), frame = stationFrame(root, route, stop);
    platformEquipment(frame, stop, route.height(stop.s) - STREET_Y);
    const readers = frame.children.find(o => o.material?.map?.image.labels?.includes('ORCA'));
    assert.ok(readers, station);
    const board = new MeshBasicMaterial();
    if (station === 'Wilburton' || station === 'East Main') bellevuePlatform(root, route, stop, board);
    else stationArchitecture(frame, route, stop, board, board);
    root.updateMatrixWorld(true);
    for (let i = 0; i < readers.count; i++) {
      readers.getMatrixAt(i, matrix);
      matrix.premultiply(readers.matrixWorld);
      const direction = new Vector3().setFromMatrixColumn(matrix, 2);
      for (const y of [-.064, .056]) {
        const target = new Vector3(0, y, 0).applyMatrix4(matrix);
        ray.set(target.addScaledVector(direction, .7), direction.clone().negate());
        const [hit] = ray.intersectObject(root);
        assert.ok(hit?.object === readers && hit.instanceId === i, `${station} reader ${i} obstructed`);
      }
    }
    dispose(root);
  }
});

test('the Stadium entrance leaves both tracks clear at the Royal Brougham crossing', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 4);
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse), stop = route.stops.find(st => st.name === 'Stadium');
    const root = new Group(), frame = stationFrame(root, route, stop);
    stationSite(frame, route, stop);
    root.updateMatrixWorld(true);
    for (const x of [0, OTHER]) for (const dx of [-1.48, -.72, 0, .72, 1.48]) {
      for (let z = 40; z <= 48; z += .5) {
        const s = stop.s - 24 + (reverse ? z : -z);
        ray.ray.origin.set(...route.geo.track.point(s, x + dx, 4.1));
        assert.equal(ray.intersectObject(root).length, 0, `Obstructed track at ${s}, ${x + dx}`);
      }
    }
    dispose(root);
  }
});

test('underground halls clear both tracks and the Westlake clock follows simulation time in either direction', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,5.59);
  for (const reverse of [false,true]) {
    const r = makeRoute(1,reverse);
    for (const stop of r.stops.filter(st=>st.underground)) {
      const root = new Group(), name = new MeshBasicMaterial(), update = undergroundStation(root,r,stop,name);
      root.updateMatrixWorld(true);
      for (let i=-40; i<=40; i+=2) for (const x of [0,OTHER]) {
        ray.ray.origin.set(...r.geo.track.point(stop.s-24+i,x,r.height(stop.s)+5.8));
        assert.equal(ray.intersectObject(root).length,0,`${stop.name} obstructs track at ${i}`);
      }
      const labels = root.getObjectsByProperty('name', 'Station wall name');
      if (stop.name==='Roosevelt') {
        assert.ok(labels.length && labels.every(o=>o.position.z>0), 'Name hidden behind the relief');
      }
      if (stop.name==='University of Washington') assert.ok(labels.length > 0);
      if (stop.name==='Westlake') {
        const plaques = root.getObjectsByProperty('name', 'Westlake plaque');
        assert.equal(plaques.length, 2);
        assert.ok(plaques.every(o=>o.position.z===0 && o.material!==name));
        assert.ok(labels.length && labels.every(o=>o.material===name && o.position.z!==0));
        const clock = root.getObjectByName('Westlake clock');
        const hands = clock.children.filter(c=>c.isGroup);
        const angle = time => {
          update(time);
          return hands.map(c=>c.rotation.z);
        };
        const before = angle(12), after = angle(72);
        assert.deepEqual(angle(72),after);
        assert.ok(Math.abs(before[1]-after[1]-Math.PI/30)<1e-6);
        assert.ok(Math.abs(before[0]-after[0]-Math.PI/360)<1e-6);
        const cab = new Vector3(...r.geo.track.point(platformAt(r,4050)+ (reverse?1:-1)*16,reverse?OTHER:0,r.height(stop.s)+2.07));
        const aim = clock.getWorldPosition(new Vector3()).sub(cab);
        const sight = new Raycaster(cab,aim.clone().normalize(),0,aim.length()+.1);
        const [hit] = sight.intersectObject(root);
        assert.ok(hit && hit.object.parent===clock,'Clock hidden behind the mezzanine');
      }
      dispose(root);
    }
  }
});

test('South Bellevue drives and through lanes meet across the signals without a curb or grass blocking them', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2), color = new Color();
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), root = new Group();
    const stop = route.stops.find(st => st.name==='South Bellevue');
    const frame = stationFrame(root,route,stop), roads = southBellevueRoads(frame,route);
    southBellevueBlocks(frame,route,stop);
    const overpasses = overheadRoads(route);
    roadBridge(root,route,overpasses.find(o => o.name==='I-90'));
    const s = 2*Math.floor((stop.s-24)/2), land = [];
    const ground = roadSurface(root,route,s-96,s+124,intersections(route),land,overpasses);
    root.updateMatrixWorld(true);
    const surfaces = [ground];
    root.traverse(m => {
      if (m.isMesh && !m.isInstancedMesh && m.material.customProgramCacheKey()==='asphalt') surfaces.push(m);
    });
    const check = (x,z) => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,1,z)));
      const [hit] = ray.intersectObjects(surfaces,false);
      assert.ok(hit && (hit.object!==ground || !land.includes(Math.floor(hit.face.a/6)*6)),`Gap at ${x},${z}`);
      const tint = color.fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHex();
      assert.ok(tint===asphalt || tint===paint,`Blocked lane at ${x},${z}`);
    };
    for (const [z,end] of [[-42,31],[-8,50],[54,29]]) for (const lane of [-1.92,1.92])
      for (let x=-13; x<end; x+=.73) check(x,z+lane);
    for (const {line} of roads.paths) for (let i=1; i<line.length; i++) {
      const p = new Vector3(...line[i]).lerp(new Vector3(...line[i-1]),.5);
      check(p.x,p.z);
    }
    // Follow the turn into the unmarked part of 112th, then the first
    // full block to SE 30th, rather than stopping at the crosswalk.
    for (let i=0; i<20; i++) check(50.05+6.15*i/20,-8-5.8*(i/20)**2);
    for (let i=0; i<=48; i++) check(56.2+14.4*i/48,-13.8-31*i/48);
    for (const lane of [-1,1]) for (let i=0; i<22; i++) {
      const t = i/22;
      check(33+11.9*t,-54.28-1.2*t+lane*(1-.6*t));
    }
    dispose(root);
  }
});

test('open-air road bridges land at grade and clear the running wires in both directions', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse);
    for (const crossing of overheadRoads(route)) {
      const scene = new Group(), district = roadBridge(scene, route, crossing);
      scene.updateMatrixWorld(true);
      const { name, s, half } = crossing;
      for (const x of [0, OTHER]) for (const offset of [-half, 0, half]) {
        const at = s + offset;
        ray.ray.origin.set(...route.geo.track.point(at, x, route.height(at) + 6.3));
        ray.far = 6.22;
        assert.equal(ray.intersectObject(scene).length, 0, `${name}: obstructed wire at ${at}`);
      }
      for (const { line: lane } of district.paths ?? []) {
        assert.ok(lane[0][1] < .2 && lane.at(-1)[1] < .2, `${name}: elevated approach end`);
        for (let i = 1; i < lane.length; i++) {
          const p = new Vector3(...lane[i-1]).lerp(new Vector3(...lane[i]), .5);
          ray.ray.origin.copy(district.root.localToWorld(p));
          ray.ray.origin.y += 3.5;
          ray.far = 3.6;
          const [hit] = ray.intersectObject(scene);
          assert.ok(hit && Math.abs(hit.distance - 3.5) < .08, `${name}: missing or blocked lane at segment ${i}`);
        }
      }
      dispose(scene);
    }
  }
});

test('the southern and Redmond station canopies cover the platforms without blocking tracks or street access', t => {
  signCanvas(t);
  const ray = new Raycaster();
  for (const reverse of [false,true]) for (const [line,name,street] of [
    [1,'Angle Lake'],[1,'Star Lake'],[1,'Federal Way Downtown','S 319th Pl'],[2,'Downtown Redmond','166th Ave NE']
  ]) {
    const route = makeRoute(line,reverse), stop = route.stops.find(st=>st.name===name);
    const root = new Group(), frame = stationFrame(root,route,stop), h = route.height(stop.s)-STREET_Y;
    const {name:board,roof} = platformSigns(root,route,stop);
    if (name==='Angle Lake') airportPlatform(root,roof,route,stop,board);
    else stationArchitecture(frame,route,stop,board,new MeshBasicMaterial());
    root.updateMatrixWorld(true);
    const cast = (x,y,z,dx,dy,range) => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,y,z)));
      ray.ray.direction.set(dx,dy,0).transformDirection(frame.matrixWorld);
      ray.far = range;
      return ray.intersectObject(root)[0];
    };
    for (const side of [-1,1]) for (const z of [-31,-17,17,31]) {
      assert.ok(cast(side*(stop.side>0 ? 6.3 : 1.3),h+3.9,z,0,1,2.1),`${name}: missing cover`);
      assert.ok(!cast(side*3.45,h+.2,z,0,1,6.1),`${name}: obstructed wire`);
    }
    if (street) {
      const crossing = intersections(route).find(j=>j.name===street);
      const z = (crossing.s-stop.s+24)*(reverse ? -1 : 1);
      for (const k of [-1,1]) {
        assert.ok(!cast(-11,4.2,z+k*2,1,0,22),`${street}: blocked by entry hall`);
        assert.ok(cast(0,1,z+k*6,0,-1,1),`${street}: sidewalk gap`);
      }
    } else if (name==='Star Lake') {
      assert.ok(!cast(-12,1.7,18.5,1,0,24),'Blocked passage to the freeway stop');
      for (const x of [-10,0,10]) assert.ok(cast(x,1,18.5,0,-1,1),'Missing passage floor');
      for (const z of [21,26,32]) assert.ok(!cast(-12.3,.3,z,0,1,4.2),'Stairs in the frontage lane');
    } else {
      assert.ok(cast(0,h+3.9,0,0,1,1.6),'Missing suspended artwork between the two roofs');
      const ground = new MetroGround(root,route,new Texture());
      const airport = buildAirport(root,route,ground);
      root.updateMatrixWorld(true);
      ray.ray.direction.set(0,-1,0);
      ray.far = 5;
      const lanes = airport.paths.filter(p=>p.root.name==='S 200th St');
      assert.equal(lanes.length,4);
      for (const {line,root:road} of lanes) {
        for (const x of [-30,-24,-18,-15]) {
          ray.ray.origin.copy(road.localToWorld(new Vector3(x,5,line[0][2])));
          assert.equal(ray.intersectObject(root)[0]?.object.parent.name,'S 200th St','Plaza in a traffic lane');
        }
      }
    }
    dispose(root);
  }
});

test('Mount Baker shelters the platforms but not the tracks, with stairs down to the plaza', () => {
  const ray = new Raycaster();
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), stop = route.stops.find(st => st.name==='Mount Baker');
    const root = new Group(), frame = stationFrame(root,route,stop), h = route.height(stop.s)-STREET_Y;
    stationArchitecture(frame,route,stop,new MeshBasicMaterial());
    root.updateMatrixWorld(true);
    function vertical(x,y,z,dir) {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,y,z)));
      ray.ray.direction.set(0,dir,0);
      return ray.intersectObject(root)[0];
    }
    const plaza = vertical(0,1,-6,-1).point.y-STREET_Y;
    for (const k of [-1,1]) {
      for (const z of [-21,-4,11,25]) assert.ok(!vertical(3.45*k,h+1,z,1), 'Track must be open to the sky');
      assert.ok(vertical(6.4*k,h+4,-21,1)?.object.material===stationGlass);
      assert.ok(!vertical(6.4*k,h+4,25,1), 'Exposed end bay');
      let last = h+.523;
      for (let z=12; z>-6; z-=.15) {
        const step = vertical(10.69*k,h+.85,z,-1).point.y-STREET_Y;
        assert.ok(step<=last+.05 && last-step<.24, `Broken stair at ${z}`);
        last = step;
      }
      assert.ok(Math.abs(last-plaza)<.02);
    }
    dispose(root);
  }
});

test('East Link shelters and glazed entrances leave both cars and their collectors clear', t => {
  signCanvas(t);
  const ray = new Raycaster();
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse);
    setTrack(route);
    for (const stop of route.stops.filter(st => [54,55,56,57,59,60,61,62].includes(st.code))) {
      const root = new Group(), frame = stationFrame(root,route,stop);
      const h = route.height(stop.s)-STREET_Y, board = new MeshBasicMaterial();
      platformEquipment(frame,stop,h);
      if (stop.code===57 || stop.code===59) bellevuePlatform(root,route,stop,board);
      else stationArchitecture(frame,route,stop,board,board);
      if (stop.code<=55) for (const bridge of overheadRoads(route)) {
        if (Math.abs(bridge.s-stop.s+24)<40) roadBridge(root,route,bridge);
      }
      root.updateMatrixWorld(true);
      const cast = (x,y,z,dx,dy,dz,far) => {
        ray.ray.origin.copy(frame.localToWorld(new Vector3(x,h+y,z)));
        ray.ray.direction.set(dx,dy,dz).transformDirection(frame.matrixWorld);
        ray.far = far;
        return ray.intersectObject(root);
      };
      const roof = (x,z) => cast(x,3.87,z,0,1,0,2).length>0;
      for (const k of [-1,1]) {
        for (const [y,width] of [[.28,1.44],[3.75,1.44],[4.24,1.1],[5.55,1.1]]) {
          for (const dx of [-width,0,width]) {
            const x = k*3.45+dx;
            assert.equal(cast(x,y,-40,0,0,1,80).length,0,`${stop.name} blocked at ${x}, ${y}`);
          }
        }
        if (stop.level==='Elevated') {
          assert.ok(roof(1.45,k*32) && !roof(1.45,k*20) && roof(1.45,k*8),stop.name);
        } else if (stop.side>0) {
          assert.ok(!roof(k*6.35,-23) && !roof(k*6.35,23),`${stop.name} needs open end bays`);
          if (stop.level==='At grade') assert.ok(roof(k*6.35,3),stop.name);
        } else if (stop.code===55 || k>0) {
          assert.ok(cast(0,5.4,k*19,1,0,0,2).some(hit => hit.object.material===stationGlass),
            `${stop.name} stair hall missing on end ${k}`);
        }
      }
      dispose(root);
    }
  }
});

test('the Rainier Avenue walk meets the Judkins island across just the north track', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.5);
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), stop = route.stops.find(st=>st.code===54);
    const root = new Group(), frame = stationFrame(root,route,stop);
    stationSite(frame,route,stop);
    stationArchitecture(frame,route,stop,new MeshBasicMaterial());
    root.updateMatrixWorld(true);
    const floor = (x,z) => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,1.4,z)));
      return ray.intersectObject(root)[0]?.point.y;
    };
    for (let z=-73; z<=-47; z+=.25) assert.ok(Math.abs(floor(6.75,z))<.03,`Broken approach at ${z}`);
    for (const x of [0,2.5,3.45,4.5,6.75]) assert.ok(Math.abs(floor(x,-46.8))<.03);
    for (const x of [-3.45,2.73,4.17]) assert.equal(floor(x,-46.8),undefined);
    let last = .523;
    for (let z=-40.06; z>=-45.8; z-=.12) {
      const step = floor(0,z);
      assert.ok(step<=last+.01 && last-step<.03,`Broken ramp at ${z}`);
      last = step;
    }
    assert.ok(Math.abs(last)<.02);
    dispose(root);
  }
});

test('Spring District plaza spans the cut and both open stairwells meet the platform', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 8);
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), stop = route.stops.find(st => st.name === 'Spring District');
    const root = new Group(), frame = stationFrame(root, route, stop);
    stationArchitecture(frame, route, stop, new MeshBasicMaterial());
    root.updateMatrixWorld(true);
    const height = (x, z) => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x, .39, z)));
      const [hit] = ray.intersectObject(root);
      assert.ok(hit, `Gap at ${x}, ${z}`);
      return hit.point.y;
    };
    for (let x = -16; x <= 16; x += .25)
      assert.ok(Math.abs(height(x, 0) - STREET_Y) < .23, `Missing plaza at ${x}`);
    for (const side of [-1, 1]) {
      let last = height(side * 7.47, 0);
      for (let run = .1; run < 14; run += .15) {
        const step = height(side * 7.47, -side * run);
        assert.ok(step <= last + .05 && last - step < .24, `Broken stair at ${run}`);
        last = step;
      }
      assert.ok(Math.abs(last - route.height(stop.s) - .523) < .02);
    }
    dispose(root);
  }
});

test('freeways cross on the correct level without a step in the road or rails', () => {
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), crossings = intersections(route);
    const at = name => crossings.find(j => j.name === name || j.other === name).s;
    for (const street of ['52nd Ave W', '212th St SW', 'NE 175th St', 'NE 155th St']) {
      const s = at(street);
      assert.ok(freewayDrop(route, s) < -6 && route.height(s) > 6, street);
    }
    for (const street of ['46th Ave W', '220th St SW', '236th St SW', 'NE 145th St'])
      assert.ok(freewayDrop(route, at(street)) > 6, street);
    if (line === 1) {
      for (const name of ['42nd Ave S','S 133rd St']) {
        const s = at(name);
        assert.equal(expressway(route,s).number,599);
        assert.ok(freewayDrop(route,s)<-6 && route.height(s)>6,name);
      }
    } else {
      assert.ok(freewayDrop(route, at('148th Ave NE')) > 6);
      assert.ok(freewayDrop(route, at('W Lake Sammamish Pkwy NE')) < -6);
    }
    const bridge = overheadRoads(route).find(o => o.name === 'NE 185th St');
    assert.ok(bridge.deck + freewayDrop(route, bridge.s) > 6);
    for (let s = 0; s < route.stops.at(-1).s; s++) {
      assert.ok(Math.abs(route.height(s+1) - route.height(s)) < .3, `Track step at ${s}`);
      assert.ok(Math.abs(freewayDrop(route, s+1) - freewayDrop(route, s)) < .3, `Road step at ${s}`);
    }
  }
});

test('SODO flatcars form one continuous line of ribbed containers on the west siding in either direction', () => {
  const ray = new Raycaster(), color = new Color();
  let outbound;
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse), root = new Group(), side = reverse ? -1 : 1;
    setTrack(route);
    const stop = route.stops.find(st => st.name === 'SODO');
    for (let chunk = Math.floor((stop.s - 192) / 96) * 96; chunk < stop.s + 192; chunk += 96) {
      const b = new Parts(root);
      for (let s = chunk; s < chunk + 96; s += 8) freightYard(b, route, s);
      b.finish();
    }
    root.updateMatrixWorld(true);
    const at = (m, x, y) => new Vector3(...route.geo.track.point(platformAt(route, m), MID + side * x, y));
    const cars = [];
    ray.ray.direction.set(0, -1, 0);
    ray.far = 4.25;
    for (let m = 5533; m <= 5691; m += .5) {
      ray.ray.origin.copy(at(m, 25, 4.5));
      assert.equal(ray.intersectObject(root).length, 0, `Blocked parallel siding at ${m}`);
      ray.ray.origin.copy(at(m, 30, 4.5));
      const [hit] = ray.intersectObject(root);
      assert.ok(hit && hit.point.y > .8, `Uncoupled cars at ${m}`);
      if (hit.point.y < 3.5) continue;
      if (!cars.length || m - cars.at(-1).end > .5) {
        hit.object.getColorAt(hit.instanceId, color);
        cars.push({ start: m, paint: color.getHex() });
      }
      cars.at(-1).end = m;
    }
    for (const { start, end } of cars)
      assert.ok(end - start >= 11.5 && end - start <= 12.5, `Incomplete or overlapping load at ${start}`);
    assert.ok(new Set(cars.map(car => car.paint)).size > 2);
    if (reverse) assert.deepEqual(cars, outbound);
    else outbound = cars;
    const depths = [];
    for (let j = 0; j < 24; j++) {
      const m = cars[0].start + 1 + j * .05, from = at(m, 27, 2.5);
      ray.set(from, at(m, 30, 2.5).sub(from).normalize());
      depths.push(ray.intersectObject(root)[0].distance);
    }
    assert.ok(Math.max(...depths) - Math.min(...depths) > .03, 'Missing corrugated sides');
    dispose(root);
  }
});

test('Stadium warehouses leave both SODO Busway lanes clear up to Holgate', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,5);
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), side = reverse ? -1 : 1;
    const district = buildStadiumDistrict(new Group(),route);
    district.updateMatrixWorld(true);
    const stadium = route.stops.find(stop=>stop.name==='Stadium');
    const holgate = intersections(route).find(j=>j.name==='S Holgate St');
    for (let s=stadium.s-24; side*(holgate.s-s)>0; s+=side*2) {
      for (const lane of [-1.92,1.92]) {
        ray.ray.origin.set(...route.geo.track.ground(s,roadCenter(side)+lane,STREET_Y+5));
        assert.equal(ray.intersectObject(district).length,0,`Blocked bus lane ${lane} at ${s}`);
      }
    }
    dispose(district);
  }
});

test('SODO and Rainier Valley streets reach both sides of the crossings without blocking the lanes', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,3.6);
  for (const reverse of [false,true]) {
    const r = makeRoute(1,reverse), crossings = intersections(r), root = new Group();
    setTrack(r);
    for (const street of extensionRoads(r,crossings,overheadRoads(r))) {
      if (street.marker>5200 && street.marker<7840) buildExtensionRoad(root,street);
    }
    const sites = new Group();
    for (const stop of r.stops.filter(st=>[55,58,60,61].includes(st.code)))
      stationSite(stationFrame(sites,r,stop),r,stop);
    sites.updateMatrixWorld(true);
    root.updateMatrixWorld(true);
    for (const name of ['S Holgate St','S Lander St','S Alaska St','S Graham St','S Othello St',
      'S Rose St','S Cloverdale St','S Henderson St','Boeing Access Rd','E Marginal Way S']) {
      const {s} = crossings.find(j=>j.name===name);
      const at = (x,z) => ray.ray.origin.set(...r.geo.track.point(s+z,MID+x,STREET_Y+3.5));
      for (const side of [-1,1]) {
        // The perpendicular street can end on either side of this
        // junction. Check the shared pavement, not a triangle's last edge.
        const meets = [62.5,63.5,64.5,65.5,66.5,67.5].some(x=>{
          at(x*side,0);
          return ray.intersectObject(root).length;
        });
        assert.ok(meets,`${name} lacks a receiving street on side ${side}`);
      }
      const land = [], road = roadSurface(new Group(),r,s-8,s+8,crossings,land);
      for (const lane of [-1.9,1.9]) for (let x=-65; x<=65; x+=.5) {
        at(x,lane);
        const [hit] = ray.intersectObjects([road,root,sites]);
        assert.ok(hit && Math.abs(hit.distance-3.5)<.2,`${name} gap or obstruction at ${x},${lane}`);
        if (hit.object===road) assert.ok(!land.includes(Math.floor(hit.face.a/6)*6),`${name} ends at ${x}`);
      }
      dispose(road);
    }
    dispose(sites);
    dispose(root);
  }
});

test('SR 599 meets both sets of ramps without pavement gaps or exposed foundations', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.1);
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), scene = new Group();
    const north = roadBridge(scene,route,overheadRoads(route).find(o => o.name==='E Marginal Way S'));
    const frame = stationFrame(scene,route,route.stops.find(st => st.code===64));
    const south = airportRoads(frame,airportLayout(route,frame));
    scene.updateMatrixWorld(true);
    for (const [ramp,name,first] of [['SR 599 to I-5','I-5',false],['I-5 to SR 599','I-5',true],
      ['Airport Expressway to terminal','SR 518',true],['Airport Expressway to Seattle','SR 518',false],
      ['Departures Drive','Airport Expressway to terminal',true],['Departures Drive','Airport Expressway to Seattle',false]]) {
      const street = frame.getObjectByName(name);
      const lanes = south.paths.filter(p=>p.root.name===ramp);
      assert.ok(lanes.length,`Missing ramp: ${ramp}`);
      for (const {line} of lanes) {
        const a = new Vector3(...(first ? line[0] : line.at(-1)));
        const d = new Vector3(...(first ? line[1] : line.at(-2))).sub(a).normalize();
        for (const offset of [-1,0,1]) {
          ray.ray.origin.copy(frame.localToWorld(a.clone().add(new Vector3(-d.z*offset,1,d.x*offset))));
          const [hit] = ray.intersectObject(street);
          assert.ok(hit && Math.abs(hit.distance-1)<.06,`${ramp} does not join ${name}`);
        }
      }
    }
    const crossing = intersections(route).find(j=>j.name==='S 116th St');
    const pavement = roadSurface(scene,route,crossing.s-8,crossing.s+8,[crossing]);
    for (const path of north.paths.filter(p=>p.root.name==='Interurban Ave S')) {
      const end = path.line[0][2]<path.line.at(-1)[2] ? path.line[0] : path.line.at(-1);
      ray.ray.origin.copy(north.root.localToWorld(new Vector3(...end)));
      ray.ray.origin.y += 1;
      assert.ok(ray.intersectObject(pavement).some(hit=>Math.abs(hit.distance-1)<.04),'Disconnected S 116th turn');
    }
    for (const [end,root,paths] of [[-1,north.root,north.paths],[1,frame,south.paths]]) {
      const direction = reverse ? -end : end;
      let s = platformAt(route,7966);
      while (expressway(route,s+direction)?.number===599) s += direction;
      const hwy = expressway(route,s), land = [];
      const road = roadSurface(scene,route,s-4,s+4,intersections(route),land);
      const ends = paths.filter(p => p.root.name.includes('599')).flatMap(({line}) =>
        [line[0],line.at(-1)].map(p => root.localToWorld(new Vector3(...p))));
      for (const side of [-1,1]) for (let lane=0; lane<hwy.lanes; lane++) {
        const center = MID+hwy.offset+side*(hwy.median+1+LANE*(lane+.5));
        const tie = new Vector3(...route.geo.track.point(s,center,STREET_Y-freewayDrop(route,s)));
        assert.ok(ends.some(p => p.distanceTo(tie)<.03),`Disconnected lane at ${s}`);
        for (const dx of [-1,0,1]) {
          ray.ray.origin.set(...route.geo.track.point(s-direction*.25,center+dx,tie.y+1));
          const [hit] = ray.intersectObject(scene);
          assert.equal(hit?.object,road,`Obstruction at ${s}`);
          assert.ok(!land.includes(Math.floor(hit.face.a/6)*6),`Land over lane at ${s}`);
        }
      }
    }
    dispose(scene);
  }
});

test('the East Channel spans open water between South Bellevue and Mercer Island in both directions', () => {
  const ray = new Raycaster();
  ray.layers.enable(1);
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), scene = new Group(), overpasses = overheadRoads(route);
    setTrack(route);
    const { point } = route.geo.track;
    const span = route.geo.eastChannel;
    const { start,end,root } = lakeCrossing(scene,route,span,overpasses);
    const lake = root.getObjectByProperty('isReflector',true);
    assert.equal(span.end-span.start,300);
    assert.equal(end-start,300);
    const ends = [span.start,span.end].map(s=>route.geo.locate(s));
    if (reverse) ends.reverse();
    for (const [i,coord] of [[47.5779,-122.20468],[47.57987,-122.19616]].entries()) {
      const [x,z] = project(...coord);
      assert.ok(Math.hypot(ends[i][0]-x,ends[i][1]-z)<2,'Bridge end moved on the map');
    }
    const tie = overpasses.find(o=>o.name==='I-90').s;
    const road = roadSurface(scene,route,Math.min(start-8,freewaySeam(route,tie)),
      Math.max(end+8,freewaySeam(route,tie)),intersections(route),[],overpasses);
    const stop = route.stops.find(st=>st.name==='South Bellevue');
    southBellevueBlocks(stationFrame(scene,route,stop),route,stop);
    const b = new Parts(scene), guides = guideLocations(route);
    for (let s=start,step; s<end; s+=step) {
      step = trackStep(route,s);
      highwayDetails(b,route,s,true,guides,null,step);
    }
    b.finish();
    scene.updateMatrixWorld(true);
    for (let s=start-1; s<end+2; s+=2) {
      const slot = MID+(reverse ? 8 : -8);
      ray.ray.origin.set(...point(s,slot,5));
      ray.ray.direction.set(0,-1,0);
      const [hit] = ray.intersectObject(scene);
      if (s<start || s>end) assert.ok(hit?.object===road,`Missing landing at ${s}`);
      else assert.ok(hit?.object===lake && hit.point.y<-6,`Deck gap obscured at ${s}`);
    }
    const towardBellevue = reverse ? -1 : 1;
    for (let s=reverse ? start+31 : end-31; (tie-s)*towardBellevue>0; s+=2*towardBellevue) {
      const hwy = expressway(route,s);
      for (const lane of [2.5,3.5]) {
        const x = MID-towardBellevue*(hwy.median+1+lane*LANE);
        ray.ray.origin.set(...point(s,x,4));
        const [hit] = ray.intersectObject(scene);
        assert.ok(hit?.object===road,`Enatai hillside in westbound I-90 at ${s}`);
      }
    }
    for (const s of [start+80,end-80]) for (const side of [-1,1]) {
      const eye = new Vector3(...point(s,0,2.07));
      const target = new Vector3(...point(s,MID+side*150,lake.position.y));
      ray.set(eye,target.sub(eye).normalize());
      assert.ok(ray.intersectObject(scene)[0]?.object===lake,`I-90 hides the channel from ${s}, side ${side}`);
    }
    dispose(scene);
  }
});

test('Mercer Island roads end at 80th Ave SE, leaving the East Channel approach open', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2);
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), roads = overheadRoads(route);
    const island = route.stops.find(s=>s.name==='Mercer Island');
    const shore = route.geo.eastChannel;
    const [from,to] = [island.s-24,reverse ? shore.deckStart : shore.deckEnd].sort((a,b)=>a-b);
    const approach = roads.filter(o=>o.s>from && o.s<to);
    assert.deepEqual(approach.map(o=>o.name),['80th Ave SE']);
    const root = new Group(), frame = stationFrame(root,route,island);
    stationSite(frame,route,island);
    roadBridge(root,route,approach[0]);
    root.updateMatrixWorld(true);
    const surface = (x,z) => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,1,z)));
      return ray.intersectObject(root)[0]?.object.material.customProgramCacheKey();
    };
    for (const k of [-1,1]) {
      for (const [x,z] of [[60,25],[60,29],[60,34],[57,34]])
        assert.equal(surface(k*x,z),'asphalt','Broken turn onto 80th Ave SE');
      for (const x of [30,60,63]) for (const z of [47,56,62])
        assert.notEqual(surface(k*x,z),'asphalt','Road stub beyond the station');
    }
    dispose(root);
  }
});

test('river crossings expose water below the rails without covering nearby pavement', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0));
  for (const [line, marker] of [[1,7860],[2,9545],[2,9851]]) for (const reverse of [false,true]) {
    const route = makeRoute(line, reverse), s = platformAt(route,marker), root = new Group();
    const pavement = roadSurface(root,route,s-24,s+24,intersections(route));
    for (const dx of [-20,0,20]) {
      ray.ray.origin.set(...route.geo.track.point(s+dx,MID,20));
      const [hit] = ray.intersectObject(root);
      assert.equal(hit.object.material,dx ? pavement.material : water);
      if (!dx) assert.ok(route.height(s) - hit.point.y > 4);
    }
    const overpasses = overheadRoads(route);
    for (const bend of riverBanks(route).filter(b => b.marker===marker)) riverBend(root,bend,overpasses);
    root.updateMatrixWorld(true);
    const surfaces = [];
    root.traverse(o => { if (o.material === water) surfaces.push(o); });
    for (const side of [-1,1]) for (let u=60; u<=93; u++) {
      ray.ray.origin.set(...route.geo.track.point(s,MID+side*u,10));
      assert.ok(ray.intersectObjects(surfaces).length,`River gap at ${marker}, offset ${side*u}`);
    }
    dispose(root);
  }
});

test('the SR 520 trail clears both streets at North Creek and meets the parkway at grade', () => {
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for (const reverse of [false,true]) {
    const route = makeRoute(2,reverse), root = new Group(), junctions = intersections(route);
    for (const [marker,rise] of [[8525,0],[8601,6.54],[8661,6.54],[8715,0],[9518,0]]) {
      const s = platformAt(route,marker);
      const path = trail520(route,s);
      assert.notEqual(path,null);
      const mesh = roadSurface(root,route,s-8,s+8,junctions);
      for (const dx of [-1.1,0,1.1]) {
        ray.ray.origin.set(...route.geo.track.point(s,MID+path+dx,12));
        const [hit] = ray.intersectObject(mesh);
        assert.ok(hit && Math.abs(hit.point.y-STREET_Y-rise-.095)<.04,`Trail at ${marker}`);
      }
    }
    dispose(root);
  }
});

test('the stadium off-ramp meets 4th Ave S at grade without a wall or curb across either road', t => {
  signCanvas(t);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.6);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), root = new Group();
    setTrack(route);
    const district = buildStadiumDistrict(root,route);
    junction(root,route,district);
    root.updateMatrixWorld(true);
    const middle = district.localToWorld(new Vector3(line===1 ? -685 : -686,0,643));
    const half = line===1 ? 5.95 : 10.5*district.scale.x;
    const surface = (x,z) => {
      ray.ray.origin.set(middle.x+x,1,middle.z+z);
      return ray.intersectObject(root)[0]?.point.y;
    };
    const street = surface(half*.76,-8);
    for (const lane of [-.75,-.25,.25,.75]) for (let z=-6; z<=6; z+=.25) {
      assert.ok(Math.abs(surface(lane*half,z)-street)<.04,`Blocked 4th Ave lane, line ${line} at ${z}`);
    }
    for (const lane of [-1.45,1.45]) for (const offset of [-1.25,-.5,-.01,.01,.5,1]) {
      assert.ok(Math.abs(surface(offset-half,lane)-street)<.005,'Ramp must meet the open curb flush');
    }
    dispose(root);
  }
});

test('the Stadium industrial center has a level truck entrance clear of the flyover and I-5', t => {
  signCanvas(t);
  for (const line of [1,2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), root = new Group();
    setTrack(route);
    const district = buildStadiumDistrict(root,route);
    junction(root,route,district);
    root.updateMatrixWorld(true);
    const yard = root.getObjectByName('Stadium industrial center');
    const street = district.localToWorld(new Vector3(stadiumAvenues[1][0],0,stadiumDistrict.royalBrougham[2][1]));
    const aisle = yard.localToWorld(new Vector3(9.3,0,14.7));
    const [along,across] = line===1 ? ['x','z'] : ['z','x'];
    const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.6);
    // Follow both wheel paths from the near lane, across the sidewalk
    // and through the gap in the fence into the employee lot.
    for (const offset of [-1.2,0,1.2]) {
      ray.ray.origin.copy(aisle).setY(1);
      ray.ray.origin[across] += offset;
      for (let p=street[along]-(line===1 ? 4.5 : 1); p>=aisle[along]; p-=.5) {
        ray.ray.origin[along] = p;
        const [hit] = ray.intersectObject(root);
        assert.ok(hit && Math.abs(hit.point.y-aisle.y)<.04,`Blocked driveway on line ${line} at ${p}`);
      }
    }
    if (line===2) {
      const [x] = intersections(route).find(j=>j.freeway).freeway;
      assert.ok(Math.abs(new Box3().setFromObject(yard).max.x-(x-12.1))<.001,'Sidewalk must end at the shoulder');
      ray.far = 7.5;
      for (let marker=5000; marker<5100; marker+=2) {
        const s = route.geo.outbound(marker);
        ray.ray.origin.set(...(reverse ? route.geo.track.point(s,0,8) : opposingPoint(route,s,8)));
        assert.equal(ray.intersectObject(yard).length,0,`Industrial scenery under the inner rail at ${marker}`);
      }
    }
    const trucks = yard.children.filter(o=>o.material?.map===busAtlas);
    assert.ok(trucks.length,'Missing delivery trucks');
    const matrix = new Matrix4();
    ray.far = .3;
    for (const truck of trucks) {
      truck.geometry.computeBoundingBox();
      for (let i=0; i<truck.count; i++) {
        truck.getMatrixAt(i,matrix);
        matrix.premultiply(truck.matrixWorld);
        ray.ray.origin.set(0,1.7,truck.geometry.boundingBox.max.z).applyMatrix4(matrix);
        ray.ray.direction.set(0,0,1).transformDirection(matrix);
        assert.ok(ray.intersectObject(yard).length,`${truck.geometry.name} rear is not backed up to a dock`);
      }
    }
    dispose(root);
  }
});

test('Sounder wheels sit on one King Street siding through both bends at each district scale', t => {
  signCanvas(t);
  for (const line of [1,2]) {
    const route = makeRoute(line,true), district = buildStadiumDistrict(new Group(),route);
    district.updateMatrixWorld(true);
    const train = district.getObjectByName('Sounder');
    const yard = district.children.filter(o=>o!==train);
    const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.25);
    const matrix = new Matrix4(), center = new Vector3(), size = new Vector3();
    let wheels = 0;
    for (const mesh of train.children) {
      if (mesh.geometry.type!=='CylinderGeometry') continue;
      for (let i=0; i<mesh.count; i++) {
        mesh.getMatrixAt(i,matrix);
        center.setFromMatrixPosition(matrix);
        size.setFromMatrixScale(matrix);
        if (Math.abs(center.y-size.x)>.001) continue;
        const foot = train.localToWorld(center.setY(0));
        ray.ray.origin.copy(foot);
        ray.ray.origin.y += .1;
        const [hit] = ray.intersectObjects(yard);
        assert.ok(hit && Math.abs(hit.point.y-foot.y)<.001,`Wheel off rail at ${foot.z}`);
        wheels++;
      }
    }
    assert.equal(wheels,40,'Diesel, three coaches and cab car each need four wheelsets');
    const eye = new Vector3(...route.geo.track.point(route.geo.outbound(5050),0,14));
    ray.ray.origin.copy(eye);
    ray.far = Infinity;
    for (const z of [-60,-38,-13]) {
      ray.ray.direction.copy(train.localToWorld(new Vector3(0,2.8,z))).sub(eye).normalize();
      assert.ok(ray.intersectObject(district)[0]?.object.parent===train,'Sounder hidden from Link');
    }
    dispose(district);
  }
});

test('Lumen Field logos face the railway from the brick corners, clear of the roof trusses', t => {
  signCanvas(t);
  for (const line of [1,2]) {
    const route = makeRoute(line), district = buildStadiumDistrict(new Group(),route);
    const stadium = district.getObjectByName('Lumen Field');
    district.updateMatrixWorld(true);
    const logos = stadium.getObjectsByProperty('name','Lumen Field logo');
    for (const [s,end] of [[4980,-1],[5130,1]]) {
      const eye = new Vector3(...route.geo.track.point(s,0,route.height(s)+16));
      const logo = logos.find(face => {
        const p = stadium.worldToLocal(face.getWorldPosition(new Vector3()));
        return p.x>0 && p.z*end>75;
      });
      assert.ok(logo,'Missing rail-facing corner logo');
      for (const x of [-.46,0,.46]) {
        const target = logo.localToWorld(new Vector3(x,0,0));
        const ray = new Raycaster(eye,target.sub(eye).normalize());
        assert.equal(ray.intersectObject(district)[0]?.object,logo,`Obstructed logo at ${s}`);
      }
    }
    dispose(district);
  }
});

test('the mapped stadium blocks leave the Link and mainline rail corridors open', () => {
  const blocks = [...stadiumDistrict.buildings, ...stadiumDistrict.industrial];
  const clear = ([x, z], margin) => {
    for (const [u, v, width, depth] of blocks) {
      const gap = Math.hypot(Math.max(0, Math.abs(x - u) - width / 2), Math.max(0, Math.abs(z - v) - depth / 2));
      assert.ok(gap >= margin, `Building at ${u},${v} is ${gap} m from the track`);
    }
  };
  for (const line of [1, 2]) {
    const route = makeRoute(line);
    const first = route.stops.find(st => st.code === 53);
    const last = route.stops.find(st => st.code === (line === 1 ? 55 : 54));
    for (let s = first.s; s <= last.s; s++) clear(route.geo.locate(s), 5);
  }
  const path = stadiumDistrict.railway;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1], [u, v] = path[i];
    for (let y = z; y <= v; y++) clear([x + (u - x) * (y - z) / (v - z), y], 20);
  }
});

test('the East Link bend clears I-5 without terrain hiding the lanes in either direction', () => {
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), root = new Group();
    const junctions = intersections(route), crossing = junctions.find(j => j.freeway);
    const [x, , z] = crossing.freeway;
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const start = Math.floor(crossing.s / 96) * 96;
    for (let s = start - 192; s <= start + 192; s += 96) roadSurface(root, route, s, s + 96, junctions);
    for (let s = crossing.s - 48; s <= crossing.s + 48; s++) {
      if (Math.abs(route.geo.track.point(s, MID)[0] - x) < 12.1) assert.ok(route.height(s) > 8);
    }
    for (const lane of [-9.6, -6, -2.4, 2.4, 6, 9.6]) {
      for (const offset of [-88, -66, -32, 0, 45, 71, 93, 122, 160]) {
        ray.ray.origin.set(x + lane, 20, z + offset);
        const [hit] = ray.intersectObject(root);
        assert.ok(hit && Math.abs(hit.point.y - (STREET_Y + .115)) < .001, `Obstructed lane ${lane} at ${offset}`);
      }
    }
    dispose(root);
  }
});

test('the Redmond Technology skylight twists between the white wings clear of the wires and ramp', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), stop = route.stops.find(st => st.ramp);
    const root = new Group(), frame = stationFrame(root, route, stop);
    stationArchitecture(frame, route, stop);
    root.updateMatrixWorld(true);
    const roof = (z, x) => {
      const { foot, direction } = stop.ramp;
      ray.ray.origin.set(...route.geo.track.point(foot + direction*z, MID - direction*x, 7));
      return ray.intersectObject(root)[0];
    };
    for (const z of [-4.5, 15.5, 36.5]) {
      assert.ok(roof(z, 0)?.object.material.transparent, `Missing glazing at ${z}`);
      for (const k of [-1, 1]) {
        assert.equal(roof(z, k * MID), undefined);
        const tip = roof(z, k * 2.53);
        assert.ok(tip && tip.point.y > 4.1 && tip.point.y < 5.3, `Door cover at ${z}`);
      }
    }
    const pitch = z => roof(z, .29).point.y - roof(z, -.29).point.y;
    assert.ok(pitch(-4.5) > .2 && pitch(36.5) < -.2 && Math.abs(pitch(15.5)) < .02);
    dispose(root);
  }
});

test('the Redmond Technology ramp descends to the island midpoint and clears both overhead wires', () => {
  for (const reverse of [false, true]) {
    const r = makeRoute(2, reverse), root = new Group();
    const stop = r.stops.find(st => st.name === 'Redmond Technology');
    setTrack(r);
    technologyBridge(root, r, stop.ramp);
    root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const cast = (s, x, y) => {
      ray.ray.origin.set(...r.geo.track.point(s, x, y));
      return ray.intersectObject(root);
    };
    const middle = stop.s - 24, direction = reverse ? -1 : 1;
    let height = Infinity;
    for (let i = 34; i > 0; i--) {
      const [hit] = cast(middle - (i - .95) * direction, MID, 8.5);
      assert.ok(hit && hit.point.y < height, `Discontinuous ramp ${i} m before the landing`);
      height = hit.point.y;
    }
    assert.ok(Math.abs(height - .523) < .02);
    for (const x of [0, OTHER]) {
      const hits = cast(r.geo.outbound(9124), x, 20);
      assert.ok(hits.length && hits.every(hit => hit.point.y > 6.2));
    }
    dispose(root);
  }
});

test('the campus bridge has an unobstructed cycle exit, connected footpaths and two curb cuts', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), scene = new Group(), side = reverse ? -1 : 1;
    setTrack(route);
    const { root, marker } = technologyBridge(scene, route, route.stops.find(st => st.ramp).ramp);
    scene.updateMatrixWorld(true);
    const height = (x, z, y) => {
      ray.ray.origin.copy(root.localToWorld(new Vector3(x, y, z)));
      const [hit] = ray.intersectObject(scene);
      assert.ok(hit, `Missing path at ${x}, ${z}`);
      return hit.point.y - STREET_Y;
    };
    let previous = height(-76, 3.41, 13);
    for (const [x, z] of [[-78,3.7],[-80,4.42],[-82,5.8],[-84,7.5],[-86,9.69]]) {
      const deck = height(x, z, 13);
      assert.ok(deck < previous && previous - deck < .7, `Blocked cycle ramp at ${x}, ${z}`);
      previous = deck;
    }
    for (const z of [-10, 10]) for (let x = 82; x <= 103; x++)
      assert.ok(Math.abs(height(x, z, 3)) < .2, `Broken approach at ${x}, ${z}`);
    const drives = root.getObjectsByProperty('name', 'Campus access');
    const paved = (s, offset) => {
      ray.ray.origin.set(...route.geo.track.point(s, roadCenter(side) + side*offset, STREET_Y + 1));
      return ray.intersectObjects(drives).length > 0;
    };
    let openings = 0, inDrive = false;
    for (let d = -60; d <= 55; d += .5) {
      const s = route.geo.outbound(marker + d);
      assert.ok(!paved(s, 3.3), 'Campus access extends into the through lane');
      const atCurb = paved(s, 4.95);
      if (atCurb && !inDrive) openings++;
      inDrive = atCurb;
    }
    assert.equal(openings, 2);
    dispose(scene);
  }
});

test('Link descends between the airport lanes, passes under S 160th and rises above the south approach', () => {
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse);
    const stop = route.stops.find(st => st.code === 64);
    const frame = stationFrame(new Group(), route, stop);
    const layout = airportLayout(route, frame);
    airportRoads(frame, layout);
    frame.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const roads = (m, x) => {
      ray.ray.origin.set(...route.geo.track.point(airportAt(route, m), x, 30));
      return ray.intersectObject(frame);
    };
    const west = reverse ? -1 : 1;
    assert.equal(route.height(airportAt(route, 8530)), 0);
    assert.equal(roads(8530, MID).length, 0);
    assert.equal(roads(8530, MID + west * 13.5)[0].object.parent.name, 'Airport Expressway to terminal');
    assert.equal(roads(8530, MID - west * 13.5)[0].object.parent.name, 'Airport Expressway to Seattle');
    const garageRoads = roads(8745, MID + west * 15);
    assert.ok(garageRoads.some(hit => hit.object.parent.name === 'Garage entry'));
    assert.ok(garageRoads.every(hit => !hit.object.parent.name.startsWith('Airport Expressway')));
    const [avenue] = layout.at(8170);
    for (const [x,z,upper,lower] of [[440,-335,'I-5 to SR 599','I-5'],[427,-262,'S 144th St','I-5'],
      [avenue,-202,'51st Ave S','SR 518']]) {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,20,z)));
      const hits = ray.intersectObject(frame);
      const deck = hits.findLast(hit => hit.object.parent.name === upper);
      const road = hits.find(hit => hit.object.parent.name === lower);
      assert.ok(deck && road && deck.point.y-road.point.y>5.4,`${upper} over ${lower}`);
    }
    for (const [marker, name, above] of [[8100, 'S 144th St', false], [8170, '51st Ave S', false],
      [8347, 'SR 518', false], [8437, 'S 160th St', true],
      [8453, 'Return to terminal', true], [8633, 'S 170th St', false], [8921, 'S 188th St', false],
      [8979, 'S 192nd St', false], [9118, 'S 200th St', false]]) {
      const rail = route.height(airportAt(route, marker));
      for (const x of [0, OTHER]) {
        const hits = roads(marker, x);
        assert.ok(hits.some(hit => hit.object.parent.name === name), `Missing ${name} at ${marker}`);
        assert.ok(hits.every(hit => above ? hit.point.y - rail > 6.3 : rail - hit.point.y > 6), name);
      }
    }
    for (let marker = 8080; marker < 9170; marker++) {
      const s = airportAt(route, marker);
      if (s % 24 || route.height(s) < 3.4 || airportPierGap(route, s)) continue;
      for (const x of [MID - 1.8, MID, MID + 1.8]) {
        assert.equal(roads(marker, x).length, 0, `Road under pier at ${marker}`);
      }
    }
    dispose(frame);
  }
});

test('the SEA terminal and International Arrivals leave both curb levels clear across each lane', t => {
  signCanvas(t);
  const halls = new Group(), arrivals = new Group();
  halls.add(arrivals);
  terminal(halls,arrivals);
  halls.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.4);
  for (const reverse of [false,true]) {
    const route = makeRoute(1,reverse), frame = stationFrame(new Group(),route,route.stops.find(s=>s.code===64));
    const {paths} = airportRoads(frame,airportLayout(route,frame));
    for (const {line,root} of paths) {
      if (!['Airport Expressway to terminal','Departures Drive'].includes(root.name)) continue;
      for (let i=1; i<line.length; i++) {
        const a = new Vector3(...line[i-1]), b = new Vector3(...line[i]);
        if (a.x>-40 || a.z< -40) continue;
        const d = b.clone().sub(a).normalize();
        for (const u of [-1,0,1]) for (const f of [.25,.75]) {
          const p = a.clone().lerp(b,f);
          ray.ray.origin.set(p.x-u*d.z,p.y+2.58,p.z+u*d.x);
          assert.equal(ray.intersectObject(halls).length,0,`${root.name} obstruction at ${p.x},${p.z}`);
        }
      }
    }
    dispose(frame);
  }
  dispose(halls);
});

test('airport-facing Orbit keeps a moving aircraft in frame throughout the flight cycle', t => {
  signCanvas(t);
  const field = new Group(), move = airfield(field), point = new Vector3();
  const jets = field.getObjectsByProperty('name','SEA flight');
  for (const aspect of [390/844,1280/768]) {
    const camera = new PerspectiveCamera(49,aspect,.049,765);
    // Local west-facing views from the platform and both approaches.
    for (const z of [-64,-15.8,15.8,64]) for (const zoom of [17,42]) {
      const radius = zoom*1.48*(aspect<1 ? 1.38 : 1);
      camera.position.set(radius*Math.cos(.275),11.38+radius*Math.sin(.275),z);
      camera.lookAt(0,11.38,z);
      camera.updateMatrixWorld();
      for (let seconds=0; seconds<145; seconds+=.25) {
        move(seconds);
        assert.ok(jets.some(jet=>{
          point.copy(jet.position);
          point.y+=2;
          const t = (camera.position.x+144)/(camera.position.x-point.x);
          if (camera.position.y+(point.y-camera.position.y)*t<22) return false; // Behind C Concourse.
          point.project(camera);
          return Math.abs(point.x)<.95 && Math.abs(point.y)<.95 && Math.abs(point.z)<1;
        }),`No flight at ${seconds}s, aspect ${aspect}, z=${z}, zoom=${zoom}`);
      }
    }
  }
  dispose(field);
});

test('both SeaTac pedestrian bridges meet the mezzanine below the tracks, with wires clear at all three stops', () => {
  for (const reverse of [false, true]) {
    const route = makeRoute(1, reverse), root = new Group(), roof = new Group();
    root.add(roof);
    const stops = route.stops.filter(st => st.code >= 63 && st.code <= 65);
    const name = new MeshBasicMaterial();
    for (const stop of stops) airportPlatform(root, roof, route, stop, name);
    root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 6.2);
    for (const stop of stops) for (const x of [0, OTHER]) {
      for (let s = stop.s - 64; s < stop.s + 16; s++) {
        ray.ray.origin.set(...route.geo.track.point(s, x, route.height(s) + 6.3));
        assert.equal(ray.intersectObject(root).length, 0, `${stop.name} track obstruction at ${s}`);
      }
    }
    const airport = stops.find(st => st.code === 64);
    ray.far = 1;
    for (const [x1, z1, x2, z2] of [[-6.6, -2, -42, 12], [6.6, -26, 51, -26]]) {
      // Cast inside each section, not exactly on the last triangle's edge.
      for (let i = 0; i < 40; i++) {
        const t = (i + .5) / 40;
        const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        const s = airport.s - 24 + (reverse ? -z : z);
        ray.ray.origin.set(...route.geo.track.point(s, MID + (reverse ? x : -x), STREET_Y + SEA_WALK + .5));
        const [hit] = ray.intersectObject(root);
        assert.ok(hit && Math.abs(hit.distance - .5) < .01, `Bridge gap at ${x},${z}`);
      }
    }
    dispose(root);
  }
});

test('Bellevue crosses below Main, then above 112th, the freeway, 116th and NE 8th in both directions', () => {
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), root = new Group(), frame = bellevueFrame(root, route);
    bellevueRoads(frame, route);
    const junctions = intersections(route);
    const [start, end] = [platformAt(route, 7000), platformAt(route, 7600)].sort((a, b) => a - b);
    roadSurface(root, route, start, end, junctions);
    root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0));
    for (const [m, name] of [[7059,'Main St'], [7108,'NE 4th St'], [7185,'110th'], [7322,'112th Ave NE'],
      [7360,'I-405 South'], [7375,'HOV ramps'], [7389,'I-405 North'], [7448,'116th Ave NE'], [7560,'NE 8th St']]) {
      const s = platformAt(route, m), h = route.height(s);
      const tunnel = terrainAt(route, s).area === 'tunnel';
      for (const track of [0, OTHER]) {
        ray.ray.origin.set(...route.geo.track.point(s, track, 24));
        const hits = ray.intersectObject(root);
        assert.ok(hits.some(hit => hit.object.parent.name === name), `Missing ${name} at ${m}`);
        assert.ok(hits.every(hit => tunnel ? hit.point.y - h > 6.3 : h - hit.point.y > 6), name);
      }
    }
    const hasBridge = x => {
      ray.ray.origin.copy(frame.localToWorld(new Vector3(x,24,-19)));
      return ray.intersectObject(frame).some(hit => hit.object.parent.name === 'NE 6th HOV bridge');
    };
    assert.ok(hasBridge(90));
    assert.ok(!hasBridge(119), 'The road bridge stops at the median');
    dispose(root);
  }
});

test('Bellevue scenery clears the cars and contact wires, with Eastrail west of the guideway', () => {
  for (const reverse of [false, true]) {
    const route = makeRoute(2, reverse), root = new Group(), frame = bellevueFrame(root, route);
    const { trail } = bellevueStructures(frame, route);
    const name = new MeshBasicMaterial(), trim = new Parts(root);
    setTrack(route);
    for (const marker of [7016, 7224]) {
      const s = Math.round(platformAt(route, marker) / 8) * 8;
      const entering = terrainAt(route, s + 4).area === 'tunnel';
      assert.notEqual(entering, terrainAt(route, s - 4).area === 'tunnel');
      bellevuePortal(trim, { '-1': trim, 1: trim }, s, entering, route);
    }
    trim.finish();
    for (const stop of route.stops.filter(st => st.code >= 57 && st.code <= 59))
      bellevuePlatform(root, route, stop, name);
    root.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0));
    const crossing = platformAt(route, 7560), west = MID + (reverse ? 15 : -15);
    ray.ray.origin.set(...route.geo.track.point(crossing, west, 20));
    const [hit] = ray.intersectObject(trail);
    assert.ok(hit && hit.point.y > 6, 'Separate Eastrail bridge over NE 8th');
    for (let m = 6856; m < 7744; m += 2) {
      const s = platformAt(route, m);
      for (const x of [0, OTHER]) for (const edge of [-1.4, 0, 1.4]) {
        const h = edge ? 4.15 : 6.25;
        ray.ray.origin.set(...route.geo.track.point(s, x + edge, route.height(s) + h));
        ray.far = h - .04;
        assert.equal(ray.intersectObject(root).length, 0, `Obstruction at ${m}, track ${x}, offset ${edge}`);
      }
    }
    dispose(root);
  }
});

test('station names keep their codes while platform destinations change with direction', () => {
  const byName = (r, name) => r.stops.find(s => s.name === name);
  const one = makeRoute(1), two = makeRoute(2, true);
  const shared = byName(two, 'Westlake');
  assert.deepEqual(shared.services, [1, 2]);
  assert.equal(shared.code, 50);
  assert.deepEqual(platformDestinations(shared, false), [
    { name: 'Federal Way Downtown', line: 1, code: 68, airport: true },
    { name: 'Downtown Redmond', line: 2, code: 65, airport: false }
  ]);
  assert.deepEqual(platformDestinations(shared, true).map(d => [d.name, d.line, d.code]),
    [['Lynnwood City Center', 1, 40], ['Lynnwood City Center', 2, 40]]);
  assert.equal(byName(one, 'Othello').code, 60);
  assert.equal(byName(one, 'Tukwila International Boulevard').code, 63);
  assert.equal(byName(two, 'BelRed').code, 61);
  for (const route of [one, two]) {
    for (const terminus of [route.stops[0], route.stops.at(-1)]) {
      for (const north of [true, false]) {
        assert.ok(platformDestinations(terminus, north).every(d => d.name !== terminus.name));
      }
    }
  }
});

test('platforms and rail crossings stay level while the train climbs above the streets', () => {
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse);
    for (const st of route.stops) {
      for (let s = st.s - 72; s <= st.s + 22; s++) {
        assert.ok(Math.abs(route.height(s) - route.height(st.s)) < .001, st.name);
        if (st.level === 'Elevated') assert.ok(route.height(s) - STREET_Y > 8, st.name);
        if (st.underground) assert.ok(route.height(s) < STREET_Y, st.name);
      }
    }
    for (const j of intersections(route)) {
      for (let s = j.s - 6; s <= j.s + 6; s++)
        assert.ok(j.under ? route.height(s) > 6 : Math.abs(route.height(s)) < .001);
    }
    for (const section of route.geo.sections.filter(s => s.kind === 'lake')) {
      for (let s = section.start; s <= section.end; s += 2) assert.ok(Math.abs(route.height(s)) < .001);
    }
  }
});

test('both generic road lanes have continuous pavement at curves, grade changes and chunk seams', () => {
  const route = makeRoute(2), root = new Group(), junctions = intersections(route);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const start of [0, 96, 672, 5376, 5760, 6336, 8256]) {
    const mesh = roadSurface(root, route, start, start + 96, junctions);
    for (const side of [-1, 1]) for (const lane of [-1.92, 1.92]) {
      for (const offset of [.001, 7.99, 8.01, 17.5, 31.8, 48, 62.5, 80.05, 95.999]) {
        const s = start + offset;
        ray.ray.origin.set(...route.geo.track.point(s, roadCenter(side) + lane, 10));
        const [hit] = ray.intersectObject(mesh);
        const y = STREET_Y - (expressway(route,s)?.split ? freewayDrop(route,s) : 0);
        assert.ok(hit && Math.abs(hit.point.y - y) < .001, `Missing pavement at ${s}`);
      }
    }
    dispose(mesh);
  }
});

for (const reverse of [false, true]) {
  test(`all deep stops are covered, with a partial lid at Chinatown (reverse=${reverse})`, () => {
    for (const n of [1, 2]) {
      const r = makeRoute(n, reverse);
      const expected = n === 1 ? [...trunk, 'Beacon Hill'] : [...trunk];
      assert.deepEqual(r.stops.filter(st => st.underground).map(st => st.name).sort(), expected.sort());
      for (const st of r.stops.filter(st => st.underground)) {
        const platform = [-61, -37, -24, 3].map(offset => terrainAt(r, st.s + offset));
        if (st.name === 'International District/Chinatown') {
          assert.ok(platform.every(t => t.cut));
          assert.deepEqual(platform.map(t => t.area === 'tunnel'), [false, true, true, false]);
        } else assert.ok(platform.every(t => t.area === 'tunnel'), st.name);
      }
      const endpoints = ['Roosevelt', 'Pioneer Square'].map(name => r.stops.find(st => st.name === name).s);
      for (let s = Math.min(...endpoints); s <= Math.max(...endpoints); s += 5)
        assert.equal(terrainAt(r, s).area, 'tunnel');
    }
  });

  test(`the 2 Line crosses the lake between tunnels and uses a separate Bellevue tunnel (reverse=${reverse})`, () => {
    const r = makeRoute(2, reverse);
    const at = (a, b, fraction) => {
      const [start, end] = [a, b].map(name => r.stops.find(st => st.name === name).s);
      return terrainAt(r, start + (end - start) * fraction);
    };
    assert.equal(at('Judkins Park', 'Mercer Island', .15).area, 'tunnel');
    assert.equal(at('Judkins Park', 'Mercer Island', .5).area, 'lake');
    assert.equal(at('Judkins Park', 'Mercer Island', .78).area, 'tunnel');
    assert.equal(at('Mercer Island', 'South Bellevue', .6).area, 'lake');
    assert.equal(at('East Main', 'Bellevue Downtown', .5).area, 'tunnel');
    for (const st of r.stops.filter(st => ['Bellevue Downtown', 'Spring District', 'Mercer Island'].includes(st.name))) {
      assert.ok(terrainAt(r, st.s).cut);
      assert.notEqual(terrainAt(r, st.s).area, 'tunnel');
    }
  });
}
