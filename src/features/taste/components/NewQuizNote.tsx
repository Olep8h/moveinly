import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** By a result of the first quiz: there is a better one now. Nobody has to take it. */
export function NewQuizNote(props: { onRetake: () => void }) {
  return (
    <div className="bg-accent flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4 text-sm">
      <p>{m.style_new_quiz()}</p>
      <Button variant="secondary" size="sm" onClick={props.onRetake}>
        {m.style_new_quiz_take()}
      </Button>
    </div>
  )
}
