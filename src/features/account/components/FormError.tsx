import { FAILURE_TEXT } from '../failureText'
import type { AuthFailure } from '../session'

/** Why the last attempt did not work, announced to screen readers. Nothing when it did. */
export function FormError(props: { id: string; failure: AuthFailure | null }) {
  if (!props.failure) return null
  return (
    <p id={props.id} role="alert" className="text-destructive text-sm">
      {FAILURE_TEXT[props.failure]()}
    </p>
  )
}
