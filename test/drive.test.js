import test from 'node:test';
import assert from 'node:assert/strict';
import { Drive, MPH, SIGNAL_HOLD, ZONE } from '../src/drive.js';
import { makeRoute, terrainAt } from '../src/routes.js';

function run(d, seconds, power = false, brake = false) {
  for (let i = 0; i < seconds * 60; i++) d.tick(1 / 60, power, brake);
}

function serve(d) {
  assert.ok(d.platform, `off platform at ${d.stop.name}, error ${d.distance} m`);
  d.toggleDoors();
  run(d, 10);
  assert.equal(d.doors, 'ready');
  d.toggleDoors();
  run(d, 3.1);
  assert.equal(d.doors, 'closed');
}

test('a run can stay dry or get one shower on open track in the middle of the trip', t => {
  const route = makeRoute(2);
  let roll;
  t.mock.method(Math, 'random', () => roll);
  function trip(choice) {
    roll = choice;
    const d = new Drive(route, 0, { training: true });
    d.tick(300);
    assert.equal(d.rain, 0, 'Waiting at the origin must not start the shower');
    let first;
    for (let i = 0; i < 6000 && d.state === 'driving'; i++) {
      const before = d.rain;
      d.tick(.1, true);
      if (!d.rain) continue;
      if (!before) {
        assert.equal(first, undefined, 'Second shower in the same run');
        first = d.s;
      }
      const progress = d.s / route.stops.at(-1).s;
      assert.ok(progress >= .25 && progress <= .75);
      const { area, station, overpass } = terrainAt(route, d.s);
      assert.ok(area !== 'tunnel' && !station && !overpass);
    }
    assert.equal(d.state, 'finished');
    return first;
  }
  assert.equal(trip(.95), undefined);
  const a = trip(.1), b = trip(.5);
  assert.ok(a > 0 && b > 0 && a !== b);
});

test('a shower on a short run fades away on simulation time even if the train stops', t => {
  t.mock.method(Math, 'random', () => .3);
  const route = makeRoute(1, true), d = new Drive(route, route.stops.length - 2);
  serve(d);
  d.v = 6;
  for (let i = 0; i < 60 && !d.rain; i++) d.tick(1);
  assert.ok(d.rain > 0 && d.rain < 1);
  assert.ok(d.s >= d.leg.start + d.leg.length / 4);
  d.v = 0;
  d.tick(3);
  assert.equal(d.rain, 1);
  d.tick(12);
  assert.ok(d.rain > 0 && d.rain < 1);
  d.tick(10);
  assert.equal(d.rain, 0);
});

test('opposing Link trains serve every platform two minutes apart in either direction', () => {
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse), d = new Drive(route, 0, { training: reverse });
    const arrivals = route.stops.map(() => []);
    const openDoors = () => new Map(d.opposingTrains.filter(t => t.slide === 1).map(t => [t.s, t.side]));
    let previous = openDoors();
    for (let second = 1; second <= 240; second++) {
      run(d, 1);
      const open = openDoors();
      for (const [i, stop] of route.stops.entries()) {
        const mark = stop.s - 48;
        if (!open.has(mark) || previous.has(mark)) continue;
        assert.equal(open.get(mark), stop.side, stop.name);
        arrivals[i].push(second);
      }
      previous = open;
    }
    for (const [i, times] of arrivals.entries()) {
      assert.equal(times.length, 2, route.stops[i].name);
      assert.equal(times[1] - times[0], 120, route.stops[i].name);
    }
  }
});

test('an opposing train approaches a mid-route start, dwells and leaves independently of the driver', () => {
  const route = makeRoute(2, true), index = route.stops.findIndex(s => s.name === 'South Bellevue');
  const waiting = new Drive(route, index), moving = new Drive(route, index, { training: true });
  const near = () => waiting.opposingTrains.find(t => Math.abs(t.s - waiting.s) < 150);
  assert.ok(near().s > waiting.s);
  assert.equal(waiting.platformArrival(index, false), 0);
  assert.equal(waiting.platformArrival(index, true), 15);
  run(waiting, 18);
  assert.deepEqual(near(), { s: waiting.s - 48, side: waiting.stop.side, slide: 1 });
  assert.equal(waiting.platformArrival(index, true), 0);
  run(waiting, 12);
  assert.ok(near().s < waiting.s - 48);
  assert.equal(near().slide, 0);
  assert.equal(waiting.platformArrival(index, true), 105);
  run(moving, 30, true);
  assert.ok(moving.s > waiting.s + 100);
  assert.deepEqual(moving.opposingTrains, waiting.opposingTrains);
});

test('interlocks hold the train and the service reward is paid once, after sealing', () => {
  const d = new Drive(makeRoute(1));
  d.toggleDoors();
  run(d, 3, true);
  d.toggleDoors();
  assert.equal(d.doors, 'boarding');
  run(d, 9, true);
  assert.equal(d.s, 0);
  assert.equal(d.score, 100);
  d.toggleDoors();
  run(d, 3.1);
  assert.equal(d.score, 110);
  assert.equal(d.onboard, 16);
  d.toggleDoors();
  assert.equal(d.doors, 'closed');
  run(d, 6, true);
  d.toggleDoors();
  assert.equal(d.doors, 'closed');
  assert.equal(d.score, 110);
});

test('doors release before sliding, announce the service once fully open and warn before closing', () => {
  for (const line of [1, 2]) for (const reverse of [false, true]) {
    const route = makeRoute(line, reverse);
    const d = new Drive(route, route.stops.findIndex(stop => stop.name === 'Pioneer Square'), { training: true });
    const calls = () => d.events.filter(e => e.type === 'opened').map(e => e.text);
    for (let cycle = 0; cycle < 2; cycle++) {
      d.toggleDoors();
      run(d, .2);
      assert.equal(d.slide, 0);
      run(d, 2.3);
      assert.ok(d.slide > 0 && d.slide < 1);
      assert.equal(calls().length, cycle);
      run(d, .1);
      assert.equal(d.slide, 1);
      assert.equal(calls().at(-1), `This is the ${line} Line to ${route.destination}`);
      d.toggleDoors();
      run(d, .7);
      assert.equal(d.slide, 1);
      run(d, 2.3);
      assert.ok(d.blocked && d.slide > 0 && d.slide < 1);
      run(d, .1);
      assert.equal(d.slide, 0);
      assert.equal(calls().length, cycle + 1);
    }
  }
});

test('difficulty adjusts the station preview and deadline before rounding to half minutes', () => {
  const route = makeRoute(2);
  const lake = route.stops.findIndex(stop => stop.name === 'Judkins Park');
  for (const [difficulty, first, crossing] of [['easy', 90, 90], ['medium', 60, 90], ['hard', 60, 60]]) {
    for (const [origin, seconds] of [[0, first], [lake, crossing]]) {
      const d = new Drive(route, origin, { difficulty });
      assert.equal(d.stationSeconds, seconds);
      d.completeStop(true);
      d.tick(1);
      assert.equal(d.stationSeconds, seconds - 1);
    }
  }
});

test('the station clock starts on sealing and previews the next leg as soon as the train stops in the zone', t => {
  t.mock.method(Math, 'random', () => .1);
  const d = new Drive(makeRoute(1));
  assert.equal(d.stationSeconds, 60);
  run(d, 75);
  d.toggleDoors();
  run(d, 75);
  assert.equal(d.stationSeconds, 60);
  d.toggleDoors();
  d.tick(3.1);
  assert.equal(d.doors, 'closed');
  assert.equal(d.stationSeconds, 60);
  run(d, 59);
  assert.equal(d.stationSeconds, 1);
  d.s = d.stop.s - ZONE;
  d.v = .1;
  run(d, 1, false, true);
  assert.ok(d.platform);
  assert.equal(d.stationSeconds, 90);
  run(d, 100);
  assert.equal(d.stationSeconds, 90);
  assert.equal(d.score, 110);
  serve(d);
  assert.equal(d.stationSeconds, 90);
  d.s = d.leg.stopAt;
  run(d, SIGNAL_HOLD);
  assert.ok(!d.red);
  assert.equal(d.stationSeconds, 90 - SIGNAL_HOLD);
});

test('a rolling train is late once, even in the zone, and can still earn stop and service rewards', () => {
  const d = new Drive(makeRoute(2));
  serve(d);
  run(d, 59);
  assert.equal(d.stationSeconds, 1);
  d.s = d.stop.s - ZONE;
  d.v = 1;
  run(d, 1);
  assert.equal(d.stationSeconds, 0);
  assert.equal(d.score, 100);
  run(d, 1);
  run(d, 2, false, true);
  assert.deepEqual(d.events.filter(e => e.text === 'Late'), [{ type: 'points', text: 'Late', change: -10, total: 100 }]);
  assert.equal(d.score, 100);
  serve(d);
  assert.equal(d.score, 115);
  assert.equal(d.events.filter(e => e.text === 'Good Stop').length, 1);
  assert.ok(d.stationSeconds > 0);
});

test('a late miss stacks both penalties, starts a fresh clock and can lose the run on the next deadline', t => {
  t.mock.method(Math, 'random', () => .9);
  const d = new Drive(makeRoute(1));
  serve(d);
  run(d, 120);
  assert.equal(d.score, 100);
  d.s = d.stop.s + ZONE;
  d.v = 1;
  d.tick(1 / 60);
  assert.equal(d.score, 80);
  assert.equal(d.stationSeconds, 60);
  d.score = 10;
  run(d, 60);
  assert.equal(d.score, 0);
  assert.equal(d.state, 'lost');
  assert.equal(d.events.filter(e => e.text === 'Late').length, 2);
});

test('the first full opening pays for precision on either side of the target, including the zone edges', () => {
  const route = makeRoute(1);
  for (const side of [-1, 1]) for (const [offset, points, label] of [
    [2, 10, 'Perfect Stop'], [2.01, 5, 'Good Stop'], [ZONE, 5, 'Good Stop']
  ]) {
    const d = new Drive(route);
    serve(d);
    assert.equal(d.score, 110, 'No stop bonus at the origin');
    d.s = d.stop.s + side * offset;
    d.tick(31);
    d.toggleDoors();
    d.tick(2.55);
    assert.equal(d.score, 110);
    d.tick(.05);
    assert.equal(d.doors, 'boarding');
    assert.equal(d.score, 110 + points);
    assert.deepEqual(d.events.at(-1), { type: 'points', text: label, change: points, total: 110 + points });
    run(d, 10);
    assert.equal(d.score, 110 + points);
  }
});

test('Early uses the full stop time but pays after the stop bonus when doors fully open', () => {
  const route = makeRoute(2);
  const origin = route.stops.findIndex(s => s.name === 'Judkins Park');
  for (const [travel, bonus] of [[59, 10], [60, 10], [60.25, 0]]) {
    const d = new Drive(route, origin);
    assert.equal(d.stationSeconds, 90);
    d.completeStop(true);
    run(d, travel - .25);
    d.s = d.stop.s - ZONE;
    d.v = .1;
    d.tick(.25, false, true);
    assert.ok(d.platform);
    run(d, 100);
    assert.equal(d.score, 110);
    d.toggleDoors();
    d.tick(2.55);
    assert.equal(d.score, 110);
    d.tick(.05);
    assert.equal(d.score, 115 + bonus);
    const rewards = d.events.filter(e => e.type === 'points');
    assert.deepEqual(rewards.map(e => e.text), bonus ? ['Station Served', 'Good Stop', 'Early'] : ['Station Served', 'Good Stop']);
    assert.deepEqual(rewards.map(e => e.total), bonus ? [110, 115, 125] : [110, 115]);
    run(d, 10);
    d.toggleDoors();
    run(d, 3.1);
    assert.equal(d.score, 125 + bonus);
  }
});

test('power builds while held, coasts on release and restarts gently', () => {
  const d = new Drive(makeRoute(2));
  serve(d);
  run(d, 1, true);
  const light = d.accel;
  run(d, 2, true);
  assert.ok(d.accel > 2 * light);
  const moving = d.v;
  run(d, .5);
  assert.equal(d.traction, 'Coast');
  assert.equal(d.v, moving);
  run(d, .5, true);
  assert.ok(d.accel > 0 && d.accel < light);
});

test('coasting eases down to 15 mph without accelerating a slow or stopped train', () => {
  const d = new Drive(makeRoute(1));
  serve(d);
  run(d, 1);
  assert.ok(d.stopped);
  d.v = 25.25 / MPH;
  run(d, 5);
  assert.ok(Math.abs(d.mph - 20.25) < .01);
  run(d, 9);
  assert.equal(d.mph, 15);
  assert.equal(d.accel, 0);
  run(d, 2, false, true);
  assert.ok(d.mph < 12 && d.mph > 0);
  const slow = d.v;
  run(d, 2);
  assert.equal(d.v, slow);
  run(d, 6, false, true);
  assert.ok(d.stopped);
  assert.equal(d.jolts, 0);
});

test('NEXT counts down to lower limits but never previews a higher departure limit', t => {
  t.mock.method(Math, 'random', () => .9);
  for (const [name, reverse] of [['Lynnwood City Center', false], ['Spring District', false], ['Overlake Village', true]]) {
    const route = makeRoute(2, reverse);
    const d = new Drive(route, route.stops.findIndex(stop => stop.name === name));
    assert.equal(d.nextLimit, null);
    serve(d);
    d.s = d.stop.s - 341;
    assert.equal(d.nextLimit, null);
    d.s = d.stop.s - 340;
    assert.equal(d.nextLimit.remaining, 1);
    d.s = (d.s + d.leg.slowAt) / 2;
    const halfway = d.nextLimit;
    assert.equal(halfway.remaining, .5);
    assert.ok(halfway.mph < d.limit);
    run(d, 2);
    assert.deepEqual(d.nextLimit, halfway);
    d.s = (d.s + d.leg.slowAt) / 2;
    assert.equal(d.nextLimit.remaining, .25);
    d.s = d.leg.slowAt - .5;
    assert.equal(d.nextLimit.distance, .5);
    assert.ok(d.nextLimit.remaining > 0 && d.nextLimit.remaining < .01);
    d.s = d.leg.slowAt;
    assert.equal(d.limit, halfway.mph);
    const departure = d.legs[d.next].limit;
    assert.ok(departure > d.limit);
    assert.equal(d.nextLimit, null);
    d.s = (d.leg.slowAt + d.stop.s) / 2;
    assert.equal(d.nextLimit, null);
    d.s = d.stop.s;
    assert.equal(d.nextLimit, null);
    serve(d);
    assert.equal(d.limit, departure);
  }
});

test('NEXT stays hidden after the final approach board', () => {
  const route = makeRoute(1, true);
  const d = new Drive(route, route.stops.length - 2, { training: true });
  d.completeStop(false);
  d.s = d.leg.slowAt;
  assert.equal(d.nextLimit, null);
});

test('short approaches start with a full ring at departure or when the switch cue ends', () => {
  const route = makeRoute(2);
  for (const name of ['Westlake', 'International District/Chinatown']) {
    const d = new Drive(route, route.stops.findIndex(stop => stop.name === name), { training: true });
    d.completeStop(false);
    if (d.junction) {
      d.s = d.leg.stopAt;
      run(d, SIGNAL_HOLD);
      assert.equal(d.nextLimit, null);
      d.s = d.junctionCueEnd;
    }
    assert.equal(d.nextLimit.remaining, 1);
  }
});

test('sustained braking builds force, warns, then jolts passengers once per application', () => {
  const d = new Drive(makeRoute(2));
  serve(d);
  run(d, 12, true);
  const distance = d.brakingDistance;
  const start = d.s;
  run(d, 1, true, true);
  const mild = d.accel;
  assert.ok(mild < 0);
  assert.equal(d.powerLevel, 0);
  run(d, 2, false, true);
  assert.ok(d.accel < mild);
  assert.ok(d.joltRisk);
  assert.equal(d.score, 110);
  run(d, 1, false, true);
  assert.ok(d.jolt > 0);
  assert.equal(d.score, 105);
  run(d, 8, false, true);
  assert.equal(d.stopped, true);
  assert.equal(d.score, 105);
  assert.equal(d.jolts, 1);
  assert.ok(Math.abs(d.s - start - distance) < .1);
});

test('releasing a brake resets its force and lets passengers avoid a jolt', () => {
  const d = new Drive(makeRoute(1));
  serve(d);
  run(d, 13, true);
  run(d, 3, false, true);
  const strong = d.accel;
  run(d, .2);
  assert.equal(d.traction, 'Coast');
  run(d, 1.5, false, true);
  assert.ok(d.accel < 0 && d.accel > strong);
  assert.equal(d.score, 110);
  assert.equal(d.jolt, 0);
  run(d, 1);
  assert.ok(d.v > 0);
});

test('difficulty changes work and crossing chances but never removes the Chinatown stop', t => {
  let roll;
  t.mock.method(Math, 'random', () => roll);
  const route = makeRoute(2);
  for (const [difficulty, chance] of [['easy', .25], ['medium', .5], ['hard', .75]]) {
    for (const hazard of ['work', 'traffic']) {
      const index = route.legs.findIndex(leg => leg.hazard === hazard);
      roll = chance - .001;
      const blocked = new Drive(route, index, { difficulty });
      roll = chance;
      const clear = new Drive(route, index, { difficulty });
      assert.equal(blocked.stationSeconds, difficulty === 'easy' ? 120 : 90);
      assert.equal(clear.stationSeconds, difficulty === 'easy' ? 90 : 60);
      assert.deepEqual(clear.legs.filter(leg => leg.hazard), [route.junction]);
      for (const d of [blocked, clear]) serve(d);
      assert.equal(blocked.leg.hazard, hazard);
      if (hazard === 'traffic') assert.equal(blocked.leg.obstacle, route.legs[index].crossings.at(-1));
      assert.ok(blocked.red);
      assert.ok(!clear.leg.hazard && !clear.red);
      assert.equal(clear.target, clear.distance);
      clear.s = blocked.leg.obstacle - 1;
      clear.v = 5;
      run(clear, 1);
      assert.ok(clear.s > blocked.leg.obstacle && !clear.crashes);
      assert.equal(route.legs[index].hazard, hazard);
    }
  }
});

test('Practice ignores Main Game difficulty and keeps the original untimed stop plan', t => {
  const route = makeRoute(1);
  let roll;
  t.mock.method(Math, 'random', () => roll);
  for (const [difficulty, value] of [['easy', .375], ['hard', .625]]) {
    roll = value;
    const practice = new Drive(route, 0, { training: true, difficulty });
    assert.equal(practice.stationSeconds, null);
    assert.deepEqual(practice.legs, new Drive(route).legs);
  }
});

test('northbound crossings near departures require a separate stop after serving the platform', t => {
  t.mock.method(Math, 'random', () => .375);
  const route = makeRoute(1, true);
  for (const name of ['Columbia City', 'Rainier Beach']) {
    const d = new Drive(route, route.stops.findIndex(stop => stop.name === name));
    d.s += ZONE;
    serve(d);
    run(d, SIGNAL_HOLD + 1);
    assert.ok(d.red && !d.waitingAtSignal && d.holdTime === 0, name);
    d.s = d.leg.stopAt;
    run(d, SIGNAL_HOLD - .25);
    assert.ok(d.red && d.waitingAtSignal);
    run(d, .25);
    assert.ok(!d.red && d.target === d.distance && !d.crashes);
  }
});

test('work and switch overruns cost 50 points once and end the run only at zero', t => {
  t.mock.method(Math, 'random', () => .1);
  const route = makeRoute(1);
  for (const origin of [1, route.legs.indexOf(route.junction)]) for (const score of [100, 40]) {
    const d = new Drive(route, origin);
    serve(d);
    d.score = score;
    d.s = d.leg.obstacle - 3;
    d.v = 10;
    run(d, 5);
    assert.equal(d.crashes, 1);
    assert.equal(d.score, Math.max(0, score - 50));
    assert.equal(d.state, score > 50 ? 'driving' : 'lost');
    if (score > 50) assert.equal(d.red, false);
    else {
      const s = d.s;
      run(d, 8, true);
      d.toggleDoors();
      assert.equal(d.s, s);
      assert.equal(d.score, 0);
    }
  }
});

test('both directions must stop at the Chinatown switch for three continuous seconds even on a clear run', t => {
  t.mock.method(Math, 'random', () => .9);
  for (const line of [1, 2]) for (const reverse of [false,true]) {
    const route = makeRoute(line,reverse), index = route.stops.findIndex(st => st.code === (reverse ? 54 : 53));
    const d = new Drive(route, index);
    serve(d);
    const { stopAt, signal } = d.leg;
    assert.equal(d.stop.name, reverse ? 'International District/Chinatown' : line === 1 ? 'Stadium' : 'Judkins Park');
    assert.ok(d.junction && signal < d.leg.switchAt && d.leg.switchAt < d.stop.s - 72);
    assert.ok(stopAt > d.s + ZONE && stopAt < signal && signal < d.stop.s);
    run(d, 5);
    assert.ok(d.red, 'Waiting at Chinatown must not count toward the switch stop');
    d.s = stopAt - 2;
    d.toggleDoors();
    assert.equal(d.doors, 'closed');
    run(d, 2);
    run(d, .5, true);
    assert.equal(d.holdTime, 0);
    run(d, 1, false, true);
    assert.ok(d.stopped);
    run(d, 2);
    assert.ok(d.red);
    run(d, 1);
    assert.equal(d.red, false);
    assert.equal(d.target, d.distance);
    run(d, 7, true);
    assert.ok(d.s > signal);
    assert.equal(d.next, index + 1);
    assert.deepEqual([d.served, d.missed, d.score, d.onboard, d.crashes], [1, 0, 110, 16, 0]);
    assert.deepEqual(d.events.filter(e => e.type === 'clear').map(e => e.text), [`${line} Line clear`]);
    assert.equal(route.legs.filter(l=>l.hazard==='switch').length,1);
  }
});

test('running the switch on red resets at the marker on both lines and only penalizes passenger service', () => {
  for (const line of [1, 2]) for (const reverse of [false,true]) for (const training of [false, true]) {
    const r = makeRoute(line,reverse);
    const d = new Drive(r, r.legs.indexOf(r.junction), { training });
    if (training) run(d, .1, true);
    else serve(d);
    d.s = d.leg.signal - .05;
    d.v = 12;
    d.tick(1 / 60, false, false);
    assert.equal(d.state, 'driving');
    assert.equal(d.s, r.junction.stopAt);
    assert.ok(d.stopped && d.red && d.blocked);
    assert.equal(d.score, training ? null : 60);
    if (!training) assert.match(d.guidance()[0], /Collision/);
    run(d, SIGNAL_HOLD - .25, true);
    assert.ok(d.red && d.stopped);
    run(d, .25);
    assert.equal(d.red, false);
    assert.equal(d.blocked, !training);
    run(d, 6, true);
    assert.ok(d.s > r.junction.signal);
    assert.equal(d.crashes, 1);
    assert.equal(d.score, training ? null : 60);
    assert.equal(d.onboard, training ? 0 : 16);
  }
});

test('a missed terminal is not a win even if the player still has points', () => {
  const route = makeRoute(1);
  const d = new Drive(route, route.stops.length - 2);
  serve(d);
  d.s = d.stop.s + ZONE;
  d.v = 2;
  run(d, .25);
  assert.equal(d.state, 'finished');
  assert.equal(d.missed, 1);
  assert.ok(d.score > 0 && !d.won);
});

test('a short service wins only after unloading and closing the final doors', () => {
  const route = makeRoute(2);
  const d = new Drive(route, route.stops.length - 2);
  serve(d);
  const passengers = d.onboard;
  d.s = d.stop.s;
  assert.equal(d.stationSeconds, null);
  run(d, 90);
  assert.equal(d.score, 110);
  d.toggleDoors();
  run(d, 10);
  assert.equal(d.score, 130);
  assert.deepEqual(d.events.filter(e => e.type === 'points').map(e => [e.text, e.total]),
    [['Station Served', 110], ['Perfect Stop', 120], ['Early', 130]]);
  assert.equal(d.onboard, 0);
  d.toggleDoors();
  run(d, 3);
  assert.equal(d.won, false);
  run(d, .1);
  assert.equal(d.won, true);
  assert.deepEqual([d.score, d.served, d.missed, d.boarded], [140, 2, 0, passengers]);
  const duration = d.time;
  run(d, 5, true);
  assert.equal(d.time, duration);
});

test('speeding costs 5 points per interval and skipping a stop is charged once', () => {
  const d = new Drive(makeRoute(2));
  serve(d);
  d.v = 22;
  run(d, 2);
  assert.equal(d.score, 105);
  run(d, 4);
  assert.deepEqual(d.events.filter(e => e.text === 'Speeding').map(e => [e.change, e.total]),
    [[-5, 105], [-5, 100]]);
  d.s = d.stop.s + ZONE;
  d.v = 3;
  run(d, .5);
  assert.equal(d.missed, 1);
  assert.equal(d.next, 2);
  assert.equal(d.score, 80);
  assert.equal(d.events.find(e => e.type === 'points' && e.change === -20)?.text, 'Missed Station');
});

test('training can pass every station and recover from collisions without a score or passengers', t => {
  t.mock.method(Math, 'random', () => .1);
  const d = new Drive(makeRoute(1), 0, { training: true });
  assert.equal(d.stationSeconds, null);
  run(d, 1, true);
  assert.ok(d.s > 0);
  assert.equal(d.next, 1);
  assert.equal(d.stationSeconds, null);
  run(d, 600, true);
  assert.equal(d.state, 'finished');
  assert.equal(d.stop.name, d.route.destination);
  assert.equal(d.won, false);
  assert.ok(d.crashes > 1);
  assert.equal(d.score, null);
  assert.equal(d.events.some(e => e.type === 'points'), false);
  assert.equal(d.missed, 0);
  assert.equal(d.boarded, 0);
  assert.equal(d.onboard, 0);
});

test('training doors are optional, interlocked and immediately ready without boarding', () => {
  const route = makeRoute(2, true);
  const origin = route.stops.length - 2;
  const d = new Drive(route, origin, { training: true });
  for (let i = 0; i < 2; i++) {
    d.toggleDoors();
    run(d, 2.6, true);
    assert.equal(d.doors, 'ready');
    assert.equal(d.blocked, true);
    assert.equal(d.onboard, 0);
    assert.equal(d.s, route.stops[origin].s);
    d.toggleDoors();
    run(d, 3.1);
    assert.equal(d.doors, 'closed');
    assert.equal(d.blocked, false);
    assert.equal(d.next, origin);
  }
  run(d, 1, true);
  assert.equal(d.next, origin + 1);
  d.s = d.stop.s;
  run(d, 1, false, true);
  assert.equal(d.state, 'finished');
  assert.equal(d.served, 0);
  assert.equal(d.score, null);
});

for (const line of [1, 2]) for (const reversed of [false, true]) {
  test(`a clean, full ${line} Line run (${reversed ? 'northbound' : 'outbound'}) can earn every reward`, () => {
    const d = new Drive(makeRoute(line, reversed));
    const n = line === 1 ? 27 : 26;
    let stopBonuses = 0;
    for (let i = 0; i < n; i++) {
      assert.equal(d.next, i);
      if (i > 0) stopBonuses += Math.abs(d.distance) <= 2 ? 10 : 5;
      serve(d);
      const early = d.events.filter(e => e.text === 'Early').length;
      assert.equal(d.score, 100 + (i + 1 + early) * 10 + stopBonuses);
      if (i === n - 1) break;
      // React to the same cues as a player, four times a second.
      for (let j = 0; j < 120 * 4 && !d.platform; j++) {
        const [cue] = d.guidance();
        const power = cue === 'Approach slowly' ? d.mph < 4 :
          /^(Hold power|Proceed|Ease forward|Crossing blocked|Work truck|Switch ahead)/.test(cue) && d.mph < d.limit - 1;
        run(d, .25, power, /^(Brake|Hold brake|Slow to)/.test(cue));
      }
    }
    assert.equal(d.state, 'finished');
    assert.equal(d.won, true);
    assert.equal(d.served, n);
    assert.equal(d.boarded > 30, true);
    assert.equal(d.onboard, 0);
  });
}
