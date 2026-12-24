// Low-poly building kit: everything static is written into plain vertex arrays.
import * as THREE from 'three';
import { helmet, bag, PLAIN } from './look.js';

const cache = new Map();
export function rgb(c) {
  if (!cache.has(c)) { const k = new THREE.Color(c); cache.set(c, [k.r, k.g, k.b]); }
  return cache.get(c);
}
const unit = {
  box: new THREE.BoxGeometry(1, 1, 1).toNonIndexed(),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6).toNonIndexed(),
  cone: new THREE.CylinderGeometry(0, 1, 1, 10).toNonIndexed(),
  cone4: new THREE.CylinderGeometry(0, 1, 1, 4, 1, false, Math.PI / 4).toNonIndexed(),
  ball: new THREE.IcosahedronGeometry(1, 1),
  rock: new THREE.IcosahedronGeometry(1, 0),
  cylF: new THREE.CylinderGeometry(1, 1, 1, 16).toNonIndexed(), barF: new THREE.CylinderGeometry(1, 1, 1, 8).toNonIndexed(), ballF: new THREE.IcosahedronGeometry(1, 2),
};
const rounded = new Map();
function soft(w, h, d) { // a box with rounded edges, which catch the light like real panels
  const k = w + ',' + h + ',' + d; if (rounded.has(k)) return rounded.get(k); const r = Math.min(.045, Math.min(w, h, d) * .35), g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), s = Math.sign;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const a = s(v.x), b = s(v.y), c = s(v.z); v.set(v.x - a / 6, v.y - b / 6, v.z - c / 6).normalize(); P.setXYZ(i, a * (w / 2 - r) + v.x * r, b * (h / 2 - r) + v.y * r, c * (d / 2 - r) + v.z * r); N.setXYZ(i, v.x, v.y, v.z); } rounded.set(k, g); return g;
}
const sharp = new Map(), sharpBox = (w, h, d) => { const k = w + ',' + h + ',' + d; if (!sharp.has(k)) sharp.set(k, new THREE.BoxGeometry(w, h, d).toNonIndexed()); return sharp.get(k); };
// How shiny each vehicle material is: [roughness, metal]. Anything not listed uses the part's own finish.
const GLASS = '#10171b', RUBBER = '#1c1d20', CHROME = '#c9ced4', BLACK = '#17181b', FIN = { [GLASS]: [.05, 0], [RUBBER]: [.92, 0], [CHROME]: [.22, .9], [BLACK]: [.6, 0], '#8d939c': [.3, .8] }, PAINT = [.24, 0], CLOTH = [.88, 0];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), N3 = new THREE.Matrix3();

export class Build {
  constructor(fine) { this.fine = fine; this.fin = PAINT; this.p = []; this.n = []; this.c = []; this.u = []; this.base = new THREE.Matrix4(); }
  at(x, y, z, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  soft(w, h, d) { return this.fine ? soft(w, h, d) : sharpBox(w, h, d); }
  add(geo, col, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base);
    N3.getNormalMatrix(M);
    const P = geo.attributes.position, Nn = geo.attributes.normal, k = rgb(col), f = FIN[col] || this.fin;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(Nn, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      this.c.push(k[0], k[1], k[2]); this.u.push(f[0], f[1]);
    }
    return this;
  }
  // box and cylinders stand on y
  box(col, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { if (this.fine) return this.add(soft(w, h, d), col, x, y + h / 2, z, 1, 1, 1, rx, ry, rz); return this.add(unit.box, col, x, y + h / 2, z, w, h, d, rx, ry, rz); }
  cyl(col, x, y, z, r, h, six) { return this.add(this.fine ? unit.cylF : six ? unit.cyl6 : unit.cyl, col, x, y + h / 2, z, r, h, r); }
  cone(col, x, y, z, r, h) { return this.add(unit.cone, col, x, y + h / 2, z, r, h, r); }
  pyr(col, x, y, z, w, h, d) { return this.add(unit.cone4, col, x, y + h / 2, z, w * .7071, h, d * .7071); }
  ball(col, x, y, z, r, ry = r, rz = r) { return this.add(this.fine ? unit.ballF : unit.ball, col, x, y, z, r, ry, rz); }
  rock(col, x, y, z, r, ry = r, rz = r, a = 0) { return this.add(unit.rock, col, x, y, z, r, ry, rz, 0, a, 0); }
  bar(col, a, b, r) { // rod between two points
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = this.fine ? unit.barF : unit.cyl6, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q);
    return this.add(g, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, L, r, e.x, e.y, e.z);
  }
  tri(a, b, c, k, ua, ub, uc) { // raw world triangle
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.p.push(...a, ...b, ...c); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.c.push(...k, ...k, ...k); this.u.push(...(ua || [0, 0]), ...(ub || [0, 0]), ...(uc || [0, 0]));
  }
  quad(a, b, c, d, k, u) { // a b c d counter-clockwise seen from the front
    this.tri(a, b, c, k, u && u[0], u && u[1], u && u[2]); this.tri(a, c, d, k, u && u[0], u && u[2], u && u[3]);
  }
  slab(col, x, y, z, w, h, d) { // the ground a famous place stands on, with the streets cut out of it. streets: [x, z, x, z, half the width] in the place's own directions
    const cut = (P, a, b, c) => { const O = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c; if (u >= 0) O.push(p); if (u * v < 0) { const k = u / (u - v); O.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } } return O; }, size = P => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
    let L = [[[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]]]; for (const [ax, az, bx, bz, r] of this.streets || []) { const l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l, E = [[-uz, ux, ax, az, r], [uz, -ux, ax, az, r], [ux, uz, bx, bz, r * .5], [-ux, -uz, ax, az, r * .5]].map(([a, b, px, pz, by]) => [a, b, a * px + b * pz + by]); L = L.flatMap(P => { const out = []; let rest = P; for (const [a, b, c] of E) { out.push(cut(rest, a, b, c)); rest = cut(rest, -a, -b, -c); if (rest.length < 3) return [P]; } return size(rest) < .05 ? [P] : out.filter(q => q.length > 2 && size(q) > .6); }); }
    const at = (p, up) => V.set(p[0], up, p[1]).applyMatrix4(this.base).toArray(), k = rgb(col), f = FIN[col] || this.fin; for (const P of L) { const T = P.map(p => at(p, y + h)), B = P.map(p => at(p, y)); for (let i = 1; i + 1 < T.length; i++) this.tri(T[0], T[i], T[i + 1], k, f, f, f); for (let i = 0; i < T.length; i++) { const j = (i + 1) % T.length; this.quad(B[i], B[j], T[j], T[i], k, [f, f, f, f]); } } return this;
  }
  gable(col, x, y, z, w, h, d, over = .4) { // ridge runs along z, front faces +z
    const t = (a, b, c) => V.set(a, b, c).applyMatrix4(this.base).toArray(), k = rgb(col), W = w / 2 + over, D = d / 2 + over;
    const A = t(x - W, y, z + D), B = t(x + W, y, z + D), C = t(x, y + h, z + D), a = t(x - W, y, z - D), b = t(x + W, y, z - D), c = t(x, y + h, z - D);
    this.tri(A, B, C, k); this.tri(b, a, c, k); this.quad(B, b, c, C, k); this.quad(a, A, C, c, k); this.quad(a, b, B, A, k);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); return g;
  }
}

const GOLD = '#f0b429', DARKGOLD = '#c98a1b', TEAK = '#6b3a22', ROOF = '#8c3b24', ROOF2 = '#5d6b3a', PLASTER = '#f6efe0', BRICK = '#a8523a';

export function person(b, x, z, ry = 0, top = '#3d6ea8', leg = '#2f3440', skin = '#c68a5e', y = 0, hat) {
  const s = Math.sin(ry), c = Math.cos(ry), o = (a, d) => [x + a * c + d * s, z - a * s + d * c];
  for (const a of [-.11, .11]) { const [px, pz] = o(a, 0); b.cyl(leg, px, y, pz, .085, .8, 1); }
  b.box(top, x, y + .76, z, .44, .6, .26, ry);
  for (const a of [-.28, .28]) { const [px, pz] = o(a, .03); b.cyl(skin, px, y + .72, pz, .055, .58, 1); }
  b.ball(skin, x, y + 1.54, z, .15); b.ball('#241c1a', x, y + 1.6, z, .155, .12, .155);
  if (hat) { b.cyl(hat, x, y + 1.66, z, .32, .03); b.cyl(hat, x, y + 1.66, z, .16, .16); }
}
export function monk(b, x, z, ry = 0, y = 0) {
  b.cone('#e07a1f', x, y, z, .36, 1.75); b.box('#e88b2a', x, y + .85, z, .46, .5, .28, ry); b.ball('#c68a5e', x, y + 1.56, z, .15);
}
export function wihan(b, w, d, h = 4, roof = ROOF) { // Lanna hall, front faces +z
  b.box('#d9cbb0', 0, -1.5, 0, w + 3, 2.3, d + 4); b.box('#c9b896', 0, .8, 0, w + 1.6, .4, d + 2.4);
  b.box(PLASTER, 0, 1.2, -.6, w, h, d - 1.2);
  for (const x of [-w / 2 + .3, -w / 6, w / 6, w / 2 - .3]) b.cyl('#9c2f22', x, 1.2, d / 2 - .1, .24, h);
  b.box(TEAK, 0, 1.2, d / 2 - 1.15, w * .3, h * .72, .2); b.box(GOLD, 0, 1.2 + h * .72, d / 2 - 1.1, w * .36, .5, .2);
  for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) b.box(TEAK, s * (w / 2 + .02), 2.2, i * d * .27 - .5, .1, 1.7, .9);
  const y = 1.2 + h;
  // three stacked roof tiers, each shorter and higher
  [[1, 0, 1], [.78, .75, .8], [.56, 1.5, .6]].forEach(([k, up, l], i) => {
    const W = w * k + .6, D = d * l + 1.8, H = W * .5;
    b.gable(roof, 0, y + up * 1.4 - .4, 0, W, H, D, .5);
    for (const e of [1, -1]) {
      const z = e * (D / 2 + .56), y0 = y + up * 1.4 - .4;
      for (const s of [-1, 1]) b.bar(GOLD, [s * (W / 2 + .55), y0, z], [0, y0 + H + .1, z], .11);
      if (i === 2) b.bar(GOLD, [0, y0 + H, z], [0, y0 + H + 1.5, z + e * .5], .1);
      for (const s of [-1, 1]) b.bar(GOLD, [s * (W / 2 + .5), y0, z], [s * (W / 2 + 1.1), y0 + .8, z], .1);
    }
  });
  b.add(new THREE.CircleGeometry(1, 3, Math.PI / 6).toNonIndexed(), DARKGOLD, 0, y + .55, d / 2 + 1.52, w * .3, w * .22, 1);
  for (let i = 0; i < 4; i++) b.box('#cdbd9c', 0, i * .2, d / 2 + 3.6 - i * .4, w * .4, .2, .8);
}
export function chedi(b, r, h, col = GOLD, base = '#f3e7c4', y = 0) {
  b.box(base, 0, y, 0, r * 2.6, h * .08, r * 2.6); b.box(col, 0, y + h * .08, 0, r * 2.2, h * .09, r * 2.2); b.box(col, 0, y + h * .17, 0, r * 1.9, h * .08, r * 1.9);
  const pts = [[r * .95, .25], [r * .95, .3], [r * .82, .31], [r * .82, .36], [r * .7, .37], [r * .7, .4], [r * .62, .42], [r * .55, .5], [r * .4, .57], [r * .3, .6], [r * .34, .61], [r * .34, .64], [r * .2, .65], [r * .17, .74], [r * .09, .86], [r * .03, .97], [0, 1]].map(([a, k]) => new THREE.Vector2(a, k * h));
  b.add(new THREE.LatheGeometry(pts, 8).toNonIndexed(), col, 0, y, 0);
  b.ball(col, 0, y + h, 0, r * .07);
}
export function parasol(b, x, y, z, h, r, col = GOLD) {
  b.cyl(DARKGOLD, x, y, z, .05, h, 1); [[1, 0], [.7, .35], [.42, .65]].forEach(([k, u]) => b.cone(col, x, y + h - .5 + u * r, z, r * k, r * .4));
}

// ---- Landmarks. Origin at the landmark, +z faces the road. `glow` collects lamp positions in local space. ----
export const landmark = {
  gate(b, glow) {
    for (const s of [-1, 1]) {
      b.slab('#c9ad86', s * 28.6, -1.6, 0, 47, 1.77, 34);
      b.box(BRICK, s * 26, 0, 0, 36, 5, 3.2); b.box('#8f4430', s * 26, 0, 0, 36.3, .8, 3.7);
      for (let i = 0; i < 13; i++) b.box(i % 2 ? '#b35d43' : BRICK, s * (9.4 + i * 2.75), 5, 1.1, 1.6, 1.1, 1);
      b.box('#b35d43', s * 10, 0, 0, 5.4, 6.6, 5.2); b.box('#8f4430', s * 10, 6.6, 0, 6, .5, 5.8);
      for (const x of [-1.9, 0, 1.9]) b.box(BRICK, s * 10 + x, 7.1, 1.9, 1.1, 1, 1);
      for (let i = 0; i < 26; i++) b.box(i % 3 ? '#96452f' : '#bd6b50', s * (12 + (i * 7.3) % 28), .9 + (i * 1.7) % 3.6, 1.62, 1.1, .3, .06);
      b.box(TEAK, s * 6.9, 0, -.6, .35, 5, 3.6, s * .5); glow.push([s * 10, 5.4, 3], [s * 24, 4, 2.2]);
      for (let i = 0; i < 9; i++) person(b, s * (9 + i * 3.1), 7 + (i * 5) % 7, i, ['#d95d39', '#f2c14e', '#3d6ea8', '#e8e3d8', '#6a4c93'][i % 5]);
      for (let i = 0; i < 5; i++) b.ball('#8d95a1', s * (12 + i * 1.3), .1, 12 + (i % 3) * .7, .13, .1, .2); // pigeons
    }
  },
  kings(b, glow) {
    b.slab('#d8c7a6', 0, -1.6, 4, 44, 1.75, 40); b.box('#c4ae86', 0, .15, 4, 30, .12, 26);
    // the old city hall behind the square
    b.box(PLASTER, 0, 0, -22, 40, 9.5, 11); b.gable('#9a4a33', 0, 9.5, -16.5, 12, 4, 2.4); b.box('#9a4a33', 0, 9.5, -22, 42, .5, 13); b.add(unit.cone4, '#8c4130', 0, 11.7, -22, 31, 3.6, 10);
    for (let i = -6; i <= 6; i++) { b.box('#fffaf0', i * 3, 0, -15.8, .5, 9.4, .5); if (i < 6) for (const y of [1.2, 5.8]) b.box('#4f6f63', i * 3 + 1.5, y, -16.45, 1.5, 2.5, .15); }
    b.box('#efe6d2', 0, 0, 0, 11, 1, 6); b.box('#e2d6ba', 0, 1, 0, 9.5, 1.3, 4.6); b.box('#7a2230', 0, 1.35, 2.35, 5, .6, .08);
    const br = '#7d6a3a', lt = '#a48c4c';
    [[-2.7, .15, 5], [0, 0, 5.4], [2.7, -.15, 5]].forEach(([x, r, h]) => {
      b.cone(br, x, 2.3, 0, 1.25, h * .95); b.cyl(br, x, 2.3, 0, .72, h * .5); b.box(lt, x, 2.3 + h * .45, 0, 1.35, h * .24, .75, r); b.ball(lt, x, 2.3 + h * .8, .05, .42, .5, .42);
      b.cone(GOLD, x, 2.3 + h * .87, 0, .4, 1.3); b.bar(lt, [x - .75, 2.3 + h * .62, 0], [x - .55, 2.3 + h * .4, .9], .17); b.bar(lt, [x + .75, 2.3 + h * .62, 0], [x + .3, 2.3 + h * .5, 1], .17);
    });
    for (let i = 0; i < 12; i++) b.ball(['#f2c14e', '#e85d75', '#ffffff'][i % 3], -4.4 + i * .8, 1.15, 2.7, .26);
    for (let i = 0; i < 7; i++) person(b, -13 + i * 4.3, 10 + (i * 3) % 6, i * 2, ['#e8e3d8', '#d95d39', '#3d6ea8'][i % 3]);
    glow.push([-6, 1.6, 4], [6, 1.6, 4], [0, 1.6, 4.5], [-15, 5, -14], [15, 5, -14]);
  },
  market(b, glow) {
    b.slab('#8c867c', 0, -1.6, 0, 74, 1.72, 17);
    const cols = ['#d62f2f', '#1f7a5c', '#f2a51f', '#2f6fb0', '#d9487d', '#e8e3d8'];
    for (let i = 0; i < 12; i++) {
      const x = -33 + i * 6, z = i % 2 ? -.6 : .4, c = cols[i % 6];
      b.box('#cfd3d6', x, .9, z, 2.6, .12, 1.3); b.box(['#e8e3d8', '#f2c14e', '#7fb7a4'][i % 3], x, .3, z, 2.4, .7, 1.1);
      for (const a of [-1.3, 1.3]) for (const d of [-.8, .8]) b.cyl('#9aa0a6', x + a, 0, z + d, .035, 2.6, 1);
      b.gable(c, x, 2.5, z, 3, .8, 2.2, .3); for (let k = 0; k < 4; k++) b.box(k % 2 ? '#fff' : c, x - 1.35 + k * .9, 2.2, z + 1.42, .9, .32, .04);
      for (let k = 0; k < 4; k++) b.cyl(['#d98324', '#8a3b1c', '#5d9c4a', '#efe3c2'][(i + k) % 4], x - .9 + k * .6, 1.02, z + .1, .22, .16, 1);
      person(b, x + .3, z - 1.4, 0, cols[(i + 2) % 6], '#2f3440', '#c68a5e', 0, i === 5 ? '#f4ead2' : 0); // the famous cowboy hat
      if (i % 2) person(b, x - .5, z + 2.1, Math.PI, cols[(i + 4) % 6]);
      b.box('#d8dde0', x + 3, .7, 4.4, 1.3, .06, .8); for (const a of [-.9, .9]) { b.cyl('#d62f2f', x + 3 + a, 0, 4.4, .17, .45, 1); if (i % 3 == 0) person(b, x + 3 + a, 4.4, -a, cols[(i + 1) % 6], '#2f3440', '#c68a5e', -.25); }
      glow.push([x, 2.35, z + .4], [x + 3, 3.6, 3]);
    }
    for (let i = 0; i < 6; i++) { const x = -36 + i * 12; b.bar('#3a3a3a', [x, 3.7, 3], [x + 12, 3.7, 3], .025); b.cyl('#6d6d6d', x, 0, 3, .06, 3.8, 1); }
  },
  mall(b, glow) {
    b.slab('#c8c2b6', 0, -1.6, 16, 96, 1.75, 84);
    const w = '#f3ede2', g = '#6fa3b8';
    for (let f = 0; f < 5; f++) {
      const y = .2 + f * 5, k = 84 - f * 5; b.box(g, 0, y, -2 + f * .4, k - 2, 3.6, 38); b.box(w, 0, y + 3.5, -2 + f * .4, k + 1.5, 1.6, 41);
      for (let i = 0; i < 14; i++) b.box('#dfe9ec', -k / 2 + 3 + i * (k / 14), y, 17.2 + f * .4, .25, 3.6, .25);
    }
    b.cyl(g, 33, 0, 14, 10, 27); b.cyl(w, 33, 27, 14, 11, 1.4); for (let f = 0; f < 5; f++) b.cyl(w, 33, 3.7 + f * 5, 14, 10.6, 1.3);
    for (let i = 0; i < 9; i++) b.bar('#d9a441', [-36 + i * 7, 5, 20], [-31 + i * 7, 25, 19.5], .3);
    b.box('#5a2a6b', -8, 13, 20.8, 26, 7, .5);
    for (let i = 0; i < 9; i++) person(b, -34 + i * 7.6, 25 + (i * 3) % 6, i, ['#d95d39', '#f2c14e', '#3d6ea8', '#e8e3d8'][i % 4]);
    for (let i = 0; i < 8; i++) glow.push([-36 + i * 10, 4, 22]); glow.push([33, 28, 25]);
  },
  uni(b, glow) {
    b.slab('#cfc6b2', 0, -1.6, 6, 60, 1.7, 16);
    for (const s of [-1, 1]) {
      b.box('#f4efe4', s * 17, 0, 0, 22, 2.6, 1.4); b.box('#5b2c83', s * 17, 2.6, 0, 22.6, .4, 1.8); b.box('#f4efe4', s * 6.5, 0, 0, 2.2, 7, 2.2); b.pyr('#5b2c83', s * 6.5, 7, 0, 3, 2.2, 3); b.ball(GOLD, s * 6.5, 9.4, 0, .3);
      for (let i = 0; i < 14; i++) b.ball(['#7d4bb0', '#b985d8', '#f2c14e'][i % 3], s * (7.5 + i * 1.5), .35, 1.7, .5, .4, .5);
      b.cyl('#e8e8e8', s * 4, 0, 6, .06, 8, 1); b.box(s > 0 ? '#5b2c83' : '#c8102e', s * 4 + .95, 6.8, 6, 1.8, 1.1, .04); glow.push([s * 6.5, 5, 1.8], [s * 17, 3.4, 1.6]);
    }
    // campus halls
    for (const [x, w2] of [[-24, 26], [22, 30]]) { b.box('#eee4cf', x, 0, -42, w2, 9, 12); b.gable('#a14f34', x, 9, -42, w2, 4.5, 12); for (let i = 0; i < 7; i++) b.box('#7e9a96', x - w2 / 2 + 2.4 + i * (w2 - 4.6) / 6, 1.4, -35.9, 1.6, 5.6, .2); }
    for (let i = 0; i < 6; i++) person(b, -10 + i * 4, 6 + i % 3 * 2, i, '#f7f7f2', '#2b2b45');
  },
  srivichai(b, glow) {
    b.slab('#e4d9c2', 0, -1.6, 0, 40, 1.75, 30); for (let i = 0; i < 4; i++) b.box('#f1e9d8', 0, .15 + i * .3, 0, 15 - i * 1.6, .3, 12 - i * 1.6);
    b.box('#ffffff', 0, 1.35, 0, 4, 1.8, 4); b.box(GOLD, 0, 3.05, 0, 4.4, .25, 4.4);
    b.cone('#d9741c', 0, 3.3, 0, 1.15, 4.4); b.cyl('#e07f22', 0, 3.3, 0, .72, 2.6); b.box('#e88b2a', 0, 5.4, 0, 1.45, 1.4, .8); b.ball('#b5794d', 0, 7.25, 0, .46, .55, .46); b.bar('#8a5a2b', [.95, 3.3, .7], [.95, 6.6, .4], .06);
    for (const x of [-6, 6]) for (const z of [-4.4, 4.4]) { b.cyl('#9c2f22', x, 0, z, .28, 6.4); }
    b.gable(ROOF, 0, 9.2, -3.4, 13, 4.6, 4, .8); b.box(PLASTER, 0, .2, -5.6, 12, 9, .6);
    for (const s of [-1, 1]) { b.bar(GOLD, [s * 7.4, 9.2, -.55], [0, 13.9, -.55], .15); parasol(b, s * 3.6, 1.3, 2.4, 4.6, 1); parasol(b, s * 9, .1, 4, 5, 1.1, '#f6efe0'); }
    for (let i = 0; i < 16; i++) b.ball(['#f2a51f', '#fff', '#e85d75'][i % 3], -3.6 + (i % 8) * 1.03, 1.55 + (i > 7 ? .5 : 0), 3.1 - (i > 7 ? .7 : 0), .24);
    for (let i = 0; i < 6; i++) person(b, -5 + i * 2, 8.4 + i % 2, Math.PI, ['#e8e3d8', '#d95d39', '#3d6ea8'][i % 3]); monk(b, 7, 7, 2);
    glow.push([-2.6, 2.4, 3], [2.6, 2.4, 3], [-9, 5, 4], [9, 5, 4], [0, 8, 1]);
  },
  phalat(b, glow) {
    b.slab('#8d8a72', 0, -4, -2, 34, 4.1, 34);
    const keep = b.base.clone(); const sub = (x, y, z, r) => { b.base.copy(keep).multiply(new THREE.Matrix4().makeRotationY(r).setPosition(x, y, z)); };
    sub(-5, 0, -8, .1); wihan(b, 8, 12, 3.6, ROOF2); sub(8, 0, -7, 0); chedi(b, 3, 13, '#8a9468', '#767c5e'); b.base.copy(keep);
    for (const s of [-1, 1]) { b.box('#8f8a78', s * 3, 0, 11, 1, 3.4, 1); b.pyr('#6f6d5a', s * 3, 3.4, 11, 1.7, 1.5, 1.7); b.ball('#7d7a62', s * 5.2, .9, 11.5, .7, .9, .8); b.ball('#7d7a62', s * 5.2, 1.9, 11.8, .45); }
    b.box('#7f7b66', 0, 3.4, 11, 7.6, .5, .9);
    for (let i = 0; i < 9; i++) b.rock(['#6f7362', '#838774', '#5d6452'][i % 3], 12 + (i % 3) * 2.2, .4 + (i / 3 | 0) * 1.5, 1 - (i / 3 | 0) * 2.4, 1.7, 1.2, 1.5, i);
    for (let i = 0; i < 3; i++) b.box('#d6ecee', 14, .3 + i * 1.5, 2.3 - i * 2.4, 1.6, 1.6, .15); b.cyl('#8fc4c4', 14, .02, 4.4, 3, .12);
    monk(b, 1.5, 6, 0); monk(b, 2.6, 5.4, .4); for (let i = 0; i < 8; i++) { b.cyl('#8a8670', (i % 2 ? 1 : -1) * 2.2, 0, 9 - i * 1.4, .22, .9, 1); glow.push([(i % 2 ? 1 : -1) * 2.2, 1.1, 9 - i * 1.4]); }
  },
  view(b, glow) { // deck reaching out over the slope; road is on +z, the city on -z
    b.box('#8a8578', 0, -1.4, 2.4, 32, 1.45, 4.2); b.box('#9b6b43', 0, -.25, -3, 30, .4, 8);
    for (let i = 0; i < 15; i++) b.box(i % 2 ? '#a87750' : '#94633c', -14 + i * 2, .15, -3, 1.9, .06, 8);
    for (let i = 0; i <= 10; i++) { b.cyl('#6d4327', -15 + i * 3, -9, -6.8, .16, 9.2, 1); b.box('#7c4d2d', -15 + i * 3, .2, -6.8, .16, 1.1, .16); }
    for (const y of [.65, 1.2]) b.box('#7c4d2d', 0, y, -6.8, 30, .1, .14);
    for (const x of [-9, 9]) { b.box('#8a5a35', x, .55, -4.6, 2.4, .1, .6); b.box('#5d3a22', x - .9, .2, -4.6, .12, .4, .5); b.box('#5d3a22', x + .9, .2, -4.6, .12, .4, .5); }
    // coffee cart
    b.box('#1f7a5c', 12.5, .5, 2.4, 3, 1.1, 1.5); b.gable('#f2c14e', 12.5, 2.9, 2.4, 3.2, .8, 2, .3); for (const a of [-1.4, 1.4]) for (const d of [-.7, .7]) b.cyl('#5d3a22', 12.5 + a, .1, 2.4 + d, .05, 2.9, 1); person(b, 12.5, 1, 0, '#e8e3d8');
    person(b, -5, -5.8, Math.PI, '#d95d39', '#2f3440', '#c68a5e', .2); person(b, -4.1, -5.8, Math.PI, '#f2c14e', '#2f3440', '#c68a5e', .2); person(b, 5, -5.7, Math.PI, '#3d6ea8', '#2f3440', '#c68a5e', .2);
    for (let i = 0; i <= 6; i++) glow.push([-15 + i * 5, 1.5, -6.8]); glow.push([12.5, 2.6, 2.4]);
  },
  temple(b, glow) {
    const RISE = 22, RUN = 48, z0 = 0; // stairs climb away from the road
    b.slab('#d5c6a8', 0, -1.6, 8, 60, 1.72, 13);
    for (let i = 0; i < 44; i++) b.box(i % 2 ? '#c9b48f' : '#d9c7a4', 0, i * RISE / 44 - 1.5, z0 - i * RUN / 44, 7, 2, 1.3);
    const naga = [];
    for (const s of [-1, 1]) {
      const x = s * 4.4; let last = null;
      for (let i = 0; i <= 40; i++) { const k = i / 40, p = [x + Math.sin(i * .9) * .18, k * RISE + 1.1 + Math.sin(i * 1.1) * .28, z0 - k * RUN]; if (last) b.bar(i % 2 ? '#1f8a5f' : '#e0a526', last, p, .62); last = p; }
      b.box('#f1e6c8', x, -.4, -.2, 1.6, 1.4, 1.6);
      // seven-headed naga at the foot
      b.bar('#1f8a5f', [x, 1.1, 0], [x, 4, 2], .6); for (let h = -3; h <= 3; h++) { const a = h * .3, hx = x + Math.sin(a) * 2.1, hy = 4 + Math.cos(a) * 1.7 - .4; b.bar('#1f8a5f', [x, 3.4, 1.8], [hx, hy, 2.4], .2); b.ball('#1f8a5f', hx, hy, 2.6, .34, .36, .5); b.box('#c8102e', hx, hy - .2, 3.02, .3, .12, .2); b.cone(GOLD, hx, hy + .2, 2.5, .24, 1); }
    }
    for (let i = 0; i < 9; i++) person(b, (i % 3 - 1) * 1.7, z0 - 3 - i * 4.6, Math.PI, ['#e8e3d8', '#d95d39', '#f2c14e', '#3d6ea8'][i % 4], '#2f3440', '#c68a5e', (3 + i * 4.6) / RUN * RISE + .55);
    // terrace, golden chedi and halls
    b.box('#efe4c9', 0, RISE - 6, -RUN - 20, 52, 6, 38); b.box('#9c2f22', 0, RISE, -RUN - 1.4, 7.6, .3, 2);
    const keep = b.base.clone(), sub = (x, y, z, r) => b.base.copy(keep).multiply(new THREE.Matrix4().makeRotationY(r).setPosition(x, y, z));
    sub(0, RISE, -RUN - 20, 0); chedi(b, 6.4, 27, GOLD, '#e8a925'); for (const x of [-9, 9]) for (const z of [-9, 9]) parasol(b, x, 0, z, 8, 1.5);
    sub(-18, RISE, -RUN - 14, .25); wihan(b, 9, 13, 4); sub(18, RISE, -RUN - 14, -.25); wihan(b, 9, 13, 4); b.base.copy(keep);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = s * (10 + i * 4.6); b.box('#e8e3d8', x, .1, 6, 2.6, .9, 1.4); b.gable(['#d62f2f', '#f2a51f', '#2f6fb0', '#1f7a5c'][i], x, 2.5, 6, 3, .8, 2.2, .3); for (const a of [-1.3, 1.3]) b.cyl('#777', x + a, 0, 6.8, .04, 2.6, 1); for (let k = 0; k < 6; k++) b.ball(['#f2a51f', '#fff', '#e85d75'][k % 3], x - 1 + k * .4, 1.1, 6.2, .2); person(b, x, 4.6, 0, '#f2c14e'); glow.push([x, 2.3, 6.5]); } }
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) glow.push([s * 4.4, i * RISE / 10 + 2.6, z0 - i * RUN / 10]);
    for (const x of [-8, 0, 8]) glow.push([x, RISE + 3, -RUN - 9], [x, RISE + 9, -RUN - 13]); glow.push([0, RISE + 28, -RUN - 20]); monk(b, -6, -RUN - 6, 0, RISE);
  },
};

// ---- Vehicles. +z is forward. ----
const tyre = new Map();
function roller(b, x, y, z, r, w, out = Math.sign(x) || 1) { // tyre, rim and spokes; out: the side the spokes are on, 1 left, -1 right, 2 both
  if (!b.fine) { b.add(unit.cyl, RUBBER, x, y, z, r, w, r, 0, 0, Math.PI / 2); b.add(unit.cyl, '#6d7278', x + (out > 1 ? 0 : out * w * .1), y, z, r * .58, w * (out > 1 ? 1.15 : 1), r * .58, 0, 0, Math.PI / 2); return; } // from far away
  const k = r + ',' + w; if (!tyre.has(k)) tyre.set(k, new THREE.LatheGeometry([[.58, -.42], [.62, -.5], [.9, -.5], [.98, -.36], [1, -.2], [1, .2], [.98, .36], [.9, .5], [.62, .5], [.58, .42]].map(([a, c]) => new THREE.Vector2(a * r, c * w)), 24).toNonIndexed());
  b.add(tyre.get(k), RUBBER, x, y, z, 1, 1, 1, 0, 0, Math.PI / 2); b.add(unit.cylF, BLACK, x, y, z, r * .6, w * .5, r * .6, 0, 0, Math.PI / 2);
  for (const o of out > 1 ? [1, -1] : [out]) { b.add(unit.cylF, CHROME, x + o * w * .3, y, z, r * .16, w * .3, r * .16, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.add(b.soft(w * .2, r * .56, r * .17), CHROME, x + o * w * .33, y + Math.cos(a) * r * .32, z + Math.sin(a) * r * .32, 1, 1, 1, a); } b.add(new THREE.TorusGeometry(r * .59, r * .035, 4, 24).toNonIndexed(), CHROME, x + o * w * .4, y, z, 1, 1, 1, 0, Math.PI / 2); }
}
export function axle(b, x, r, w) { for (const s of [-1, 1]) roller(b, s * x, 0, 0, r, w); } // two wheels on one axle, around its middle
export function roadWheel(b, side, r, w) { roller(b, 0, 0, 0, r, w, side); } // one wheel around its own middle; side: 1 left, -1 right, 2 in the middle
function wheels(b, xs, zs, r, w = .22) { for (const x of xs) for (const z of zs) roller(b, x, r, z, r, w); }
// A body panel cut from its side view, [forward, up], with round openings over the wheels: [middle, up, radius].
function side(b, col, pts, w, arches = [], bev = .05, y0 = 0, x = 0) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const [z, y, r] of arches) { const h = y0 - y, d = Math.sqrt(r * r - h * h), a = Math.atan2(h, d); s.lineTo(z - d, y0); s.absarc(z, y, r, Math.PI - a, a, true); } for (const p of pts.slice(1)) s.lineTo(...p);
  const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: b.fine ? 3 : 1, curveSegments: b.fine ? 14 : 8 }); g.translate(0, 0, bev - w / 2); g.rotateY(-Math.PI / 2); b.add(g, col, x, 0, 0);
}
const plate = (b, col, pts, x, t, z = 0) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: t, bevelEnabled: false }); g.rotateY(-Math.PI / 2); b.add(g, col, x + t, 0, -z); }; // a thin plate from its side view, for the right side: its outer face is at x, z is where 0 is
function sheet(b, col, n, m, at) { // a curved skin for the right side of a vehicle, from a grid of points at(i / n, j / m)
  const P = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(...at(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getX(((n >> 1) * (m + 1)) + (m >> 1)) > 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } b.add(g.toNonIndexed(), col, 0, 0, 0);
}
const DARK = '#0b0c0e', TRIM = '#2b2e34'; FIN[DARK] = [1, 0]; FIN[TRIM] = [.85, 0]; // inside a vehicle: no light comes back out
const pane = (b, z0, y0, z1, y1, w, col = GLASS) => b.add(b.soft(w, Math.hypot(z1 - z0, y1 - y0), .03), col, 0, (y0 + y1) / 2, (z0 + z1) / 2, 1, 1, 1, Math.atan2(z1 - z0, y1 - y0)); // a flat sheet along a slope
export const HINGE = { songthaew: [-.853, 1.3], car: [-.874, .614] }; // where the driver's door hangs: x and z
export function songthaew(b, part) { // the red shared taxi: a pickup with a roofed bench seat behind. part: 'shut' has no wheels, 'body' neither, but a dark doorway instead of the driver's door, 'door' is that door around its hinge
  const R = '#b3131a', D = '#8e0f15', low = [[.512, .52], [1.08, .52], [1.14, .64], [1.22, .74], [1.3, .8], [1.3, 1.236], [.512, 1.236]], up = [[.535, 1.24], [1.3, 1.24], [1.3, 1.485], [1.06, 1.79], [.535, 1.808]];
  if (part === 'door') { const [X, Z] = HINGE.songthaew, W = -.8665 - X; plate(b, R, low, -.0035, .035, Z); plate(b, TRIM, low.map(([z, y]) => [z + (z > 1 ? -.03 : .03), y + (y > 1 ? -.03 : .03)]), .0325, .012, Z); plate(b, GLASS, up, W, .012, Z); for (const [p, q] of [[[.53, 1.22], [.53, 1.81]], [[.53, 1.81], [1.06, 1.795]], [[1.06, 1.795], [1.292, 1.49]], [[1.292, 1.49], [1.292, 1.22]]]) b.bar(R, [.018, p[1], p[0] - Z], [.018, q[1], q[0] - Z], .016); b.box(BLACK, -.017, 1.06, .62 - Z, .03, .035, .16); return; }
  side(b, R, [[.36, .44], [2.34, .44], [2.4, .62], [2.38, .95], [2.26, 1.08], [1.74, 1.18], [1.14, 1.9], [.98, 1.96], [.46, 1.96], [.36, 1.88]], 1.7, [[1.55, .36, .47]], .06, .44);
  pane(b, 1.75, 1.2, 1.17, 1.9, 1.46); side(b, GLASS, [[.52, 1.24], [1.5, 1.24], [1.06, 1.8], [.52, 1.82]], 1.725, [], .012, 1.24); pane(b, .33, 1.3, .33, 1.8, 1.3);
  for (const s of [-1, 1]) { b.box(D, s * .855, .52, .5, .012, .72, .02); if (s > 0 || part !== 'body') b.box(BLACK, s * .87, 1.06, .62, .03, .035, .16); b.box(R, s * .98, 1.24, 1.42, .2, .15, .09); b.box(GLASS, s * .98, 1.255, 1.37, .17, .12, .02); b.box(BLACK, s * .84, .36, -.1, .12, .1, 1.1); b.box('#f3ead0', s * .7, .74, 2.36, .3, .17, .08); b.box('#e8862a', s * .84, .75, 2.28, .05, .15, .12); b.box('#c3161a', s * .78, .66, -2.71, .13, .3, .05); }
  b.box(BLACK, 0, .73, 2.36, 1.02, .2, .07); for (let i = 0; i < 3; i++) b.box(CHROME, 0, .755 + i * .06, 2.4, .98, .018, .02); b.box(CHROME, 0, .42, 2.36, 1.72, .2, .14); b.box('#f4f4ef', 0, .46, 2.435, .38, .13, .015);
  side(b, R, [[-2.7, .5], [.3, .5], [.3, 1.04], [-2.7, 1.04]], 1.74, [[-1.75, .36, .47]], .04, .5); b.box(BLACK, 0, .5, -1.05, 1.3, .1, 3.1); b.box('#f4e4b4', 0, .98, -1.2, 1.76, .035, 2.96);
  for (const x of [-.82, .82]) { b.box(R, x, 1.8, -1.2, .05, .36, 3); for (const z of [-2.62, -1.65, -.68, .22]) b.cyl(CHROME, x, 1, z, .028, 1.15, 1); b.bar(CHROME, [x, 1.4, -2.62], [x, 1.4, .22], .018); b.fin = [.7, 0]; b.box('#3a3f46', x * .72, .92, -1.2, .4, .1, 2.8); b.box('#3a3f46', x * .95, 1.05, -1.2, .06, .34, 2.8); b.fin = PAINT; }
  b.box(R, 0, 2.14, -1.18, 1.84, .1, 3.28); b.box(D, 0, 2.23, -1.18, 1.6, .04, 3); for (const x of [-.7, .7]) b.bar(CHROME, [x, 2.36, -2.6], [x, 2.36, .2], .02); for (const z of [-2.6, -1.2, .2]) { b.bar(CHROME, [-.7, 2.36, z], [.7, 2.36, z], .02); for (const x of [-.7, .7]) b.bar(CHROME, [x, 2.2, z], [x, 2.36, z], .016); } b.box('#f0cf58', 0, 2.24, .36, 1, .22, .07);
  b.fin = CLOTH; for (const x of [-.62, .62]) person(b, x * .75, -1.2 - x, x > 0 ? -1.57 : 1.57, x > 0 ? '#3d6ea8' : '#d9b04a', '#2f3440', '#b98058', .45); b.fin = PAINT;
  b.box(CHROME, 0, .4, -2.85, 1.2, .05, .32); b.box('#f4f4ef', 0, .56, -2.73, .36, .13, .015);
  if (part === 'body') { plate(b, DARK, low.map(([z, y]) => [z + (z > 1 ? -.012 : .012), y + (y > 1 ? 0 : .012)]), -.8515, .004); plate(b, DARK, up.map(([z, y]) => [z + (z > 1 ? -.012 : .012), y - (y > 1.3 ? .012 : 0)]), -.8637, .003); plate(b, TRIM, [[.54, .62], [.98, .62], [.98, .8], [.74, .82], [.7, 1.22], [.54, 1.22]], -.8528, .003); plate(b, TRIM, [[.545, 1.24], [.68, 1.24], [.66, 1.62], [.56, 1.62]], -.865, .003); plate(b, TRIM, [[1.16, 1.24], [1.2, 1.24], [1.1, 1.42], [1.06, 1.41]], -.865, .003); } else if (!part) wheels(b, [-.76, .76], [1.55, -1.75], .37, .23);
}
const belt = z => .98 + (1.05 - z) * .0235, brow = z => z < .1 ? 1.47 : z < .34 ? 1.47 - (z - .1) * .2083 : 1.42 - (z - .34) * .6216; // the car's waistline, and the top of its side window
function carDoor(b, col, glass, off, X = 0, Z = 0) { // the outside of the driver's door, off metres outside the body: the panel up to the waist and the window above it
  const z = u => -.303 + u * .917, S = [[.87, 0, .42], [.87, 1, -.08], [.8593, 1, -.04], [.83, 1, -.0107], [.79, 1, 0], [.72, 1, .004]]; sheet(b, col, 1, 5, (u, v) => { const [x, top, y] = S[Math.round(v * 5)]; return [-x - off - X, y + (top ? belt(z(u)) : 0) + (v > .5 ? off : 0), z(u) - Z]; });
  sheet(b, glass, 7, 7, (u, v) => { const q = -.29 + u * .88, y0 = belt(q) + .004, y1 = Math.min(1.448, brow(q) - .022), y = y0 + (y1 - y0) * v, d = Math.min(.1, y - (.96 + (1.08 - q) * .0148), 1.47 - y, (brow(q) - y) * .85); return [-.65 - Math.sqrt(Math.max(0, .01 - (.1 - d) ** 2)) - off - X, y, q - Z]; });
}
export function car(b, col, part) { // part: as for the songthaew
  if (part === 'door') { const [X, Z] = HINGE.car; carDoor(b, col, GLASS, .006, X, Z); plate(b, TRIM, [[-.29, .43], [.6, .43], [.6, .96], [-.29, .98]], .012, .03, Z); for (const [p, q] of [[[-.715, 1.0, -.296], [-.682, 1.452, -.285]], [[-.682, 1.452, -.285], [-.668, 1.445, .27]], [[-.668, 1.445, .27], [-.688, 1.24, .59]], [[-.688, 1.24, .59], [-.715, 1.0, .596]]]) b.bar(col, [p[0] - X, p[1], p[2] - Z], [q[0] - X, q[1], q[2] - Z], .017); b.box(BLACK, -.882 - X, .8, -.15 - Z, .02, .03, .16); return; }
  side(b, col, [[-2.02, .34], [2.02, .34], [2.12, .46], [2.1, .7], [1.92, .84], [1.05, .98], [-1.5, 1.04], [-2.02, 1.0], [-2.12, .82], [-2.1, .5]], 1.74, [[-1.3, .33, .4], [1.35, .33, .4]], .08, .34);
  side(b, GLASS, [[-1.62, 1.0], [1.08, .96], [.34, 1.42], [.1, 1.47], [-.78, 1.47], [-1.02, 1.42]], 1.5, [], .1, 1); side(b, col, [[-1.04, 1.43], [.36, 1.43], [.1, 1.5], [-.78, 1.5]], 1.4, [], .03, 1.43);
  for (const s of [-1, 1]) { const X = s * .715; b.bar(col, [X, 1.0, 1.0], [s * .66, 1.45, .3], .028); b.bar(col, [X, 1.0, -.32], [s * .68, 1.46, -.3], .03); b.bar(col, [X, 1.0, -1.5], [s * .66, 1.45, -.95], .045); b.box('#eef2f2', s * .62, .63, 2.07, .4, .13, .1, s * .12); b.box('#e8862a', s * .84, .63, 2.0, .05, .11, .14); b.box('#b01418', s * .66, .74, -2.09, .36, .16, .08); b.box('#e8862a', s * .45, .74, -2.1, .08, .16, .06); b.box(col, s * .94, .98, .74, .2, .13, .1); if (s > 0 || part !== 'body') b.box(BLACK, s * .875, .8, -.15, .02, .03, .16); b.box(BLACK, s * .872, .5, -.31, .006, .5, .012); b.box(BLACK, s * .872, .5, .62, .006, .46, .012); }
  b.box(BLACK, 0, .42, 2.09, 1.2, .16, .06); b.box(BLACK, 0, .62, 2.08, .5, .1, .06); b.box('#f4f4ef', 0, .5, 2.13, .38, .12, .015); b.box('#f4f4ef', 0, .72, -2.12, .38, .12, .015);
  if (part === 'body') { carDoor(b, DARK, DARK, .0015); plate(b, TRIM, [[-.28, .44], [.24, .44], [.26, .6], [-.02, .63], [-.1, .9], [-.28, .9]], -.8735, .002); plate(b, TRIM, [[-.26, 1.08], [-.12, 1.08], [-.14, 1.3], [-.24, 1.3]], -.7535, .002); plate(b, TRIM, [[.25, 1.24], [.28, 1.25], [.38, 1.08], [.35, 1.07]], -.7535, .002); } else if (!part) wheels(b, [-.77, .77], [1.35, -1.3], .33, .21);
}
const curved = new Map(), once = (k, f) => { if (!curved.has(k)) curved.set(k, f()); return curved.get(k); };
const vault = (w, y, rise, t, z0, z1, n) => once(['vault', w, y, rise, t, z0, z1, n].join(), () => { // a roof bent over from side to side, seen from both sides
  const P = [], N = [], R = (w * w / 4 + rise * rise) / (2 * rise), at = i => { const a = (i / n * 2 - 1) * Math.asin(w / 2 / R); return [Math.sin(a), Math.cos(a)]; }, put = (a, r, z, s) => { P.push(a[0] * r, y + rise - R + a[1] * r, z); N.push(a[0] * s, a[1] * s, 0); }, face = (a, b, r, s) => { for (const [q, z] of s > 0 ? [[a, z0], [a, z1], [b, z1], [a, z0], [b, z1], [b, z0]] : [[a, z0], [b, z1], [a, z1], [a, z0], [b, z0], [b, z1]]) put(q, r, z, s); };
  for (let i = 0; i < n; i++) { face(at(i), at(i + 1), R, 1); face(at(i), at(i + 1), R - t, -1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
});
const cowl = (w, n) => once('cowl' + w + n, () => { // the tuk-tuk's rounded nose: rows of [up, half the width, back, front], closed behind and on top
  const R = [[.35, .36, .64, .8], [.56, .39, .64, .82], [.63, .405, .64, .93], [.685, .415, .64, 1.17], [.76, .42, .65, 1.3], [.86, .42, .67, 1.335], [.95, .41, .69, 1.29], [1.02, .395, .71, 1.17], [1.065, .375, .72, 1.03], [1.085, .34, .73, .92]], P = [], I = [], pow = v => Math.sign(v) * Math.abs(v) ** .87, at = ([y, W, a, z], i) => { const t = (i / n - .5) * Math.PI; return [W * w * pow(Math.sin(t)), y, a + (z - a) * pow(Math.max(0, Math.cos(t)))]; };
  for (const r of R) for (let i = 0; i <= n; i++) P.push(...at(r, i)); const m = n + 1; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * m + i; I.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const o = g.toNonIndexed(), Q = [...o.attributes.position.array], N = [...o.attributes.normal.array], put = (nx, ny, nz, ...v) => { for (const q of v) { Q.push(...q); N.push(nx, ny, nz); } }, top = R[R.length - 1];
  for (let j = 0; j < R.length - 1; j++) { const a = at(R[j], 0), b = at(R[j], n), c = at(R[j + 1], n), d = at(R[j + 1], 0); put(0, 0, -1, a, d, c, a, c, b); } for (let i = 0; i < n; i++) put(0, 1, 0, [0, top[0], top[2]], at(top, i), at(top, i + 1)); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return f;
});
const guard = () => once('guard', () => { // a mudguard over the front wheel: the bow and its two sides
  const a = .5, l = 2.15, L = [new THREE.CylinderGeometry(.33, .33, .2, 12, 1, true, a, l).rotateZ(Math.PI / 2), new THREE.RingGeometry(.25, .33, 12, 1, Math.PI - a - l, l).rotateY(Math.PI / 2).translate(.1, 0, 0), new THREE.RingGeometry(.25, .33, 12, 1, a, l).rotateY(-Math.PI / 2).translate(-.1, 0, 0)].map(g => g.toNonIndexed()), f = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) f.setAttribute(n, new THREE.Float32BufferAttribute(L.flatMap(g => [...g.attributes[n].array]), 3)); return f;
});
export const FORK = { y: .28, z: 1.1, rake: -.44 }; // the tuk-tuk's front wheel, and how far the steering column leans back
export function tuktuk(b, part, L) { // part: 'body' without what turns and without the driver, 'fork' what turns with the handlebar (around the front wheel's middle), 'driver' somebody on the seat in the look L; nothing: all of it, with its own driver
  const U = '#1f6fb0', Y = '#f2c14e', V = '#8a2430', C = '#e8e3d8', far = !b.fine, whole = !part, rod = (p, q, r = .02, col = CHROME) => b.bar(col, p, q, r), box = (col, x, y, z, w, h, d, ry = 0, rx = 0) => b.add(unit.box, col, x, y + h / 2, z, w, h, d, rx, ry, 0); // box: small or hidden parts, with sharp edges
  if (whole || part === 'body') {
    box(BLACK, 0, .33, -.62, 1.14, .07, 1.5); box(BLACK, 0, .33, .42, .8, .07, .74); // floor
    for (const s of [-1, 1]) side(b, U, [[-1.47, .35], [.1, .35], [.13, .48], [.06, .6], [-.3, .66], [-.45, .88], [-1.38, .92], [-1.48, .84]], .17, [[-.95, .28, .35]], .045, .35, s * .61); b.box(U, 0, .35, -1.43, 1.1, .56, .08); box(U, 0, .36, -1.0, 1.06, .28, .74);
    b.add(cowl(1, far ? 6 : 18), U, 0, 0, 0); b.fin = [.6, 0]; box(BLACK, 0, .98, .72, .5, .13, .1, 0, -.3); b.fin = PAINT;
    b.fin = [.5, 0]; b.box(V, 0, .64, -.9, 1.06, .15, .6); b.box(V, 0, .74, -1.29, 1.06, .56, .13, 0, -.14); b.box(V, 0, .67, .05, .62, .17, .36); b.box(V, 0, .82, -.17, .62, .2, .08, 0, -.12); if (!far) { box(C, 0, .705, -.602, 1.05, .016, .016); for (const x of [-.27, 0, .27]) { box(C, x, .786, -.88, .012, .008, .5); box(C, x, .82, -1.224, .012, .44, .012, 0, -.14); } } b.fin = PAINT; b.box(BLACK, 0, .39, .05, .5, .29, .3);
    for (const s of [-1, 1]) { // the chrome frame
      rod([s * .63, .88, -1.39], [s * .65, 1.8, -1.36]); rod([s * .62, .56, -.12], [s * .65, 1.8, -.2]); rod([s * .4, 1.02, .92], [s * .55, 1.8, .6]); rod([s * .65, 1.8, -1.44], [s * .55, 1.8, .66], .018); rod([s * .64, 1.16, -1.38], [s * .64, 1.16, -.56], .018); rod([s * .64, 1.16, -.56], [s * .62, .84, -.44], .018);
      box('#c3161a', s * .47, .66, -1.475, .15, .11, .04); box('#e8862a', s * .47, .78, -1.475, .15, .06, .04); b.add(unit.ball, '#ffae2b', s * .3, .87, 1.165, .042, .042, .042); if (!far) { rod([s * .36, .4, .86], [s * .3, .47, 1.45], .018); box(U, s * .728, 1.72, -.36, .012, .1, 2.3); }
    }
    rod([-.64, 1.36, -1.375], [.64, 1.36, -1.375], .018); rod([-.42, 1.05, .9], [.42, 1.05, .9], .018); rod([-.55, 1.8, .6], [.55, 1.8, .6], .018); rod([-.54, .4, -1.53], [.54, .4, -1.53], .025); if (!far) rod([-.3, .47, 1.45], [.3, .47, 1.45], .018); box('#f4f4ef', 0, .5, -1.478, .34, .13, .015); box(U, 0, 1.63, .655, 1.0, .13, .012, 0, -.39);
    b.add(vault(1.46, 1.79, .15, .035, -1.52, .8, far ? 5 : 12), Y, 0, 0, 0); b.box(Y, 0, 1.79, .79, 1.1, .1, .03); b.box('#f4f4ef', 0, 1.93, .55, .44, .13, .09); box('#c3161a', 0, 1.965, .598, .3, .05, .012);
    b.ball('#fff3c9', 0, .87, 1.335, .11, .11, .07); if (!far) b.add(once('ring', () => new THREE.TorusGeometry(.115, .02, 5, 20).toNonIndexed()), CHROME, 0, .87, 1.345);
  }
  if (whole || part === 'fork') { // built around the middle of the front wheel, upright; the column leans
    const o = whole ? [0, FORK.y, FORK.z] : [0, 0, 0], at = (x, y, z) => [o[0] + x, o[1] + y, o[2] + z]; for (const s of [-1, 1]) { rod(at(s * .12, 0, 0), at(s * .1, .4, -.17), .024); if (!far) { rod(at(s * .24, .77, -.4), at(s * .3, .97, -.38), .011); b.ball('#8fb3c4', ...at(s * .31, .99, -.38), .07, .05, .02); } b.bar(BLACK, at(s * .2, .77, -.4), at(s * .33, .77, -.42), .026); }
    rod(at(0, .4, -.17), at(0, .77, -.37), .03, BLACK); rod(at(-.24, .77, -.4), at(.24, .77, -.4), .018); if (!far) b.add(guard(), U, ...at(0, 0, 0));
  }
  if (whole || part === 'driver') { const was = b.base.clone(); b.at(0, 0, .28); if (L) { const n = b.p.length; scooterBody(b, U, { part: 'rider', look: L }); for (let i = n + 1; i < b.p.length; i += 3) if (b.p[i] > 1.83) b.p[i] = 1.83 + (b.p[i] - 1.83) * .3; /* long ears fold under the roof */ } else { seated(b, { skin: '#c68a5e', shirt: '#e8e3d8', trousers: '#2f3440' }, far); b.ball('#c68a5e', 0, 1.6, -.13, .155, .165, .165); b.ball('#241c1a', 0, 1.64, -.15, .163, .14, .165); b.cone('#d9b36a', 0, 1.67, -.13, .3, .17); } b.base.copy(was); }
  if (whole) { wheels(b, [-.62, .62], [-.95], .28); roller(b, 0, .28, 1.1, .28, .16, 2); }
}
const CYL = (r1, r2, h, n = 28) => new THREE.CylinderGeometry(r1, r2, h, n).toNonIndexed(), CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 22).toNonIndexed(), SPH = (r) => new THREE.SphereGeometry(r, 28, 20).toNonIndexed();
export function seated(b, { skin, shirt, trousers }, coarse) { // somebody sitting with their hands on a handlebar, without a head; the hips are at 0, .92, -.2
  b.fin = CLOTH;
  for (const s of [-1, 1]) { b.bar(trousers, [s * .12, .92, -.2], [s * .17, .82, .22], .085); b.bar(trousers, [s * .17, .84, .22], [s * .14, .38, .26], .07); b.box('#f4f4f4', s * .14, .33, .32, .1, .09, .26); b.bar(shirt, [s * .2, 1.38, -.16], [s * .3, 1.14, .1], .06); b.bar(skin, [s * .3, 1.14, .1], [s * .28, 1.06, .42], .045); }
  if (coarse) b.add(unit.cyl, shirt, 0, 1.16, -.2, .185, .66, .145, .12); else b.add(CAP(.18, .34), shirt, 0, 1.16, -.2, 1.05, 1, .8, .12); b.cyl(skin, 0, 1.42, -.15, .06, .12, 1);
}
export function scooterBody(b, col, o = {}) { // body and rider; wheels are separate on the player's bike. o.part: only the 'scooter' or only the 'rider'. o.look: the rider's colours and helmet, from look.js
  const dark = '#2a2c33', cream = '#f6efe0', L = o.look || PLAIN, skin = L.skin, shirt = o.shirt || L.shirt, trousers = L.trousers; if (o.part !== 'rider') {
  b.box(dark, 0, .28, .1, .34, .1, 1.0); // floor
  b.add(CAP(.21, .62), col, 0, .62, -.42, 1, 1, .95, Math.PI / 2 + .08); b.add(CAP(.17, .5), cream, 0, .5, -.4, 1.05, 1, .8, Math.PI / 2);
  b.box(dark, 0, .8, -.36, .3, .1, .78); b.add(SPH(.13), '#ff3b2e', 0, .68, -.86, 1, .6, .5); b.box('#fff', 0, .47, -.9, .26, .16, .02);
  for (const s of [-1, 1]) b.ball('#ffae2b', s * .17, .66, -.8, .05);
  b.box(col, 0, .3, .5, .4, .62, .1, 0, -.28); b.box(cream, 0, .34, .455, .3, .5, .06, 0, -.28);
  b.bar('#8d939c', [.2, .3, -.3], [.24, .36, -.95], .055);
  } if (o.part === 'scooter') return;
  seated(b, { skin, shirt, trousers });
  if (!o.plain) { bag(b, 0, 1.18, -.44, .1, L); helmet(b, 0, 1.6, -.13, L); return; }
  b.fin = PAINT; b.add(SPH(.175), o.helmet, 0, 1.6, -.13, 1, .98, 1.08); b.add(SPH(.168), GLASS, 0, 1.585, -.095, .98, .62, 1.06);
}
export function scooterRider(b, L, part) { // the same person in pieces, for falling off: each piece hangs from its joint
  const { skin, shirt, trousers } = L; b.fin = CLOTH;
  if (part === 'arm') b.bar(shirt, [0, 0, 0], [.05, -.27, 0], .06); else if (part === 'fore') { b.ball(skin, 0, 0, 0, .047); b.bar(skin, [0, 0, 0], [-.01, -.27, .02], .045); b.ball(skin, -.01, -.3, .025, .05); }
  else if (part === 'thigh') b.bar(trousers, [0, .02, 0], [0, -.42, 0], .085);
  else if (part === 'shin') { b.bar(trousers, [0, .02, 0], [0, -.38, 0], .07); b.box('#f4f4f4', 0, -.46, .06, .1, .09, .26); }
  else { b.ball(trousers, 0, 0, 0, .16, .12, .13); b.add(CAP(.18, .34), shirt, 0, .26, 0, 1.05, 1, .8); b.cyl(skin, 0, .5, .03, .06, .12, 1); bag(b, 0, .28, -.24, 0, L); helmet(b, 0, .69, .05, L); }
}
export function scooterFront(b, col) { // steers with the handlebar, pivots at the headstock
  b.bar('#8d939c', [0, .95, .52], [0, .28, .78], .035); b.add(SPH(.2), col, 0, .5, .74, .55, .55, 1.15); b.add(SPH(.13), col, 0, .98, .53, 1, .9, .8); b.add(SPH(.085), '#fff6d6', 0, .98, .62);
  b.bar('#2a2c33', [-.32, 1.05, .42], [.32, 1.05, .42], .025); for (const s of [-1, 1]) { b.bar('#8d939c', [s * .24, 1.05, .44], [s * .3, 1.26, .46], .012); b.ball('#8fb3c4', s * .31, 1.28, .46, .07, .05, .02); }
}
export function wheel(b, r = .26) { roller(b, 0, 0, 0, r, .13); roller(b, 0, 0, 0, r, .131, -1); b.add(unit.cylF, CHROME, .045, 0, 0, r * .42, .012, r * .42, 0, 0, Math.PI / 2); }
export function scooterTraffic(b, col, shirt) { scooterBody(b, col, { shirt, plain: true, helmet: '#e8e3d8' }); scooterFront(b, col); for (const z of [.78, -.58]) { roller(b, 0, .26, z, .26, .13); roller(b, 0, .26, z, .26, .131, -1); } }
