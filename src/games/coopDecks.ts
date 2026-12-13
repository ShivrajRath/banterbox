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
    'Outside, the sky had turned a colour that did not appear on any weather app.',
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

export type BeatLane = {
  id: string
  name: string
  short: string
  rows: number[]
  rowNames: string[]
  accent: string
}

/** One lane per player. Rows map into the 11-row pattern the audio engine plays. */
export const BEAT_LANES: BeatLane[] = [
  {
    id: 'perc',
    name: 'Percussion',
    short: 'Drums',
    rows: [0, 1, 2, 3],
    rowNames: ['Kick', 'Snare', 'Hi-hat', 'Cowbell'],
    accent: '#FB7185',
  },
  {
    id: 'bass',
    name: 'Bassline',
    short: 'Bass',
    rows: [4],
    rowNames: ['Warm bass'],
    accent: '#38BDF8',
  },
  {
    id: 'keys',
    name: 'Chords / Keys',
    short: 'Keys',
    rows: [5],
    rowNames: ['Electric piano'],
    accent: '#FBBF24',
  },
  {
    id: 'lead',
    name: 'Lead Melody',
    short: 'Lead',
    rows: [6],
    rowNames: ['Marimba'],
    accent: '#34D399',
  },
  {
    id: 'fx',
    name: 'Wildcard FX',
    short: 'FX',
    rows: [7, 8, 9, 10],
    rowNames: ['Scratch', 'Laser', 'Applause', 'Meow'],
    accent: '#A78BFA',
  },
]

export const BEAT_ROW_LABELS = BEAT_LANES.flatMap((lane) => lane.rowNames)

export function laneRows(lane: number): number[] {
  return BEAT_LANES[lane]?.rows ?? []
}

export function laneForRow(row: number): number {
  return BEAT_LANES.findIndex((lane) => lane.rows.includes(row))
}

export type MuralTheme = {
  name: string
  emoji: string
  prompt: string
  accent: string
}

export const MURAL_THEMES: MuralTheme[] = [
  {
    name: 'Chaotic Alien Beach Resort',
    emoji: '🏖️',
    prompt: 'A chaotic alien beach resort. Palm trees, UFOs, questionable cocktails.',
    accent: '#38BDF8',
  },
  {
    name: 'Dream Futuristic Headquarters',
    emoji: '🏙️',
    prompt: 'Our dream futuristic headquarters, with ladders to nowhere and too many coffee mugs.',
    accent: '#A78BFA',
  },
  {
    name: 'Tiny Island Civilization',
    emoji: '🏝️',
    prompt: 'A tiny island civilization. Boats, huts, and one very important coconut.',
    accent: '#34D399',
  },
  {
    name: 'Moonbase Birthday Party',
    emoji: '🎂',
    prompt: 'A birthday party on the moon, where the balloons are the size of buses.',
    accent: '#FBBF24',
  },
  {
    name: 'Underwater Night Market',
    emoji: '🐙',
    prompt: 'An underwater night market lit by glowing fish and questionable seaweed snacks.',
    accent: '#F472B6',
  },
  {
    name: 'Dragon-Run Bakery',
    emoji: '🐉',
    prompt: 'A bakery run entirely by dragons. The croissants are perfect. The floor is not.',
    accent: '#FB923C',
  },
]

export const BAND_NAMES = [
  'The C-Major Collective',
  'Pentatonic Panic',
  'The Loop Peddlers',
  'Sixteen Steps to Glory',
  'The Distant Cowbells',
  'Cabin Pressure',
  'The Accidental Choir',
  'Mild Peril',
  'The Basement Frequencies',
  'Everyone Is a Drummer',
  'The Soft Clash',
  'Slightly Sharp',
]

export const ALBUM_TITLES = [
  'Live from the Group Chat',
  'One Take, No Regrets',
  'The Lost Rehearsal',
  'Volume One of One',
  'Recorded in a Browser',
  'Platinum in Our Hearts',
]
