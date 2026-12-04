import { m } from '#/paraglide/messages'

/**
 * The switch for the products that do not fit; it counts those known so far. One label that
 * stays put, on or off (review of 2026-11-30): the screen reader says which.
 */
export function NotFittingToggle(props: {
  isOn: boolean
  count: number
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.isOn}
      onClick={props.onToggle}
      className="focus-visible:ring-ring hover:bg-accent mx-2 my-3 flex items-center gap-2 self-start rounded-md px-1 py-1 text-sm outline-none focus-visible:ring-2"
    >
      <span
        aria-hidden="true"
        className={`relative h-4 w-7 shrink-0 rounded-full transition-colors duration-(--duration-base) ${props.isOn ? 'bg-primary' : 'bg-black/20'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-3 rounded-full bg-white transition-transform duration-(--duration-base) ${props.isOn ? 'translate-x-3' : ''}`}
        />
      </span>
      {props.count > 0
        ? m.catalogue_show_not_fitting_count({ count: props.count })
        : m.catalogue_show_not_fitting()}
    </button>
  )
}
