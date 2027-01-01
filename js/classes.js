// Soldier classes: what each carries, and all numbers of weapons and tools. Damage per second counts reloading.
/** For the player. auto: fires while held; refill: seconds until one spare round comes back by itself. */
export const WEAPONS = {
  rifle: { label: 'M16', dmg: 20, rate: .11, mag: 30, reserve: Infinity, reload: 1.5, spread: .012, auto: true, recoil: .006, sound: 'rifle', zoom: 46 },
  smg: { label: 'Submachine gun', dmg: 8, rate: .085, mag: 32, reserve: Infinity, reload: 1.7, spread: .02, auto: true, recoil: .004, sound: 'smg', zoom: 52 },
  sniper: { label: 'Sniper rifle', dmg: 95, rate: .95, mag: 5, reserve: 20, refill: 4, reload: 2, spread: .03, zoomSpread: .0004, recoil: .03, sound: 'sniper', zoom: 14 },
  bazooka: { label: 'Rocket launcher', dmg: 150, rate: .4, mag: 1, reserve: 3, refill: 12, reload: 1.9, spread: .004, recoil: .04, rocket: true, zoom: 46 },
  tool: { label: 'Repair tool', tool: true, mag: 0, reserve: 0, reload: 0, rate: 0, zoom: 60 },
};
/** The same for the computer's soldiers: bursts and pauses instead of magazines. */
export const AIW = {
  rifle: { dmg: 11, rate: .13, burst: 5, pause: .77, err: .027, range: 34, sound: 'rifle' }, smg: { dmg: 7, rate: .085, burst: 7, pause: 1.1, err: .042, range: 30, sound: 'smg' },
  sniper: { dmg: 60, rate: 1, burst: 1, pause: 3.75, err: .012, range: 60, sound: 'sniper' }, bazooka: { dmg: 125, rate: 1, burst: 1, pause: 4.6, err: .03, range: 46, rocket: true },
};
export const NADES = { max: 3, refill: 25 }, ROCKETS = { max: 2, refill: 10, turn: 15 }; // ROCKETS: of a computer's engineer; turn: seconds between two rockets of computer soldiers at the same vehicle, because each one hits like a tank's shell
/** Medkit on the floor: heals its own side inside r (units). wait: seconds from putting one down to the next. Two that overlap heal no faster than one. */
export const KIT = { time: 20, wait: 30, r: 5, heal: 14 };
/** Ammo box of a rifleman, used like the medkit: inside its circle rockets, sniper rounds and grenades of its own side come back `speed` times as fast. */
export const AMMO = { time: 20, wait: 40, r: 5, speed: 8 };
/** What a class puts on the floor with its `kit`. */
export const PACK = { medic: KIT, rifleman: AMMO };
/** A medic's own bandage: hp spread over `time` seconds without shooting. */
export const SELF = { hp: 60, time: 1.8, wait: 15 };
/** Repair tool: share of a vehicle's health per second; a second engineer adds half of that, more add nothing. Not within `pause` seconds of a rocket, shell or bomb or of steady fire that takes more than the share `sting` a second, so nobody can hold a vehicle together under attack; a few rifle bullets do not stop the work. */
export const FIX = { rate: .035, second: .5, pause: 3, sting: .012, reach: 2.6 };

/** slots: keys 1 to 3. A slot is a weapon, or something done at once. key: on the deploy screen; letters that no level uses for a flag. */
export const CLASSES = {
  rifleman: { name: 'Rifleman', key: 'Z', slots: [{ weapon: 'rifle' }, { act: 'kit', label: 'Ammo box' }], about: ['Rifle with the most damage', 'Ammo box for all around it'] },
  medic: { name: 'Medic', key: 'X', slots: [{ weapon: 'smg' }, { act: 'kit', label: 'Medkit' }, { act: 'heal', label: 'Heal yourself' }], about: ['Light submachine gun', 'Medkit for all around it', 'Heals own wounds'] },
  engineer: { name: 'Engineer', key: 'V', slots: [{ weapon: 'sniper' }, { weapon: 'bazooka' }, { weapon: 'tool' }], about: ['Sniper rifle', 'Rocket launcher', 'Repairs vehicles'] },
};
export const arms = role => CLASSES[role].slots.filter(s => s.weapon).map(s => s.weapon);
/** An army: half riflemen, a fifth medics, the rest engineers. */
export const MIX = ['rifleman', 'medic', 'rifleman', 'engineer', 'rifleman', 'medic', 'rifleman', 'engineer', 'rifleman', 'engineer'];
