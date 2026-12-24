import * as THREE from 'three';
import { City, Path, F, HILL } from './city.js';
import { World, clamp, mix, smooth, rand, glowTex, poolTex } from './world.js';
import { SIGHTS } from './sights.js';
import { MapView } from './map.js';
import { Build } from './models.js';
import { RIDES, build, makeRide, far as tiny } from './rides.js';
import { Walker } from './foot.js';
import { Locals } from './locals.js';
import { FEEL } from './feel.js';
import { Sound } from './audio.js';
import { Settings, ROWS, rulesCode, readRules } from './settings.js';
import { Crash, against } from './crash.js';
import { StartScreen } from './start.js';
import { Radio } from './radio.js';
import { decode, encode, anyLook, paints } from './look.js';
import { Dresser } from './dresser.js';
import { Friends, together, isCode, newCode } from './friends.js';
import { Jobs } from './jobs.js';
import { t as say, nm, sub, thai, gather, speak, missing } from './lang.js';
import { hourNow, sunAt, lightOf, TIMES, Weather, Rain, Lamps, wetRoad } from './sky.js';
import { begin, shared, shiny, skyLight, cloudTexture, Picture } from './real.js';

const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const weak = touch || (navigator.hardwareConcurrency || 8) <= 4;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('doi-suthep-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('doi-suthep-' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const KMH = 3.6;
gather(document.documentElement); speak((store.get('settings', null) || {}).lang || (/^th/i.test(navigator.language) ? 'th' : 'en')); // before anything is shown
function firstLook() { // a new rider starts with random colours, and keeps them
  const code = store.get('look', null); if (code) return decode(code); const old = store.get('color', null), look = anyLook(old === null ? {} : { scooter: old }); store.set('look', encode(look)); return look;
}
const st = { mode: 'load', s: 0, off: 0, rel: 0, v: 0, lean: 0, roll: 0, bar: 0, fork: 0, stop: null, yaw: 0, pitch: 0, look: firstLook(), photos: store.get('photos', {}), time: 0, hour: 9, km: 0, route: null, hold: 0, rate: 0, afoot: false };
const keys = {}, sound = new Sound(), radio = new Radio(sound, () => { radioLabel(); if (st.tuned) { st.tuned = false; toast(radio.station ? say('{0}: {1}', say(radio.station.name), say(radio.song)) : say('Radio off')); } }); sound.on = store.get('sound', true);
const set = new Settings({ store, touch, changed: id => apply(id), about: id => id === 'weather' ? weather.about() : '', may: () => mayRule(), lead: () => !!friends?.lead, share: id => shareRule(id), needsReload: () => lowNow() !== low || edges !== (!lowNow() && opt.quality !== 'high') }), opt = set.v, lowNow = () => opt.quality === 'low' || opt.quality === 'auto' && weak, low = lowNow(), edges = !low && opt.quality !== 'high', CRUISE = () => opt.cruise / KMH;
const weather = new Weather({ store, pick: () => opt.weather, told: () => { skyText(); const n = document.querySelector('[data-about=weather]'); if (n) n.textContent = weather.about(); if (st.mode === 'menu') weather.jump(); dirty = 3; } });
let ready = false, chooser, dirty = 0, share = 1; // dirty: pictures still to draw while paused; share: lowered when the game runs slowly
function sharp() { // how many screen dots to draw. Auto stops at 1.2 million a picture, which keeps laptops cool.
  const q = opt.quality, most = q === 'low' ? 1 : q === 'medium' ? 1.25 : q === 'high' ? 1.75 : weak ? 1.5 : Math.min(1.5, Math.max(.8, Math.sqrt(1.2e6 / (innerWidth * innerHeight)))); return Math.max(.7, Math.min(devicePixelRatio, most) * share);
}
function apply(id) { // a setting was changed, or the game has just started
  if (!ready) return; const all = !id; dirty = 3; if (all || id === 'all' || id === 'music' || id === 'fx') sound.volume(opt); if (all || id === 'radio' || id === 'play') { st.tuned = id === 'radio'; radio.tune(opt.radio !== 'auto' ? opt.radio : naughty() ? 'fast' : 'slow'); st.tuned = false; } if (all || id === 'keys' || id === 'play') hints(); if (all || id === 'swap') document.body.classList.toggle('swap', !!opt.swap);
  if (all || id === 'mini') $('miniBtn').hidden = !opt.mini; if (all || id === 'cam') snap = true; if (all || id === 'traffic') traffic.forEach((t, i) => { if (i >= opt.traffic) { t.path = null; t.m.visible = false; } });
  if (all || id === 'play') { document.querySelectorAll('[data-play]').forEach(b => b.setAttribute('aria-pressed', b.dataset.play === opt.play)); $('oops').hidden = !naughty(); st.safe = Math.max(st.safe || 0, st.time + 2); if (!all && st.mode !== 'menu') toast(say(naughty() ? 'Naughty mode. You can hit things now!' : 'Chill mode. Nothing can hurt you.')); if (!naughty()) calmDown(); }
  if (id === 'lang') { speak(opt.lang); chooser.draw(); soundLabel(); radioLabel(); hints(); pads(); skyText(); fullLabel(); if (map) { map.index = null; map.miniT = 0; map.quick(); map.draw(); } homeTop = undefined; st.navT = 0; if (st.mode === 'photo') card(st.stop); if (!$('settings').hidden) set.draw(); if (!$('company').hidden) companyDraw(); if (!$('dress').hidden) dresser.draw(); jobs.spoken(); }
  if (id === 'when') { st.hour = st.base = timeOf(opt.when); clock(); skyText(); } if (id === 'weather') { weather.jump(); weather.ask(); skyText(); }
  if (all || id === 'quality') { const q = opt.quality, weakNow = lowNow(); slow = frames = 0; share = 1; picture.on = q === 'high'; picture.fine = q === 'high'; picture.free(); sun.castShadow = !weakNow; world.radius = q === 'low' ? 260 : weakNow ? 330 : q === 'high' ? 500 : 400; size(); }
}
function hints() { // wherever the game names a key, it names the one the player chose
  const k = id => set.key(id), both = (a, b) => [k(a), k(b)].filter(Boolean).join(' '), rows = [[both('left', 'right'), 'Steer'], [both('up', 'down'), 'Faster, slower'], [both('left', 'right') && say('Hold {0}', both('left', 'right')), 'Turn into the street at a corner'], [k('down') && both('left', 'right') && say('{0} with {1}', k('down'), both('left', 'right')), 'Turn round'], [k('map'), 'Map'], [k('photo'), 'Photo'], [naughty() && k('use'), 'Get off, get on, take a vehicle'], [k('job'), 'Jobs'], [k('radio'), 'Radio'], [k('settings'), 'Settings']];
  const d = $('keyList'); d.textContent = ''; for (const [a, b] of rows) if (a) { const t = document.createElement('dt'), n = document.createElement('dd'); t.textContent = a; n.textContent = say(b); d.append(t, n); } $('pullKey').textContent = touch ? '' : k('stop'); $('pullKey').hidden = touch || !k('stop'); $('shotKey').textContent = touch ? '' : k('stop'); $('shotKey').hidden = touch || !k('stop'); $('useKey').textContent = touch ? '' : k('use'); $('useKey').hidden = touch || !k('use');
}
const naughty = () => opt.play === 'naughty'; let friends, dresser, invited = null; const riding = () => ['ride', 'turn', 'crash', 'stopping', 'foot', 'swap'].includes(st.mode);
let bike, own, left = [], walker, locals, jobs; // bike: what the player rides or drives now, null on foot. own: their own scooter. left: other people's vehicles that were left standing
let crash, rain, glows, picture, paint, renderer, scene, cam, city, world, map, sun, hemi, sky, head, warm, crown, traffic = [], path;

const SKY = [ // from a clear morning to dusk
  { t: 0, top: '#2f62a6', mid: '#7fa9d2', low: '#dfe3de', fog: '#c3d0d8', sun: '#ffe6c0', si: 3.6, hi: 1.2, hs: '#a9c4e8', hg: '#6a6450', cl: '#fff8ea', cs: '#9aa7ba' },
  { t: .5, top: '#2f62a6', mid: '#84abd0', low: '#e2e2d6', fog: '#c6cfd2', sun: '#ffe8c8', si: 3.6, hi: 1.2, hs: '#a9c4e8', hg: '#6a6450', cl: '#fff8ea', cs: '#9aa7ba' },
  { t: .7, top: '#3a66a6', mid: '#a9b9c6', low: '#f2d6a4', fog: '#d2c3a8', sun: '#ffd39c', si: 3.2, hi: 1.15, hs: '#b0c0dc', hg: '#786a54', cl: '#fff0d2', cs: '#a49da2' },
  { t: .86, top: '#3a4f8e', mid: '#cf9a92', low: '#f79a60', fog: '#b98d84', sun: '#ff9d66', si: 2.1, hi: 1.45, hs: '#a6a8d4', hg: '#7c6864', cl: '#ffc59a', cs: '#7d6a84' },
  { t: 1, top: '#1a2454', mid: '#5b5190', low: '#d9705f', fog: '#514f80', sun: '#c98aa0', si: .7, hi: 1.6, hs: '#7f8cd0', hg: '#5a5878', cl: '#d98a80', cs: '#43406e' },
  { t: 1.25, top: '#050914', mid: '#0e162b', low: '#2f3145', fog: '#1a1f30', sun: '#b4c4e2', si: .5, hi: 1.2, hs: '#5f6b8e', hg: '#4a4038', cl: '#2a3148', cs: '#10151f' },
].map(k => { const o = { ...k }; for (const n of ['top', 'mid', 'low', 'fog', 'sun', 'hs', 'hg', 'cl', 'cs']) o[n] = new THREE.Color(k[n]); return o; });
const C1 = new THREE.Color();
const SUNNOW = new THREE.Vector3(), MOON = new THREE.Vector3(-.35, .72, .45).normalize(), GREY = new THREE.Color(), WHITE = new THREE.Color('#ffffff'), dull = (c, k, dim) => c.lerp(GREY.setScalar((c.r * .3 + c.g * .55 + c.b * .15) * dim), k);
const timeOf = id => TIMES.find(t => t[0] === id)[2]();
function air(dt) { // the light for this hour and this weather
  if (opt.when === 'now') st.hour = hourNow(); else if (st.shared) st.hour = (st.base + (opt.clock ? (Date.now() - st.shared) / 1000 * 11 / 900 : 0)) % 24; /* the same for everyone in a room */ const w = weather.step(Math.min(dt, .5), calm); if (weather.boom) sound.thunder(); sunAt(st.hour, SUNNOW); const t = lightOf(SUNNOW.y), over = w.over, haze = smooth(.0006, .0036, w.fog), dim = 1 - .25 * over - .3 * w.storm;
  let i = 0; while (i < SKY.length - 2 && SKY[i + 1].t < t) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((t - a.t) / (b.t - a.t), 0, 1), l = n => C1.copy(a[n]).lerp(b[n], k), u = sky.material.uniforms, flash = weather.flash;
  u.top.value.copy(dull(l('top'), over * .8, dim * 1.5)); u.mid.value.copy(dull(l('mid'), over * .85, dim)); u.low.value.copy(dull(l('low'), over * .85, dim * .85)); dull(l('fog'), Math.max(over, haze * .5) * .8, dim * .9); if (flash > .02) C1.lerp(WHITE, flash * .25); scene.fog.color.copy(C1); scene.fog.density = w.fog; u.fog.value.copy(C1); u.cl.value.copy(dull(l('cl'), over * .85, dim * .74)); u.cs.value.copy(dull(l('cs'), over * .85, dim * .95)); if (flash > .02) u.cl.value.lerp(WHITE, flash * .5);
  const night = smooth(1.02, 1.12, t), moving = 1 - .92 * (smooth(.98, 1.05, t) - smooth(1.08, 1.2, t)); /* the moon takes over while hardly any light falls */ SUN.copy(night > .5 ? MOON : SUNNOW); u.sun.value.copy(SUN); SUN.y = Math.max(SUN.y, .16); SUN.normalize(); u.moon.value = night > .5 ? 1 : 0; u.glow.value = (1 - Math.min(1, t) * .55) * (night > .5 ? smooth(1.08, 1.2, t) * 1.6 : 1); u.stars.value = smooth(.92, 1.15, t); u.over.value = over; u.haze.value = haze;
  sun.color.copy(l('sun')); hemi.color.copy(dull(l('hs'), over * .7, 1.1)); hemi.groundColor.copy(l('hg')); sun.intensity = mix(a.si, b.si, k) * moving * (1 - .84 * over) * (1 - .5 * haze); hemi.intensity = mix(a.hi, b.hi, k) * 1.4 * (1 + .3 * over - .35 * w.storm) + flash * 2.2; shared.day.value = Math.min(1, sun.intensity / 3 + over * .25 * (1 - smooth(.8, 1.1, t))); paint.envMapIntensity = .05 + .95 * Math.max(shared.day.value, (1 - smooth(.8, 1.1, t)) * .45); world.wet.userData.sky.value.copy(u.mid.value).lerp(u.low.value, .45); wetRoad(weather.wet, world.wet.userData.sky.value);
  const n = Math.max(smooth(.6, .95, t), .5 * w.storm, .35 * smooth(.3, .7, w.rain), .4 * haze); /* lights go on in the dark, in heavy rain and in fog */ world.night(n, (1 - over * .5) * (1 - haze)); st.torch = mix(st.torch ?? 1, st.afoot ? .2 : 1, 1 - Math.exp(-3 * dt)); head.intensity = n * (150 + 170 * night) * st.torch; warm.intensity = n * 170; crown.intensity = n * 1500; lamps(n > .02);
  rain.step(dt, w.rain, cam, P.dx * st.v, P.dz * st.v, u.low.value); glows.begin(); if (n > .02) { if (bike) glows.add(P.x, P.y - (st.sink || 0), P.z, Math.sin(P.head - st.rel), Math.cos(P.head - st.rel), bike.two ? 1.5 : bike.len * 2, bike.two ? 0 : .62, bike.two ? .62 : .72, cam.position, n * .8); for (const t of traffic) if (t.m.visible) { const two = small(t); glows.add(t.x, t.y, t.z, t.hx || 0, t.hz || 0, t.len, two ? 0 : .62, two ? .75 : .72, cam.position, n); } for (const f of friends.out) if (f.mesh.visible && RIDES[f.what]) { const two = RIDES[f.what].two; /* none for a friend who walks */ glows.add(f.x, f.y, f.z, Math.sin(f.h), Math.cos(f.h), two ? 1.5 : f.long * 2, two ? 0 : .62, two ? .75 : .72, cam.position, n); } } glows.end(n > .02); return n;
}
let lampsReady = 0;
function lamps(on) { // by day the lamps are left out of every surface, which is less work. Both versions are prepared early, so nothing stops at dusk.
  const set = v => { head.visible = warm.visible = crown.visible = v; }; if (!lampsReady && ready && st.mode === 'ride' && st.km > .05) { lampsReady = 1; set(!on); renderer.compile(scene, cam); } set(on);
}
function setup() {
  // a solid picture (no alpha), so the computer doesn't have to blend the whole screen with the page behind it
  const how = { alpha: false, antialias: edges, depth: true, stencil: false, powerPreference: opt.quality === 'high' ? 'default' : 'low-power' }; renderer = new THREE.WebGLRenderer({ canvas: $('view'), context: $('view').getContext('webgl2', how) || undefined, antialias: edges });
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.12;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#c3d0d8', .00015); cam = new THREE.PerspectiveCamera(58, 1, .3, 18000);
  begin(); paint = shiny(skyLight(renderer)); picture = new Picture(renderer, scene, cam, true);
  hemi = new THREE.HemisphereLight('#cfe3ee', '#b99a72', 1.2); sun = new THREE.DirectionalLight('#ffd49a', 2.6); scene.add(hemi, sun, sun.target);
  { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; sun.castShadow = !low; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 420 }); sun.shadow.bias = -.00015; sun.shadow.normalBias = .05; /* small, or the shadow comes away from the wheels */ }
  sky = new THREE.Mesh(new THREE.SphereGeometry(14000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, sun: { value: SUN.clone() }, glow: { value: 1 }, stars: { value: 0 }, over: { value: 0 }, haze: { value: 0 }, moon: { value: 0 }, cl: { value: new THREE.Color() }, cs: { value: new THREE.Color() }, clouds: { value: cloudTexture(renderer) }, tN: shared.noise },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,fog,sun,cl,cs; uniform float glow,stars,over,haze,moon; uniform sampler2D clouds,tN;
      float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
      void main(){ vec3 n=normalize(d); float y=n.y; vec3 c=mix(low,mid,smoothstep(.02,.2,y)); c=mix(c,top,smoothstep(.14,.62,y)); 
        float s=max(dot(n,normalize(sun)),0.); c+=mix(cl,vec3(1.,.72,.4),.4)*(pow(s,8.)*.16+pow(s,300.)*.9)*glow*(1.-over)*(1.-moon); c+=mix(vec3(1.,.93,.8)*3.,vec3(.75,.8,.9),moon)*smoothstep(.99955,.9998,s)*glow*(1.-over)*(1.-haze); c+=vec3(.05,.07,.12)*pow(s,60.)*moon*(1.-over);
        if(y>.03){ vec2 q=n.xz/(y+.12)*vec2(.55,1.6); float v=texture2D(tN,q*.25).r; c=mix(c,mix(mid,cl,.6),smoothstep(.5,.9,v)*.22*smoothstep(.03,.16,y)); }
        if(y>0.&&y<.75){ vec2 k=texture2D(clouds,vec2(atan(n.x,n.z)/6.28318+.5,y/.75)).rg; vec3 cc=mix(cs,cl,smoothstep(.15,.85,k.g)); cc=mix(cc,mix(low,fog,.4),smoothstep(.10,.0,y)*.75); c=mix(c,cc,k.r*smoothstep(.0,.08,y)*(1.-over)*(1.-haze)); }
        if(over>0.&&y>-.02){ vec2 q=n.xz/(max(y,0.)+.16); float v=texture2D(tN,q*.11).r*.65+texture2D(tN,q*.31+.4).r*.35; c=mix(c,mix(mix(cs,cl,smoothstep(.3,.7,v)),fog,1.-smoothstep(.0,.22+haze*.4,y)),over); }
        if(stars>0.){ vec3 g=floor(n*300.); c+=step(.9983,h(g))*(1.-over)*(1.-haze)*stars*smoothstep(.15,.5,y)*.8; } gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=mix(linearToOutputTexel(vec4(fog,1.)).rgb,gl_FragColor.rgb,smoothstep(-.02,.09+haze*.5,y)); // the far land is this same colour
      }` })); sky.frustumCulled = false; { const last = new THREE.Group(); last.renderOrder = 90; /* last, so only the open sky is worked out */ last.add(sky); scene.add(last); }
  head = new THREE.SpotLight('#ffe9c4', 0, 95, .42, 1, 1.15); warm = new THREE.PointLight('#ffb45e', 0, 60, 1.5); crown = new THREE.PointLight('#ffc061', 0, 90, 1.4); scene.add(head, head.target, warm, crown);
  crash = new Crash({ scene, mat: paint, calm, low, sound, home: mountAt, light: () => .25 + .75 * shared.day.value, ground: (x, z, y) => world.floor(x, z, y), touch: solid }); { const o = { scene, mat: paint, calm, low, sound, bits: crash.bits, light: () => .25 + .75 * shared.day.value, ground: (x, z, y) => world.floor(x, z, y), touch: solid }; walker = new Walker({ ...o, touch: (x, z, y, r) => deeper(solid(x, z, y, r), friendAt(x, z, y, r)), hit: struck }); locals = new Locals(o); } rain = new Rain(scene, low ? 700 : 1300); glows = new Lamps(scene, glowTex(), 20); friends = new Friends({ scene, mat: paint, under, calm, hello: () => ({ n: store.get('name', ''), c: st.look.scooter, l: encode(st.look) }), event: company, plan, ruled, mine, hitBy, tumble: (home, near) => new Crash({ scene, mat: paint, calm, low, home, light: () => .25 + .75 * shared.day.value, sound: { thud: k => near() && sound.thud(k * near()), scrape: k => near() && sound.scrape(k * near()), crash: (k, kind) => near() && sound.crash(k * near(), kind) }, ground: (x, z, y) => world.floor(x, z, y), touch: (x, z, y, r) => world.touch(x, z, y, r) }) }); st.hour = timeOf(opt.when); weather.ask(); setInterval(() => { if (!document.hidden) weather.ask(); }, 60000);
  addEventListener('resize', size); size(); addEventListener('resize', () => { homeTop = undefined; dirty = 3; }); document.fonts.ready.then(() => { homeTop = undefined; });
}
const SUN = new THREE.Vector3(.62, .55, -.2).normalize();
function size() { const w = innerWidth, h = innerHeight; dirty = 3; renderer.setPixelRatio(sharp()); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = baseFov(); cam.updateProjectionMatrix(); map?.draw(); }
const baseFov = () => innerWidth < innerHeight ? 70 : st.mode === 'menu' ? 47 : 56; // the home page looks a little closer at the city
const sunk = e => city.f[e] & F.RAISED ? 0 : .022 * city.c[e]; // smaller roads are drawn a little lower, and wheels must touch them
let homeTop, underMat; function under(w, l) { // the soft dark patch right under a vehicle, there in every light
  underMat ||= new THREE.MeshBasicMaterial({ map: poolTex(), alphaMap: null, color: '#000000', transparent: true, opacity: .62, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), underMat); o.position.y = .025; return o;
}
const fresh = kind => makeRide(kind, { scene, mat: paint, look: paints(st.look), under, calm });
function repaint() { // the player looks different now, and so do the vehicles they have sat on
  const look = paints(st.look), again = r => { const n = fresh(r.kind); n.place(r.x, r.y, r.z, r.h, r.root.rotation.x); for (const k of ['road', 'hurt', 'dead', 'smoke']) n[k] = r[k]; if (r === bike) { bike = n; n.sit(true); } if (walker.ride === r) walker.ride = n; if (walker.shut?.r === r) walker.shut.r = n; if (st.into === r) st.into = n; r.gone(); return n; };
  if (!own) { own = bike = fresh(7); own.sit(true); } else { const other = bike !== own && bike; own = again(own); if (other) again(other); left = left.map(again); } crash.dress(look); walker.dress(look);
}
function mine() { // what friends are told about this player
  const w = walker, down = st.mode === 'crash' || w.on && w.act === 'fall', q = st.mode === 'crash' ? P : w.on ? w : bike?.root.position || P;
  return { x: q.x, y: q.y, z: q.z, h: w.on ? w.h : bike ? bike.root.rotation.y : P.head, v: st.paused ? 0 : w.on ? Math.max(0, w.v) : st.v, lean: bike ? bike.tilt.rotation.z - (bike.q?.lift || 0) : 0, w: w.on ? 9 : bike?.kind ?? 7, f: down ? 1 : !riding() && st.mode !== 'photo' ? 2 : !naughty() ? 0 : st.paused || st.time < (st.safe || 0) || !['ride', 'turn', 'foot'].includes(st.mode) ? 4 : 3 };
}
function redress(look) { st.look = look; store.set('look', encode(look)); badge(); if (st.mode === 'crash') st.changed = true; else repaint(); friends.again(); dirty = 3; }
function badge() { const L = paints(st.look); $('lookBtn').style.setProperty('--a', L.hatCol); $('lookBtn').style.setProperty('--b', L.pattern ? L.second : L.hatCol); $('lookBtn').style.setProperty('--v', L.visor); }
// ---- the road ahead. The path always reaches well past what the rider can see.
const NEAR = 720, wayOk = (e, way) => way > 0 || !(city.f[e] & F.ONE);
const realExit = (p, o) => Math.cos(o.turn) > -.9 && !(city.f[o.e] & F.SHUT) && (city.c[o.e] < 6 || city.c[p.e] > 5 || (city.n[o.e] >= 0 && city.len[o.e] > 30)) && (city.len[o.e] > 22 || city.deg[city.far(o.e, p.node)] > 1);
function pick(X, p) { // the road goes on straight by itself, but a real turn is the rider's: null means the bike waits there to be steered
  if (!X.length) return null; const o = X[0], R = X.filter(o => realExit(p, o)), r = st.route; if (r) { const k = r.steps.findIndex((q, j) => j >= r.i && q.e === p.e && q.way === p.way), n = k >= 0 && r.steps[k + 1] && X.find(o => o.e === r.steps[k + 1].e); if (n && (Math.abs(n.turn) < .6 || R.length < 2)) return n; }
  if (R.length < 2 || Math.abs(o.turn) < 1 || city.pair(p.node).get(p.e) === o.e || (city.n[o.e] >= 0 && city.n[o.e] === city.n[p.e] && R.every(q => q === o || city.c[q.e] > city.c[p.e] + 1))) return o; return null;
}
function grow() { path.extend(st.s + NEAR, pick); path.keep = st.s + 2; }
function setPath(e, way, along, off, at) { crash?.stop(); st.lift = 0; path = new Path(city, e, way, along); st.s = clamp(path.s0, 2, Math.max(2, path.L - 6)); if (at) st.s = Math.max(.5, path.project(at.x, at.z, path.s0, 40).s); path.keep = st.s; grow(); st.off = off ?? path.laneOff(st.s, 'moto'); st.last = -1; }
function snapTo(x, z, hx, hz, exact) { // the road nearest to a point, on the legal side. exact: the player pointed at this very street, however small
  const n = exact && city.nearRoad(x, z, 1500, e => !(city.f[e] & F.SHUT) && city.len[e] > 12) || city.nearRoad(x, z, 1500, e => city.c[e] < 6 && !(city.f[e] & F.SHUT) && city.len[e] > 12) || city.nearRoad(x, z, 4000); if (!n) return null; n.way = city.f[n.e] & F.ONE ? 1 : hx === undefined ? (city.c[city.E ? n.e : 0] >= 0 && exitsOut(n.e, 1) >= exitsOut(n.e, -1) ? 1 : -1) : n.dx * hx + n.dz * hz >= 0 ? 1 : -1; return n;
}
const exitsOut = (e, way) => { const v = way > 0 ? city.b[e] : city.a[e]; return city.deg[v] > 1 ? 1 : 0; };
const here = () => { const it = path.item(st.s); return { e: it.e, way: it.way, along: clamp(it.way > 0 ? st.s - it.s0 : city.len[it.e] - (st.s - it.s0), 0, city.len[it.e]) }; };
// the next junction where there is something to choose
function junction() {
  for (let i = 0; i < path.plan.length; i++) { const p = path.plan[i]; if (p.s1 < st.s + 1 || !p.exits) continue; if (p.s1 - st.s > 34 + st.v * 5.5) return null; const all = p.exits.filter(o => o.e === p.out || realExit(p, o) || o.e === st.route?.steps[st.route.i + 1]?.e); if (all.length < 2) continue;
    const L = all.filter(o => o.turn < -.42), R = all.filter(o => o.turn > .42), out = all.find(o => o.e === p.out), best = (A) => A.find(o => o === out) || A[0]; return { i, p, all, d: p.s1 - st.s, left: best(L), right: best(R), ahead: all.find(o => Math.abs(o.turn) <= .42), out }; } return null;
}
// ---- directions. They say where to turn; the rider does the turning. steps[i] is the road the rider is on now.
const replan = () => { const i = path.plan.indexOf(path.item(st.s)); if (path.canTurn(i)) path.trim(i); else if (i + 1 < path.plan.length && path.canTurn(i + 1)) path.trim(i + 1); grow(); };
function ways(h, to) { const a = city.route(h, to), b = wayOk(h.e, -h.way) ? city.route({ ...h, way: -h.way }, to) : null; return b && (!a || a.steps[0]?.e === h.e || b.length + 300 < a.length) ? { ...b, way: -h.way } : a && { ...a, way: h.way }; } // turning round only when it saves a good bit
function reroute() { const r = st.route, h = here(), q = ways(h, r.to); if (!q) { st.route = null; toast(say('No road goes there from here')); return; } r.steps = [{ e: h.e, way: q.way }, ...q.steps]; r.i = 0; replan(); }
function goTo(place) { // place: {x, z, name}
  const n = city.nearRoad(place.x, place.z, 900, e => !(city.f[e] & F.SHUT) && city.c[e] < 7) || city.nearRoad(place.x, place.z, 5000); if (!n) return null; st.route = { to: { e: n.e, along: n.along, x: n.x, z: n.z }, place, steps: [], i: 0 }; reroute(); return st.route;
}
function goJob(s, place) { // to where an order waits, or whoever waits for it: this very spot
  st.route = { to: { e: s.e, along: s.along, x: s.x, z: s.z }, place, steps: [], i: 0, job: true }; reroute(); st.navT = -9; return !!st.route;
}
function guide() { // the next turn on the planned way
  const r = st.route; if (!r || st.mode === 'turn') return st.guide = r ? st.guide : null; const h = here(); if (r.steps[r.i].e !== h.e) { const k = r.steps.findIndex((q, j) => j > r.i && j < r.i + 7 && q.e === h.e); if (k > 0) r.i = k; else { reroute(); if (!st.route) return st.guide = null; } }
  const S = r.steps, last = S.length - 1, way = S[r.i].way, gone = way > 0 ? h.along : city.len[h.e] - h.along, end = S[last].way > 0 ? r.to.along : city.len[r.to.e] - r.to.along; let left = r.i === last ? end - gone : city.len[h.e] - gone + end; for (let k = r.i + 1; k < last; k++) left += city.len[S[k].e];
  if (r.i === last && Math.abs(left) < 14 || r.i === last && way === h.way && left < 6) { if (r.job && left > -24) return st.guide = { left: Math.max(0, left), turn: null, mins: 1, here: true }; if (!r.job && left > -120) { toast(say('You’re at {0}', nm(r.place))); sound.chime(); st.route = null; return st.guide = null; } reroute(); return st.guide; }
  let turn = null; if (way !== h.way) turn = { d: 0, dir: 2, name: say('Hold Slow and steer to the side') }; else { const p0 = path.plan; for (let i = p0.indexOf(path.item(st.s)), k = r.i; i < p0.length && k < last; i++, k++) { const p = p0[i], e = S[k + 1].e; if (p.out === e) continue; const o = p.exits?.find(o => o.e === e); if (o) turn = { d: Math.max(0, p.s1 - st.s), dir: o.turn < 0 ? -1 : 1, name: city.title(e), e }; break; } }
  return st.guide = { left: Math.max(0, left), turn, mins: Math.max(1, Math.round(left / 11 / 60)) };
}
// ---- other people on the road. They keep left, stay in their own lane and never touch the rider.
const small = t => RIDES[t.kind].two, halfOf = t => small(t) ? .32 : .86, wideOf = t => (small(t) ? .85 : 1.45) + (bike && !bike.two ? bike.wide - .32 : 0); // how close the player may pass, middle to middle
function makeTraffic() {
  const list = low ? [0, 1, 3, 4, 5, 6] : [0, 1, 3, 2, 4, 5, 6, 1]; st.rand = rand(99); const geos = new Map(), far = new Map(), dots = new Map(); for (const k of list) { if (!geos.has(k)) { const b = new Build(true); build[k](b); const g = b.geo(); g.computeBoundingBox(); geos.set(k, g); const f = new Build(); build[k](f); far.set(k, f.geo()); if (tiny(k)) { const d = new Build(); tiny(k)(d); dots.set(k, d.geo()); } } const g = geos.get(k), m = new THREE.Mesh(g, paint); m.castShadow = true; m.rotation.order = 'YXZ'; m.visible = false; { const B = g.boundingBox; m.add(under((B.max.x - B.min.x) * 1.25, (B.max.z - B.min.z) * 1.15)); } scene.add(m); traffic.push({ m, near: g, far: far.get(k), dot: dots.get(k) || far.get(k), kind: k, len: g.boundingBox.max.z - g.boundingBox.min.z, path: null, s: 0, off: 0, now: 0, x: 0, z: 0, wait: 0 }); }
}
function comingBy(R) { // the player is on foot: a place out of sight on a road that leads past them, so that something to take comes by every few seconds
  const h = here(), one = R() < .5 ? 1 : -1; for (const out of [one, -one]) { // out: the way we look for a place, away from the player
    let { e, along } = h, w = h.way * out; if (city.c[e] > 5 || !wayOk(e, -w)) continue; const via = new Set([e]), q = path.pos(st.s, 0, Q), d = (q.dx * Math.sin(st.camYaw) + q.dz * Math.cos(st.camYaw)) * out; let left = d > .2 ? 225 + R() * 70 : 75 + R() * 70; /* further away where the player looks */ left -= w > 0 ? city.len[e] - along : along;
    while (left > 0 && via.size < 14) { const v = w > 0 ? city.b[e] : city.a[e], [x, z] = city.leave(e, v); let best = -1, k = .2; for (const o of new Set(city.around(v))) { if (via.has(o) || city.c[o] > 5 || city.f[o] & F.SHUT || city.f[o] & F.ONE && city.b[o] !== v) continue; const [a, b] = city.leave(o, v), q = -x * a - z * b + R() * .6; if (q > k) { k = q; best = o; } } if (best < 0) break; w = city.a[best] === v ? 1 : -1; e = best; via.add(e); left -= city.len[e]; }
    if (left <= 0) return { e, way: -w, along: clamp(w > 0 ? city.len[e] + left : -left, 0, city.len[e]), via };
  } return null;
}
function spawn(t, first) {
  const R = st.rand, i = traffic.indexOf(t), foot = st.afoot; t.path = t.via = null; t.m.visible = false; if (i >= opt.traffic) return; const it = path.item(st.s), hill = P.y > HILL + 6; if (hill && i > (foot ? 2 : 1)) return; let e, way, along; const q0 = foot && (i % 4 < 3 || hill) && comingBy(R); if (foot && hill && !q0) return;
  if (q0) { ({ e, way, along } = q0); t.via = q0.via; } else if (!foot && (i % 2 === 0 || hill)) { const s = st.s + (hill ? 380 + R() * 260 : first ? 90 + R() * 420 : 300 + R() * 330), q = path.item(s); if (s > path.L - 40) return; e = q.e; way = q.way; along = clamp(way > 0 ? s - q.s0 : city.len[e] - (s - q.s0), 0, city.len[e]); if ((R() < .5 || hill) && wayOk(e, -way)) way = -way; } // on the rider's own road
  else { const a = R() * 6.3, d = (foot ? 110 : 170) + R() * (foot ? 120 : 170), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, n = city.nearRoad(x, z, 60, e => city.c[e] < 6 && !(city.f[e] & F.SHUT)); if (!n) return; e = n.e; along = n.along; way = city.f[e] & F.ONE || R() < .5 ? 1 : -1; }
  if (city.c[e] > 5 || city.c[e] === 5 && [0, 4].includes(t.kind)) return; const p = new Path(city, e, way, along); t.path = p; t.s = p.s0; carWay(t); const q = p.pos(t.s, 0, {}); if (Math.hypot(q.x - P.x, q.z - P.z) < (foot ? (q.x - P.x) * Math.sin(st.camYaw) + (q.z - P.z) * Math.cos(st.camYaw) > 0 ? 170 : 55 : first ? 60 : 130) || traffic.some(o => o !== t && o.path && Math.hypot(o.x - q.x, o.z - q.z) < 22)) { t.path = null; return; }
  t.v = [15, 14, 13, 12, 10.5, 8.5][city.c[e]] * (hill ? .75 : .86) * (.88 + R() * .22) * (small(t) ? .95 : 1); t.now = t.v; t.off = p.laneOff(t.s, small(t) ? 'moto' : 'car'); t.dodge = t.hold = t.hit = t.shove = 0; t.beside = false; t.m.visible = true; t.x = q.x; t.z = q.z; t.y = q.y;
}
const carWay = t => t.path.extend(t.s + 90, X => { const A = X.filter(o => city.c[o.e] < 6 && !(city.f[o.e] & F.SHUT) && Math.cos(o.turn) > -.7); if (!A.length) return null; const by = t.via && A.find(o => t.via.has(o.e)); if (by) { t.via.delete(by.e); return by; } return st.rand() < .72 ? A[0] : A[st.rand() * A.length | 0]; });
const TP = {}, PR = {};
let folk = []; // people on foot in the road now
function heed(t, p, dt) { // how fast this vehicle may go because of them. It brakes, honks and waits a while, and then it creeps past
  let v = 99, held = false; t.round = 0; for (const q of folk) {
    if (Math.abs(q.y - t.y) > 2.5 || Math.abs(q.x - t.x) > 55 || Math.abs(q.z - t.z) > 55) continue; const c = p.project(q.x, q.z, t.s, 55), ahead = c.s - t.s - t.len / 2, l = c.off - t.off - t.dodge, soon = l + ((q.v || 0) * (Math.cos(q.h) * TP.dx - Math.sin(q.h) * TP.dz)) * .5, gap = Math.min(Math.abs(l), Math.abs(soon)) - halfOf(t), patient = (t.hold || 0) < 8; if (ahead < -t.len - .8 || gap > 2.6) continue;
    if (ahead > -.2 && gap < .4) { v = Math.min(v, Math.sqrt(9 * Math.max(0, ahead - 1.7))); if (ahead < 5) { held = true; if (!patient) { t.round = l + (l > 0 ? -1 : 1) * (halfOf(t) + .75); if (Math.abs(l) > halfOf(t) - .1 || ahead > .9) v = Math.max(v, 1.1); } } } // in the way
    else if (gap < 1.9 && ahead < .6 && t.now < 1.6) { held = true; v = Math.min(v, patient ? 0 : 2.2); } // beside it while it stands
    else if (gap < 1.5 && ahead < 16 && Math.abs(c.off) < p.half(c.s) + .3) v = Math.min(v, 3.5 + Math.max(0, ahead) * .6); // close to the lane
  }
  const was = t.hold || 0; if (held) { t.hold = was + (t.now < 1 ? dt : 0); if ([1.5, 4.5, 7.5].some(k => was < k && t.hold >= k)) sound.honk(small(t)); } else t.hold = was > 8 ? was + (t.now > 4 ? -9 : 0) : Math.max(0, was - dt); return v;
}
const parked = () => bike === own ? left : [own, ...left].filter(r => r !== bike);
function aside(t, p) { // the way round a vehicle that stands on the road: how far to the side, and how fast while something comes the other way
  let near = 46, o = null; for (const r of parked()) {
    if (Math.abs(r.y - t.y) > 2.5 || Math.abs(r.x - t.x) > 60 || Math.abs(r.z - t.z) > 60) continue; const c = p.project(r.x, r.z, t.s, 55), g = c.s - t.s; if (c.d > 14 || g > near) continue; const a = r.h - p.pos(c.s, 0, PR).head, co = Math.abs(Math.cos(a)), si = Math.abs(Math.sin(a)), wide = co * r.wide + si * r.len, long = co * r.len + si * r.wide, room = halfOf(t) + wide + .4, half = p.half(c.s); if (g < -long - t.len / 2 - .6 || Math.abs(c.off - t.off) > room) continue;
    const L = [c.off + room, c.off - room].sort((a, b) => Math.abs(a - t.off) - Math.abs(b - t.off)), to = L.find(q => Math.abs(q) < half + .5 - halfOf(t) * .6) ?? c.off + room; near = g; o = { by: to - t.off, stop: g - long - t.len / 2 - 1.2, to };
  } if (!o) return null; const { dx, dz } = p.pos(t.s, 0, PR);
  if (o.stop > -.5 && Math.abs(o.by) > .7 && traffic.some(q => { if (q === t || !q.path || q.hx * dx + q.hz * dz > -.3) return false; const x = q.x - t.x, z = q.z - t.z, f = x * dx + z * dz; return f > -2 && f < o.stop + 34 && Math.abs(-x * dz + z * dx - o.by + t.dodge) < halfOf(q) + halfOf(t) + .3 && q.now > .5; })) { o.v = Math.sqrt(8 * Math.max(0, o.stop)); if (o.stop < 14) o.by = 0; } return o;
}
function moveTraffic(dt) {
  st.passing = false; const nodes = new Map(), mine = new Set(), foot = st.afoot; folk = [...(walker.on ? [walker] : []), ...locals.list]; if (!foot) for (const p of path.plan) { if (p.s1 > st.s - 8 && p.s1 < st.s + 60) nodes.set(p.node, p.s1); if (p.s1 > st.s - 8 && p.s0 < st.s + 80) mine.add(p.e); } st.jam = st.mode === 'ride' && st.v < .6 && !keys.down && !path.done ? (st.jam || 0) + dt : 0; const riding = st.mode === 'ride' || st.mode === 'turn', wild = naughty(), down = st.mode === 'crash'; let tries = 0;
  for (const t of traffic) {
    if (!t.path) { if (tries++ < 1) spawn(t); continue; } const p = t.path, dx = t.x - P.x, dz = t.z - P.z, dist = Math.hypot(dx, dz), fwd = foot ? dx * Math.sin(st.camYaw) + dz * Math.cos(st.camYaw) : dx * P.dx + dz * P.dz; if (dist > (foot ? 330 : 760) || foot && dist > (fwd > 0 ? 230 : 90) && t.hx * dx + t.hz * dz > 0 || (fwd < -60 && dist > 260) || p.done && t.s > p.L - 6) { if (dist > 60) { spawn(t); continue; } }
    carWay(t); let v = t.v; if (t.hit > 0) { t.hit -= dt; v = 0; t.now *= Math.exp(-4 * dt); if (t.honk && t.hit < t.honk) { t.honk = 0; sound.honk(small(t)); } } const len = t.len / 2 + 1.25 + (bike && !bike.two ? bike.len - .98 : 0), wide = wideOf(t), bend = Math.max(Math.abs(p.curve(t.s + 6)), Math.abs(p.curve(t.s + 14 + t.now))); v = Math.min(v, Math.max(3.4, Math.sqrt(3.2 / Math.max(bend, .004)))); if (p.done) v = Math.min(v, Math.max(0, (p.L - 6 - t.s) * .6));
    const hx = p.pos(t.s, 0, TP).dx, hz = TP.dz; if (P.y > HILL + 6 && hx * P.dx + hz * P.dz > .3 && fwd > 0 && !st.gas) v = Math.max(v, 16); // on the mountain, locals ride on ahead
    for (const o of traffic) if (o !== t && o.path) { const ox = o.x - t.x, oz = o.z - t.z, f = ox * hx + oz * hz; if (f > 0 && f < 15 && Math.abs(-ox * hz + oz * hx) < 1.6 && o.hx * hx + o.hz * hz > .4) v = Math.min(v, o.now * .92); }
    let near = dist < 95 && Math.abs(t.y - P.y) < 3.2, g = 0, side = 9, dir = 0;
    if (near) {
      const c = p.project(P.x, P.z, t.s, 60), cg = c.s - t.s, cs = Math.abs(c.off - t.off - t.dodge), same = hx * P.dx + hz * P.dz; if (down && cg > -1 && cg < 40 && cs < wide + 1.6) v = Math.min(v, Math.max(0, cg - len - 3) * .45); else if (riding && (!wild || same > .4 || st.v < 2.5) && cg > 0 && cs < wide + (same > .85 || same < -.85 ? 0 : 1.1) && c.d < 9 && !(st.jam > 2.5 && same < .4)) v = Math.min(v, same > .4 ? Math.max(0, st.v + (cg - len - 2) * .5) : Math.max(0, (cg - len - 8) * .3)); // nobody runs into the rider
      if (!riding && !foot && cg > -3 && cg < 45 && Math.abs(c.off - t.off) < wide + .2) t.aim = c.off - Math.sign(c.off || 1) * 2.8 - t.off; else if (cg < -len - 1 || cg > 45 || riding || foot) t.aim = 0;
      if (folk.length) { v = Math.min(v, heed(t, p, dt)); if (t.round) t.aim = (t.aim || 0) + t.dodge + t.round; } if (left.length || bike !== own) { const o = aside(t, p); if (o) { t.aim = o.by; if (o.v !== undefined) v = Math.min(v, o.v); } }
      const q = p.item(t.s), sq = nodes.get(q.node); if (sq !== undefined && !mine.has(q.e) && !(st.jam > 2.5)) { const dn = q.s1 - t.s - path.half(sq) - 3.5, dr = sq - st.s; if (dn > -1 && dn < 26 && dr > -7 && dr < 48) v = Math.min(v, Math.sqrt(5 * Math.max(0, dn))); } // gives way at junctions
      const r = path.project(t.x, t.z, st.s, 100); g = r.s - st.s; side = Math.abs(r.off - st.off); st.pr = r; dir = same > .45 ? 1 : same < -.45 ? -1 : 0; if (Math.abs(r.off) > path.half(r.s) + 2.5 || r.d > 14) near = false; t.ro = r.off;
    } else t.aim = 0;
    t.now += clamp(v - t.now, (folk.length ? -9 : -7) * dt, 2.5 * dt); t.s += t.now * dt; t.dodge += ((t.aim || 0) - t.dodge) * Math.min(1, 2.2 * dt) * (foot || parked().length ? Math.min(1, Math.abs(t.now) / 2.5) : 1); if (t.shove) { t.dodge += t.shove * dt; t.shove *= Math.exp(-5 * dt); } t.off += clamp((p.laneOff(t.s, small(t) ? 'moto' : 'car') - t.off) * 2.2, -1.9, 1.9) * dt;
    if (dist < 9 && riding && !wild && Math.abs(t.y - P.y) < 3) { // a last bit of elbow room: the vehicle makes way when the two would touch
      const f = -dx * hx - dz * hz, l = dx * hz - dz * hx, w = (small(t) ? .7 : 1.2) + .3; if (Math.abs(f) < t.len / 2 + 1 && Math.abs(l) < w) { t.dodge -= (Math.sign(l) || 1) * Math.min(w - Math.abs(l), 5.5 * dt); if (f > 0) t.now = Math.max(0, t.now - 9 * dt); }
    }
    p.pos(t.s, t.off + t.dodge, TP); t.x = TP.x; t.y = TP.y; t.z = TP.z; t.hx = TP.dx; t.hz = TP.dz; { const d = Math.hypot(t.x - P.x, t.z - P.z); t.m.geometry = d < 55 ? t.near : d < 110 ? t.far : t.dot; } t.m.position.set(TP.x, TP.y - sunk(p.edge(t.s)), TP.z); t.m.rotation.set(-Math.atan(TP.slope), TP.head, t.hit > 1.4 && !calm ? Math.sin(st.time * 26) * .07 * (t.hit - 1.4) : 0);
    if (!near || st.mode !== 'ride') { t.beside = near && Math.abs(g) < len + .5; continue; }
    if (dir > 0 && g > -len - 2 && g < 24 && side < 4) st.passing = true;
    if (wild) { t.beside = false; continue; }
    if (dir === 0) { if (g > 0 && side < t.len / 2 + 1.1) { const cap = Math.sqrt(9 * Math.max(0, g - 3.4)); if (st.v > cap) st.v = Math.max(cap, st.v - 11 * dt); } continue; }
    if (side < wide) { // the bike eases down behind a vehicle in its lane and can never touch it
      if (dir > 0 && g > 0 && !t.beside) { const cap = t.now + Math.sqrt(6 * Math.max(0, g - len - 3)); if (st.v > cap) st.v = Math.max(cap, st.v - 9 * dt); if (g < len - .8) t.beside = true; else if (g < len) { st.v = Math.min(st.v, t.now * .9); st.s = Math.min(st.s, st.pr.s - len); } }
      else if (Math.abs(g) < len && (t.beside || g <= 0)) { const e = Math.sign(st.off - t.ro) || 1; st.off += e * Math.min(wide - side, 7 * dt); if (st.rel * e < 0) st.rel *= Math.exp(-8 * dt); }
      if (dir < 0 && g > 0 && !t.beside) { const cap = 2 + Math.sqrt(9 * Math.max(0, g * .7 - len - 2)); if (st.v > cap) st.v = Math.max(cap, st.v - 11 * dt); if (g < 20) st.off -= 1.8 * dt; if (g < len + .6) { st.v = Math.min(st.v, 1); t.now = 0; if (g < len) st.s -= Math.min(.05, len - g); } }
    } t.beside = Math.abs(g) < len + .5 && (side >= wide || t.beside);
  }
}
// ---- Steering is a real bike made friendly. The bars first tip the bike over (countersteering) and the lean is what turns it. The rider
// picks a direction across the road; the bike finds the lean for it, holds most of every bend by itself and straightens up when let go.
const REACH = 3.2, STRAIGHT = 2.0, EDGE = .9, G = 9.8, LEAN = .74, BASE = 1.3, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), Q = {}, feel = () => FEEL[bike ? bike.kind : 7], edgeOf = s => Math.max(.7, path.half(s) - .4 + (naughty() ? city.f[path.edge(s)] & (F.RAISED | F.BRIDGE | F.LINK) ? .3 - (bike && !bike.two ? bike.wide - .32 : 0) : 9 : 0)), // in Naughty mode the kerb is no limit, only a wall, a rail or a pole is
  offRoad = () => Math.abs(st.off) - path.half(st.s);
function steerInput() { let v = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); if (!v && st.drag) v = st.drag; if (!v) for (const g of navigator.getGamepads?.() || []) if (g && Math.abs(g.axes[0]) > .12) v = (g.axes[0] - Math.sign(g.axes[0]) * .12) / .88; return clamp(v, -1, 1); }
const lane = (s, off) => { const c = path.laneOff(s, 'car'), m = path.laneOff(s, feel().lane), one = city.f[path.edge(s)] & F.ONE; if (one) { const o = -path.half(s) + (path.half(s) + c) * 2 + 2; return [m, c, Math.min(o, path.half(s) - 1.2)].reduce((a, b) => Math.abs(b - off) < Math.abs(a - off) ? b : a); } const side = off > .3 ? -1 : 1, d = Math.abs(off); return side * (Math.abs(d + c) < Math.abs(d + m) ? c : m); };
function turn(dt) { // returns how fast the bike turns, + to the right
  const f = feel(), q = f.quick, v = Math.max(st.v, .1), roll = smooth(3, 7, v), i = steerInput(); st.bar += clamp(i - st.bar, -5 * opt.steer * q * dt, 5 * opt.steer * q * dt);
  const c = path.curve(st.s + v * .22), road = c * v * Math.cos(st.rel) / Math.max(.4, 1 - c * st.off), into = Math.max(0, st.bar * Math.sign(c)), hold = mix(opt.help, 1, smooth(.035, .065, Math.abs(c)));
  const K = st.out > 0 ? .5 : .13, W = Math.min(edgeOf(st.s), st.kerb ?? 99), room = e => Math.max(0, (e > 0 ? Math.min(W, st.cap ?? W) : W) - e * st.off - .15) / (v * EDGE), bend = smooth(.004, .014, Math.abs(c)), rest = st.passing ? 0 : clamp((lane(st.s, st.home > 0 ? -9 : st.off) - st.off) * .55 / v, offRoad() > 0 ? -K : -.05, offRoad() > 0 ? K : .05) * (1 - Math.min(1, Math.abs(st.bar) * 3)) * (1 - bend), aim = clamp(st.bar * clamp(REACH * q / v, .1, .3) * opt.steer + rest, -room(-1), room(1)), pullBy = mix(STRAIGHT, 2.4, Math.min(1, Math.abs(st.bar) * 1.5));
  const turnBy = road * mix(hold, 1, Math.min(1, into * 1.5)) + (aim - st.rel) * (Math.abs(st.rel) > .02 && st.rel > room(1) || -st.rel > room(-1) ? 2.8 : pullBy), slow = clamp(turnBy, -v * .42, v * .42);
  if (!f.lean) { const most = Math.min(v / f.R, f.hold / v); st.rate += (clamp(turnBy, -most, most) - st.rate) * (1 - Math.exp(-7 * q * dt)); st.lean = st.roll = 0; st.fork = clamp(Math.atan(bike.len * 1.25 * st.rate / Math.max(v, 1.5)), -.6, .6); return st.rate; } // on three or four wheels nothing leans: the front wheels turn it, as tightly as they can and as fast as the tyres hold
  const want = clamp(Math.atan(turnBy * v / G), -LEAN, LEAN) * roll + Math.atan(slow * v / G) * (1 - roll); st.roll += ((want - st.lean) * 58 * q * q - st.roll * 13.5 * q) * dt; st.lean += st.roll * dt;
  const rate = mix(slow, G * Math.tan(st.lean) / Math.max(v, 3), roll); st.counter = st.roll * .2 * roll; st.fork = clamp(Math.atan(BASE * rate / Math.max(v, 1)) * 1.6 - st.counter, -.55, .55); return rate - st.roll * .035 * roll;
}
function ride(dt) {
  const f = feel(), dead = !!bike.dead, gas = keys.up && !dead ? 1 : 0, W = edgeOf(st.s); let br = keys.down ? 1 : 0, want, rate = 0; if (keys.up && dead && !(st.told > st.time)) { st.told = st.time + 5; toast(gaveUp()); }
  if (st.leave) { if (keys.up && !dead) st.leave = false; else br = 1; if (st.mode === 'ride' && st.leave && st.v < .25) { getOff(); return; } } // stops first, then gets off. Faster calls it off
  if (st.mode === 'turn') { turning(dt); return; }
  if (st.mode === 'stopping') {
    const d = st.stopAt - st.s; want = d > .3 ? Math.min(Math.max(st.v, st.stop.job ? 7 : 2), Math.sqrt(2 * 6 * Math.max(0, d)) + .35) : 0; st.v += clamp(want - st.v, -9 * dt, 3 * dt); st.off += clamp(-(path.half(st.s) - .9) - st.off, -2.2 * dt, 2.2 * dt); st.rel *= Math.exp(-4 * dt); if (st.v < .3 && d < .8) { st.v = 0; arrive(); }
  } else {
    let safe = 99; for (const a of [.3, .8, 1.4, 2.1, 3]) { const d = st.v * a, cv = Math.abs(path.curve(st.s + d)); safe = Math.min(safe, Math.sqrt(f.grip / Math.max(cv, .004) + 2 * Math.min(4, f.coast * .9) * Math.max(0, d - st.v * .3))); }
    const e = path.edge(st.s), cl = city.c[e]; safe *= gas ? !f.lean ? 1.25 : naughty() ? 1.45 : 1.2 : 1; want = br || dead ? 0 : gas ? opt.top / KMH * f.top : cl > 5 ? Math.min(CRUISE(), 30 / KMH) : cl > 4 ? Math.min(CRUISE(), 40 / KMH) : Math.min(CRUISE(), f.top < 1 ? opt.top / KMH * f.top : 99); want = Math.min(want, Math.max(4.6, safe));
    const side = sideOf(steerInput()), bend = path.curve(st.s + 4) * side > .012 ? .55 : 0; if (side !== st.holdSide) { st.holdSide = side; st.hold = 0; } st.hold += dt; st.home = Math.max(0, (st.home || 0) - dt); const held = side && st.hold > .3 + bend; let c = held ? cornerAhead(side) : null; if (c && st.route && !path.done && st.hold < 1.1 && c.o.e !== st.route.steps[st.route.i + 1]?.e) c = null; /* with directions on, a small correction must not end in the wrong street */ st.cap = c && side > 0 && !c.one ? .2 : null; st.kerb = c && c.t < c.need + 28 && offRoad() < .2 ? path.half(st.s) - (f.lean ? .4 : bike.wide - .1) : null; /* somebody who steers for a street early waits at the kerb, also in Naughty mode */
    if (path.done) { const E = path.plan.at(-1).exits || [], open = E.length > 1, stop = open ? Math.max(...E.map(o => city.half(o.e))) + 1.4 : 5, d = path.L - stop - st.s; if (!c) want = Math.min(want, Math.sqrt(Math.max(0, d) * 7)); if (d < 1.4 && st.v < 1.4) { if (!st.end) toast(say(open ? 'Steer left or right to go on. Hold left or right to turn round' : edgeOfMap() ? 'This is the edge of the map. Hold left or right to turn round' : 'The road ends here. Hold left or right to turn round')); st.end = 1; if (held && !c && !open) { turnRound(side, true); return; } } } else st.end = 0;
    if (c && !dead && c.t < c.need + 45) { want = br && c.t > c.need + 10 ? 0 : Math.min(Math.max(want, 3.2), Math.sqrt(c.top * c.top + 10 * Math.max(0, c.t - c.need))); if ((c.t < c.need || c.d < 5) && st.v < (f.lean ? 11.5 : 13.2) && !st.passing) { swing(c.way, side, false, c.top); return; } }
    if (br && held && !st.leave && !dead && (!c || c.t > c.need + 10)) { want = 3.2; if (st.v < 5 && turnRound(side)) return; }
    st.v += clamp(want - st.v, (br ? -f.brake : dead ? -1.8 : -f.coast) * dt, (gas ? f.gas : f.ease) * dt); if (br && st.v < .2) st.v = 0; if (naughty()) rough(dt); if (st.out > 0) st.out = offRoad() < -.6 || Math.abs(st.bar) > .3 ? 0 : st.out - dt; /* from beside the road straight back onto it */ rate = turn(dt); st.off += Math.sin(st.rel) * st.v * dt; if (st.kick) { const k = st.kick; path.pos(st.s, 0, Q); st.s = Math.max(.5, st.s + (k.x * Q.dx + k.z * Q.dz) * dt); st.off += (k.z * Q.dx - k.x * Q.dz) * dt; const e = Math.exp(-4.5 * dt); k.x *= e; k.z *= e; if (Math.abs(k.x) + Math.abs(k.z) < .05) st.kick = null; } // thrown back by what it hit
    st.rub = Math.max(0, (st.rub || 0) - dt * 4); if (Math.abs(st.off) > W) { const e = Math.sign(st.off); if (Math.abs(st.off) - W > .6) st.off -= e * Math.min(Math.abs(st.off) - W, 3 * dt); else st.off = e * W; if (st.rel * e > 0) { if (path.half(st.s + 3) >= path.half(st.s - 3) - .1) { st.rub = 1; if (st.v > 5) st.v = Math.max(5, st.v - (5 + 40 * Math.abs(Math.sin(st.rel))) * dt); } st.rel *= Math.exp(-7 * dt); } }
  }
  const h0 = path.pos(st.s, 0, Q).head, k = st.mode === 'ride' ? Math.max(.45, 1 - path.curve(st.s) * st.off) : 1, ds = st.v * Math.cos(st.rel) / k * dt; st.s = Math.min(st.s + ds, path.L - 3); st.km += st.v * dt / 1000; st.gas = gas;
  if (st.mode === 'ride') st.rel = clamp(st.rel + wrap(path.pos(st.s, 0, Q).head - h0) + rate * dt, -1.2, 1.2); // the road bends away underneath a bike that isn't steered
}
const edgeOfMap = () => { const x = P.x, z = P.z; return x < city.x0 + 400 || x > city.x1 - 400 || z < city.z0 + 400 || z > city.z1 - 400; };
// ---- turning into a street and turning round. Both are ridden: hold the bars over and the bike swings round on the road itself,
// let go and it straightens up. For those few seconds it moves freely, then it settles onto the road it is pointing along.
const sideOf = i => Math.abs(i) > .5 ? Math.sign(i) : 0;
function cornerAhead(side) { // the street the rider is steering for: t metres to where the two lanes cross, need metres to swing round
  const j = junction(); if (!j) return null; const from = j.out ? Math.max(.35, j.out.turn * side + .3) : .35, A = j.all.filter(o => o.e !== j.p.out && o.turn * side > from).sort((a, b) => a.turn * side - b.turn * side); if (!A.length) return null; const next = st.route?.steps[st.route.i + 1]?.e, g = st.guide?.turn; if (st.route && g?.dir === side && g.d < 45 && !A.some(o => o.e === g.e)) return null; /* the turn the directions ask for is the next one */ const o = A.find(o => o.e === next) || A[0];
  let c = st.cand; if (!c || c.o.e !== o.e || c.p !== j.p) { const way = new Path(city, o.e, o.way); way.extend(45, X => X[0] || null); c = st.cand = { o, p: j.p, way }; }
  const f = feel(), at = Math.min(8, c.way.L * .5), q = c.way.pos(at, c.way.laneOff(at, f.lane), Q), h = P.head - st.rel, dx = Math.sin(h), dz = Math.cos(h), cross = dx * q.dz - dz * q.dx, th = Math.abs(wrap(h - q.head)), t = Math.abs(cross) < .15 ? j.d : ((q.x - P.x) * q.dz - (q.z - P.z) * q.dx) / cross;
  const room = Math.min(path.half(st.s) + side * -st.off, c.way.half(at) - side * c.way.laneOff(at, f.lane)) + .4, wide = clamp(room / (1 - Math.cos(Math.min(th, 2.4) / 2)), Math.max(3.4, f.R), 14); // the widest bend that stays off the pavement
  const top = Math.min(f.turn[th < .8 ? 0 : th < 1.9 ? 1 : 2], Math.sqrt(f.side * wide)), R = Math.max(f.bend, Math.min(top, st.v + 1) ** 2 / f.side); return { ...c, side, th, t, top, d: j.d, need: R * Math.tan(Math.min(th, 2.2) / 2) + Math.min(top, st.v) * (side < 0 ? -.12 : .2) + (f.lean ? 0 : Math.max(0, st.v * st.v - top * top) * .05), one: city.f[path.edge(st.s)] & F.ONE };
}
function swing(way, side, round, top) { const h = P.head - st.rel; st.t = { way, side, round, top, x: P.x, y: P.y, z: P.z, h, s: way.s0, k: 0, free: 0, time: 0, th: Math.abs(wrap(h - way.pos(way.s0 + (round ? 0 : 6), 0, Q).head)) }; st.mode = 'turn'; st.cand = null; st.rel = 0; }
function turnRound(side, force) { // a U-turn on this road
  const h = here(); if (!force && !wayOk(h.e, -h.way)) { if (!(st.told > st.time)) toast(say('This is a one-way street')); st.told = st.time + 4; return false; }
  const way = new Path(city, h.e, -h.way, h.along); way.extend(way.s0 + 45, X => X[0] || null); swing(way, side, true, feel().round); return true;
}
const surface = (x, z, y) => { let m = 99, r = null; world.each(x, z, 14, (g, d, h) => { if (Math.abs(h - y) < 3.5 && d - g.hw < m) { m = d - g.hw; r = { g, h }; } }); if (!r) return null; const { a, b } = r.g, ux = b[0] - a[0], uz = b[2] - a[2], k = clamp(((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz || 1), 0, 1); return { out: m, y: r.h, dx: a[0] + ux * k - x, dz: a[2] + uz * k - z }; };
function turning(dt) {
  const f0 = feel(), dead = bike.dead, t = st.t, i = steerInput(), on = i * t.side > .3; t.time += dt; t.free = on ? 0 : t.free + dt; st.gas = keys.up && !dead ? 1 : 0;
  const top = t.round ? t.back ? -2.4 : t.top : keys.down ? 3 : t.top * (keys.up ? 1.2 : 1); st.v += clamp((dead || st.leave ? 0 : on || !keys.down ? top : 0) - st.v, -7 * dt, 3.5 * dt);
  const pr = t.way.project(t.x, t.z, t.s, 30); t.s = pr.s; const v = st.v, head = t.way.pos(pr.s, 0, Q).head, diff = Math.abs(wrap(t.h - head)), most = Math.min(1 / f0.R, f0.hold / Math.max(1, v * v)); let k = 0;
  if (on) { const s = Math.min(pr.s + 3.2 + v * .45, t.way.L - .1), q = t.way.pos(s, t.way.laneOff(s, f0.lane), Q), dx = q.x - t.x, dz = q.z - t.z, a = wrap(t.h - Math.atan2(dx, dz)); k = t.round && diff > 1 || Math.abs(a) > 1.5 ? t.side * most : clamp(2 * Math.sin(a) / Math.max(1, Math.hypot(dx, dz)), t.side > 0 ? -.06 : -most, t.side > 0 ? most : .06); }
  if (t.round && !f0.lean) { // too long to turn round in one go on most streets: forwards to the edge, back with the wheels turned the other way, and on again
    const e = t.back ? -1 : 1, n = surface(t.x + Math.sin(t.h) * e * bike.len, t.z + Math.cos(t.h) * e * bike.len, t.y), over = !n || n.out > .8 || st.wall > st.time - .3; t.far = (t.far || 0) + Math.abs(v) * dt; if (on && over && diff > .5 && t.far > (t.back ? .7 : 1.6)) { t.back = !t.back; t.far = 0; } else if (t.back && (!on || diff < .5 || t.far > 5)) { t.back = false; t.far = 0; } if (t.back) k = -t.side * most;
  }
  t.k += (k - t.k) * Math.min(1, 8 * dt); t.h -= v * t.k * dt; t.x += Math.sin(t.h) * v * dt; t.z += Math.cos(t.h) * v * dt; st.km += v * dt / 1000;
  const f = surface(t.x, t.z, t.y), room = t.round ? .5 : f0.lean ? .6 : 2.3; /* a car cuts a tight corner over the verge */ if (f) { t.y += (f.y - t.y) * Math.min(1, 9 * dt); if (f.out > room) { const d = Math.hypot(f.dx, f.dz) || 1, by = Math.min(f.out - room, 5.5 * dt); t.x += f.dx / d * by; t.z += f.dz / d * by; if (v > 3) st.v = Math.max(3, v - 9 * dt); } }
  st.lean += ((f0.lean ? Math.atan(v * v * t.k / G) : 0) - st.lean) * Math.min(1, 8 * dt); st.rate = v * t.k; st.roll = 0; st.bar = i; st.fork = f0.lean ? clamp(Math.atan(BASE * t.k) * 1.2, -.55, .55) : clamp(Math.atan(bike.len * 1.25 * t.k), -.6, .6); st.counter = 0; if (st.kick) { t.x += st.kick.x * dt; t.z += st.kick.z * dt; const e = Math.exp(-4.5 * dt); st.kick.x *= e; st.kick.z *= e; }
  Object.assign(P, { x: t.x, y: t.y, z: t.z, dx: Math.sin(t.h), dz: Math.cos(t.h), head: t.h, slope: 0 }); const o = path.project(t.x, t.z, st.s, 25); st.s = clamp(o.s, .5, path.L - 1); st.off = o.off; st.rel = 0;
  if (st.leave && st.v < .3) { getOff(); return; }
  const near = pr.d < t.way.half(pr.s) + .6; if (near && (diff < .22 || diff < .5 && t.k * t.side < .07 && t.time > 1)) settle(t.way); else if (t.free > .15 || t.time > (f0.lean ? 7 : 16)) { if (near && diff < Math.min(1.05, t.th * .55)) settle(t.way); else if (t.time > (f0.lean ? 7 : 16)) adrift(); else if (Math.abs(wrap(path.pos(st.s, 0, Q).head - t.h)) < 1.05) settle(path); }
}
function adrift() { // still not along any road: take the nearest one, the way the bike points
  const t = st.t, n = city.nearRoad(t.x, t.z, 60, e => !(city.f[e] & F.SHUT)); if (!n) { settle(path); return; } const way = city.f[n.e] & F.ONE || n.dx * Math.sin(t.h) + n.dz * Math.cos(t.h) >= 0 ? 1 : -1; t.way = new Path(city, n.e, way, n.along); t.s = t.way.s0; settle(t.way);
}
function settle(way) { // back onto a road, exactly where the bike is and pointing where it points
  const t = st.t, mine = way !== path, pr = way.project(t.x, t.z, mine ? t.s : st.s, 30); path = way; st.s = clamp(pr.s, .5, way.L - 1); st.off = pr.off; st.rel = clamp(wrap(way.pos(st.s, 0, Q).head - t.h), -1.15, 1.15); st.t = null; st.mode = 'ride'; st.hold = -.5; st.end = 0; path.keep = st.s;
  if (mine) { st.home = 3; replan(); } way.pos(st.s, st.off, P);
}
const P = {}, Pc = {}, vA = new THREE.Vector3(), vB = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let snap = true;
// ---- Naughty mode: off the road, and into things
function rough(dt) { // kerbs and grass
  const o = offRoad(), was = st.outside; st.outside = o > .1; if (st.outside !== was && was !== undefined && st.v > 2) { st.rub = .8; sound.thud(.25); } const town = city.c[path.edge(st.s)] < 4 && !city.top[path.edge(st.s)]; if (o > (town ? 1.9 : 1.1) && st.v > 9) st.v = Math.max(9, st.v - 9 * dt);
  if (st.backing > 0) { st.backing -= dt; st.v = 0; st.kick = null; st.s = Math.max(.5, st.s - (bike.two ? 1.8 : 2.2) * dt); st.off += clamp(lane(st.s, st.off) - st.off, -1.6 * dt, 1.6 * dt); st.rel *= Math.exp(-4 * dt); }
}
const NAME = RIDES.map(r => r.name), WHAT = { rail: 'Guard rail', pole: 'Pole', tree: 'Tree', wall: 'Wall', bank: 'Steep bank', water: 'Splash' }, SAY = ['Mai pen rai!', 'Up again, slowly slowly.', 'The helmet did its job.', 'Sabai sabai, back on the bike.', 'Nobody saw that.', 'Ouch. Still smiling.', 'That will buff out.'], SAYIN = ['Mai pen rai!', 'That will buff out.', 'It still drives.', 'Nobody saw that.', 'Only a scratch.'], SAYFOOT = ['Up again, slowly slowly.', 'Ouch. Still smiling.', 'Mai pen rai!', 'Look right, look left, look right again.'];
const deeper = (a, b) => !a || b && b.pen > a.pen ? b : a, solid = (x, z, y, r) => deeper(deeper(carAt(x, z, y, r), rideAt(x, z, y, r)), world.touch(x, z, y, r)), friendAt = (x, z, y, r) => friends.touch(x, z, y, r, 0, 0, 0); // everything a person or a sliding scooter can't go through
function rideAt(x, z, y, r) { // a vehicle that was left standing
  let best = null; for (const o of parked()) { if (Math.abs(o.y - y) > 2 || Math.abs(o.x - x) > 5 || Math.abs(o.z - z) > 5) continue; const c = against(x - o.x, z - o.z, Math.sin(o.h), Math.cos(o.h), o.len, o.wide, r); if (c && !(best?.pen > c.pen)) best = { ...c, kind: 'car', r: o, vx: 0, vz: 0, low: true, top: o.y + o.tall }; } return best;
}
function carAt(x, z, y, r) { // the vehicle a circle touches
  let best = null; for (const t of traffic) { if (!t.path || Math.abs(t.y - y) > 2) continue; const c = against(x - t.x, z - t.z, t.hx, t.hz, t.len / 2, small(t) ? .32 : .86, r);
    if (c && !(best?.pen > c.pen)) best = { ...c, kind: 'car', t, vx: t.hx * t.now, vz: t.hz * t.now, low: true, top: t.y + (small(t) ? 1.1 : t.kind === 0 ? 2.1 : 1.45) }; } return best;
}
function bump(dt) { // has the scooter run into something?
  const h = P.head - st.rel, fx = Math.sin(h), fz = Math.cos(h), out = offRoad(), free = st.mode === 'ride' && out > -.6; let c = null, hard = 0;
  for (const [a, r] of [[.82, .27], [.1, .3], [-.68, .27]]) { const x = P.x + fx * a, z = P.z + fz * a, far = st.mode === 'ride' && Math.abs(path.project(x, z, st.s, 12).off) > path.half(st.s) - .35; for (const q of [st.time > (st.safe || 0) ? carAt(x, z, P.y, r) : null, st.time > (st.safe || 0) && (left.length || bike !== own) ? rideAt(x, z, P.y, r) : null, st.time > (st.safe || 0) ? friends.touch(x, z, P.y, r, fx * st.v, fz * st.v, dt) : null, free || far ? world.touch(x, z, P.y, r) : null]) { if (!q) continue; const vn = -((fx * st.v - q.vx) * q.nx + (fz * st.v - q.vz) * q.nz); if (!c || vn > hard) { c = q; hard = vn; } } }
  if (free && out > 1.5) { const g = world.floor(P.x + fx * 1.1, P.z + fz * 1.1, P.y); if (g.wet && st.v > 1) { c = { kind: 'water', nx: -fx, nz: -fz, pen: 0, vx: 0, vz: 0 }; hard = 99; } else if (g.y - P.y > .75 && (!c || c.kind !== 'car')) { c = { kind: 'bank', nx: -fx, nz: -fz, pen: 0, vx: 0, vz: 0 }; hard = st.v; } }
  if (!c) { st.stuck = 0; return; } const rel = Math.hypot(fx * st.v - c.vx, fz * st.v - c.vz);
  if (hard > 4.2 || hard > 1.6 && rel > 8) { fall(c, hard, h, rel); return; }
  const px = c.nx * c.pen, pz = c.nz * c.pen; if (st.mode === 'turn') { st.t.x += px; st.t.z += pz; } else { st.s = Math.max(.5, st.s + px * P.dx + pz * P.dz); st.off += -px * P.dz + pz * P.dx; } // too slow to fall: it only scrapes along
  if (hard > 0) { const k = -(fx * c.nx + fz * c.nz); st.v = Math.max(0, st.v - hard * Math.max(0, k) * 1.1); if (k < .8) st.rel *= Math.exp(-9 * dt); if (hard > .35 && st.time > (st.tick || 0)) { st.tick = st.time + .12; sound.scrape(Math.min(1, .3 + hard * .2)); crash.bits.burst('spark', 4, P.x - c.nx * .3, P.y + .5, P.z - c.nz * .3, fx * st.v * .5, .6, fz * st.v * .5, 1); st.rub = Math.max(st.rub || 0, .5); if (c.t && !(c.t.hit > 0)) { c.t.hit = 1.2; c.t.honk = .9; } } }
  if (st.v < .7) { st.stuck = (st.stuck || 0) + dt; if (st.stuck > .7) { st.stuck = 0; if (st.mode === 'turn') adrift(); st.backing = 1.1; } }
}
function count(km) { // one more crash, for the score and the longest one ever
  jobs.shake(km);  st.crashes = (st.crashes || 0) + 1; const all = store.get('crashes', { n: 0, top: 0 }); store.set('crashes', { n: all.n + 1, top: Math.max(all.top, km) });
}
const gaveUp = () => { const k = !touch && set.key('use'), n = say(NAME[bike.kind]).toLowerCase(); return k ? say('The {0} gives up. Press {1} to get out and find another one.', n, k) : say('The {0} gives up. Get out and find another one.', n); };
function bonk(dt) { // the same for a car, a tuk-tuk or a songthaew: nobody falls off, it bounces back with a bang
  const b = bike, h = P.head - st.rel, fx = Math.sin(h), fz = Math.cos(h), q = Math.min(.42, b.wide * .55), X = b.wide - q, Z = b.len - q, open = st.time > (st.safe || 0), turning = st.mode === 'turn', vx = fx * st.v + (st.kick?.x || 0), vz = fz * st.v + (st.kick?.z || 0), H = path.half(st.s) - b.wide - .5, wide = turning || Math.abs(st.off) + b.len * Math.abs(Math.sin(st.rel)) > H; let c = null, hard = 0;
  for (const [a, l] of [[X, Z], [-X, Z], [0, Z], [X, Z * .4], [-X, Z * .4], [X, -Z * .4], [-X, -Z * .4], [X, -Z], [-X, -Z], [0, -Z]]) { const x = P.x + a * fz + l * fx, z = P.z - a * fx + l * fz; for (const k of [open ? carAt(x, z, P.y, q) : null, rideAt(x, z, P.y, q), open ? friends.touch(x, z, P.y, q, vx, vz, dt) : null, wide ? world.touch(x, z, P.y, q) : null]) { if (!k) continue; const vn = (k.vx - vx) * k.nx + (k.vz - vz) * k.nz; if (!c || vn > hard) { c = k; hard = vn; } } }
  if (offRoad() > 1 && !turning) { const g = world.floor(P.x + fx * (b.len + .7), P.z + fz * (b.len + .7), P.y); if (g.wet && st.v > .5) { sound.splash(); crash.bits.burst('water', low ? 20 : 45, P.x + fx * b.len, P.y, P.z + fz * b.len, fx * 2, 3.4, fz * 2, 2.2, .25 + .75 * shared.day.value); st.v = 0; st.kick = null; if (!b.dead) { b.dead = true; b.smoke = .6; sound.engine('off'); count(0); toast(say('Splash! Songkran came early.') + ' ' + gaveUp(), 4600); hud(); } return; } if (g.y - P.y > .9 && !c) { c = { kind: 'bank', nx: -fx, nz: -fz, pen: 0, vx: 0, vz: 0 }; hard = st.v; } }
  if (!c) { st.stuck = 0; return; } st.wall = st.time; const F0 = feel(), o = c.t || c.r, other = c.t ? FEEL[c.t.kind].weight : c.r ? FEEL[c.r.kind].weight * 2 : c.f ? .8 : 99, mine = other / (other + F0.weight), k = -(fx * c.nx + fz * c.nz), by = Math.min(c.pen, .35), px = c.nx * by, pz = c.nz * by, km = Math.round(Math.max(hard, st.v) * KMH);
  if (turning) { st.t.x += px; st.t.z += pz; } else { path.pos(st.s, 0, Q); st.s = Math.max(.5, st.s + px * Q.dx + pz * Q.dz); st.off += pz * Q.dx - px * Q.dz; } if (hard <= 0) return;
  st.v = Math.max(0, st.v - hard * Math.max(0, k) * (mine > .95 ? 1.05 : mine * 1.1)); if (k < .85) st.rel *= Math.exp(-(2 + hard) * dt); const back = Math.min(3, hard * .28) * mine; if (hard > 1.2) st.kick = { x: c.nx * back, z: c.nz * back };
  if (c.t && !(c.t.hit > 1.2 && hard < 4)) { const t = c.t, push = hard * (1 - mine); t.hit = Math.max(t.hit || 0, Math.min(3, 1.2 + hard * .14)); if (!t.honk) t.honk = t.hit - .4; t.now = clamp(t.now - (c.nx * t.hx + c.nz * t.hz) * push, -4, t.now + 6); t.shove = clamp((c.nx * t.hz - c.nz * t.hx) * push * .8, -4, 4); }
  if (c.f && st.time > (st.hitAt || 0)) { st.hitAt = st.time + .8; c.f.how = { nx: -c.nx, nz: -c.nz, vn: hard, vx, vz }; friends.hit(c.f, [c.nx, c.nz, hard, vx, vz]); }
  if (hard > .5 && st.time > (st.tick || 0)) { st.tick = st.time + .1; crash.bits.burst('spark', calm ? 2 : Math.min(22, 3 + hard * 1.6), P.x - c.nx * b.wide * .8 + fx * b.len * .6 * Math.max(0, k), P.y + .6, P.z - c.nz * b.wide * .8 + fz * b.len * .6 * Math.max(0, k), c.nx * 1.4 + vx * .2, 1.1, c.nz * 1.4 + vz * .2, 1.4 + hard * .08); if (hard < 2.5) sound.scrape(Math.min(1, .3 + hard * .2)); }
  if (hard > 2.5 && st.time > (st.bang || 0)) { st.bang = st.time + .35; b.jolt(Math.min(1, hard / 11)); sound.crash(Math.min(1, .22 + hard / 26), c.kind); if (touch && !calm) navigator.vibrate?.(Math.min(80, hard * 6)); if (c.r) c.r.jolt?.(.3);
    if (hard > 5) { count(km); b.hurt = (b.hurt || 0) + (hard > 14 ? 1.5 : 1); if (b.hurt >= F0.hurt && !b.dead) { b.dead = true; b.smoke = 1; sound.engine('off'); sound.thud(.7); toast(gaveUp(), 5200); } else { if (b.hurt >= F0.hurt - 1) b.smoke = .5; toast(say('{0}, {1} km/h. {2}', c.f ? c.f.name : o ? say(NAME[o.kind]) : c.place ? nm(c.place) : say(WHAT[c.kind] || 'Wall'), km, say(b.smoke && !b.told ? 'It is starting to smoke!' : SAYIN[(st.crashes - 1) % SAYIN.length])), 3000); if (b.smoke) b.told = true; } } }
  if (st.v < .7 && !b.dead) { st.stuck = (st.stuck || 0) + dt; if (st.stuck > .7 && !st.t?.round) { st.stuck = 0; if (turning) adrift(); st.backing = b.len > 2.4 ? 1.7 : 1.4; } }
}
function struck(c, hard) { // a vehicle has knocked the player over
  const t = c.t, km = Math.round(Math.hypot(c.vx, c.vz) * KMH); count(km); if (t) { t.hit = 3; t.honk = 2.4; } st.fresh = { ...keys }; st.hurry = false; sound.crash(Math.min(.55, .15 + hard / 40), 'bank'); if (touch && !calm) navigator.vibrate?.(90); toast(c.f ? say('{0} hit you', c.f.name) + '. ' + say(SAYFOOT[st.crashes % SAYFOOT.length]) : say('{0}, {1} km/h! {2}', say(NAME[t ? t.kind : 3]), km, say(SAYFOOT[st.crashes % SAYFOOT.length])), 3400);
}
function hitBy(f, [nx, nz, hard, vx, vz]) { // a friend's game says they ran into this player
  if (!naughty() || st.paused || st.time < (st.safe || 0) || !['ride', 'turn', 'foot'].includes(st.mode)) return; const h = P.head - st.rel, n = Math.hypot(nx, nz) || 1, v = Math.min(1, 45 / (Math.hypot(vx, vz) || 1)); vx *= v; vz *= v; hard = clamp(hard, 0, 60);
  if (walker.on) { const c = { f, nx: -nx / n, nz: -nz / n, hard: Math.min(hard, 20), vx, vz }; if (walker.knock(c)) struck(c, hard); return; }
  if (!bike.two) { if (st.time < (st.hitAt || 0)) return; /* both games saw the same bump */ bike.jolt(Math.min(1, hard / 12)); sound.crash(Math.min(.8, .2 + hard / 30), 'car'); st.kick = { x: -nx / n * Math.min(2, hard * .12), z: -nz / n * Math.min(2, hard * .12) }; toast(say('{0} hit you', f.name)); return; }
  fall({ kind: 'friend', f, told: true, nx: -nx / n, nz: -nz / n, vx, vz }, clamp(hard, 0, 60), h, Math.hypot(Math.sin(h) * st.v - vx, Math.cos(h) * st.v - vz));
}
function fall(c, hard, h, rel) {
  if (st.mode === 'turn') settle(st.t.way); const t = c.t, km = Math.round((st.v > 4 ? st.v : Math.min(rel, 60)) * KMH); st.mode = 'crash'; st.leave = false; st.gas = 0; count(km);
  if (t) { t.hit = 3.6; t.honk = 2.9; t.dodge -= (c.nx * t.hz - c.nz * t.hx) * -.25 * Math.min(1, hard / 12); t.now = clamp(t.now - (c.nx * t.hx + c.nz * t.hz) * hard * .15, 0, t.now + 2); }
  if (c.f) { const own = [Math.sin(h) * st.v, Math.cos(h) * st.v]; c.f.how = { nx: -c.nx, nz: -c.nz, vn: hard, vx: own[0], vz: own[1] }; if (!c.told) friends.hit(c.f, [c.nx, c.nz, hard, ...own]); }
  crash.hurry = false; st.fresh = { ...keys }; crash.start({ bike, x: P.x, y: P.y - (st.sink || 0), z: P.z, h, v: st.v, nx: c.nx, nz: c.nz, vn: hard, kind: c.kind, big: !!t && !small(t) && hard < 60, vx: c.vx, vz: c.vz });
  if (c.kind === 'water') sound.splash(); else sound.crash(Math.min(1, .35 + rel / 28), c.kind); if (touch && !calm) navigator.vibrate?.(90); const what = c.f ? say(c.vx * c.nx + c.vz * c.nz > -(Math.sin(h) * c.nx + Math.cos(h) * c.nz) * st.v ? '{0} hit you' : 'You hit {0}', c.f.name) : t || c.r ? say(NAME[(t || c.r).kind]) : c.place ? nm(c.place) : say(WHAT[c.kind]); toast(c.kind === 'water' ? say('Splash! Songkran came early.') : say(c.f ? '{0}, {1} km/h! {2}' : '{0}, {1} km/h. {2}', what, km, say(SAY[(st.crashes - 1) % SAY.length])), 3400); st.v = 0; st.route && (st.guide = null); ui();
}
function mountAt(b) { // where the ride goes on: the lane next to where the scooter ended up, clear of vehicles
  const r = path.project(b.x, b.z, st.s, 40); let s = clamp(r.s, .5, path.L - 6), best = s; for (const d of [0, -3, 3, -6, 6, -10, 10, -15, -20]) { const q = clamp(s + d, .5, path.L - 6), at = path.pos(q, path.laneOff(q, 'moto'), {}); if (traffic.every(t => !t.path || Math.abs(t.y - at.y) > 3 || Math.abs((t.x - at.x) * at.dx + (t.z - at.z) * at.dz) > t.len / 2 + 2.6 || Math.abs((t.x - at.x) * at.dz - (t.z - at.z) * at.dx) > (small(t) ? 1 : 1.6))) { best = q; break; } }
  st.s = best; st.off = path.laneOff(best, 'moto'); st.rel = st.lean = st.roll = st.bar = st.fork = 0; st.lift = 0; path.keep = Math.max(.5, best - 1); path.pos(st.s, st.off, P); st.sink = sunk(path.edge(st.s)); return { x: P.x, y: P.y - st.sink, z: P.z, yaw: P.head };
}
function falling(dt) { // every picture while the rider is off the scooter
  for (const k in keys) { if (keys[k] && !st.fresh[k]) crash.hurry = true; if (!keys[k]) st.fresh[k] = 0; } const back = crash.step(dt, renderer.domElement.height); if (back) { if (st.changed) { st.changed = false; repaint(); } st.mode = 'ride'; st.safe = st.time + 1.6; st.hold = -.5; st.stuck = st.backing = 0; st.outside = false; st.v = 0; path.pos(st.s, st.off, P); st.gone = 0; ui(); return; } const f = crash.focus; P.x = f.x; P.y = f.y; P.z = f.z; bike.front.rotation.y *= Math.exp(-4 * dt);
}
function lift(dt) { // the height of the ground beside the road
  if (st.mode !== 'ride' || !naughty()) { st.lift = 0; return; } const want = offRoad() > .02 ? world.floor(P.x, P.z, P.y + (st.lift || 0)).y - (P.y - (st.sink || 0)) : 0; st.lift = dt > .3 ? want : (st.lift || 0) + (want - (st.lift || 0)) * (1 - Math.exp(-14 * dt)); P.y += st.lift;
}
function placeBike(dt) {
  if (st.afoot) { placeWalker(dt); return; }
  if (st.mode === 'crash') { if (!st.paused) falling(dt); if (st.mode === 'crash') return; } else crash.step(st.paused ? 0 : dt, renderer.domElement.height);
  if (st.mode !== 'turn') path.pos(st.s, st.off, P); const c = path.curve(st.s + 2); if (st.mode !== 'ride' && st.mode !== 'turn') { st.lean += (clamp(c * st.v * st.v * .085, -.62, .62) - st.lean) * (1 - Math.exp(-6 * dt)); st.roll = st.bar = 0; st.fork = clamp(c * 1.6, -.6, .6); }
  { const e = path.edge(st.s), k = sunk(e); st.sink = st.sink === undefined || dt > .3 ? k : st.sink + (k - st.sink) * Math.min(1, dt * 6); } lift(dt); bike.place(P.x, P.y - st.sink, P.z, P.head - st.rel, -Math.atan(P.slope)); const posed = st.mode === 'photo' || st.mode === 'menu', push = dt > 0 ? clamp((st.v - (st.was ?? st.v)) / dt, -9, 6) : 0; st.was = st.v; st.push = mix(st.push || 0, push, Math.min(1, 9 * dt)); bike.move(st.paused ? 0 : dt, bike.two ? { v: st.v, steer: posed ? -.35 : st.fork, lean: posed ? .1 : st.lean } : { v: st.v - (st.backing > 0 ? 2.2 : 0), steer: st.fork, side: st.rate * st.v, push: st.push });
  if (!calm && bike.two) bike.tilt.position.y = Math.sin(st.time * 21) * Math.min(.006, st.v * .0006) + (st.rub || 0) * Math.sin(st.time * 47) * .02;
}
// ---- Naughty mode on foot: getting off and on, and other people's vehicles
const standing = () => st.mode === 'ride' && bike && st.v < 1.2 && !keys.up;
function target() { // the vehicle the player could get into: standing or slow, with its side within reach
  const w = walker; let best = null, near = 1.65; const look = (o, x, y, z, h, L, W) => { const dx = w.x - x, dz = w.z - z, s = Math.sin(h), c = Math.cos(h), d = Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - L), Math.max(0, Math.abs(dx * c - dz * s) - W)); if (Math.abs(w.y - y) < 2 && d < near) { near = d; best = o; } };
  for (const t of traffic) if (t.path && t.now < 3) look({ t, kind: t.kind }, t.x, t.y, t.z, Math.atan2(t.hx, t.hz), t.len / 2, halfOf(t)); for (const r of parked()) if (!r.dead) look({ r, kind: r.kind }, r.x, r.y, r.z, r.h, r.len, r.wide); return best;
}
const noCars = () => friends.state === 'on' && !friends.lead ? 'Traffic is off in this room, so there is nothing to take.' : 'Traffic is off, so there is nothing to take. You can turn it on in Settings.';
function use() { // the key and the button: get off, get on, take
  if (!naughty() || st.paused) return; if (st.mode === 'ride' || st.mode === 'turn') { if (st.mode === 'ride' && st.v < .4) getOff(); else st.leave = true; return; } if (st.mode !== 'foot' || walker.busy) return;
  const o = target(); if (!o) { const broken = parked().some(r => r.dead && Math.hypot(r.x - walker.x, r.z - walker.z) < r.len + 1.8); toast(say(broken ? 'This one is broken. Find another one.' : !opt.traffic ? noCars() : 'Stand in the road to stop a vehicle, then go to its side.')); return; } if (o.t) take(o.t); else board(o.r);
}
function getOff() { // the vehicle stays exactly where it is
  const r = bike, it = path.item(st.s); st.leave = false; st.t = null; r.road = { e: it.e, way: it.way, along: here().along }; st.afoot = true; st.mode = 'swap'; st.v = st.gas = st.lean = st.roll = 0; st.kick = null; st.drag = 0; bike = null; if (r !== own) { left.push(r); if (left.length > 4) { const far = left.reduce((a, b) => Math.hypot(b.x - P.x, b.z - P.z) > Math.hypot(a.x - P.x, a.z - P.z) ? b : a); far.gone(); left.splice(left.indexOf(far), 1); } }
  walker.leave(r); sound.engine('off'); st.roadT = 0; ui();
}
function roadOf(r) { // the road a standing vehicle will go on along, in a direction that is allowed
  let e = -1, bd = 60; world.each(r.x, r.z, 46, (g, d, h) => { if (Math.abs(h - r.y) > 4.5 || city.f[g.e] & F.SHUT) return; const q = Math.max(0, d - g.hw) + city.c[g.e] * .15 - (g.e === r.road?.e ? 1.5 : 0); if (q < bd) { bd = q; e = g.e; } }); if (e < 0) e = r.road?.e ?? city.nearRoad(r.x, r.z, 2000, k => !(city.f[k] & F.SHUT)).e;
  const n = city.nearRoad(r.x, r.z, 120, k => k === e) || city.nearRoad(r.x, r.z, 2000), dot = n.dx * Math.sin(r.h) + n.dz * Math.cos(r.h), same = r.road?.e === n.e && Math.abs(dot) < .5; return { e: n.e, way: city.f[n.e] & F.ONE ? 1 : same ? r.road.way : dot >= 0 ? 1 : -1, along: n.along };
}
function board(r) { // into a vehicle that stands there
  const q = r.road = roadOf(r), n = new Path(city, q.e, q.way, q.along); n.extend(n.s0 + 30, X => X[0] || null); const turn = wrap(n.pos(n.project(r.x, r.z, n.s0, 30).s, 0, Q).head - r.h); st.into = r; r.turn = Math.abs(turn) > .4 ? turn - Math.sign(turn) * .4 : 0; /* it turns towards the road while the player gets in */ st.mode = 'swap'; walker.enter(r); ui();
}
function take(t) { // out of traffic: the driver flies out on the other side, and the vehicle is the player's
  const r = fresh(t.kind), it = t.path.item(t.s), h = Math.atan2(t.hx, t.hz), side = (walker.x - t.x) * Math.cos(h) - (walker.z - t.z) * Math.sin(h) > 0 ? -1 : 1; r.place(t.x, t.y - sunk(it.e), t.z, h, t.m.rotation.x); r.sit(false); r.road = { e: it.e, way: it.way, along: clamp(it.way > 0 ? t.s - it.s0 : city.len[it.e] - (t.s - it.s0), 0, city.len[it.e]) }; r.stolen = true;
  t.path = null; t.m.visible = false; t.now = 0; locals.out({ kind: t.kind, x: r.x, y: r.y, z: r.z, h, v: 0, side }); r.jolt?.(.35); r.turn = 0; st.into = r; st.mode = 'swap'; walker.enter(r); st.taken = (st.taken || 0) + 1; ui();
}
function mount(r) { // in the seat: the ride goes on from where the vehicle stands
  const q = r.road, i = left.indexOf(r); if (i >= 0) left.splice(i, 1); walker.hide(); st.afoot = false; st.into = null; bike = r; r.sit(true); setPath(q.e, q.way, q.along, undefined, r); const p = path.project(r.x, r.z, st.s, 40); st.s = clamp(p.s, .5, Math.max(.6, path.L - 3)); st.off = p.off; st.rel = clamp(wrap(path.pos(st.s, 0, Q).head - r.h), -1.15, 1.15); path.keep = st.s; path.pos(st.s, st.off, P); st.sink = sunk(path.edge(st.s)); st.lift = offRoad() > .02 ? r.y - P.y + st.sink : 0; st.out = offRoad() > -.4 ? 7 : 0;
  st.v = st.lean = st.roll = st.bar = st.fork = st.rate = st.stuck = st.backing = st.jam = 0; st.outside = undefined; st.hold = -.3; st.cand = st.kick = null; st.leave = false; st.mode = 'ride'; st.safe = st.time + .7; sound.engine(r.engine); sound.starter(r.engine); if (r !== own && !r.known) { r.known = true; toast(say(NAME[r.kind]) + '. ' + say(FEEL[r.kind].tell), 3600); } ui();
}
function comeAlong() { // the own scooter is there again: at a new place, on the start screen and in Chill mode
  if (bike === own && !left.length && !locals.list.length && !walker.on) return false; crash.stop(); if (bike && bike !== own) bike.gone(); if (st.into && st.into !== own && !left.includes(st.into)) st.into.gone(); for (const r of left) r.gone(); left = []; locals.clear(); walker.hide(); st.afoot = st.leave = false; st.into = st.kick = null; bike = own; own.sit(true); own.road = null; own.dead = false; sound.engine('scooter'); return true;
}
function calmDown() { // Chill mode begins, by the player or by the maker of the room
  const m = st.mode; st.leave = false; if (m === 'turn' && bike !== own) settle(st.t.way); if (!comeAlong()) return; if (['foot', 'swap', 'crash', 'photo'].includes(m)) { mountAt({ x: P.x, z: P.z }); st.v = 0; if (m !== 'photo') st.mode = 'ride'; } ui();
}
function walk(dt) { // every picture on foot
  const w = walker, free = st.mode === 'foot', down = w.act === 'fall'; if (down) for (const k in keys) { if (keys[k] && !st.fresh?.[k]) st.hurry = true; if (!keys[k] && st.fresh) st.fresh[k] = 0; } const r = st.into; if (r?.turn && w.at !== null && w.act === 'on') { const q = Math.min(2.9, .25 + Math.abs(r.turn) * 4) * dt, by = clamp(r.turn, -q, q); r.turn = Math.abs(r.turn - by) < .004 ? 0 : r.turn - by; r.place(r.x, r.y, r.z, r.h + by, r.root.rotation.x); }
  const end = w.step(dt, { go: free ? (keys.up ? 1 : 0) - (keys.down ? 1 : 0) : 0, turn: free ? steerInput() : 0, hurry: down && st.hurry }); st.v = st.gas = 0; follow(dt);
  if (end === 'off') { st.mode = 'foot'; ui(); if (!store.get('toldWalk', 0) || !opt.traffic && !st.toldOff) { if (opt.traffic) store.set('toldWalk', 1); else st.toldOff = true; toast(say(!opt.traffic ? noCars() : touch ? 'Hold Walk to walk, longer to run. Stand in the road to stop a vehicle, then take it.' : 'Hold {0} to walk, longer to run. Stand in the road to stop a vehicle, then take it with {1}.', set.key('up'), set.key('use')), 5200); } }
  else if (end === 'on') mount(st.into); else if (end === 'up') st.hurry = false;
}
function follow(dt) { // names, directions and traffic go by the road next to the player
  const w = walker, q = path.project(w.x, w.z, st.s, 30); st.s = clamp(q.s, .5, Math.max(.6, path.L - 3)); st.off = q.off; st.rel = 0; st.sink = 0; if ((st.roadT = (st.roadT || 0) - dt) > 0) return; st.roadT = .4;
  const now = here(); let e = now.e, bd = Math.max(0, q.d - path.half(st.s)) - 1.2; world.each(w.x, w.z, 40, (g, d, h) => { if (g.e === now.e || Math.abs(h - w.y) > 4 || city.f[g.e] & F.SHUT) return; const k = Math.max(0, d - g.hw) + city.c[g.e] * .1; if (k < bd) { bd = k; e = g.e; } });
  const n = city.nearRoad(w.x, w.z, 150, k => k === e); if (!n) return; const dot = n.dx * Math.sin(w.h) + n.dz * Math.cos(w.h), S = st.route?.steps, planned = S?.slice(st.route.i, st.route.i + 3).find(k => k.e === e); let way = planned ? planned.way : Math.abs(dot) > .4 || e !== now.e ? dot >= 0 ? 1 : -1 : now.way; if (!wayOk(e, way)) way = 1; if (e === now.e && way === now.way) return;
  setPath(e, way, n.along, undefined, w); const p = path.project(w.x, w.z, st.s, 30); st.off = p.off; st.navT = 0;
}
function placeWalker(dt) { // the camera, the light and the maps go by this point
  const w = walker, f = w.focus; Object.assign(P, { x: f.x, y: f.y, z: f.z, dx: Math.sin(w.h), dz: Math.cos(w.h), head: w.h, slope: 0 }); crash.step(st.paused ? 0 : dt, renderer.domElement.height);
}
function tidy(dt) { // other people's vehicles that were left standing: at rest in one piece, smoking when they are broken, gone when far away
  for (const r of bike === own ? left : [own, ...left]) { const d = Math.hypot(r.x - cam.position.x, r.z - cam.position.z); r.root.visible = d < 420; if (!r.still && r !== walker.ride && r !== walker.shut?.r && r !== st.into) r.rest(); } for (const r of [bike, ...left]) if (r?.smoke) smoke(r, dt);
}
function smoke(r, dt) { // grey dots that rise from under the bonnet
  if (Math.hypot(r.x - cam.position.x, r.z - cam.position.z) > 70 || r === bike && st.paused) return; r.puff = (r.puff || 0) + dt * r.smoke * (low ? 7 : 13); while (r.puff > 1) { r.puff -= 1; const b = crash.bits, s = Math.sin(r.h), c = Math.cos(r.h), z = r.kind === 4 ? -r.len * .7 : r.len * .72; b.burst('dust', 1, r.x + s * z, r.y + (r.kind === 4 ? .7 : .95), r.z + c * z, 0, 1, 0, .28, 1); const k = b.next, g = (.16 + .3 * shared.day.value) * (.8 + Math.random() * .4); b.w[k] = -.5; b.life[k] = b.full[k] = 1.3 + Math.random() * .8; b.c.set([g, g, g * 1.04, 1], k * 4); }
}
function camera(dt) {
  if (st.mode === 'photo') photoCam(eye, look);
  else if (st.mode === 'menu') photoCam(eye, look, HOMEVIEW, calm ? 0 : Math.sin(st.time * .07) * .07, 0), homeFrame(eye, look);
  else if (st.afoot) { // behind the player and level. It turns with them, but gently, and never bobs
    const w = walker, y = st.mode === 'swap' && w.ride ? w.ride.h : w.act === 'fall' ? st.camYaw : w.h; if (snap) { st.camYaw = y; st.back = .67; st.high = .78; } st.camYaw += clamp(wrap(y - st.camYaw) * (1 - Math.exp(-3.4 * dt)), -1.7 * dt, 1.7 * dt); st.camUp = (st.camUp || 0) * Math.exp(-2 * dt);
    const fx = Math.sin(st.camYaw), fz = Math.cos(st.camYaw), ease = 1 - Math.exp(-2.6 * dt), into = st.into && FEEL[st.into.kind]; st.back = mix(st.back ?? 1, into ? into.cam : w.act === 'fall' ? .8 : .67, ease); st.high = mix(st.high ?? 1, into ? into.high : .78, ease); const D = 6.6 * st.back * opt.cam, U = 2.7 * st.high * opt.cam; let k = .32; for (const q of [.42, .55, .7, .85, 1]) { const a = P.x - fx * D * q, b = P.z - fz * D * q, tall = o => o && (o.t ? o.t.now < 1 : true) && RIDES[(o.t || o.r).kind].tall > U - .3; if (world.touch(a, b, P.y, .6)?.kind === 'wall' || q > .5 && !into && (tall(carAt(a, b, P.y, .4)) || tall(rideAt(a, b, P.y, .4)))) break; k = q; } st.pull = mix(st.pull ?? 1, k, 1 - Math.exp(-6 * dt));
    eye.set(P.x - fx * D * st.pull, P.y + U, P.z - fz * D * st.pull); eye.y = Math.max(eye.y, world.groundH(eye.x, eye.z) + 1.2); look.set(P.x + fx * 9, P.y + 1.05, P.z + fz * 9);
  }
  else { // a steady camera: it stays level behind the bike and follows the general line of the road, never the lean or the small steering moves
    const a = path.pos(Math.max(0, st.s - 6), 0, Pc), ax = a.x, az = a.z, ay = a.y, b = path.pos(Math.min(path.L - 1, st.s + 24), 0, Pc); let y = Math.hypot(b.x - ax, b.z - az) > 6 ? Math.atan2(b.x - ax, b.z - az) : P.head, up = clamp((b.y - ay) / 30, -.2, .2); if (st.mode === 'turn') y = P.head;
    const F0 = feel(); if (snap) { st.camYaw = y; st.camUp = up; st.back = F0.cam; st.high = F0.high; } { const ease = 1 - Math.exp(-2.2 * dt); st.back = mix(st.back ?? 1, F0.cam, ease); st.high = mix(st.high ?? 1, F0.high, ease); } st.camYaw += clamp(wrap(y - st.camYaw) * (1 - Math.exp(-2.4 * dt)), -1.35 * dt, 1.35 * dt); st.camUp += (up - st.camUp) * (1 - Math.exp(-2 * dt));
    const fx = Math.sin(st.camYaw), fz = Math.cos(st.camYaw); const fallen = st.mode === 'crash', apart = fallen ? Math.min(7, Math.hypot(crash.r.x - crash.b.x, crash.r.z - crash.b.z)) : 0; st.apart = mix(st.apart || 0, apart, 1 - Math.exp(-2.5 * dt)); let far = opt.cam * (1 + st.apart * .11); if (naughty() && (fallen || offRoad() > -1)) { let k = 1; if (bike && !bike.two) { k = .32; for (const q of [.45, .58, .72, .86, 1]) { if (world.touch(P.x - fx * 6.6 * st.back * far * q, P.z - fz * 6.6 * st.back * far * q, P.y, .7)?.kind === 'wall') break; k = q; } } else for (const q of [1, .75, .5, .32]) { k = q; const a = P.x - fx * 6.6 * st.back * far * q, b = P.z - fz * 6.6 * st.back * far * q, c = world.touch(a, b, P.y, .7); if (c?.kind !== 'wall') break; } st.pull = mix(st.pull ?? 1, k, 1 - Math.exp(-6 * dt)); } else st.pull = mix(st.pull ?? 1, 1, 1 - Math.exp(-4 * dt)); far *= st.pull; /* never inside a house */ eye.set(P.x - fx * 6.6 * st.back * far, P.y + 2.7 * st.high * (bike && !bike.two ? far / st.pull + (1 - st.pull) * 1.6 : far) - st.camUp * 5, P.z - fz * 6.6 * st.back * far); eye.y = Math.max(eye.y, world.groundH(eye.x, eye.z) + 1.5); look.set(P.x + fx * 12, P.y + 1.1 + st.camUp * 10, P.z + fz * 12); if (fallen) look.set(P.x + fx * 5, P.y + .5, P.z + fz * 5);
  }
  const riding = st.mode === 'ride' || st.mode === 'stopping' || st.mode === 'turn' || st.afoot && st.mode !== 'photo', k = snap ? 1 : 1 - Math.exp(-(riding ? st.time < (st.safe || 0) ? 4 : 9 : st.mode === 'crash' ? 5 : 2.6) * dt); snap = false; camPos.lerp(eye, k); camLook.lerp(look, k); cam.position.copy(camPos); cam.lookAt(camLook);
  const f = baseFov() + (st.mode === 'photo' ? 0 : st.v * .1); if (Math.abs(f - cam.fov) > .05) { cam.fov += (f - cam.fov) * Math.min(1, 3 * dt); cam.updateProjectionMatrix(); } sky.position.copy(cam.position);
}
function homeFrame(e, l) { // the scooter stands clear of the words: to the right on a wide screen, above them on a tall one
  const [dx, dz] = HOMEVIEW.face; if (innerWidth < innerHeight) { // tilt the view so the scooter is in the middle of the free part above the words
    e.y = Math.max(P.y + 2.5, world.groundH(e.x, e.z) + .7);
    if (homeTop === undefined) homeTop = document.querySelector('.menu .th').getBoundingClientRect().top / innerHeight || .45; const far = Math.hypot(P.x - e.x, P.z - e.z), up = 1 - 2 * clamp(homeTop - .13, .16, .5), a = Math.atan2(e.y - P.y - .75, far) + Math.atan(up * Math.tan(baseFov() * Math.PI / 360)), d = Math.hypot(l.x - e.x, l.z - e.z); l.y = e.y - Math.tan(a) * d; return;
  } const s = innerHeight < 480 ? innerWidth < 760 ? 3.9 : 3 : .8, back = 1.4; e.x -= dx * back; e.z -= dz * back; e.y += .5; for (const v of [e, l]) { v.x += dz * s; v.z -= dx * s; }
}
function photoCam(e, l, m = st.stop, yaw = st.yaw, pitch = st.pitch) {
  let dx, dz; if (m.face) { [dx, dz] = m.face; } else if (m.x === undefined || Math.hypot(m.x - P.x, m.z - P.z) < 3) { dx = P.dx; dz = P.dz; } else { dx = m.x - P.x; dz = m.z - P.z; if (m.id === 'temple') { dx += Math.sin(m.ry) * -30; dz += Math.cos(m.ry) * -30; } }
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L; const tallView = innerWidth < innerHeight, a = yaw + (tallView ? .1 : m.face ? .24 : .3), c = Math.cos(a), s = Math.sin(a), ux = dx * c - dz * s, uz = dx * s + dz * c, D = tallView ? 7.8 : 5.6;
  e.set(P.x - ux * D, P.y + (m.face ? 4.3 : 1.55) + pitch * 3.4, P.z - uz * D); e.y = Math.max(e.y, world.groundH(e.x, e.z) + .7); l.set(P.x + dx * 12, P.y - (tallView ? 2.6 : 0) + (m.face ? .1 : clamp(1.4 + (m.tall || 0) * 12 / (L + 12) * .62, 1.6, 7)), P.z + dz * 12);
}
// ---- photo stops
function sightHere() { let best = null, bd = 1e9; for (const m of SIGHTS) { const d = Math.hypot(m.x - P.x, m.z - P.z) - (m.pad || 0) * .5; if (d < (m.build ? 75 : 110) && d < bd) { bd = d; best = m; } } return best; }
function pull(m) { st.stop = m; st.leave = false; if (st.afoot) { walker.v = 0; arrive(); return; } st.stopAt = Math.min(path.L - 4, st.s + st.v * st.v / 12 + 2.5); st.mode = 'stopping'; ui(); }
function card(m) { $('stopTh').textContent = sub(m); $('stopTh').lang = thai() ? 'en' : 'th'; $('stopName').textContent = m.plain ? say(m.name) : nm(m); $('stopNote').textContent = say(m.note || ''); $('shotText').textContent = say(st.photos[m.id] ? 'Take another photo' : 'Take photo'); }
function halt(s) { // at the kerb next to somebody who has an order, or waits for one. s: how far along the way they stand
  st.stop = { job: true }; st.leave = false; st.stopAt = Math.min(path.L - 4, Math.max(s, st.s + st.v * st.v / 12 + .4)); st.mode = 'stopping'; ui();
}
function onward() { if (st.mode === 'stopping' && st.stop?.job) { st.mode = 'ride'; st.v = 0; st.hold = -.3; ui(); } }
function arrive() { if (st.stop.job) { jobs.hand(); if (!jobs.busy) onward(); return; } st.mode = 'photo'; st.yaw = st.pitch = 0; card(st.stop); $('go').textContent = say(st.afoot ? 'Walk on' : 'Ride on'); sound.chime(); ui(); }
function shoot() {
  picture.draw(); const v = $('view'), c = document.createElement('canvas'), W = 480, H = 360; c.width = W; c.height = H; const r = Math.max(W / v.width, H / v.height); c.getContext('2d').drawImage(v, (W - v.width * r) / 2, (H - v.height * r) / 2, v.width * r, v.height * r); const m = st.stop;
  st.photos[m.id] = m.free ? { src: c.toDataURL('image/jpeg', .74), name: m.name, th: m.th, plain: m.plain } : c.toDataURL('image/jpeg', .74); const free = Object.keys(st.photos).filter(k => k.startsWith('p:')); while (free.length > 12) delete st.photos[free.shift()]; const saved = store.set('photos', st.photos); sound.shutter(); if (!calm) { $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); }
  $('thumb').src = m.free ? st.photos[m.id].src : st.photos[m.id]; $('thumb').hidden = false; $('shotText').textContent = say('Take another photo'); toast(say(saved ? 'Saved to your album' : 'In your album until you close this page'));
}
let tt; function toast(t, ms = 2600) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }
// ---- interface
let lamp = null, lampAsk = false; async function awake() { // a phone's screen would switch itself off while the bike cruises
  const want = st.mode !== 'menu' && st.mode !== 'load' && !st.paused && !document.hidden; if (!want) { lamp?.release().catch(() => { }); lamp = null; return; } if (lamp && !lamp.released || lampAsk || !navigator.wakeLock) return; lampAsk = true; try { lamp = await navigator.wakeLock.request('screen'); } catch { lamp = null; } lampAsk = false;
}
function ui() { awake(); world.look = st.mode === 'menu' ? 1 : st.mode === 'photo' && st.stop?.id === 'view2' ? 1 : st.mode === 'photo' && st.stop?.id === 'view' ? 2 : 0; document.body.dataset.mode = ['turn', 'crash', 'foot', 'swap'].includes(st.mode) || st.mode === 'stopping' && st.stop?.job ? 'ride' : st.mode; pads(); $('thumb').hidden = true; if (st.mode !== 'photo') sound.hush(st.mode === 'menu' || st.paused); }
const far = d => d > 950 ? say('{0} km', (d / 1000).toFixed(d > 9950 ? 0 : 1)) : say('{0} m', Math.max(10, Math.round(d / 10) * 10)), put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function pads() { // what the two touch buttons do now
  for (const [k, a, b] of [['down', 'Slow', 'Step back'], ['up', 'Faster', 'Walk']]) { const n = document.querySelector(`[data-k=${k}]`).firstChild, w = !st.afoot ? say(a) : b === 'Walk' || thai() ? say(b) : 'Back'; if (n.data !== w) n.data = w; }
}
function useButton() { // what the button for getting off, on and into vehicles says now
  const foot = st.mode === 'foot' && !walker.busy && target(), own1 = !foot && naughty() && standing(), k = foot ? foot.kind : own1 ? bike.kind : -1; $('use').hidden = k < 0; if (k < 0) return; put('useWord', say(own1 ? bike.two ? 'Get off' : 'Get out' : foot.t ? 'Take it' : RIDES[k].two ? 'Get on' : 'Get in')); put('useName', say(NAME[k]));
}
function plate(id, o, j) { const b = $(id); b.hidden = !o; if (!o) return; put(id + 'Name', city.title(o.e)); b.classList.toggle('on', o.e === st.route?.steps[st.route.i + 1]?.e); put(id + 'Far', far(j.d)); }
function hud() {
  put('speed', String(Math.round((st.afoot ? Math.abs(walker.v) : st.v) * KMH))); useButton(); if (naughty()) put('oops', say(st.crashes === 1 ? '{0} crash' : '{0} crashes', st.crashes || 0)); const e = path.edge(st.s); put('road', city.title(e)); put('roadTh', sub(city.both(e)));
  const j = st.mode === 'ride' && opt.signs ? junction() : null; plate('left', j?.left, j); plate('right', j?.right, j); const free = st.mode === 'ride' || st.mode === 'foot', J = free && jobs.reach() && jobs.job, h = free && !J && sightHere(); $('pull').hidden = !h && !J; if (J) { put('pullWord', say(J.leg === 'pick' ? 'Pick up' : 'Hand over')); put('pullName', J.leg === 'pick' ? say(J.item.name) : nm(J.who)); } else if (h) { put('pullWord', say('Stop for a photo')); put('pullName', nm(h)); }
  if (st.time - (st.navT || -9) > .2) { st.navT = st.time; const g = guide(); $('nav').hidden = !g; jobs.hud(); put('navEnd', jobs.tag || say('End')); if (g?.here) { $('arrow').style.transform = 'rotate(180deg)'; put('navFar', say('It’s right here')); put('navRoad', city.title(e)); put('navTo', nm(st.route.place)); } else if (g) { $('arrow').style.transform = g.turn ? `rotate(${g.turn.dir * 90}deg)` : ''; put('navFar', g.turn ? g.turn.dir === 2 ? say('Turn around') : say(g.turn.dir < 0 ? 'Left in {0}' : 'Right in {0}', far(g.turn.d)) : say('Straight on')); put('navRoad', g.turn ? g.turn.name : city.title(e)); put('navTo', `${nm(st.route.place)}, ${far(g.left)}, ${say('{0} min', g.mins)}`); } }
  if (st.time - (st.miniT || -9) > .2) { st.miniT = st.time; if (opt.mini) { map.mini($('mini'), me(), opt.north); compass(); } } if (st.time - (st.skyT ?? -9) > 2) { st.skyT = st.time; skyText(); } if (st.time - (st.saveT || 0) > 5) { st.saveT = st.time; const q = here(); store.set('at', [Math.round(P.x), Math.round(P.z), +P.dx.toFixed(2), +P.dz.toFixed(2)]); void q; }
}
function compass() { // the small map turns with the rider, so the needle keeps pointing north
  const a = 180 - me().head * 180 / Math.PI, k = Math.round(a / 45); $('needle').setAttribute('transform', `rotate(${opt.north ? 0 : (-a).toFixed(1)})`); put('facing', ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(k % 8 + 8) % 8]);
}
const me = () => ({ x: P.x, z: P.z, head: P.head - st.rel, v: st.v, path, s: st.s, route: st.route });
const trail = []; // the panels to go back to, last one first out
function openPanel(id, back) { // back: closing this one returns to the panel that opened it
  const from = [...document.querySelectorAll('.panel')].find(p => !p.hidden)?.id; if (back && from) trail.push(from); else if (!back) trail.length = 0; showPanel(id);
}
function closePanel() { showPanel(trail.pop() || null, true); }
function showPanel(id, again) {
  dirty = 3;
  if (map) map.choosing = id === 'bigmap' && (trail.includes('begin') || st.mode === 'menu'); document.body.classList.toggle('choosing', !!map?.choosing); set.wait = null; for (const k in keys) keys[k] = 0;
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== id; $('shade').hidden = !id || id === 'bigmap'; st.paused = !!id; if (id) $('toast').classList.remove('on'); sound.hush(!!id || st.mode === 'menu'); awake(); if (id === 'album') album(); if (id === 'company') companyOpen(); if (id === 'dress') dresser.open(); if (id === 'jobs') jobs.opened(); if (id === 'bigmap') map.open(me()); if (id === 'pause') put('resume', say(st.afoot ? 'Keep walking' : 'Keep riding')); if (id === 'pause' || id === 'begin') clock(); if (id === 'begin' && !again) chooser.open(); if (id === 'settings') set.open($('settings'));
  if (id && id !== 'bigmap') (id === 'settings' ? $('setTabs').querySelector('[tabindex="0"]') : id === 'company' ? $('companyBody').querySelector(touch || friends.code ? '.main' : 'input') : id === 'begin' ? $('areas').firstChild : id === 'jobs' ? $('jobsBody').querySelector('button') : $(id).querySelector('button'))?.focus({ preventScroll: true });
}
function album() { const A = SIGHTS.filter(m => st.photos[m.id]).map(m => [nm(m), st.photos[m.id]]), B = Object.entries(st.photos).filter(([k]) => k.startsWith('p:')).map(([, p]) => [p.plain ? say(p.name) : nm(p), p.src]), all = [...A, ...B]; $('albumLead').textContent = all.length ? say('{0} of {1} famous places photographed.', A.length, SIGHTS.length) : say('No photos yet. Stop at a famous place, or press Photo anywhere on the road.'); const g = $('grid'); g.textContent = ''; all.forEach(([n, src], i) => { const f = document.createElement('figure'), im = new Image(); im.src = src; im.alt = say('Your photo at {0}', n); const c = document.createElement('figcaption'); c.textContent = n; f.append(im, c); f.style.setProperty('--r', [-1.2, .8, -.5, 1.3][i % 4] + 'deg'); g.append(f); }); }
// ---- riding together: the panel, and what the player is told
const roomLink = () => `${location.origin}${location.pathname}?room=${friends.code}`, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
async function beside(f) { const p = f.S.at(-1); if (!p) return; const hx = Math.sin(p.h), hz = Math.cos(p.h); if (await rideFrom(p.x - hx * 7, p.z - hz * 7, hx, hz)) { st.safe = st.time + 3; toast(say('You’re with {0}', f.name)); } }
// The maker of a room chooses the settings that hold for everyone in it. draft: the ones for a new room, peeked: what is known about a room before joining it.
let draft = null, peeked = null, wanted = null, changing = false; const RULES = ['play', 'cruise', 'top', 'traffic', 'when', 'weather'], ruleWord = (id, v) => say(ROWS[id].opts.find(o => o[0] === v)?.[1] || '') + (id === 'cruise' || id === 'top' ? ' ' + say('km/h') : '');
const plan = () => ({ r: rulesCode(draft || opt), t: !draft && st.shared ? Date.now() - st.shared : 0 });
function enter(code) { store.set('name', $('myName').value.trim().slice(0, 16)); wanted = code; friends.join(code); companyDraw(); }
function ruled(code, age, later) { // the room's settings have come
  const play = opt.play; draft = null; st.shared = Date.now() - (age || 0); set.room(readRules(code)); st.base = timeOf(opt.when); if (later && opt.play === play) toast(say('{0} changed the room settings', friends.chief)); try { sessionStorage.setItem('chiangmai-room', JSON.stringify([friends.code, code])); } catch { } if (later && !$('company').hidden) companyDraw();
}
function unruled() { if (!set.own) return; st.shared = 0; set.room(null); }
function mayRule() { if (friends.lead) return true; toast(friends.state === 'on' ? say('{0} chooses this for the room', friends.chief) : say('Connection lost. Trying again.')); return false; }
function shareRule(id) { if (id === 'when' || id === 'clock') { st.shared = Date.now(); st.base = timeOf(opt.when); } friends.change(); if (!$('company').hidden) companyDraw(); }
async function peek() { // who is in the room of this link, and how it is set
  const code = invited; peeked = null; companyDraw(); if (!code) return; let q; try { q = await Friends.peek(code); } catch { q = { names: null }; } if (invited !== code) return; peeked = q; if (q.names && !q.names.length) { draft = { ...opt }; try { const [c, r] = JSON.parse(sessionStorage.getItem('chiangmai-room')) || []; if (c === code) Object.assign(draft, readRules(r)); } catch { } } if (!$('company').hidden) companyDraw();
}
function companyOpen() { changing = false; if (friends.state === 'off') { draft = invited ? null : { ...opt }; if (invited) { peek(); return; } } companyDraw(); }
function company(kind, f) {
  const lost = kind === 'full' || kind === 'failed'; if (lost && invited) invited = wanted; else if (kind !== 'joined' && kind !== 'changed' && kind !== 'in' && kind !== 'out' && kind !== 'lead') invited = null; if (friends.state === 'off') { unruled(); draft ||= invited ? null : { ...opt }; }
  const url = new URL(location.href), code = friends.code || invited; if (code) url.searchParams.set('room', code); else url.searchParams.delete('room'); try { history.replaceState(null, '', url); } catch { }
  const words = { in: '{0} joined', out: '{0} left', full: 'The room is full. It holds 8 riders.', failed: 'Could not reach the room. Try again.', lost: 'Connection lost. Trying again.', back: 'You’re back with your friends', elsewhere: 'You joined this room in another window.', left: 'You left the room', lead: 'You run the room now. You can change its settings.' }[kind]; if (words) toast(say(words, f?.name || ''), 3400); document.body.classList.toggle('locked', !!set.own && !friends.lead);
  if (kind === 'joined' && invited) { invited = null; const near = friends.list.find(q => q.S.length && q.S.at(-1).s !== 2); if (st.mode === 'menu') { if (near) beside(near); else openPanel('bigmap'); return; } } if (lost && invited && !$('company').hidden) { peek(); return; } if (!$('company').hidden) companyDraw(); if (!$('settings').hidden) set.draw(); map?.draw();
}
function ruleRows(v, pick) { // buttons to choose the room's settings
  const box = el('div'); box.id = 'ruleRows'; for (const id of RULES) { const r = ROWS[id], d = el('div'), g = el('div', 'seg'), name = say(r.name) + (id === 'cruise' || id === 'top' ? ', ' + say('km/h') : ''); g.style.gridTemplateColumns = `repeat(${r.opts.length > 4 ? 3 : r.opts.length},1fr)`; g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); for (const [val, word] of r.opts) { const b = el('button', '', say(word)); b.dataset.rule = id + ':' + val; b.setAttribute('aria-pressed', v[id] === val); b.onclick = () => pick(id, val); g.append(b); } d.append(el('span', 'lab', name), g); box.append(d); } return box;
}
const modeSays = v => say(v.play === 'naughty' ? 'Naughty mode: you can knock each other down.' : 'Chill mode: you ride through each other.');
function ruleList(v) { const d = el('dl'); d.id = 'rules'; for (const id of RULES) if (v[id] !== undefined) { const q = el('div'); q.append(el('dt', '', say(ROWS[id].name)), el('dd', '', ruleWord(id, v[id]))); d.append(q); } return d; }
function companyDraw() {
  const p = $('company'), b = $('companyBody'), A = document.activeElement, was = b.contains(A) ? A.dataset.rule ? `[data-rule="${A.dataset.rule}"]` : A.id && '#' + A.id : '', typed = $('myName')?.value, top = p.scrollTop; b.textContent = ''; const main = el('button', 'main'), title = () => el('h3', '', say('Room settings')), done = () => { if (was) b.querySelector(was)?.focus({ preventScroll: true }); p.scrollTop = top; }; p.classList.remove('wide');
  if (friends.state === 'on' || friends.state === 'lost') {
    const lab = el('label', '', say('Send this link to your friends')), row = el('div'), i = el('input'), c = el('button', 'soft', say(touch && navigator.share ? 'Send link' : 'Copy link')); row.id = 'linkRow'; i.id = 'roomLink'; i.readOnly = true; i.value = roomLink(); lab.htmlFor = i.id; i.onfocus = () => i.select();
    c.onclick = async () => { if (touch && navigator.share) { try { await navigator.share({ title: say('Chiang Mai ride'), url: roomLink() }); } catch { } return; } try { await navigator.clipboard.writeText(roomLink()); } catch { i.select(); document.execCommand('copy'); } c.textContent = say('Link copied'); setTimeout(() => { c.textContent = say('Copy link'); }, 2000); };
    row.append(i, c); const list = el('ul'); list.id = 'riders'; const home = st.mode === 'menu'; main.textContent = say(home ? 'Start on the map' : st.afoot ? 'Keep walking' : 'Keep riding'); main.onclick = () => openPanel(home ? 'bigmap' : null); const out = el('button', 'quiet', say('Leave the room')); out.onclick = () => friends.leave(); b.append(lab, row, list);
    if (set.own) { const lead = friends.lead, head = el('div'); head.id = 'ruleHead'; head.append(title()); if (lead) { const e = el('button', 'soft', say(changing ? 'Done' : 'Change')); e.id = 'ruleEdit'; e.onclick = () => { changing = !changing; companyDraw(); }; head.append(e); } else changing = false; p.classList.toggle('wide', changing); b.append(head, changing ? ruleRows(opt, (id, v) => set.set(id, v)) : ruleList(opt), el('small', '', modeSays(opt) + (lead ? '' : ' ' + say('{0} chooses the settings.', friends.chief)))); }
    b.append(main, out); riders(); done(); return;
  }
  const busy = friends.state === 'joining', lab = el('label', '', say('Your name')), i = el('input'); i.id = 'myName'; lab.htmlFor = i.id; i.maxLength = 16; i.autocomplete = 'nickname'; i.value = typed ?? store.get('name', ''); i.placeholder = say('Rider'); i.disabled = main.disabled = busy; i.onkeydown = e => { if (e.key === 'Enter') main.click(); };
  main.id = 'enterRoom'; main.textContent = say(busy ? 'Connecting' : invited ? 'Join the ride' : 'Make a room'); main.onclick = () => enter(invited || newCode()); const here = invited && peeked?.names?.length, small = el('small', '', say('Friends see it above your bike and on the map.'));
  if (here && peeked.full) { main.textContent = say('Look again'); main.onclick = peek; b.append(el('p', '', say('The room is full. It holds 8 riders.')), ruleList(readRules(peeked.r)), main); done(); return; }
  b.append(el('p', '', !invited ? say('Make a room and send the link to your friends. Up to 8 riders.') : here ? say('Riding here now: {0}.', peeked.names.join(', ')) + ' ' + say('You start next to them.') : say(peeked?.names ? 'Nobody is in this room now. You can start it again and choose its settings.' : 'A friend sent you this link. If they are riding, you start next to them.')), lab, i, small);
  if (here && peeked.r) { const v = readRules(peeked.r); b.append(title(), ruleList(v), el('small', '', modeSays(v) + ' ' + say('{0} chooses the settings. When you leave, you get your own back.', peeked.host))); }
  else if (draft && (!invited || peeked?.names)) { p.classList.add('wide'); b.append(title(), el('small', '', say('They hold for everyone in the room. When you leave, you get your own back.')), ruleRows(draft, (id, v) => { draft[id] = v; companyDraw(); })); }
  b.append(main); done();
}
function riders() { // who is in the room; the button takes the player to them
  const u = $('riders'), was = document.activeElement?.dataset?.f; if (!u) return; u.textContent = ''; const row = (name, color, what, f) => { const li = el('li'), dot = el('i'), s = el('span'); dot.style.background = color; s.append(el('b', '', name), el('small', '', what + (friends.host === (f?.id ?? friends.you) ? ' · ' + say('Room host') : ''))); li.append(dot, s); if (f && f.S.length && f.S.at(-1).s !== 2) { const g = el('button', 'soft', say('Go to')); g.dataset.f = f.id; g.setAttribute('aria-label', say('Go to {0}', f.name)); g.onclick = () => beside(f); li.append(g); if (was === String(f.id)) g.focus({ preventScroll: true }); } u.append(li); };
  row(store.get('name', '') || say('Rider'), paints(st.look).scooter, say('You')); for (const f of friends.list) { const p = f.S.at(-1), on = p && p.s !== 2; row(f.name, f.color, on ? st.mode === 'menu' ? say('On the road') : say('{0} away', far(Math.hypot(p.x - P.x, p.z - P.z))) : say('Choosing where to start'), f); } if (!friends.list.length) { const li = el('li'); li.append(el('span', '', say('Nobody else is here yet.'))); u.append(li); }
}
function clock() { document.querySelectorAll('[data-when]').forEach(b => b.setAttribute('aria-pressed', b.dataset.when === opt.when)); }
function skyText() { const m = Math.floor(st.hour * 60) % 1440, w = weather.text(); put('skyText', `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}${w ? '  ' + w : ''}`); }
let jump = 0; async function rideFrom(x, z, hx, hz, exact) { // put the bike on the road nearest to a point, once the streets there are built
  const n = snapTo(x, z, hx, hz, exact); if (!n) { toast(say('No road there')); return false; } const my = ++jump; $('hop').hidden = false; st.paused = true; await new Promise(r => setTimeout(r, 30)); try { await world.settle(n.x, n.z, p => { $('hopFill').style.width = p * 100 + '%'; }); } catch { $('hop').hidden = true; if (my === jump) { st.paused = !!document.querySelector('.panel:not([hidden])'); toast(say('That part of the map didn’t load. Try again.')); } return false; } if (my !== jump) return false; $('hop').hidden = true;
  jobs.quit(); st.route = null; st.t = null; st.cand = null; st.hold = 0; st.home = 0; comeAlong(); setPath(n.e, n.way, n.along); st.rel = st.lean = st.roll = st.bar = st.v = 0; st.mode = 'ride'; snap = true; path.pos(st.s, st.off, P); traffic.forEach(t => { t.path = null; t.m.visible = false; }); traffic.forEach(t => { for (let i = 0; i < 6 && !t.path; i++) spawn(t, true); }); openPanel(null); sound.start(); radio.play(); ui(); return true;
}
function nextDay() { const i = TIMES.findIndex(t => t[0] === opt.when), n = TIMES[(i + 1) % TIMES.length]; if (set.set('when', n[0])) toast(say(n[0] === 'now' ? 'The real time in Chiang Mai' : n[1])); }
async function goHome() { // back to the start screen, which always looks out from the last viewpoint below the temple
  jobs.quit(); store.set('at', [P.x, P.z]); const n = snapTo(...HOME); st.t = null; st.cand = null; st.hold = 0; comeAlong(); setPath(n.e, n.way, n.along); st.rel = st.lean = st.roll = st.bar = st.v = 0; path.pos(st.s, st.off, P); traffic.forEach(t => { t.path = null; t.m.visible = false; }); st.mode = 'menu'; snap = true; ui(); const my = ++jump; $('hop').hidden = false; await new Promise(r => setTimeout(r, 30)); try { await world.settle(P.x, P.z, p => { $('hopFill').style.width = p * 100 + '%'; }); } catch (e) { console.warn(e); } if (my !== jump) return; $('hop').hidden = true; snap = true; dirty = 3; $('startMap').focus({ preventScroll: true });
}
async function startAt(m) { // from a chosen place: the biggest street close by, so the ride starts on a real road
  if (m.last) { if (await rideFrom(...m.at)) hello(); return; } const n = m.at ? null : city.nearRoad(m.x, m.z, 170 + (m.pad || 0), e => city.c[e] < 5 && !(city.f[e] & (F.SHUT | F.RAISED | F.LINK)) && city.len[e] > 40), at = m.at || (n ? [n.x, n.z] : [m.x, m.z]); if (await rideFrom(...at)) hello();
}
function lastPlace() { // where the player stopped last time
  const at = store.get('at', null); if (!Array.isArray(at) || at.length < 2 || !at.every(Number.isFinite)) return null; const n = snapTo(...at); if (!n) return null; let near = null, bd = 900; for (const m of SIGHTS) { const d = Math.hypot(m.x - at[0], m.z - at[1]); if (d < bd) { bd = d; near = m; } } const t = city.title(n.e); return { last: true, at, name: near ? say('{0}, near {1}', t, nm(near)) : t, note: 'Go on from where you stopped last time.' };
}
function bind() {
  const HOLDS = { up: 1, down: 1, left: 1, right: 1 }, open = () => [...document.querySelectorAll('.panel')].find(p => !p.hidden)?.id;
  addEventListener('keydown', e => {
    if (set.capture(e)) return; if (!$('hop').hidden) return; const act = set.action(e.code), typing = e.target.tagName === 'INPUT', p = open(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { if (e.repeat) return; if (p) closePanel(); else if (riding() || st.mode === 'photo') openPanel('pause'); return; }
    if (typing) return; if (p) { if (e.repeat) return; if (act === 'map' && p === 'bigmap' || act === 'settings' && p === 'settings' || act === 'job' && p === 'jobs') closePanel(); else if (act === 'pause' && p === 'pause' && document.activeElement?.tagName !== 'BUTTON') closePanel(); return; }
    if (HOLDS[act] && st.mode !== 'menu') { keys[act] = 1; e.preventDefault(); return; } if (!act || e.repeat) return; if ((e.code === 'Space' || e.code.endsWith('Enter')) && document.activeElement?.tagName === 'BUTTON') return;
    if (act === 'settings') openPanel('settings'); else if (act === 'sound') { toggleSound(); toast(say(sound.on ? 'Sound on' : 'Sound off')); } else if (act === 'radio') set.set('radio', radio.next()); else if (st.mode === 'menu') return; else if (act === 'pause') openPanel('pause'); else if (act === 'stop') action(); else if (act === 'map') openPanel('bigmap'); else if (act === 'photo') freePhoto(); else if (act === 'use') use(); else if (act === 'job') { if (riding()) jobs.press(); } else if (act === 'time') nextDay(); e.preventDefault();
  });
  addEventListener('keyup', e => { const act = set.action(e.code); if (HOLDS[act]) keys[act] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; }); $('view').addEventListener('pointerdown', () => document.activeElement?.blur?.());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (riding() && !st.paused) openPanel('pause'); radio.rest(); sound.ctx?.suspend(); } else { sound.ctx?.resume(); radio.play(); } awake(); });
  for (const n of ['pointerup', 'keydown']) addEventListener(n, () => { if (sound.ctx && !document.hidden) { if (sound.ctx.state !== 'running') sound.ctx.resume(); radio.play(); } }); $('radioBtn').onclick = () => { set.set('radio', radio.next()); $('radioBtn').blur(); };
  for (const b of document.querySelectorAll('[data-k]')) { const k = b.dataset.k, up = () => { keys[k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = 1; b.classList.add('on'); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault()); }
  chooser = new StartScreen({ $, sights: SIGHTS, last: lastPlace, go: startAt, map: () => openPanel('bigmap', true) }); $('start').onclick = () => openPanel('begin'); $('startMap').onclick = () => openPanel('bigmap'); $('miniBtn').onclick = () => openPanel('bigmap'); $('setBtn').onclick = () => openPanel('settings'); $('set2').onclick = () => openPanel('settings', true); $('begin2').onclick = () => openPanel('begin', true);
  { const el = document.documentElement, b = $('fullBtn'); if (document.fullscreenEnabled && touch) { b.hidden = false; b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen({ navigationUI: 'hide' })).catch(() => { }); document.addEventListener('fullscreenchange', fullLabel); } }
  $('friendsBtn').hidden = $('friends2').hidden = !together; $('friendsBtn').onclick = () => openPanel('company'); $('friends2').onclick = () => openPanel('company', true); setInterval(() => { if (!friends.list.length) return; if (!$('bigmap').hidden) { friends.step(cam); map.draw(); } else if (!$('company').hidden) riders(); }, 1500);
  $('albumBtn').onclick = () => openPanel('album'); $('album2').onclick = () => openPanel('album', true); $('map2').onclick = () => openPanel('bigmap'); $('menuBtn').onclick = () => openPanel('pause'); $('resume').onclick = () => openPanel(null); $('photoBtn').onclick = freePhoto; $('navEnd').onclick = () => { $('navEnd').blur(); if (st.route?.job) { jobs.leave(); return; } st.route = null; $('nav').hidden = true; };
  $('jobsBtn').onclick = () => { $('jobsBtn').blur(); openPanel('jobs'); }; $('jobs2').onclick = () => openPanel('jobs', true); $('offerYes').onclick = () => { $('offerYes').blur(); if (jobs.offer) jobs.take(jobs.offer); }; $('offerNo').onclick = () => { $('offerNo').blur(); jobs.no(); };
  $('home').onclick = () => { openPanel(null); if (st.mode === 'turn') settle(path); st.route = null; $('nav').hidden = true; goHome(); }; for (const b of document.querySelectorAll('.x')) b.onclick = closePanel; $('shade').onclick = closePanel; $('pull').onclick = action; $('use').onclick = () => { use(); $('use').blur(); }; $('go').onclick = () => { st.mode = st.afoot ? 'foot' : 'ride'; ui(); }; $('shot').onclick = shoot; $('soundBtn').onclick = toggleSound; for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => set.set('lang', b.dataset.lang); for (const b of document.querySelectorAll('[data-play]')) b.onclick = () => set.set('play', b.dataset.play); for (const b of document.querySelectorAll('[data-when]')) b.onclick = () => set.set('when', b.dataset.when);
  $('lookBtn').onclick = () => openPanel('dress'); $('look2').onclick = () => openPanel('dress', true); badge(); dresser = new Dresser({ $, renderer, mat: paint, look: () => st.look, wear: redress, again: () => picture.draw() });
  let drag; $('view').addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; }); addEventListener('pointermove', e => { if (!drag) return; if ((st.mode === 'ride' || st.mode === 'turn' || st.mode === 'foot') && !st.paused) { st.drag = clamp((e.clientX - drag[0]) / Math.min(170, innerWidth * .3), -1, 1); return; } if (st.mode !== 'photo') return; st.yaw = clamp(st.yaw + (e.clientX - drag[0]) * .004, -1.1, 1.1); st.pitch = clamp(st.pitch + (e.clientY - drag[1]) * .003, -.25, 1); drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { drag = null; st.drag = 0; }); soundLabel();
}
function tellFoot(dt) { // told once, when somebody stands still in Naughty mode
  if (st.v > .3 || keys.up || st.toldFoot) { st.idle = 0; return; } if ((st.idle = (st.idle || 0) + dt) < 1.6 || $('toast').classList.contains('on')) return; st.toldFoot = true; if (store.get('toldFoot', 0)) return; store.set('toldFoot', 1); toast(!touch && set.key('use') ? say('Press {0} to get off and walk around. You can take other people’s vehicles too.', set.key('use')) : say('Tap Get off to walk around. You can take other people’s vehicles too.'), 5200);
}
const HOME = [-7507.5, -1170.9, 0, 1], HOMEVIEW = { id: 'home', face: [.968, -.25] };
const GATE = [-30, 1, -1, 0]; const hello = () => { // told once, on the first ride
  if (store.get('told', 0)) return; setTimeout(() => { if (st.paused || st.mode !== 'ride') { hello(); return; } store.set('told', 1); toast(touch ? say('Hold an arrow to steer. Keep holding it at a corner to turn into that street.') : set.key('left') ? say('Steer with {0} {1}. Keep holding at a corner to turn into that street.', set.key('left'), set.key('right')) : say('Keep holding at a corner to turn into that street.')); }, 1500);
};
function freePhoto() { if (st.mode !== 'ride' && (st.mode !== 'foot' || walker.busy)) return; const m = sightHere(); if (m) { pull(m); return; } pull({ id: 'p:' + Date.now(), free: true, ...city.both(path.edge(st.s)), note: 'Drag to look around, then take your photo.' }); }
function action() { if (st.mode === 'ride' || st.mode === 'foot' && !walker.busy) { if (jobs.pull()) return; const m = sightHere(); if (m) pull(m); } else if (st.mode === 'photo') shoot(); }
function fullLabel() { $('fullBtn').textContent = say(document.fullscreenElement ? 'Leave full screen' : 'Full screen'); }
function soundLabel() { $('soundBtn').textContent = say(sound.on ? 'Sound on' : 'Sound off'); $('soundBtn').setAttribute('aria-pressed', sound.on); }
function radioLabel() { const s = radio.station; $('radioName').textContent = say(s ? s.name : 'Radio off'); $('radioSong').textContent = s ? say(radio.song) : ''; $('radioBtn').classList.toggle('off', !s); }
function toggleSound() { sound.set(!sound.on); store.set('sound', sound.on); radio.play(); soundLabel(); }
let still = 0, last = 0, slow = 0, frames = 0, drawn = 0, due = 0;
function step(dt) {
  st.time += dt; if (!calm) shared.t.value = st.time; if (!st.paused) { if (st.mode === 'ride' || st.mode === 'stopping' || st.mode === 'turn') { if (st.mode !== 'turn') grow(); ride(dt); } else if (st.afoot) { grow(); walk(dt); } if (st.mode !== 'menu') { moveTraffic(dt); if (locals.people.length) locals.step(dt, cam, { x: P.x, z: P.z, v: st.afoot ? walker.v : st.v, afoot: st.afoot }); jobs.step(dt); if (opt.clock && opt.when !== 'now' && !st.shared) st.hour = (st.hour + dt * 11 / 900) % 24; } } placeBike(dt); if (naughty() && !st.paused && (st.mode === 'ride' || st.mode === 'turn')) { if (bike.two) bump(dt); else bonk(dt); } if (left.length || bike !== own) tidy(dt); camera(dt); if (st.mode === 'ride' && naughty()) tellFoot(dt); friends.step(cam, renderer.domElement.height);
  const ahead = st.afoot ? 35 : 90; if ($('hop').hidden) world.update(P.x + P.dx * ahead, P.z + P.dz * ahead, st.ms || (low ? 3 : 5)); const n = air(dt); sun.target.position.set(P.x + P.dx * 28, P.y, P.z + P.dz * 28); sun.position.copy(sun.target.position).addScaledVector(SUN, 220); sun.target.updateMatrixWorld();
  head.position.set(P.x + P.dx * .7, P.y + 1.1, P.z + P.dz * .7); if (st.afoot) Object.assign(Pc, { x: P.x + P.dx * 8, y: P.y, z: P.z + P.dz * 8 }); else if (st.mode === 'turn') Object.assign(Pc, { x: P.x + P.dx * 24, y: P.y, z: P.z + P.dz * 24 }); else path.pos(st.s + 24, st.off, Pc); head.target.position.set(Pc.x, Pc.y, Pc.z); head.target.updateMatrixWorld(); let m = SIGHTS[0], bd = 1e12; for (const q of SIGHTS) if (q.build) { const d = (q.x - P.x) ** 2 + (q.z - P.z) ** 2; if (d < bd) { bd = d; m = q; } } warm.position.set(m.x + Math.sin(m.ry) * 7, m.y + 6, m.z + Math.cos(m.ry) * 7);
  sound.drive(st.paused ? 0 : st.v, st.gas || 0, n * (1 - weather.wet)); sound.rain(weather.now.rain); if (st.mode !== 'menu') hud();
}
function loop(t) { // draws only as often as it is worth: the full rate while riding, less on the menu, in photos and at a standstill, hardly at all when paused
  requestAnimationFrame(loop); still = (st.mode === 'ride' && st.v < .1 && !st.gas || st.mode === 'foot' && !walker.busy && Math.abs(walker.v) < .05 && !locals.list.length && !traffic.some(o => o.path && Math.hypot(o.x - P.x, o.z - P.z) < 60)) ? still || t : 0; const fps = st.paused ? 2 : st.mode === 'menu' || st.mode === 'photo' || still && t - still > 2000 ? 20 : opt.fps, gap = 1000 / fps, raw = (t - last) / 1000; due = Math.min(due, last + gap); if (t < due - 3 && !(dirty && raw > .012)) return; if (raw <= 0) return; last = t; due = Math.max(due + gap, t + gap / 2); /* keeps the average right when the screen's own rate is no multiple of it */ if (st.paused && !$('bigmap').hidden) return; const calmNow = st.paused || raw > .5; if (dirty) dirty--; step(Math.min(raw, .05)); picture.draw(); drawn++;
  if (!calmNow && ++frames > 90) { slow += raw > (fps < 60 ? .05 : .03) ? 1 : -.5; slow = Math.max(0, slow); if (slow > 60 && opt.quality === 'auto') { slow = 0; frames = 0; if (share > .75 && picture.on) { share *= .8; size(); } else if (picture.on) picture.off(); else if (share > .55) { share *= .8; size(); } else if (world.radius > 260) world.radius = 260; } } // keep it smooth on slower devices
}
async function boot(saved) {
  try { setup(); } catch (e) { console.warn(e); $('loadText').textContent = say('This device can’t show 3D graphics. Try another browser, or turn on hardware acceleration.'); $('bar').hidden = true; return; } const bar = p => { $('fill').style.width = p * 100 + '%'; };
  try {
    city = new City(); await Promise.all([city.load(p => bar(p * .6)), Promise.race([Promise.all([document.fonts.load('600 40px Mitr', 'กA'), document.fonts.load('400 16px Mitr', 'กA')]), new Promise(r => setTimeout(r, 3000))]).catch(() => { })]);
    world = new World(scene, city, low); world.start(); await city.places(); bar(.7); const a = saved?.at || HOME, n = snapTo(...a); setPath(n.e, n.way, n.along); path.pos(st.s, st.off, P); await world.settle(P.x, P.z, p => bar(.7 + p * .3));
  } catch (e) { console.error(e); $('loadText').textContent = say('The map didn’t load. Check your connection, then reload the page.'); $('bar').hidden = true; return; }
  const T = SIGHTS.find(m => m.id === 'temple'); crown.position.set(T.x - Math.sin(T.ry) * 60, T.y + 33, T.z - Math.cos(T.ry) * 60); st.mode = saved?.at ? 'ride' : 'menu'; repaint(); makeTraffic();
  map = new MapView({ canvas: $('chart'), city, world, sights: SIGHTS, $, photos: () => st.photos, friends: () => bike === own || Math.hypot(own.x - P.x, own.z - P.z) < 6 ? friends.out : [...friends.out, { x: own.x, z: own.z, h: own.h, name: say('Your scooter'), color: paints(st.look).scooter, thing: 'Parked' }], me, go: p => { const r = goTo(p); if (r) { if (st.mode === 'menu') { st.mode = 'ride'; sound.start(); radio.play(); } openPanel(null); ui(); } return r; }, plan: p => { const n = city.nearRoad(p.x, p.z, 900, e => !(city.f[e] & F.SHUT) && city.c[e] < 7); if (!n) return null; const h = here(), r = ways(h, n); return r; }, last: lastPlace, say: toast, ride: async p => { const m = p.last ? p : SIGHTS.find(q => q.id === p.id); if (m) startAt(m); else if (await rideFrom(p.x, p.z, undefined, undefined, true)) hello(); }, close: closePanel, stop: () => { if (st.route?.job) jobs.drop(); st.route = null; $('nav').hidden = true; } });
  jobs = new Jobs({ city, scene, cam, mat: paint, locals, store, sound, world, calm, touch, st, opt, $, el, far, sights: SIGHTS, places: map.pc, naughty, at: () => P, path: () => path, own: () => own, bike: () => bike, walker: () => walker, way: s => ways(here(), s)?.length ?? Math.hypot(s.x - P.x, s.z - P.z) * 1.3, go: goJob, end: () => { if (st.route?.job) { st.route = st.guide = null; $('nav').hidden = true; } }, hold: halt, release: onward, toast, key: () => touch ? '' : set.key('job'), open: () => openPanel('jobs'), close: () => openPanel(null) }); jobs.show();
  bind(); ready = true; apply(); ui(); const code = new URLSearchParams(location.search).get('room')?.toUpperCase(); if (together && isCode(code)) { invited = code; openPanel('company'); } else if (st.mode === 'ride') openPanel('pause'); else $('startMap').focus({ preventScroll: true });
  window.__ride = { missing, jobs, get dresser() { return dresser; }, friends, radio, sound, crash, bump, use, target, fresh, get bike() { return bike; }, get own() { return own; }, get left() { return left; }, get walker() { return walker; }, get locals() { return locals; }, FEEL, get drawn() { return drawn; }, st, set, trail, SIGHTS, get traffic() { return traffic; }, step, get path() { return path; }, city, world, map, keys, renderer, picture, scene, cam, rideFrom, goTo, junction, cornerAhead, turnRound, pull, spawn, grow, setPath, guide, me, openPanel, lane, weather, timeAt(h) { opt.when = 'noon'; opt.clock = 0; st.hour = h; }, frame() { picture.draw(); }, setSnap() { snap = true; }, P }; if (!window.__still) requestAnimationFrame(t => { last = t; loop(t); });
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ at: st.mode === 'menu' || st.mode === 'load' ? null : [P.x, P.z, P.dx, P.dz] })); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
