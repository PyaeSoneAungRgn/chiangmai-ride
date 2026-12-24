// Low-poly building kit: everything static is written into plain vertex arrays.
import * as THREE from 'three';
import { helmet, bag } from './look.js';
import { diner } from './places.js';
import { ball, dot, limb, bone, torso, hand, shoe } from './body.js';

const GOLD = '#f0b429', DARKGOLD = '#c98a1b', TEAK = '#6b3a22', ROOF = '#8c3b24', ROOF2 = '#5d6b3a', PLASTER = '#f6efe0', BRICK = '#a8523a';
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

// What the faces of a building are made of (MADE in real.js draws them). b.of('brick') covers everything built from there on, until b.of(). While b.built is on, the colours below bring their own along.
export const STUFF = { brick: 1, tiles: 2, sheets: 3, gold: 4, wood: 5, carved: 6, paving: 7, glass: 8, silver: 9, old: 10, cloth: 11, bronze: 12, panel: 13, lamp: 14 };
const MADE = Object.fromEntries(Object.entries({ gold: [GOLD, DARKGOLD], brick: [BRICK, '#8f4430', '#b35d43', '#96452f', '#bd6b50', '#a4705a', '#8a5a47', '#b07d66'], tiles: [ROOF, ROOF2, '#a14f34', '#9a4a33', '#8c4130'], wood: [TEAK, '#9b6b43', '#a87750', '#94633c', '#7c4d2d'] }).flatMap(([k, L]) => L.map(c => [c, STUFF[k]])));

export class Build {
  constructor(fine) { this.fine = fine; this.stuff = 0; this.built = false; this.fin = PAINT; this.p = []; this.n = []; this.c = []; this.u = []; this.base = new THREE.Matrix4(); }
  at(x, y, z, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  of(name) { this.stuff = name ? STUFF[name] : 0; return this; }
  lay(from, s) { // writes on every triangle from there on what it is made of, and how far along and up it each corner is, in metres from the middle of the place
    const e = this.base.elements, p = this.p; for (let i = from; i < p.length; i += 9) {
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, h = Math.hypot(nx, nz) / l || 1e-6; nx /= l * h; nz /= l * h;
      for (let j = i, k = i / 3 * 2; j < i + 9; j += 3, k += 2) { const x = p[j] - e[12], y = p[j + 1] - e[13], z = p[j + 2] - e[14]; this.u[k] = s * 1000 + 500 + (h < .35 ? x * e[0] + z * e[2] : z * nx - x * nz); this.u[k + 1] = h < .35 ? x * e[8] + z * e[10] : y / h; }
    }
  }
  soft(w, h, d) { return this.fine ? soft(w, h, d) : sharpBox(w, h, d); }
  add(geo, col, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base);
    N3.getNormalMatrix(M);
    const P = geo.attributes.position, Nn = geo.attributes.normal, k = rgb(col), f = FIN[col] || this.fin, from = this.p.length, made = this.stuff || this.built && MADE[col];
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(Nn, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      this.c.push(k[0], k[1], k[2]); this.u.push(f[0], f[1]);
    }
    if (made) this.lay(from, made); return this;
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
    this.c.push(...k, ...k, ...k); this.u.push(...(ua || [0, 0]), ...(ub || [0, 0]), ...(uc || [0, 0])); if (this.stuff) this.lay(this.p.length - 9, this.stuff);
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
    const t = (a, b, c) => V.set(a, b, c).applyMatrix4(this.base).toArray(), k = rgb(col), W = w / 2 + over, D = d / 2 + over, was = this.stuff; this.stuff ||= this.built && MADE[col] || 0;
    const A = t(x - W, y, z + D), B = t(x + W, y, z + D), C = t(x, y + h, z + D), a = t(x - W, y, z - D), b = t(x + W, y, z - D), c = t(x, y + h, z - D);
    this.tri(A, B, C, k); this.tri(b, a, c, k); this.quad(B, b, c, C, k); this.quad(a, A, C, c, k); this.quad(a, b, B, A, k);
    this.stuff = was; return this;
  }
  face(col, ...P) { // a flat piece between corners in the place's own directions, counter-clockwise seen from its front
    const k = rgb(col), was = this.stuff, L = P.map(p => V.set(...p).applyMatrix4(this.base).toArray()); this.stuff ||= this.built && MADE[col] || 0; for (let i = 1; i + 1 < L.length; i++) this.tri(L[0], L[i], L[i + 1], k); this.stuff = was; return this;
  }
  to(nx, ny, nz, col, ...P) { // the same, turned so that its front looks that way
    const [a, b, c] = P, x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return this.face(col, ...(x * nx + y * ny + z * nz < 0 ? P.reverse() : P));
  }
  leaf(col, ...P) { this.face(col, ...P); return this.face(col, ...P.reverse()); } // a thin piece, seen from both sides
  skin(col, rows, n, shut) { // a smooth surface over rows of n points each, given as [position, direction it faces]
    const k = rgb(col), f = FIN[col] || this.fin, from = this.p.length, made = this.stuff || this.built && MADE[col]; N3.getNormalMatrix(this.base); const L = rows.map(R => R.map(([p, d]) => [V.set(...p).applyMatrix4(this.base).toArray(), V.set(...d).applyMatrix3(N3).normalize().toArray()])), put = q => { this.p.push(...q[0]); this.n.push(...q[1]); this.c.push(...k); this.u.push(f[0], f[1]); };
    for (let j = 1; j < L.length; j++) for (let i = 0; i < n; i++) { const A = L[j - 1], B = L[j], h = (i + 1) % n; for (const q of [A[h], A[i], B[i], A[h], B[i], B[h]]) put(q); } if (shut) { const T = L[L.length - 1], u = N3.elements, up = [u[3], u[4], u[5]]; for (let i = 1; i + 1 < n; i++) for (const q of [T[0], T[i + 1], T[i]]) put([q[0], up]); } if (made) this.lay(from, made); return this;
  }
  stack(col, x, z, R, n = 8, shut, twist = 0) { // rings one above the other, [height, half as wide, half as deep, moved to the side, moved forward]: legs, robes, bells
    return this.skin(col, R.map(([y, a, b, ox = 0, oz = 0], j) => { const q = R[Math.max(0, j - 1)], r = R[Math.min(R.length - 1, j + 1)], dy = r[0] - q[0]; return Array.from({ length: n }, (_, i) => { const t = twist + i / n * 6.28319, C = Math.cos(t), S = Math.sin(t), dx = (r[3] || 0) - (q[3] || 0) + (r[1] - q[1]) * C, dz = (r[4] || 0) - (q[4] || 0) + (r[2] - q[2]) * S, w = Math.max(a, .001), e = Math.max(b, .001); return [[x + ox + a * C, y, z + oz + b * S], [dy * e * C, -dz * w * S - dx * e * C, dy * w * S]]; }); }), n, shut);
  }
  limb(col, a, b, r0, r1 = r0, n = 5) { // a round bar between two points, open at its ends
    const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...D) || 1, d = D.map(v => v / l), s = Math.abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0], c = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], X0 = c(d, s), m = Math.hypot(...X0), X = X0.map(v => v / m), Y = c(d, X); return this.skin(col, [[a, r0], [b, r1]].map(([p, r]) => Array.from({ length: n }, (_, i) => { const t = i / n * 6.28319, o = [0, 1, 2].map(j => X[j] * Math.cos(t) - Y[j] * Math.sin(t)); return [[0, 1, 2].map(j => p[j] + o[j] * r), o]; })), n);
  }
  geo() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); return g;
  }
}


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
export const HINGE = { songthaew: [-.853, 1.3], car: [-.874, .614], pickup: [-.905, 1.06] }; // where the driver's door hangs: x and z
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
  b.fin = CLOTH; for (const x of [-.62, .62]) diner(b, x * .8, -1.2 - x, x > 0 ? -1.57 : 1.57, x > 0 ? '#3d6ea8' : '#d9b04a', x < 0, .56); b.fin = PAINT;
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
export function pickup(b, col, part) { // the four-door pickup that half of the north drives. part: as for the songthaew
  const W = .92, low = [[.03, .56], [1.0, .56], [1.05, .74], [1.06, 1.15], [.03, 1.16]], up = [[.04, 1.17], [1.13, 1.17], [.62, 1.62], [.04, 1.66]], small = (L, d) => { const [x, y] = [0, 1].map(k => L.reduce((s, p) => s + p[k], 0) / L.length); return L.map(p => [p[0] + (x - p[0]) * d, p[1] + (y - p[1]) * d]); };
  if (part === 'door') { const [X, Z] = HINGE.pickup; plate(b, col, low, -W - .006 - X, .036, Z); plate(b, TRIM, small(low, .07), -W + .03 - X, .012, Z); plate(b, GLASS, small(up, .06), -.8 - X, .012, Z); for (let i = 0; i < 4; i++) { const p = up[i], q = up[(i + 1) % 4]; b.bar(i === 1 || i === 3 ? BLACK : col, [-.8 - X, p[1], p[0] - Z], [-.8 - X, q[1], q[0] - Z], .02); } b.box(CHROME, -W - .02 - X, 1.02, .16 - Z, .022, .035, .17); return; }
  side(b, col, [[-.98, .5], [2.4, .5], [2.52, .62], [2.55, .92], [2.47, 1.08], [2.2, 1.14], [1.3, 1.17], [-.98, 1.18]], W * 2, [[1.62, .38, .47]], .07, .5);
  side(b, GLASS, [[-.94, 1.12], [1.32, 1.12], [.58, 1.69], [.4, 1.74], [-.74, 1.74], [-.86, 1.69]], 1.58, [], .09, 1.12); side(b, col, [[-.9, 1.7], [.6, 1.7], [.36, 1.79], [-.7, 1.79]], 1.46, [], .035, 1.7);
  for (const s of [-1, 1]) { // pillars, lamps, mirrors, handles, steps
    b.bar(col, [s * .785, 1.14, 1.24], [s * .71, 1.7, .56], .032); b.bar(BLACK, [s * .792, 1.15, 0], [s * .735, 1.72, -.03], .034); b.bar(col, [s * .785, 1.14, -.9], [s * .715, 1.71, -.82], .05); b.bar(CHROME, [s * .8, 1.185, 1.2], [s * .8, 1.185, -.9], .012);
    b.box('#eef2f2', s * .7, .86, 2.475, .42, .17, .13, s * .16); b.box('#e8862a', s * .865, .87, 2.33, .07, .14, .15, s * .12); b.box('#f3ead0', s * .72, .6, 2.5, .13, .08, .04); b.box(col, s * 1.03, 1.17, .98, .22, .19, .1); b.box(GLASS, s * 1.03, 1.185, .925, .18, .15, .02); if (s > 0 || part !== 'body') b.box(CHROME, s * (W + .012), 1.02, .16, .022, .035, .17); b.box(CHROME, s * (W + .012), 1.02, -.8, .022, .035, .17);
    for (const z of [1.05, .02, -.95]) b.box(BLACK, s * (W + .001), .56, z, .006, .59, .012); b.box(BLACK, s * .88, .38, .1, .16, .06, 1.9);
    side(b, col, [[-2.55, .5], [-1.0, .5], [-1.0, 1.18], [-2.55, 1.18]], .1, [[-1.6, .38, .47]], .03, .5, s * .87); b.box(BLACK, s * .75, .46, -1.6, .16, .46, 1.02); b.box(BLACK, s * .87, 1.165, -1.77, .11, .03, 1.56); b.box('#b01418', s * .85, .78, -2.55, .13, .36, .05); b.box('#e8862a', s * .85, .94, -2.555, .13, .08, .05);
  }
  b.box(BLACK, 0, .79, 2.5, 1.0, .25, .07); for (let i = 0; i < 3; i++) b.box(CHROME, 0, .82 + i * .075, 2.53, .98, .022, .03); b.box(BLACK, 0, .5, 2.53, 1.3, .16, .06); b.box('#f4f4ef', 0, .6, 2.575, .38, .12, .015); b.box(col, 0, 1.12, 1.9, 1.1, .035, .9, 0, .035);
  b.fin = [.7, 0]; b.box('#3a3f46', 0, .5, -1.77, 1.66, .2, 1.54); b.fin = PAINT; b.box(col, 0, .56, -2.53, 1.66, .6, .06); b.box(BLACK, 0, .98, -2.565, .24, .06, .02); b.box(CHROME, 0, .42, -2.6, 1.7, .13, .13); b.box('#f4f4ef', 0, .62, -2.57, .38, .12, .015);
  b.fin = CLOTH; [['#2b6fb3', '#5f9a3c', -.42, -1.32], ['#e0b13a', '#7fae45', .4, -1.36], ['#b8432f', '#e08a2c', -.02, -1.98]].forEach(([box, load, x, z], i) => { b.box(box, x, .7, z, .7, .3, .5, i * .1 - .1); for (let k = 0; k < 6; k++) b.add(unit.rock, load, x - .22 + (k % 3) * .22, 1.02, z - .11 + (k > 2 ? .22 : 0), .14, .12, .13, k, k * 2); }); b.fin = PAINT; // what comes down from the hills: cabbages and oranges
  if (part === 'body') { plate(b, DARK, small(low, .03), -W - .0015, .003); plate(b, TRIM, [[.06, .6], [.62, .6], [.6, .78], [.3, .82], [.22, 1.14], [.06, 1.14]], -W - .003, .003); plate(b, DARK, small(up, .05), -.7925, .003); plate(b, TRIM, [[.07, 1.18], [.2, 1.18], [.18, 1.5], [.08, 1.5]], -.794, .002); plate(b, TRIM, [[.78, 1.18], [.82, 1.18], [.7, 1.38], [.66, 1.37]], -.794, .002); } else if (!part) wheels(b, [-.8, .8], [1.62, -1.6], .38, .24);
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
  if (whole || part === 'driver') { const was = b.base.clone(); b.at(0, 0, .28); if (L) { const n = b.p.length; sat(b, L); for (let i = n + 1; i < b.p.length; i += 3) if (b.p[i] > 1.83) b.p[i] = 1.83 + (b.p[i] - 1.83) * .3; /* long ears fold under the roof */ } else { seated(b, { skin: '#c68a5e', shirt: '#e8e3d8', trousers: '#2f3440' }, far); b.ball('#c68a5e', 0, 1.6, -.13, .155, .165, .165); b.ball('#241c1a', 0, 1.64, -.15, .163, .14, .165); b.cone('#d9b36a', 0, 1.67, -.13, .3, .17); } b.base.copy(was); }
  if (whole) { wheels(b, [-.62, .62], [-.95], .28); roller(b, 0, .28, 1.1, .28, .16, 2); }
}
const CYL = (r1, r2, h, n = 28) => new THREE.CylinderGeometry(r1, r2, h, n).toNonIndexed(), CAP = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 22).toNonIndexed(), SPH = (r) => new THREE.SphereGeometry(r, 28, 20).toNonIndexed();
const SIT = { hip: [.92, -.2], knee: [.17, .83, .22], foot: [.14, .37, .3], elbow: [.3, 1.13, .1], hand: [.28, 1.06, .42] };
export function seated(b, { skin, shirt, trousers }, coarse, P, up, tilt) { // somebody sitting with their hands on a handlebar, without a head; the hips are at 0, .92, -.2. P: another way to sit (bikes.js), with up, the left shoulder, and tilt, how the body leans
  if (!coarse) { b.fin = CLOTH; const was = b.base.clone(), K = P || SIT, [hy, hz] = K.hip, S = P ? [up.x, up.y, up.z] : [.193, 1.328, -.17], V = ([x, y, z], s) => [s * x, y, z], mid = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
    for (const s of [-1, 1]) { const k = V(K.knee, s), f = V(K.foot, s), e = V(K.elbow, s), h = V(K.hand, s), u = V(S, s); bone(b, trousers, [s * .1, hy - .02, hz], k, .088, .067, .005); bone(b, trousers, k, [f[0], f[1] + .06, f[2] - .045], .067, .055, .004, 1); b.base.multiply(M.makeTranslation(f[0], f[1] + .433, f[2] - .03)); shoe(b, '#f4f4f4', '#cfccc4'); b.base.copy(was);
      bone(b, skin, u, e, .049, .041); bone(b, shirt, u, mid(u, e, .74), .061, .06, 0, 1); bone(b, skin, e, h, .042, .031, .004); b.add(dot(), skin, h[0], h[1] + .004, h[2], .038, .032, .042); b.add(dot(), skin, h[0], h[1] - .008, h[2] + .026, .037, .034, .02); }
    b.add(ball(), trousers, 0, hy - .012, hz, .17, .112, .15); if (tilt) b.base.multiply(tilt); b.add(torso(), shirt, 0, .925, -.215, 1.02, 1, 1.13, .1); b.cyl(skin, 0, 1.38, -.15, .05, .13, 1); b.base.copy(was); return; }
  b.fin = CLOTH; if (P) { const [hy, hz] = P.hip, at = ([x, y, z], s) => [s * x, y, z], was = b.base.clone(), S = [up.x, up.y, up.z]; for (const s of [-1, 1]) { const k = at(P.knee, s), f = at(P.foot, s), e = at(P.elbow, s), h = at(P.hand, s); b.bar(trousers, [s * .1, hy - .02, hz], k, .085); b.ball(trousers, ...k, .078); b.bar(trousers, k, [f[0], f[1] + .05, f[2] - .05], .068); b.box('#f4f4f4', f[0], f[1] - .04, f[2] + .02, .1, .09, .26); b.bar(shirt, at(S, s), e, .06); b.ball(shirt, ...e, .056); b.bar(skin, e, h, .045); b.ball(skin, ...h, .05); }
    b.ball(trousers, 0, hy - .01, hz, .165, .115, .15); b.base.multiply(tilt); if (coarse) b.add(unit.cyl, shirt, 0, 1.16, -.2, .185, .66, .145, .12); else b.add(CAP(.18, .34), shirt, 0, 1.16, -.2, 1.05, 1, .8, .12); b.cyl(skin, 0, 1.42, -.15, .06, .12, 1); b.base.copy(was); return; }
  for (const s of [-1, 1]) { b.bar(trousers, [s * .12, .92, -.2], [s * .17, .82, .22], .085); b.bar(trousers, [s * .17, .84, .22], [s * .14, .38, .26], .07); b.box('#f4f4f4', s * .14, .33, .32, .1, .09, .26); b.bar(shirt, [s * .2, 1.38, -.16], [s * .3, 1.14, .1], .06); b.bar(skin, [s * .3, 1.14, .1], [s * .28, 1.06, .42], .045); }
  if (coarse) b.add(unit.cyl, shirt, 0, 1.16, -.2, .185, .66, .145, .12); else b.add(CAP(.18, .34), shirt, 0, 1.16, -.2, 1.05, 1, .8, .12); b.cyl(skin, 0, 1.42, -.15, .06, .12, 1);
}
export function sat(b, L, coarse) { seated(b, L, coarse); bag(b, 0, 1.18, -.44, .1, L); helmet(b, 0, 1.6, -.13, L); } // the same with a helmet and a bag, in the look L from look.js
export function scooterRider(b, L, part) { // the same person in pieces, for falling off: each piece hangs from its joint
  const { skin, shirt, trousers } = L; b.fin = CLOTH;
  if (part === 'arm') { limb(b, skin, .27, .049, .041, .05); limb(b, shirt, .2, .064, .061, .037, 0, 0, 1); } else if (part === 'fore') { limb(b, skin, .26, .042, .028, -.01, .02, .004); hand(b, skin); }
  else if (part === 'thigh') limb(b, trousers, .42, .08, .062, 0, 0, .006); else if (part === 'shin') { limb(b, trousers, .42, .062, .055, 0, 0, .002, 1); shoe(b, '#f4f4f4', '#cfccc4'); }
  else { b.add(ball(), trousers, 0, -.05, 0, .168, .118, .122); b.add(torso(), shirt, 0, 0, 0, 1.02, 1, 1.06); b.cyl(skin, 0, .47, .012, .05, .13, 1); bag(b, 0, .28, -.24, 0, L); helmet(b, 0, .69, .05, L); }
}
