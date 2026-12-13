import type { GameId } from '../types'

export type GameMeta = {
  id: GameId
  name: string
  tagline: string
  rules: string
  players: string
  minutes: string
  accent: string
  minPlayers: number
  icon: 'radio' | 'rocket' | 'search' | 'smile' | 'gavel'
}

export const GAMES: GameMeta[] = [
  {
    id: 'spectrum',
    name: 'Spectrum Sync',
    tagline: 'Everyone sees the same spectrum. One person sees the secret spot.',
    rules: 'A clue giver hides a target on a spectrum. Everyone else locks in a slider guess.',
    players: '2–12 players',
    minutes: '8 min',
    accent: '#FBBF24',
    minPlayers: 2,
    icon: 'radio',
  },
  {
    id: 'pitch',
    name: 'Pitch Imperfect',
    tagline: 'Terrible briefs. Serious funding. Zero shame.',
    rules: 'Pick a cursed product-and-constraint pair and pitch it in one sentence, then award badges.',
    players: '3–12 players',
    minutes: '10 min',
    accent: '#FB7185',
    minPlayers: 3,
    icon: 'rocket',
  },
  {
    id: 'alibi',
    name: 'Alibi Detective',
    tagline: 'One of you was never at the scene.',
    rules: 'Survivors share a secret passphrase. The impostor must bluff. Discuss, then vote.',
    players: '3–12 players',
    minutes: '10 min',
    accent: '#A78BFA',
    minPlayers: 3,
    icon: 'search',
  },
  {
    id: 'telephone',
    name: 'Emoji Telephone',
    tagline: 'A sentence goes in. A beautiful mess comes out.',
    rules: 'Write a phrase, translate a phrase into 4–6 emojis, then guess someone else’s emojis.',
    players: '3–12 players',
    minutes: '12 min',
    accent: '#38BDF8',
    minPlayers: 3,
    icon: 'smile',
  },
  {
    id: 'auction',
    name: 'Hot Take Auction',
    tagline: 'Read the room. Bet the room. Regret the room.',
    rules: 'Vote secretly, predict the agree percentage, and wager tokens on the closest read.',
    players: '2–12 players',
    minutes: '8 min',
    accent: '#34D399',
    minPlayers: 2,
    icon: 'gavel',
  },
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game])) as Record<GameId, GameMeta>

/** Shown on the intro screen and in the "How to play" panel before a round starts. */
export const HOW_TO_PLAY: Record<GameId, string[]> = {
  spectrum: [
    'One clue giver sees a secret target on a 0–100 spectrum.',
    'They give a one-line clue. Everyone else slides to the target and locks in.',
    'Within ±5: 4 points. Within ±12: 2 points. Guesses within 3 of each other earn a +1 Twin Mind bonus.',
    'The clue giver earns +1 for every bullseye, up to +4.',
  ],
  pitch: [
    'Each player gets two random product-and-constraint briefs.',
    'Pick one and write a one-sentence startup pitch before the timer ends.',
    'Pitches are anonymous. Award Most Fundable, Most Unhinged, and Secretly Useful to three different pitches.',
    'Every badge is worth 2 points. The authors are revealed with the tally.',
  ],
  alibi: [
    'Survivors see a secret three-word passphrase. The impostor does not.',
    'Write a one-sentence alibi. Survivors should weave the passphrase into theirs.',
    'Read your alibi aloud, discuss, then vote for a suspect. Do not vote for yourself.',
    'A caught impostor gives each correct voter +3. An impostor who evades scores +6, and correct voters still get +1.',
  ],
  telephone: [
    'Step 1: write a funny, specific phrase.',
    'Step 2: translate someone else’s phrase into 4–6 emojis only.',
    'Step 3: decode a third player’s emoji string into an English guess.',
    'The reveal shows every chain. Star your favourite. Every star gives each member of that chain +1.',
  ],
  auction: [
    'Everyone starts with 100 tokens.',
    'Each round, secretly choose AGREE or DISAGREE on the hot take.',
    'Predict what percentage of the room will agree, then bet 10, 25, or 50 tokens.',
    'Within ±5% of the real number doubles your bet. An exact hit triples it. A miss loses the stake.',
    'Under 10 tokens at the start of a round? The house tops you back up to 10.',
  ],
}
