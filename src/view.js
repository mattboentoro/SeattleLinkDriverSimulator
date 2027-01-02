import * as T from 'three';
import { clamp } from './drive.js';
import { DECK_HEIGHT, terrainAt } from './routes.js';
import { inBellevue, landmarks, nearBellevue } from './geography.js';
import { dispose, ease, group, keep, mix, pitch, point, setTrack, yaw } from './gfx.js';
import { titleScene, sky } from './scenery.js';
import { leaves, sightline } from './vegetation.js';
import { outdoorTime, rainfall, rainStreaks, reflectionLight, skyLight, sunDirection } from './daylight.js';
import { Occlusion } from './occlusion.js';
import { cover, detail, trackScans } from './surfaces.js';
import { water } from './water.js';
import { busAtlas, carAtlas, plateAtlas } from './vehicles.js';
import { busLivery } from './service-vehicles.js';
import { DOORS, Train, LENGTH } from './train.js';
import { posterAtlas, shufflePosters } from './interior.js';
import { World } from './world.js';
import { Riders } from './riders.js';
import { portraits } from './rider-details.js';
import { Governor, standard, ultra } from './quality.js';

const passengerEye = 11.93;
const cabPan = .63, cabDown = .68, cabUp = .19;

export class View {
  constructor(canvas, context, assets) {
    this.canvas = canvas;
    this.renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
    this.renderer.shadowMap.enabled = true;
    // In this Three.js version only PCF, not PCFSoft, honors shadow.radius.
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xadddf5);
    this.camera = new T.PerspectiveCamera(52, 1, .049, 1560);
    this.camera.layers.enable(1);
    this.occlusion = new Occlusion(this.renderer, this.camera);
    this.governor = new Governor(ultra);
    this.lastFrame = 0;
    this.monitor = new T.PerspectiveCamera(54, 1.6, .08, 26);
    this.monitorBox = document.getElementById('door-monitor');
    this.aerial = keep(new T.Texture(assets.aerial));
    this.aerial.colorSpace = T.SRGBColorSpace;
    this.aerial.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.aerial.needsUpdate = true;
    detail.image = assets.detail;
    detail.needsUpdate = true;
    cover.image = assets.ground;
    cover.needsUpdate = true;
    trackScans.image = assets.track;
    trackScans.needsUpdate = true;
    portraits.image = assets.faces;
    portraits.needsUpdate = true;
    posterAtlas.image = assets.posters;
    posterAtlas.needsUpdate = true;
    leaves.image = assets.canopies;
    leaves.needsUpdate = true;
    plateAtlas.image = assets.plates;
    plateAtlas.needsUpdate = true;
    busAtlas.image = busLivery(assets.bus, assets.marks.agency);
    busAtlas.needsUpdate = true;
    carAtlas.image = assets.cars;
    carAtlas.needsUpdate = true;
    this.panorama = assets.panorama;
    this.marks = assets.marks;
    this.relief = new T.Texture(assets.mountains);
    this.relief.colorSpace = T.SRGBColorSpace;
    this.relief.anisotropy = 4;
    this.relief.needsUpdate = true;
    this.rainier = landmarks.find(p => p.kind === 'mountain').xy;
    this.sky = sky(this.scene, this.panorama, this.relief, this.rainier);
    this.probe = skyLight(this.panorama);
    this.mountain = this.sky.getObjectByName('rainier');
    this.ranges = this.sky.getObjectByName('cascades');
    this.sun = new T.DirectionalLight(0xffecd1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(innerWidth < 800 ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -58, right: 58, top: 54, bottom: -54, near: .5, far: 240 });
    this.sun.shadow.radius = this.sun.shadow.mapSize.x / 625;
    this.sun.shadow.intensity = .98;
    this.sun.shadow.normalBias = .018;
    this.sun.shadow.bias = -.000115;
    this.fill = new T.HemisphereLight(0xf4f8ff, 0xddc8ad);
    this.scene.add(this.sun, this.sun.target, this.probe, this.fill);
    this.setCamera(0);
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w < 1 || h < 1) return;
    this.renderer.setPixelRatio(this.governor.scale * Math.min(devicePixelRatio, 1.8, Math.sqrt(2550000 / (w * h))));
    this.renderer.setSize(w, h, false);
    this.occlusion.resize(this.renderer);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  release() {
    dispose(this.scene, true);
    this.sun.shadow.dispose();
    this.occlusion.dispose();
    this.aerial.dispose();
    this.relief.dispose();
    detail.dispose();
    cover.dispose();
    trackScans.dispose();
    portraits.dispose();
    posterAtlas.dispose();
    plateAtlas.dispose();
    busAtlas.dispose();
    carAtlas.dispose();
    water.uniforms.wind.value.dispose();
    this.panorama.dispose();
    this.renderer.dispose();
  }
  setCamera(number, side = 1) {
    this.mode = number;
    this.pan = 0;
    this.tilt = 0;
    this.orbitSide = side;
    this.zoom = 17;
  }
  drag(dx, dy) {
    const s = 2.5 / Math.min(this.canvas.clientWidth, this.canvas.clientHeight);
    if (this.mode === 3) {
      this.pan -= dx * s;
      this.tilt = clamp(this.tilt + dy * s, -.59, 1.24);
    } else if (this.mode === 0) {
      this.pan = clamp(this.pan - dx * s, -cabPan, cabPan);
      this.tilt = clamp(this.tilt - dy * s, -cabDown, cabUp);
    } else if (this.mode === 2) {
      this.pan = clamp(this.pan - dx * s, -Math.PI, Math.PI);
      this.tilt = clamp(this.tilt - dy * s, -.54, .43);
    }
  }
  frameDriver(platform = 0) {
    const c = this.camera, side = ease(Math.abs(this.pan) / cabPan);
    const down = Math.max(0, -this.tilt / cabDown), up = Math.max(0, this.tilt / cabUp);
    const glance = mix(side, 1, ease(down + up));
    // Widen the view on tablets and lift the eye over the desk on a downward look.
    c.fov = clamp(Math.atan(1.1 / c.aspect) * 360 / Math.PI, mix(69, 75, glance), 76);
    c.position.set(0, 2.071 + .084 * side * (1 - up - down) + .32 * ease(down), 1.759);
    const level = mix(.035, -.2, side);
    // Keep the rails and platform sign together on phones, but let a
    // manual look reach either side window regardless of the platform.
    const halfAngle = Math.atan(c.aspect * Math.tan(c.fov * Math.PI / 360));
    const look = platform * (1 - glance) * clamp(.58 - halfAngle, 0, Math.max(0, halfAngle - .15));
    c.rotation.set(mix(level, down ? -.57 : .16 - .055 * side, down + up),
      this.pan * clamp(1.1 / c.aspect, 1, 1.44) - look, 0, 'YXZ');
  }
  changeZoom(amount) { this.zoom = clamp(this.zoom * amount, 6, 42); }
  changeTrain(route) {
    if (this.train?.route.line === route.line && this.train.route.reverse === route.reverse)
      return shufflePosters(this.train.root);
    if (this.train) dispose(this.train.root);
    this.train = new Train(this.scene, route, this.marks);
  }
  menu(route) {
    if (this.playRoot) {
      dispose(this.playRoot);
      this.playRoot = this.world = this.riders = this.rain = null;
    }
    if (!this.hero) this.hero = titleScene(this.scene);
    this.changeTrain(route);
    this.train.showCab(null);
    this.train.straighten();
    this.sky.visible = true;
    this.ranges.visible = false;
    this.scene.fog = new T.Fog(0xc9d7df, 38, 342);
    this.resize();
    this.renderMenu();
  }
  renderMenu() {
    outdoorTime.value = 0;
    rainfall.value = 0;
    sightline.value = 0;
    const c = this.camera, a = c.aspect;
    c.up.set(0, 1, 0);
    c.fov = clamp(49 - (a - 1) * 10.5, 37.5, 53);
    const angle = .674, offset = Math.atan(.429 * a * Math.tan(c.fov * Math.PI / 360));
    const dist = 9.72 * Math.max(1, .897 / a);
    c.position.set(Math.sin(angle) * dist, 2.15, -Math.cos(angle) * dist);
    c.lookAt(c.position.x - Math.sin(angle - offset), 2.184, c.position.z + Math.cos(angle - offset));
    // Keep the Space Needle in the clear strip between the train and the
    // right edge, including when a portrait display crops the skyline.
    const tan = Math.tan(c.fov * Math.PI / 360);
    // Put the summit in the part of the title scene not covered by the
    // selection panel. While driving it always uses the geographic bearing.
    const stacked = innerWidth <= innerHeight;
    const peak = Math.atan((stacked ? -.47 : .56) * a * tan);
    const summitY = Math.max(.19, 73 / this.canvas.clientHeight);
    const size = clamp(((1 - 2 * summitY) * tan + .034) * Math.cos(peak) * 850 / 235, .5, 1);
    this.mountain.rotation.y = offset - angle - peak;
    this.mountain.scale.set(size * .86, size, 1);
    const da = Math.atan(.791 * a * tan);
    const bearing = angle - offset + da;
    const top = Math.max(.111, 79 / this.canvas.clientHeight);
    const height = 11.5 + (.5 + .017 / tan - top) * 218 * Math.cos(da) * tan;
    const landmark = this.hero.getObjectByName('landmark');
    landmark.position.set(c.position.x - 109 * Math.sin(bearing), -9.35, c.position.z + 109 * Math.cos(bearing));
    landmark.scale.setScalar(clamp(height / 48, .7, 1.13));
    this.draw(0, 0, false);
  }
  start(route) {
    if (this.hero) dispose(this.hero);
    if (this.playRoot) dispose(this.playRoot);
    this.hero = null;
    setTrack(route);
    this.changeTrain(route);
    this.playRoot = group(this.scene);
    this.rain = rainStreaks(this.train.segments);
    this.playRoot.add(this.rain);
    this.world = new World(this.playRoot, route, this.aerial, this.marks);
    this.riders = new Riders(this.playRoot, this.train);
    this.scene.fog = new T.Fog(0xc6dfef, 81, 390);
    this.setCamera(0);
    this.governor.reset();
    this.lastFrame = 0;
    this.resize();
  }
  pace() {
    const now = performance.now(), dt = (now - this.lastFrame) / 1000;
    const step = this.lastFrame && this.governor.sample(dt);
    this.lastFrame = now;
    if (step === 'extras') {
      standard();
      this.occlusion.standard();
    } else if (step === 'scale') this.resize();
  }
  render(d, showHud = true) {
    this.pace();
    outdoorTime.value = d.time;
    const c = this.camera, s = d.s;
    const cameraS = s - [1.76, LENGTH + 11, passengerEye, 8.2][this.mode];
    const terrain = terrainAt(d.route, cameraS);
    const underground = terrain.area === 'tunnel';
    rainfall.value = underground ? 0 : ease(d.rain);
    this.rain.visible = rainfall.value > 0;
    this.rain.material.uniforms.speed.value = d.v;
    const marker = d.route.geo.outbound(cameraS + 24);
    const bellevue = inBellevue(d.route, cameraS);
    const deck = bellevue ? Math.min(marker - 7270, 7744 - marker) / 81 : 0;
    const channel = this.mode === 3 ? d.route.geo.channelRamp(cameraS) : 0;
    const rise = underground ? 0 : ease(clamp(Math.max(deck, channel, d.route.height(cameraS) / DECK_HEIGHT), 0, 1));
    c.up.set(0, 1, 0);
    const openPortal = underground && (terrain.cut || (this.mode !== 3 || !terrain.station?.underground) &&
      (terrainAt(d.route,cameraS+70).area !== 'tunnel' ||
        this.mode === 3 && terrainAt(d.route,cameraS-LENGTH).area !== 'tunnel'));
    const enclosed = underground && !openPortal;
    this.sky.visible = !enclosed;
    this.scene.background.set(enclosed ? 0x112131 : 0xadddf5);
    this.scene.fog.color.set(enclosed ? 0x1b2c3d : 0xc6d6df);
    this.scene.fog.near = enclosed ? 49 : 38;
    const city = nearBellevue(d.route, cameraS) ? ease(clamp(Math.min(marker - 6590, 7970 - marker) / 275, 0, 1)) : 0;
    const airfield = this.mode === 3 && d.route.line === 1 ?
      ease(clamp((779 - Math.abs(marker - 8745)) / 330, 0, 1)) : 0;
    this.scene.fog.far = enclosed ? 175 : 427 + Math.max(city, airfield) * 338;
    const [east, south] = d.route.geo.locate(s);
    const mx = this.rainier[0] - east, mz = this.rainier[1] - south;
    this.ranges.visible = true;
    this.ranges.position.set(-east, 0, -south).multiplyScalar(this.ranges.scale.x);
    this.mountain.rotation.y = Math.atan2(mx, mz);
    const scale = 49000 / Math.hypot(mx, mz);
    this.mountain.scale.set(scale * .83, scale, 1);
    this.train.showCab(this.mode === 0 ? d : null);
    this.train.move(s, d.slide, d.stop.side);
    this.train.info.update(d);
    const azimuth = this.pan + this.orbitSide * .718;
    const vibration = Math.sin(s * 1.97) * d.v * .00039 + Math.sin(d.time * 76) * d.shake * .104;
    const wide = c.aspect > 2;
    sightline.value = 0;
    if (this.mode === 0 || this.mode === 2) {
      if (this.mode === 0) {
        const station = terrain.station;
        this.frameDriver(station ?
          station.side * ease(clamp((22 - Math.abs(station.s - s)) / 16, 0, 1)) : 0);
      } else {
        c.fov = 54 + (c.aspect < 1 ? 11 : wide ? -6 : 0);
        c.position.set(0, 1.824, passengerEye);
        c.rotation.set(this.tilt - .03, this.pan, 0, 'YXZ');
      }
      c.position.y += vibration;
      c.position.z -= .159 * d.jolt;
      this.train.cab.localToWorld(c.position);
      c.rotation.x += pitch(s - 6.3) - .076 * d.jolt;
      c.rotation.y += yaw(s - 6.3);
      c.rotation.z = vibration * .16;
    } else if (this.mode === 1) {
      sightline.value = 22;
      c.fov = wide ? 49 : 58;
      const rear = s - LENGTH;
      // Stay over our track while the other two tracks climb alongside us.
      const at = d.route.geo.outbound(cameraS);
      const open = d.route.line === 1 ? 5250 : 4950;
      let room = underground ? 0 : ease(clamp(Math.max(4830 - at, at - open) / 36, 0, 1));
      if (d.route.line === 1) {
        const airport = ease(clamp(Math.min(marker - 8130, 9260 - marker) / 42, 0, 1));
        const glass = ease(clamp((Math.abs(marker - 8270) - 54) / 30, 0, 1));
        room *= 1 - airport * (1 - glass * .49);
      } else if (bellevue) {
        const outside = ease(clamp(Math.max(6898 - marker, marker - 7316) / 36, 0, 1));
        const island = ease(clamp((Math.abs(marker - 7615) - 58) / 34, 0, 1));
        room *= outside * (.34 + .66 * island);
      }
      c.position.set(...point(rear - 10.85 - 5 * rise, 1.38 + room * (5.5 + 5.6 * rise),
        4.61 + room * (1.94 - 2.28 * rise) + vibration));
      c.lookAt(...point(rear + (c.aspect < .7 ? 6.4 : 10.8), 0, 1.46 - 3.6 * rise));
    } else {
      c.fov = 49;
      const a = azimuth - yaw(s - 8.2);
      const depth = -d.route.height(cameraS);
      const floor = depth > 0 && !bellevue ? Math.atan2(depth,6.6) : .095 - .4 * rise;
      const angle = Math.max(underground ? .62 : floor, this.tilt + .275);
      const radius = this.zoom * (c.aspect < 1 ? 1.38 : 1) * (1 + .48 * rise), dist = radius * Math.cos(angle);
      sightline.value = radius;
      // A near orbit should face the car, not the underside of the deck.
      const lateral = dist * Math.abs(Math.sin(azimuth));
      const low = rise * ease(clamp((lateral - 6) / 15, 0, 1));
      const [x, y, z] = point(s - 8.2, 0, 1.64 - 3.86 * low);
      const plaza = bellevue ? ease(clamp(Math.min(marker - 7200, 7302 - marker) / 29, 0, 1)) : 0;
      // An end-on view can be uphill of the car over I-405. Clear the
      // deck under the lens, not just the lower deck under the train.
      const underLens = d.route.height(cameraS + dist * Math.cos(azimuth));
      const minimum = Math.max(.79 + plaza*6, y + .18 - low*6, underLens + 2.5 - 13*low);
      c.position.set(x + dist * Math.sin(a), Math.max(minimum, y + radius * Math.sin(angle)), z - dist * Math.cos(a));
      c.lookAt(x, y, z);
    }
    if (!d.training) this.riders.update(d,c.position);
    this.world.update(d, this.mode, enclosed, Math.sin(azimuth), underground, c, this.scene.fog.far);
    const [x, y, z] = point(this.mode === 0 ? s + 15 : s - 21);
    this.draw(x, z, this.mode === 3 ? enclosed : underground, y);
    this.monitorBox.hidden = !showHud || this.mode !== 0 || !d.platform || d.doors === 'closed';
    if (!this.monitorBox.hidden) this.drawDoorMonitor(d);
  }
  drawDoorMonitor(d) {
    const { x, bottom, width, height } = this.monitorBox.getBoundingClientRect();
    const y = this.canvas.clientHeight - bottom, side = d.stop.side;
    const c = this.monitor, door = d.s - DOORS[0];
    c.position.set(...point(door + 2.38, 3.41 * side, 2.81));
    c.lookAt(...point(door - .3, side * 1.64, 1.55));
    c.aspect = width / height;
    c.updateProjectionMatrix();
    const renderer = this.renderer;
    renderer.setViewport(x, y, width, height);
    renderer.setScissor(x, y, width, height);
    renderer.setScissorTest(true);
    renderer.shadowMap.autoUpdate = false;
    renderer.render(this.scene, c);
    renderer.shadowMap.autoUpdate = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
  }
  draw(x, z, underground, height = 0) {
    this.sun.target.position.set(x, height, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDirection, 135);
    this.sun.intensity = underground ? .34 : 3.56 - 2.3 * rainfall.value;
    reflectionLight.value = underground ? 0 : 1 - .46 * rainfall.value;
    this.probe.intensity = underground ? 0 : .48;
    this.fill.color.set(underground ? 0xe5f6ff : 0xf4f8ff);
    this.fill.groundColor.set(underground ? 0xb9b9c4 : 0xffdec6);
    this.fill.intensity = underground ? 1.83 : .34 + .2 * rainfall.value;
    this.sky.position.copy(this.camera.position);
    this.camera.updateProjectionMatrix();
    this.occlusion.render(this.renderer, this.scene, this.camera, underground ? .1 : !this.hero && this.mode === 2 ? .24 : 1);
  }
}
