/** The card's picture: a box with its area, and a wall about to divide it. Still, and decorative. */
export function TemplatePicture() {
  return (
    <div
      aria-hidden="true"
      className="bg-background flex min-h-32 flex-1 items-center justify-center rounded-xl border bg-[radial-gradient(circle,var(--color-border)_1px,transparent_1px)] bg-size-[12px_12px] px-4 py-5"
    >
      <svg
        viewBox="0 0 168 96"
        width="168"
        height="96"
        focusable="false"
        className="max-w-full"
      >
        <path
          d="M24 6H144V82H24Z"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          className="text-muted-foreground"
        />
        <path
          d="M92 8V80"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeDasharray="3 3"
          className="text-brand"
        />
        <text
          x="58"
          y="49"
          textAnchor="middle"
          className="fill-foreground text-[13px] font-semibold"
        >
          54 m²
        </text>
      </svg>
    </div>
  )
}
