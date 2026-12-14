import type {
  DifficultyLevel,
  DossierFact,
  DossierState,
  DrawState,
  DrawnStroke,
  EmojiState,
  FoldedState,
  FoldedThread,
  GameId,
  GiftState,
  GuessEntry,
  PartyAction,
  PartyState,
  Phase,
  MuralState,
  Player,
  Profile,
  SplitCallout,
  SplitPromptPair,
  SplitRoundResult,
  SplitSide,
  SplitState,
  TriviaState,
} from '../types'
import { DRAW_WORDS, EMOJI_RIDDLES, TRIVIA_QUESTIONS } from './decks'
import { GIFTS, GIFT_OPTIONS_PER_ROUND } from './giftDecks'
import { DOSSIER_FACT_MAX, DOSSIER_GHOST_FACTS, DOSSIER_GHOST_MAX_PLAYERS } from './dossierDecks'
import {
  SPLIT_CUSTOM_MAX,
  SPLIT_DECKS,
  SPLIT_DEFAULT_ROUNDS,
  SPLIT_FLAME_TOKENS,
  parseSplitPrompt,
} from './splitDecks'
import { AVATARS, COLORS, pick, shuffle } from '../lib/utils'
import {
  DEFAULT_ROUNDS,
  DEFAULT_TIMER_SECONDS,
  DOSSIER_BANTER_SECONDS,
  DOSSIER_LINK_SECONDS,
  DOSSIER_TRUTH_SECONDS,
  DOSSIER_WRITE_SECONDS,
  GIFT_GUESS_SECONDS,
  GIFT_PICK_SECONDS,
  GIFT_REVEAL_SECONDS,
  MURAL_SECONDS,
  phaseSecondsFor,
  PHASE_TIMER_OPTIONS,
  SCOREBOARD_SECONDS,
  SPLIT_BANTER_SECONDS,
  SPLIT_PICK_SECONDS,
  STORY_AUTO_GRACE_MS,
  STORY_TURN_SECONDS,
  type PhaseTimerSeconds,
} from './timers'
import {
  BOT_STORY_LINES,
  CREATURES,
  STORY_FALLBACKS,
  STORY_GENRES,
  STORY_NUDGES,
  type StoryStage,
} from './coopDecks'
import { EMPTY_INK, botInk, isInkPayload } from './muralInk'

export const MAX_PLAYERS = 12

/** Keep the synced room state under Trystero's 64 KB state limit. */
export const MAX_INK_POINTS = 2200
const MAX_STROKES = 250
const INTRO_EARLY_ADVANCE_MS = 2600

/** Fast answers score more: full points at the start of the clock, down to half at the end. */
export const FAST_POINTS = 15
export const SLOW_POINTS = 5
export const DRAWER_POINTS = 5
export const GIFT_CORRECT_POINTS = 10
export const GIFT_GIVER_POINTS = 5
export const DOSSIER_EAGLE_POINTS = 100
export const DOSSIER_MYSTERY_POINTS = 150

/** Points for a correct answer at `elapsedMs` into a round of `windowMs`. */
export function speedPointsFor(elapsedMs: number, windowMs: number): number {
  if (!Number.isFinite(windowMs) || windowMs <= 0) return FAST_POINTS
  const ratio = Math.min(1, Math.max(0, elapsedMs / windowMs))
  return Math.round(FAST_POINTS - (FAST_POINTS - SLOW_POINTS) * ratio)
}

function activeParticipants(state: PartyState): string[] {
  const ids = gameParticipants(state)
  return ids.filter((id) => state.players.some((p) => p.id === id))
}

export function gameParticipants(state: PartyState): string[] {
  switch (state.gameId) {
    case 'trivia':
      return state.trivia?.participants ?? []
    case 'draw':
      return state.draw?.participants ?? []
    case 'emoji':
      return state.emoji?.participants ?? []
    case 'gift':
      return state.gift?.participants ?? []
    case 'split':
      return state.split?.participants ?? []
    case 'folded':
      return state.folded?.participants ?? []
    case 'mural':
      return state.mural?.participants ?? []
    case 'dossier':
      return state.dossier?.participants ?? []
    default:
      return []
  }
}

/**
 * Add every player in the room to the running game, so a player who joins in the middle of
 * a round still gets an input. The lead player, a started tale and the round stay as they are.
 * Only the host calls this.
 */
export function syncParticipants(state: PartyState, now = Date.now()): PartyState {
  if (!state.gameId || state.phase === 'LOBBY') return state
  const present = state.players.map((player) => player.id)
  const fresh = (ids: string[]) => present.filter((id) => !ids.includes(id))
  let next = state

  if (state.trivia) {
    const extra = fresh(state.trivia.participants)
    if (extra.length) {
      next = { ...next, trivia: { ...state.trivia, participants: [...state.trivia.participants, ...extra] } }
    }
  }
  if (state.draw) {
    const extra = fresh(state.draw.participants)
    if (extra.length) {
      next = { ...next, draw: { ...state.draw, participants: [...state.draw.participants, ...extra] } }
    }
  }
  if (state.emoji) {
    const extra = fresh(state.emoji.participants)
    if (extra.length) {
      next = { ...next, emoji: { ...state.emoji, participants: [...state.emoji.participants, ...extra] } }
    }
  }
  if (state.gift) {
    const extra = fresh(state.gift.participants)
    if (extra.length) {
      next = { ...next, gift: { ...state.gift, participants: [...state.gift.participants, ...extra] } }
    }
  }
  if (state.split) {
    const extra = fresh(state.split.participants)
    if (extra.length) {
      const tokensLeft = { ...state.split.tokensLeft }
      for (const id of extra) tokensLeft[id] = SPLIT_FLAME_TOKENS
      next = {
        ...next,
        split: { ...state.split, participants: [...state.split.participants, ...extra], tokensLeft },
      }
    }
  }
  // A tale locks its writer order when it starts, so a late joiner waits for the next one.
  if (state.folded && state.phase === 'INTRO') {
    const extra = fresh(state.folded.participants)
    if (extra.length) {
      next = { ...next, folded: { ...state.folded, participants: [...state.folded.participants, ...extra] } }
    }
  }
  // The pieces are dealt when the drawing starts. A joiner during the intro still votes.
  if (state.mural && state.phase === 'INTRO') {
    const extra = fresh(state.mural.participants)
    if (extra.length) {
      next = {
        ...next,
        mural: { ...state.mural, participants: [...state.mural.participants, ...extra] },
      }
    }
  }
  // The facts lock when the writing ends, so only the writing stage takes new players.
  if (state.dossier && state.phase === 'INPUT' && state.dossier.stage === 'WRITE') {
    const extra = fresh(state.dossier.participants)
    if (extra.length) {
      next = {
        ...next,
        dossier: { ...state.dossier, participants: [...state.dossier.participants, ...extra] },
      }
    }
  }
  return next === state ? state : stamp(next, now)
}

/** The two collaborative games share one session and keep no scores. */
export function isCoopGame(game: GameId | null): boolean {
  return game === 'folded' || game === 'mural'
}

/** Games where one player takes the lead each round: the drawer and the gift picker. */
export function isLeadGame(game: GameId | null): boolean {
  return game === 'draw' || game === 'gift'
}

/**
 * The players who get a lead turn. Humans lead. Bots take a turn only when the room has
 * no humans, because a bot cannot draw.
 */
export function leadPlayerIds(players: Player[]): string[] {
  const humans = players.filter((player) => !player.isBot)
  return (humans.length ? humans : players).map((player) => player.id)
}

export function playerById(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function addLog(state: PartyState, text: string, tone: 'info' | 'good' | 'note', now: number): PartyState['log'] {
  const entry = {
    id: `${now}-${state.log.length}-${text.slice(0, 10).replace(/\s/g, '')}`,
    text,
    at: now,
    tone,
  }
  return [entry, ...state.log].slice(0, 8)
}

function stamp(state: PartyState, now: number): PartyState {
  return { ...state, updatedAt: now, v: state.v + 1 }
}

function enter(
  state: PartyState,
  phase: Phase,
  seconds: number | null,
  now: number,
  patch: Partial<PartyState> = {},
): PartyState {
  return stamp(
    {
      ...state,
      ...patch,
      phase,
      phaseStartedAt: now,
      deadline: seconds === null ? null : now + seconds * 1000,
    },
    now,
  )
}

function resetGameFields(state: PartyState): PartyState {
  return {
    ...state,
    trivia: null,
    draw: null,
    emoji: null,
    gift: null,
    split: null,
    folded: null,
    mural: null,
    dossier: null,
  }
}

export function createInitialState(
  hostId: string,
  roomCode: string,
  profile: Profile,
  now = Date.now(),
): PartyState {
  const host: Player = {
    id: hostId,
    name: profile.name,
    avatar: profile.avatar,
    color: profile.color,
    joinedAt: now,
    score: 0,
    isBot: false,
  }
  return {
    v: 1,
    hostId,
    roomCode,
    createdAt: now,
    updatedAt: now,
    timerSeconds: DEFAULT_TIMER_SECONDS,
    rounds: DEFAULT_ROUNDS,
    players: [host],
    scoreMemory: {},
    gameId: null,
    phase: 'LOBBY',
    round: 0,
    phaseStartedAt: now,
    deadline: null,
    log: [{ id: `${now}-welcome`, text: 'Party room opened. Invite the crew.', at: now, tone: 'good' }],
    trivia: null,
    draw: null,
    emoji: null,
    gift: null,
    split: null,
    folded: null,
    mural: null,
    dossier: null,
  }
}

/** Give a new player a face and color that no one else in the room uses, so the room is easy to read. */
function uniqueLook(state: PartyState, profile: Profile): Profile {
  const usedAvatars = new Set(state.players.map((player) => player.avatar))
  const usedColors = new Set(state.players.map((player) => player.color))
  const freeAvatars = AVATARS.filter((id) => !usedAvatars.has(id))
  const freeColors = COLORS.filter((hex) => !usedColors.has(hex))
  const avatar = usedAvatars.has(profile.avatar) && freeAvatars.length ? pick(freeAvatars) : profile.avatar
  const color = usedColors.has(profile.color) && freeColors.length ? pick(freeColors) : profile.color
  if (avatar === profile.avatar && color === profile.color) return profile
  return { ...profile, avatar, color }
}

export function upsertPlayer(
  state: PartyState,
  id: string,
  profile: Profile,
  now: number,
  isBot = false,
): PartyState {
  const existing = playerById(state, id)
  if (existing) {
    // Keep the face and color the room already gave this player, so no two players look alike.
    if (existing.name === profile.name) return state
    return stamp(
      {
        ...state,
        players: state.players.map((p) => (p.id === id ? { ...p, name: profile.name } : p)),
      },
      now,
    )
  }
  if (state.players.length >= MAX_PLAYERS) return state
  const look = uniqueLook(state, profile)
  const player: Player = {
    id,
    name: profile.name || 'Mystery Guest',
    avatar: look.avatar,
    color: look.color,
    joinedAt: now,
    score: state.scoreMemory[id] ?? 0,
    isBot,
  }
  // A player who joins during a game takes a place in the running round right away.
  return syncParticipants(
    stamp(
      {
        ...state,
        players: [...state.players, player],
        log: addLog(state, `${player.name} joined the party.`, 'good', now),
      },
      now,
    ),
    now,
  )
}

export function removePlayer(state: PartyState, id: string, now: number): PartyState {
  const player = playerById(state, id)
  if (!player) return state
  return stamp(
    {
      ...state,
      players: state.players.filter((p) => p.id !== id),
      scoreMemory: { ...state.scoreMemory, [id]: player.score },
      log: addLog(state, `${player.name} left the party.`, 'info', now),
    },
    now,
  )
}

export function makeHost(state: PartyState, hostId: string, now: number): PartyState {
  if (state.hostId === hostId) return state
  const host = playerById(state, hostId)
  return stamp(
    {
      ...state,
      hostId,
      log: addLog(state, `${host?.name ?? 'A player'} is now the host.`, 'note', now),
    },
    now,
  )
}

/** The scored games use the harder cards only. It falls back to the whole deck. */
function harderIndices(items: ReadonlyArray<{ level?: DifficultyLevel }>): number[] {
  const all = items.map((_, index) => index)
  const harder = all.filter((index) => (items[index].level ?? 2) >= 2)
  return harder.length ? harder : all
}

/** Pick an unused index from the pool. If every item is used, start the pool again. */
function drawIndex(pool: number[], used: number[]): { index: number; used: number[] } {
  if (!pool.length) return { index: 0, used }
  let base = used.filter((value) => pool.includes(value))
  let fresh = pool.filter((value) => !base.includes(value))
  if (!fresh.length) {
    base = []
    fresh = pool
  }
  const index = fresh[Math.floor(Math.random() * fresh.length)]
  return { index, used: [...base, index] }
}

function setupTrivia(state: PartyState, now: number, previous: number[]): PartyState {
  const participants = state.players.map((p) => p.id)
  const all = harderIndices(TRIVIA_QUESTIONS)
  const unused = all.filter((index) => !previous.includes(index))
  const base = unused.length ? unused : all
  const pictures = base.filter((index) => Boolean(TRIVIA_QUESTIONS[index].image))
  const words = base.filter((index) => !TRIVIA_QUESTIONS[index].image)
  // Every second round is a picture round when one is left.
  const pool = state.round % 2 === 0 && pictures.length ? pictures : words.length ? words : base
  const questionIndex = pool[Math.floor(Math.random() * pool.length)] ?? 0
  const question = TRIVIA_QUESTIONS[questionIndex]
  // Shuffle the choices each setup, so the right answer is not always in slot A.
  const order = shuffle(question.choices.map((_, index) => index))
  const trivia: TriviaState = {
    participants,
    questionIndex,
    usedQuestions: [...previous.filter((index) => index !== questionIndex), questionIndex],
    choices: order.map((index) => question.choices[index]),
    answer: order.indexOf(question.answer),
    answers: {},
    answeredAt: {},
    fastestId: null,
    roundPoints: {},
  }
  return {
    ...state,
    trivia,
    log: addLog(
      state,
      `Round ${state.round}: ${question.image ? 'a picture round is ready.' : 'the quiz question is ready.'}`,
      'info',
      now,
    ),
  }
}

function setupDraw(state: PartyState, now: number, previous: number[]): PartyState {
  const participants = state.players.map((p) => p.id)
  const humans = participants.filter((id) => !playerById(state, id)?.isBot)
  const pool = humans.length ? humans : participants
  const drawerId = pool[(state.round - 1) % Math.max(1, pool.length)] ?? participants[0] ?? ''
  const draw = drawIndex(harderIndices(DRAW_WORDS), previous)
  const drawState: DrawState = {
    participants,
    drawerId,
    wordIndex: draw.index,
    usedWords: draw.used,
    strokes: [],
    ink: 0,
    guesses: {},
    correctIds: [],
    roundPoints: {},
  }
  return {
    ...state,
    draw: drawState,
    log: addLog(
      state,
      `Round ${state.round}: ${playerById(state, drawerId)?.name ?? 'Someone'} is drawing.`,
      'info',
      now,
    ),
  }
}

function setupEmoji(state: PartyState, now: number, previous: number[]): PartyState {
  const participants = state.players.map((p) => p.id)
  // The demo riddle on the intro screen stays out of the real rounds.
  const pool = harderIndices(EMOJI_RIDDLES).filter((index) => !EMOJI_RIDDLES[index].demo)
  const draw = drawIndex(pool, previous)
  const emoji: EmojiState = {
    participants,
    riddleIndex: draw.index,
    usedRiddles: draw.used,
    guesses: {},
    correctIds: [],
    roundPoints: {},
  }
  return {
    ...state,
    emoji,
    log: addLog(state, `Round ${state.round}: the emoji riddle is ready.`, 'info', now),
  }
}

// ---------------------------------------------------------------- Secret Gift

function setupGift(state: PartyState, now: number, previous: number[]): PartyState {
  const participants = state.players.map((p) => p.id)
  // The picker role rotates through the humans. Bots pick only when every player is a bot.
  const humans = participants.filter((id) => !playerById(state, id)?.isBot)
  const pool = humans.length ? humans : participants
  const giverId = pool[(state.round - 1) % Math.max(1, pool.length)] ?? participants[0] ?? ''
  const used = previous.filter((index) => GIFTS[index])
  let fresh = GIFTS.map((_, index) => index).filter((index) => !used.includes(index))
  // A long game can run out of fresh gifts. Then the deck opens again for this round.
  if (fresh.length < GIFT_OPTIONS_PER_ROUND) fresh = GIFTS.map((_, index) => index)
  const optionIds = shuffle(fresh).slice(0, GIFT_OPTIONS_PER_ROUND)
  const gift: GiftState = {
    participants,
    giverId,
    optionIds,
    usedOptions: [...used.filter((index) => !optionIds.includes(index)), ...optionIds],
    choice: null,
    guesses: {},
    roundPoints: {},
  }
  return {
    ...state,
    gift,
    log: addLog(
      state,
      `Round ${state.round}: ${playerById(state, giverId)?.name ?? 'Someone'} is choosing a gift to keep.`,
      'info',
      now,
    ),
  }
}

// ---------------------------------------------------------------- Secret Dossier

/** The authors of the facts. A ghost fact has no author. */
export function dossierAuthors(st: DossierState): string[] {
  return st.facts.map((fact) => fact.authorId).filter((id) => Boolean(id))
}

/** The player a guesser linked to a fact. Empty means the fact was left for the ghost. */
export function dossierGuess(st: DossierState, guesserId: string, factIndex: number): string {
  const mine = st.links[guesserId]
  if (!mine) return ''
  for (const [authorId, index] of Object.entries(mine)) {
    if (index === factIndex) return authorId
  }
  return ''
}

/** The players a guesser has to place: everyone but themselves. */
export function dossierTargets(st: DossierState, guesserId: string): string[] {
  return dossierAuthors(st).filter((id) => id !== guesserId)
}

/** A board is done when every other author sits on one fact. */
export function dossierBoardComplete(st: DossierState, guesserId: string): boolean {
  const mine = st.links[guesserId] ?? {}
  const targets = dossierTargets(st, guesserId)
  return targets.length > 0 && targets.every((id) => mine[id] !== undefined)
}

/** The players who linked a fact to the right person. The author never counts on their own fact. */
export function dossierRightIds(st: DossierState, present: string[], factIndex: number): string[] {
  const fact = st.facts[factIndex]
  if (!fact) return []
  const guessers = present.filter((id) => id !== fact.authorId)
  if (fact.authorId) return guessers.filter((id) => st.links[id]?.[fact.authorId] === factIndex)
  // The ghost fact is the card left over, so only a full board can spot it.
  return guessers.filter((id) => dossierBoardComplete(st, id) && dossierGuess(st, id, factIndex) === '')
}

function setupDossier(state: PartyState): PartyState {
  const dossier: DossierState = {
    participants: state.players.map((p) => p.id),
    stage: 'WRITE',
    ghost: false,
    submissions: {},
    facts: [],
    links: {},
    revealIndex: 0,
    revealStep: 'MAP',
    roundPoints: {},
  }
  return { ...state, dossier }
}

/** Shuffle the facts, then open the deduction boards. */
function lockDossierFacts(state: PartyState, now: number): PartyState {
  const st = state.dossier
  if (!st) return finishScoreboard(state, now)
  const present = presentIds(state, st.participants)
  const facts: DossierFact[] = []
  for (const id of present) {
    const text = st.submissions[id]
    if (text) facts.push({ text, authorId: id })
  }
  if (!facts.length) return finishScoreboard(state, now)
  const list = shuffle(facts)
  // The ghost card keeps a small room from solving the last fact by elimination.
  if (st.ghost && present.length < DOSSIER_GHOST_MAX_PLAYERS) {
    list.push({ text: pick(DOSSIER_GHOST_FACTS), authorId: '' })
  }
  return enter(
    {
      ...state,
      dossier: { ...st, stage: 'LINK', facts: list, submissions: {}, links: {}, revealIndex: 0, revealStep: 'MAP' },
      log: addLog(state, `${list.length} facts are in. Match them to the room.`, 'good', now),
    },
    'INPUT',
    DOSSIER_LINK_SECONDS,
    now,
  )
}

function finishDossier(state: PartyState, now: number): PartyState {
  const st = state.dossier
  if (!st) return finishScoreboard(state, now)
  return enter(
    {
      ...state,
      dossier: { ...st, stage: 'LINK', revealIndex: 0, revealStep: 'MAP', roundPoints: {} },
      log: addLog(state, 'The boards are in. Fact #1 is up.', 'note', now),
    },
    'REVEAL',
    DOSSIER_BANTER_SECONDS,
    now,
  )
}

/** Drop the truth for the fact on screen, and pay the points for it. */
function revealDossierTruth(state: PartyState, now: number): PartyState {
  const st = state.dossier
  if (!st) return state
  const fact = st.facts[st.revealIndex]
  if (!fact) return state
  const present = presentIds(state, st.participants)
  const rightIds = dossierRightIds(st, present, st.revealIndex)
  const points: Record<string, number> = {}
  for (const id of rightIds) points[id] = DOSSIER_EAGLE_POINTS
  // A fact that fooled the room is worth more to the player who wrote it.
  if (fact.authorId && rightIds.length <= 1) {
    points[fact.authorId] = (points[fact.authorId] ?? 0) + DOSSIER_MYSTERY_POINTS
  }
  const roundPoints = { ...st.roundPoints }
  for (const [id, value] of Object.entries(points)) roundPoints[id] = (roundPoints[id] ?? 0) + value
  const next = addPoints({ ...state, dossier: { ...st, revealStep: 'TRUTH', roundPoints } }, points)
  const authorName = fact.authorId ? playerById(next, fact.authorId)?.name : null
  const readers = Math.max(0, present.length - 1)
  return enter(
    {
      ...next,
      log: addLog(
        next,
        authorName
          ? `Fact #${st.revealIndex + 1} was ${authorName}. ${rightIds.length} of ${readers} read it.`
          : `Fact #${st.revealIndex + 1} was the ghost. ${rightIds.length} spotted it.`,
        'note',
        now,
      ),
    },
    'REVEAL',
    DOSSIER_TRUTH_SECONDS,
    now,
  )
}

// ---------------------------------------------------------------- collaborative games

const STORY_REACTIONS = ['👀', '😱', '😂', '🔥']
const STORY_LINE_MAX = 140

function presentIds(state: PartyState, ids: string[]): string[] {
  return ids.filter((id) => state.players.some((p) => p.id === id))
}

// ---------------------------------------------------------------- Split Decision

const SPLIT_HISTORY_MAX = 20

/** Split Decision sets its own length, so the lobby round count does not apply. */
export function totalRounds(state: PartyState): number {
  // One dossier per game: every fact gets its own moment at the reveal.
  if (state.gameId === 'dossier') return 1
  if (state.gameId === 'split' && state.split) return Math.max(1, state.split.rounds)
  // Doodle Dash and Secret Gift give every lead player one turn, so the room sets the length.
  if (isLeadGame(state.gameId)) return Math.max(1, leadPlayerIds(state.players).length)
  return state.rounds
}

/** The live room split. Everyone who has not picked stays off the bar. */
export function splitTally(state: PartyState): {
  a: number
  b: number
  total: number
  percentA: number
  percentB: number
} {
  const empty = { a: 0, b: 0, total: 0, percentA: 50, percentB: 50 }
  const st = state.split
  if (!st) return empty
  let a = 0
  let b = 0
  for (const id of presentIds(state, st.participants)) {
    const side = st.picks[id]
    if (side === 'A') a += 1
    if (side === 'B') b += 1
  }
  const total = a + b
  if (!total) return empty
  const percentA = Math.round((a / total) * 100)
  return { a, b, total, percentA, percentB: 100 - percentA }
}

/** A deadlock sits within 10 points of an even split. */
function splitCalloutFor(a: number, b: number, total: number): SplitCallout {
  if (total >= 2 && (a === 0 || b === 0)) return 'unanimous'
  if (total >= 3 && (a === 1 || b === 1)) return 'lone'
  if (total >= 2 && Math.abs(a - b) <= total * 0.1) return 'deadlock'
  return 'normal'
}

export function createSplitState(state: PartyState): SplitState {
  const participants = state.players.map((p) => p.id)
  const tokensLeft: Record<string, number> = {}
  for (const id of participants) tokensLeft[id] = SPLIT_FLAME_TOKENS
  return {
    participants,
    deckIndex: 0,
    rounds: SPLIT_DEFAULT_ROUNDS,
    used: [],
    usedCustom: [],
    current: { ...SPLIT_DECKS[0].prompts[0] },
    fromRoom: false,
    picks: {},
    flames: [],
    tokensLeft,
    callout: 'normal',
    spotlight: [],
    history: [],
    customPrompts: [],
  }
}

function setupSplitRound(state: PartyState, now: number): PartyState {
  const st = state.split
  if (!st) return state
  const participants = presentIds(state, st.participants)
  if (!participants.length) return state
  const deck = SPLIT_DECKS[st.deckIndex] ?? SPLIT_DECKS[0]
  const usedCustom = [...st.usedCustom]
  let used = st.used
  let current: SplitPromptPair | null = null
  let fromRoom = false
  const roomLeft = st.customPrompts.map((_, index) => index).filter((index) => !usedCustom.includes(index))
  // Every third round borrows a prompt from the room, when one is left.
  if (roomLeft.length && state.round % 3 === 0) {
    const customIndex = roomLeft[Math.floor(Math.random() * roomLeft.length)]
    const custom = st.customPrompts[customIndex]
    if (custom) {
      usedCustom.push(customIndex)
      current = { category: custom.category, a: custom.a, b: custom.b }
      fromRoom = true
    }
  }
  if (!current) {
    const drawn = drawIndex(
      deck.prompts.map((_, index) => index),
      used,
    )
    used = drawn.used
    const prompt = deck.prompts[drawn.index] ?? deck.prompts[0]
    current = { category: prompt.category, a: prompt.a, b: prompt.b }
  }
  const next: PartyState = {
    ...state,
    split: {
      ...st,
      participants,
      used,
      usedCustom,
      current,
      fromRoom,
      picks: {},
      flames: [],
      callout: 'normal',
      spotlight: [],
    },
  }
  return enter(
    {
      ...next,
      log: addLog(
        next,
        `Round ${state.round}: ${current.category} — ${current.a} vs ${current.b}.`,
        'info',
        now,
      ),
    },
    'INPUT',
    SPLIT_PICK_SECONDS,
    now,
  )
}

function finishSplit(state: PartyState, now: number): PartyState {
  const st = state.split
  if (!st) return state
  const tally = splitTally(state)
  const callout = splitCalloutFor(tally.a, tally.b, tally.total)
  const present = presentIds(state, st.participants)
  const picks: Record<string, SplitSide> = {}
  for (const id of present) {
    const side = st.picks[id]
    if (side) picks[id] = side
  }
  const sideOf = (side: SplitSide) => present.filter((id) => picks[id] === side)
  let spotlight: string[] = []
  if (callout === 'deadlock') {
    const left = sideOf('A')
    const right = sideOf('B')
    spotlight = [
      left[Math.floor(Math.random() * left.length)],
      right[Math.floor(Math.random() * right.length)],
    ].filter((id): id is string => Boolean(id))
  } else if (callout === 'lone') {
    spotlight = (tally.a === 1 ? sideOf('A') : sideOf('B')).slice(0, 1)
  }
  const result: SplitRoundResult = { ...st.current, picks, callout }
  const split: SplitState = {
    ...st,
    picks,
    flames: st.flames.filter((id) => present.includes(id)),
    callout,
    spotlight,
    history: [...st.history, result].slice(-SPLIT_HISTORY_MAX),
  }
  const next: PartyState = { ...state, split }
  const headline =
    callout === 'unanimous'
      ? 'The whole room agreed. Take a photo of this moment.'
      : callout === 'lone'
        ? 'One player stands alone. Let them make the case.'
        : callout === 'deadlock'
          ? 'Deadlock alert. One voice from each side gets the floor.'
          : `Round ${state.round} split ${tally.percentA}% to ${tally.percentB}%.`
  return enter(
    { ...next, log: addLog(next, headline, callout === 'normal' ? 'info' : 'note', now) },
    'REVEAL',
    SPLIT_BANTER_SECONDS,
    now,
  )
}

function setupFolded(state: PartyState): PartyState {
  const folded: FoldedState = {
    participants: state.players.map((p) => p.id),
    genreIndex: 0,
    votes: {},
    seeds: [],
    threads: [],
    step: [],
    hearts: [],
    reactions: [],
  }
  return { ...state, folded }
}

function setupMural(state: PartyState): PartyState {
  const mural: MuralState = {
    participants: state.players.map((p) => p.id),
    subjectIndex: Math.floor(Math.random() * CREATURES.length),
    votes: {},
    assignments: {},
    tiles: {},
    done: [],
  }
  return { ...state, mural }
}

/** Resolve the vote, deal one piece to each player, then open the drawing clock. */
function beginMural(state: PartyState, now: number): PartyState {
  const st = state.mural
  if (!st) return state
  const present = presentIds(state, st.participants)
  if (!present.length) return state
  const tally = new Map<number, number>()
  for (const id of present) {
    const vote = st.votes[id]
    if (typeof vote === 'number' && CREATURES[vote]) tally.set(vote, (tally.get(vote) ?? 0) + 1)
  }
  let subjectIndex = CREATURES[st.subjectIndex] ? st.subjectIndex : 0
  let best = -1
  for (const count of tally.values()) best = Math.max(best, count)
  const top = [...tally.entries()].filter(([, count]) => count === best).map(([index]) => index)
  if (top.length) subjectIndex = top[Math.floor(Math.random() * top.length)]
  const creature = CREATURES[subjectIndex]
  // Shuffle the order, so the same player does not always get the first piece.
  const order = shuffle(present)
  const assignments: Record<string, number> = {}
  const tiles: Record<string, string> = {}
  order.forEach((id, index) => {
    assignments[id] = index
    tiles[id] = playerById(state, id)?.isBot ? botInk(`${id}-${index}`) : EMPTY_INK
  })
  const next: PartyState = {
    ...state,
    mural: { ...st, participants: present, subjectIndex, assignments, tiles, done: [] },
    log: addLog(
      state,
      `${creature.emoji} ${creature.name}: ${present.length} pieces, each drawn on its own.`,
      'good',
      now,
    ),
  }
  return enter(next, 'INPUT', MURAL_SECONDS, now)
}

function setupCoop(state: PartyState, gameId: GameId): PartyState {
  if (gameId === 'folded') return setupFolded(state)
  return setupMural(state)
}

export type { StoryStage }

export function storyStageForStep(step: number, rotation: number): StoryStage {
  const total = Math.max(2, rotation * 2)
  if (step >= total - 1) return 'final'
  if (step === total - 2) return 'climax'
  if (step < rotation) return 'early'
  return 'middle'
}

export function storyNudgeForStep(step: number, rotation: number): string {
  return STORY_NUDGES[storyStageForStep(step, rotation)]
}

/** Keep one punchy sentence. New lines and paragraphs never reach the story. */
export function cleanStoryLine(raw: string): string {
  let text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : ''
  if (!text) return ''
  const stop = text.search(/[.!?…](\s|$)/)
  if (stop >= 0) text = text.slice(0, stop + 1)
  text = text.slice(0, STORY_LINE_MAX).trim()
  if (!text) return ''
  if (!/[.!?…]$/.test(text)) text = `${text.slice(0, STORY_LINE_MAX - 1)}.`
  return text
}

function autoStoryLine(thread: FoldedThread, step: number): string {
  const stage = storyStageForStep(step, thread.order.length)
  const bank =
    stage === 'final' ? BOT_STORY_LINES.final : stage === 'climax' ? BOT_STORY_LINES.climax : STORY_FALLBACKS
  return bank[Math.floor(Math.random() * bank.length)] ?? STORY_FALLBACKS[0]
}

function beginFolded(state: PartyState, now: number): PartyState {
  const st = state.folded
  if (!st) return state
  const present = presentIds(state, st.participants)
  if (!present.length) return state
  const tally = new Map<number, number>()
  for (const id of present) {
    const vote = st.votes[id]
    if (typeof vote !== 'number' || !STORY_GENRES[vote]) continue
    tally.set(vote, (tally.get(vote) ?? 0) + 1)
  }
  let genreIndex = STORY_GENRES[st.genreIndex] ? st.genreIndex : 0
  let best = -1
  for (const [index, count] of tally) {
    if (count > best) {
      best = count
      genreIndex = index
    }
  }
  const genre = STORY_GENRES[genreIndex]
  const order = shuffle(present)
  // Eight or more players split into two parallel tales.
  const threadCount = order.length >= 8 ? 2 : 1
  const groups: string[][] = Array.from({ length: threadCount }, () => [])
  order.forEach((id, index) => {
    groups[index % threadCount].push(id)
  })
  const seeds = shuffle(genre.seeds)
  const threads: FoldedThread[] = groups.map((group, index) => ({
    order: group,
    lines: [seeds[index % seeds.length] ?? genre.seeds[0]],
    authors: [''],
  }))
  const next: PartyState = {
    ...state,
    folded: {
      ...st,
      genreIndex,
      participants: present,
      seeds: threads.map((thread) => thread.lines[0]),
      threads,
      step: threads.map(() => 0),
      hearts: [],
      reactions: [],
    },
    log: addLog(
      state,
      `${genre.emoji} ${genre.name}: the relay begins. ${threadCount === 2 ? 'Two tales run side by side.' : 'One tale, one sentence at a time.'}`,
      'good',
      now,
    ),
  }
  return enter(next, 'INPUT', STORY_TURN_SECONDS, now)
}

function writeStoryLine(
  state: PartyState,
  threadIndex: number,
  actorId: string,
  raw: string,
  now: number,
): PartyState {
  const st = state.folded
  if (!st) return state
  const thread = st.threads[threadIndex]
  if (!thread) return state
  const cursor = st.step[threadIndex] ?? 0
  if (cursor >= thread.order.length * 2) return state
  const text = cleanStoryLine(raw) || autoStoryLine(thread, cursor)
  const step = [...st.step]
  step[threadIndex] = cursor + 1
  const threads = st.threads.map((item, index) =>
    index === threadIndex
      ? { ...item, lines: [...item.lines, text], authors: [...item.authors, actorId] }
      : item,
  )
  const complete = threads.every((item, index) => (step[index] ?? 0) >= item.order.length * 2)
  const folded = { ...st, threads, step, reactions: [] }
  if (complete) {
    return enter(
      {
        ...state,
        folded,
        log: addLog(state, 'The last line is in. Curtain up.', 'good', now),
      },
      'REVEAL',
      null,
      now,
    )
  }
  return enter({ ...state, folded }, 'INPUT', STORY_TURN_SECONDS, now)
}

function tickCoop(state: PartyState, now: number): PartyState {
  if (state.phase !== 'INPUT') return state
  if (state.gameId === 'folded') {
    const st = state.folded
    if (!st || state.deadline === null) return state
    if (now < state.deadline + STORY_AUTO_GRACE_MS) return state
    let next = state
    for (let index = 0; index < st.threads.length; index += 1) {
      const thread = next.folded?.threads[index]
      if (!thread) continue
      if ((next.folded?.step[index] ?? 0) >= thread.order.length * 2) continue
      next = writeStoryLine(next, index, '', '', now)
    }
    if (next === state) return enter(state, 'REVEAL', null, now)
    return next
  }
  if (state.deadline !== null && now >= state.deadline) return enter(state, 'REVEAL', null, now)
  if (state.gameId === 'mural' && state.mural) {
    const present = presentIds(state, state.mural.participants)
    if (present.length && present.every((id) => state.mural?.done.includes(id))) {
      return enter(state, 'REVEAL', null, now)
    }
  }
  return state
}

function beginRound(state: PartyState, now: number): PartyState {
  const previousQuestions = state.trivia?.usedQuestions ?? []
  const previousWords = state.draw?.usedWords ?? []
  const previousRiddles = state.emoji?.usedRiddles ?? []
  const previousGifts = state.gift?.usedOptions ?? []
  const round = state.round + 1
  let next: PartyState = { ...resetGameFields(state), round, phase: 'INTRO' }
  if (state.gameId === 'trivia') next = setupTrivia(next, now, previousQuestions)
  if (state.gameId === 'draw') next = setupDraw(next, now, previousWords)
  if (state.gameId === 'emoji') next = setupEmoji(next, now, previousRiddles)
  if (state.gameId === 'gift') next = setupGift(next, now, previousGifts)
  if (state.gameId === 'dossier') next = setupDossier(next)
  // The split deck and the room prompts must survive each round reset.
  if (state.gameId === 'split' && state.split) next = { ...next, split: state.split }
  // Only the first round shows the reading gate. It has no clock, so the room can read the rules.
  if (round === 1) {
    return enter(next, 'INTRO', null, now)
  }
  return beginInput(next, now)
}

export function startGame(state: PartyState, gameId: GameId, now = Date.now()): PartyState {
  if (!state.players.length) return state
  const players = state.players.map((p) => ({ ...p, score: 0 }))
  const rounds = isLeadGame(gameId) ? Math.max(1, leadPlayerIds(players).length) : state.rounds
  let next: PartyState = {
    ...resetGameFields(state),
    players,
    scoreMemory: {},
    rounds,
    gameId,
    round: 0,
    phase: 'LOBBY',
    deadline: null,
    phaseStartedAt: now,
  }
  const coop = isCoopGame(gameId)
  next = {
    ...next,
    log: addLog(
      next,
      coop
        ? `New session: ${GAME_LABELS[gameId]}. One shared piece, no scores.`
        : `New game: ${GAME_LABELS[gameId]}. ${rounds} rounds on the clock.`,
      'good',
      now,
    ),
  }
  if (coop) {
    const withSetup = setupCoop({ ...next, round: 1 }, gameId)
    return enter(withSetup, 'INTRO', null, now)
  }
  // Split Decision opens on a deck picker. The first round follows the intro.
  const prepared = gameId === 'split' ? { ...next, split: createSplitState(next) } : next
  return beginRound(prepared, now)
}

export const GAME_LABELS: Record<GameId, string> = {
  dossier: 'Secret Dossier',
  trivia: 'Quiz Rush',
  draw: 'Doodle Dash',
  emoji: 'Emoji Riddle',
  gift: 'Secret Gift',
  split: 'Split Decision',
  folded: 'Folded Tales',
  mural: 'Patchwork Panorama',
}

export function backToLobby(state: PartyState, now = Date.now()): PartyState {
  return stamp(
    {
      ...resetGameFields(state),
      gameId: null,
      phase: 'LOBBY',
      round: 0,
      deadline: null,
      phaseStartedAt: now,
      players: state.players.map((p) => ({ ...p, score: 0 })),
      scoreMemory: {},
      log: addLog(state, 'Back in the lobby. Pick the next game.', 'info', now),
    },
    now,
  )
}

function beginInput(state: PartyState, now: number): PartyState {
  if (!state.gameId) return state
  if (state.gameId === 'split') return setupSplitRound(state, now)
  if (state.gameId === 'folded') return beginFolded(state, now)
  if (state.gameId === 'gift') return enter(state, 'INPUT', GIFT_PICK_SECONDS, now)
  if (state.gameId === 'mural') return beginMural(state, now)
  if (state.gameId === 'dossier') return enter(state, 'INPUT', DOSSIER_WRITE_SECONDS, now)
  return enter(state, 'INPUT', phaseSecondsFor(state.gameId, state.timerSeconds), now)
}

function addPoints(state: PartyState, points: Record<string, number>): PartyState {
  const hasPoints = Object.values(points).some((n) => n !== 0)
  if (!hasPoints) return state
  return {
    ...state,
    players: state.players.map((p) => (points[p.id] ? { ...p, score: Math.max(0, p.score + points[p.id]) } : p)),
  }
}

function finishScoreboard(state: PartyState, now: number): PartyState {
  return enter(state, 'SCOREBOARD', state.round >= totalRounds(state) ? null : SCOREBOARD_SECONDS, now)
}

function finishTrivia(state: PartyState, now: number): PartyState {
  const st = state.trivia
  if (!st) return finishScoreboard(state, now)
  const present = activeParticipants(state)
  const correctIds = present.filter((id) => st.answers[id] === st.answer)
  const fastestId =
    [...correctIds].sort((a, b) => (st.answeredAt[a] ?? 0) - (st.answeredAt[b] ?? 0))[0] ?? null
  const windowMs = state.deadline !== null ? Math.max(0, state.deadline - state.phaseStartedAt) : 0
  const points: Record<string, number> = {}
  for (const id of correctIds) {
    const elapsed = (st.answeredAt[id] ?? state.phaseStartedAt) - state.phaseStartedAt
    points[id] = speedPointsFor(elapsed, windowMs)
  }
  const next = addPoints(
    {
      ...state,
      trivia: { ...st, fastestId, roundPoints: points },
    },
    points,
  )
  return finishScoreboard(
    {
      ...next,
      log: addLog(
        next,
        `The answer was ${st.choices[st.answer]}. ${correctIds.length} of ${present.length} got it.`,
        'note',
        now,
      ),
    },
    now,
  )
}

function finishDraw(state: PartyState, now: number): PartyState {
  const st = state.draw
  if (!st) return finishScoreboard(state, now)
  const word = DRAW_WORDS[st.wordIndex]?.word ?? 'a secret word'
  return finishScoreboard(
    {
      ...state,
      log: addLog(
        state,
        `The word was "${word}". ${st.correctIds.length} player${st.correctIds.length === 1 ? '' : 's'} got it.`,
        'note',
        now,
      ),
    },
    now,
  )
}

/** The host picks a gift when the giver does not. */
function autoGiftChoice(st: GiftState): number {
  return Math.floor(Math.random() * Math.max(1, st.optionIds.length))
}

function finishGift(state: PartyState, now: number): PartyState {
  const st = state.gift
  if (!st) return finishScoreboard(state, now)
  const present = activeParticipants(state)
  const guessers = present.filter((id) => id !== st.giverId)
  // The pick clock can end before the giver chooses. The host picks one, so the reveal always has an answer.
  const choice = st.choice ?? autoGiftChoice(st)
  const correctIds = guessers.filter((id) => st.guesses[id] === choice)
  const points: Record<string, number> = {}
  for (const id of correctIds) points[id] = GIFT_CORRECT_POINTS
  if (correctIds.length) points[st.giverId] = correctIds.length * GIFT_GIVER_POINTS
  const pickedGift = GIFTS[st.optionIds[choice]]
  const next = addPoints({ ...state, gift: { ...st, choice, roundPoints: points } }, points)
  return enter(
    {
      ...next,
      log: addLog(
        next,
        `${playerById(next, st.giverId)?.name ?? 'The picker'} would keep ${pickedGift?.name ?? 'a gift'}. ${correctIds.length} of ${guessers.length} guessed it.`,
        'note',
        now,
      ),
    },
    'REVEAL',
    GIFT_REVEAL_SECONDS,
    now,
  )
}

function finishEmoji(state: PartyState, now: number): PartyState {
  const st = state.emoji
  if (!st) return finishScoreboard(state, now)
  const riddle = EMOJI_RIDDLES[st.riddleIndex]
  return finishScoreboard(
    {
      ...state,
      log: addLog(
        state,
        `The answer was "${riddle.answer}". ${st.correctIds.length} player${st.correctIds.length === 1 ? '' : 's'} got it.`,
        'note',
        now,
      ),
    },
    now,
  )
}

export function advancePhase(state: PartyState, now = Date.now()): PartyState {
  const game = state.gameId
  if (!game) return state
  if (state.phase === 'SCOREBOARD') {
    if (state.round >= totalRounds(state)) return state
    return beginRound(state, now)
  }
  if (state.phase === 'INTRO') return beginInput(state, now)

  if (isCoopGame(game)) {
    if (state.phase === 'INPUT') return enter(state, 'REVEAL', null, now)
    return state
  }

  if (game === 'trivia') {
    if (state.phase === 'INPUT') return finishTrivia(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= totalRounds(state) ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'draw') {
    if (state.phase === 'INPUT') return finishDraw(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= totalRounds(state) ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'emoji') {
    if (state.phase === 'INPUT') return finishEmoji(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= totalRounds(state) ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'gift') {
    if (state.phase === 'INPUT') {
      const st = state.gift
      // If the pick clock runs out, the host picks one. The room still gets its guess.
      if (st && st.choice === null) {
        return enter({ ...state, gift: { ...st, choice: autoGiftChoice(st) } }, 'INPUT', GIFT_GUESS_SECONDS, now)
      }
      return finishGift(state, now)
    }
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= totalRounds(state) ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'split') {
    if (state.phase === 'INPUT') return finishSplit(state, now)
    if (state.phase === 'REVEAL') {
      if (state.round >= totalRounds(state)) return enter(state, 'SCOREBOARD', null, now)
      return beginRound(state, now)
    }
  }

  if (game === 'dossier' && state.dossier) {
    const st = state.dossier
    if (state.phase === 'INPUT') {
      return st.stage === 'WRITE' ? lockDossierFacts(state, now) : finishDossier(state, now)
    }
    if (state.phase === 'REVEAL') {
      if (st.revealStep === 'MAP') return revealDossierTruth(state, now)
      if (st.revealIndex + 1 >= st.facts.length) return finishScoreboard(state, now)
      return enter(
        {
          ...state,
          dossier: { ...st, revealIndex: st.revealIndex + 1, revealStep: 'MAP' },
          log: addLog(state, `Fact #${st.revealIndex + 2} is up. Who linked it to whom?`, 'info', now),
        },
        'REVEAL',
        DOSSIER_BANTER_SECONDS,
        now,
      )
    }
  }

  return state
}

function isReady(state: PartyState): boolean {
  const game = state.gameId
  if (!game) return false
  let current = activeParticipants(state)
  if (state.phase === 'INPUT') {
    // A player who joined after the phase began does not hold up the round.
    const settled = current.filter((id) => (playerById(state, id)?.joinedAt ?? 0) < state.phaseStartedAt)
    if (settled.length) current = settled
  }
  if (!current.length) return false

  if (game === 'trivia' && state.phase === 'INPUT' && state.trivia) {
    return current.every((id) => state.trivia?.answers[id] !== undefined)
  }
  if (game === 'draw' && state.phase === 'INPUT' && state.draw) {
    const guessers = current.filter((id) => id !== state.draw?.drawerId)
    return guessers.length > 0 && guessers.every((id) => state.draw?.guesses[id]?.correct)
  }
  if (game === 'emoji' && state.phase === 'INPUT' && state.emoji) {
    return current.every((id) => state.emoji?.correctIds.includes(id))
  }
  if (game === 'gift' && state.phase === 'INPUT' && state.gift) {
    const gift = state.gift
    if (gift.choice === null) return false
    const guessers = current.filter((id) => id !== gift.giverId)
    return guessers.length > 0 && guessers.every((id) => gift.guesses[id] !== undefined)
  }
  if (game === 'split' && state.phase === 'INPUT' && state.split) {
    return current.every((id) => Boolean(state.split?.picks[id]))
  }
  if (game === 'dossier' && state.phase === 'INPUT' && state.dossier) {
    const dossier = state.dossier
    if (dossier.stage === 'WRITE') return current.every((id) => dossier.submissions[id] !== undefined)
    if (!dossier.facts.length) return true
    return current.every((id) => dossierBoardComplete(dossier, id))
  }
  return false
}

export function tick(state: PartyState, now = Date.now()): PartyState {
  // Pick up anyone the host added after the round began, so no player is locked out.
  const synced = syncParticipants(state, now)
  if (synced !== state) state = synced
  if (state.phase === 'LOBBY') return state
  if (state.phase === 'INPUT' && isCoopGame(state.gameId)) return tickCoop(state, now)
  if (state.phase === 'SCOREBOARD' && state.round >= totalRounds(state)) return state
  if (state.gameId === 'draw' && state.phase === 'INPUT' && state.draw) {
    if (!playerById(state, state.draw.drawerId)) return advancePhase(state, now)
  }
  if (state.gameId === 'gift' && state.phase === 'INPUT' && state.gift) {
    if (!playerById(state, state.gift.giverId)) return advancePhase(state, now)
  }
  if (state.deadline !== null && now >= state.deadline) return advancePhase(state, now)
  // Answers end the round at once. Only the intro keeps a short floor before it can be skipped.
  // Split Decision keeps three seconds, so a fast pick still leaves time to plant a flame.
  const earlyAdvanceMs =
    state.phase === 'INPUT' ? (state.gameId === 'split' ? 3200 : 0) : INTRO_EARLY_ADVANCE_MS
  if (now - state.phaseStartedAt >= earlyAdvanceMs && isReady(state)) return advancePhase(state, now)
  return state
}

function sanitizeText(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max)
}

/** Compare answers without case, spaces, punctuation or a leading "the". */
export function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '')
    .replace(/ /g, '')
}

function isCorrectDrawGuess(text: string, word: string): boolean {
  const guess = normalizeAnswer(text)
  return guess.length > 0 && guess === normalizeAnswer(word)
}

function isCorrectEmojiGuess(text: string, answer: string, accept: string[] = []): boolean {
  const guess = normalizeAnswer(text)
  if (!guess) return false
  return [answer, ...accept].some((option) => normalizeAnswer(option) === guess)
}

function countPathPoints(path: string): number {
  return path ? path.trim().split(/\s+/).length / 2 : 0
}

function cleanStroke(stroke: DrawnStroke): { stroke: DrawnStroke; points: number } | null {
  if (!stroke || typeof stroke.id !== 'string' || !stroke.id || stroke.id.length > 80) return null
  if (typeof stroke.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(stroke.color)) return null
  if (!Number.isFinite(stroke.width) || stroke.width < 1 || stroke.width > 40) return null
  if (typeof stroke.path !== 'string') return null
  const raw = stroke.path.trim()
  if (!raw || raw.length > 5000 || !/^[0-9 ]+$/.test(raw)) return null
  const numbers = raw.split(/\s+/)
  if (numbers.length < 2 || numbers.length % 2 !== 0) return null
  const points = numbers.length / 2
  if (points > 700) return null
  for (let i = 0; i < numbers.length; i += 2) {
    const x = Number(numbers[i])
    const y = Number(numbers[i + 1])
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1000 || y < 0 || y > 700) return null
  }
  return {
    stroke: {
      id: stroke.id,
      color: stroke.color.toLowerCase(),
      width: Math.round(stroke.width),
      path: numbers.join(' '),
    },
    points,
  }
}

function addRoundPoints(state: PartyState, points: Record<string, number>): PartyState {
  if (!state.gameId) return state
  const merge = (base: Record<string, number>): Record<string, number> => {
    const next = { ...base }
    for (const [id, value] of Object.entries(points)) next[id] = (next[id] ?? 0) + value
    return next
  }
  if (state.gameId === 'trivia' && state.trivia) {
    return { ...state, trivia: { ...state.trivia, roundPoints: merge(state.trivia.roundPoints) } }
  }
  if (state.gameId === 'draw' && state.draw) {
    return { ...state, draw: { ...state.draw, roundPoints: merge(state.draw.roundPoints) } }
  }
  if (state.gameId === 'emoji' && state.emoji) {
    return { ...state, emoji: { ...state.emoji, roundPoints: merge(state.emoji.roundPoints) } }
  }
  if (state.gameId === 'gift' && state.gift) {
    return { ...state, gift: { ...state.gift, roundPoints: merge(state.gift.roundPoints) } }
  }
  if (state.gameId === 'dossier' && state.dossier) {
    return { ...state, dossier: { ...state.dossier, roundPoints: merge(state.dossier.roundPoints) } }
  }
  return state
}

function award(state: PartyState, points: Record<string, number>): PartyState {
  return addRoundPoints(addPoints(state, points), points)
}

const HOST_ONLY = new Set<PartyAction['type']>([
  'config',
  'skip',
  'nextRound',
  'addBots',
  'removeBots',
  'replay',
  'foldedSpin',
  'splitDeck',
  'splitRounds',
  'dossierGhost',
])

export function applyAction(state: PartyState, actorId: string, action: PartyAction, now = Date.now()): PartyState {
  const actor = playerById(state, actorId)
  if (HOST_ONLY.has(action.type) && actorId !== state.hostId) return state

  if (action.type === 'config') {
    if (state.phase !== 'LOBBY') return state
    const timerSeconds = PHASE_TIMER_OPTIONS.includes(action.timerSeconds as PhaseTimerSeconds)
      ? action.timerSeconds
      : state.timerSeconds
    const rounds = [3, 5, 7].includes(action.rounds) ? action.rounds : state.rounds
    return stamp({ ...state, timerSeconds, rounds }, now)
  }

  if (action.type === 'start') {
    // Any player can start a game. The host tab still applies the action.
    if (state.phase !== 'LOBBY' || !actor) return state
    return startGame(state, action.gameId, now)
  }

  if (action.type === 'addBots') {
    if (state.phase !== 'LOBBY') return state
    if (state.players.some((p) => p.isBot)) return state
    if (state.players.length >= MAX_PLAYERS) return state
    const names = shuffle(['Mochi', 'Turbo', 'Biscuit', 'Waffles', 'Nova', 'Pickle', 'Ziggy', 'Sprout'])
    const avatars = ['panda', 'robot', 'frog', 'octopus', 'bee', 'dino', 'penguin', 'ghost'] as const
    const colors = ['#34D399', '#38BDF8', '#FBBF24', '#A78BFA', '#FB923C', '#F472B6']
    let next = state
    const count = Math.min(3, MAX_PLAYERS - state.players.length)
    for (let i = 0; i < count; i += 1) {
      const id = `bot-${now}-${i}`
      next = upsertPlayer(
        next,
        id,
        {
          name: names[i],
          avatar: avatars[i % avatars.length],
          color: colors[i % colors.length],
        },
        now + i,
        true,
      )
    }
    return {
      ...next,
      log: addLog(next, 'Three demo bots joined. They have opinions.', 'good', now),
    }
  }

  if (action.type === 'removeBots') {
    if (state.phase !== 'LOBBY') return state
    return stamp(
      {
        ...state,
        players: state.players.filter((p) => !p.isBot),
        log: addLog(state, 'The demo bots have left the building.', 'info', now),
      },
      now,
    )
  }

  if (action.type === 'begin') {
    // Any player can start the first round once they have read the rules.
    if (state.phase === 'INTRO' && actor) return beginInput(state, now)
    return state
  }

  if (action.type === 'skip') {
    if (state.phase === 'INTRO') return beginInput(state, now)
    if (state.phase === 'LOBBY') return state
    if (state.phase === 'SCOREBOARD') {
      if (state.round < totalRounds(state)) return beginRound(state, now)
      return state
    }
    return advancePhase(state, now)
  }

  if (action.type === 'nextRound') {
    if (state.phase === 'SCOREBOARD' && state.round < totalRounds(state)) return beginRound(state, now)
    return state
  }

  if (action.type === 'lobby') {
    return backToLobby(state, now)
  }

  if (action.type === 'replay') {
    if (!state.gameId || (!isCoopGame(state.gameId) && state.gameId !== 'split')) return state
    return startGame(state, state.gameId, now)
  }

  if (action.type === 'foldedSpin') {
    if (state.phase !== 'INTRO' || state.gameId !== 'folded' || !state.folded) return state
    const genre = Math.floor(Math.random() * STORY_GENRES.length)
    const next = { ...state, folded: { ...state.folded, genreIndex: genre, votes: { [actorId]: genre } } }
    return beginInput(next, now)
  }

  if (action.type === 'splitDeck') {
    if (state.phase !== 'INTRO' || state.gameId !== 'split' || !state.split) return state
    const deck = Math.round(action.deck)
    if (!Number.isInteger(deck) || deck < 0 || deck >= SPLIT_DECKS.length) return state
    if (state.split.deckIndex === deck) return state
    return stamp({ ...state, split: { ...state.split, deckIndex: deck, used: [] } }, now)
  }

  if (action.type === 'splitRounds') {
    if (state.phase !== 'INTRO' || state.gameId !== 'split' || !state.split) return state
    if (action.rounds !== 8 && action.rounds !== 10) return state
    if (state.split.rounds === action.rounds) return state
    return stamp({ ...state, split: { ...state.split, rounds: action.rounds } }, now)
  }

  if (!actor) return state

  switch (action.type) {
    case 'triviaAnswer': {
      if (state.phase !== 'INPUT' || state.gameId !== 'trivia' || !state.trivia) return state
      const st = state.trivia
      if (!st.participants.includes(actorId)) return state
      if (st.answers[actorId] !== undefined) return state
      const choice = Math.round(action.choice)
      if (!Number.isInteger(choice) || choice < 0 || choice >= st.choices.length) return state
      return stamp(
        {
          ...state,
          trivia: {
            ...st,
            answers: { ...st.answers, [actorId]: choice },
            answeredAt: { ...st.answeredAt, [actorId]: now },
          },
        },
        now,
      )
    }

    case 'drawStroke': {
      if (state.phase !== 'INPUT' || state.gameId !== 'draw' || !state.draw) return state
      const st = state.draw
      if (actorId !== st.drawerId) return state
      const cleaned = cleanStroke(action.stroke)
      if (!cleaned) return state
      const existingIndex = st.strokes.findIndex((stroke) => stroke.id === cleaned.stroke.id)
      if (existingIndex < 0 && st.strokes.length >= MAX_STROKES) return state
      const previousPoints = existingIndex >= 0 ? countPathPoints(st.strokes[existingIndex].path) : 0
      const ink = st.ink - previousPoints + cleaned.points
      if (ink > MAX_INK_POINTS) return state
      const strokes =
        existingIndex >= 0
          ? st.strokes.map((stroke, index) => (index === existingIndex ? cleaned.stroke : stroke))
          : [...st.strokes, cleaned.stroke]
      return stamp({ ...state, draw: { ...st, strokes, ink } }, now)
    }

    case 'drawUndo': {
      if (state.phase !== 'INPUT' || state.gameId !== 'draw' || !state.draw) return state
      const st = state.draw
      if (actorId !== st.drawerId || !st.strokes.length) return state
      const last = st.strokes[st.strokes.length - 1]
      return stamp(
        {
          ...state,
          draw: {
            ...st,
            strokes: st.strokes.slice(0, -1),
            ink: Math.max(0, st.ink - countPathPoints(last.path)),
          },
        },
        now,
      )
    }

    case 'drawClear': {
      if (state.phase !== 'INPUT' || state.gameId !== 'draw' || !state.draw) return state
      const st = state.draw
      if (actorId !== st.drawerId || !st.strokes.length) return state
      return stamp({ ...state, draw: { ...st, strokes: [], ink: 0 } }, now)
    }

    case 'drawGuess': {
      if (state.phase !== 'INPUT' || state.gameId !== 'draw' || !state.draw) return state
      const st = state.draw
      if (!st.participants.includes(actorId) || actorId === st.drawerId) return state
      if (st.guesses[actorId]?.correct) return state
      const text = sanitizeText(action.text, 48)
      if (!text) return state
      const word = DRAW_WORDS[st.wordIndex]?.word ?? ''
      const correct = isCorrectDrawGuess(text, word)
      const entry: GuessEntry = { text, correct, at: now }
      const guesses = { ...st.guesses, [actorId]: entry }
      if (!correct) {
        return stamp({ ...state, draw: { ...st, guesses } }, now)
      }
      const windowMs = state.deadline !== null ? Math.max(0, state.deadline - state.phaseStartedAt) : 0
      const points = {
        [actorId]: speedPointsFor(now - state.phaseStartedAt, windowMs),
        [st.drawerId]: DRAWER_POINTS,
      }
      const next = award(
        {
          ...state,
          draw: {
            ...st,
            guesses,
            correctIds: [...new Set([...st.correctIds, actorId])],
          },
        },
        points,
      )
      return stamp(next, now)
    }

    case 'foldedVote': {
      if (state.phase !== 'INTRO' || state.gameId !== 'folded' || !state.folded) return state
      if (!state.folded.participants.includes(actorId)) return state
      const genre = Math.round(action.genre)
      if (!Number.isInteger(genre) || genre < 0 || genre >= STORY_GENRES.length) return state
      return stamp(
        { ...state, folded: { ...state.folded, votes: { ...state.folded.votes, [actorId]: genre } } },
        now,
      )
    }

    case 'foldedSubmit': {
      if (state.phase !== 'INPUT' || state.gameId !== 'folded' || !state.folded) return state
      const threadIndex = state.folded.threads.findIndex((thread, index) => {
        const cursor = state.folded?.step[index] ?? 0
        return cursor < thread.order.length * 2 && thread.order[cursor % thread.order.length] === actorId
      })
      if (threadIndex < 0) return state
      return writeStoryLine(state, threadIndex, actorId, action.text, now)
    }

    case 'foldedReact': {
      if (state.phase !== 'INPUT' || state.gameId !== 'folded' || !state.folded) return state
      if (!STORY_REACTIONS.includes(action.emoji)) return state
      const reaction = { id: `${now}-${actorId}-${Math.random().toString(36).slice(2, 7)}`, emoji: action.emoji, by: actorId, at: now }
      return stamp(
        { ...state, folded: { ...state.folded, reactions: [...state.folded.reactions, reaction].slice(-10) } },
        now,
      )
    }

    case 'foldedHeart': {
      if (state.phase !== 'REVEAL' || state.gameId !== 'folded' || !state.folded) return state
      const thread = state.folded.threads[action.thread]
      const line = Math.round(action.line)
      if (!thread || !Number.isInteger(line) || line < 0 || line >= thread.lines.length) return state
      // One heart per player per line, so two players can love the same line.
      const key = `${action.thread}:${line}:${actorId}`
      const hearts = state.folded.hearts.includes(key)
        ? state.folded.hearts.filter((item) => item !== key)
        : [...state.folded.hearts, key].slice(-400)
      return stamp({ ...state, folded: { ...state.folded, hearts } }, now)
    }

    case 'muralVote': {
      if (state.phase !== 'INTRO' || state.gameId !== 'mural' || !state.mural) return state
      if (!state.mural.participants.includes(actorId)) return state
      const subject = Math.round(action.subject)
      if (!Number.isInteger(subject) || subject < 0 || subject >= CREATURES.length) return state
      return stamp(
        { ...state, mural: { ...state.mural, votes: { ...state.mural.votes, [actorId]: subject } } },
        now,
      )
    }

    case 'muralTile': {
      if (state.phase !== 'INPUT' || state.gameId !== 'mural' || !state.mural) return state
      if (state.mural.assignments[actorId] === undefined) return state
      if (!isInkPayload(action.tile)) return state
      return stamp({ ...state, mural: { ...state.mural, tiles: { ...state.mural.tiles, [actorId]: action.tile } } }, now)
    }

    case 'muralDone': {
      if (state.phase !== 'INPUT' || state.gameId !== 'mural' || !state.mural) return state
      if (state.mural.assignments[actorId] === undefined) return state
      if (state.mural.done.includes(actorId)) return state
      const done = [...state.mural.done, actorId]
      const present = presentIds(state, state.mural.participants)
      const finish = present.length > 0 && present.every((id) => done.includes(id))
      const next = stamp({ ...state, mural: { ...state.mural, done } }, now)
      return finish ? enter(next, 'REVEAL', null, now) : next
    }

    case 'emojiGuess': {
      if (state.phase !== 'INPUT' || state.gameId !== 'emoji' || !state.emoji) return state
      const st = state.emoji
      if (!st.participants.includes(actorId) || st.correctIds.includes(actorId)) return state
      const text = sanitizeText(action.text, 48)
      if (!text) return state
      const riddle = EMOJI_RIDDLES[st.riddleIndex]
      if (!riddle) return state
      const correct = isCorrectEmojiGuess(text, riddle.answer, riddle.accept)
      const guesses = { ...st.guesses, [actorId]: { text, correct, at: now } }
      if (!correct) {
        return stamp({ ...state, emoji: { ...st, guesses } }, now)
      }
      const windowMs = state.deadline !== null ? Math.max(0, state.deadline - state.phaseStartedAt) : 0
      const points = speedPointsFor(now - state.phaseStartedAt, windowMs)
      const next = award(
        {
          ...state,
          emoji: {
            ...st,
            guesses,
            correctIds: [...st.correctIds, actorId],
          },
        },
        { [actorId]: points },
      )
      return stamp(next, now)
    }

    case 'giftPick': {
      if (state.phase !== 'INPUT' || state.gameId !== 'gift' || !state.gift) return state
      if (state.deadline !== null && now >= state.deadline) return state
      const st = state.gift
      if (actorId !== st.giverId || st.choice !== null) return state
      const choice = Math.round(action.choice)
      if (!Number.isInteger(choice) || choice < 0 || choice >= st.optionIds.length) return state
      const next: PartyState = { ...state, gift: { ...st, choice } }
      const guessers = activeParticipants(next).filter((id) => id !== st.giverId)
      // A room with no guessers goes straight to the reveal.
      if (!guessers.length) return finishGift(next, now)
      // The guess clock starts when the gift is locked.
      return enter(next, 'INPUT', GIFT_GUESS_SECONDS, now)
    }

    case 'giftGuess': {
      if (state.phase !== 'INPUT' || state.gameId !== 'gift' || !state.gift) return state
      if (state.deadline !== null && now >= state.deadline) return state
      const st = state.gift
      if (!st.participants.includes(actorId) || actorId === st.giverId) return state
      if (st.choice === null || st.guesses[actorId] !== undefined) return state
      const choice = Math.round(action.choice)
      if (!Number.isInteger(choice) || choice < 0 || choice >= st.optionIds.length) return state
      const guesses = { ...st.guesses, [actorId]: choice }
      const next: PartyState = { ...state, gift: { ...st, guesses } }
      const guessers = activeParticipants(next).filter((id) => id !== st.giverId)
      // The last guess ends the guessing at once.
      if (guessers.length && guessers.every((id) => guesses[id] !== undefined)) {
        return finishGift(next, now)
      }
      return stamp(next, now)
    }

    case 'dossierGhost': {
      if (state.phase !== 'INTRO' || state.gameId !== 'dossier' || !state.dossier) return state
      // A large room already hides the answer, so the ghost card stays off.
      if (state.players.length >= DOSSIER_GHOST_MAX_PLAYERS) return state
      const on = action.on === true
      if (state.dossier.ghost === on) return state
      return stamp({ ...state, dossier: { ...state.dossier, ghost: on } }, now)
    }

    case 'dossierSubmit': {
      if (state.phase !== 'INPUT' || state.gameId !== 'dossier' || !state.dossier) return state
      const st = state.dossier
      if (st.stage !== 'WRITE' || !st.participants.includes(actorId)) return state
      const text = sanitizeText(action.text, DOSSIER_FACT_MAX)
      if (!text) return state
      return stamp({ ...state, dossier: { ...st, submissions: { ...st.submissions, [actorId]: text } } }, now)
    }

    case 'dossierLink': {
      if (state.phase !== 'INPUT' || state.gameId !== 'dossier' || !state.dossier) return state
      const st = state.dossier
      if (st.stage !== 'LINK' || !st.participants.includes(actorId)) return state
      // A player never links a fact to themselves. Everyone knows their own fact.
      if (action.authorId === actorId) return state
      if (!dossierAuthors(st).includes(action.authorId)) return state
      const factIndex = Math.round(action.fact)
      if (!Number.isInteger(factIndex) || factIndex < 0 || factIndex >= st.facts.length) return state
      const mine = { ...(st.links[actorId] ?? {}) }
      if (mine[action.authorId] === factIndex) return state
      // One teammate per fact: a new link pushes the old teammate off that fact.
      for (const [authorId, index] of Object.entries(mine)) {
        if (index === factIndex) delete mine[authorId]
      }
      mine[action.authorId] = factIndex
      return stamp({ ...state, dossier: { ...st, links: { ...st.links, [actorId]: mine } } }, now)
    }

    case 'dossierUnlink': {
      if (state.phase !== 'INPUT' || state.gameId !== 'dossier' || !state.dossier) return state
      const st = state.dossier
      if (st.stage !== 'LINK' || !st.participants.includes(actorId)) return state
      const mine = { ...(st.links[actorId] ?? {}) }
      if (mine[action.authorId] === undefined) return state
      delete mine[action.authorId]
      return stamp({ ...state, dossier: { ...st, links: { ...st.links, [actorId]: mine } } }, now)
    }

    case 'splitChoice': {
      if (state.gameId !== 'split' || !state.split) return state
      if (state.phase !== 'INPUT' && state.phase !== 'REVEAL') return state
      const st = state.split
      if (!st.participants.includes(actorId)) return state
      const side: SplitSide | null = action.side === 'A' ? 'A' : action.side === 'B' ? 'B' : null
      if (!side || st.picks[actorId] === side) return state
      const picks = { ...st.picks, [actorId]: side }
      // A new pick in the blind phase takes the flame back, so no token is wasted.
      let flames = st.flames
      let tokensLeft = st.tokensLeft
      if (state.phase === 'INPUT' && st.flames.includes(actorId)) {
        flames = st.flames.filter((id) => id !== actorId)
        tokensLeft = {
          ...st.tokensLeft,
          [actorId]: Math.min(SPLIT_FLAME_TOKENS, (st.tokensLeft[actorId] ?? 0) + 1),
        }
      }
      // A defect during the banter also updates the frozen round, so the finale stays honest.
      let history = st.history
      if (state.phase === 'REVEAL' && history.length) {
        const last = history[history.length - 1]
        history = [...history.slice(0, -1), { ...last, picks: { ...last.picks, [actorId]: side } }]
      }
      return stamp({ ...state, split: { ...st, picks, history, flames, tokensLeft } }, now)
    }

    case 'splitFlame': {
      if (state.gameId !== 'split' || !state.split) return state
      if (state.phase !== 'INPUT' && state.phase !== 'REVEAL') return state
      const st = state.split
      if (!st.participants.includes(actorId)) return state
      const on = st.flames.includes(actorId)
      const left = st.tokensLeft[actorId] ?? 0
      if (!on && left <= 0) return state
      const nextLeft = on ? Math.min(SPLIT_FLAME_TOKENS, left + 1) : left - 1
      return stamp(
        {
          ...state,
          split: {
            ...st,
            flames: on ? st.flames.filter((id) => id !== actorId) : [...st.flames, actorId],
            tokensLeft: { ...st.tokensLeft, [actorId]: nextLeft },
          },
        },
        now,
      )
    }

    case 'splitCustom': {
      if (state.phase !== 'INTRO' || state.gameId !== 'split' || !state.split) return state
      const st = state.split
      if (!st.participants.includes(actorId)) return state
      const parsed = parseSplitPrompt(sanitizeText(action.text, 70))
      if (!parsed) return state
      const others = st.customPrompts.filter((prompt) => prompt.by !== actorId)
      if (others.length === st.customPrompts.length && others.length >= SPLIT_CUSTOM_MAX) return state
      return stamp(
        { ...state, split: { ...st, customPrompts: [...others, { ...parsed, by: actorId }] } },
        now,
      )
    }

    default:
      return state
  }
}
