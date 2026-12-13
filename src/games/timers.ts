import type { GameId } from '../types'

/** Shared game timing values. Keep the lobby options and the engine in one place. */
export const PHASE_TIMER_OPTIONS = [45, 60, 90] as const
export type PhaseTimerSeconds = (typeof PHASE_TIMER_OPTIONS)[number]
export const DEFAULT_TIMER_SECONDS: PhaseTimerSeconds = 90

/** Older rooms can hold a timer the picker no longer offers. Map it to the nearest current option. */
const RETIRED_TIMER_SECONDS: Record<number, PhaseTimerSeconds> = { 120: 60, 180: 90 }

export function normalizeTimerSeconds(value: number): PhaseTimerSeconds {
  if (PHASE_TIMER_OPTIONS.includes(value as PhaseTimerSeconds)) return value as PhaseTimerSeconds
  return RETIRED_TIMER_SECONDS[value] ?? DEFAULT_TIMER_SECONDS
}

export const SCOREBOARD_SECONDS = 12

/** The three collaborative games. No scores, no rounds: one shared session each. */
export const STORY_SETUP_SECONDS = 20
export const STORY_TURN_SECONDS = 25
/** The host waits this long past a turn timer before it writes a fallback line. */
export const STORY_AUTO_GRACE_MS = 1400
export const MURAL_SECONDS = 60
export const BEAT_SECONDS = 90
export const BEAT_ENCORE_SECONDS = 15

/** Every trivia question gets the same short clock. */
export const TRIVIA_SECONDS = 20
/** Typing rounds (emoji riddle and drawing guesses) get at least one minute. */
const TYPING_MIN_SECONDS = 60

/** Trivia uses its own short clock. Typing rounds keep one minute or more. */
export function phaseSecondsFor(gameId: GameId, baseSeconds: number): number {
  if (gameId === 'trivia') return TRIVIA_SECONDS
  return Math.max(TYPING_MIN_SECONDS, baseSeconds)
}
