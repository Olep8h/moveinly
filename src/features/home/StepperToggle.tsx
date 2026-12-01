import { Pause, Play } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * Pause / Play for the home page's steps (WCAG 2.2.2): says what a press does. Under reduced motion
 * nothing moves and there is nothing to pause: CSS hides it, so the first render in the browser
 * stays the prerendered one and nothing flashes.
 */
export function StepperToggle(props: {
  isRunning: boolean
  onToggle: () => void
}) {
  const { isRunning } = props
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={isRunning ? m.home_pause_label() : m.home_play_label()}
      onClick={props.onToggle}
      className="text-muted-foreground shrink-0 motion-reduce:hidden"
    >
      {isRunning ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      {isRunning ? m.home_pause() : m.home_play()}
    </Button>
  )
}
