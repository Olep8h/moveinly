import { Check, CircleAlert, Loader } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { SaveStatus } from '../autosave'

/**
 * Tells whether the plan on screen is the plan in storage.
 * Only a failure is announced to a screen reader: "saving, saved" after every change would be noise.
 */
export function SaveIndicator(props: {
  status: SaveStatus
  onRetry: () => void
}) {
  const { status } = props
  if (status === 'error') {
    return (
      <span
        role="alert"
        title={m.save_status_error()}
        className="text-destructive flex items-center gap-1.5 text-sm"
      >
        <CircleAlert className="size-4" aria-hidden="true" />
        {/* Under 1024 px the mark and "Try again" only, as for the other states. */}
        <span className="sr-only lg:not-sr-only">{m.save_status_error()}</span>
        <Button variant="outline" size="xs" onClick={props.onRetry}>
          {m.save_retry()}
        </Button>
      </span>
    )
  }
  const isSaved = status === 'saved'
  const label = isSaved ? m.save_status_saved() : m.save_status_saving()
  return (
    <span
      data-testid="save-status"
      // Under 1024 px only the mark is in sight: the title says what it means.
      title={label}
      className="text-muted-foreground flex items-center gap-1.5 text-sm"
    >
      {isSaved ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Loader
          className="size-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {/* Under 1024 px only the mark: the header has no room for the words. */}
      <span className="sr-only lg:not-sr-only">{label}</span>
    </span>
  )
}
