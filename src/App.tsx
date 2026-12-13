import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DoorOpen, Loader2, Wifi } from 'lucide-react'
import type { GameId, Profile } from './types'
import { useParty } from './network/useParty'
import { loadMuted, loadProfile, saveMuted, saveProfile } from './lib/storage'
import { copyText } from './lib/clipboard'
import { inviteUrlFor, parseInvite, roomPasswordFor } from './lib/utils'
import { themeForState } from './lib/themes'
import { sfx } from './lib/audio'
import { useToast } from './components/Toast'
import { Landing } from './components/Landing'
import { Header } from './components/Header'
import { Lobby } from './components/Lobby'
import { QRModal } from './components/QRModal'
import { ConnectionCheck } from './components/ConnectionCheck'
import { Scoreboard } from './components/Scoreboard'
import { GameShell } from './components/GameShell'
import { Logo } from './components/Logo'
import { SpectrumGame } from './games/SpectrumGame'
import { PitchGame } from './games/PitchGame'
import { AlibiGame } from './games/AlibiGame'
import { TelephoneGame } from './games/TelephoneGame'
import { AuctionGame } from './games/AuctionGame'
import { TriviaGame } from './games/TriviaGame'
import { ThisOrThatGame } from './games/ThisOrThatGame'
import { WordBombGame } from './games/WordBombGame'
import { ThinkAlikeGame } from './games/ThinkAlikeGame'

function ConnectingScreen({
  code,
  error,
  onCopy,
  onLeave,
  timedOut,
  onConnectionCheck,
}: {
  code: string
  error: string | null
  onCopy: () => void
  onLeave: () => void
  timedOut: boolean
  onConnectionCheck: () => void
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <span className="chip">
          <Wifi className="h-3.5 w-3.5 text-mint" /> Peer-to-peer
        </span>
      </header>
      <main className="mx-auto grid w-full max-w-7xl flex-1 place-items-center px-4 pb-16">
        <div className="card w-full max-w-md p-6 text-center rise sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-amber/25 bg-amber/10">
            <Loader2 className="h-7 w-7 animate-spin text-amber" />
          </div>
          <p className="eyebrow mt-5">Trying the door</p>
          <p className="mt-1 font-display text-6xl font-black tracking-[0.16em] text-amber">{code}</p>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Looking for the host and the rest of the room. Direct browser-to-browser, so it can take a few seconds.
          </p>

          {error ? (
            <p className="mt-4 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-left text-sm text-rose-100" role="alert">
              {error}
            </p>
          ) : null}
          {timedOut && !error ? (
            <p className="mt-4 text-xs text-slate-500">Still trying. Check the code, or ask the host for a new invite link.</p>
          ) : null}

          <div className="mt-6 grid grid-cols-2 gap-2">
            <button type="button" className="btn-ghost" onClick={onCopy}>
              Copy invite
            </button>
            <button type="button" className="btn-primary" onClick={onLeave}>
              <DoorOpen className="h-4 w-4" /> Back
            </button>
          </div>
          <button
            type="button"
            className="mt-4 text-xs font-bold text-amber underline-offset-2 hover:underline"
            onClick={onConnectionCheck}
          >
            Connection check and TURN relay
          </button>
        </div>
      </main>
    </div>
  )
}

function MembershipGate({ onLeave, code }: { onLeave: () => void; code: string }) {
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setWaited(true), 4500)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="card w-full max-w-md p-6 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-amber" />
        <h1 className="mt-4 font-display text-2xl font-black text-white">
          {waited ? 'That room is full.' : 'Taking your seat…'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          {waited
            ? `Room ${code} already has 12 players, or the host removed you. Try another room.`
            : 'The host is adding you to the player list.'}
        </p>
        <button type="button" className="btn-ghost mt-5 w-full" onClick={onLeave}>
          Back to the lobby screen
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const party = useParty()
  const { notify } = useToast()
  const [profile, setProfile] = useState<Profile>(() => loadProfile())
  const [muted, setMuted] = useState<boolean>(() => loadMuted())
  const [qrOpen, setQROpen] = useState(false)
  const [connectionOpen, setConnectionOpen] = useState(false)
  const invite = useMemo(() => parseInvite(), [])
  const prevPhase = useRef('')
  const prevPlayers = useRef(0)
  const state = party.state
  const effectiveTheme = themeForState(state?.theme)

  useEffect(() => {
    saveProfile(profile)
  }, [profile])

  useEffect(() => {
    sfx.setMuted(muted)
    saveMuted(muted)
  }, [muted])

  useEffect(() => {
    const unlock = () => sfx.unlock()
    document.addEventListener('pointerdown', unlock, { once: true })
    document.addEventListener('keydown', unlock, { once: true })
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    if (!state) {
      prevPhase.current = ''
      return
    }
    const key = `${state.gameId}-${state.round}-${state.phase}`
    if (prevPhase.current === key) return
    prevPhase.current = key
    if (state.phase === 'REVEAL') sfx.play('reveal')
    else if (state.phase === 'SCOREBOARD') sfx.play(state.round >= state.rounds ? 'reveal' : 'vote')
    else if (state.phase === 'INTRO') sfx.play('whoosh')
    else sfx.play('click')
  }, [state])

  useEffect(() => {
    if (!state) {
      prevPlayers.current = 0
      return
    }
    if (prevPlayers.current > 0 && state.players.length > prevPlayers.current) sfx.play('join')
    prevPlayers.current = state.players.length
  }, [state?.players.length, state])

  useEffect(() => {
    document.title = party.code ? `${party.code} · Banterbox` : 'Banterbox — Party games for remote teams'
  }, [party.code])

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme.id
    const meta = document.querySelector('meta[name="theme-color"]')
    const ink = window.getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()
    if (meta && ink) meta.setAttribute('content', `rgb(${ink})`)
  }, [effectiveTheme.id])

  // A failed peer link can happen after the player is in the room. Show it to the host.
  useEffect(() => {
    if (!party.error || party.status !== 'joined') return
    notify(party.error, 'error')
    party.dismissError()
  }, [party.error, party.status, notify, party.dismissError])

  useEffect(() => {
    if (!party.code || party.status !== 'joined') return
    const url = `${window.location.origin}${window.location.pathname}?room=${party.code}#${roomPasswordFor(party.code)}`
    window.history.replaceState(null, '', url)
  }, [party.code, party.status])

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      const next = !current
      sfx.setMuted(next)
      if (!next) {
        sfx.unlock()
        sfx.play('click')
      }
      return next
    })
  }, [])

  const copyInvite = useCallback(async () => {
    if (!party.code) return
    const ok = await copyText(inviteUrlFor(party.code))
    notify(ok ? 'Invite link copied. Send it anywhere.' : 'Could not copy. Long-press the code to share it.', ok ? 'success' : 'error')
  }, [party.code, notify])

  const handleProfile = useCallback(
    (nextProfile: Profile) => {
      setProfile(nextProfile)
      party.updateProfile(nextProfile)
    },
    [party],
  )

  const handleCreate = useCallback(async () => {
    await party.create(profile)
  }, [party, profile])

  const handleJoin = useCallback(
    async (code: string, secret: string) => {
      await party.join(code, profile, secret)
    },
    [party, profile],
  )

  const handleLeave = useCallback(() => {
    party.leave()
    prevPhase.current = ''
    prevPlayers.current = 0
    window.history.replaceState(null, '', `${window.location.origin}${window.location.pathname}`)
    notify('You left the party. The code still works if you want to come back.', 'info')
  }, [party, notify])

  const startGame = useCallback(
    (gameId: GameId) => {
      party.send({ type: 'start', gameId })
    },
    [party],
  )

  const openConnectionCheck = useCallback(() => setConnectionOpen(true), [])

  const renderScreen = () => {
    if (party.status === 'idle') {
      return (
        <Landing
          profile={profile}
          onChangeProfile={setProfile}
          onCreate={handleCreate}
          onJoin={handleJoin}
          invite={invite}
          error={party.error}
          muted={muted}
          onToggleMute={toggleMute}
          onConnectionCheck={openConnectionCheck}
          theme={effectiveTheme}
        />
      )
    }

    const code = party.code ?? invite.code

    if (!code) {
      return (
        <ConnectingScreen
          code="????"
          error={party.error}
          onCopy={() => undefined}
          onLeave={handleLeave}
          timedOut={party.joiningTooLong}
          onConnectionCheck={openConnectionCheck}
        />
      )
    }

    if (party.status === 'connecting' || !state) {
      return (
        <ConnectingScreen
          code={code}
          error={party.error}
          onCopy={() => void copyInvite()}
          onLeave={handleLeave}
          timedOut={party.joiningTooLong}
          onConnectionCheck={openConnectionCheck}
        />
      )
    }

    if (party.selfId && !state.players.some((player) => player.id === party.selfId)) {
      return <MembershipGate code={code} onLeave={handleLeave} />
    }

    const isHost = party.isHost
    const selfId = party.selfId ?? ''
    const activeGame = state.phase !== 'LOBBY' ? state.gameId : null
    const gameProps = { state, selfId, isHost, send: party.send }

    return (
      <div className="min-h-screen">
        <Header
          code={code}
          isHost={isHost}
          playerCount={state.players.length}
          muted={muted}
          gameActive={state.phase !== 'LOBBY'}
          onToggleMute={toggleMute}
          onCopy={() => void copyInvite()}
          onShowQR={() => setQROpen(true)}
          onConnectionCheck={openConnectionCheck}
          onLeave={handleLeave}
        />

        <main className="mx-auto w-full max-w-7xl px-3 pb-16 sm:px-6">
          {state.phase === 'LOBBY' ? (
            <Lobby
              state={state}
              selfId={selfId}
              isHost={isHost}
              peerCount={party.peerCount}
              profile={profile}
              onCopyInvite={() => void copyInvite()}
              onShowQR={() => setQROpen(true)}
              onStartGame={startGame}
              onAddBots={() => party.send({ type: 'addBots' })}
              onRemoveBots={() => party.send({ type: 'removeBots' })}
              onConfig={(timerSeconds, rounds) => party.send({ type: 'config', timerSeconds, rounds })}
              onUpdateProfile={handleProfile}
              onConnectionCheck={openConnectionCheck}
              onSetTheme={(nextTheme) => party.send({ type: 'setTheme', theme: nextTheme })}
            />
          ) : (
            <GameShell state={state} selfId={selfId} isHost={isHost} send={party.send}>
              {activeGame === 'spectrum' ? <SpectrumGame {...gameProps} /> : null}
              {activeGame === 'pitch' ? <PitchGame {...gameProps} /> : null}
              {activeGame === 'alibi' ? <AlibiGame {...gameProps} /> : null}
              {activeGame === 'telephone' ? <TelephoneGame {...gameProps} /> : null}
              {activeGame === 'auction' ? <AuctionGame {...gameProps} /> : null}
              {activeGame === 'trivia' ? <TriviaGame {...gameProps} /> : null}
              {activeGame === 'thisorthat' ? <ThisOrThatGame {...gameProps} /> : null}
              {activeGame === 'wordbomb' ? <WordBombGame {...gameProps} /> : null}
              {activeGame === 'thinkalike' ? <ThinkAlikeGame {...gameProps} /> : null}
              {state.phase === 'SCOREBOARD' ? (
                <Scoreboard state={state} isHost={isHost} send={party.send} onLeaveRoom={handleLeave} />
              ) : null}
            </GameShell>
          )}
        </main>

        <QRModal
          open={qrOpen}
          code={code}
          inviteUrl={inviteUrlFor(code)}
          onClose={() => setQROpen(false)}
          onCopy={() => void copyInvite()}
        />
      </div>
    )
  }

  return (
    <>
      {renderScreen()}
      <ConnectionCheck open={connectionOpen} status={party.status} onClose={() => setConnectionOpen(false)} />
    </>
  )
}
