import { RotateCcw } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/**
 * Under a step's picture once its demo is over: what to try now, and "Replay". The row is there
 * from the start (the picture never jumps); while the demo plays its line is not shown yet.
 */
export function DemoHandover(props: {
  text: string
  isPlaying: boolean
  canReplay: boolean
  onReplay: () => void
}) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 pt-2">
      <p
        className={cn(
          'text-sm font-medium transition-opacity duration-(--duration-base) motion-reduce:transition-none',
          props.isPlaying && 'opacity-0',
        )}
      >
        {props.text}
      </p>
      {props.canReplay && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={props.onReplay}
        >
          <RotateCcw aria-hidden="true" />
          {m.home_play_replay()}
        </Button>
      )}
    </div>
  )
}
