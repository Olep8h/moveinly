import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { QUIZ_ROUNDS, ROUND_IDS } from '#/domain'
import { m } from '#/paraglide/messages'
import { canGoOn, isLastRound } from '../quizRun'
import { roomName } from '../names'
import { QuizPhoto } from './QuizPhoto'
import { QuizPhotoDialog } from './QuizPhotoDialog'
import type { QuizRunState } from '../quizRun'

/**
 * One round: four photos in a grid of two by two at every width (on a phone they are square and
 * a magnifier shows each whole), one or two to pick, and the way on or back.
 */
export function QuizRound(props: {
  run: QuizRunState
  refusedPick: boolean
  isSaving: boolean
  onToggle: (photoId: string) => void
  onBack: () => void
  onNext: () => void
  onFinish: () => void
}) {
  const { run } = props
  // The photo shown larger, if any (`QuizPhotoDialog`), and the magnifier that showed it.
  const [zoom, setZoom] = useState<{ id: string; from: HTMLElement } | null>(
    null,
  )
  const zoomed = zoom?.id ?? null
  const round = QUIZ_ROUNDS[run.round]
  const isLast = isLastRound(run)
  const label = `${m.style_round_label({
    number: run.round + 1,
    total: ROUND_IDS.length,
  })} · ${roomName(round.room)}`
  return (
    <div className="flex flex-col gap-5">
      {/* One region for the whole quiz, so that each new round is read out. */}
      <p role="status" className="sr-only">
        {label}
      </p>
      <fieldset
        key={round.id}
        className="motion-safe:animate-in motion-safe:motion-enter motion-safe:fade-in flex flex-col gap-4"
      >
        <legend className="mb-1 flex flex-col gap-1">
          <span className="text-muted-foreground text-sm">{label}</span>
          <span className="text-base font-medium">{m.style_round_hint()}</span>
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {run.order[round.id].map((photoId) => (
            <QuizPhoto
              key={photoId}
              photoId={photoId}
              isPicked={run.picks[round.id].includes(photoId)}
              onToggle={() => props.onToggle(photoId)}
              onZoom={(from) => setZoom({ id: photoId, from })}
            />
          ))}
        </div>
      </fieldset>
      <QuizPhotoDialog
        photoId={zoomed}
        isPicked={zoomed !== null && run.picks[round.id].includes(zoomed)}
        onToggle={() => {
          if (zoomed !== null) props.onToggle(zoomed)
        }}
        returnFocusTo={zoom?.from ?? null}
        onClose={() => setZoom(null)}
      />
      <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
        {props.refusedPick ? m.style_too_many() : ''}
      </p>
      <div className="flex items-center justify-between gap-3">
        {run.round > 0 ? (
          <Button
            variant="ghost"
            onClick={props.onBack}
            disabled={props.isSaving}
          >
            {m.style_back()}
          </Button>
        ) : (
          <span />
        )}
        <Button
          onClick={isLast ? props.onFinish : props.onNext}
          disabled={!canGoOn(run) || props.isSaving}
          aria-busy={props.isSaving}
        >
          {props.isSaving
            ? m.style_saving()
            : isLast
              ? m.style_finish()
              : m.style_next()}
        </Button>
      </div>
    </div>
  )
}
