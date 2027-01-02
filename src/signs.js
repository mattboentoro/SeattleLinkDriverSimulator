import * as T from 'three';
import { PI, TAU, group, panel, place, point, print, random, texture, yaw } from './gfx.js';
import { HEADWAY } from './drive.js';
import { paintedSteel } from './surfaces.js';
import { displayCase, displayGlass } from './transit-display.js';
import { lines, platformDestinations } from './routes.js';
import { GUIDEWAY, MID } from './roads.js';

const ink = '#101f30', white = '#fafdff';
const colors = { 1: '#2fa84c', 2: '#0098d5' };
const sans = '"Segoe UI",Inter,Arial,sans-serif';
export const PLATFORM_TYPEFACE = 'Noto Sans Condensed';
const platformFont = (size, weight = 500) => `${weight} ${size}px "${PLATFORM_TYPEFACE}"`;

function board(paint, width = 1152, height = 240) {
  const map = texture(width, height, (c, w, h) => {
    c.fillStyle = ink;
    c.fillRect(0, 0, w, h);
    c.fillStyle = white;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    paint(c, w, h);
  });
  return new T.MeshBasicMaterial({ map });
}

export function lineBadge(c, line, x, y, r, baseline = 0) {
  c.fillStyle = colors[line];
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
  c.fillStyle = white;
  c.textAlign = 'center';
  c.fillText(line, x, y + baseline);
}

export function codeWidth(services, h) {
  return h * (1.18 + .94 * services.length);
}

export function codePill(c, services, number, x, y, h, light = false) {
  const width = codeWidth(services, h);
  c.save();
  c.beginPath();
  c.roundRect(x, y - h / 2, width, h, h / 2);
  c.fillStyle = light ? '#d3e4f6' : ink;
  c.fill();
  c.strokeStyle = light ? ink : white;
  c.lineWidth = .042 * h;
  c.stroke();
  c.textAlign = 'center';
  const size = h * .688, offset = light ? 0 : h * .04;
  c.font = light ? `bold ${size}px ${sans}` : platformFont(size, 700);
  for (const [i, line] of services.entries()) {
    lineBadge(c, line, x + (.51 + .94 * i) * h, y, h * .431, .014 * h + offset);
  }
  c.fillStyle = light ? ink : white;
  c.fillText(number, x + width - .601 * h, y + .016 * h + offset);
  c.restore();
}

// The original Westlake inscription has wide, flared serifs. Trace the
// photographed letterforms once rather than depending on a device font.
export function westlakePlaque() {
  const map = texture(1344, 832, c => {
    c.scale(4, 4);
    c.translate(0, 80);
    const stone = c.createLinearGradient(0, 0, 65, 128);
    stone.addColorStop(0, '#493437');
    stone.addColorStop(.6, '#311f24');
    stone.addColorStop(1, '#41292c');
    c.fillStyle = stone;
    c.fillRect(0, 0, 336, 128);
    const grain = random(50);
    for (let i = 0; i < 5400; i++) {
      c.fillStyle = i % 2 ? '#eadab51a' : '#180d123b';
      c.fillRect(grain() * 336, grain() * 128, .86, .65);
    }
    for (const x of [15, 321]) for (const y of [14, 114]) {
      c.save();
      c.translate(x, y);
      c.fillStyle = '#4c4745';
      c.fillRect(-14, -13, 28, 26);
      for (const color of ['#f3ead6', '#918b83', '#57514e', '#bfb7a6']) {
        c.fillStyle = color;
        c.fill(new Path2D('M0 0L-12 0L0 -12Z'));
        c.rotate(PI / 2);
      }
      c.restore();
    }
    c.fillStyle = '#e1d6bf';
    c.fill(new Path2D(`M40 44H55V45Q50 45 51 49L57 77L71 44H76L88 77L96 49Q97 45 91 45V44H104V45Q101 45 100 50L89 86H83L71 54L57 86H52L44 49Q43 45 40 45Z
      M154 61L153 67Q150 61 145 61C137 61 136 68 144 70L149 72C163 76 153 91 133 85V79Q137 85 143 84C152 84 151 78 144 76L139 75C125 71 136 54 154 61Z
      M162 50L169 47V61H179L177 64H169V79Q169 85 176 83L174 86Q162 89 162 80V64H158L162 60Z
      M180 43L190 40V81Q190 85 194 85V86H179V85Q184 85 184 81L183 46Q183 44 180 44Z
      M198 63Q205 58 213 59Q223 59 223 68V80Q223 85 227 84V86H217L216 82C207 91 196 86 197 78Q198 71 216 69Q216 55 198 66Z
      M216 71Q204 72 204 78Q205 87 216 80Z
      M233 43L243 40V70L254 59H261L248 69L260 81Q263 84 267 84V86H256L243 73V82Q243 85 247 85V86H232V85Q237 85 237 81L236 46Q236 44 233 44Z`), 'evenodd');
    const e = new Path2D('M108 72C108 83 117 86 127 82L124 86C108 90 99 82 100 72C101 55 128 53 128 69L123 72ZM108 70H121C121 57 109 58 108 70Z');
    c.fill(e, 'evenodd');
    c.save();
    c.translate(168, 0);
    c.fill(e, 'evenodd');
    c.restore();
    // Blue crown medallion above the stone tablet.
    c.translate(168, -40);
    for (const [r, color] of [[40, '#100f1b'], [35, '#e2e0d1'], [34, '#15174b']]) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fillStyle = color;
      c.fill();
    }
    c.strokeStyle = '#f3f2e8';
    c.lineWidth = 1.4;
    c.stroke(new Path2D('M-23 8Q0 -1 23 8Q0 4 -23 8ZM-24 9L-28 -2Q-21 5 -16 0Q-8 3 -4 -3L0 -12L4 -3Q8 3 16 0Q21 5 28 -2L24 9M-18 3Q0 -4 18 3M0 -16L3 -12L0 -8L-3 -12Z'));
    for (const k of [-1, 1]) for (const x of [8, 17, 27]) {
      c.beginPath();
      c.arc(k * x, x === 8 ? -5 : -3, 2.4, 0, TAU);
      c.stroke();
    }
  });
  return new T.MeshBasicMaterial({ map, alphaTest: .5 });
}

export function chinatownPlaque(name) {
  return board(c => {
    c.scale(2, 2);
    const enamel = c.createLinearGradient(0, 0, 0, 132);
    enamel.addColorStop(0, '#103a3e');
    enamel.addColorStop(.09, '#20585a');
    enamel.addColorStop(1, '#1b4a50');
    c.fillStyle = enamel;
    c.fillRect(0, 0, 960, 132);

    // Silver dragon on a blue enamel roundel, to the left on both platforms.
    c.save();
    c.translate(66, 66);
    for (const [r, color] of [[49, '#0e242a'], [45, '#8a9999'], [43, '#152141'], [40, '#eee9d3'], [38, '#162f74']]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.fill();
    }
    c.fillStyle = c.strokeStyle = '#f6f2df';
    c.fill(new Path2D(`M-34 -8L-28 -8L-25 -12L-19 -12L-12 -17L-14 -12L-8 -12L-14 -7L-9 -5L-15 -4
      Q-9 11 -2 1L-5 -3L0 -2L-2 -7L3 -6L1 -11L7 -10L6 -15L11 -13L14 -18L17 -15
      C31 -17 37 -1 27 6Q20 12 28 17Q16 16 23 4C33 -9 15 -17 8 -3Q-3 23 -18 5L-22 11L-21 2
      L-28 6L-24 -2L-30 1L-33 -2L-26 -4L-32 -4Z`));
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 2;
    c.stroke(new Path2D(`M-23 -11L-26 -17L-22 -16M-26 -17L-26 -20M-20 -10L-18 -18L-13 -22M-18 -18L-19 -22
      M-15 5L-12 13L-21 14M-19 14L-22 18M-19 14L-23 11M3 2L13 6L8 16M10 13L5 16M10 13L12 18
      M6 -7L-2 -13L-1 -19M-2 -15L-6 -19M-30 -6Q-34 -7 -35 -2`));
    c.fillStyle = '#162f74';
    c.fill(new Path2D('M-26 -9L-20 -10L-23 -7ZM-17 0Q-8 16 1 3Q-8 19 -17 0'));
    c.restore();

    const gold = c.createLinearGradient(0, 38, 0, 95);
    gold.addColorStop(0, '#ffedb9');
    gold.addColorStop(.5, '#f1c980');
    gold.addColorStop(1, '#d7a459');
    c.font = 'bold 72px "Palatino Linotype", Georgia, "Times New Roman", serif';
    c.lineJoin = 'round';
    c.lineWidth = 3;
    c.strokeStyle = '#10282b';
    c.strokeText(name, 536, 73, 790);
    c.fillStyle = gold;
    c.fillText(name, 534, 70, 790);
  }, 1920, 264);
}

// Pioneer Square's original raised letters sit on individual copper tiles.
function pioneerPlaque(stop) {
  const map = texture(1920, 240, c => {
    for (const [radius, color] of [[117, '#44392e'], [111, '#bebcb1'], [104, ink]]) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(120, 120, radius, 0, TAU);
      c.fill();
    }
    c.textBaseline = 'middle';
    const h = 61;
    codePill(c, stop.services, stop.code, 120 - codeWidth(stop.services, h) / 2, 120, h);

    const copper = c.createLinearGradient(0, 25, 0, 215);
    copper.addColorStop(0, '#a56b47');
    copper.addColorStop(.34, '#edbc8c');
    copper.addColorStop(1, '#b9825e');
    c.fillStyle = '#392d28';
    c.fillRect(272, 20, 1648, 200);
    const grain = random(stop.code);
    c.textAlign = 'center';
    c.font = 'bold 154px Georgia, "Times New Roman", serif';
    for (const [i, letter] of [...stop.name].entries()) {
      const x = 284 + i * 116;
      c.fillStyle = copper;
      c.fillRect(x, 29, 113, 180);
      c.fillStyle = '#ffdeb3';
      c.fillRect(x, 29, 113, 4);
      for (let j = 0; j < 380; j++) {
        c.fillStyle = j % 2 ? '#fff2ce59' : '#693a2144';
        c.fillRect(x + grain() * 111, 32 + grain() * 174, 2, 2);
      }
      c.shadowColor = '#311706c9';
      c.shadowBlur = 5;
      c.shadowOffsetX = 4;
      c.shadowOffsetY = 6;
      c.fillStyle = '#211d1b';
      c.fillText(letter, x + 55, 122, 102);
      c.shadowColor = 'transparent';
    }
  });
  return new T.MeshBasicMaterial({ map, alphaTest: .5 });
}

export function pioneerInformation(stop) {
  const marker = print('?', white, 'transparent', 128, 128);
  marker.alphaTest = .5;
  // Six framed sheets share a single face. Keep the printed lines in geographic
  // order on both walls, with the current station picked out on each one.
  const notices = board((c, w, h) => {
    const green = '#007346', blue = '#087398', red = '#b03c28';
    const sheets = [['Exits', green], ['1 Line', colors[1]], ['2 Line', colors[2]],
      ['Station map', blue], ['Passenger Information', ink], ['Safety', red]];
    const width = w / sheets.length;
    for (const [i, [title, color]] of sheets.entries()) {
      const x = i * width;
      c.fillStyle = '#b58658';
      c.fillRect(x + 3, 0, width - 6, h);
      c.fillStyle = white;
      c.fillRect(x + 11, 9, width - 22, h - 18);
      c.fillStyle = color;
      c.fillRect(x + 11, 9, width - 22, 64);
      c.fillStyle = white;
      c.font = platformFont(36, 700);
      c.fillText(title, x + width / 2, 41, width - 44);
    }

    const exits = [['A', 'Cherry St'], ['B', 'James St'], ['C', 'Yesler Way']];
    for (const [column, rows, color] of [
      [0, exits, green],
      [4, [['Tickets', 'On the mezzanine'], ['ORCA', 'Tap before boarding'], ['Arrivals', 'See overhead screens']], blue],
      [5, [['Platform', 'Wait behind the yellow strip'], ['Doors', 'Let riders exit first'], ['SOS', 'Use the red help point']], red]
    ]) {
      const x = (column + .5) * width;
      for (const [i, [title, text]] of rows.entries()) {
        const y = 134 + i * 178;
        c.fillStyle = color;
        c.fillRect(x - 86, y - 32, 172, 64);
        c.fillStyle = white;
        c.font = platformFont(39, 700);
        c.fillText(title, x, y, 158);
        c.fillStyle = ink;
        c.font = platformFont(29);
        c.fillText(column === 0 ? `3rd Ave & ${text}` : text, x, y + 74, width - 42);
      }
    }

    c.save();
    c.translate(3 * width, 0);
    c.fillStyle = '#e5e2db';
    c.fillRect(20, 88, 280, 518);
    c.fillStyle = '#b6da9b';
    c.fillRect(180, 456, 120, 53);
    c.fillStyle = white;
    c.fillRect(140, 88, 40, 518);
    c.font = platformFont(25, 700);
    for (const [i, [letter, street]] of exits.entries()) {
      const y = 121 + i * 204;
      c.fillStyle = white;
      c.fillRect(20, y - 20, 280, 40);
      c.fillStyle = ink;
      c.fillText(street, 83, y, 118);
      // Exit A serves both ends of the block east of 3rd Avenue.
      const x = i === 0 ? 208 : 112;
      for (const entrance of i === 0 ? [166, 279] : [y - 46]) {
        c.fillStyle = green;
        c.fillRect(x - 21, entrance - 21, 42, 42);
        c.fillStyle = white;
        c.fillText(letter, x, entrance);
      }
    }
    c.fillStyle = ink;
    c.fillText('3rd Ave', 160, 234);
    c.fillText(stop.name, 160, 422);
    c.restore();

    for (const line of stop.services) {
      const x = line * width, stops = lines[line].stops;
      const step = (h - 127) / (stops.length - 1);
      c.fillStyle = colors[line];
      c.fillRect(x + 31, 97, 7, step * (stops.length - 1));
      c.textAlign = 'left';
      for (const [i, [name, code]] of stops.entries()) {
        const y = 97 + i * step, here = code === stop.code;
        c.fillStyle = here ? ink : colors[line];
        c.fillRect(x + 27, y - 9, here ? width - 44 : 15, 18);
        c.fillStyle = here ? white : ink;
        c.font = platformFont(16, here ? 700 : 500);
        c.fillText(`${code}  ${name}`, x + 53, y, width - 75);
      }
    }
  }, 1920, 640);
  return { notices, marker };
}

export function nameBoard(stop) {
  if (stop.code === 52) return pioneerPlaque(stop);
  const name = stop.name.replace('Tukwila International Boulevard', "Tukwila Int'l Blvd")
    .replace('International District/Chinatown', "Int'l District / Chinatown").replace('SeaTac/Airport', 'SeaTac / Airport');
  return board((c, w, h) => {
    const size = stop.services.length === 2 ? 115 : 126;
    const width = codeWidth(stop.services, size);
    const left = width + 69;
    codePill(c, stop.services, stop.code, 32, h / 2, size);
    const avail = w - left - 34;
    c.font = platformFont(name.length <= 12 ? 125 : 105);
    if (c.measureText(name).width > avail * 1.42) c.font = platformFont(91);
    c.fillText(name, left + avail / 2, h * .52, avail);
    // The enamel wears at the folded edges, not through the lettering.
    const rng = random(stop.code);
    c.fillStyle = '#ffffff36';
    c.fillRect(0,0,w,4);
    for (let i=0; i<96; i++) c.fillRect(rng()*w,rng()*6,1+rng()*11,1+rng()*3);
    c.fillStyle = '#050c16a6';
    c.fillRect(0,h-5,w,5);
    for (const x of [17,w-17]) for (const y of [18,h-18]) {
      c.beginPath();
      c.arc(x,y,4,0,TAU);
      c.fillStyle = '#a5a7a3';
      c.fill();
    }
  });
}

function arrivalBoard(stop, route, opposite) {
  const index = route.stops.indexOf(stop);
  const destination = platformDestinations(stop, route.reverse !== opposite).find(row => row.line === route.line);
  const rows = [55, 153], black = '#10151b';
  const material = board((c, w, h) => {
    c.fillStyle = black;
    c.fillRect(0, 0, w, h);
    c.font = platformFont(59, 700);
    for (const y of rows) {
      lineBadge(c, route.line, 51, y, 35, 4);
      c.textAlign = 'left';
      c.fillText(destination.name, 99, y, 435);
    }
  }, 768, 208);
  const canvas = material.map.image, c = canvas.getContext('2d');
  c.textAlign = 'right';
  const minutes = seconds => `${Math.ceil(seconds / 60)} min`;
  let last, following;
  function update(d) {
    const seconds = d.platformArrival(index, opposite);
    const now = seconds === 0 || (!opposite && d.training && index === d.next);
    const first = now ? 'Now' : seconds < 12 ? 'Arriving' : minutes(seconds);
    const second = minutes(seconds + HEADWAY);
    if (last === first && following === second) return;
    last = first;
    following = second;
    c.fillStyle = black;
    c.fillRect(559, 0, canvas.width - 559, canvas.height);
    c.fillStyle = white;
    for (const [i, y] of rows.entries()) {
      c.fillText(i ? second : first, 752, y, 178);
    }
    material.map.needsUpdate = true;
  }
  return { material, update };
}

function arrow(c, x, y, side) {
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  c.lineWidth = 14;
  c.strokeStyle = white;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-32, -32); c.lineTo(32, 32);
  c.moveTo(-31, 32); c.lineTo(32, 32); c.lineTo(32, -31);
  c.stroke();
  c.restore();
}

function airplane(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.strokeStyle = white;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(0, 0, 48, 0, TAU);
  c.stroke();
  c.fill(new Path2D('M-5 -30 Q0 -44 5 -30 L6 -7 38 9 38 16 6 7 5 26 14 33 14 37 0 34 -14 37 -14 33 -5 26 -6 7 -38 16 -38 9 -6 -7Z'));
  c.restore();
}

// The printed strip is always north-to-south, regardless of the run.
// After Chinatown the green line continues right and the blue turns back
// above it, so matching stop numbers on different branches stay distinct.
export function linkServiceMap({ overDoor = false } = {}) {
  return texture(overDoor ? 2880 : 2688, 752, (c, w, h) => {
    const paper = overDoor ? '#fffefa' : '#fff8e8', text = '#172534';
    const south = lines[1].stops, east = lines[2].stops;
    const split = south.findIndex(([name], i) => name !== east[i]?.[0]);
    const lower = 537, upper = 247, first = 104, step = 88, separation = 33;
    const southX = i => first + step * (i < split ? i : i + 1);
    const eastX = i => southX(split) - step * (i - split);
    c.fillStyle = paper;
    c.fillRect(0, 0, w, h);
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (overDoor) {
      c.fillStyle = '#102644';
      c.fillRect(0, 0, 166, h);
      c.fillRect(w - 26, 0, 26, h);
      c.font = platformFont(76, 700);
      lineBadge(c, 1, 83, 101, 54, 3);
      lineBadge(c, 2, 83, 237, 54, 3);
      c.font = `bold 45px ${sans}`;
      c.fillText('Link', 83, h - 55);
      c.translate(166, 0);
    }

    function route(n, points) {
      c.beginPath();
      c.moveTo(...points[0]);
      for (const p of points.slice(1)) c.lineTo(...p);
      c.lineWidth = 31;
      c.strokeStyle = paper;
      c.stroke();
      c.lineWidth = 22;
      c.strokeStyle = colors[n];
      c.stroke();
      c.font = `bold 41px ${sans}`;
      for (const [x, y] of [points[0], points.at(-1)]) lineBadge(c, n, x, y, 30);
    }
    function marker(x, y, code, services) {
      c.beginPath();
      c.roundRect(x-24, y-24, 48, 48+separation*services.length, 24);
      c.fillStyle = paper;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = text;
      c.stroke();
      c.font = `bold 28px ${sans}`;
      for (const [j, n] of services.entries()) lineBadge(c, n, x, y+separation*j, 16);
      c.fillStyle = text;
      c.font = `bold 31px ${sans}`;
      c.fillText(code, x, y+separation*services.length, 41);
    }
    function station([name, code], x, y, services) {
      marker(x, y, code, services);
      c.save();
      c.translate(x-7, y-36);
      c.rotate(-PI/4);
      c.textAlign = 'left';
      const label = name.replace('International District/', "Int'l District /\n").replace('University of ', 'University of\n')
        .replace('International Boulevard', "Int'l Blvd").replace('SeaTac/Airport', 'SeaTac / Airport');
      const rows = label.split('\n');
      c.font = `650 ${rows.length === 1 ? 35 : 28}px ${sans}`;
      rows.forEach((row, j) => c.fillText(row, 0, 27*j-13*(rows.length-1), 245));
      c.restore();
    }
    const junction = southX(split-1)+50, blue = lower+separation;
    const bend = junction+blue-upper-48;
    route(1, [[42,lower-48],[42,lower],[southX(south.length-1)+76,lower]]);
    route(2, [[42,blue+48],[42,blue],[junction,blue],[bend,upper+48],
      [bend-48,upper],[eastX(east.length-1)-70,upper]]);
    south.forEach((stop,i) => station(stop, southX(i), lower, i<split ? [1,2] : [1]));
    for (let i=split; i<east.length; i++) station(east[i], eastX(i), upper, [2]);

    function icon(x, y, symbol) {
      c.beginPath(); c.arc(x,y,21,0,TAU);
      c.fillStyle = text;
      c.fill();
      c.fillStyle = white;
      c.font = `bold 30px ${sans}`;
      c.textAlign = 'center';
      if (symbol === 'airport') airplane(c,x,y,41);
      else c.fillText(symbol,x,y);
    }
    icon(southX(south.findIndex(([name]) => name === 'SeaTac/Airport')),634,'airport');
    icon(southX(split-1),659,'N');
    icon(southX(split-1),708,'S');
    c.font = `600 29px ${sans}`;
    c.fillStyle = text;
    c.fillText('Downtown Seattle',southX(split-3),676);
    c.strokeStyle = '#939699';
    c.lineWidth = 2;
    for (const x of [southX(split-4)-step/2,junction]) c.fillRect(x,634,2,90);
    c.strokeRect(1742,38,897,192);
    marker(1796,99,50,[1,2]);
    c.textAlign = 'left';
    c.font = `600 29px ${sans}`;
    c.fillText('Station',1840,88);
    c.fillText('Line(s)',1840,128);
    c.fillText('Stop',1840,167);
    for (const n of [1,2]) {
      c.font = `bold 34px ${sans}`;
      lineBadge(c,n,2014,n*58+46,22);
      c.fillStyle = text;
      c.textAlign = 'left';
      c.font = `600 30px ${sans}`;
      c.fillText(lines[n].short,2050,n*58+46);
    }
    for (const [i,symbol] of ['N','S','airport'].entries()) {
      const y = 83+i*50;
      icon(2332,y,symbol);
      c.fillStyle = text;
      c.font = `600 29px ${sans}`;
      c.textAlign = 'left';
      c.fillText(i===2 ? 'Airport' : `Sounder ${symbol} Line`,2370,y);
    }
    if (!overDoor) {
      c.font = `bold 49px ${sans}`;
      c.fillText('Link',46,73);
      c.font = `600 32px ${sans}`;
      c.fillText('Service map',47,118);
    }
  });
}

function directionBoard(stop, north, arrowSide) {
  const rows = platformDestinations(stop, north);
  return board((c, w, h) => {
    arrow(c, arrowSide < 0 ? 68 : w - 68, h / 2, arrowSide);
    const size = rows.length === 1 ? 110 : 84;
    c.font = platformFont(size * .88);
    for (const [i, row] of rows.entries()) {
      const cy = h * (i + .5) / rows.length;
      const pill = codeWidth([row.line], size);
      const left = arrowSide < 0;
      codePill(c, [row.line], row.code, left ? 136 : w - 136 - pill, cy, size);
      if (row.airport) airplane(c, left ? w - 65 : 65, cy, size * .83);
      c.textAlign = left ? 'left' : 'right';
      c.fillText(row.name, left ? 160 + pill : w - 160 - pill, cy, w - pill - (row.airport ? 287 : 193));
    }
  });
}

function twoCarMarker() {
  const map = texture(156, 156, c => {
    c.fillStyle = '#ff9b27';
    c.fill(new Path2D('M78 2L154 144H2Z'));
    c.fillStyle = '#171e23';
    c.font = `bold 82px ${sans}`;
    c.textAlign = 'center';
    c.fillText('2', 78, 129);
  });
  return new T.MeshBasicMaterial({ map, alphaTest: .5, side: T.DoubleSide });
}

export function entranceIcon() {
  return board(c => {
    c.strokeStyle = white;
    c.lineWidth = 10;
    c.beginPath();
    c.roundRect(45, 24, 122, 130, 22);
    c.stroke();
    c.fillRect(59, 46, 94, 48);
    for (const x of [73, 139]) {
      c.beginPath();
      c.arc(x, 124, 10, 0, TAU);
      c.fill();
    }
    c.stroke(new Path2D('M77 155L51 187M135 155L161 187M61 176H151'));
  }, 212, 212);
}

function edgeName(root, base, name, s, post, floor, bracket, backed = false) {
  const center = post + bracket, steel = 0x52616c;
  const width = floor < 0 ? 5.1 : 4, height = width / 5;
  const y = floor + 2.5, bottom = y - height / 2;
  const frame = place(group(root), s, center, y);
  base.box(...point(s, center, y), .15, height + .05, width + .07, steel, 0, yaw(s));
  for (const k of [-1, 1]) {
    const at = s + k * width * .36;
    base.box(...point(at, post, floor + .047), backed ? .12 : .246, .096, .27, steel, 0, yaw(s));
    base.box(...point(at, post, (bottom + floor) / 2), .095, bottom - floor, .095, steel, 0, yaw(s));
    base.box(...point(at, (post + center) / 2, bottom), Math.abs(bracket) + .15, .103, .122, steel, 0, yaw(s));
    if (!backed || k === Math.sign(MID - post)) {
      panel(frame, name, k * .082, 0, 0, width, height, k * PI / 2).name = 'Platform name';
    }
  }
}

// Underside at the hanging rails, measured above the running rail.
export const PIONEER_SIGN_RAIL = 5.2;
const signCeilings = {
  Northgate: 8.2, Pinehurst: 4.57, 'Columbia City': 5.02,
  'Pioneer Square': PIONEER_SIGN_RAIL, 'International District/Chinatown': 6.64,
  Othello: 5.02, 'Rainier Beach': 5.02, 'Tukwila International Boulevard': 8.57,
  'SeaTac/Airport': 4.88, 'Angle Lake': 4.35, 'Judkins Park': 4.36,
  'South Bellevue': 4.66, 'East Main': 4.32, 'Bellevue Downtown': 4.94,
  Wilburton: 4.86, BelRed: 4.32, 'Overlake Village': 4.32, 'Redmond Technology': 4.36
};

export function stationSigns(root, roof, base, canopy, stop, route, platforms) {
  const name = nameBoard(stop), judkins = stop.name === 'Judkins Park', beacon = stop.name === 'Beacon Hill';
  const screens = [arrivalBoard(stop, route, false), arrivalBoard(stop, route, true)];
  const casework = canopy.layer(paintedSteel);
  const directions = new Map();
  const steel = 0x89969f;
  function direction(north, arrowSide) {
    const key = `${north}:${arrowSide}`;
    if (!directions.has(key)) directions.set(key, directionBoard(stop, north, arrowSide));
    return directions.get(key);
  }

  const airport = stop.name === 'SeaTac/Airport', marymoor = stop.name === 'Marymoor Village';
  if (airport) {
    const terminal = board((c, w, h) => {
      airplane(c, 66, h / 2, 86);
      c.font = platformFont(62);
      c.fillText('Airport Terminal', w / 2 + 46, h / 2, w - 145);
    }, 692, 118);
    for (const k of [-1, 1]) {
      const s = stop.s - 24 - k * 22;
      const frame = place(group(roof), s, MID, 3.65);
      canopy.box(...point(s, MID, 3.65), 3.45, .65, .15, steel, 0, yaw(s));
      panel(frame, terminal, 0, 0, k * .085, 3.34, .56, k > 0 ? 0 : PI);
      for (const x of [-1.35, 1.35]) canopy.cyl(...point(s, MID + x, 4.4), .034, .96, steel);
    }
  }
  const island = stop.side < 0;
  const trackside = island && !stop.underground && !judkins && stop.name !== 'Mercer Island';
  const clearHalf = distance => stop.ramp.foot - stop.s + stop.ramp.direction * distance;
  if (stop.name === 'BelRed') {
    const pay = print('Pay To Enter', '#202932', '#ffbd37', 512, 108);
    for (const x of platforms) for (const end of [-1,1]) {
      const s = stop.s - 24 + end * 38.34;
      const entry = place(group(roof), s, x, 3.39);
      casework.box(...point(s,x,3.39),2.16,.47,.095,0x182430,0,yaw(s));
      for (const k of [-1,1]) canopy.cyl(...point(s,x+k*.78,3.86),.035,.55,steel);
      panel(entry,pay,0,0,-end*.052,2.11,.44,end>0 ? PI : 0);
    }
  }
  // Put matching names beyond both tracks, leaving the island clear.
  // Underground and I-90 stations already have names on both outer walls.
  if (trackside) {
    const elevated = stop.level === 'Elevated';
    // Use the inner half of the curb in front of glass mullions. At grade,
    // keep the feet on the verge between the track and the Marymoor sidewalk.
    const glass = airport || stop.name === 'Northgate' || stop.name === 'Angle Lake';
    const inset = glass ? .06 : 0;
    const reach = elevated ? GUIDEWAY.width / 2 - GUIDEWAY.railInset :
      (marymoor ? 2.45 : 3.58) - MID;
    for (const side of [-1, 1]) {
      const post = MID + side * (reach - inset);
      for (const z of [-31, -15, 15, 31]) {
        edgeName(root, base, name, stop.s - 24 + z, post, elevated ? -.015 : -.31, -side * inset, glass);
      }
    }
  } else if (!island && !stop.underground) {
    const span = stop.name === 'Mount Baker' ? 30 : 20;
    const labels = stop.code === 42 ? [-24] : [-24 - span, -22, -24 + span];
    for (const [i, x] of platforms.entries()) {
      // Stay inside the tactile strip and bring the sign forward of the shelter posts.
      const right = i ? -1 : 1;
      for (const offset of labels) edgeName(root, base, name, stop.s + offset, x + right * 1.32, .523, -right * .37);
    }
  }

  // Beacon Hill's island is divided by a full-height wall. Give each cavern
  // its own screens, as on a pair of side platforms.
  const hanging = beacon ? [MID + 1.2, MID - 1.2] : platforms;
  for (const [i, x] of hanging.entries()) {
    const shared = hanging.length === 1, north = i === 0 ? route.reverse : !route.reverse;
    const side = beacon ? (i === 0 ? -1 : 1) : Math.sign(x);
    const hang = (offset, monitor, { ceiling = signCeilings[stop.name] ?? 4.53, spacing = beacon ? .42 : 1.04,
      facing, y = monitor ? 3.12 : 3.35, width = beacon ? 1.42 : monitor ? 3 : 3.72,
      height = monitor ? width * 208 / 768 : beacon ? .43 : .81 } = {}) => {
      const s = stop.s + offset, frame = place(group(roof), s, x, y);
      const top = y + height / 2 + .036, tilt = monitor ? PI / 30 : 0;
      casework.box(...point(s, x, y), width + .1, height + .072, .174, monitor ? 0x0c1117 : steel, 0, yaw(s));
      if (monitor) casework.box(...point(s, x, top), width + .12, .033, .456, 0x283039, 0, yaw(s));
      for (const k of [-1, 1]) {
        const hook = x + k * spacing;
        // The outer hanger under Spring District's stairs meets the sloping soffit.
        const mount = stop.area === 'spring' && monitor ? (i && k < 0 ? 5.53 : 6.68) : ceiling;
        canopy.cyl(...point(s, hook, (mount + top) / 2), .033, mount - top, steel);
        casework.box(...point(s, hook, top + .042), .163, .092, .21, steel, 0, yaw(s));
        if (facing && k !== facing) continue;
        const opposite = shared ? k < 0 : i === 1;
        const material = monitor ? screens[Number(opposite)].material :
          direction(k < 0 && shared ? !north : north, k > 0 || shared ? -side : side);
        const face = panel(frame, material, 0, 0, (monitor ? .178 : .092) * k, width, height, k > 0 ? 0 : PI, tilt);
        if (monitor) {
          face.name = 'Arrival monitor';
          if (marymoor) {
            // Keep the original tilted enclosures and upgrade only the glass.
            casework.box(...point(s - k * .115, x, y), width + .1, height + .072, .112, 0x0c1117, k * tilt, yaw(s));
            material.onBeforeCompile = displayGlass;
          } else displayCase(casework, face, frame);
        }
      }
    };
    if (stop.code === 52) {
      // Paired boards between the pendant lamps, clear of the stair flights.
      for (const offset of [-40, -28, -8]) {
        hang(offset, false, { y: 4.04, width: 3.2, height: .66 });
        hang(offset, true, { ceiling: 3.68, y: 3.17, width: 2.62 });
      }
      continue;
    }
    // Keep Chinatown's center plaque clear on approach and the Technology screen beyond the ramp.
    if (!marymoor) hang(stop.ramp ? clearHalf(16) : stop.code === 53 ? -32 : -28, true);
    const bay = stop.name === 'Pinehurst' ? 14.5 : stop.name === 'Spring District' ? 29 : stop.name === 'Mercer Island' ? 8 :
      stop.name === 'Stadium' || stop.name === 'SODO' ? 8.5 : 10;
    const arrows = stop.ramp ? [7, 26].map(clearHalf) : stop.underground ? [-37, -13] : [-24 - bay, -24 + bay];
    for (const offset of arrows) hang(offset, false);
    // The middle display is behind a stopped cab. Reuse the same live
    // screens at the two ends, including under the narrower campus ramp.
    const dir = route.reverse ? -1 : 1;
    if (stop.ramp) {
      hang(clearHalf(-30), true, { ceiling: 6.58, spacing: .62 });
      hang(clearHalf(36), true);
    } else if (marymoor) {
      // The east lift blocks the back of the canopy display. Hang that
      // face from the garage on the approach side of the lift instead.
      hang(-24 - dir * 32, true);
      hang(-24 + dir * 32, true, { facing: dir });
      hang(-24 + dir * 38, true, { facing: -dir, ceiling: 7.31 });
    } else if (trackside || stop.name === 'SODO') {
      const end = stop.name === 'Angle Lake' ? 33 : 32;
      for (const side of [-1, 1]) hang(-24 + side * end, true);
    } else if (judkins) {
      // At the Rainier end of the shelter and under the 23rd Ave bridge.
      hang(-24 - dir * 29.5, true);
      hang(-24 + dir * 37, true, { ceiling: 6.82 });
    }
  }
  const end = stop.s + 5.5, edge = 1.82 * stop.side;
  base.box(...point(end, edge, 1.39), .068, 1.76, .068, steel, 0, yaw(end));
  const pole = place(group(root), end, edge, 2.19);
  panel(pole, twoCarMarker(), 0, 0, .042, .47, .47);
  return { name, arrivals(d) {
    for (const screen of screens) screen.update(d);
  } };
}
