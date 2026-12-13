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
  icon: 'help' | 'pencil' | 'smile'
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
]

export const GAME_BY_ID = Object.fromEntries(GAMES.map((game) => [game.id, game])) as Record<GameId, GameMeta>

/** Shown on the intro screen and in the "How to play" panel before a round starts. */
export const HOW_TO_PLAY: Record<GameId, string[]> = {
  trivia: [
    'One question with four answers. Everyone picks one, and the picks stay secret until the reveal.',
    'A correct answer scores 10 points.',
    'The fastest correct answer scores 5 more.',
    'Some rounds show a picture of a famous place. Guess the country.',
    'Rounds get harder: later questions are trickier and the clock is shorter.',
  ],
  draw: [
    'One player is the drawer. They see a secret word, everyone else sees the category and the number of letters.',
    'The drawer draws on the shared canvas with a mouse or a finger.',
    'Guessers type an answer. A correct guess scores 10 points, and the drawer scores 5.',
    'The round ends when every guesser is correct, or when the timer runs out.',
    'With demo bots, you draw and they guess. With two or more humans, the drawer rotates each round.',
    'Rounds get harder: later words are trickier and the clock is shorter.',
  ],
  emoji: [
    'A few emojis and a short question appear, like 🚢🧊💔 and “Name the movie”.',
    'Everyone types the answer as fast as they can.',
    'A correct answer scores 10 points.',
    'The first correct answer scores 5 more. You can keep trying until the timer ends.',
    'Rounds get harder: the riddles get trickier and the clock is shorter.',
  ],
}
