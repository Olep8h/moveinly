import { BRAND_SYMBOL } from './symbolPaths'

/**
 * The moveinly symbol (the "m" with its dimension line), drawn in `currentColor`, for places with
 * no room for the wordmark. Decorative: the link around it carries the name. `size` is in pixels
 * and set on the element, so its box is known before anything loads.
 */
export function BrandSymbol({
  size,
  className,
}: {
  size: number
  className?: string
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={BRAND_SYMBOL.viewBox}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <g fill="currentColor" transform={BRAND_SYMBOL.transform}>
        {BRAND_SYMBOL.paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  )
}
