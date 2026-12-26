// Arrow boards. Where the directions or a race turn off, one stands behind the corner and points into the street, so that nobody has to look for it at full speed.
import * as THREE from 'three';
import { F, Path } from './city.js';
import { Build } from './models.js';

const WIDE = 3.3, HIGH = 1, UP = 1, SEEN = 280; // how wide and high a board is, how far above the ground, and how far ahead it is put up, in metres

export class Boards {
  constructor(o) { Object.assign(this, o); this.all = []; this.full = new Set(); this.wait = 0; } // o: {scene, mat, city, world, sound, day(), paved(x, z, y) metres from the paving, asks(p, e) street e at the end of p when it has to be steered for}
  next(me, way) { // the next two corners
    const C = this.city, L = [], S = way?.steps || []; for (let k = way?.i, m = 0; k + 1 < S.length && L.length < 2 && m < 700; k++) {
      const a = S[k], v = a.way > 0 ? C.b[a.e] : C.a[a.e], p = { e: a.e, way: a.way, node: v }, o = this.asks(p, S[k + 1].e); if (o && !(C.f[o.e] & (F.RAISED | F.BRIDGE | F.SUNK)) && Math.hypot(C.nx[v] - me.x, C.nz[v] - me.z) < SEEN) L.push({ key: v + ':' + o.e, p, o }); if (k > way.i) m += C.len[a.e];
    } return L;
  }
  step(me, way, dt) { // way: the directions, {steps, i}, or null
    for (const b of this.all) { if (b.key && !b.fell && Math.hypot(b.x - me.x, b.z - me.z) < 1.5 && Math.abs(b.y - me.y) < 2) { b.fell = .01; this.sound.thud(.5); } if (b.fell && b.fell < 1) { b.fell = Math.min(1, b.fell + b.fell * 5 * dt + dt); b.tip.rotation.x = -1.5 * b.fell; } } // somebody rode into it
    if ((this.wait -= dt) > 0) return; this.wait = .4; const want = this.next(me, way);
    for (const b of this.all) if (b.key && !want.some(c => c.key === b.key) && ((b.x - me.x) * me.dx + (b.z - me.z) * me.dz < -5 || Math.hypot(b.x - me.x, b.z - me.z) > 60)) { b.key = ''; b.g.visible = false; } // passed, or the way goes somewhere else now
    for (const c of want) {
      if (this.full.has(c.key) || this.all.some(b => b.key === c.key)) continue; let b = this.all.find(b => !b.key); if (!b && this.all.length > 2) continue;
      const at = this.spot(c); if (!at) { this.full.add(c.key); continue; } b ||= this.make(); Object.assign(b, at, { key: c.key, fell: 0 }); b.g.position.set(at.x, at.y, at.z); b.g.rotation.y = at.h; b.g.visible = true; b.tip.rotation.x = 0; b.face.rotation.z = c.o.turn < 0 ? Math.PI : 0; b.face.material.color.setScalar(.45 + .5 * this.day());
    }
  }
  spot({ p, o }) { // on the kerb across the corner, where whoever comes along the old road looks at it
    const C = this.city, way = new Path(C, o.e, o.way, o.way > 0 ? 0 : C.len[o.e]); way.extend(24, X => X[0] || null); const [lx, lz] = C.leave(p.e, p.node), side = Math.sign(o.turn), h = C.half(p.e), Q = {};
    for (const s of [h + 2.2, h + 4.5, .5, h + 7]) for (const d of [1.1, 1.8, 2.6]) {
      if (s > way.L - 1) continue; way.pos(s, -side * (way.half(s) + d), Q); const f = this.world.floor(Q.x, Q.z, Q.y); if (f.wet || Math.abs(f.y - Q.y) > .7) continue; const vx = C.nx[p.node] + lx * 45 - Q.x, vz = C.nz[p.node] + lz * 45 - Q.z, l = Math.hypot(vx, vz);
      if ([-.5, 0, .5].every(k => { const x = Q.x + vz / l * WIDE * k, z = Q.z - vx / l * WIDE * k; return this.paved(x, z, Q.y) > .3 && !this.world.touch(x, z, f.y, .3); })) return { x: Q.x, y: f.y, z: Q.z, h: Math.atan2(vx, vz) };
    } return null;
  }
  make() { // a panel with three arrows on two feet
    if (!this.map) { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 528; c.height = 160; q.fillStyle = '#17181c'; q.fillRect(0, 0, 528, 160); q.fillStyle = '#ffc91f'; q.fillRect(9, 9, 510, 142); q.fillStyle = '#17181c'; for (let i = 0; i < 3; i++) { const x = 52 + i * 152; q.beginPath(); for (const [a, b] of [[0, 24], [52, 24], [108, 80], [52, 136], [0, 136], [56, 80]]) q.lineTo(x + a, b); q.fill(); } this.map = new THREE.CanvasTexture(c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 4; }
    const B = new Build(true), g = new THREE.Group(), tip = new THREE.Group(); B.box('#3c4046', 0, UP, -.05, WIDE, HIGH, .06); for (const s of [-1, 1]) { B.box('#8c9296', s * WIDE * .36, .04, -.1, .08, UP + HIGH - .1, .08); B.box('#3c4046', s * WIDE * .36, 0, -.1, .3, .08, 1.1); }
    const m = new THREE.Mesh(B.geo(), this.mat), face = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map })); m.castShadow = true; face.position.set(0, UP + HIGH / 2, 0); tip.add(m, face); g.add(tip); this.scene.add(g); const b = { g, tip, face }; this.all.push(b); return b;
  }
  clear() { for (const b of this.all) { this.scene.remove(b.g); b.g.traverse(o => o.geometry?.dispose()); b.face.material.dispose(); } this.map?.dispose(); this.map = null; this.all = []; this.full.clear(); this.wait = 0; }
}
