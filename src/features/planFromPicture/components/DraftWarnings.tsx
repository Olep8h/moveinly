import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { roomOfLine, warningText } from '../warningLines'
import type { WarningLine } from '../warningLines'

/**
 * "Worth a look": what the person should check, numbered; a warning about a room points at it on
 * the preview while it is under the pointer or the focus. The model's own sentence is quoted as
 * written (it is English on a Czech page too).
 */
export function DraftWarnings(props: {
  lines: WarningLine[]
  onPoint: (room: string | null) => void
}) {
  const titleId = useId()
  if (props.lines.length === 0) return null
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-sm font-semibold">
        {m.picture_warnings_title({ count: props.lines.length })}
      </h2>
      <ol className="flex flex-col gap-2">
        {props.lines.map((line, i) => {
          const room = roomOfLine(line)
          return (
            <li
              key={i}
              tabIndex={room ? 0 : undefined}
              className="focus-visible:ring-ring flex items-start gap-2 rounded-md text-sm outline-none focus-visible:ring-2"
              onPointerEnter={() => room && props.onPoint(room)}
              onPointerLeave={() => room && props.onPoint(null)}
              onFocus={() => room && props.onPoint(room)}
              onBlur={() => room && props.onPoint(null)}
            >
              <span
                aria-hidden="true"
                className="bg-secondary text-secondary-foreground flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
              >
                {i + 1}
              </span>
              {line.key === 'quoted' ? (
                <span className="text-pretty">
                  {m.picture_w_quoted_label()}{' '}
                  <q lang="en" className="italic">
                    {line.text}
                  </q>
                </span>
              ) : (
                <span className="text-pretty">{warningText(line)}</span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
