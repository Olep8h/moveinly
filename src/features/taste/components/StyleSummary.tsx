import { Link } from '@tanstack/react-router'
import { leadingStyles } from '#/domain'
import { m } from '#/paraglide/messages'
import { styleName } from '../names'
import { useTasteProfile } from '../useTasteProfile'

/** The account's style in one line with a way to retake the quiz, or an offer to take it. Nothing while unknown. */
export function StyleSummary(props: { userId: string }) {
  const { isPending, error, taste } = useTasteProfile(props.userId)
  if (isPending || error) return null
  const linkClass =
    'text-primary focus-visible:ring-ring rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2'
  if (!taste)
    return (
      <p>
        <Link to="/style" className={linkClass}>
          {m.style_summary_take()}
        </Link>
      </p>
    )
  const styles = leadingStyles(taste.profile).map(styleName).join(', ')
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span>{m.style_summary({ styles })}</span>
      <Link to="/style" className={linkClass}>
        {m.style_summary_retake()}
      </Link>
    </p>
  )
}
