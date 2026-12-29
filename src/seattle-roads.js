import { MID, STREET_Y, roadCenter, stadiumAvenues, stadiumOrigin } from './roads.js';
import { roadHalfWidth } from './district-roads.js';

// Holgate and Rose follow the actual traffic conflict in each direction. Tie
// the blocks to that crossing rather than the label on the geographic map.
export function seattleRoads(route,{street,local,cross,p}) {
  const stadium = local(5255), sodo = local(5655);
  const {x,z,scale} = stadiumOrigin(route);
  const mapped = (u,v,h=.086) => [x+scale*u,STREET_Y+h,z+scale*v];
  const holgate = u => cross('S Holgate St',u), lander = u => cross('S Lander St',u);
  const avenue = ([u,v],lanes) => (across,h=0) => [x+scale*u-5.95*across/roadHalfWidth(lanes),
    STREET_Y+.06+h,z+scale*v];
  const fourth = avenue(stadiumAvenues[0],4), sixth = avenue(stadiumAvenues[1],2);
  street('4th Ave S',5330,5710,[fourth(0),holgate(-63),stadium(-67,291),sodo(-68,-82),
    sodo(-68,-22),lander(-65)],4,10,{startEdge:fourth});
  street('6th Ave S north',5300,5798,[sixth(0),holgate(47),stadium(47,287),sodo(47,-82),
    sodo(47,1),lander(49),sodo(48,86),cross('6th Ave S',0)],2,9,{startEdge:sixth});
  street('S Holgate St west',5400,5518,[holgate(-64),holgate(-72),mapped(-716,1541,.28)]);
  street('S Holgate St east',5400,5518,[holgate(62),holgate(94),holgate(143)],2,8);
  street('S Lander St west',5700,5810,[lander(-65),sodo(-85,65),mapped(-750,2246,.28)],2,10);
  street('S Lander St east',5700,5760,[lander(62),lander(96),lander(142)],2,9);
  street('8th Ave S',5400,5710,[holgate(94),stadium(93,285),sodo(94,-82),sodo(95,1),lander(96)]);
  street('Airport Way S at SODO',5400,5858,[holgate(143),stadium(143,284),sodo(143,-82),
    sodo(143,1),lander(142),sodo(134,84),sodo(112,99),cross('Airport Way S',0)],4,12);
  street('S Walker St',5530,5568,[stadium(47,287),stadium(93,285),stadium(143,284)]);
  street('S Stacy St',5560,5580,[sodo(47,-82),sodo(94,-82),sodo(143,-82)]);
  street('S Bayview St',5650,5670,[sodo(25,1),sodo(47,1),sodo(95,1),sodo(143,1)]);
  street('SODO loading court',5560,5710,[sodo(-68,-82),sodo(-45,-82),sodo(-37,-71),
    sodo(-37,-37),sodo(-37,30),lander(-37)]);
  street('SODO trail frontage',5570,5710,[sodo(47,-82),sodo(31,-82),sodo(26,-74),sodo(26,1),
    sodo(26,30),lander(26)]);

  // MLK is two one-way carriageways. The outer street on either side
  // connects every transverse street before the sampled neighborhood.
  const pair = (name,other,first,last,streets) => {
    for (const k of [-1,1]) {
      const path = streets.map(([key,offset])=>cross(key,k*offset));
      street(k<0 ? name : other,first,last,path,2,8);
    }
  };
  pair('30th Ave S','32nd Ave S',6770,7020,[
    ['S Columbian Way',64],['S Alaska St',65],['S Edmunds St',64],['S Dawson St',65],
    ['S Brandon St',65],['S Orcas St',66]
  ]);
  pair('36th Ave S','39th Ave S',7020,7196,[
    ['S Orcas St',66],['S Graham St',66],['S Holly St',66],['S Myrtle St',66]
  ]);
  pair('Holly Park Dr S','42nd Ave S at Othello',7196,7370,[
    ['S Myrtle St',66],['S Othello St',66],['S Webster St',65],['S Kenyon St',65]
  ]);
  pair('39th Ave S at Dunlap','Renton Ave S',7370,7586,[
    ['S Kenyon St',65],['S Rose St',65],['S Cloverdale St',66],['S Henderson St',66]
  ]);
  const valley = local(6870), othello = local(7250), beach = local(7640);
  street('S Alaska St east',6816,6824,[cross('S Alaska St',65),valley(119,-54),valley(175,-54)],2,8);
  street('S Edmunds St east',6920,6935,[cross('S Edmunds St',64),valley(119,56),valley(175,56)],2,8);
  street('33rd Ave S',6816,6925,[valley(119,-54),valley(119,-23),valley(119,15),valley(119,56)]);
  street('35th Ave S',6816,7110,[valley(175,-54),valley(175,56),valley(171,116),
    valley(169,157),valley(166,219),cross('S Graham St',165)],2,8);
  street('S Orcas St east',7020,7035,[cross('S Orcas St',66),valley(125,156),valley(169,157)]);
  street('S Graham St east',7110,7125,[cross('S Graham St',66),cross('S Graham St',104),
    cross('S Graham St',165)],2,9);
  street('S Myrtle St east',7196,7205,[cross('S Myrtle St',66),othello(111,-54),othello(149,-52)]);
  street('S Othello St east',7304,7310,[cross('S Othello St',66),othello(111,54),othello(149,54)],2,8);
  street('S Webster St east',7334,7370,[cross('S Webster St',65),othello(87,123),othello(150,124)]);
  street('44th Ave S at Othello',7196,7370,[othello(149,-52),othello(149,54),othello(150,124)]);
  street('43rd Ave S',7196,7304,[othello(111,-54),othello(111,2),othello(111,54)]);
  street('Othello Square',7304,7350,[cross('S Othello St',-66),othello(-114,53),
    othello(-124,64),othello(-125,96),othello(-107,114),othello(-77,107),cross('S Webster St',-65)]);
  street('S Henderson St east',7586,7598,[cross('S Henderson St',63),beach(101,-57),beach(153,-57)],2,8);
  street('Beacon Ave S',7586,7786,[cross('S Henderson St',-66),beach(-69,16),beach(-83,52),
    beach(-105,76),cross('Boeing Access Rd',-66)],2,9);
  street('S Cloverdale St east',7548,7560,[cross('S Cloverdale St',66),beach(105,-114),beach(153,-114)]);
  street('46th Ave S',7548,7786,[beach(153,-114),beach(153,-57),beach(148,2),
    beach(134,81),beach(87,143),cross('Boeing Access Rd',66)]);
  street('45th Ave S',7586,7786,[cross('S Henderson St',66),beach(65,2),beach(67,47),
    beach(52,104),cross('Boeing Access Rd',66)]);
  street('S Barton St',7640,7658,[beach(65,2),beach(107,2),beach(148,2)]);
  street('South Beacon loop',7786,7822,[cross('Boeing Access Rd',66),cross('E Marginal Way S',65)]);
  street('E Marginal Way warehouse access',7786,7822,[
    cross('Boeing Access Rd',-66),cross('E Marginal Way S',-65)]);
  // The short side street meets the trackside local lanes before the
  // river, not the elevated freeway on the opposite bank.
  const curb = roadCenter(1)-MID;
  street('Boeing Access Rd industrial loop',7700,7786,[p(7700,curb),beach(37,70),
    beach(44,88),beach(52,104)]);
}
