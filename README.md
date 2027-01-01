# LazienkaXD

A third-person toy-soldier shooter in three.js. You are a plastic soldier fighting over the rooms of a house: 12 against 12 in a single room, or four armies of 50, 200 soldiers in all, on the whole floor. You pick your army in the menu. 1 m = 20 game units.

## Play locally

ES modules need a web server, so opening `index.html` directly will not work:

    npx http-server .

## Play online

https://shoter.github.io/LazienkaXD/

Every push to `main` deploys there through `.github/workflows/pages.yml`. There is no build step.

## Host it for several players

The version on GitHub Pages is always for one player. The same files with the server in `server/` make a version where up to 16 people share a battle, one room for every level. They pick a name, a level, an army and a class; the computer plays all other soldiers, a new player takes over one of them, and whoever leaves gives the soldier back. A new match starts 15 seconds after the last one ends.

    docker compose up -d --build      # then open https://localhost:10000

Without Docker, with Node 24: `cd server`, `npm ci`, `node main.js`, then https://localhost:8443.

- **Two ports, HTTPS only:** 10000 for the page, 10001 for the game. Both use the same self-signed certificate, made at the first start, so browsers warn once: choose "Advanced" and go on. A browser that wants to be asked for each port shows a link to the second one in the menu. It stays in the data volume and is renewed a month before it runs out.
- **Settings** go into a file `.env` next to `compose.yaml`; `.env.example` lists them: ports, host names for the certificate, a password to join, rooms, limits, chat.
- **Admin:** set `LXD_ADMIN_PASSWORD` (or `adminPassword` in `tools/deploy.local.json`). Whoever logs in with it in the menu can start a new game with another level, number of bots and number of tickets; everybody in the room comes along, and if wanted the players of the other rooms too. The pause menu then also restarts the game as it is. The numbers stay until the admin changes them or the server restarts.
- **Deploy to a server** that has Docker: copy `tools/deploy.example.json` to `tools/deploy.local.json`, fill in host, SSH port and user, then run `./tools/Deploy.ps1` in PowerShell 7. The same command updates it later. It asks for the SSH password once and keeps it in Windows Credential Manager for a week. Git ignores the local file. Open both ports in the server's firewall if it has one.
- **Limits:** 16 players in a room, 64 on the server and 16 from one address; `.env` changes them. The difficulty cannot be chosen there. Whoever does nothing for four minutes loses the place.
- **Needs** about 450 MB of memory and a fifth of a fast processor core for a full room on the whole floor; a room that nobody is in costs no processor time and is closed after one minute. A player gets about 10 KB a second.
- **Keys** besides the usual ones: hold Tab for the list of players, T to write to everyone.

`DESIGN.md` explains how server and client work together.

## Levels

| Level | Ways up | Watch out for |
| --- | --- | --- |
| Bathroom, built from the dimensions of the original 3D leak model | Cardboard ramps to the bathtub and the washing machine | Puddles that slow you down and spread as the leak gets worse |
| Attic room | Ramps and rulers to the sofa, the television table and the desk; there is room to fight under the furniture too | A robot vacuum that crosses the open floor |
| Whole floor | Ramps and rulers to the beds, the sofa, the low table, the weight bench and the shower; three cable holes between rooms | Four armies: green, tan, blue and red, each starting in a room of its own; most ways lead through the hall; war factories, airports and lanes wide enough for a tank |

The start card also sets how many bots fill each army (1 to 50, players take the place of bots) and how many tickets, which are reinforcements, each army has. The browser remembers them for each level. The levels are balanced for the usual numbers.

Pick one on the start card, with the mouse or with the arrow keys and Enter. The bathroom and the attic have five flags, the floor twenty. Only the picked level is downloaded and built.

To add a level, put an entry in `js/levels/index.js` and a module with the same shape as `js/levels/bathroom.js` next to it. Level modules use metres. Small changes to flags, spawns, cover and puddles shift the balance a lot, so let the computer play a few dozen matches against itself afterwards.

## Rules

- Stand by a flag to take it. A flag somebody holds becomes nobody's first and changes hands after that. While several armies stand at it, only the one that outnumbers all others together makes progress.
- Every melted soldier costs its army one reinforcement, and every army with fewer flags than the leader keeps losing more, the faster the further it is behind. An army with none left is out: its soldiers melt and its flags fall.
- You win when yours is the last army, and lose when it is out.
- Before the match and after each death a map shows where you can come in: at your base, always, or at a flag your army holds and nobody is taking. The last choice is kept, so Enter is enough.
- With four armies the others prefer to attack the one that is ahead in flags (`grudge`) and reinforcements (`envy`), and the computer's soldiers of an army short of reinforcements come back up to 6 seconds later (`thrift`), so that it loses fewer. How far behind counts as short differs a little from army to army, to make up for their corners (`edges`). Otherwise the army in the quietest corner always wins. An army's fallen come back together, every 12 seconds (`wave`).

The menu offers green and tan in the bathroom and the attic, and green, tan, blue and red on the whole floor. Your choice is remembered; in a level without that army you are with green, and the menu says so. "Fight again" keeps your army. Difficulty changes how well the armies against you aim and how much their hits hurt you. On the whole floor it also moves the balance above for your army: on easy it may get 8 per cent ahead before the others turn on it, on hard that happens while it is still 8 per cent behind.

Each army has a shape as well as a colour: green disc, tan square, blue shield, red diamond. A hollow disc is nobody's flag.

## Classes

You pick a class on the deploy screen before every spawn, also when you come in with a vehicle. The last one is remembered. The computer's armies are half riflemen, a fifth medics and the rest engineers; a squad of five has three riflemen, a medic and an engineer.

| Class (key) | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Rifleman (Z) | M16, the most damage per second | Ammo box: for 20 seconds, rockets, sniper rounds and grenades of everyone on your side inside its circle come back eight times as fast; the next one 40 seconds after the last | |
| Medic (X) | Submachine gun, the least | Medkit: heals everyone on your side inside its circle for 20 seconds; the next one 30 seconds after the last | Bandage for yourself: 60 health in 1.8 seconds without shooting, every 15 seconds |
| Engineer (V) | Sniper rifle | Rocket launcher | Repair tool, on levels with vehicles: hold fire beside a damaged vehicle of your side |

- Everybody has three grenades. There are no supplies to pick up: rifles never run dry, and rockets, sniper rounds and grenades come back by themselves, much faster beside an ammo box.
- Two medkits that overlap heal no faster than one. Medkits and ammo boxes of your side show on both maps.
- One engineer repairs 3.5 per cent of a vehicle's health a second, a second one adds half of that, more add nothing. A rocket, shell or bomb or steady heavy fire stops the work for 3 seconds.
- The computer's riflemen put an ammo box down when a player or an engineer beside them is short of something.
- The computer's medics go to the hurt, and hurt soldiers go to a medkit nearby. Its engineers use rockets on vehicles and groups, and damaged vehicles wait a moment for an engineer who is close.

## Vehicles

On the whole floor, every room an army starts in has a war factory on the floor and an airport up on the furniture, each with a flag of its own beside it: the airstrips lie on the big bed, the sofa bed, the weight bench and the sofa. The storage room has a war factory and the bathroom an airport. All of them belong to nobody at the start, so an army has to take a building's flag before it gets vehicles. A building works for whoever holds its flag and starts its clock again when it changes hands.

- Every minute each building sends out one random vehicle that its army still lacks. An army has at most 2 jeeps, 1 tank, 1 APC, 3 fighters, 1 bomber and 1 paratrooper transport. More buildings mean faster replacement, not higher limits.
- You can take any vehicle yourself on the deploy screen, from a building your army holds. If the army already has all of that type, a random one that the computer drives makes room, at no cost.
- Losing a vehicle costs reinforcements: jeep 6, fighter 8, APC 10, bomber and transport 12, tank 16. A soldier costs 1; each army has 1600.
- Vehicles take flags on the floor, in the shower and, over the wide cardboard ramp, on the low table. The airports on the furniture are for soldiers only: a brick stands on the ramps.
- The APC brings a squad of five every 60 seconds, the transport one every 30 seconds, on parachutes. These soldiers do not come back and cost nothing.
- Rockets, shells and bombs hurt everything. Against vehicles a tank's shell and a rocket count three times and a bomb four times, so about four shells, four rockets or three bombs destroy a tank or an APC, and two of any of them a jeep. Rockets do the same damage as shells, whoever fires them; the computer's engineers take turns, so a vehicle gets one of theirs every 15 seconds at most. Rifles and machine guns do little to armour and some damage to jeeps and planes. Your own shots, rockets and grenades do much more to vehicles than those of the computer's soldiers. A plane that touches a wall is turned away and loses a little health.

## Controls

| Input | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint, jump |
| Mouse, left, right | Aim, fire, zoom |
| 1 2 3 or wheel | Weapons and tools of your class |
| R, G, F, M | Reload, grenade, call squad, mute |
| E | Enter or leave a vehicle; bail out of a plane |
| In a jeep, tank or APC | WASD drives, the mouse aims, left fires, right zooms (tank: machine gun), F lets the APC's squad out |
| In a plane | The mouse steers, W and S change speed, A and D turn, Space climbs, Shift dives, left fires or drops a bomb, F drops the squad |
| Deploy map: Z X V | Rifleman, medic, engineer |
| Deploy map: 1 to 6 | Take a vehicle; the same key again picks another building |
| Deploy map: mouse, arrows, a flag's letter, 0; Enter or Space | Pick a flag or the base; go in |
| Esc | Pause; leave the battle to change level |

## Code

- `js/levels/index.js` level list for the menu; `js/levels/<id>.js` one room each: layout, flags, spawns, lighting
- `js/levels/attic/` the attic in parts: `shell.js` the empty room and the view, `light.js` its baked daylight and red light strips, `window-side.js` and `tv-side.js` the furniture, `craft.js` helpers for upholstery, tubes, cloth and mouldings, `prints.js` every drawing used as a texture (all drawn in code), `toys.js` the plush and the gamepads; `battle.js` flags, spawns, ramps, cover and the robot vacuum
- `js/levels/floor.js` the whole floor: a list of rooms and doorways. `js/levels/floor/` has one file or set of files per room, `common.js` for shared parts, `battle.js` for flags and bases and `toys.js` for ramps and cover. `js/levels/attic/room.js` is the attic room as one of them
- `js/rooms.js` levels made of rooms: walls and doorways in the collision field, which rooms are in sight, lamplight per room
- `js/teams.js` the four armies: colours, shapes, names
- `js/kit.js` geometry builder and the layered height field used for all collision (ground plus up to six raised slabs per cell, so soldiers can go under a table and stand on it)
- `js/stage.js` builds a level into a scene and frees it again
- `js/nav.js` walk graph with a node per walkable surface, and precomputed routes to each flag, plus ways off surfaces no ramp serves
- `js/classes.js` soldier classes and the numbers of all weapons and tools
- `js/game.js` rules, AI, medkits and repairs, and the robot vacuum
- `js/map.js` the minimap and the picture for the deploy screen; `js/deploy.js` the deploy screen
- `js/vehicles/` vehicles and their buildings: `specs.js` speeds, armour, weapons, limits and costs; `fleet.js` production, damage, squads; `drive.js` and `ground.js` driving; `sky.js` and `air.js` flying; `cockpit.js` the player's controls and camera; `bases.js` puts the buildings into a level; `models.js`, `modelkit.js` and `model-*.js` the shapes
- `js/main.js` input, camera, HUD, level selection and render loop
- `js/shadows.js` the sun's shadow map in two halves: things that stand still are drawn once, things that move every frame
- `js/quality.js` picture setting Auto, High or Low (pause menu): Auto lowers the resolution while frames stay slow and raises it again
- `js/warmup.js` sends a new level to the graphics card before the match starts, so that nothing stutters later
- `js/soldiers.js`, `js/fx.js`, `js/audio.js` models, particles, synthesised sound
- `vendor/` three.js r180 (MIT)

Add `?debug` to the URL to expose `window.__game`: `load(id)`, `routes()`, `sites()` (what is wrong with the sites of war factories and airports), `freeCam({ position, lookAt, fov })` in metres, `hideSoldiers`, `hideProps`, `hideHud`.
