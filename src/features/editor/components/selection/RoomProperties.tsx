import { formatArea, isOutdoorKind, polygonArea } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Room } from '#/domain'
import { PanelFrame } from './PanelFrame'
import { RoomBudget } from './RoomBudget'
import { RoomNeighbours } from './RoomNeighbours'
import { RoomSides } from './RoomSides'
import { NameField } from './NameField'
import { Choice } from './Choice'

export function RoomProperties({ room }: { room: Room }) {
  const renameRoom = useEditor((state) => state.renameRoom)
  const setRoomKind = useEditor((state) => state.setRoomKind)
  return (
    <PanelFrame title={m.editor_room_title()}>
      <NameField
        testId="room-name"
        name={room.name}
        onRename={(name) => renameRoom(room.id, name)}
      />
      <div className="flex items-center justify-between gap-2 text-xs">
        <span>{m.editor_field_area()}</span>
        <span className="tabular-nums">
          {formatArea(polygonArea(room.points), getLocale())}
        </span>
      </div>
      <RoomBudget room={room} />
      <Choice
        label={m.editor_field_kind()}
        value={room.kind}
        columns={2}
        options={[
          ['room', m.editor_kind_room()],
          ['balcony', m.editor_kind_balcony()],
          ['loggia', m.editor_kind_loggia()],
          ['terrace', m.editor_kind_terrace()],
        ]}
        onChange={(kind) => setRoomKind(room.id, kind)}
      />
      {isOutdoorKind(room.kind) && <RoomSides room={room} />}
      <RoomNeighbours room={room} />
    </PanelFrame>
  )
}
