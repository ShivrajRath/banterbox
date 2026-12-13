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
  icon: 'help' | 'pencil' | 'smile' | 'gift' | 'split' | 'book' | 'palette' | 'music'
  /** Collaborative games run one shared session and keep no scores. */
  coop?: boolean
  /** Games that run rounds but keep no scoreboard. */
  noScores?: boolean
  /** Overrides the lobby round chip when the game sets its own pace. */
  pace?: string
}

export const GAMES: GameMeta[] = [
  {
    id: 'trivia',
    name: 'Quiz Rush',
    tagline: 'Four answers. One shot. Live scores.',
    rules: 'Everyone answers the same multiple-choice question. Some rounds show a picture of a famous place.',
    players: '2–12 players',
    minutes: '5–10 min',
    accent: '#FBBF24',
    minPlayers: 2,
    icon: 'help',
  },
  {
    id: 'draw',
    name: 'Doodle Dash',
    tagline: 'One player draws. Everyone else guesses.',
    rules: 'The drawer gets a secret word and draws it on a shared canvas. Guessers type answers to score.',
    players: '2–12 players',
    minutes: '8–12 min',
    accent: '#38BDF8',
    minPlayers: 2,
    icon: 'pencil',
  },
  {
    id: 'emoji',
    name: 'Emoji Riddle',
    tagline: 'Read the emojis. Type the answer. Beat the room.',
    rules: 'A few emojis and a short question. Type the answer before everyone else does.',
    players: '2–12 players',
    minutes: '5–10 min',
    accent: '#34D399',
    minPlayers: 2,
    icon: 'smile',
  },
  {
    id: 'gift',
    name: 'Secret Gift',
    tagline: 'One player hides the gift they would keep. The room guesses which.',
    rules: 'One player picks the gift they would keep for themselves, in secret. Everyone else guesses which one they chose, then the room sees who read them best.',
    players: '2–12 players',
    minutes: '5–8 min',
    accent: '#EF4444',
    minPlayers: 2,
    icon: 'gift',
  },
  {
    id: 'split',
    name: 'Split Decision',
    tagline: 'Two choices. One room. Pick a side.',
    rules: 'A category and two opposite choices. Everyone picks in private, then the room sees the split and can switch sides.',
    players: '2–12 players',
    minutes: '5–8 min',
    accent: '#F43F5E',
    minPlayers: 2,
    icon: 'split',
    noScores: true,
    pace: '8–10 rounds',
  },
  {
    id: 'folded',
    name: 'Folded Tales',
    tagline: 'One story. One sentence each. No peeking.',
    rules: 'Everyone adds one sentence, but you only see the line written before yours. The whole tale unrolls at the end.',
    players: '3–12 players',
    minutes: '5–8 min',
    accent: '#F472B6',
    minPlayers: 3,
    icon: 'book',
    coop: true,
  },
  {
    id: 'mural',
    name: 'Patchwork Panorama',
    tagline: 'One hidden tile each. One accidental masterpiece.',
    rules: 'Everyone paints one tile of a big scene. You only see a thin strip of your neighbors, so the edges have to meet.',
    players: '2–12 players',
    minutes: '2–3 min',
    accent: '#FB923C',
    minPlayers: 2,
    icon: 'palette',
    coop: true,
  },
  {
    id: 'beat',
    name: 'BeatWeave',
    tagline: 'A live loop station where no note can clash.',
    rules: 'Each player owns one layer of a 16-step groove. Every note sits in C major pentatonic, so the room cannot play a wrong note.',
    players: '1–12 players',
    minutes: '2 min',
    accent: '#A78BFA',
    minPlayers: 1,
    icon: 'music',
    coop: true,
  },
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game])) as Record<GameId, GameMeta>

/** Shown on the intro screen and in the "How to play" panel before a round starts. */
export const HOW_TO_PLAY: Record<GameId, string[]> = {
  trivia: [
    'One question with four answers. Everyone picks one, and the picks stay secret until the reveal.',
    'A correct answer scores 10 points.',
    'The fastest correct answer scores 5 more.',
    'Some rounds show a picture of a famous place. Guess the country.',
    'Each question gives you 20 seconds, and the questions are the trickier ones.',
  ],
  draw: [
    'One player is the drawer. They see a secret word, everyone else sees the category and the number of letters.',
    'The drawer draws on the shared canvas with a mouse or a finger.',
    'Guessers type an answer. A correct guess scores 10 points, and the drawer scores 5.',
    'The round ends when every guesser is correct, or when the timer runs out.',
    'Every player draws once, so the game lasts as many rounds as the room has players.',
    'Guessers get 90 seconds per word, and the words are the tricky ones.',
  ],
  emoji: [
    'A few emojis and a short question appear, like 🚢🧊💔 and “Name the movie”.',
    'Everyone types the answer as fast as they can.',
    'A correct answer scores 10 points.',
    'The first correct answer scores 5 more. You can keep trying until the timer ends.',
    'You get 90 seconds to type, and the riddles are the tricky ones.',
  ],
  gift: [
    'Each round, one player is the gift picker. They get six gifts and pick the one they would keep for themselves, in secret.',
    'The picker has 30 seconds to choose. Then the room gets 40 seconds to guess.',
    'Everyone else locks in one guess. A correct guess scores 10 points.',
    'The picker scores 5 points for each player who guesses right, so keep a gift the room can read.',
    'The picker role goes round the room, so every player gets a turn.',
    'The reveal shows every gift and every guess, so you can see how the room reads each other.',
  ],
  split: [
    'The host picks a prompt deck and a length of 8 or 10 rapid rounds. Anyone can add one room prompt before round one.',
    'Each round shows a category and two opposite choices. Everyone picks a side in private.',
    'You get two flame tokens per game. Mark a pick as the hill you will die on, and the room sees the flame at the reveal.',
    'When everyone has picked, or the 15-second clock ends, a split bar shows the exact room percentages and places every avatar on its side.',
    'The room then gets a callout: a deadlock, a lone wolf, or a rare unanimous round. During those 18 seconds, tap the other card to switch sides.',
    'Nobody wins. After the last round the room gets one Team Vibe Card with the unanimous peaks, the closest split, the team contrarian and the team twin.',
  ],
  folded: [
    'The room picks a genre, then gets an opening line for the story.',
    'Players take turns in a random order. On your turn you see only the sentence right before yours.',
    'Write one sentence, 140 characters at most. You get 60 seconds, and whatever you typed is sent when the clock ends.',
    'A short nudge tells you what the story needs: raise the stakes, add a complication, push to a climax, or close it.',
    'At 8 or more players the room splits into two tales, so nobody waits long.',
    'At the end the curtain lifts and the whole story plays out, sentence by sentence. Give hearts to your favorite lines, or have it read aloud.',
  ],
  mural: [
    'The room gets a wide scene prompt. Each player paints one tile of the panorama.',
    'Use the chunky marker, the paint bucket and the stamp shelf. No drawing talent needed.',
    'You cannot see the other tiles. You only see a thin strip along each shared edge, so you can continue what your neighbors started.',
    'The 60-second timer ends the painting, then every tile flies together into the team poster.',
    'Download the poster as a PNG and share the masterpiece.',
  ],
  beat: [
    'The room shares a 16-step loop. Every player owns one layer: drums, bass, keys, lead or wild FX.',
    'Tap the blocks in your grid to switch beats on and off. Everyone hears your changes live.',
    'Everything is locked to C major pentatonic (C, D, E, G, A), so no combination can clash.',
    'After 90 seconds the mix locks. The room hears a short mastered encore with a visualizer.',
    'Then the album cover is ready, with every player listed as a band member.',
  ],
}
