// The sides. A level says how many take part (`teams`, two unless it says otherwise); the player picks one of them in the menu, green (0) at first.
// Every side has its own shape as well as its own colour, on flags, map and score.
export const TEAMS = [
  { key: 'green', name: 'Green', plastic: 0x3f7a2c, flag: 0x4f9a37, hud: '#7fd05a', dot: '#a6f07c', shape: 'circle', names: ['Sprue', 'Flash', 'Moss', 'Pickle', 'Basil', 'Fern', 'Lime', 'Olive', 'Clover', 'Sage', 'Kiwi', 'Mint'] },
  { key: 'tan', name: 'Tan', plastic: 0xc79a58, flag: 0xd6a860, hud: '#f0bd66', dot: '#ff9b2e', shape: 'square', names: ['Biscuit', 'Dusty', 'Toffee', 'Crumb', 'Latte', 'Sandy', 'Waffle', 'Peanut', 'Caramel', 'Cork', 'Mustard', 'Rusk'] },
  { key: 'blue', name: 'Blue', plastic: 0x2a5cc4, flag: 0x3f78e0, hud: '#74b4ff', dot: '#6fb0ff', shape: 'shield', names: ['Denim', 'Splash', 'Cobalt', 'Berry', 'Inky', 'Marlin', 'Indigo', 'Frost', 'Plum', 'Lagoon', 'Slate', 'Comet'] },
  { key: 'red', name: 'Red', plastic: 0xc02a1e, flag: 0xd8392a, hud: '#ff7a66', dot: '#ff5f4a', shape: 'diamond', names: ['Brick', 'Ketchup', 'Chili', 'Ember', 'Cherry', 'Rusty', 'Tomato', 'Paprika', 'Radish', 'Ruby', 'Beet', 'Salsa'] },
];
/** Level texts name the player's army as {me} and, where only two take part, the other one as {foe}. */
export const fill = (text, me) => text.replace('{me}', TEAMS[me].name).replace('{foe}', TEAMS[me ? 0 : 1].name);
/** Nobody's. */
export const NEUTRAL = { key: 'none', name: 'Nobody', flag: 0xe9e6dc, hud: '#f4f1e6', shape: 'ring' };
export const teamOf = i => TEAMS[i] ?? NEUTRAL;

/** Outline of a side's shape around x, y as a path on a 2D canvas. */
export function shapePath(g, shape, x, y, r) {
  g.beginPath(); const p = pts => { pts.forEach(([a, b], i) => i ? g.lineTo(x + a * r, y + b * r) : g.moveTo(x + a * r, y + b * r)); g.closePath(); };
  if (shape === 'square') p([[-.92, -.92], [.92, -.92], [.92, .92], [-.92, .92]]); else if (shape === 'shield') p([[-1, -.9], [1, -.9], [1, .1], [0, 1.2], [-1, .1]]); else if (shape === 'diamond') p([[0, -1.28], [1.28, 0], [0, 1.28], [-1.28, 0]]); else g.arc(x, y, r, 0, 7);
}
