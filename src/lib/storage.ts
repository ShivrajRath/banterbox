import type { AvatarId, Profile } from '../types'
import { AVATARS, COLORS, DEFAULT_PROFILE, safeJson } from './utils'

const PROFILE_KEY = 'banterbox:profile:v1'
const MUTED_KEY = 'banterbox:muted:v1'

/** A new player gets a random face and colour. The room makes them unique on join. */
function randomProfile(): Profile {
  return {
    name: '',
    avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  }
}

export function loadProfile(): Profile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE
  const parsed = safeJson<Partial<Profile>>(window.localStorage.getItem(PROFILE_KEY), {})
  const fallback = randomProfile()
  const avatar = AVATARS.includes(parsed.avatar as AvatarId) ? (parsed.avatar as AvatarId) : fallback.avatar
  const color = typeof parsed.color === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.color) ? parsed.color : fallback.color
  return {
    name: typeof parsed.name === 'string' ? parsed.name.slice(0, 18) : '',
    avatar,
    color: COLORS.includes(color) ? color : fallback.color,
  }
}

export function saveProfile(profile: Profile): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // Storage can be unavailable in private windows; preferences simply won't persist.
  }
}

export function loadMuted(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(MUTED_KEY) === '1'
}

export function saveMuted(muted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MUTED_KEY, muted ? '1' : '0')
  } catch {
    // Ignore storage failures.
  }
}
