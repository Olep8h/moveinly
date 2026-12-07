import { useId } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { roomOfLine } from '../warningLines'
import type { WarningLine } from '../warningLines'

const area = (value: number) =>
  new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value)

function textOf(line: WarningLine): string {
  switch (line.key) {
    case 'other-levels':
      return m.picture_w_levels()
    case 'sketch':
      return m.picture_w_sketch()
    case 'curved-walls':
      return m.picture_w_curved()
    case 'cut-off':
      return m.picture_w_cutoff()
    case 'scale-doubt':
      return m.picture_w_scale_doubt()
    case 'no-scale':
      return m.picture_w_noscale()
    case 'height-step':
      return m.picture_w_height({ room: line.room })
    case 'height-step-unnamed':
      return m.picture_w_height_unnamed()
    case 'scale-mismatch':
      return m.picture_w_scale_mismatch({ percent: line.percent })
    case 'area-mismatch':
      return m.picture_w_area({
        room: line.room,
        drawn: area(line.drawn),
        labelled: area(line.labelled),
      })
    case 'room-left-out':
      return m.picture_w_room_left({ room: line.room })
    case 'openings-left-out':
      return m.picture_w_openings_left({ count: line.count })
    case 'unknown':
      return m.picture_w_unknown()
    case 'quoted':
      return ''
  }
}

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
                <span className="text-pretty">{textOf(line)}</span>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
