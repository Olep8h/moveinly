import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { canRetry, errorMessageOf } from '../catalogueErrors'
import type { CatalogueUnavailableReason } from '../remote'

/** A quiet line when the catalogue gave no answer, and "Try again" where that can help. */
export function CatalogueError(props: {
  reason: CatalogueUnavailableReason
  onRetry: () => void
}) {
  return (
    <div className="mx-2 my-3 flex flex-col items-start gap-2">
      <p className="text-muted-foreground text-sm">
        {errorMessageOf(props.reason)}
      </p>
      {canRetry(props.reason) && (
        <Button variant="secondary" size="sm" onClick={props.onRetry}>
          {m.catalogue_try_again()}
        </Button>
      )}
    </div>
  )
}
