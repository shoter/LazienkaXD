# LazienkaXD

A third-person toy-soldier shooter in three.js. You are a plastic soldier fighting over the rooms of a house: 12 against 12 in a single room, or four armies of 10 on the whole floor. You pick your army in the menu. 1 m = 20 game units.

## Play locally

ES modules need a web server, so opening `index.html` directly will not work:

    npx http-server .

## Play online

https://shoter.github.io/LazienkaXD/

Every push to `main` deploys there through `.github/workflows/pages.yml`. There is no build step.

## Levels

| Level | Ways up | Watch out for |
| --- | --- | --- |
| Bathroom, built from the dimensions of the original 3D leak model | Cardboard ramps to the bathtub and the washing machine | Puddles that slow you down and spread as the leak gets worse |
| Attic room | Ramps and rulers to the sofa, the television table and the desk; there is room to fight under the furniture too | A robot vacuum that crosses the open floor |
| Whole floor | Ramps and rulers to the beds, the sofa, the low table, the weight bench and the shower; three cable holes between rooms | Four armies: green, tan, blue and red, each starting in a room of its own; most ways lead through the hall |

Pick one on the start card, with the mouse or with the arrow keys and Enter. The bathroom and the attic have five flags, the floor fourteen. Only the picked level is downloaded and built.

To add a level, put an entry in `js/levels/index.js` and a module with the same shape as `js/levels/bathroom.js` next to it. Level modules use metres. Small changes to flags, spawns, cover and puddles shift the balance a lot, so let the computer play a few dozen matches against itself afterwards.

## Rules

- Stand by a flag to take it. A flag somebody holds becomes nobody's first and changes hands after that. While several armies stand at it, only the one that outnumbers all others together makes progress.
- Every melted soldier costs its army one reinforcement, and every army with fewer flags than the leader keeps losing more, the faster the further it is behind. An army with none left is out: its soldiers melt and its flags fall.
- You win when yours is the last army, and lose when it is out.
- Before the match and after each death a map shows where you can come in: at your base, always, or at a flag your army holds and nobody is taking. The last choice is kept, so Enter is enough.
- With four armies the computer's soldiers of an army that is ahead take longer to come back (`handicap`), and the others prefer to attack it (`grudge`). Otherwise the army in the quietest corner always wins.

The menu offers green and tan in the bathroom and the attic, and green, tan, blue and red on the whole floor. Your choice is remembered; in a level without that army you are with green, and the menu says so. "Fight again" keeps your army. Difficulty changes how well the armies against you aim and how much their hits hurt you.

Each army has a shape as well as a colour: green disc, tan square, blue shield, red diamond. A hollow disc is nobody's flag.

## Controls

| Input | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint, jump |
| Mouse, left, right | Aim, fire, zoom |
| 1 2 3 or wheel | M16, sniper, bazooka |
| R, G, F, M | Reload, grenade, call squad, mute |
| Deploy map: mouse, arrows, a flag's letter, 0; Enter or Space | Pick a flag or the base; go in |
| Esc | Pause; leave the battle to change level |

## Code

- `js/levels/index.js` level list for the menu; `js/levels/<id>.js` one room each: layout, flags, spawns, pickups, lighting
- `js/levels/attic/` the attic in parts: `shell.js` the empty room and the view, `light.js` its baked daylight and red light strips, `window-side.js` and `tv-side.js` the furniture, `craft.js` helpers for upholstery, tubes, cloth and mouldings, `prints.js` every drawing used as a texture (all drawn in code), `toys.js` the plush and the gamepads; `battle.js` flags, spawns, pickups, ramps, cover and the robot vacuum
- `js/levels/floor.js` the whole floor: a list of rooms and doorways. `js/levels/floor/` has one file or set of files per room, `common.js` for shared parts, `battle.js` for flags, bases and supplies and `toys.js` for ramps and cover. `js/levels/attic/room.js` is the attic room as one of them
- `js/rooms.js` levels made of rooms: walls and doorways in the collision field, which rooms are in sight, lamplight per room
- `js/teams.js` the four armies: colours, shapes, names
- `js/kit.js` geometry builder and the layered height field used for all collision (ground plus up to six raised slabs per cell, so soldiers can go under a table and stand on it)
- `js/stage.js` builds a level into a scene and frees it again
- `js/nav.js` walk graph with a node per walkable surface, and precomputed routes to each flag, plus ways off surfaces no ramp serves
- `js/game.js` rules, weapons, AI and the robot vacuum (tuning constants are at the top)
- `js/map.js` the minimap and the picture for the deploy screen; `js/deploy.js` the deploy screen
- `js/main.js` input, camera, HUD, level selection and render loop
- `js/soldiers.js`, `js/fx.js`, `js/audio.js` models, particles, synthesised sound
- `vendor/` three.js r180 (MIT)

Add `?debug` to the URL to expose `window.__game`: `load(id)`, `routes()`, `freeCam({ position, lookAt, fov })` in metres, `hideSoldiers`, `hideProps`, `hideHud`.
