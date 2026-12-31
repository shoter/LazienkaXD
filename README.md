# LazienkaXD

A third-person toy-soldier shooter in three.js. You are a green plastic soldier fighting with 11 allies against 12 tan ones over the rooms of a house. Pick a level at the start: a flooded bathroom, built from the dimensions of the original 3D leak model, or an attic room. 1 m = 20 game units.

## Play locally

ES modules need a web server, so opening `index.html` directly will not work:

    npx http-server .

## Play online

https://shoter.github.io/LazienkaXD/

Every push to `main` deploys there through `.github/workflows/pages.yml`. There is no build step.

## Controls

| Input | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint, jump |
| Mouse, left, right | Aim, fire, zoom |
| 1 2 3 or wheel | M16, sniper, bazooka |
| R, G, F, M | Reload, grenade, call squad, mute |

## Code

- `js/levels/index.js` level list for the menu; `js/levels/<id>.js` one room each: layout, flags, spawns, pickups, lighting
- `js/levels/attic/` the attic in parts: `shell.js` the empty room and the view, `light.js` its baked daylight and red light strips, `window-side.js` and `tv-side.js` the furniture, `craft.js` helpers for upholstery, tubes, cloth and mouldings, `prints.js` every drawing used as a texture (all drawn in code), `toys.js` the plush and the gamepads; `battle.js` flags, spawns, pickups, ramps, cover and the robot vacuum
- `js/kit.js` geometry builder and the layered height field used for all collision (ground plus up to six raised slabs per cell, so soldiers can go under a table and stand on it)
- `js/stage.js` builds a level into a scene and frees it again
- `js/nav.js` walk graph with a node per walkable surface, and precomputed routes to each flag, plus ways off surfaces no ramp serves
- `js/game.js` rules, weapons, AI and the robot vacuum (tuning constants are at the top)
- `js/main.js` input, camera, HUD, level selection and render loop
- `js/soldiers.js`, `js/fx.js`, `js/audio.js` models, particles, synthesised sound
- `vendor/` three.js r180 (MIT)

Add `?debug` to the URL to expose `window.__game`: `load(id)`, `routes()`, `freeCam({ position, lookAt, fov })` in metres, `hideSoldiers`, `hideProps`, `hideHud`.
