import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { noteStep } from '#/features/events/track'
import { m } from '#/paraglide/messages'
import { quizReturn } from '../quizNext'

/**
 * A result taken signed out: the way to keep it. Both buttons claim it with `keep=taste` in the
 * account page's address, so the sign-in that follows there saves it to the account, then comes
 * back to the quiz with its `next`. A sign-in started anywhere else does not.
 */
export function QuizKeepResult(props: { next: string | null }) {
  const back = quizReturn(props.next)
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm font-medium">{m.style_keep_text()}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild>
          <Link
            to="/account"
            search={{ next: back, keep: 'taste', mode: 'sign-up' }}
            onClick={() => noteStep('project_start_clicked', 'quiz')}
          >
            {m.style_create_account()}
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/account" search={{ next: back, keep: 'taste' }}>
            {m.style_sign_in()}
          </Link>
        </Button>
      </div>
    </div>
  )
}
