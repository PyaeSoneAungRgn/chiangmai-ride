// Races between famous places. Three riders from the city race the player there along real streets. Any way is allowed: whoever is first under the arch wins.
import * as THREE from 'three';
import { Path, F } from './city.js';
import { Build } from './models.js';
import { Friends } from './friends.js';
import { RIDES } from './rides.js';
import { Boards } from './boards.js';
import { FEEL } from './feel.js';
import { coins, aloud } from './jobs.js';
import { t as say, nm, teach, thai } from './lang.js';
teach({
  'Races': 'แข่งรถ', 'Race': 'แข่ง', 'Deliveries and races': 'งานส่งของและแข่งรถ', '{0} to {1}': '{0} ถึง {1}', 'Around the old city from {0}': 'รอบเมืองเก่าจาก{0}', '{0}, about {1} min': '{0} ประมาณ {1} นาที', 'Best: {0}, {1}': 'ดีที่สุด {0} {1}', '{0} of {1}': '{0} จาก {1}', '{0} of {1} races won': 'ชนะแล้ว {0} จาก {1} สนาม', 'Three riders from the city race you there. Take any road you like. The first one under the arch wins.': 'แข่งกับนักบิดในเมืองสามคน ไปทางไหนก็ได้ ใครลอดซุ้มเส้นชัยก่อนชนะ',
  'Go!': 'ไป!', 'Give up?': 'ยอมแพ้?', 'Give up': 'ยอมแพ้', 'You left the race. Next time!': 'ออกจากการแข่งแล้ว ไว้คราวหน้า!', 'Checkpoint {0} of {1}': 'จุดผ่าน {0} จาก {1}', 'No road goes there today. Try another race.': 'วันนี้ไปไม่ได้ ลองสนามอื่นนะ',
  'You won!': 'คุณชนะ!', 'You came {0}': 'คุณเข้าเส้นชัย{0}', 'You won {0}': 'ได้รางวัล {0}', 'New best time!': 'สถิติใหม่ของคุณ!', 'Race again': 'แข่งอีกครั้ง', 'Other races': 'สนามอื่น', 'Your race now': 'กำลังแข่งอยู่', 'You': 'คุณ', 'This ends your delivery.': 'ถ้าแข่ง งานส่งของตอนนี้จะถูกยกเลิก', 'First place wins {0}': 'ที่ 1 ได้ {0}',
  'Old city dash': 'ซิ่งเมืองเก่า', 'First train': 'รถไฟเที่ยวแรก', 'Nimman to the gate': 'นิมมานถึงท่าแพ', 'Palace road': 'ทางขึ้นภูพิงค์', 'Straight off the plane': 'ลงเครื่องแล้วซิ่งเลย', 'Down to the lake': 'ไปอ่างห้วยตึงเฒ่า', 'Moat lap': 'รอบคูเมือง', 'Canyon run': 'ซิ่งไปแกรนด์แคนยอน', 'Up to the temple': 'ขึ้นดอยสุเทพ', 'Down the mountain': 'ซิ่งลงดอย',
  'Go go go!': 'ไปเลย ไปเลย!', 'Su su! You can do it!': 'สู้ๆ! ทำได้แน่!', 'Faster!': 'เร็วอีก!', 'Almost there!': 'จะถึงแล้ว!',
});
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, five = v => Math.round(v / 5) * 5, any = L => L[Math.random() * L.length | 0], MEDAL = ['#e0a020', '#98a1aa', '#b8743a', '#8a6f5c'];
export const RACES = [ // id, name, the places it goes past (famous ones by their id, others by where they are), kilometres and minutes
  ['dash', 'Old city dash', ['gate', 'singh'], 1.6, 2],
  ['train', 'First train', ['station', 'gate'], 3.3, 3],
  ['nimman', 'Nimman to the gate', ['mall', 'gate'], 3.8, 3],
  ['palace', 'Palace road', ['temple', 'bhubing'], 4.9, 5],
  ['plane', 'Straight off the plane', ['airport', 'bazaar'], 5.3, 5],
  ['lake', 'Down to the lake', ['stadium', 'taotao'], 6, 5],
  ['moat', 'Moat lap', ['gate', [-751, -839, 'Chang Phuak Gate', 'ประตูช้างเผือก'], [-1565, -57, 'Suan Dok Gate', 'ประตูสวนดอก'], [-688, 698, 'Chiang Mai Gate', 'ประตูเชียงใหม่'], 'gate'], 6.1, 5],
  ['canyon', 'Canyon run', ['rajapruek', 'canyon'], 9, 7],
  ['temple', 'Up to the temple', ['srivichai', 'temple'], 10.6, 10],
  ['down', 'Down the mountain', ['temple', 'srivichai'], 10.5, 10],
].map(([id, name, stops, km, min]) => ({ id, name, stops, km, min }));
const RIVALS = [ // nickname, how fast (1: like the player), what they ride (7 a motorbike, 4 a tuk-tuk), how they look (see look.js). Three quick ones, four in the middle, three slow ones
  ['Gene', .99, 7, '50506051205'], ['Safe', .98, 7, 'b052b451215'], ['Boss', .97, 7, '73667295104'],
  ['Namtan', .93, 7, '85846370012'], ['Bow', .92, 7, 'a143a244113'], ['Milk', .91, 7, '4d607365002'], ['Bank', .9, 7, '39b07123231'],
  ['Ploy', .86, 7, '24211110121'], ['Golf', .85, 4, '1251108230'], ['Best', .84, 4, '0800200130'],
];
const CROWD = ['girl', 'boy', 'aunt', 'uncle', 'visitor', 'guest', 'neighbour', 'dad', 'seller', 'barista'], CHEERS = ['Go go go!', 'Su su! You can do it!', 'Faster!'];
export const nth = n => thai() ? 'ที่ ' + n : n + (['st', 'nd', 'rd'][n - 1] || 'th'), clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`, fine = s => `${clock(s)}.${String(Math.floor(s % 1 * 100)).padStart(2, '0')}`;
export const prize = (km, place) => five((30 + 12 * km) * [1.5, 1, .6, .3][Math.min(place, 4) - 1]);

export class Races {
  constructor(o) { // o: {city, scene, mat, world, locals, store, sound, st, opt, sights, calm, $, el, jobs, under, tumble, bits, far, naughty(), fast() how fast the player's motorbike is next to the first one, at() where the player is, path(), cars() the traffic, small(t), clear(x, z, r) takes traffic away, sunk(e), paved(x, z, y) metres from the paving, asks(p, e) a street that has to be steered for, on(e, along) a stop, go(stop, place) sets the directions, end() ends them, start(plan) puts the player there, toast, open(id), close()}
    Object.assign(this, o); this.best = o.store.get('races', {}); this.race = null; this.tag = ''; this.sure = 0; this.plans = new Map(); this.things = [];
    this.gang = new Friends({ scene: o.scene, mat: o.mat, under: o.under, calm: o.calm, tumble: o.tumble }); this.gang.hit = (f, how) => this.knock(f, how); // the other riders are shown the way friends are
    this.boards = new Boards({ scene: o.scene, mat: o.mat, city: o.city, world: o.world, sound: o.sound, day: o.day, paved: o.paved, asks: o.asks });
  }
  get live() { return !!this.race && this.race.phase !== 'end'; }
  get held() { return this.race?.phase === 'grid'; } // nobody moves before "Go!"
  get riders() { return this.race?.riders || []; }
  get out() { return this.race ? this.gang.out : []; } // for the maps
  // ---- where it goes
  spot(s) { // the start, the finish or a checkpoint: the biggest street next to the place
    const C = this.city, ok = e => !(C.f[e] & (F.SHUT | F.RAISED | F.BRIDGE | F.LINK | F.SUNK)) && C.len[e] > 40, m = Array.isArray(s) ? { x: s[0], z: s[1], name: s[2], th: s[3] } : this.sights.find(q => q.id === s), n = C.nearRoad(m.x, m.z, 170 + (m.pad || 0), e => C.c[e] < 5 && ok(e)) || C.nearRoad(m.x, m.z, 1200, e => C.c[e] < 7 && ok(e)); return n && { ...this.on(n.e, clamp(n.along, 14, C.len[n.e] - 14)), place: { name: m.name, th: m.th } };
  }
  plan(def) { // {def, stops, start, steps: every street from the start to the finish, tail: metres left after each, end: the last bit, length, cuts: metres from stop to stop, time}
    if (this.plans.has(def.id)) return this.plans.get(def.id); const C = this.city, S = def.stops.map(s => this.spot(s)), steps = [], cuts = []; let way = 0, time = 0, ok = S.every(Boolean); for (let i = 1; i < S.length && ok; i++) { const a = S[i - 1]; let best = null; for (const w of way ? [way] : C.f[a.e] & F.ONE ? [1] : [1, -1]) { const r = C.route({ e: a.e, way: w, along: a.along }, S[i]); if (r && r.steps.length && (!best || r.length < best.length)) best = { ...r, way: w }; } if (!best) { ok = false; break; } if (!way) steps.push({ e: a.e, way: best.way }); steps.push(...best.steps); way = steps.at(-1).way; time += best.time || 0; cuts.push(best.length); } let p = null;
    if (ok) { const a = S[0], z = S.at(-1), last = steps.length - 1, end = steps[last].way > 0 ? z.along : C.len[z.e] - z.along, tail = []; tail[last] = 0; tail[last - 1] = end; for (let j = last - 2; j >= 0; j--) tail[j] = tail[j + 1] + C.len[steps[j + 1].e]; p = { def, stops: S, start: { ...a, way: steps[0].way }, steps, tail, end, cuts, time, length: tail[0] + (steps[0].way > 0 ? C.len[a.e] - a.along : a.along) }; } this.plans.set(def.id, p); return p;
  }
  async choose(def) { // from the list: over to the start line
    const p = this.plan(def); if (!p) { this.toast(say('No road goes there today. Try another race.')); return false; } this.quit(); if (!await this.start(p)) return false; this.begin(p); return true;
  }
  begin(p) { // everybody lines up
    const a = p.start, me = this.path(), s0 = me.s0, L0 = me.laneOff(s0, 'moto'), h = me.half(s0), most = this.city.f[a.e] & F.ONE ? h - .7 : Math.max(-.5, L0 + 1.1), team = [any(RIVALS.slice(7)), any(RIVALS.slice(3, 7)), any(RIVALS.slice(0, 3))]; this.clear(a.x, a.z, 70);
    this.race = { ...p, phase: 'grid', wait: 4.4, t: 0, leg: 0, left: p.length, done: 0, place: 0, riders: [], fans: [...CROWD].sort(() => Math.random() - .5).slice(0, 4) };
    team.forEach(([name, skill, kind, look], i) => { const f = this.gang.meet({ id: 'r' + i, n: name, c: 0, l: look }), R = RIDES[kind], ds = [8.4, 4.9, 1.6][i], r = { f, name, skill, kind, len: R.len, wide: R.wide, two: R.two, path: new Path(this.city, a.e, a.way, a.along), s: s0 + ds, off: i ? Math.min(most, L0 + 1.3) : clamp(L0 + (R.two ? 0 : .3), R.wide + .2 - h, h), v: 0, lean: 0, left: p.length - ds, done: 0, past: 0, down: 0, bias: [.1, .9, .5][i], late: .12 + i * .16 + Math.random() * .25, seen: [], x: 0, y: 0, z: 0, h: 0 }; r.aim = r.off; f.rival = r; f.quiet = true; /* no names on the small map, where they would cover each other */ this.race.riders.push(r); this.extend(r); this.set(r); });
    this.gang.sent = { f: 0 }; this.aim(); if (!this.race) return; const q = me.pos(s0 + 17, 0, {}); this.arch(true, { ...q, y: q.y - this.sunk(a.e), half: me.half(s0 + 17) }); this.locals.ready(this.race.fans); this.crowd(me, s0 + 13, 3); this.hud(); this.sound.cheer(.5);
  }
  aim() { const r = this.race, s = r.stops[r.leg + 1]; r.asked = this.st.time; if (!this.go(s, { ...s.place })) this.leave(true); } // directions to the next stop
  // ---- the other riders
  extend(r) { const S = this.race.steps, P = r.path; P.keep = Math.max(P.keep || 0, r.s + 2); P.extend(r.s + 130, (X, p) => { const n = S[P.plan.indexOf(p) + 1]; return n && X.find(o => o.e === n.e && o.way === n.way) || X[0] || null; }); }
  togo(r) { const P = r.path, it = P.item(r.s), i = P.plan.indexOf(it), R = this.race, last = R.steps.length - 1, k = clamp((r.s - it.s0) / Math.max(1, it.s1 - it.s0), 0, 1) * this.city.len[it.e]; return i > last ? -1 : i < last ? R.tail[i] + this.city.len[it.e] - k : R.end - k; } // metres left
  move(r, dt) {
    const P = r.path, R = this.race, me = this.at(); this.extend(r); if (r.down > 0) { r.down -= dt; r.v = r.lean = 0; if (r.down <= 0) { r.s = clamp(P.project(r.f.x ?? r.x, r.f.z ?? r.z, r.s, 30).s, 1, P.L - 5); r.aim = r.off; } this.set(r); return; }
    if (R.phase === 'grid' || (r.late -= dt) > 0) { this.set(r); return; } const G = FEEL[r.kind], gap = r.left - R.left, band = R.done ? 1 : gap > 0 ? 1 + .12 * Math.min(1, gap / 180) : 1 - .36 * Math.min(1, -gap / (R.left < 500 ? 80 : 130)); /* whoever is far behind the player rides a little harder, whoever is ahead takes it easy, most of all near the end */ let safe = 99; for (const a of [.3, .8, 1.5, 2.4]) { const d = r.v * a; safe = Math.min(safe, Math.sqrt(G.grip * 1.5 / Math.max(Math.abs(P.curve(r.s + d)), .004) + 8 * Math.max(0, d - r.v * .3))); }
    let v = Math.min(this.opt.top / 3.6 * (1 + (this.fast() - 1) * .6) * r.skill * band, Math.max(4.8, safe * Math.min(1.1, (r.skill + .04) * band))); if (r.done) { r.past += r.v * dt; v = Math.min(v, Math.sqrt(Math.max(0, 22 + r.f.id.at(-1) * 5 - r.past) * 6)); } if ((r.beat = (r.beat || 0) + 1) % 3 === 1) r.cap = this.steer(r); /* ten looks a second are enough */ v = Math.min(v, r.cap); r.v += clamp(v - r.v, -8.5 * dt, G.gas * (r.two ? 1.05 : 1.25) * dt); r.s = Math.min(r.s + r.v * dt / Math.max(.6, 1 - P.curve(r.s) * r.off), P.L - 4);
    const side = clamp((r.aim - r.off) * 2.1, -2.8, 2.8) * Math.min(1, r.v / 5), h = P.half(r.s) - r.wide - .1; r.off = clamp(r.off + side * dt, -h, h); if (!this.naughty()) { const w = P.pos(r.s, 0, T), dx = me.x - r.x, dz = me.z - r.z, f = dx * w.dx + dz * w.dz, l = dz * w.dx - dx * w.dz, need = r.wide + .62; if (Math.abs(f) < r.len + .95 && Math.abs(l) < need && Math.abs(me.y - r.y) < 2) r.off = clamp(r.off - (Math.sign(l) || 1) * Math.min(need - Math.abs(l), 5.5 * dt), -h, h); } // makes way when the two would touch
    r.lean += (clamp(Math.atan(r.v * r.v * P.curve(r.s + r.v * .15) / 9.8), -.62, .62) + clamp(side * .07, -.17, .17) - r.lean) * Math.min(1, 6 * dt); r.left = this.togo(r); if (!r.done && r.left <= 0) { r.done = R.t; r.left = 0; } this.set(r);
  }
  steer(r) { // which line to take between the vehicles, the player and the others. Gives back how fast one can go there
    const P = r.path, h = P.half(r.s), room = Math.max(0, h - r.wide - .3), S = r.seen, me = this.at(), kind = !this.naughty(); S.length = 0; const look = (x, y, z, hx, hz, v, L, W, mine) => { const dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 4000 || Math.abs(y - r.y) > 2.6) return; const q = P.project(x, z, r.s + 12, 60), ds = q.s - r.s; if (q.d > P.half(q.s) + 2.5 || ds < (mine && kind ? -13 : -L - r.len - .5)) return; const w = P.pos(q.s, 0, T), same = hx * w.dx + hz * w.dz, turned = Math.abs(same) < .5; S.push({ ds, off: q.off, v: v * same, L: turned ? W : L, W: turned ? L : W, mine }); };
    for (const t of this.cars()) if (t.path) look(t.x, t.y, t.z, t.hx, t.hz, t.now, t.len / 2, this.small(t) ? .32 : .86); for (const o of this.riders) if (o !== r) look(o.x, o.y, o.z, Math.sin(o.h), Math.cos(o.h), o.v, o.len, o.wide); look(me.x, me.y, me.z, me.dx, me.dz, this.st.v, 1, .34, true);
    const one = this.city.f[P.edge(r.s)] & F.ONE, base = r.done ? -room : clamp(P.laneOff(r.s, r.two ? 'moto' : 'car') + r.bias + clamp(P.curve(r.s + 6) * 26, -.7, .7), -room, one ? room : Math.max(-.2, -room)); let best = base, cost = 1e9, cap = 99;
    for (let o = -room; o <= room + .01; o += Math.max(.45, room / 9)) {
      let c = Math.abs(o - base) * .5 + Math.abs(o - r.off) * .45 + (!one && o > .1 ? .9 : 0), lim = 99; for (const q of S) {
        const lat = Math.abs(o - q.off) - q.W - r.wide, g = q.ds - q.L - r.len; if (g < 1.5 && q.ds > -q.L - r.len && (q.off - r.off) * (q.off - o) < 0) c += 12; /* not through whoever is beside */ if (lat > .6) continue; if (q.ds < 0 && g < -q.L * 2 - r.len * 2) { if (q.mine && q.v > r.v - .5 && lat < .4) c += 4; continue; } /* lets the player come past */ if (lat > .25) { if (g > -r.len && g < 14) c += .5; continue; }
        if (g < 0) { c += q.ds > -.3 ? 14 : 5; if (q.ds > .4) lim = Math.min(lim, Math.max(0, q.v - .6)); continue; } const close = r.v - q.v; if (close > .2 && g / close < 3.4) c += (3.4 - g / close) * 5 + 2; lim = Math.min(lim, q.v >= -.5 ? Math.max(0, q.v) + Math.sqrt(9 * Math.max(0, g - .8)) : 3 + Math.sqrt(7 * Math.max(0, g * .6 - 2)));
      } if (c < cost) { cost = c; best = o; cap = lim; }
    } r.aim = best; for (const q of S) { const lat = Math.abs(r.off - q.off) - q.W - r.wide, g = q.ds - q.L - r.len; if (lat > .2 || g < 0 || q.ds < 0) continue; const need = (.25 - lat) / 2.3 + .2; if ((r.v - q.v) * need > g - .5) cap = Math.min(cap, Math.max(0, q.v) + Math.max(0, g - .5) / need); } return cap; // no faster than it takes to get out from behind
  }
  set(r) { // where this rider is drawn now
    const P = r.path, f = r.f, q = P.pos(r.s, r.off, T), now = performance.now() / 1000, s = r.down > 0 ? 1 : this.naughty() && !this.held ? 3 : 0; if (r.down <= 0) { r.x = q.x; r.y = q.y - this.sunk(P.edge(r.s)); r.z = q.z; r.h = q.head - clamp((r.aim - r.off) * .12, -.12, .12) * Math.min(1, r.v / 4); }
    const n = { t: now, x: r.x, z: r.z, y: r.y, h: r.h, v: r.v, lean: r.two ? r.lean : r.lean * .16, s, w: r.kind }; f.S = s === 1 ? [f.S.find(o => o.s !== 1) || { ...n, s: 3 }, n] : [n]; f.heard = now; f.lag = 0; f.wild = s > 2; f.put = n; f.climb = clamp(q.slope || 0, -.3, .3);
  }
  knock(f, how) { // the player ran into this rider, in Naughty mode
    const r = f.rival, [nx, nz, hard, vx, vz] = how; f.how = { nx: -nx, nz: -nz, vn: hard, vx, vz }; if (!r.two) { this.gang.jolt(f, hard); r.v *= .55; } else if (r.down <= 0) { r.down = 3.3; this.set(r); }
  }
  // ---- every picture
  step(dt) {
    if (this.sure && (this.sure -= dt) <= 0) { this.sure = 0; this.tag = ''; } const R = this.race; if (!R) return; const me = this.at(), m = this.st.mode; this.gang.sent = { f: this.naughty() && m !== 'crash' ? 3 : 0 };
    if (R.phase === 'grid') { const was = Math.ceil(R.wait); R.wait -= dt; const n = Math.ceil(R.wait); if (R.wait <= 0) { R.phase = 'go'; this.big(say('Go!'), 'go'); this.sound.pip(true); } else if (n !== was && n < 4) { this.big(String(n)); this.sound.pip(); } }
    else if (R.phase === 'go') {
      R.t += dt; const rt = this.st.route; if (rt && !rt.race) { this.leave(); return; } if (!rt && this.st.time - R.asked > 1.5 && (m === 'ride' || m === 'foot')) { this.aim(); if (!this.race) return; } const g = this.st.guide; if (g && rt) R.left = g.left + R.cuts.slice(R.leg + 1).reduce((a, b) => a + b, 0);
      const s = R.stops[R.leg + 1], last = R.leg + 2 === R.stops.length, d = Math.hypot(s.x - me.x, s.z - me.z); if (!last && d < 32) { R.leg++; this.toast(say('Checkpoint {0} of {1}', R.leg, R.stops.length - 2)); this.sound.pip(true); this.aim(); } else if (last) { if (!R.gate && d < 420) this.gate(); if (R.gate && this.beyond(me)) this.finish(); } // checkpoints only in the lap
      const n = this.place(); if (n < R.was && this.st.time > (R.rang || 0) && !R.done) { R.rang = this.st.time + 3; this.sound.gain(); } R.was = n;
    } else if (R.party > 0) { const v = this.st.v, L = .3 + .7 * this.day(); R.party -= dt; if ((R.puff = (R.puff || 0) - dt) < 0) { R.puff = .09; for (const s of [-1, 1]) this.bits.burst('paper', 8, me.x + me.dx * (4 + v * .3) + me.dz * s * 3.2, me.y + 2.6, me.z + me.dz * (4 + v * .3) - me.dx * s * 3.2, me.dx * v * .74 - me.dz * s * 1.3, 1.6, me.dz * v * .74 + me.dx * s * 1.3, 2, L); } }
    if (R.phase !== 'end') { } else if (!R.told) { if ((R.wait -= dt) < 0) { R.told = true; this.open('raceEnd'); } } else if (Math.hypot(R.gate.x - me.x, R.gate.z - me.z) > 330) { this.quit(); return; }
    for (const r of R.riders) this.move(r, dt); if (R.meet) this.greet(); this.boards.step(me, this.st.route?.race ? this.st.route : null, dt); this.tidy(me);
  }
  draw(cam, high) { if (this.race) this.gang.step(cam, high); } // also while the game is paused
  beyond({ x, z }) { const f = this.race.gate, ax = x - f.x, az = z - f.z, d = ax * f.dx + az * f.dz; return Math.abs(ax * f.dz - az * f.dx) < f.half + 4 && d > -.9 && d < 14; }
  place() { const R = this.race, mine = R.done; return 1 + R.riders.filter(r => mine ? r.done && r.done < mine : r.done || r.left < R.left).length; }
  finish() {
    const R = this.race, id = R.def.id, b = this.best[id]; R.done = R.t; R.place = this.place(); R.phase = 'end'; R.wait = 2.6; R.left = 0; R.pay = prize(R.def.km, R.place); R.record = !!b && R.t < b[1]; this.best[id] = [Math.min(R.place, b?.[0] ?? 9), Math.min(R.t, b?.[1] ?? 1e9), (b?.[2] || 0) + 1]; this.store.set('races', this.best); this.jobs.earn(R.pay); this.end(); this.tag = ''; this.sure = 0;
    this.big(R.place === 1 ? say('You won!') : nth(R.place), R.place === 1 ? 'win' : 'go'); this.sound.fanfare(R.place); this.sound.cheer(1); R.party = R.place < 4 && !this.calm ? 1.5 : 0; this.hud();
  }
  leave(quiet) { if (!this.race) return; this.quit(); if (!quiet) this.toast(say('You left the race. Next time!')); }
  press() { if (this.sure) this.leave(); else { this.sure = 3; this.tag = say('Give up?'); } } // End, tapped twice
  quit() { // it is over, or the ride starts somewhere else
    const R = this.race; if (!R) return; this.race = null; this.tag = ''; this.sure = 0; for (const r of R.riders) this.gang.drop(r.f.id); for (const t of this.things) this.toss(t); this.things = []; this.boards.clear(); this.end(); this.big(''); this.hud();
  }
  // ---- what stands at the start and the finish
  gate() { // the finish, built when the player comes near
    const R = this.race, z = R.stops.at(-1), p = new Path(this.city, z.e, R.steps.at(-1).way, z.along); p.extend(p.s0 + 40, X => X[0] || null); const q = p.pos(p.s0, 0, {}); R.gate = { x: q.x, y: q.y, z: q.z, dx: q.dx, dz: q.dz, half: p.half(p.s0) }; this.arch(false, { ...q, y: q.y - this.sunk(z.e), half: R.gate.half }); R.meet = { p, s: p.s0 + 3, n: 4, wait: 0 };
  }
  greet() { const m = this.race.meet; if (++m.wait % 5) return; this.crowd(m.p, m.s, 1, m.wait / 5 - 1); if (m.wait >= m.n * 5) this.race.meet = null; } // the people at the finish come one by one, so that the ride doesn't halt
  arch(start, q) { // two striped posts, a banner between them, and a chequered line on the road
    const w = q.half + 1.2, H = 5, g = new THREE.Group(), b = new Build(true), red = start ? '#00613f' : '#c8322b'; for (const s of [-1, 1]) { b.box('#4a4d55', s * w, -.5, 0, .95, .72, 1.15); for (let i = 0; i < 6; i++) b.box(i % 2 ? '#f4f0e6' : red, s * w, .2 + i * .82, 0, .4, .84, .4); } for (const y of [H - .02, H + 1.16]) b.box(red, 0, y, 0, w * 2 + .4, .13, .26); const m = new THREE.Mesh(b.geo(), this.mat); m.castShadow = true; g.add(m);
    const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 1024; c.height = Math.round(1024 * 1.15 / (w * 2)); const W = c.width, V = c.height, n = V / 4; k.fillStyle = red; k.fillRect(0, 0, W, V); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) for (const x of [i * n, W - (i + 1) * n]) { k.fillStyle = (i + j) % 2 ? '#17181c' : '#f7f4ea'; k.fillRect(x, j * n, n + .5, n + .5); }
    k.fillStyle = '#fff'; k.textAlign = 'center'; k.textBaseline = 'middle'; const text = start ? 'START  จุดเริ่ม' : 'FINISH  เส้นชัย', font = px => { k.font = `600 ${px}px Mitr, sans-serif`; }; font(V * .7); font(V * .7 * Math.min(1, (W - 13 * n) / k.measureText(text).width)); k.fillText(text, W / 2, V * .54); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const mat = new THREE.MeshBasicMaterial({ map }); mat.color.setScalar(.45 + .5 * this.day()); for (const s of [0, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 1.15), mat); f.position.set(0, H + .6, s ? -.09 : .09); f.rotation.y = s * Math.PI; g.add(f); }
    const l = document.createElement('canvas'), a = l.getContext('2d'); l.width = 24; l.height = 3; for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) { a.fillStyle = (i + j) % 2 ? '#26272b' : '#eceae2'; a.fillRect(i, j, 1, 1); } const lt = new THREE.CanvasTexture(l); lt.magFilter = THREE.NearestFilter; lt.colorSpace = THREE.SRGBColorSpace; const line = new THREE.Mesh(new THREE.PlaneGeometry(q.half * 2, 1.5).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: lt, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); line.position.y = .035; line.rotation.x = -Math.atan(q.slope || 0); line.receiveShadow = true; g.add(line);
    g.position.set(q.x, q.y, q.z); g.rotation.y = q.head; this.scene.add(g); this.things.push({ g, x: q.x, z: q.z });
  }
  crowd(p, s, n, from = 0) { // a few people who cheer
    const L = [], Q = {}; for (let i = from * 2; i < from * 2 + 12 && L.length < n; i++) { const side = i % 2 ? 1 : -1, at = clamp(s + (i >> 1) * 1.6 - 1.5 + Math.random() * .6, 1, p.L - 1), h = p.half(at); p.pos(at, side * (h + 1.5 + Math.random() * .7), Q); const f = this.world.floor(Q.x, Q.z, Q.y); if (f.wet || Math.abs(f.y - Q.y) > .7 || this.world.touch(Q.x, Q.z, f.y, .4) || this.locals.people.some(o => Math.hypot(o.x - Q.x, o.z - Q.z) < .9)) continue; const g = this.locals.guest(this.race.fans[(from + L.length) % 4], { x: Q.x, y: f.y, z: Q.z, h: Q.head + (side < 0 ? -1 : 1) * Math.PI / 2 }); g.wave = Math.random() * 6; g.cheer = this.race.gate ? from % 2 ? '' : any(['Almost there!', ...CHEERS]) : L.length < 2 ? CHEERS[L.length] : ''; /* not everybody talks at once */ this.locals.go(g, 'cheer'); L.push(g); } if (L.length) this.things.push({ people: L, x: Q.x, z: Q.z });
  }
  toss(t) { if (t.people) { for (const p of t.people) { p.keep = false; if (this.locals.people.includes(p)) this.locals.drop(p); } return; } this.scene.remove(t.g); t.g.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== this.mat) { o.material.map?.dispose(); o.material.dispose(); } }); }
  tidy(me) { if ((this.swept = (this.swept || 0) + 1) % 30) return; this.things = this.things.filter(t => { if (Math.hypot(t.x - me.x, t.z - me.z) < 460) return true; this.toss(t); return false; }); }
  // ---- on the screen
  big(text, look = '') { const c = this.$('count'); clearTimeout(this.bigT); c.textContent = text; c.className = look; c.hidden = !text; if (!text) return; void c.offsetWidth; c.classList.add('pop'); this.bigT = setTimeout(() => { c.hidden = true; }, look === 'win' ? 2600 : look ? 1400 : 950); }
  standing() { return `${say('{0} of {1}', nth(this.place()), this.race.riders.length + 1)}, ${clock(this.race.t)}`; }
  hud() { // the line under the directions while a race is on
    const n = this.$('navJob'), on = this.live && !!this.st.route?.race; n.classList.toggle('race', on); if (!on) return; n.hidden = false; this.$('navGood').hidden = true; const text = this.standing(); if (n.firstChild.textContent !== text) n.firstChild.textContent = text;
  }
  medal(n) { const m = this.el('i', 'medal', String(n)); m.style.background = MEDAL[n - 1]; m.setAttribute('role', 'img'); m.setAttribute('aria-label', nth(n)); return m; }
  where(d) { const [a, z] = [d.stops[0], d.stops.at(-1)].map(id => nm(this.sights.find(s => s.id === id))); return a === z ? say('Around the old city from {0}', a) : say('{0} to {1}', a, z); }
  panel(b) { // the list of races, or the race that is on
    const el = this.el; b.textContent = ''; if (this.live) { const c = el('div', 'job now'), t = el('div'), a = el('button', 'main', say('Keep going')), q = el('button', 'quiet', say('Give up')); t.append(el('b', '', say(this.race.def.name)), el('span', '', this.where(this.race.def)), el('span', '', this.standing())); c.append(t); a.onclick = () => this.close(); q.onclick = () => { this.leave(true); this.panel(b); }; b.append(el('h3', '', say('Your race now')), c, a, q); return; }
    b.append(el('p', 'rank', say('{0} of {1} races won', RACES.filter(r => this.best[r.id]?.[0] === 1).length, RACES.length)), el('small', '', say('Three riders from the city race you there. Take any road you like. The first one under the arch wins.') + (this.jobs.job ? ' ' + say('This ends your delivery.') : '')));
    for (const d of RACES) { const c = el('div', 'job'), t = el('div'), h = el('b', '', say(d.name)), g = el('button', 'soft', say('Race')), r = el('div', 'side'), pay = el('b', 'pay', coins(prize(d.km, 1))), s = this.best[d.id]; if (s) h.prepend(this.medal(Math.min(4, s[0]))); t.append(h, el('span', '', this.where(d)), el('span', '', say('{0}, about {1} min', this.far(d.km * 1000), d.min) + (s ? '. ' + say('Best: {0}, {1}', nth(s[0]), fine(s[1])) : ''))); pay.setAttribute('aria-label', say('First place wins {0}', aloud(prize(d.km, 1)))); g.setAttribute('aria-label', `${say('Race')}: ${say(d.name)}`); g.onclick = () => { this.close(); this.choose(d); }; r.append(pay, g); c.append(t, r); b.append(c); }
  }
  results() { // after the finish. Whoever is still on the way gets the time they would need
    const R = this.race, b = this.$('raceBody'), el = this.el; b.textContent = ''; if (!R?.done) return; this.$('raceTitle').textContent = R.place === 1 ? say('You won!') : say('You came {0}', nth(R.place)); b.append(el('p', 'rank', `${say(R.def.name)}, ${this.far(R.def.km * 1000)}`)); const L = [{ name: say('You'), t: R.done, me: true }, ...R.riders.map(r => ({ name: r.name, t: r.done || R.t + r.left / clamp((R.length - r.left) / Math.max(1, R.t), 6, 30) }))].sort((x, y) => x.t - y.t), ol = el('ol', 'finish');
    L.forEach((q, i) => { const li = el('li', q.me ? 'me' : ''); li.append(this.medal(i + 1), el('b', '', q.name), el('span', '', fine(q.t))); ol.append(li); }); const again = el('button', 'main', say('Race again')), other = el('button', 'soft', say('Other races')), on = el('button', 'soft', say('Keep riding')), two = el('div', 'two'), d = R.def; again.onclick = () => { this.close(); this.choose(d); }; other.onclick = () => { this.quit(); this.open('races'); }; on.onclick = () => this.close(); two.append(other, on); b.append(ol, el('p', 'won', say('You won {0}', coins(R.pay)) + (R.record ? '. ' + say('New best time!') : '')), el('p', 'goal', this.jobs.shop.goal(R.pay)), again, two);
  }
}
const T = {};
