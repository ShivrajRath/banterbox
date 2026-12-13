import type { ThemeId } from './lib/themes'

export type AvatarId =
  | 'fox'
  | 'cat'
  | 'robot'
  | 'alien'
  | 'ghost'
  | 'panda'
  | 'frog'
  | 'penguin'
  | 'ninja'
  | 'octopus'
  | 'bee'
  | 'dino'

export type Profile = {
  name: string
  avatar: AvatarId
  color: string
}

export type GameId = 'trivia' | 'draw' | 'emoji'

export type Phase = 'LOBBY' | 'INTRO' | 'INPUT' | 'REVEAL' | 'SCOREBOARD'

export type Player = {
  id: string
  name: string
  avatar: AvatarId
  color: string
  joinedAt: number
  score: number
  isBot: boolean
}

/** 1 = easy, 2 = medium, 3 = hard. Later rounds draw from higher levels. */
export type DifficultyLevel = 1 | 2 | 3

export type TriviaQuestion = {
  category: string
  question: string
  choices: string[]
  answer: number
  /** How hard the question is. Defaults to 2 when it is missing. */
  level?: DifficultyLevel
  /** A public image path, for picture rounds. */
  image?: string
  /** A short fact shown with the answer. */
  note?: string
}

export type TriviaState = {
  participants: string[]
  questionIndex: number
  usedQuestions: number[]
  /** The four choices in the order shown on screen. */
  choices: string[]
  /** Index of the correct choice inside `choices`. */
  answer: number
  answers: Record<string, number>
  answeredAt: Record<string, number>
  /** Set at the reveal so every screen shows the same speed bonus. */
  fastestId: string | null
  /** Points won in this round, for the live scoreboard. */
  roundPoints: Record<string, number>
}

export type DrawWord = {
  word: string
  category: string
  /** How hard the word is to draw. Defaults to 2 when it is missing. */
  level?: DifficultyLevel
}

export type DrawnStroke = {
  id: string
  color: string
  width: number
  /** Flat list of points: "x y x y ...", inside a 1000 x 700 canvas. */
  path: string
}

export type GuessEntry = {
  text: string
  correct: boolean
  at: number
}

export type DrawState = {
  participants: string[]
  drawerId: string
  wordIndex: number
  usedWords: number[]
  strokes: DrawnStroke[]
  /** Total stored points. The host uses this to keep the room state small. */
  ink: number
  guesses: Record<string, GuessEntry>
  correctIds: string[]
  roundPoints: Record<string, number>
}

export type EmojiRiddle = {
  question: string
  emojis: string
  answer: string
  /** Other spellings that count as correct. */
  accept?: string[]
  /** How hard the riddle is. Defaults to 2 when it is missing. */
  level?: DifficultyLevel
  /** A sample shown on the intro screen. It never comes up in a real round. */
  demo?: boolean
}

export type EmojiState = {
  participants: string[]
  riddleIndex: number
  usedRiddles: number[]
  guesses: Record<string, GuessEntry>
  correctIds: string[]
  roundPoints: Record<string, number>
}

export type LogEntry = {
  id: string
  text: string
  at: number
  tone: 'info' | 'good' | 'note'
}

export type PartyState = {
  v: number
  hostId: string
  roomCode: string
  theme: ThemeId
  createdAt: number
  updatedAt: number
  timerSeconds: number
  rounds: number
  players: Player[]
  scoreMemory: Record<string, number>
  gameId: GameId | null
  phase: Phase
  round: number
  phaseStartedAt: number
  deadline: number | null
  /** Players who confirmed they read the intro. Bots count as ready. */
  ready: string[]
  log: LogEntry[]
  trivia: TriviaState | null
  draw: DrawState | null
  emoji: EmojiState | null
}

export type PartyAction =
  | { type: 'start'; gameId: GameId }
  | { type: 'setTheme'; theme: ThemeId }
  | { type: 'begin' }
  | { type: 'introReady' }
  | { type: 'skip' }
  | { type: 'nextRound' }
  | { type: 'lobby' }
  | { type: 'addBots' }
  | { type: 'removeBots' }
  | { type: 'config'; timerSeconds: number; rounds: number }
  | { type: 'triviaAnswer'; choice: number }
  | { type: 'drawStroke'; stroke: DrawnStroke }
  | { type: 'drawUndo' }
  | { type: 'drawClear' }
  | { type: 'drawGuess'; text: string }
  | { type: 'emojiGuess'; text: string }
