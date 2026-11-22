import { Lock } from 'lucide-react'
import { m } from '#/paraglide/messages'

/** A small lock beside the name of a locked thing in a list. */
export function LockMark() {
  return (
    <span
      className="text-muted-foreground shrink-0"
      title={m.editor_locked_mark()}
    >
      <Lock className="size-3" aria-hidden="true" />
      <span className="sr-only">{m.editor_locked_mark()}</span>
    </span>
  )
}
