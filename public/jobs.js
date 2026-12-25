// Delivery jobs. Orders come from the real restaurants, cafes and shops on the map: take one, ride there, somebody hands it over at the kerb, then bring it to whoever waits for it.
// The better it still is when it arrives, the bigger the tip. Nothing can fail: the worst that happens is no tip.
import * as THREE from 'three';
import { F, HILL, Path, key } from './city.js';
import { Build } from './models.js';
import { t as say, nm, teach } from './lang.js';
import { itemAt, customer, giver, SPECIAL, line, OOPS } from './orders.js';
teach({
  'Trip Coins': 'ทริปคอยน์', '{0} Trip Coins': '{0} ทริปคอยน์',
  'Delivery jobs': 'งานส่งของ', 'Jobs': 'งาน', 'New order': 'ออเดอร์ใหม่', 'Special order': 'ออเดอร์พิเศษ', '{0} for {1}': '{0} ให้ {1}', 'From {0}': 'รับที่ {0}', 'To {0}': 'ส่งที่ {0}', 'Accept': 'รับงาน', 'Not now': 'ไว้ก่อน', 'Pick up': 'รับของ', 'Hand over': 'ส่งของ', 'Pick up {0}': 'ไปรับ{0}', 'It’s right here': 'อยู่ตรงนี้เลย', 'Drop it?': 'ทิ้งงาน?', 'Drop this job': 'ยกเลิกงานนี้', 'You dropped the job. No problem.': 'ยกเลิกงานแล้ว ไม่เป็นไร', 'No road goes there today. Take another order.': 'วันนี้ไปไม่ได้ ลองรับงานอื่นนะ',
  'Delivered!': 'ส่งแล้ว!', '{0} and {1} tip': '{0} กับทิป {1}', 'no tip this time': 'รอบนี้ไม่มีทิป', '{0} and no tip this time': '{0} รอบนี้ไม่มีทิป', '{0} extra for {1} perfect ones in a row': 'แถม {0} ส่งดีเยี่ยม {1} งานติดกัน', 'You are now: {0}. {1} extra!': 'เลื่อนขั้นเป็น{0} แถม {1}!', '{0}. {1} more to {2}.': '{0} อีก {1} งานจะเป็น{2}', '{0}. The highest there is.': '{0} ขั้นสูงสุดแล้ว',
  'New rider': 'ไรเดอร์มือใหม่', 'Soi explorer': 'นักสำรวจซอย', 'Noodle express': 'ก๋วยเตี๋ยวด่วน', 'Moat master': 'เจ้าถิ่นคูเมือง', 'Legend of the north': 'ตำนานเมืองเหนือ',
  'Choose an order': 'เลือกออเดอร์', 'Other orders': 'ออเดอร์อื่น', 'Your order now': 'ออเดอร์ตอนนี้', 'Keep going': 'ไปต่อ', 'Deliveries': 'ส่งไปแล้ว', 'Stars': 'ดาว', '{0} away': 'ห่าง {0}', '{0} to ride': 'ระยะส่ง {0}', 'Nobody has ordered anything here yet. Ride on a bit and look again.': 'แถวนี้ยังไม่มีออเดอร์ ขี่ไปอีกหน่อยแล้วลองดูใหม่',
  'Pick it up, follow the directions and hand it over. The fresher it arrives, the bigger the tip.': 'ไปรับของ ขี่ตามเส้นทาง แล้วส่งให้ลูกค้า ยิ่งมาถึงสดใหม่ ยิ่งได้ทิปเยอะ', 'Crashes shake it up.': 'ถ้าชน ของจะเละ', 'Bring it to {0}.': 'เอาไปส่งให้ {0} นะ', 'How good it still is': 'ของยังดีแค่ไหน', 'New orders have to wait until this one is delivered.': 'ส่งงานนี้ให้เสร็จก่อน แล้วค่อยรับงานใหม่',
});
const RANKS = [[0, 'New rider', 0], [3, 'Soi explorer', 50], [10, 'Noodle express', 100], [25, 'Moat master', 200], [50, 'Legend of the north', 500]], rank = n => RANKS.findLastIndex(r => n >= r[0]);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, five = v => Math.round(v / 5) * 5, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), R = Math.random;
const count = n => Math.round(n).toLocaleString('en-US');
export const coins = n => 'Ⓣ' + count(n), aloud = n => say('{0} Trip Coins', count(n)); // the game's money. On the screen the first letter is drawn as a gold coin (the font Coin in index.html); a screen reader gets the words
const PICK = '#f2a516', DROP = '#12875c', FADE = { hot: '#e4572e', cold: '#2f8fd0', fresh: '#3f9b46', thing: '#e0a020' }; // the colours of the two stops, and of the bar that shows how good the order still is
const SELLS = new Set(['food', 'cafe', 'shop']), WAITS = new Set(['hotel', 'school', 'health', 'gov', 'temple', 'shop', 'mall', 'sight']), REACH = { quick: [380, 950], town: [1300, 3000], long: [4000, 8000] };
const open = C => e => C.c[e] < 7 && !(C.f[e] & (F.SHUT | F.RAISED | F.BRIDGE | F.LINK | F.SUNK)) && C.len[e] > 14;
const SKIP = /massage|\bspa\b|นวด|สปา|tattoo|รอยสัก|clinic|คลินิก|dent|ทันต|cannabis|กัญชา|weed|\bbars?\b|\bpub\b|\bclub\b|karaoke|คาราโอเกะ|beer|wine|เหล้า|สุรา|เบียร์|\batm\b|\bbank\b|ธนาคาร|เรือนจำ|prison|นิติเวช|ฌาปน|สุสาน|cemetery|funeral|พวงหรีด|บำบัด|adult/i; // places that nobody orders from here

export class Jobs {
  constructor(o) { // o: {city, scene, mat, locals, store, sound, world, calm, $, el, sights, st, opt, places: the map's list by squares, at(), way(stop) metres of road to there, go(stop, place) sets the directions, end() ends them, hold(s) stops the ride there, release(), path(), own(), bike(), walker(), toast, far, key(), open(), close(), touch, naughty(), racing(), shop, shopping() opens it}
    const { baht = 0, ...had } = o.store.get('purse', {}); Object.assign(this, o); this.purse = { jobs: 0, stars: 0, run: 0, best: 0, ...had, coins: (had.coins || 0) + baht }; /* until 25 December 2026 the money was called baht */ this.job = this.offer = this.paid = this.who = this.busy = null; this.offers = []; this.last = []; this.wait = 18; this.ignored = 0; this.time = 0; this.goods = new Map(); this.sure = 0; this.tag = '';
  }
  // ---- orders
  stop(x, z, most = 45) { const C = this.city, n = C.nearRoad(x, z, most, open(C)); return n && this.on(n.e, clamp(n.along, Math.min(7, C.len[n.e] / 2), Math.max(C.len[n.e] - 7, C.len[n.e] / 2))); }
  on(e, along) { const { X, Z, at } = this.city; let left = along; for (let i = at[e]; i < at[e + 1] - 1; i++) { const l = Math.hypot(X[i + 1] - X[i], Z[i + 1] - Z[i]); if (left <= l || i === at[e + 1] - 2) { const k = l ? clamp(left / l, 0, 1) : 0; return { e, along, x: X[i] + (X[i + 1] - X[i]) * k, z: Z[i] + (Z[i + 1] - Z[i]) * k }; } left -= l; } }
  near(x, z, most, kinds) { const p = this.city.P, L = []; for (let i = Math.floor((x - most) / 400); i <= (x + most) / 400; i++) for (let j = Math.floor((z - most) / 400); j <= (z + most) / 400; j++) for (const q of this.places.get(key(i, j)) || []) if (kinds.has(p.kinds[p.k[q]]) && Math.hypot(p.x[q] - x, p.z[q] - z) < most) L.push(q); return L.sort((a, b) => a - b); }
  seller(at, most) { // somewhere close by that makes or sells something. The better known places come up more often
    const p = this.city.P, L = this.near(at.x, at.z, most, SELLS); if (!L.length) return null;
    for (let i = 0; i < 12; i++) { const q = L[R() ** 1.7 * L.length | 0], name = p.n[q], kind = p.kinds[p.k[q]]; if (this.last.includes(q) || SKIP.test(name) || Math.hypot(p.x[q] - at.x, p.z[q] - at.z) < 60) continue; const item = itemAt(name, kind, R, this.offers.at(-1)?.item.name); if (!item) continue; const s = this.stop(p.x[q], p.z[q]); if (s) return { ...s, id: q, place: { name }, item, by: giver(kind, R) }; } return null;
  }
  door(from, a, b) { // where it goes to: a real address, or somebody's home in a street that has a name
    const C = this.city, p = C.P; for (let i = 0; i < 9; i++) {
      const w = R() * 6.283, d = a + R() * (b - a), x = from.x + Math.cos(w) * d, z = from.z + Math.sin(w) * d, wide = 220 + i * 60; if (x < C.x0 || x > C.x1 || z < C.z0 || z > C.z1) continue;
      if (R() < .55) { const L = this.near(x, z, wide, WAITS); for (let k = 0; k < 5 && L.length; k++) { const q = L[R() ** 1.4 * L.length | 0]; if (this.last.includes(q) || SKIP.test(p.n[q])) continue; const s = this.stop(p.x[q], p.z[q]); if (s && far(s, from) > a * .75) return { ...s, id: q, place: { name: p.n[q] }, who: customer(p.kinds[p.k[q]], R) }; } }
      const n = C.nearRoad(x, z, wide, e => C.n[e] >= 0 && C.c[e] > 2 && C.c[e] < 7 && C.len[e] > 40 && open(C)(e)); if (n && far(n, from) > a * .75) return { ...this.on(n.e, clamp(n.along, 9, C.len[n.e] - 9)), place: C.both(n.e), who: customer('', R) };
    } return null;
  }
  trip(a, b) { const C = this.city, L = [C.route({ e: a.e, way: 1, along: a.along }, b)]; if (!(C.f[a.e] & F.ONE)) L.push(C.route({ e: a.e, way: -1, along: a.along }, b)); return Math.min(...L.filter(Boolean).map(r => r.length)); }
  make(kind) { // one order. It takes a few thousandths of a second
    const me = this.at(); if (kind === 'special') return this.special(me); const [a, b] = REACH[kind];
    for (let i = 0; i < 7; i++) {
      const from = this.seller(me, [650, 900, 1400, 2400, 4000, 7000, 12000][i]); if (!from) continue; const to = this.door(from, a, b); if (!to) continue; const km = this.trip(from, to) / 1000; if (!(km < b / 1000 * 2.2) || km < a / 1500) continue;
      const hill = Math.max(this.city.dem(from.x, from.z), this.city.dem(to.x, to.z)) > HILL ? 1.3 : 1; for (const s of [from, to]) if (s.id !== undefined) { this.last.push(s.id); if (this.last.length > 40) this.last.shift(); } return { kind, item: from.item, from, to, by: from.by, who: to.who, km, pay: five((30 + 10 * km) * hill) };
    } return null;
  }
  special(me) { // between two places that everybody knows
    const by = id => this.sights.find(s => s.id === id), L = SPECIAL.filter(s => !this.last.includes(s.name)).map(s => [far(by(s.from), me), s]).sort((a, b) => a[0] - b[0]), close = L.filter(q => q[0] < 6000).sort(() => R() - .5); for (const [, s] of (close.length ? close : L).slice(0, 3)) {
      const [a, b] = [s.from, s.to].map(id => { const m = by(id), C = this.city, n = C.nearRoad(m.x, m.z, 170 + (m.pad || 0), e => C.c[e] < 5 && !(C.f[e] & (F.SHUT | F.RAISED | F.BRIDGE | F.LINK | F.SUNK)) && C.len[e] > 40) || C.nearRoad(m.x, m.z, 900, open(C)); return n && { ...this.on(n.e, clamp(n.along, 9, Math.max(9, C.len[n.e] - 9))), place: { name: m.name, th: m.th } }; }); if (!a || !b) continue; const km = this.trip(a, b) / 1000; if (!(km < 60)) continue; const hill = Math.max(this.city.dem(a.x, a.z), this.city.dem(b.x, b.z)) > HILL ? 1.3 : 1, [name, ...look] = s.who;
      return { kind: 'special', id: s.name, item: s, from: a, to: b, by: s.by, who: { name, th: name, look }, km, note: s.note, pay: five((30 + 10 * km) * hill * 1.25) };
    } return null;
  }
  fill() { this.offers = []; for (const k of ['quick', 'town', 'long', 'special']) { const o = this.make(k); if (o) this.offers.push(o); } }
  // ---- one job, from taking it to the money
  take(o) {
    this.job = { ...o, leg: 'pick', heat: 1, care: 1, full: o.km * 1000 / 9 * 2.2 + 70, look: o.who.look[R() * o.who.look.length | 0] }; if (o.id) { this.last.push(o.id); } this.offers = this.offers.filter(q => q !== o); this.offer = this.paid = null; this.ignored = 0; this.sure = 0; this.show(); this.locals.ready?.([o.by, this.job.look]); this.goal(); this.sound.pack(); return !!this.job;
  }
  goal() { const j = this.job, s = j.leg === 'pick' ? j.from : j.to; if (!this.go(s, { ...s.place, pin: j.leg === 'pick' ? PICK : DROP })) { this.drop(true); this.toast(say('No road goes there today. Take another order.')); } }
  drop(quiet) { // the player gives up the job, or starts somewhere else
    if (!this.job) return; this.job = null; this.busy = null; this.away(); this.pack(); this.end(); this.release(); this.wait = 25; this.sure = 0; this.show(); if (!quiet) this.toast(say('You dropped the job. No problem.'));
  }
  quit() { this.drop(true); this.offer = this.paid = null; this.offers = []; this.wait = 18; this.show(); } // the ride starts somewhere else, or ends
  away() { if (this.who) { if (this.who.keep) { this.who.keep = false; this.locals.drop(this.who); } this.who = null; } if (this.bag) { this.bag.parent?.remove(this.bag); this.bag = null; } }
  shake(km) { // a crash with the order on board
    const j = this.job; if (!j || j.leg !== 'drop' || this.time < (this.hurt || 0)) return; this.hurt = this.time + 2.5; j.care = Math.max(0, j.care - (km > 60 ? .34 : km > 30 ? .25 : .17)); j.oops = this.time + 4; setTimeout(() => { if (this.job === j) this.toast(say(OOPS[R() * OOPS.length | 0]), 3200); }, 3500);
  }
  get good() { return this.job ? this.job.heat * this.job.care : 0; } // from 1, as it left the kitchen, down to 0
  finish() { // delivered: the money, the stars and what comes with them
    const j = this.job, q = clamp(j.heat / .5, 0, 1) * j.care, stars = q > .84 ? 5 : q > .62 ? 4 : q > .4 ? 3 : q > .18 ? 2 : 1, tip = five(j.pay * .5 * q), p = this.purse, was = rank(p.jobs), notes = []; p.coins += j.pay + tip; p.jobs++; p.stars += stars; p.run = stars > 4 ? p.run + 1 : 0; p.best = Math.max(p.best, p.run);
    if (p.run && p.run % 3 === 0) { const more = 20 + Math.min(p.run, 15) * 2; p.coins += more; notes.push(say('{0} extra for {1} perfect ones in a row', coins(more), p.run)); } const now = rank(p.jobs); if (now > was) { p.coins += RANKS[now][2]; notes.unshift(say('You are now: {0}. {1} extra!', say(RANKS[now][1]), coins(RANKS[now][2]))); } this.store.set('purse', p);
    this.paid = { stars, pay: j.pay, tip, notes, up: now > was, t: now > was ? 9 : 6.5 }; this.job = null; this.end(); this.wait = 1.5; this.sound.cash(); this.show(); return stars;
  }
  next() { const n = rank(this.purse.jobs), r = RANKS[n + 1]; return r ? say('{0}. {1} more to {2}.', say(RANKS[n][1]), r[0] - this.purse.jobs, say(r[1])) : say('{0}. The highest there is.', say(RANKS[n][1])); }
  // ---- every picture while the player is on the road
  step(dt) {
    this.time += dt; const j = this.job; if (this.sure) { this.sure -= dt; if (this.sure <= 0) { this.sure = 0; this.tag = ''; } } this.locals.wild = this.naughty(); if (!j) { this.idle(dt); this.pack(); if (this.ring) this.ring.visible = this.pin.visible = false; return; }
    const m = this.st.mode; if (!this.st.route && (m === 'ride' || m === 'foot') && !this.busy) { this.goal(); if (!this.job) return; } if (j.leg === 'drop' && !this.busy) j.heat = Math.max(0, j.heat - dt / j.full); this.people(dt); if (this.busy) this.pass(dt); this.mark(dt); this.pack();
  }
  idle(dt) { // nothing on board. Now and then the phone rings
    const s = this.st, on = s.mode === 'ride' || s.mode === 'foot'; if (this.paid) { if ((this.paid.t -= dt) < 0) { this.paid = null; this.show(); } return; } if (this.offer) { if (s.route || (this.offer.t -= dt) < 0) this.no(); return; }
    if (!this.opt.orders || s.route || this.racing() || this.ignored > 1 || !on) return; this.wait -= dt; if (this.wait > 0) return; this.wait = 80 + R() * 40; const o = this.make(R() < .6 ? 'quick' : 'town'); if (!o || (o.gap = this.way(o.from)) > 2600) return; o.t = 15; this.offer = o; this.sound.order(); this.show();
  }
  no() { if (this.offer) this.ignored++; this.offer = this.paid = null; this.show(); }
  people(dt) { // whoever waits at the kerb is there from about a hundred metres away
    const s = this.job.leg === 'pick' ? this.job.from : this.job.to, me = this.at(), d = far(s, me); if (this.who && !this.busy && d > 170) this.away(); if (!this.who && d < 115) this.meet(s); const w = this.who; if (w && !this.busy) { const v = this.st.afoot ? 0 : this.st.v, D = far(w, me), high = Math.abs(w.y - me.y) < 3; if (high && (this.st.afoot ? this.st.mode === 'foot' && D < 2.6 : this.st.mode === 'ride' && v < 1.2 && !this.st.gas && D < 9)) this.hand(); }
  }
  meet(s) { // the person, on the pavement at the left of whoever comes along the planned way
    const C = this.city, S = this.st.route?.job && this.st.route.steps, way = S?.length && S.at(-1).e === s.e ? S.at(-1).way : 1, p = new Path(C, s.e, way, s.along), Q = {}; p.extend(p.s0 + 24, X => X[0] || null); let best = null; for (const d of [0, 1.8, -1.8, 3.6, -3.6, 5.5, -5.5, 8, -8]) { const at = p.s0 + d; if (best || at < 1 || at > p.L - 1) continue; for (const o of [1, .7, 1.5, .4]) { const h = p.half(at); p.pos(at, -h - o, Q); const g = this.world.floor(Q.x, Q.z, Q.y); if (!g.wet && Math.abs(g.y - Q.y) < .6 && !this.world.touch(Q.x, Q.z, g.y, .36)) { best = { x: Q.x, y: g.y, z: Q.z, h: Q.head - Math.PI / 2, s: at }; break; } } }
    if (!best) { p.pos(p.s0, -p.half(p.s0) - .5, Q); best = { x: Q.x, y: Q.y, z: Q.z, h: Q.head - Math.PI / 2, s: p.s0 }; } const j = this.job; this.who = this.locals.guest(j.leg === 'pick' ? j.by : j.look, best); if (j.leg === 'pick') { this.bag = this.thing(); this.held(this.who); } p.pos(best.s, -Math.max(0, p.half(best.s) - .95), Q); this.spot = { x: Q.x, y: Q.y, z: Q.z };
  }
  reach() { // can the player stop for it now? Says how far along the way the person stands
    const w = this.who, j = this.job; if (!j || !w || this.busy) return null; const me = this.at(); if (Math.abs(w.y - me.y) > 4) return null; const D = far(w, me); if (this.st.afoot) return D < 7 ? { s: 0, D } : null; if (D > 46) return null; const p = this.path(), q = p.project(w.x, w.z, this.st.s, 50), ahead = q.s - this.st.s; return Math.abs(q.off) < p.half(q.s) + 3.2 && ahead > -9 ? { s: q.s, D } : null;
  }
  pull() { const r = this.reach(); if (!r) return false; if (this.st.afoot) this.hand(); else this.hold(r.s - .15); return true; } // to the kerb
  // ---- from hand to hand
  thing() { const s = this.job.item.sort, k = s === 'thing' ? 'box' : s === 'cold' ? 'cups' : 'bag'; if (!this.goods.has(k)) { const b = new Build(true); GOODS[k](b); this.goods.set(k, b.geo()); } const m = new THREE.Mesh(this.goods.get(k), this.mat); m.castShadow = true; return m; }
  held(p) { const b = this.bag; p.fig.body.add(b); b.position.set(0, .2, .37); b.rotation.set(0, 0, 0); b.scale.setScalar(1); p.bag = b; }
  hand() { // the ride stands still for a moment while the person comes over
    if (this.busy || !this.who) return; const w = this.who; this.busy = { t: 0, on: 'come' }; if (!this.st.afoot && this.st.mode === 'ride') this.hold(this.st.s); w.goal = () => { const b = this.bike(), k = this.walker(), me = this.at(); if (!b || this.st.afoot) return { x: k.x + Math.sin(k.h) * .85, z: k.z + Math.cos(k.h) * .85 }; const c = Math.cos(b.h), s = Math.sin(b.h), side = (w.x - b.x) * c - (w.z - b.z) * s >= 0 ? 1 : -1, l = side * (b.wide + (b.two ? .52 : .6)), f = b.two ? -.35 : .3; return { x: b.x + c * l + s * f, z: b.z - s * l + c * f, me }; }; w.there = false; this.locals.go(w, 'come');
  }
  end3(v) { // where the order is on the player's side: in the box on the scooter, through the window, or in the hand
    const b = this.bike(), k = this.walker(); if (!b || this.st.afoot) return v.set(k.x + Math.sin(k.h) * .3, k.y + 1.0, k.z + Math.cos(k.h) * .3); const f = b.two ? -.86 : .1, u = b.two ? 1.2 : 1.05; return v.set(b.x + Math.sin(b.h) * f, b.y + u, b.z + Math.cos(b.h) * f);
  }
  pass(dt) {
    const B = this.busy, w = this.who, j = this.job, pick = j.leg === 'pick'; B.t += dt; if (B.on === 'come') { if (!w.there && B.t < 3.4 && w.act === 'come') return; B.on = 'pass'; B.t = 0; w.todo = pick ? ['wai', 'bye'] : ['glad', 'wai', 'bye']; this.locals.go(w, 'give'); const odd = this.bike() && !this.st.afoot && this.bike() !== this.own(), q = clamp(j.heat / .5, 0, 1) * j.care, when = pick ? 'give' : q > .6 ? 'good' : j.care < .8 ? 'flat' : 'late'; this.locals.talk(w, line(when, odd && R() < .45 && when !== 'late' && when !== 'flat' ? 'raid' : j.item.sort, R), 3.4, 'soft'); if (!pick) { this.bag = this.thing(); this.scene.add(this.bag); this.bag.visible = false; if (q <= .6) w.todo = ['wai', 'bye']; } return; }
    const g = this.bag, k = ease((B.t - .28) / .42); if (B.t > .28 && !B.up) { B.up = true; w.fig.body.updateWorldMatrix(true, false); if (pick) { w.bag = null; g.getWorldPosition(A); this.scene.add(g); g.rotation.set(0, w.h, 0); } else { this.end3(A); g.visible = true; g.rotation.set(0, w.h, 0); } B.from = A.clone(); this.sound.pack(); }
    if (B.up) { if (pick) this.end3(D); else w.fig.body.localToWorld(D.set(0, .2, .37)); g.position.lerpVectors(B.from, D, k); g.position.y += Math.sin(Math.PI * k) * .28; g.scale.setScalar(pick ? 1 - .35 * ease((k - .6) / .4) : 1); } if (k < 1) return;
    this.busy = null; w.keep = false; this.who = null; this.release(); if (pick) { this.scene.remove(g); this.bag = null; j.leg = 'drop'; this.goal(); if (this.job) this.toast(say('Bring it to {0}.', nm(j.who)) + (j.note ? ' ' + say(j.note) : '')); } else { this.held(w); this.bag = null; this.finish(); }
  }
  // ---- what shows in the street: a ring at the kerb and a pin over the person
  mark(dt) {
    if (!this.ring) {
      this.ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.ring.renderOrder = 3; const draw = col => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 124; g.translate(48, 118); g.scale(3.9, 3.9); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-3, -9, -10.5, -12, -10.5, -19); g.arc(0, -19, 10.5, Math.PI, 0); g.bezierCurveTo(10.5, -12, 3, -9, 0, 0); g.fillStyle = col; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.lineCap = g.lineJoin = 'round'; if (col === PICK) { g.beginPath(); g.arc(0, -19, 6, 0, Math.PI); g.closePath(); g.fill(); for (const x of [-2.6, 0, 2.6]) { g.beginPath(); g.moveTo(x, -21); g.quadraticCurveTo(x + 1.4, -22.5, x, -24.2); g.stroke(); } } else { g.beginPath(); g.arc(0, -22, 2.9, 0, 7); g.fill(); g.beginPath(); g.arc(0, -13.4, 5.4, Math.PI, 0); g.closePath(); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
      this.look = { pick: draw(PICK), drop: draw(DROP) }; this.pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.look.pick, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.pin.center.set(.5, 0); this.pin.renderOrder = 55; this.scene.add(this.ring, this.pin);
    }
    const w = this.who, on = !!w && !this.busy, j = this.job; this.ring.visible = this.pin.visible = on; if (!on) return; const pick = j.leg === 'pick', c = this.cam, s = this.spot; this.ring.material.color.set(pick ? PICK : DROP); if (this.pin.material.map !== this.look[j.leg]) { this.pin.material.map = this.look[j.leg]; this.pin.material.needsUpdate = true; }
    const beat = this.calm ? 0 : Math.sin(this.time * 3.2); this.ring.position.set(s.x, s.y + .04, s.z); this.ring.scale.setScalar(1 + beat * .06); const y = w.y + (w.say ? 2.9 : 2.15) + (this.calm ? 0 : Math.abs(Math.sin(this.time * 2.2)) * .16), d = Math.hypot(w.x - c.position.x, y - c.position.y, w.z - c.position.z), k = Math.max(.5, d * .052) * Math.tan(c.fov * Math.PI / 360) / .53 * clamp(740 / innerHeight, 1, 1.5); this.pin.position.set(w.x, y, w.z); this.pin.scale.set(k * .774, k, 1);
  }
  pack() { // the box on the back of the player's scooter, and the bag in the hand when they walk
    const j = this.job, own = this.own(), w = this.walker(), on = !!j && own; if (on && !this.crate) { const b = new Build(true); CRATE(b); this.crate = new THREE.Mesh(b.geo(), this.mat); this.crate.castShadow = true; }
    if (this.crate && (on ? this.crate.parent !== own.tilt : this.crate.parent)) { const still = own?.still; if (still) own.wake(); this.crate.parent?.remove(this.crate); if (on) { this.crate.position.set(0, ...own.make.crate); own.tilt.add(this.crate); } if (still) own.melt(); }
    const carry = j?.leg === 'drop' && w.on && !this.busy; if (carry && !this.hung) { this.hung = this.thing(); this.hung.scale.setScalar(.82); this.hung.position.set(-.01, -.47, .03); this.hung.rotation.y = Math.PI / 2; w.fig.fore[0].add(this.hung); } else if (this.hung && (!carry || !this.hung.parent || this.hung.parent !== w.fig.fore[0])) { this.hung.parent?.remove(this.hung); this.hung = null; }
  }
  // ---- on the screen
  hud() { // the line about the job under the directions
    const j = this.job, $ = this.$, n = $('navJob'); n.hidden = !j || !this.st.route?.job; if (n.hidden) return; const pick = j.leg === 'pick', oops = j.oops > this.time; const text = `${pick ? say('Pick up {0}', say(j.item.name)) : say('{0} for {1}', say(j.item.name), nm(j.who))}, ${coins(j.pay)}`; if (n.firstChild.textContent !== text) n.firstChild.textContent = text; const bar = $('navGood'); bar.hidden = pick; bar.firstChild.style.width = Math.round(this.good * 100) + '%'; bar.firstChild.style.background = FADE[j.item.sort]; n.classList.toggle('oops', !!oops);
  }
  show() { // the card with a new order, or with what the last one brought
    const $ = this.$, c = $('offer'), o = this.offer, p = this.paid; c.hidden = !o && !p; c.classList.toggle('paid', !!p); $('offerBtns').hidden = !!p; if (o) { const put = (id, t) => { $(id).textContent = t; }; put('offerTag', say(o.kind === 'special' ? 'Special order' : 'New order')); put('offerPay', coins(o.pay)); put('offerWhat', say('{0} for {1}', say(o.item.name), nm(o.who))); o.gap ??= this.way(o.from); put('offerFrom', say('From {0}', nm(o.from.place)) + ', ' + this.far(o.gap)); put('offerTo', say('To {0}', nm(o.to.place)) + ', ' + this.far(o.km * 1000)); const k = this.key(); $('offerKey').hidden = !k; $('offerKey').textContent = k; }
    else if (p) { $('offerTag').textContent = say('Delivered!'); $('offerPay').textContent = coins(p.pay + p.tip); const w = $('offerWhat'); w.textContent = ''; w.append(this.stars(p.stars)); $('offerFrom').textContent = p.tip ? say('{0} and {1} tip', coins(p.pay), coins(p.tip)) : say('{0} and no tip this time', coins(p.pay)); $('offerTo').textContent = p.notes[0] || this.shop.goal(p.pay + p.tip) || this.next(); } this.money();
  }
  stars(n) { const s = this.el('span', 'stars', '★★★★★'.slice(0, n)); if (n < 5) s.append(this.el('i', '', '★★★★★'.slice(n))); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} / 5`); return s; }
  money() { const m = this.$('purse'); m.hidden = !this.purse.jobs && !this.purse.coins && !this.job; m.textContent = coins(this.purse.coins); m.setAttribute('aria-label', aloud(this.purse.coins)); }
  panel() { // everything about the jobs
    const $ = this.$, b = $('jobsBody'), el = this.el, p = this.purse, j = this.job; b.textContent = ''; const nums = el('dl'); nums.id = 'jobNums'; for (const [k, v] of [['Trip Coins', coins(p.coins)], ['Deliveries', String(p.jobs)], ['Stars', p.jobs ? (p.stars / p.jobs).toFixed(1) : '–']]) { const d = el('div'); d.append(el('dt', '', say(k)), el('dd', '', v)); nums.append(d); } const n = rank(p.jobs), up = RANKS[n + 1], bar = el('div'), f = el('i'); bar.id = 'jobBar'; f.style.width = up ? (p.jobs - RANKS[n][0]) / (up[0] - RANKS[n][0]) * 100 + '%' : '100%'; bar.append(f); const spend = el('button', 'soft spend', say('Spend them on helmets and motorbikes')); spend.onclick = () => this.shopping(); const row = el('div', 'spendRow'), left = el('div'); left.append(el('p', 'rank', this.next()), bar); row.append(left, spend); b.append(nums, row);
    if (j) { const c = el('div', 'job now'), t = el('div'); t.append(el('b', '', say('{0} for {1}', say(j.item.name), nm(j.who))), el('span', '', say('From {0}', nm(j.from.place))), el('span', '', say('To {0}', nm(j.to.place)) + ', ' + this.far(j.km * 1000))); c.append(t, el('b', 'pay', coins(j.pay))); const a = el('button', 'main', say('Keep going')), q = el('button', 'quiet', say('Drop this job')); a.onclick = () => this.close(); q.onclick = () => { this.drop(true); this.fill(); this.panel(); }; b.append(el('h3', '', say('Your order now')), c, a, q); return; }
    b.append(el('h3', '', say('Choose an order'))); if (!this.offers.length) b.append(el('p', '', say('Nobody has ordered anything here yet. Ride on a bit and look again.')));
    for (const o of this.offers) { o.gap ??= this.way(o.from); const c = el('div', 'job'), t = el('div'), g = el('button', 'soft', say('Accept')); t.append(el('b', '', (o.kind === 'special' ? say('Special order') + ': ' : '') + say('{0} for {1}', say(o.item.name), nm(o.who))), el('span', '', say('From {0}', nm(o.from.place)) + ', ' + say('{0} away', this.far(o.gap))), el('span', '', say('To {0}', nm(o.to.place)) + ', ' + say('{0} to ride', this.far(o.km * 1000)))); if (o.kind === 'special') c.classList.add('special'); g.setAttribute('aria-label', `${say('Accept')}: ${say(o.item.name)}, ${aloud(o.pay)}`); g.onclick = () => { this.close(); this.take(o); }; const r = el('div', 'side'); r.append(el('b', 'pay', coins(o.pay)), g); c.append(t, r); b.append(c); }
    const again = el('button', 'quiet', say('Other orders')); again.onclick = () => { this.fill(); this.panel(); b.querySelector('.job button')?.focus({ preventScroll: true }); }; b.append(again, el('small', '', say('Pick it up, follow the directions and hand it over. The fresher it arrives, the bigger the tip.') + (this.naughty() ? ' ' + say('Crashes shake it up.') : '')));
  }
  opened() { this.offer = this.paid = null; this.ignored = 0; this.show(); if (!this.job && !(this.offers.length > 2 && this.filled && far(this.filled, this.at()) < 400)) { this.filled = { ...this.at() }; this.fill(); } for (const o of this.offers) o.gap = undefined; this.panel(); }
  earn(n) { this.purse.coins += n; this.store.set('purse', this.purse); this.money(); } // from somewhere else than a delivery
  press() { if (this.offer) this.take(this.offer); else this.open(); } // the key and the button
  leave() { if (this.sure) { this.drop(); return; } this.sure = 3; this.tag = say('Drop it?'); } // End, tapped twice
  spoken() { this.show(); }
}
const A = new THREE.Vector3(), D = new THREE.Vector3();
const GOODS = { // what is handed over. Each stands on y = -.12 and is held at the origin
  bag(b) { b.fin = [.9, 0]; b.box('#d9b98a', 0, -.13, 0, .25, .24, .16); b.box('#c9a674', 0, .1, 0, .252, .03, .162); b.box('#b5342b', 0, -.06, .082, .1, .09, .004); b.box('#f6efe0', 0, -.035, .085, .06, .012, .003); for (const s of [-1, 1]) { b.bar('#8a6a42', [-.06, .12, s * .055], [-.05, .2, s * .03], .006); b.bar('#8a6a42', [.06, .12, s * .055], [.05, .2, s * .03], .006); b.bar('#8a6a42', [-.05, .2, s * .03], [.05, .2, s * .03], .006); } },
  cups(b) { b.fin = [.5, 0]; b.box('#c9a674', 0, -.13, 0, .3, .07, .17); for (const s of [-1, 1]) { b.cyl(s > 0 ? '#d98a3d' : '#7a4a2c', s * .07, -.1, 0, .048, .16); b.cyl('#f4f1ea', s * .07, .06, 0, .052, .015); b.bar('#c4161c', [s * .07, .06, 0], [s * .07 + .015, .17, .01], .006); } },
  box(b) { b.fin = [.85, 0]; b.box('#b98d5a', 0, -.13, 0, .32, .22, .22); b.box('#e8d9b8', 0, -.131, 0, .06, .224, .224); b.box('#f4f1ea', .09, -.02, .112, .09, .06, .004); },
};
function CRATE(b) { // on the rack behind the seat
  b.fin = [.4, 0]; for (const s of [-1, 1]) b.bar('#8d939c', [s * .12, .7, -.72], [s * .12, .8, -1.12], .014); b.box('#33373d', 0, .795, -.95, .36, .025, .4); b.box('#d6392f', 0, .82, -.96, .44, .34, .42); b.box('#b02a22', 0, 1.15, -.96, .46, .05, .44); b.box('#f6efe0', 0, .93, -1.172, .24, .16, .008);
  b.box('#d6392f', 0, .965, -1.178, .15, .035, .006); b.box('#d6392f', 0, .945, -1.178, .1, .03, .006); for (const x of [-.04, 0, .04]) b.box('#d6392f', x, 1.015, -1.178, .012, .045, .006, 0, 0, .15); for (const s of [-1, 1]) b.box('#f6efe0', s * .222, .95, -.96, .006, .12, .26); b.box('#e8e3d8', 0, 1.0, -.748, .12, .05, .008);
}
