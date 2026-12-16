import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** The way back, past a step with nothing picked ("None of these"), and on. */
export function QuizActions(props: {
  canGoBack: boolean
  hasPick: boolean
  isLast: boolean
  isSaving: boolean
  /** Null where one has to be picked. */
  noneLabel: string | null
  onBack: () => void
  onNone: () => void
  onNext: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {props.canGoBack && (
        <Button
          variant="ghost"
          onClick={props.onBack}
          disabled={props.isSaving}
        >
          {m.style_back()}
        </Button>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
        {props.noneLabel !== null && (
          <Button
            variant="secondary"
            onClick={props.onNone}
            disabled={props.isSaving}
          >
            {props.noneLabel}
          </Button>
        )}
        <Button
          onClick={props.onNext}
          disabled={!props.hasPick || props.isSaving}
          aria-busy={props.isSaving}
        >
          {props.isSaving
            ? m.style_saving()
            : props.isLast
              ? m.style_finish()
              : m.style_next()}
        </Button>
      </div>
    </div>
  )
}
