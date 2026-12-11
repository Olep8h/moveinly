import { useId } from 'react'
import { LoaderCircle, PencilRuler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { DrawPicture } from './DrawPicture'

/**
 * "Draw it yourself": an empty plan, always one click away. Its picture takes the room left beside
 * the plan card, so the two stand even.
 */
export function DrawCard(props: {
  isBusy: boolean
  failed: boolean
  open: () => void
}) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="bg-card flex flex-col gap-4 rounded-xl border p-5"
    >
      <div className="flex items-center gap-2">
        <PencilRuler
          aria-hidden="true"
          className="text-muted-foreground size-5"
        />
        <h2 id={titleId} className="font-semibold">
          {m.picture_draw_title()}
        </h2>
      </div>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.picture_draw_text()}
      </p>
      <DrawPicture />
      <div>
        <Button
          variant="secondary"
          disabled={props.isBusy}
          onClick={props.open}
        >
          {props.isBusy && (
            <LoaderCircle className="animate-spin motion-reduce:animate-none" />
          )}
          {m.picture_draw_go()}
        </Button>
      </div>
      {props.failed && (
        <p role="alert" className="text-destructive text-sm">
          {m.projects_action_failed()}
        </p>
      )}
    </section>
  )
}
