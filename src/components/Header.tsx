import { useState } from 'react'
import { Activity, Copy, Crown, DoorOpen, LayoutGrid, QrCode } from 'lucide-react'
import { ConfirmDialog } from './ConfirmDialog'
import { Logo } from './Logo'
import { SoundToggle } from './SoundToggle'

export function Header({
  code,
  isHost,
  playerCount,
  muted,
  gameActive,
  onToggleMute,
  onCopy,
  onShowQR,
  onConnectionCheck,
  onBackToGames,
  onLeave,
}: {
  code: string
  isHost: boolean
  playerCount: number
  muted: boolean
  gameActive: boolean
  onToggleMute: () => void
  onCopy: () => void
  onShowQR: () => void
  onConnectionCheck: () => void
  onBackToGames: () => void
  onLeave: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-900/10 bg-ink/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <Logo compact className="sm:hidden" />
          <Logo className="hidden sm:inline-flex" />

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onCopy}
              className="flex items-center gap-2 rounded-xl border border-slate-900/10 bg-slate-900/5 px-2.5 py-1.5 transition hover:bg-slate-900/10 sm:px-3"
              title="Copy invite link"
            >
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Room</span>
              <span className="font-display text-base font-black tracking-[0.18em] text-amber sm:text-lg">{code}</span>
              <Copy className="h-3.5 w-3.5 text-slate-600" />
            </button>
            <button type="button" className="btn-icon h-9 w-9" onClick={onShowQR} aria-label="Show invite QR code">
              <QrCode className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="btn-icon h-9 w-9"
              onClick={onConnectionCheck}
              aria-label="Connection check"
              title="Connection check"
            >
              <Activity className="h-4 w-4" />
            </button>
            <span className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-900/10 bg-slate-900/5 px-3 text-xs font-bold text-slate-700 md:inline-flex">
              {isHost ? <Crown className="h-3.5 w-3.5 text-amber" /> : null}
              {playerCount} {playerCount === 1 ? 'player' : 'players'}
              {isHost ? <span className="text-amber">· host</span> : null}
            </span>
            <SoundToggle muted={muted} onToggle={onToggleMute} className="btn-icon h-9 w-9" />
            {gameActive ? (
              <button
                type="button"
                className="btn-icon h-9 w-9 text-amber"
                onClick={() => setConfirm(true)}
                aria-label="Back to the game list"
                title="Back to the game list"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                className="btn-icon h-9 w-9 text-coral"
                onClick={() => setConfirm(true)}
                aria-label="Leave room"
                title="Leave room"
              >
                <DoorOpen className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <ConfirmDialog
        open={confirm}
        tone={gameActive ? 'primary' : 'danger'}
        title={gameActive ? 'Back to the game list?' : 'Leave the room?'}
        body={
          gameActive
            ? 'This ends the round for everyone and clears this game’s scores. The room stays open, so you can pick the next game.'
            : 'You will disconnect from the party. Rejoin later with the same room code and invite link.'
        }
        confirmLabel={gameActive ? 'Back to the game list' : 'Leave'}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false)
          if (gameActive) onBackToGames()
          else onLeave()
        }}
      />
    </>
  )
}
