import { FlipHorizontal2, FlipVertical2 } from 'lucide-react'
import { inwardSwing, openingHostLine } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Door } from '#/domain'

/**
 * Which way a door opens. In a room wall that is "into the room" or "outwards"; a free wall
 * has no inside, so there the side is only flipped. The hinge side is flipped in both cases.
 */
export function DoorSwing({ door }: { door: Door }) {
  const flipDoor = useEditor((state) => state.flipDoor)
  const opensInward = useEditor((state) => {
    if (door.host.kind !== 'roomEdge') return null
    const line = openingHostLine(state.plan, door.host)
    return line ? door.swing === inwardSwing(line) : null
  })

  // A sliding leaf has no hinges and does not open into a room: it goes to one side, along
  // one face of the wall. The same two fields, called what they are for this door.
  const slides = door.operation !== 'swing'
  const sideLabel = slides ? m.editor_door_leaf_side() : m.editor_door_opens()
  const flipLabel = slides
    ? m.editor_door_flip_slide()
    : m.editor_door_flip_hinge()

  return (
    <>
      {opensInward !== null && door.operation !== 'pocket' && (
        <div
          role="group"
          aria-label={sideLabel}
          className="flex flex-col gap-1"
        >
          <span className="text-xs" aria-hidden="true">
            {sideLabel}
          </span>
          <div className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.5">
            {[
              {
                isInward: true,
                label: slides
                  ? m.editor_door_leaf_inside()
                  : m.editor_door_opens_in(),
              },
              {
                isInward: false,
                label: slides
                  ? m.editor_door_leaf_outside()
                  : m.editor_door_opens_out(),
              },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={opensInward === option.isInward}
                aria-keyshortcuts="F"
                className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-1.5 py-1 text-xs outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
                onClick={() => {
                  if (opensInward !== option.isInward)
                    flipDoor(door.id, 'swing')
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="-mx-2 flex flex-col">
        {opensInward === null && door.operation !== 'pocket' && (
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            aria-keyshortcuts="F"
            title={`${m.editor_door_flip_swing()} (F)`}
            onClick={() => flipDoor(door.id, 'swing')}
          >
            <FlipVertical2 />
            {m.editor_door_flip_swing()}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          aria-keyshortcuts="H"
          title={`${flipLabel} (H)`}
          onClick={() => flipDoor(door.id, 'hinge')}
        >
          <FlipHorizontal2 />
          {flipLabel}
        </Button>
      </div>
    </>
  )
}
