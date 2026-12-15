import { getRelaySockets, joinRoom } from 'trystero'
import type { Room, TurnServerConfig } from 'trystero'

export const APP_ID = 'banterbox.party'
const TURN_KEY = 'banterbox:turn:v1'
const SIGNAL_TIMEOUT_MS = 8000
const STUN_TIMEOUT_MS = 8000
const TURN_TIMEOUT_MS = 9000

export type TurnSettings = {
  urls: string
  username: string
  credential: string
  forceRelay: boolean
}

const env = import.meta.env as unknown as Record<string, string | boolean | undefined>

const ENV_TURN: TurnSettings = {
  urls: typeof env.VITE_TURN_URL === 'string' ? env.VITE_TURN_URL.trim() : '',
  username: typeof env.VITE_TURN_USERNAME === 'string' ? env.VITE_TURN_USERNAME.trim() : '',
  credential: typeof env.VITE_TURN_CREDENTIAL === 'string' ? env.VITE_TURN_CREDENTIAL.trim() : '',
  forceRelay: env.VITE_TURN_FORCE_RELAY === 'true' || env.VITE_TURN_FORCE_RELAY === '1',
}

function parseRelayUrls(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((url) => url.trim())
    .filter((url) => /^wss:\/\//i.test(url))
}

/** Optional matchmaking relays from the build. Public relays get busy at peak times. */
const ENV_RELAY_URLS = parseRelayUrls(
  typeof env.VITE_RELAY_URLS === 'string' ? env.VITE_RELAY_URLS : '',
)

const ENV_RELAY_REDUNDANCY: number | null = (() => {
  const raw = Number(env.VITE_RELAY_REDUNDANCY)
  if (!Number.isFinite(raw) || raw < 1) return null
  return Math.min(8, Math.round(raw))
})()

/** True when the deployed build already includes a relay. */
export function hasEnvTurn(): boolean {
  return Boolean(ENV_TURN.urls)
}

export function loadTurnSettings(): TurnSettings {
  if (typeof window === 'undefined') return ENV_TURN
  try {
    const raw = window.localStorage.getItem(TURN_KEY)
    if (!raw) return ENV_TURN
    const parsed = JSON.parse(raw) as Partial<TurnSettings>
    const urls = typeof parsed.urls === 'string' ? parsed.urls.trim() : ''
    return {
      urls,
      username: typeof parsed.username === 'string' ? parsed.username : '',
      credential: typeof parsed.credential === 'string' ? parsed.credential : '',
      forceRelay: Boolean(urls) && parsed.forceRelay === true,
    }
  } catch {
    return ENV_TURN
  }
}

export function saveTurnSettings(settings: TurnSettings): void {
  if (typeof window === 'undefined') return
  const urls = settings.urls.trim()
  const clean: TurnSettings = {
    urls,
    username: urls ? settings.username.trim() : '',
    credential: urls ? settings.credential.trim() : '',
    forceRelay: Boolean(urls) && settings.forceRelay,
  }
  try {
    if (!clean.urls) window.localStorage.removeItem(TURN_KEY)
    else window.localStorage.setItem(TURN_KEY, JSON.stringify(clean))
  } catch {
    // Private windows can refuse storage. The relay still uses the current settings.
  }
}

export function clearTurnSettings(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(TURN_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

function parseTurnUrls(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((url) => url.trim())
    .filter(Boolean)
}

/** Returns a message when the relay settings are not usable. */
export function validateTurnSettings(settings: TurnSettings): string | null {
  const urls = parseTurnUrls(settings.urls)
  if (!urls.length) return null
  for (const url of urls) {
    if (!/^turns?:[^\s]+$/i.test(url)) {
      return 'TURN URLs must start with turn: or turns:. Example: turns:relay.example.com:443?transport=tcp'
    }
  }
  return null
}

function turnServersFor(settings: TurnSettings): TurnServerConfig[] {
  const urls = parseTurnUrls(settings.urls)
  if (!urls.length) return []
  const server: TurnServerConfig = { urls: urls.length === 1 ? urls[0] : urls }
  if (settings.username.trim()) server.username = settings.username.trim()
  if (settings.credential.trim()) server.credential = settings.credential.trim()
  return [server]
}

export type RelayOptions = {
  warnOnRelayFailure: boolean
  urls?: string[]
  redundancy?: number
}

/** Matchmaking relay settings. A custom list replaces the public relays for the whole room. */
export function relayOptions(): RelayOptions {
  const urls = ENV_RELAY_URLS
  return {
    warnOnRelayFailure: false,
    ...(urls.length ? { urls } : {}),
    ...(ENV_RELAY_REDUNDANCY ? { redundancy: ENV_RELAY_REDUNDANCY } : {}),
  }
}

/** True when this build points the room at its own matchmaking relays. */
export function hasEnvRelays(): boolean {
  return ENV_RELAY_URLS.length > 0
}

export type RoomNetworkConfig = {
  turnConfig?: TurnServerConfig[]
  rtcConfig?: RTCConfiguration
}

/** Room options for Trystero. TURN only, or TURN forced for strict networks. */
export function roomNetworkConfig(settings: TurnSettings): RoomNetworkConfig {
  const servers = turnServersFor(settings)
  if (!servers.length) return {}
  if (settings.forceRelay) {
    const iceServers: RTCIceServer[] = servers.map((server) => ({
      urls: server.urls,
      ...(server.username ? { username: server.username } : {}),
      ...(server.credential ? { credential: server.credential } : {}),
    }))
    return { rtcConfig: { iceServers, iceTransportPolicy: 'relay' } }
  }
  return { turnConfig: servers }
}

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip' | 'pending'
export type CheckId = 'device' | 'signaling' | 'stun' | 'turn'

export type CheckResult = {
  id: CheckId
  label: string
  status: CheckStatus
  detail: string
  hint?: string
}

const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
]

const sleep = (ms: number) => new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms))

export function checkDevice(): CheckResult {
  const base = { id: 'device' as const, label: 'This device' }
  if (typeof RTCPeerConnection === 'undefined') {
    return {
      ...base,
      status: 'fail',
      detail: 'This browser does not support WebRTC.',
      hint: 'Use a current Chrome, Edge, Firefox or Safari.',
    }
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ...base,
      status: 'fail',
      detail: 'This device reports that it is offline.',
      hint: 'Reconnect to Wi-Fi or the company network, then run the check again.',
    }
  }
  return {
    ...base,
    status: 'pass',
    detail: 'WebRTC is ready and the device is online.',
  }
}

type IceOutcome = {
  types: Set<string>
  errors: string[]
}

function gatherIce(
  iceServers: RTCIceServer[],
  policy: RTCIceTransportPolicy | undefined,
  timeoutMs: number,
): Promise<IceOutcome> {
  return new Promise((resolve) => {
    const types = new Set<string>()
    const errors: string[] = []
    if (typeof RTCPeerConnection === 'undefined') {
      resolve({ types, errors: ['WebRTC is not available.'] })
      return
    }

    let pc: RTCPeerConnection
    try {
      pc = new RTCPeerConnection({ iceServers, ...(policy ? { iceTransportPolicy: policy } : {}) })
    } catch {
      resolve({ types, errors: ['The browser refused the network probe.'] })
      return
    }

    let settled = false
    let timer = 0
    const finish = () => {
      if (settled) return
      settled = true
      globalThis.clearTimeout(timer)
      pc.onicecandidate = null
      pc.onicecandidateerror = null
      pc.onicegatheringstatechange = null
      try {
        pc.close()
      } catch {
        // The connection may already be closed.
      }
      resolve({ types, errors })
    }

    pc.onicecandidate = (event) => {
      const candidate = event.candidate?.candidate
      if (!candidate) {
        finish()
        return
      }
      const match = / typ (host|srflx|prflx|relay)/.exec(candidate)
      if (match) types.add(match[1])
    }
    pc.onicecandidateerror = (event) => {
      const detail = event as RTCPeerConnectionIceErrorEvent
      if (detail.errorText) {
        errors.push(detail.errorCode ? `${detail.errorText} (${detail.errorCode})` : detail.errorText)
      }
    }
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') finish()
    }

    try {
      pc.createDataChannel('banterbox-check')
      void pc
        .createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => finish())
    } catch {
      finish()
    }
    timer = globalThis.setTimeout(finish, timeoutMs)
  })
}

export async function checkStun(): Promise<CheckResult> {
  const base = { id: 'stun' as const, label: 'Public address (STUN)' }
  if (typeof RTCPeerConnection === 'undefined') {
    return { ...base, status: 'skip', detail: 'WebRTC is not available, so this check cannot run.' }
  }
  const outcome = await gatherIce(STUN_SERVERS, undefined, STUN_TIMEOUT_MS)
  if (outcome.types.has('srflx') || outcome.types.has('prflx')) {
    return {
      ...base,
      status: 'pass',
      detail: 'This network gives a public address. Direct calls can work.',
    }
  }
  if (outcome.types.has('host')) {
    return {
      ...base,
      status: 'warn',
      detail: 'The network blocked the public-address check. Direct calls may fail.',
      hint: 'If direct calls fail, a TURN relay below gets through most strict firewalls.',
    }
  }
  return {
    ...base,
    status: 'warn',
    detail: 'The public-address check did not answer in time.',
    hint: 'If direct calls fail, a TURN relay below gets through most strict firewalls.',
  }
}

export async function checkTurn(settings: TurnSettings): Promise<CheckResult> {
  const base = { id: 'turn' as const, label: 'TURN relay' }
  const servers = turnServersFor(settings)
  if (!servers.length) {
    return {
      ...base,
      status: 'skip',
      detail: 'No TURN relay is set. The room uses direct browser-to-browser links.',
      hint: 'Add a relay if the STUN check fails or players on strict networks cannot join.',
    }
  }
  if (typeof RTCPeerConnection === 'undefined') {
    return { ...base, status: 'skip', detail: 'WebRTC is not available, so this check cannot run.' }
  }
  const iceServers: RTCIceServer[] = servers.map((server) => ({
    urls: server.urls,
    ...(server.username ? { username: server.username } : {}),
    ...(server.credential ? { credential: server.credential } : {}),
  }))
  const outcome = await gatherIce(iceServers, 'relay', TURN_TIMEOUT_MS)
  if (outcome.types.has('relay')) {
    return {
      ...base,
      status: 'pass',
      detail: 'The relay gave a TURN address. Rooms can work on strict networks.',
    }
  }
  const reason = outcome.errors[0]?.slice(0, 90)
  return {
    ...base,
    status: 'fail',
    detail: 'The TURN server did not give a relay address.',
    hint: `Check the URL, user name and key. Use turns: on port 443 for strict firewalls.${reason ? ` Server said: ${reason}.` : ''}`,
  }
}

function relayCounts() {
  const sockets = Object.values(getRelaySockets())
  return {
    total: sockets.length,
    open: sockets.filter((socket) => socket.readyState === 1).length,
    connecting: sockets.filter((socket) => socket.readyState === 0).length,
  }
}

export async function checkSignaling(inRoom: boolean): Promise<CheckResult> {
  const base = { id: 'signaling' as const, label: 'Matchmaking relays' }
  let probe: Room | null = null
  try {
    if (!inRoom) {
      probe = joinRoom(
        {
          appId: APP_ID,
          password: `banterbox-check-${Math.random().toString(36).slice(2)}`,
          // Test the same relay set the room will use, custom relays included.
          relayConfig: relayOptions(),
        },
        `banterbox-check-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      )
    }

    const deadline = Date.now() + SIGNAL_TIMEOUT_MS
    let counts = relayCounts()
    while (counts.open === 0 && Date.now() < deadline) {
      await sleep(250)
      counts = relayCounts()
    }

    if (counts.open > 0) {
      return {
        ...base,
        status: 'pass',
        detail: `Connected to ${counts.open} matchmaking ${counts.open === 1 ? 'relay' : 'relays'}${hasEnvRelays() ? ' from this site' : ''}.`,
      }
    }
    if (counts.connecting > 0) {
      return {
        ...base,
        status: 'warn',
        detail: 'The matchmaking relays are still connecting.',
        hint: 'Wait a few seconds and run the check again.',
      }
    }
    return {
      ...base,
      status: 'fail',
      detail: 'No matchmaking relay accepted a connection.',
      hint: 'This network may block the relay service. Try a phone hotspot or a company VPN.',
    }
  } catch {
    return {
      ...base,
      status: 'fail',
      detail: 'The matchmaking relay test could not start.',
      hint: 'This network may block the relay service. Try a phone hotspot or a company VPN.',
    }
  } finally {
    if (probe) void probe.leave().catch(() => undefined)
  }
}
