# LazienkaXD

A third-person toy-soldier shooter in three.js. You are a green plastic soldier fighting with 11 allies against 12 tan ones over a flooded bathroom. The room uses the dimensions of the original 3D leak model, at 1 m = 20 game units.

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

- `js/world.js` builds the bathroom and a height field used for all collision
- `js/nav.js` walk grid and precomputed routes to each flag
- `js/game.js` rules, weapons and AI (tuning constants are at the top)
- `js/main.js` input, camera, HUD and render loop
- `js/soldiers.js`, `js/fx.js`, `js/audio.js` models, particles, synthesised sound
- `vendor/` three.js r180 (MIT)

Add `?debug` to the URL to expose `window.__game`.
