import { SearchX } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { StepHeading } from './StepHeading'

/**
 * The picture was read, but it is not a floor plan, or no room on it could be drawn. Friendly,
 * plain about the attempt it used, and always a way on.
 */
export function NotAPlanStep(props: {
  focus: boolean
  kind: 'not-a-plan' | 'no-rooms'
  attemptsLeft: number
  onOtherPicture: () => void
  onDrawMyself: () => void
}) {
  return (
    <div className="motion-safe:animate-screen-in bg-card mx-auto flex max-w-xl flex-col items-center gap-4 rounded-xl border px-6 py-10 text-center">
      <SearchX aria-hidden="true" className="text-muted-foreground size-8" />
      <StepHeading focus={props.focus}>
        {props.kind === 'not-a-plan'
          ? m.picture_notplan_title()
          : m.picture_norooms_title()}
      </StepHeading>
      <p className="text-muted-foreground text-pretty">
        {props.kind === 'not-a-plan'
          ? m.picture_notplan_text()
          : m.picture_norooms_text()}{' '}
        {m.picture_counted({ left: props.attemptsLeft })}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {props.attemptsLeft > 0 && (
          <Button onClick={props.onOtherPicture}>
            {m.picture_other_picture()}
          </Button>
        )}
        <Button variant="secondary" onClick={props.onDrawMyself}>
          {m.picture_draw_myself()}
        </Button>
      </div>
    </div>
  )
}
