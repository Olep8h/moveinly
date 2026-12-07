import { LoaderCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * The three ways on from a draft: use it (the one filled button; held until the scale is set),
 * read the picture again (with what is left), or draw by hand over the picture.
 */
export function ResultActions(props: {
  attemptsLeft: number
  needsScale: boolean
  isBusy: boolean
  failed: boolean
  onUse: () => void
  onTryAgain: () => void
  onDrawMyself: () => void
}) {
  return (
    <div className="flex flex-col gap-2 border-t pt-4">
      {props.failed && (
        <p role="alert" className="text-destructive text-sm">
          {m.projects_action_failed()}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          disabled={props.isBusy}
          onClick={props.onDrawMyself}
        >
          {m.picture_draw_myself()}
        </Button>
        {props.attemptsLeft > 0 && (
          <Button
            variant="secondary"
            disabled={props.isBusy}
            title={m.picture_try_again_hint()}
            onClick={props.onTryAgain}
          >
            {m.picture_try_again({ left: props.attemptsLeft })}
          </Button>
        )}
        <Button
          size="lg"
          disabled={props.isBusy}
          aria-disabled={props.needsScale || undefined}
          aria-describedby={
            props.needsScale ? 'picture-scale-first' : undefined
          }
          onClick={() => {
            if (!props.needsScale) props.onUse()
          }}
        >
          {props.isBusy && (
            <LoaderCircle className="animate-spin motion-reduce:animate-none" />
          )}
          {m.picture_use_draft()}
        </Button>
      </div>
      {props.needsScale && (
        <p
          id="picture-scale-first"
          className="text-muted-foreground text-right text-xs"
        >
          {m.picture_calib_first()}
        </p>
      )}
    </div>
  )
}
