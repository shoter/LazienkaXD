# How the hosted version works

The server runs the real game, the files in `js/`, without drawing it. Browsers send what the player does and show what the server says. There is no second set of rules to keep in step.

## Parts

| File | What it does |
| --- | --- |
| `server/main.js` | HTTPS on two ports (page, game), files from memory, sockets, limits, threads of the rooms |
| `server/room.js` | One room in a worker thread: clock, joining, leaving, end of a match |
| `server/host.js` | `Host extends Game`: many players instead of one, lag compensation, records effects |
| `server/wire.js` | Writes the snapshot of each client |
| `server/headless.js` | Lets the modules in `js/` run in Node |
| `server/certificate.js`, `config.js`, `files.js`, `names.js` | Certificate, settings, page and headers, clean names and chat |
| `js/net/protocol.js` | Message layouts, used by both sides |
| `js/net/mirror.js` | `Mirror extends Game`: shows snapshots, predicts the own soldier. `Hands extends Control`: sends moves |
| `js/net/client.js`, `css/online.css` | Connection, lobby, names, list of players, chat |

The server puts `<meta id="online">` into the page it sends. `js/main.js` loads `js/net/` only when that is there, so GitHub Pages never asks for it.

## Time

- The server steps 30 times a second and sends a snapshot every second step. A machine that is too slow makes the battle slower, not wrong.
- Clients show the battle 80 to 400 ms in the past, usually about 100: one and a third snapshot intervals plus the jitter of the last four seconds. Soldiers and vehicles move between two snapshots.
- The own soldier or vehicle runs ahead. Every move has a number; a snapshot says which one it includes. The client starts from the server's state, repeats the moves that are still on their way, and glides to the result. `js/control.js` holds this code for both sides.
- While a plane rolls or a vehicle leaves its hall, the client does not predict.
- A shot of a player is checked against where enemies were on that player's screen, at most 0.35 s back. Rockets, shells and bombs are not moved back in time.

## Messages

JSON for rare things: join, deploy, chat, welcome, list of players, end and start of a match. Bytes for the rest. A WebSocket keeps order and loses nothing, so a snapshot holds the differences from the last one sent to that client, and nothing is confirmed.

- Places are in 1/32 unit (1.6 mm of the room), soldiers' angles in 1/256 turn, vehicles' in 1/65536.
- Anything nearer than 60 units, or in view and nearer than 170, comes with every snapshot; the rest with every third.
- Effects and sounds are events with a place, sent to those near enough. A player's own shots are not sent back: they were shown already.
- A move has its length in ms, keys, view, one action and, while shooting, the aimed point: 8 to 14 bytes.

## Rooms

A room opens when the first player joins (0.2 to 6 s), stands still when the last one leaves, and closes after one minute, which gives its memory back. A player takes over a fallen computer soldier if there is one. After a lost connection the client tries again for about 30 s; the server remembers army and score for 45 s. An army that is out hands its players to the side with the fewest. Four minutes without any input free the place.

An admin's new game (`POST /admin` with the password, a room, bots and tickets) closes the thread of the room and opens another. Its players get `move` and join again by themselves, because the number of places decides how soldiers are numbered. Bots fill an army up to the number set; places beyond that (`benched` in `js/game.js`) stay empty until a player takes them. A client that joins with another number of places than the room has is told to ask again.

## Protection

- Only listed files are served, from memory, by exact name. Strict content policy, no framing, no foreign origins on the socket: only the page on the other port of the same host.
- Every message is checked for size, type and range; three bad ones end the connection. Messages, bytes, chat, joins, password guesses, page requests and connections are limited, most of them per address.
- Moves carry no positions. The server gives each player as much time as has really passed, and keeps rate of fire, ammunition, cooldowns and damage itself.
- Names and chat are cleaned on the server and shown as text, never as HTML.
- In Docker: not root, no capabilities, read-only file system apart from `/data`, memory and process limits, low processor priority.

What it does not prevent: programs that aim for a player, and a changed client that shows enemies behind walls. Positions of all soldiers are sent, because the map and the sounds need them.

## Changes in the game's own files

`js/control.js` is new: keys and mouse of the player's soldier, moved out of `main.js`. `main.js` picks `Mirror` and `Hands` where the page is marked, and gets a few hooks (`arrived`, `refused`, `again`, `dropped`, `drafted`). In `game.js` and `vehicles/fleet.js`, waving flags, refilling and moving doors became methods of their own (`wave`, `restock`, `stir`) so that they can be replaced.

A new kind of soldier state, vehicle or effect needs a look at `server/wire.js` and `js/net/mirror.js`, which must read exactly what the other writes. New weapons, classes, levels, sounds and effects travel by themselves.
