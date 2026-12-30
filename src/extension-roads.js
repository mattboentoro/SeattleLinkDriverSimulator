import { Parts, PI, faces } from './gfx.js';
import { platformAt } from './geography.js';
import { I5_SOUTH, MID, OUTLET_RADIUS, RAMP_TAPER, STAR_LAKE_EXIT, STREET_Y, expressway, freewayFrontage,
  freewayDrop, freewaySeam, northRamps, roadCenter, roadReservation, streetSeam } from './roads.js';
import { LANE, WALK } from './pavement.js';
import { roadHalfWidth, roadNetwork, roadPath, streetLane } from './district-roads.js';
import { ANGLE_LAKE, angleLakeEdge } from './airport-roads.js';
import { bridge, surfaceFinish } from './surfaces.js';
import { campusEntrance } from './technology.js';
import { seattleRoads } from './seattle-roads.js';

// Use the *built* cross street and ramp feet as junctions. Interpolating
// between map locations instead puts the far curb in a different block
// on the return trip, especially on the outside of the Redmond bend.
export function extensionRoads(route, crossings, bridges) {
  const { point, yaw } = route.geo.track, sign = route.reverse ? -1 : 1;
  const roads = [], at = m => platformAt(route,m);
  const p = (m,left,h=.086) => point(at(m),MID-sign*left,STREET_Y+h);
  const local = m => {
    const [x,,z] = p(m,0), a = yaw(at(m))+(route.reverse ? 0 : PI);
    const c = Math.cos(a), t = Math.sin(a);
    return (u,v,h=.086) => [x+c*u+t*v,STREET_Y+h,z-t*u+c*v];
  };
  const cross = (name,left,h=.086) => {
    const {s,frontage} = crossings.find(j => j.name===name);
    return point(s,MID+(left===undefined ? frontage : -sign*left),STREET_Y+h);
  };
  const foot = (m,k) => {
    const {left,right,run,bend} = bridges.find(o => o.marker===m);
    return local(m)(k*((k>0 ? left : right)+run+6),k*bend,.105);
  };
  function street(name,first,last,points,lanes=2,speed=0,{startEdge,endEdge,divided=false,frontage=false,rampSide}={}) {
    const marker = (first+last)/2;
    const half = divided ? lanes*LANE/2+2.7 : frontage ? WALK+(lanes===4 ? LANE : 0) : roadHalfWidth(lanes);
    const samples = roadPath(points,divided ? 2 : startEdge || endEdge ? 1.5 : 3.5), {path} = samples;
    const verge = [];
    for (let i=0; i<path.length-1; i+=3) {
      const a = path[i], c = path[Math.min(i+3,path.length-1)];
      verge.push(roadReservation(a.x,a.z,c.x,c.z,half+1.5));
    }
    const xs = points.map(v=>v[0]), zs = points.map(v=>v[2]);
    const west = Math.min(...xs)-half-5, east = Math.max(...xs)+half+5;
    const north = Math.min(...zs)-half-5, south = Math.max(...zs)+half+5;
    const occupies = (x,z,r) => x>west-r && x<east+r && z>north-r && z<south+r && verge.some(test=>test(x,z,r));
    roads.push({name,points,samples,lanes,speed,half,startEdge,endEdge,divided,frontage,rampSide,
      marker,s:at(marker),extent:(last-first)/2+120,occupies});
  }
  // A turning approach must start on the full painted cross-section,
  // not on the center point of the last square of asphalt.
  function turn(name,m,side,dir,points) {
    const seam = streetSeam(route,m), center = side*(roadCenter(1)-MID);
    const edge = (u,h=0) => p(seam,center-dir*u,h);
    street(name,m,m,[edge(0),...points],2,0,{startEdge:edge,frontage:true});
  }
  function interstate(m,dir) {
    const s = at(m), {offset,stretch} = expressway(route,s);
    const tie = route.geo.outbound(freewaySeam(route,s)+24);
    return (u,h=0) => p(tie,-sign*offset-dir*u*stretch,h);
  }

  const lynnwood = local(0), terrace = local(425), north = local(935), shore = local(1325);
  // The layover yard appears in two different GIS samples. Take 48th,
  // 200th and the bus loop as a single site, out to the first full blocks.
  street('200th St SW',-107,20,[lynnwood(-69,-77),lynnwood(-90,-95),lynnwood(-136,-46),
    lynnwood(-174,-6),lynnwood(-195,17)],2,10);
  street('48th Ave W',-15,68,[lynnwood(-174,-6),lynnwood(-147,16),lynnwood(-127,33),
    lynnwood(-106,54),lynnwood(-88,65),cross('208th St SW',-60)],2,8);
  street('202nd St SW',-68,33,[lynnwood(34,-44.51),lynnwood(34,-54),lynnwood(29,-61),lynnwood(16,-63),
    lynnwood(-16.45,-63),lynnwood(-54,-63),lynnwood(-67,-51),lynnwood(-107,-10),lynnwood(-127,33)]);
  street('Lynnwood Transit Center',-68,68,[lynnwood(-69,-77),lynnwood(-67,-51),lynnwood(-67,-36),
    cross('46th Ave W',-69),lynnwood(-65,33),cross('208th St SW',-60)]);
  street('46th Ave W plaza',-12,10,[cross('46th Ave W',-63),cross('46th Ave W',-83),
    lynnwood(-97,6),lynnwood(-107,-10)]);
  street('44th Ave W',9,251,[cross('46th Ave W'),p(45,79),cross('52nd Ave W'),cross('212th St SW'),
    p(176,69),p(211,70),cross('220th St SW')],2,10);
  street('52nd Ave W frontage',68,251,[cross('208th St SW',-60),cross('52nd Ave W',-51),
    cross('212th St SW',-52),p(182,-52),p(222,-54),cross('220th St SW',-61)]);
  street('Lakeview Dr',251,431,[cross('220th St SW',-61),p(275,-82),foot(331,-1),
    p(362,-89),p(401,-91),cross('236th St SW')],2,9);
  street('230th St SW',251,431,[cross('220th St SW'),p(295,83),p(325,104),foot(331,1),
    terrace(115,-52),terrace(85,-37),terrace(69,-21),cross('236th St SW',66)]);
  turn('Park-N-Ride',400,1,-1,[terrace(16.45,-29,.06),terrace(18,-34),terrace(23,-38),
    terrace(29,-39),terrace(52,-39),terrace(64,-32),terrace(73,-25)]);
  const west = cross('236th St SW'), east = cross('236th St SW',66);
  street('Lakeview Dr west',405,432,[cross('236th St SW',-85),west,terrace(-101,5.8),
    terrace(-117,-4),terrace(-137,-15),terrace(-151,-18),terrace(-171,-19)],2,9);
  street('236th St SW east',405,432,[east,terrace(77,5.8),terrace(96,-5),terrace(111,-12.5),
    terrace(132,-12)],2,9);
  street('Van Ry Blvd',431,596,[cross('236th St SW',66),terrace(62,29),p(490,56),
    p(534,47),p(565,46),cross('NE 205th St',55)],2,9);
  street('Ballinger Way',431,596,[cross('236th St SW'),p(470,-87),p(512,-77),p(565,-70),cross('NE 205th St')]);
  street('5th Ave NE north',596,974,[cross('NE 205th St'),p(657,-64),p(720,-72),p(785,-92),
    p(843,-79),north(-75,-75),north(-75,-21),north(-75,14),north(-90,26),foot(974,-1)],2,9);
  street('8th Ave NE',596,974,[cross('NE 205th St',55),p(647,46),p(697,50),p(744,54),p(785,53),
    p(839,55),north(67,-61),north(67,-19),north(67,15),foot(974,1)],2,9);
  street('Shoreline Center access',974,1163,[foot(974,-1),p(1019,-76),cross('N 175th St'),
    p(1083,-77),local(1163)(-98,-31)]);
  street('Trailside neighborhood',974,1250,[foot(974,1),p(1014,61),cross('N 175th St',57),
    p(1105,51),p(1155,51),p(1192,54),cross('N 155th St',58)]);
  const pine = local(1670), ramp = local(1832), gate = local(2005);
  const curb = roadCenter(1)-MID, west145 = cross('NE 145th St'), east145 = cross('NE 145th St',curb);
  const west130 = cross('NE 130th St');
  const school = cross('NE 145th St',-151), first = pine(-148,44);
  street('3rd Ave NE Shoreline',1250,1388,[cross('N 155th St'),shore(-75,-42),shore(-78,-11),
    shore(-74,33),west145]);
  street('N 148th St',1275,1300,[shore(-152,-42),shore(-115,-42),shore(-75,-42)]);
  street('N 145th St',1380,1410,[west145,cross('NE 145th St',-104),school,cross('NE 145th St',-205)],4);
  street('5th Ave NE south',1250,1388,[cross('N 155th St',58),shore(64,-39),shore(64,-9),
    shore(63,28),shore(60,42),shore(49,48),shore(31,49),shore(22,54),east145]);
  street('NE 148th St',1286,1310,[shore(curb,-32),shore(42,-32),shore(64,-32),
    shore(102,-32),shore(148,-32),shore(199,-32)]);
  street('NE 145th St east',1380,1404,[cross('NE 145th St',61),cross('NE 145th St',108),
    cross('NE 145th St',158),cross('NE 145th St',212)],4,10);
  street('6th Ave NE',1250,1388,[shore(100,-72),shore(102,-32),shore(103,9),cross('NE 145th St',108)]);
  street('8th Ave NE at 148th',1250,1388,[shore(148,-67),shore(148,-32),shore(150,9),cross('NE 145th St',158)]);
  street('10th Ave NE at 148th',1250,1388,[shore(198,-66),shore(199,-32),shore(202,9),cross('NE 145th St',212)]);
  street('NE 152nd St',1240,1264,[cross('N 155th St',58),cross('N 155th St',68),shore(100,-72),
    shore(148,-67),shore(198,-66)]);
  street('NE 147th St',1320,1340,[shore(63,9),shore(103,9),shore(150,9),shore(202,9)]);

  // The two curved end streets at Pinehurst are owned by streetLinks.
  // Meet the straight portion just beyond the turn, on both approaches.
  const southTurn = streetSeam(route,1758), northTurn = 2*1670-southTurn;
  const northEnd = p(northTurn,curb+OUTLET_RADIUS);
  const southEnd = (u,h=0) => p(southTurn+3,curb+OUTLET_RADIUS+2-u,.06+h);
  street('5th Ave NE at Jackson Park',1388,1582,[east145,p(1416,20),p(1472,20),
    pine(20,-137),pine(21,-108),pine(25,-97),northEnd],1);
  street('1st Ave NE at Lakeside',1283,1832,[shore(-152,-42),shore(-151,4),school,
    pine(-158,-197),pine(-157,-145),pine(-154,-89),pine(-152,-45),first,
    pine(-150,83),pine(-153,116)]);
  street('4th Ave NE at Lakeside',1388,1550,[west145,pine(-70,-236),pine(-67,-178),
    pine(-71,-145),pine(-84,-129)]);
  street('NE 140th St',1511,1541,[pine(-157,-145),pine(-117,-137),pine(-84,-129)]);
  street('3rd Ave NE at Haller Lake',1541,1714,[pine(-84,-129),pine(-86,-85),
    pine(-86,-43),pine(-85,1),pine(-84,44)]);
  street('NE 135th St',1572,1596,[pine(-154,-89),pine(-119,-87),pine(-86,-85)]);
  street('Roosevelt Way north',1625,1671,[pine(-152,-45),pine(-126,-29),pine(-85,1)]);
  street('NE 130th St west',1690,1724,[west130,pine(-84,44),first,pine(-215,44)],4,10);
  street('Corliss Ave N at Haller Lake',1388,1832,[cross('NE 145th St',-205),
    pine(-209,-172),pine(-211,-94),pine(-212,-23),pine(-215,44),pine(-216,115)],2,9);
  street('N 117th St',1800,1832,[pine(-216,115),pine(-153,116),ramp(-82,-15)],2,8);
  street('N 135th St',1560,1596,[pine(-211,-94),pine(-154,-89)]);
  street('N 120th St',1760,1800,[pine(-215,81),pine(-150,83)]);

  // Follow each actual freeway shoulder into the taper. I-5 is already
  // below the local streets by the time the ramps reach the crosswalk.
  for (const [m,name,side] of northRamps) {
    const edge = (d,offset,h=.085) => {
      const highway = expressway(route,at(m-d));
      return p(m-d,-Math.abs(highway.offset)-side*(highway.edge+offset),h);
    };
    // Begin in the full outer lane. Starting with a narrow ribbon at
    // the edge of the shoulder leaves grass inside the barrier opening.
    const {stretch} = expressway(route,at(m)), half = roadHalfWidth(1);
    const tie = (u,h=0) => edge(0,-(1.2+LANE/2+side*u*(LANE/2-.09)/half)*stretch,h+.006);
    const {s,frontage} = crossings.find(j=>j.name===name);
    const end = route.geo.outbound(s+24), circle = side>0 && name==='NE 145th St';
    // Flare across the sidewalk, ending just inside the receiving lane
    // (or the circulating pavement), clear of both bridge parapets.
    const approach = local(end), x = side<0 ? 6.6 : Math.abs(frontage)+(circle ? 0 : 4.4);
    const y = side<0 ? .009 : circle ? .16 : .093;
    const landing = (u,h=0) => approach(u*3.1/half-x,circle ? 8.42 : 6.5,y+h);
    street(`I-5 ${name} ${side>0 ? 'southbound' : 'northbound'}`,end,m,
      [tie(0),edge(8,-1.82,.012),edge(16,-.32,.016),edge(RAMP_TAPER,2.57,.021),edge(45,4.85),
        approach(side>0 ? -x+1.5 : -8.6,26),approach(-x,15,y),landing(0)],1,0,
      {startEdge:tie,endEdge:landing,rampSide:side});
  }

  const way = cross('Northgate Way',67), mall = cross('NE 103rd St',66), college = cross('Northgate Way');
  const west92 = p(2116,.65-Math.abs(freewayFrontage(expressway(route,at(2116)),1)));
  street('Meridian Ave N',1714,1916,[pine(-84,44),pine(-81,58),pine(-78,81),ramp(-82,-30),
    ramp(-82,-15),ramp(-82,12),p(1880,-72),college],2,10);
  street('Corliss Ave N north',1820,1916,[pine(-216,115),pine(-207,162),gate(-180,-116)]);
  street('1st Ave NE at Baldwin',1832,1916,[pine(-153,116),pine(-153,168),gate(-129,-112)]);
  street('N 115th St',1850,1895,[pine(-207,162),pine(-153,168),p(1880,-72)]);
  street('5th Ave NE Pinehurst',1758,1885,[southEnd(0),pine(28,104),pine(32,112),pine(48,130),pine(68,146),
    pine(83,162),gate(147,-140)],2,9,{startEdge:southEnd});
  // Carry 130th straight through 5th, then bend southeast. The local
  // two-lane portion of 130th forks off Roosevelt farther up the block.
  const junction = crossings.find(j=>j.name==='NE 130th St');
  const east130 = (u,h=0) => point(junction.s+sign*u,MID-sign*junction.end,STREET_Y+h);
  street('Roosevelt Way NE',1714,1916,[east130(0),cross('NE 130th St',30,.04),pine(39,46),
    pine(56,57),pine(84,79),pine(124,103),pine(138,119),pine(142,146),pine(143,183),gate(185,-100)],
    4,10,{frontage:true,startEdge:east130});
  street('NE 130th St east',1714,1728,[pine(59,53,.109),pine(65,46,.109),pine(74,44),
    pine(97,44),pine(150,44),pine(197,44)]);
  street('NE 127th St',1744,1758,[p(southTurn,58),pine(63,88),pine(84,79)]);
  street('8th Ave NE at Roosevelt',1714,1780,[pine(97,44),pine(95,66),pine(94,85)]);
  street('8th Ave NE Pinehurst',1610,1714,[pine(97,44),pine(97,4),pine(99,-48),pine(140,-47),
    pine(148,4),pine(150,44)]);
  street('NE 131st Pl',1666,1678,[pine(curb,4),pine(48,4),pine(97,4),pine(148,4)]);
  street('10th Ave NE',1714,1840,[pine(150,44),pine(158,74),pine(163,104),pine(162,145),pine(142,146)]);
  street('NE 125th St',1758,1784,[pine(124,103),pine(163,104),pine(202,104)]);
  street('Pinehurst Way NE',1714,1916,[pine(197,44),pine(202,104),pine(186,162),
    pine(161,197),gate(185,-100)]);
  street('NE 117th St east',1810,1838,[pine(6,144),pine(36,145),pine(68,146),pine(104,146),pine(142,146)]);
  street('3rd Ave NE at 117th',1772,1860,[pine(32,112),pine(13,124),pine(6,144),gate(60,-155)]);
  street('NE 112th St',1861,1881,[gate(147,-140),pine(112,182),pine(143,183)]);
  const firstAve = (u,h=0) => ramp(-10-u,54.8,.103+h);
  street('1st Ave NE',1887,1916,[firstAve(0),p(1896,-11),p(1906,-14),cross('Northgate Way',-curb)],
    2,9,{startEdge:firstAve});
  street('N Northgate Way',1870,1916,[college,gate(-87,-106),gate(-129,-112),gate(-180,-116),
    gate(-209,-143)],4,11);
  street('NE Northgate Way',1916,1940,[way,gate(103,-79),gate(158,-80),gate(185,-100)],4,11);
  street('NE 103rd St',1988,2020,[mall,gate(99,-15),gate(150,-14),gate(188,-8),gate(235,-6)],2,8);
  street('NE 100th St',2062,2073,[cross('NE 100th St',66),gate(99,57),gate(150,57),gate(194,65)],2,9);
  street('NE 97th St',2105,2150,[gate(55,121),gate(99,121),gate(150,123),gate(207,127)]);
  street('NE 95th St',2126,2170,[gate(55,121),gate(55,150),gate(60,160),gate(72,163),
    gate(99,163),gate(137,164),gate(147,159),gate(150,146),gate(150,123)]);
  street('3rd Ave NE',1916,2160,[way,gate(69,-61),gate(70,-37),mall,gate(65,5),
    gate(65,35),cross('NE 100th St',66),gate(60,89),gate(55,121)]);
  street('4th Ave NE',1990,2170,[gate(99,-15),gate(99,15),gate(99,57),gate(99,121),gate(99,163)]);
  street('5th Ave NE',1916,2132,[gate(158,-80),gate(154,-44),gate(150,-14),gate(150,57),
    gate(150,123)],2,10);
  street('NE 104th St',1940,1950,[p(1942,16.45),gate(45,-63),gate(69,-61),
    gate(111,-59),gate(154,-44)]);
  street('College Way N',1895,2116,[gate(-180,-116),gate(-184,-56),gate(-190,-5),
    gate(-202,46),gate(-210,112)],2,10);
  street('N 103rd St',1989,1995,[gate(-190,-5),gate(-219,-8),gate(-250,-15)]);
  street('N 92nd St',2116,2174,[west92,gate(-120,112),gate(-173,112),gate(-210,112),
    gate(-231,130),gate(-231,161)],2,10);
  street('Corliss Ave N',1916,1944,[gate(-87,-106),gate(-89,-80),gate(-94,-57),
    gate(-115,-51),gate(-153,-51),gate(-184,-56)]);
  street('NE 107th St',1822,1916,[gate(103,-79),gate(103,-101),gate(100,-140),
    gate(91,-155),gate(60,-155),gate(46,-135),gate(43,-104),cross('Northgate Way',44)]);
  street('Iceplex access',1865,1916,[gate(100,-140),gate(147,-140),gate(158,-127),gate(158,-80)]);
  turn('1st Ave NE at N 92nd',2101,-1,1,[p(2106,-16.45,.055),p(2111,-18.4),
    p(2115,-22.7),p(2116,-26,.08)]);
  // The tracks dive and head southeast. I-5 stays at the surface and
  // continues due south, past the visible end of the sampled rail line.
  const start = interstate(2170,1);
  street('I-5 south of Northgate',2170,2960,[start(0),gate(-42,184,.066),gate(-43,222),
    gate(-51,364),gate(-48,650),gate(-48,940)],8,21,{startEdge:start,divided:true});

  // The two lines separate south of Union Station. Keep the surface
  // block above the cut on the same city grid for all four journeys.
  const plaza = local(4915);
  street('5th Ave S',4845,4971,[plaza(17,0),plaza(17,31),plaza(18,41),plaza(25,48),
    plaza(37,49),plaza(50,48),plaza(58,40),plaza(59,22),plaza(59,-12),plaza(59,-44),
    plaza(56,-57),plaza(48,-62),plaza(28,-62),plaza(20,-58),plaza(17,-49),plaza(17,-12),plaza(17,0)],2,8);
  street('S King St',4895,4912,[plaza(17,-12),plaza(59,-12)]);

  if (route.line===1) {
    seattleRoads(route,{street,local,cross,p});
    const sea = local(8745), freeway = interstate(I5_SOUTH,-1);
    // The two compressed districts meet on different bearings. Run I-5
    // around Angle Lake and over S 200th, merging the outside lanes into
    // the six-lane section beside the airport.
    const airportEnd = (u,h=0) => {
      const [x,z] = ANGLE_LAKE.interstate, d = Math.max(0,Math.abs(u)-1.5);
      const lanes = Math.min(3,d/LANE), shoulder = Math.max(0,d-4*LANE)/1.2;
      return sea(x+Math.sign(u)*(lanes*streetLane+shoulder*.66),z,.08+h);
    };
    street('I-5 at Angle Lake',8896,I5_SOUTH,[freeway(0),sea(66,510,.075),sea(75,487),
      sea(91,465),sea(115,448),sea(160,435,1.5),sea(210,420,4.7),sea(242,396,7.6),
      sea(281,348,7.6),sea(328,332,4.6),sea(389,314,.12),sea(457,280),sea(490,240),
      sea(496,208),airportEnd(0)],8,21,{startEdge:freeway,endEdge:airportEnd,divided:true});
    street('34th Ave S',9118,9211,[sea(48,372),sea(48,406),cross('S 204th St',68)]);
    street('28th Ave S at Angle Lake',9260,9371,[sea(...ANGLE_LAKE.avenue,.08),sea(-83,549),
      sea(-80,580),sea(-72,594),sea(-58,601),foot(9371,-1)],4,10,
      {startEdge:angleLakeEdge(sea,ANGLE_LAKE.avenue)});
    street('Pacific Hwy S north',9220,9634,[sea(...ANGLE_LAKE.boulevard,.08),sea(9,485),
      p(9246,0),sea(-25,516),sea(-36,545),foot(9371,-1),p(9437,-53),p(9515,-51),
      p(9587,-54),cross('Kent Des Moines Rd',-57)],4,11,{startEdge:angleLakeEdge(sea,ANGLE_LAKE.boulevard)});
    street('Military Rd S at Angle Lake',9118,9634,[sea(331,372),sea(315,418),sea(253,457),
      sea(166,494),sea(130,530),sea(118,585),foot(9371,1),p(9440,82),p(9500,79),
      p(9580,80),cross('Kent Des Moines Rd')],2,10);
    const kent = local(9685), star = local(10160), federal = local(10625);
    street('Pacific Hwy S',9634,9747,[cross('Kent Des Moines Rd',-57),kent(-59,-31),
      kent(-59,0),kent(-59,32),cross('S 240th St',-61)],4,11);
    street('College Way',9670,9747,[kent(-59,0),kent(-107,0),kent(-134,4),
      kent(-144,17),kent(-144,45),kent(-138,61),kent(-103,65),cross('S 240th St',-61)]);
    street('Highline east lot',9654,9701,[kent(-59,-31),kent(-96,-31),kent(-107,-24),kent(-107,0)]);
    street('32nd Ave S',9634,9747,[cross('Kent Des Moines Rd'),p(9662,94),p(9711,94),
      p(9749,94),p(9790,87)],2,9);
    street('Military Rd S north',9790,10216,[p(9790,87),p(9838,69),p(9904,65),p(9957,65),
      cross('S 259th Pl'),p(10050,66),p(10110,71),star(72,-13),cross('S 272nd St')],2,12);
    street('Military Rd S south',10216,10694,[cross('S 272nd St'),cross('Military Rd S'),p(10283,68),
      cross('S 288th St'),p(10373,65),p(10447,65),p(10512,71),federal(85,-73),federal(94,-11),
      cross('S 320th St')],2,12);
    street('28th Ave S',9747,9997,[cross('S 240th St',-61),p(9785,-78),p(9820,-84),p(9886,-82),
      p(9933,-64),cross('S 259th Pl',-56)]);
    street('26th Ave S',9997,10216,[cross('S 259th Pl',-56),p(10038,-54),star(-66,-59),
      star(-67,-21),star(-66,19),cross('S 272nd St',-63)],2,8);
    street('S 270th St',10140,10160,[star(-67,-16),star(-51,-13),star(-33,-3),star(-16.45,-3)]);
    // Peel off at the through-lane elevation. Only the bus ramp descends
    // to the retained station entrance, not both I-5 carriageways.
    const shoulder = (d,inset,h=0) => {
      const m = STAR_LAKE_EXIT+d, highway = expressway(route,at(m));
      return p(m,Math.abs(highway.offset)-highway.edge-inset,h-freewayDrop(route,at(m)));
    };
    const exit = (u,h=0) => shoulder(0,u*(LANE/2-.09)/roadHalfWidth(1)-1.2-LANE/2,h+.006);
    street('Star Lake freeway stop',STAR_LAKE_EXIT,10216,[exit(0),shoulder(8,-1.82,.012),
      shoulder(16,-.32,.016),shoulder(RAMP_TAPER,2.53,.021),p(10070,16.2,5.61),
      p(10100,16.6,2.72),star(16.8,-32,.55),star(16.8,-18),star(16.5,7),
      star(16.5,27),star(15.7,42),cross('S 272nd St',15.1,0)],1,0,{startEdge:exit,rampSide:-1});
    street('Military Rd neighborhood',10216,10322,[cross('S 272nd St',-63),cross('Military Rd S',-53),
      p(10280,-48),cross('S 288th St',-55)]);
    street('28th Ave S south',10322,10546,[cross('S 288th St',-55),p(10362,-45),p(10418,-47),
      p(10465,-51),p(10506,-54),cross('S 317th St',-63)]);
    street('21st Ave S',10546,10694,[cross('S 317th St',-63),federal(-67,-40),cross('S 319th Pl',-67),
      federal(-67,36),cross('S 320th St',-65)],2,9);
    street('S 317th St west',10546,10600,[cross('S 317th St',-63),federal(-98,-67),
      federal(-143,-61),federal(-176,-88),federal(-224,-86),federal(-243,-64),
      federal(-243,14),federal(-243,80)]);
    street('Pete von Reichbauer Way S',10546,10704,[federal(-143,-61),federal(-146,0),federal(-144,70)]);
    street('S 320th St west',10694,10708,[cross('S 320th St',-65),federal(-110,69),
      federal(-144,70),federal(-197,76),federal(-243,80),federal(-401,82),federal(-980,82)],4,12);
    street('South Commons',10694,10788,[federal(-144,70),federal(-142,114),federal(-135,141),
      federal(-89,145),federal(-45,143),federal(-38,127),federal(-38,69)]);
  } else {
    const tech = local(9210), park = local(9700), downtown = local(10105);
    const campus = campusEntrance(route);
    street('156th Ave NE',9124,9425,[campus(0),tech(-68,-32),tech(-66,13),foot(9262,-1),
      foot(9336,-1),p(9377,-61),foot(9425,-1)],4,10,{startEdge:campus});
    street('Microsoft Way',9262,9523,[foot(9262,1),foot(9336,1),p(9378,82),foot(9425,1),
      p(9464,81),p(9490,72),cross('W Lake Sammamish Pkwy NE')],2,9);
    turn('NE 60th St approach',9424,-1,1,[p(9431,-16.45),p(9439,-19),p(9445,-26),
      p(9447,-34),p(9447,-45),p(9446,-54),p(9445,-61)]);
    street('W Lake Sammamish Pkwy',9425,9523,[foot(9425,-1),p(9445,-61),p(9454,-59),p(9483,-59),
      p(9510,-64),cross('W Lake Sammamish Pkwy NE',-67)]);
    street('NE Marymoor Way',9523,9730,[cross('W Lake Sammamish Pkwy NE',-67),park(-66,-172,.27),
      park(-80,-176,2.31),park(-105,-158,2.31),park(-111,-134,.1),park(-108,-89),
      park(-100,-27),park(-99,17),park(-110,51),park(-122,74)],2,8);
    turn('173rd Ave NE',9688,-1,-1,[park(-16.45,-15,.06),park(-18,-20),park(-22,-24),
      park(-28,-25.6),park(-55,-25.6),park(-81,-25.6),park(-100,-27)]);
    turn('NE 70th St',9760,-1,1,[p(9763,-16.45,.06),park(-14.3,71),park(-17,77),
      park(-23,81),park(-31,82),park(-49,82),park(-71,84),park(-122,74)]);
    // The surface street below SR 520 stays in place when Orbit hides
    // the flyover. Share its whole western edge with the two-lane approach.
    const redmond = (u,h=0) => park(8,256+u,.13+h);
    street('176th Ave NE',9700,9890,[park(-100,-27),park(-86,20),park(-71,84),park(-50,161),
      park(-49,198),park(-41,225,1.4),park(-15,253,1.4),redmond(0)],2,8,
      {endEdge:(u,h)=>redmond(u*roadHalfWidth(4)/roadHalfWidth(2),h)});
    street('Redmond Way',9880,10105,[redmond(0),park(57,260,.14),park(124,266,.14),
      park(144,259),park(161,227),cross('170th Ave NE',-64),p(10004,-65),cross('166th Ave NE',-64)],
      4,11,{startEdge:redmond});
    // Avondale continues at grade after the twin ramps; keep its pavement
    // visible even when Orbit cuts away the elevated 520 interchange.
    const avondale = (u,h=0) => {
      const lane = Math.abs(u)-1.5, middle = 6.05-1.5*LANE;
      const shoulder = roadHalfWidth(3)-1.5*LANE;
      const x = middle+Math.min(3*LANE,Math.max(0,lane))+
        shoulder*(lane<0 ? Math.max(-1,lane) : Math.max(0,lane-3*LANE)/1.2);
      return park(57-Math.sign(u)*x,341,.1+h);
    };
    street('Avondale Rd NE',9700,10105,[avondale(0),park(57,370),park(60,512),park(68,975)],
      6,19,{startEdge:avondale,divided:true});
    street('NE 74th St',9948,10105,[cross('170th Ave NE',66),p(9990,61),downtown(65,-72),
      downtown(66,-33),cross('166th Ave NE',66)],2,9);
    street('NE 74th St west',10105,10234,[cross('166th Ave NE',66),downtown(68,46),
      downtown(67,92),downtown(54,119),downtown(33,128),downtown(16.45,129),
      downtown(-16.45,129),downtown(-55,129),downtown(-85,128)]);
    street('Cleveland St',10105,10215,[cross('166th Ave NE',-64),downtown(-64,48),
      downtown(-62,103),downtown(-85,128)]);
    street('164th Ave NE',10021,10256,[downtown(-85,128),downtown(-114,118),
      downtown(-126,96),downtown(-128,32),downtown(-131,-18),downtown(-133,-58),
      downtown(-123,-78),downtown(-94,-83),downtown(-65,-83)]);
  }
  return roads;
}

export function buildExtensionRoad(root,street) {
  const {name,points,lanes,speed,marker,startEdge,endEdge,divided,frontage,rampSide} = street;
  const {road,paths,traffic} = roadNetwork(root);
  const base = new Parts(root,bridge), apron = [], colors = [];
  let along = 0;
  road(name,points,lanes,{speed,marked:!!speed,samples:street.samples,frontage,divided,startEdge,endEdge,
    opening:(a,c,k)=>rampSide && (k===rampSide || along<9),
    onSpan(a,c,w,raised) {
      if (rampSide) {
        const [x,,z] = a(0), [u,,v] = c(0);
        const step = Math.hypot(u-x,v-z);
        along += step;
        const left = street.samples.length-along;
        if (rampSide<0 && left<2.8 && left+step>=2.8)
          base.beam(a(.35-w,.021),a(w-.35,.021),.39,.024,0xedeadf);
        for (const side of [-1,1]) {
          const outside = side===-rampSide, edge = side*(w-.35);
          if (along<(outside ? 10 : RAMP_TAPER) || left<3) continue;
          base.beam(a(edge,.018),c(edge,.018),.123,.021,outside ? 0xedeadf : 0xe5bb51);
          if (!outside && left>6) base.beam(a(side*w,.32),c(side*w,.32),.31,.71,0xb8bcb8);
        }
      }
      if (divided) base.beam(a(0,.44),c(0,.44),.49,.89,0xb8bcb8);
      if (raised && rampSide) {
        for (const u of [-w,w]) {
          const p = a(u,-.92), q = c(u,-.92), y = STREET_Y-.18;
          apron.push(...p,...q,q[0],y,q[2],...p,q[0],y,q[2],p[0],y,p[2]);
          colors.push(0x909591,0x909591);
        }
      }
      if (raised) return;
      // Fill to the lower, mapped ground on the outside of the verge.
      for (const k of [-1,1]) {
        const u = k*w;
        if (divided) base.beam(a(u,.34),c(u,.34),.31,.73,0xb8bcb8);
        apron.push(...a(u),...c(u),...c(u,-.71),...a(u),...c(u,-.71),...a(u,-.71));
        colors.push(0x858880,0x858880);
      }
  }});
  if (divided) for (let i=1; i<points.length-1; i++) {
    const [x,y,z] = points[i];
    if (y<2) continue;
    const [u,,v] = points[i-1], [a,,c] = points[i+1];
    const angle = Math.atan2(a-u,c-v);
    base.box(x,y-1.33,z,29,.83,1.6,0xa4a7a3,0,angle);
    for (const k of [-9,0,9])
      base.cyl(x+k*Math.cos(angle),y/2-1.42,z-k*Math.sin(angle),.79,y-.53,0xbabbba);
  }
  if (apron.length) surfaceFinish(faces(root,apron,colors).material,'concrete');
  base.finish();
  return {root,paths,vehicles:traffic(),marker};
}
