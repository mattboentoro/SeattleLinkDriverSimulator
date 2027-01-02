import { terrainAt } from './routes.js';

export const MPH = 2.236936;
export const APPROACH_LIMIT = 25;
export const ZONE = 7;
export const SIGNAL_HOLD = 3;
export const EARLY_SECONDS = 30;
export const OBSTACLE_BUFFER = 1.8;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const feet = m => `${Math.round(Math.abs(m) * 3.28084)} ft`;
const POWER_SECONDS = 4, BRAKE_SECONDS = 6;
const COAST_SPEED = 15 / MPH, DRAG = 1 / MPH;
const BRAKE_FORCE = 2.8, BRAKE_RATE = BRAKE_FORCE / BRAKE_SECONDS;
export const JOLT_LEVEL = .6;
const JOLT_SPEED = 2, RELEASE_CUE = .4;
export const HEADWAY = 120;
const DWELL = 10, FIRST_ARRIVAL = 15;
const DOOR_RELEASE = .2, DOOR_WARNING = .7, DOOR_TRAVEL = 2.4;
const TERMINAL_SPEED = APPROACH_LIMIT / MPH, SWITCH_COAST_MPH = 14;
const CLOCK_EPSILON = 1e-8;

function doorProgress(seconds) {
  if (seconds < CLOCK_EPSILON) return 0;
  return seconds >= DOOR_TRAVEL - CLOCK_EPSILON ? 1 : seconds / DOOR_TRAVEL;
}

const difficulties = {
  easy:   { extraSeconds: 30, stopChance: .25 },
  medium: { extraSeconds: 10, stopChance: .50 },
  hard:   { extraSeconds: 0,  stopChance: .75 }
};

const goodStop = { points: 5, label: 'Good Stop', color: 0x24ded0 };
const perfectStop = { points: 10, label: 'Perfect Stop', color: 0x54ef62 };

export function stopZone(distance) {
  const offset = Math.abs(distance);
  return offset <= 2 ? perfectStop : offset <= ZONE ? goodStop : null;
}

// The timetable accelerates and brakes at 1 m/s². If one end is rolling,
// extend the ramp to rest, then subtract the extra ramp time.
function timedRun(distance, limit, rolling = 0) {
  const fullDistance = distance + rolling ** 2 / 2;
  const speed = Math.min(limit, Math.sqrt(fullDistance));
  return { speed, seconds: fullDistance / speed + speed - rolling };
}

function stationAllowance({ start, end, slowAt, limit, hazard, stopAt }, extraSeconds) {
  const cruise = limit / MPH;
  const run = slowAt - (hazard ? stopAt : start), approach = end - slowAt;
  // The speed at the 25 mph board must be reachable from the last stop
  // and still allow the train to brake to a stop at the platform.
  const atBoard = Math.min(TERMINAL_SPEED, Math.sqrt(2 * Math.min(run, approach)));
  const powerRamp = POWER_SECONDS / 2;
  let seconds = powerRamp + timedRun(run, cruise, atBoard).seconds +
    timedRun(approach, TERMINAL_SPEED, atBoard).seconds;
  if (hazard) {
    const signalLimit = hazard === 'switch' ? SWITCH_COAST_MPH / MPH : cruise;
    seconds += timedRun(stopAt - start, signalLimit).seconds + SIGNAL_HOLD + powerRamp;
  }
  return Math.ceil((seconds + extraSeconds) / 30) * 30;
}

function opposingTimetable({ stops, legs }) {
  const calls = [];
  let arrival = 0;
  for (let i = stops.length - 1; i >= 0; i--) {
    const { s, side } = stops[i], leg = legs[i - 1];
    const run = leg && timedRun(leg.length, leg.limit / MPH);
    // The two stopping marks are 24 m either side of the platform midpoint.
    calls.push({ s: s - 48, side, arrival, departure: arrival + DWELL, speed: run?.speed ?? TERMINAL_SPEED });
    if (run) arrival += DWELL + run.seconds;
  }
  return calls;
}

function coastSpeed(v, seconds) {
  return v > COAST_SPEED ? Math.max(COAST_SPEED, v - DRAG * seconds) : v;
}

function risksJolt(v, level, goal = 0) {
  const seconds = (JOLT_LEVEL - level) * BRAKE_SECONDS;
  const atMark = v - seconds * (DRAG + .5 * BRAKE_FORCE * (level + JOLT_LEVEL));
  return seconds > 0 && atMark > Math.max(JOLT_SPEED, goal);
}

// Integrate the same linear brake ramp as the pedals. For the early, gentle
// cue, allow time to release and reapply before entering the jolt zone.
function brakeDistance(v, level, goal = 0, gentle = false) {
  let distance = 0;
  while (v > goal) {
    const force = DRAG + level * BRAKE_FORCE;
    const release = gentle && risksJolt(v, level, goal);
    const rampTime = (Math.sqrt(force ** 2 + 2 * BRAKE_RATE * (v - goal)) - force) / BRAKE_RATE;
    const t = release ? Math.max(0, (RELEASE_CUE - level) * BRAKE_SECONDS + .24) :
      Math.min(rampTime, (1 - level) * BRAKE_SECONDS);
    distance += v * t - force * t * t / 2 - BRAKE_RATE * t ** 3 / 6;
    v -= force * t + BRAKE_RATE * t * t / 2;
    if (!release) return distance + Math.max(0, v * v - goal * goal) / (2 * (DRAG + BRAKE_FORCE));
    const coast = coastSpeed(v, .45);
    distance += .45 * (v + coast) / 2;
    v = coast;
    level = 0;
  }
  return distance;
}

// Slots are distributed across the eight doorways, so boarding and alighting
// can be animated from the same manifest that drives the passenger count.
function exchangeFor(riders, index, last) {
  const leave = riders.slice(0, last ? riders.length : 3 + (index * 7) % 6);
  const stay = riders.slice(leave.length);
  const count = last ? 0 : !riders.length ? 16 : 4 + (index * 3) % 6;
  const board = [];
  for (let i = 0; i < 40 && board.length < count; i++) {
    const slot = (i + index * 9) % 40;
    if (!stay.includes(slot)) board.push(slot);
  }
  return { leave, board, stay, duration: 2.6 + .12 * (leave.length + board.length) };
}

function planShower(route, origin) {
  if (Math.random() >= .65) return null;
  const distance = route.stops.at(-1).s - origin, starts = [];
  // Scan the middle half of the remaining trip backwards so each possible
  // start has at least 160 m of open track before the next roof or portal.
  let end = origin + distance * .75;
  for (let at = end; at >= origin + distance * .25; at -= 2) {
    const { area, station, overpass } = terrainAt(route, at);
    if (area === 'tunnel' || station || overpass) end = at - 2;
    else if (end - at >= 160) starts.push({ at, end });
  }
  if (!starts.length) return null;
  const stretch = starts[Math.floor(Math.random() * starts.length)];
  return { ...stretch, startTime: null, duration: 16 + Math.random() * 12 };
}

// Keep at most one stop between stations. Pick the site once per run,
// without moving any physical crossings or changing another drive's signals.
function planLeg(leg, stopChance) {
  if (!leg.crossings && leg.hazard !== 'work') return leg;
  // Spread the blocked portion of the draw evenly across eligible streets.
  const draw = Math.random() / stopChance;
  if (draw >= 1) return { ...leg, hazard: undefined };
  if (leg.hazard === 'work') return leg;
  const obstacle = leg.crossings[Math.floor(draw * leg.crossings.length)];
  const shift = obstacle - leg.obstacle;
  return { ...leg, hazard: 'traffic', obstacle, signal: leg.signal + shift, stopAt: leg.stopAt + shift };
}

export class Drive {
  constructor(route, origin = 0, { training = false, difficulty = 'medium' } = {}) {
    this.route = route;
    this.training = training;
    this.difficulty = training ? 'medium' : difficulty;
    if (!Object.hasOwn(difficulties, this.difficulty)) {
      console.warn('Unknown difficulty, using Medium:', this.difficulty);
      this.difficulty = 'medium';
    }
    const { extraSeconds, stopChance } = difficulties[this.difficulty];
    this.origin = this.next = origin;
    this.opposingStops = opposingTimetable(route);
    this.legs = route.legs.map(leg => planLeg(leg, stopChance));
    this.allowances = training ? [] : this.legs.map(leg => stationAllowance(leg, extraSeconds));
    this.results = route.stops.map((_, i) => i < origin ? 'before' : 'next');
    this.state = 'driving';
    this.s = route.stops[origin].s;
    this.shower = planShower(route, this.s);
    this.v = this.accel = this.time = this.jolt = this.shake = 0;
    this.score = training ? null : 100;
    this.served = this.missed = this.boarded = this.crashes = this.jolts = 0;
    this.powerLevel = this.brakeLevel = 0;
    this.overspeed = this.recovery = 0;
    this.doors = 'closed';
    this.slide = this.transfer = this.phaseTime = 0;
    this.riders = [];
    this.events = [];
    this.prepareStop();
  }

  prepareStop() {
    this.plan = this.training ? null : exchangeFor(this.riders, this.next, this.lastStop);
    this.deadline = !this.training && this.leg ? this.time + this.allowances[this.next - 1] : null;
    this.early = false;
    this.holdTime = 0;
    this.clearTime = null;
    this.red = !!this.leg?.hazard;
    this.approachCalled = false;
    this.departureCalled = false;
  }

  // The platform displays and the trains use the same departure offset
  // and simulation clock, including when starting at an intermediate stop.
  get opposingPhase() {
    const first = this.opposingStops.at(-1 - this.origin).arrival;
    return (this.time + first + HEADWAY - FIRST_ARRIVAL) % HEADWAY;
  }

  platformArrival(index, opposite) {
    if (!opposite && index === this.next) {
      if (this.platform) return 0;
      return Math.max(1, Math.ceil(this.distance / (this.limit / MPH)));
    }
    // In the other direction the interstation times run in reverse order.
    const arrival = this.opposingStops.at(-1 - index).arrival;
    const phase = opposite ? this.opposingPhase - arrival :
      this.time + arrival - this.opposingStops.at(-1 - this.origin).arrival;
    // A fractional timetable offset must not round an exact arrival up by a second.
    const elapsed = (phase % HEADWAY + HEADWAY + CLOCK_EPSILON) % HEADWAY;
    return elapsed < DWELL ? 0 : Math.ceil(HEADWAY - elapsed);
  }

  get opposingTrains() {
    const calls = this.opposingStops, phase = this.opposingPhase;
    const trains = [];
    let i = 0;
    // Include the approach and run-out beyond the terminal platforms.
    for (let t = phase - HEADWAY; t < calls.at(-1).arrival + HEADWAY; t += HEADWAY) {
      while (i < calls.length && calls[i].arrival <= t) i++;
      const from = calls[i - 1], to = calls[i];
      const elapsed = from ? t - from.departure : Infinity;
      if (elapsed < 0) {
        const slide = Math.min(doorProgress(t - from.arrival - DOOR_RELEASE), doorProgress(-elapsed));
        trains.push({ s: from.s, side: from.side, slide });
      } else {
        const remaining = to ? to.arrival - t : Infinity;
        const dt = Math.min(elapsed, remaining), speed = from?.speed ?? TERMINAL_SPEED;
        const distance = dt < speed ? dt * dt / 2 : speed * (dt - speed / 2);
        const s = elapsed < remaining ? from.s - distance : to.s + distance;
        trains.push({ s, side: 0, slide: 0 });
      }
    }
    return trains;
  }

  get rain() {
    const shower = this.shower;
    if (!shower || shower.startTime === null) return 0;
    const elapsed = this.time - shower.startTime;
    return clamp(Math.min(elapsed / 3, (shower.duration - elapsed) / 5, (shower.end - this.s) / 60), 0, 1);
  }

  get stop() { return this.route.stops[this.next]; }
  // Practice starts partway through the displayed route, not at the start of a shorter one.
  get progressOrigin() { return this.training ? 0 : this.origin; }
  get lastStop() { return this.next === this.route.stops.length - 1; }
  get won() { return !this.training && this.state === 'finished' && this.results[this.next] === 'served'; }
  get leg() { return this.next > this.origin ? this.legs[this.next - 1] : null; }
  get distance() { return this.stop.s - this.s; }
  get aligned() { return stopZone(this.distance) !== null; }
  get stopped() { return this.v === 0; }
  get platform() { return this.stopped && this.aligned; }
  get stationSeconds() {
    if (this.training) return null;
    if (this.platform) return this.allowances[this.next] ?? null;
    return this.deadline === null ? 0 : Math.ceil(this.deadline - this.time - CLOCK_EPSILON);
  }
  get limit() { return !this.leg || this.s >= this.leg.slowAt ? APPROACH_LIMIT : this.leg.limit; }
  get nextLimit() {
    const leg = this.leg;
    if (!leg || this.platform) return null;
    const beforeBoard = this.s < leg.slowAt;
    const mph = beforeBoard ? APPROACH_LIMIT : this.legs[this.next]?.limit;
    if (mph === undefined || mph >= this.limit) return null;
    const start = beforeBoard ? Math.max(leg.end - 340, this.junctionCueEnd ?? leg.start) : leg.slowAt;
    const end = beforeBoard ? leg.slowAt : leg.end;
    if (this.s < start || this.s >= end) return null;
    const distance = end - this.s;
    return { mph, distance, remaining: distance / (end - start) };
  }
  get mph() { return this.v * MPH; }
  get speedText() { return this.stopped ? '0' : String(Math.max(1, Math.round(this.mph))); }
  get overspeeding() { return this.mph > this.limit + 1.5; }
  get junction() { return this.leg?.hazard === 'switch'; }
  get junctionCueEnd() { return this.junction ? this.leg.signal + 18 : null; }
  get trainingSwitch() { return this.training && this.junction; }
  get target() { return this.red ? this.leg.stopAt - this.s : this.distance; }
  get waitingAtSignal() {
    // Short approaches at Chinatown, Columbian and Cloverdale must not
    // count a platform dwell as the signal stop.
    if (!this.red || !this.stopped) return false;
    const short = this.leg.stopAt - this.leg.start <= 55 + ZONE;
    return this.target <= (this.junction || short ? 15 : 55);
  }
  get blocked() { return this.doors !== 'closed' || (!this.training && this.platform) || this.recovery > 0; }
  get traction() {
    return this.brakeLevel ? 'Brake' : this.powerLevel ? 'Power' : this.stopped ? 'Hold' : 'Coast';
  }
  get brakingDistance() { return brakeDistance(this.v, this.brakeLevel); }
  get joltRisk() { return this.brakeLevel >= RELEASE_CUE && risksJolt(this.v, this.brakeLevel); }
  get onboard() {
    if (this.training) return 0;
    const { leave, board } = this.plan;
    const split = leave.length && board.length ? .44 : leave.length ? 1 : 0;
    const out = leave.length ? Math.round(leave.length * Math.min(1, this.transfer / split)) : 0;
    const into = board.length ? Math.round(board.length * Math.max(0, (this.transfer - split) / (1 - split))) : 0;
    return this.riders.length - out + into;
  }

  emit(type, text, change = 0) {
    const event = { type, text, change };
    if (type === 'points') event.total = this.score;
    this.events.push(event);
  }

  points(change, reason) {
    if (this.training) return;
    this.score = Math.max(0, this.score + change);
    this.emit('points', reason, change);
    if (!this.score) this.state = 'lost';
  }

  checkDeadline() {
    if (this.deadline === null) return;
    // Capture the unrounded arrival time before the clock previews the next
    // leg. Waiting to open the doors must not change the Early bonus.
    const remaining = this.deadline - this.time;
    if (!this.platform && remaining > CLOCK_EPSILON) return;
    this.deadline = null;
    this.early = remaining >= EARLY_SECONDS - CLOCK_EPSILON;
    if (!this.platform || remaining < -CLOCK_EPSILON) this.points(-10, 'Late');
  }

  toggleDoors() {
    if (this.state !== 'driving') return;
    if (!this.platform) {
      this.emit('warning', this.stopped ? 'Move into the marked stop zone' : 'Stop at the platform first');
    } else if (this.doors === 'closed') {
      this.doors = 'opening';
      this.phaseTime = 0;
      this.emit('open', 'Doors opening');
    } else if (this.doors === 'ready') {
      this.doors = 'closing';
      this.phaseTime = 0;
      this.emit('close', 'Doors closing');
    } else if (this.doors === 'boarding') {
      this.emit('warning', 'Wait for passengers to clear the doors');
    }
  }

  completeStop(served) {
    if (this.training) {
      this.results[this.next] = 'before';
    } else if (served) {
      this.results[this.next] = 'served';
      this.served++;
      this.boarded += this.plan.board.length;
      this.riders = this.plan.stay.concat(this.plan.board);
      this.points(10, 'Station Served');
    } else {
      this.results[this.next] = 'missed';
      this.missed++;
      this.points(-20, 'Missed Station');
    }
    if (this.state === 'lost') return;
    if (this.lastStop) {
      this.state = 'finished';
      this.v = 0;
      return;
    }
    this.next++;
    this.prepareStop();
  }

  moveDoors(dt) {
    this.phaseTime += dt;
    if (this.doors === 'opening') {
      this.slide = doorProgress(this.phaseTime - DOOR_RELEASE);
      if (this.slide === 1) {
        this.doors = this.training ? 'ready' : 'boarding';
        this.phaseTime = 0;
        this.emit('opened', `This is the ${this.route.line} Line to ${this.route.destination}`);
        if (!this.training && this.leg) {
          const { points, label } = stopZone(this.distance);
          this.points(points, label);
          if (this.early) this.points(10, 'Early');
        }
      }
    } else if (this.doors === 'boarding') {
      this.transfer = Math.min(1, this.phaseTime / this.plan.duration);
      // Leave time for the chime and the longest destination call on short exchanges.
      if (this.transfer === 1 && this.phaseTime >= 4.8 - CLOCK_EPSILON) {
        this.doors = 'ready';
        this.emit('ready', 'Boarding complete');
      }
    } else if (this.doors === 'closing') {
      this.slide = 1 - doorProgress(this.phaseTime - DOOR_WARNING);
      if (!this.slide) {
        this.doors = 'closed';
        this.transfer = 0;
        if (!this.training) this.completeStop(true);
      }
    }
  }

  coast() {
    this.powerLevel = this.brakeLevel = 0;
    this.accel = this.v > COAST_SPEED ? -DRAG : 0;
  }

  signal(dt) {
    if (!this.red) return;
    const overrun = this.leg.obstacle - (this.junction ? 0 : OBSTACLE_BUFFER);
    if (this.s >= overrun) {
      this.v = 0;
      this.coast();
      this.jolt = this.shake = 1;
      this.crashes++;
      this.s = this.leg.stopAt;
      this.holdTime = 0;
      this.recovery = this.trainingSwitch ? SIGNAL_HOLD : 3.5;
      if (this.trainingSwitch) this.emit('warning', 'Derailment · reset at junction');
      else this.points(-50, 'Collision');
    }
    if (this.waitingAtSignal) {
      this.holdTime += dt;
      if (this.holdTime >= SIGNAL_HOLD - 1e-9) {
        this.red = false;
        if (this.trainingSwitch) this.recovery = 0;
        this.clearTime = this.time;
        this.emit('clear', this.junction ? `${this.route.line} Line clear` : 'Signal clear');
      }
    } else {
      this.holdTime = 0;
    }
  }

  tick(dt, power, brake) {
    if (this.state !== 'driving') return;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.45);
    this.jolt = Math.max(0, this.jolt - dt * .78);
    this.recovery = Math.max(0, this.recovery - dt);
    if (this.doors !== 'closed') {
      this.coast();
      this.moveDoors(dt);
      return;
    }
    if (brake && !this.stopped) {
      this.powerLevel = 0;
      const before = this.brakeLevel;
      this.brakeLevel = Math.min(1, before + dt / BRAKE_SECONDS);
      this.accel = -DRAG - BRAKE_FORCE * (before + this.brakeLevel) / 2;
      if (before < JOLT_LEVEL && this.brakeLevel >= JOLT_LEVEL && this.v > JOLT_SPEED && this.riders.length) {
        this.jolt = 1;
        this.jolts++;
        this.points(-5, 'Hard Breaking');
        if (this.state === 'lost') return;
      }
    } else if (power && !brake && !this.blocked) {
      // In training the driver can repeat a door cycle or depart without one.
      if (this.training && this.platform) {
        this.completeStop(false);
        if (this.state !== 'driving') return;
      }
      this.brakeLevel = 0;
      this.powerLevel = Math.min(1, this.powerLevel + dt / POWER_SECONDS);
      this.accel = (1.2 - this.v * .011) * this.powerLevel;
    } else {
      this.coast();
    }
    const v0 = this.v, coasting = !this.powerLevel && !this.brakeLevel;
    this.v = coasting ? coastSpeed(v0, dt) : clamp(v0 + this.accel * dt, 0, 59 / MPH);
    if (this.stopped) this.coast();
    if (this.v === 59 / MPH || coasting && this.v === COAST_SPEED) this.accel = 0;
    this.s += .5 * (v0 + this.v) * dt;
    this.signal(dt);
    if (this.state !== 'driving') return;
    this.checkDeadline();
    if (this.state !== 'driving') return;
    if (this.shower && this.s >= this.shower.at) this.shower.startTime ??= this.time;
    this.overspeed = this.overspeeding ? this.overspeed + dt : 0;
    if (this.overspeed >= 1.6) {
      this.points(-5, 'Speeding');
      this.overspeed = -2;
      if (this.state === 'lost') return;
    }
    if (this.leg && !this.departureCalled && this.s > this.leg.start + 9) {
      this.departureCalled = true;
      this.emit('next', this.stop.name);
    }
    if (this.leg && !this.approachCalled && this.distance < 100) {
      this.approachCalled = true;
      this.emit('arrive', this.stop.name);
    }
    if (this.distance < -ZONE || (this.training && this.lastStop && this.platform)) this.completeStop(false);
  }

  guidance() {
    if (this.recovery && !this.trainingSwitch) return ['Collision · resetting train', 'danger'];
    if (this.doors === 'opening') return ['Doors opening', 'safe'];
    if (this.doors === 'boarding') return [`${this.plan.leave.length} off · ${this.plan.board.length} on`, 'safe'];
    if (this.doors === 'ready') return ['All clear · close doors', 'safe'];
    if (this.doors === 'closing') return ['Doors closing', 'safe'];
    if (this.platform) return [this.training ? 'Hold power to depart' : 'In position · open doors', 'safe'];
    if (this.waitingAtSignal) {
      const wait = this.junction ? `Setting ${this.route.line} Line` : 'Hold for signal';
      return [`${wait} · ${Math.ceil(SIGNAL_HOLD - this.holdTime)}s`, 'danger'];
    }
    if (this.stopped) {
      if (this.target < 35) return ['Ease forward', 'caution'];
      return ['Hold power to depart', 'safe'];
    }
    const clearance = this.target - this.brakingDistance;
    const margin = this.target - brakeDistance(this.v, this.brakeLevel, 0, true);
    const optional = this.training && !this.red && !this.lastStop;
    if (optional && this.overspeeding) return [`Slow to ${this.limit} mph`, 'caution'];
    if (optional && clearance < -ZONE) return ['Passing platform', 'normal'];
    if (clearance < -ZONE && this.v > 2) return ['Hold brake · late approach', 'danger'];
    if (this.joltRisk && margin > -ZONE + 1)
      return ['Release brake · jolt risk', 'caution'];
    if (this.brakeLevel && margin < (this.red && !this.junction ? 22 : ZONE)) return ['Hold brake', 'safe'];
    if (this.aligned || margin <= Math.max(1.7, this.v * .43)) {
      if (optional) return ['Brake to stop or continue', 'normal'];
      return [this.red ? 'Brake for red signal' : 'Brake now', 'caution'];
    }
    if (this.overspeeding) return [`Slow to ${this.limit} mph`, 'danger'];
    if (this.limit > APPROACH_LIMIT && this.mph > APPROACH_LIMIT) {
      const untilLimit = this.leg.slowAt - this.s;
      const brakeToLimit = brakeDistance(this.v, this.brakeLevel, (APPROACH_LIMIT - .5) / MPH, true);
      if (untilLimit < brakeToLimit + this.v * (this.traction === 'Brake' ? 2.3 : .85))
        return [`Brake to ${APPROACH_LIMIT} mph`, 'caution'];
      if (untilLimit < brakeToLimit + this.v * 2.4) return [`Coast · ${APPROACH_LIMIT} mph ahead`, 'caution'];
    }
    if (this.brakeLevel && margin > 10 && this.target < 120) return ['Ease off brake', 'normal'];
    if (margin < this.v * 2.1) return ['Coast · prepare to brake', 'caution'];
    if (!this.red && this.target < 180 && this.mph > 22) return ['Coast toward platform', 'normal'];
    if (this.red && this.junction) {
      const coast = this.mph >= SWITCH_COAST_MPH || (!this.powerLevel && this.mph >= 10);
      return [coast ? 'Coast to red signal' : 'Switch ahead · stop on red', 'caution'];
    }
    if (this.red) return [this.leg.hazard === 'traffic' ? 'Crossing blocked ahead' : 'Work truck ahead', 'caution'];
    if (this.target < 38) return ['Approach slowly', 'normal'];
    if (this.mph >= this.limit - 1) return ['Release power · coast', 'normal'];
    return ['Proceed', 'normal'];
  }
}
