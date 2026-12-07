/** A dash where a cell has nothing, read aloud as `label`. */
export function NoValue(props: { label: string }) {
  return (
    <>
      <span aria-hidden="true" className="text-muted-foreground">
        —
      </span>
      <span className="sr-only">{props.label}</span>
    </>
  )
}
