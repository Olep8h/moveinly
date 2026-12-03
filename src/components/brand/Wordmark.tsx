import {
  FULL_WORDMARK,
  SMALL_WORDMARK,
  WORDMARK_TRANSFORM,
} from './wordmarkPaths'

/**
 * The moveinly wordmark, drawn in `currentColor` (the brand blue comes from the text colour, so a
 * dark theme can make it white). `cut="small"` is the brand's cut for under 120 px wide, without
 * the dimension line. Decorative: the link or heading around it carries the name.
 *
 * `height` is in pixels; the width follows the cut's proportions, and both are set on the element,
 * so its box is known before anything loads.
 */
export function Wordmark({
  cut,
  height,
  className,
}: {
  cut: 'full' | 'small'
  height: number
  className?: string
}) {
  const drawing = cut === 'full' ? FULL_WORDMARK : SMALL_WORDMARK
  const [, , viewWidth, viewHeight] = drawing.viewBox.split(' ').map(Number)
  const width = Math.round((height * viewWidth) / viewHeight)
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={drawing.viewBox}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <g fill="currentColor" transform={WORDMARK_TRANSFORM}>
        {drawing.paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  )
}
