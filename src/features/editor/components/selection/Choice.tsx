/** A two- or three-way choice shown as a row of buttons, one of them pressed. */
export function Choice<T extends string>(props: {
  label: string
  value: T
  options: ReadonlyArray<readonly [T, string]>
  /** Buttons per row; all in one row when absent. */
  columns?: number
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={props.label} className="flex flex-col gap-1">
      <span className="text-xs" aria-hidden="true">
        {props.label}
      </span>
      <div
        className="bg-muted grid gap-0.5 rounded-md p-0.5"
        style={{
          gridTemplateColumns: `repeat(${props.columns ?? props.options.length}, minmax(0, 1fr))`,
        }}
      >
        {props.options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={props.value === value}
            // The label can be cut short in a narrow button.
            title={label}
            className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground truncate rounded-sm px-1 py-1 text-xs outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
            onClick={() => props.onChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
