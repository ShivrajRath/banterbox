import type {
  AlibiState,
  AlibiVoteResult,
  AuctionPayout,
  AuctionResult,
  AuctionState,
  GameId,
  PartyAction,
  PartyState,
  Phase,
  PitchAward,
  PitchBadge,
  PitchState,
  Player,
  Profile,
  SpectrumResult,
  SpectrumState,
  TelephoneChain,
  TelephoneState,
  ThinkAlikeGroup,
  ThinkAlikeState,
  ThisOrThatState,
  TriviaState,
  WordBombResult,
  WordBombState,
} from '../types'
import {
  ALIBI_CARDS,
  HOT_TAKES,
  PITCH_CONSTRAINTS,
  PITCH_PRODUCTS,
  SPECTRUM_PAIRS,
  THINK_ALIKE_PROMPTS,
  THIS_OR_THAT,
  TRIVIA_QUESTIONS,
  WORD_BOMB_COMBOS,
} from './decks'
import { isDictionaryWord } from './dictionary'
import { emojiCount, hashString, shuffle } from '../lib/utils'
import { isThemeId, seasonalThemeFor, themeById } from '../lib/themes'
import {
  DEFAULT_TIMER_SECONDS,
  PHASE_TIMER_OPTIONS,
  PHONE_CHAIN_REVEAL_MS,
  TELEPHONE_REVEAL_SECONDS,
  type PhaseTimerSeconds,
} from './timers'

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 12

const INTRO_SECONDS = 60
const REVEAL_SECONDS = 32
const SCOREBOARD_SECONDS = 24
const EARLY_ADVANCE_MS = 5200
const PHONE_READ_MS = 12000

function activeParticipants(state: PartyState): string[] {
  const ids = gameParticipants(state)
  return ids.filter((id) => state.players.some((p) => p.id === id))
}

export function gameParticipants(state: PartyState): string[] {
  switch (state.gameId) {
    case 'spectrum':
      return state.spectrum?.participants ?? []
    case 'pitch':
      return state.pitch?.participants ?? []
    case 'alibi':
      return state.alibi?.participants ?? []
    case 'telephone':
      return state.telephone?.participants ?? []
    case 'auction':
      return state.auction?.participants ?? []
    case 'trivia':
      return state.trivia?.participants ?? []
    case 'thisorthat':
      return state.thisOrThat?.participants ?? []
    case 'wordbomb':
      return state.wordBomb?.participants ?? []
    case 'thinkalike':
      return state.thinkAlike?.participants ?? []
    default:
      return []
  }
}

export function playerById(state: PartyState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id)
}

function byId(players: Player[]): Record<string, Player> {
  return Object.fromEntries(players.map((p) => [p.id, p]))
}

function addLog(state: PartyState, text: string, tone: 'info' | 'good' | 'note', now: number): PartyState['log'] {
  const entry = {
    id: `${now}-${state.log.length}-${text.slice(0, 12).replace(/\s/g, '')}`,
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
    spectrum: null,
    pitch: null,
    alibi: null,
    telephone: null,
    auction: null,
    trivia: null,
    thisOrThat: null,
    wordBomb: null,
    thinkAlike: null,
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
    spectrum: null,
    pitch: null,
    alibi: null,
    telephone: null,
    auction: null,
    trivia: null,
    thisOrThat: null,
    wordBomb: null,
    thinkAlike: null,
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
    score: state.scoreMemory[id] ?? (state.gameId === 'auction' ? 100 : 0),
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

function introSeconds(game: GameId): number {
  if (game === 'alibi') return 75
  if (game === 'telephone') return 66
  return INTRO_SECONDS
}

function chooseCardIndex(size: number, round: number, roomCode: string): number {
  return (hashString(`${roomCode}-${round}`) + round * 13) % size
}

function drawIndexes(size: number, count: number, used: number[]): { indexes: number[]; used: number[] } {
  let base = used
  let pool = Array.from({ length: size }, (_, i) => i).filter((i) => !base.includes(i))
  if (pool.length < count) {
    base = []
    pool = Array.from({ length: size }, (_, i) => i)
  }
  const indexes = shuffle(pool).slice(0, count)
  return { indexes, used: [...base, ...indexes] }
}

function setupSpectrum(state: PartyState, now: number): PartyState {
  const participants = state.players.map((p) => p.id)
  const pairIndex = chooseCardIndex(SPECTRUM_PAIRS.length, state.round, state.roomCode)
  const clueGiver = state.players[(state.round - 1) % Math.max(1, state.players.length)]
  const target = 8 + Math.floor(Math.random() * 85)
  const spectrum: SpectrumState = {
    pairIndex,
    target,
    clueGiverId: clueGiver?.id ?? participants[0] ?? '',
    participants,
    clue: '',
    guesses: {},
    results: null,
    bonus: {},
  }
  return {
    ...state,
    spectrum,
    log: addLog(
      state,
      `Round ${state.round}: ${clueGiver?.name ?? 'Someone'} holds the secret target.`,
      'info',
      now,
    ),
  }
}

function setupPitch(state: PartyState, now: number): PartyState {
  const participants = state.players.map((p) => p.id)
  let usedProducts: number[] = []
  let usedConstraints: number[] = []
  const options: PitchState['options'] = {}
  for (const player of state.players) {
    const chosen: Array<{ product: string; constraint: string }> = []
    const productDraw = drawIndexes(PITCH_PRODUCTS.length, 2, usedProducts)
    usedProducts = productDraw.used
    const constraintDraw = drawIndexes(PITCH_CONSTRAINTS.length, 2, usedConstraints)
    usedConstraints = constraintDraw.used
    for (let i = 0; i < 2; i += 1) {
      chosen.push({
        product: PITCH_PRODUCTS[productDraw.indexes[i]],
        constraint: PITCH_CONSTRAINTS[constraintDraw.indexes[i]],
      })
    }
    options[player.id] = chosen
  }
  const pitch: PitchState = {
    participants,
    options,
    usedProducts,
    usedConstraints,
    submissions: {},
    order: [],
    ballots: {},
    awards: null,
  }
  return {
    ...state,
    pitch,
    log: addLog(state, `Round ${state.round}: two cursed briefs per founder. Choose wisely.`, 'info', now),
  }
}

function setupAlibi(state: PartyState, now: number): PartyState {
  const participants = state.players.map((p) => p.id)
  const card = ALIBI_CARDS[chooseCardIndex(ALIBI_CARDS.length, state.round + 3, state.roomCode)]
  const impostorCount = participants.length >= 7 ? 2 : 1
  const impostors = shuffle(participants).slice(0, Math.min(impostorCount, participants.length))
  const alibi: AlibiState = {
    card,
    participants,
    impostors,
    alibis: {},
    votes: {},
    results: null,
  }
  return {
    ...state,
    alibi,
    log: addLog(state, `Round ${state.round}: ${card.scenario}.`, 'info', now),
  }
}

function setupTelephone(state: PartyState, now: number): PartyState {
  const participants = state.players.map((p) => p.id)
  const order = shuffle(participants)
  const n = order.length
  const chains: TelephoneChain[] = order.map((authorId, index) => ({
    id: `chain-${state.round}-${authorId}`,
    authorId,
    translatorId: n > 1 ? order[(index + 1) % n] : authorId,
    guesserId: n > 2 ? order[(index + 2) % n] : authorId,
    phrase: '',
    emojis: '',
    guess: '',
  }))
  const telephone: TelephoneState = {
    participants,
    chains,
    step: 1,
    stars: {},
    starred: null,
  }
  return { ...state, telephone, log: addLog(state, `Round ${state.round}: the whisper chain begins.`, 'info', now) }
}

function setupAuction(state: PartyState, now: number, previousTakes: number[]): PartyState {
  const participants = state.players.map((p) => p.id)
  const draw = drawIndexes(HOT_TAKES.length, 1, previousTakes)
  const stipend: Record<string, number> = {}
  let players = state.players
  for (const player of players) {
    if (player.score < 10) {
      const tip = 10 - player.score
      stipend[player.id] = tip
      players = players.map((p) => (p.id === player.id ? { ...p, score: p.score + tip } : p))
    }
  }
  const auction: AuctionState = {
    takeIndex: draw.indexes[0],
    usedTakes: draw.used,
    participants,
    bets: {},
    result: null,
    stipend,
  }
  return {
    ...state,
    players,
    auction,
    log: addLog(
      state,
      Object.keys(stipend).length
        ? `Round ${state.round}: the house tipped a few low rollers 10 tokens.`
        : `Round ${state.round}: place your secret bets.`,
      'info',
      now,
    ),
  }
}

function setupTrivia(state: PartyState, now: number, previous: number[]): PartyState {
  const draw = drawIndexes(TRIVIA_QUESTIONS.length, 1, previous)
  const question = TRIVIA_QUESTIONS[draw.indexes[0]]
  const trivia: TriviaState = {
    participants: state.players.map((p) => p.id),
    questionIndex: draw.indexes[0],
    usedQuestions: draw.used,
    answers: {},
    answeredAt: {},
    fastestId: null,
  }
  return {
    ...state,
    trivia,
    log: addLog(
      state,
      `Round ${state.round}: ${question?.category ?? 'Trivia'} question. Four answers, one is right.`,
      'info',
      now,
    ),
  }
}

function setupThisOrThat(
  state: PartyState,
  now: number,
  previous: number[],
  carry: number | null,
): PartyState {
  let used = previous
  let champion = carry
  if (champion === null) {
    const draw = drawIndexes(THIS_OR_THAT.length, 1, used)
    used = draw.used
    champion = draw.indexes[0]
  }
  const challengerDraw = drawIndexes(THIS_OR_THAT.length, 1, used)
  used = challengerDraw.used
  const challenger = challengerDraw.indexes[0]
  const thisOrThat: ThisOrThatState = {
    participants: state.players.map((p) => p.id),
    pair: [champion, challenger],
    used,
    votes: {},
    result: null,
  }
  const left = THIS_OR_THAT[champion]?.label ?? 'Option A'
  const right = THIS_OR_THAT[challenger]?.label ?? 'Option B'
  return {
    ...state,
    thisOrThat,
    log: addLog(state, `Round ${state.round}: ${left} or ${right}?`, 'info', now),
  }
}

function setupWordBomb(state: PartyState, now: number, previous: string[]): PartyState {
  const available = WORD_BOMB_COMBOS.filter((combo) => !previous.includes(combo))
  const pool = available.length ? available : WORD_BOMB_COMBOS
  const combo = pool[chooseCardIndex(pool.length, state.round + 2, state.roomCode)]
  const wordBomb: WordBombState = {
    participants: state.players.map((p) => p.id),
    combo,
    usedCombos: [...previous, combo],
    words: {},
    results: null,
  }
  return {
    ...state,
    wordBomb,
    log: addLog(state, `Round ${state.round}: the bomb shows ${combo}. Type a word before it blows.`, 'info', now),
  }
}

function setupThinkAlike(state: PartyState, now: number, previous: number[]): PartyState {
  const draw = drawIndexes(THINK_ALIKE_PROMPTS.length, 1, previous)
  const prompt = THINK_ALIKE_PROMPTS[draw.indexes[0]]
  const thinkAlike: ThinkAlikeState = {
    participants: state.players.map((p) => p.id),
    promptIndex: draw.indexes[0],
    usedPrompts: draw.used,
    answers: {},
    groups: null,
  }
  return {
    ...state,
    thinkAlike,
    log: addLog(state, `Round ${state.round}: ${prompt?.prompt ?? 'A think-alike prompt.'}`, 'info', now),
  }
}

function beginRound(state: PartyState, now: number): PartyState {
  const round = state.round + 1
  const previousTakes = state.auction?.usedTakes ?? []
  const previousQuestions = state.trivia?.usedQuestions ?? []
  const previousPrompts = state.thinkAlike?.usedPrompts ?? []
  const previousCombos = state.wordBomb?.usedCombos ?? []
  const previousPairs = state.thisOrThat?.used ?? []
  const previousResult = state.thisOrThat?.result ?? null
  const carry = previousResult ? (state.thisOrThat?.pair[previousResult.winner ?? 0] ?? null) : null
  let next: PartyState = {
    ...resetGameFields(state),
    round,
    phase: 'INTRO',
    ready: [],
  }
  if (state.gameId === 'spectrum') next = setupSpectrum(next, now)
  if (state.gameId === 'pitch') next = setupPitch(next, now)
  if (state.gameId === 'alibi') next = setupAlibi(next, now)
  if (state.gameId === 'telephone') next = setupTelephone(next, now)
  if (state.gameId === 'auction') next = setupAuction(next, now, previousTakes)
  if (state.gameId === 'trivia') next = setupTrivia(next, now, previousQuestions)
  if (state.gameId === 'thisorthat') next = setupThisOrThat(next, now, previousPairs, carry)
  if (state.gameId === 'wordbomb') next = setupWordBomb(next, now, previousCombos)
  if (state.gameId === 'thinkalike') next = setupThinkAlike(next, now, previousPrompts)
  return enter(next, 'INTRO', introSeconds(state.gameId ?? 'spectrum'), now)
}

export function startGame(state: PartyState, gameId: GameId, now = Date.now()): PartyState {
  if (!state.players.length) return state
  const players = state.players.map((p) => ({ ...p, score: gameId === 'auction' ? 100 : 0 }))
  let next: PartyState = {
    ...resetGameFields(state),
    players,
    scoreMemory: {},
    gameId,
    round: 0,
    phase: 'LOBBY',
    deadline: null,
    phaseStartedAt: now,
  }
  next = {
    ...next,
    log: addLog(next, `New game: ${GAME_LABELS[gameId]}. ${state.rounds} rounds on the clock.`, 'good', now),
  }
  return beginRound(next, now)
}

export const GAME_LABELS: Record<GameId, string> = {
  spectrum: 'Spectrum Sync',
  pitch: 'Pitch Imperfect',
  alibi: 'Alibi Detective',
  telephone: 'Emoji Telephone',
  auction: 'Hot Take Auction',
  trivia: 'Trivia Night',
  thisorthat: 'This or That',
  wordbomb: 'Word Bomb',
  thinkalike: 'Think Alike',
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
  switch (state.gameId) {
    case 'spectrum':
      return enter(state, 'INPUT', state.timerSeconds, now)
    case 'telephone':
      return enter(state, 'INPUT', state.timerSeconds, now)
    case 'thisorthat':
      return enter(state, 'VOTE', state.timerSeconds, now)
    default:
      return enter(state, 'INPUT', state.timerSeconds, now)
  }
}

function addPoints(state: PartyState, points: Record<string, number>): PartyState {
  const hasPoints = Object.values(points).some((n) => n !== 0)
  if (!hasPoints) return state
  return {
    ...state,
    players: state.players.map((p) => (points[p.id] ? { ...p, score: Math.max(0, p.score + points[p.id]) } : p)),
  }
}

function finishSpectrum(state: PartyState, now: number): PartyState {
  const st = state.spectrum
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const guesses = Object.entries(st.guesses)
    .filter(([id]) => id !== st.clueGiverId)
    .sort((a, b) => Math.abs(a[1] - st.target) - Math.abs(b[1] - st.target))
  const rows = guesses.map(([playerId, guess]) => ({
    playerId,
    guess,
    distance: Math.abs(guess - st.target),
    base: 0,
    twin: 0,
    total: 0,
  }))
  const twins = new Set<string>()
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      if (Math.abs(rows[i].guess - rows[j].guess) <= 3) {
        twins.add(rows[i].playerId)
        twins.add(rows[j].playerId)
      }
    }
  }
  const results: SpectrumResult[] = rows.map((row) => {
    const base = row.distance <= 5 ? 4 : row.distance <= 12 ? 2 : 0
    const twin = twins.has(row.playerId) ? 1 : 0
    return { ...row, base, twin, total: base + twin }
  })
  const clueBonus = Math.min(4, results.filter((r) => r.base === 4).length)
  const points: Record<string, number> = {}
  for (const result of results) points[result.playerId] = (points[result.playerId] ?? 0) + result.total
  if (clueBonus) points[st.clueGiverId] = (points[st.clueGiverId] ?? 0) + clueBonus
  const next = addPoints(state, points)
  const closest = results[0]
  return enter(
    {
      ...next,
      spectrum: { ...st, results, bonus: { [st.clueGiverId]: clueBonus } },
      log: addLog(
        next,
        closest
          ? `Target ${st.target}. ${playerById(next, closest.playerId)?.name ?? 'Someone'} was closest at ${closest.guess}.`
          : `Target ${st.target}. Nobody locked a guess. Bold strategy.`,
        'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS,
    now,
  )
}

function finishPitch(state: PartyState, now: number): PartyState {
  const st = state.pitch
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const valid = new Set(Object.keys(st.submissions))
  const badgesByPlayer = new Map<string, PitchBadge[]>()
  for (const playerId of valid) badgesByPlayer.set(playerId, [])
  for (const ballot of Object.values(st.ballots)) {
    for (const badge of ['fundable', 'unhinged', 'useful'] as PitchBadge[]) {
      const target = ballot[badge]
      if (valid.has(target)) badgesByPlayer.get(target)?.push(badge)
    }
  }
  const awards: PitchAward[] = [...valid].map((playerId) => {
    const badges = badgesByPlayer.get(playerId) ?? []
    return { playerId, badges, points: badges.length * 2 }
  })
  const points: Record<string, number> = {}
  for (const award of awards) points[award.playerId] = award.points
  const next = addPoints(state, points)
  const best = awards.reduce<PitchAward | null>(
    (top, award) => (!top || award.points > top.points ? award : top),
    null,
  )
  return enter(
    {
      ...next,
      pitch: { ...st, awards },
      log: addLog(
        next,
        best && best.points > 0
          ? `${playerById(next, best.playerId)?.name ?? 'Someone'} won the badge battle with ${best.points} points.`
          : 'The pitches were so balanced that nobody won a badge.',
        'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS,
    now,
  )
}

function finishAlibi(state: PartyState, now: number): PartyState {
  const st = state.alibi
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const votesFor = new Map<string, number>()
  for (const suspect of Object.values(st.votes)) votesFor.set(suspect, (votesFor.get(suspect) ?? 0) + 1)
  const maxVotes = Math.max(0, ...votesFor.values())
  const points: Record<string, number> = {}
  const results: AlibiVoteResult[] = st.impostors.map((impostorId) => {
    const votes = votesFor.get(impostorId) ?? 0
    const caught = maxVotes > 0 && votes === maxVotes
    const impostorPoints = caught ? 0 : 6
    if (impostorPoints) points[impostorId] = (points[impostorId] ?? 0) + impostorPoints
    for (const [voterId, suspectId] of Object.entries(st.votes)) {
      if (suspectId !== impostorId) continue
      points[voterId] = (points[voterId] ?? 0) + (caught ? 3 : 1)
    }
    return { suspectId: impostorId, votes, caught, points: impostorPoints }
  })
  for (const result of results) {
    if (result.caught) result.points = 0
  }
  const next = addPoints(state, points)
  const anyCaught = results.some((r) => r.caught)
  return enter(
    {
      ...next,
      alibi: { ...st, results },
      log: addLog(
        next,
        anyCaught
          ? 'The room caught an impostor. Suspiciously good teamwork.'
          : 'The impostor slipped away. The passphrase stays a mystery.',
        anyCaught ? 'good' : 'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS,
    now,
  )
}

function fillPhoneFallbacks(state: PartyState, _now: number): { state: PartyState; st: TelephoneState } {
  const st = state.telephone
  if (!st) return { state, st: st as unknown as TelephoneState }
  let changed = false
  const chains = st.chains.map((chain) => {
    if (st.step === 1 && !chain.phrase) {
      changed = true
      return {
        ...chain,
        phrase: `A very mysterious silence (${playerById(state, chain.authorId)?.name ?? 'someone'}'s cue was missed)`.slice(
          0,
          160,
        ),
      }
    }
    if (st.step === 2 && !chain.emojis) {
      changed = true
      return { ...chain, emojis: '🤷‍♀️🎈🫥✨' }
    }
    if (st.step === 3 && !chain.guess) {
      changed = true
      return { ...chain, guess: 'A confusing but memorable scene' }
    }
    return chain
  })
  const next = changed ? { ...state, telephone: { ...st, chains } } : state
  return { state: next, st: { ...st, chains } }
}

function scorePhoneStars(state: PartyState, now: number): PartyState {
  const st = state.telephone
  if (!st || st.starred) return state
  const counts: Record<string, number> = {}
  for (const chainId of Object.values(st.stars)) {
    if (st.chains.some((c) => c.id === chainId)) counts[chainId] = (counts[chainId] ?? 0) + 1
  }
  const points: Record<string, number> = {}
  for (const chain of st.chains) {
    const stars = counts[chain.id] ?? 0
    if (!stars) continue
    for (const member of [chain.authorId, chain.translatorId, chain.guesserId]) {
      points[member] = (points[member] ?? 0) + stars
    }
  }
  const next = addPoints(state, points)
  return {
    ...next,
    telephone: { ...st, starred: counts },
    log: addLog(
      next,
      Object.keys(counts).length
        ? 'Stars counted. The chain that made the least sense usually wins.'
        : 'No stars this round. The chains remain undefeated.',
      'note',
      now,
    ),
  }
}

function finishAuction(state: PartyState, now: number): PartyState {
  const st = state.auction
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS + 4, now)
  const entries = Object.entries(st.bets)
  const agree = entries.filter(([, bet]) => bet.stance === 'agree').length
  const total = entries.length
  const percent = total ? Math.round((agree / total) * 100) : 0
  const payouts: AuctionPayout[] = entries.map(([playerId, bet]) => {
    const distance = Math.abs(bet.percent - percent)
    const hit: AuctionPayout['hit'] = distance === 0 ? 'triple' : distance <= 5 ? 'double' : 'miss'
    const delta = hit === 'triple' ? bet.bet * 2 : hit === 'double' ? bet.bet : -bet.bet
    return { playerId, delta, hit, distance }
  })
  const result: AuctionResult = { agree, disagree: total - agree, total, percent, payouts }
  const points: Record<string, number> = {}
  for (const payout of payouts) points[payout.playerId] = payout.delta
  const next = addPoints(state, points)
  return enter(
    {
      ...next,
      auction: { ...st, result },
      log: addLog(next, `The room landed at ${percent}% agree. The market has spoken.`, 'note', now),
    },
    'REVEAL',
    REVEAL_SECONDS + 4,
    now,
  )
}

function finishTrivia(state: PartyState, now: number): PartyState {
  const st = state.trivia
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const question = TRIVIA_QUESTIONS[st.questionIndex]
  if (!question) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const correct = Object.entries(st.answers).filter(([, choice]) => choice === question.answer)
  // One speed bonus only. If two answers land in the same tick, the first one received wins it.
  const fastestId = correct.reduce<string | null>((best, [id]) => {
    if (best === null) return id
    const at = st.answeredAt[id] ?? Number.MAX_SAFE_INTEGER
    const bestAt = st.answeredAt[best] ?? Number.MAX_SAFE_INTEGER
    return at < bestAt ? id : best
  }, null)
  const points: Record<string, number> = {}
  for (const [id] of correct) {
    points[id] = 3 + (id === fastestId ? 2 : 0)
  }
  const next = addPoints(state, points)
  return enter(
    {
      ...next,
      trivia: { ...st, fastestId },
      log: addLog(
        next,
        correct.length
          ? `Round ${state.round}: ${correct.length} of ${st.participants.length} got “${question.choices[question.answer]}”.`
          : `Round ${state.round}: nobody got “${question.choices[question.answer]}”. Bold room.`,
        correct.length ? 'good' : 'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS + 4,
    now,
  )
}

function finishThisOrThat(state: PartyState, now: number): PartyState {
  const st = state.thisOrThat
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const entries = Object.entries(st.votes)
  const a = entries.filter(([, side]) => side === 0).length
  const b = entries.length - a
  const tie = a === b
  const winner: 0 | 1 | null = tie ? null : a > b ? 0 : 1
  const points: Record<string, number> = {}
  for (const [id, side] of entries) {
    if (tie) points[id] = 1
    else if (side === winner) points[id] = 2
  }
  const next = addPoints(state, points)
  const left = THIS_OR_THAT[st.pair[0]]?.label ?? 'Option A'
  const right = THIS_OR_THAT[st.pair[1]]?.label ?? 'Option B'
  return enter(
    {
      ...next,
      thisOrThat: { ...st, result: { a, b, winner, tie } },
      log: addLog(
        next,
        entries.length
          ? tie
            ? `${left} and ${right} split the room ${a}–${b}. Everyone scores 1.`
            : `${winner === 0 ? left : right} wins ${Math.max(a, b)}–${Math.min(a, b)}.`
          : 'Nobody voted. The options feel unseen.',
        entries.length ? 'note' : 'info',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS,
    now,
  )
}

function finishWordBomb(state: PartyState, now: number): PartyState {
  const st = state.wordBomb
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const rows = st.participants.map((playerId) => {
    const word = normalizeWord(st.words[playerId] ?? '')
    return { playerId, word, valid: wordBombValid(word, st.combo) }
  })
  const counts = new Map<string, number>()
  for (const row of rows) {
    if (!row.valid) continue
    counts.set(row.word, (counts.get(row.word) ?? 0) + 1)
  }
  const validRows = rows.filter((row) => row.valid)
  const longest = validRows.length ? Math.max(...validRows.map((row) => row.word.length)) : 0
  const points: Record<string, number> = {}
  const results: WordBombResult[] = rows.map((row) => {
    const unique = row.valid && (counts.get(row.word) ?? 0) === 1
    const longestWord = row.valid && longest >= 3 && row.word.length === longest
    const rowPoints = row.valid ? 3 + (unique ? 2 : 0) + (longestWord ? 2 : 0) : 0
    if (rowPoints) points[row.playerId] = rowPoints
    return { playerId: row.playerId, word: row.word, valid: row.valid, unique, longest: longestWord, points: rowPoints }
  })
  const next = addPoints(state, points)
  const best = results.filter((result) => result.longest).map((result) => result.word)[0]
  return enter(
    {
      ...next,
      wordBomb: { ...st, results },
      log: addLog(
        next,
        validRows.length
          ? `Bomb defused with ${validRows.length} valid word${validRows.length === 1 ? '' : 's'}. Longest: ${best ?? '—'}.`
          : `The bomb showed ${st.combo} and nobody typed a word. The bomb wins.`,
        validRows.length ? 'good' : 'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS,
    now,
  )
}

function finishThinkAlike(state: PartyState, now: number): PartyState {
  const st = state.thinkAlike
  if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
  const grouped = new Map<string, { label: string; members: string[] }>()
  for (const id of st.participants) {
    const raw = (st.answers[id] ?? '').trim()
    const key = thinkAlikeKey(raw)
    if (!key) continue
    const existing = grouped.get(key)
    if (existing) {
      existing.members.push(id)
      continue
    }
    grouped.set(key, { label: raw, members: [id] })
  }
  const groups: ThinkAlikeGroup[] = [...grouped.entries()]
    .map(([key, group]) => ({
      key,
      label: group.label,
      members: group.members,
      points: group.members.length > 1 ? Math.min(3, group.members.length - 1) : 0,
    }))
    .sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label))
  const points: Record<string, number> = {}
  for (const group of groups) {
    if (!group.points) continue
    for (const member of group.members) points[member] = group.points
  }
  const next = addPoints(state, points)
  const biggest = groups[0]
  const matched = groups.filter((group) => group.points > 0).reduce((total, group) => total + group.members.length, 0)
  return enter(
    {
      ...next,
      thinkAlike: { ...st, groups },
      log: addLog(
        next,
        biggest && biggest.members.length > 1
          ? `“${biggest.label}” brought ${biggest.members.length} players together. ${matched} of ${st.participants.length} scored.`
          : 'Nobody thought alike. Everybody thought alone.',
        matched ? 'good' : 'note',
        now,
      ),
    },
    'REVEAL',
    REVEAL_SECONDS + 4,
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

  if (game === 'spectrum') {
    if (state.phase === 'INPUT') {
      const st = state.spectrum
      const fallback = st && !st.clue ? 'No clue arrived. Trust your gut and your worst instincts.' : null
      const next = st && fallback ? { ...state, spectrum: { ...st, clue: fallback } } : state
      return enter(next, 'VOTE', state.timerSeconds, now)
    }
    if (state.phase === 'VOTE') return finishSpectrum(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'pitch') {
    if (state.phase === 'INPUT') {
      const st = state.pitch
      if (!st) return enter(state, 'REVEAL', REVEAL_SECONDS, now)
      const order = shuffle(Object.keys(st.submissions))
      if (!order.length) {
        return enter(
          {
            ...state,
            pitch: { ...st, order, awards: [] },
            log: addLog(state, 'No pitches made it in. The investors have left the building.', 'note', now),
          },
          'REVEAL',
          REVEAL_SECONDS,
          now,
        )
      }
      return enter({ ...state, pitch: { ...st, order } }, 'VOTE', state.timerSeconds, now)
    }
    if (state.phase === 'VOTE') return finishPitch(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'alibi') {
    if (state.phase === 'INPUT') {
      if (!Object.keys(state.alibi?.alibis ?? {}).length) {
        return enter(state, 'REVEAL', REVEAL_SECONDS, now)
      }
      return enter(state, 'VOTE', state.timerSeconds, now)
    }
    if (state.phase === 'VOTE') return finishAlibi(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'telephone') {
    if (state.phase === 'INPUT' && state.telephone?.step === 1) {
      const filled = fillPhoneFallbacks(state, now)
      return enter(
        {
          ...filled.state,
          telephone: { ...filled.st, step: 2 },
          log: addLog(filled.state, 'Phrases are in. Time to speak fluent emoji.', 'info', now),
        },
        'INPUT',
        state.timerSeconds,
        now,
      )
    }
    if (state.phase === 'INPUT' && state.telephone?.step === 2) {
      const filled = fillPhoneFallbacks(state, now)
      return enter(
        {
          ...filled.state,
          telephone: { ...filled.st, step: 3 },
          log: addLog(filled.state, 'Emojis dispatched. Decode with confidence.', 'info', now),
        },
        'GUESS',
        state.timerSeconds,
        now,
      )
    }
    if (state.phase === 'GUESS') {
      const filled = fillPhoneFallbacks(state, now)
      return enter({ ...filled.state, telephone: { ...filled.st, step: 3 } }, 'REVEAL', TELEPHONE_REVEAL_SECONDS, now)
    }
    if (state.phase === 'REVEAL') {
      const scored = scorePhoneStars(state, now)
      return enter(scored, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'auction') {
    if (state.phase === 'INPUT') return finishAuction(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'trivia') {
    if (state.phase === 'INPUT') return finishTrivia(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'thisorthat') {
    if (state.phase === 'VOTE') return finishThisOrThat(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'wordbomb') {
    if (state.phase === 'INPUT') return finishWordBomb(state, now)
    if (state.phase === 'REVEAL') {
      return enter(state, 'SCOREBOARD', state.round >= state.rounds ? null : SCOREBOARD_SECONDS, now)
    }
  }

  if (game === 'thinkalike') {
    if (state.phase === 'INPUT') return finishThinkAlike(state, now)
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

  // The intro waits for real people to read it. Bots are ready at once.
  if (state.phase === 'INTRO') {
    const ready = state.ready ?? []
    return current.every((id) => ready.includes(id) || playerById(state, id)?.isBot)
  }

  if (game === 'spectrum' && state.phase === 'VOTE' && state.spectrum) {
    const st = state.spectrum
    const guessers = current.filter((id) => id !== st.clueGiverId)
    return guessers.length > 0 && guessers.every((id) => st.guesses[id] !== undefined)
  }
  if (game === 'pitch' && state.phase === 'INPUT' && state.pitch) {
    return current.every((id) => state.pitch?.submissions[id] !== undefined)
  }
  if (game === 'pitch' && state.phase === 'VOTE' && state.pitch) {
    const st = state.pitch
    return Object.keys(st.submissions).length >= 3 && current.every((id) => st.ballots[id] !== undefined)
  }
  if (game === 'alibi' && state.phase === 'INPUT' && state.alibi) {
    return current.every((id) => state.alibi?.alibis[id] !== undefined)
  }
  if (game === 'alibi' && state.phase === 'VOTE' && state.alibi) {
    return current.every((id) => state.alibi?.votes[id] !== undefined)
  }
  if (game === 'telephone' && state.telephone) {
    const st = state.telephone
    if (state.phase === 'INPUT' && st.step === 1) {
      return current.every((id) => st.chains.some((c) => c.authorId === id && c.phrase))
    }
    if (state.phase === 'INPUT' && st.step === 2) {
      return current.every((id) => st.chains.some((c) => c.translatorId === id && c.emojis))
    }
    if (state.phase === 'GUESS') {
      return current.every((id) => st.chains.some((c) => c.guesserId === id && c.guess))
    }
    if (state.phase === 'REVEAL') {
      return current.every((id) => st.stars[id] !== undefined)
    }
  }
  if (game === 'auction' && state.phase === 'INPUT' && state.auction) {
    return current.every((id) => state.auction?.bets[id] !== undefined)
  }
  if (game === 'trivia' && state.phase === 'INPUT' && state.trivia) {
    return current.every((id) => state.trivia?.answers[id] !== undefined)
  }
  if (game === 'thisorthat' && state.phase === 'VOTE' && state.thisOrThat) {
    return current.every((id) => state.thisOrThat?.votes[id] !== undefined)
  }
  if (game === 'wordbomb' && state.phase === 'INPUT' && state.wordBomb) {
    return current.every((id) => state.wordBomb?.words[id] !== undefined)
  }
  if (game === 'thinkalike' && state.phase === 'INPUT' && state.thinkAlike) {
    return current.every((id) => state.thinkAlike?.answers[id] !== undefined)
  }
  return false
}

export function tick(state: PartyState, now = Date.now()): PartyState {
  if (state.phase === 'LOBBY') return state
  if (state.phase === 'SCOREBOARD' && state.round >= state.rounds) return state
  if (state.deadline !== null && now >= state.deadline) return advancePhase(state, now)
  if (now - state.phaseStartedAt >= EARLY_ADVANCE_MS && isReady(state)) {
    if (state.gameId === 'telephone' && state.phase === 'REVEAL' && state.telephone) {
      // Chains reveal one at a time. Give the room time to see and read all of them.
      const readTime = Math.max(PHONE_READ_MS, state.telephone.chains.length * PHONE_CHAIN_REVEAL_MS + 6000)
      if (now - state.phaseStartedAt < readTime) return state
    }
    return advancePhase(state, now)
  }
  return state
}

function sanitizeText(text: string, max: number): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, max)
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

  if (!actor) return state

  switch (action.type) {
    case 'spectrumClue': {
      if (state.phase !== 'INPUT' || state.gameId !== 'spectrum' || !state.spectrum) return state
      if (actorId !== state.spectrum.clueGiverId) return state
      const clue = sanitizeText(action.text, 140)
      if (clue.length < 1) return state
      const next = {
        ...state,
        spectrum: { ...state.spectrum, clue },
        log: addLog(state, `${actor.name} dropped the clue: "${clue}"`, 'note', now),
      }
      return enter(next, 'VOTE', state.timerSeconds, now)
    }
    case 'spectrumGuess': {
      if (state.phase !== 'VOTE' || state.gameId !== 'spectrum' || !state.spectrum) return state
      if (actorId === state.spectrum.clueGiverId) return state
      if (!state.spectrum.participants.includes(actorId)) return state
      const value = Math.max(0, Math.min(100, Math.round(action.value)))
      const next = stamp(
        {
          ...state,
          spectrum: {
            ...state.spectrum,
            guesses: { ...state.spectrum.guesses, [actorId]: value },
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'pitchSubmit': {
      if (state.phase !== 'INPUT' || state.gameId !== 'pitch' || !state.pitch) return state
      if (!state.pitch.participants.includes(actorId)) return state
      const option = state.pitch.options[actorId]?.[action.optionIndex]
      if (!option) return state
      const text = sanitizeText(action.text, 190)
      if (text.length < 8) return state
      const next = stamp(
        {
          ...state,
          pitch: {
            ...state.pitch,
            submissions: {
              ...state.pitch.submissions,
              [actorId]: {
                optionIndex: action.optionIndex,
                product: option.product,
                constraint: option.constraint,
                text,
              },
            },
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'pitchBallot': {
      if (state.phase !== 'VOTE' || state.gameId !== 'pitch' || !state.pitch) return state
      if (!state.pitch.participants.includes(actorId)) return state
      const st = state.pitch
      const valid = new Set(Object.keys(st.submissions))
      const values = [action.ballot.fundable, action.ballot.unhinged, action.ballot.useful]
      if (values.some((v) => !valid.has(v))) return state
      if (new Set(values).size !== 3) return state
      if (valid.size >= 4 && values.includes(actorId)) return state
      const next = stamp(
        { ...state, pitch: { ...st, ballots: { ...st.ballots, [actorId]: action.ballot } } },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'alibiSubmit': {
      if (state.phase !== 'INPUT' || state.gameId !== 'alibi' || !state.alibi) return state
      if (!state.alibi.participants.includes(actorId)) return state
      const text = sanitizeText(action.text, 190)
      if (text.length < 8) return state
      const next = stamp(
        { ...state, alibi: { ...state.alibi, alibis: { ...state.alibi.alibis, [actorId]: text } } },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'alibiVote': {
      if (state.phase !== 'VOTE' || state.gameId !== 'alibi' || !state.alibi) return state
      if (!state.alibi.participants.includes(actorId)) return state
      if (action.suspectId === actorId) return state
      if (!state.alibi.participants.includes(action.suspectId)) return state
      const next = stamp(
        { ...state, alibi: { ...state.alibi, votes: { ...state.alibi.votes, [actorId]: action.suspectId } } },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'phonePhrase': {
      if (state.phase !== 'INPUT' || state.telephone?.step !== 1) return state
      if (!state.telephone.participants.includes(actorId)) return state
      const text = sanitizeText(action.text, 140)
      if (text.length < 4) return state
      const st = state.telephone
      const next = stamp(
        {
          ...state,
          telephone: {
            ...st,
            chains: st.chains.map((c) => (c.authorId === actorId ? { ...c, phrase: text } : c)),
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'phoneEmoji': {
      if (state.phase !== 'INPUT' || state.telephone?.step !== 2) return state
      const st = state.telephone
      if (!st.participants.includes(actorId)) return state
      if (emojiCount(action.emojis) < 4 || emojiCount(action.emojis) > 6) return state
      const next = stamp(
        {
          ...state,
          telephone: {
            ...st,
            chains: st.chains.map((c) => (c.translatorId === actorId ? { ...c, emojis: action.emojis } : c)),
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'phoneGuess': {
      if (state.phase !== 'GUESS' || state.gameId !== 'telephone' || !state.telephone) return state
      const st = state.telephone
      if (!st.participants.includes(actorId)) return state
      const text = sanitizeText(action.text, 140)
      if (text.length < 2) return state
      const next = stamp(
        {
          ...state,
          telephone: {
            ...st,
            chains: st.chains.map((c) => (c.guesserId === actorId ? { ...c, guess: text } : c)),
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'phoneStar': {
      if (state.phase !== 'REVEAL' || state.gameId !== 'telephone' || !state.telephone) return state
      const st = state.telephone
      if (!st.participants.includes(actorId)) return state
      const chain = st.chains.find((c) => c.id === action.chainId)
      if (!chain) return state
      const mine = chain.authorId === actorId || chain.translatorId === actorId || chain.guesserId === actorId
      const options = st.chains.filter(
        (c) => c.authorId !== actorId && c.translatorId !== actorId && c.guesserId !== actorId,
      )
      if (mine && options.length > 0) return state
      return stamp({ ...state, telephone: { ...st, stars: { ...st.stars, [actorId]: action.chainId } } }, now)
    }
    case 'auctionBet': {
      if (state.phase !== 'INPUT' || state.gameId !== 'auction' || !state.auction) return state
      if (!state.auction.participants.includes(actorId)) return state
      if (action.stance !== 'agree' && action.stance !== 'disagree') return state
      const percent = Math.max(0, Math.min(100, Math.round(action.percent)))
      const bet = [10, 25, 50].includes(action.bet) ? action.bet : 10
      if (bet > actor.score) return state
      const next = stamp(
        {
          ...state,
          auction: {
            ...state.auction,
            bets: { ...state.auction.bets, [actorId]: { stance: action.stance, percent, bet } },
          },
        },
        now,
      )
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'triviaAnswer': {
      if (state.phase !== 'INPUT' || state.gameId !== 'trivia' || !state.trivia) return state
      const st = state.trivia
      if (!st.participants.includes(actorId)) return state
      if (st.answers[actorId] !== undefined) return state
      const question = TRIVIA_QUESTIONS[st.questionIndex]
      if (!question) return state
      const choice = Math.round(action.choice)
      if (!Number.isFinite(choice) || choice < 0 || choice >= question.choices.length) return state
      const next = stamp(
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
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'thisOrThatVote': {
      if (state.phase !== 'VOTE' || state.gameId !== 'thisorthat' || !state.thisOrThat) return state
      const st = state.thisOrThat
      if (!st.participants.includes(actorId)) return state
      if (st.votes[actorId] !== undefined) return state
      const side: 0 | 1 = action.side === 1 ? 1 : 0
      const next = stamp({ ...state, thisOrThat: { ...st, votes: { ...st.votes, [actorId]: side } } }, now)
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'wordBombWord': {
      if (state.phase !== 'INPUT' || state.gameId !== 'wordbomb' || !state.wordBomb) return state
      const st = state.wordBomb
      if (!st.participants.includes(actorId)) return state
      if (st.words[actorId] !== undefined) return state
      const word = normalizeWord(action.text)
      if (!wordBombValid(word, st.combo)) return state
      const next = stamp({ ...state, wordBomb: { ...st, words: { ...st.words, [actorId]: word } } }, now)
      return isReady(next) ? advancePhase(next, now) : next
    }
    case 'thinkAlikeAnswer': {
      if (state.phase !== 'INPUT' || state.gameId !== 'thinkalike' || !state.thinkAlike) return state
      const st = state.thinkAlike
      if (!st.participants.includes(actorId)) return state
      if (st.answers[actorId] !== undefined) return state
      const text = sanitizeText(action.text, 60)
      if (text.length < 2) return state
      const next = stamp({ ...state, thinkAlike: { ...st, answers: { ...st.answers, [actorId]: text } } }, now)
      return isReady(next) ? advancePhase(next, now) : next
    }
    default:
      return state
  }
}

/** Lowercase and drop anything that is not a letter. */
export function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z]/g, '')
}

/** 3–10 letters, the round combo in order, and a real word in the built-in list. */
export function wordBombValid(word: string, combo: string): boolean {
  if (word.length < 3 || word.length > 10) return false
  if (!word.includes(combo.toLowerCase())) return false
  return isDictionaryWord(word)
}

/** Answers that mean the same thing land on the same group key. */
export function thinkAlikeKey(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(a|an|the|some)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.replace(/s$/, '')
}

export function connectedPlayerIds(state: PartyState, online: (id: string) => boolean): string[] {
  return state.players.filter((p) => p.isBot || online(p.id)).map((p) => p.id)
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

export { byId }
