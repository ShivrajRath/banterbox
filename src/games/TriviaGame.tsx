import { useEffect, useState } from 'react'
import { Check, CircleHelp, Lock, Sparkles, X } from 'lucide-react'
import type { PartyAction, PartyState, TriviaQuestion } from '../types'
import { TRIVIA_QUESTIONS } from './decks'
import { CORRECT_POINTS, SPEED_BONUS } from './engine'
import { cn } from '../lib/utils'
import { sfx } from '../lib/audio'
import { burstConfetti } from '../lib/confetti'
import { PlayerAvatar } from '../components/Avatar'
import { GameCard, IntroActions, LiveScores, LockedPanel, ProgressCount, SpectatorHint } from './shared'

const ACCENT = '#FBBF24'
const LETTERS = ['A', 'B', 'C', 'D']

function QuestionHeader({ question }: { question: TriviaQuestion }) {
  return (
    <div>
      <p className="eyebrow flex items-center gap-1.5">
        <CircleHelp className="h-3.5 w-3.5" /> {question.category}
      </p>
      <p className="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-slate-900 sm:text-3xl">
        {question.question}
      </p>
      {question.image ? (
        <img
          src={question.image}
          alt="Picture clue"
          className="mx-auto mt-3 aspect-[3/2] w-full max-w-xl rounded-2xl border border-slate-900/10 object-cover"
        />
      ) : null}
    </div>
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
  const question = st ? TRIVIA_QUESTIONS[st.questionIndex] : undefined
  const myAnswer = st?.answers[selfId]
  const myRevealPoints = st && myAnswer === st.answer ? CORRECT_POINTS + (st.fastestId === selfId ? SPEED_BONUS : 0) : 0

  useEffect(() => {
    setChoice(null)
  }, [state.round])

  useEffect(() => {
    if (state.phase === 'REVEAL' && myRevealPoints > 0) burstConfetti()
  }, [state.phase, state.round, myRevealPoints])

  if (!st || !question) return null

  const present = st.participants.filter((id) => state.players.some((player) => player.id === id))
  // Anyone in the room can answer this round, even when the host added them after it began.
  const amParticipant = st.participants.includes(selfId) || state.players.some((player) => player.id === selfId)
  const answeredCount = present.filter((id) => st.answers[id] !== undefined).length
  const correctIds = present.filter((id) => st.answers[id] === st.answer)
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
              <p className="mt-2 font-display text-2xl font-black leading-tight tracking-tight text-slate-900 sm:text-3xl">
                The question stays hidden until the clock starts.
              </p>
            </div>
            <span className="chip px-2.5 py-1 text-[10px] text-slate-600">
              <Lock className="h-3 w-3" /> {present.length} answering
            </span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {LETTERS.map((letter) => (
              <div
                key={letter}
                className="flex items-center gap-2.5 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber/15 text-[10px] font-black text-amber">
                  {letter}
                </span>
                <span className="h-2.5 w-24 rounded-full bg-slate-900/10" />
                <span className="ml-auto text-[10px] font-bold uppercase tracking-wide text-slate-500">hidden</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            {question.image ? 'This is a picture round. Guess the country when it starts.' : 'Four answers open when the round starts.'}
          </p>
        </GameCard>

        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { title: 'Correct answer', body: `${CORRECT_POINTS} points`, color: ACCENT },
            { title: 'Fastest correct', body: `+${SPEED_BONUS} more`, color: '#34D399' },
            { title: 'Wrong answer', body: '0 points, no shame', color: '#94A3B8' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] p-3">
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
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="min-w-0 space-y-3">
            <SpectatorHint />
            <GameCard accent={ACCENT}>
              <QuestionHeader question={question} />
              <p className="mt-3 text-sm text-slate-600">
                The room is answering. You will see the right answer with everyone else.
              </p>
            </GameCard>
          </div>
          <LiveScores state={state} selfId={selfId} accent={ACCENT} />
        </div>
      )
    }

    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-3">
          {myAnswer !== undefined ? (
            <>
              <LockedPanel accent={ACCENT}>
                <p className="font-bold text-slate-900">Answer locked.</p>
                <p className="mt-1 text-slate-700">Your pick stays secret until the reveal.</p>
                <div className="mt-3">
                  <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
                </div>
              </LockedPanel>
              <GameCard accent={ACCENT}>
                <QuestionHeader question={question} />
                <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-amber/30 bg-amber/10 px-3 py-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber text-[11px] font-black text-slate-900">
                    {LETTERS[myAnswer]}
                  </span>
                  <p className="text-base font-bold text-slate-900">{st.choices[myAnswer]}</p>
                  <Lock className="ml-auto h-4 w-4 text-amber" />
                </div>
              </GameCard>
            </>
          ) : (
            <GameCard accent={ACCENT}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <QuestionHeader question={question} />
                </div>
                <ProgressCount done={answeredCount} total={present.length} noun="answers in" accent={ACCENT} />
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {st.choices.map((option, index) => {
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
                        active ? 'bg-amber/15' : 'border-slate-900/10 bg-slate-900/[0.03] hover:border-slate-900/25',
                      )}
                      style={{ borderColor: active ? ACCENT : undefined }}
                      aria-pressed={active}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black',
                          active ? 'bg-amber text-slate-900' : 'bg-slate-900/5 text-slate-600',
                        )}
                      >
                        {LETTERS[index]}
                      </span>
                      <span className={cn('text-sm font-bold', active ? 'text-slate-900' : 'text-slate-800')}>{option}</span>
                      {active ? <Check className="ml-auto h-4 w-4 shrink-0 text-amber" /> : null}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                className="btn-amber mt-4 w-full"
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
                Fastest correct answer scores {SPEED_BONUS} extra points.
              </p>
            </GameCard>
          )}
        </div>
        <LiveScores
          state={state}
          selfId={selfId}
          accent={ACCENT}
          status={
            <span className="text-[10px] font-bold text-slate-500">
              {answeredCount}/{present.length} in
            </span>
          }
        />
      </div>
    )
  }

  if (state.phase === 'REVEAL') {
    return (
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-3">
          <GameCard accent={ACCENT}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <QuestionHeader question={question} />
              </div>
              <span className="chip border-mint/25 bg-mint/10 px-2.5 py-1 text-[10px] text-mint">
                <Check className="h-3 w-3" /> {correctIds.length} correct
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {st.choices.map((option, index) => {
                const correct = index === st.answer
                const count = countFor(index)
                const percent = present.length ? Math.round((count / present.length) * 100) : 0
                return (
                  <div
                    key={option}
                    className={cn(
                      'relative overflow-hidden rounded-2xl border px-3.5 py-2.5',
                      correct ? 'border-mint/50 bg-mint/10' : 'border-slate-900/10 bg-slate-900/[0.02]',
                    )}
                  >
                    <div
                      className={cn('absolute inset-y-0 left-0 transition-all duration-700', correct ? 'bg-mint/15' : 'bg-slate-900/[0.04]')}
                      style={{ width: `${percent}%` }}
                    />
                    <div className="relative flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black',
                          correct ? 'bg-mint text-slate-900' : 'bg-slate-900/5 text-slate-600',
                        )}
                      >
                        {correct ? <Check className="h-4 w-4" /> : LETTERS[index]}
                      </span>
                      <span className={cn('min-w-0 flex-1 text-sm font-bold', correct ? 'text-slate-900' : 'text-slate-700')}>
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

            {question.note ? (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-600">
                <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber" /> {question.note}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-900/10 bg-slate-900/[0.03] px-3 py-2.5">
              <span className="text-sm font-bold text-slate-900">Your result</span>
              {myAnswer === undefined ? (
                <span className="text-[11px] text-slate-500">No answer this round.</span>
              ) : myAnswer === st.answer ? (
                <span className="chip border-mint/30 bg-mint/10 px-2 py-0.5 text-[10px] text-mint">
                  <Check className="h-3 w-3" /> +{myRevealPoints} points
                </span>
              ) : (
                <span className="chip border-coral/30 bg-coral/10 px-2 py-0.5 text-[10px] text-coral">
                  <X className="h-3 w-3" /> {st.choices[myAnswer]} — no points
                </span>
              )}
              {st.fastestId === selfId ? (
                <span className="chip border-amber/30 bg-amber/10 px-2 py-0.5 text-[10px] text-amber">
                  <Sparkles className="h-3 w-3" /> Fastest +{SPEED_BONUS}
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
                const correct = answer === st.answer
                const points = correct ? CORRECT_POINTS + (st.fastestId === id ? SPEED_BONUS : 0) : 0
                return (
                  <div
                    key={id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-2.5 py-2',
                      id === selfId ? 'bg-slate-900/[0.07]' : 'bg-slate-900/[0.02]',
                    )}
                  >
                    <PlayerAvatar player={player} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-800">{player.name}</span>
                    <span className="hidden max-w-[9rem] truncate text-[11px] text-slate-600 sm:block">
                      {answer === undefined ? 'no answer' : st.choices[answer]}
                    </span>
                    {st.fastestId === id ? (
                      <span className="rounded-full bg-amber/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber">
                        fastest
                      </span>
                    ) : null}
                    <span className={cn('w-8 text-right font-display text-sm font-black', correct ? 'text-mint' : 'text-slate-500')}>
                      +{points}
                    </span>
                  </div>
                )
              })}
            </div>
          </GameCard>
        </div>
        <LiveScores state={state} selfId={selfId} accent={ACCENT} />
      </div>
    )
  }

  return null
}
