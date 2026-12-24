// Everything the player can change: shortcuts, riding, picture, sound and what is on the screen. Kept in this browser.
import { TIMES } from './sky.js';
import { t as say } from './lang.js';
import { STATIONS } from './radio.js';
const ACTIONS = [
  ['up', 'Faster', ['ArrowUp', 'KeyW']], ['down', 'Slower and stop', ['ArrowDown', 'KeyS']], ['left', 'Steer left', ['ArrowLeft', 'KeyA']], ['right', 'Steer right', ['ArrowRight', 'KeyD']],
  ['use', 'Get off, get on, take a vehicle', ['KeyE', '']], ['job', 'Take the new order, or see all jobs', ['KeyJ', '']], ['stop', 'Stop at a famous place or for an order, take the photo', ['Space', 'KeyF']], ['photo', 'Photo anywhere', ['KeyP', '']], ['map', 'Map', ['KeyN', '']], ['time', 'Change the time of day', ['KeyT', '']],
  ['radio', 'Change the radio station', ['KeyR', '']], ['sound', 'Sound on or off', ['KeyM', '']], ['settings', 'Settings', ['KeyO', '']], ['pause', 'Pause', ['Escape', 'Enter']],
];
const seg = (id, name, note, opts, start) => ({ id, name, note, opts, start }), slider = (id, name, note, start) => ({ id, name, note, slider: true, start });
const PAGES = {
  controls: { name: 'Controls', rows: [seg('swap', 'Touch buttons', 'Which thumb steers', [[0, 'Steer left hand'], [1, 'Steer right hand']], 0)] },
  ride: { name: 'Riding', rows: [
    seg('play', 'Way to ride', 'Chill: nothing can hurt you. Naughty: leave the road, hit things, get off and walk, and take other people’s vehicles.', [['chill', 'Chill'], ['naughty', 'Naughty']], 'chill'),
    seg('cruise', 'Cruising speed', 'The bike holds this by itself, in km/h. Small streets stay slower.', [[30, '30'], [40, '40'], [50, '50'], [60, '60']], 50),
    seg('help', 'Help in bends', 'How much of each bend the bike follows for you', [[.7, 'Less'], [.86, 'Normal'], [.96, 'More']], .86),
    seg('steer', 'Steering', 'How quickly the bike answers', [[.75, 'Relaxed'], [1, 'Normal'], [1.3, 'Quick']], 1),
    seg('orders', 'Calls with new orders', 'Now and then somebody nearby orders something while you ride. You can always look under Jobs.', [[1, 'On'], [0, 'Off']], 1),
    seg('traffic', 'Traffic', 'Other people on the road', [[0, 'None'], [3, 'Light'], [99, 'Normal']], 99),
    seg('top', 'Top speed', 'How fast the bike goes when you hold Faster, in km/h. Bends are harder above 85.', [[60, '60'], [85, '85'], [100, '100'], [120, '120']], 85)] },
  sky: { name: 'Time, weather', rows: [
    seg('when', 'Time of day', 'Now follows the real time in Chiang Mai', TIMES.map(([id, name]) => [id, name]), 'now'),
    seg('clock', 'A time you picked', 'Let the day pass while you ride, or keep it as it is', [[1, 'Moves on'], [0, 'Stays']], 1),
    seg('weather', 'Weather', 'Live follows the real weather in Chiang Mai.', [['live', 'Live'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['mist', 'Mist'], ['rain', 'Rain'], ['storm', 'Storm']], 'live')] },
  picture: { name: 'Picture', rows: [
    seg('quality', 'Picture quality', 'Auto keeps your device cool. High is sharper but makes it work much harder.', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'auto'),
    seg('fps', 'Smoothness', 'Pictures a second. 40 keeps your device cooler. 60 is smoother but about half as much work again.', [[40, '40'], [60, '60']], 40),
    seg('cam', 'Camera', 'How far behind the bike it follows', [[.78, 'Near'], [1, 'Normal'], [1.4, 'Far']], 1)] },
  sound: { name: 'Sound', rows: [
    seg('radio', 'Radio station', 'Made-up stations, with music written for this game. Auto plays the slow one, and the fast one in Naughty mode.', [['auto', 'Auto'], ...STATIONS.map(s => [s.id, s.name]), ['off', 'Radio off']], 'auto'),
    slider('all', 'All sound', '', 100), slider('music', 'Radio', '', 100), slider('fx', 'Bike, wind and crickets', '', 100)] },
  screen: { name: 'Screen', rows: [
    seg('lang', 'Language', 'Street and place names change too, where the map has them', [['en', 'English'], ['th', 'ไทย']], /^th/i.test(navigator.language) ? 'th' : 'en'),
    seg('mini', 'Small map', '', [[1, 'Show'], [0, 'Hide']], 1),
    seg('north', 'Small map direction', 'What is at the top', [[0, 'Road ahead'], [1, 'North']], 0),
    seg('signs', 'Street signs at corners', 'The green signs with the names of the next streets', [[1, 'Show'], [0, 'Hide']], 1)] },
};
// What the maker of a room chooses for everyone who rides along. The order is the order in the room's code.
export const SHARED = ['play', 'cruise', 'top', 'traffic', 'when', 'clock', 'weather'];
export const ROWS = Object.fromEntries(Object.values(PAGES).flatMap(p => p.rows).map(r => [r.id, r]));
export const rulesCode = v => SHARED.map(id => Math.max(0, ROWS[id].opts.findIndex(o => o[0] === v[id])).toString(36)).join('');
export const readRules = code => Object.fromEntries(SHARED.map((id, i) => [id, ROWS[id].opts[parseInt(code?.[i], 36)]?.[0]]).filter(q => q[1] !== undefined)); // a choice this version doesn't know stays as the player has it
const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: '’', Comma: ',', Period: '.', Slash: '/' };
const NEVER = /^(Tab|F\d+|Meta.*|Control.*|Alt.*|OS.*|ContextMenu|CapsLock|NumLock|ScrollLock|PrintScreen|Fn.*|Unidentified|)$/;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = say(text); if (tag === 'button') e.type = 'button'; return e; };

export class Settings {
  constructor(o) { // o: {store, touch, changed(id), needsReload(), may() whether this player may change the room's settings, share() sends them}
    this.own = null; // the player's own values while a room's settings hold
    Object.assign(this, o); const was = this.store.get('settings', {}) || {}; this.v = {}; this.page = this.touch ? 'ride' : 'controls';
    for (const p of Object.values(PAGES)) for (const r of p.rows) this.v[r.id] = this.legal(r, was[r.id]) ? was[r.id] : r.start;
    const k = this.store.get('shortcuts', {}) || {}, used = new Set(), own = new Set(Object.values(k).flat()); this.keys = {}; for (const [id, , d] of ACTIONS) { const mine = Array.isArray(k[id]) && k[id].length === 2 ? k[id] : Object.keys(k).length ? d.map(c => own.has(c) ? '' : c) : d; /* a new action never takes a key that the player already uses */ this.keys[id] = mine.map((c, i) => id === 'pause' && !i ? 'Escape' : typeof c !== 'string' || NEVER.test(c) || c === 'Escape' || used.has(c) ? '' : (used.add(c), c)); }
    this.link(); navigator.keyboard?.getLayoutMap?.().then(m => { this.layout = m; this.link(); this.draw(); this.changed('keys'); }).catch(() => { });
  }
  legal(r, v) { return r.slider ? typeof v === 'number' && v >= 0 && v <= 100 : r.opts.some(o => o[0] === v); }
  link() { this.byKey = {}; for (const [id] of ACTIONS) for (const c of this.keys[id]) if (c) this.byKey[c] = id; }
  action(code) { return this.byKey[code]; }
  label(code) { if (!code) return ''; if (NAMES[code] && !/^[^a-zA-Z←-↓]$/.test(NAMES[code])) return NAMES[code]; const l = this.layout?.get(code); if (l) return l.length === 1 ? l.toUpperCase() : l; return NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2'); }
  key(id) { const k = this.keys[id].find(Boolean); return k ? this.label(k) : ''; } // the main key of an action, to show in hints
  set(id, v) { const shared = this.ruled(id); if (shared && !this.may()) return false; this.v[id] = v; this.save(); this.changed(id); if (shared) this.share(id); return true; }
  ruled(id) { return !!this.own && SHARED.includes(id); }
  save() { this.store.set('settings', { ...this.v, ...this.own }); } // a room's settings are never kept
  room(rules) { // these values hold while riding together. null: the ride is over, and the player's own come back
    const was = { ...this.v }; this.own ||= Object.fromEntries(SHARED.map(id => [id, this.v[id]])); Object.assign(this.v, rules || this.own); if (!rules) this.own = null; for (const id of SHARED) if (was[id] !== this.v[id]) this.changed(id); if (this.box && !this.box.hidden) this.draw();
  }
  bindKey(id, slot, code) { // one key does one thing: taking it from another action says so
    let from = null; for (const [o, name] of ACTIONS) this.keys[o] = this.keys[o].map((c, i) => { if (c !== code || !code || (o === id && i === slot)) return c; if (o !== id) from = [o, name]; return ''; });
    this.keys[id][slot] = code; this.store.set('shortcuts', this.keys); this.link(); this.changed('keys'); return from && say(this.key(from[0]) ? '{0} was “{1}”. That is now only {2}.' : '{0} was “{1}”. That has no key now, so pick a new one for it.', this.label(code), say(from[1]), this.key(from[0]));
  }
  reset() { if (this.page === 'controls') { for (const [id, , d] of ACTIONS) this.keys[id] = [...d]; this.store.set('shortcuts', this.keys); this.link(); } const mine = PAGES[this.page].rows.filter(r => !this.ruled(r.id)); for (const r of mine) this.v[r.id] = r.start; this.save(); this.changed('keys'); for (const r of mine) this.changed(r.id); this.say = this.page === 'controls' ? 'The shortcuts are back to how they were.' : 'This page is back to how it was.'; this.draw(); }
  // ---- the screen
  open(box) { this.box = box; this.say = ''; this.wait = null; this.draw(); }
  tab(id) { this.page = id; this.say = ''; this.wait = null; this.draw(); this.box.querySelector(`[data-tab=${id}]`).focus({ preventScroll: true }); this.box.scrollTop = 0; }
  draw(focus) {
    if (!this.box) return; const box = this.box, tabs = box.querySelector('#setTabs'), body = box.querySelector('#setBody'), P = PAGES[this.page]; tabs.textContent = ''; body.textContent = ''; body.setAttribute('aria-label', say(P.name));
    for (const [id, p] of Object.entries(PAGES)) { const b = make('button', '', p.name); b.dataset.tab = id; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === this.page); b.tabIndex = id === this.page ? 0 : -1; b.onclick = () => this.tab(id); b.onkeydown = e => { const A = Object.keys(PAGES), d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); this.tab(A[(A.indexOf(id) + d + A.length) % A.length]); } }; tabs.append(b); }
    for (const r of P.rows) if (r.id !== 'swap' || this.touch) body.append(r.slider ? this.slide(r) : this.choice(r));
    if (this.page === 'controls') { const list = this.shortcuts(); if (this.touch) { const d = make('details'); d.append(make('summary', '', 'Keyboard shortcuts'), list); d.open = !!this.wait || this.opened; d.ontoggle = () => { this.opened = d.open; }; body.append(d); } else body.append(list); }
    if (this.page === 'picture' && this.needsReload()) { const d = make('div', 'setNote', 'Some of this changes the next time the game loads. '), b = make('button', 'soft', 'Load again now'); b.onclick = () => location.reload(); d.append(b); body.append(d); }
    const foot = make('div', 'setFoot'), told = make('p', 'setSay', this.say || ''); told.setAttribute('role', 'status'); const b = make('button', 'soft', this.page === 'controls' ? 'Reset the controls' : 'Reset this page'); b.onclick = () => this.reset(); foot.append(b, told); body.append(foot); if (focus) body.querySelector(focus)?.focus({ preventScroll: true });
  }
  title(r) { const d = make('div', 'setName'); d.append(make('b', '', r.name)); const note = this.ruled(r.id) ? this.lead() ? 'You choose this for everyone in the room' : 'Chosen for everyone in the room' : this.about?.(r.id) || r.note; if (note) { const n = make('span', '', note); n.dataset.about = r.id; d.append(n); } return d; }
  choice(r) { const row = make('div', 'setRow'), g = make('div', 'seg'); g.style.gridTemplateColumns = `repeat(${r.opts.length > 4 ? 3 : r.opts.length},1fr)`; g.setAttribute('role', 'group'); g.setAttribute('aria-label', say(r.name)); for (const [v, t] of r.opts) { const b = make('button', '', t); b.dataset.set = r.id + ':' + v; b.setAttribute('aria-pressed', this.v[r.id] === v); b.disabled = this.ruled(r.id) && !this.lead(); b.onclick = () => { this.set(r.id, v); this.draw(`[data-set="${r.id}:${v}"]`); }; g.append(b); } row.append(this.title(r), g); return row; }
  slide(r) { const row = make('label', 'setRow'), w = make('div', 'setSlide'), i = make('input'), o = make('output', '', this.v[r.id] + '%'); Object.assign(i, { type: 'range', min: 0, max: 100, step: 5, value: this.v[r.id] }); i.dataset.set = r.id; i.oninput = () => { o.textContent = i.value + '%'; this.set(r.id, +i.value); }; w.append(i, o); row.append(this.title(r), w); return row; }
  shortcuts() {
    const t = make('div', 'keys'); for (const [id, name] of ACTIONS) { const row = make('div', 'setRow keyRow'), w = make('div', 'keyPair'); row.append(make('div', 'setName', name)); this.keys[id].forEach((c, i) => { const on = this.wait?.id === id && this.wait.i === i, fixed = id === 'pause' && !i, b = make(fixed ? 'span' : 'button', 'keyCap' + (on ? ' on' : c ? '' : ' none'), on ? 'Press a key' : this.label(c) || 'Add'); if (!fixed) { b.dataset.key = id + i; b.setAttribute('aria-label', say('{0}: {1}. Change', say(name), c ? this.label(c) : say('no key'))); b.onclick = () => { this.wait = on ? null : { id, i }; this.say = on ? '' : 'Press the new key. Esc cancels, Backspace clears it.'; this.draw(`[data-key=${id}${i}]`); }; } w.append(b); }); row.append(w); t.append(row); } return t;
  }
  capture(e) { // true while a new key is being chosen, so nothing else reacts to it
    const w = this.wait; if (!w || !this.box || this.box.hidden) return false; e.preventDefault(); e.stopPropagation(); if (e.repeat) return true; const c = e.code || ''; if (c === 'Escape') { this.wait = null; this.say = ''; } else if (NEVER.test(c)) { this.say = 'The browser needs that key. Try another one.'; } else { this.wait = null; const clear = c === 'Backspace' || c === 'Delete'; this.say = this.bindKey(w.id, w.i, clear ? '' : c) || ''; if (!this.say && !this.key(w.id)) this.say = 'That has no key now.'; } this.draw(`[data-key=${w.id}${w.i}]`); return true;
  }
}
