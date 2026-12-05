import { m } from '#/paraglide/messages'
import type { Room, WalkObstacleLabel, WalkStop } from '#/domain'

/** What stopped the walker, as it starts a sentence ("A wall is in the way"). */
function nameOf(label: WalkObstacleLabel): string {
  switch (label.kind) {
    case 'wall':
      return m.view3d_walk_wall()
    case 'railing':
      return m.view3d_walk_railing()
    case 'column':
      return m.view3d_walk_column()
    case 'item':
      return label.name.trim() || m.view3d_walk_item()
  }
}

/** The same inside a sentence ("between the wall and Sofa"). */
function nameWithin(label: WalkObstacleLabel): string {
  switch (label.kind) {
    case 'wall':
      return m.view3d_walk_the_wall()
    case 'railing':
      return m.view3d_walk_the_railing()
    case 'column':
      return m.view3d_walk_the_column()
    case 'item':
      return label.name.trim() || m.view3d_walk_the_item()
  }
}

/** Why a walk stopped short: a narrow passage with its width in centimetres, or what is in the way. */
export function stopText(stop: WalkStop): string {
  if (stop.kind === 'blocked')
    return m.view3d_walk_in_way({ what: nameOf(stop.by) })
  const width = String(Math.round(stop.width / 10))
  const [a, b] = stop.between
  if (a.kind === 'wall' && b.kind === 'wall')
    return m.view3d_walk_opening_too_narrow({ width })
  return m.view3d_walk_too_narrow({ width, a: nameWithin(a), b: nameWithin(b) })
}

/** Where the walker is. */
export function roomText(room: string): string {
  return m.view3d_walk_in({ room })
}

/** A room's name for the walk; an unnamed room is "Room". */
export function roomName(room: Pick<Room, 'name'>): string {
  return room.name.trim() || m.view3d_walk_room()
}
