import type { GameId } from '../types'
import type { DifficultyLevel } from '../types'

/** Shared game timing values. Keep the lobby options and the engine in one place. */
export const PHASE_TIMER_OPTIONS = [45, 60, 90] as const
export type PhaseTimerSeconds = (typeof PHASE_TIMER_OPTIONS)[number]
export const DEFAULT_TIMER_SECONDS: PhaseTimerSeconds = 60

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

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Easy',
  2: 'Medium',
  3: 'Hard',
}

/**
 * Rounds get harder as the game moves on. The first 40% of the game is easy,
 * the next 30% is medium, and the rest is hard.
 */
export function difficultyForRound(round: number, rounds: number): DifficultyLevel {
  const total = Math.max(1, rounds)
  const progress = Math.max(1, round) / total
  if (progress <= 0.4) return 1
  if (progress <= 0.7) return 2
  return 3
}

/** Trivia and emoji rounds use short fixed clocks. Drawing keeps the lobby clock. */
const TRIVIA_SECONDS_BY_LEVEL: Record<DifficultyLevel, number> = { 1: 30, 2: 25, 3: 20 }
const EMOJI_SECONDS_BY_LEVEL: Record<DifficultyLevel, number> = { 1: 60, 2: 50, 3: 40 }

/** The clock gets shorter as the level goes up. Drawing loses 15% per level, but never drops below 20s. */
export function phaseSecondsFor(gameId: GameId, baseSeconds: number, level: DifficultyLevel): number {
  if (gameId === 'trivia') return TRIVIA_SECONDS_BY_LEVEL[level]
  if (gameId === 'emoji') return EMOJI_SECONDS_BY_LEVEL[level]
  return Math.max(20, Math.round(baseSeconds * (1 - 0.15 * (level - 1))))
}
