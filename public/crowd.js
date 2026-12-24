// How the people and dogs in the streets are drawn. One shape with joints is drawn many times at once, so that a whole crowd takes a handful of draw calls:
// the graphics card bends the arms and legs, and picks the colours, hair, hats and bags of each one. Who walks where is decided in life.js.
import * as THREE from 'three';
import { skull } from './body.js';
import { shared } from './real.js';

const TURN = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const TALL = .9; // from the soles to the hips, where a person's shape has its origin
// What somebody can have, by bit. bare: legs, sleeves: long ones, sinh: the long northern skirt, shade: an umbrella
export const HAS = { long: 1, bun: 2, hair: 3, cap: 4, straw: 5, pack: 6, bag: 7, sinh: 8, skirt: 9, bare: 10, sleeves: 11, phone: 12, shade: 13, apron: 14, bowl: 15, glasses: 16, shopping: 17, white: 18, sandals: 19, tail: 20 };
export const has = (...names) => names.reduce((v, n) => v | 1 << HAS[n], 0);
// Colours of a shape's pieces: from the person, or always the same. shin and fore: skin or cloth, as the clothes say
const SKIN = 0, TOP = 1, BOTTOM = 2, HAIR = 3, SECOND = 4, HAT = 5, DARK = 6, PALE = 7, SHIN = 8, FORE = 9, STRAW = 10, SHOE = 11, LIP = 12, HAIR2 = 13;
// Which joints move a piece: the hips, the chest, the head, an upper arm, a forearm, a thigh, a shin, a skirt, a tail
const HIPS = 0, CHEST = 1, HEAD = 2, ARM = 3, HAND = 4, THIGH = 5, SHANK = 6, CLOTH = 7, TAIL = 8;

class Shape {
  constructor() { this.p = []; this.n = []; this.s = []; this.a = []; this.i = []; }
  put(g, slot, part, opt = 0, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) { // the joints of its part come from this.at
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), P = g.attributes.position, N = g.attributes.normal, k = this.p.length / 3, [px, y1, z1, y2, z2] = this.at || [0, 0, 0, 0, 0];
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.s.push(slot, opt, part, px); this.a.push(y1, z1, y2, z2); }
    const I = g.index ? g.index.array : [...Array(P.count).keys()], flip = sx * sy * sz < 0; for (let i = 0; i < I.length; i += 3) flip ? this.i.push(k + I[i], k + I[i + 2], k + I[i + 1]) : this.i.push(k + I[i], k + I[i + 1], k + I[i + 2]); return this;
  }
  get size() { return this.i.length / 3; }
}
function tube(rows, n, turn = 0) { // rings from the bottom up: [height, half the width, half the depth, how far forward, how far left], closed where the width is 0
  const P = [], I = [], at = []; for (const [y, w, d = w, z = 0, x = 0] of rows) { at.push(P.length / 3); if (!w) P.push(x, y, z); else for (let i = 0; i < n; i++) { const a = (i + turn) / n * TURN; P.push(x + w * Math.sin(a), y, z + d * Math.cos(a)); } }
  for (let j = 0; j + 1 < rows.length; j++) { const a = at[j], b = at[j + 1], A = rows[j][1], B = rows[j + 1][1]; for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (A) I.push(a + i, a + k, B ? b + i : b); if (B) I.push(A ? a + k : a, b + k, b + i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function sheet(rows, n, at, round = true) { // a skin from a grid of points: at(row, angle), closed all round
  const P = [], I = []; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) P.push(...at(j, i / n * TURN)); for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), bead = new THREE.OctahedronGeometry(1), flip = g => { const I = [...g.index.array]; for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; const o = g.clone(); o.setIndex(I); o.computeVertexNormals(); return o; };
const both = (S, joints, f) => { for (const s of [1, -1]) { S.at = joints(s); f(s); } S.at = null; }; // the left side, then the right one

function person(level) { // 0 near, 1 further off, 2 far away. The hips are at the origin, it looks along +z, its left is +x
  const S = new Shape(), n = [10, 6, 5][level], near = level === 0, far = level === 2, up = .52, on = .02;
  S.put(tube(near ? [[-.135, .19, .13], [-.03, .182, .123], [.13, .161, .112], [.3, .18, .122], [.4, .19, .116], [.455, .163, .096], [.5, .095, .07], [.535, .055, .055]] : far ? [[-.13, .19, .13], [.4, .192, .12], [.52, .05, .05]] : [[-.135, .196, .136], [.12, .166, .116], [.4, .196, .122], [.47, .13, .09], [.525, .055, .055]], n, far ? .5 : 0), TOP, CHEST);
  if (near) S.put(tube([[-.2, 0], [-.18, .1, .08], [-.1, .16, .106], [-.02, .15, .1]], 8), BOTTOM, HIPS).put(tube([[.46, .05], [.6, .047, .047, .014]], 7), SKIN, CHEST);
  if (far) { S.put(tube([[.01, .05, .07, .02], [.2, .1, .11], [.32, 0]], 4, .5), SKIN, HEAD, 0, 0, up, on).put(tube([[.15, .108, .12, -.024], [.28, .1, .115, -.02], [.345, 0, 0, -.02]], 4, .5), HAIR, HEAD, HAS.hair, 0, up, on).put(bead, HAIR, HEAD, HAS.long, 0, up + .06, on - .08, .11, .24, .07); }
  else {
    const R = near ? [.022, .05, .09, .14, .19, .24, .29, .323] : [.022, .07, .16, .26, .323], N = near ? 12 : 7; S.put(sheet(R.length, N, (j, a) => skull(R[j], a)), SKIN, HEAD, 0, 0, up, on);
    const line = a => { const c = Math.cos(a), k = c > .5 ? 1 : c > 0 ? Math.max(0, (c - .16) / .34) ** .7 : 0; return c > 0 ? .176 + .088 * k : .176 - .066 * Math.min(1, -c * 1.5); }, rows = near ? 5 : 3; S.put(sheet(rows, N, (j, a) => { const lo = line(a), k = j / (rows - 1), y = lo + (.3235 - lo) * (1 - (1 - k) ** 1.5); return skull(y, a, .013); }), HAIR, HEAD, HAS.hair, 0, up, on);
    S.put(tube(near ? [[-.13, 0, 0, -.085], [-.11, .075, .028, -.088], [.02, .1, .05, -.08], [.16, .114, .08, -.05], [.22, .1, .06, -.06]] : [[-.12, .075, .03, -.085], [.18, .112, .075, -.055]], near ? 9 : 5), HAIR, HEAD, HAS.long, 0, up, on).put(near ? tube([[-.05, 0], [-.028, .046], [.02, .048], [.05, 0]], 7) : bead, HAIR, HEAD, HAS.bun, 0, up + .316, on - .085, near ? 1 : .062);
    if (near) { for (const s of [1, -1]) S.put(bead, DARK, HEAD, 0, s * .041, up + .185, on + .0955, .017, .0105, .008, 0, s * .3).put(bead, HAIR2, HEAD, 0, s * .044, up + .216, on + .101, .025, .0045, .006, 0, s * .32, s * -.06).put(bead, SKIN, HEAD, 0, s * .107, up + .172, on - .012, .013, .03, .019, 0, s * .2); S.put(bead, SKIN, HEAD, 0, 0, up + .152, on + .114, .014, .032, .016, -.12).put(bead, LIP, HEAD, 0, 0, up + .102, on + .107, .026, .0075, .008); S.put(box(.118, .03, .02), DARK, HEAD, HAS.glasses, 0, up + .187, on + .1); }
  }
  S.put(far ? tube([[.2, .115, .13], [.35, 0]], 4) : tube(near ? [[.196, .127, .146, -.011], [.27, .12, .137, -.012], [.328, .075, .086, -.014], [.352, 0, 0, -.014]] : [[.2, .136, .156, -.011], [.29, .118, .134, -.012], [.36, 0, 0, -.014]], near ? 12 : 7), HAT, HEAD, HAS.cap, 0, up, on); if (!far) S.put(near ? tube([[-.007, .06, .06], [.006, .088, .085], [.009, 0]], 8) : box(.15, .012, .11), HAT, HEAD, HAS.cap, 0, up + .224, on + .147, 1, 1, 1, .14);
  S.put(tube([[.248, .25], [.405, 0]], [12, 7, 4][level]), STRAW, HEAD, HAS.straw, 0, up, on); if (near) S.put(flip(tube([[.249, .25], [.3, 0]], 12)), STRAW, HEAD, HAS.straw, 0, up, on);
  // ---- arms
  both(S, s => [s * .19, .418, 0, .152, 0], s => {
    if (far) { S.put(tube([[-.17, .03, .03, .02, s * .05], [.25, .044, .044, 0, s * .022]], 3), FORE, ARM, 0, s * .19).put(tube([[.22, .056, .056, 0, s * .022], [.45, .058, .058]], 3), TOP, ARM, 0, s * .19); return; } const m = near ? 7 : 4;
    S.put(tube(near ? [[.23, .053, .053, 0, s * .022], [.34, .056, .057, 0, s * .012], [.415, .053, .057, 0, s * .002], [.457, .03, .036, 0, s * -.012], [.468, 0, 0, 0, s * -.03]] : [[.23, .053, .053, 0, s * .022], [.41, .056, .058, 0, s * .002], [.466, 0, 0, 0, s * -.02]], m), TOP, ARM, 0, s * .19).put(tube([[.112, 0, 0, 0, s * .036], [.14, .036, .036, 0, s * .035], [.25, .046, .046, 0, s * .02]].slice(near ? 0 : 1), m), FORE, ARM, 0, s * .19);
    S.put(tube(near ? [[-.11, .025, .025, .012, s * .042], [.04, .039, .039, 0, s * .038], [.15, .039, .039, 0, s * .035], [.182, 0, 0, 0, s * .033]] : [[-.11, .026, .026, .012, s * .042], [.16, .04, .04, 0, s * .035]], m), FORE, HAND, 0, s * .19).put(near ? tube([[-.215, 0, 0, .02, s * .034], [-.185, .013, .03, .02, s * .036], [-.135, .019, .035, .018, s * .04], [-.095, .018, .022, .012, s * .042]], 6) : bead, SKIN, HAND, 0, s * .19 + (near ? 0 : s * .04), near ? 0 : -.15, near ? 0 : .015, ...(near ? [1] : [.026, .07, .036]));
    if (s < 0) S.put(box(.012, .15, .076), DARK, HAND, HAS.phone, -.232, -.185, .046, 1, 1, 1, .2); else if (!far) S.put(box(.1, .25, .2), PALE, HAND, HAS.shopping, .235, -.35, .02).put(box(.012, .13, .1), PALE, HAND, HAS.shopping, .235, -.17, .02);
  });
  // ---- legs and shoes
  both(S, s => [s * .1, -.02, 0, -.44, 0], s => {
    if (far) { S.put(tube([[-.46, .058], [0, .088]], 3, .5), BOTTOM, THIGH, 0, s * .1).put(tube([[-.88, .05, .07, .02], [-.44, .06]], 3, .5), SHIN, SHANK, 0, s * .1); return; } const m = near ? 8 : 5;
    S.put(tube(near ? [[-.5, 0], [-.468, .054], [-.3, .068], [-.1, .078, .085], [0, .066, .08], [.04, .03]] : [[-.47, .057], [-.12, .084], [.03, .05]], m), BOTTOM, THIGH, 0, s * .1).put(tube(near ? [[-.84, .038, .043], [-.6, .051, .056, -.01], [-.45, .054], [-.405, .05], [-.378, 0]] : [[-.86, .042], [-.58, .054, .057, -.008], [-.41, .054], [-.38, 0]], m), SHIN, SHANK, 0, s * .1);
    S.put(near ? tube([[-.901, .04, .118, .042], [-.872, .049, .132, .04], [-.835, .042, .088, .014], [-.8, .036, .046, -.004]], 9) : box(.088, .06, .25), SHOE, SHANK, 0, s * .1, near ? 0 : -.87, near ? 0 : .035);
  });
  // ---- skirts, bags and what they carry
  S.put(tube(near ? [[-.7, .152, .132], [-.42, .156, .135], [-.15, .178, .124], [.01, .17, .114]] : [[-.7, .152, .132], [-.12, .18, .125], [.01, .17, .114]], n), BOTTOM, CLOTH, HAS.sinh); if (!far) S.put(tube([[-.765, .153, .133], [-.69, .1535, .1335]], n), SECOND, CLOTH, HAS.sinh); S.put(tube([[-.43, .205, .18], [-.12, .18, .125], [.01, .17, .114]], n), BOTTOM, CLOTH, HAS.skirt);
  S.put(box(.29, .4, .15), SECOND, CHEST, HAS.pack, 0, .22, -.19); if (near) { S.put(box(.22, .19, .06), SECOND, CHEST, HAS.pack, 0, .13, -.29); for (const s of [1, -1]) S.put(box(.034, .33, .02), SECOND, CHEST, HAS.pack, s * .1, .29, .09, 1, 1, 1, -.2); }
  if (!far) S.put(box(.09, .19, .25), SECOND, CHEST, HAS.bag, -.215, -.09, -.01, 1, 1, 1, 0, 0, .06).put(box(.026, .62, .012), SECOND, CHEST, HAS.bag, -.035, .2, .128, 1, 1, 1, -.03, 0, -.52);
  if (!far) S.put(near ? tube([[-.36, .15, .05, .115], [-.05, .15, .035, .105], [.28, .09, .03, .105]], 6) : box(.27, .6, .03), PALE, CHEST, HAS.apron, 0, near ? 0 : -.04, near ? 0 : .125);
  S.put(tube(near ? [[-.09, 0, 0, .25], [-.07, .07, .07, .25], [.02, .115, .115, .25], [.09, .085, .085, .25], [.1, .06, .06, .25]] : [[-.09, 0, 0, .25], [.02, .115, .115, .25], [.1, 0, 0, .25]], near ? 9 : 5), DARK, CHEST, HAS.bowl);
  { const D = tube(near ? [[1.02, .5], [1.13, .36], [1.21, .16], [1.23, 0]] : [[1.02, .5], [1.22, 0]], [9, 7, 5][level]); S.put(D, HAT, CHEST, HAS.shade, -.13, 0, .19); if (!far) S.put(flip(tube([[1.022, .49], [1.16, 0]], 9)), HAT, CHEST, HAS.shade, -.13, 0, .19).put(box(.014, 1.02, .014), DARK, CHEST, HAS.shade, -.13, .7, .19); }
  return S;
}
function dog(near) { // a village dog of the north: short hair, a deep chest, ears up, the tail in a curl. Its origin is the middle of its back legs' joints, .42 above the ground
  const S = new Shape(), k = near ? 9 : 5, along = (g, z = 0) => g.rotateX(Math.PI / 2).translate(0, 0, z); // rings from the tail to the front
  S.put(along(tube(near ? [[-.115, 0, 0], [-.1, .058, .062], [-.03, .088, .1], [.11, .084, .094, .004], [.27, .1, .13, .022], [.4, .096, .132, .024], [.49, .07, .1, .004], [.54, 0, 0, -.02]] : [[-.115, 0], [-.04, .086, .096], [.33, .1, .132, .022], [.53, 0, 0, -.01]], k)), TOP, CHEST);
  S.put(tube(near ? [[-.03, .072, .085, -.02], [.08, .07, .08, .04], [.17, .056, .064, .09]] : [[-.03, .072, .085, -.02], [.17, .056, .064, .09]], near ? 8 : 5), TOP, CHEST, 0, 0, .03, .42); S.at = [0, .15, .5, 0, 0]; const y = .215, z = .535;
  S.put(along(tube(near ? [[-.085, 0], [-.066, .052, .052], [-.005, .072, .068], [.045, .06, .056, .004], [.085, .038, .037, .016], [.15, .029, .028, .02], [.166, 0, 0, .018]] : [[-.08, 0], [-.005, .072, .068], [.165, .02, .022, .018]], near ? 9 : 5)), TOP, HEAD, 0, 0, y, z).put(bead, DARK, HEAD, 0, 0, y - .008, z + .165, .015, .012, .012); if (near) for (const s of [1, -1]) S.put(bead, DARK, HEAD, 0, s * .041, y + .02, z + .055, .01, .01, .008); for (const s of [1, -1]) S.put(tube([[0, .03, .015], [.08, 0]], near ? 5 : 3), SECOND, HEAD, 0, s * .046, y + .043, z - .022, 1, 1, 1, -.1, 0, s * -.28);
  S.at = [0, .06, -.1, 0, 0]; S.put(tube([[-.01, .028], [.1, .028, .028, -.055], [.17, .025, .025, -.03], [.185, 0, 0, .03]], near ? 6 : 3), SECOND, TAIL, 0, 0, .05, -.1);
  for (const [z0, front, a, b] of [[0, 0, THIGH, SHANK], [.4, 1, ARM, HAND]]) both(S, s => [s * .066, 0, z0, -.21, z0 - (front ? 0 : .04)], s => {
    S.put(tube(front ? [[-.23, .031], [-.06, .043, .052], [.03, .036, .062]] : [[-.23, .031, .036, -.04], [-.1, .05, .076, .01], [.04, .042, .086]], near ? 6 : 3), TOP, a, 0, s * .066, 0, z0).put(tube([[-.42, .029, .044, .018], [-.385, .022, .026], [-.19, .029, .032]], near ? 6 : 3), SECOND, b, 0, s * .066, 0, z0 - (front ? 0 : .04));
  }); return S;
}

const FLOATS = 28, JOINTS = `attribute vec4 aS, aP, iPos, iLeg, iArm, iTor, iHead, iCol, iMore; uniform vec2 uHip; uniform float uDark; varying vec3 vCol; varying float vLit;
  vec3 paintOf(float c){ int k=int(c+.5); vec3 v=vec3(float(k>>16),float((k>>8)&255),float(k&255))/255.; return v*v; }
  void bend(inout vec3 p, inout vec3 n, float a, vec2 o){ float c=cos(a), s=sin(a); vec2 q=p.yz-o; p.yz=vec2(q.x*c-q.y*s,q.x*s+q.y*c)+o; n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); }
  void posed(inout vec3 p, inout vec3 n){
    int part=int(aS.z+.5), opt=int(iHead.w+.5), bit=int(aS.y+.5); if(bit>0&&((opt>>bit)&1)==0){ p=vec3(0.); return; } bool left=aS.w>0.; p.x*=iMore.w;
    if(part==4) bend(p,n,left?-iArm.y:-iArm.w,aP.zw);
    if(part==3||part==4){ float s=left?1.:-1., t=-s*(left?iTor.z:iTor.w), c=cos(t), d=sin(t), px=aS.w*iMore.w; vec3 q=p-vec3(px,aP.xy); q.xz=vec2(q.x*c+q.z*d,-q.x*d+q.z*c); n.xz=vec2(n.x*c+n.z*d,-n.x*d+n.z*c); t=s*iTor.y; c=cos(t); d=sin(t); q.xy=vec2(q.x*c-q.y*d,q.x*d+q.y*c); n.xy=vec2(n.x*c-n.y*d,n.x*d+n.y*c); p=q+vec3(px,aP.xy); bend(p,n,left?iArm.x:iArm.z,aP.xy); }
    else if(part==2){ bend(p,n,iHead.y,aP.xy+vec2(.52,.02)*step(aP.x,0.)); float c=cos(iHead.x), s=sin(iHead.x), z=aP.y+.02*step(aP.x,0.); p.xz=vec2(p.x*c+(p.z-z)*s,-p.x*s+(p.z-z)*c+z); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); }
    else if(part==8){ float c=cos(iTor.z), s=sin(iTor.z), z=aP.y; p.xz=vec2(p.x*c+(p.z-z)*s,-p.x*s+(p.z-z)*c+z); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); }
    if(part>0&&part<5||part==8) bend(p,n,iTor.x,uHip);
    if(part==6) bend(p,n,left?iLeg.y:iLeg.w,aP.zw); if(part==5||part==6) bend(p,n,left?iLeg.x:iLeg.z,aP.xy);
    if(part==7){ float f=smoothstep(-.02,.1,p.z), b=smoothstep(-.02,.1,-p.z); bend(p,n,(min(iLeg.x,iLeg.z)*f+max(iLeg.x,iLeg.z)*b)*.8,vec2(-.02,0.)); }
    p*=iHead.z; float c=cos(iPos.w), s=sin(iPos.w); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); p+=iPos.xyz;
  }`, COLOURS = `int k=int(aS.x+.5), o=int(iHead.w+.5); vec3 skin=paintOf(iCol.x), c=k==0?skin:k==1?paintOf(iCol.y):k==2?paintOf(iCol.z):k==3||k==13?paintOf(iCol.w):k==4?paintOf(iMore.x):k==5?paintOf(iMore.y):k==7?vec3(.82,.8,.75):k==8?(((o>>10)&1)==1?skin:paintOf(iCol.z)):k==9?(((o>>11)&1)==1?paintOf(iCol.y):skin):k==10?vec3(.65,.48,.2):k==11?(((o>>19)&1)==1?skin*.8:((o>>18)&1)==1?vec3(.78,.77,.74):vec3(.022,.018,.017)):k==12?skin*vec3(.55,.33,.3):vec3(.018,.015,.015);
  vCol=c*(.76+.24*smoothstep(-.9,.15,position.y)); vLit=iMore.z;`;
function jointed(m, key, hip, shade) { // teaches a material to bend this shape
  m.customProgramCacheKey = () => 'crowd' + key; m.onBeforeCompile = s => { s.uniforms.uHip = { value: hip }; s.uniforms.uDark = m.userData.dark ||= { value: 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + JOINTS);
    if (shade) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position, unused=vec3(0.,1.,0.); posed(transformed,unused);'); return; }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal, posedAt=position; posed(posedAt,objectNormal); ' + COLOURS).replace('#include <begin_vertex>', 'vec3 transformed=posedAt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying float vLit; uniform float uDark;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vCol;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vCol*vec3(1.,.74,.45)*vLit*uDark;'); }; return m;
}
const C = new THREE.Color(); export const tint = h => { C.set(h); const q = v => Math.round(Math.sqrt(clamp(v, 0, 1)) * 255); return q(C.r) << 16 | q(C.g) << 8 | q(C.b); }; // a colour as one number, finer in the dark tones

const sphere = new THREE.Sphere(), frustum = new THREE.Frustum(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AT = new THREE.Vector3(), BIG = new THREE.Vector3();
export class Crowd {
  constructor({ scene, low, shade }) { // shade: the soft dark patch material that vehicles stand on, too
    this.root = new THREE.Group(); scene.add(this.root); this.low = low; this.near = low ? 9 : 13; this.mid = low ? 30 : 42; this.dark = { value: 0 }; const mat = (hip, key) => { const m = new THREE.MeshLambertMaterial(); m.userData.dark = this.dark; return jointed(m, key, hip); }, two = new THREE.Vector2(0, 0), four = new THREE.Vector2(0, 0);
    this.levels = [[person(0), 24], [person(1), 60], [person(2), 200], [dog(true), 14], [dog(false), 14]].map(([S, most], i) => {
      const g = new THREE.InstancedBufferGeometry(), hip = i < 3 ? two : four; g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S.s, 4)); g.setAttribute('aP', new THREE.Float32BufferAttribute(S.a, 4)); g.setIndex(S.i);
      const data = new THREE.InstancedInterleavedBuffer(new Float32Array(most * FLOATS), FLOATS); data.setUsage(THREE.DynamicDrawUsage); ['iPos', 'iLeg', 'iArm', 'iTor', 'iHead', 'iCol', 'iMore'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(data, 4, k * 4)));
      const m = new THREE.Mesh(g, mat(hip, '')); m.frustumCulled = false; m.visible = false; m.userData.life = true; if (i < 2 || i === 3) { m.castShadow = true; m.customDepthMaterial = jointed(new THREE.MeshDepthMaterial(), 'shade', hip, true); } this.root.add(m); return { m, g, data, most, n: 0, size: S.size };
    });
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.spots = new THREE.InstancedMesh(flat, shade, 320); this.spots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.spots.frustumCulled = false; this.spots.count = 0; this.spots.userData.life = true; this.root.add(this.spots);
  }
  begin(cam, dark) { this.cam = cam.position; frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.dark.value = dark; this.root.position.set(Math.round(this.cam.x / 50) * 50, 0, Math.round(this.cam.z / 50) * 50); /* small numbers near the player, so nothing trembles far from the middle of the city */ for (const l of this.levels) l.n = 0; this.patches = 0; }
  spot(x, y, z, h, w, l) { // a soft dark patch on the ground
    if (this.patches < 320) this.spots.setMatrixAt(this.patches++, M.compose(AT.set(x - this.root.position.x, y + .025, z - this.root.position.z), Q.setFromAxisAngle(UP, h), BIG.set(w, 1, l)));
  }
  // One more in the picture. y: the ground. q: the pose (see POSE), L: the look (see life.js), lit: how much light falls on it at night
  add(x, y, z, h, q, L, lit = 0, kind = 0) {
    const s = L.size, d = Math.hypot(x - this.cam.x, z - this.cam.z, y + 1 - this.cam.y); sphere.center.set(x, y + .9 * s, z); sphere.radius = 1.3; if (d > 170 || !frustum.intersectsSphere(sphere)) return false; let i = kind ? d < 22 ? 3 : 4 : d < this.near ? 0 : d < this.mid ? 1 : 2; if (!kind) while (i < 2 && this.levels[i].n >= this.levels[i].most) i++; const V = this.levels[i]; if (V.n >= V.most) return false;
    const a = V.data.array; let o = V.n++ * FLOATS; a[o] = x - this.root.position.x; a[o + 1] = y + (kind ? .42 : TALL) * s + q[14] * s; a[o + 2] = z - this.root.position.z; a[o + 3] = h; for (let k = 0; k < 14; k++) a[o + 4 + k] = q[k]; // legs, arms, lean, out, twists, look round, nod
    a[o + 18] = s; a[o + 19] = L.has; a[o + 20] = L.skin; a[o + 21] = L.top; a[o + 22] = L.bottom; a[o + 23] = L.hair; a[o + 24] = L.second; a[o + 25] = L.hat; a[o + 26] = lit; a[o + 27] = L.wide; if (d < 70) this.spot(x, y, z, h, (kind ? .5 : .62) * s, (kind ? 1 : .58) * s); return true;
  }
  end() { for (const l of this.levels) { l.m.visible = l.n > 0; l.g.instanceCount = l.n; if (l.n) { l.data.clearUpdateRanges(); l.data.addUpdateRange(0, l.n * FLOATS); l.data.needsUpdate = true; } } this.spots.count = this.patches; this.spots.visible = this.patches > 0; if (this.patches) { this.spots.instanceMatrix.clearUpdateRanges(); this.spots.instanceMatrix.addUpdateRange(0, this.patches * 16); this.spots.instanceMatrix.needsUpdate = true; } }
  hide() { for (const l of this.levels) l.m.visible = false; this.spots.visible = false; }
}

// ---- Poses. The numbers of one: 0 left hip, 1 left knee, 2 right hip, 3 right knee, 4 left shoulder, 5 left elbow, 6 right shoulder, 7 right elbow, 8 lean forward, 9 arms out, 10 left arm turned in, 11 right arm turned in, 12 look to the left, 13 nod, 14 how far the hips are lifted
export const POSE = {
  stand: [0, .03, 0, .03, .03, .14, .03, .14, 0, .07, 0, 0, 0, 0, -.01], phone: [0, .03, .05, .1, .03, .14, -.05, 1.86, .02, .08, 0, .55, 0, .38, -.01], hips: [.04, .04, -.04, .1, .75, 1.42, .03, .14, 0, .34, .52, 0, 0, 0, -.01], fold: [0, .03, .04, .08, -.52, 1.65, -.54, 1.54, .02, .14, 1.5, 1.5, 0, .05, -.01],
  sit: [-1.45, 1.4, -1.42, 1.36, -.32, .76, -.3, .8, .05, .08, .55, .6, 0, .06, -.41], eat: [-1.45, 1.4, -1.42, 1.36, -.1, 1.47, -.42, 1.75, .16, .1, .5, .76, 0, .28, -.41], wai: [0, .03, 0, .03, -.07, 1.85, -.07, 1.85, .08, .2, .87, .87, 0, .34, -.01], wave: [0, .03, .03, .06, .03, .14, -2.45, .55, 0, .14, 0, 0, 0, -.06, -.01],
  cook: [0, .04, .04, .08, -.25, .94, -.34, .96, .1, .1, .54, .66, 0, .34, -.02], hand: [0, .04, .03, .06, -.1, .6, -.58, .98, .08, .08, .3, .5, 0, .12, -.01], bowl: [0, .03, 0, .03, .1, 1.2, .1, 1.2, .02, .1, .49, .49, 0, .14, -.01], umbrella: [0, .03, 0, .03, .03, .14, .2, 2.05, 0, .08, 0, .35, 0, 0, -.01], leap: [-.5, .9, .25, .5, -1.9, .5, -2.1, .4, -.1, .5, 0, 0, 0, -.1, .12],
  point: [0, .03, .03, .06, .03, .14, -1.35, .12, .03, .12, 0, -.1, 0, .02, -.01], crouch: [-1.9, 2.25, -1.9, 2.25, -.95, .6, -.95, .6, .38, .1, .3, .3, 0, .1, -.56],
}; for (const k in POSE) POSE[k] = Float32Array.from(POSE[k]);
const UPPER = .42, LOWER = .46, JOINT = -.02;
export function stride(q, p, v, big, size = 1) { // the legs of a walk (or run) at v metres a second, p: where in the step it is (0 to 1). The feet stay where they touch the ground
  const a = Math.abs(v) / size, run = clamp((a - 2.2) / 1.6, 0, 1), S = (Math.min(.86, .3 + a * .33) * (1 - run) + 1.02 * run), duty = .62 - .3 * run, bob = big * (-.022 + (.02 + .03 * run) * Math.cos(TURN * 2 * (p - .31))); q[14] = bob;
  for (let i = 0; i < 2; i++) { const u = (p + i * .5) % 1; let z, y = 0; if (u < duty) z = S * (.5 - u / duty); else { const w = (u - duty) / (1 - duty); z = S * (w * w * (3 - 2 * w) - .5); y = (.05 + a * .035 + run * .16) * Math.sin(Math.PI * w ** .82); }
    const c = (z - run * .12) * big, b = -TALL - bob + y * big - JOINT, far = Math.hypot(b, c), d = clamp(far, .3, UPPER + LOWER - .004); q[i * 2] = Math.atan2(-c, -b) - Math.acos(clamp((UPPER * UPPER + d * d - LOWER * LOWER) / (2 * UPPER * d), -1, 1)); q[i * 2 + 1] = Math.PI - Math.acos(clamp((UPPER * UPPER + LOWER * LOWER - d * d) / (2 * UPPER * LOWER), -1, 1)); }
  return duty / S / size; // how much of a step one metre is
}
export function swing(q, p, v, big, size = 1) { // the arms that go with it
  const a = Math.abs(v) / size, run = clamp((a - 2.2) / 1.6, 0, 1), c = Math.cos(TURN * (p - .03)) * Math.min(1, a / 1.3) * big; q[4] = c * (.45 + .3 * run) + .02; q[6] = -c * (.45 + .3 * run) + .02; q[5] = .14 + big * (.1 + 1.1 * run + .2 * Math.max(0, -c)); q[7] = .14 + big * (.1 + 1.1 * run + .2 * Math.max(0, c)); q[8] = .03 * big + .12 * run * big; q[9] = .07; q[10] = q[11] = run * .4 * big;
}
