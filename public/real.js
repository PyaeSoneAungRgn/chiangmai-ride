// The realistic look: surfaces, leaves, clouds and the final picture. Everything here is drawn by code; no image files.
import * as THREE from 'three';
const rnd = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const T = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler();
export const shared = { t: { value: 0 }, day: { value: 1 }, noise: { value: null }, wet: { value: 0 }, sky: { value: new THREE.Color() } };

// One repeating picture holds four kinds of noise: r broad patches, g fine grain, b medium grain, a cracks.
function noiseTexture() {
  const S = 512, d = new Uint8Array(S * S * 4), R = rnd(21), grid = n => { const g = new Float32Array(n * n).map(() => R()); return (u, v) => { u *= n; v *= n; let i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); i = (i % n + n) % n; j = (j % n + n) % n; const k = (i + 1) % n, l = (j + 1) % n; return (g[j * n + i] * (1 - a) + g[j * n + k] * a) * (1 - b) + (g[l * n + i] * (1 - a) + g[l * n + k] * a) * b; }; };
  const [a8, a16, a32, a64, a128, a256, c6, w12] = [8, 16, 32, 64, 128, 256, 6, 12].map(grid);
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o += 4) {
    const u = x / S, v = y / S, f = a8(u, v) * .5 + a16(u, v) * .25 + a32(u, v) * .125 + a64(u, v) * .075 + a128(u, v) * .05, w = w12(u, v) * .16 + a32(u, v) * .035, c = Math.abs(c6(u + w, v + w * .8) - .5);
    d[o] = f * 255; d[o + 1] = (a128(u + .3, v) * .45 + a256(u, v) * .55) * 255; d[o + 2] = (a32(u, v + .4) * .5 + a64(u + .2, v) * .5) * 255; d[o + 3] = (1 - sm(.002, .012, c)) * sm(.52, .66, a8(v, u)) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

const COLOUR = {
  ground: `float n1=(texture2D(tN,tq*.028).r+texture2D(tN,tq.yx*.011+.3).r)*.5,n2=texture2D(tN,tq*.12).b,n3=texture2D(tN,tq*.31).g;
    float away=smoothstep(260.,620.,-vViewPosition.z),leafy=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r);
    vec3 base=mix(diffuseColor.rgb,vec3(.115,.125,.050),leafy*.62);float grey=1.-smoothstep(.05,.13,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));base=mix(mix(base*vec3(.80,.86,.62),base*vec3(1.12,.92,.62),smoothstep(.44,.60,n1)),base*mix(vec3(.62,.60,.56),vec3(.92,.88,.80),smoothstep(.40,.62,n1)),grey);base=mix(base,vec3(.20,.145,.085),smoothstep(.52,.72,n2*.35+n1*.7)*mix(.55,.22,grey));base*=.55+.85*n3;
    vec3 wood=vec3(.055,.088,.036)*(.45+1.1*texture2D(tN,tq*.021).b)*(.75+.5*n1);
    diffuseColor.rgb=mix(base,wood,leafy*away);hgt=n3*.05+n2*.05;`,
  land: `float n1=texture2D(tN,tq*.028).r,n2=texture2D(tN,tq*.021).b;
    float away=smoothstep(260.,620.,-vViewPosition.z),leafy=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r);
    vec3 base=mix(diffuseColor.rgb,vec3(.115,.125,.050),leafy*.62);float grey=1.-smoothstep(.05,.13,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));base=mix(mix(base*vec3(.80,.86,.62),base*vec3(1.12,.92,.62),smoothstep(.44,.60,n1)),base*mix(vec3(.62,.60,.56),vec3(.92,.88,.80),smoothstep(.40,.62,n1)),grey);base=mix(base,vec3(.20,.145,.085),smoothstep(.52,.72,n1*.7+.175)*mix(.55,.22,grey))*.975;
    diffuseColor.rgb=mix(base,vec3(.055,.088,.036)*(.45+1.1*n2)*(.75+.5*n1),leafy*away);`, // the same land seen from far away, without the fine grain
  road: `float n1=texture2D(tN,tq*.055).r,n2=texture2D(tN,tq*.33).b,n3=texture2D(tN,tq*.47).g,ck=texture2D(tN,tq*.031).a;
    float L=dot(diffuseColor.rgb,vec3(.333)),paint=smoothstep(.24,.42,max(diffuseColor.r,L));float wx=vMapUv.x,wear=0.;for(int i=0;i<4;i++){float c=i==0?.2:i==1?.37:i==2?.63:.8;wear+=exp(-pow((wx-c)*20.,2.));}
    vec3 as=vec3(.150,.147,.142)*(.50+.62*n3+.32*n2);as*=.70+.55*n1;as*=1.-.18*wear*(.5+n1);as*=1.-.22*smoothstep(.56,.60,texture2D(tN,tq*.013+.4).r);as*=1.-.55*ck;
    diffuseColor.rgb=mix(as,diffuseColor.rgb*(.62+.28*n1+.32*n3)*(1.-.3*ck),paint*(.86+.14*n2));hgt=n3*.012-ck*.012;`,
  wall: `float n1=texture2D(tN,tq*.085).r,n3=texture2D(tN,tq*.5).g,st=texture2D(tN,vec2(tq.x*.11,tq.y*.008)).b*texture2D(tN,vec2(tq.x*.31,tq.y*.017)).b;
    vec3 dirt=vec3(1.)-vec3(.42,.44,.48)*smoothstep(.27,.50,st)*.8;vec2 cu=vMapUv*4.;float fl=floor(cu.y),shop=0.;vec2 fr=fract(cu);
    if(fl>-.5&&fl<.5&&vW.y<352.){float id=fract(sin(floor(cu.x)*12.9+dot(vColor.rgb,vec3(91.7,37.3,53.1)))*437.5);float inx=step(.07,fr.x)*step(fr.x,.93)*step(fr.y,.80);float edge=smoothstep(.0,.03,min(fr.x-.07,.93-fr.x))*smoothstep(.0,.03,.80-fr.y);
      vec3 wallc=vColor.rgb*vec3(.93);vec3 sh=id<.25?vec3(.50,.52,.52):id<.45?vec3(.20,.29,.36):id<.6?vec3(.42,.40,.34):vec3(0.);float rib=.74+.26*smoothstep(-.4,.5,sin(fr.y*150.));
      if(id<.6)sh*=mix(rib,.87,smoothstep(.004,.02,fwidth(fr.y)));else{float in1=texture2D(tN,vec2(fr.x*.09+id,fr.y*.06)).b;sh=vec3(.045,.05,.052)+vec3(.20,.13,.07)*smoothstep(.42,.75,in1)*(1.-fr.y);sh+=step(abs(fr.x-.5),.012)*.25;shop=inx;}
      diffuseColor.rgb=mix(wallc,sh*(.35+.65*edge),inx);dirt=mix(dirt,vec3(1.),shop);}
    diffuseColor.rgb*=dirt*(.78+.34*n1);diffuseColor.rgb*=.93+.14*n3;diffuseColor.rgb*=.72+.28*smoothstep(-.02,.09,cu.y*.25+.0);hgt=n3*.004;`,
  plain: `float n1=texture2D(tN,tq*.12).r,n3=texture2D(tN,tq*.55).g;diffuseColor.rgb*=(.72+.38*n1)*(.86+.28*n3);hgt=n3*.006;`,
};
const uses = s => { s.uniforms.tN = shared.noise; s.uniforms.uT = shared.t; s.uniforms.uDay = shared.day; };
// A matt surface with its own grain. `bump` lets the light catch the grain on faster devices.
export function surface(kind, opts, bump) {
  const m = new THREE.MeshLambertMaterial(opts); m.customProgramCacheKey = () => kind + (bump ? 1 : 0);
  m.onBeforeCompile = s => {
    uses(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNn;uniform sampler2D tN;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 aw=abs(vNn);vec2 tq=aw.y>.6?vW.xz:(aw.x>aw.z?vW.zy:vW.xy);float hgt=0.;${COLOUR[kind]}`);
    if (kind === 'wall') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(fl>-.5&&fl<.5&&vW.y<352.)totalEmissiveRadiance=emissive*shop*.55*(1.-fr.y*.6);');
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X);float dt=dot(X,r1);vec3 gr=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2);normal=normalize(abs(dt)*normal-gr*smoothstep(60.,15.,-vViewPosition.z));}`);
  }; return m;
}
// Leaves and grass: thin cards lit as one soft crown, with light shining through and a little wind.
export function foliage(map, wind) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .4, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'leaf' + wind;
  m.onBeforeCompile = s => {
    uses(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.xz+=vec2(sin(uT*1.3+ph),cos(uT*1.1+ph*1.3))*${wind.toFixed(3)}*max(position.y,0.)*(.7+.3*sin(uT*3.1+position.x*2.+ph));\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDay;').replace('#include <map_fragment>', `#include <map_fragment>
      {vec2 fw=fwidth(vMapUv)*256.;diffuseColor.a*=1.+max(0.,log2(max(fw.x,fw.y)))*.3;}`).replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(.24,.27,.15)*uDay;\n#include <opaque_fragment>');
  }; return m;
}
// Paint, glass, rubber and metal for vehicles. Each part carries its own shine in the uv slot.
export function shiny(env) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, envMapIntensity: 1 }); m.customProgramCacheKey = () => 'shiny';
  m.onBeforeCompile = s => { s.uniforms.uDay = shared.day; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;uniform float uDay;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x>1.5?.3:vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;').replace('#include <emissivemap_fragment>', 'if(vRM.x>1.5)totalEmissiveRadiance=vColor.rgb*(vRM.x-1.5)*(1.-uDay);'); }; return m; // a roughness above 1.5 means: a lamp, which glows at night, brighter the higher it is
}
export function skyLight(renderer) { // what shiny things reflect
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=n.y>0.?mix(vec3(.85,.88,.86),vec3(.20,.36,.66),smoothstep(.0,.6,n.y)):mix(vec3(.30,.29,.26),vec3(.13,.125,.12),smoothstep(0.,-.3,n.y));c+=vec3(3.,2.8,2.4)*smoothstep(.93,.98,dot(n,normalize(vec3(.6,.55,-.3))));gl_FragColor=vec4(c,1.);}' })));
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s).texture; p.dispose(); return t;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function pic(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function leafTexture() {
  const [c, g] = canvas(512, 512), R = rnd(12); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = i * .7 + R() * .4; g.strokeStyle = '#6b6250'; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190); g.stroke(); }
  for (let i = 0; i < 330; i++) { const a = R() * 6.3, d = Math.sqrt(R()) * 212, v = 135 + R() * 110 | 0, l = 17 + R() * 11; g.fillStyle = `rgb(${v},${v},${v * .8 | 0})`; g.save(); g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); g.rotate(a + (R() - .5) * 2.2); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .62, l, 0); g.quadraticCurveTo(0, l * .62, -l, 0); g.fill(); g.restore(); }
  g.fillStyle = '#d8d4c8'; g.fillRect(246, 246, 20, 20); return pic(c);
}
export function grassTexture() {
  const [c, g] = canvas(256, 128), R = rnd(31); for (let i = 0; i < 120; i++) { const k = (R() + R() + R()) / 1.5 - 1, x = 128 + k * 96, h = (46 + R() * 76) * (1 - k * k * .6), b = k * 46 + (R() - .5) * 34, v = 120 + R() * 120 | 0, w = 2.4 + R() * 2.6; g.fillStyle = `rgb(${v},${v},${v * .72 | 0})`; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x - w * .4 + b * .2, 128 - h * .6, x + b, 128 - h); g.quadraticCurveTo(x + w + b * .2, 128 - h * .6, x + w, 128); g.fill(); } return pic(c);
}

class Cards { // position, normal, colour, uv
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  tube(col, a, b, r0, r1, n = 7) { const k = new THREE.Color(col), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A).normalize(), X = new THREE.Vector3(D.y, -D.x, .01).normalize(), Y = D.clone().cross(X); const at = (P, r, t) => { const o = X.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y, Math.sin(t)); return [P.clone().addScaledVector(o, r), o]; }; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, u = (i + 1) / n * 6.2832, q = [at(A, r0, t), at(B, r1, t), at(B, r1, u), at(A, r0, u)]; for (const j of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[j][0].toArray()); this.n.push(...q[j][1].toArray()); this.c.push(k.r, k.g, k.b); this.u.push(.5, .5); } } }
  card(m, nx, ny, nz, r, g, b, w = 1, h = 1) { const v = new THREE.Vector3(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * w, y * h, 0).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.u.push(x * .5 + .5, y * .5 + .5); } }
  geo() { const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g; }
}
// Crowns of leaves, [x, y, z, width, height]: broad tree, tall forest tree, palm, bamboo, bush.
const CROWN = [
  [[0, 5.4, 0, 2.6, 2], [1.7, 4.5, .8, 1.8, 1.4], [-1.6, 4.7, -.7, 1.8, 1.4], [.3, 6.8, -.4, 1.7, 1.3], [-.4, 4.4, 1.5, 1.6, 1.2]],
  [[0, 10, 0, 2, 2.4], [1, 8.3, .5, 1.6, 1.6], [-.9, 8.8, -.4, 1.5, 1.6], [.1, 12, .1, 1.3, 1.5]], null,
  Array.from({ length: 6 }, (_, i) => { const a = i * 1.05, r = 1.5 + i % 2 * .7; return [Math.cos(a) * r, 6 + i % 3, Math.sin(a) * r, 1.1, 1.8]; }),
  [[0, .5, 0, 1.1, .85], [.8, .35, .4, .75, .6], [-.6, .3, -.5, .7, .55]]];
export function treeShapes(count, size, sides = 7) {
  const BARK = '#cdb49f'; return CROWN.map((blobs, k) => {
    const g = new Cards(), R = rnd(9 + k); const push = (x, y, z, s, nx, ny, nz, v, t) => { T.compose(new THREE.Vector3(x, y, z), QQ.setFromEuler(EE.set((R() - .5) * 1.5, R() * 6.3, R() * 6.3)), new THREE.Vector3(s, s, s)); g.card(T, nx * .8, ny * .8 + .35, nz * .8, v * (1 + t * .12), v, v * (1.12 - t * .3)); };
    if (!blobs) { g.tube(BARK, [0, -1, 0], [.25, 7, 0], .2, .13, sides); for (let i = 0; i < 11; i++) { const a = i * .571, up = i % 2 ? .5 : .15; for (let j = 0; j < 4; j++) { const d = .5 + j * .72, y = 7.1 + up * d - d * d * .16; T.compose(new THREE.Vector3(.25 + Math.cos(a) * d, y, Math.sin(a) * d), QQ.setFromEuler(EE.set(Math.PI / 2 - .2, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), up * .5 - d * .3)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a)), new THREE.Vector3(1, 1, 1)); g.card(T, Math.cos(a) * .3, .9, Math.sin(a) * .3, .95, 1, .8, .5, .42 - j * .06); } } return g.geo(); }
    if (k === 0) { g.tube(BARK, [0, -1, 0], [0, 4.4, 0], .3, .19, sides); if (sides > 3) g.tube(BARK, [0, 2.9, 0], [1.4, 4.5, .7], .13, .06, 5); if (sides > 3) g.tube(BARK, [0, 3.1, 0], [-1.3, 4.7, -.6], .13, .06, 5); } if (k === 1) g.tube(BARK, [0, -1, 0], [0, 10, 0], .27, .13, sides); if (k === 3 && sides > 3) blobs.forEach(([x, y, z]) => g.tube('#c9d487', [x * .2, -1, z * .2], [x, y, z], .07, .045, 5));
    const top = Math.max(...blobs.map(b => b[1] + b[4])), lo = Math.min(...blobs.map(b => b[1] - b[4]));
    for (const [x, y, z, r, h] of blobs) for (let i = 0; i < Math.max(1, count * (k === 4 || k === 3 ? .6 : 1)); i++) { const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), q = .6 + R() * .46, nx = s * Math.cos(a), nz = s * Math.sin(a), Y = y + u * h * q, t = (Y - lo) / (top - lo); push(x + nx * r * q, Y, z + nz * r * q, r * (.42 + R() * .3) * size, nx, u, nz, .56 + .56 * t + (R() - .5) * .2, t); }
    return g.geo();
  });
}
export function grassShape() { const g = new Cards(); for (let i = 0; i < 3; i++) { T.compose(new THREE.Vector3(0, .36, 0), QQ.setFromEuler(EE.set(0, i * 1.047, 0)), new THREE.Vector3(1, 1, 1)); g.card(T, 0, 1, 0, 1, 1, 1, .8, .4); } return g.geo(); }

const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`, QUAD = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
const pass = (r, m, to) => { quad.material = m; r.setRenderTarget(to); r.render(stage, flat); };
// The clouds are painted once into a picture that wraps around the sky: r how thick, g how bright.
export function cloudTexture(renderer) {
  const rt = new THREE.WebGLRenderTarget(2048, 512, { depthBuffer: false }); rt.texture.wrapS = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({ vertexShader: QUAD, toneMapped: false, fragmentShader: `varying vec2 v;${NOISE}
    vec2 clouds(float az,float y){vec2 o=vec2(0.,.6);for(int L=0;L<3;L++){float l=float(L),f=1.25+l*.55;vec2 p=vec2(az*f+l*7.7+2.3,y*f*1.25);float tower=pow(smoothstep(.36,.78,fbm(vec2(p.x*1.15,l*3.))),1.35)*(.50-l*.10);
      float b=0.,a=.5;vec2 q=p*5.;for(int i=0;i<6;i++){b+=a*(1.-abs(2.*vn(q)-1.));q=q*1.95+4.1;a*=.52;}float b2=0.;a=.5;q=(p+vec2(-.035,.05))*5.;for(int i=0;i<4;i++){b2+=a*(1.-abs(2.*vn(q)-1.));q=q*1.95+4.1;a*=.52;}
      float e=tower-(y-.015+l*.012)*1.05+(b-.62)*.17,al=smoothstep(0.,.05,e)*smoothstep(.0,.06,tower),sh=clamp(.55+(b-b2)*2.2+(y/max(tower,.05))*.42-.12,0.,1.);o=vec2(mix(o.x,1.,al),mix(o.y,sh,al));}return o;}
    void main(){float az=(v.x-.5)*6.28318,y=v.y*.75;vec2 c=mix(clouds(az+6.28318,y),clouds(az,y),smoothstep(-3.1416,-2.3,az));gl_FragColor=vec4(c,0.,1.);}` });
  pass(renderer, m, rt); renderer.setRenderTarget(null); m.dispose(); return rt.texture;
}
// The finished picture: soft contact shadows, a little glow and film-like colour. Slower devices skip it.
export class Picture {
  constructor(renderer, scene, cam, on) {
    Object.assign(this, { r: renderer, scene, cam, on }); if (!on) return; const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.blur = new THREE.ShaderMaterial({ vertexShader: QUAD, toneMapped: false, uniforms: U({ c: null, d: new THREE.Vector2(), cut: 0 }), fragmentShader: 'varying vec2 v;uniform sampler2D c;uniform vec2 d;uniform float cut;void main(){vec3 q=vec3(0.);float t=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/15.);q+=max(min(texture2D(c,v+d*float(i)).rgb,vec3(3.))-cut,0.)*w;t+=w;}gl_FragColor=vec4(q/t,1.);}' });
    this.last = new THREE.ShaderMaterial({ vertexShader: QUAD, uniforms: U({ c: null, z: null, b: null, px: new THREE.Vector2(), near: cam.near, far: cam.far }), fragmentShader: `varying vec2 v;uniform sampler2D c,z,b;uniform vec2 px;uniform float near,far;
      float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float lin(vec2 u){float d=texture2D(z,u).x;return near*far/(far-d*(far-near));} float lum(vec3 q){return dot(q,vec3(.299,.587,.114));}
      void main(){vec3 q=texture2D(c,v).rgb;float d=lin(v);if(d<110.){float s=0.,j=h1(v*917.)*6.28;for(int i=0;i<8;i++){float a=float(i)*2.4+j,r=sqrt((float(i)+.5)/8.),e=d-lin(v+vec2(cos(a),sin(a)*px.y/px.x)*.7*r/d);s+=smoothstep(.04,.35,e)*smoothstep(2.6,.8,e);}q*=mix(1.,1.-s/8.,.62*smoothstep(110.,35.,d));}
        q=q*1.16+texture2D(b,v).rgb*.08;float l=lum(q);q=max(vec3(0.),mix(vec3(l),q,.93));q*=mix(vec3(.95,.99,1.06),vec3(1.05,1.01,.93),smoothstep(.05,.7,l));vec2 w=v-.5;q*=1.-dot(w,w)*.45;gl_FragColor=vec4(q,1.);
        gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(h1(v*913.)-.5)*.012;}` });
  }
  draw() {
    const { r, scene, cam } = this; if (!this.on) { r.setRenderTarget(null); r.render(scene, cam); return; } const w = r.domElement.width, h = r.domElement.height;
    if (this.w !== w || this.h !== h) { this.free(); this.w = w; this.h = h; const small = r.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType }; /* half the memory traffic of the usual format */ this.rt = new THREE.WebGLRenderTarget(w, h, { ...small, samples: this.fine ? 4 : 2 }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.a = new THREE.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), { ...small, depthBuffer: false }); this.b = this.a.clone(); }
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const u = this.blur.uniforms, k = this.last.uniforms;
    u.c.value = this.rt.texture; u.cut.value = .5; u.d.value.set(2.4 / this.a.width, 0); pass(r, this.blur, this.a); u.c.value = this.a.texture; u.cut.value = 0; u.d.value.set(0, 2.4 / this.a.height); pass(r, this.blur, this.b);
    k.c.value = this.rt.texture; k.z.value = this.rt.depthTexture; k.b.value = this.b.texture; k.px.value.set(1 / w, 1 / h); k.near.value = cam.near; k.far.value = cam.far; pass(r, this.last, null);
  }
  free() { if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.a.dispose(); this.b.dispose(); this.rt = null; this.w = 0; } }
  off() { this.free(); this.on = false; }
}
// Film-like colour, worked out while each surface is drawn. This replaces the separate finishing pass, which kept laptops hot.
export function begin() {
  shared.noise.value = noiseTexture(); const C = THREE.ShaderChunk, plain = 'vec3 CustomToneMapping( vec3 color ) { return color; }'; if (C.tonemapping_pars_fragment.includes(plain)) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(plain, `vec3 CustomToneMapping(vec3 q){q*=1.13;float l=dot(q,vec3(.299,.587,.114));q=max(vec3(0.),mix(vec3(l),q,.95));q*=mix(vec3(.95,.99,1.06),vec3(1.05,1.01,.93),smoothstep(.05,.7,l));return ACESFilmicToneMapping(q);}`);
}
// Streets: every line on the road is worked out from how far across and along it a point is, so it stays sharp and stops at junctions.
// aR: metres right of the middle, metres along, half width, kind of road; aF: metres to the next junction, motorcycle lane width.
export function street(bump) {
  const m = new THREE.MeshLambertMaterial({}); m.customProgramCacheKey = () => 'street' + (bump ? 1 : 0);
  m.onBeforeCompile = s => {
    uses(s); s.uniforms.uWet = shared.wet; s.uniforms.uSkyC = shared.sky; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR;attribute vec2 aF;varying vec4 vR;varying vec2 vF;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vR=aR;vF=aF;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vR;varying vec2 vF;varying vec3 vW;uniform sampler2D tN;uniform float uWet;uniform vec3 uSkyC;
      float ln(float d,float w,float f){return 1.-smoothstep(w,w+f,abs(d));}`).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 tq=vW.xz;float hgt=0.;float n1=texture2D(tN,tq*.055).r,n2=texture2D(tN,tq*.33).b,n3=texture2D(tN,tq*.47).g,ck=texture2D(tN,tq*.031).a;float o=vR.x,a=vR.y,h=vR.z,k=floor(vR.w+.5),f=max(.012,fwidth(o)),go=smoothstep(1.5,3.,vF.x),mo=vF.y;
      vec3 as=vec3(.150,.147,.142)*(.50+.62*n3+.32*n2);as*=.70+.55*n1;as*=1.-.22*smoothstep(.56,.60,texture2D(tN,tq*.013+.4).r);
      float c=(h-mo)*.5,wear=0.;if(k<5.&&h>2.6){float q=abs(k==2.?o-mo*.5:abs(o)-c);wear=exp(-pow((q-.72)*3.6,2.));}as*=1.-.20*wear*(.5+n1)*go;
      if(k==0.||k==6.){vec3 cc=vec3(.235,.226,.208)*(.62+.42*n3+.25*n2)*(.72+.5*n1);as=mix(as,cc,smoothstep(.40,.56,texture2D(tN,tq*.0021+.17).r)*.8);}
      as*=1.-.55*ck;
      if(k==5.){as=mix(vec3(.30,.205,.125),vec3(.20,.135,.08),n1)*(.6+.7*n3);as=mix(as,vec3(.13,.14,.06),exp(-pow(o*2.6,2.))*.5*n2);}
      float w=0.,y=0.;float dash=step(fract(a/9.),.42);
      if(k==1.||k==2.||k==3.)w=ln(abs(o)-h+.32,.055,f);
      if(k==1.){w=max(w,ln(abs(o)-h+mo,.06,f));y=ln(o,.065,f)*dash;}
      if(k==2.){w=max(w,ln(o+h-mo,.06,f));w=max(w,ln(o-mo*.5,.06,f)*dash);}
      if(k==3.)y=max(ln(o-.13,.05,f),ln(o+.13,.05,f));
      if(k==4.)w=ln(o,.05,f)*dash;
      float worn=(.62+.28*n1+.32*n3)*(1.-.3*ck),t=clamp(f*3.,0.,1.);w*=mix(1.,.55,t);y*=mix(1.,.6,t);
      as*=1.-.42*uWet;as=mix(as,vec3(.80,.77,.68)*worn,w*go*(.84+.14*n2));as=mix(as,vec3(.86,.47,.035)*worn,y*go*(.86+.12*n2));
      diffuseColor.rgb=as;hgt=(n3*.012-ck*.012)*(1.-.7*uWet);`).replace('#include <opaque_fragment>', `if(uWet>0.){float fr=pow(1.-clamp(dot(normalize(vViewPosition),normalize(vNormal)),0.,1.),4.),pool=smoothstep(.44,.68,texture2D(tN,vW.xz*.041+.2).r*.75+texture2D(tN,vW.xz*.23).r*.25);outgoingLight=mix(outgoingLight,uSkyC,uWet*clamp(fr*(.45+.45*pool)+pool*.10,0.,.8));} // rain on the road\n#include <opaque_fragment>`);
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X);float dt=dot(X,r1);vec3 gr=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2);normal=normalize(abs(dt)*normal-gr*smoothstep(60.,15.,-vViewPosition.z));}`);
  }; return m;
}
// Ponds, the moat and the river: sky on top, green below, small ripples.
export function water() {
  const m = new THREE.MeshLambertMaterial({ color: '#3d5f4c' }); m.customProgramCacheKey = () => 'water'; m.userData.sky = { value: new THREE.Color() };
  m.onBeforeCompile = s => { uses(s); s.uniforms.uSky = m.userData.sky; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D tN;uniform float uT;uniform vec3 uSky;').replace('#include <opaque_fragment>', `vec2 q=vW.xz;float r=texture2D(tN,q*.05+uT*.006).b+texture2D(tN,q*.13-uT*.011).g-1.;vec3 V=normalize(vViewPosition);float fr=pow(1.-clamp(dot(V,normalize(normal+vec3(r*.10,0.,r*.10))),0.,1.),3.);outgoingLight=mix(outgoingLight*(.8+.25*r),uSky*(.92+.22*r),.18+.72*fr);\n#include <opaque_fragment>`); }; return m;
}
// Far things hide themselves where the detailed city is already standing. The mask has one dot for each 160 m square.
export const mask = { on: { value: null }, at: { value: new THREE.Vector2() } };
export function beginMask() { const t = new THREE.DataTexture(new Uint8Array(64 * 64), 64, 64, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; mask.on.value = t; return t; }
export function hides(m, kind) { // kind: 'ground' leaves holes, 'box' folds the box away
  const prev = m.onBeforeCompile, k0 = m.customProgramCacheKey(); m.customProgramCacheKey = () => k0 + 'hide' + kind;
  m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.tK = mask.on; s.uniforms.uK = mask.at; const has = 'uniform sampler2D tK;uniform vec2 uK;float built(vec2 p){if(max(abs(p.x-uK.x),abs(p.y-uK.y))>2000.)return 0.;return step(.5,texture2D(tK,(floor(p/160.)+.5)/64.).r);}';
    if (kind === 'ground') s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + has).replace('#include <color_fragment>', '#include <color_fragment>\nif(built(vW.xz)>.5)discard;');
    else s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + has).replace('#include <begin_vertex>', '#include <begin_vertex>\nif(built(instanceMatrix[3].xz)>.5)transformed*=0.;'); }; return m;
}
