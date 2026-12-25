// The time and the weather in Chiang Mai: where the sun really is, the live weather, rain, and the lights people switch on.
import { t as say } from './lang.js';
import * as THREE from 'three';
import { shared } from './real.js';

const LAT = 18.79 * Math.PI / 180, LON = 98.98, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const hourNow = () => (Date.now() / 3600000 + 7) % 24; // Chiang Mai is seven hours ahead of UTC all year
// Which way the sun is at an hour of today, as east, up, south.
export function sunAt(hour, out) {
  const day = (Date.now() / 86400000 + 10) % 365.25, tilt = -.4091 * Math.cos(day / 365.25 * 2 * Math.PI), b = 2 * Math.PI * (day - 91) / 365.25, eq = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const H = (hour + (LON - 105) / 15 + eq - 12) * Math.PI / 12, up = Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt) * Math.cos(H); return out.set(-Math.cos(tilt) * Math.sin(H), up, -(Math.sin(tilt) * Math.cos(LAT) - Math.cos(tilt) * Math.sin(LAT) * Math.cos(H)));
}
const S = new THREE.Vector3(), evening = high => { let h = 15; while (h < 21 && sunAt(h, S).y > high) h += .02; return h; };
export const TIMES = [['now', 'Now', hourNow], ['morning', 'Morning', () => 8], ['noon', 'Noon', () => 12], ['sunset', 'Sunset', () => evening(.05)], ['dusk', 'Dusk', () => evening(-.09)], ['night', 'Night', () => 21.5]];
// How far the light has come from full day (0) over sunset (.86) and dusk (1) to deep night (1.25).
const STEPS = [[.5, .1], [.3, .5], [.2, .7], [.05, .86], [-.09, 1], [-.22, 1.25]];
export function lightOf(up) { if (up >= .5) return .1; for (let i = 1; i < STEPS.length; i++) if (up >= STEPS[i][0]) { const [a, p] = STEPS[i - 1], [b, q] = STEPS[i]; return q + (p - q) * (up - b) / (a - b); } return 1.25; }

// over: cloud cover, rain: how hard, fog: how thick, storm: thunder
const KINDS = { clear: { over: 0, rain: 0, fog: .00015, storm: 0 }, cloudy: { over: .85, rain: 0, fog: .00025, storm: 0 }, mist: { over: .5, rain: 0, fog: .0036, storm: 0 }, rain: { over: .93, rain: .6, fog: .0011, storm: 0 }, storm: { over: 1, rain: 1, fog: .0018, storm: 1 } };
const RAIN = { 51: .15, 53: .25, 55: .35, 56: .2, 57: .35, 61: .4, 63: .65, 65: 1, 66: .4, 67: .8, 80: .4, 81: .7, 82: 1, 95: .85, 96: .9, 97: 1, 99: 1 };
const WORDS = { 0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 80: 'light showers', 81: 'showers', 82: 'heavy showers' };
const HERE = 'https://api.open-meteo.com/v1/forecast?latitude=18.79&longitude=98.98&current=temperature_2m,weather_code,cloud_cover,visibility&timezone=Asia%2FBangkok';
function fromLive(q) {
  const c = q.code, rain = RAIN[c] || 0, cloud = c < 3 ? clamp((q.cloud - 45) / 55, 0, 1) * .6 : c === 3 ? .85 : .93, seen = q.seen > 0 ? 1.7 / q.seen : 0;
  return { over: c === 45 || c === 48 ? .5 : cloud, rain, fog: clamp(Math.max(seen, .00015 + rain * .0012, c === 45 || c === 48 ? .0036 : 0), .00015, .005), storm: c >= 95 ? 1 : 0 };
}

export class Weather {
  constructor(o) { // o: {store, pick() what the player chose, told() called when the live weather is known}
    Object.assign(this, o); this.now = { ...KINDS.clear }; this.wet = 0; this.flash = 0; this.next = 9; this.first = true; const q = this.store.get('weather', null); if (this.fits(q) && Date.now() - q.at < 3 * 3600000 && q.at <= Date.now()) this.live = q;
  }
  fits(q) { return !!q && [q.at, q.code, q.cloud, q.temp].every(Number.isFinite); }
  async ask() { // the live weather, at most every 15 minutes
    if (this.pick() !== 'live' || this.busy || this.live && Date.now() - this.live.at < 9e5 || Date.now() - (this.tried || 0) < 6e4) return; this.busy = true; this.tried = Date.now(); const stop = new AbortController(), t = setTimeout(() => stop.abort(), 9000);
    try { const r = await fetch(HERE, { signal: stop.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error(r.status); const c = (await r.json()).current, q = { at: Date.now(), code: c.weather_code, cloud: c.cloud_cover, seen: c.visibility, temp: c.temperature_2m }; if (!this.fits(q)) throw new Error('weather'); this.live = q; this.lost = false; this.store.set('weather', q); }
    catch { this.lost = true; if (this.live && Date.now() - this.live.at > 3 * 3600000) this.live = null; } clearTimeout(t); this.busy = false; this.told();
  }
  aim() { const k = this.pick(); return k === 'live' ? this.live ? fromLive(this.live) : KINDS.clear : KINDS[k] || KINDS.clear; }
  text() { const k = this.pick(); return k !== 'live' ? say({ clear: 'Clear', cloudy: 'Cloudy', mist: 'Mist', rain: 'Rain', storm: 'Storm' }[k]) : this.live ? `${Math.round(this.live.temp)}°, ${say(this.live.code >= 95 ? 'thunderstorm' : WORDS[this.live.code] || 'rain')}` : ''; }
  about() { return this.live ? say('Right now in Chiang Mai: {0}. Live follows it.', this.text()) : this.lost ? say('The live weather can’t be reached here, so Live shows a clear sky.') : say('Live follows the real weather in Chiang Mai.'); }
  jump() { this.first = true; }
  step(dt, calm) { // eases from one weather to the next
    const a = this.aim(), n = this.now, k = this.first ? 1 : 1 - Math.exp(-dt / 5); for (const i in a) n[i] += (a[i] - n[i]) * k; const w = clamp(n.rain * 2.2, 0, 1); this.wet += (w - this.wet) * (this.first ? 1 : 1 - Math.exp(-dt / (w > this.wet ? 9 : 45))); this.first = false; this.flash *= Math.exp(-dt * 5); this.boom = false;
    if (n.storm > .6 && (this.next -= dt) < 0) { this.next = 14 + Math.random() * 22; this.boom = true; if (!calm) this.flash = 1; } return n;
  }
}

// Falling rain: thin streaks in a box that travels with the camera. One small drawing, moved by the graphics chip.
export class Rain {
  constructor(scene, many) {
    const P = [], E = []; for (let i = 0; i < many; i++) { const x = Math.random(), y = Math.random(), z = Math.random(), r = i / many; P.push(x, y, z, x, y, z); E.push(0, r, 1, r); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2));
    this.u = { t: { value: 0 }, at: { value: new THREE.Vector3() }, go: { value: new THREE.Vector3() }, k: { value: 0 }, col: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec2 aE;uniform float t,k;uniform vec3 at,go;varying float a;const vec3 B=vec3(26.,16.,26.);
      void main(){vec3 fall=vec3(1.6,-15.,.7),p=position*B+fall*(t+aE.y*7.);p=mod(p-at+B*.5,B)-B*.5+at;vec3 way=(fall-go)*.038;p+=way*aE.x;a=step(aE.y,k)*(.22+.42*aE.x);vec4 v=viewMatrix*vec4(p,1.);a*=smoothstep(.6,2.5,-v.z);gl_Position=projectionMatrix*v;}`, fragmentShader: 'uniform vec3 col;varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(col,a);\n#include <colorspace_fragment>\n}' });
    this.mesh = new THREE.LineSegments(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; const top = new THREE.Group(); top.renderOrder = 95; top.add(this.mesh); scene.add(top);
  }
  step(dt, rain, cam, vx, vz, col) { const u = this.u; this.mesh.visible = rain > .03; if (!this.mesh.visible) return; u.t.value = (u.t.value + dt) % 3600; u.k.value = rain; u.at.value.copy(cam.position); u.go.value.set(vx * .6, 0, vz * .6); u.col.value.copy(col).lerp(WHITE, .5); }
}
const WHITE = new THREE.Color('#ffffff');

// Head lamps and tail lamps, as soft glows: white from the front, red from behind.
export class Lamps {
  constructor(scene, map, many) { this.many = many; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(many * 6); this.c = new Float32Array(many * 6); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); this.mesh = new THREE.Points(g, new THREE.PointsMaterial({ map, size: 1.5, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.mesh.frustumCulled = false; const top = new THREE.Group(); top.renderOrder = 94; top.add(this.mesh); scene.add(top); }
  begin() { this.n = 0; }
  add(x, y, z, hx, hz, long, wide, high, cam, k, L, lean = 0) { // one vehicle: the middle of it, its heading, size, and how bright. L: where the lamps are instead, [front lamp forward, its height, back lamp forward, its height]. lean: + to the right
    if (this.n >= this.many) return; const front = (cam.x - x) * hx + (cam.z - z) * hz > 0, f = L ? front ? L[0] + .1 : L[2] - .1 : (front ? 1 : -1) * (long / 2 + .12); if (L) high = front ? L[1] : L[3]; const by = Math.sin(lean) * high; high *= Math.cos(lean); for (const s of [-1, 1]) { const o = (this.n * 2 + (s > 0 ? 1 : 0)) * 3; this.p[o] = x + hx * f - hz * (s * wide + by); this.p[o + 1] = y + high; this.p[o + 2] = z + hz * f + hx * (s * wide + by); const c = front ? [1, .93, .78] : [.8, .06, .03], q = k * (wide ? 1 : .55); for (let i = 0; i < 3; i++) this.c[o + i] = c[i] * q; } this.n++;
  }
  end(on) { this.mesh.visible = on && this.n > 0; this.g.setDrawRange(0, this.n * 2); if (this.mesh.visible) this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; }
}
export const wetRoad = (w, col) => { shared.wet.value = w; shared.sky.value.copy(col); };
