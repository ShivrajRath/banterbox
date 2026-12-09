import type { AvatarId, Profile } from '../types'

export const cn = (...classes: Array<string | false | null | undefined>): string =>
  classes.filter(Boolean).join(' ')

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomCode(length = 4): string {
  const values = new Uint32Array(length)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values)
  } else {
    for (let i = 0; i < length; i += 1) values[i] = Math.floor(Math.random() * 1e9)
  }
  let out = ''
  for (let i = 0; i < length; i += 1) out += CODE_ALPHABET[values[i] % CODE_ALPHABET.length]
  return out
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/I/g, 'J')
    .replace(/O/g, 'Q')
    .replace(/0/g, 'Q')
    .replace(/1/g, 'L')
    .slice(0, 4)
}

export function isCodeValid(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{4}$/.test(code)
}

/** Room namespace. The visible code stays four characters while the full id isolates games. */
export function roomIdFor(code: string): string {
  return `banterbox-party-${code}`
}

/** Rooms are encrypted with a key derived from the code, so a typed code always joins. */
export function roomPasswordFor(code: string): string {
  return `banterbox-v1-${code}-lets-play`
}

export function inviteUrlFor(code: string): string {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}?room=${code}#${roomPasswordFor(code)}`
}

export function parseInvite(): { code: string; secret: string } {
  if (typeof window === 'undefined') return { code: '', secret: '' }
  const params = new URLSearchParams(window.location.search)
  const code = normalizeCode(params.get('room') ?? '')
  const secret = decodeURIComponent(window.location.hash.replace(/^#/, ''))
  return { code, secret }
}

export function shuffle<T>(input: readonly T[]): T[] {
  const array = [...input]
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }
  return array
}

export function pick<T>(input: readonly T[]): T {
  return input[Math.floor(Math.random() * input.length)]
}

export function pickIndexes(count: number, size: number, exclude: number[] = []): number[] {
  const available = Array.from({ length: count }, (_, i) => i).filter((i) => !exclude.includes(i))
  return shuffle(available).slice(0, Math.min(size, available.length))
}

export function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return Math.abs(hash)
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function secondsLeft(deadline: number | null): number {
  if (!deadline) return 0
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
}

export function plural(count: number, word: string, suffix = 's'): string {
  return `${count} ${word}${count === 1 ? '' : suffix}`
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}

export function lowerFirst(text: string): string {
  if (!text) return text
  return text[0].toLowerCase() + text.slice(1)
}

export const AVATARS: AvatarId[] = [
  'fox',
  'cat',
  'robot',
  'alien',
  'ghost',
  'panda',
  'frog',
  'penguin',
  'ninja',
  'octopus',
  'bee',
  'dino',
]

export const AVATAR_LABELS: Record<AvatarId, string> = {
  fox: 'Fox',
  cat: 'Cat',
  robot: 'Robot',
  alien: 'Alien',
  ghost: 'Ghost',
  panda: 'Panda',
  frog: 'Frog',
  penguin: 'Penguin',
  ninja: 'Ninja',
  octopus: 'Octopus',
  bee: 'Bee',
  dino: 'Dino',
}

export const COLORS = ['#FB7185', '#FBBF24', '#34D399', '#38BDF8', '#A78BFA', '#F472B6', '#FB923C', '#A3E635']

export const DEFAULT_PROFILE: Profile = {
  name: '',
  avatar: 'fox',
  color: COLORS[0],
}

export const MAX_NAME = 18

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trimStart().slice(0, MAX_NAME)
}

export function isEmojiOnly(input: string): boolean {
  return extractEmojis(input) === input.replace(/\s/g, '')
}

/** Keep only pictographs, modifiers, ZWJ sequences and selectors. */
export function extractEmojis(input: string): string {
  const regex =
    /(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*)/gu
  const found = input.match(regex)
  return found ? found.join('') : ''
}

export function emojiGraphemes(input: string): string[] {
  if (!input) return []
  try {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
    return Array.from(segmenter.segment(input)).map((part) => part.segment)
  } catch {
    return Array.from(input)
  }
}

export function emojiCount(input: string): number {
  return emojiGraphemes(input).length
}

export function safeJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
