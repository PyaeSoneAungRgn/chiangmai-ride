import fs from 'fs'; globalThis.fetch=async f=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('/root/game/open/'+f))});
const {City,Path}=await import('/root/game/open/city.js'); let t=Date.now(); const c=new City(); await c.load(()=>{}); console.log('load',Date.now()-t,c.E,c.N,c.cells.size, c.dem(0,0));
const S=(x,z)=>{const n=c.nearRoad(x,z,300,e=>c.c[e]<6);return n}; let g=S(20,5); console.log(g,c.title(g.e),c.f[g.e]);
for(const [n,x,z] of [['doi',-9000,-2000],['suthep temple',-7560,-1900],['tao',-5309,-8866],['canyon',-10544,10027],['maejo',2300,-12106]]){t=Date.now();const to=S(x,z),r=c.route({e:g.e,way:1,along:g.along},to);console.log(n,c.title(to.e),r&&[r.length|0,(r.time/60).toFixed(1),r.steps.length],Date.now()-t,'ms');}
// random paths: curvature, gaps
let R=1;const rnd=()=>(R=(R*16807)%2147483647)/2147483647;let worst=0,gap=0,bad=0,tot=0,slope=0;t=Date.now();
for(let k=0;k<400;k++){const e=rnd()*c.E|0;const p=new Path(c,e,1);p.extend(1500,X=>X.length?X[rnd()<.6?0:rnd()*X.length|0]:null);for(let s=8;s<p.L-8;s+=4){const v=Math.abs(p.curve(s));tot++;if(v>.15)bad++;worst=Math.max(worst,v);const a=p.pos(s),b=p.pos(s+4);gap=Math.max(gap,Math.hypot(a.x-b.x,a.z-b.z));slope=Math.max(slope,Math.abs(a.y-b.y));}}
console.log('paths',Date.now()-t,'ms worst bend',worst,'tight share',bad/tot,'max step',gap,'max rise',slope);
