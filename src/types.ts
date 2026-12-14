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

export type GameId = 'trivia' | 'draw' | 'emoji' | 'gift' | 'split' | 'folded' | 'mural' | 'dossier'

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

/** 1 = easy, 2 = medium, 3 = hard. The scored games use level 2 and 3 cards. */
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
  /** Set at the reveal so every screen shows the same fastest answer. */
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

export type GiftState = {
  participants: string[]
  giverId: string
  /** Indexes into GIFTS, in the order shown on screen. Six options per round. */
  optionIds: number[]
  /** Gift indexes used in earlier rounds, so a game does not repeat a gift. */
  usedOptions: number[]
  /** Index inside `optionIds`. Null while the giver is still choosing. */
  choice: number | null
  /** Player id to a guess, as an index inside `optionIds`. One guess per player. */
  guesses: Record<string, number>
  /** Points won in this round, for the live scoreboard. */
  roundPoints: Record<string, number>
}

export type FoldedThread = {
  /** One full rotation of writers. The tale plays this order twice. */
  order: string[]
  /** The seed sentence at index 0, then one written line per turn. */
  lines: string[]
  /** Author id for every line. The seed line has an empty author. */
  authors: string[]
}

export type FoldedReaction = {
  id: string
  emoji: string
  by: string
  at: number
}

export type FoldedState = {
  participants: string[]
  genreIndex: number
  /** Player id to genre index, cast during the setup screen. */
  votes: Record<string, number>
  /** Opening sentence per thread. */
  seeds: string[]
  threads: FoldedThread[]
  /** Next writer index per thread, from 0 to order.length * 2. */
  step: number[]
  /** "thread:line" keys for lines the room gave a heart. */
  hearts: string[]
  reactions: FoldedReaction[]
}

export type MuralState = {
  participants: string[]
  /** The creature the room builds. See CREATURES in games/coopDecks.ts. */
  subjectIndex: number
  /** Player id to creature index, cast during the intro. */
  votes: Record<string, number>
  /** Player id to cell index in the piece grid, dealt when the drawing starts. */
  assignments: Record<string, number>
  /** Encoded pencil strokes, keyed by player id. See games/muralInk.ts. */
  tiles: Record<string, string>
  done: string[]
}

export type DossierFact = {
  text: string
  /** The player who wrote it. Empty for a ghost fact. */
  authorId: string
}

export type DossierState = {
  participants: string[]
  /** The room writes its facts first, then matches them to teammates. */
  stage: 'WRITE' | 'LINK'
  /** The host can add one deck fact to a room of fewer than five players. */
  ghost: boolean
  /** Fact text per player, while the room is writing. Cleared when the facts lock. */
  submissions: Record<string, string>
  /** Shuffled facts. The author stays hidden until the reveal reaches that fact. */
  facts: DossierFact[]
  /** Per player: an author id to the fact index that player linked the author to. */
  links: Record<string, Record<string, number>>
  revealIndex: number
  revealStep: 'MAP' | 'TRUTH'
  /** Points won in this round, for the live scoreboard. */
  roundPoints: Record<string, number>
}

export type SplitSide = 'A' | 'B'

export type SplitCallout = 'normal' | 'deadlock' | 'lone' | 'unanimous'

export type SplitPromptPair = {
  category: string
  a: string
  b: string
}

export type SplitCustomPrompt = SplitPromptPair & {
  /** The player who wrote it, so one prompt per player stays easy to enforce. */
  by: string
}

export type SplitRoundResult = SplitPromptPair & {
  /** Final side per player when the round closed. */
  picks: Record<string, SplitSide>
  callout: SplitCallout
}

export type SplitState = {
  participants: string[]
  deckIndex: number
  /** The host picks 8 or 10 rounds for the whole session. */
  rounds: number
  /** Prompt indexes already used from the chosen deck. */
  used: number[]
  /** Room prompts already played, by index in `customPrompts`. */
  usedCustom: number[]
  /** The prompt on screen right now. */
  current: SplitPromptPair
  /** True when the current prompt came from a player, not the deck. */
  fromRoom: boolean
  picks: Record<string, SplitSide>
  /** Players who marked this round as the hill they will die on. */
  flames: string[]
  /** Flame tokens left per player. Two at the start of the game. */
  tokensLeft: Record<string, number>
  callout: SplitCallout
  /** The players the room looks at after the reveal. */
  spotlight: string[]
  /** One entry per finished round, kept for the Team Vibe Card. */
  history: SplitRoundResult[]
  customPrompts: SplitCustomPrompt[]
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
  log: LogEntry[]
  trivia: TriviaState | null
  draw: DrawState | null
  emoji: EmojiState | null
  gift: GiftState | null
  split: SplitState | null
  folded: FoldedState | null
  mural: MuralState | null
  dossier: DossierState | null
}

export type PartyAction =
  | { type: 'start'; gameId: GameId }
  | { type: 'begin' }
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
  | { type: 'giftPick'; choice: number }
  | { type: 'giftGuess'; choice: number }
  | { type: 'splitDeck'; deck: number }
  | { type: 'splitRounds'; rounds: number }
  | { type: 'splitChoice'; side: SplitSide }
  | { type: 'splitFlame' }
  | { type: 'splitCustom'; text: string }
  | { type: 'replay' }
  | { type: 'foldedVote'; genre: number }
  | { type: 'foldedSpin' }
  | { type: 'foldedSubmit'; text: string }
  | { type: 'foldedReact'; emoji: string }
  | { type: 'foldedHeart'; thread: number; line: number }
  | { type: 'muralVote'; subject: number }
  | { type: 'muralTile'; tile: string }
  | { type: 'muralDone' }
  | { type: 'dossierGhost'; on: boolean }
  | { type: 'dossierSubmit'; text: string }
  | { type: 'dossierLink'; authorId: string; fact: number }
  | { type: 'dossierUnlink'; authorId: string }
