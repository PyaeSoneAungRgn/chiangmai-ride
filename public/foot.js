// Naughty mode on foot: the player walks and runs, gets off and into vehicles, and is knocked over by them. It knows the world only through ground() and touch().
import { Figure, HIP, STAND, DAZED, SPRAWL } from './figure.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), smooth = (a, b, v) => ease(clamp((v - a) / (b - a), 0, 1)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), HALF = Math.PI / 2;
const WALK = 1.8, RUN = 5.4, BACK = 1.3, WIDE = .28, RISE = .45, G = 11, STRUCK = 2.3; // metres a second; how wide a person is; the highest step up; from which speed a vehicle knocks somebody over
const BAR = [-1.0, .12, .3, 0], HANG = [0, .1, .12, 0]; // where the hands are: [shoulder, out, elbow, turned in]
const flat = f => [...f.hips, f.yaw || 0, f.lean || 0, f.chest || 0, f.side || 0, ...f.R, ...f.L, ...(f.r || HANG), ...(f.l || HANG)];
function between(F, k) { // the pose at k of a film made of a few key frames, moving smoothly through all of them
  let i = 0; while (i < F.length - 2 && F[i + 1].k < k) i++; const A = F[i], B = F[i + 1], d = B.k - A.k, u = clamp((k - A.k) / d, 0, 1), Z = F[i - 1], C = F[i + 2], u2 = u * u, u3 = u2 * u;
  return A.v.map((a, n) => { const b = B.v[n], s = Z ? (b - Z.v[n]) / (B.k - Z.k) * d : 0, e = C ? (C.v[n] - a) / (C.k - A.k) * d : 0; return a * (2 * u3 - 3 * u2 + 1) + s * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + e * (u3 - u2); });
}
const film = L => L.map(([k, f]) => ({ k, v: flat(f) }));
function offScooter({ seat: s, stand: d }) { // from the seat to standing on the left: one foot down, the other leg over the back
  return film([[0, { hips: [s.x, s.y, s.z], chest: .06, R: [-.14, .36, .3], L: [.14, .36, .3], r: BAR, l: BAR }],
    [.2, { hips: [.09, s.y + .01, s.z], chest: .12, side: -.05, R: [-.15, .37, .24], L: [.38, 0, .04], r: BAR, l: BAR }],
    [.42, { hips: [.22, .93, s.z + .02], chest: .42, side: -.1, R: [-.13, .84, -.66], L: [.38, 0, .04], r: [-1.05, .05, .15, 0], l: [-.95, .2, .25, 0] }],
    [.58, { hips: [.3, .92, s.z + .04], chest: .46, side: -.08, R: [.1, 1.08, -.86], L: [.39, 0, .04], r: [-1.0, 0, .2, 0], l: [-.8, .2, .3, 0] }],
    [.78, { hips: [mix(.3, d.x, .55), .89, mix(s.z, d.z, .5)], chest: .22, side: 0, R: [.42, .42, -.52], L: [.46, .05, .02], r: [-.5, .2, .35, 0], l: [-.2, .25, .3, 0] }],
    [1, { hips: [d.x, HIP, d.z], chest: .03, R: [d.x - .11, 0, d.z - .03], L: [d.x + .11, 0, d.z + .03] }]]);
}
const LEAF = { 0: [-.853, 1.3, .77], 3: [-.874, .614, .91], 6: [-.874, .614, .91] }; // vehicles with a door for the driver, by kind: where it hangs (x, z) and how long it is
const beside = r => { const l = LEAF[r.kind]; return l ? { x: r.stand.x, z: Math.min(r.stand.z, l[1] - Math.sqrt(Math.max(.1, (l[2] + .25) ** 2 - (r.stand.x - l[0]) ** 2))) } : r.stand; }; // where one stands without being in the way of the door
function outOfCar({ seat: s, stand: d, wide, kind }) { // turns to the door, feet out, ducks under the roof, stands up, turns along the vehicle and pushes the door shut with the left hand. Written for the door on the right
  const X = -wide, y = s.y, z = s.z, q = d.z, low = Math.max(.3, y - .34), m = mix(z, q, .35), n = mix(z, q, .75), f = z + (kind ? .34 : .16); return film([[0, { hips: [s.x, y, z], chest: .05, R: [s.x - .1, low, f], L: [s.x + .1, low, f], r: [-1.1, .1, .5, 0], l: [-1.1, .1, .5, 0] }],
    [.22, { hips: [mix(s.x, X, .45), y + .02, z], yaw: -1.1, chest: .3, R: [mix(s.x, X, .95), low + .06, z + .1], L: [mix(s.x, X, .75), low + .06, z + .32], r: [-.7, .3, .5, 0], l: [-.8, .02, 1, .2] }],
    [.42, { hips: [X + .12, y, m], yaw: -HALF, chest: .62, R: [X - .32, .02, m - .12], L: [X - .3, .02, m + .12], r: [-.6, .45, .5, 0], l: [-.8, .02, .9, .25] }],
    [.62, { hips: [mix(X, d.x, .55), mix(y, HIP, .72), n], yaw: -1.2, chest: .34, R: [X - .36, 0, n - .12], L: [X - .3, .05, n + .13], r: [-.2, .35, .45, 0], l: [-.75, .03, .8, .2] }],
    [.8, { hips: [d.x, HIP - .02, q], yaw: -.2, chest: .1, R: [d.x - .13, 0, q - .06], L: [d.x + .1, .02, q + .08], r: [-.05, .16, .2, 0], l: [-.85, -.02, .45, 0] }],
    [.92, { hips: [d.x, HIP - .01, q], yaw: 0, chest: .08, R: [d.x - .12, 0, q - .04], L: [d.x + .11, 0, q + .05], r: [0, .12, .15, 0], l: [-.75, .3, .3, 0] }],
    [1, { hips: [d.x, HIP, q], yaw: 0, chest: .03, R: [d.x - .11, 0, q - .03], L: [d.x + .11, 0, q + .03] }]]);
}
const mirror = F => F.map(({ k, v }) => { const [x, y, z, yaw, lean, chest, side, a, b, c, d, e, f, ...h] = v; return { k, v: [-x, y, z, -yaw, lean, chest, -side, -d, e, f, -a, b, c, ...h.slice(4), ...h.slice(0, 4)] }; }); // the same on the other side

export class Walker {
  constructor(o) { // o: {scene, mat, calm, low, sound, bits, light(), ground(x, z, y) -> {y, wet, out}, touch(x, z, y, r) -> {nx, nz, pen, kind, vx, vz} or null, hit(thing, speed) told when a vehicle knocks the player over}
    Object.assign(this, o); this.fig = new Figure(o.mat); this.root = this.fig.root; this.root.visible = false; o.scene.add(this.root); this.on = false; this.act = 'walk'; this.x = this.y = this.z = this.h = this.v = this.t = this.rate = this.held = this.trip = this.vy = this.land = this.push = this.jam = this.press = this.climb = this.drop = 0; this.jump = null; this.focus = { x: 0, y: 0, z: 0, h: 0 }; // for the camera: where the feet are and which way it goes, without the jerks
  }
  get busy() { return this.act !== 'walk'; }
  dress(look) { this.fig.dress(look); }
  still() { this.v = this.pace = this.rate = this.held = this.trip = this.vy = this.land = this.push = this.climb = this.jam = this.press = 0; this.air = false; this.jump = null; }
  stand(x, y, z, h) { this.still(); this.on = true; this.act = 'walk'; this.ride = null; this.root.visible = true; Object.assign(this, { x, y, z, h }); this.free(); Object.assign(this.focus, { x: this.x, y: this.y, z: this.z, h }); this.root.rotation.set(0, h, 0); this.show(this.fig.gait(0, 0)); }
  hide() { this.on = false; this.act = 'walk'; this.ride = null; this.still(); this.root.visible = false; }
  show(up) { this.root.position.set(this.x, this.y + HIP + up, this.z); this.root.rotation.y = this.h; }
  free() { // out of anything solid, up from under the ground, out of the water
    const ok = (x, z) => { const g = this.ground(x, z, this.y); return !g.wet && Math.abs(g.y - this.y) < 1.6 && !this.touch(x, z, g.y, WIDE); }, x0 = this.x, z0 = this.z; for (let k = 0; k < 8; k++) { const c = this.touch(this.x, this.z, this.y, WIDE); if (!c) break; this.x += c.nx * (c.pen + .01); this.z += c.nz * (c.pen + .01); }
    if (!ok(this.x, this.z)) { let done = false; for (let r = .5; r < 9 && !done; r += .5) for (let a = 0; a < 12 && !done; a++) { const x = x0 + Math.sin(a * .5236 + this.h) * r, z = z0 + Math.cos(a * .5236 + this.h) * r; if (ok(x, z)) { this.x = x; this.z = z; done = true; } } }
    this.gy = this.y = this.ground(this.x, this.z, this.y).y; this.dry = { x: this.x, y: this.y, z: this.z };
  }
  spot(r, a, c) { const s = Math.sin(r.h), q = Math.cos(r.h); return { x: r.x + a * q + c * s, z: r.z - a * s + c * q }; } // a place measured from a vehicle: a to its left, c ahead of its middle
  film(r, x) { // getting off or out to the side where x is (plus: left), and in the other order for getting on
    const { seat: s, wide } = r, flip = r.two ? x < 0 : x > 0, d = this.door = { x, z: beside(r).z }, q = { seat: { ...s, x: flip ? -s.x : s.x }, stand: { x: flip ? -x : x, z: d.z }, wide, kind: r.kind }; this.leaf = !!LEAF[r.kind]; const at = this.spot(r, x, d.z), g = this.ground(at.x, at.z, r.y); this.drop = g.wet ? 0 : clamp(g.y - r.y, -.7, .7); const F = (r.two ? offScooter : outOfCar)(q); this.F = flip ? mirror(F) : F;
  }
  room(r, x) { const p = this.spot(r, x, r.stand.z), g = this.ground(p.x, p.z, r.y); return !g.wet && Math.abs(g.y - r.y) < .8 && !this.touch(p.x, p.z, g.y, .18); } // can one stand there
  frame(k, turn = 0) { // shows one moment of getting on or off
    const r = this.ride, [a, b, c, yaw0, lean, chest, side, ...m] = between(this.F, k), yaw = yaw0 + turn, p = this.spot(r, a, c), s = Math.sin(yaw), q = Math.cos(yaw), f = this.fig; this.x = p.x; this.z = p.z; this.h = r.h + yaw; const Y = this.y = r.y + this.drop * smooth(.3, .8, k); this.root.position.set(p.x, Y + b, p.z); this.root.rotation.set(lean, this.h, side); f.chest(chest);
    for (const i of [0, 1]) { const [x, y, z] = m.slice(i * 3, i * 3 + 3), u = x - a, w = z - c; f.foot(i, u * q - w * s, y - b - .012, u * s + w * q); f.hand(i, ...m.slice(6 + i * 4, 10 + i * 4)); }
  }
  leave(r) { // from the seat to standing beside the vehicle
    this.still(); this.on = true; this.act = 'off'; this.t = this.at = 0; this.shut = false; this.ride = r; this.film(r, this.room(r, r.stand.x) || !this.room(r, -r.stand.x) ? r.stand.x : -r.stand.x); this.root.visible = true; r.sit?.(false); this.y = this.gy = r.y; this.dry = null; Object.assign(this.focus, { x: r.x, y: r.y, z: r.z, h: r.h }); this.frame(0); if (this.leaf) { this.root.visible = false; this.sound?.door?.(true); }
  }
  enter(r) { // walks round to the right place beside the vehicle, then gets on or in
    if (!this.on) { const p = this.spot(r, r.stand.x, r.stand.z); this.stand(p.x, r.y, p.z, r.h); } const v = this.v; this.still(); this.v = Math.max(0, v); this.act = 'on'; this.t = 0; this.ride = r; const left = (this.x - r.x) * Math.cos(r.h) - (this.z - r.z) * Math.sin(r.h); this.film(r, r.either && left * r.stand.x < 0 && this.room(r, -r.stand.x) ? -r.stand.x : r.stand.x); this.way = this.around(r); this.at = null; let d = 0, p = this; for (const w of this.way) { const q = this.spot(r, ...w); d += Math.hypot(q.x - p.x, q.z - p.z); p = q; } this.quick = clamp(d / .55, 2.2, 6);
  }
  around(r) { // the shortest way on foot to the place where one gets in, never through the vehicle
    const s = Math.sin(r.h), q = Math.cos(r.h), dx = this.x - r.x, dz = this.z - r.z, A = [dx * q - dz * s, dx * s + dz * q], B = [this.door.x, this.door.z], W = Math.min(r.wide + .32, Math.abs(B[0]) + .05), L = r.len + .34, C = [[W, L], [W, -L], [-W, L], [-W, -L]];
    const clear = (a, b) => { let t0 = 0, t1 = 1; for (const [i, h] of [[0, W - .06], [1, L - .06]]) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (Math.abs(a[i]) >= h) return true; continue; } const u = (-h - a[i]) / d, v = (h - a[i]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 >= t1; }, far = P => P.reduce((n, p, i) => i ? n + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0, 0);
    let best = null; for (const P of [[], ...C.map(c => [c]), ...C.flatMap(c => C.filter(d => d !== c).map(d => [c, d]))]) { const T = [A, ...P, B]; let ok = true; for (let i = 1; i < T.length && ok; i++) ok = clear(T[i - 1], T[i]) || i === T.length - 1 && Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]) < .5; const n = far(T); if (ok && (!best || n < best.n)) best = { n, P: [...P, B] }; }
    return best ? best.P : [B];
  }
  knock({ nx, nz, hard = 5, vx = 0, vz = 0 }) { // hit by something that moves at vx, vz; nx, nz points from it to the player. Returns whether it counts
    if (!this.on || this.act !== 'walk') return false; let a = vx * .82 + nx * hard * .28, b = vz * .82 + nz * hard * .28; const s = Math.hypot(a, b) || .01, m = clamp(s, 2.2, this.calm ? 5 : 8.5); a *= m / s; b *= m / s; const to = Math.atan2(a, b), ahead = Math.cos(to - this.h) > 0, few = this.calm ? 6 : this.low ? 10 : 18;
    this.act = 'fall'; this.t = this.trip = 0; this.jump = null; this.air = false; this.f = { vx: a, vz: b, vy: this.calm ? 1.6 : 2.3 + Math.min(2.4, hard * .17), y: this.y + HIP, pitch: 0, turn: (ahead ? 1 : -1) * (this.calm ? 2.2 : 3.4 + Math.min(4.6, hard * .3)), yaw: this.h, to: ahead ? to : to + Math.PI, lie: 0, quiet: 0, down: false, up: -1 }; this.sound?.thud?.(Math.min(1, .35 + hard * .05)); this.bits?.burst('dust', few, this.x, this.y + .3, this.z, a * .3, .8, b * .3, 1.2, this.light?.() ?? 1); return true;
  }
  step(dt, i = {}) { // every picture. Returns 'off', 'on' or 'up' when that movement has just ended
    if (!this.on) return; this.t += dt; let done; if (this.act === 'walk') this.walk(dt, i); else if (this.act === 'off') done = this.getOff(dt, i); else if (this.act === 'on') done = this.getOn(dt, i); if (this.act === 'fall') done = this.fall(dt, i) || done;
    const f = this.focus, slow = this.act === 'walk' ? 14 : this.act === 'fall' ? 4.5 : 7, k = 1 - Math.exp(-slow * dt), n = 1 - Math.exp(-Math.min(slow, 8) * dt); f.x += (this.x - f.x) * k; f.z += (this.z - f.z) * k; f.y += (this.y - f.y) * n; f.h = wrap(f.h + wrap((this.act === 'walk' ? this.h : this.ride?.h ?? this.h) - f.h) * k); return done;
  }
  // ---- walking
  walk(dt, { go = 0, turn = 0 }) {
    if (this.jump) return this.over(dt); if (this.trip > 0) { this.trip -= dt; go = 0; turn *= .4; }
    this.held = go > 0 ? this.held + dt : 0; const want = go > 0 ? go * mix(WALK, RUN, smooth(.28, 1.15, this.held)) : go < 0 && this.v < .5 ? go * BACK : 0; if (this.vy >= 0 && !this.air) this.v += clamp(want - this.v, -15 * dt, 13 * dt);
    this.rate += (turn * mix(3.3, 1.9, Math.min(1, Math.abs(this.v) / RUN)) - this.rate) * (1 - Math.exp(-15 * dt)); this.h = wrap(this.h - this.rate * dt);
    const x0 = this.x, z0 = this.z, s = Math.sin(this.h), c = Math.cos(this.h), far = this.v * dt, n = Math.max(1, Math.ceil(Math.abs(far) / .12)); this.bank = this.rail = false; this.face = 1e9; this.bend = 0; this.go1 = go; for (let k = 0; k < n; k++) this.go(s * far / n, c * far / n);
    if (this.solid(s, c, dt)) return; if (this.bend && go > 0 && this.trip <= 0 && turn * this.bend <= 0) this.h = wrap(this.h + this.bend * dt); /* walking on against something slanted, one turns along it */ const g = this.ground(this.x, this.z, this.y); if (g.wet) { this.x = x0; this.z = z0; this.v *= .8; } else this.gy = g.y; const moved = dt > 0 ? ((this.x - x0) * s + (this.z - z0) * c) / dt : 0; if (this.trip <= 0) { if (this.v > moved + .7) this.v = Math.max(moved + .7, this.v - 22 * dt); else if (this.v < moved - .7) this.v = Math.min(0, moved - .7); }
    if (this.rail && go > 0) { if ((this.press += dt) > .22 && this.vault()) return; } else this.press = 0;
    if (this.bank && go > 0 && this.face - this.gy < 2.6) { if ((this.push += dt) > .5) this.climb = .5; } else if (this.climb <= 0) this.push = 0; if (this.climb > 0) { this.climb -= dt; this.v = Math.min(this.v, 1); if (this.bank) this.y = Math.min(this.y + 1.7 * dt, this.face); } // pushing on against a steep bank, one climbs it slowly, so nobody is ever stuck in a ditch
    if (this.climb > 0 && this.y > this.gy) this.air = false; else if (this.y - this.gy > .4 || this.air) { this.air = true; this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= this.gy) { this.y = this.gy; this.land = Math.min(1, -this.vy / 7); if (this.vy < -2.5) this.sound?.thud?.(Math.min(.5, -this.vy * .06)); this.vy = 0; this.air = false; } } else this.y += (this.gy - this.y) * (1 - Math.exp(-(this.y > this.gy ? 25 : 17) * dt));
    if (!this.air && !this.jam) this.dry = { x: this.x, y: this.gy, z: this.z }; this.pace = (this.pace || 0) + (moved - (this.pace || 0)) * (1 - Math.exp(-22 * dt)); this.land *= Math.exp(-7 * dt); const f = this.fig, up = f.gait(dt, this.air ? 0 : this.pace, this.rate, this.land * .2 + (this.climb > 0 ? .12 : 0)); this.root.rotation.z += (clamp(this.rate * this.pace * .022, -.2, .2) - this.root.rotation.z) * (1 - Math.exp(-8 * dt)); if (f.tap && !this.air) this.sound?.footstep?.(this.pace > 3);
    if (this.trip > 0) { const e = Math.sin(Math.PI * clamp(this.trip / .45, 0, 1)); f.chest(-.32 * e, 0, 0); for (const i of [0, 1]) f.hand(i, -1.5 * e, .1 + .35 * e, .12 + .9 * e); } if (this.climb > 0) { const e = Math.min(1, this.climb * 3); f.chest(.45 * e); for (const i of [0, 1]) f.hand(i, -1.5 * e + Math.sin(this.t * 9 + i * Math.PI) * .4 * e, .15, .5); } if (this.air) for (const i of [0, 1]) f.hand(i, -.6, .9, .5); this.show(up);
  }
  vault() { // over a crash barrier, when there is firm ground behind it
    const q = this.rail, x = this.x - q.nx * 1.15, z = this.z - q.nz * 1.15, g = this.ground(x, z, this.y); if (g.wet || Math.abs(g.y - this.y + .5) > 1.4 || this.touch(x, z, g.y, WIDE)) return false; this.jump = { k: 0, x0: this.x, z0: this.z, y0: this.y, x1: x, z1: z, y1: g.y }; this.press = this.v = this.trip = 0; return true;
  }
  over(dt) {
    const o = this.jump, f = this.fig, k = o.k = Math.min(1, o.k + dt / .66), e = ease(k), up = Math.sin(Math.PI * k), hips = HIP + .34 * up - .2 * Math.sin(Math.PI * clamp((k - .72) / .28, 0, 1)); this.x = mix(o.x0, o.x1, e); this.z = mix(o.z0, o.z1, e); this.y = mix(o.y0, o.y1, e); this.root.position.set(this.x, this.y + hips, this.z); this.root.rotation.set(.12 * up, this.h, -.3 * up); f.chest(.35 * up);
    for (const i of [0, 1]) { const w = Math.sin(Math.PI * clamp(k * 1.25 - (i ? 0 : .2), 0, 1)); f.foot(i, (i ? 1 : -1) * .11 + .24 * w, .72 * w - hips - .012, .18 * w); } f.hand(0, -.8 * up, .25 * up + .1, .2, 0); f.hand(1, -.5 * up, .1 + .9 * up, .3, 0); if (k < 1) return; this.jump = null; this.gy = this.y; this.v = WALK * .8; this.root.rotation.set(0, this.h, 0); this.sound?.footstep?.(true);
  }
  under(x, z) { const g = this.ground(x, z, this.y); return g.wet ? this.gy : g.y; }
  go(dx, dz) { // one small step: straight on, or along whatever is in the way: water, or a bank too steep to step up. Against something square in front one stays where one is
    const l = Math.hypot(dx, dz); if (l < 1e-6) return; const most = RISE + (this.climb > 0 ? Math.max(0, this.y - this.gy) : 0), free = a => { const q = Math.cos(a), s = Math.sin(a), g = this.ground(this.x + (dx * q + dz * s) / l * .3, this.z + (dz * q - dx * s) / l * .3, this.y); if (g.wet) return false; if (g.y - this.gy <= most) return true; this.bank = true; if (!a) this.face = g.y; return false; };
    let a = 0; if (!free(0)) { for (const w of [.55, 1.05]) { const L = free(w), R = free(-w); if (L !== R) { a = L ? w : -w; break; } if (L) return; } if (!a) return; this.v *= 1 - .02 * Math.abs(a); this.bend = Math.sign(a) * 2; } const q = Math.cos(a), s = Math.sin(a); this.x += (dx * q + dz * s) * q; this.z += (dz * q - dx * s) * q;
  }
  solid(s, c, dt) { // pushed out of whatever one stands in. True when that was a vehicle that knocked the player over
    let deep = 0; for (let k = 0; k < 5; k++) {
      const q = this.touch(this.x, this.z, this.y, WIDE); deep = q ? q.pen : 0; if (deep < 1e-4) break; const its = (q.vx || 0) * q.nx + (q.vz || 0) * q.nz, own = this.v * (s * q.nx + c * q.nz); if (its > STRUCK && its - own > STRUCK && this.knock({ ...q, hard: its - own })) { this.hit?.(q, its - own); return true; }
      if (-own > 3.2 && this.trip <= 0) { this.trip = .45; this.v = -1.1; this.held = 0; this.sound?.thud?.(.22); } // ran into something: a short stumble
      if (q.kind === 'rail' && this.go1 > 0 && s * q.nx + c * q.nz < -.55) this.rail = q;
      const by = deep > .6 ? .12 : deep + .002, x = this.x + q.nx * by, z = this.z + q.nz * by, along = c * q.nx - s * q.nz; if (this.ground(x, z, this.y).wet) break; this.x = x; this.z = z; if (own < 0 && Math.abs(along) > .3) this.bend = along * 2.6; if (deep > .6) break;
    }
    if (deep < .08) this.jam = 0; else if ((this.jam += dt) > .4) { this.jam = 0; this.free(); } return false; // wedged between things: to the nearest place with room
  }
  // ---- getting off and on
  getOff(dt, { hurry, go = 0 }) {
    const r = this.ride, T = r.two ? .86 : this.leaf ? 1 : .85, k = this.at = Math.min(1, (this.at || 0) + dt / T * (hurry || go > 0 ? 1.35 : 1)); if (this.leaf) { const open = k < .5 ? ease(clamp(k / .16, 0, 1)) : 1 - ease(clamp((k - .74) / .2, 0, 1)); r.door?.(open); this.root.visible = k > .03; if (k >= .92 && !this.shut) { this.shut = true; this.sound?.door?.(false); } }
    this.frame(this.leaf ? clamp((k - .1) / .9, 0, 1) : k); if (k < 1) return; this.act = 'walk'; this.ride = null; this.still(); this.gy = this.y; this.h = wrap(r.h); this.fig.big = 0; this.fig.view = this.fig.aim = 0; if (this.touch(this.x, this.z, this.y, WIDE - .06) || this.ground(this.x, this.z, this.y).wet) this.free(); return 'off';
  }
  getOn(dt, { hurry }) {
    const r = this.ride; if (this.at === null) { // on the way to the door
      let left = Math.max(2.2, this.quick * (hurry ? 1.4 : 1)) * dt, q; this.v = left / dt; while (this.way[0]) { q = this.spot(r, ...this.way[0]); const dx = q.x - this.x, dz = q.z - this.z, d = Math.hypot(dx, dz); if (d > .02) { const to = Math.atan2(dx, dz); this.h += clamp(wrap(to - this.h), -11 * dt, 11 * dt); } if (d > left) { this.x += dx / d * left; this.z += dz / d * left; break; } this.x = q.x; this.z = q.z; left -= d; this.way.shift(); }
      this.gy = this.under(this.x, this.z); this.y += (this.gy - this.y) * (1 - Math.exp(-14 * dt)); this.root.rotation.z *= Math.exp(-9 * dt); const up = this.fig.gait(dt, this.v, 0); if (this.fig.tap) this.sound?.footstep?.(this.v > 3); this.show(up); if (this.way.length) return; this.at = 0; this.twist = wrap(this.h - r.h); this.v = 0; this.shut = false; if (this.leaf) this.sound?.door?.(true); return;
    }
    const k = this.at = Math.min(1, this.at + dt / (r.two ? .68 : this.leaf ? .92 : .72) * (hurry ? 1.35 : 1)); if (this.leaf) { r.door?.(k < .5 ? ease(clamp((k - .06) / .2, 0, 1)) : 1 - ease(clamp((k - .8) / .2, 0, 1))); if (k > .95 && !this.shut) { this.shut = true; this.sound?.door?.(false); } }
    this.frame(1 - (this.leaf ? clamp(k / .84, 0, 1) : k), this.twist * (1 - ease(clamp(k / .4, 0, 1)))); if (this.leaf) this.root.visible = k < .97; if (k < 1) return; r.sit?.(true); this.hide(); return 'on';
  }
  // ---- knocked over
  fall(dt, { hurry }) {
    const f = this.f, fig = this.fig, R = this.root.rotation; if (f.up < 0) {
      const far = Math.hypot(f.vx, f.vz) * dt, n = Math.max(1, Math.ceil(far / .15)), t = dt / n; for (let k = 0; k < n; k++) this.slide(f, t); f.yaw += wrap(f.to - f.yaw) * (1 - Math.exp(-9 * dt)); if (f.down) { const rest = Math.round((f.pitch - HALF) / Math.PI) * Math.PI + HALF; f.pitch += (rest - f.pitch) * (1 - Math.exp(-9 * dt)); f.turn *= Math.exp(-6 * dt); f.lie = Math.min(1, f.lie + dt * 3); } f.pitch += f.turn * dt * (f.down ? .3 : 1);
      fig.pose(f.down ? DAZED : STAND, f.down ? SPRAWL : DAZED, ease(clamp(f.down ? f.lie : this.t * 5, 0, 1)), this.calm ? 0 : Math.sin(this.t * 18) * .5 * (1 - f.lie)); this.y += (f.g - this.y) * (1 - Math.exp(-10 * dt)); this.root.position.set(this.x, f.y, this.z); R.set(f.pitch, f.yaw, 0);
      if (f.down && Math.hypot(f.vx, f.vz) < .3) f.quiet += dt; if (f.quiet > (this.calm ? .25 : .38) || this.t > 4 || hurry && f.down && this.t > .7) { f.up = 0; f.p0 = wrap(f.pitch); f.y0 = f.y; f.x0 = this.x; f.z0 = this.z; const back = this.wetHere && this.dry; f.x1 = back ? back.x : this.x; f.z1 = back ? back.z : this.z; if (back) this.y = back.y; } return;
    }
    f.up += dt * (hurry ? 1.7 : 1); const k = clamp(f.up / .95, 0, 1), face = f.p0 > 0, e = ease(clamp(k / .55, 0, 1)), s = ease(clamp((k - .4) / .6, 0, 1)); this.x = mix(f.x0, f.x1, e); this.z = mix(f.z0, f.z1, e); if (f.x1 !== f.x0) this.gy = this.under(this.x, this.z); // first onto the feet, squatting, then up
    const hips = mix(mix(f.y0 - this.y, .36, e), HIP, s), pitch = mix(mix(f.p0, face ? .55 : -.15, e), 0, s); this.root.position.set(this.x, this.y + hips, this.z); R.set(pitch, f.yaw + wrap(this.h - f.yaw) * s, 0); fig.chest((face ? .25 : .55) * Math.sin(Math.PI * clamp(k * 1.1, 0, 1)), 0, 0); const w = 1 - ease(clamp(k / .4, 0, 1)); for (const i of [0, 1]) { fig.foot(i, (i ? 1 : -1) * mix(.17, .12, s), -hips - .012, mix(face ? .02 : .26, i ? .03 : -.03, s)); const l = fig.leg[i].rotation, n = fig.shin[i].rotation, o = i ? 1 : -1; l.x = mix(l.x, SPRAWL[2], w); l.z = mix(l.z, o * SPRAWL[3], w); n.x = mix(n.x, SPRAWL[4], w); const m = clamp(k / .45, 0, 1), a = face ? -1.75 : .75; fig.hand(i, k < .45 ? mix(SPRAWL[0], a, ease(m)) : mix(a, 0, s), mix(k < .45 ? mix(.6, .25, m) : .25, .1, s), mix(k < .45 ? mix(.4, .3, m) : .3, .12, s)); }
    if (k < 1) return; this.act = 'walk'; this.still(); this.f = null; R.z = 0; fig.big = 0; this.free(); return 'up';
  }
  slide(f, dt) { // one small step of flying, landing and sliding. Walls stop it, a rail only when the body is low
    f.vy -= G * dt; this.x += f.vx * dt; this.z += f.vz * dt; f.y += f.vy * dt; const long = Math.sin(f.pitch) * .62, s = Math.sin(f.yaw) * long, c = Math.cos(f.yaw) * long, up = Math.cos(f.pitch) * .5; // hips, head and feet each keep out of walls
    for (const [e, r] of [[0, WIDE], [1, .2], [-1, .2]]) for (let k = 0; k < 2; k++) { const q = this.touch(this.x + s * e, this.z + c * e, f.y + up * e - .1, r); if (!q || q.low && f.y + up * e > q.top) break; const by = Math.min(q.pen, .5); this.x += q.nx * by; this.z += q.nz * by; const n = (f.vx - (q.vx || 0)) * q.nx + (f.vz - (q.vz || 0)) * q.nz; if (n < 0) { f.vx -= q.nx * n * 1.2; f.vz -= q.nz * n * 1.2; if (n < -2) this.sound?.thud?.(Math.min(.8, -n * .1)); } }
    const g = this.ground(this.x, this.z, f.y); f.g = g.y; this.wetHere = !!g.wet; const low = g.y + .15 + .42 * Math.abs(Math.cos(f.pitch)) * (f.down ? .3 : 1); if (f.y >= low) return; f.y = low; if (f.vy < -1.4) { if (g.wet) this.sound?.splash?.(); else this.sound?.thud?.(Math.min(.8, -f.vy * .12)); this.bits?.burst(g.wet ? 'water' : 'dust', this.low ? 5 : 9, this.x, g.y + .1, this.z, f.vx * .2, g.wet ? 2.4 : .6, f.vz * .2, 1, this.light?.() ?? 1); } f.vy = f.vy < -2.2 ? -f.vy * .3 : 0; f.down = true; const v = Math.hypot(f.vx, f.vz), k = Math.max(0, v - (g.wet ? 26 : 10) * dt) / (v || 1); f.vx *= k; f.vz *= k;
  }
}
