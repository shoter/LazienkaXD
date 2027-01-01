// What each vehicle can do. Lengths in game units (1 m = 20), angles in radians. A level can change limits, costs and times through `bases`.
// armour: how much of a bullet, of a heavy bullet (M2, aircraft guns) and of a blast gets through.
const M2 = { name: 'M2', dmg: 9, mine: 17, rate: .1, burst: 9, pause: 1.1, err: .034, range: 46, type: 'heavy', sound: 'mg' };
export const SPECS = {
  jeep: { label: 'Jeep', yard: 'factory', max: 2, cost: 6, hp: 650, speed: 12, turn: 2.5, armour: { bullet: .13, heavy: .55, blast: .95 }, slew: 4, guns: [M2] },
  tank: { label: 'Tank', yard: 'factory', max: 1, cost: 16, hp: 1500, speed: 6.5, turn: 1.7, pivot: true, armour: { bullet: .03, heavy: .1, blast: 1.1 }, slew: 1.9,
    guns: [{ name: 'Cannon', shell: 62, dmg: 125, mine: 150, radius: 4.6, rate: 3.2, burst: 1, pause: 3.6, err: .014, range: 60, type: 'blast', sound: 'cannon' }, { name: 'Machine gun', dmg: 7, mine: 13, rate: .11, burst: 7, pause: 1.3, err: .04, range: 36, type: 'bullet', sound: 'mg' }] },
  apc: { label: 'APC', yard: 'factory', max: 1, cost: 10, hp: 1500, speed: 8.5, turn: 1.9, pivot: true, armour: { bullet: .05, heavy: .25, blast: 1 }, slew: 3, squad: true, guns: [{ name: 'Light gun', dmg: 8, mine: 14, rate: .15, burst: 6, pause: 1.3, err: .032, range: 40, type: 'heavy', sound: 'mg' }] },
  fighter: { label: 'Fighter', yard: 'airport', plane: true, max: 3, cost: 8, hp: 1000, speed: 17, turn: 1.9, armour: { bullet: .16, heavy: .7, blast: .9 }, guns: [{ name: 'Guns', dmg: 9, mine: 15, rate: .075, burst: 10, pause: .7, err: .025, range: 50, type: 'heavy', sound: 'mg' }] },
  bomber: { label: 'Bomber', yard: 'airport', plane: true, max: 1, cost: 12, hp: 1300, speed: 12, turn: 1.35, armour: { bullet: .18, heavy: .7, blast: .95 }, bombs: { name: 'Bombs', count: 4, refill: 2.6, gap: .35, dmg: 150, radius: 6.5 } },
  transport: { label: 'Transport', yard: 'airport', plane: true, max: 1, cost: 12, hp: 1700, speed: 11.5, turn: 1.4, armour: { bullet: .18, heavy: .7, blast: .95 }, squad: true },
};
export const BY_HAND = 6; // the player on foot has few rockets and grenades, so a grenade counts this much against vehicles, and bullets a third of it
export const FOOT = .3;   // the computer's soldiers on foot are many, so their shots count this much
export const ANTI = { shell: 3, rocket: 3, bomb: 4 }; // what these count against vehicles, whoever fires them; soldiers feel them once
export const KINDS = Object.keys(SPECS);
for (const s of Object.values(SPECS)) s.noun = s.label === 'APC' ? 'APC' : s.label.toLowerCase(); // inside a sentence
/** Squad that a carrier brings; they fight on their own and do not come back. */
export const SQUAD = ['rifleman', 'medic', 'engineer', 'rifleman', 'rifleman'];
export const BASES = { interval: 60, squad: 60, drop: 30, first: 8, idle: 20 }; // seconds: per vehicle of a building, between squads of an APC, between drops of a transport, until a new carrier's first squad, until an empty vehicle gets a crew
