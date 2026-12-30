import * as T from 'three';
import { PI, mix } from './gfx.js';
import { backlight, flank, frontWindow, rearWindow, wheel, windshield } from './street-cars.js';
import { carArtwork, patch, roundedFace, vehicleTrim } from './vehicle-trim.js';

const rubber = 0x171b20, trim = 0x30363b, silver = 0xbac2cd, white = 0xfefefe;
const copper = 0xf1ab35, red = 0xc61323;
const { smoothstep } = T.MathUtils;

// Metres, with the nose at -Z. The four glass stations are the windshield
// foot and header, rear header and backlight foot. The belt heights follow
// the nose, front and rear of the cabin, and the tail.
const crosstrek = {
  length:4.48, width:1.8, roof:1.548, base:.222, axles:[-1.34,1.33], tire:.355,
  glass:[-1.098,-.325,1.303,1.903], post:.068, belt:[.861,.937,1.083,1.062],
  sheet:0, plate:[188,109], rim:0, suv:true,
  colors:[0x487b9f,0x4e6052,0x9ca7af,0xf1f2ee,0x24292e,0x50555b,0xb52e33]
};
const crv = {
  length:4.695, width:1.866, roof:1.677, base:.205, axles:[-1.401,1.299], tire:.373,
  glass:[-1.121,-.388,1.591,2.039], post:.063, belt:[.953,1.023,1.146,1.13],
  sheet:1, plate:[181,83], rim:1, suv:true,
  colors:[0x384754,0x8b949d,0xf5f4eb,0x171b22,0x9c1b26,0xbec3c7,0x1c4783]
};
const civic = {
  length:4.674, width:1.801, roof:1.414, base:.143, axles:[-1.411,1.325], tire:.326,
  glass:[-1.032,-.143,.914,1.848], post:.165, belt:[.751,.882,.999,.982],
  sheet:2, plate:[166,98], rim:2,
  colors:[0x1557b8,0x818b95,0x13181e,0xb72028,0xeb6026,0xf5f5f2,0xbfc5c9]
};
const rav4 = {
  length:4.6, width:1.855, roof:1.651, base:.213, axles:[-1.356,1.334], tire:.365,
  glass:[-1.062,-.342,1.402,1.963], post:.097, belt:[.957,1.027,1.138,1.122],
  sheet:3, plate:[190,93], rim:2, suv:true,
  colors:[0xa2afa7,0x566f89,0xf3f3ef,0xa41e2b,0xb3b9bf,0x4e525b,0x1c252b]
};
const tacoma = {
  length:5.41, width:1.953, roof:1.873, base:.323, axles:[-1.773,1.577], tire:.404,
  glass:[-1.324,-.692,.735,.931], post:-.167, belt:[1.156,1.221,1.285,1.285],
  sheet:4, plate:[188,215], rim:3,
  colors:[0xcf3c2a,0x897359,0x527797,0x232529,0x515b61,0xb6bbc0,0xeeeeeb]
};
const f150 = {
  length:5.885, width:2.029, roof:1.945, base:.325, axles:[-1.981,1.712], tire:.404,
  glass:[-1.476,-.817,.875,1.063], post:-.171, belt:[1.231,1.305,1.353,1.353],
  sheet:5, plate:[207,217], rim:3,
  colors:[0x1d436e,0x585f68,0x9d202d,0xecefeb,0x121619,0xb9bfc1,0x827b71]
};
const challenger = {
  length:5.027, width:1.923, roof:1.465, base:.149, axles:[-1.568,1.384], tire:.361,
  glass:[-.854,-.201,.853,1.632], post:.486, belt:[.899,.979,1.091,1.036],
  sheet:6, plate:[180,166], rim:1,
  colors:[0xf4b51a,0xeb5518,0x573373,0xc21525,0x15181e,0x52616e,0xecece5]
};

// Approximate US finishes under the same clear coat as the rest of the fleet.
const alpine = 0xf3f4f5, mineral = 0xe2e4df, sapphire = 0x1a1e24, carbon = 0x192537;
const brooklyn = 0x9ea5ad, skyscraper = 0x777d82, dravit = 0x535451, graphite = 0x42464e;
const space = 0xc4c8cb, oxide = 0x938d84, storm = 0x687987, dune = 0xb4a997;
const portimao = 0x1657a3, arctic = 0x527793, tanzanite = 0x182f58, phytonic = 0x2b527b;
const vegas = 0xb4262c, aventurin = 0x7f222e, capeYork = 0x728780, manhattan = 0x5e634e;
const sportPaint = [alpine,sapphire,mineral,brooklyn,skyscraper,dravit,portimao,arctic,tanzanite,vegas];
const touringPaint = [alpine,sapphire,mineral,carbon,brooklyn,skyscraper,dravit,manhattan,tanzanite];
const polar = 0xf5f5f1, moonlight = 0xe3e5e9, black = 0x101316, obsidian = 0x232730;
const cirrus = 0xbfc4ca, selenite = 0x686c70, verde = 0x9daaa2, alpineGrey = 0x979da4;
const starling = 0x245c95, twilight = 0x243d5b, nautical = 0x193451, patagonia = 0xaa192a;
const emerald = 0x163f38, sonoran = 0x77645a;
const compactPaint = [polar,black,0x222429,0x62666b,cirrus,starling,patagonia];
const starPaint = [polar,black,moonlight,obsidian,graphite,cirrus,selenite,twilight,patagonia];
const eqPaint = [polar,black,moonlight,obsidian,graphite,cirrus,selenite,nautical,patagonia];

const bmw = { premium:true, kink:.146, rim:4, plate:[164,96] };
const bmwSUV = { ...bmw, suv:true, rim:5 };
const benz = { premium:true, kink:.049, rim:6, plate:[165,96] };
const benzSUV = { ...benz, suv:true, rim:7 };

export const roadCars = {
  'Subaru Crosstrek':crosstrek, 'Honda CR-V':crv, 'Honda Civic':civic, 'Toyota RAV4':rav4,
  'Toyota Tacoma':tacoma, 'Ford F-150':f150, 'Dodge Challenger':challenger,
  'BMW 2 Series Gran Coupe': {
    ...bmw, sheet:8, fastback:true,
    length:4.546, width:1.8, roof:1.445, base:.145, axles:[-1.361,1.309], tire:.327,
    glass:[-1.062,-.239,.94,1.759], post:.096, belt:[.782,.896,1.035,1.011],
    colors:[alpine,sapphire,brooklyn,skyscraper,storm,portimao,tanzanite,vegas,0x553e67]
  },
  'BMW 3 Series': {
    ...bmw, sheet:9,
    length:4.72, width:1.827, roof:1.442, base:.141, axles:[-1.548,1.303], tire:.332,
    glass:[-.985,-.224,1.056,1.715], post:.142, belt:[.761,.88,.994,.967],
    colors:[...sportPaint,black]
  },
  'BMW 4 Series Gran Coupe': {
    ...bmw, sheet:10, fastback:true, plate:[138,99],
    length:4.783, width:1.852, roof:1.442, base:.14, axles:[-1.56,1.296], tire:.339,
    glass:[-1.011,-.18,.884,1.94], post:.178, belt:[.753,.896,1.039,1.025],
    colors:sportPaint
  },
  'BMW 5 Series': {
    ...bmw, sheet:11,
    length:5.06, width:1.9, roof:1.515, base:.151, axles:[-1.651,1.344], tire:.355,
    glass:[-1.081,-.25,1.113,1.949], post:.13, belt:[.841,.945,1.074,1.053],
    colors:[alpine,sapphire,mineral,carbon,brooklyn,graphite,oxide,phytonic,tanzanite,vegas,capeYork]
  },
  'BMW 7 Series': {
    ...bmw, sheet:12, rim:5, plate:[170,88],
    length:5.391, width:1.95, roof:1.544, base:.147, axles:[-1.737,1.478], tire:.371,
    glass:[-1.151,-.343,1.361,2.045], post:.127, belt:[.908,.989,1.101,1.072],
    colors:[alpine,sapphire,mineral,carbon,brooklyn,graphite,dravit,oxide,space,tanzanite,aventurin]
  },
  'BMW X1': {
    ...bmwSUV, sheet:13,
    length:4.5, width:1.845, roof:1.642, base:.205, axles:[-1.362,1.33], tire:.358,
    glass:[-1.108,-.386,1.465,1.967], post:.038, belt:[.923,1.012,1.119,1.085],
    colors:[alpine,sapphire,mineral,black,space,storm,portimao,phytonic,capeYork,0x205648,0xc16632]
  },
  'BMW X2': {
    ...bmwSUV, sheet:14, fastback:true, rim:4, plate:[160,157],
    length:4.554, width:1.845, roof:1.59, base:.191, axles:[-1.381,1.311], tire:.36,
    glass:[-1.086,-.316,.934,1.957], post:.082, belt:[.92,1.012,1.164,1.139],
    colors:[alpine,sapphire,mineral,black,brooklyn,skyscraper,storm,portimao,vegas,capeYork,0xc16632]
  },
  'BMW X3': {
    ...bmwSUV, sheet:15, plate:[171,151],
    length:4.755, width:1.92, roof:1.66, base:.216, axles:[-1.501,1.364], tire:.371,
    glass:[-1.072,-.343,1.514,2.048], post:.084, belt:[.946,1.016,1.149,1.118],
    colors:[alpine,sapphire,mineral,graphite,brooklyn,skyscraper,dune,arctic,tanzanite,vegas]
  },
  'BMW X4': {
    ...bmwSUV, sheet:16, fastback:true, rim:4, plate:[162,143],
    length:4.765, width:1.918, roof:1.621, base:.192, axles:[-1.513,1.351], tire:.369,
    glass:[-1.039,-.302,.978,2.007], post:.106, belt:[.911,.993,1.135,1.102],
    colors:[alpine,sapphire,mineral,carbon,brooklyn,skyscraper,phytonic,tanzanite,0xb92727]
  },
  'BMW X5': {
    ...bmwSUV, sheet:17,
    length:4.935, width:2.004, roof:1.765, base:.214, axles:[-1.588,1.387], tire:.391,
    glass:[-1.124,-.372,1.588,2.169], post:.08, belt:[1.024,1.078,1.194,1.155],
    colors:[...touringPaint,0x52717c,0x185697,0xbb282a]
  },
  'BMW X6': {
    ...bmwSUV, sheet:18, fastback:true, rim:4, plate:[171,136],
    length:4.96, width:2.004, roof:1.7, base:.216, axles:[-1.597,1.378], tire:.392,
    glass:[-1.082,-.292,1.039,2.119], post:.14, belt:[1.015,1.086,1.223,1.19],
    colors:[...touringPaint,0x185697,0xbb282a,0x17634a]
  },
  'BMW X7': {
    ...bmwSUV, sheet:19, plate:[178,95],
    length:5.181, width:2, roof:1.835, base:.221, axles:[-1.659,1.446], tire:.401,
    glass:[-1.193,-.454,1.919,2.302], post:.032, belt:[1.072,1.139,1.213,1.192],
    colors:[...touringPaint,0x52717c,0x185697,aventurin,0x967769]
  },
  'BMW iX': {
    ...bmwSUV, sheet:20, floatingRoof:true, plate:[149,112],
    length:4.966, width:1.97, roof:1.72, base:.203, axles:[-1.573,1.427], tire:.388,
    glass:[-1.225,-.41,1.488,2.179], post:.037, belt:[.931,1.056,1.213,1.159],
    colors:[alpine,sapphire,mineral,carbon,graphite,storm,space,dune,arctic,tanzanite,aventurin]
  },
  'Mercedes-Benz CLA': {
    ...benz, sheet:21, fastback:true, rim:8, plate:[165,114],
    length:4.723, width:1.855, roof:1.468, base:.14, axles:[-1.452,1.338], tire:.343,
    glass:[-1.169,-.27,.918,1.895], post:.097, belt:[.745,.883,1.033,.998],
    colors:[polar,black,0x222429,alpineGrey,cirrus,0x6698b6,0xa9b99f,patagonia]
  },
  'Mercedes-Benz C-Class': {
    ...benz, sheet:22,
    length:4.751, width:1.82, roof:1.437, base:.136, axles:[-1.541,1.324], tire:.334,
    glass:[-1.001,-.226,1.047,1.752], post:.125, belt:[.755,.866,.985,.942],
    colors:[...starPaint,starling,alpineGrey]
  },
  'Mercedes-Benz E-Class': {
    ...benz, sheet:23,
    length:4.949, width:1.88, roof:1.468, base:.145, axles:[-1.62,1.341], tire:.349,
    glass:[-1.048,-.266,1.122,1.861], post:.124, belt:[.804,.899,1.018,.989],
    colors:[polar,black,moonlight,obsidian,graphite,cirrus,verde,nautical,sonoran,patagonia]
  },
  'Mercedes-Benz S-Class': {
    ...benz, sheet:24, plate:[176,92],
    length:5.289, width:1.921, roof:1.503, base:.14, axles:[-1.714,1.502], tire:.36,
    glass:[-1.14,-.326,1.328,2.038], post:.127, belt:[.822,.923,1.043,.994],
    colors:[black,moonlight,obsidian,graphite,cirrus,verde,nautical,emerald,sonoran,patagonia,0xb3a28c]
  },
  'Mercedes-Benz EQE Sedan': {
    ...benz, sheet:25, fastback:true, rim:8, plate:[158,158],
    length:4.946, width:1.961, roof:1.51, base:.145, axles:[-1.599,1.521], tire:.354,
    glass:[-1.346,-.32,.934,2.019], post:.084, belt:[.774,.904,1.091,1.013],
    colors:[...eqPaint,emerald,alpineGrey]
  },
  'Mercedes-Benz EQS Sedan': {
    ...benz, sheet:26, fastback:true, rim:8, plate:[163,152],
    length:5.216, width:1.926, roof:1.512, base:.14, axles:[-1.694,1.516], tire:.36,
    glass:[-1.408,-.38,1.031,2.236], post:.074, belt:[.752,.901,1.078,1.013],
    colors:[...eqPaint,emerald,sonoran]
  },
  'Mercedes-Benz GLA': {
    ...benzSUV, sheet:27,
    length:4.409, width:1.834, roof:1.611, base:.174, axles:[-1.298,1.431], tire:.355,
    glass:[-1.131,-.382,1.353,1.905], post:.001, belt:[.882,.961,1.103,1.07],
    colors:compactPaint
  },
  'Mercedes-Benz GLB': {
    ...benzSUV, sheet:28,
    length:4.634, width:1.834, roof:1.685, base:.19, axles:[-1.407,1.422], tire:.361,
    glass:[-1.158,-.51,1.758,2.029], post:-.026, belt:[.941,.992,1.064,1.057],
    colors:compactPaint
  },
  'Mercedes-Benz GLC': {
    ...benzSUV, sheet:29,
    length:4.716, width:1.89, roof:1.648, base:.187, axles:[-1.497,1.391], tire:.371,
    glass:[-1.064,-.315,1.421,2.055], post:.072, belt:[.926,.99,1.132,1.084],
    colors:[polar,black,moonlight,obsidian,graphite,cirrus,verde,starling,alpineGrey,patagonia]
  },
  'Mercedes-Benz GLE': {
    ...benzSUV, sheet:30, plate:[173,98],
    length:4.924, width:1.947, roof:1.797, base:.208, axles:[-1.581,1.414], tire:.392,
    glass:[-1.13,-.422,1.619,2.172], post:.042, belt:[1.041,1.1,1.202,1.159],
    colors:[...starPaint,emerald,0x244850]
  },
  'Mercedes-Benz GLS': {
    ...benzSUV, sheet:31, rim:6, plate:[179,93],
    length:5.207, width:1.956, roof:1.823, base:.214, axles:[-1.691,1.444], tire:.399,
    glass:[-1.186,-.45,1.943,2.308], post:.038, belt:[1.073,1.124,1.185,1.163],
    colors:[...starPaint,emerald,alpineGrey]
  },
  'Mercedes-Benz G-Class': {
    ...benzSUV, sheet:32, boxy:true, plate:[181,196],
    length:4.595, width:1.93, roof:1.969, base:.248, axles:[-1.476,1.414], tire:.398,
    glass:[-.996,-.771,2.042,2.115], post:.078, belt:[1.151,1.187,1.201,1.197],
    colors:[polar,black,obsidian,graphite,selenite,twilight,emerald,0xbfc0bc,0x862335,0x28619b,0xac9e8e]
  },
  'Mercedes-Benz EQB': {
    ...benzSUV, sheet:33, rim:8, plate:[169,158],
    length:4.684, width:1.834, roof:1.667, base:.165, axles:[-1.414,1.415], tire:.358,
    glass:[-1.18,-.52,1.723,2.051], post:-.032, belt:[.9,.992,1.077,1.059],
    colors:compactPaint
  },
  'Mercedes-Benz EQE SUV': {
    ...benzSUV, sheet:34, rim:8, plate:[169,152],
    length:4.863, width:1.94, roof:1.685, base:.18, axles:[-1.559,1.471], tire:.383,
    glass:[-1.33,-.448,1.421,2.125], post:.043, belt:[.907,1.009,1.156,1.099],
    colors:[...eqPaint,emerald,alpineGrey]
  },
  'Mercedes-Benz EQS SUV': {
    ...benzSUV, sheet:35, rim:8, plate:[174,151],
    length:5.125, width:1.959, roof:1.718, base:.18, axles:[-1.682,1.528], tire:.391,
    glass:[-1.388,-.486,1.733,2.258], post:.039, belt:[.934,1.016,1.145,1.102],
    colors:[...eqPaint,emerald,sonoran]
  }
};

// Use the same cross-section for the pillars, roof, door glass and the
// inner edge of each deck. Rounded headers keep the highlights continuous.
function cabin({ part,box,shell,body },car,near,belt,half,cols) {
  const { glass:[foot,brow,header,back],post,roof,boxy,fastback,floatingRoof } = car;
  const pickup = car===tacoma || car===f150, coupe = car===challenger;
  const hatch = car.suv && !fastback;
  const { tube } = vehicleTrim(part);
  const rows = near ? 10 : 3;
  const rail = boxy ? .061 : pickup ? .125 : hatch ? .161 : .207;
  const crown = boxy ? .018 : pickup ? .043 : .06;
  const slope = fastback || car===civic ? .081 : pickup || boxy ? .016 : .04;
  const front = t => mix(foot,brow,t)-(boxy ? .024 : .117)*(t-t**7);
  const rear = t => mix(back,header,t)+(boxy ? .008 : pickup ? .071 : .128)*(t-t**7);
  const roofColor = car===rav4 || floatingRoof ? rubber : body;
  const brightTrim = car===crv || car===civic || car.premium && !boxy && !floatingRoof;
  const point = (x,t,s) => {
    const z = mix(front(t),rear(t),s), round = 1-x*x;
    const width = half-rail*(.67*t+.33*t**7);
    const y = mix(belt(z)+.021*round,roof-crown*x*x-slope*(2*s-1)**2,t);
    return [x*width,y,z+round*mix(boxy ? -.04 : -.157,pickup || boxy ? .038 : .113,s)*(1-.51*t)];
  };
  const side = (k,z,t,d) => {
    const p = point(k,t,(z-front(t))/(rear(t)-front(t)));
    p[0] += k*d;
    return p;
  };
  part(patch(cols,near ? 8 : 2,(u,v)=>point(2*u-1,1,1-v)),roofColor,.115);
  if (car.premium && !boxy) {
    part(patch(near ? 16 : 8,near ? 6 : 2,(u,v) => {
      const p = point(.811*(2*u-1),1,.92-.88*v);
      p[1] += near ? .006 : .015;
      return p;
    }),0x17202b,.211);
  }
  for (const k of [-1,1]) {
    const s = k<0 ? 0 : 1;
    part(patch(cols,rows,(u,v)=>point(k*(2*u-1),v,s)),roofColor,.105);
    const screen = (x,t,d) => {
      const p = point(x,t,s);
      p[2] += k*d;
      return p;
    };
    const pane = patch(near ? 16 : 6,near ? 8 : 3,(u,v) => {
      const x = k*(2*u-1)*(.937-.052*(2*v-1)**8);
      return screen(x,.063+.854*v,near ? .012 : .026);
    });
    part(carArtwork(pane,k<0 ? windshield : backlight),k>0 && hatch ? 0x99a2aa : white,.206);
    if (near && k<0) for (const x of [-1,1])
      tube(screen(.8*x,.113,.033),screen(.044*x,.139,.034),.012,rubber);
    if (near && k>0 && hatch && !boxy) tube(screen(.04,.137,.034),screen(.671,.187,.034),.014,rubber);
    if (k>0 && (pickup || hatch)) {
      const [x,y,z] = screen(0,.959,.022);
      box(x,y,z,.284,.034,.028,red,-.41);
    }

    const across = u => k<0 ? u : 1-u;
    part(patch(near ? 6 : 3,rows,(u,v)=>point(k,v,across(u))),roofColor,.104);
    const border = (v,edge) => {
      const t = .086+v*.804;
      const radius = .024*(1-v)**6+.066*v**9;
      const a = front(t)+.088+radius;
      const b = rear(t)-(coupe ? .247 : hatch ? .191 : .108)-radius;
      const z = post+.046*t, quarter = mix(z,b,car===civic ? .745 : .657);
      const kick = car===rav4 ? .34*(1-v)**2 : (car.kink ?? (hatch ? .16 : 0))*(1-v)**4;
      return [a,z-.048,z+.048,quarter-.023,quarter+.023,b-kick][edge];
    };
    const panes = [[0,1,frontWindow],[1,2]];
    if (pickup || coupe) panes.push([2,5,rearWindow]);
    else panes.push([2,3,rearWindow],[3,4],[4,5]);
    for (const [a,b,tile] of panes) {
      const pane = patch(tile ? near ? 6 : 2 : 1,rows,(u,v) => {
        const f = across(u);
        const drop = car===f150 && a===0 ? .107*(1-smoothstep(f,.19,.39))*(1-v) : 0;
        return side(k,mix(border(v,a),border(v,b),f),.086+v*.804-drop,near ? .009 : .022);
      });
      if (tile) part(carArtwork(pane,tile),a && hatch ? 0xb3bbc5 : white,a ? .155 : .193);
      else part(pane,a===4 ? 0x17212b : rubber,a===4 ? .154 : .052);
    }
    if (near) {
      for (const v of [0,1]) {
        const color = brightTrim || car===rav4 && v ? silver : rubber;
        part(patch(20,1,(u,f) => {
          const z = mix(border(v,0),border(v,5),across(u));
          const step = !v && car===f150 ? .107*(1-smoothstep(z,foot+.35,foot+.59)) : 0;
          return side(k,z,.086+.804*v-step+.018*(f-.5),.016);
        }),color,.121);
      }
    }
    if (car===crv) {
      // Tall L-shaped tail lamps continue up the edges of the rear glass.
      for (const [span,shade] of [[.083,0x541826],[.042,0xee2235]]) {
        part(patch(2,near ? 10 : 3,(u,v) => {
          const p = point(k*(.957-.109*(1-v)**6)+(u-.5)*span,.851*v,1);
          p[2] += .028-span*.1;
          return p;
        }),shade,-.36);
      }
    }
    if (hatch && !boxy && !floatingRoof) {
      const a = point(k*.88,1,.117), b = point(k*.88,1,.896);
      const lift = car===crosstrek ? .066 : .035;
      for (const p of [a,b]) {
        p[1] += lift;
        box(p[0],p[1]-lift/2,p[2],.075,lift+.031,.156,car===crosstrek ? copper : rubber,.089);
      }
      tube(a,b,.026,car.premium ? silver : trim);
    }
    const size = pickup ? 1.23 : 1, z = foot+.214, y = belt(z)+(pickup ? .106 : .068);
    const x = k*(car.width/2+.061*size);
    tube([k*(half-.02),y-.043,z+.037],[x,y,z],.026*size,rubber);
    const mirror = shell([[-.066,.081,-.036,.058,.029],[-.016,.121,-.087,.066,.058],
      [.051,.112,-.069,.063,.049],[.074,.072,-.037,.039,.028]],near ? 3 : 1);
    part(mirror.scale(size,size,size).translate(x,y,z),pickup || car===rav4 ? rubber : body,.105);
    if (near) {
      roundedFace(part,.192*size,.097*size,.033,x,y,z+.067*size,0x94a1b0,.34);
      box(x,y-.011,z-.086*size,.135,.012,.008,silver,-.13);
    }
  }
  if (hatch && !boxy) {
    const z = header+.046;
    part(shell([[roof-.108,.674,z-.152,z+.093,.064],[roof-.053,.694,z-.146,z+.133,.061],
      [roof-.039,.608,z-.114,z+.109,.065]],near ? 4 : 1),roofColor,.109);
    box(0,roof-.092,z+.113,.286,.022,.023,red,-.38);
  }
  return (x,k) => point(x,0,k<0 ? 0 : 1);
}

function spareWheel({ part,body },length,near) {
  const z = length/2+.095, segments = near ? 36 : 12;
  const band = new T.CylinderGeometry(.391,.391,.237,segments).rotateX(PI/2);
  part(band.translate(0,1.186,z),silver,.153);
  for (const [r,d,color] of [[.383,.12,rubber],[.354,.124,body]])
    part(new T.CircleGeometry(r,segments).translate(0,1.186,z+d),color,.092);
  const hub = new T.CircleGeometry(.112,segments).translate(0,1.186,z+.13);
  part(carArtwork(hub,[641,2945,126,126]),white,.125);
}

function truckBed({ part,box,shell },car,near,half,join) {
  const front = car.glass[3]+.067, y = car.belt[3], floor = y-.477;
  const center = (front+join)/2, length = join-front, inner = half-.118;
  box(0,floor-.027,center,inner*2,.054,length,rubber);
  for (const z of [front,join])
    box(0,(y+floor)/2,z,half*2,y-floor,.11,trim);
  for (const k of [-1,1]) {
    box(k*(half-.059),(y+floor)/2,center,.118,y-floor,length,rubber);
    box(k*(half-.058),y+.005,center,.132,.032,length+.074,trim,.042);
    box(k*(half-.185),floor+.082,car.axles[1],.177,.167,1.02,trim);
    if (near) {
      const pipe = new T.CylinderGeometry(.049,.052,.405,12,1,true);
      part(pipe.rotateZ(PI/2).translate(k*(half-.144),.307,car.axles[1]+.697),silver,.145);
    }
  }
  if (near) for (let i=-7; i<=7; i++) box(i*.094,floor+.009,center,.047,.024,length-.13,trim);
  part(shell([[y,.866,join-.079,join+.141,.066],[y+.031,.843,join-.062,join+.123,.061]],near ? 4 : 1),rubber);
}

export function roadCar(model,name,{ near }) {
  const { part,box,shell,body,registration } = model, car = roadCars[name];
  const { length,width,base,axles,tire,glass:[front,,,back],belt:heights,suv,boxy } = car;
  const pickup = car===tacoma || car===f150, sport = car===challenger;
  const clad = suv && !boxy || car===tacoma, square = boxy || car===rav4 || car===tacoma;
  const corner = boxy ? .137 : sport ? .184 : pickup || car.premium ? .239 : .299, join = length/2-corner;
  const w = width/2, half = w-.052, cols = near ? 24 : 12;
  const belt = z => z<front ? mix(heights[0],heights[1],(z+join)/(front+join)) :
    z>back ? mix(heights[2],heights[3],(z-back)/(join-back)) :
    mix(heights[1],heights[2],(z-front)/(back-front));
  const radius = (z,t) => {
    const distance = Math.min(Math.abs(z-axles[0]),Math.abs(z-axles[1]));
    const waist = smoothstep(distance,.32,.81);
    const crease = .013*Math.exp(-560*(t-.824)**2)-.021*Math.exp(-91*(t-.345)**2);
    return w-.052*t**8-.048*(1-t)**6 + Math.sin(PI*t)*(crease+(.017-.044*waist));
  };
  const side = (k,z,y,d=0) => [k*(radius(z,(y-base)/(belt(z)-base))+d),y,z];
  const arch = tire+(pickup ? .112 : suv ? .066 : .038);
  const flare = boxy || car===tacoma || car===crosstrek ? .099 : car===rav4 ? .079 : suv ? .044 : .027;
  const steps = near ? 16 : 6, power = square ? .535 : car===crosstrek ? .791 : 1;
  const well = (z,i,out=0) => {
    const angle = PI*(i-1)/steps, r = arch+out;
    if (i===0 || i===steps+2) return [z+(i ? 1 : -1)*(r+.009),base];
    const c = Math.cos(angle);
    return [z-r*Math.sign(c)*Math.abs(c)**power,tire+r*Math.sin(angle)**power];
  };
  const edge = [[-join,base]];
  for (const z of axles) {
    for (let j=0; j<=steps+2; j++) edge.push(well(z,j));
    if (z<0) for (const p of [z+arch+.127,car.post,axles[1]-arch-.138]) edge.push([p,base]);
  }
  edge.push([join,base]);
  const shoulder = [-join,axles[0],front,car.post,axles[1],back,join];
  if (near) for (const z of axles)
    for (const p of [z-.34,z+.34,z-.595,z+.595]) if (Math.abs(p)<join) shoulder.push(p);
  shoulder.sort((a,b)=>a-b);
  const levels = near ? [1,.944,.877,.823,.73,.45,.32,.19,.084,0] : [1,.823,.31,0];
  const rim = car.rim<4 ? [1026+256*car.rim,1794,252,252] : [1+128*(car.rim-4),2945,126,126];
  const lipRadius = [.592,.683,.657,.578,.664,.637,.654,.643,.667][car.rim];
  box(0,base+.154,0,2*w-.49,.308,length-.344,rubber);
  for (const k of [-1,1]) {
    const along = u => k<0 ? u : 1-u;
    const panels = levels.map(t => t>=.823 ?
      shoulder.map(z=>side(k,z,mix(base,belt(z),t))) :
      edge.map(([z,low])=>side(k,z,mix(base,belt(z),t)+(low-base)*(1-t/.823))));
    part(flank(k,panels),body,.109);
    for (const z of axles) {
      wheel(part,k,z,w-.014,tire,rim,{ near },lipRadius);
      const lip = (i,out) => well(z,k<0 ? i : steps+2-i,out);
      part(patch(steps+2,1,(u,v,i) => {
        const [p,y] = lip(i,0);
        return [k*mix(w-.238,radius(p,(y-base)/(belt(p)-base)),v),y,p];
      }),rubber);
      // Close the back of the wheel tub above the tire. The opposite
      // wheel opening must not show through a truck's raised suspension.
      part(patch(steps+2,1,(u,v,i) => {
        const [p,y] = lip(i,0);
        return [k*(w-.238),mix(base,y,v),p];
      }),rubber);
      part(patch(steps+2,near ? 4 : 1,(u,v,i) => {
        const [p,y] = lip(i,flare*v-.005);
        return side(k,p,y,.009+(square ? .029 : .016)*Math.sin(PI*v));
      }),clad ? trim : body,clad ? .033 : .097);
    }
    const start = axles[0]+arch, end = axles[1]-arch;
    const rocker = (a,b,h,color) => part(patch(near ? 12 : 2,near ? 3 : 1,(u,v) => {
      const z = mix(a,b,along(u));
      return side(k,z,base+h*v,.012);
    }),color,.051);
    rocker(start,end,suv ? .094 : .053,clad || sport ? trim : body);
    if (boxy) {
      part(patch(near ? 16 : 6,1,(u,v) => {
        const z = mix(-join,join,along(u));
        return side(k,z,belt(z)-.193+.059*v,.023);
      }),rubber,.048);
      box(k*w,base-.026,(start+end)/2,.187,.054,end-start-.12,silver,.094);
    }
    if (car===crosstrek) {
      // The Wilderness door cladding rises between the two wheel arches.
      part(patch(near ? 16 : 6,near ? 4 : 1,(u,v) => {
        const t = along(u), rise = smoothstep(t,.061,.228)*(1-smoothstep(t,.776,.935));
        return side(k,mix(start,end,t),base+.08+v*(.073+.132*rise),.026-.007*v);
      }),0x454950,.057);
      if (near) {
        const tag = patch(6,1,(u,v)=>side(k,-.444+.416*along(u),.411+.055*v,.032));
        part(carArtwork(tag,[870,265,146,21]),copper,-.19);
      }
    }
    if (clad) {
      rocker(-join,axles[0]-arch,.081,trim);
      rocker(axles[1]+arch,join,.108,trim);
    }
    if (pickup) {
      box(k*(w-.017),base-.039,(start+back)/2,.162,.063,back-start+.159,rubber,.039);
      box(k*(w+.062),base-.044,(start+back)/2,.012,.025,back-start+.126,silver,.136);
    }
    if (!near) continue;
    const lastDoor = pickup ? back-.122 : axles[1]-.178;
    const doors = [front+.077,car.post];
    if (!sport) doors.push(lastDoor);
    if (pickup) doors.push(back+.046);
    for (const z of doors) {
      const bottom = z===lastDoor && !pickup ? end-flare-.046 : Math.max(start+flare+.012,z+.032);
      part(patch(1,12,(u,v) => {
        const p = mix(z,bottom,(1-v)**1.63)-k*(u-.5)*(z>back ? .022 : .007);
        return side(k,p,mix(base+.054,belt(p),v),.01);
      }),rubber);
      if (z<=front+.078 || z>back) continue;
      const [x,y,p] = side(k,z-.163,belt(z)-.117,.019);
      roundedFace(part,.178,.047,.02,x,y,p,rubber,.049,k*PI/2,.02);
      roundedFace(part,.161,.031,.015,x+.009*k,y+.007,p,pickup ? trim : body,.135,k*PI/2);
    }
    if (sport && k<0) {
      const pos = side(k,1.782,.946,.009);
      for (const [r,d,c] of [[.083,0,silver],[.066,.006,rubber]])
        part(new T.CircleGeometry(r,20).rotateY(-PI/2).translate(pos[0]-d,pos[1],pos[2]),c,.11);
    }
    if (car===f150) roundedFace(part,.117,.229,.025,...side(k,-1.538,1.078,.016),trim,.091,k*PI/2);
  }

  const sill = cabin(model,car,near,belt,half,cols);
  if (pickup) truckBed(model,car,near,half,join);
  if (boxy) spareWheel(model,length,near);
  for (const k of [-1,1]) {
    const nose = k<0, end = nose ? 0 : 1, bed = pickup && !nose;
    // Wrap the fascia and its artwork over identical facets at both LODs.
    const bend = boxy ? .875 : sport ? .833 : pickup ? .708 : .625;
    const face = (f,v,d=0) => {
      const turn = Math.max(0,(Math.abs(f)-bend)/(1-bend))*PI/2;
      const x = turn ? Math.sign(f)*(bend+(1-bend)*Math.sin(turn)) : f;
      const drop = (nose ? .063 : .038)*(1-v)**6+(nose ? .059 : .022)*v**8;
      const recess = .021*Math.exp(-96*(v-.45)**2);
      return [x*(radius(k*join,v)+d),mix(base,belt(k*join),v),
        k*(join+(corner-drop-recess-.047*f*f+d)*Math.cos(turn))];
    };
    const skin = d => patch(cols,levels.length-1,(u,v,i,j)=>face(k*(2*u-1),levels[j],d));
    part(skin(0),body,.084);
    // Sheets 0-6 and the original wheels fill the middle band. The last
    // band packs four front/rear pairs per row at half scale.
    const tile = car.sheet<8 ? [(car.sheet%2*2+end)*512+2,1026+Math.floor(car.sheet/2)*256,508,252] :
      [(car.sheet%4*2+end)*256+1,2049+Math.floor((car.sheet-8)/4)*128,254,126];
    const decals = skin(near ? .007 : .016), uv = decals.attributes.uv;
    for (let i=0; i<uv.count; i++) uv.setY(i,levels[Math.floor(i/(cols+1))]);
    part(carArtwork(decals,tile),white,nose ? -.24 : -.32);
    const [,y,z] = face(0,1-car.plate[end]/256,.024);
    registration(k,y,z);
    const lid = (f,v) => {
      const a = bed ? [f*half,heights[3],join] : sill(f,k), b = face(f,1);
      const ridge = Math.exp(-92*(Math.abs(f)-.69)**2);
      const height = (1-f*f)*Math.sin(PI*v)*(nose ? .044+ridge*(pickup ? .094 : .056) : .017);
      return [mix(a[0],b[0],v),mix(a[1],b[1],v)+height,mix(a[2],b[2],v)];
    };
    part(patch(cols,near ? 8 : 2,(u,v)=>lid(-k*(2*u-1),v)),body,.118);
    if (boxy && nose) for (const side of [-1,1]) {
      const [x,y,z] = lid(side*.874,.767);
      box(x,y+.018,z,.108,.036,.173,rubber);
      box(x,y+.053,z,.094,.044,.158,copper,-.15);
    }
    if (car===crv && !nose) for (const side of [-1,1]) {
      part(patch(2,4,(u,v) => {
        const p = lid(side*(.848+.069*v)-.081*(u-.5),v);
        p[1] += .008;
        return p;
      }),red,-.42);
      part(patch(2,2,(u,v)=>face(side*.917+.081*(u-.5),.848+.152*v,.012)),red,-.42);
    }
    if (near && (nose || !bed)) for (const side of [-1,1]) {
      part(patch(1,8,(u,v) => {
        const p = lid(side*mix(.893,.71,v)-k*(u-.5)*.008,v);
        p[1] += .005;
        return p;
      }),trim);
    }
    if (sport && nose) {
      part(patch(near ? 14 : 6,near ? 8 : 2,(u,v) => {
        const p = lid((2*u-1)*.548,v);
        p[1] += .006;
        return p;
      }),0x22252b,.071);
      part(shell([[.951,.345,-1.825,-1.211,.102],[1.033,.242,-1.826,-1.223,.058],
        [1.079,.201,-1.774,-1.468,.045]],near ? 4 : 1),body,.091);
      if (near) for (const x of [-.106,.106])
        roundedFace(part,.187,.041,.019,x,1.026,-1.833,rubber,.026,PI);
    }
    if (sport && !nose)
      part(shell([[1.032,.781,2.263,2.451,.077],[1.111,.809,2.369,2.487,.048]],near ? 4 : 1),trim,.071);
  }
  return axles;
}
