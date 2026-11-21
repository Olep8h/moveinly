import { ItemProperties } from './selection/ItemProperties'
import { OpeningProperties } from './selection/OpeningProperties'
import { RoomProperties } from './selection/RoomProperties'
import { StructureProperties } from './selection/StructureProperties'
import { WallProperties } from './selection/WallProperties'
import { useSelectedThing } from './selection/useSelectedThing'

/** Name and exact sizes of whatever is selected, with a way to change them from the keyboard. */
export function SelectionPanel() {
  const selected = useSelectedThing()
  // Keyed by id: a field must never carry a half-typed value over to another object.
  switch (selected?.kind) {
    case 'room':
      return <RoomProperties key={selected.room.id} room={selected.room} />
    case 'wall':
      return <WallProperties key={selected.wall.id} wall={selected.wall} />
    case 'structure':
      return (
        <StructureProperties
          key={selected.structure.id}
          structure={selected.structure}
        />
      )
    case 'opening':
      return (
        <OpeningProperties
          key={selected.opening.id}
          opening={selected.opening}
        />
      )
    case 'item':
      return <ItemProperties key={selected.item.id} item={selected.item} />
    default:
      return null
  }
}
