// A jointed person: the rider once off the scooter, and the people met on the way. The hips are at the origin, HIP metres above the feet, and it looks along +z.
import { Group, Mesh } from 'three';
import { Build, scooterRider } from './models.js';
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, TURN = Math.PI * 2;
export const HIP = .88;
const THIGH = .42, SHIN = .46, JOINT = -.02, WIDE = .1; // hip to knee, knee to sole, and where a leg hangs
// The angles of [shoulder, shoulder out, hip, hip out, knee, elbow, arm turned in], the same for both sides. Shoulder and hip: minus is forward. Knee and elbow: how far they are bent.
export const SIT = [-1.0, .12, -1.45, .1, 1.35, .3], STAND = [0, .1, 0, .03, 0, .12], DAZED = [-.5, .95, -.35, .3, .5, .6], SPRAWL = [-2.5, .6, -.15, .35, .35, .4];
export class Figure {
  constructor(mat) { this.mat = mat; this.root = new Group(); this.root.rotation.order = 'YXZ'; this.arm = []; this.fore = []; this.leg = []; this.shin = []; this.phase = .31; this.big = 0; this.tap = false; this.time = Math.random() * 9; this.view = this.aim = 0; this.wait = 2; }
  dress(look, make = scooterRider, wide = .21) { // make(b, look, part) writes one piece into b: 'body', 'arm', 'fore', 'thigh' or 'shin'. Each hangs from its joint; those of the other side are mirrored.
    this.strip(); const part = name => { const b = new Build(true); make(b, look, name); const m = new Mesh(b.geo(), this.mat); m.castShadow = true; return m; }; this.root.add(this.body = part('body')); this.arm = []; this.fore = []; this.leg = []; this.shin = [];
    for (const s of [-1, 1]) { const a = part('arm'), f = part('fore'), l = part('thigh'), k = part('shin'); a.position.set(s * wide, .432, 0); a.rotation.order = 'XZY'; a.scale.x = l.scale.x = s; f.position.set(.05, -.27, 0); a.add(f); l.position.set(s * WIDE, JOINT, 0); k.position.set(0, -THIGH, 0); l.add(k); this.body.add(a); /* so the shoulders turn with the chest */ this.root.add(l); this.arm.push(a); this.fore.push(f); this.leg.push(l); this.shin.push(k); } return this;
  }
  strip() { for (const m of [...this.root.children]) { m.traverse(q => q.geometry?.dispose()); this.root.remove(m); } }
  limbs(i, [shoulder, out, hip, open, knee, elbow = 0, twist = 0]) { const s = i ? 1 : -1; this.arm[i].rotation.set(shoulder, -s * twist, s * out); this.fore[i].rotation.x = -elbow; this.leg[i].rotation.set(hip, 0, s * open); this.shin[i].rotation.x = knee; } // one side: 0 is the right hand and foot, 1 the left
  hand(i, shoulder, out, elbow, twist = 0) { const s = i ? 1 : -1; this.arm[i].rotation.set(shoulder, -s * twist, s * out); this.fore[i].rotation.x = -elbow; } // only the arm of one side
  chest(lean = 0, turn = 0, side = 0) { this.body.rotation.set(lean, turn, side); this.body.position.y = 0; } // the upper body above the hips: lean forward, turn left, tip right
  foot(i, x, y, z) { // puts a foot (the middle of its sole) at x, y, z from the hips, measured level and along the way the figure faces: the hip and the knee follow
    const r = this.root.rotation, cx = Math.cos(r.x), sx = Math.sin(r.x), cz = Math.cos(r.z), sz = Math.sin(r.z), y1 = y * cx + z * sx, c = z * cx - y * sx, a = x * cz + y1 * sz - (i ? WIDE : -WIDE), b = y1 * cz - x * sz - JOINT, far = Math.hypot(a, b, c) || .01, d = clamp(far, .2, THIGH + SHIN - .004), A = THIGH, B = SHIN;
    this.leg[i].rotation.set(Math.atan2(-c, -b) - Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1)), 0, Math.asin(clamp(a / far, -1, 1))); this.shin[i].rotation.x = Math.PI - Math.acos(clamp((A * A + B * B - d * d) / (2 * A * B), -1, 1));
  }
  pose(a, b, k, swing = 0) { this.chest(); for (const i of [0, 1]) { const w = swing * (i ? 1 : -1), v = n => mix(a[n] || 0, b[n] || 0, k); this.limbs(i, [v(0) - w * .7, v(1), v(2) + w, v(3), v(4) + Math.max(0, w) * 1.1, v(5) + Math.abs(w) * .5, v(6)]); } } // between two poses, with a step in it
  gait(dt, v, turn = 0, crouch = 0) { // standing, walking or running at v metres a second (minus: backwards), turning by turn radians a second, with the hips lowered by crouch. The feet stay where they touch the ground. Returns how far the hips are above or below HIP, and says in `tap` when a foot lands
    const a = Math.abs(v), run = smooth(2.4, 4.4, a), arms = smooth(1.9, 3.6, a), pace = Math.max(a, Math.min(.8, Math.abs(turn) * .3)), go = pace > .07 ? 1 : 0, was = this.phase * 2 | 0; if (go && this.big < .04) this.phase = .31; this.big += (go - this.big) * (1 - Math.exp(-(go ? 13 : 9) * dt)); this.time += dt; const big = this.big;
    const S = mix(Math.min(.86, .3 + pace * .33), 1.04, run), duty = mix(.62, .3, run), long = S * Math.min(1, a / pace || 0), back = run * .13; if (go) this.phase = (this.phase + dt * pace * duty / S * (v < 0 ? -1 : 1) + 1) % 1; const p = this.phase; this.tap = go > 0 && (p * 2 | 0) !== was;
    const bob = big * mix(-.022 + .022 * Math.cos(TURN * 2 * (p - .31)), -.012 - .052 * Math.cos(TURN * 2 * (p - .15)), run) - crouch, high = mix(.05 + pace * .035, .36, run), c = Math.cos(TURN * (p - .03)) * Math.min(1, pace / 1.3) * big, r = this.root.rotation; r.x = run * .1 * big;
    for (const i of [0, 1]) { // a foot on the ground moves back as fast as the hips move on; then it swings to the front
      const q = (p + i * .5) % 1; let z, y = 0; if (q < duty) z = long * (.5 - q / duty); else { const u = (q - duty) / (1 - duty); z = long * (u * u * (3 - 2 * u) - .5); y = high * Math.sin(Math.PI * u ** .82); } this.foot(i, (i ? 1 : -1) * mix(.12, .09, big), -HIP - bob - .012 + y * big, (z - back) * big + (1 - big) * (i ? .03 : -.03));
    }
    if ((this.wait -= dt) < 0) { this.wait = 1.6 + Math.random() * 3.5; this.aim = Math.random() < .35 ? 0 : (Math.random() - .5) * 1.1; } this.view += ((go ? 0 : this.aim) - this.view) * (1 - Math.exp(-(go ? 9 : 3.2) * dt)); const breath = Math.sin(this.time * 1.9) * (1 - big);
    this.chest(mix(.035, .17, run) * big + breath * .008, this.view * (1 - big) - c * mix(.1, .2, run), 0); this.body.position.y = breath * .005; for (const i of [0, 1]) { const f = i ? c : -c; /* how far this hand is to the front */ this.hand(i, mix(.02, .1, arms) * big - f * mix(.45, .72, arms), .1 + arms * .1 * big + breath * .012, mix(.12 + big * (.12 + .2 * Math.max(0, f)), 1.5 + .35 * f, arms * big), arms * big * .45); } return bob;
  }
  gone() { this.root.parent?.remove(this.root); this.strip(); }
}
