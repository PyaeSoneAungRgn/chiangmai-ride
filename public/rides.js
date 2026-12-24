// Vehicles that somebody can drive: the same shapes as in traffic, in a few pieces, so that wheels turn, springs give, a door opens and the player sits in them.
// Only how they look and move. How they drive is decided in main.js.
import * as THREE from 'three';
import { Build, rgb, songthaew, car, pickup, tuktuk, axle, roadWheel, HINGE, FORK } from './models.js';
import { BIKES, HEAD, bikeBody, bikeFork, bikeWheel, bikeRider, bikeStill, bikeFar } from './bikes.js';
import { teach } from './lang.js';
import { PLAIN } from './look.js';
teach({ 'Your bike': 'รถของคุณ' });
// The paint of each kind in traffic, the usual one first and the ones often seen before the rare ones. Scooters: the paint and the rider's shirt. Songthaews: red ones drive around the city, yellow, white and blue ones out to the districts.
const PAINT = {
  0: [['#b3131a', '#8e0f15'], ['#dca11c', '#b17c12'], ['#eceae2', '#cfccc2'], ['#2a5fa5', '#1d467e']], 4: [['#1f6fb0', '#f2c14e'], ['#2c8054', '#f2c14e'], ['#a8242c', '#efe3c6'], ['#5b4596', '#e9b9d0']],
  1: [['#2f6fb0', '#e8e3d8'], ['#eceae2', '#b8452f'], ['#1b1c22', '#6f9bb8'], ['#6d4a9c', '#f2d38a']], 2: [['#c8322b', '#f2c14e'], ['#1b1c22', '#e7e4da'], ['#2f8a66', '#e89aa8']], 5: [['#f0a92b', '#3d6ea8'], ['#e8a0b8', '#33506e'], ['#3f9fb5', '#d9542f']],
  3: [['#c9ced2'], ['#f3f3f0'], ['#3a3e45'], ['#9a1f26'], ['#33527c'], ['#a89270'], ['#1d1e22']], 6: [['#8d959d'], ['#f3f3f0'], ['#2f3238'], ['#b4541f'], ['#2f4a70'], ['#7d1a20']],
};
export const tones = k => PAINT[k]?.length || 1, paintOf = (k, n) => (PAINT[k]?.[n] || PAINT[k]?.[0])?.[0]; // how many paints there are, and which one that is
export function painted(g, k, n) { // the same shape in another paint: only its colours are new
  const to = PAINT[k]?.[n], from = PAINT[k]?.[0]; if (!n || !to) return g; const c = g.attributes.color.array.slice(), A = from.map(rgb), B = to.map(rgb), o = new THREE.BufferGeometry();
  for (let i = 0; i < c.length; i += 3) for (let j = 0; j < A.length; j++) { const a = A[j]; if (Math.abs(c[i] - a[0]) + Math.abs(c[i + 1] - a[1]) + Math.abs(c[i + 2] - a[2]) < 1e-5) { c.set(B[j], i); break; } }
  for (const a of ['position', 'normal', 'uv']) o.setAttribute(a, g.attributes[a]); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; return o;
}
const RIDER = k => ({ ...PLAIN, shirt: PAINT[k][0][1], hatCol: '#e8e3d8', hat: k === 1 ? 1 : k === 2 ? 0 : 2, bag: 0 }), moped = k => b => { bikeStill(b, 0, paintOf(k)); bikeRider(b, 0, RIDER(k), !b.fine); }; // the scooters in traffic
export const far = k => k === OWN || !RIDES[k].two ? null : b => distant(b, 0, paintOf(k), RIDER(k));
export const OWN = 7, build = [b => songthaew(b), moped(1), moped(2), b => car(b, paintOf(3)), b => tuktuk(b), moped(5), b => pickup(b, paintOf(6))]; // by kind: the whole vehicle with its driver, for traffic
// ---- from far away: a handful of plain blocks in the right colours. A scooter then takes about 200 triangles instead of 9,700
export const pack = L => L.bag === 1 ? '#8a5a35' : L.bag === 2 ? '#23242a' : L.second;
const BALL = new THREE.IcosahedronGeometry(1, 1);
export function sitter(b, L) { b.box(L.trousers, 0, .7, .02, .4, .24, .5); b.box(L.shirt, 0, .88, -.2, .44, .56, .3); if (L.bag) b.box(pack(L), 0, .95, -.44, .32, .46, .22); b.box(L.shirt, 0, 1.08, .12, .62, .12, .5); b.add(BALL, L.hatCol, 0, 1.6, -.13, .18, .18, .19); } // somebody sitting, seen from further off
export const distant = (b, n, col, L) => bikeFar(b, n, col, b => sitter(b, L)); // a motorbike (n: its number in bikes.js) with its rider
// By kind. len, wide: half the length and width, for collisions. seat: the hips of who sits in it. stand: where one stands to get in (x: plus is left). either: one can get on from both sides.
const TWO = { name: 'Scooter', two: true, len: .98, wide: .32, tall: 1.78, engine: 'scooter', seat: { x: 0, y: .92, z: -.2 }, stand: { x: .62, z: -.1 }, either: true }, FOUR = { name: 'Car', two: false, len: 2.13, wide: .88, tall: 1.5, engine: 'car', seat: { x: -.36, y: .62, z: -.05 }, stand: { x: -1.32, z: -.12 }, either: false };
export const RIDES = [
  { name: 'Songthaew', two: false, len: 2.72, wide: .92, tall: 2.46, engine: 'diesel', seat: { x: -.38, y: .98, z: .74 }, stand: { x: -1.34, z: .5 }, either: false }, TWO, TWO, FOUR,
  { name: 'Tuk-tuk', two: false, len: 1.5, wide: .73, tall: 2.06, engine: 'tuktuk', seat: { x: 0, y: .92, z: .08 }, stand: { x: .98, z: .3 }, either: true }, TWO,
  { name: 'Pickup', two: false, len: 2.57, wide: .94, tall: 1.8, engine: 'diesel', seat: { x: -.39, y: .8, z: .24 }, stand: { x: -1.38, z: .3 }, either: false }, { ...TWO, name: 'Your bike' },
];
// Springs and wheels. shade: the dark patch below, as in traffic. roll, dip: how far the body leans for each m/s2 to the side, forwards or back; k, c: how stiff the springs are and how soon they settle; front, back: [x, z] of the wheels, r, w: their size.
const FRAME = {
  0: { shade: [2.7, 6.27], roll: .019, dip: .0095, k: 52, c: 6, shake: .003, front: [.76, 1.55], back: [.76, -1.75], r: .37, w: .23 }, 3: { shade: [2.6, 4.91], roll: .0115, dip: .0068, k: 95, c: 10.5, shake: 0, front: [.77, 1.35], back: [.77, -1.3], r: .33, w: .21 }, 4: { shade: [1.84, 3.48], roll: .013, dip: .008, k: 115, c: 9, shake: .0035, front: [0, 1.1], back: [.62, -.95], r: .28, w: .22 },
  6: { shade: [2.75, 5.95], roll: .0165, dip: .0088, k: 62, c: 7.5, shake: .0022, front: [.8, 1.62], back: [.8, -1.6], r: .38, w: .24 },
}; FRAME[7] = { shade: [.62, 2] }; FRAME[1] = FRAME[2] = FRAME[5] = { shade: [.95, 2.3] };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, axis = new THREE.Vector3(), foot = new THREE.Vector3(), TIP = 4.2; // TIP: sideways m/s2 at which the tuk-tuk lifts a wheel
const made = new Map(), shape = (key, f) => { if (!made.has(key)) { const b = new Build(true); f(b); made.set(key, b.geo()); } return made.get(key); }; // vehicles of one kind share their shapes
const mine = new Map(), share = (key, f) => { let p = mine.get(key); if (!p) { const b = new Build(true); f(b); mine.set(key, p = { key, geo: b.geo(), n: 0 }); } p.n++; return p; }, left = p => { if (p && !--p.n) { p.geo.dispose(); mine.delete(p.key); } }; // what the player chose: made once for each look, and gone when nothing uses it any more
const sitting = (three, look, n = 0) => share([three, n, JSON.stringify(look)].join(), b => three ? tuktuk(b, 'driver', look) : bikeRider(b, n, look));

function melt(root) { // everything visible below root as one shape, the way it stands now
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), out = { position: [], normal: [], color: [], uv: [] }; root.traverseVisible(m => { if (!m.isMesh || m.userData.under) return; const g = m.geometry.clone().applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld)); for (const n in out) out[n].push(g.attributes[n].array); g.dispose(); });
  const g = new THREE.BufferGeometry(); for (const n in out) { const all = new Float32Array(out[n].reduce((s, a) => s + a.length, 0)); let i = 0; for (const a of out[n]) { all.set(a, i); i += a.length; } g.setAttribute(n, new THREE.BufferAttribute(all, n === 'uv' ? 2 : 3)); } return g;
}

class Ride { // besides what crash.js uses: seat and stand, in its own frame (x: plus is left), and air: how far the tuk-tuk has tipped, 0 when all its wheels are down
  constructor(kind, o) { // o: {scene, mat, look, tone: which paint, under(w, l), calm}
    const K = RIDES[kind]; Object.assign(this, K, { seat: { ...K.seat }, stand: { ...K.stand }, kind, o, look: o.look, x: 0, y: 0, z: 0, h: 0, smoke: 0, air: 0, prop: 0, time: Math.random() * 9 }); this.f = FRAME[kind]; this.q = { roll: 0, vr: 0, dip: 0, vd: 0, up: 0, vu: 0, lift: 0, vl: 0 };
    const root = this.root = new THREE.Group(), all = this.all = new THREE.Group(), tilt = this.tilt = new THREE.Group(), front = this.front = new THREE.Group(); root.rotation.order = 'YXZ'; const piece = (geo, to) => { const m = new THREE.Mesh(geo, o.mat); m.castShadow = true; to.add(m); return m; };
    if (this.two) { // the same pieces as crash.js expects: tilt, front, w1, w2, rider
      const n = this.model = kind === OWN ? o.look.bike : 0, B = this.make = BIKES[n], col = kind === OWN ? o.look.scooter : paintOf(kind, o.tone), id = 'bike' + n + col; if (kind === OWN) { this.len = B.len; this.wide = B.wide; this.engine = B.engine; if (B.sit) this.seat = { x: 0, y: B.sit.hip[0], z: B.sit.hip[1] }; }
      const hull = share(id, b => bikeBody(b, n, col)), turns = share(id + 'fork', b => bikeFork(b, n, col)); this.uses = [hull, turns]; piece(hull.geo, tilt); this.who = sitting(false, o.look, n); this.rider = piece(this.who.geo, tilt); front.position.set(0, 0, HEAD); piece(turns.geo, front).position.z = -HEAD;
      this.w1 = piece(shape('wheel' + n, b => bikeWheel(b, n, 0)), front); this.w1.position.set(0, B.front.r, B.front.z - HEAD); this.w2 = piece(shape('back' + n, b => bikeWheel(b, n, 1)), tilt); this.w2.position.set(0, B.back.r, B.back.z); tilt.add(front); all.add(tilt);
      this.leg = piece(shape('stand', b => b.bar('#8d939c', [.08, .3, -.12], [.26, .035, -.02], .013)), tilt); this.leg.visible = false;
    } else {
      const { front: [fx, fz], back: [bx, bz], r, w } = this.f, make = [songthaew, 0, 0, car, tuktuk, 0, pickup][kind], usual = p => shape(kind + p, b => kind === 3 || kind === 6 ? make(b, paintOf(kind), p) : make(b, p)), part = p => { const key = kind + p + '/' + (o.tone || 0); if (!made.has(key)) made.set(key, painted(usual(p), kind, o.tone)); return made.get(key); }; this.shell = piece(part(kind === 4 ? 'body' : 'shut'), tilt); this.w2 = piece(shape(kind + 'back', b => axle(b, bx, r, w)), all); this.w2.position.set(0, r, bz);
      if (kind === 4) { // the column leans back, so the wheel and the handlebar turn about a slanted line
        const rake = new THREE.Group(), back = new THREE.Group(); rake.position.set(0, FORK.y, FORK.z); rake.rotation.x = FORK.rake; back.rotation.x = -FORK.rake; rake.add(front); front.add(back); piece(part('fork'), back); this.w1 = piece(shape('4front', b => roadWheel(b, 2, r, .16)), back); all.add(rake); this.who = sitting(true, o.look); this.rider = piece(this.who.geo, tilt);
      } else {
        this.w1 = new THREE.Group(); this.fronts = [1, -1].map(s => { const m = piece(shape(kind + 'front' + s, b => roadWheel(b, s, r, w)), all); m.position.set(s * fx, r, fz); m.rotation.order = 'YXZ'; return m; }); this.rider = new THREE.Group(); const [X, Z] = HINGE[make.name]; this.open = () => { this.hull = piece(part('body'), tilt); this.leaf = piece(part('door'), tilt); this.leaf.position.set(X, 0, Z); }; // made when it is opened for the first time
      } all.add(tilt);
    }
    this.rider.visible = false; const dark = o.under?.(...this.f.shade); if (dark) { dark.userData.under = true; root.add(dark); } root.add(all); o.scene.add(root);
  }
  place(x, y, z, h, pitch = 0) { this.x = x; this.y = y; this.z = z; this.h = h; this.root.position.set(x, y, z); this.root.rotation.set(pitch, h, 0); } // pitch: minus is uphill
  move(dt, { v = 0, steer = 0, lean = 0, side = 0, push = 0 } = {}) { // steer, lean, side: plus is to the right
    this.parked = false; this.wake(); const turn = v * dt / (this.two ? this.make.front.r : this.f.r); this.prop *= Math.exp(-9 * dt); this.w1.rotation.x += turn; this.w2.rotation.x += this.two ? v * dt / this.make.back.r : turn; if (this.leg && this.prop < .5) this.leg.visible = false; if (this.two) { this.tilt.rotation.z = lean - .13 * this.prop; this.front.rotation.y = .38 * this.prop - steer; return; } // up from its stand
    const { f, q, o } = this, soft = o.calm ? .5 : 1; dt = Math.min(dt, .05); this.time += dt; const spring = (p, s, to, k, c) => { for (let i = 0; i < 2; i++) { q[s] += ((to - q[p]) * k - q[s] * c) * dt / 2; q[p] += q[s] * dt / 2; } }; spring('roll', 'vr', clamp(-side * f.roll, -.13, .13) * soft, f.k, f.c); spring('dip', 'vd', clamp(-push * f.dip, -.035, .058) * soft, f.k, f.c); spring('up', 'vu', 0, f.k * 1.6, f.c * 1.2);
    this.tilt.rotation.set(q.dip, 0, q.roll); this.tilt.position.y = q.up + (o.calm ? 0 : Math.sin(this.time * 27) * f.shake * (Math.abs(v) < 2 ? 1 : .5));
    if (this.fronts) for (const m of this.fronts) m.rotation.set(m.rotation.x + turn, -steer, 0); else this.front.rotation.y = -steer; if (this.kind === 4) this.tip(dt, side);
  }
  tip(dt, side) { // three wheels: cornering too hard lifts the inner back wheel, and it drops with a bump
    const q = this.q, over = Math.abs(side) - TIP, way = q.lift ? Math.sign(q.lift) : Math.sign(side), to = over > 0 && Math.sign(side) === way ? Math.min(.4, .05 + over * .11) : 0; if (!q.lift && !to) { this.air = 0; return; } let a = Math.abs(q.lift); q.vl += ((to - a) * 26 - q.vl * 4.5 - (to ? 0 : 3)) * dt; a += q.vl * dt; if (a <= 0) { if (q.vl < -.3) this.jolt(Math.min(.6, -q.vl * .3)); a = q.vl = 0; } q.lift = a * way; this.air = a;
    foot.set(way * this.f.back[0], 0, this.f.back[1]); axis.set(-foot.x, 0, this.f.front[1] - foot.z).normalize(); this.all.quaternion.setFromAxisAngle(axis, -way * a); this.all.position.copy(foot).sub(foot.applyQuaternion(this.all.quaternion)); // it tips over the line from the front wheel to the outer back one
  }
  jolt(k = .5) { const q = this.q, r = this.o.calm ? .4 : 1; q.vr += (Math.random() < .5 ? -1 : 1) * k * r * .9; q.vd += k * r * .8; q.vu += k * r * .45; }
  door(k) { // 0 closed, 1 wide open
    const on = k > .001 && !!this.open; if (on) { this.wake(); if (!this.leaf) this.open(); } if (!this.leaf) return; this.shell.visible = !on; this.hull.visible = this.leaf.visible = on; this.leaf.rotation.y = on ? Math.min(1, k) * 1.12 : 0; if (!on && this.parked) this.melt();
  }
  sit(on) { if (on) this.wake(); this.rider.visible = !!on; }
  dress(look) { this.look = look; if (!this.who) return; left(this.who); this.who = sitting(!this.two, look, this.model); this.rider.geometry = this.who.geo; }
  rest() { // parked: on its stand, and in one piece until it is needed again
    if (this.parked) return; this.parked = true; this.wake(); this.sit(false); const q = this.q; if (this.two) { this.prop = 1; this.tilt.rotation.z = -.13; this.tilt.position.y = 0; this.front.rotation.y = .38; this.leg.visible = true; } else { for (const n in q) q[n] = 0; this.air = 0; this.tilt.rotation.set(0, 0, 0); this.tilt.position.y = 0; this.all.position.set(0, 0, 0); this.all.quaternion.identity(); }
    if (!this.leaf?.visible) this.melt(); // with its door open it waits until that is closed
  }
  melt() { if (this.still) return; this.still = new THREE.Mesh(melt(this.root), this.o.mat); this.still.castShadow = true; this.all.visible = false; this.root.add(this.still); }
  wake() { if (!this.still) return; this.still.geometry.dispose(); this.root.remove(this.still); this.still = null; this.all.visible = true; }
  gone() { this.wake(); this.root.parent?.remove(this.root); left(this.who); this.uses?.forEach(left); this.who = this.uses = null; } // the shapes stay for the next one of its kind
}
export const makeRide = (kind, o) => new Ride(kind, o);
