// Riding together: a room on the website's own server (src/index.js in the repository) passes everyone's position on.
// Here: the connection, the friends' bikes with their names, and where they are for the maps. Everybody keeps their own traffic.
import * as THREE from 'three';
import { Build, scooterBody, scooterFront, wheel } from './models.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LATE = .32, TURN = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, wrap = a => a - TURN * Math.round(a / TURN);
export const isCode = c => /^[A-HJ-NP-Z2-9]{6}$/.test(c || '');
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => LETTERS[b % 32]).join('');
export const together = !window.claude && !/claude/.test(location.hostname); // the copy on claude.ai has no server for rooms

function distant(b, col) { // a friend further off: a handful of plain blocks in the right colours
  b.box('#1c1d20', 0, .26, .78, .12, .5, .5); b.box('#1c1d20', 0, .26, -.58, .12, .5, .5); b.box(col, 0, .56, -.42, .38, .42, .95); b.box(col, 0, .62, .56, .4, .66, .16); b.box('#2a2c33', 0, .28, .1, .34, .1, 1); b.box('#38507a', 0, .82, .02, .4, .24, .5); b.box('#f4ead2', 0, 1.16, -.2, .44, .56, .3); b.box('#8a5a35', 0, 1.18, -.44, .32, .46, .22); b.box('#f4ead2', 0, 1.14, .12, .62, .12, .5); b.add(BALL, col, 0, 1.6, -.13, .18, .18, .19); b.box('#ff3b2e', 0, .68, -.9, .14, .1, .04);
}
const BALL = new THREE.IcosahedronGeometry(1, 1), at = new THREE.Vector3();
export class Friends {
  constructor(o) { Object.assign(this, o); this.all = new Map(); this.code = null; this.state = 'off'; this.key = newCode() + newCode(); setInterval(() => this.send(), 200); } // o: {scene, mat, colors, mine(), hello(), event(kind, friend)}
  get list() { return [...this.all.values()]; }
  get out() { return this.list.filter(f => f.shown); } // those who are on the road now
  join(code) { this.leave(true); this.code = code; this.tries = 0; this.state = 'joining'; this.open(); }
  open() {
    clearTimeout(this.timer); const code = this.code, ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room/${code}`); this.sent = null;
    this.timer = setTimeout(() => ws.close(), 9000); ws.onopen = () => ws.send(JSON.stringify({ ...this.hello(), k: this.key }));
    ws.onmessage = e => { if (ws === this.ws) this.hear(JSON.parse(e.data)); };
    ws.onclose = e => {
      if (ws !== this.ws) return; clearTimeout(this.timer); this.ws = null; const was = this.state; if (e.code === 4008 || e.code === 4001 || was === 'joining' && this.tries > 1) { this.leave(true); this.event(e.code === 4008 ? 'full' : e.code === 4001 ? 'elsewhere' : 'failed'); return; }
      if (was === 'on') { this.state = 'lost'; this.event('lost'); } this.timer = setTimeout(() => this.open(), Math.min(30000, 700 * 2 ** this.tries++));
    };
  }
  leave(quiet) { clearTimeout(this.timer); const ws = this.ws; this.ws = null; ws?.close(); for (const id of [...this.all.keys()]) this.drop(id); this.code = null; this.state = 'off'; if (!quiet) this.event('left'); }
  again() { if (this.ws?.readyState === 1 && this.state === 'on') this.ws.send(JSON.stringify(this.hello())); } // a new name or colour
  send() {
    if (this.state !== 'on' || this.ws?.readyState !== 1) return; const m = this.mine(), now = performance.now(), s = this.sent, same = s && Math.abs(m.x - s.x) + Math.abs(m.z - s.z) < .05 && m.f === s.f && Math.abs(m.h - s.h) < .02; if (same && now - s.t < (s.rest ? 5000 : 0)) return;
    const r = (v, k) => Math.round(v * k) / k; this.ws.send(JSON.stringify([Math.round(now), r(m.x, 100), r(m.z, 100), r(m.y, 100), r(m.h, 1000), same ? 0 : r(m.v, 10), r(m.lean, 100), m.f])); this.sent = { ...m, t: now, rest: same };
  }
  hear(m) {
    if (Array.isArray(m)) { this.move(this.all.get(m[0]), m.slice(1)); return; }
    if (m.you) { clearTimeout(this.timer); const back = this.state === 'lost'; for (const id of [...this.all.keys()]) if (!m.all.some(q => q.id === id)) this.drop(id); for (const q of m.all) { this.meet(q); if (q.p) this.move(this.all.get(q.id), q.p); } this.state = 'on'; this.tries = 0; this.event(back ? 'back' : 'joined'); }
    else if (m.in) { const f = this.meet(m.in); this.event(m.in.new ? 'in' : 'changed', f); }
    else if (m.out) { const f = this.all.get(m.out); this.drop(m.out); if (f) this.event('out', f); }
  }
  meet(q) {
    let f = this.all.get(q.id); if (f && f.name === q.n && f.c === q.c) return f; const was = f; if (f) this.undress(f); f = { id: q.id, S: [], lag: Infinity, ...was, name: q.n, c: q.c, color: this.colors[q.c]?.[1] || this.colors[0][1] };
    f.mesh = new THREE.Group(); f.tilt = new THREE.Group(); [f.near, f.mid, f.dot] = [0, 1, 2].map(n => { const b = new Build(!n); if (n < 2) { scooterBody(b, f.color); scooterFront(b, f.color); for (const z of [.78, -.58]) { b.at(0, .26, z); wheel(b); } } else distant(b, f.color); const o = new THREE.Mesh(b.geo(), this.mat); o.castShadow = !n; f.tilt.add(o); return o; });
    f.mesh.add(f.tilt); f.mesh.rotation.order = 'YXZ'; f.mesh.visible = false; f.tag = this.sign(f); f.tag.visible = false; this.scene.add(f.mesh, f.tag); this.all.set(q.id, f); return f;
  }
  sign(f) { // the name above the bike, the same size near and far
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '500 34px Mitr, sans-serif'; g.font = font; const w = Math.ceil(g.measureText(f.name).width) + 62; c.width = w; c.height = 60; g.font = font; g.fillStyle = 'rgba(43,26,20,.82)'; g.beginPath(); g.roundRect(0, 0, w, 60, 18); g.fill(); g.fillStyle = f.color; g.beginPath(); g.arc(28, 30, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(f.name, 48, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.wide = w / 60; s.renderOrder = 50; return s;
  }
  undress(f) { this.scene.remove(f.mesh, f.tag); f.mesh.traverse(o => o.geometry?.dispose()); f.tag.material.map.dispose(); f.tag.material.dispose(); }
  drop(id) { const f = this.all.get(id); if (!f) return; this.undress(f); this.all.delete(id); }
  move(f, [t, x, z, y, h, v, lean, s]) { if (!f) return; t /= 1000; const now = performance.now() / 1000, L = f.S.at(-1); if (L && t <= L.t) { if (L.t - t > 5) { f.S = []; f.lag = Infinity; } else return; } f.lag = Math.min(f.lag + .0005, now - t); f.heard = now; f.S.push({ t, x, z, y, h, v, lean, s }); if (f.S.length > 12) f.S.shift(); }
  step(cam) { // every picture: each friend a third of a second late, so that there is always a next position to ride towards
    const now = performance.now() / 1000; for (const f of this.all.values()) {
      const S = f.S, L = S.at(-1); f.shown = !!L && L.s !== 2 && now - f.heard < 20; if (!f.shown) { f.mesh.visible = f.tag.visible = false; continue; }
      const t = now - f.lag - LATE; let i = S.length - 1; while (i > 0 && S[i].t > t) i--; const a = S[i], b = S[i + 1]; let x, y, z, h, lean;
      if (b && Math.hypot(b.x - a.x, b.z - a.z) < 60) { const k = Math.min(1, Math.max(0, (t - a.t) / Math.min(b.t - a.t, .5))); x = mix(a.x, b.x, k); y = mix(a.y, b.y, k); z = mix(a.z, b.z, k); h = a.h + wrap(b.h - a.h) * k; lean = mix(a.lean, b.lean, k); }
      else { const k = Math.min(.8, Math.max(0, t - a.t)) * a.v; x = a.x + Math.sin(a.h) * k; z = a.z + Math.cos(a.h) * k; y = a.y; h = a.h; lean = a.lean; }
      f.x = x; f.z = z; f.y = y; f.h = h; f.v = L.v; f.down = L.s === 1; const d = Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z); f.far = d; f.mesh.visible = d < 700; f.near.visible = d < 12; f.mid.visible = d >= 12 && d < 24; f.dot.visible = d >= 24; f.tag.visible = d > 2 && d < 1500; f.mesh.position.set(x, y + (f.down ? .22 : 0), z); f.mesh.rotation.y = h; f.tilt.rotation.z = f.down ? 1.4 : lean;
      const k = Math.max(.34, d * .034) * Math.min(1.5, Math.tan(cam.fov * Math.PI / 360) / .5); f.tag.scale.set(k * f.tag.wide, k, 1); f.tag.position.set(x, y + 2.15 + k * .5, z); f.k = k;
    }
    const T = this.list.filter(f => f.tag.visible).sort((a, b) => a.far - b.far), put = []; for (const f of T) { // names of riders close together are stacked, the nearest one lowest
      at.copy(f.tag.position).project(cam); if (at.z > 1) continue; const h = 1 / (Math.tan(cam.fov * Math.PI / 360) * f.far) * f.k, w = h * f.tag.wide / cam.aspect; let y = at.y; for (let again = 1; again;) { again = 0; for (const q of put) if (Math.abs(at.x - q.x) < (w + q.w) / 2 && Math.abs(y - q.y) < (h + q.h) / 2 * .98) { y = q.y + (h + q.h) / 2; again = 1; } } f.tag.position.y += (y - at.y) / h * f.k; put.push({ x: at.x, y, w, h });
    }
  }
}
