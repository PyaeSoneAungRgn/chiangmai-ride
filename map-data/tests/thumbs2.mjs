// The small pictures of the sights on the start map: PART=0/4 (which of how many shares), ONLY=ids, OUT=folder. Sights with their own building are taken from the air, the others from the road.
import fs from 'fs';
const A = { gate: [40, 9, .35], kings: [40, 9, .4], chedi: [84, 22, .42, .46], singh: [47, 13, -.3], market: [30, 8, .5], silver: [33, 9, -.5], station: [44, 11, .45], mall: [78, 16, .46], suandok: [60, 14, -.42], jedyod: [38, 11, -.55], uni: [36, 8, -.3], umong: [44, 18, -.7], srivichai: [30, 7, .35], phalat: [30, 8, .4], temple: [74, 27, .5, .72], doikham: [48, 14, .45], liam: [52, 15, .5, .5] };
export default async ({ p, run }) => {
  const [a, n] = (process.env.PART || '0/1').split('/').map(Number), out = process.env.OUT || 'thumbs', ids = (await run(() => __ride.SIGHTS.map(s => s.id))).filter((q, i) => i % n === a && (!process.env.ONLY || process.env.ONLY.split(',').includes(q)));
  for (const id of ids) {
    const t = Date.now(), r = await run(async ([id, A]) => {
      const R = __ride, m = R.SIGHTS.find(s => s.id === id), st = R.st, { decode } = await import('./look.js'); R.redress?.(decode('', 0)); R.set.set('traffic', 0); await R.rideFrom(...(m.at || [m.x, m.z])); R.timeAt(id === 'temple' || id === 'view' || id === 'view2' ? 9 : 10); R.set.v.weather = 'clear'; R.weather.jump(); for (const t of R.traffic) { t.path = null; t.m.visible = false; }
      st.stop = m; st.yaw = 0; st.pitch = /^view/.test(id) ? -.16 : 0; st.v = 0; if (!A) st.mode = 'photo'; for (let i = 0; i < 4; i++) R.step(.02); R.world.update(R.P.x, R.P.z, 0, true); if (/^view/.test(id)) { R.world.look = id === 'view2' ? 1 : 2; for (let i = 0; i < 150; i++) { R.world.update(R.P.x, R.P.z, 4); await new Promise(q => setTimeout(q, 60)); if (i > 10 && R.world.farTiles(R.world.views[R.world.look - 1]).every(([a, b]) => R.world.tiles.get(a + '_' + b)?.done)) break; } } st.paused = true; R.setSnap(); R.step(.02);
      if (A) { const [D, h, s, up = .42] = A, a = m.ry + s, y = R.world.groundH(m.x, m.z); R.cam.fov = 40; R.cam.updateProjectionMatrix(); const x = m.x + Math.sin(a) * D * 1.12, z = m.z + Math.cos(a) * D * 1.12; R.cam.position.set(x, Math.max(y + h, R.world.groundH(x, z) + 3), z); R.cam.lookAt(m.x, y + Math.max(2.6, m.tall * up), m.z); R.cam.updateMatrixWorld(); }
      R.frame(); const v = document.getElementById('view'), c = document.createElement('canvas'); c.width = 400; c.height = 250; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const k = Math.min(v.width / 400, v.height / 250), w = 400 * k, h = 250 * k; g.drawImage(v, (v.width - w) / 2, (v.height - h) / 2, w, h, 0, 0, 400, 250); st.paused = false; return [c.toDataURL('image/jpeg', .82), R.city.title(R.path.edge(st.s))];
    }, [id, A[id]]);
    fs.writeFileSync(`${out}/${id}.jpg`, Buffer.from(r[0].split(',')[1], 'base64')); console.log(id, r[1], Date.now() - t);
  }
};
