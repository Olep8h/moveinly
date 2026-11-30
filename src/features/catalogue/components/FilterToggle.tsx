import { cn } from '#/lib/utils'

/** One value of a filter (a colour, a material), on or off. */
export function FilterToggle(props: {
  isOn: boolean
  label: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={props.isOn}
      onClick={props.onToggle}
      className={cn(
        'focus-visible:ring-ring rounded-full border px-2.5 py-1 text-xs outline-none first-letter:uppercase focus-visible:ring-2',
        props.isOn
          ? 'bg-secondary text-primary border-transparent font-medium'
          : 'hover:bg-accent',
      )}
    >
      {props.label}
    </button>
  )
}
