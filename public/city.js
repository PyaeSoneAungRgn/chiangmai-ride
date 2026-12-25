// The real map of Chiang Mai: roads, junctions, hills, places, and finding the way.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
export async function unpack(b64) { // data files hold deflated bytes
  const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
export const i16 = async b => { const u = await unpack(b), n = u.length / 2, o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = u[i] | u[i + n] << 8; return o; };
const i32 = async b => { const u = await unpack(b), n = u.length / 4, o = new Int32Array(n); for (let i = 0; i < n; i++) o[i] = u[i] | u[i + n] << 8 | u[i + 2 * n] << 16 | u[i + 3 * n] << 24; return o; };
export const get = f => fetch('data/' + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });
export const CELL = 160, HILL = 352; // metres; above HILL the roads are mountain roads

import { t, nm } from './lang.js';
const ONE = 1, BRIDGE = 2, LINK = 4, RAISED = 16, SHUT = 32, SUNK = 64;
export const F = { ONE, BRIDGE, LINK, RAISED, SHUT, SUNK };
const SPEED = [20, 17, 14.5, 12.5, 10.5, 8.5, 5.5, 5]; // metres a second, for choosing routes

export class City {
  async load(progress) {
    let n = 0; const files = ['terrain.json', 'roads.json', 'city.json'].map(f => get(f).then(v => { progress(++n / 5); return v; })), [T, R, C] = await Promise.all(files);
    this.rest = get('places.json');
    await Promise.all([this.terrain(T), this.roads(R), this.land(C)]); progress(.8);
  }
  async terrain(T) { const d = await i16(T.d), { w, h } = T; for (let j = 1; j < h; j++) d[j * w] += d[(j - 1) * w]; for (let j = 0; j < h; j++) for (let i = 1, o = j * w; i < w; i++) d[o + i] += d[o + i - 1]; this.T = { x0: T.x0, z0: T.z0, step: T.step, w, h, d }; }
  dem(x, z) { const g = this.T, u = clamp((x - g.x0) / g.step, 0, g.w - 1.001), v = clamp((z - g.z0) / g.step, 0, g.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, d = g.d, o = j * g.w + i; return mix(mix(d[o], d[o + 1], a), mix(d[o + g.w], d[o + g.w + 1], a), b) / 10; }
  async land(C) { Object.assign(this, { x0: C.x0, x1: C.x1, z0: C.z0, z1: C.z1, tile: C.tile, tw: C.tw, th: C.th, water: C.water, parks: C.green, towns: C.towns, rail: C.rail }); this.lc = { ...C.lc, d: await unpack(C.lc.d) }; const [lx, lz] = await Promise.all([i16(C.lx), i16(C.lz)]); this.lights = [lx, lz]; }
  cover(x, z) { const L = this.lc, i = clamp((x - this.x0) / L.step | 0, 0, L.w - 1), j = clamp((z - this.z0) / L.step | 0, 0, L.h - 1); return L.d[j * L.w + i]; } // 0 open 1 forest 2 park 3 built up 4 fields 5 orchard
  async places() { if (this.P) return this.P; const p = await this.rest, [x, z, k] = await Promise.all([i16(p.x), i16(p.z), unpack(p.k)]); return this.P = { n: p.n, x, z, k, kinds: p.kinds }; }
  async roads(R) {
    const [nx, nz, nh, a, b, c, f, n, k, px, pz, ph] = await Promise.all([i32(R.nx), i32(R.nz), i16(R.nh), i32(R.a), i32(R.b), unpack(R.c), unpack(R.f), i16(R.n), i16(R.k), i16(R.px), i16(R.pz), i16(R.ph)]);
    const E = this.E = a.length, N = this.N = nx.length; Object.assign(this, { a, b, c, f, n, names: R.names, own: new Map((R.wide || []).map(([e, w]) => [e, w / 20])), low: new Map((R.low || []).map(([e, D, m, r, lids]) => [e, { D, m, r, lids }])) }); { const bare = s => s.replace(/^ถนน|\s/g, ''), en = new Map(), th = new Map(); for (const [p, q] of R.names) if (p && q) { const k = bare(q), was = en.get(k); if (!was || p.length < was.length) en.set(k, p); th.set(p, q); } for (const q of R.names) if (!q[0]) q[0] = en.get(bare(q[1])) || ''; else if (!q[1]) q[1] = th.get(q[0]) || ''; } // a street that is named in one language only on part of its way
    const at = this.at = new Uint32Array(E + 1); for (let e = 0; e < E; e++) at[e + 1] = at[e] + k[e] + 2;
    const X = this.X = new Float32Array(at[E]), Z = this.Z = new Float32Array(at[E]), Y = this.Y = new Float32Array(at[E]), len = this.len = new Float32Array(E), top = this.top = new Uint8Array(E);
    this.nx = Float32Array.from(nx, v => v / 10); this.nz = Float32Array.from(nz, v => v / 10); this.nh = Float32Array.from(nh, v => v / 10);
    for (let e = 0, q = 0; e < E; e++) {
      let o = at[e], x = nx[a[e]], z = nz[a[e]], h = nh[a[e]], L = 0, H = 0; X[o] = x / 10; Z[o] = z / 10; Y[o] = h / 10; o++;
      for (let i = 0; i < k[e]; i++, q++, o++) { x += px[q]; z += pz[q]; h += ph[q]; X[o] = x / 10; Z[o] = z / 10; Y[o] = h / 10; } X[o] = nx[b[e]] / 10; Z[o] = nz[b[e]] / 10; Y[o] = nh[b[e]] / 10;
      for (let i = at[e]; i <= o; i++) { H += Y[i]; if (i > at[e]) L += Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); } len[e] = Math.max(L, .5); top[e] = H / (o - at[e] + 1) > HILL ? 1 : 0;
    }
    const deg = this.deg = new Uint8Array(N); for (let e = 0; e < E; e++) { deg[a[e]]++; deg[b[e]]++; } const s = this.adjAt = new Uint32Array(N + 1); for (let i = 0; i < N; i++) s[i + 1] = s[i] + deg[i]; const w = s.slice(), adj = this.adj = new Uint32Array(s[N]); for (let e = 0; e < E; e++) { adj[w[a[e]]++] = e; adj[w[b[e]]++] = e; }
    this.cells = new Map(); for (let e = 0; e < E; e++) { // the squares every road runs through, and those it comes within 2 m of: its smooth line may just reach into them
      let last; const put = (x, z) => { const q = key(x / CELL, z / CELL); if (q === last) return; last = q; let l = this.cells.get(q); if (!l) this.cells.set(q, l = []); if (l.at(-1) !== e) l.push(e); }, rim = v => { const r = v / CELL - Math.floor(v / CELL); return r < .0125 ? -2 : r > .9875 ? 2 : 0; };
      for (let i = at[e]; i < at[e + 1] - 1; i++) { const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i], same = Math.floor(X[i] / CELL) === Math.floor(X[i + 1] / CELL) && Math.floor(Z[i] / CELL) === Math.floor(Z[i + 1] / CELL), m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (same ? 30 : 5))); for (let j = 0; j <= m; j++) { const x = X[i] + dx * j / m, z = Z[i] + dz * j / m, a = rim(x), b = rim(z); put(x, z); if (a) put(x + a, z); if (b) put(x, z + b); if (a && b) put(x + a, z + b); } }
    }
    this.pairs = new Map();
  }
  half(e) { // half the paved width, by the kind of road. A few beside flyovers and underpasses have their own
    const c = this.c[e], f = this.f[e], w = this.own.get(e); if (w) return w; if (f & LINK) return 2.75; if (this.top[e]) return [4.5, 4, 4, 3.5, 2.75, 2.5, 2, 1.6][c]; if (c > 3) return [3.25, 2.75, 2.1, 1.6][c - 4]; return (f & ONE ? [5.25, 4.5, 3.75, 3] : [7, 6.5, 6, 4.5])[c];
  }
  // how the road is painted: 0 plain lane, 1 city road with motorcycle lanes both sides, 2 one-way with one, 3 mountain road, 4 small road with a centre line, 5 dirt
  style(e) { const c = this.c[e], f = this.f[e]; return c === 7 ? 5 : f & LINK || c > 4 ? 0 : this.top[e] ? (c > 3 || f & ONE ? 0 : 3) : c === 4 ? 4 : f & ONE ? 2 : 1; }
  moto(e) { const s = this.style(e); return s === 1 || s === 2 ? (this.c[e] > 2 ? 1.6 : 2) : 0; }
  name(e) { const n = this.n[e]; return n < 0 ? null : this.names[n]; }
  both(e) { const n = this.name(e); return n ? { name: n[0] || n[1], th: n[1] || '' } : { name: this.f[e] & LINK ? 'Slip road' : ['Highway', 'Main road', 'Main road', 'Local road', 'Country lane', 'Side street', 'Small lane', 'Dirt track'][this.c[e]], th: '', plain: true }; } // the name of a road in both languages
  title(e) { const b = this.both(e); return b.plain ? t(b.name) : nm(b); }
  far(e, v) { return this.a[e] === v ? this.b[e] : this.a[e]; }
  around(v) { return this.adj.subarray(this.adjAt[v], this.adjAt[v + 1]); }
  leave(e, v) { // direction of an edge as it leaves a junction
    const s = this.at[e], t = this.at[e + 1] - 1, fwd = this.a[e] === v, step = fwd ? 1 : -1, o = fwd ? s : t; let i = o + step; while (i !== (fwd ? t : s) && Math.hypot(this.X[i] - this.X[o], this.Z[i] - this.Z[o]) < 6) i += step; const dx = this.X[i] - this.X[o], dz = this.Z[i] - this.Z[o], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l];
  }
  pair(v) { // which roads run straight through a junction into each other
    let p = this.pairs.get(v); if (p) return p; p = new Map(); this.pairs.set(v, p); const E = [...this.around(v)], D = E.map(e => this.leave(e, v)), c = [];
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const d = -(D[i][0] * D[j][0] + D[i][1] * D[j][1]); if (d > (E.length === 2 ? .3 : .8) && E[i] !== E[j]) c.push([d + (this.n[E[i]] === this.n[E[j]] ? .3 : 0) - Math.abs(this.c[E[i]] - this.c[E[j]]) * .08, E[i], E[j]]); }
    for (const [, x, y] of c.sort((a, b) => b[0] - a[0])) if (!p.has(x) && !p.has(y)) { p.set(x, y); p.set(y, x); } return p;
  }
  // a road as a smooth line; most: longest step in metres
  line(e, most, tight = .06) {
    const { X, Y, Z } = this, f0 = this.f[e], s = this.at[e], n = this.at[e + 1] - s, P = [], m = new Float32Array(n * 2), g = (i) => [X[s + i], Z[s + i]]; const D = []; for (let i = 0; i < n - 1; i++) D.push(Math.max(.05, Math.hypot(X[s + i + 1] - X[s + i], Z[s + i + 1] - Z[s + i])));
    const dir = i => [(X[s + i + 1] - X[s + i]) / D[i], (Z[s + i + 1] - Z[s + i]) / D[i]], end = (v, first) => { const o = this.pair(v).get(e), u = dir(first ? 0 : n - 2); if (o === undefined) return u; const l = this.leave(o, v), sg = first ? -1 : 1, x = u[0] + l[0] * sg, z = u[1] + l[1] * sg, q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
    const M = [end(this.a[e], true)]; for (let i = 1; i < n - 1; i++) { const p = dir(i - 1), q = dir(i), most = Math.max(12, 14.4 / Math.max(.001, Math.hypot(q[0] - p[0], q[1] - p[1]))), a = Math.min(most, D[i - 1]), b = Math.min(most, D[i]); M.push([(p[0] * b + q[0] * a) / (a + b), (p[1] * b + q[1] * a) / (a + b)]); } M.push(end(this.b[e], false));
    for (let i = 0; i < n - 1; i++) { // each straight part is one curve, or up to three: beside a sharp bend only the last few metres are rounded, so the street never swings away from where it really is
      const d = D[i], [x0, z0] = g(i), u = dir(i), A = M[i], B = M[i + 1], near = T => T[0] * u[0] + T[1] * u[1] < .1 ? 10 : Math.max(10, 7.2 / Math.max(.001, Math.abs(T[0] * u[1] - T[1] * u[0]))), ra = near(A), rb = near(B), a = ra < d - 3 ? ra : 0, b = rb < d - a - 3 ? d - rb : d;
      for (const [f, w, F, G] of [a && [0, a, A, u], [a, b, a ? u : A, b < d ? u : B], b < d && [b, d, u, B]].filter(Boolean)) {
        const l = w - f, bend = Math.acos(clamp(F[0] * u[0] + F[1] * u[1], -1, 1)) + Math.acos(clamp(G[0] * u[0] + G[1] * u[1], -1, 1)), k = Math.max(1, Math.ceil(l / most), Math.min(Math.ceil(l / 2), Math.ceil(bend / tight))), px = x0 + u[0] * f, pz = z0 + u[1] * f;
        for (let j = i || f ? 1 : 0; j <= k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2; P.push([px + (h2 * u[0] + h1 * F[0] + h3 * G[0]) * l, mix(Y[s + i], Y[s + i + 1], (f + l * t) / d), pz + (h2 * u[1] + h1 * F[1] + h3 * G[1]) * l]); }
      }
    } return f0 & SUNK ? this.dig(e, P) : P;
  }
  // ---- roads that dip under a junction
  dip(e, s) { // how far below the street such a road is, s metres along it. lids: from, to, from, to ... where other streets run on top
    const q = this.low.get(e); if (!q) return 0; const { D, m, r, lids: l } = q, R = D / m + r; let u = 1e9; for (let i = 0; i < l.length; i += 2) u = Math.min(u, Math.max(0, l[i] - s, s - l[i + 1]));
    return u <= 0 ? D : u < r ? D - m * u * u / (2 * r) : u < R - r ? D - m * (u - r / 2) : u < R ? m * (R - u) ** 2 / (2 * r) : 0; // level under the streets, then up at slope m, rounded over r metres at both ends of the slope
  }
  dig(e, P) { // lowers its line, with a point wherever a lid begins or ends. Each point also gets how deep it is [4], and whether the piece before it has a lid [5]
    const l = this.low.get(e).lids, A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])); const k = this.len[e] / A.at(-1), O = [];
    const put = (i, s) => { const p = P[i - 1], q = P[i], t = clamp((s / k - A[i - 1]) / (A[i] - A[i - 1]), 0, 1), d = this.dip(e, s), was = O.at(-1); let lid = 0; if (was) for (let j = 0; j < l.length; j += 2) { const m = (was[6] + s) / 2; if (m > l[j] && m < l[j + 1]) lid = 1; } O.push([mix(p[0], q[0], t), mix(p[1], q[1], t) - d, mix(p[2], q[2], t), 0, d, lid, s]); };
    put(1, 0); for (let i = 1; i < P.length; i++) { const s0 = A[i - 1] * k, s1 = A[i] * k, C = l.filter(s => s > s0 + .05 && s < s1 - .05); for (const s of [...C, s1]) { const from = O.at(-1)[6], n = this.dip(e, from) || this.dip(e, s) ? Math.ceil((s - from) / 5) : 1; for (let j = 1; j <= n; j++) put(i, mix(from, s, j / n)); } } return O;
  }
  // ---- which road is here?
  nearRoad(x, z, max = 200, ok) {
    let best = max, r = null; const R = Math.ceil(max / CELL), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), { X, Z } = this;
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const e of this.cells.get(key(cx + i, cz + j)) || []) { if (ok && !ok(e)) continue; let L = 0; for (let k = this.at[e]; k < this.at[e + 1] - 1; k++) { const ux = X[k + 1] - X[k], uz = Z[k + 1] - Z[k], q = ux * ux + uz * uz, t = q ? clamp(((x - X[k]) * ux + (z - Z[k]) * uz) / q, 0, 1) : 0, d = Math.hypot(X[k] + ux * t - x, Z[k] + uz * t - z), l = Math.sqrt(q); if (d < best) { best = d; r = { e, d, along: L + l * t, dx: ux / l, dz: uz / l, x: X[k] + ux * t, z: Z[k] + uz * t }; } L += l; } } return r;
  }
  // ---- choices at a junction, from the road the rider is on
  exits(e, v, any) { // any: one-way streets from the wrong end too
    const D = this.leave(e, v), x = -D[0], z = -D[1], P = this.pair(v), out = []; for (const o of new Set(this.around(v))) {
      const against = !!(this.f[o] & ONE) && this.a[o] !== v; if (o === e || against && !any) continue; const [a, b] = this.leave(o, v), turn = Math.atan2(x * b - z * a, x * a + z * b), way = this.a[o] === v ? 1 : -1; // turn: + is right
      out.push({ e: o, way, turn, against, score: Math.cos(turn) - (against ? .6 : 0) + (this.n[o] >= 0 && this.n[o] === this.n[e] ? .35 : 0) - Math.max(0, this.c[o] - this.c[e]) * .13 + (P.get(e) === o ? .5 : 0) - (this.c[o] > 5 ? .5 : 0) - (this.f[o] & SHUT ? 2 : 0) - (this.f[o] & LINK && !(this.f[e] & LINK) ? .35 : 0) });
    } return out.sort((p, q) => q.score - p.score);
  }
  // ---- directions: the quickest legal way from one point on the road to another
  route(from, to) { // from {e, way, along}, to {e, along}
    const { nx, nz, len, c, f, a, b } = this, N = this.N, G = this.G ||= new Float64Array(N), S = this.S ||= new Uint32Array(N), D = this.D ||= new Uint8Array(N), by = this.by ||= new Int32Array(N); const mark = this.mark = (this.mark || 0) + 1, tx = to.x, tz = to.z, est = v => Math.hypot(nx[v] - tx, nz[v] - tz) / 20;
    const cost = e => len[e] / (SPEED[c[e]] * (this.top[e] ? .8 : 1)) * (f[e] & SHUT ? 4 : 1) + 1.2; const into = [[a[to.e], to.along], ...(f[to.e] & ONE ? [] : [[b[to.e], len[to.e] - to.along]])];
    if (from.e === to.e) { const d = (to.along - from.along) * from.way; if (d > -8) return { steps: [], length: Math.max(0, d) }; }
    const H = [], push = (k, v) => { let i = H.length; H.push([k, v]); while (i) { const p = i - 1 >> 1; if (H[p][0] <= H[i][0]) break;[H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let m = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < H.length && H[q][0] < H[m][0]) m = q; if (m === i) break;[H[m], H[i]] = [H[i], H[m]]; i = m; } } return t; };
    const s = from.way > 0 ? b[from.e] : a[from.e]; G[s] = 0; S[s] = mark; D[s] = 0; by[s] = -1; push(est(s), s); let best = Infinity, end = -1;
    while (H.length) { const [k, v] = pop(); if (k >= best) break; if (D[v]) continue; D[v] = 1; for (const [g, d] of into) if (g === v && G[v] + d / SPEED[c[to.e]] < best) { best = G[v] + d / SPEED[c[to.e]]; end = v; }
      for (const e of this.around(v)) { if (f[e] & ONE && a[e] !== v) continue; if (by[v] === e && this.deg[v] > 1) continue; if (v === s && e === from.e && this.deg[v] > 1) continue; const o = this.far(e, v), g = G[v] + cost(e); if (S[o] !== mark || g < G[o] && !D[o]) { S[o] = mark; D[o] = 0; G[o] = g; by[o] = e; push(g + est(o), o); } } }
    if (end < 0) return null; const steps = []; let L = 0; for (let v = end; by[v] >= 0;) { const e = by[v], o = this.far(e, v); steps.push({ e, way: a[e] === o ? 1 : -1 }); L += len[e]; v = o; } steps.reverse(); const way = a[to.e] === end ? 1 : -1; if (!(steps.length ? steps.at(-1).e === to.e : from.e === to.e)) steps.push({ e: to.e, way }); L += way > 0 ? to.along : len[to.e] - to.along;
    return { steps, length: L + (from.way > 0 ? len[from.e] - from.along : from.along), time: best };
  }
}
export const key = (a, b) => (Math.floor(a) + 32768) * 65536 + Math.floor(b) + 32768;

// The line one vehicle rides along: road after road, with smooth corners at junctions. s is metres along it, off is metres to the right.
const STEP = 4;
export class Path {
  constructor(city, e, way, along = 0) { this.city = city; this.raw = []; this.R = []; this.plan = []; this.L = 0; this.add(e, way); this.s0 = way > 0 ? along : city.len[e] - along; }
  half(s) { const i = clamp(s / STEP, 0, this.R.length - 1.001), j = i | 0; return mix(this.R[j][3], this.R[j + 1][3], i - j); }
  item(s) { const p = this.plan; let i = p.length - 1; while (i > 0 && p[i].s0 > s) i--; return p[i]; }
  edge(s) { return this.item(s).e; }
  laneOff(s, kind) { const e = this.edge(s), h = this.half(s), m = this.city.moto(e), one = this.city.f[e] & ONE; if (one) return m ? (kind === 'moto' ? -h + m / 2 : -h + m + (2 * h - m) * .3) : h > 2.4 ? -h * .4 : 0; if (h < 2.4) return -h * .42; return m ? (kind === 'moto' ? -h + m / 2 : -(h - m) / 2) : -h / 2; }
  add(e, way) {
    const c = this.city, L = c.line(e, 2.5); if (way < 0) L.reverse(); const h = c.half(e), P = L.map(p => [p[0], p[1], p[2], h]), it = { e, way, s0: 0, s1: 0, node: way > 0 ? c.b[e] : c.a[e] }; let from = 0;
    if (this.raw.length) {
      const prev = this.plan.at(-1), v = prev.node, R = this.raw, thru = c.pair(v).get(prev.e) === e; it.s0 = this.L;
      if (!thru || c.pair(v).size === 0) { // round the corner off
        const r = clamp(c.half(prev.e) + h + 2, 7, 15), ca = Math.min(r, (this.L - prev.s0) * .48, this.L - (this.keep || 0) - 1), cb = Math.min(r, c.len[e] * .48);
        if (ca > .5 && cb > .5) { const J = R.at(-1), A0 = this.L - ca; { let i = R.length - 1; while (i > 0 && R[i][4] > A0 - 1) i--; prev.tail = R.slice(i).map(p => p.slice()); } const A = this.cut(A0); let q = 0, k = 1; for (; k < P.length; k++) { const d = Math.hypot(P[k][0] - P[k - 1][0], P[k][2] - P[k - 1][2]); if (q + d >= cb) break; q += d; } const B = P[Math.min(k, P.length - 1)], n = Math.max(4, Math.ceil((ca + cb) / 2)); P.splice(0, Math.min(k, P.length - 1)); const O = []; for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; O.push([0, 1, 2, 3].map(d => u * u * A[d] + 2 * u * t * (d === 3 ? (A[3] + B[3]) / 2 : J[d]) + t * t * B[d])); } P.unshift(...O); it.s0 = this.L + (ca + cb) / 2; from = this.L - 6; } else P.shift();
      } else P.shift();
    }
    for (const p of P) { const q = this.raw.at(-1), d = q ? Math.hypot(p[0] - q[0], p[2] - q[2]) : 0; if (q && d < .05) continue; p[4] = (q ? q[4] : 0) + d; this.raw.push(p); }
    if (this.plan.length) this.plan.at(-1).s1 = it.s0; this.plan.push(it); this.fit(Math.max(0, Math.min(from, this.dirty ?? 1e9))); this.dirty = undefined; it.s1 = this.L; this.soft(it.s0);
  }
  cut(s) { const R = this.raw; while (R.length > 1 && R.at(-2)[4] >= s) R.pop(); const b = R.pop(), a = R.at(-1) || b, k = b[4] > a[4] ? (s - a[4]) / (b[4] - a[4]) : 0, p = [0, 1, 2, 3].map(i => mix(a[i], b[i], k)); p[4] = s; R.push(p); this.L = s; this.R.length = Math.min(this.R.length, Math.max(1, Math.floor(s / STEP) + 1)); return p; }
  fit(from) { const R = this.raw, Q = this.R; let i = Math.max(0, Math.min(Q.length, Math.floor(from / STEP))), k = 0; { let a = 0, b = R.length - 1; while (a < b) { const m = a + b >> 1; if (R[m][4] < i * STEP) a = m + 1; else b = m; } k = Math.max(1, a); } Q.length = i; this.L = R.at(-1)[4]; for (; i * STEP <= this.L + STEP; i++) { const s = i * STEP; while (k < R.length - 1 && R[k][4] < s) k++; const a = R[k - 1], b = R[k], t = (s - a[4]) / (b[4] - a[4]); Q.push([0, 1, 2, 3].map(d => a[d] + (b[d] - a[d]) * (d === 1 || d === 3 ? Math.min(1, t) : t))); } }
  soft(s) { // no corner tighter than a scooter can ride
    const Q = this.R, a = Math.max(2, Math.floor((s - 26) / STEP), Math.ceil((this.keep || 0) / STEP) + 2), b = Math.min(Q.length - 3, Math.ceil((s + 26) / STEP)); for (let n = 0; n < 24; n++) { let worst = 0; for (let i = a; i <= b; i++) worst = Math.max(worst, Math.abs(bendAt(Q, i))); if (worst < .5) return; for (let i = a; i <= b; i++) { const p = Q[i - 1], q = Q[i], r = Q[i + 1]; q[0] += ((p[0] + r[0]) / 2 - q[0]) * .5; q[2] += ((p[2] + r[2]) / 2 - q[2]) * .5; } }
  }
  extend(to, pick) { while (this.L < to && !this.done) { const p = this.plan.at(-1), X = this.city.exits(p.e, p.node, p.way < 0 && this.city.f[p.e] & ONE), o = pick(X, p); /* whoever rides against a one-way street can go on that way */ p.exits = X; if (!o) { this.done = true; break; } p.out = o.e; this.add(o.e, o.way); } }
  trim(i) { // forget everything after road i, and straighten its end again
    const p = this.plan[i]; if (i === this.plan.length - 1 && !p.tail) return; this.plan.length = i + 1; this.done = false; if (p.tail) { const t = p.tail, R = this.raw; while (R.length && R.at(-1)[4] >= t[0][4] - .001) R.pop(); R.push(...t); this.L = t.at(-1)[4]; this.R.length = Math.min(this.R.length, Math.floor(t[0][4] / STEP) + 1); this.dirty = Math.max((this.keep || 0) + 8, t[0][4] - 28); p.tail = null; } else { this.cut(Math.min(this.L, p.s1)); this.dirty = Math.max((this.keep || 0) + 8, this.L - 28); } p.s1 = this.L; p.exits = p.out = undefined; this.fit(this.dirty);
  }
  canTurn(i) { const p = this.plan[i]; return (this.keep || 0) < (p.tail ? p.tail[0][4] : p.s1 - 5); }
  turnTo(i, o) { const p = this.plan[i], X = p.exits; this.trim(i); p.exits = X; p.out = o.e; this.add(o.e, o.way); }
  pos(s, off = 0, out = {}) {
    const Q = this.R, n = Q.length; s = clamp(s, 0, Math.max(0, Math.min(this.L, (n - 1) * STEP) - .01)); const i = Math.min(s / STEP | 0, n - 2), k = s / STEP - i, a = Q[i], b = Q[i + 1], p = Q[i - 1] || [2 * a[0] - b[0], a[1], 2 * a[2] - b[2]], q = Q[i + 2] || [2 * b[0] - a[0], b[1], 2 * b[2] - a[2]];
    let dx = mix(b[0] - p[0], q[0] - a[0], k), dz = mix(b[2] - p[2], q[2] - a[2], k); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const t2 = k * k, t3 = t2 * k, cat = d => .5 * (2 * a[d] + (b[d] - p[d]) * k + (2 * p[d] - 5 * a[d] + 4 * b[d] - q[d]) * t2 + (3 * a[d] - p[d] - 3 * b[d] + q[d]) * t3);
    out.x = cat(0) - dz * off; out.z = cat(2) + dx * off; out.y = cat(1); out.dx = dx; out.dz = dz; out.head = Math.atan2(dx, dz); out.slope = mix(b[1] - p[1], q[1] - a[1], k) / 8; return out;
  }
  curve(s) { const a = this.pos(s - 4, 0, A), b = this.pos(s + 4, 0, B); return (a.dx * b.dz - a.dz * b.dx) / 8; }
  project(x, z, s, reach = 60) { const Q = this.R, a = Math.max(0, Math.floor((s - reach) / STEP)), b = Math.min(Q.length - 2, Math.ceil((s + reach) / STEP)); let best = 1e9, S = 0, O = 0; for (let i = a; i <= b; i++) { const p = Q[i], q = Q[i + 1], ux = q[0] - p[0], uz = q[2] - p[2], l = ux * ux + uz * uz || 1, t = clamp(((x - p[0]) * ux + (z - p[2]) * uz) / l, 0, 1), ex = x - p[0] - ux * t, ez = z - p[2] - uz * t, d = ex * ex + ez * ez; if (d < best) { best = d; S = (i + t) * STEP; O = Math.sqrt(d) * Math.sign(ux * ez - uz * ex); } } return { s: S, off: O, d: Math.sqrt(best) }; }
}
const A = {}, B = {}, bendAt = (Q, i) => { const p = Q[i - 1], q = Q[i], r = Q[i + 1], ax = q[0] - p[0], az = q[2] - p[2], bx = r[0] - q[0], bz = r[2] - q[2]; return Math.atan2(ax * bz - az * bx, ax * bx + az * bz); };
