import { useId } from 'react'
import { Button } from '#/components/ui/button'
import type { LucideIcon } from 'lucide-react'

/**
 * A button that puts the piece somewhere ("To the wall": "Left"): an icon with its word under it.
 * Its name is the group's heading and that word; `title` says the whole of it.
 */
export function PlaceButton(props: {
  /** The id of the group's heading. */
  groupId: string
  icon: LucideIcon
  caption: string
  title: string
  testId: string
  onClick: () => void
}) {
  const captionId = useId()
  const Icon = props.icon
  return (
    <Button
      variant="outline"
      className="h-12 w-full flex-col gap-0.5 px-0 text-[11px] leading-4 font-normal"
      data-testid={props.testId}
      aria-labelledby={`${props.groupId} ${captionId}`}
      title={props.title}
      onClick={props.onClick}
    >
      <Icon />
      <span id={captionId}>{props.caption}</span>
    </Button>
  )
}
