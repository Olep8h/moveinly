import { cn } from '#/lib/utils'

/**
 * Text with a line drawn through it once `struck` (A5, "bought"): the line grows from the left and
 * goes back the same way (`transform` only; at once under reduced motion). The line is decoration:
 * the control next to the text says the state.
 */
export function StruckText(props: { text: string; struck: boolean }) {
  return (
    <span className="relative">
      {props.text}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-1/2 h-px origin-left bg-current transition-transform duration-(--duration-slow) ease-(--ease-move)',
          props.struck ? 'scale-x-100' : 'scale-x-0',
        )}
      />
    </span>
  )
}
