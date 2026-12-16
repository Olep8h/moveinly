import { Pause, Play } from 'lucide-react'
import { useEffectEvent, useLayoutEffect, useRef } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { TOGGLE_MARK } from './demoTargets'

/**
 * Pause / Play for the steps that play by themselves (WCAG 2.2.2); its name says what a press does.
 * There only while they do: it goes once they ended or the visitor took over, and gives a focus it
 * holds away first (`giveFocus`: to "Next step"). Under reduced motion nothing plays, and CSS
 * hides it, so the first render in the browser stays the prerendered one.
 */
export function StepperToggle(props: {
  isPaused: boolean
  onToggle: () => void
  giveFocus: () => void
}) {
  const { isPaused } = props
  const ref = useRef<HTMLButtonElement>(null)
  const giveFocus = useEffectEvent(props.giveFocus)
  useLayoutEffect(() => {
    const toggle = ref.current
    return () => {
      if (toggle !== null && document.activeElement === toggle) giveFocus()
    }
  }, [])
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={isPaused ? m.home_play_label() : m.home_pause_label()}
      title={isPaused ? m.home_play_label() : m.home_pause_label()}
      onClick={props.onToggle}
      className="text-muted-foreground max-sm:size-11 motion-reduce:hidden"
      {...TOGGLE_MARK}
    >
      {isPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </Button>
  )
}
