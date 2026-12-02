import { ErrorState } from '#/components/states/ErrorState'
import { canRetry, errorMessageOf } from '../catalogueErrors'
import type { CatalogueUnavailableReason } from '../remote'

/** A plain sentence when the catalogue gave no answer, and "Try again" where that can help. */
export function CatalogueError(props: {
  reason: CatalogueUnavailableReason
  onRetry: () => void
}) {
  return (
    <ErrorState
      className="mx-2 my-3"
      message={errorMessageOf(props.reason)}
      onRetry={canRetry(props.reason) ? props.onRetry : undefined}
    />
  )
}
