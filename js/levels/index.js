// The level list. This file is all the menu needs; a level's own module loads only when it is picked.
// sides and size: armies and soldiers in each, for the text on the start card (2 and 12 unless given). homes: the room each army starts in, in the order green, tan, blue, red.
// tickets: reinforcements of each army, unless the player or the admin of a server sets another number.
// vehicles: the start card names the key for them.
// draw(ctx, w, h) paints a stand-in thumbnail until the level has been loaded and photographed.
const LIST = [
  {
    id: 'bathroom', name: 'Bathroom', tagline: 'A flooded floor and a tub to hold.', tickets: 250,
    hint: 'Cardboard ramps lead up to the bathtub and the washing machine. Puddles slow you down.',
    load: () => import('./bathroom.js'),
    draw(g, w, h) {
      const r = rects(g, w, h); r('#c3cfd2', 0, 0, 1, .66); g.strokeStyle = '#a9b9be'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= 12; x++) { g.moveTo(x * w / 12, 0); g.lineTo(x * w / 12, h * .66); } for (let y = 0; y < 5; y++) { g.moveTo(0, y * h * .15); g.lineTo(w, y * h * .15); } g.stroke();
      r('#7d8b93', 0, .66, 1, .34); r('#a9c9e4', .42, .06, .16, .34); r('#f6f5f0', .04, .5, .36, .28); r('#dfe8ea', .07, .5, .3, .05); r('#f6f5f0', .68, .36, .22, .44); disc(g, w * .79, h * .6, h * .13, '#4f7482'); r('#f3c02c', .47, .72, .09, .1); r('#9fd0e2', .44, .9, .2, .05);
    },
  },
  {
    id: 'attic', name: 'Attic room', tagline: 'Low roof, red lights, a loose vacuum.', tickets: 280,
    hint: 'Ramps and rulers lead up to the sofa, the television table and the desk. Mind the robot vacuum.',
    load: () => import('./attic.js'),
    draw(g, w, h) {
      const r = rects(g, w, h); r('#d9d5cd', 0, 0, 1, .72); r('#b3b8b4', 0, .72, 1, .28); g.fillStyle = '#b3a6a6'; g.beginPath(); g.moveTo(w * .62, 0); g.lineTo(w, 0); g.lineTo(w, h * .5); g.lineTo(w * .8, h * .5); g.fill();
      r('#f0f1ee', .1, .08, .14, .66); r('#dceaf0', .12, .12, .1, .3); r('#c0a85f', .12, .42, .1, .28); r('#f0f1ee', .27, .08, .2, .36); r('#dceaf0', .29, .12, .16, .2); r('#c0a85f', .29, .32, .16, .08); r('#deddd6', .28, .5, .22, .2); r('#b3ada3', 0, .7, .42, .2); r('#1b2137', .03, .62, .12, .12); r('#e6bd58', .17, .66, .12, .06); r('#cdb591', .6, .52, .4, .05); r('#cdb591', .88, .57, .1, .22); r('#1b1c1f', .66, .3, .17, .2); r('#3f8f5a', .675, .325, .14, .15); r('#e8e8ea', .87, .28, .07, .24); r('#1b1c1f', .5, .55, .1, .24);
      g.strokeStyle = '#ff2a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 3); g.lineTo(w * .62, 3); g.lineTo(w * .8, h * .5); g.stroke();
    },
  },
  {
    id: 'floor', name: 'Whole floor', tagline: 'Seven rooms, four armies, one hall.', sides: 4, size: 50, tickets: 1600, vehicles: true, homes: ['Orange room', 'Attic room', 'Gym room', 'Living room'],
    hint: 'Every army starts in its own room with one flag. The hall and three cable holes connect them.',
    load: () => import('./floor.js'),
    draw(g, w, h) {
      const r = rects(g, w, h); r('#20270f', 0, 0, 1, 1); r('#d08a4a', .3, .06, .26, .4); r('#b9b3a6', .3, .5, .42, .16); r('#8a4038', .06, .1, .21, .5); r('#33476e', .06, .7, .3, .26); r('#9aa29a', .39, .7, .17, .26); r('#9fc4cf', .59, .06, .22, .4); r('#c8ad7c', .74, .5, .2, .46);
    },
  },
];
const rects = (g, w, h) => (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

export const LEVELS = LIST;
/** What may be set for a match: bots in each army, and its reinforcements. */
export const BOTS = { min: 1, max: 50 }, TICKETS = { min: 10, max: 9999 };
/** Name and id for a level module to spread into itself, so they are written down once. */
export function card(id) { const { load, draw, sides, size, homes, vehicles, ...rest } = LIST.find(l => l.id === id); return { ...rest, ...sides && { teams: sides }, ...size && { teamSize: size } }; }
