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

export type GameId =
  | 'spectrum'
  | 'pitch'
  | 'alibi'
  | 'telephone'
  | 'auction'
  | 'trivia'
  | 'thisorthat'
  | 'wordbomb'
  | 'thinkalike'

export type Phase = 'LOBBY' | 'INTRO' | 'INPUT' | 'VOTE' | 'GUESS' | 'REVEAL' | 'SCOREBOARD'

export type Player = {
  id: string
  name: string
  avatar: AvatarId
  color: string
  joinedAt: number
  score: number
  isBot: boolean
}

export type SpectrumPair = {
  id: number
  left: string
  right: string
}

export type SpectrumResult = {
  playerId: string
  guess: number
  distance: number
  base: number
  twin: number
  total: number
}

export type SpectrumState = {
  pairIndex: number
  target: number
  clueGiverId: string
  participants: string[]
  clue: string
  guesses: Record<string, number>
  results: SpectrumResult[] | null
  bonus: Record<string, number>
}

export type PitchOption = {
  product: string
  constraint: string
}

export type PitchSubmission = {
  optionIndex: number
  product: string
  constraint: string
  text: string
}

export type PitchBadge = 'fundable' | 'unhinged' | 'useful'

export type PitchBallot = {
  fundable: string
  unhinged: string
  useful: string
}

export type PitchAward = {
  playerId: string
  badges: PitchBadge[]
  points: number
}

export type PitchState = {
  participants: string[]
  options: Record<string, PitchOption[]>
  usedProducts: number[]
  usedConstraints: number[]
  submissions: Record<string, PitchSubmission>
  order: string[]
  ballots: Record<string, PitchBallot>
  awards: PitchAward[] | null
}

export type AlibiCard = {
  id: number
  scenario: string
  passphrase: string
}

export type AlibiVoteResult = {
  suspectId: string
  votes: number
  caught: boolean
  points: number
}

export type AlibiState = {
  card: AlibiCard
  participants: string[]
  impostors: string[]
  alibis: Record<string, string>
  votes: Record<string, string>
  results: AlibiVoteResult[] | null
}

export type PhoneStep = 1 | 2 | 3

export type TelephoneChain = {
  id: string
  authorId: string
  translatorId: string
  guesserId: string
  phrase: string
  emojis: string
  guess: string
}

export type TelephoneState = {
  participants: string[]
  chains: TelephoneChain[]
  step: PhoneStep
  stars: Record<string, string>
  starred: Record<string, number> | null
}

export type AuctionStance = 'agree' | 'disagree'

export type AuctionBet = {
  stance: AuctionStance
  percent: number
  bet: number
}

export type AuctionPayout = {
  playerId: string
  delta: number
  hit: 'triple' | 'double' | 'miss'
  distance: number
}

export type AuctionResult = {
  agree: number
  disagree: number
  total: number
  percent: number
  payouts: AuctionPayout[]
}

export type AuctionState = {
  takeIndex: number
  usedTakes: number[]
  participants: string[]
  bets: Record<string, AuctionBet>
  result: AuctionResult | null
  stipend: Record<string, number>
}

export type TriviaQuestion = {
  category: string
  question: string
  choices: string[]
  answer: number
}

export type TriviaState = {
  participants: string[]
  questionIndex: number
  usedQuestions: number[]
  answers: Record<string, number>
  answeredAt: Record<string, number>
  /** Set at the reveal so the screen and the score agree on the speed bonus. */
  fastestId: string | null
}

export type ThisOrThatOption = {
  label: string
  emoji: string
}

export type ThisOrThatResult = {
  a: number
  b: number
  winner: 0 | 1 | null
  tie: boolean
}

export type ThisOrThatState = {
  participants: string[]
  pair: [number, number]
  used: number[]
  votes: Record<string, 0 | 1>
  result: ThisOrThatResult | null
}

export type WordBombResult = {
  playerId: string
  word: string
  valid: boolean
  unique: boolean
  longest: boolean
  points: number
}

export type WordBombState = {
  participants: string[]
  combo: string
  usedCombos: string[]
  words: Record<string, string>
  results: WordBombResult[] | null
}

export type ThinkAlikePrompt = {
  prompt: string
  answers: string[]
}

export type ThinkAlikeGroup = {
  key: string
  label: string
  members: string[]
  points: number
}

export type ThinkAlikeState = {
  participants: string[]
  promptIndex: number
  usedPrompts: number[]
  answers: Record<string, string>
  groups: ThinkAlikeGroup[] | null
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
  spectrum: SpectrumState | null
  pitch: PitchState | null
  alibi: AlibiState | null
  telephone: TelephoneState | null
  auction: AuctionState | null
  trivia: TriviaState | null
  thisOrThat: ThisOrThatState | null
  wordBomb: WordBombState | null
  thinkAlike: ThinkAlikeState | null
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
  | { type: 'spectrumClue'; text: string }
  | { type: 'spectrumGuess'; value: number }
  | { type: 'pitchSubmit'; optionIndex: number; text: string }
  | { type: 'pitchBallot'; ballot: PitchBallot }
  | { type: 'alibiSubmit'; text: string }
  | { type: 'alibiVote'; suspectId: string }
  | { type: 'phonePhrase'; text: string }
  | { type: 'phoneEmoji'; emojis: string }
  | { type: 'phoneGuess'; text: string }
  | { type: 'phoneStar'; chainId: string }
  | { type: 'auctionBet'; stance: AuctionStance; percent: number; bet: number }
  | { type: 'triviaAnswer'; choice: number }
  | { type: 'thisOrThatVote'; side: 0 | 1 }
  | { type: 'wordBombWord'; text: string }
  | { type: 'thinkAlikeAnswer'; text: string }
