import { Link } from '@tanstack/react-router'
import { leadingStyles } from '#/domain'
import { ErrorState } from '#/components/states/ErrorState'
import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'
import { styleName } from '../names'
import { useTasteProfile } from '../useTasteProfile'

const LINK_CLASS =
  'text-primary focus-visible:ring-ring rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2'

/**
 * The account's style in one line with a way to retake the quiz, or an offer to take it; a line
 * of skeleton while it is asked, and an error with "Try again" when it could not be.
 */
export function StyleSummary(props: { userId: string }) {
  const { isPending, error, taste, refetch } = useTasteProfile(props.userId)
  if (isPending)
    return (
      <LoadingState label={m.style_summary_loading()}>
        {/* One line of text-sm: 20 px. */}
        <div
          data-testid="style-summary-skeleton"
          className="flex h-5 items-center"
        >
          <Skeleton className="h-4 w-56 max-w-full rounded" />
        </div>
      </LoadingState>
    )
  // The service says nobody is signed in: the page's own session check settles that, not this line.
  if (error?.reason === 'signed-out') return null
  if (error)
    return (
      <ErrorState
        message={m.style_summary_error()}
        onRetry={() => void refetch()}
      />
    )
  if (!taste)
    return (
      <p>
        <Link to="/style" className={LINK_CLASS}>
          {m.style_summary_take()}
        </Link>
      </p>
    )
  const styles = leadingStyles(taste.profile).map(styleName).join(', ')
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span>
        {styles === ''
          ? m.style_summary_not_told()
          : m.style_summary({ styles })}
      </span>
      <Link to="/style" className={LINK_CLASS}>
        {m.style_summary_retake()}
      </Link>
    </p>
  )
}
