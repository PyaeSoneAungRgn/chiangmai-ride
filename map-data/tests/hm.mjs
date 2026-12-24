export default async ({ run, shot }) => { await run(() => { __ride.step(.03); __ride.frame(); }); await shot('home'); };
