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
  icon: 'radio' | 'rocket' | 'search' | 'smile' | 'gavel' | 'help' | 'shuffle' | 'bomb' | 'brain'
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
  {
    id: 'trivia',
    name: 'Trivia Night',
    tagline: 'One question, four answers, zero hiding.',
    rules: 'Everyone answers the same multiple-choice question. Correct answers score, and speed wins more.',
    players: '2–12 players',
    minutes: '5–10 min',
    accent: '#F472B6',
    minPlayers: 2,
    icon: 'help',
  },
  {
    id: 'thisorthat',
    name: 'This or That',
    tagline: 'Two options. One room. No fence-sitting.',
    rules: 'Pick one of two options. The side with more votes scores, and the winner faces a new challenger.',
    players: '2–12 players',
    minutes: '5 min',
    accent: '#FB923C',
    minPlayers: 2,
    icon: 'shuffle',
  },
  {
    id: 'wordbomb',
    name: 'Word Bomb',
    tagline: 'Type fast. The fuse is shorter than you think.',
    rules: 'Everyone gets the same two letters and races to type one word that contains them.',
    players: '2–12 players',
    minutes: '5–8 min',
    accent: '#A3E635',
    minPlayers: 2,
    icon: 'bomb',
  },
  {
    id: 'thinkalike',
    name: 'Think Alike',
    tagline: 'Answer the way the room will.',
    rules: 'A prompt appears. Everyone writes one short answer and hopes the room thinks the same way.',
    players: '3–12 players',
    minutes: '8 min',
    accent: '#60A5FA',
    minPlayers: 3,
    icon: 'brain',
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
  trivia: [
    'One question with four answers. Everyone picks one, and nobody sees the picks yet.',
    'A correct answer scores 3 points.',
    'The fastest correct answer scores 2 more.',
    'The reveal shows the right answer and how the room voted.',
  ],
  thisorthat: [
    'Each round shows two options, like Coffee or Tea.',
    'Everyone votes for one side. The votes stay secret until the reveal.',
    'The side with more votes scores 2 points for everyone on it.',
    'On a tie, every voter scores 1 point and the first option stays.',
    'The winning option stays and meets a new challenger in the next round.',
  ],
  wordbomb: [
    'Each round shows two letters, like TH.',
    'Type one English word of 3–10 letters with those letters in that order, before the bomb goes off. For example: bath.',
    'A valid word scores 3 points.',
    'A word that nobody else found scores 2 more, and the longest word scores 2 more.',
    'The checker uses a built-in word list, so stick to common English words. Nonsense does not score, and the room sees every word at the reveal.',
  ],
  thinkalike: [
    'A prompt appears, like “Name a pizza topping.”',
    'Everyone writes one short answer and keeps it secret until the reveal.',
    'Answers that match are grouped together. Each match is worth 1 point, up to 3.',
    'An answer that nobody else gave scores nothing. Safe, but sad.',
  ],
}
