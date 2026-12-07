import { Check, Circle, LoaderCircle } from 'lucide-react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ProgressLine } from '../progressView'

function textOf(line: ProgressLine): string {
  switch (line.id) {
    case 'prepared':
      return m.picture_p_prepared()
    case 'sent':
      return line.state === 'done' ? m.picture_p_sent() : m.picture_p_sending()
    case 'reading':
      return m.picture_p_reading()
    case 'rooms':
      return line.count > 0
        ? m.picture_p_rooms({ count: line.count })
        : m.picture_p_rooms_wait()
    case 'openings':
      return line.count > 0
        ? m.picture_p_openings({ count: line.count })
        : m.picture_p_openings_wait()
    case 'checking':
      return m.picture_p_checking()
  }
}

/** The reading's steps so far, with the mark where the attempt starts to count. */
export function ProgressList(props: {
  before: ProgressLine[]
  after: ProgressLine[]
}) {
  const item = (line: ProgressLine) => (
    <li
      key={line.id}
      className={cn(
        'flex items-start gap-2 text-sm',
        line.state === 'waiting' && 'text-muted-foreground',
      )}
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0">
        {line.state === 'done' ? (
          <Check className="text-primary size-4" />
        ) : line.state === 'active' ? (
          <LoaderCircle className="text-primary size-4 animate-spin motion-reduce:animate-none" />
        ) : (
          <Circle className="size-4 opacity-40" />
        )}
      </span>
      <span>
        {textOf(line)}
        {line.id === 'reading' && line.state === 'active' && (
          <span className="text-muted-foreground block text-xs">
            {m.picture_p_reading_detail()}
          </span>
        )}
      </span>
    </li>
  )
  return (
    <ol className="flex flex-col gap-2.5">
      {props.before.map(item)}
      <li className="text-muted-foreground flex items-center gap-2 py-1 text-xs font-medium tracking-wide uppercase">
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-current opacity-30"
        />
        {m.picture_counts_from_here()}
        <span
          aria-hidden="true"
          className="h-px flex-1 bg-current opacity-30"
        />
      </li>
      {props.after.map(item)}
    </ol>
  )
}
