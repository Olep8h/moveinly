import { m } from '#/paraglide/messages'

/** The switch for the products that do not fit; it counts those known so far. */
export function NotFittingToggle(props: {
  isOn: boolean
  count: number
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={props.isOn}
      onClick={props.onToggle}
      className="text-primary focus-visible:ring-ring mx-2 my-3 self-start rounded-md text-sm outline-none hover:underline focus-visible:ring-2"
    >
      {props.isOn
        ? m.catalogue_hide_not_fitting()
        : props.count > 0
          ? m.catalogue_show_not_fitting_count({ count: props.count })
          : m.catalogue_show_not_fitting()}
    </button>
  )
}
