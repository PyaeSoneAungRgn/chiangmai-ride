export default async ({ p, shot, run }) => { await run(() => { const R = __ride; R.setSnap(); R.step(.016); R.frame(); }); await shot('menu');
 for (const [n, ...a] of [['gate', -60, 0, -1, 0, .1], ['moat', -1500, 820, 0, 1, .3], ['nimman', -2600, -1000, 0, 1, .5]]) { console.log(n, JSON.stringify(await run(a => __ride.at(...a), a))); await shot(n); } }
