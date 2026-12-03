import { useNavigate } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { FeedbackForm } from './FeedbackForm'

/**
 * "Tell us what's missing" on the account page: the same form as the header's dialog, for
 * signed-in people and guests alike. `back` is the page the visitor came from, when known.
 */
export function FeedbackSection(props: { back: string | null }) {
  const navigate = useNavigate()
  const back = props.back
  return (
    <section
      id="feedback"
      aria-labelledby="feedback-title"
      className="flex scroll-mt-6 flex-col gap-5"
    >
      <div className="flex flex-col gap-1.5">
        <h2
          id="feedback-title"
          className="text-2xl font-semibold tracking-tight"
        >
          {m.feedback_title()}
        </h2>
        <p className="text-muted-foreground text-sm text-pretty">
          {m.feedback_intro()}
        </p>
      </div>
      <FeedbackForm
        initialTopic={null}
        onBack={back === null ? null : () => void navigate({ href: back })}
        place="page"
      />
    </section>
  )
}
