// Turning into another street. The rider holds left or right and the bike does what a good rider would do: it finds the street that is meant, brakes as late and as
// hard as the corner needs, leans in, and comes out in the lane of the new street. It never turns by itself: without the arrow the bike stays on its road.
import { F, Path } from './city.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), Q = {}, N = {};
// How likely it is that a street is the one that is meant, and how many seconds the arrow has to be held until that is certain. asked: the directions ask for it,
// against: it is one-way and comes out here, stub: a dead end of a few metres
const LIKELY = { asked: 4, street: 0, against: -.5, alley: -1.2, stub: -2.4 }, SURE = { asked: .1, street: .36, against: .5, alley: .6, stub: .75 };

export class Corners {
  constructor(o) { Object.assign(this, o); this.ways = new Map(); this.clear(); } // o: {city, st, P where the bike is, path(), feel() how the vehicle drives, plain(p, o) is it a proper street, riders() others in a race, out(x, z) metres from the paving}
  clear() { this.side = 0; this.t = this.gap = this.odd = 0; this.pick = null; } // side: where the arrow points, t: for how long, gap: seconds since it was let go
  get sure() { return this.pick && this.t >= this.pick.sure ? this.pick : null; } // the street it will turn into now
  // ---- which street
  streets(side) { // all of them to that side, from the corner the bike has just reached to those a few seconds away
    const C = this.city, st = this.st, path = this.path(), S = path.plan, far = Math.max(40, st.v * 4.2), r = st.route, g = st.guide?.turn, L = [], from = S.indexOf(path.item(st.s));
    for (let i = Math.max(0, from - 1); i < S.length; i++) {
      const p = S[i], d = p.s1 - st.s; if (d < -9) continue; if (d > far) break; const X = p.all ||= C.exits(p.e, p.node, true), out = X.find(o => o.e === p.out), way = out ? out.turn * side : 0;
      for (const o of X) {
        if (o === out || C.f[o.e] & F.SHUT || Math.cos(o.turn) < -.9) continue; const a = o.turn * side, asked = !!r && a > .1 && (g?.p && o.e === g.e && p.node === g.p.node || i === from && o.e === r.steps[r.i + 1]?.e || o.e === this.last?.e && p.node === this.last.node && st.time - this.last.at < .7); if (!asked && (a < -.1 || a - way < .3)) continue;
        L.push({ p, i, o, d, side, kind: asked ? 'asked' : o.against ? 'against' : this.plain(p, o) ? 'street' : C.len[o.e] < 32 && C.deg[C.far(o.e, p.node)] < 2 ? 'stub' : 'alley' });
      }
    }
    return L.filter(c => c.kind !== 'against' || !L.some(q => (q.kind === 'street' || q.kind === 'asked') && q.i > c.i && q.d - c.d < 45 && Math.abs(wrap(q.o.turn - c.o.turn)) < .6)); // the lanes of a wide road that come towards the rider: those that go the right way follow a few metres on
  }
  doubt(side) { // seconds more to hold when a press may well mean something else
    const { st, P, city: C } = this, path = this.path(), h = path.half(st.s), reach = 7 + st.v * 1.4; let near = st.block; for (const r of this.riders()) { const x = r.x - P.x, z = r.z - P.z, f = x * P.dx + z * P.dz; if (f > 0 && f < near && Math.abs(z * P.dx - x * P.dz) < r.wide + .7 && Math.abs(r.y - P.y) < 3) near = f; }
    const room = side < 0 ? h + st.off - 1 : (C.f[path.edge(st.s)] & F.ONE ? h - 1 : -.2) - st.off; // metres it can still move over to that side
    return Math.max(near < reach ? .9 : 0, clamp((room - 1) * (st.route ? .3 : .12), side < 0 && room < .8 ? -.2 : 0, .9), path.curve(st.s + 3 + st.v * .5) * side > .012 ? .4 : 0); // round somebody slower, over to another lane, along a bend
  }
  // ---- how it gets round
  able(u) { // braking and cornering in m/s2 and the tightest bend in metres: from u = 0, a normal corner, to u = 1, the very last moment
    const f = this.feel(), quick = this.st.gas; return { brake: f.brake * mix(quick ? 1.45 : .95, 2.8, u), grip: f.hold * mix(quick ? 1.75 : 1.05, 3.1, u), tight: f.R * (f.lean ? 1.35 : 1.05) };
  }
  reach(v, c, u) { // metres of the old road it takes from leaning in to the line of the new lane, slowing down on the way
    const { brake, grip, tight } = this.able(u), r = mix(c.R, Math.min(c.R, tight), u), low = Math.min(v * v, grip * r); let w = v * v, a = 0, x = v * .06, y = 0;
    while (a < c.th) { const k = Math.min(grip / w, 1 / r), d = Math.min(.6, (c.th - a) / k), m = a + k * d / 2; x += Math.cos(m) * d; y += Math.sin(m) * d; a += k * d; w = Math.max(low, w - 2 * brake * d); } return x - y / Math.tan(c.th);
  }
  fit(c) { // the corner as it looks from where the bike is now. t: metres to the line of the new lane, th: how far round, R: the widest even bend, low: the speed for it, out: how far beside its lane the bike comes out
    const { city: C, st, P } = this, { p, o, side } = c, path = this.path(), f = this.feel(), key = p.node + ':' + o.e + ':' + o.way; let known = this.ways.get(key); if (!known) { if (this.ways.size > 30) this.ways.clear(); const way = new Path(C, o.e, o.way, o.way > 0 ? 0 : C.len[o.e]); way.extend(45, X => X[0] || null); this.ways.set(key, known = { way, off: 99 }); } const way = known.way;
    const [lx, lz] = C.leave(p.e, p.node), ux = -lx, uz = -lz, at = Math.min(9, way.L * .5), lane = way.laneOff(at, f.lane), half = way.half(at), wide = side < 0 ? st.gas ? clamp(-lane - .3, 0, 1.4) : 0 : clamp(half + lane - .8, 0, .4), q = way.pos(at, lane - side * wide, Q);
    const th = clamp(side * Math.atan2(ux * q.dz - uz * q.dx, ux * q.dx + uz * q.dz), .25, 2.7), near = c.d < 50 && Math.abs(wrap(P.head - Math.atan2(ux, uz))) < .2, x = near ? P.x : C.nx[p.node] - uz * st.off, z = near ? P.z : C.nz[p.node] + ux * st.off, cross = ux * q.dz - uz * q.dx;
    const t = Math.abs(cross) < .2 ? c.d : clamp((near ? 0 : c.d) + ((q.x - x) * q.dz - (q.z - z) * q.dx) / cross, c.d - 14, c.d + 14), w1 = Math.max(.6, path.half(Math.min(st.s, p.s1 - .5)) - side * st.off), w2 = Math.max(.6, half - side * (lane - side * wide)), kerb = Math.min(C.c[p.e] < 4 && C.c[o.e] < 5 ? 5 : 3, C.len[p.e] * .4, C.len[o.e] * .4);
    const cos = Math.cos(th / 2), tan = Math.tan(th / 2), one = C.f[p.e] & F.ONE, most = side > 0 && !one ? st.gas ? 13 : 9 : 20; let R = clamp((Math.min((w1 + w2) / 2, 1.35 * Math.min(w1, w2)) + .25 * kerb * Math.sin(th) - .35 * cos) / (1 - cos), f.R * 1.6, Math.min(45, most / tan, way.L * .7 / tan)); // as wide as the paving allows, with the rounded kerb, and not too far through the lane of those who come the other way
    if (Math.abs(known.off - st.off) > .3 || known.want < R) { known.off = st.off; known.want = R; for (let n = 0; n < 9 && R > f.R * 1.6; n++) { const bx = x + ux * (t - R * tan), bz = z + uz * (t - R * tan); if (![.25, .4, .55, .7].some(q => { const a = th * q, along = R * Math.sin(a), by = side * R * (1 - Math.cos(a)); return this.out(bx + ux * along - uz * by, bz + uz * along + ux * by) > .3; })) break; R = Math.max(f.R * 1.6, R * .88); } known.R = R; } R = Math.min(R, known.R); // tighter where the streets bend
    const v = st.v, { brake, grip } = this.able(0); Object.assign(c, { way, t, th, R, out: -side * wide, low: Math.sqrt(grip * R), one, u: 0 });
    const over = (half + side * lane - wide + 1.2) / Math.max(.5, Math.sin(th)); const need = u => { if (w1 > 2.6) return this.reach(v, c, u); const k = this.able(u), r = mix(R, Math.min(R, k.tight), u); return Math.max(0, v * v - k.grip * r) / (2 * k.brake) + r * tan + v * .05; }; // close to the kerb it brakes first and leans in at the corner, elsewhere it does both at once
    if ((c.need = need(0)) > t) { if (need(1) > t) { c.u = 1; if (this.reach(v, c, 1) - t > over) c.late = true; } else { let a = 0, b = 1; for (let n = 0; n < 6; n++) { const u = (a + b) / 2; if (need(u) > t) a = u; else b = u; } c.u = b; } }
    c.v = Math.sqrt(c.low * c.low + 2 * brake * Math.max(0, t - R * tan)); c.brake = this.able(c.u).brake * 1.1; c.go = this.reach(v, c, c.u) >= t - .1 || path.done && path.L - st.s < 3.3; return c; // where the old road ends it has to begin, however wide the new one is
  }
  aim(side, dt) { // called for every picture. What to do for the street the rider steers for: {go: lean in now, v: no faster than this, brake: how hard to slow down}, or null
    const st = this.st, g = st.guide?.turn; if (st.route && g?.p) this.last = { e: g.e, node: g.p.node, at: st.time }; // the street is asked for at this very corner: it may have another end
    const still = st.hold < 0; if (still && !st.route) { this.clear(); return null; } // still holding on after the last corner: that only counts for a street the directions ask for
    if (side) { if (side !== this.side) { this.clear(); this.side = side; this.odd = this.doubt(side); } this.t += dt; this.gap = 0; } else if (!this.side) return null;
    else { this.gap += dt; if (!this.pick || this.t < this.pick.sure || this.gap > (this.pick.kind === 'asked' ? .8 : .16)) { this.clear(); return null; } } // let go just before the corner: where the directions ask for it, it still counts
    const was = this.pick, firm = was && this.t >= was.sure; let best = null, top = -2; for (const c of this.streets(this.side)) {
      if (still && c.kind !== 'asked') continue; if (firm && (c.o.e !== was.o.e || c.p.node !== was.p.node)) continue; this.fit(c); if (c.late) continue; const asked = c.kind === 'asked', s = Math.max(0, c.t) / Math.max(6, st.v) + Math.min(this.t, .6), early = asked ? Math.max(0, s - 2.6) / .45 : Math.max(0, s - 1.3) / .8; // seconds to go when the arrow was pressed
      c.sure = SURE[c.kind] + (asked ? 0 : this.odd + (st.route ? .3 : 0)); const score = firm ? 9 : LIKELY[c.kind] - early * early / 2 - c.u * c.u * .6 - .15 * (c.i - this.path().plan.indexOf(this.path().item(st.s))); if (score > top) { top = score; best = c; }
    }
    this.pick = best; if (still && !best) this.t = 0; if (!best || best.kind === 'asked') return best; return this.gap ? null : this.t >= best.sure || this.t >= best.sure - (st.route ? .15 : .3) && best.th > .6 && (best.go || best.u > .4) ? best : null; // a street that nobody asked for has to wait until it is certain, unless it is now or never: moving to the side must not slow the bike down
  }
  // ---- round the corner
  step(t, dt, cap) { // t: the corner being ridden, cap: the speed the rider asks for. Gives back {k: how tightly to turn, + to the right, v: the speed to go for, brake, left: how far round it still has to go}
    const { st } = this, f = this.feel(), way = t.way, side = t.side, v = Math.max(1, st.v), at = way.project(t.x, t.z, t.s, 30); t.s = at.s; t.d = at.d;
    const look = s => { const q = way.pos(s, way.laneOff(s, f.lane) + t.out, Q), x = q.x - t.x, z = q.z - t.z, a = side * wrap(t.h - Math.atan2(x, z)); return [a, Math.hypot(x, z), 2 * a - side * wrap(t.h - q.head)]; }; // a point of the new lane: how far round it lies, how far away it is, and whether an even bend to it would end along the lane (0), before (-) or after (+)
    let lo = Math.min(at.s + 2.5 + v * .25, way.L - .2), hi = Math.min(Math.max(at.s + 5 + v * .5, t.c.R * Math.tan(t.th / 2) * 1.4 + 8), way.L - .1), m = look(lo); if (m[2] < 0) { for (let n = 0; n < 8; n++) { const s = (lo + hi) / 2; if (look(s)[2] < 0) lo = s; else hi = s; } m = look(hi); }
    const b = 2 * m[0] - m[2], hx = Math.sin(t.h), hz = Math.cos(t.h), cross = hx * Q.dz - hz * Q.dx; if (b > .4 && t.u < 1 && Math.abs(cross) > .1 && this.reach(v, { th: Math.min(b, 2.7), R: t.c.R }, t.u) > ((Q.x - t.x) * Q.dz - (Q.z - t.z) * Q.dx) / cross + .4) t.u = Math.min(1, t.u + 9 * dt); // it would run wide: harder
    const { brake, grip, tight } = this.able(t.u), bend = m[0] > 1.5 ? 1 / tight : 2 * Math.sin(m[0]) / Math.max(1, m[1]), k = clamp(bend, -.15, Math.min(1 / tight, grip / (v * v))); return { k: k * side, v: Math.min(cap, Math.max(3.2, Math.sqrt(grip / Math.max(bend, .01)))), brake, left: Math.abs(wrap(t.h - way.pos(at.s, 0, N).head)) };
  }
}
