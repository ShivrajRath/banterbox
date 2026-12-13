import type {
  BeatState,
  DifficultyLevel,
  DrawState,
  DrawnStroke,
  EmojiState,
  FoldedState,
  FoldedThread,
  GameId,
  GuessEntry,
  PartyAction,
  PartyState,
  Phase,
  MuralState,
  Player,
  Profile,
  TriviaState,
} from '../types'
import { DRAW_WORDS, EMOJI_RIDDLES, TRIVIA_QUESTIONS } from './decks'
import { isThemeId, seasonalThemeFor, themeById } from '../lib/themes'
import { shuffle } from '../lib/utils'
import {
  BEAT_SECONDS,
  DEFAULT_TIMER_SECONDS,
  difficultyForRound,
  MURAL_SECONDS,
  phaseSecondsFor,
  PHASE_TIMER_OPTIONS,
  SCOREBOARD_SECONDS,
  STORY_AUTO_GRACE_MS,
  STORY_SETUP_SECONDS,
  STORY_TURN_SECONDS,
  type PhaseTimerSeconds,
} from './timers'
import {
  BOT_STORY_LINES,
  MURAL_THEMES,
  STORY_FALLBACKS,
  STORY_GENRES,
  STORY_NUDGES,
  laneRows,
  type StoryStage,
} from './coopDecks'
import { EMPTY_TILE, botTile, isTilePayload, layoutFor } from './muralGrid'

export const MAX_PLAYERS = 12

/** Keep the synced room state under Trystero's 64 KB state limit. */
export const MAX_INK_POINTS = 2200
const MAX_STROKES = 250
const INTRO_SECONDS = 12
const INTRO_EARLY_ADVANCE_MS = 2600

export const CORRECT_POINTS = 10
export const SPEED_BONUS = 5
export const DRAW_POINTS = 10
export const DRAWER_POINTS = 5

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
    case 'folded':
      return state.folded?.participants ?? []
    case 'mural':
      return state.mural?.participants ?? []
    case 'beat':
      return state.beat?.participants ?? []
    default:
      return []
  }
}

/** The three collaborative games share one session and keep no scores. */
export function isCoopGame(game: GameId | null): boolean {
  return game === 'folded' || game === 'mural' || game === 'beat'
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
    folded: null,
    mural: null,
    beat: null,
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
    theme: seasonalThemeFor(new Date(now)),
    createdAt: now,
    updatedAt: now,
    timerSeconds: DEFAULT_TIMER_SECONDS,
    rounds: 5,
    players: [host],
    scoreMemory: {},
    gameId: null,
    phase: 'LOBBY',
    round: 0,
    phaseStartedAt: now,
    deadline: null,
    ready: [],
    log: [{ id: `${now}-welcome`, text: 'Party room opened. Invite the crew.', at: now, tone: 'good' }],
    trivia: null,
    draw: null,
    emoji: null,
    folded: null,
    mural: null,
    beat: null,
  }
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
    if (
      existing.name === profile.name &&
      existing.avatar === profile.avatar &&
      existing.color === profile.color
    ) {
      return state
    }
    return stamp(
      {
        ...state,
        players: state.players.map((p) =>
          p.id === id ? { ...p, name: profile.name, avatar: profile.avatar, color: profile.color } : p,
        ),
      },
      now,
    )
  }
  if (state.players.length >= MAX_PLAYERS) return state
  const player: Player = {
    id,
    name: profile.name || 'Mystery Guest',
    avatar: profile.avatar,
    color: profile.color,
    joinedAt: now,
    score: state.scoreMemory[id] ?? 0,
    isBot,
  }
  return stamp(
    {
      ...state,
      players: [...state.players, player],
      log: addLog(state, `${player.name} joined the party.`, 'good', now),
    },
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

/** Indices that fit a difficulty level. It falls back to easier items, then to the whole deck. */
function indicesForLevel(
  items: ReadonlyArray<{ level?: DifficultyLevel }>,
  level: DifficultyLevel,
): number[] {
  const all = items.map((_, index) => index)
  const exact = all.filter((index) => (items[index].level ?? 2) === level)
  if (exact.length) return exact
  const easier = all.filter((index) => (items[index].level ?? 2) <= level)
  return easier.length ? easier : all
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
  const level = difficultyForRound(state.round, state.rounds)
  const all = indicesForLevel(TRIVIA_QUESTIONS, level)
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
  const level = difficultyForRound(state.round, state.rounds)
  const draw = drawIndex(indicesForLevel(DRAW_WORDS, level), previous)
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
  const level = difficultyForRound(state.round, state.rounds)
  // The demo riddle on the intro screen stays out of the real rounds.
  const pool = indicesForLevel(EMOJI_RIDDLES, level).filter((index) => !EMOJI_RIDDLES[index].demo)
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

// ---------------------------------------------------------------- collaborative games

const STORY_REACTIONS = ['👀', '😱', '😂', '🔥']
const STORY_LINE_MAX = 140
const BEAT_LANES_COUNT = 5

function presentIds(state: PartyState, ids: string[]): string[] {
  return ids.filter((id) => state.players.some((p) => p.id === id))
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
  const participants = state.players.map((p) => p.id)
  const layout = layoutFor(participants.length)
  const tiles: Record<string, string> = {}
  for (const id of participants) {
    const player = playerById(state, id)
    tiles[id] = player?.isBot ? botTile(id) : EMPTY_TILE
  }
  const mural: MuralState = {
    participants,
    themeIndex: Math.floor(Math.random() * MURAL_THEMES.length),
    cols: layout.cols,
    rows: layout.rows,
    tiles,
    done: [],
  }
  return { ...state, mural }
}

function beatMask(steps: number[]): number {
  return steps.reduce((mask, step) => mask | (1 << step), 0)
}

/** A gentle starting groove, so the room hears something on the first bar. */
const DEFAULT_BEAT_ROWS = [
  beatMask([0, 8]),
  beatMask([4, 12]),
  beatMask([0, 2, 4, 6, 8, 10, 12, 14]),
  0,
  beatMask([0, 6, 10]),
  beatMask([2, 10]),
  0,
  0,
  0,
  0,
  0,
]

function setupBeat(state: PartyState): PartyState {
  const participants = state.players.map((p) => p.id)
  const lanes: Record<string, number> = {}
  participants.forEach((id, index) => {
    lanes[id] = index % BEAT_LANES_COUNT
  })
  const beat: BeatState = { participants, rows: [...DEFAULT_BEAT_ROWS], lanes }
  return { ...state, beat }
}

function setupCoop(state: PartyState, gameId: GameId): PartyState {
  if (gameId === 'folded') return setupFolded(state)
  if (gameId === 'mural') return setupMural(state)
  return setupBeat(state)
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
  const round = state.round + 1
  let next: PartyState = { ...resetGameFields(state), round, phase: 'INTRO', ready: [] }
  if (state.gameId === 'trivia') next = setupTrivia(next, now, previousQuestions)
  if (state.gameId === 'draw') next = setupDraw(next, now, previousWords)
  if (state.gameId === 'emoji') next = setupEmoji(next, now, previousRiddles)
  // Only the first round shows the reading gate. Later rounds start on their own after the scores.
  if (round === 1) return enter(next, 'INTRO', INTRO_SECONDS, now)
  return beginInput(next, now)
}

export function startGame(state: PartyState, gameId: GameId, now = Date.now()): PartyState {
  if (!state.players.length) return state
  const players = state.players.map((p) => ({ ...p, score: 0 }))
  let next: PartyState = {
    ...resetGameFields(state),
    players,
    scoreMemory: {},
    gameId,
    round: 0,
    phase: 'LOBBY',
    deadline: null,
    phaseStartedAt: now,
    ready: [],
  }
  const coop = isCoopGame(gameId)
  next = {
    ...next,
    log: addLog(
      next,
      coop
        ? `New session: ${GAME_LABELS[gameId]}. One shared piece, no scores.`
        : `New game: ${GAME_LABELS[gameId]}. ${state.rounds} rounds on the clock.`,
      'good',
      now,
    ),
  }
  if (coop) {
    const withSetup = setupCoop({ ...next, round: 1 }, gameId)
    const intro = gameId === 'folded' ? STORY_SETUP_SECONDS : INTRO_SECONDS
    return enter(withSetup, 'INTRO', intro, now)
  }
  return beginRound(next, now)
}

export const GAME_LABELS: Record<GameId, string> = {
  trivia: 'Quiz Rush',
  draw: 'Doodle Dash',
  emoji: 'Emoji Riddle',
  folded: 'Folded Tales',
  mural: 'Patchwork Panorama',
  beat: 'BeatWeave',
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
      ready: [],
      players: state.players.map((p) => ({ ...p, score: 0 })),
      scoreMemory: {},
      log: addLog(state, 'Back in the lobby. Pick the next game.', 'info', now),
    },
    now,
  )
}

function beginInput(state: PartyState, now: number): PartyState {
  if (!state.gameId) return state
  if (state.gameId === 'folded') return beginFolded(state, now)
  if (state.gameId === 'mural') return enter(state, 'INPUT', MURAL_SECONDS, now)
  if (state.gameId === 'beat') return enter(state, 'INPUT', BEAT_SECONDS, now)
  const level = difficultyForRound(state.round, state.rounds)
  return enter(state, 'INPUT', phaseSecondsFor(state.gameId, state.timerSeconds, level), now)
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
  return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
}

function finishTrivia(state: PartyState, now: number): PartyState {
  const st = state.trivia
  if (!st) return finishScoreboard(state, now)
  const present = activeParticipants(state)
  const correctIds = present.filter((id) => st.answers[id] === st.answer)
  const fastestId =
    [...correctIds].sort((a, b) => (st.answeredAt[a] ?? 0) - (st.answeredAt[b] ?? 0))[0] ?? null
  const points: Record<string, number> = {}
  for (const id of correctIds) points[id] = CORRECT_POINTS + (id === fastestId ? SPEED_BONUS : 0)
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
    if (state.round >= state.rounds) return state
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
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'draw') {
    if (state.phase === 'INPUT') return finishDraw(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'emoji') {
    if (state.phase === 'INPUT') return finishEmoji(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  return state
}

function isReady(state: PartyState): boolean {
  const game = state.gameId
  if (!game) return false
  const current = activeParticipants(state)
  if (!current.length) return false

  if (state.phase === 'INTRO') {
    const ready = state.ready ?? []
    return current.every((id) => ready.includes(id) || playerById(state, id)?.isBot)
  }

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
  return false
}

export function tick(state: PartyState, now = Date.now()): PartyState {
  if (state.phase === 'LOBBY') return state
  if (state.phase === 'INPUT' && isCoopGame(state.gameId)) return tickCoop(state, now)
  if (state.phase === 'SCOREBOARD' && state.round >= state.rounds) return state
  if (state.gameId === 'draw' && state.phase === 'INPUT' && state.draw) {
    if (!playerById(state, state.draw.drawerId)) return advancePhase(state, now)
  }
  if (state.deadline !== null && now >= state.deadline) return advancePhase(state, now)
  // Answers end the round at once. Only the intro keeps a short floor before it can be skipped.
  const earlyAdvanceMs = state.phase === 'INPUT' ? 0 : INTRO_EARLY_ADVANCE_MS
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
  return state
}

function award(state: PartyState, points: Record<string, number>): PartyState {
  return addRoundPoints(addPoints(state, points), points)
}

const HOST_ONLY = new Set<PartyAction['type']>([
  'config',
  'setTheme',
  'start',
  'begin',
  'skip',
  'nextRound',
  'lobby',
  'addBots',
  'removeBots',
  'replay',
  'foldedSpin',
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

  if (action.type === 'setTheme') {
    if (!isThemeId(action.theme)) return state
    if (state.theme === action.theme) return state
    return stamp(
      {
        ...state,
        theme: action.theme,
        log: addLog(state, `Room mood set to ${themeById(action.theme).name}.`, 'note', now),
      },
      now,
    )
  }

  if (action.type === 'start') {
    if (state.phase !== 'LOBBY') return state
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
    if (state.phase === 'INTRO') return beginInput(state, now)
    return state
  }

  if (action.type === 'introReady') {
    if (state.phase !== 'INTRO') return state
    const ready = state.ready ?? []
    if (ready.includes(actorId)) return state
    if (!gameParticipants(state).includes(actorId)) return state
    const next = stamp({ ...state, ready: [...ready, actorId] }, now)
    return isReady(next) ? advancePhase(next, now) : next
  }

  if (action.type === 'skip') {
    if (state.phase === 'INTRO') return beginInput(state, now)
    if (state.phase === 'LOBBY') return state
    if (state.phase === 'SCOREBOARD') {
      if (state.round < state.rounds) return beginRound(state, now)
      return state
    }
    return advancePhase(state, now)
  }

  if (action.type === 'nextRound') {
    if (state.phase === 'SCOREBOARD' && state.round < state.rounds) return beginRound(state, now)
    return state
  }

  if (action.type === 'lobby') {
    return backToLobby(state, now)
  }

  if (action.type === 'replay') {
    if (!state.gameId || !isCoopGame(state.gameId)) return state
    return startGame(state, state.gameId, now)
  }

  if (action.type === 'foldedSpin') {
    if (state.phase !== 'INTRO' || state.gameId !== 'folded' || !state.folded) return state
    const genre = Math.floor(Math.random() * STORY_GENRES.length)
    const next = { ...state, folded: { ...state.folded, genreIndex: genre, votes: { [actorId]: genre } } }
    return beginInput(next, now)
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
      const points = { [actorId]: DRAW_POINTS, [st.drawerId]: DRAWER_POINTS }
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
      const key = `${action.thread}:${line}`
      const hearts = state.folded.hearts.includes(key)
        ? state.folded.hearts.filter((item) => item !== key)
        : [...state.folded.hearts, key].slice(-200)
      return stamp({ ...state, folded: { ...state.folded, hearts } }, now)
    }

    case 'muralTile': {
      if (state.phase !== 'INPUT' || state.gameId !== 'mural' || !state.mural) return state
      if (!state.mural.participants.includes(actorId)) return state
      if (!isTilePayload(action.tile)) return state
      return stamp({ ...state, mural: { ...state.mural, tiles: { ...state.mural.tiles, [actorId]: action.tile } } }, now)
    }

    case 'muralDone': {
      if (state.phase !== 'INPUT' || state.gameId !== 'mural' || !state.mural) return state
      if (!state.mural.participants.includes(actorId) || state.mural.done.includes(actorId)) return state
      const done = [...state.mural.done, actorId]
      const present = presentIds(state, state.mural.participants)
      const finish = present.length > 0 && present.every((id) => done.includes(id))
      const next = stamp({ ...state, mural: { ...state.mural, done } }, now)
      return finish ? enter(next, 'REVEAL', null, now) : next
    }

    case 'beatToggle': {
      if (state.phase !== 'INPUT' || state.gameId !== 'beat' || !state.beat) return state
      const st = state.beat
      if (!st.participants.includes(actorId)) return state
      const row = Math.round(action.row)
      const step = Math.round(action.step)
      if (!Number.isInteger(row) || !Number.isInteger(step)) return state
      if (row < 0 || row >= st.rows.length || step < 0 || step >= 16) return state
      const lane = st.lanes[actorId]
      if (lane === undefined) return state
      if (actorId !== state.hostId && !laneRows(lane).includes(row)) return state
      const rows = st.rows.map((mask, index) =>
        index === row ? mask ^ (1 << step) : mask,
      )
      return stamp({ ...state, beat: { ...st, rows } }, now)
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
      const bonus = st.correctIds.length === 0 ? SPEED_BONUS : 0
      const next = award(
        {
          ...state,
          emoji: {
            ...st,
            guesses,
            correctIds: [...st.correctIds, actorId],
          },
        },
        { [actorId]: CORRECT_POINTS + bonus },
      )
      return stamp(next, now)
    }

    default:
      return state
  }
}

export function reconnectPlayers(state: PartyState, online: (id: string) => boolean, now: number): PartyState {
  const players = state.players.filter((p) => p.isBot || online(p.id))
  if (players.length === state.players.length) return state
  const memory = { ...state.scoreMemory }
  for (const player of state.players) {
    if (!player.isBot && !online(player.id)) memory[player.id] = player.score
  }
  return stamp({ ...state, players, scoreMemory: memory }, now)
}
