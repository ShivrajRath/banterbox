import type { PartyAction, PartyState, Player, SplitSide } from '../types'
import { applyAction, gameParticipants, playerById, storyStageForStep } from './engine'
import { DRAW_WORDS, EMOJI_RIDDLES } from './decks'
import { BOT_STORY_LINES, BEAT_LANES } from './coopDecks'
import { hashString, pick } from '../lib/utils'

/** A repeatable delay, so bots do not all act on the same tick. */
function waitFor(bot: Player, salt: string, min: number, spread: number): number {
  return min + (hashString(`${salt}-${bot.id}`) % spread)
}

function chooseAction(state: PartyState, bot: Player, now: number): PartyAction | null {
  const game = state.gameId
  if (!game) return null
  if (!gameParticipants(state).includes(bot.id)) return null

  if (game === 'trivia' && state.trivia) {
    if (state.phase !== 'INPUT') return null
    if (state.trivia.answers[bot.id] !== undefined) return null
    if (now < state.phaseStartedAt + waitFor(bot, `quiz-${state.round}`, 2600, 5200)) return null
    const st = state.trivia
    const wrong = st.choices.map((_, index) => index).filter((index) => index !== st.answer)
    const lucky = hashString(`${bot.id}-${state.round}-quiz`) % 100 < 62
    const choice = lucky || !wrong.length ? st.answer : pick(wrong)
    return { type: 'triviaAnswer', choice }
  }

  if (game === 'draw' && state.draw) {
    if (state.phase !== 'INPUT') return null
    const st = state.draw
    if (bot.id === st.drawerId) return null
    const last = st.guesses[bot.id]
    if (last?.correct) return null
    const due = last
      ? last.at + waitFor(bot, `draw-retry-${state.round}-${last.at}`, 9000, 6000)
      : state.phaseStartedAt + waitFor(bot, `draw-first-${state.round}`, 5000, 9000)
    if (now < due) return null
    const word = DRAW_WORDS[st.wordIndex]?.word ?? ''
    const chance = last ? 45 : 25
    const lucky = hashString(`${bot.id}-${state.round}-${last?.at ?? 0}-draw`) % 100 < chance
    const wrongWord = pick(DRAW_WORDS.filter((entry) => entry.word !== word)).word
    return { type: 'drawGuess', text: lucky ? word : wrongWord }
  }

  if (game === 'folded' && state.folded) {
    if (state.phase !== 'INPUT') return null
    const st = state.folded
    const threadIndex = st.threads.findIndex((thread, index) => {
      const cursor = st.step[index] ?? 0
      if (cursor >= thread.order.length * 2) return false
      const writer = thread.order[cursor % thread.order.length]
      return writer === bot.id
    })
    if (threadIndex < 0) return null
    const thread = st.threads[threadIndex]
    const cursor = st.step[threadIndex] ?? 0
    const due = state.phaseStartedAt + waitFor(bot, `story-${state.round}-${cursor}`, 2200, 6500)
    if (now < due) return null
    const stage = storyStageForStep(cursor, thread.order.length)
    return { type: 'foldedSubmit', text: pick(BOT_STORY_LINES[stage]) }
  }

  if (game === 'beat' && state.beat) {
    if (state.phase !== 'INPUT') return null
    const st = state.beat
    const lane = st.lanes[bot.id]
    if (lane === undefined) return null
    const rows = BEAT_LANES[lane]?.rows ?? []
    if (!rows.length) return null
    // One toggle per slice, so the bot groove builds without flooding the room.
    const slice = Math.max(0, Math.floor((now - state.phaseStartedAt) / 2600))
    const sliceStart = state.phaseStartedAt + slice * 2600
    if (now - sliceStart > 700) return null
    if (hashString(`${bot.id}-${slice}-skip`) % 100 < 28) return null
    const row = rows[hashString(`${bot.id}-${slice}-row`) % rows.length]
    const step = hashString(`${bot.id}-${slice}-step`) % 16
    return { type: 'beatToggle', row, step }
  }

  if (game === 'gift' && state.gift) {
    if (state.phase !== 'INPUT') return null
    const st = state.gift
    if (bot.id === st.giverId) {
      if (st.choice !== null) return null
      const due = state.phaseStartedAt + waitFor(bot, `gift-pick-${state.round}`, 2600, 5200)
      if (now < due) return null
      const choice = hashString(`${bot.id}-${state.round}-gift-pick`) % Math.max(1, st.optionIds.length)
      return { type: 'giftPick', choice }
    }
    if (st.choice === null || st.guesses[bot.id] !== undefined) return null
    const due = state.phaseStartedAt + waitFor(bot, `gift-guess-${state.round}`, 2400, 6200)
    if (now < due) return null
    // Bots read the giver about a third of the time, then pick another gift.
    const lucky = hashString(`${bot.id}-${state.round}-gift-guess`) % 100 < 32
    const others = st.optionIds.map((_, index) => index).filter((index) => index !== st.choice)
    const choice = lucky || !others.length ? st.choice : pick(others)
    return { type: 'giftGuess', choice }
  }

  if (game === 'split' && state.split) {
    const st = state.split
    if (state.phase === 'INPUT') {
      const due = state.phaseStartedAt + waitFor(bot, `split-${state.round}`, 2200, 7000)
      if (now < due) return null
      const mine = st.picks[bot.id]
      if (mine) {
        // A bot sometimes plants its flag on the hill it picked.
        if (st.flames.includes(bot.id)) return null
        if ((st.tokensLeft[bot.id] ?? 0) <= 0) return null
        const keen = hashString(`${bot.id}-${state.round}-flame`) % 100 < 22
        return keen ? { type: 'splitFlame' } : null
      }
      const side: SplitSide = hashString(`${bot.id}-${state.round}-split`) % 2 === 0 ? 'A' : 'B'
      return { type: 'splitChoice', side }
    }
    if (state.phase === 'REVEAL') {
      const willSwitch = hashString(`${bot.id}-${state.round}-defect`) % 100 < 22
      if (!willSwitch) return null
      const target: SplitSide = hashString(`${bot.id}-${state.round}-defect-side`) % 2 === 0 ? 'A' : 'B'
      if (st.picks[bot.id] === target) return null
      const due = state.phaseStartedAt + waitFor(bot, `split-defect-${state.round}`, 4200, 7000)
      if (now < due) return null
      return { type: 'splitChoice', side: target }
    }
    return null
  }

  if (game === 'mural' && state.mural) {
    if (state.phase !== 'INPUT') return null
    if (state.mural.done.includes(bot.id)) return null
    // Bots finish their tile, so one human and bots can end the painting early.
    const due = state.phaseStartedAt + waitFor(bot, `mural-${state.round}`, 18000, 18000)
    if (now < due) return null
    return { type: 'muralDone' }
  }

  if (game === 'emoji' && state.emoji) {
    if (state.phase !== 'INPUT') return null
    const st = state.emoji
    if (st.correctIds.includes(bot.id)) return null
    const last = st.guesses[bot.id]
    const due = last
      ? last.at + waitFor(bot, `emoji-retry-${state.round}-${last.at}`, 8000, 6000)
      : state.phaseStartedAt + waitFor(bot, `emoji-first-${state.round}`, 3500, 8000)
    if (now < due) return null
    const riddle = EMOJI_RIDDLES[st.riddleIndex]
    if (!riddle) return null
    const chance = last ? 40 : 28
    const lucky = hashString(`${bot.id}-${state.round}-${last?.at ?? 0}-emoji`) % 100 < chance
    const wrongAnswer = pick(EMOJI_RIDDLES.filter((entry) => entry.answer !== riddle.answer)).answer
    return { type: 'emojiGuess', text: lucky ? riddle.answer : wrongAnswer }
  }

  return null
}

export function runBots(state: PartyState, now = Date.now()): PartyState {
  if (state.phase === 'LOBBY' || !state.gameId) return state
  let next = state
  const bots = state.players.filter((p) => p.isBot)
  if (!bots.length) return next
  for (const bot of bots) {
    if (!playerById(next, bot.id)) continue
    const action = chooseAction(next, bot, now)
    if (action) next = applyAction(next, bot.id, action, now)
  }
  return next
}
