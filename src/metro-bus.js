import * as T from 'three';
import { PI } from './gfx.js';

// XE40, in meters. The curb doors face +X and the front faces -Z.
export const busAxles = [-3.71, 3.49];
const gold = 0xffa500, rubber = 0x1c1d20, black = 0x282b30;
const alloy = 0xb4b9bc, amber = 0xff9813, white = 0xfefefe;
const logo = [641,1,373,143], display = [3,4,616,87], vent = [677,652,339,197];
const panes = [[513,390,253,243], [769,390,254,243]];

function artwork(g, [x,y,w,h]) {
  const uv = g.attributes.uv.clone();
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x+w*uv.getX(i))/1024, 1-(y+h*(1-uv.getY(i)))/1024);
  return g.setAttribute('uv1', uv);
}

export function metroBus({ part, box, shell, registration, body }) {
  const panel = (rect,x,y,z,w,h,angle,gloss = 0) =>
    part(artwork(new T.PlaneGeometry(w,h).rotateY(angle).translate(x,y,z),rect), white, gloss);
  const number = (x,y,z,width,angle) => {
    for (let i=0; i<4; i++) {
      const d = (i-1.5)*width/4;
      panel([97+48*i,960,46,63],x+d*Math.cos(angle),y,z-d*Math.sin(angle),width/4,width*.42,angle,-.44);
    }
  };
  const tube = (a,c,r,color) => {
    const v = new T.Vector3(...c).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(r,r,v.length(),6,1,true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    part(g.translate(...a.map((p,i) => (p+c[i])/2)),color,.08);
  };
  box(0,.62,0,1.96,.77,11.92,rubber);
  part(shell([[.26,1.24,-6.1,-5.47,.17],[.93,1.29,-6.12,-5.47,.17],
    [1.19,1.29,-6.1,-5.47,.17]]),gold,.05);
  part(shell([[.34,1.25,5.47,6.05,.13],[1.18,1.29,5.47,6.1,.14]]),gold,.05);
  part(shell([[.985,1.294,-6.123,6.103,.16],[1.09,1.294,-6.123,6.103,.16]]),black);
  part(shell([[1.083,1.293,-6.13,6.095,.16],[1.253,1.293,-6.13,6.095,.18],
    [1.319,1.293,-6.086,6.095,.235],[2.45,1.293,-5.977,6.095,.237],
    [2.795,1.288,-5.895,6.06,.247],[2.921,1.271,-5.805,6.01,.25],
    [3.018,1.22,-5.633,5.955,.26],[3.052,1.161,-5.48,5.91,.31]]),body,.072);

  // The passenger sill steps up over the rear wheel and battery bay.
  for (const k of [-1,1]) {
    const angle = k*PI/2;
    const side = (rect,z,y,w,h,gloss = 0,offset = 1.307) =>
      panel(rect,k*offset,y,z,w,h,angle,gloss);
    const skin = points => new T.ShapeGeometry(new T.Shape(points.map(([z,y]) =>
      new T.Vector2(-k*z,y)))).rotateY(angle).translate(k*1.296,0,0);
    const skirt = [[-5.955,.247]];
    for (const z of busAxles) {
      skirt.push([z-.56,.247]);
      for (let j=0; j<=16; j++) {
        const a = j*PI/16;
        skirt.push([z-.56*Math.cos(a),.504+.56*Math.sin(a)]);
      }
      skirt.push([z+.56,.247]);
      // The drive axle has a deep dished rim; the front hub sits proud.
      const rear = z > 0;
      const wheel = (outline, color, gloss) => {
        const g = new T.LatheGeometry(outline.map(p => new T.Vector2(...p)),24);
        part(g.rotateZ(-angle).translate(0,.504,z),color,gloss);
      };
      wheel([[.46,.939],[.504,.978],[.504,1.222],[.477,1.26],[.414,1.275],
        [.338,1.264],[.308,1.238]],0x282829,.011);
      const hub = rear ? 1.128 : 1.296;
      wheel([[.317,1.246],[.312,1.269],[.298,1.272],[.284,1.25],[.261,hub]],alloy,.12);
      const face = new T.CircleGeometry(.264,24).rotateY(angle).translate(k*hub,.504,z);
      part(artwork(face,[185,657,234,234]),rear ? 0x96989a : 0xb1b2b2,.066);
      const cap = new T.CylinderGeometry(.059,.081,.036,12).rotateZ(-angle);
      part(cap.translate(k*(hub+.015),.504,z),0x34363b,.038);
      const seam = new T.RingGeometry(.406,.413,24);
      part(seam.rotateY(angle).translate(k*1.276,.504,z),rubber);
      const arch = new T.RingGeometry(.536,.601,20,1,0,PI);
      part(arch.rotateY(angle).translate(k*1.315,.504,z),0x505255,.03);
      for (const d of [-1,1]) {
        box(k*1.3,.376,z+d*.569,.031,.26,.049,black);
        box(k*1.305,1.043,z+d*.663,.024,.041,.103,amber,-.22);
      }
      box(k*1.122,.191,z+.573,.328,.242,.022,rubber);
    }
    skirt.push([5.96,.36],[5.96,1.19],[-5.955,1.19]);
    part(skin(skirt),gold,.018);
    part(skin([[-5.955,.988],[4.83,.988],[5.11,.957],[5.32,.881],[5.54,.752],[5.69,.634],[5.96,.36],
      [5.96,1.193],[-5.955,1.193]]).translate(k*.005,0,0),black);
    part(skin([[5.05,1.2],[5.41,1.26],[5.66,1.366],[5.84,1.517],[5.96,1.78],[5.96,1.19]])
      .translate(k*.006,0,0),0xda262d);
    box(k*1.297,2.482,.085,.019,.021,11.74,body);
    box(k*1.299,.26,.015,.017,.039,5.88,black);
    const bays = [[-4.36,-3.02],[-2.96,-1.06],[-1,.85],[2.45,4.02],[4.08,5.62]];
    if (k < 0) bays.push([-5.72,-4.42],[.91,2.39]);
    for (const [i,[a,b]] of bays.entries()) {
      const height = a > 2.4 ? .946 : 1.178;
      const g = new T.PlaneGeometry(b-a,height,1,2);
      if (i === 4) {
        const p = g.attributes.position;
        const corner = k > 0 ? 4 : 5;
        p.setX(corner,p.getX(corner)+k*.294);
      }
      part(artwork(g.rotateY(angle).translate(k*1.307,2.436-height/2,(a+b)/2),panes[i%2]),white,.097);
    }
    number(k*1.32,2.242,busAxles[0],.643,angle);
    number(k*1.32,2.27,4.85,.554,angle);
    side(display,-2.01,2.244,1.36,.216,-1.58,1.321);
    side(logo,-3.71,2.69,.94,.362,-.36);
    side([646,330,114,56],-2.707,1.099,.139,.073);
    side([935,229,83,87],-2.914,1.099,.14,.146);
    side([184,899,239,51],-2.916,.313,.266,.064);
    for (const z of [-5.49,.44,5.65]) box(k*1.3,2.712,z,.034,.058,.128,z>5?0xd32e26:amber,-.52);
    // Recessed placard frame and service hatch seams below the windows.
    for (const y of [.39,1.101]) box(k*1.311,y,-1.181,.032,.059,2.92,black);
    for (const z of [-2.612,.25]) box(k*1.31,.746,z,.031,.704,.058,black);
    for (const u of [4.33,5.29]) {
      box(k*1.298,.561,u,.012,.463,.013,0xb47708);
      box(k*1.306,.707,u+.07,.014,.037,.096,black);
    }
    box(k*1.298,.79,4.81,.012,.018,.96,0xb47708);
    if (k > 0) {
      for (const z of [-5.133,1.696]) {
        const door = new T.PlaneGeometry(1.29,2.186,2,5);
        const p = door.attributes.position;
        if (z < 0) for (let i=0; i<p.count; i++) {
          const taper = Math.max(0,p.getY(i))**2;
          p.setX(i,p.getX(i)-.074*taper*(p.getX(i)+.645));
        }
        part(artwork(door.rotateY(angle).translate(1.322,1.353,z),[1,646,162,294]),white,.063);
        box(1.311,.247,z,.052,.036,1.29,alloy);
        box(1.339,.267,z,.033,.041,1.113,gold);
        if (z > 0) {
          box(1.331,1.309,z,.015,.066,1.19,gold);
          for (const k of [-1,1])
            tube([1.329,1.569,z+k*.511],[1.329,1.317,z+k*.227],.013,0xb48620);
        }
      }
      side([444,891,62,62],-4.811,1.327,.197,.202,0,1.334);
      side([518,911,147,27],-5.453,.783,.324,.071,0,1.334);
      side([641,229,176,86],-4.145,1.415,.217,.106,0,1.326);
      side([771,327,68,60],-4.193,1.128,.129,.115,0,1.326);
      side([845,328,149,60],-4.339,.904,.184,.09,0,1.326);
      box(1.31,.785,-4.408,.016,.184,.025,0xd35013);
    }
  }

  // Wrap the windshield and its destination display around the corners.
  const frontZ = (x,y) => -6.192+.074*(y-1.3)+.136*Math.max(0,y-2.114)**2+.244*(x/1.24)**8;
  function windshield(rect, bottom, top, gloss) {
    const g = new T.PlaneGeometry(2.47,top-bottom,24,3), p = g.attributes.position;
    for (let i=0; i<p.count; i++) {
      const y = (bottom+top)/2 + p.getY(i), x = -p.getX(i)*(1-.108*Math.max(0,y-2.12)**2);
      const v = y-(y-2.08)*.095*(x/1.235)**10;
      p.setXYZ(i,x,v,frontZ(x,v));
    }
    g.computeVertexNormals();
    part(artwork(g,rect),white,gloss);
  }
  windshield([1,385,510,254],1.299,2.47,.16);
  windshield(display,2.47,2.81,-.96);
  panel(logo,0,1.193,-6.144,.447,.169,PI,-.42);
  number(.85,1.196,-6.145,.33,PI);
  part(shell([[.725,1.261,-6.146,-5.73,.188],[.807,1.277,-6.163,-5.73,.17],
    [1.054,1.28,-6.151,-5.73,.17]]),black);
  part(shell([[.243,1.186,-6.213,-5.854,.161],[.304,1.276,-6.246,-5.847,.146],
    [.488,1.281,-6.246,-5.847,.153],[.571,1.243,-6.178,-5.847,.143]]),rubber,.04);
  box(0,.424,6.135,2.479,.289,.207,rubber);
  registration(-1,.423,-6.264);
  registration(1,.687,6.123);
  for (const k of [-1,1]) {
    const lamp = new T.PlaneGeometry(.5,.254,6,1).rotateY(PI).translate(k*1.019,.829,-6.184);
    const p = lamp.attributes.position;
    for (let i=0; i<p.count; i++) p.setZ(i,p.getZ(i)+Math.max(0,Math.abs(p.getX(i))-1.102)*.92);
    lamp.computeVertexNormals();
    part(artwork(lamp,[k>0 ? 700 : 857,948,k*157,75]),white,-.48);
    box(k*1.216,.621,-6.025,.087,.038,.057,amber,-.39);
    box(k*1.031,2.844,-5.884,.131,.049,.084,amber,-.4);
    const wiper = (x,y) => [k*x,y,frontZ(x,y)-.023];
    tube([k*.664,1.105,-6.168],wiper(.41,1.806),.017,rubber);
    tube(wiper(.407,1.531),wiper(.45,2.058),.018,rubber);
    tube(wiper(.45,2.058),wiper(.524,2.403),.018,rubber);
    box(k*1.304,2.61,-5.487,.086,.082,.441,black,.066);
    for (const y of [2.526,2.651]) {
      tube([k*1.295,y,-5.559],[k*1.466,y,-5.994],.019,black);
      tube([k*1.466,y,-5.994],[k*1.461,2.336,-6.126],.018,black);
    }
    const mirror = shell([[2.053,.056,-6.146,-6.09,.027],[2.089,.085,-6.188,-6.06,.033],
      [2.333,.085,-6.188,-6.06,.036],[2.37,.056,-6.146,-6.09,.023]]);
    part(mirror.translate(k*1.453,0,0),black,.113);
    box(k*1.454,2.197,-6.052,.142,.26,.018,0x748995,.32);
    box(k*1.454,2.164,-6.19,.121,.042,.019,amber,-.24);
    // Folded front bicycle rack, above the plate and between the lights.
    tube([k*.544,.454,-6.205],[k*.544,.558,-6.424],.047,black);
    tube([k*.544,.558,-6.424],[k*.69,1.209,-6.506],.025,alloy);
    tube([k*.774,.573,-6.447],[k*.69,1.209,-6.506],.021,alloy);
    tube([k*.69,1.209,-6.506],[k*.297,1.081,-6.484],.021,alloy);
    tube([k*.297,1.081,-6.484],[k*.41,.577,-6.45],.016,alloy);
    tube([k*.39,.711,-6.427],[k*.784,.711,-6.457],.015,alloy);
    tube([k*.39,.711,-6.427],[k*.39,.559,-6.532],.015,alloy);
    tube([k*.784,.711,-6.457],[k*.784,.559,-6.532],.015,alloy);
    box(k*.544,.599,-6.438,.102,.156,.118,0x474f55);
    box(k*1.057,1.103,6.103,.246,1.094,.071,rubber);
    for (const [y,color] of [[.744,0xeb3023],[.971,white],[1.198,amber],[1.425,0xe72024]]) {
      const light = new T.CircleGeometry(.086,12);
      part(light.translate(k*1.057,y,6.147),color,color===white ? 0 : -.43);
    }
  }
  for (const y of [.555,.636,.933,1.081])
    tube([-.786,y,-6.35-y*.144],[.786,y,-6.35-y*.144],.018,alloy);
  tube([-.784,.559,-6.532],[.784,.559,-6.532],.015,alloy);
  box(0,1.086,-6.509,.249,.043,.061,gold);
  for (const x of [-.22,0,.22]) {
    box(x,2.845,-5.87,.119,.05,.079,amber,-.6);
    box(x,2.914,6.039,.131,.048,.09,0xf02e21,-.53);
  }
  box(0,1.491,6.091,1.807,1.185,.042,0x232a31);
  panel(vent,0,1.483,6.12,1.739,1.101,0);
  panel(display,0,2.62,6.104,1.543,.241,0,-1.43);
  number(0,2.276,6.119,.702,0);
  panel(logo,-.621,.719,6.113,.525,.207,0,-.31);
  panel([826,230,104,88],-.983,2.268,6.113,.279,.238,0);
  // Rounded battery fairing, roof access seams and rear cooling pack.
  part(shell([[2.92,1.251,-5.762,5.71,.22],[3.063,1.237,-5.516,5.62,.174],
    [3.21,1.191,-5.175,5.569,.151],[3.31,1.159,-4.785,5.449,.123],
    [3.36,1.088,-4.577,5.349,.114]]),body,.079);
  for (const k of [-1,1]) {
    const label = new T.PlaneGeometry(2.52,.224).rotateX(-.305).rotateY(k*PI/2);
    part(artwork(label.translate(k*1.211,3.176,3.84),[641,158,377,61]),white,-.52);
    for (const z of [-3.51,-1.48,.55,2.58,4.61])
      tube([k*1.243,3.031,z],[k*1.158,3.313,z],.007,0x30363f);
  }
  box(0,3.351,.406,2.068,.046,9.605,0xbac2c3,.024);
  for (const z of [-3.17,-1.01,1.15]) {
    box(0,3.371,z,1.873,.031,1.993,0xd8dee0,.014);
    for (const k of [-1,1]) box(.88*k,3.397,z,.05,.023,.189,black);
  }
  box(0,3.381,3.819,1.913,.076,2.321,0x77858b);
  for (const k of [-1,1]) for (const z of [3.39,4.326])
    part(artwork(new T.PlaneGeometry(.848,.848).rotateX(-PI/2).translate(k*.456,3.425,z),
      [435,650,230,230]),white,.045);
}
