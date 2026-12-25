// "Your rider": choosing the helmet, clothes and motorbike, with a picture that can be turned round by dragging. What isn't the player's yet can be tried on in the picture, and bought.
import * as THREE from 'three';
import { Build } from './models.js';
import { bikeStill, bikeRider, headAt } from './bikes.js';
import { OWNS } from './feel.js';
import { shared } from './real.js';
import { PARTS, PRICE, SUIT, PLAINLY, paints, anyLook } from './look.js';
import { coins, aloud } from './jobs.js';
import { t as say } from './lang.js';
const PAGES = [['helmet', 'Helmet'], ['rider', 'Rider'], ['scooter', 'Motorbike']], VIEW = { helmet: [1.67, -.12, 1.12], rider: [1.27, 0, 2.6], scooter: [.93, .02, 4.5] }; // height looked at, how far forward, distance
const HATS = ['hatCol', 'second', 'pattern', 'visor'], TALL = { 6: 1, 8: 1, 9: .5, 10: .8, 11: .9, 13: 1, 15: 1.2, 16: .5, 17: 1 }, LAMP = 15, make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
export class Dresser {
  constructor(o) { // o: {$, renderer, mat, look(), wear(look), again(), shop, store, earn() opens the jobs}
    Object.assign(this, o); this.page = 'helmet'; this.turn = .7; this.on = { ...o.look() }; this.hats = o.store.get('hats', {}); /* the colours each helmet was last worn in */ const c = this.$('dressPic'); let from = null;
    c.onpointerdown = e => { from = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (from === null) return; this.turn -= (e.clientX - from) * .012; from = e.clientX; this.soon(); }; c.onpointerup = c.onpointercancel = () => { from = null; };
    c.onkeydown = e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); this.turn += d * .3; this.soon(); } };
    this.$('dressAny').onclick = () => { this.on = anyLook({ bike: this.look().bike }, (id, n) => this.shop.has(id, n)); this.keep(); this.draw(); }; new ResizeObserver(() => { if (!this.$('dress').hidden) this.soon(); }).observe(c);
  }
  open(page) { this.on = { ...this.look() }; if (page) this.page = page; this.glad = false; this.draw(); this.$('dress').scrollTop = 0; }
  soon() { if (this.asked) return; this.asked = true; requestAnimationFrame(() => { this.asked = false; this.picture(); }); }
  keep() { // what the player wears from now on: all of it, except for what they only try on
    const old = this.look(), L = { ...this.on }; if (!this.shop.has('bike', L.bike)) L.bike = old.bike; if (!this.shop.has('hat', L.hat)) for (const id of ['hat', ...HATS]) L[id] = old[id]; if (PARTS.some(([id]) => L[id] !== old[id])) this.wear(L);
  }
  choose(id, n) {
    this.glad = false; const old = this.on; this.on = { ...old, [id]: n };
    if (id === 'hat' && n !== old.hat) { this.hats[old.hat] = HATS.map(k => old[k]); this.store.set('hats', this.hats); const was = this.hats[n], suit = SUIT[n]; if (was) HATS.forEach((k, i) => { this.on[k] = was[i]; }); else if (suit) Object.assign(this.on, { hatCol: suit[0], second: suit[1], pattern: 0, visor: 0 }); }
    if (!this.shop.has(id, n) && this.shop.purse() < this.shop.price(id, n)) this.shop.want(id, n); this.keep(); this.draw();
  }
  get trial() { const id = { helmet: 'hat', scooter: 'bike' }[this.page]; return id && !this.shop.has(id, this.on[id]) ? { id, n: this.on[id], price: this.shop.price(id, this.on[id]) } : null; } // what is only tried on, on this page
  offer() { // below the picture: what it costs, or how much is missing
    const q = this.trial, box = this.$('dressBuy'), have = this.shop.purse(); const purse = this.$('dressPurse'); purse.textContent = coins(have); purse.setAttribute('aria-label', aloud(have)); box.hidden = !q && !this.glad; this.$('dressAny').hidden = !box.hidden; box.textContent = ''; box.classList.toggle('glad', !q && !!this.glad); if (box.hidden) return; const t = make('div'); box.append(t); if (!q) { t.append(make('b', '', this.glad), make('span', '', say('It’s yours!'))); return; }
    const less = q.price - have, b = make('button', 'main', less > 0 ? say('Earn coins') : say('Buy for {0}', coins(q.price))); b.dataset.pick = 'buy'; t.append(make('b', '', less > 0 ? say('{0}, {1}', this.shop.name(q.id, q.n), coins(q.price)) : this.shop.name(q.id, q.n)), make('span', '', less > 0 ? say('{0} more to go.', coins(less)) : say('You have {0}.', coins(have)))); if (less > 0) { const m = make('i'); m.style.setProperty('--k', have / q.price * 100 + '%'); t.append(m); }
    b.onclick = () => { if (less > 0) { this.earn(); return; } if (this.shop.buy(q.id, q.n)) { this.glad = this.shop.name(q.id, q.n); this.keep(); this.draw(); } }; box.append(b);
  }
  draw() {
    const look = this.on, was = document.activeElement?.dataset?.pick, tabs = this.$('dressTabs'), box = this.$('dressBody'); tabs.textContent = box.textContent = '';
    for (const [id, name] of PAGES) { const b = make('button', '', say(name)); b.dataset.pick = id; b.setAttribute('aria-pressed', id === this.page); b.onclick = () => { this.page = id; this.glad = false; this.draw(); }; tabs.append(b); }
    const show = page => PARTS.filter(p => p[3] === page).sort((a, b) => (b[0] === 'bike') - (a[0] === 'bike')); for (const [id, title, list] of show(this.page)) {
      if (id === 'second' && !this.twoTone(look) || id === 'visor' && [2, 10].includes(look.hat) || id === 'pattern' && PLAINLY.has(look.hat)) continue; let g; const group = name => { g = make('div', list[0][1] ? 'paints' : 'kinds'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', say(name)); box.append(make('p', 'lab', say(name)), g); }; group(title);
      list.forEach(([name, col], n) => {
        const dear = !this.shop.has(id, n); if (id === 'hat' && PRICE.hat[n] && !PRICE.hat[n - 1]) group('Helmets to buy'); const b = make('button', dear ? 'dear' : '', col ? '' : say(name)); b.dataset.pick = id + n; b.setAttribute('aria-pressed', look[id] === n); if (col) { b.style.setProperty('--c', col); b.setAttribute('aria-label', say(name)); b.title = say(name); } if (dear) b.append(make('small', '', coins(this.shop.price(id, n)))); b.onclick = () => this.choose(id, n); g.append(b);
      }); if (id === 'bike') box.append(this.facts(look.bike));
    }
    this.offer(); if (was) document.querySelector(`#dress [data-pick="${was}"]`)?.focus({ preventScroll: true }); this.soon();
  }
  facts(n) { // how a motorbike rides, next to the best one
    const F = OWNS[n], d = make('dl', 'facts'), row = (name, v, a, z) => { const q = make('div'), i = make('dd'); i.style.setProperty('--k', Math.round(100 * (v - a) / (z - a)) + '%'); i.append(make('i')); i.setAttribute('aria-label', Math.round(10 * (v - a) / (z - a)) + '/10'); q.append(make('dt', '', say(name)), i); d.append(q); }; const most = k => Math.max(...OWNS.map(f => f[k])); row('Speed', F.top, .86, most('top')); row('Pull', F.gas, 2.4, most('gas')); row('Bends', F.grip, 3.1, most('grip')); d.prepend(make('p', '', say(F.tell))); return d;
  }
  twoTone(look) { return look.pattern > 0 && !PLAINLY.has(look.hat) || [1, 4, 7, 10, 12, 13, 14, 15, 16, 17].includes(look.hat) || look.bag === 3; } // whether the second colour shows anywhere
  dressed() { // the rider on the motorbike, built again only when the look has changed
    const look = this.on, key = JSON.stringify(look); if (key === this.key) return; this.key = key; const L = paints(look);
    if (!this.scene) { this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#cfe0e2'); const sun = new THREE.DirectionalLight('#fff1dc', 2.6), back = new THREE.DirectionalLight('#dcecff', .8); sun.position.set(2.5, 4, 3); back.position.set(-3, 2, -3); this.scene.add(new THREE.HemisphereLight('#e6f1f6', '#b9a58a', 1.5), sun, back); this.cam = new THREE.PerspectiveCamera(30, 1, .05, 30); const floor = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#a9b9b4' })); this.scene.add(floor); }
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); } const b = new Build(true); bikeStill(b, look.bike, L.scooter); bikeRider(b, look.bike, L); this.mesh = new THREE.Mesh(b.geo(), this.mat); this.scene.add(this.mesh);
  }
  picture() { // drawn with the game's own renderer, copied to the panel, and then the game's picture is put back
    const c = this.$('dressPic'), r = this.renderer, v = r.domElement; if (this.$('dress').hidden || !c.clientWidth) return; this.dressed(); const k = Math.min(devicePixelRatio || 1, 2, v.width / c.clientWidth, v.height / c.clientHeight), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k), p = r.getPixelRatio();
    const tall = this.page === 'helmet' ? TALL[this.on.hat] || 0 : 0, [y0, z0, d0] = VIEW[this.page], [up, on] = this.page === 'scooter' ? [0, 0] : this.lift(), y = y0 + tall * .06 + up, z = z0 + on, d = d0 + tall * .3, far = d * Math.max(1, (this.page === 'scooter' ? .92 : .8) / (w / h)), a = this.turn, day = shared.day.value; this.cam.aspect = w / h; this.cam.position.set(Math.sin(a) * far, y + far * .16, z + Math.cos(a) * far); this.cam.lookAt(0, y, z); this.cam.updateProjectionMatrix(); shared.day.value = this.on.hat === LAMP ? .55 : 1; // the lantern shows that it glows
    r.setRenderTarget(null); r.setViewport(0, 0, w / p, h / p); r.setScissor(0, 0, w / p, h / p); r.setScissorTest(true); r.render(this.scene, this.cam); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } c.getContext('2d').drawImage(v, 0, v.height - h, w, h, 0, 0, w, h);
    shared.day.value = day; r.setScissorTest(false); r.setViewport(0, 0, v.width / p, v.height / p); this.again();
  }
  lift() { const p = headAt(this.on.bike); return [p[0] - 1.6, p[1] + .13]; } // how much higher and further forward the head is than on the scooter
}
