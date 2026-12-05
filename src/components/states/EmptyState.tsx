import { cn } from '#/lib/utils'
import { EmptyMark } from './EmptyMark'
import { EmptyPicture } from './EmptyPicture'
import type { EmptyPictureKind } from './EmptyPicture'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Data that has surely come, and there is none: a small picture, one line, and one way on.
 * Shown only once the data is known: never while it loads or when it could not be had.
 */
export function EmptyState(
  props: (
    | { icon: LucideIcon; picture?: never }
    /** A drawing of the empty place (A6) in place of an icon. */
    | { picture: EmptyPictureKind; icon?: never }
  ) & {
    text: string
    /** The one action: a button or a link. */
    action?: ReactNode
    className?: string
  },
) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 px-4 py-6 text-center',
        props.className,
      )}
    >
      {props.picture ? (
        <EmptyPicture kind={props.picture} />
      ) : (
        <EmptyMark icon={props.icon} />
      )}
      <p className="text-muted-foreground text-sm text-pretty">{props.text}</p>
      {props.action}
    </div>
  )
}
