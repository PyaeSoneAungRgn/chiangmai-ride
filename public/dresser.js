// "Your rider": choosing the helmet, clothes and scooter colour, with a picture that can be turned round by dragging.
import * as THREE from 'three';
import { Build, scooterBody, scooterFront, wheel } from './models.js';
import { PARTS, paints, anyLook } from './look.js';
import { t as say } from './lang.js';
const PAGES = [['helmet', 'Helmet'], ['rider', 'Rider'], ['scooter', 'Scooter']], VIEW = { helmet: [1.67, -.12, 1.12], rider: [1.27, 0, 2.6], scooter: [.98, .05, 4.3] }; // height looked at, how far forward, distance
export class Dresser {
  constructor(o) { // o: {$, renderer, mat, look(), wear(look), again()}
    Object.assign(this, o); this.page = 'helmet'; this.turn = .7; const c = this.$('dressPic'); let from = null;
    c.onpointerdown = e => { from = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (from === null) return; this.turn -= (e.clientX - from) * .012; from = e.clientX; this.soon(); }; c.onpointerup = c.onpointercancel = () => { from = null; };
    c.onkeydown = e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); this.turn += d * .3; this.soon(); } };
    this.$('dressAny').onclick = () => { this.wear(anyLook()); this.draw(); }; new ResizeObserver(() => { if (!this.$('dress').hidden) this.soon(); }).observe(c);
  }
  open() { this.draw(); this.$('dress').scrollTop = 0; }
  soon() { if (this.asked) return; this.asked = true; requestAnimationFrame(() => { this.asked = false; this.picture(); }); }
  choose(id, n) { this.wear({ ...this.look(), [id]: n }); this.draw(); }
  draw() {
    const look = this.look(), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, was = document.activeElement?.dataset?.pick, tabs = this.$('dressTabs'), box = this.$('dressBody'); tabs.textContent = box.textContent = '';
    for (const [id, name] of PAGES) { const b = make('button', '', say(name)); b.type = 'button'; b.dataset.pick = id; b.setAttribute('aria-pressed', id === this.page); b.onclick = () => { this.page = id; this.draw(); }; tabs.append(b); }
    for (const [id, title, list, page] of PARTS) {
      if (page !== this.page || id === 'second' && !this.twoTone(look) || id === 'visor' && look.hat === 2) continue; const g = make('div', list[0][1] ? 'paints' : 'kinds'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', say(title));
      list.forEach(([name, col], n) => { const b = make('button', '', col ? '' : say(name)); b.type = 'button'; b.dataset.pick = id + n; b.setAttribute('aria-pressed', look[id] === n); if (col) { b.style.setProperty('--c', col); b.setAttribute('aria-label', say(name)); b.title = say(name); } b.onclick = () => this.choose(id, n); g.append(b); }); box.append(make('p', 'lab', say(title)), g);
    }
    if (was) document.querySelector(`#dress [data-pick="${was}"]`)?.focus({ preventScroll: true }); this.soon();
  }
  twoTone(look) { return look.pattern > 0 || [1, 4, 7].includes(look.hat) || look.bag === 3; } // whether the second colour shows anywhere
  dressed() { // the rider on the scooter, built again only when the look has changed
    const look = this.look(), key = JSON.stringify(look); if (key === this.key) return; this.key = key; const L = paints(look);
    if (!this.scene) { this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#cfe0e2'); const sun = new THREE.DirectionalLight('#fff1dc', 2.6), back = new THREE.DirectionalLight('#dcecff', .8); sun.position.set(2.5, 4, 3); back.position.set(-3, 2, -3); this.scene.add(new THREE.HemisphereLight('#e6f1f6', '#b9a58a', 1.5), sun, back); this.cam = new THREE.PerspectiveCamera(30, 1, .05, 30); const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a9b9b4' })); this.scene.add(floor); }
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); } const b = new Build(true); scooterBody(b, L.scooter, { look: L }); scooterFront(b, L.scooter); for (const z of [.78, -.58]) { b.at(0, .26, z); wheel(b); } this.mesh = new THREE.Mesh(b.geo(), this.mat); this.scene.add(this.mesh);
  }
  picture() { // drawn with the game's own renderer, copied to the panel, and then the game's picture is put back
    const c = this.$('dressPic'), r = this.renderer, v = r.domElement; if (this.$('dress').hidden || !c.clientWidth) return; this.dressed(); const k = Math.min(devicePixelRatio || 1, 2, v.width / c.clientWidth, v.height / c.clientHeight), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k), p = r.getPixelRatio();
    const tall = this.page === 'helmet' && [6, 8].includes(this.look().hat) ? 1 : 0, [y0, z, d0] = VIEW[this.page], y = y0 + tall * .1, d = d0 + tall * .4, far = d * Math.max(1, (this.page === 'scooter' ? .92 : .8) / (w / h)), a = this.turn; this.cam.aspect = w / h; this.cam.position.set(Math.sin(a) * far, y + far * .16, z + Math.cos(a) * far); this.cam.lookAt(0, y, z); this.cam.updateProjectionMatrix();
    r.setRenderTarget(null); r.setViewport(0, 0, w / p, h / p); r.setScissor(0, 0, w / p, h / p); r.setScissorTest(true); r.render(this.scene, this.cam); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext('2d').drawImage(v, 0, v.height - h, w, h, 0, 0, w, h);
    r.setScissorTest(false); r.setViewport(0, 0, v.width / p, v.height / p); this.again();
  }
}
