// "Where do you want to start?" Nobody rides until a place is chosen here or on the map.
const AREAS = [['all', 'All places'], ['old', 'Old city'], ['city', 'Around town'], ['hill', 'Mountain'], ['out', 'Further out']];
const OF = { gate: 'old', kings: 'old', chedi: 'old', singh: 'old', market: 'old', buak: 'old', silver: 'old', srivichai: 'hill', phalat: 'hill', view: 'hill', view2: 'hill', temple: 'hill', bhubing: 'hill', doipui: 'hill', doikham: 'out', rajapruek: 'out', safari: 'out', taotao: 'out', stadium: 'out', canyon: 'out', liam: 'out', maejo: 'out' };
import { t as say, nm, sub, thai } from './lang.js';
const FIRST = ['gate', 'temple', 'singh', 'kings', 'chedi', 'mall', 'uni', 'doikham', 'srivichai', 'liam', 'suandok', 'market'];
export class StartScreen {
  constructor(o) { // o: {$, sights, last(), go(choice), map()}
    Object.assign(this, o); const $ = this.$, rank = m => { const i = FIRST.indexOf(m.id); return i < 0 ? 99 : i; }; this.list = [...this.sights].sort((a, b) => rank(a) - rank(b)); this.area = 'all'; this.sel = null;
    for (const [id, name] of AREAS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = say(name); b.dataset.area = id; b.onclick = () => { this.area = id; this.draw(); $('places').scrollTop = 0; }; $('areas').append(b); }
    for (const m of this.list) { const b = document.createElement('button'), im = new Image(), n = document.createElement('b'), t = document.createElement('span'); b.type = 'button'; b.className = 'place'; b.dataset.place = m.id; im.loading = 'lazy'; im.width = 400; im.height = 250; im.alt = ''; im.src = `places/${m.id}.jpg`; b.append(im, n, t); b.onclick = () => this.choose(m); b.ondblclick = () => this.ride(); $('places').append(b); }
    $('lastPlace').onclick = () => this.choose(this.old); $('anyPlace').onclick = () => { const A = this.list.filter(m => m !== this.sel && this.shown(m)), m = A[Math.random() * A.length | 0]; this.choose(m); $('places').querySelector(`[data-place=${m.id}]`).scrollIntoView({ block: 'center' }); }; $('onMap').onclick = () => this.map(); $('ride').onclick = () => this.ride();
  }
  shown(m) { return this.area === 'all' || (OF[m.id] || 'city') === this.area; }
  open() { this.sel = null; this.old = this.last(); const b = this.$('lastPlace'); b.hidden = !this.old; if (this.old) this.$('lastName').textContent = this.old.name; this.draw(); this.$('places').scrollTop = 0; }
  choose(m) { this.sel = m; this.draw(); }
  ride() { if (this.sel) this.go(this.sel); }
  draw() {
    const $ = this.$, s = this.sel; for (const b of $('areas').children) { b.setAttribute('aria-pressed', b.dataset.area === this.area); b.textContent = say(AREAS.find(a => a[0] === b.dataset.area)[1]); } for (const b of $('places').querySelectorAll('.place')) { const m = this.sights.find(m => m.id === b.dataset.place); b.hidden = !this.shown(m); b.children[1].textContent = nm(m); b.children[2].textContent = sub(m); b.children[2].lang = thai() ? 'en' : 'th'; b.setAttribute('aria-pressed', m === s); }
    $('lastPlace').setAttribute('aria-pressed', !!s && s === this.old); $('chosen').textContent = s ? nm(s) : say('Choose a place first'); $('chosenNote').textContent = say(s ? s.note || '' : 'You can also pick any street on the map.'); $('ride').disabled = !s;
  }
}
