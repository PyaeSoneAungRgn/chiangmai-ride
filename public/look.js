// How a rider looks: the choices, a short code for each look (kept on the device and sent to friends), and the shapes of helmets and bags.
import * as THREE from 'three';
import { fancy, PLAINLY, COVER } from './hats.js';
import { visage, inHelmet } from './body.js';
export { PLAINLY };
export const PAINTS = [['Sky', '#3f9fb5'], ['Red', '#c8322b'], ['Mango', '#f0a92b'], ['Jade', '#2f8a66'], ['Cream', '#efe3c6'], ['Black', '#1b1c22'], ['White', '#f4f4f1'], ['Pink', '#e86f9c'], ['Orange', '#e8702a'], ['Purple', '#6d4a9c'], ['Navy', '#27406e'], ['Lime', '#9cc23c']];
const TROUSERS = [['Denim', '#38507a'], ['Black', '#26282e'], ['Khaki', '#b49a6c'], ['Olive', '#5b6440'], ['Grey', '#7d8088'], ['Maroon', '#6e2c34']], SKIN = [['Skin tone 1', '#f0c9a4'], ['Skin tone 2', '#dba77c'], ['Skin tone 3', '#c98d62'], ['Skin tone 4', '#9c6640'], ['Skin tone 5', '#6a4329']], VISOR = [['Dark', '#10171b'], ['Gold', '#d9a23a'], ['Blue', '#2f7fd0'], ['Rose', '#d0568f'], ['Green', '#2fa27a']];
const names = (...a) => a.map(n => [n]);
// [name in the look, heading, choices, page]. The order is the order in the code, so new ones go at the end.
export const PARTS = [
  ['scooter', 'Colour', PAINTS, 'scooter'],
  ['hat', 'Helmet', names('Full face', 'Open face', 'Half shell', 'Goggles', 'Off-road', 'Cat ears', 'Rabbit ears', 'Mohawk', 'Elephant', 'Durian', 'Straw hat', 'Shark', 'Songkran bucket', 'Unicorn', 'Panda', 'Sky lantern', 'Astronaut', 'Naga'), 'helmet'],
  ['hatCol', 'Helmet colour', PAINTS, 'helmet'],
  ['pattern', 'Pattern', names('Plain', 'Stripe', 'Two stripes', 'Two colours', 'Checks', 'Dots', 'Flower'), 'helmet'],
  ['second', 'Second colour', PAINTS, 'helmet'],
  ['visor', 'Visor', VISOR, 'helmet'],
  ['shirt', 'Shirt', PAINTS, 'rider'], ['trousers', 'Trousers', TROUSERS, 'rider'], ['skin', 'Skin tone', SKIN, 'rider'],
  ['bag', 'On the back', names('Nothing', 'Backpack', 'Guitar', 'Delivery box'), 'rider'],
  ['bike', 'Motorbike', names('City scooter', 'Cub', 'Big scooter', 'Trail bike', 'Roadster', 'Sport bike'), 'scooter'], // their shapes are in bikes.js, in the same order
];
// What has to be bought with Trip Coins. Everything else is free.
export const PRICE = { hat: { 9: 120, 10: 150, 11: 180, 12: 200, 13: 250, 14: 300, 15: 400, 16: 500, 17: 600 }, bike: { 1: 400, 2: 900, 3: 1400, 4: 2000, 5: 3500 } };
export const SUIT = { 9: [11, 7], 10: [4, 1], 11: [10, 6], 12: [1, 2], 13: [6, 7], 14: [6, 5], 15: [2, 1], 16: [6, 8], 17: [3, 2] }; // the colours such a helmet looks best in: the first and the second
export const encode = look => PARTS.map(([id]) => look[id].toString(36)).join('');
export function decode(code, colour = 0) { // anything missing or unknown becomes the plain rider in the scooter's colour
  const plain = { scooter: colour, hat: 0, hatCol: colour, pattern: 0, second: 6, visor: 0, shirt: 4, trousers: 0, skin: 2, bag: 1, bike: 0 }, o = {}; PARTS.forEach(([id, , list], i) => { const n = parseInt(String(code || '')[i], 36); o[id] = n < list.length ? n : list[plain[id]] ? plain[id] : 0; }); return o;
}
export function anyLook(keep = {}, may = (id, n) => !PRICE[id]?.[n]) { // a random look out of what one may choose; the pattern always shows against the helmet
  const o = {}; for (const [id, , list] of PARTS) { const L = list.map((_, n) => n).filter(n => may(id, n)); o[id] = L[Math.floor(Math.random() * L.length)]; } while (o.second === o.hatCol) o.second = Math.floor(Math.random() * PAINTS.length); return { ...o, ...keep };
}
export const paints = look => Object.fromEntries(PARTS.map(([id, , list]) => [id, list[look[id]][1] ?? look[id]])); // the colours and numbers the shapes below use
export const PLAIN = paints(decode('', 0));

const made = new Map(), keep = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); }; let fine = true; // fine: close up, otherwise with far fewer corners
const patch = (side, a, b) => keep('patch' + [side, a, b, fine], () => new THREE.SphereGeometry(1, fine ? 24 : 9, fine ? 8 : 3, Math.PI / 2 - side, side * 2, a, b - a).toNonIndexed()), behind = (side, a, b) => keep('behind' + [side, a, b, fine], () => new THREE.SphereGeometry(1, fine ? 26 : 10, fine ? 12 : 5, Math.PI / 2 + side, Math.PI * 2 - side * 2, a, b - a).toNonIndexed()); // part of a ball: the front, side radians to each hand, or all but that
const ball = () => keep('ball' + fine, () => new THREE.SphereGeometry(1, fine ? 26 : 12, fine ? 18 : 8).toNonIndexed()), small = () => keep('small' + fine, () => fine ? new THREE.SphereGeometry(1, 14, 9).toNonIndexed() : new THREE.IcosahedronGeometry(1, 1)), dot = () => keep('dot' + fine, () => new THREE.IcosahedronGeometry(1, fine ? 1 : 0)), slice = (a, b) => keep('slice' + [a, b, fine], () => new THREE.SphereGeometry(1, fine ? 26 : 12, fine ? 10 : 4, 0, Math.PI * 2, a, b - a).toNonIndexed()), cone = () => keep('cone', () => new THREE.ConeGeometry(1, 1, 12).toNonIndexed());
function band(x0, x1, a0, a1) { // a strip over the top of a ball of radius 1, from front (negative) to back, x0 to x1 across
  return keep(['band', x0, x1, a0, a1, fine].join(), () => { const n = Math.max(1, Math.ceil((a1 - a0) / (fine ? .12 : .4))), P = [], at = (x, a) => { const r = Math.sqrt(1 - x * x); return [x, r * Math.cos(a), -r * Math.sin(a)]; }; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; for (const q of [[x0, a], [x1, a], [x0, b], [x1, a], [x1, b], [x0, b]]) P.push(...at(...q)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P, 3)); return g; });
}
const GLOSS = [.24, 0], SOFT = [.88, 0], DARK = '#1c1d20', HAIR = '#241a16', INNER = '#f0a7b8';
export function helmet(b, x, y, z, L) { // the head, with x, y, z in the middle of it, looking along +z
  fine = !!b.fine; const was = b.fin, whole = ball(), put = (g, col, dx, dy, dz, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { const m = Math.max(sx, sy, sz); b.add(g !== whole || m > .13 ? g : m > .035 ? small() : dot(), col, x + dx, y + dy, z + dz, sx, sy, sz, rx, ry, rz); }, { hat, hatCol: A, second: B, skin } = L, straw = hat === 10, open = hat === 1 || hat === 2 || hat === 3 || straw, half = hat === 2 || straw, big = hat === 16 ? 1.13 : 1, R = half ? [.182, .165, .196] : [.175, .1715, .189], up = half ? .02 : 0;
  if (open && fine) { // a face, with the padding of the helmet or hair around it
    b.fin = SOFT; const at = b.base.clone(); visage(inHelmet(b, x, y, z), skin); b.base.copy(at); if (half) { put(behind(1.2, .5, 2.05), HAIR, 0, -.012, -.012, .148, .16, .168); put(ball(), DARK, 0, .035, -.004, .172, .035, .182); } else put(ball(), DARK, 0, 0, -.03, .16, .157, .152); if (!straw) for (const s of [-1, 1]) b.bar(DARK, [x + s * .148, y - .06, z + .03], [x + s * .05, y - .196, z + .075], .007);
  } else if (open) { b.fin = SOFT; put(ball(), skin, 0, -.02, .004, .156, .16, .172); if (half) put(behind(1.25, .5, 2.15), HAIR, 0, -.012, 0, .164, .164, .18); const f = .173; for (const s of [-1, 1]) { put(ball(), DARK, s * .052, -.025, f - .008, .015, .02, .012); if (half) put(ball(), DARK, s * .152, -.08, .03, .012, .075, .014, .3); } put(ball(), skin, 0, -.062, f + .002, .017, .02, .02); }
  b.fin = GLOSS; if (hat === 1 || hat === 3) { put(slice(0, 1.22), A, 0, 0, 0, ...R); put(behind(1.12, 1.22, 2.5), A, 0, 0, 0, ...R); } else if (!COVER.has(hat)) put(half ? slice(0, 1.62) : ball(), A, 0, up, 0, R[0] * big, R[1] * big, R[2] * big); if (half && !straw) put(slice(1.42, 1.66), DARK, 0, up, 0, R[0] * 1.02, R[1] * 1.02, R[2] * 1.02);
  if (!open && !COVER.has(hat) && hat !== 16) { b.fin = [.07, L.visor === '#10171b' ? 0 : .65]; put(patch(1.3, 1.24, 1.98), L.visor, 0, 0, .003, R[0] * 1.03, R[1] * 1.03, R[2] * 1.03); b.fin = GLOSS; }
  if (hat === 1) { b.fin = [.07, .3]; put(patch(1.35, .86, 1.36), L.visor, 0, .006, .012, .187, .186, .206); b.fin = GLOSS; put(ball(), B, .172, .03, .02, .014, .03, .03); put(ball(), B, -.172, .03, .02, .014, .03, .03); }
  if (half && !straw) put(slice(1.2, 1.62), A, 0, .008, .03, .176, .13, .215);
  if (hat > 8) { fancy(b, hat, put, L, R); b.fin = GLOSS; }
  if (hat === 3) { put(slice(1.02, 1.28), DARK, 0, 0, 0, R[0] * 1.025, R[1] * 1.025, R[2] * 1.025); for (const s of [-1, 1]) { put(ball(), '#c9ced4', s * .062, .07, .164, .058, .045, .03, -.35, s * .25); b.fin = [.07, .5]; put(ball(), L.visor, s * .064, .072, .174, .046, .035, .028, -.35, s * .25); b.fin = GLOSS; } }
  if (hat === 4) { put(ball(), B, 0, .115, .17, .125, .016, .15, -.12); put(ball(), A, 0, -.105, .13, .1, .055, .115); put(ball(), DARK, 0, -.1, .232, .05, .02, .02); for (const s of [-1, 1]) put(ball(), DARK, s * .17, 0, .02, .016, .028, .07); }
  if (hat === 5) for (const s of [-1, 1]) { put(cone(), A, s * .1, .185, -.01, .066, .13, .04, 0, 0, -s * .3); put(cone(), INNER, s * .1, .177, .012, .042, .095, .026, 0, 0, -s * .3); }
  if (hat === 6) for (const s of [-1, 1]) { put(ball(), A, s * .085, .28, -.02, .042, .15, .028, -.12, 0, -s * .2); put(ball(), INNER, s * .085, .28, .002, .026, .115, .016, -.12, 0, -s * .2); }
  if (hat === 7) for (let i = 0; i < 9; i++) { const a = -.6 + i * .33, h = .15 - Math.abs(i - 3.4) * .012; put(cone(), B, 0, (R[1] + h * .34) * Math.cos(a), -(R[2] + h * .34) * Math.sin(a), .026, h, .046, -a); }
  if (hat === 8) { for (const s of [-1, 1]) { put(ball(), A, s * .225, .02, -.03, .1, .125, .022, 0, s * .45, s * .15); put(ball(), INNER, s * .228, .015, -.012, .072, .092, .016, 0, s * .45, s * .15); put(ball(), '#fbf6ea', s * .07, -.1, .185, .016, .016, .05, .5); } const T = [[0, .1, .16], [0, .125, .235], [0, .165, .29], [0, .225, .315], [0, .285, .305]]; for (let i = 0; i < 4; i++) { const p = q => [x + q[0], y + q[1], z + q[2]]; b.bar(A, p(T[i]), p(T[i + 1]), .037 - i * .005); put(ball(), A, ...T[i + 1], .0385 - i * .005); } }
  if (PLAINLY.has(hat)) { b.fin = was; return; }
  // the pattern lies just outside the shell, clear of the visor
  const k = 1.022 * big, S = R.map(v => v * k), from = half ? -1.25 : -.72, to = half ? 1.3 : 2.5, on = (g, col = B, q = S) => put(g, col, 0, up, 0, ...q), p = L.pattern;
  if (p === 1) on(band(-.24, .24, from, to)); else if (p === 2) for (const s of [-1, 1]) on(band(s > 0 ? .14 : -.36, s > 0 ? .36 : -.14, from, to));
  else if (p === 3) { if (half) on(slice(.95, 1.45)); else on(slice(1.75, 3.1)); }
  else if (p === 4) { const n = half ? 7 : 9, d = (to - from) / n; for (let i = 0; i < n; i++) for (const c of [-1, 0, 1]) if ((i + c) & 1) on(band(c * .3 - .15, c * .3 + .15, from + i * d, from + (i + 1) * d)); }
  else if (p === 5 || p === 6) { const D = half ? [[0, -.75], [0, .1], [0, .95], [.55, -.4], [-.55, -.4], [.6, .6], [-.6, .6]] : [[0, -.5], [0, .3], [0, 1.1], [0, 1.9], [.55, -.1], [-.55, -.1], [.62, .75], [-.62, .75], [.6, 1.6], [-.6, 1.6]], spot = (sx, a, r, col, out = 1) => { const c = Math.sqrt(1 - sx * sx); put(ball(), col, sx * R[0] * out, up + c * Math.cos(a) * R[1] * out, -c * Math.sin(a) * R[2] * out, r); };
    if (p === 5) for (const [sx, a] of D) spot(sx, a, .034, B, .9); else for (const [sx, a] of half ? [D[1], D[3], D[4], D[2]] : [D[1], D[3], D[6], D[7]]) { for (let i = 0; i < 5; i++) { const t = i * 1.2566; spot(sx + Math.cos(t) * .19 * Math.sqrt(1 - sx * sx), a + Math.sin(t) * .2, .023, B, .965); } spot(sx, a, .019, B === '#f0a92b' ? '#f4f4f1' : '#f0a92b', 1.0); } }
  b.fin = was;
}
const CAPS = (r, l) => keep('caps' + [r, l, fine], () => new THREE.CapsuleGeometry(r, l, fine ? 6 : 2, fine ? 16 : 8).toNonIndexed());
export function bag(b, x, y, z, tilt, L) { // x, y, z: the middle of the back
  const was = b.fin; b.fin = SOFT; fine = !!b.fine;
  if (L.bag === 1) { b.add(CAPS(.15, .22), '#8a5a35', x, y, z, 1.05, 1, .75, tilt); b.box('#6d4327', x, y - .16, z - .14, .2, .16, .07); b.bar('#c98d2b', [x - .13, y + .24, z], [x + .13, y + .24, z], .035); }
  if (L.bag === 2) { const c = '#23242a'; b.add(ball(), c, x + .02, y - .13, z - .02, .2, .2, .075, tilt, 0, .25); b.add(ball(), c, x - .04, y + .09, z - .01, .15, .15, .07, tilt, 0, .25); b.bar(c, [x - .06, y + .15, z], [x - .16, y + .56, z + .03], .045); b.box(c, x - .17, y + .52, z + .03, .11, .15, .06, 0, 0, .25); b.box('#c98d2b', x + .02, y - .18, z - .1, .09, .06, .02); }
  if (L.bag === 3) { b.box(L.second, x, y - .2, z - .16, .44, .44, .36); b.box('#f4f4f1', x, y - .07, z - .345, .26, .16, .012); b.box('#23242a', x, y + .235, z - .16, .45, .025, .37); }
  b.fin = was;
}
