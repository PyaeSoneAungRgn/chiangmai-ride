// Naughty mode: what happens when the scooter hits something. The scooter slides, the rider tumbles, gets up, walks back and rides on.
import * as THREE from 'three';
import { Build, scooterRider } from './models.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), G = 11, HALF = Math.PI / 2;
// the angles of [shoulder, shoulder out, hip, hip out, knee] for the left and the right side
const SIT = [-1.0, .12, -1.45, .1, 1.35], STAND = [0, .1, 0, .03, 0], DAZED = [-.5, .95, -.35, .3, .5], SPRAWL = [-2.5, .6, -.15, .35, .35];
const COLORS = { spark: [[3, 1.7, .5], [2.4, 1.1, .3]], dust: [[.5, .42, .32], [.4, .35, .28]], water: [[.75, .85, .9], [.55, .7, .78]], leaf: [[.2, .32, .1], [.32, .4, .14]] };

class Bits { // sparks, dust, drops and leaves: one small cloud of dots, drawn only while something flies
  constructor(scene, many) {
    this.many = many; this.p = new Float32Array(many * 3); this.c = new Float32Array(many * 4); this.v = new Float32Array(many * 3); this.life = new Float32Array(many); this.full = new Float32Array(many); this.w = new Float32Array(many); this.next = 0; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4));
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: 40 } }, vertexShader: 'attribute vec4 col;varying vec4 k;uniform float size;void main(){k=col;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*(.6+col.a*.5)/-v.z,1.,40.);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||k.a<=0.)discard;gl_FragColor=vec4(k.rgb,min(1.,k.a)*(1.-d*d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 96; scene.add(this.mesh);
  }
  burst(kind, n, x, y, z, vx, vy, vz, wide, light = 1) {
    for (let i = 0; i < n; i++) { const k = this.next = (this.next + 1) % this.many, o = k * 3, r = () => (Math.random() - .5) * 2 * wide, c = COLORS[kind][i % 2]; this.p.set([x + r() * .04, y + Math.random() * .2, z + r() * .04], o); this.v.set([vx + r(), vy + Math.random() * wide, vz + r()], o); const l = kind === 'spark' ? 1 : light; this.c.set([c[0] * l, c[1] * l, c[2] * l, 1], k * 4); this.life[k] = this.full[k] = (kind === 'spark' ? .3 : .6) + Math.random() * .5; this.w[k] = kind === 'dust' ? 1.5 : kind === 'leaf' ? 2.5 : 9; }
  }
  step(dt, high) { let any = false; for (let k = 0; k < this.many; k++) { if (this.life[k] <= 0) continue; this.life[k] -= dt; any = true; const o = k * 3; this.v[o + 1] -= this.w[k] * dt; for (let j = 0; j < 3; j++) this.p[o + j] += this.v[o + j] * dt; this.c[k * 4 + 3] = Math.max(0, this.life[k] / this.full[k]); } this.mesh.visible = any; if (any) { this.mesh.material.uniforms.size.value = high * .16; this.g.attributes.position.needsUpdate = this.g.attributes.col.needsUpdate = true; } }
}

export function against(dx, dz, hx, hz, L, W, r) { // a circle of radius r at dx, dz from the middle of a box that points along hx, hz: which way it is pushed out, and how far
  if (Math.abs(dx) > L + 2 || Math.abs(dz) > L + 2) return null; const u = dx * hx + dz * hz, v = dx * hz - dz * hx, qu = Math.abs(u) - L, qv = Math.abs(v) - W; if (qu >= r || qv >= r) return null; let a = 0, b = 0, pen; if (qu > 0 && qv > 0) { const l = Math.hypot(qu, qv); if (l >= r) return null; a = qu / l * Math.sign(u); b = qv / l * Math.sign(v); pen = r - l; } else if (qu > qv) { a = Math.sign(u) || 1; pen = r - qu; } else { b = Math.sign(v) || 1; pen = r - qv; }
  return { pen, nx: a * hx + b * hz, nz: a * hz - b * hx };
}

export class Crash {
  constructor(o) { // o: {scene, mat, calm, low, sound, ground(x, z, y) -> {y, wet}, touch(x, z, y, r) -> {nx, nz, pen, kind, vx, vz} or null, shade}
    Object.assign(this, o); this.bits = new Bits(o.scene, o.low ? 60 : 110); this.on = false; const root = this.root = new THREE.Group(); root.rotation.order = 'YXZ'; root.visible = false; o.scene.add(root); this.look = null;
  }
  dress(look) { // the same rider as on the scooter, with joints
    for (const m of [...this.root.children]) { m.traverse(q => q.geometry?.dispose()); this.root.remove(m); } const part = name => { const b = new Build(true); scooterRider(b, look, name); const m = new THREE.Mesh(b.geo(), this.mat); m.castShadow = true; return m; };
    this.root.add(part('body')); this.arm = []; this.leg = []; this.shin = []; for (const s of [-1, 1]) { const a = part('arm'), l = part('thigh'), k = part('shin'); a.position.set(s * .21, .46, 0); a.scale.x = l.scale.x = s; l.position.set(s * .1, -.02, 0); k.position.set(0, -.42, 0); l.add(k); this.root.add(a, l); this.arm.push(a); this.leg.push(l); this.shin.push(k); }
  }
  pose(a, b, k, swing = 0) { for (const i of [0, 1]) { const s = i ? 1 : -1, v = n => mix(a[n], b[n], k), w = swing * s; this.arm[i].rotation.set(v(0) - w * .7, 0, s * v(1)); this.leg[i].rotation.set(v(2) + w, 0, s * v(3)); this.shin[i].rotation.x = v(4) + Math.max(0, w) * 1.1; } }
  start(q) { // q: {bike, x, y, z, h, v, nx, nz, vn, kind, big, vx, vz}: where, how fast, and which way the thing pushes back
    this.on = true; this.q = q; this.t = 0; this.act = 'fall'; this.at = 0; this.quiet = 0; const { h, v, nx, nz, vn } = q, fx = Math.sin(h) * v, fz = Math.cos(h) * v, side = Math.random() < .5 ? -1 : 1, wall = q.kind === 'wall' || q.kind === 'bank' || q.big, wet = q.kind === 'water', hop = this.calm ? 1.2 : 1;
    const back = (k, rest) => { const keep = k, n = Math.min(0, fx * nx + fz * nz); /* hit from behind: pushed on, not thrown back */ let x = fx - nx * n * (1 + rest), z = fz - nz * n * (1 + rest); const s = Math.hypot(x, z), m = Math.min(s * keep, 7.5); return s > .01 ? [x / s * m, z / s * m] : [0, 0]; };
    const [bx, bz] = wet ? [fx * .35, fz * .35] : back(.55, .22); this.b = { x: q.x, y: q.y, z: q.z, vx: bx + (q.vx || 0) * .4, vy: wet ? 0 : 1.3 + Math.min(1.2, v * .06), vz: bz + (q.vz || 0) * .4, yaw: h, spin: clamp((nx * Math.cos(h) - nz * Math.sin(h)) * v * .28 + side * v * .1, -5, 5), roll: q.bike.tilt.rotation.z, to: (Math.abs(nx * Math.cos(h) - nz * Math.sin(h)) > .3 ? -Math.sign(nx * Math.cos(h) - nz * Math.sin(h)) : side) * 1.38, down: false };
    const [rx, rz] = wall ? back(.4, .3) : [fx * Math.min(.62, 7 / (v + .1)), fz * Math.min(.62, 7 / (v + .1))], away = q.kind === 'pole' || q.kind === 'tree' ? side * 1.7 : 0; // over a car or a rail, but never through a wall
    this.r = { x: q.x - Math.sin(h) * .2, y: q.y + .92, z: q.z - Math.cos(h) * .2, vx: rx + Math.cos(h) * away, vy: this.calm ? 1.4 : wall ? 2.4 + vn * .05 : 3 + Math.min(2.6, v * .13), vz: rz - Math.sin(h) * away, yaw: h, pitch: .15, turn: this.calm ? 1.5 : (wall ? -1 : 1) * (3.2 + Math.min(4.5, v * .22)), roll: 0, down: false, hits: 0 };
    this.root.visible = true; q.bike.rider.visible = false; this.focus = { x: q.x, y: q.y, z: q.z }; const few = this.calm ? 8 : this.low ? 18 : 34, L = this.light();
    if (wet) this.bits.burst('water', few * 1.6, q.x, q.y, q.z, 0, 3.4, 0, 2.2, L); else { this.bits.burst(q.kind === 'tree' ? 'leaf' : 'dust', few * .6, q.x, q.y + (q.kind === 'tree' ? 2.4 : .3), q.z, bx * .3, .8, bz * .3, 1.4, L); if (q.kind !== 'tree' && q.kind !== 'bank') this.bits.burst('spark', few * .7, q.x + Math.sin(h) * .9, q.y + .5, q.z + Math.cos(h) * .9, bx * .4 + nx * 2, 1.6, bz * .4 + nz * 2, 2.6); }
    this.put(0);
  }
  slide(o, r, dt, drag, tall) { // one step of flying, landing and sliding; true when it lies still
    o.vy -= G * dt; o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; const c = this.touch(o.x, o.z, o.y - (tall ? .3 : 0), r); if (c && !(c.low && o.y > c.top)) { o.x += c.nx * c.pen; o.z += c.nz * c.pen; const n = (o.vx - c.vx) * c.nx + (o.vz - c.vz) * c.nz; if (n < 0) { o.vx -= c.nx * n * 1.25; o.vz -= c.nz * n * 1.25; if (n < -2) this.sound.thud(Math.min(1, -n * .12)); } }
    const g = this.ground(o.x, o.z, o.y); o.wet = g.wet; const low = g.y + (tall ? .15 + .42 * Math.abs(Math.cos(o.pitch)) * (o.down ? .3 : 1) : .02); if (o.y < low) { o.y = low; if (o.vy < -1.4) { this.sound.thud(Math.min(1, -o.vy * .13)); this.bits.burst(g.wet ? 'water' : 'dust', 6, o.x, g.y + .1, o.z, 0, g.wet ? 2 : .5, 0, .9, this.light()); } o.vy = o.vy < -2.2 ? -o.vy * .3 : 0; o.down = true; const s = Math.hypot(o.vx, o.vz), k = Math.max(0, s - drag * (g.wet ? 3 : 1) * dt) / (s || 1); o.vx *= k; o.vz *= k; } return o.down && Math.hypot(o.vx, o.vz) < .25 && Math.abs(o.vy) < .3;
  }
  step(dt, high) { // moves everything on. Returns true when the rider is back on
    this.bits.step(dt, high); if (!this.on) return false; const { b, r, q } = this; this.t += dt; this.at += dt;
    if (this.act === 'fall') {
      const one = this.slide(b, .4, dt, 9), two = this.slide(r, .28, dt, 13, true), sp = Math.hypot(b.vx, b.vz); b.yaw += b.spin * dt; b.spin *= Math.exp(-(b.down ? 2.6 : .4) * dt); b.roll += (b.to - b.roll) * (1 - Math.exp(-7 * dt)); if (b.down && sp > 1.5 && !b.wet) { this.scrape = (this.scrape || 0) + dt; if (this.scrape > .05) { this.scrape = 0; this.bits.burst('spark', this.calm ? 1 : 3, b.x, b.y + .08, b.z, b.vx * .5, .8, b.vz * .5, .9); this.sound.scrape(Math.min(1, sp / 8)); } }
      if (r.down) { const rest = Math.round((r.pitch - HALF) / Math.PI) * Math.PI + HALF, k = 1 - Math.exp(-9 * dt); r.pitch += (rest - r.pitch) * k; r.turn *= Math.exp(-6 * dt); r.lie = Math.min(1, (r.lie || 0) + dt * 3); } r.pitch += r.turn * dt * (r.down ? .3 : 1);
      const wild = this.calm ? 0 : 1 - (r.lie || 0), w = Math.sin(this.t * 17) * .5 * wild; this.pose(r.down ? DAZED : SIT, r.down ? SPRAWL : DAZED, ease(clamp(r.down ? r.lie : this.t * 3, 0, 1)), w);
      if (one && two) this.quiet += dt; if (this.quiet > .45 || this.t > 4.2 || this.hurry && this.t > .9) { this.next('up'); r.p0 = wrap(r.pitch); r.y0 = r.y; const s = this.spot = this.home(b); this.b0 = { ...b, yaw: s.yaw + wrap(b.yaw - s.yaw) }; }
    } else {
      const s = this.spot, quick = this.hurry ? 2.6 : 1; this.at += dt * (quick - 1);
      if (this.act === 'up') { const k = ease(clamp(this.at / .75, 0, 1)), g = this.ground(r.x, r.z, r.y); r.pitch = mix(r.p0, 0, k); r.y = mix(r.y0, g.y + .88, k); const bend = Math.sin(k * Math.PI); this.pose(SPRAWL, STAND, k); for (const i of [0, 1]) { this.leg[i].rotation.x -= bend * 1.1; this.shin[i].rotation.x += bend * 1.5; } if (this.at > .75) { this.next('walk'); r.x0 = r.x; r.z0 = r.z; r.w0 = r.yaw; const d = this.far = Math.hypot(s.x - r.x, s.z - r.z); this.long = clamp(d / 4.6, .35, 1.7); r.w1 = d > .5 ? Math.atan2(s.x - r.x, s.z - r.z) : s.yaw; } }
      else if (this.act === 'walk') { const k = clamp(this.at / this.long, 0, 1); r.x = mix(r.x0, s.x, k); r.z = mix(r.z0, s.z, k); const g = this.ground(r.x, r.z, r.y); r.y += (g.y + .88 - r.y) * (1 - Math.exp(-14 * dt)); r.yaw = r.w0 + wrap(r.w1 - r.w0) * Math.min(1, k * 5); this.pose(STAND, STAND, 0, Math.sin(this.at * 13) * Math.min(.75, this.far * .3) * (k < 1 ? 1 : 0)); if (k >= 1) this.next('sit'); }
      const k = ease(clamp((this.act === 'up' ? this.at / .75 * .45 : this.act === 'walk' ? .45 + this.at / this.long * .55 : 1), 0, 1)), B = this.b0; b.x = mix(B.x, s.x, k); b.z = mix(B.z, s.z, k); b.y = mix(B.y, s.y, k) + Math.sin(k * Math.PI) * .12; b.yaw = mix(B.yaw, s.yaw, k); b.roll = B.roll * (1 - ease(clamp(k * 1.4, 0, 1)));
      if (this.act === 'sit' && this.at > .05) { this.stop(); return true; }
    }
    this.put(dt); return false;
  }
  next(a) { this.act = a; this.at = 0; }
  put(dt) { const { b, r, q } = this, m = q.bike; m.root.position.set(b.x, b.y, b.z); m.root.rotation.set(0, b.yaw, 0); m.tilt.rotation.z = b.roll; m.tilt.position.y = Math.abs(Math.sin(b.roll)) * .12; const v = Math.hypot(b.vx, b.vz) * (this.act === 'fall' ? 1 : 0); m.w1.rotation.x += v * dt * 2; m.w2.rotation.x += v * dt * 2; this.root.position.set(r.x, r.y, r.z); this.root.rotation.set(r.pitch, r.yaw, 0); const f = this.focus, k = 1 - Math.exp(-3.5 * dt), y = this.act === 'fall' ? Math.min(r.y - .2, b.y + 1) : b.y; f.x += (mix(b.x, r.x, .55) - f.x) * k; f.z += (mix(b.z, r.z, .55) - f.z) * k; f.y += (y - f.y) * k; }
  gone() { for (const m of [this.root, this.bits.mesh]) { this.scene.remove(m); m.traverse(q => q.geometry?.dispose()); } this.bits.mesh.material.dispose(); }
  stop() { if (!this.on) return; this.on = false; this.hurry = false; this.root.visible = false; this.q.bike.rider.visible = true; this.q.bike.tilt.position.y = 0; }
}
