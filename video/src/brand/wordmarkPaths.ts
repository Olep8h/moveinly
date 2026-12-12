// The wordmark's drawing, read from the brand's own file: the logo is never retyped.

/** What an SVG of the wordmark holds: its view box, the group's transform and the paths. */
export interface WordmarkDrawing {
  viewBox: string
  transform: string
  /** The letters, in order. */
  letters: string[]
  /** The dimension line under "in", the last path of the file. */
  line: string
}

export function readWordmark(svg: string): WordmarkDrawing {
  const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1]
  const transform = /<g[^>]*transform="([^"]+)"/.exec(svg)?.[1]
  const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1])
  if (!viewBox || !transform || paths.length < 2)
    throw new Error('Not a wordmark drawing')
  return {
    viewBox,
    transform,
    letters: paths.slice(0, -1),
    line: paths[paths.length - 1],
  }
}

/** The box of a path made of straight moves (`M`, `L`, `H`, `V`), like the dimension line. */
export function straightPathBox(d: string): {
  minX: number
  minY: number
  maxX: number
  maxY: number
} {
  const xs: number[] = []
  const ys: number[] = []
  let x = 0
  let y = 0
  for (const [, command, args] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/gi)) {
    const values = args
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number)
    const upper = command.toUpperCase()
    if (upper === 'H') x = values[0]
    else if (upper === 'V') y = values[0]
    else if (upper === 'M' || upper === 'L') [x, y] = values
    else continue
    xs.push(x)
    ys.push(y)
  }
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  }
}
