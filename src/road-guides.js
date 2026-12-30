// Game distance from Lynnwood, signed road direction, exit, destinations,
// connecting route. Ramp names and numbers: OSM and WSDOT, December 2026.
// In particular, SR 520 uses street names rather than numbered exits.
const north = [
  [114,'N','181A','44th Ave W','Lynnwood'],
  [167,'S','179','220th St SW','Mountlake Terrace'],
  [291,'N','179','220th St SW','Mountlake Terrace'],
  [293,'S','177','Edmonds','Lake Forest Park',104],
  [550,'N','178','236th St SW','Mountlake Terrace'],
  [696,'S','176','NE 175th St','Shoreline'],
  [797,'N','177','Edmonds','Lake Forest Park',104],
  [928,'S','176','NE 175th St','Shoreline'],
  [1148,'N','176','NE 175th St','Shoreline'],
  [1272,'S','175','NE 145th St',null,523],
  [1504,'N','175','NE 145th St','5th Ave NE',523],
  [1605,'S','173','Northgate Way','1st Ave NE'],
  [1760,'N','174','NE 130th St','Roosevelt Way NE'],
  [1823,'S','173','Northgate Way','1st Ave NE'],
  [2072,'N','173','Northgate Way','1st Ave NE']
];
const south = [
  [7948,'S',null,'Tukwila','S 133rd St'],
  [9368,'N','151','S 200th St','Military Rd'],
  [9420,'S','149','Kent','Des Moines',516],
  [9520,'N','150','24th Ave S',null,509],
  [9859,'N','149','Kent','Des Moines',516],
  [9912,'S','147','S 272nd St','Star Lake'],
  [10082,'S','147','S 272nd St','Star Lake'],
  [10268,'N','147','S 272nd St','Star Lake'],
  [10458,'S','143','S 320th St','Federal Way']
];
const lake = [
  [5160,'E','3','Rainier Ave S'],
  [5210,'W','2C','Vancouver BC',null,5],
  [5281,'W','3B','Rainier Ave','North'],
  [5504,'W','3A-B','Rainier Ave'],
  [5564,'E','6','W Mercer Way'],
  [5746,'E','6','W Mercer Way'],
  [5796,'E','7A','77th Ave SE'],
  [5958,'E','7B','Island Crest Way'],
  [6024,'W',null,'Seattle'],
  [6114,'E','8','E Mercer Way'],
  [6204,'W','7','Island Crest Way'],
  [6256,'W','8','E Mercer Way'],
  [6368,'E','9','Bellevue Way'],
  [6444,'E','10A','Everett','Renton',405]
];
const redmond = [
  [8635,'E',null,'148th Ave NE'],
  // Stay on the level approach, before the 148th Ave NE underpass in either direction.
  [8828,'W',null,'148th Ave NE'],
  [9007,'E',null,'NE 40th St'],
  [9060,'W',null,'148th Ave NE'],
  [9200,'E',null,'NE 51st St'],
  [9269,'W',null,'NE 40th St'],
  [9472,'W',null,'NE 51st St'],
  [9499,'E',null,'W Lake Sammamish','Pkwy NE'],
  [9616,'E',null,'Redmond Way',null,202],
  [9654,'W',null,'W Lake Sammamish','Pkwy NE']
];

export const highwayGuides = { north, south, lake, redmond };

// Map anchors use projected geographic meters, not the compressed gantry
// positions. Leave the rail line itself clear when drawing a route shield.
export const highwayLabels = [
  [5,1458,-23352,'181A','44th Ave W'],[5,317,-21760,'179','220th St SW'],
  [5,215,-20030,'178','236th St SW'],[5,192,-19905,'177','SR 104'],[5,-691,-17236,'176','NE 175th St'],
  [5,-406,-14973,'175','NE 145th St'],[5,-323,-13189,'174','NE 130th St'],
  [5,-748,-11898,'173','Northgate Way'],[5,-56,956,'164B','I-90'],
  [90,815,1001,'3','Rainier Ave S'],[90,3833,1134],
  [90,4967,1171,'6','W Mercer Way'],[90,6070,1083,'7A','77th Ave SE'],[90,6477,1350,'7B','Island Crest Way'],
  [90,8183,2332,'8','E Mercer Way'],[90,9280,2264,'9','Bellevue Way'],
  [405,9858,-1535,'13A','NE 4th St'],[405,9856,-1926,'13B','NE 8th St'],
  [405,9864,-2335,'14','SR 520'],
  [520,13176,-3681,null,'148th Ave NE'],[520,13902,-5004,null,'NE 40th St'],
  [520,13748,-6211,null,'NE 51st St'],[520,14805,-7494,null,'W Lake Sammamish Pkwy'],
  [518,2604,15175,null,'Sea-Tac Airport'],[99,2111,16965,null,'International Blvd'],
  [599,3329,12712,null,'S 133rd St'],
  [5,2126,21745,'150','SR 509'],[5,2102,22974,'149','SR 516'],
  [5,1821,26732,'147','S 272nd St'],[5,1876,30791,'143','S 320th St']
];

// Fixed game markers, not the player's signal positions. Holgate, Dakota,
// Rose and 127th are drawn at the simulated conflict for either direction.
// The optional fourth value leaves room between a compressed street and
// its riverbank without shifting the label on the full-size map. A null
// marker means the airport district supplies the entire street.
const commonStreets = [
  [68,'208th St SW'],[101,'52nd Ave W'],[140,'212th St SW'],[251,'220th St SW'],
  [596,'NE 205th St','Lake Ballinger Way'],[1054,'N 175th St','NE 175th St'],
  [1250,'N 155th St','NE 155th St'],[1916,'Northgate Way'],[2062,'NE 100th St']
];
const southStreets = [
  [5456,'S Holgate St'],[5798,'6th Ave S'],[5857,'Airport Way S'],
  [6515,'MLK Jr Way S'],[6695,'S Dakota St'],[6770,'S Columbian Way','S Oregon St'],
  [6925,'S Edmunds St'],[6956,'S Dawson St'],[6988,'S Brandon St'],[7020,'S Orcas St'],
  [7110,'S Graham St'],[7166,'S Holly St'],[7196,'S Myrtle St'],
  [7334,'S Webster St','Renton Ave S'],[7370,'S Kenyon St'],[7466,'S Rose St'],[7548,'S Cloverdale St'],
  [7786,'Boeing Access Rd'],[7821,'E Marginal Way S'],[7871,'S 116th St',null,7876],
  [7966,'42nd Ave S'],[8002,'S 133rd St'],
  [8098,'S 144th St',null,null],[8148,'S 151st St',null,null],[8170,'51st Ave S',null,null],
  [9211,'S 204th St'],[9634,'Kent Des Moines Rd'],[9747,'S 240th St'],[9997,'S 259th Pl'],
  [10246,'Military Rd S'],[10322,'S 288th St'],[10546,'S 317th St']
];
const eastStreets = [
  [8220,'127th Ave NE'],[8340,'130th Ave NE'],[8482,'NE Spring Blvd'],
  [8568,'NE 20th St'],[8601,'140th Ave NE'],[8661,'NE 24th St'],[8749,'148th Ave NE'],
  [9540,'W Lake Sammamish Pkwy NE',null,9523],[9948,'170th Ave NE']
];

export const crossStreets = commonStreets.concat(southStreets,eastStreets);
export const streetsFor = line => commonStreets.concat(line === 1 ? southStreets : eastStreets);

export const highwayFont = size => `${size}px "Highway Gothic"`;

// Both the zoomed map and the 3D guide signs use the same shields.
export function routeShield(c, number, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size/100,size/100);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const wide = number >= 100;
  if ([5,90,405].includes(number)) {
    if (wide) c.scale(1.16,1);
    const shield = new Path2D('M-48 -36L-33 -49Q-15 -42 0 -49Q15 -42 33 -49L48 -36Q53 33 0 49Q-53 33 -48 -36Z');
    c.fillStyle = '#194d94';
    c.fill(shield);
    c.save();
    c.clip(shield);
    c.fillStyle = '#bd3433';
    c.fillRect(-50,-50,100,25);
    c.fillStyle = '#ffffff';
    c.fillRect(-50,-26,100,2);
    c.font = highwayFont(13);
    c.fillText('INTERSTATE',0,-34,76);
    c.restore();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.stroke(shield);
    c.fillStyle = '#fff';
    c.font = highwayFont(wide ? 54 : 64);
    c.fillText(number,0,8,78);
  } else {
    const state = new Path2D('M-39 44L-23 38L-23 29L-34 28Q-40 27 -38 21L-41 16L-39 11L-48 8L-40 -6L-42 -12L-38 -25Q-41 -33 -28 -39Q-16 -50 4 -48Q28 -51 36 -34Q48 -26 42 -6L48 3L43 12L47 20L38 29L26 24L21 31L37 44Q2 50 -39 44Z');
    c.strokeStyle = '#14242e';
    c.lineWidth = 3;
    c.stroke(state);
    c.fillStyle = '#fff';
    c.fill(state);
    c.fillStyle = '#151c1f';
    c.font = highwayFont(52);
    c.fillText(number,0,0,72);
  }
  c.restore();
}
