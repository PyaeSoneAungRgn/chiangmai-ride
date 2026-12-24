// Riding together: a room on the website's own server (src/index.js in the repository) passes everyone's position on.
// Here: the connection, the friends with their names, on their scooter, on foot or in the vehicle they took, and where they are for the maps. Everybody keeps their own traffic.
import * as THREE from 'three';
import { Build, tuktuk, axle, roadWheel, FORK } from './models.js';
import { BIKES, bikeBody, bikeFork, bikeWheel, bikeRider, bikeStill } from './bikes.js';
import { Figure, HIP } from './figure.js';
import { RIDES, build, distant, sitter, pack, painted, paintOf } from './rides.js';
import { against } from './crash.js';
import { decode, paints } from './look.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LATE = .32, SOON = .06, TURN = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, wrap = a => a - TURN * Math.round(a / TURN);
export const isCode = c => /^[A-HJ-NP-Z2-9]{6}$/.test(c || '');
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => LETTERS[b % 32]).join('');
export const together = !window.claude && !/claude/.test(location.hostname); // the copy on claude.ai has no server for rooms

// What a friend is in: a kind of vehicle from rides.js, their own scooter (7) or on foot (9). A game or a server that doesn't know about it leaves it out, which means the scooter.
const TUK = 4, OWN = 7, FOOT = 9, WALKER = { two: false, len: .24, wide: .24, tall: 1.68 }, kindOf = w => { const k = w % 10; return k === FOOT || RIDES[k] ? k : OWN; }, toneOf = w => w > 9 ? w / 10 | 0 : 0, /* what somebody is in: its kind, and ten for each number of its paint */ sizeOf = k => k === FOOT ? WALKER : RIDES[k], tips = k => k === FOOT || RIDES[k].two; // tips: a car, tuk-tuk or songthaew never falls over
const at = new THREE.Vector3();
function stroller(b, L, swing) { // a friend walking further off, in one piece: the same joints as Figure, drawn into a few plain shapes. swing: how wide the step is
  const j = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), joint = (x, y, z, a, out) => b.base.multiply(j.compose(v.set(x, y, z), q.setFromEuler(e.set(a, 0, out)), one)), hips = b.base.makeTranslation(0, HIP - Math.abs(swing) * .06, 0).clone();
  b.ball(L.shirt, 0, .25, 0, .2, .34, .155); b.ball(L.trousers, 0, 0, 0, .165, .14, .14); b.ball(L.hatCol, 0, .69, .03, .18, .18, .19); b.box(L.hat > 0 && L.hat < 4 ? L.skin : L.visor, 0, .62, .17, .24, .13, .06); if (L.bag) b.box(pack(L), 0, .06, -.24, .32, .46, .2);
  for (const s of [-1, 1]) {
    const w = swing * s; b.base.copy(hips); joint(s * .21, .46, 0, -w * .7, s * .1); b.bar(L.shirt, [0, 0, 0], [0, -.28, 0], .062); joint(0, -.27, 0, -.12 - Math.abs(w) * .5, 0); b.bar(L.skin, [0, 0, 0], [0, -.3, .02], .046);
    b.base.copy(hips); joint(s * .1, -.02, 0, w, s * .03); b.bar(L.trousers, [0, .02, 0], [0, -.43, 0], .086); joint(0, -.42, 0, Math.max(0, w) * 1.1, 0); b.bar(L.trousers, [0, .02, 0], [0, -.4, 0], .07); b.box('#f4f4f4', 0, -.44, .06, .1, .09, .26);
  }
}
const bin = o => o.traverse(q => { if (q.geometry && !q.geometry.userData.shared) q.geometry.dispose(); }); // frees shapes that only this friend uses
const STEPS = [-.62, -.32, 0, .32, .62]; // the steps a walker further off is drawn in
export class Friends {
  constructor(o) { Object.assign(this, o); this.all = new Map(); this.code = null; this.state = 'off'; this.you = this.host = 0; this.shapes = new Map(); setInterval(() => this.send(), 200); // the key says that this is the same player after a lost connection or a reload
    try { this.key = sessionStorage.getItem('chiangmai-rider') || newCode() + newCode(); sessionStorage.setItem('chiangmai-rider', this.key); } catch { this.key = newCode() + newCode(); }
  } // o: {scene, mat, mine() where this player is, w: what they are in, hello(), event(kind, friend), hitBy(friend, how), tumble(home, near), plan() the settings for a new room, ruled(code, age) the room's settings, under(w, l) the soft shadow below a vehicle, calm}
  get list() { return [...this.all.values()]; }
  get out() { return this.list.filter(f => f.shown); } // those who are on the road now
  get lead() { return this.state === 'on' && this.host === this.you; } // whether this player chooses the room's settings
  get chief() { return this.all.get(this.host)?.name || ''; }
  change() { if (this.lead) this.ws.send(JSON.stringify(this.plan())); }
  static async peek(code) { const r = await fetch('/room/' + code, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); } // who is in a room and how it is set, before joining
  join(code) { this.leave(true); this.code = code; this.tries = 0; this.state = 'joining'; this.open(); }
  open() {
    clearTimeout(this.timer); const code = this.code, ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room/${code}`); this.sent = null;
    this.timer = setTimeout(() => ws.close(), 9000); ws.onopen = () => ws.send(JSON.stringify({ ...this.hello(), ...this.plan(), k: this.key }));
    ws.onmessage = e => { if (ws === this.ws) this.hear(JSON.parse(e.data)); };
    ws.onclose = e => {
      if (ws !== this.ws) return; clearTimeout(this.timer); this.ws = null; const was = this.state; if (e.code === 4008 || e.code === 4001 || was === 'joining' && this.tries > 1) { this.leave(true); this.event(e.code === 4008 ? 'full' : e.code === 4001 ? 'elsewhere' : 'failed'); return; }
      if (was === 'on') { this.state = 'lost'; this.event('lost'); } this.timer = setTimeout(() => this.open(), Math.min(30000, 700 * 2 ** this.tries++));
    };
  }
  leave(quiet) { clearTimeout(this.timer); const ws = this.ws; this.ws = null; ws?.close(); for (const id of [...this.all.keys()]) this.drop(id); for (const S of this.shapes.values()) { S.near?.dispose(); S.far?.dispose(); S.under?.geometry.dispose(); } this.shapes.clear(); this.code = null; this.state = 'off'; this.you = this.host = 0; if (!quiet) this.event('left'); }
  again() { if (this.ws?.readyState === 1 && this.state === 'on') this.ws.send(JSON.stringify(this.hello())); } // a new name or colour
  send() { // five times a second while anything changes. A new vehicle goes out at once, also at a standstill
    if (this.state !== 'on' || this.ws?.readyState !== 1) return; const m = this.mine(), w = kindOf(m.w) + 10 * toneOf(m.w), now = performance.now(), s = this.sent, same = s && Math.abs(m.x - s.x) + Math.abs(m.z - s.z) < .05 && m.f === s.f && w === s.w && Math.abs(m.h - s.h) < .02; if (same && now - s.t < (s.rest ? 5000 : Math.abs(m.v) > .5 ? 450 : 0)) return; // no new picture since the last message is not a stop yet
    const r = (v, k) => Math.round(v * k) / k, a = [Math.round(now), r(m.x, 100), r(m.z, 100), r(m.y, 100), r(m.h, 1000), same ? 0 : r(m.v, 10), r(m.lean, 100), m.f]; if (w !== OWN && this.tells) a.push(w); this.ws.send(JSON.stringify(a)); this.sent = { ...m, w, t: now, rest: same };
  }
  // Naughty mode. A rider's state is 0 chill, 1 fallen, 2 not on the road, 3 naughty, 4 naughty but safe for the moment. Only two riders in state 3 can hit each other, and the server checks that too. In a car, tuk-tuk or songthaew nobody falls: it is only jolted.
  touch(x, z, y, r, vx, vz, dt) { // the friend a circle touches, or went through since the last picture (vx, vz: the circle's own speed)
    let best = null; if (this.sent?.f !== 3) return best; for (const f of this.all.values()) { if (!f.shown || f.S.at(-1).s !== 3 || Math.abs(f.y - y) > 2) continue; const hx = Math.sin(f.h), hz = Math.cos(f.h), rx = (vx - hx * f.v) * dt, rz = (vz - hz * f.v) * dt, n = Math.ceil(Math.hypot(rx, rz) / .5); let c = null; for (let k = n; k >= 0 && !c; k--) c = against(x - f.x - rx * k / (n || 1), z - f.z - rz * k / (n || 1), hx, hz, f.long, f.wide, r); if (c && !(best?.pen > c.pen)) best = { ...c, kind: 'friend', f, vx: hx * f.v, vz: hz * f.v }; } return best;
  }
  hit(f, how) { // this player ran into a friend. how: [push x, push z, how hard, own speed x, own speed z]
    const [nx, nz, hard, vx, vz] = how; f.how = { nx: -nx, nz: -nz, vn: hard, vx, vz }; this.jolt(f, hard); if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ hit: f.id, a: how.map(v => Math.round(v * 100) / 100) }));
  }
  jolt(f, hard) { if (!tips(f.what)) f.shake = Math.max(f.shake || 0, Math.min(1, .25 + hard / 12)); }
  hear(m) {
    if (Array.isArray(m)) { this.move(this.all.get(m[0]), m.slice(1)); return; }
    const led = this.lead; if (m.h) this.host = m.h;
    if (m.you) { this.you = m.you; this.tells = !!m.w; /* this server passes on what people are in */ clearTimeout(this.timer); const back = this.state === 'lost'; for (const id of [...this.all.keys()]) if (!m.all.some(q => q.id === id)) this.drop(id); for (const q of m.all) { this.meet(q); if (q.p) this.move(this.all.get(q.id), q.p); } this.state = 'on'; this.tries = 0; if (m.r) this.ruled(m.r, m.t); this.event(back ? 'back' : 'joined'); return; }
    if (m.r) { this.ruled(m.r, m.t, true); return; }
    if (m.hit) { const f = this.all.get(m.hit); if (f) { this.jolt(f, +m.a[2] || 0); this.hitBy(f, m.a); } }
    else if (m.in) { const f = this.meet(m.in); this.event(m.in.new ? 'in' : 'changed', f); }
    else if (m.out) { const f = this.all.get(m.out); this.drop(m.out); if (f) this.event('out', f); }
    if (this.lead && !led) this.event('lead');
  }
  meet(q) {
    let f = this.all.get(q.id); if (f && f.name === q.n && f.c === q.c && f.l === q.l) return f; const was = f; if (f) this.undress(f); f = { id: q.id, S: [], lag: Infinity, late: LATE, e: [0, 0, 0, 0], what: OWN, long: .95, wide: .3, high: 1.78, pace: 0, step: 0, climb: 0, pitch: 0, ...was, form: null, forms: {}, fell: false, toy: null, name: q.n, c: q.c, l: q.l, look: paints(decode(q.l, q.c)) }; f.color = f.look.scooter;
    f.mesh = new THREE.Group(); f.tilt = new THREE.Group(); f.mesh.add(f.tilt); f.mesh.rotation.order = 'YXZ'; f.mesh.visible = false; f.tag = this.sign(f); f.tag.visible = false; this.scene.add(f.mesh, f.tag); this.all.set(q.id, f); return f;
  }
  wear(f, k) { // shows the friend in what they are in now. Their own scooter and the walker are kept for later, anything else is freed when they change
    const old = f.form, tone = f.tone || 0; if (old?.kind === k && (old.tone === tone || k === OWN || k === FOOT)) return; if (old) { f.tilt.remove(old.group); if (old.kind !== OWN && old.kind !== FOOT) { this.free(old); delete f.forms[old.kind]; } } const R = sizeOf(k); f.what = k; f.long = R.len; f.wide = R.wide; f.high = R.tall; f.pitch = f.climb = 0; f.form = f.forms[k] ||= this.form(f, k); f.tilt.add(f.form.group);
  }
  form(f, k) { // {kind, group, levels: [{to: up to this far away, make, fig: the same for the nearest three, o: the shape once it was seen}]}, nearest first
    const group = new THREE.Group(), L = f.look, F = { kind: k, tone: f.tone || 0, group, levels: [] }, level = (to, make, fig) => F.levels.push({ to, make, fig, o: null }), mesh = (g, shade) => { const m = new THREE.Mesh(g, this.mat); m.castShadow = !!shade; return m; }, solid = (fine, make, shade = fine) => { const b = new Build(fine); make(b); return mesh(b.geo(), shade); };
    if (k === FOOT) {
      level(11, () => { F.fig = new Figure(this.mat).dress(L); for (const m of [...F.fig.arm, ...F.fig.fore]) m.castShadow = false; /* thin shadows that cost as much as the big ones */ return F.fig.root; }, 26); /* a figure takes nine draw calls, so only the nearest three are shown this way from afar */
      level(420, () => { F.walk = STEPS.map(w => { const b = new Build(); stroller(b, L, w); return b.geo(); }); return F.far = mesh(F.walk[2]); });
    } else if (RIDES[k].two) {
      const n = k === OWN ? L.bike : 0, col = k === OWN ? f.color : paintOf(k, f.tone) || f.color, all = b => { bikeStill(b, n, col); bikeRider(b, n, L, !b.fine); }; level(12, () => solid(true, all)); level(24, () => solid(false, all, true)); level(700, () => solid(false, b => distant(b, n, col, L)));
    } else {
      const S = this.shape(k, F.tone), seat = (m, fine) => { if (k !== TUK) return m; const o = new THREE.Group(); o.add(m, solid(fine, b => { if (fine) tuktuk(b, 'driver', L); else { b.at(0, 0, .28); sitter(b, L); } })); return o; }; /* in the open tuk-tuk one sees who drives */ level(28, () => seat(mesh(S.near ||= S.make(true), 1), true)); level(700, () => seat(mesh(S.far ||= S.make(false)), false)); if (S.under) { F.under = S.under.clone(); group.add(F.under); }
    } return F;
  }
  shape(k, tone) { // a vehicle as it looks in traffic, shared by all friends and made when the first one is seen in it
    const key = k + 10 * tone; let S = this.shapes.get(key); if (S) return S; S = { make: fine => { const b = new Build(fine); if (k === TUK) { tuktuk(b, 'body'); b.at(0, FORK.y, FORK.z); tuktuk(b, 'fork'); roadWheel(b, 2, FORK.y, .16); b.at(0, .28, -.95); axle(b, .62, .28, .22); } else build[k](b); const g = painted(b.geo(), k, tone); g.userData.shared = true; return g; } };
    if (this.under) { S.under = this.under(RIDES[k].wide * 2.4, RIDES[k].len * 2.3); S.under.geometry.userData.shared = true; } this.shapes.set(key, S); return S;
  }
  free(F) { F.fig?.strip(); for (const g of F.walk || []) g.dispose(); bin(F.group); }
  sign(f) { // the name above the bike, the same size near and far
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '500 34px Mitr, sans-serif'; g.font = font; const w = Math.ceil(g.measureText(f.name).width) + 62; c.width = w; c.height = 60; g.font = font; g.fillStyle = 'rgba(43,26,20,.82)'; g.beginPath(); g.roundRect(0, 0, w, 60, 18); g.fill(); g.fillStyle = f.color; g.beginPath(); g.arc(28, 30, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(f.name, 48, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.wide = w / 60; s.renderOrder = 50; return s;
  }
  undress(f) { this.scene.remove(f.mesh, f.tag); for (const k in f.forms) this.free(f.forms[k]); f.forms = {}; f.form = null; if (f.toy) { this.scene.remove(f.toy.root); bin(f.toy.root); f.toy.crash.gone(); f.toy = null; } f.tag.material.map.dispose(); f.tag.material.dispose(); }
  drop(id) { const f = this.all.get(id); if (!f) return; this.undress(f); this.all.delete(id); }
  move(f, [t, x, z, y, h, v, lean, s, w]) { if (!f) return; t /= 1000; const now = performance.now() / 1000, L = f.S.at(-1); if (L && t <= L.t) { if (L.t - t > 5) { f.S = []; f.lag = Infinity; } else return; } const old = f.shown && f.S.length && this.where(f, now - f.lag - f.late); f.lag = Math.min(f.lag + .0005, now - t); f.heard = now; f.S.push({ t, x, z, y, h, v, lean, s, w: kindOf(w) }); f.tone = toneOf(w); if (f.S.length > 12) f.S.shift(); if (s !== 1) f.wild = s > 2; if (L) { const d = Math.hypot(x - L.x, z - L.z); if (d > .4 && d < 40) f.climb = Math.max(-.3, Math.min(.3, (y - L.y) / d * ((x - L.x) * Math.sin(h) + (z - L.z) * Math.cos(h) < 0 ? -1 : 1))); if (L.v - v > 5 && s > 2) this.jolt(f, L.v - v); }
    if (old) { const n = this.where(f, now - f.lag - f.late); this.ease(f, old.x + f.e[0] - n.x, old.y + f.e[1] - n.y, old.z + f.e[2] - n.z, wrap(old.h + f.e[3] - n.h)); }
  }
  ease(f, x, y, z, h) { f.e = Math.hypot(x, z) > 12 ? [0, 0, 0, 0] : [x, y, z, h]; } // a correction is ridden out, not jumped
  where(f, t) { // where the friend is at a moment, between two known positions or a little beyond the last one
    const S = f.S; let i = S.length - 1; while (i > 0 && S[i].t > t) i--; const a = S[i], b = S[i + 1];
    if (b && Math.hypot(b.x - a.x, b.z - a.z) < 60) { const k = Math.min(1, Math.max(0, (t - a.t) / Math.min(b.t - a.t, .5))); return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), h: a.h + wrap(b.h - a.h) * k, lean: mix(a.lean, b.lean, k), w: k < 1 ? a.w : b.w }; }
    const k = Math.min(.8, Math.max(0, t - a.t)) * a.v; return { x: a.x + Math.sin(a.h) * k, z: a.z + Math.cos(a.h) * k, y: a.y, h: a.h, lean: a.lean, w: a.w };
  }
  topple(f, w) { // the friend's scooter in parts and a jointed rider, made the first time they fall close by. On foot they fall without the scooter
    const foot = f.what === FOOT, p = f.S.findLast(q => q.s !== 1) || f.S.at(-1), how = f.how || { nx: -Math.sin(w.h), nz: -Math.cos(w.h), vn: p.v * .7, vx: 0, vz: 0 }, told = !!f.how; let T = f.toy; f.how = null;
    if (T?.kind !== f.what) {
      if (T) { this.scene.remove(T.root); bin(T.root); } const part = make => { const b = new Build(true); make(b); const o = new THREE.Mesh(b.geo(), this.mat); o.castShadow = true; return o; }, root = new THREE.Group(), tilt = new THREE.Group(), n = f.what === OWN ? f.look.bike : 0, B = BIKES[n], col = f.what === OWN ? f.color : paintOf(f.what, f.tone) || f.color, w1 = foot ? new THREE.Group() : part(b => bikeWheel(b, n, 0)), w2 = foot ? new THREE.Group() : part(b => bikeWheel(b, n, 1)); w1.position.set(0, B.front.r, B.front.z); w2.position.set(0, B.back.r, B.back.z);
      if (!foot) tilt.add(part(b => bikeBody(b, n, col)), part(b => bikeFork(b, n, col)), w1, w2); root.add(tilt); root.rotation.order = 'YXZ'; this.scene.add(root); const crash = T?.crash || this.tumble(b => f.toy.kind === FOOT ? { x: crash.r.x, y: crash.r.y, z: crash.r.z, yaw: crash.r.yaw } : { x: b.x, y: b.y, z: b.z, yaw: f.h }, () => Math.max(0, 1 - f.far / 60)); if (!T) crash.dress(f.look); T = f.toy = { kind: f.what, root, tilt, w1, w2, rider: new THREE.Group(), crash };
    }
    const c = T.crash; T.tilt.rotation.z = w.lean; c.start({ bike: T, x: w.x, y: w.y, z: w.z, h: w.h, v: p.v, kind: foot ? 'bank' : 'friend', big: false, ...how });
    if (foot) { // knocked along the way the other one was going, or on the way they were running themselves
      const r = c.r, ax = told ? how.vx * .75 + how.nx * 1.5 : Math.sin(w.h) * 4, az = told ? how.vz * .75 + how.nz * 1.5 : Math.cos(w.h) * 4, s = Math.hypot(ax, az) || 1, m = Math.min(s, 8.5) / s; Object.assign(c.b, { vx: 0, vy: 0, vz: 0 }); r.vx = ax * m; r.vz = az * m; r.vy = c.calm ? 1.6 : 2.4 + Math.min(2.4, how.vn * .15); r.turn = (c.calm ? 1.3 : 2.6 + Math.min(4, how.vn * .2)) * (ax * Math.sin(w.h) + az * Math.cos(w.h) < 0 ? -1 : 1);
    }
    if (!told) foot ? c.sound.thud(.8) : c.sound.crash(Math.min(1, .35 + p.v / 28), 'friend');
  }
  step(cam, high = 800) { // every picture: each friend a third of a second late, so that there is always a next position to ride towards
    const now = performance.now() / 1000, gap = now - (this.was || now), dt = Math.min(.1, gap); this.was = now; for (const f of this.all.values()) {
      const S = f.S, L = S.at(-1); f.shown = !!L && L.s !== 2 && now - f.heard < 20; if (!f.shown) { f.mesh.visible = f.tag.visible = false; if (f.toy) { f.toy.crash.stop(); f.toy.root.visible = false; f.toy.crash.bits.step(dt, high); } f.fell = false; continue; }
      const close = f.wild && this.sent?.f > 2 && f.far < 60; f.late += Math.max(-.25 * dt, Math.min(.25 * dt, (close ? SOON : LATE) - f.late)); // riders who can hit each other are shown as close to the truth as can be
      const w = f.put || this.where(f, now - f.lag - f.late), /* put: set from outside, for the riders in a race */ k0 = Math.exp(-6 * dt); f.e = f.e.map(v => v * k0); let x = w.x + f.e[0], y = w.y + f.e[1], z = w.z + f.e[2], h = w.h + f.e[3], lean = w.lean, falls = false; f.down = L.s === 1 && tips(L.w); this.wear(f, f.down ? L.w : f.fell ? f.what : w.w); const foot = f.what === FOOT;
      if (f.down && !f.fell) { f.fell = true; f.held = null; if (f.far < 60) this.topple(f, { x, y, z, h, lean }); } if (f.how) { f.how.left = (f.how.left ?? 2) - dt; if (f.how.left < 0) f.how = null; } const c = f.toy?.crash;
      if (f.fell && c?.on) { const over = c.step(dt, high) || !f.down, b = foot ? { x: c.r.x, y: c.r.y - HIP, z: c.r.z, yaw: c.r.yaw } : c.b; if (over) { f.held = { x: b.x, y: foot ? w.y : b.y, z: b.z, h: b.yaw }; c.stop(); } else falls = true; x = b.x; y = b.y; z = b.z; h = b.yaw; } else c?.bits.step(dt, high);
      if (f.held) { ({ x, y, z, h } = f.held); lean = 0; if (!f.down) this.ease(f, x - w.x, y - w.y, z - w.z, wrap(h - w.h)); } const flat = f.down && !falls && !f.held; if (!f.down) { f.fell = false; f.held = null; } if (f.toy) f.toy.root.visible = falls;
      const went = gap > .001 && f.x !== undefined ? ((x - f.x) * Math.sin(h) + (z - f.z) * Math.cos(h)) / gap : f.pace; f.x = x; f.z = z; f.y = y; f.h = h; f.v = L.v; const d = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z), F = f.form; f.far = d; f.mesh.visible = d < F.levels.at(-1).to && !falls; let seen = false, ahead = 0; if (foot) for (const q of this.all.values()) if (q !== f && q.what === FOOT && q.far < d) ahead++; const D = f.quiet ? d * 1.4 : d; /* the riders in a race are always close by, so the finest model waits until they are really near */ for (const l of F.levels) { const on = !seen && D < (l.fig && ahead < 3 ? l.fig : l.to); seen ||= on; if (on && !l.o && !falls) F.group.add(l.o = l.make()); if (l.o) l.o.visible = on; } if (F.under) F.under.visible = d < 90; f.tag.visible = d > 3.6 && d < 1500;
      f.mesh.position.set(x, y + (flat ? .22 : 0), z); f.mesh.rotation.y = h; f.tilt.rotation.z = flat ? 1.4 : lean;
      if (foot) { // walking, from how fast they really move here
        f.pace += (Math.max(-3, Math.min(7, flat || falls ? 0 : went)) - f.pace) * Math.min(1, 8 * dt); const v = Math.abs(f.pace) < .12 ? 0 : f.pace; if (F.fig?.root.visible) F.fig.root.position.y = HIP + F.fig.gait(dt, v); else if (F.far?.visible) { f.step += dt * (v ? 5 + Math.abs(v) * 1.7 : 0); const a = Math.sin(f.step) * Math.min(.62, Math.abs(v) * .22); F.far.geometry = F.walk[Math.round(a / .31) + 2]; }
      } else if (!RIDES[f.what].two) { // a long vehicle follows the slope of the road, and rocks after a hit
        f.pitch += (f.climb - f.pitch) * Math.min(1, 4 * dt); f.shake = Math.max(0, (f.shake || 0) - dt * 1.7); const r = Math.max(-.4, Math.min(.4, lean)) + Math.sin(now * 34) * .05 * f.shake * (this.calm ? .3 : 1); f.mesh.rotation.x = -Math.atan(f.pitch); f.tilt.rotation.z = r; f.tilt.position.y = Math.abs(Math.sin(r)) * f.wide; /* on the wheels of one side, never in the road */
      } if (foot || RIDES[f.what].two) { f.mesh.rotation.x = 0; f.tilt.position.y = 0; }
      const k = d * .034 * Math.min(1.4, Math.max(1, 10 / d)) * Math.min(1.5, Math.tan(cam.fov * Math.PI / 360) / .5); f.tag.scale.set(k * f.tag.wide, k, 1); f.tag.position.set(x, y + f.high + .37 + k * .5, z); f.k = k;
    }
    const T = this.list.filter(f => f.tag.visible).sort((a, b) => a.far - b.far), put = []; for (const f of T) { // names of riders close together are stacked, the nearest one lowest
      at.copy(f.tag.position).project(cam); if (at.z > 1) continue; const h = 1 / (Math.tan(cam.fov * Math.PI / 360) * f.far) * f.k, w = h * f.tag.wide / cam.aspect; let y = at.y; for (let again = 1; again;) { again = 0; for (const q of put) if (Math.abs(at.x - q.x) < (w + q.w) / 2 && Math.abs(y - q.y) < (h + q.h) / 2 * .98) { y = q.y + (h + q.h) / 2; again = 1; } } f.tag.position.y += (y - at.y) / h * f.k; put.push({ x: at.x, y, w, h });
    }
  }
}
