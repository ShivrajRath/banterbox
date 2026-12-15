import { useCallback, useEffect, useRef, useState } from 'react'
import { joinRoom, roles } from 'trystero'
import type { MessageAction, Room, RoomError, SharedState, UserState } from 'trystero'
import type { PartyAction, PartyState, Profile } from '../types'
import {
  createInitialState,
  makeHost,
  playerById,
  removePlayer,
  tick,
  upsertPlayer,
  applyAction,
} from '../games/engine'
import { runBots } from '../games/botEngine'
import { normalizeTimerSeconds } from '../games/timers'
import { isCodeValid, normalizeCode, randomCode, roomIdFor, roomPasswordFor } from '../lib/utils'
import { APP_ID, loadTurnSettings, relayOptions, roomNetworkConfig } from '../lib/network'

/**
 * Wait before another player takes over as host. A sleeping phone can drop its links
 * for a few seconds, and a short wait avoids two hosts at once.
 */
const HOST_GRACE_MS = 5000
/**
 * A peer that drops for a moment keeps its seat and its game place for this long.
 * Mobile browsers pause the page when the screen locks, so this must cover that pause.
 */
const PLAYER_LEAVE_GRACE_MS = 15000
const JOIN_WARNING_MS = 14000
const CACHE_PREFIX = 'banterbox:room:'
const CACHE_TTL_MS = 6 * 60 * 60 * 1000

export type ConnectionStatus = 'idle' | 'connecting' | 'joined'

type SharedGame = SharedState<PartyState | null>
type ProfileStore = UserState<Profile>
type PartySender = MessageAction<PartyAction>

export type PartyApi = {
  status: ConnectionStatus
  code: string | null
  selfId: string | null
  state: PartyState | null
  isHost: boolean
  peerCount: number
  error: string | null
  joiningTooLong: boolean
  create: (profile: Profile) => Promise<void>
  join: (code: string, profile: Profile, secret?: string) => Promise<void>
  leave: () => void
  send: (action: PartyAction) => void
  updateProfile: (profile: Profile) => void
  dismissError: () => void
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

type RoomCache = { savedAt: number; state: PartyState }

// A refresh keeps sessionStorage, so a solo host can get the room back even when no peer answers.
function readRoomCache(code: string): PartyState | null {
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${code}`)
    if (!raw) return null
    const record = JSON.parse(raw) as RoomCache
    if (!record?.state || typeof record.savedAt !== 'number') return null
    if (Date.now() - record.savedAt > CACHE_TTL_MS) return null
    if (record.state.roomCode !== code) return null
    // A room saved with a timer the picker no longer offers moves to the nearest option.
    const timerSeconds = normalizeTimerSeconds(record.state.timerSeconds)
    return timerSeconds === record.state.timerSeconds ? record.state : { ...record.state, timerSeconds }
  } catch {
    return null
  }
}

function writeRoomCache(code: string, state: PartyState) {
  try {
    window.sessionStorage.setItem(`${CACHE_PREFIX}${code}`, JSON.stringify({ savedAt: Date.now(), state }))
  } catch {
    // Storage can be unavailable in private mode. The live room still works.
  }
}

function clearRoomCache(code: string | null) {
  if (!code) return
  try {
    window.sessionStorage.removeItem(`${CACHE_PREFIX}${code}`)
  } catch {
    // Ignore unavailable storage.
  }
}

export function useParty(): PartyApi {
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [code, setCode] = useState<string | null>(null)
  const [selfId, setSelfId] = useState<string | null>(null)
  const [state, setState] = useState<PartyState | null>(null)
  const [isHost, setIsHost] = useState(false)
  const [peerCount, setPeerCount] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [joiningTooLong, setJoiningTooLong] = useState(false)

  const roomRef = useRef<Room | null>(null)
  const sharedRef = useRef<SharedGame | null>(null)
  const profileStoreRef = useRef<ProfileStore | null>(null)
  const senderRef = useRef<PartySender | null>(null)
  const stateRef = useRef<PartyState | null>(null)
  const statusRef = useRef<ConnectionStatus>('idle')
  const userIdRef = useRef<string | null>(null)
  const isHostRef = useRef(false)
  const onlineRef = useRef<Set<string>>(new Set())
  const hostMissingRef = useRef(0)
  const timersRef = useRef<number[]>([])
  const leavingRef = useRef(false)
  const codeRef = useRef<string | null>(null)
  const cacheTimerRef = useRef<number | null>(null)
  const pendingRemovalRef = useRef(new Map<string, number>())
  const resyncProfilesRef = useRef<() => void>(() => undefined)

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) window.clearTimeout(timer)
    timersRef.current = []
  }, [])

  const updateStatus = useCallback((next: ConnectionStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const dismissError = useCallback(() => setError(null), [])

  const adoptState = useCallback((value: PartyState | null) => {
    if (!value) return
    if (codeRef.current && value.roomCode !== codeRef.current) return
    if (value.v < (stateRef.current?.v ?? 0) && value.updatedAt < (stateRef.current?.updatedAt ?? 0)) {
      // Ignore clearly stale snapshots; Trystero normally resolves ordering for us.
      return
    }
    stateRef.current = value
    setState(value)
    const mine = value.hostId === userIdRef.current
    isHostRef.current = mine
    setIsHost(mine)
    hostMissingRef.current = 0
    if (statusRef.current !== 'joined') {
      updateStatus('joined')
      setJoiningTooLong(false)
      setError(null)
    }
  }, [updateStatus])

  const resetSession = useCallback(() => {
    if (cacheTimerRef.current !== null) {
      window.clearTimeout(cacheTimerRef.current)
      cacheTimerRef.current = null
    }
    clearTimers()
    for (const timer of pendingRemovalRef.current.values()) window.clearTimeout(timer)
    pendingRemovalRef.current.clear()
    resyncProfilesRef.current = () => undefined
    sharedRef.current = null
    profileStoreRef.current = null
    senderRef.current = null
    roomRef.current = null
    stateRef.current = null
    userIdRef.current = null
    isHostRef.current = false
    onlineRef.current = new Set()
    hostMissingRef.current = 0
    codeRef.current = null
    setCode(null)
    setSelfId(null)
    setState(null)
    setIsHost(false)
    setPeerCount(1)
    setJoiningTooLong(false)
    setError(null)
    updateStatus('idle')
  }, [clearTimers, updateStatus])

  const leave = useCallback(() => {
    leavingRef.current = true
    const room = roomRef.current
    const store = profileStoreRef.current
    const leavingCode = codeRef.current
    resetSession()
    clearRoomCache(leavingCode)
    if (store) void store.clear().catch(() => undefined)
    if (room) void room.leave().catch(() => undefined)
    window.setTimeout(() => {
      leavingRef.current = false
    }, 200)
  }, [resetSession])

  const commitAsHost = useCallback((next: PartyState) => {
    const shared = sharedRef.current
    if (!shared) return
    stateRef.current = next
    setState(next)
    void shared.set(next).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Could not update the room state.')
    })
  }, [])

  const send = useCallback((action: PartyAction) => {
    const shared = sharedRef.current
    const sender = senderRef.current
    const current = stateRef.current
    const me = userIdRef.current
    if (!shared || !sender || !current || !me) return
    if (isHostRef.current) {
      const next = applyAction(current, me, action, Date.now())
      if (next !== current) commitAsHost(next)
      return
    }
    void sender.send(action).catch(() => {
      setError('That action did not reach the host. Try again.')
    })
  }, [commitAsHost])

  const updateProfile = useCallback((profile: Profile) => {
    const store = profileStoreRef.current
    if (store) void store.set(profile).catch(() => undefined)
    if (!isHostRef.current) return
    const current = stateRef.current
    const me = userIdRef.current
    if (!current || !me) return
    const next = upsertPlayer(current, me, profile, Date.now())
    if (next !== current) commitAsHost(next)
  }, [commitAsHost])

  const claimHost = useCallback(() => {
    const current = stateRef.current
    const shared = sharedRef.current
    const me = userIdRef.current
    if (!current || !shared || !me) return
    if (current.hostId === me) return
    if (onlineRef.current.has(current.hostId)) return
    const now = Date.now()
    // Do not drop players who are only briefly offline: a live tab must keep its seat.
    const next = makeHost(current, me, now)
    isHostRef.current = true
    setIsHost(true)
    hostMissingRef.current = 0
    commitAsHost(next)
  }, [commitAsHost])

  const connect = useCallback(
    async (mode: 'create' | 'join', requestedCode: string, profile: Profile, secret: string) => {
      if (leavingRef.current) return
      const roomCode = normalizeCode(requestedCode)
      if (!isCodeValid(roomCode)) {
        setError('Room codes have four letters or numbers. Check the code and try again.')
        return
      }
      if (typeof RTCPeerConnection === 'undefined') {
        setError('This browser does not support WebRTC. Use a recent Chrome, Edge, Firefox or Safari.')
        return
      }

      const previous = roomRef.current
      if (previous) {
        const oldStore = profileStoreRef.current
        sharedRef.current = null
        profileStoreRef.current = null
        senderRef.current = null
        roomRef.current = null
        if (oldStore) void oldStore.clear().catch(() => undefined)
        void previous.leave().catch(() => undefined)
      }
      clearTimers()
      setError(null)
      setJoiningTooLong(false)
      updateStatus('connecting')
      setCode(roomCode)
      codeRef.current = roomCode
      stateRef.current = null
      setState(null)
      setIsHost(false)
      isHostRef.current = false
      onlineRef.current = new Set()

      try {
        const room = joinRoom(
          {
            appId: APP_ID,
            password: secret || roomPasswordFor(roomCode),
            use: [roles()],
            relayConfig: relayOptions(),
            ...roomNetworkConfig(loadTurnSettings()),
          },
          roomIdFor(roomCode),
        )
        roomRef.current = room

        const handleRoomError = (err: RoomError) => {
          if (err.code === 'room-full') {
            setError('This party is full. Ask the host to remove a player.')
          } else if (err.code === 'relay-failed') {
            setError('Could not reach the matchmaking relays. Open Connection check and try again.')
          } else if (err.code === 'banned') {
            setError('You were removed from this room.')
          } else if (err.code === 'peer-connect-failed') {
            setError(
              err.turnConfigured
                ? 'A direct link to another player failed, even with your TURN relay. Open Connection check.'
                : 'A direct link to another player failed. Add a TURN relay in Connection check, then rejoin.',
            )
          } else if (err.code === 'identity-failed') {
            setError('The browser blocked your player identity. Allow site data for this page, then reload.')
          } else if (err.code === 'decrypt-failed') {
            setError('The room key did not match. Use the invite link, or type the code again.')
          } else {
            setError(err.message)
          }
        }
        room.onError(handleRoomError)

        await room.ready
        const self = await room.getSelf()
        if (!self?.userId) throw new Error('Could not create a player identity.')
        userIdRef.current = self.userId
        setSelfId(self.userId)
        onlineRef.current.add(self.userId)

        const shared = room.makeState<PartyState | null>('gameState', null, {
          roles: '*',
          maxBytes: 64 * 1024,
          validate: (next) =>
            next === null ||
            (typeof next === 'object' && next !== null && typeof next.v === 'number' && Array.isArray(next.players)),
        }) as unknown as SharedGame
        sharedRef.current = shared

        const profileStore = room.makeUserState<Profile>('playerState', profile) as unknown as ProfileStore
        profileStoreRef.current = profileStore
        const sender = room.makeAction<PartyAction>('partyAction') as unknown as PartySender
        senderRef.current = sender

        const syncProfile = (id: string) => {
          if (!isHostRef.current) return
          const current = stateRef.current
          if (!current) return
          // get() falls back to the local initial value for unpublished slots.
          if (!profileStore.has(id)) return
          const remote = profileStore.get(id)
          if (!remote) return
          const next = upsertPlayer(current, id, remote, Date.now())
          if (next !== current) commitAsHost(next)
        }

        // A player who is online but missing from the room list is added again on the host loop.
        resyncProfilesRef.current = () => {
          if (!isHostRef.current) return
          const live = stateRef.current
          if (!live) return
          for (const id of onlineRef.current) {
            if (id === userIdRef.current) continue
            if (live.players.some((player) => player.id === id)) continue
            syncProfile(id)
          }
        }

        const upsertOnline = () => {
          setPeerCount(Math.max(1, onlineRef.current.size))
        }

        shared.onChange((value) => {
          adoptState(value)
        }, { replay: true })

        profileStore.onChange((value, ctx) => {
          if (!value) return
          if (ctx.userId === userIdRef.current) return
          if (!isHostRef.current) return
          const current = stateRef.current
          if (!current) return
          const known = current.players.some((p) => p.id === ctx.userId)
          if (!known && !onlineRef.current.has(ctx.userId)) return
          const next = upsertPlayer(current, ctx.userId, value, Date.now())
          if (next !== current) commitAsHost(next)
        }, { replay: true })

        sender.onMessage((action, ctx) => {
          if (!isHostRef.current) return
          const current = stateRef.current
          if (!current || !ctx.userId) return
          if (!current.players.some((p) => p.id === ctx.userId)) return
          const next = applyAction(current, ctx.userId, action, Date.now())
          if (next !== current) commitAsHost(next)
        })

        room.onUserJoin(({ userId }) => {
          onlineRef.current.add(userId)
          upsertOnline()
          const pending = pendingRemovalRef.current.get(userId)
          if (pending !== undefined) {
            window.clearTimeout(pending)
            pendingRemovalRef.current.delete(userId)
          }
          if (isHostRef.current) {
            syncProfile(userId)
            const t1 = window.setTimeout(() => syncProfile(userId), 450)
            const t2 = window.setTimeout(() => syncProfile(userId), 1200)
            timersRef.current.push(t1, t2)
          }
        }, { replay: true })

        room.onUserLeave(({ userId }) => {
          onlineRef.current.delete(userId)
          upsertOnline()
          if (!isHostRef.current) return
          const current = stateRef.current
          if (!current || !current.players.some((player) => player.id === userId)) return
          // A short network blip must not remove a player from a running round.
          const existing = pendingRemovalRef.current.get(userId)
          if (existing !== undefined) window.clearTimeout(existing)
          const timer = window.setTimeout(() => {
            pendingRemovalRef.current.delete(userId)
            if (onlineRef.current.has(userId) || !isHostRef.current) return
            const live = stateRef.current
            if (!live) return
            const next = removePlayer(live, userId, Date.now())
            if (next !== live) commitAsHost(next)
          }, PLAYER_LEAVE_GRACE_MS)
          pendingRemovalRef.current.set(userId, timer)
        })

        await profileStore.set(profile).catch(() => undefined)

        // A solo host who refreshes has no peer to restore the state. Recover this tab's cached room.
        if (mode === 'join') {
          const waitUntil = Date.now() + 2600
          while (!stateRef.current && Date.now() < waitUntil) await sleep(160)
          if (!stateRef.current) {
            const cached = readRoomCache(roomCode)
            if (cached && cached.hostId === self.userId) {
              const restored = upsertPlayer(cached, self.userId, profile, Date.now())
              adoptState(restored)
              await shared.set(restored)
            }
          }
          // The host tab may be closed. Open the room here, so no player is stuck at the door.
          // With other peers in the room, the peer with the lowest id opens it, so only one does.
          const seedWithPeersAt = Date.now() + 8000
          const giveUpAt = Date.now() + 20000
          while (!stateRef.current) {
            const others = Object.keys(room.getUsers()).filter((id) => id !== self.userId)
            const lowest = others.every((id) => id > self.userId)
            if (others.length === 0 || (lowest && Date.now() >= seedWithPeersAt) || Date.now() >= giveUpAt) {
              const initial = createInitialState(self.userId, roomCode, profile)
              adoptState(initial)
              await shared.set(initial).catch(() => undefined)
              for (const id of Object.keys(room.getUsers())) {
                if (id !== self.userId) syncProfile(id)
              }
              break
            }
            await sleep(250)
          }
        }

        // Give an existing signed state a moment to sync before deciding this is a fresh room.
        if (mode === 'create') {
          await sleep(650)
          let existing = shared.get()
          if (!existing) {
            const peers = Object.keys(room.getUsers()).filter((id) => id !== self.userId)
            const waitUntil = Date.now() + (peers.length ? 2400 : 0)
            while (!existing && Date.now() < waitUntil) {
              await sleep(180)
              existing = shared.get()
            }
          }
          if (existing && existing.roomCode === roomCode) {
            adoptState(existing)
          } else {
            const initial = createInitialState(self.userId, roomCode, profile)
            adoptState(initial)
            await shared.set(initial)
          }
          // Pick up any players already waiting in the room.
          if (isHostRef.current) {
            for (const id of Object.keys(room.getUsers())) {
              if (id !== self.userId) syncProfile(id)
            }
          }
        }

        const warning = window.setTimeout(() => {
          if (!stateRef.current && statusRef.current === 'connecting') {
            setJoiningTooLong(true)
            setError('No one has answered yet. Check the code, or keep this tab open and wait.')
          }
        }, JOIN_WARNING_MS)
        timersRef.current.push(warning)
      } catch (err) {
        resetSession()
        setError(err instanceof Error ? err.message : 'Could not join that room.')
      }
    },
    [adoptState, clearTimers, commitAsHost, resetSession, updateStatus],
  )

  const create = useCallback(
    async (profile: Profile) => {
      await connect('create', randomCode(), profile, '')
    },
    [connect],
  )

  const join = useCallback(
    async (requestedCode: string, profile: Profile, secret = '') => {
      await connect('join', requestedCode, profile, secret)
    },
    [connect],
  )

  // Tell the room when this tab goes away, so host migration does not wait for a timeout.
  useEffect(() => {
    const handlePageHide = (event: PageTransitionEvent) => {
      if (event.persisted) return
      const room = roomRef.current
      if (room) void room.leave().catch(() => undefined)
    }
    window.addEventListener('pagehide', handlePageHide)
    return () => window.removeEventListener('pagehide', handlePageHide)
  }, [])

  // Exit warning helps a player think twice before closing a game in progress.
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const current = stateRef.current
      if (!current || current.phase === 'LOBBY') return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])

  // Host loop: drive timers, bots, and automatic host promotion.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = stateRef.current
      const me = userIdRef.current
      const now = Date.now()
      if (isHostRef.current && current) {
        resyncProfilesRef.current()
        const live = stateRef.current ?? current
        const withBots = runBots(live, now)
        const next = tick(withBots, now)
        if (next !== live) commitAsHost(next)
        return
      }
      if (!current || !me) return
      if (current.hostId === me) return
      const hostSeen = onlineRef.current.has(current.hostId)
      if (hostSeen) {
        hostMissingRef.current = 0
        return
      }
      if (!hostMissingRef.current) hostMissingRef.current = now
      if (now - hostMissingRef.current < HOST_GRACE_MS) return
      const candidates = current.players
        .filter((p) => !p.isBot && (onlineRef.current.has(p.id) || p.id === me))
        .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
      const best = candidates[0]
      if (best?.id !== me) return
      claimHost()
    }, 600)
    return () => window.clearInterval(timer)
  }, [claimHost, commitAsHost])

  // Keep the host's room in this tab so a refresh can resume it.
  // Drawing changes can arrive many times per second, so write at most once per 1.2s.
  useEffect(() => {
    if (!state || !isHost || !code) return
    if (cacheTimerRef.current !== null) return
    cacheTimerRef.current = window.setTimeout(() => {
      cacheTimerRef.current = null
      if (stateRef.current && codeRef.current) writeRoomCache(codeRef.current, stateRef.current)
    }, 1200)
  }, [state, isHost, code])

  return {
    status,
    code,
    selfId,
    state,
    isHost,
    peerCount,
    error,
    joiningTooLong,
    create,
    join,
    leave,
    send,
    updateProfile,
    dismissError,
  }
}

export function myPlayer(state: PartyState | null, selfId: string | null) {
  if (!state || !selfId) return null
  return playerById(state, selfId) ?? null
}
