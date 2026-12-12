import { BRAND_BLUE, WORDMARK } from '../brand/wordmark'
import { straightPathBox } from '../brand/wordmarkPaths'

/** The view box's width and height (`docs/brand/wordmark/*.svg`). */
const [, , VIEW_WIDTH, VIEW_HEIGHT] = WORDMARK.viewBox.split(' ').map(Number)
const LINE = straightPathBox(WORDMARK.line)

/**
 * The logo from the brand's own file, in its blue. `line` (0 to 1) is how far its dimension line
 * under "in" is drawn, from the left; the letters are never moved apart or changed.
 */
export function WordmarkDrawing(props: { width: number; line: number }) {
  const height = (props.width * VIEW_HEIGHT) / VIEW_WIDTH
  return (
    <svg
      width={props.width}
      height={height}
      viewBox={WORDMARK.viewBox}
      style={{ display: 'block' }}
    >
      <defs>
        <clipPath id="wordmark-line">
          <rect
            x={LINE.minX}
            y={LINE.minY}
            width={
              (LINE.maxX - LINE.minX) * Math.max(0, Math.min(1, props.line))
            }
            height={LINE.maxY - LINE.minY}
          />
        </clipPath>
      </defs>
      <g fill={BRAND_BLUE} transform={WORDMARK.transform}>
        {WORDMARK.letters.map((d) => (
          <path key={d} d={d} />
        ))}
        <path d={WORDMARK.line} clipPath="url(#wordmark-line)" />
      </g>
    </svg>
  )
}
