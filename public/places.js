// What the famous places are built from: Lanna halls and chedis, nagas, statues, and the people standing there. Then the places themselves.
// In metres; +z is the side that faces the road. Known colours bring their pattern along (see MADE in models.js), b.of('brick') sets one, b.of() ends it.
import * as THREE from 'three';
const GOLD = '#f0b429', TEAK = '#6b3a22', ROOF = '#8c3b24', ROOF2 = '#5d6b3a', PLASTER = '#f6efe0', BRICK = '#a8523a', RED = '#8a2b20', CREAM = '#e9dfc8', STONE = '#cbbd9f', PAVE = '#bda888', DARKWOOD = '#4d2a1a', GREEN = '#1f7d58';
const SKIN = ['#c68a5e', '#b5794d', '#d9a27a', '#a56a42'], HAIR = ['#241c1a', '#1b1615', '#33241c'], pick = (L, n) => L[(n % L.length + L.length) % L.length];
export const inside = (b, x, y, z, ry, f) => { const k = b.base.clone(); b.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); f(); b.base.copy(k); return b; }; // something built in a corner of its own

// ---- people. pose: 'wai' with the palms together, 'photo' holding a phone up. lady: long hair, now and then a long skirt
export function person(b, x, z, ry = 0, top = '#3d6ea8', leg = '#2f3440', skin, y = 0, hat, { pose, lady, seat } = {}) {
  const seed = Math.abs(Math.round(x * 7.3 + z * 3.1 + ry * 5 + y)); lady ??= seed % 2 === 1; skin ||= pick(SKIN, seed); const hair = pick(HAIR, seed >> 1), skirt = lady && seed % 3 && !seat, k = lady ? .94 : 1;
  return inside(b, x, y, z, ry, () => {
    const st = (col, R, n, dx = 0) => b.stack(col, dx, 0, R.map(([h, ...r]) => [h * k, ...r.map(v => v * k)]), n), at = (e, [px, py, pz]) => [e * px * k, py * k, pz * k], li = (col, e, p, q, r0, r1) => b.limb(col, at(e, p), at(e, q), r0, r1, 5);
    if (skirt) { st(leg, [[.18, .15, .13], [.5, .155, .135], [.82, .165, .12]], 7); for (const e of [-1, 1]) st(skin, [[.03, .04, .05], [.2, .045, .05]], 4, e * .075); } else for (const e of [-1, 1]) st(leg, [[.05, .055, .066], [.46, .07, .078], [.84, .092, .1]], 5, e * .09);
    for (const e of [-1, 1]) b.box(skirt ? '#7a4a2a' : '#e8e4dc', e * .09, 0, .035, .1, .07, .25);
    st(top, [[.76, .165, .118], [.96, lady ? .135 : .155, .105], [1.2, .178, .122], [1.35, .185, .1], [1.43, .08, .07]], 8); st(skin, [[1.4, .05, .05], [1.52, .046, .05]], 5);
    const arm = pose === 'wai' ? [[.24, 1.08, .06], [.02, 1.24, .24]] : pose === 'photo' ? [[.25, 1.16, .16], [.07, 1.46, .34]] : [[.255, 1.06, -.01], [.25, .8, .06 + seed % 3 * .03]];
    for (const e of [-1, 1]) { li(top, e, [.18, 1.35, 0], arm[0], .06, .05); li(skin, e, arm[0], arm[1], .043, .034); b.add(BALL, skin, e * arm[1][0] * k, arm[1][1] * k, arm[1][2] * k, .042, .05, .042); } if (pose === 'photo') b.box('#17181b', 0, 1.46 * k, .36 * k, .15, .08, .012);
    const Y = 1.6 * k; head(b, skin, hair, Y); if (lady) st(hair, [[1.3, .06, .02, 0, -.12], [1.48, .1, .05, 0, -.085], [1.62, .1, .07, 0, -.05]], 6); for (const e of [-1, 1]) b.to(0, 0, 1, '#1b1615', [e * .042 - .013, Y - .008, .121], [e * .042 + .013, Y - .008, .121], [e * .042 + .013, Y + .012, .12], [e * .042 - .013, Y + .012, .12]);
    if (hat) { if (hat === '#d9b36a') b.stack(hat, 0, 0, [[Y + .02, .25, .25], [Y + .2, .012, .012]], 9); else { b.stack(hat, 0, 0, [[Y + .055, .2, .25], [Y + .075, .115, .125], [Y + .19, .095, .11], [Y + .2, .02, .05]], 9); } }
  });
}
export const BALL = new THREE.IcosahedronGeometry(1, 0);
const head = (b, skin, hair, Y) => { b.stack(skin, 0, .005, [[Y - .13, .045, .06], [Y - .09, .078, .092], [Y, .1, .115], [Y + .08, .088, .1]], 7); b.stack(hair, 0, -.022, [[Y - .06, .1, .085], [Y + .02, .112, .108], [Y + .1, .098, .108], [Y + .145, .03, .035]], 7, true); };
export function monk(b, x, z, ry = 0, y = 0, col = '#d9741c') {
  return inside(b, x, y, z, ry, () => { b.stack(col, 0, 0, [[.06, .19, .17], [.5, .18, .15], [1, .2, .145], [1.3, .195, .115], [1.42, .08, .08]], 9); b.stack('#b85a12', 0, 0, [[.02, .15, .13], [.1, .16, .14]], 7); b.limb('#c68a5e', [-.18, 1.33, 0], [-.25, 1.06, .04], .05, .045); b.limb('#c68a5e', [-.25, 1.06, .04], [-.06, 1.02, .22], .042, .034); b.limb(col, [.18, 1.33, 0], [.27, 1.02, .02], .07, .07); b.limb(col, [.27, 1.02, .02], [.1, .98, .2], .07, .05); b.stack('#c68a5e', 0, 0, [[1.38, .05, .05], [1.5, .045, .05]], 5); b.ball('#c68a5e', 0, 1.58, .005, .1, .125, .115); for (const e of [-1, 1]) b.to(0, 0, 1, '#1b1615', [e * .042 - .013, 1.575, .121], [e * .042 + .013, 1.575, .121], [e * .042 + .013, 1.59, .12], [e * .042 - .013, 1.59, .12]); b.stack('#3a2a20', .02, .24, [[.9, .05, .05], [.98, .1, .1], [1.06, .085, .085]], 7, true); });
}

// ---- the Lanna roof: a steep part above a flatter one, in steps that get shorter and higher towards the middle, with golden edges and horns
const FALL = [[0, 0], [.34, .47], [.68, .8], [1, 1]], EAVE = [[0, 0], [.5, .57], [1, 1]]; // seen from the front: how far out, how far down. Steep at the top, flatter at the eaves
export function lanna(b, w, d, y, roof = ROOF, { tiers = d > 13 ? 3 : 2, fine = b.built, trim = GOLD, front = RED, carved = 'carved', cover = 'tiles', over = 1.2 } = {}) { // w, d: the walls below it, y: their top; it reaches over them on every side
  const W = w / 2 + .95, X = W * .6, H = w * .4, L = w * .15, up = w * .095, k = Math.min(1.25, .55 + w * .05); b.of(); for (let i = 0; i < tiers; i++) {
    const D = (d / 2 + over) * (1 - i * .19), y0 = y + i * up, y1 = y0 + L, yr = y1 + .4 + H, A = FALL.map(([a, q]) => [a * X, yr - q * H]), B = EAVE.map(([a, q]) => [X * .9 + a * (W - X * .9), y1 - q * (L + .15)]);
    for (const e of [1, -1]) {
      b.of(cover); for (const P of [A, B]) for (let j = 1; j < P.length; j++) { const [x0, h0] = P[j - 1], [x1, h1] = P[j]; b.to(e, 1, 0, roof, [e * x1, h1, D], [e * x1, h1, -D], [e * x0, h0, -D], [e * x0, h0, D]); } b.of();
      for (const [x, h] of [[X, yr - H], [W, y0 - .15]]) b.to(e, 0, 0, CREAM, [e * x, h - .13, D], [e * x, h - .13, -D], [e * x, h, -D], [e * x, h, D]);
      b.to(e, 0, 0, RED, [e * X * .9, y1, D - .3], [e * X * .9, y1, .3 - D], [e * X * .9, y1 + .5, .3 - D], [e * X * .9, y1 + .5, D - .3]); b.to(0, -1, 0, DARKWOOD, [e * X * .6, yr - H - .02, D], [e * X, yr - H - .02, D], [e * X, yr - H - .02, -D], [e * X * .6, yr - H - .02, -D]); b.to(0, -1, 0, DARKWOOD, [0, y0 - .02, D], [e * W, y0 - .17, D], [e * W, y0 - .17, -D], [0, y0 - .02, -D]);
    }
    for (const f of [1, -1]) { // its two ends
      const z = f * (D - .3), end = f > 0 ? carved : 0, Z = f * D, P = [[X * .97, yr - H], ...A.slice(1, -1).reverse(), A[0], ...A.slice(1, -1).map(([x, h]) => [-x, h]), [-X * .97, yr - H]]; b.of(end); for (let j = 1; j < P.length; j++) b.to(0, 0, f, front, [0, yr - H, z], [P[j - 1][0], P[j - 1][1], z], [P[j][0], P[j][1], z]);
      b.to(0, 0, f, front, [-X * .9, y0 - .12, z], [X * .9, y0 - .12, z], [X * .9, yr - H, z], [-X * .9, yr - H, z]); for (const e of [1, -1]) { b.to(0, 0, f, front, [e * X * .9, y0 - .12, z], [e * W, y0 - .12, z], [e * B[1][0], B[1][1], z], [e * X * .9, y1, z]); } b.of();
      for (const e of [1, -1]) {
        for (const Q of [A, B]) for (let j = 1; j < Q.length; j++) { const [x0, h0] = Q[j - 1], [x1, h1] = Q[j], u = .17 * k, v = .13 * k; b.to(0, 0, f, trim, [e * x0, h0 - v, Z + f * .02], [e * x1, h1 - v, Z + f * .02], [e * x1, h1 + u, Z + f * .02], [e * x0, h0 + u, Z + f * .02]); if (fine) { b.to(0, 1, 0, trim, [e * x0, h0 + u, Z + f * .02], [e * x1, h1 + u, Z + f * .02], [e * x1, h1 + u, Z - f * .1], [e * x0, h0 + u, Z - f * .1]); b.to(0, 0, -f, trim, [e * x0, h0, Z - f * .1], [e * x1, h1, Z - f * .1], [e * x1, h1 + u, Z - f * .1], [e * x0, h0 + u, Z - f * .1]); } }
        for (const [x, h, s] of [[X, yr - H, 1], [W, y0 - .15, .8]]) { const q = s * k, l = (...R) => b.leaf(trim, ...R.map(([a, c]) => [e * (x + a * q), h + c * q, Z])); fine ? l([-.15, .02], [.28, -.06], [.62, .3], [.52, .82], [.3, .34]) : l([-.12, 0], [.5, .1], [.5, .8]); } // horns on the eaves
      }
      { const l = (...R) => b.leaf(trim, ...R.map(([a, c]) => [0, yr + c * k, Z + f * a * k])); fine ? l([-.25, .05], [.16, .05], [.36, .7], [.22, 1.45], [.08, .7]) : l([-.2, .05], [.2, .05], [.3, 1.3]); }
    }
    if (fine) for (const e of [1, -1]) b.to(e, .4, 0, CREAM, [e * .1, yr - .06, D - .2], [e * .1, yr - .06, .2 - D], [0, yr + .2, .2 - D], [0, yr + .2, D - .2]);
  } return b;
}
export function naga(b, x, P, r, col = '#e6dcc4', crest = GOLD, stuff = 0) { // a stair rail with a body along the points P, [height, forward], from the top down to its raised head
  const n = P.length; b.of(stuff); for (let i = 1; i < n; i++) b.limb(col, [x, ...P[i - 1]], [x, ...P[i]], r, i === n - 1 ? r * .8 : r, 7); b.of(); const [y, z] = P[n - 1]; b.ball(col, x, y + r * .3, z + r * .8, r * .95, r * .85, r * 1.7); b.to(0, 0, 1, '#a02318', [x - r * .55, y - r * .1, z + r * 2.42], [x + r * .55, y - r * .1, z + r * 2.42], [x + r * .5, y + r * .12, z + r * 2.42], [x - r * .5, y + r * .12, z + r * 2.42]);
  b.leaf(crest, [x, y + r * .8, z + r * 1.6], [x, y + r * .9, z - r * .5], [x, y + r * 2.7, z - r * .9], [x, y + r * 4, z + r * .1], [x, y + r * 2.4, z + r * .5]); for (const e of [-1, 1]) b.leaf(crest, [x + e * r * .8, y + r * .3, z + r * .9], [x + e * r * .8, y + r * .4, z - r * .4], [x + e * r * 1.6, y + r * 2, z - r * .6]);
}
export function pillar(b, x, z, y, h, r, col = '#9c2f22') { b.stack(GOLD, x, z, [[y, r * 1.35, r * 1.35], [y + r * .9, r * 1.35, r * 1.35], [y + r * 1.1, r, r]], 8); b.stack(col, x, z, [[y + r, r, r], [y + h - r * 2.4, r * .92, r * .92]], 8); b.stack(GOLD, x, z, [[y + h - r * 2.5, r * .95, r * .95], [y + h - r * .9, r * 1.35, r * 1.35], [y + h, r * 1.35, r * 1.35]], 8); }
export function wihan(b, w, d, h = 4, roof = ROOF, o = {}) { // a temple hall, front facing +z, in the middle of its plinth
  const fine = o.fine ?? b.built, f0 = d / 2 - 1.2, wall = o.wall || PLASTER; b.of(o.stuff); b.box(STONE, 0, -1.5, 0, w + 3, 2.3, d + 4); b.box(CREAM, 0, .8, 0, w + 1.6, .4, d + 2.4); b.box(wall, 0, 1.2, -.6, w, h + .1, d - 1.2); b.of();
  const n = Math.max(2, Math.round(d / 5)), door = Math.min(3.4, w * .3), dh = h * .72; for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const z = -.6 + ((i + .5) / n - .5) * (d - 2), x = e * (w / 2 + .03), W = Math.min(.62, d / n * .22), y0 = 2.05, y1 = 1.2 + h * .74; b.to(e, 0, 0, o.trim || GOLD, [x, y0 - .14, z - W - .14], [x, y0 - .14, z + W + .14], [x, y1, z + W + .14], [x, y1 + .75, z], [x, y1, z - W - .14]); b.of('wood').to(e, 0, 0, o.stuff ? '#6f767d' : TEAK, [x + e * .03, y0, z - W], [x + e * .03, y0, z + W], [x + e * .03, y1 - .1, z + W], [x + e * .03, y1 - .1, z - W]).of(); }
  b.to(0, 0, 1, o.trim || GOLD, [-door / 2 - .3, 1.2, f0 + .03], [door / 2 + .3, 1.2, f0 + .03], [door / 2 + .3, 1.2 + dh, f0 + .03], [0, 1.2 + dh + door * .55, f0 + .03], [-door / 2 - .3, 1.2 + dh, f0 + .03]); b.of(o.stuff ? 'silver' : 'carved').to(0, 0, 1, o.stuff ? '#8b9299' : '#7a2318', [-door / 2, 1.2, f0 + .06], [door / 2, 1.2, f0 + .06], [door / 2, 1.2 + dh - .1, f0 + .06], [-door / 2, 1.2 + dh - .1, f0 + .06]).of(); b.to(0, 0, 1, DARKWOOD, [-.03, 1.2, f0 + .08], [.03, 1.2, f0 + .08], [.03, 1.1 + dh, f0 + .08], [-.03, 1.1 + dh, f0 + .08]);
  for (const x of w > 6 ? [-w / 2 + .3, -w / 6, w / 6, w / 2 - .3] : [-w / 2 + .3, w / 2 - .3]) fine ? pillar(b, x, d / 2 - .1, 1.2, h, Math.min(.3, .16 + w * .012), o.pillar) : b.stack(o.pillar || '#9c2f22', x, d / 2 - .1, [[1.2, .24, .24], [1.2 + h, .22, .22]], 6);
  lanna(b, w, d, 1.2 + h, roof, o); const s = w * .22; for (let i = 0; i < 4; i++) b.box('#d6c8a8', 0, i * .3, d / 2 + 3.6 - i * .42, s * 2, .3, .84);
  for (const e of [-1, 1]) if (fine) naga(b, e * (s + .3), [[2, d / 2 + 1], [1.5, d / 2 + 2.3], [.7, d / 2 + 3.6], [.75, d / 2 + 4.3], [1.55, d / 2 + 4.6]], .27, o.stuff ? '#c3cad1' : '#efe8d6', o.trim || GOLD, o.stuff); else b.box(CREAM, e * (s + .2), 0, d / 2 + 2.6, .35, 1.3, 2.6);
  return b;
}
// ---- the bell-shaped chedi: square steps with notched corners, eight-sided rings, a bell, and a ringed spire under a golden parasol. r: half as wide as its steps, h: how high
const notched = (b, col, y, h, a) => { b.box(col, 0, y, 0, a * 2, h, a * 1.5); b.box(col, 0, y, 0, a * 1.5, h, a * 2); };
export function chedi(b, r, h, col = GOLD, base = '#e4d4ac', y = 0, stuff, fine = b.built) {
  const n = fine ? 14 : 8, q = v => y + v * h, S = L => L.map(([k, a]) => [q(k), a * r, a * r]); b.of(stuff); b.box(base, 0, y, 0, r * 2.6, h * .05, r * 2.6); b.box(base, 0, q(.05), 0, r * 2.3, h * .05, r * 2.3); notched(b, col, q(.1), h * .025, r * 1.08); notched(b, col, q(.125), h * .07, r * .98); notched(b, col, q(.195), h * .02, r * 1.05); notched(b, col, q(.215), h * .06, r * .86); notched(b, col, q(.275), h * .018, r * .92);
  b.stack(col, 0, 0, S([[.29, .86], [.312, .86], [.318, .76], [.342, .76], [.35, .82], [.366, .82], [.374, .68], [.396, .68], [.404, .73], [.418, .73]]), 8, true, .3927); b.stack(col, 0, 0, S([[.418, .66], [.428, .7], [.44, .64], [.47, .585], [.51, .53], [.545, .47], [.572, .37], [.585, .25]]), n, true);
  b.box(col, 0, q(.58), 0, r * .46, h * .03, r * .46); const R = []; for (let i = 0; i < 7; i++) { const k = .61 + i * .036, a = .235 * (1 - i * .125); R.push([k, a], [k + .014, a * 1.12], [k + .028, a * .92]); } b.stack(col, 0, 0, S(fine ? [...R, [.88, .045], [1, .008]] : [[.61, .24], [.74, .15], [.88, .05], [1, .008]]), fine ? 10 : 6); b.of();
  for (const [k, a] of fine ? [[.875, .19], [.905, .14], [.932, .09]] : [[.89, .17]]) b.stack(GOLD, 0, 0, S([[k, a], [k + .02, .01]]), 8); return b;
}
export function parasol(b, x, y, z, h, r, col = GOLD) { // golden parasols in tiers, beside chedis and statues
  b.limb(col, [x, y, z], [x, y + h + r * .3, z], .06, .04, 5); [[1, 0], [.74, .34], [.5, .62], [.28, .84]].forEach(([k, u]) => { const v = y + h - .5 + u * r; b.stack(col, x, z, [[v - .1 * r * k, r * k * 1.02, r * k * 1.02], [v, r * k, r * k], [v + r * .28, r * k * .12, r * k * .12]], 8); }); b.stack(col, x, z, [[y + h - .5 + r * 1.05, .05, .05], [y + h - .3 + r * 1.35, .005, .005]], 5);
}
const flower = (b, x, y, z, r, i) => b.add(BALL, pick(['#f2a51f', '#ffffff', '#e85d75', '#f2c14e'], i), x, y, z, r, r * .9, r, 0, i);
const pot = (b, x, z, y = 0, s = 1) => { b.stack('#a4553a', x, z, [[y, .22 * s, .22 * s], [y + .4 * s, .34 * s, .34 * s], [y + .46 * s, .32 * s, .32 * s]], 7); b.ball('#3f7a3a', x, y + .8 * s, z, .42 * s, .4 * s, .42 * s); };
const pigeon = (b, x, z, a, i) => inside(b, x, .17, z, a, () => { const c = pick(['#8d95a1', '#6f7886', '#b9bfc8', '#8d95a1'], i); b.add(BALL, c, 0, .12, 0, .075, .075, .15, -.25); b.add(BALL, '#5d6b74', 0, .22, .11, .042, .046, .05); b.leaf(c, [-.04, .14, -.1], [.04, .14, -.1], [.03, .1, -.25], [-.03, .1, -.25]); });
const king = (b, x, ry, h, arms) => inside(b, x, 2.3, 0, ry, () => { // one of the three kings, in bronze
  const k = h / 5.1, C = '#7a6038', D = '#5f4a2b', st = (c, R, n = 10) => b.stack(c, 0, 0, R.map(r => r.map(v => v * k)), n), li = (p, q, a, c = C) => b.limb(c, p.map(v => v * k), q.map(v => v * k), a * k, a * .85 * k, 6); b.of('bronze'); b.box(D, 0, 0, 0, 1.5 * k, .12, 1.2 * k);
  for (const e of [-1, 1]) { b.ball(D, e * .2 * k, .2 * k, .3 * k, .14 * k, .1 * k, .28 * k); } st(D, [[.1, .5, .42], [.35, .47, .4], [1.2, .45, .36], [2, .43, .32]]); st(C, [[.75, .6, .52], [.8, .56, .48], [1.5, .5, .4], [2.05, .43, .33]]); b.box(C, 0, .5 * k, .5 * k, .34 * k, 1.5 * k, .06, 0, -.1); st(D, [[2, .46, .36], [2.14, .46, .36]]); st(C, [[2.1, .42, .32], [2.55, .47, .35], [3, .58, .37], [3.22, .55, .33], [3.38, .2, .18]]);
  for (const e of [-1, 1]) { const [p, q] = arms[e > 0 ? 1 : 0]; b.ball(D, e * .56 * k, 3.18 * k, 0, .2 * k, .16 * k, .2 * k); li([e * .56, 3.1, 0], [e * p[0], p[1], p[2]], .15); li([e * p[0], p[1], p[2]], [e * q[0], q[1], q[2]], .12, D); b.ball(D, e * q[0] * k, q[1] * k, q[2] * k, .12 * k, .13 * k, .12 * k); } li([-.45, 3.25, .3], [.35, 2.15, .4], .07, D);
  st(C, [[3.3, .15, .15], [3.52, .14, .15]], 7); b.ball(C, 0, 3.74 * k, .02, .235 * k, .29 * k, .26 * k); st(D, [[3.86, .27, .29], [3.98, .28, .3], [4, .2, .21], [4.14, .21, .22], [4.18, .14, .14], [4.3, .15, .15], [4.36, .07, .07], [5.1, .008, .008]], 8); b.of(); });
const sign = (b, text, x, y, z, w, h, ry = 0, bg = '#5b2c83', fg = '#fff') => { (b.words ||= []).push({ text, x, y, z, w, h, ry, bg, fg }); }; // lettering, painted by world.js

export const landmark = {
  gate(b, glow) { // the rebuilt brick gate with its open teak doors, and the square in front of it
    const G = 3.5, crest = (x, z, y, w = 1.15) => { b.box(BRICK, x, y, z, w, .75, .8); b.pyr('#96452f', x, y + .75, z, w, .5, .8); };
    b.of('paving'); for (const s of [-1, 1]) b.slab(PAVE, s * 28.6, -1.6, 0, 47, 1.77, 34); b.slab('#b98d6e', 0, -1.6, 0, 10.2, 1.77, 34); b.of();
    for (const s of [-1, 1]) {
      b.box('#8f4430', s * 26, 0, 0, 35.4, .7, 4); b.box(BRICK, s * 26, .7, 0, 35, 4.1, 3.2); b.box('#8f4430', s * 26, 4.55, .1, 35.2, .3, 3.7); for (let i = 0; i < 16; i++) crest(s * (10 + i * 2.15), 1.25, 4.85);
      const x = s * (G + 2.7); b.box('#8f4430', x, 0, 0, 6, .9, 6); b.box('#b35d43', x, .9, 0, 5.4, 5.4, 5.4); b.box('#8f4430', x, 5.2, 0, 5.8, .35, 5.8); b.box('#96452f', x, 6.3, 0, 5.9, .4, 5.9); for (const i of [-1, 0, 1]) for (const z of [2.35, -2.35]) crest(x + i * 2.15, z, 6.7, 1.3); for (const e of [-1, 1]) crest(x + e * 2.3, 0, 6.7, .9); b.to(0, 0, 1, '#5e2c1f', [x - .5, 2.6, 2.72], [x + .5, 2.6, 2.72], [x + .5, 4.4, 2.72], [x, 5, 2.72], [x - .5, 4.4, 2.72]);
      inside(b, s * G, .17, -2.3, -s * 1.32, () => { const w = 3.1; b.box(TEAK, -s * w / 2, 0, 0, w, 4.9, .2); for (const y of [.5, 2.3, 4.2]) b.box('#2d2320', -s * w / 2, y, 0, w + .02, .22, .26); for (let i = 0; i < 9; i++) for (const f of [-1, 1]) b.add(BALL, '#2d2320', -s * (.4 + i % 3 * 1.1), 1.2 + (i / 3 | 0) * 1.3, f * .13, .07, .07, .05); }); b.box(TEAK, s * (G - .12), .17, -2.3, .3, 5.3, .5);
      glow.push([s * (G + 2.7), 5.4, 3.3], [s * 24, 4, 2.4], [s * 14, .8, 2.6]);
      for (let i = 0; i < 8; i++) person(b, s * (4.5 + i * 3.4), 7 + (i * 5) % 7, i * 1.7, pick(['#d95d39', '#f2c14e', '#3d6ea8', '#e8e3d8', '#6a4c93'], i + (s > 0 ? 2 : 0)), pick(['#2f3440', '#7a5a3a', '#3d4a66'], i), 0, .17, i === 3 ? '#e6d9bd' : 0, i === 5 ? { pose: 'photo' } : {}); for (let i = 0; i < 11; i++) pigeon(b, s * (9 + i * .9 % 4.6), 10.5 + i * 1.7 % 4, i * 2.2, i); for (let i = 0; i < 4; i++) pot(b, s * (12 + i * 7), 2.9, .17, 1.2);
    } b.box('#8f4430', 0, .17, -2.3, G * 2, .12, 1.2); sign(b, 'ประตูท่าแพ  THA PHAE GATE', G + 10.6, 3.2, 1.66, 8.4, .95, 0, '#7c3324', '#f2d9a2');
  },
  kings(b, glow) {
    b.of('paving').slab(PAVE, 0, -1.6, 4, 44, 1.75, 40).of(); b.of('paving').box('#a98d6d', 0, .15, 4, 30, .1, 26).of();
    // the old city hall behind the square: white, with two rows of tall windows and a gabled porch
    const Y = 9; b.box(PLASTER, 0, 0, -22, 40, Y, 11); b.box(CREAM, 0, 4.5, -22, 40.5, .35, 11.5); b.box('#ffffff', 0, Y, -22, 41.6, .5, 12.6); const hip = [[-21.4, -15.3], [21.4, -15.3], [21.4, -28.7], [-21.4, -28.7]].map(([x, z]) => [x, Y + .4, z]), R1 = [-15.5, Y + 4.6, -22], R2 = [15.5, Y + 4.6, -22]; b.face('#9a4a33', hip[0], hip[1], R2, R1); b.face('#9a4a33', hip[2], hip[3], R1, R2); b.face('#9a4a33', hip[1], hip[2], R2); b.face('#9a4a33', hip[3], hip[0], R1);
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) for (const y of [.9, 5.4]) { const x = i * 2.95; b.to(0, 0, 1, '#ffffff', [x - .85, y - .15, -16.47], [x + .85, y - .15, -16.47], [x + .85, y + 2.8, -16.47], [x - .85, y + 2.8, -16.47]); b.of('wood').to(0, 0, 1, '#4f6f63', [x - .65, y, -16.44], [x + .65, y, -16.44], [x + .65, y + 2.6, -16.44], [x - .65, y + 2.6, -16.44]).of(); }
    b.box(PLASTER, 0, 0, -15.4, 8.4, Y, 2.6); for (const x of [-3.7, -1.3, 1.3, 3.7]) b.stack('#ffffff', x, -13.3, [[.1, .34, .34], [.5, .26, .26], [8.3, .23, .23], [8.7, .36, .36]], 8); b.box('#ffffff', 0, 8.7, -13.9, 9.4, .6, 2.8); b.face('#fffaf0', [-4.8, 9.3, -12.6], [4.8, 9.3, -12.6], [0, 12, -12.6]); for (const e of [1, -1]) b.to(e, 1, 0, '#9a4a33', [e * 5.1, 9.2, -12.2], [e * 5.1, 9.2, -20], [0, 12.3, -20], [0, 12.3, -12.2]); b.of('wood').to(0, 0, 1, TEAK, [-1.1, .2, -14.07], [1.1, .2, -14.07], [1.1, 3.4, -14.07], [-1.1, 3.4, -14.07]).of(); b.to(0, 0, 1, '#5f7f86', [-1.6, 5.2, -14.07], [1.6, 5.2, -14.07], [1.6, 8, -14.07], [-1.6, 8, -14.07]);
    b.box('#d6ccb8', 0, 0, 0, 12, .5, 7); b.box('#e2d8c2', 0, .5, 0, 10.8, .5, 5.8); b.box('#8d857b', 0, 1, 0, 9.4, 1.2, 4.4); b.box('#a39a8e', 0, 2.1, 0, 9.8, .2, 4.8); b.box('#5a3a30', 0, 1.25, 2.22, 5, .65, .06);
    king(b, -2.6, .32, 4.9, [[[.85, 2.55, .1], [.55, 2.15, .55]], [[.8, 2.6, .25], [.55, 2.75, .8]]]); king(b, 0, 0, 5.3, [[[.85, 2.6, .15], [.5, 2.3, .62]], [[.85, 2.62, .15], [.55, 2.55, .7]]]); king(b, 2.6, -.32, 4.9, [[[.8, 2.6, .25], [.5, 2.7, .8]], [[.85, 2.55, .1], [.6, 2.1, .5]]]);
    for (let i = 0; i < 20; i++) flower(b, -4.6 + i * .48, 1.12 + i % 2 * .14, 2.65 + i % 3 * .1, .2, i); for (const x of [-4.4, 4.4]) { pot(b, x * 1.5, 3.4, .5, 1.3); parasol(b, x * 1.32, .5, .4, 5, .8); }
    for (let i = 0; i < 8; i++) person(b, -13 + i * 3.7, i % 3 === 0 ? 5 : 10 + (i * 3) % 6, i % 3 === 0 ? Math.PI : i * 2, pick(['#e8e3d8', '#d95d39', '#3d6ea8', '#e39bb0'], i), pick(['#2f3440', '#6a3d5a'], i), 0, .24, 0, i % 3 === 0 ? { pose: 'wai' } : i === 5 ? { pose: 'photo' } : {}); for (let i = 0; i < 8; i++) pigeon(b, -9 + i * .8, 13 + i * 1.3 % 3, i * 2, i);
    glow.push([-6, 1.6, 4], [6, 1.6, 4], [0, 1.6, 4.5], [-15, 5, -14], [15, 5, -14]);
  },
  market(b, glow) {
    b.slab('#8c867c', 0, -1.6, 0, 74, 1.72, 17);
    const cols = ['#d62f2f', '#1f7a5c', '#f2a51f', '#2f6fb0', '#d9487d', '#e8e3d8'];
    for (let i = 0; i < 12; i++) {
      const x = -33 + i * 6, z = i % 2 ? -.6 : .4, c = cols[i % 6];
      b.box('#cfd3d6', x, .9, z, 2.6, .12, 1.3); b.box(['#e8e3d8', '#f2c14e', '#7fb7a4'][i % 3], x, .3, z, 2.4, .7, 1.1);
      for (const a of [-1.3, 1.3]) for (const d of [-.8, .8]) b.limb('#9aa0a6', [x + a, .1, z + d], [x + a, 2.6, z + d], .035);
      const T = [[-1.8, 2.5, 1.3], [1.8, 2.5, 1.3], [1.8, 2.5, -1.3], [-1.8, 2.5, -1.3]].map(([p, y, q]) => [x + p, y, z + q]), A = [x - 1.5, 3.3, z], B = [x + 1.5, 3.3, z]; b.of('cloth'); b.leaf(c, T[0], T[1], B, A); b.leaf(c, T[2], T[3], A, B); b.leaf(c, T[0], T[1], [x + 1.8, 2.18, z + 1.32], [x - 1.8, 2.18, z + 1.32]); b.of(); b.leaf(c, T[1], T[2], B); b.leaf(c, T[3], T[0], A);
      for (let k = 0; k < 4; k++) b.stack(['#d98324', '#8a3b1c', '#5d9c4a', '#efe3c2'][(i + k) % 4], x - .9 + k * .6, z + .1, [[1.02, .2, .2], [1.16, .23, .23], [1.2, .1, .1]], 7, true);
      b.box('#c9ced2', x + .95, 1.02, z - .3, .5, .55, .4); b.to(0, 0, 1, '#ffe9b0', [x - 1.2, 1.75, z - .62], [x + .4, 1.75, z - .62], [x + .4, 2.3, z - .62], [x - 1.2, 2.3, z - .62]); b.to(0, 0, 1, c, [x - 1.1, 1.85, z - .6], [x + .3, 1.85, z - .6], [x + .3, 2.05, z - .6], [x - 1.1, 2.05, z - .6]);
      person(b, x + .3, z - 1.4, 0, cols[(i + 2) % 6], '#2f3440', 0, .12, i === 5 ? '#f4ead2' : 0, i === 5 ? { lady: true } : {}); // the famous cowboy hat
      if (i % 2) person(b, x - .5, z + 2.1, Math.PI, cols[(i + 4) % 6], '#3d4a66', 0, .12);
      b.box('#d8dde0', x + 3, .7, 4.4, 1.3, .06, .8); b.limb('#8d939c', [x + 3, .1, 4.4], [x + 3, .7, 4.4], .04); for (const a of [-.9, .9]) { b.stack('#d62f2f', x + 3 + a, 4.4, [[.12, .2, .2], [.56, .15, .15]], 7, true); if (i % 3 === 0) diner(b, x + 3 + a, 4.4, -Math.sign(a) * 1.57, cols[(i + 1 + (a > 0 ? 2 : 0)) % 6], a > 0); }
      glow.push([x, 2.35, z + .4], [x + 3, 3.6, 3]);
    }
    for (let i = 0; i < 6; i++) { const x = -36 + i * 12; b.bar('#3a3a3a', [x, 3.7, 3], [x + 12, 3.7, 3], .025); b.limb('#6d6d6d', [x, .1, 3], [x, 3.8, 3], .06); }
  },
  mall(b, glow) { // the big shopping centre on the corner: glass between white bands, a glass tower, and a wall of purple facets
    b.of('paving').slab('#c8c2b6', 0, -1.6, 16, 96, 1.75, 84).of();
    const w = '#f3ede2', g = '#a9cdd8';
    for (let f = 0; f < 5; f++) { const y = .15 + f * 5, k = 84 - f * 5, z = -2 + f * .4; b.of('glass').box(g, 0, y, z, k - 2, 4, 38).of(); b.box(w, 0, y + 3.7, z, k + 1.5, 1.35, 41); b.box('#b9b1a3', 0, y + 3.62, z, k + 1.1, .1, 40.6); }
    b.of('glass').stack(g, 33, 14, [[.15, 10, 10], [27, 10, 10]], 20).of(); for (let f = 0; f < 6; f++) b.stack(w, 33, 14, [[3.6 + f * 4.7, 10.7, 10.7], [4.7 + f * 4.7, 10.7, 10.7]], 20, f === 5);
    const F = ['#6a2f86', '#8a46a8', '#b45fc0', '#4a2370', '#d98ad0', '#3b3f8f', '#7d4bb0', '#f0d9f0'], X = i => -37 + i * 4.2, D = (i, j) => .5 + .9 * ((i * 7 + j * 13) % 5) / 5, at = (i, j) => [X(i) + (j % 2 ? 2.1 : 0), 5.5 + j * 3.6, 19.8 + D(i, j)]; // the facets
    for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const a = at(i, j), c = at(i + 1, j), p = at(i, j + 1), q = at(i + 1, j + 1); for (const [n, T] of [[0, j % 2 ? [a, c, q] : [a, c, p]], [1, j % 2 ? [a, q, p] : [c, q, p]]]) b.to(0, 0, 1, F[(i * 3 + j * 5 + n * 2) % 8], ...T); }
    b.box('#3b1c50', 13.5, 14, 20.6, 15, 5.4, .6); sign(b, 'MAYA', 13.5, 16.7, 20.95, 13.6, 4.4, 0, '#3b1c50', '#ffffff');
    b.box(w, 8, 4.6, 21, 20, .5, 5); for (const x of [-.5, 16.5]) b.limb('#8d939c', [x, .1, 23], [x, 4.6, 23], .18, .18, 8); b.to(0, 0, 1, '#ffe9b8', [-1, .2, 17.1], [17, .2, 17.1], [17, 3.6, 17.1], [-1, 3.6, 17.1]);
    for (let i = 0; i < 12; i++) person(b, -34 + i * 5.8, 25 + (i * 3) % 6, i, pick(['#d95d39', '#f2c14e', '#3d6ea8', '#e8e3d8', '#2f3440'], i), pick(['#2f3440', '#8c7a5a', '#3d4a66'], i), 0, .15); for (let i = 0; i < 7; i++) pot(b, -36 + i * 9.6, 23, .15, 1.6);
    for (let i = 0; i < 8; i++) glow.push([-36 + i * 10, 4, 22]); glow.push([33, 28, 25]);
  },
  uni(b, glow) {
    b.of('paving').slab('#cfc6b2', 0, -1.6, 6, 60, 1.7, 16).of();
    for (const s of [-1, 1]) {
      b.box('#f4efe4', s * 14.4, 0, 0, 14, 2.8, 1.4); b.box('#5b2c83', s * 14.4, 2.8, 0, 14.5, .35, 1.8); b.box('#e2d9c6', s * 14.4, 0, 0, 14.3, .5, 1.7);
      b.box('#f4efe4', s * 6.5, 0, 0, 2.2, 7, 2.2); b.box('#e2d9c6', s * 6.5, 0, 0, 2.7, .9, 2.7); b.box(GOLD, s * 6.5, 6.4, 0, 2.45, .2, 2.45); lanna(b, 2.2, 2.2, 7, '#8c4130', { tiers: 2, over: .8 }); for (let i = 0; i < 9; i++) b.ball(pick(['#7d4bb0', '#b985d8', '#f2c14e', '#4d8a44'], i), s * (8.6 + i * 1.45), .35, 1.7, .5, .4, .5);
      b.limb('#e8e8e8', [s * 4, 0, 6], [s * 4, 8, 6], .06, .05); for (let i = 0; i < (s > 0 ? 1 : 5); i++) b.leaf(s > 0 ? '#5b2c83' : ['#c8102e', '#ffffff', '#2d2a6e', '#ffffff', '#c8102e'][i], ...(([a, c]) => [[s * 4, a, 6], [s * 4 + 1.9, a, 6.1], [s * 4 + 1.9, c, 6.1], [s * 4, c, 6]])(s > 0 ? [6.7, 7.9] : [6.7 + [0, .2, .4, .8, 1][i], 6.7 + [.2, .4, .8, 1, 1.2][i]])); glow.push([s * 6.5, 5, 1.8], [s * 14, 3.4, 1.6]);
    }
    sign(b, 'มหาวิทยาลัยเชียงใหม่', -14.4, 1.65, .74, 13, 1.7, 0, '#f4efe4', '#5b2c83'); sign(b, 'CHIANG MAI UNIVERSITY', 14.4, 1.65, .74, 13, 1.7, 0, '#f4efe4', '#5b2c83');
    // campus halls
    for (const [x, w2] of [[-35, 21], [22, 30]]) { b.box('#eee4cf', x, 0, -42, w2, 9, 12); b.box('#d9ccb0', x, 4.4, -42, w2 + .4, .3, 12.4); inside(b, x, 0, -42, Math.PI / 2, () => lanna(b, 12, w2, 9, '#a14f34', { tiers: 1, carved: 0, front: '#eee4cf', trim: '#f4efe4' })); for (let i = 0; i < 7; i++) for (const y of [1, 5.3]) { const p = x - w2 / 2 + 2.4 + i * (w2 - 4.6) / 6; b.of('glass').to(0, 0, 1, '#9fc0c4', [p - .9, y, -35.95], [p + .9, y, -35.95], [p + .9, y + 2.8, -35.95], [p - .9, y + 2.8, -35.95]).of(); } }
    for (let i = 0; i < 8; i++) person(b, -10 + i * 3, 6 + i % 3 * 2, i, '#f7f7f2', i % 2 ? '#2b2b45' : '#1f2030', 0, .1);
  },
  srivichai(b, glow) { // the monk who had the mountain road built, in bronze, in front of his open hall
    b.of('paving').slab('#d3c6ab', 0, -1.6, 0, 40, 1.75, 30).of(); for (let i = 0; i < 4; i++) b.box(i % 2 ? '#e9e0cc' : '#d9cdb2', 0, .15 + i * .3, 0, 15 - i * 1.6, .3, 12 - i * 1.6);
    b.box('#ffffff', 0, 1.35, 0, 4, 1.5, 4); b.box('#5a3a30', 0, 1.6, 2.02, 2.6, .9, .04); b.box(GOLD, 0, 2.85, 0, 4.4, .25, 4.4); b.box(CREAM, 0, 3.1, 0, 3, .2, 3);
    b.of('bronze'); const C = '#8a5a34', D = '#6b4426'; for (const e of [-1, 1]) b.ball(D, e * .28, 3.42, .34, .2, .13, .36); b.stack(D, 0, 0, [[3.35, .52, .46], [3.7, .56, .5]], 10); b.stack(C, 0, 0, [[3.6, .72, .6], [4.4, .66, .54], [5.4, .68, .5], [6.1, .7, .44], [6.45, .64, .38], [6.68, .24, .22]], 12); b.limb(C, [-.62, 6.3, 0], [-.86, 5.3, .1], .19, .16, 7); b.limb(D, [-.86, 5.3, .1], [-.62, 4.7, .62], .14, .1, 7); b.limb(C, [.62, 6.3, 0], [.9, 5.25, .05], .24, .24, 7); b.limb(C, [.9, 5.25, .05], [.8, 4.5, .4], .22, .14, 7); b.limb(C, [-.5, 6.4, .3], [.5, 5.2, .44], .1, .1, 6); b.limb(D, [0, 6.6, .02], [0, 6.95, .04], .17, .16, 7); b.ball(D, 0, 7.2, .04, .3, .38, .34); b.of(); b.limb('#5a3a22', [-.62, 3.3, .75], [-.62, 6.9, .55], .05);
    for (const x of [-6, -2, 2, 6]) pillar(b, x, -2.2, .15, 6.6, .26); b.box(PLASTER, 0, .2, -5.6, 14, 6.6, .5); inside(b, 0, 0, -3.8, 0, () => lanna(b, 13, 4.2, 6.75, ROOF, { tiers: 2, over: .9 })); b.of('carved').to(0, 0, 1, RED, [-6.6, 1, -5.32], [6.6, 1, -5.32], [6.6, 3, -5.32], [-6.6, 3, -5.32]).of();
    for (const s of [-1, 1]) { parasol(b, s * 3.6, 1.3, 2.4, 4.6, 1); parasol(b, s * 9, .1, 4, 5, 1.1, '#f6efe0'); naga(b, s * 7.8, [[1, -2], [.8, 3.4], [.7, 5], [1.7, 5.6]], .28, '#efe8d6'); }
    for (let i = 0; i < 30; i++) flower(b, -3.6 + (i % 10) * .8, 1.5 + (i / 10 | 0) * .24, 3.3 - (i / 10 | 0) * .4, .2, i + (i / 10 | 0));
    for (let i = 0; i < 7; i++) person(b, -5 + i * 1.8, 7.4 + i % 2 * 1.3, Math.PI, pick(['#e8e3d8', '#d95d39', '#3d6ea8', '#e39bb0'], i), pick(['#2f3440', '#6a3d5a'], i), 0, .15, 0, i % 2 ? {} : { pose: 'wai' }); monk(b, 7, 7, 2, .15);
    glow.push([-2.6, 2.4, 3], [2.6, 2.4, 3], [-9, 5, 4], [9, 5, 4], [0, 8, 1]);
  },
  phalat(b, glow) {
    b.of('paving').slab('#8d8a72', 0, -4, -2, 34, 4.1, 34).of();
    inside(b, -5, 0, -8, .1, () => wihan(b, 8, 12, 3.6, ROOF2)); inside(b, 8, 0, -7, 0, () => chedi(b, 3, 13, '#8a9468', '#767c5e', 0, 'old'));
    b.of('old'); for (const s of [-1, 1]) { b.box('#8f8a78', s * 3, 0, 11, 1, 3.4, 1); b.pyr('#6f6d5a', s * 3, 3.4, 11, 1.7, 1.5, 1.7); naga(b, s * 4.6, [[.8, 6], [.7, 9.6], [.6, 11], [1.8, 11.6]], .3, '#8d8a72', '#6f7257', 'old'); }
    b.box('#7f7b66', 0, 3.4, 11, 7.6, .5, .9); for (let i = 0; i < 9; i++) b.rock(['#6f7362', '#838774', '#5d6452'][i % 3], 12 + (i % 3) * 2.2, .4 + (i / 3 | 0) * 1.5, 1 - (i / 3 | 0) * 2.4, 1.7, 1.2, 1.5, i); b.of();
    for (let i = 0; i < 3; i++) b.box('#d6ecee', 14, .3 + i * 1.5, 2.3 - i * 2.4, 1.6, 1.6, .15); b.stack('#8fc4c4', 14, 4.4, [[.02, 3, 3], [.14, 3, 3]], 12, true);
    monk(b, 1.5, 6, 0, .1); monk(b, 2.6, 5.4, .4, .1); for (let i = 0; i < 8; i++) { const x = (i % 2 ? 1 : -1) * 2.2, z = 9 - i * 1.4; b.stack('#8a8670', x, z, [[.1, .2, .2], [.8, .16, .16], [.84, .3, .3], [1.2, .26, .26], [1.24, .34, .34], [1.5, .04, .04]], 6); glow.push([x, 1.1, z]); }
  },
  view(b, glow) { // deck reaching out over the slope; road is on +z, the city on -z
    b.box('#8a8578', 0, -1.4, 2.4, 32, 1.45, 4.2); b.box('#9b6b43', 0, -.25, -3, 30, .4, 8); b.of('wood').to(0, 1, 0, '#a87750', [-15, .16, 1], [15, .16, 1], [15, .16, -7], [-15, .16, -7]).of();
    for (let i = 0; i <= 10; i++) { b.limb('#6d4327', [-15 + i * 3, -9, -6.8], [-15 + i * 3, .2, -6.8], .16, .16, 6); b.box('#7c4d2d', -15 + i * 3, .2, -6.8, .16, 1.1, .16); }
    for (const y of [.65, 1.2]) b.box('#7c4d2d', 0, y, -6.8, 30, .1, .14);
    for (const x of [-9, 9]) { b.box('#8a5a35', x, .55, -4.6, 2.4, .1, .6); b.box('#8a5a35', x, .9, -4.32, 2.4, .35, .07); b.box('#5d3a22', x - .9, .2, -4.6, .12, .4, .5); b.box('#5d3a22', x + .9, .2, -4.6, .12, .4, .5); }
    // coffee cart
    b.box('#1f7a5c', 12.5, .5, 1.3, 3, 1.1, 1.5); b.box('#8a5a35', 12.5, 1.6, 1.3, 3.2, .07, 1.7); b.of('cloth'); for (const e of [1, -1]) b.leaf('#c8452f', [10.7, 2.9, 1.3 + e * 1.3], [14.3, 2.9, 1.3 + e * 1.3], [14.1, 3.6, 1.3], [10.9, 3.6, 1.3]); b.of(); for (const a of [-1.4, 1.4]) for (const d of [-.7, .7]) b.limb('#5d3a22', [12.5 + a, .1, 1.3 + d], [12.5 + a, 3, 1.3 + d], .05); b.box('#c9ced2', 11.6, 1.67, 1.1, .7, .5, .5); for (let i = 0; i < 4; i++) b.stack('#f4efe4', 12.5 + i * .3, 1.7, [[1.67, .06, .06], [1.84, .08, .08]], 6); person(b, 12.5, -.2, 0, '#e8e3d8', '#2f3440', 0, .1);
    person(b, -5, -5.8, Math.PI, '#d95d39', '#2f3440', 0, .2, 0, { pose: 'photo' }); person(b, -4.1, -5.8, Math.PI, '#f2c14e', '#6a3d5a', 0, .2, 0, { lady: true }); person(b, 5, -5.7, Math.PI, '#3d6ea8', '#2f3440', 0, .2);
    for (let i = 0; i <= 6; i++) glow.push([-15 + i * 5, 1.5, -6.8]); glow.push([12.5, 2.6, 2.4]);
  },
  temple(b, glow) { // the naga stairs of Doi Suthep, and the golden chedi on its terrace
    const RISE = 22, RUN = 48, z0 = 0; // stairs climb away from the road
    b.of('paving').slab('#c4b38f', 0, -1.6, 8, 60, 1.72, 13).of();
    for (let i = 0; i < 44; i++) b.box(i % 2 ? '#c9b48f' : '#d9c7a4', 0, i * RISE / 44 - 1.5, z0 - i * RUN / 44, 7, 2, 1.3);
    for (const s of [-1, 1]) {
      const x = s * 4.4; let last = null; b.box('#efe6cf', x, 0, .4, 1.5, .9, 2.2); b.of('tiles');
      for (let i = 0; i <= 26; i++) { const k = i / 26, p = [x + Math.sin(i * 1.38) * .2, k * RISE + 1.15 + Math.sin(i * 1.7) * .3, z0 - k * RUN]; if (last) b.limb(i % 2 ? GREEN : '#c9971f', last, p, .62, .62, 8); last = p; }
      // seven-headed naga at the foot
      b.limb(GREEN, [x, 1, 0], [x, 2.4, 1.6], .62, .6, 8); b.limb(GREEN, [x, 2.4, 1.6], [x, 3.6, 1.7], .6, .5, 8); b.of(); for (let h = -3; h <= 3; h++) { const a = h * .3, hx = x + Math.sin(a) * 2.1, hy = 3.6 + Math.cos(a) * 1.7; b.of('tiles').limb(GREEN, [x + Math.sin(a) * .3, 3.3, 1.75], [hx, hy, 2.3], .3, .2, 6).of(); b.ball(GREEN, hx, hy + .06, 2.5, .3, .3, .52); b.to(0, 0, 1, '#c8102e', [hx - .2, hy - .2, 3], [hx + .2, hy - .2, 3], [hx + .22, hy + .02, 3.02], [hx - .22, hy + .02, 3.02]); b.leaf(GOLD, [hx, hy + .2, 2.9], [hx, hy + .25, 2.2], [hx, hy + 1, 2.1], [hx, hy + 1.45, 2.5]); for (const e of [-1, 1]) b.to(0, 0, 1, '#ffffff', [hx + e * .13 - .05, hy + .12, 2.98], [hx + e * .13 + .05, hy + .12, 2.98], [hx + e * .13 + .05, hy + .22, 2.95], [hx + e * .13 - .05, hy + .22, 2.95]); }
    }
    for (let i = 0; i < 10; i++) person(b, (i % 3 - 1) * 1.7, z0 - 3 - i * 4.3, i % 4 ? Math.PI : 0, pick(['#e8e3d8', '#d95d39', '#f2c14e', '#3d6ea8'], i), pick(['#2f3440', '#6a3d5a', '#3d4a66'], i), 0, (3 + i * 4.3) / RUN * RISE + .55);
    // terrace, golden chedi and halls
    b.box('#efe4c9', 0, RISE - 6, -RUN - 20, 52, 6, 38); b.of('paving').to(0, 1, 0, '#c9a184', [-26, RISE + .02, -RUN - 1], [26, RISE + .02, -RUN - 1], [26, RISE + .02, -RUN - 39], [-26, RISE + .02, -RUN - 39]).of(); inside(b, 0, RISE, -RUN - 2.4, 0, () => { for (const x of [-3.4, 3.4]) pillar(b, x, 0, 0, 3.6, .24); lanna(b, 7, 2, 3.6, ROOF, { tiers: 2, over: .8 }); });
    inside(b, 0, RISE, -RUN - 20, 0, () => { chedi(b, 6.4, 27, GOLD, '#e8a925'); for (const x of [-9, 9]) for (const z of [-9, 9]) parasol(b, x, 0, z, 8, 1.5); for (let s = 0; s < 4; s++) inside(b, 0, 0, 0, s * Math.PI / 2, () => b.of('carved').leaf(GOLD, [-8.6, 0, 8.6], [8.6, 0, 8.6], [8.6, 1.5, 8.6], [-8.6, 1.5, 8.6]).of()); });
    inside(b, -18, RISE, -RUN - 14, .25, () => wihan(b, 9, 13, 4)); inside(b, 18, RISE, -RUN - 14, -.25, () => wihan(b, 9, 13, 4));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (10 + i * 4.6), c = ['#d62f2f', '#f2a51f', '#2f6fb0', '#1f7a5c'][i]; b.box('#e8e3d8', x, .1, 6, 2.6, .9, 1.4); b.of('cloth'); for (const e of [1, -1]) b.leaf(c, [x - 1.8, 2.45, 6 + e * 1.4], [x + 1.8, 2.45, 6 + e * 1.4], [x + 1.5, 3.3, 6], [x - 1.5, 3.3, 6]); b.of(); for (const a of [-1.3, 1.3]) b.limb('#777777', [x + a, 0, 6.8], [x + a, 2.6, 6.8], .04); for (let k = 0; k < 6; k++) flower(b, x - 1 + k * .4, 1.1, 6.2 + k % 2 * .25, .2, k + i); person(b, x, 4.6, 0, '#f2c14e', '#2f3440', 0, .1); glow.push([x, 2.3, 6.5]); }
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) glow.push([s * 4.4, i * RISE / 10 + 2.6, z0 - i * RUN / 10]);
    for (const x of [-8, 0, 8]) glow.push([x, RISE + 3, -RUN - 9], [x, RISE + 9, -RUN - 13]); glow.push([0, RISE + 28, -RUN - 20]); monk(b, -6, -RUN - 6, 0, RISE); for (let i = 0; i < 5; i++) person(b, -3 + i * 1.6, -RUN - 8.4, Math.PI, pick(['#f7f7f2', '#e8e3d8', '#e39bb0'], i), '#2f3440', 0, RISE, 0, i % 2 ? {} : { pose: 'wai' });
  },
};
// somebody sitting on a stool at a table, facing ry
export function diner(b, x, z, ry, top, lady, y = .12) {
  const skin = pick(SKIN, Math.round(x)), hair = pick(HAIR, Math.round(z)); return inside(b, x, y, z, ry, () => { for (const e of [-1, 1]) { b.limb('#2f3440', [e * .09, .5, 0], [e * .11, .48, .38], .09, .075); b.limb('#2f3440', [e * .11, .48, .38], [e * .11, .06, .36], .07, .055); b.limb(top, [e * .19, 1.02, 0], [e * .25, .78, .14], .058, .05); b.limb(skin, [e * .25, .78, .14], [e * .14, .72, .4], .042, .034); } b.stack(top, 0, 0, [[.44, .165, .125], [.66, .15, .11], [.9, .178, .12], [1.04, .18, .1], [1.12, .08, .07]], 7); b.stack(skin, 0, 0, [[1.1, .05, .05], [1.2, .046, .05]], 5); head(b, skin, hair, 1.29); if (lady) b.stack(hair, 0, 0, [[1, .07, .03, 0, -.1], [1.2, .1, .06, 0, -.07], [1.32, .1, .08, 0, -.03]], 6); });
}
