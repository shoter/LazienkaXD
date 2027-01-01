// Vehicles, their buildings, parachutes and wrecks. Everything faces +z with its origin on the ground under the centre, in game units (1 m = 20).
// Shapes are built once per kind and side, on first use, and shared; see modelkit.js for how they are put together.
import { Model } from './modelkit.js';
import { jeep, tank, apc } from './model-ground.js';
import { fighter, bomber, transport, chute } from './model-air.js';
import { factory, airport, wreck } from './model-base.js';

const SHAPES = { jeep, tank, apc, fighter, bomber, transport, chute, factory, airport }, cache = {};
const model = (kind, side) => cache[kind + side] ||= SHAPES[kind](new Model(side));

/**
 * kind: jeep, tank, apc, fighter, bomber or transport. userData: size [w, h, l]; turret (turn on y), barrel (on x, up is negative), muzzles; wheels: axles (on x); props (on z); seat; exit;
 * apc: ramp, open at ramp.rotation.x = rampOpen; planes: gear, hidden in flight by gear.scale; bomber: its one muzzle is where the bombs drop; transport: unarmed, its muzzle only stands for its belly; dispose() when it leaves the game.
 */
export const makeVehicle = (kind, side) => model(kind, side).make();
/** Origin at the harness, which is chest height of a soldier. */
export const makeParachute = side => model('chute', side).make();
function building(kind, side) { const g = model(kind, side).make(); g.userData.setSide = s => { g.userData.mesh.geometry = model(kind, s).geo; }; return g; }
/** userData: door, open at door.position.y = lift; exit in front of the gate, inside behind it; spin (on y); crane (on y). */
export const makeFactory = side => building('factory', side);
export const makeAirport = side => building('airport', side);
export const makeWreck = kind => (cache['wreck' + kind] ||= wreck(new Model(-1), kind)).make();
/** One of everything, to be drawn once before the match. */
export const samples = sides => [...sides.flatMap(s => Object.keys(SHAPES).map(k => model(k, s).make())), ...KINDS.map(k => makeWreck(k))];
const KINDS = ['jeep', 'tank', 'apc', 'fighter', 'bomber', 'transport'];
/** Build everything these sides use now, so that the first vehicle of a kind does not cost a frame. */
export function warm(sides) {
  for (const s of sides) for (const k in SHAPES) model(k, s); model('factory', -1); model('airport', -1);
  for (const k of KINDS) cache['wreck' + k] ||= wreck(new Model(-1), k);
}
