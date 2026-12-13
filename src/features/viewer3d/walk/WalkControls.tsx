import { LogOut } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { NativeSelect } from '#/components/ui/native-select'
import { m } from '#/paraglide/messages'
import { roomName } from './walkMessages'
import type { Walk } from './useWalk'
import type { Room } from '#/domain'

/** The buttons under the model while walking: leave the walk, and go to a room. */
export function WalkControls(props: {
  walk: Walk
  rooms: ReadonlyArray<Room>
}) {
  const { walk } = props
  return (
    <div
      role="group"
      aria-label={m.view3d_controls()}
      className="bg-card absolute bottom-4 left-4 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-2 rounded-xl border p-1 shadow-sm"
    >
      <Button variant="ghost" size="sm" onClick={walk.leave}>
        <LogOut />
        {m.view3d_walk_leave()}
      </Button>
      <span className="bg-border h-5 w-px" aria-hidden="true" />
      <label className="text-muted-foreground flex items-center gap-2 pr-1 text-sm">
        {/* Not drawn on the narrowest phones: the bar keeps one row, and the floor stays in sight. */}
        <span className="max-[400px]:sr-only">{m.view3d_walk_go_to()}</span>
        {/* 16 px on a touch screen: iOS zooms into a smaller field (finding 9). */}
        <NativeSelect
          density="compact"
          selectClassName="pointer-coarse:h-9 pointer-coarse:text-base"
          value={walk.status.room?.id ?? ''}
          onChange={(event) => walk.goToRoom(event.target.value)}
        >
          {!walk.status.room && <option value="" disabled />}
          {props.rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {roomName(room)}
            </option>
          ))}
        </NativeSelect>
      </label>
    </div>
  )
}
