import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** Before the first round: what happens, and the way in. */
export function QuizIntro(props: { onStart: () => void }) {
  return (
    <section className="bg-card flex flex-col items-start gap-4 rounded-xl border p-6">
      <h2 className="text-lg font-semibold">{m.style_intro_heading()}</h2>
      <p className="text-muted-foreground">{m.style_intro_text()}</p>
      <Button onClick={props.onStart}>{m.style_start()}</Button>
    </section>
  )
}
