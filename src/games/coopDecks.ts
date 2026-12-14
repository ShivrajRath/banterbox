/** Content for the three collaborative games. */

export type StoryGenre = {
  name: string
  emoji: string
  accent: string
  seeds: string[]
}

export const STORY_GENRES: StoryGenre[] = [
  {
    name: 'Sci-Fi Office Disaster',
    emoji: '🛸',
    accent: '#38BDF8',
    seeds: [
      'Nobody expected the quarterly budget spreadsheet to grow legs and lock the conference room door.',
      'The office printer asked for a raise at 9:02 a.m., and by lunch it had taken the whole floor hostage.',
      'On Monday the break-room kettle became sentient, and it wanted a corner office with a view.',
    ],
  },
  {
    name: 'Medieval Baking Competition',
    emoji: '🥧',
    accent: '#FBBF24',
    seeds: [
      'The royal bake-off began with a trumpet fanfare and ended with a dragon sneezing on the showstopper.',
      "Sir Geoffrey's sourdough rose so high it cracked the castle ceiling, and the king demanded a slice.",
      'Nobody told the peasants that the prize was a golden whisk, and now the whole village was kneading.',
    ],
  },
  {
    name: 'Haunted Cruise Ship',
    emoji: '🚢',
    accent: '#A78BFA',
    seeds: [
      'The captain announced that the midnight buffet would be served, as always, by the ghost in cabin 4.',
      "On the third night at sea, the ship's piano began playing a song nobody had booked.",
      'The lifeboat drill went well until the lifeboat introduced itself.',
    ],
  },
  {
    name: 'Suburban Alien Invasion',
    emoji: '👽',
    accent: '#A3E635',
    seeds: [
      "The aliens landed politely on the Hendersons' lawn and asked to borrow a cup of sugar.",
      'By Tuesday the whole cul-de-sac had been fitted with antennas, and the homeowners association was furious.',
      'The spacecraft in the driveway was blocking the mailbox, and the postman was not impressed.',
    ],
  },
  {
    name: 'Noir Dinner Party',
    emoji: '🕵️',
    accent: '#FB7185',
    seeds: [
      "The soup was cold, the host was missing, and the chandelier was wearing someone else's hat.",
      'Detective Marlowe arrived at eight, and by quarter past, the only thing everyone agreed on was that the butler knew too much.',
      'There were six guests, five alibis, and one very suspicious dessert cart.',
    ],
  },
  {
    name: 'Jurassic School Trip',
    emoji: '🦕',
    accent: '#FB923C',
    seeds: [
      "The permission slip said 'museum', but the bus had just parked inside a very active volcano.",
      'Miss Perkins counted thirty-two children twice, and the dinosaur counted them once, hungrily.',
      'The field trip was going well until the gift shop started roaring.',
    ],
  },
]

export const STORY_NUDGES = {
  early: 'Raise the stakes',
  middle: 'Introduce an unexpected complication',
  climax: 'Push toward a climax',
  final: 'Deliver the closing line',
} as const

/** Used when a turn timer runs out and the writer has typed nothing. */
export const STORY_FALLBACKS = [
  'And then, without warning, everything changed at once.',
  'Nobody had planned for what happened next.',
  'That was when the situation stopped making sense.',
  'Somewhere nearby, a door slammed shut.',
  'It was at that exact moment that the lights went out.',
  'And, of course, it got worse from there.',
]

/** Demo bots pick from these, so a bot turn still moves the story forward. */
export const BOT_STORY_LINES: Record<'early' | 'middle' | 'climax' | 'final', string[]> = {
  early: [
    'A second alarm rang, louder than the first, and nobody knew where it was coming from.',
    'The room went quiet except for a faint humming that seemed to come from the walls.',
    'Someone suggested a cup of tea, which was the worst possible idea at that moment.',
    'Outside, the sky had turned a color that did not appear on any weather app.',
    'A small note appeared under the door, and it was addressed to everyone in the room.',
    'The leader of the group cleared their throat and said the one thing nobody wanted to hear.',
  ],
  middle: [
    'Then the lights flickered, and a stranger walked in wearing the missing uniform.',
    'A loud crash came from the kitchen, followed by an apologetic cough.',
    'Just as things calmed down, the floor began to move slowly to the left.',
    'The map on the wall folded itself in half and pointed somewhere new.',
    'A voice from the hallway shouted that they had found the other one.',
    'It turned out the machine had been switched on since breakfast, and nobody had noticed.',
  ],
  climax: [
    'Everything stopped when the doors opened and the real one walked in.',
    'With one deep breath, they grabbed the handle and pulled as hard as they could.',
    'The whole place tilted, and for a second nobody could tell which way was up.',
    'They raised the prize above their head and waited for the room to react.',
    'The countdown reached one, and everybody held on to something.',
    'At the last possible moment, a hand reached out and caught it.',
  ],
  final: [
    'In the end, they all agreed never to speak of the mop again.',
    'And that is how the office got its very own dragon, and a slightly better coffee machine.',
    'They walked home in silence, except for one person who would not stop humming the song.',
    'Nobody got the promotion, but the cake was excellent.',
    'The ship sailed on, and somewhere below deck, the piano started again.',
    'And they all lived loudly ever after, which was exactly what they wanted.',
  ],
}

export type StoryStage = 'early' | 'middle' | 'climax' | 'final'

/** The picture is split into a grid of pieces. One player gets one cell. */
export type MuralLayout = { cols: number; rows: number }

/** The grid a room of this size draws. Each piece is one 4:3 tile. */
const MURAL_LAYOUTS: MuralLayout[] = [
  { cols: 1, rows: 1 }, // 1 player
  { cols: 2, rows: 1 }, // 2
  { cols: 3, rows: 1 }, // 3
  { cols: 2, rows: 2 }, // 4
  { cols: 3, rows: 2 }, // 5
  { cols: 3, rows: 2 }, // 6
  { cols: 4, rows: 2 }, // 7
  { cols: 4, rows: 2 }, // 8
  { cols: 3, rows: 3 }, // 9
  { cols: 4, rows: 3 }, // 10
  { cols: 4, rows: 3 }, // 11
  { cols: 4, rows: 3 }, // 12
]

export function muralLayout(count: number): MuralLayout {
  const index = Math.max(0, Math.min(MURAL_LAYOUTS.length - 1, count - 1))
  return MURAL_LAYOUTS[index]
}

export type Creature = {
  name: string
  emoji: string
  prompt: string
}

/** The room votes for one of these. */
export const CREATURES: Creature[] = [
  {
    name: 'Dinosaur',
    emoji: '🦖',
    prompt: 'A tall dinosaur with a heavy tail and a big appetite.',
  },
  {
    name: 'Dragon',
    emoji: '🐉',
    prompt: 'A dragon with wide wings and a tail that curls to the right.',
  },
  {
    name: 'Robot',
    emoji: '🤖',
    prompt: 'A friendly robot with a rocket pack and two small drones.',
  },
  {
    name: 'Sea monster',
    emoji: '🐙',
    prompt: 'A deep sea monster, calm on top and busy below.',
  },
  {
    name: 'Cat',
    emoji: '🐈',
    prompt: 'A cat with a high tail and no interest in your plans.',
  },
  {
    name: 'Dog',
    emoji: '🐕',
    prompt: 'A happy dog with one ear up and a wagging tail.',
  },
  {
    name: 'Unicorn',
    emoji: '🦄',
    prompt: 'A unicorn with a golden horn and a rainbow tail.',
  },
  {
    name: 'Shark',
    emoji: '🦈',
    prompt: 'A shark with a wide grin and a big tail fin.',
  },
  {
    name: 'Squid',
    emoji: '🦑',
    prompt: 'A squid with two big eyes and many busy arms.',
  },
  {
    name: 'Alien',
    emoji: '👽',
    prompt: 'A small alien with a space suit and a floating orb.',
  },
  {
    name: 'Ghost',
    emoji: '👻',
    prompt: 'A friendly ghost with an old hat and a lantern.',
  },
  {
    name: 'Mermaid',
    emoji: '🧜',
    prompt: 'A mermaid with long hair and a scaled tail.',
  },
  {
    name: 'Wizard',
    emoji: '🧙',
    prompt: 'A wizard with a tall hat and a robe full of stars.',
  },
  {
    name: 'Knight',
    emoji: '⚔️',
    prompt: 'A knight in plate armour with a shield and a cape.',
  },
  {
    name: 'Butterfly',
    emoji: '🦋',
    prompt: 'A butterfly with wide wings and a fuzzy body.',
  },
  {
    name: 'Penguin',
    emoji: '🐧',
    prompt: 'A penguin in a woolly hat, on the way to the ice.',
  },
]

