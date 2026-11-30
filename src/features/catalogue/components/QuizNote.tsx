import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'

/** Without a taste profile: a quiet way to the quiz, and back here afterwards. */
export function QuizNote(props: { next: string }) {
  return (
    <p className="bg-secondary flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs">
      <span className="flex-1 text-pretty">{m.catalogue_quiz_note()}</span>
      <Link
        to="/style"
        search={{ next: props.next }}
        className="text-primary shrink-0 font-medium hover:underline"
      >
        {m.catalogue_quiz_link()}
      </Link>
    </p>
  )
}
