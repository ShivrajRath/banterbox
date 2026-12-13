import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MinusCircle,
  RefreshCw,
  Server,
  X,
  XCircle,
} from 'lucide-react'
import {
  checkDevice,
  checkSignaling,
  checkStun,
  checkTurn,
  clearTurnSettings,
  hasEnvTurn,
  loadTurnSettings,
  saveTurnSettings,
  validateTurnSettings,
  type CheckResult,
  type CheckStatus,
  type TurnSettings,
} from '../lib/network'
import { cn } from '../lib/utils'

const STARTING_ROWS: CheckResult[] = [
  { id: 'device', label: 'This device', status: 'pending', detail: 'Checking the browser…' },
  { id: 'signaling', label: 'Matchmaking relays', status: 'pending', detail: 'Finding the room relays…' },
  { id: 'stun', label: 'Public address (STUN)', status: 'pending', detail: 'Asking the network for an address…' },
  { id: 'turn', label: 'TURN relay', status: 'pending', detail: 'Waiting for the relay test…' },
]

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === 'pass') return <CheckCircle2 className="h-5 w-5 shrink-0 text-mint" />
  if (status === 'warn') return <AlertTriangle className="h-5 w-5 shrink-0 text-amber" />
  if (status === 'fail') return <XCircle className="h-5 w-5 shrink-0 text-coral" />
  if (status === 'skip') return <MinusCircle className="h-5 w-5 shrink-0 text-slate-500" />
  return <Loader2 className="h-5 w-5 shrink-0 animate-spin text-amber" />
}

export function ConnectionCheck({
  open,
  status,
  onClose,
}: {
  open: boolean
  status: 'idle' | 'connecting' | 'joined'
  onClose: () => void
}) {
  const [draft, setDraft] = useState<TurnSettings>(() => loadTurnSettings())
  const [rows, setRows] = useState<CheckResult[]>(STARTING_ROWS)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const [saved, setSaved] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const inRoom = status !== 'idle'
  const joined = status === 'joined'
  const runRef = useRef(0)
  const inRoomRef = useRef(inRoom)
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  inRoomRef.current = inRoom
  onCloseRef.current = onClose

  const run = useCallback(
    async (settings: TurnSettings) => {
      const runId = runRef.current + 1
      runRef.current = runId
      setRunning(true)
      setDone(false)
      setRows(STARTING_ROWS.map((row) => ({ ...row })))

      const put = (result: CheckResult) => {
        if (runRef.current !== runId) return
        setRows((current) => current.map((row) => (row.id === result.id ? result : row)))
      }

      put(checkDevice())
      await Promise.all([
        checkSignaling(inRoomRef.current).then(put),
        checkStun().then(put),
        checkTurn(settings).then(put),
      ])
      if (runRef.current !== runId) return
      setRunning(false)
      setDone(true)
    },
    [],
  )

  useEffect(() => {
    if (!open) {
      runRef.current += 1
      setRunning(false)
      return
    }
    const savedSettings = loadTurnSettings()
    setDraft(savedSettings)
    setFormError(null)
    setSaved(false)
    void run(savedSettings)
  }, [open, run])

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  const update = (patch: Partial<TurnSettings>) => {
    setDraft((current) => ({ ...current, ...patch }))
    setSaved(false)
    setFormError(null)
  }

  const save = () => {
    const problem = validateTurnSettings(draft)
    if (problem) {
      setFormError(problem)
      return
    }
    saveTurnSettings(draft)
    const next = loadTurnSettings()
    setDraft(next)
    setFormError(null)
    setSaved(true)
    void run(next)
  }

  const reset = () => {
    clearTurnSettings()
    const next = loadTurnSettings()
    setDraft(next)
    setFormError(null)
    setSaved(true)
    void run(next)
  }

  if (!open) return null

  const turnRow = rows.find((row) => row.id === 'turn')
  const signalingRow = rows.find((row) => row.id === 'signaling')
  const failed = rows.filter((row) => row.status === 'fail')
  const warned = rows.filter((row) => row.status === 'warn')
  const skipped = rows.filter((row) => row.status === 'skip')
  const turnReady = turnRow?.status === 'pass'
  const turnCoversWarning =
    failed.length === 0 && warned.length > 0 && warned.every((row) => row.id === 'stun') && turnReady
  const summary =
    failed.length === 1 && turnRow?.status === 'fail'
      ? 'The TURN relay did not give an address. Check its settings below.'
      : failed.length
        ? `${failed.length} ${failed.length === 1 ? 'check' : 'checks'} failed. Read the fix for each.`
        : signalingRow?.status === 'warn'
          ? 'The matchmaking relays are still connecting. Run the check again.'
          : turnCoversWarning
            ? 'Direct calls are blocked here, but your TURN relay works. Rooms can still connect.'
            : warned.length
              ? 'Direct calls may fail on this network. Add a TURN relay below.'
              : skipped.length
                ? 'The checks that ran passed. A TURN relay is optional.'
                : 'All checks passed. This device can host a room.'
  const displayRows = done
    ? rows.map((row) => {
        if (row.id !== 'stun' || row.status !== 'warn') return row
        if (turnReady) {
          return { ...row, hint: 'Direct calls are blocked, but your TURN relay is ready. Rooms can still work.' }
        }
        if (turnRow?.status === 'fail') {
          return { ...row, hint: 'The TURN relay must work here. Check its settings below.' }
        }
        return { ...row, hint: 'Add a TURN relay below if players cannot join.' }
      })
    : rows

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connection-check-title"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="card max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 rise focus:outline-none sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" /> Strict office network?
            </p>
            <h2 id="connection-check-title" className="mt-1 font-display text-2xl font-black text-slate-900">
              Connection check
            </h2>
          </div>
          <button type="button" className="btn-icon h-9 w-9" onClick={onClose} aria-label="Close connection check">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Test the room relays and this network path. It takes about ten seconds.
        </p>

        <button type="button" className="btn-amber mt-4 w-full" onClick={() => void run(draft)} disabled={running}>
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {running ? 'Testing…' : done ? 'Run check again' : 'Run check'}
        </button>

        {done ? (
          <p
            aria-live="polite"
            className={cn(
              'mt-3 rounded-xl border px-3 py-2 text-xs font-semibold leading-relaxed',
              failed.length
                ? 'border-coral/30 bg-coral/10 text-rose-700'
                : warned.length && !turnCoversWarning
                  ? 'border-amber/30 bg-amber/10 text-amber'
                  : 'border-mint/30 bg-mint/10 text-emerald-100',
            )}
          >
            {summary}
          </p>
        ) : null}

        <ul className="mt-3 space-y-2" aria-live="polite">
          {displayRows.map((row) => (
            <li key={row.id} className="flex gap-3 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3">
              <StatusIcon status={row.status} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{row.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{row.detail}</p>
                {row.hint && row.status !== 'pending' ? (
                  <p
                    className={cn(
                      'mt-1 text-[11px] leading-relaxed',
                      row.status === 'fail' ? 'text-rose-700/90' : 'text-amber/90',
                    )}
                  >
                    {row.hint}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        <section className="mt-5 rounded-2xl border border-slate-900/10 bg-ink/40 p-3.5">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-sky-600" />
            <h3 className="font-display text-lg font-black text-slate-900">TURN relay settings</h3>
            <span className="chip ml-auto px-2 py-0.5 text-[10px]">{draft.urls.trim() ? 'Set' : 'Not set'}</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            A relay forwards game traffic when a strict firewall blocks direct calls. Ask your network team for a
            server, or use a hosted TURN service.
          </p>
          {hasEnvTurn() ? (
            <p className="mt-2 rounded-xl border border-sky-300/20 bg-sky-300/5 px-2.5 py-2 text-[11px] leading-relaxed text-sky-700">
              This build includes a relay. Your saved settings replace it on this device.
            </p>
          ) : null}

          <div className="mt-3">
            <label className="label" htmlFor="turn-url">
              TURN server
            </label>
            <input
              id="turn-url"
              className="input text-sm"
              value={draft.urls}
              onChange={(event) =>
                update({
                  urls: event.target.value,
                  forceRelay: event.target.value.trim() ? draft.forceRelay : false,
                })
              }
              placeholder="turns:relay.example.com:443?transport=tcp"
              autoComplete="off"
              spellCheck={false}
            />
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              One or more URLs separated by spaces. Use turns: on port 443 for strict networks.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="turn-user">
                User name
              </label>
              <input
                id="turn-user"
                className="input text-sm"
                value={draft.username}
                onChange={(event) => update({ username: event.target.value })}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <div>
              <label className="label" htmlFor="turn-key">
                Key
              </label>
              <input
                id="turn-key"
                type="password"
                className="input text-sm"
                value={draft.credential}
                onChange={(event) => update({ credential: event.target.value })}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>

          <label className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-amber"
              checked={draft.forceRelay}
              disabled={!draft.urls.trim()}
              onChange={(event) => update({ forceRelay: event.target.checked })}
            />
            <span>
              Force relay (TURN only). Slower, but works when direct calls fail. Leave this off unless the check fails.
            </span>
          </label>

          {formError ? (
            <p className="mt-3 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2 text-[11px] text-rose-700" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <button type="button" className="btn-amber py-2 text-xs" onClick={save} disabled={running}>
              <Server className="h-3.5 w-3.5" /> Save for this browser
            </button>
            <button type="button" className="btn-ghost py-2 text-xs" onClick={reset} disabled={running}>
              Reset
            </button>
          </div>

          {saved ? (
            <p className="mt-2 text-[11px] leading-relaxed text-amber">
              {joined
                ? 'Saved. Leave the room and rejoin to use this relay. The room stays open for everyone else.'
                : inRoom
                  ? 'Saved. Go back, then join the room again to use this relay.'
                  : 'Saved. The next room you create or join will use it.'}
            </p>
          ) : null}
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            The relay details stay in this browser. They are not shared with players.
          </p>
        </section>
      </div>
    </div>
  )
}
