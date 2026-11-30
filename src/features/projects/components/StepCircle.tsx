/** A step of "Getting started": a tick when done, a blue ring when it is the next one. */
export function StepCircle(props: { done: boolean; next: boolean }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      aria-hidden="true"
      className="shrink-0"
    >
      {props.done ? (
        <>
          <circle cx="11" cy="11" r="10" className="fill-primary" />
          <path
            d="M6.5 11.5l3 3 6-6"
            stroke="#fff"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      ) : (
        <circle
          cx="11"
          cy="11"
          r="10"
          fill="none"
          strokeWidth="2"
          className={props.next ? 'stroke-primary' : 'stroke-foreground/25'}
        />
      )}
    </svg>
  )
}
