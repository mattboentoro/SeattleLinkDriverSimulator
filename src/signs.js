import * as T from 'three';
import { PI, TAU, group, panel, place, point, texture, yaw } from './gfx.js';
import { platformDestinations } from './routes.js';
import { MID } from './roads.js';

const ink = '#101f30', white = '#fafdff';
const colors = { 1: '#2fa84c', 2: '#0098d5' };
const sans = '"Segoe UI",Inter,Arial,sans-serif';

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

function codeWidth(services, h) {
  return h * (1.18 + .94 * services.length);
}

function codePill(c, services, number, x, y, h) {
  const width = codeWidth(services, h);
  c.save();
  c.beginPath();
  c.roundRect(x, y - h / 2, width, h, h / 2);
  c.fillStyle = ink;
  c.fill();
  c.strokeStyle = white;
  c.lineWidth = .042 * h;
  c.stroke();
  c.textAlign = 'center';
  c.font = `bold ${h * .688}px ${sans}`;
  for (const [i, line] of services.entries()) {
    const cx = x + (.51 + .94 * i) * h;
    c.fillStyle = colors[line];
    c.beginPath();
    c.arc(cx, y, h * .431, 0, TAU);
    c.fill();
    c.fillStyle = white;
    c.fillText(line, cx, y + .014 * h);
  }
  c.fillText(number, x + width - .601 * h, y + .016 * h);
  c.restore();
}

export function nameBoard(stop) {
  const name = stop.name.replace('Tukwila International Boulevard', "Tukwila Int'l Blvd")
    .replace('International District/Chinatown', "Int'l District / Chinatown").replace('SeaTac/Airport', 'SeaTac / Airport');
  return board((c, w, h) => {
    const historic = stop.name === 'Westlake';
    const size = stop.services.length === 2 ? 115 : 126;
    const width = codeWidth(stop.services, size);
    const left = width + 69;
    if (historic) {
      c.fillStyle = '#55392d';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d8c0a3';
      c.lineWidth = 6;
      c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#fff1d8';
    }
    codePill(c, stop.services, stop.code, 32, h / 2, size);
    const avail = w - left - 34;
    c.font = historic ? '126px Georgia,serif' : `600 ${name.length <= 12 ? 125 : 100}px ${sans}`;
    const cut = name.includes(' / ') ? name.indexOf(' / ') + 2 : name.indexOf(' ', Math.floor(name.length * .38));
    if (cut > 0 && c.measureText(name).width > avail * 1.42) {
      c.font = `600 91px ${sans}`;
      c.fillText(name.slice(0, cut), left + avail / 2, 65, avail);
      c.fillText(name.slice(cut + 1), left + avail / 2, 166, avail);
    } else {
      c.fillText(name, left + avail / 2, h * .49, avail);
    }
  });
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

function directionBoard(stop, north, arrowSide) {
  const rows = platformDestinations(stop, north);
  return board((c, w, h) => {
    arrow(c, arrowSide < 0 ? 68 : w - 68, h / 2, arrowSide);
    const size = rows.length === 1 ? 110 : 84;
    c.font = `600 ${size * .88}px ${sans}`;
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

function exitBoard() {
  return board((c, w, h) => {
    c.fillStyle = '#008753';
    c.fillRect(189, 0, w - 378, h);
    c.fillStyle = white;
    c.font = `bold 118px ${sans}`;
    c.fillText('EXIT', w / 2, h / 2, 261);
    arrow(c, 90, h / 2, -1);
    arrow(c, w - 90, h / 2, 1);
  }, 672, 172);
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

export function stationSigns(root, roof, base, canopy, stop, route, platforms, customStation) {
  const name = nameBoard(stop), exit = exitBoard();
  const directions = new Map();
  const steel = 0x89969f;
  function direction(north, arrowSide) {
    const key = `${north}:${arrowSide}`;
    if (!directions.has(key)) directions.set(key, directionBoard(stop, north, arrowSide));
    return directions.get(key);
  }

  if (stop.name === 'SeaTac/Airport') {
    const terminal = board((c, w, h) => {
      airplane(c, 66, h / 2, 86);
      c.font = `600 62px ${sans}`;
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
  const clearHalf = distance => stop.ramp.foot - stop.s + stop.ramp.direction * distance;
  for (const [i, x] of platforms.entries()) {
    const side = Math.sign(x);
    const island = stop.side === -1;
    const north = i === 0 ? route.reverse : !route.reverse;
    // Platform identification stays on its own posts in the exterior
    // cutaway views, where the canopy and its hanging signs are hidden.
    for (const offset of stop.underground ? [-46,-2] : [island ? -56 : -48, 8]) {
      const s = stop.s + offset, y = 3.26;
      const frame = place(group(root), s, x, y);
      base.box(...point(s, x + side * .87, 1.94), .164, 2.84, .18, steel, 0, yaw(s));
      base.box(...point(s, x, y), 3.78, .846, .337, steel, 0, yaw(s));
      for (const k of [-1, 1]) panel(frame, name, 0, 0, .173 * k, 3.73, .79, k === 1 ? 0 : PI);
    }
    for (const offset of stop.ramp ? [11, 21].map(clearHalf) : stop.underground ? [-39,-24,-9] : [-43, -22, -4]) {
      const s = stop.s + offset, edge = island ? x : x + side * 1.72;
      const frame = place(group(root), s, edge, 2.87);
      for (const k of [-1, 1]) base.box(...point(s + 1.58 * k, edge, 1.69), .081, 2.34, .091, steel, 0, yaw(s));
      base.box(...point(s, edge, 2.87), .135, .852, 4.32, steel, 0, yaw(s));
      for (const k of [-1, 1]) panel(frame, name, k * .074, 0, 0, 4.26, .804, k * PI / 2);
    }
    const hanging = stop.ramp ? [6, 16, 26].map(clearHalf) : [-37, -28, -13];
    for (const [index, offset] of hanging.entries()) {
      const s = stop.s + offset, isExit = index === 1;
      const width = isExit ? 2.24 : 3.72, height = isExit ? .57 : .81;
      const frame = place(group(roof), s, x, 3.35);
      canopy.box(...point(s, x, 3.35), width + .065, height + .065, .174, steel, 0, yaw(s));
      const drop = stop.underground ? .92 : customStation ? (stop.code === 63 ? 4.5 : stop.area === 'eastMain' ? .58 : 1.48) : .81;
      for (const k of [-1, 1]) canopy.cyl(...point(s, x + k * width * .33, 3.625 + drop / 2), .034, drop, steel);
      panel(frame, isExit ? exit : direction(north, -side), 0, 0, .092, width, height);
      panel(frame, isExit ? exit : direction(island ? !north : north, island ? -side : side),
        0, 0, -.092, width, height, PI);
    }
  }
  const end = stop.s + 5.5, edge = 1.82 * stop.side;
  base.box(...point(end, edge, 1.39), .068, 1.76, .068, steel, 0, yaw(end));
  const pole = place(group(root), end, edge, 2.19);
  panel(pole, twoCarMarker(), 0, 0, .042, .47, .47);
  return name;
}
