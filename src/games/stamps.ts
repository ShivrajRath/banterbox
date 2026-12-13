/**
 * Pixel-art stamps for the mural game. Each stamp is a tiny grid of palette cells.
 * '.' means clear. Every other character is a key in STAMP_COLORS.
 */

export type MuralStamp = {
  id: string
  name: string
  w: number
  h: number
  /** Rows of single chars. art.length === h and every row length === w. */
  art: string[]
}

export const STAMP_COLORS: Record<string, string> = {
  k: '#0f172a', // ink
  w: '#f8fafc', // white
  r: '#ef4444', // red
  o: '#f97316', // orange
  y: '#eab308', // yellow
  g: '#22c55e', // green
  b: '#0ea5e9', // sky blue
  p: '#a855f7', // purple
  n: '#92400e', // brown
  s: '#fbbf24', // warm skin / gold
  c: '#14b8a6', // teal
}

export const STAMPS: MuralStamp[] = [
  { id: 'palm-tree', name: 'Palm Tree', w: 7, h: 7, art: [
    '.gg.gg.', 'ggggggg', '.ggggg.', '...n...',
    '...n...', '..nnn..', '..n.n..',
  ] },

  { id: 'ufo', name: 'UFO', w: 8, h: 7, art: [
    '...cc...', '..cccc..', '.kkkkkk.', 'kykykyky',
    '.kkkkkk.', '..c..c..', '...c....',
  ] },

  { id: 'coffee-mug', name: 'Coffee Mug', w: 8, h: 7, art: [
    '..w..w..', '..w..w..', '.wwwww..', '.wkkkw.w',
    '.wkkkw.w', '.wwwww.w', '.wwwww..',
  ] },

  { id: 'stick-figure', name: 'Stick Figure', w: 7, h: 7, art: [
    '...k...', '..kkk..', '...k...', '.kkkkk.',
    '...k...', '..k.k..', '.k...k.',
  ] },

  { id: 'ladder', name: 'Ladder', w: 7, h: 7, art: [
    '.n...n.', '.nnnnn.', '.n...n.', '.nnnnn.',
    '.n...n.', '.nnnnn.', '.n...n.',
  ] },

  { id: 'cat', name: 'Cat', w: 7, h: 7, art: [
    'k.....k', 'kk...kk', '.kkkkk.', '.kwkwk.',
    '.kkkkk.', '.kkkkk.', '..kkk..',
  ] },

  { id: 'dog', name: 'Dog', w: 8, h: 7, art: [
    '.nn..nn.', '.nnnnnn.', '.nwnnwn.', '.nnnnnn.',
    'nnnnnnnn', '.nnnnnn.', '..nnnn..',
  ] },

  { id: 'fish', name: 'Fish', w: 8, h: 7, art: [
    '...o....', '..ooo...', '.ooooo..', 'woooooo.',
    '.ooooo..', '..ooo...', '........',
  ] },

  { id: 'star', name: 'Star', w: 7, h: 7, art: [
    '...y...', '..yyy..', '.yyyyy.', 'yyyyyyy',
    '..yyy..', '.yy.yy.', 'y.....y',
  ] },

  { id: 'heart', name: 'Heart', w: 7, h: 7, art: [
    '.rr.rr.', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr',
    '.rrrrr.', '..rrr..', '...r...',
  ] },

  { id: 'cloud', name: 'Cloud', w: 8, h: 7, art: [
    '........', '..www...', '.wwwwww.', 'wwwwwwww',
    'wwwwwwww', '.wwwwww.', '........',
  ] },

  { id: 'sun', name: 'Sun', w: 7, h: 7, art: [
    'y..y..y', '.yyyyy.', '.yyyyy.', 'yyyoyyy',
    '.yyyyy.', '.yyyyy.', 'y..y..y',
  ] },

  { id: 'moon', name: 'Moon', w: 7, h: 7, art: [
    '..yyyy.', '.yyyy..', '.yyy...', '.yy....',
    '.yyy...', '.yyyy..', '..yyyy.',
  ] },

  { id: 'rocket', name: 'Rocket', w: 7, h: 7, art: [
    '...r...', '..rrr..', '..www..', '.wwbww.',
    '.wwbww.', '..www..', '..ooo..',
  ] },

  { id: 'house', name: 'House', w: 7, h: 7, art: [
    '...r...', '..rrr..', '.rrrrr.', 'rrrrrrr',
    '.wwwww.', '.wwnww.', '.wwnww.',
  ] },

  { id: 'cactus', name: 'Cactus', w: 7, h: 7, art: [
    '...g...', '.g.g...', '.g.g.g.', '.ggggg.',
    '...g.g.', '...g...', '...g...',
  ] },

  { id: 'flower', name: 'Flower', w: 7, h: 7, art: [
    '.p.p.p.', 'ppppppp', '.p.y.p.', 'ppyyypp',
    '.p.y.p.', 'ppppppp', '.p.p.p.',
  ] },

  { id: 'smiley', name: 'Smiley', w: 7, h: 7, art: [
    '.yyyyy.', 'yyyyyyy', 'yk.y.ky', 'yyyyyyy',
    'yk...ky', 'yykkkyy', '.yyyyy.',
  ] },

  { id: 'pizza', name: 'Pizza', w: 8, h: 7, art: [
    'yyyyyyyy', 'yyyyyyyy', '.yrryrr.', '.yryyrr.',
    '..yyyy..', '...yy...', '........',
  ] },

  { id: 'ice-cream', name: 'Ice Cream', w: 7, h: 7, art: [
    '..ppp..', '.ppppp.', '.ppppp.', '..ppp..',
    '.nn.nn.', '..nnn..', '...n...',
  ] },

  { id: 'sailboat', name: 'Sailboat', w: 8, h: 7, art: [
    '...w....', '...ww...', '...www..', '...wwww.',
    'nnnnnnnn', '.nnnnnn.', '........',
  ] },

  { id: 'car', name: 'Car', w: 8, h: 7, art: [
    '........', '..rrr...', '.rwwrr..', 'rrrrrrr.',
    'rrrrrrr.', '.k...k..', '........',
  ] },

  { id: 'mushroom', name: 'Mushroom', w: 7, h: 7, art: [
    '.rrrrr.', 'rrwwrrr', 'rrrrrrr', '..www..',
    '..www..', '..www..', '..www..',
  ] },

  { id: 'bird', name: 'Bird', w: 7, h: 7, art: [
    '..bbb..', '.bbbbb.', 'bbbbbkb', '.bbbbb.',
    '..bbb..', '...b...', '.......',
  ] },

  { id: 'wave', name: 'Wave', w: 8, h: 7, art: [
    '....cc..', '...cbbc.', '..cbbbbc', '.cbbbbbb',
    'cbbbbbbb', '........', '........',
  ] },

  { id: 'mountain', name: 'Mountain', w: 8, h: 7, art: [
    '...ww...', '..wwww..', '..wbbw..', '.bbbbbb.',
    'bbbbbbbb', '........', '........',
  ] },

  { id: 'ghost', name: 'Ghost', w: 7, h: 7, art: [
    '..www..', '.wwwww.', '.wwwww.', '.wkwkw.',
    '.wwwww.', '.wwwww.', '.w.w.w.',
  ] },

  { id: 'donut', name: 'Donut', w: 7, h: 7, art: [
    '.nnnnn.', 'nrrrrrn', 'nr...rn', 'nr...rn',
    'nr...rn', 'nrrrrrn', '.nnnnn.',
  ] },

  { id: 'balloon', name: 'Balloon', w: 7, h: 8, art: [
    '..rrr..', '.rrrrr.', 'rrrrrrr', 'rrrrrrr',
    '.rrrrr.', '..rrr..', '...k...', '...k...',
  ] },

  { id: 'crown', name: 'Crown', w: 7, h: 7, art: [
    '.y...y.', '.yy.yy.', '.yyyyy.', '.yyyyy.',
    'yyyyyyy', '.yyyyy.', '.......',
  ] },

  { id: 'umbrella', name: 'Umbrella', w: 7, h: 8, art: [
    '..rrr..', '.rrrrr.', 'rrrrrrr', 'rrrrrrr',
    '...n...', '...n...', '...n...', '..nn...',
  ] },

  { id: 'snowman', name: 'Snowman', w: 7, h: 8, art: [
    '..www..', '.wwwww.', '.wkwkw.', '..www..',
    '.wwwww.', 'wwwkwww', 'wwwwwww', '.wwwww.',
  ] },
]
