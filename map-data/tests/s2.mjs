export default async ({ p, shot, run }) => { 
 for (const [n, ...a] of [['moat', -1470, 760, 0, -1, .3], ['chedi', -560, 60, 0, 1, .5], ['hill', -5413, -1059, -1, 0, .3], ['temple', -7690, -1790, 0, -1, .8]]) { console.log(n, JSON.stringify(await run(a => __ride.at(...a), a))); await shot(n); } }
