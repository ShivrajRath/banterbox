import { useEffect, useState } from 'react'
import { Check, CircleHelp, Lock, Sparkles, X } from 'lucide-react'
import type { PartyAction, PartyState, TriviaQuestion } from '../types'
import { TRIVIA_QUESTIONS } from './decks'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#F472B6'
const LETTERS = ['A', 'B', 'C', 'D']

function QuestionCard({ question }: { question: TriviaQuestion }) {
  return (
    <>
      <p className="eyebrow flex items-center gap-1.5">
        <CircleHelp className="h-3.5 w-3.5" /> {question.category}
      </p>
      <p className="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl">
        {question.question}
      </p>
    </>
  )
}

export function TriviaGame({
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
  const st = state.trivia
  const [choice, setChoice] = useState<number | null>(null)

  useEffect(() => {
    setChoice(null)
  }, [state.round])

  const question = st ? TRIVIA_QUESTIONS[st.questionIndex] : undefined

  useEffect(() => {
    if (state.phase !== 'REVEAL' || !st || !question) return
    if (st.participants.some((id) => st.answers[id] === question.answer)) burstConfetti()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round])

  if (!st || !question) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  const amParticipant = st.participants.includes(selfId)
  const myAnswer = st.answers[selfId]
  const answeredCount = present.filter((id) => st.answers[id] !== undefined).length
  const correctIds = present.filter((id) => st.answers[id] === question.answer)
  const fastestId = st.fastestId
  const quickDraw = (id: string) => id === fastestId
  const pointsFor = (id: string) => (st.answers[id] === question.answer ? 3 + (quickDraw(id) ? 2 : 0) : 0)
  const countFor = (index: number) => present.filter((id) => st.answers[id] === index).length

  if (state.phase === 'INTRO') {
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="eyebrow flex items-center gap-1.5">
                <CircleHelp className="h-3.5 w-3.5" /> {question.category}
              </p>
              <p className="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl">
                The question stays hidden until the clock starts.
              </p>
            </div>
            <span className="chip px-2.5 py-1 text-[10px] text-slate-400">
              <Lock className="h-3 w-3" /> {present.length} answering
            </span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {LETTERS.map((letter) => (
              <div
                key={letter}
                className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-pink-400/15 text-[10px] font-black text-pink-300">
                  {letter}
                </span>
                <span className="h-2.5 w-24 rounded-full bg-white/10" />
                <span className="ml-auto text-[10px] font-bold uppercase tracking-wide text-slate-600">hidden</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Category only, no spoilers. The four answers open when the round starts.
          </p>
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'Correct answer', body: '3 points', color: ACCENT },
            { title: 'Fastest correct', body: '2 more points', color: '#FBBF24' },
            { title: 'Wrong answer', body: '0 points, no shame', color: '#94A3B8' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{item.title}</p>
              <p className="mt-1 text-sm font-bold" style={{ color: item.color }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>

        <IntroActions state={state} selfId={selfId} isHost={isHost} send={send} accent={ACCENT} />
      </div>
    )
  }

  if (state.phase === 'INPUT') {
    if (!amParticipant) {
      return (
        <div className="space-y-3">
          <SpectatorHint />
          <GameCard accent={ACCENT}>
            <QuestionCard question={question} />
            <p className="mt-3 text-sm text-slate-400">
              The room is answering. You will see the right answer with everyone else.
            </p>
          </GameCard>
        </div>
      )
    }

    if (myAnswer !== undefined) {
      return (
        <div className="space-y-3">
          <LockedPanel accent={ACCENT}>
            <p className="font-bold text-white">Answer locked.</p>
            <p className="mt-1 text-slate-300">
              Your pick stays secret until the reveal. No last-second changes, no regrets.
            </p>
            <div className="mt-3">
              <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
            </div>
          </LockedPanel>
          <GameCard accent={ACCENT}>
            <p className="eyebrow">Your answer</p>
            <div className="mt-2 flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pink-400/15 text-[11px] font-black text-pink-300">
                {LETTERS[myAnswer]}
              </span>
              <p className="text-lg font-bold text-white">{question.choices[myAnswer]}</p>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">{answeredCount} of {present.length} players have answered.</p>
          </GameCard>
        </div>
      )
    }

    return (
      <GameCard accent={ACCENT}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <QuestionCard question={question} />
          </div>
          <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {question.choices.map((option, index) => {
            const active = choice === index
            return (
              <button
                key={option}
                type="button"
                onClick={() => {
                  sfx.play('click')
                  setChoice(index)
                }}
                className={cn(
                  'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition',
                  active ? 'border-pink-400 bg-pink-400/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25',
                )}
                aria-pressed={active}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black',
                    active ? 'bg-pink-400 text-ink' : 'bg-white/5 text-slate-400',
                  )}
                >
                  {LETTERS[index]}
                </span>
                <span className={cn('text-sm font-bold', active ? 'text-white' : 'text-slate-200')}>{option}</span>
                {active ? <Check className="ml-auto h-4 w-4 shrink-0 text-pink-300" /> : null}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          className="btn-primary mt-4 w-full"
          disabled={choice === null}
          onClick={() => {
            if (choice === null) return
            sfx.play('lock')
            send({ type: 'triviaAnswer', choice })
          }}
        >
          <Lock className="h-4 w-4" /> Lock answer
        </button>
        <p className="mt-2 text-center text-[10px] text-slate-500">
          Fastest correct answer scores 2 extra points.
        </p>
      </GameCard>
    )
  }

  if (state.phase === 'REVEAL') {
    const myPoints = pointsFor(selfId)
    return (
      <div className="space-y-3">
        <GameCard accent={ACCENT}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <QuestionCard question={question} />
            </div>
            <span className="chip border-mint/25 bg-mint/10 px-2.5 py-1 text-[10px] text-mint">
              <Check className="h-3 w-3" /> {correctIds.length} correct
            </span>
          </div>

          <div className="mt-4 space-y-2">
            {question.choices.map((option, index) => {
              const correct = index === question.answer
              const count = countFor(index)
              const percent = present.length ? Math.round((count / present.length) * 100) : 0
              return (
                <div
                  key={option}
                  className={cn(
                    'relative overflow-hidden rounded-2xl border px-3.5 py-2.5',
                    correct ? 'border-mint/50 bg-mint/10' : 'border-white/10 bg-white/[0.02]',
                  )}
                >
                  <div
                    className={cn('absolute inset-y-0 left-0 transition-all duration-700', correct ? 'bg-mint/15' : 'bg-white/[0.04]')}
                    style={{ width: `${percent}%` }}
                  />
                  <div className="relative flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black',
                        correct ? 'bg-mint text-ink' : 'bg-white/5 text-slate-400',
                      )}
                    >
                      {correct ? <Check className="h-4 w-4" /> : LETTERS[index]}
                    </span>
                    <span className={cn('min-w-0 flex-1 text-sm font-bold', correct ? 'text-white' : 'text-slate-300')}>
                      {option}
                    </span>
                    <span className={cn('text-[11px] font-bold', correct ? 'text-mint' : 'text-slate-500')}>
                      {count} pick{count === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
            <span className="text-sm font-bold text-white">Your result</span>
            {myAnswer === undefined ? (
              <span className="text-[11px] text-slate-500">No answer this round.</span>
            ) : myAnswer === question.answer ? (
              <span className="chip border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] text-mint">
                <Check className="h-3 w-3" /> +{myPoints} points
              </span>
            ) : (
              <span className="chip border-coral/30 bg-coral/10 px-2 py-0.5 text-[10px] text-coral">
                <X className="h-3 w-3" /> {question.choices[myAnswer]} — no points
              </span>
            )}
            {quickDraw(selfId) ? (
              <span className="chip border-amber/30 bg-amber/10 px-2 py-0.5 text-[10px] text-amber">
                <Sparkles className="h-3 w-3" /> Fastest +2
              </span>
            ) : null}
          </div>
        </GameCard>

        <GameCard accent={ACCENT}>
          <p className="eyebrow">The room’s answers</p>
          <div className="mt-3 space-y-1.5">
            {present.map((id) => {
              const player = state.players.find((item) => item.id === id)
              if (!player) return null
              const answer = st.answers[id]
              const correct = answer === question.answer
              return (
                <div
                  key={id}
                  className={cn(
                    'flex items-center gap-2 rounded-xl px-2.5 py-2',
                    id === selfId ? 'bg-white/[0.07]' : 'bg-white/[0.02]',
                  )}
                >
                  <PlayerAvatar player={player} size="xs" />
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-200">{player.name}</span>
                  <span className="hidden max-w-[9rem] truncate text-[11px] text-slate-400 sm:block">
                    {answer === undefined ? 'no answer' : question.choices[answer]}
                  </span>
                  {quickDraw(id) ? (
                    <span className="rounded-full bg-amber/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber">
                      fastest
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      'w-8 text-right font-display text-sm font-black',
                      correct ? 'text-mint' : 'text-slate-500',
                    )}
                  >
                    +{pointsFor(id)}
                  </span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-slate-500">
            <Sparkles className="h-3 w-3 text-amber" /> 3 points for a correct answer, 2 more for the fastest correct.
          </p>
        </GameCard>
      </div>
    )
  }

  return null
}
