import { ErrorState } from '#/components/states/ErrorState'
import { m } from '#/paraglide/messages'
import { useRetrySession } from '../useRetrySession'

/**
 * Who is signed in could not be checked (the auth service did not answer, and this browser
 * remembers no account): said, with "Try again", where a page would otherwise show its
 * signed-out views.
 */
export function SessionUnknown(props: {
  align?: 'start' | 'center'
  className?: string
}) {
  const retry = useRetrySession()
  return (
    <ErrorState
      message={m.session_unknown()}
      onRetry={retry}
      align={props.align}
      className={props.className}
    />
  )
}
