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

/**
 * The creature is built on a 4 x 3 board. Every creature lists its parts in this
 * order, so the first part is the head and the last part is the back foot.
 */
export const CREATURE_SLOTS = [
  { col: 0, row: 1 }, // head
  { col: 1, row: 1 }, // front body
  { col: 2, row: 1 }, // back body
  { col: 3, row: 1 }, // tail
  { col: 1, row: 2 }, // front leg
  { col: 2, row: 2 }, // back leg
  { col: 1, row: 0 }, // left extra, above the front body
  { col: 2, row: 0 }, // right extra, above the back body
  { col: 0, row: 0 }, // crest, above the head
  { col: 3, row: 0 }, // far extra, above the tail
  { col: 0, row: 2 }, // front extra, below the head
  { col: 3, row: 2 }, // back extra, below the tail
] as const

/** One body part. Keep the hint short: it sits next to a small drawing canvas. */
export type CreaturePart = {
  name: string
  hint: string
}

export type Creature = {
  name: string
  emoji: string
  prompt: string
  parts: CreaturePart[]
}

/** The room votes for one of these. Every creature has a part for each of the 12 slots. */
export const CREATURES: Creature[] = [
  {
    name: 'Dinosaur',
    emoji: '🦖',
    prompt: 'A tall dinosaur with a heavy tail and a big appetite.',
    parts: [
      { name: 'Head', hint: 'A big jaw, one eye and small teeth.' },
      { name: 'Chest', hint: 'A barrel chest with small scales.' },
      { name: 'Belly', hint: 'A round belly and a thick back.' },
      { name: 'Tail', hint: 'Thick at the base, then long.' },
      { name: 'Front leg', hint: 'Short and sturdy, with three toes.' },
      { name: 'Back leg', hint: 'Big and stompy, with claws.' },
      { name: 'Back plate', hint: 'A hard plate on the back.' },
      { name: 'Spine plate', hint: 'A second plate, a little smaller.' },
      { name: 'Head crest', hint: 'A small crown of horns.' },
      { name: 'Tail spikes', hint: 'Sharp spikes at the end of the tail.' },
      { name: 'Tiny arm', hint: 'A very small arm with two fingers.' },
      { name: 'Hind claw', hint: 'One more foot with a big claw.' },
    ],
  },
  {
    name: 'Dragon',
    emoji: '🐉',
    prompt: 'A dragon with wide wings and a tail that curls to the right.',
    parts: [
      { name: 'Head', hint: 'A long snout, two horns and a smoky breath.' },
      { name: 'Chest', hint: 'A strong chest with hard scales.' },
      { name: 'Belly', hint: 'A round belly with big scales.' },
      { name: 'Tail', hint: 'A long tail that curls to the right.' },
      { name: 'Front claw', hint: 'A claw with three sharp fingers.' },
      { name: 'Back claw', hint: 'A heavy foot with three claws.' },
      { name: 'Left wing', hint: 'One wing of skin and bone.' },
      { name: 'Right wing', hint: 'A second wing, with a torn edge.' },
      { name: 'Crown', hint: 'A crown of horns above the head.' },
      { name: 'Tail spade', hint: 'A spade at the end of the tail.' },
      { name: 'Front arm', hint: 'A short arm with one claw.' },
      { name: 'Hind foot', hint: 'One more foot, with a long claw.' },
    ],
  },
  {
    name: 'Robot',
    emoji: '🤖',
    prompt: 'A friendly robot with a rocket pack and two small drones.',
    parts: [
      { name: 'Head', hint: 'A square head with a visor and a small antenna.' },
      { name: 'Chest', hint: 'A chest panel with three buttons.' },
      { name: 'Belly', hint: 'A metal belly with a round hatch.' },
      { name: 'Rocket pack', hint: 'A rocket pack with two flames.' },
      { name: 'Left leg', hint: 'A leg with a hinge and a big boot.' },
      { name: 'Right leg', hint: 'A second leg, with a wheel.' },
      { name: 'Left drone', hint: 'A small drone that floats at the shoulder.' },
      { name: 'Right drone', hint: 'A second drone, with a blinking light.' },
      { name: 'Antenna', hint: 'A tall antenna with a red light.' },
      { name: 'Radar dish', hint: 'A radar dish on the back.' },
      { name: 'Left hand', hint: 'A claw hand with three fingers.' },
      { name: 'Right hand', hint: 'A second claw hand.' },
    ],
  },
  {
    name: 'Sea monster',
    emoji: '🐙',
    prompt: 'A deep sea monster, calm on top and busy below.',
    parts: [
      { name: 'Head', hint: 'A round head with big eyes and a fin.' },
      { name: 'Chest', hint: 'A chest with scales and a small fin.' },
      { name: 'Belly', hint: 'A soft belly with pale stripes.' },
      { name: 'Tail', hint: 'A long tail that curls left.' },
      { name: 'Front tentacle', hint: 'One tentacle with two suckers.' },
      { name: 'Back tentacle', hint: 'A second tentacle, a little shorter.' },
      { name: 'Left fin', hint: 'A side fin that looks like a wave.' },
      { name: 'Right fin', hint: 'A second side fin.' },
      { name: 'Top fin', hint: 'A big fin above the head.' },
      { name: 'Tail fin', hint: 'A wide fin at the end of the tail.' },
      { name: 'Front curl', hint: 'One more short tentacle.' },
      { name: 'Back curl', hint: 'A last tentacle, with a curl.' },
    ],
  },
]

