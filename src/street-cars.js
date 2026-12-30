import * as T from 'three';
import { PI, mix } from './gfx.js';
import { carArtwork as artwork, patch, roundedFace, vehicleTrim } from './vehicle-trim.js';

const rubber = 0x15191e, glass = 0x101923, alloy = 0xabb3bc, white = 0xfefefe;
export const windshield = [7,521,498,232], backlight = [519,521,498,232];
export const frontWindow = [4,770,504,181], rearWindow = [516,770,504,181];
const pickupRim = [1,1,510,510], nova = [1025,1,510,510], crossflow = [1537,1,510,510];
const headlamp = [1026,514,508,128], tailBlade = [1026,940,508,80];
const runningLight = [16,963,992,48], lowerLamp = [1538,942,508,76], rearBar = [1538,514,508,128];
const badge = [1912,658,124,124], letters = [1512,658,380,74];
const { smoothstep } = T.MathUtils;

// The window sill and the wheel wells need different samples along Z.
// Stitch adjacent rows without extending every arch segment up to the glass.
export function flank(k,rows) {
  const points = [], triangles = [];
  let previous = 0;
  for (const row of rows) {
    const start = points.length;
    points.push(...row);
    if (!start) continue;
    let a = previous, b = start;
    while (a+1<start || b+1<points.length) {
      const advanceTop = b+1===points.length || (a+1<start && points[a+1][2]<points[b+1][2]);
      triangles.push(a,b,advanceTop ? a+1 : b+1);
      if (advanceTop) a++;
      else b++;
    }
    previous = start;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  g.setIndex(k<0 ? triangles : triangles.reverse());
  g.computeVertexNormals();
  return g;
}

export function wheel(part,k,z,w,r,tile,{ near,distant },lipRadius = tile===pickupRim ? .563 : .704) {
  const angle = k*PI/2, segments = near ? 32 : distant ? 8 : 12;
  if (near) {
    const profile = [[.78,-.25],[.94,-.239],[1,-.203],[1,-.058],[.98,-.029],[.9,-.008],[.73,-.012]];
    const tire = new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*r,w+b)),segments);
    part(tire.rotateZ(-angle).translate(0,r,z),rubber,0,'tire');
    part(new T.CircleGeometry(r*.86,segments).rotateY(-angle).translate(k*(w-.25),r,z),rubber);
  } else if (!distant) {
    part(new T.CylinderGeometry(r,r,.24,segments,1,true).rotateZ(angle).translate(k*(w-.12),r,z),rubber);
  }
  const rim = new T.CircleGeometry(r*(near ? .875 : 1),segments);
  if (near && tile===crossflow) {
    rim.attributes.position.setZ(0,.019);
    rim.computeVertexNormals();
  }
  part(artwork(rim.rotateY(angle).translate(k*(w-.006),r,z),tile),white,.068);
  if (near) {
    const lip = new T.TorusGeometry(lipRadius*r,.005,4,segments);
    part(lip.rotateY(angle).translate(k*(w-.003),r,z),tile===crossflow ? 0x444954 : alloy,.11);
  }
}

// Local -Z is forward. Keep the same wheelbase, sill and glass contours
// when a car moves between the close and traffic batches.
export function streetCar({ part,box,shell,registration,body },kind,detail) {
  const { parked,near,distant } = detail, crossover = kind==='Tesla Model Y';
  const { tube } = vehicleTrim(part);
  const w = crossover ? .96 : .925, length = crossover ? 2.395 : 2.36, join = length-.43;
  const base = crossover ? .17 : .142, r = crossover ? .36 : .335, arch = r+.034;
  const axles = crossover ? [-1.486,1.404] : [-1.5,1.375];
  const rim = crossover ? crossflow : nova;
  const front = crossover ? -1.18 : -1.105, rear = crossover ? 1.894 : 1.654;
  const station = t => mix(front,rear,t);
  const rise = crossover ? .531 : .458;
  const floor = z => base+(crossover ? .102 : .074)*smoothstep(z,axles[1]+arch-.28,join);
  const belt = z => .898+(crossover ? .108 : 0)+.04*z+.013*z*z+
    .038*Math.exp(-4*(z-1.43)**2)-.3*Math.max(0,-z-1.51)**2;
  const width = (z,v) => w-.025+.027*Math.exp(-4*(Math.abs(z)-1.45)**2)-
    .083*(1-v)**5-.068*v**10+.012*Math.exp(-220*(v-.81)**2)-
    .038*Math.exp(-43*(v-.364-.056*z)**2)*(1-smoothstep(Math.abs(z),.68,1.33));
  const skin = (k,z,v,out=0) => [k*(width(z,v)+out),mix(floor(z),belt(z),v),z];
  const paint = (g,gloss=.105) => part(g,body,gloss);
  const trim = (g,tile,gloss) => part(artwork(g,tile),white,gloss);

  const ribs = distant ? [0,.29,.5,.69,1] : [0,.045,.29,.436,.471,.66,.776,.792,.925,1];
  const section = (from,to) => {
    const points = [from];
    for (const t of ribs) if (t>from && t<=to) {
      const a = points.at(-1), n = near ? Math.ceil((t-a)*24) : 1;
      for (let i=1; i<=n; i++) points.push(mix(a,t,i/n));
    }
    return points;
  };
  const span = section(0,1), shoulder = span.map(station);
  const deckSteps = near ? 8 : distant ? 1 : 2;
  const railSteps = near ? 2 : distant ? 0 : 1, glassSteps = near ? 20 : distant ? 4 : 8;
  const segments = glassSteps+2*railSteps;
  for (let i=1; i<=deckSteps; i++) {
    shoulder.unshift(mix(front,-join,i/deckSteps));
    shoulder.push(mix(rear,join,i/deckSteps));
  }

  // The lower edge follows the wheel wells. Above them the shoulder and
  // the crease below the windows run uninterrupted from nose to tail.
  const edge = [[-join,base]], steps = near ? 14 : 6;
  const rows = near ? [1,.969,.916,.86,.8,.729,.666,.49,.414,.358,.304,.21,.112,0] :
    distant ? [1,.66,0] : [1,.8,.66,.414,0];
  for (const z of axles) {
    if (distant) edge.push([z,base]);
    else {
      edge.push([z-arch-.015,base]);
      for (let i=0; i<=steps; i++)
        edge.push([z-arch*Math.cos(PI*i/steps),r+arch*Math.sin(PI*i/steps)]);
      edge.push([z+arch+.015,floor(z+arch+.015)]);
    }
    if (z<0) for (const p of near ? [-.94,-.64,-.27,.12,.48,.75,.94] : [0]) edge.push([p,base]);
  }
  edge.push([join,floor(join)]);
  if (!distant) box(0,base+.15,-.12,2*w-.51,.299,2*length-.78,rubber);
  for (const k of [-1,1]) {
    const panels = rows.map(t => {
      if (t>.8) return shoulder.map(z=>skin(k,z,t));
      return edge.map(([z,low]) => {
        const hem = (low-floor(z))/(belt(z)-floor(z));
        return skin(k,z,mix(hem,.8,t/.8));
      });
    });
    paint(flank(k,panels));
    for (const z of axles) {
      wheel(part,k,z,w+(distant ? .016 : -.014),r,rim,detail);
      if (distant) continue;
      const lip = (u,v) => {
        const radius = arch+v*(crossover ? .04 : .014);
        const p = z+k*radius*Math.cos(PI*u), y = r+radius*Math.sin(PI*u);
        return skin(k,p,(y-floor(p))/(belt(p)-floor(p)),.007);
      };
      if (near || crossover) part(patch(steps,1,lip),crossover ? 0x292b30 : body,.038);
      if (crossover) for (const end of [-1,1]) {
        part(patch(1,3,(u,v) => {
          const p = z+end*(arch+.015*(1-v)+.04*(end===k ? 1-u : u));
          return skin(k,p,v*(r-floor(p))/(belt(p)-floor(p)),.008);
        }),0x292b30,.038);
      }
      part(patch(steps,1,(u,v) => {
        const [x,y,p] = lip(u,0);
        return [x-k*.26*(1-v),y,p];
      }),rubber);
    }
    if (distant) continue;
    const mirror = front+.24, y = belt(mirror);
    tube([k*width(mirror,1),y,mirror-.065],[k*(w-.026),y+.053,mirror+.014],.028,rubber);
    const pod = g => g.rotateY(-k*.23).rotateZ(k*.12).translate(k*(w-.024),y+.086,mirror);
    paint(pod(shell([[-.043,.103,-.058,.069,.026],[.018,.123,-.098,.07,.041],
      [.065,.081,-.017,.063,.029]],near ? 3 : 1)));
    if (near) {
      part(pod(shell([[-.061,.088,-.026,.055,.023],[-.03,.117,-.074,.07,.029]],2)),rubber);
      part(pod(new T.CircleGeometry(1,18).scale(.1,.051,1).translate(0,.004,.074)),glass,.34);
    }
    if (crossover) {
      const molding = (start,end,height,steps) => part(patch(steps,near ? 3 : 1,(u,v) =>
        skin(k,mix(start,end,k<0 ? u : 1-u),height*v,.009)),0x22252a,.036);
      molding(-join,axles[0]-arch-.017,.073,1);
      molding(axles[0]+arch+.017,axles[1]-arch-.017,.126,near ? 8 : 3);
      molding(axles[1]+arch+.017,join,.12,2);
    }
    if (!near && !parked) continue;
    for (const [z,end] of [[front+.113,-1.064],[station(.453),.092],[station(.784),.892]]) {
      part(patch(1,near ? 14 : 6,(u,v) => skin(k,mix(z,end,(1-v)**1.45)-k*(u-.5)*.008,.068+.932*v,.005)),0x25272b);
      if (z<0) continue;
      part(patch(near ? 6 : 1,near ? 2 : 1,(u,v) => {
        const f = k<0 ? u : 1-u;
        return skin(k,z-.263+.193*f,.837+.012*f+(v-.5)*(.024+.023*f),.006);
      }),rubber,.055);
    }
    part(patch(2,1,(u,v) => skin(k,front+.031+(k<0 ? u : 1-u)*.113*v,.734+.073*v,.008)),rubber);
  }

  // One continuous fastback arch connects the windscreen, panoramic roof
  // and raked rear glass. The Model Y carries it farther over the hatch.
  const archHeight = t => rise*(2*t*(1-t)+.5*Math.sin(PI*t))*(crossover ? 1.09-.18*t : 1.15-.3*t);
  const pillar = (t,h) => width(station(t),1)-h*(.233+.15*h);
  const roof = (x,t) => [x*pillar(t,archHeight(t)),
    belt(station(t))+archHeight(t)+(1-x*x)*(.023+.2*t*(1-t)),station(t)+(.375*t-.212)*(1-x*x)];
  const quarterLift = t => (crossover ? .077 : .048)*Math.min(1,(1-t)/.075);
  const sill = t => quarterLift(t)*smoothstep(t,.792,.925)**2;
  const windowHeight = t => {
    const f = (t-.045)/.88;
    return Math.max(0,.909*archHeight(f))+quarterLift(t)*smoothstep(t,.59,.925);
  };
  const rail = t => distant ? 1 : .921-(crossover ? .071 : .156)*Math.max(0,(t-.64)/.36)**2;
  for (const k of [-1,1]) {
    const side = (a,b,upper=false) => {
      const points = section(a,b);
      if (k>0) points.reverse();
      return patch(points.length-1,near ? 3 : 1,(u,v,i) => {
        const t = points[i], z = station(t);
        const h = distant ? archHeight(t)*v : upper ? mix(windowHeight(t),archHeight(t),v) : mix(sill(t),windowHeight(t),v);
        return [k*pillar(t,h),belt(z)+h,z];
      });
    };
    if (distant) part(side(0,1),glass,.21);
    else {
      paint(side(0,1,true));
      trim(side(.045,.436),frontWindow,.194);
      part(side(.436,.471),rubber,.095);
      trim(side(.471,.776),rearWindow,.18);
      part(side(.776,.792),rubber,.084);
      part(side(.792,.925),glass,.18);
      const quarter = section(.792,1);
      if (k>0) quarter.reverse();
      paint(patch(quarter.length-1,1,(u,v,i) => {
        const t = quarter[i], h = sill(t)*v;
        return [k*pillar(t,h),belt(station(t))+h,station(t)];
      }));
      if (near) {
        const window = section(.045,.925);
        if (k>0) window.reverse();
        for (const upper of [false,true]) part(patch(window.length-1,1,(u,v,i) => {
          const t = window[i], height = windowHeight(t), lip = Math.min(.014,(height-sill(t))/2);
          const h = (upper ? height-lip : sill(t))+v*lip;
          return [k*(pillar(t,h)+.004),belt(station(t))+h,station(t)];
        }),rubber,.066);
      }
      paint(patch(railSteps,span.length-1,(u,v,i,j) => {
        const t = span[j];
        return roof(k*mix(rail(t),1,k>0 ? u : 1-u),t);
      }));
    }
  }
  const top = (a,b) => {
    const points = section(a,b);
    return patch(glassSteps,points.length-1,(u,v,i,j) => {
      const t = points[j];
      return roof((2*u-1)*rail(t),t);
    });
  };
  if (distant) part(top(0,1),glass,.21);
  else {
    const [x,y,w,h] = windshield;
    trim(top(0,.29),[x+w,y+h,-w,-h],.203);
    part(top(.29,.66),glass,.171);
    trim(top(.66,1),backlight,.211);
  }

  // Wrap lamps and intakes over the same rounded corners as the bumpers.
  for (const k of [-1,1]) {
    const nose = k<0, drop = nose ? (crossover ? -.078 : -.13) : .026, bottom = floor(k*join);
    const bumper = (u,v,out=0) => {
      const angle = u*PI/2, c = Math.cos(angle);
      const round = c*(1+(crossover ? .34 : .14)*(1-c*c));
      let cut;
      if (nose) cut = .094*(1-v)**5+(crossover ? .052 : .135)*v**7;
      else if (crossover) cut = .13*(1-v)**7+.063*smoothstep(v,.41,.91)-.048*smoothstep(v,.916,1);
      else {
        const pocket = (1-smoothstep(Math.abs(u),.146,.275))*smoothstep(v,.359,.413)*(1-smoothstep(v,.664,.73));
        cut = .141*(1-v)**8+.068*smoothstep(v,.304,.36)+.055*pocket-.058*smoothstep(v,.917,1);
      }
      return [Math.sin(angle)*(width(k*join,v)+out),mix(bottom,belt(k*join)+drop*c*c,v),
        k*(join+(.43-cut)*round+out*c)];
    };
    const face = patch(segments,rows.length-1,(u,v,i,j) => bumper(k*(2*u-1),rows[j]));
    // Match the glass and both roof rails exactly at one end of the
    // hood/trunk, then fan out to the rolled bumper at the other.
    const split = glassSteps/segments, pane = rail(nose ? 0 : 1);
    const deck = (u,v) => {
      const start = distant ? u : Math.abs(u)<=split ? u*pane/split :
        Math.sign(u)*mix(pane,1,(Math.abs(u)-split)/(1-split));
      const x = mix(start,Math.sin(u*PI/2),v);
      const z = mix(nose ? front : rear,k*join,v);
      const ridge = Math.exp(-68*(Math.abs(x)-.656)**2);
      const crown = mix(.023,drop,v)+(nose ? .114+.146*ridge : -.064)*v*(1-v);
      return [x*width(z,1),belt(z)+(1-x*x)*crown,
        mix(roof(start,nose ? 0 : 1)[2],bumper(u,1)[2],v)];
    };
    const lid = patch(segments,deckSteps,(u,v) => deck(-k*(2*u-1),v));
    if (nose) {
      // Blend the rolled nose into the hood, but leave the hatch lip sharp.
      const a = face.attributes.normal, b = lid.attributes.normal, n = new T.Vector3();
      for (let i=0; i<=segments; i++) {
        const j = segments-i;
        n.set(a.getX(i)+b.getX(j),a.getY(i)+b.getY(j),a.getZ(i)+b.getZ(j)).normalize();
        a.setXYZ(i,n.x,n.y,n.z);
        b.setXYZ(j,n.x,n.y,n.z);
      }
    }
    paint(face);
    paint(lid);
    const inset = near ? .009 : .018;
    const height = crossover ? (nose ? .446 : .472) : nose ? .394 : .697;
    const plate = (height-bottom)/(belt(k*join)+drop-bottom);
    registration(k,height,bumper(0,plate,crossover && !nose && !distant ? inset+.013 : .014)[2]);
    if (crossover) {
      // Juniper has a single running light above separate, low-mounted
      // projectors. At the back the light reflects off the liftgate panel.
      const bar = patch(segments,near ? 3 : 1,(u,v) => {
        const x = 2*u-1, edge = smoothstep(Math.abs(x),.38,.91);
        const y = nose ? .951+.013*edge-(1-v)*(.054+.025*edge) : .797+.149*v;
        if (distant) {
          // Pin the strip to the coarser bumper facets rather than tracing
          // a curve outside them.
          const p = bumper(k*x,1), q = bumper(k*x,rows[1]);
          return p.map((value,i) => mix(value,q[i],(1-y)/(1-rows[1]))+(i===2 ? k*.006 : 0));
        }
        return bumper(k*x*(nose ? .82+.045*v : .871+.088*v),y,inset);
      });
      trim(bar,nose ? runningLight : rearBar,parked ? .044 : nose ? -.76 : -.53);
    }
    if (!distant) {
      if (crossover) part(patch(segments,near ? 4 : 1,(u,v) => {
        const x = 2*u-1;
        const top = nose ? .073 : .395-.275*smoothstep(Math.abs(x),.44,.818);
        return bumper(k*x,v*top,inset);
      }),0x22252a,.036);
      if (nose) {
        const intake = (u,v,out=inset) => {
          const x = 2*u-1;
          const span = crossover ? .464-.09*v : .595-.064*v**2;
          const high = crossover ? .281 : .218-.067*x**6;
          return bumper(-x*span,mix(crossover ? .068 : .051,high,v),out);
        };
        part(patch(segments,near ? 4 : 1,(u,v)=>intake(u,v)),0x0b0e12);
        if (near && crossover) {
          for (const row of [.23,.46,.69])
            part(patch(18,1,(u,v)=>intake(u,row+v*.056,.015)),0x515762,.051);
          box(0,.348,-length-.006,.053,.034,.026,rubber);
        }
      } else if (!crossover) part(patch(segments,near ? 3 : 1,(u,v) => {
        const x = 2*u-1;
        return bumper(x*(.868-.194*v),v*(.163-.047*x*x),inset);
      }),rubber,.026);
    }
    for (const side of [-1,1]) {
      if (!crossover || nose && !distant) {
        const tile = crossover ? lowerLamp : nose ? headlamp : tailBlade;
        const lamp = patch(near ? 12 : distant ? 2 : 4,near ? 4 : 1,(u,v) => {
          const t = side===k ? u : 1-u;
          if (crossover) return bumper(side*(.414+.33*t+.065*(1-v)*(1-t)),
            .538+.012*t+v*(.077+.047*t),inset);
          if (!nose) return bumper(side*(.198+.674*t+.089*v*t),
            .744+.029*t+.161*v,inset);
          const sweep = Math.sin(PI*t);
          return bumper(side*(.302+.533*t+.078*v),.761+.055*t-.037*sweep+
            v*(.033+.112*t+.105*sweep),inset);
        });
        const [x,y,dx,dy] = tile;
        trim(lamp,side===k ? tile : [x+dx,y,-dx,dy],parked ? .042 : crossover ? -.24 : -.69);
      }
      if (!near) continue;
      if (nose && crossover) part(patch(1,6,(u,v) =>
        bumper(side*(.693+.049*v)-(u-.5)*(.026-.014*v),.153+.514*v,.011)),rubber);
      if (!nose) part(patch(6,2,(u,v) => {
        const t = side===k ? u : 1-u;
        return bumper(side*(crossover ? .281+.157*t : .462+.172*t),
          (crossover ? .308 : .081)+.034*v,.017);
      }),0xc21b26,-.29);
      part(patch(1,10,(u,v) => {
        const p = deck(side*mix(.718,nose ? .378 : .564,v)-k*(u-.5)*.005,v);
        p[1] += .004;
        return p;
      }),0x383b41);
      if (!nose) part(patch(1,12,(u,v) => bumper(side*(.537-.143*(1-v)**3)+(u-.5)*.005,
        .354+v*(crossover ? .437 : .388),.007)),0x30363b);
    }
    if (near && !crossover) {
      if (nose) part(patch(18,1,(u,v) => bumper((1-2*u)*.308,.77+.008*v,.01)),0x454546);
      else {
        part(patch(18,1,(u,v) => bumper((2*u-1)*.394,.346+.009*v,.011)),rubber);
        box(0,height+.097,bumper(0,.695)[2]+.004,.107,.022,.025,rubber);
      }
      trim(patch(8,2,(u,v) => bumper(k*(2*u-1)*(nose ? .035 : .193),
        (nose ? .837 : .858)+v*(nose ? .144 : .057),.008)),nose ? badge : letters,.129);
    }
  }
  return axles;
}

const enamel = 0xeef0ef, amber = 0xff9c17, belt = 1.313;
const stripe = [1028,842,1012,82], oval = [1912,784,124,50];

// The SuperCab bends inward at the roof. Use the same corners for the
// windshield, both door frames and the domed roof so there are no open seams.
function pickupCab({ part,box,shell }) {
  const { tube } = vehicleTrim(part);
  const width = t => .954-.057*t-.082*t**7+.009*Math.sin(PI*t);
  const height = t => mix(belt,1.976,t);
  const edge = (k,x,t) => k<0 ?
    -1.599+.555*t+.163*t**8-.093*(1-x**10)-.049*(1-x*x) :
    .501-.056*t-.104*t**8+.081*(1-x**9);
  const end = (k,x,t,d=0) => [x*width(t),height(t),edge(k,Math.abs(x),t)+k*d];
  for (const k of [-1,1]) {
    part(patch(32,18,(u,v) => end(k,k*(2*u-1),v)),enamel,.091);
    const pane = patch(24,12,(u,v) => {
      const t = k<0 ? .188+v*.749 : .089+v*.784;
      const x = k*(2*u-1)*(.93-.017*v-.044*(2*v-1)**10);
      return end(k,x,t,.011);
    });
    part(artwork(pane,k<0 ? windshield : backlight),white,.194);
    const side = (t,z,d=0) => [k*(width(t)+d),height(t),z];
    part(patch(4,18,(u,v) => side(v,mix(edge(-1,1,v),edge(1,1,v),k<0 ? u : 1-u))),enamel,.086);
    // The front window drops down a step beside the towing mirror.
    for (const rear of [false,true]) {
      const pane = patch(20,10,(u,v) => {
        const f = k<0 ? u : 1-u;
        const t = mix(rear ? .121 : .035+.086*smoothstep(f,.191,.291),.911,v);
        const fillet = .027*(1-v)**9+.061*v**9;
        const a = rear ? -.125 : edge(-1,1,t)+.088;
        const b = rear ? edge(1,1,t)-.112 : -.227-.033*t;
        return side(t,mix(rear ? a : a+fillet,rear ? b-fillet : b,f),.009);
      });
      part(artwork(pane,rear ? rearWindow : frontWindow),rear ? 0x929aa0 : white,rear ? .122 : .175);
    }
    part(patch(1,10,(u,v) => {
      const t = .121+.79*v;
      return side(t,mix(-.231-.033*t,-.122,k<0 ? u : 1-u),.008);
    }),rubber,.048);
    tube(end(-1,k*.811,.209,.032),end(-1,k*.092,.238,.032),.014,rubber);
    tube(end(-1,k*.65,.181,.038),end(-1,k*.361,.227,.029),.009,rubber);
    for (const y of [1.421,1.515])
      tube([k*.91,y,-1.391],[k*1.222,y,-1.442],.032,rubber);
    const mirror = shell([[1.353,.071,-1.494,-1.397,.045],[1.399,.106,-1.532,-1.373,.062],
      [1.663,.105,-1.539,-1.372,.063],[1.718,.076,-1.489,-1.39,.044]]);
    part(mirror.translate(k*1.229,0,0),rubber,.089);
    for (const [y,h] of [[1.426,.078],[1.59,.206]])
      roundedFace(part,.176,h,.021,k*1.229,y,-1.366,0x93a0a9,.32,0,.018);
    roundedFace(part,.14,.038,.014,k*1.229,1.47,-1.54,amber,-.36,PI,.018);
    box(k*.506,2.031,-.485,.114,.066,.173,rubber);
  }
  part(patch(32,12,(u,v) => {
    const x = 2*u-1;
    return [x*width(1),height(1)+.068*(1-x**4)*(1-(2*v-1)**4),
      mix(edge(1,Math.abs(x),1),edge(-1,Math.abs(x),1),v)];
  }),enamel,.098);
  part(shell([[2.051,.697,-.607,-.353,.057],[2.082,.71,-.621,-.34,.081]]),rubber);
  part(shell([[2.081,.698,-.612,-.351,.071],[2.137,.691,-.601,-.366,.076],
    [2.149,.668,-.577,-.388,.063]]),0xc0c5c4,.145);
  for (let i=-5; i<=5; i++) for (const k of [-1,1])
    box(i*.116,2.112,-.482+k*.127,.104,.044,.012,i%3 ? amber : 0xffde95,-.94);
  for (const x of [-.648,-.147,0,.147,.648])
    part(new T.SphereGeometry(1,12,6).scale(.042,.024,.068)
      .translate(x,2.008-.012*Math.abs(x),-.861),amber,-.68);
}

function responseBed({ part,box,shell }) {
  const { tube } = vehicleTrim(part);
  // Keep the liner recessed. The fuel jugs and nested cones stand in
  // racks below the bed rails, rather than sitting on a solid deck.
  box(0,.864,1.791,1.781,.052,2.476,rubber);
  box(0,1.064,.594,1.812,.498,.104,rubber);
  box(0,1.072,2.926,1.78,.481,.112,0x30363b);
  for (let i=-8; i<=8; i++) box(i*.097,.893,1.818,.041,.028,2.327,0x353a40);
  for (const k of [-1,1]) {
    box(k*.884,1.061,1.742,.114,.503,2.387,0x363b3e);
    box(k*.898,belt+.008,1.724,.141,.036,2.373,rubber);
    tube([k*.791,1.283,.711],[k*.791,1.283,2.897],.024,alloy);
  }
  part(shell([[.902,.786,.667,1.489,.049],[1.412,.808,.649,1.504,.071]]),alloy,.096);
  part(shell([[1.407,.824,.634,1.519,.06],[1.461,.814,.643,1.502,.059]]),0x737d84,.122);
  for (const k of [-1,1]) {
    box(k*.533,1.33,1.513,.168,.086,.017,rubber);
    box(k*.533,1.335,1.527,.107,.037,.016,alloy,.146);
  }
  for (const x of [-.456,0,.456]) {
    for (let i=0; i<4; i++)
      roundedFace(part,.424,.424,.052,x,1.246,2.185+.058*i,rubber,.026,0,.047);
    box(x,.96,1.952,.427,.137,.846,0x363c42);
    for (const [a,b,c] of [[0,.24,0xeb5412],[.24,.41,white],[.41,.72,0xff6a1c]]) {
      const cone = new T.CylinderGeometry(.034+a*.178,.034+b*.178,b-a,18);
      part(cone.rotateX(-PI/2).translate(x,1.246,1.501+(a+b)/2),c,.038);
    }
  }
  for (const z of [2.469,2.844])
    tube([-.823,1.219,z],[.823,1.219,z],.022,alloy);
  for (let i=-3; i<=3; i++) {
    const x = i*.224, z = 2.657;
    part(shell([[.895,.084,z-.111,z+.106,.033],[1.324,.104,z-.129,z+.127,.044],
      [1.376,.093,z-.116,z+.092,.048],[1.419,.042,z-.103,z-.016,.04]],3)
      .translate(x,0,0),0xe1e2dc,.04);
    part(new T.CylinderGeometry(.035,.035,.039,12).translate(x,1.433,z-.059),i%3 ? 0xf35a14 : rubber);
    tube([x,1.365,z+.09],[x,1.418,z+.069],.014,white);
    tube([x,1.418,z+.069],[x,1.411,z-.029],.014,white);
  }
}

// Long-bed, single-rear-wheel response pickup. The wraps follow the
// stamped panels all the way around the lights and over both wheel arches.
export function incidentTruck(model) {
  const { part,box,shell,registration } = model, { tube } = vehicleTrim(part);
  const axles = [-2.25,1.92], tire = .423, arch = .487, corner = 2.892;
  const levels = [belt,1.289,1.257,1.211,1.137,1.059,.997,.949,.87,.769,.674,.642,.622,.568,.512,.47,tire];
  const axleDistance = z => Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
  const width = (z,y) => {
    const d = Math.hypot(axleDistance(z),y-tire);
    const flare = .054*(1-smoothstep(d,arch,.676));
    return .979+flare-.025*((y-.961)/.48)**2-.012*smoothstep(y,1.237,belt)
      -.068*(1-smoothstep(y,tire,.557))+.018*Math.exp(-692*(y-.615)**2);
  };
  const face = (k,x,y,out=0) => {
    const turn = Math.max(0,(Math.abs(x)-.75)*4);
    const inset = .031*(1-smoothstep(y,tire,.589))+.02*smoothstep(y,1.253,belt);
    const reach = (.18-inset)*Math.sqrt(1-turn*turn)+.04*(1-x*x);
    return [x*(width(k*corner,y)+out),y,k*(corner+reach+out*(1-x**6))];
  };
  const shoulders = [-corner,-2.822];
  for (const z of axles) {
    for (let i=0; i<=24; i++) shoulders.push(z-arch*Math.cos(i*PI/24));
    if (z<0) shoulders.push(-1.703,-1.6,-1.39,-1.03,-.61,-.18,.2,.508,.561,.631,.857,1.12,1.337);
  }
  shoulders.push(2.512,2.719,corner);
  box(0,.632,0,1.396,.424,5.963,rubber);
  box(0,belt-.041,-.521,2*width(0,belt),.082,2.196,enamel,.082);
  part(patch(36,2,(u,v) => {
    const [x,y,z] = face(1,Math.sin(PI*(u-.5)),belt);
    return [x,y+.009*Math.sin(v*PI),mix(z,2.869,v)];
  }),enamel,.109);
  for (const k of [-1,1]) {
    const angle = k*PI/2;
    const side = (z,y,d=0) => [k*(width(z,y)+d),y,z];
    part(patch(shoulders.length-1,levels.length-1,(u,v,i,j) => {
      const z = k<0 ? shoulders[i] : shoulders.at(-1-i);
      const offset = axleDistance(z);
      const lip = Math.sqrt(Math.max(0,arch*arch-offset*offset));
      const y = levels[j];
      return side(z,y+lip*Math.max(0,(.997-y)/(.997-tire)));
    }),enamel,.087);
    part(patch(36,levels.length-1,(u,v,i,j)=>face(k,k*Math.sin(PI*(u-.5)),levels[j])),enamel,.081);
    for (const z of axles) {
      wheel(part,k,z,1.001,tire,pickupRim,{near:true});
      const rim = (u,r) => side(z+k*r*Math.cos(PI*u),tire+r*Math.sin(PI*u),.004);
      part(patch(24,5,(u,v) => {
        const p = rim(u,arch-.012+.096*v);
        p[0] += k*.016*Math.sin(PI*v);
        return p;
      }),enamel,.121);
      part(patch(24,1,(u,v) => {
        const [x,y,s] = rim(u,arch-.012);
        return [mix(k*.701,x,v),y,s];
      }),rubber);
      box(k*.861,.325,z+.494,.305,.362,.027,rubber);
      part(new T.CylinderGeometry(.052,.065,.048,16).rotateZ(-angle).translate(k*1.01,tire,z),0x30363b,.081);
      part(new T.CylinderGeometry(.037,.043,.015,16).rotateZ(-angle).translate(k*1.037,tire,z),alloy,.134);
      for (let i=0; i<8; i++) {
        const a = i*PI/4;
        part(new T.CylinderGeometry(.013,.017,.03,6).rotateZ(-angle)
          .translate(k*1.003,tire+.081*Math.cos(a),z+.081*Math.sin(a)),alloy,.148);
      }
    }
    const wrap = (a,b,low,high,tile) => {
      const g = patch(20,6,(u,v)=>side(mix(a,b,k<0 ? u : 1-u),mix(low,high,v),.009));
      part(artwork(g,tile),white,-.109);
    };
    wrap(-1.377,-.37,.728,1.063,[1028,658,472,168]);
    wrap(.617,1.269,.687,.833,[1512,748,366,78]);
    wrap(.561,2.774,1.087,1.277,stripe);
    for (const [h,c] of [[1.18,0xf15c1e],[1.215,0x008775],[1.248,0x2276a8]])
      part(patch(24,1,(u,v)=>side(mix(-2.87,.532,k<0 ? u : 1-u),h+.033*v,.007)),c,.039);
    for (const z of [-1.572,-.178,.54]) {
      const gap = z>0 ? .016 : .009;
      part(patch(1,levels.length-1,(u,v,i,j)=>side(z-k*(u-.5)*gap,levels[j],.013)),0x363b40);
    }
    wrap(-1.756,-1.64,.878,1.216,[931,3,88,238]);
    roundedFace(part,.215,.077,.025,k*.998,1.113,-.364,rubber,.043,angle,.026);
    box(k*1.006,1.118,-.364,.019,.015,.158,0x646b70,.089);
    part(shell([[.301,.072,-1.603,.786,.069],[.337,.105,-1.642,.827,.104],
      [.38,.087,-1.621,.804,.078]]).translate(k*.977,0,0),rubber,.035);
    for (const z of [-1.316,-.235,.466]) box(k*.889,.398,z,.205,.148,.088,0x373c40);
    for (let i=0; i<4; i++) tube([k*(.932+i*.029),.381,-1.504],[k*(.932+i*.029),.381,.671],.006,0x666c70);
    const lamp = (end,lo,hi,inside,tile) => {
      const g = patch(20,8,(u,v) => {
        const f = k===end ? u : 1-u;
        const y = mix(lo,hi,v)+(.5-v)*.042*(2*f-1)**10;
        if (f>.8) return side(end*(corner-.62*(f-.8)),y,.014);
        const x = mix(inside,1,Math.sin(f*PI/.8/2));
        return face(end,k*x,y,.014);
      });
      const [x,y,w,h] = tile;
      part(artwork(g,k===end ? tile : [x+w,y,-w,h]),white,end<0 ? -.33 : -.46);
    };
    lamp(-1,.681,1.218,.667,[514,2,239,247]);
    lamp(1,.601,1.268,.797,[761,2,161,247]);
  }

  const hood = (x,v) => {
    const z = mix(-1.543-.027*(1-x*x),face(-1,x,belt)[2],v);
    const ridge = .032*Math.exp(-91*(Math.abs(x)-.593)**2);
    const rise = (.126-.047*v+ridge)*Math.sqrt(1-v**10);
    return [x*width(z,belt),belt+(1-x**6)*rise,z];
  };
  part(patch(36,20,(u,v)=>hood(Math.sin(PI*(u-.5)),v)),enamel,.108);
  for (const k of [-1,1]) {
    part(patch(1,18,(u,v) => {
      const p = hood(k*(.85-.099*v)+(u-.5)*.009,v);
      p[1] += .004;
      return p;
    }),0x62696d);
  }
  const badge = (k,tile,x,y,w,h,offset=.012) =>
    part(artwork(patch(12,4,(u,v)=>face(k,x+k*w*(u-.5),y+h*(v-.5),offset)),tile),white,-.1);
  badge(-1,[514,329,508,181],0,.955,1.356,.59);
  badge(-1,[515,255,350,66],0,1.279,.62,.056);
  for (const y of [.861,1.041]) {
    part(patch(24,4,(u,v)=>face(-1,(1-2*u)*.671,y+.082*(v-.5),.021+.011*Math.sin(PI*v))),alloy,.192);
  }
  badge(-1,oval,0,.961,.297,.121,.042);
  part(shell([[.319,.861,-3.166,-2.851,.154],[.437,.998,-3.226,-2.814,.167],
    [.609,1.009,-3.219,-2.798,.16],[.69,.948,-3.132,-2.828,.136]],6),alloy,.17);
  part(shell([[.314,.843,-3.419,-3.292,.055],[.357,.944,-3.453,-3.282,.081],
    [.442,.997,-3.471,-3.249,.106],[.635,1.003,-3.463,-3.253,.102],
    [.678,.984,-3.448,-3.266,.089]],6),0x262b31,.044);
  part(shell([[.664,1.003,-3.464,-3.24,.108],[.692,1.013,-3.477,-3.234,.117],
    [.713,.997,-3.462,-3.246,.096]]),0x747e86,.137);
  for (const k of [-1,1]) {
    tube([k*.628,.473,-3.182],[k*.628,.574,-3.351],.068,rubber);
    roundedFace(part,.112,.42,.031,k*.811,.545,-3.501,rubber,.044,PI,.094);
    for (const y of [.391,.684])
      part(new T.CircleGeometry(.012,8).rotateY(PI).translate(k*.811,y,-3.504),alloy,.125);
    for (const y of [.413,.521,.625])
      tube([k*.216,y,-3.473],[k*.751,y,-3.473],.007,0x4a5055);
  }
  registration(-1,.524,-3.486);

  // On the actual IRT tailgate the two slogans flank the oval, the
  // orange stripe is below it and the green agency mark is at the foot.
  roundedFace(part,.488,.109,.039,0,1.211,3.121,rubber,.061,0,.055);
  roundedFace(part,.263,.039,.014,0,1.209,3.127,0x484e53,.075);
  badge(1,[1512,748,349,38],-.457,1.081,.546,.061);
  badge(1,[1512,787,349,38],.457,1.081,.546,.061);
  badge(1,oval,0,1.008,.248,.105,.023);
  badge(1,stripe,0,.869,1.499,.124);
  badge(1,[1028,658,472,124],0,.695,.581,.143);
  // Stepped bumper with the plate recessed between the two tread pads.
  part(shell([[.298,.846,2.994,3.191,.086],[.351,.947,2.905,3.226,.127],
    [.371,.968,2.894,3.214,.121]],6),0x393e42,.085);
  roundedFace(part,.632,.218,.037,0,.462,3.151,rubber,.051,0,.121);
  registration(1,.47,3.166);
  for (const k of [-1,1]) {
    part(shell([[.342,.294,2.954,3.212,.098],[.384,.348,2.894,3.241,.102],
      [.529,.39,2.879,3.238,.089],[.561,.375,2.931,3.212,.078]],6)
      .translate(k*.616,0,0),0x44494c,.085);
    part(shell([[.549,.369,2.959,3.224,.078],[.578,.359,2.97,3.217,.073]])
      .translate(k*.616,0,0),rubber,.041);
    roundedFace(part,.138,.045,.021,k*.602,.688,3.118,rubber,.051,0,.033);
    roundedFace(part,.114,.024,.009,k*.602,.689,3.123,alloy,-.13);
    part(patch(1,10,(u,v)=>face(1,k*.787+(u-.5)*.009,.567+v*.732,.018)),rubber);
    for (let i=0;i<15;i++) box(k*(.302+i*.04),.583,3.128,.019,.008,.135,0x202327);
    part(new T.TorusGeometry(.047,.011,6,16).translate(k*.108,.26,3.238),rubber);
  }
  box(0,.253,3.208,.089,.086,.444,rubber);
  part(new T.CylinderGeometry(.027,.044,.051,12).translate(0,.311,3.393),alloy,.17);
  part(new T.SphereGeometry(.034,12,8).translate(0,.352,3.393),alloy,.237);
  pickupCab(model);
  responseBed(model);
  return axles;
}
