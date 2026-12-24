// How each vehicle drives, by kind (the same numbers as RIDES in rides.js). The player's own scooter, number 7, is the yardstick.
// top: top speed, as a part of the player's top speed setting. gas, ease: m/s2 when Faster is held and when it only cruises. brake, coast: m/s2 when Slow is held and when let go.
// quick: how fast the steering answers. grip: m/s2 to the side it keeps to in bends. R: the tightest turn in metres, hold: m/s2 to the side in a turn. bend, side: the same for planning a corner.
// turn: speeds for gentle, square and sharp corners, round: for a U-turn. lane: where it likes to be. cam, high: how much further back and higher the camera is. weight: how hard it pushes others. hurt: hard hits until it gives up (0: never).
const own = { top: 1, gas: 3.9, ease: 2.4, brake: 8, coast: 6, quick: 1, grip: 4, R: 1.8, hold: 6.5, bend: 3.2, side: 6, turn: [9, 7, 4.8], round: 3.3, lean: true, lane: 'moto', cam: 1, high: 1, weight: 1, hurt: 0, tell: 'Your own scooter' };
const scooter = { ...own, top: .95, gas: 5, ease: 3, brake: 8.5, quick: 1.25, grip: 4.3, R: 1.7, tell: 'Light and quick.' };
const car = { ...own, top: 1.15, gas: 4.4, ease: 2.6, brake: 8.5, coast: 5, quick: .85, grip: 3.6, R: 4.2, hold: 6, bend: 5.2, side: 5, turn: [8.6, 6.4, 4], round: 3, lean: false, lane: 'car', cam: 1.36, high: 1.2, weight: 1.8, hurt: 4, tell: 'Fast and steady.' };
// The player's own motorbikes, in the order of bikes.js. tell: a few words for the shop. mud: the speed it can keep up beside the road
export const OWNS = [
  { ...own, tell: 'Easy and friendly.' },
  { ...own, gas: 4.3, ease: 2.6, quick: 1.12, grip: 4.35, R: 1.65, turn: [9.3, 7.3, 5.1], round: 3.5, tell: 'Light, and it turns on a coin.' },
  { ...own, top: 1.06, gas: 4.8, ease: 2.7, brake: 8.6, quick: .96, grip: 4.1, R: 1.95, cam: 1.03, tell: 'Smooth, with room to sit back.' },
  { ...own, top: 1.02, gas: 5.2, ease: 2.9, brake: 8.4, quick: 1.15, grip: 4.5, R: 1.75, turn: [9.5, 7.5, 5.2], mud: 15, cam: 1.03, tell: 'It doesn’t mind leaving the road.' },
  { ...own, top: 1.1, gas: 5.9, ease: 3, brake: 8.8, grip: 4.3, R: 1.95, turn: [9.2, 7.2, 4.9], cam: 1.04, tell: 'A deep, strong pull.' },
  { ...own, top: 1.18, gas: 7, ease: 3.2, brake: 9.8, quick: 1.12, grip: 4.9, R: 2, hold: 7, side: 6.5, turn: [9.7, 7.6, 5], cam: 1.05, tell: 'The fastest of them all.' },
];
export const FEEL = [
  { ...car, top: .88, gas: 2.1, ease: 1.5, brake: 5.2, coast: 3.4, quick: .6, grip: 2.7, R: 5, hold: 4.4, bend: 6, side: 3.8, turn: [7.2, 5.4, 3.4], round: 2.6, cam: 1.5, high: 1.34, weight: 2.6, hurt: 5, tell: 'Heavy. Brake early.' }, // songthaew
  scooter, scooter, car,
  { ...car, top: .7, gas: 3, ease: 2.2, brake: 6.5, coast: 4.4, quick: 1.4, grip: 3.6, R: 2.5, hold: 5.6, bend: 3.6, side: 5, turn: [7.4, 5.8, 4.2], round: 3.2, cam: 1.24, high: 1.18, weight: 1.3, hurt: 3, tell: 'Slow, and it turns on a coin. It tips in bends.' }, // tuk-tuk
  scooter,
  { ...car, top: 1.04, gas: 3.6, ease: 2.3, brake: 7.6, coast: 4.6, quick: .76, grip: 3.3, R: 4.8, hold: 5.4, bend: 5.6, side: 4.6, turn: [8.2, 6.1, 3.8], round: 2.9, cam: 1.46, high: 1.28, weight: 2.2, hurt: 5, tell: 'Strong, and full of cabbages.' }, // pickup
  own,
];
