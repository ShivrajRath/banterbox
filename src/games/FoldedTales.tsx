import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Flame,
  Heart,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { PartyAction, PartyState } from '../types'
import { cleanStoryLine, storyNudgeForStep } from './engine'
import { STORY_GENRES, type StoryGenre } from './coopDecks'
import { useCountdown } from '../components/Timer'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, SpectatorHint } from './shared'
import { cn } from '../lib/utils'
import { copyText } from '../lib/clipboard'
import { downloadCanvas } from '../lib/download'
import { sfx } from '../lib/audio'
import { useToast } from '../components/Toast'

const ACCENT = '#F472B6'
const REACTIONS = ['👀', '😱', '😂', '🔥']
const LINE_MAX = 140

function playerOf(state: PartyState, id: string | undefined | null) {
  if (!id) return null
  return state.players.find((player) => player.id === id) ?? null
}

function nameOf(state: PartyState, id: string | undefined | null): string {
  return playerOf(state, id)?.name ?? 'The room'
}

/** Wrap story text onto a canvas card and download it. */
function saveStoryCard(state: PartyState): boolean {
  const st = state.folded
  if (!st) return false
  const genre = STORY_GENRES[st.genreIndex] ?? STORY_GENRES[0]
  const width = 1000
  const pad = 64
  const bodyWidth = width - pad * 2
  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) return false

  type Block = { kind: 'seed' | 'line'; text: string; author: string; color: string; hearts: number }
  const sections: { title: string; blocks: Block[] }[] = st.threads.map((thread, threadIndex) => ({
    title: st.threads.length > 1 ? `Tale ${threadIndex + 1}` : genre.name,
    blocks: thread.lines.map((text, lineIndex) => {
      const authorId = thread.authors[lineIndex] ?? ''
      const author = playerOf(state, authorId)
      return {
        kind: lineIndex === 0 ? 'seed' : 'line',
        text,
        author: author?.name ?? 'The room',
        color: author?.color ?? '#94A3B8',
        hearts: st.hearts.filter((key) => key.startsWith(`${threadIndex}:${lineIndex}:`)).length,
      }
    }),
  }))

  const bodyFont = '400 25px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
  const authorFont = '700 17px system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
  let height = 250
  for (const section of sections) {
    height += 70
    for (const block of section.blocks) {
      measure.font = bodyFont
      height += measureLines(measure, block.text, bodyWidth - 40).length * 36 + 34
    }
  }
  height += 90

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return false

  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#1b1030')
  gradient.addColorStop(0.55, '#0f172a')
  gradient.addColorStop(1, '#241033')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  const glow = ctx.createRadialGradient(80, 40, 10, 80, 40, 520)
  glow.addColorStop(0, `${ACCENT}55`)
  glow.addColorStop(1, 'transparent')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, 520)

  ctx.fillStyle = ACCENT
  ctx.font = authorFont
  ctx.fillText('FOLDED TALES', pad, 74)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 54px "Trebuchet MS", system-ui, sans-serif'
  ctx.fillText(`${genre.emoji} ${genre.name}`, pad, 136)
  ctx.fillStyle = '#94A3B8'
  ctx.font = authorFont
  ctx.fillText(`A group story from room ${state.roomCode} · ${st.participants.length} writers`, pad, 172)

  let y = 232
  for (const section of sections) {
    ctx.fillStyle = '#64748B'
    ctx.font = '800 20px system-ui, sans-serif'
    ctx.fillText(section.title.toUpperCase(), pad, y)
    y += 34
    for (const block of section.blocks) {
      ctx.font = authorFont
      ctx.fillStyle = block.color
      ctx.fillText(`${block.author}${block.kind === 'seed' ? ' · opening line' : ''}`, pad + 24, y)
      if (block.hearts) {
        ctx.fillStyle = '#fb7185'
        ctx.fillText(`♥ ${block.hearts}`, width - pad - 40, y)
      }
      y += 30
      ctx.font = bodyFont
      ctx.fillStyle = block.kind === 'seed' ? '#CBD5E1' : '#F8FAFC'
      const lines = measureLines(ctx, block.text, bodyWidth - 40)
      for (const line of lines) {
        ctx.fillText(line, pad + 24, y)
        y += 36
      }
      y += 18
    }
    y += 24
  }

  ctx.fillStyle = '#64748B'
  ctx.font = authorFont
  ctx.fillText('Written together in Banterbox · no peeking, no winner', pad, height - 46)

  downloadCanvas(canvas, `folded-tales-${state.roomCode}.png`)
  return true
}

function measureLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

function storyAsText(state: PartyState): string {
  const st = state.folded
  if (!st) return ''
  const genre = STORY_GENRES[st.genreIndex] ?? STORY_GENRES[0]
  const parts = [`${genre.name} — a Folded Tales story`, '']
  st.threads.forEach((thread, threadIndex) => {
    if (st.threads.length > 1) parts.push(`Tale ${threadIndex + 1}`, '')
    thread.lines.forEach((line, lineIndex) => {
      const author = nameOf(state, thread.authors[lineIndex])
      parts.push(`${lineIndex === 0 ? 'Opening' : author}: ${line}`)
    })
    parts.push('')
  })
  parts.push(`Written together in room ${state.roomCode} on Banterbox.`)
  return parts.join('\n')
}

function GenrePicker({
  state,
  selfId,
  isHost,
  send,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
}) {
  const st = state.folded
  const [spin, setSpin] = useState<number | null>(null)
  const spinTimer = useRef<number | null>(null)
  const myVote = st?.votes[selfId]

  useEffect(
    () => () => {
      if (spinTimer.current !== null) window.clearInterval(spinTimer.current)
    },
    [],
  )

  const counts = useMemo(() => {
    const tally: Record<number, number> = {}
    for (const vote of Object.values(st?.votes ?? {})) tally[vote] = (tally[vote] ?? 0) + 1
    return tally
  }, [st?.votes])

  const spinWheel = () => {
    if (!isHost || spin !== null) return
    let tick = 0
    setSpin(0)
    spinTimer.current = window.setInterval(() => {
      tick += 1
      setSpin(tick % STORY_GENRES.length)
      if (tick >= 16) {
        if (spinTimer.current !== null) window.clearInterval(spinTimer.current)
        spinTimer.current = null
        setSpin(null)
        sfx.play('reveal')
        send({ type: 'foldedSpin' })
      }
    }, 95)
  }

  return (
    <GameCard accent={ACCENT}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Pick the genre
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Vote for a world. The room’s favourite wins when the story starts.
          </p>
        </div>
        {isHost ? (
          <button type="button" className="btn-amber px-3 py-2 text-xs" onClick={spinWheel} disabled={spin !== null}>
            <RotateCcw className={cn('h-3.5 w-3.5', spin !== null && 'animate-spin')} />
            {spin === null ? 'Spin the wheel' : 'Spinning…'}
          </button>
        ) : (
          <span className="chip px-2 py-0.5 text-[10px]">The host can spin</span>
        )}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {STORY_GENRES.map((genre: StoryGenre, index) => {
          const active = (spin ?? myVote) === index
          const votes = counts[index] ?? 0
          return (
            <button
              key={genre.name}
              type="button"
              onClick={() => send({ type: 'foldedVote', genre: index })}
              className={cn(
                'rounded-2xl border p-3 text-left transition',
                active ? 'bg-slate-900/10' : 'bg-slate-900/[0.03] hover:bg-slate-900/[0.07]',
              )}
              style={{ borderColor: active ? `${genre.accent}99` : 'rgba(255,255,255,.08)' }}
              aria-pressed={myVote === index}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900">
                  <span aria-hidden="true" className="mr-1.5">
                    {genre.emoji}
                  </span>
                  {genre.name}
                </span>
                <span
                  className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black"
                  style={{ background: `${genre.accent}22`, color: genre.accent }}
                >
                  {votes}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-600">{genre.seeds[0]}</p>
            </button>
          )
        })}
      </div>
    </GameCard>
  )
}

function StoryReveal({
  state,
  selfId,
  isHost,
  send,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
}) {
  const st = state.folded
  const { notify } = useToast()
  const [shown, setShown] = useState(0)
  const [narrating, setNarrating] = useState(false)
  const speechRef = useRef<SpeechSynthesisUtterance[]>([])

  const totalLines = st ? st.threads.reduce((sum, thread) => sum + thread.lines.length, 0) : 0

  useEffect(() => {
    setShown(0)
  }, [])

  useEffect(() => {
    if (shown >= totalLines) return
    const id = window.setTimeout(() => setShown((value) => value + 1), shown === 0 ? 500 : 1100)
    return () => window.clearTimeout(id)
  }, [shown, totalLines])

  useEffect(
    () => () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    },
    [],
  )

  if (!st) return null
  const genre = STORY_GENRES[st.genreIndex] ?? STORY_GENRES[0]
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const stopNarration = () => {
    if (!speechSupported) return
    window.speechSynthesis.cancel()
    setNarrating(false)
  }

  const narrate = () => {
    if (!speechSupported) {
      notify('This browser cannot read text aloud.', 'error')
      return
    }
    stopNarration()
    const parts: string[] = []
    st.threads.forEach((thread, threadIndex) => {
      if (st.threads.length > 1) parts.push(`Tale ${threadIndex + 1}.`)
      parts.push(...thread.lines)
    })
    const utterances = parts.map((part) => {
      const utterance = new SpeechSynthesisUtterance(part)
      utterance.rate = 0.92
      utterance.pitch = 1.02
      return utterance
    })
    speechRef.current = utterances
    setNarrating(true)
    utterances.forEach((utterance, index) => {
      utterance.onend = () => {
        if (index === utterances.length - 1) setNarrating(false)
      }
      window.speechSynthesis.speak(utterance)
    })
  }

  let globalIndex = 0

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl border border-slate-900/10 bg-gradient-to-br from-pink-500/15 via-panel to-ink p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> The curtain lifts
            </p>
            <h2 className="mt-1 font-display text-2xl font-black text-slate-900 sm:text-4xl">
              <span aria-hidden="true" className="mr-2">
                {genre.emoji}
              </span>
              {genre.name}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {st.threads.length > 1 ? 'Two tales, written side by side.' : 'One tale, written one sentence at a time.'}{' '}
              {st.participants.length} writers.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className={cn('btn-ghost px-3 py-2 text-xs', narrating && 'border-pink-400/50 bg-pink-400/15')}
              onClick={() => (narrating ? stopNarration() : narrate())}
              disabled={!speechSupported}
            >
              {narrating ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {narrating ? 'Stop narration' : 'Read it aloud'}
            </button>
            <button
              type="button"
              className="btn-ghost px-3 py-2 text-xs"
              onClick={async () => {
                const ok = await copyText(storyAsText(state))
                notify(ok ? 'Story copied. Paste it anywhere.' : 'Could not copy the story.', ok ? 'success' : 'error')
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy story
            </button>
            <button
              type="button"
              className="btn px-3 py-2 text-xs text-slate-900"
              style={{ background: ACCENT }}
              onClick={() => {
                const ok = saveStoryCard(state)
                notify(ok ? 'Story card saved as a PNG.' : 'Could not draw the story card.', ok ? 'success' : 'error')
              }}
            >
              <Download className="h-3.5 w-3.5" /> Save story card
            </button>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Tap the heart on any line to stamp it. Every heart is shared with the room.
        </p>
      </div>

      <div className={cn('grid gap-3', st.threads.length > 1 && 'lg:grid-cols-2')}>
        {st.threads.map((thread, threadIndex) => (
          <GameCard key={`thread-${threadIndex}`} accent={ACCENT}>
            <div className="flex items-center justify-between">
              <p className="eyebrow">{st.threads.length > 1 ? `Tale ${threadIndex + 1}` : 'The whole tale'}</p>
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {thread.lines.length} lines
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {thread.lines.map((line, lineIndex) => {
                const index = globalIndex
                globalIndex += 1
                if (index >= shown) return null
                const author = playerOf(state, thread.authors[lineIndex])
                const isSeed = lineIndex === 0
                const heartKey = `${threadIndex}:${lineIndex}`
                const myHeart = st.hearts.includes(`${heartKey}:${selfId}`)
                const hearts = st.hearts.filter((key) => key.startsWith(`${heartKey}:`)).length
                return (
                  <div
                    key={`${threadIndex}-${lineIndex}`}
                    className="rise flex gap-2 rounded-2xl border border-slate-900/5 bg-slate-900/[0.03] p-2.5"
                    style={{ borderLeft: `3px solid ${author?.color ?? '#94A3B8'}` }}
                  >
                    {author ? (
                      <PlayerAvatar player={author} size="xs" />
                    ) : (
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-900/10 text-xs">
                        {genre.emoji}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black uppercase tracking-wide" style={{ color: author?.color ?? '#94A3B8' }}>
                        {isSeed ? 'The opening line' : author?.name ?? 'A missing writer'}
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 text-sm leading-relaxed',
                          isSeed ? 'text-slate-700 italic' : 'font-medium text-slate-900',
                        )}
                      >
                        {line}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.play('star')
                        send({ type: 'foldedHeart', thread: threadIndex, line: lineIndex })
                      }}
                      className={cn(
                        'flex h-8 shrink-0 flex-col items-center justify-center rounded-xl px-1.5 transition',
                        hearts ? 'bg-rose-400/15 text-rose-600' : 'text-slate-500 hover:bg-slate-900/10 hover:text-slate-900',
                      )}
                      aria-label={myHeart ? `${hearts} hearts. Remove your heart.` : 'Give this line a heart'}
                    >
                      <Heart className={cn('h-4 w-4', hearts > 0 && 'fill-current')} />
                      {hearts ? <span className="text-[9px] font-black">{hearts}</span> : null}
                    </button>
                  </div>
                )
              })}
            </div>
          </GameCard>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">
          Hearts: {st.hearts.length}. Narration is a browser voice, so it may sound different in each room.
        </p>
        <div className="flex flex-wrap gap-2">
          {isHost ? (
            <button type="button" className="btn-amber px-3 py-2 text-xs" onClick={() => send({ type: 'replay' })}>
              <RotateCcw className="h-3.5 w-3.5" /> New tale
            </button>
          ) : null}
          <button type="button" className="btn-ghost px-3 py-2 text-xs" onClick={() => send({ type: 'lobby' })}>
            Back to the game list
          </button>
          {isHost ? null : <span className="text-[11px] text-slate-500">The host can start a new tale.</span>}
        </div>
      </div>
    </div>
  )
}

export function FoldedTales({
  state,
  selfId,
  isHost,
  send,
}: {
  state: PartyState
  selfId: string
  isHost: boolean
  send: (action: PartyAction) => void
}) {
  const st = state.folded
  const [draft, setDraft] = useState('')
  const submittedRef = useRef<number>(0)
  const { remaining } = useCountdown(state.deadline, state.phaseStartedAt)

  const myThreadIndex = st ? st.threads.findIndex((thread) => thread.order.includes(selfId)) : -1
  const myThread = myThreadIndex >= 0 ? st?.threads[myThreadIndex] : null
  const cursor = myThreadIndex >= 0 ? st?.step[myThreadIndex] ?? 0 : 0
  const rotation = myThread?.order.length ?? 0
  const writerId = myThread && cursor < rotation * 2 ? myThread.order[cursor % rotation] : null
  const isMyTurn = Boolean(writerId && writerId === selfId)
  const nudge = myThread ? storyNudgeForStep(cursor, rotation) : ''
  const written = st ? st.threads.reduce((sum, thread) => sum + thread.lines.length - 1, 0) : 0
  const totalTurns = st ? st.threads.reduce((sum, thread) => sum + thread.order.length * 2, 0) : 0

  useEffect(() => {
    setDraft('')
  }, [state.round, writerId])

  useEffect(() => {
    if (state.phase !== 'INPUT') return
    if (!isMyTurn || remaining === null || remaining > 600) return
    const key = state.deadline ?? 0
    if (submittedRef.current === key) return
    submittedRef.current = key
    send({ type: 'foldedSubmit', text: draft })
    setDraft('')
  }, [remaining, isMyTurn, state.deadline, state.phase, draft, send])

  const submit = () => {
    if (!isMyTurn) return
    const clean = cleanStoryLine(draft)
    if (!clean) return
    sfx.play('lock')
    // Claim this turn, so the last-second auto-send cannot add the same line twice.
    submittedRef.current = state.deadline ?? 0
    send({ type: 'foldedSubmit', text: clean })
    setDraft('')
  }

  if (!st) return null

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GenrePicker state={state} selfId={selfId} isHost={isHost} send={send} />
        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    return <StoryReveal state={state} selfId={selfId} isHost={isHost} send={send} />
  }

  if (state.phase !== 'INPUT') return null

  const visibleLines = myThread ? myThread.lines : []
  const previousLine = visibleLines[visibleLines.length - 1] ?? ''
  const previousAuthor = myThread?.authors[visibleLines.length - 1] ?? ''
  const mySlot = myThread ? myThread.order.indexOf(selfId) : -1
  const untilMe = myThread && mySlot >= 0 ? (mySlot - (cursor % rotation) + rotation) % rotation : 0
  const activeWriter = playerOf(state, writerId)
  const otherThread = st.threads.length > 1 && myThreadIndex >= 0 ? st.threads[1 - myThreadIndex] : null
  const otherCursor = st.threads.length > 1 && myThreadIndex >= 0 ? st.step[1 - myThreadIndex] ?? 0 : 0
  const otherDone = otherThread ? otherCursor >= otherThread.order.length * 2 : false
  const otherWriter =
    otherThread && otherThread.order.length && !otherDone ? otherThread.order[otherCursor % otherThread.order.length] : null

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-3">
        {!myThread ? <SpectatorHint /> : null}

        {isMyTurn ? (
          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> The line before yours
              </p>
              <span className="chip px-2 py-0.5 text-[10px]">
                {written}/{totalTurns} sentences written
              </span>
            </div>

            <div className="mt-3">
              <div className="rounded-2xl border border-pink-400/25 bg-pink-400/10 px-3 py-3">
                <p className="text-[10px] font-black uppercase tracking-wide text-pink-700">
                  {previousAuthor ? `Written by ${nameOf(state, previousAuthor)}` : 'The opening line'}
                </p>
                <p className="mt-1 text-base leading-relaxed text-slate-900 sm:text-lg">{previousLine}</p>
              </div>
            </div>
          </GameCard>
        ) : null}

        {isMyTurn ? (
          <form
            className="rounded-2xl border border-pink-400/30 bg-pink-400/[0.06] p-3"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" /> Your turn
              </p>
              <span className="text-[11px] font-bold text-pink-700">{nudge}</span>
            </div>
            <label className="label mt-2" htmlFor="story-line">
              One sentence. {LINE_MAX} characters. No peeking at the rest.
            </label>
            <textarea
              id="story-line"
              className="input min-h-[64px] resize-none"
              value={draft}
              onChange={(event) => setDraft(event.target.value.replace(/[\r\n]+/g, ' ').slice(0, LINE_MAX))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  submit()
                }
              }}
              placeholder="And then…"
              maxLength={LINE_MAX}
              autoFocus
              rows={2}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-600">
                {remaining !== null && remaining < 6000
                  ? 'Time is almost up. Your line sends itself.'
                  : 'It sends itself when the clock ends.'}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tabular-nums text-slate-500">
                  {draft.length}/{LINE_MAX}
                </span>
                <button type="submit" className="btn px-3 py-2 text-xs text-slate-900" style={{ background: ACCENT }}>
                  <Send className="h-3.5 w-3.5" /> Lock it in
                </button>
              </div>
            </div>
          </form>
        ) : (
          <GameCard accent={ACCENT}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> The line is under wraps
              </p>
              <span className="chip px-2 py-0.5 text-[10px]">
                {written}/{totalTurns} sentences written
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-pink-400/15">
                {activeWriter ? <PlayerAvatar player={activeWriter} size="sm" /> : null}
                <span className="absolute -bottom-1 -right-1 h-3 w-3 animate-pulse rounded-full border-2 border-panel bg-mint" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {activeWriter ? `${activeWriter.name} is furiously typing…` : 'The room is thinking…'}
                </p>
                <p className="text-[11px] text-slate-600">
                  {myThread
                    ? cursor >= rotation * 2
                      ? 'Your tale is complete. Wait for the curtain.'
                      : `You are up in ${untilMe} turn${untilMe === 1 ? '' : 's'}.`
                    : 'You joined mid-story, so you are watching this one.'}
                </p>
                {myThread && cursor < rotation * 2 ? (
                  <p className="text-[11px] text-slate-500">Only the writer sees the last line.</p>
                ) : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 bg-slate-900/5 text-lg transition hover:-translate-y-0.5 hover:bg-slate-900/10 active:scale-95"
                  onClick={() => {
                    sfx.play('click')
                    send({ type: 'foldedReact', emoji })
                  }}
                  aria-label={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
              <span className="ml-1 self-center text-[10px] text-slate-500">Silent reactions only. No words.</span>
            </div>
          </GameCard>
        )}

        {otherThread ? (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2 text-[11px] text-slate-600">
            {otherDone ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-mint" />
            ) : (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-500" />
            )}
            <span>
              {otherDone ? (
                <>Tale {myThreadIndex === 0 ? 2 : 1} is complete and waiting for the curtain.</>
              ) : (
                <>
                  Tale {myThreadIndex === 0 ? 2 : 1} runs in parallel:{' '}
                  <strong className="text-slate-800">{nameOf(state, otherWriter)}</strong> is writing line{' '}
                  {otherCursor + 1}.
                </>
              )}
            </span>
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        <FloatingReactions state={state} />

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Turn order</p>
          <p className="mt-1 text-[11px] text-slate-500">Two full rotations. The order was shuffled.</p>
          {myThread ? (
            <ol className="mt-3 space-y-1">
              {[0, 1].map((lap) =>
                myThread.order.map((id, slot) => {
                  const index = lap * rotation + slot
                  const active = cursor === index
                  const done = index < cursor
                  const player = playerOf(state, id)
                  if (!player) return null
                  return (
                    <li
                      key={`${lap}-${id}`}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-2 py-1.5',
                        active ? 'bg-pink-400/15 ring-1 ring-pink-400/40' : 'bg-slate-900/[0.02]',
                      )}
                    >
                      <span className="w-4 shrink-0 text-center text-[10px] font-black text-slate-500">
                        {index + 1}
                      </span>
                      <PlayerAvatar player={player} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">
                        {player.name}
                        {player.id === selfId ? <span className="ml-1 text-[9px] text-pink-600">you</span> : null}
                      </span>
                      {done ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-mint" />
                      ) : active ? (
                        <span className="shrink-0 text-[9px] font-black uppercase tracking-wide text-pink-600">writing</span>
                      ) : (
                        <span className="text-[9px] text-slate-500">waiting</span>
                      )}
                    </li>
                  )
                }),
              )}
            </ol>
          ) : (
            <p className="mt-2 text-xs text-slate-500">You are not in this story. Watch and react.</p>
          )}
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">Story rules</p>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-600">
            <li>One sentence per turn. {LINE_MAX} characters.</li>
            <li>The clock sends your line for you.</li>
            <li>You only ever see the line right before yours.</li>
          </ul>
          <p className="mt-2 rounded-xl border border-slate-900/10 bg-slate-900/[0.03] px-2.5 py-2 text-[11px] text-slate-700">
            <span className="font-black text-pink-600">Nudge:</span> {nudge}
          </p>
        </GameCard>
      </div>
    </div>
  )
}

/** Reactions float up from the bottom of the panel and fade out. */
function FloatingReactions({ state }: { state: PartyState }) {
  const reactions = state.folded?.reactions ?? []
  const [shown, setShown] = useState<typeof reactions>([])
  const seen = useRef<Set<string>>(new Set())

  useEffect(() => {
    const fresh = reactions.filter((reaction) => !seen.current.has(reaction.id))
    if (!fresh.length) return
    fresh.forEach((reaction) => seen.current.add(reaction.id))
    setShown((current) => [...current, ...fresh].slice(-14))
    const id = window.setTimeout(() => {
      setShown((current) => current.filter((reaction) => !fresh.some((item) => item.id === reaction.id)))
    }, 2400)
    return () => window.clearTimeout(id)
  }, [reactions])

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {shown.map((reaction, index) => (
        <span
          key={reaction.id}
          className="float-emoji absolute bottom-[8%] text-3xl drop-shadow-lg"
          style={{ left: `${8 + ((index * 23) % 78)}%` }}
        >
          {reaction.emoji}
        </span>
      ))}
    </div>
  )
}
