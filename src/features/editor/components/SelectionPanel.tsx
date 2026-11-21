import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Merge,
  RotateCw,
  SquareSplitHorizontal,
  Trash2,
} from 'lucide-react'
import {
  formatArea,
  isOutdoorKind,
  formatLength,
  DEFAULT_WINDOW,
  inwardSwing,
  isFloorLength,
  mergeableNeighbours,
  openingHostLine,
  polygonArea,
  wallCentreLength,
} from '#/domain'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { ItemProduct } from '#/features/products/components/ItemProduct'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import {
  MIN_ITEM_SIZE_MM,
  MIN_OPENING_HEIGHT_MM,
  MIN_OPENING_WIDTH_MM,
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from '../state/editorStore'
import { LengthField } from './LengthField'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ITEM_COLORS } from '../items/palette'
import type { Door, Item, Opening, Room, Structure, Wall } from '#/domain'

/** Name and exact sizes of whatever is selected, with a way to change them from the keyboard. */
export function SelectionPanel() {
  const wall = useEditor((state) =>
    state.selection?.kind === 'wall'
      ? (state.plan.walls.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )

  const opening = useEditor((state) =>
    state.selection?.kind === 'opening'
      ? (state.plan.openings.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )

  const room = useEditor(
    (state) =>
      state.plan.rooms.find((entry) => entry.id === state.selectedRoomId) ??
      null,
  )
  const structure = useEditor((state) =>
    state.selection?.kind === 'structure'
      ? (state.plan.structures.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )

  // Keyed by id: a field must never carry a half-typed value over to another object.
  if (room) return <RoomProperties key={room.id} room={room} />
  if (wall) return <WallProperties key={wall.id} wall={wall} />
  if (structure)
    return <StructureProperties key={structure.id} structure={structure} />
  if (opening) return <OpeningProperties key={opening.id} opening={opening} />
  if (item) return <ItemProperties key={item.id} item={item} />
  return null
}

function PanelFrame(props: { title: string; children: ReactNode }) {
  const deleteSelection = useEditor((state) => state.deleteSelection)
  return (
    <section
      aria-labelledby="selection-panel-title"
      className="bg-card flex shrink-0 flex-col gap-2 rounded-xl border p-2 shadow-sm"
    >
      <h2
        id="selection-panel-title"
        className="text-muted-foreground px-2 py-1 text-xs font-medium"
      >
        {props.title}
      </h2>
      <div className="flex flex-col gap-2 px-2">{props.children}</div>
      <Button
        variant="ghost"
        size="sm"
        className="justify-start"
        onClick={() => {
          deleteSelection()
          // The panel disappears with the selection.
          focusEditorCanvas()
        }}
      >
        <Trash2 />
        {m.editor_delete()}
      </Button>
    </section>
  )
}

function RoomProperties({ room }: { room: Room }) {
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

/** Joining the room with a neighbour: the wall the two share is taken away. */
function RoomNeighbours({ room }: { room: Room }) {
  const plan = useEditor((state) => state.plan)
  const mergeRooms = useEditor((state) => state.mergeRooms)
  const highlightEdge = useEditor((state) => state.highlightEdge)
  const neighbours = mergeableNeighbours(plan, room.id)
  useEffect(() => () => highlightEdge(null), [highlightEdge])
  if (neighbours.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      {neighbours.map((neighbour) => {
        const other = plan.rooms.find((entry) => entry.id === neighbour.roomId)
        const edge = { roomId: room.id, pointId: neighbour.pointId }
        return (
          <Button
            key={neighbour.roomId}
            variant="ghost"
            size="sm"
            className="h-auto justify-start py-1.5 text-left whitespace-normal"
            onPointerEnter={() => highlightEdge(edge)}
            onPointerLeave={() => highlightEdge(null)}
            onFocus={() => highlightEdge(edge)}
            onBlur={() => highlightEdge(null)}
            onClick={() => {
              highlightEdge(null)
              mergeRooms(room.id, neighbour.pointId, neighbour.roomId)
            }}
          >
            <Merge />
            {m.editor_room_merge({ name: roomLabel(other) })}
          </Button>
        )
      })}
    </div>
  )
}

/** How a room is called in a sentence: by its name, or as a room without one. */
function roomLabel(room: Room | undefined): string {
  return room && room.name !== '' ? room.name : m.editor_room_unnamed()
}

/**
 * What stands on each side of a balcony, loggia or terrace. Pointing at a row, or moving
 * the focus into it, marks that side on the plan.
 */
function RoomSides({ room }: { room: Room }) {
  const setEdgeBoundary = useEditor((state) => state.setEdgeBoundary)
  const highlightEdge = useEditor((state) => state.highlightEdge)
  const locale = getLocale()
  // No side stays marked once the panel is gone.
  useEffect(() => () => highlightEdge(null), [highlightEdge])

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium">{m.editor_room_sides()}</span>
      {room.points.map((point, index) => {
        const next = room.points[(index + 1) % room.points.length]
        const length = formatLength(
          Math.hypot(next.x - point.x, next.y - point.y),
          { unit: 'cm', locale, withUnit: true },
        )
        const edge = { roomId: room.id, pointId: point.id }
        return (
          <div
            key={point.id}
            onPointerEnter={() => highlightEdge(edge)}
            onPointerLeave={() => highlightEdge(null)}
            onFocus={() => highlightEdge(edge)}
            onBlur={() => highlightEdge(null)}
          >
            <Choice
              label={m.editor_room_side({ number: index + 1, length })}
              value={point.boundary ?? 'wall'}
              options={[
                ['wall', m.editor_boundary_wall()],
                ['railing', m.editor_boundary_railing()],
                ['none', m.editor_boundary_none()],
              ]}
              onChange={(boundary) =>
                setEdgeBoundary(room.id, point.id, boundary)
              }
            />
          </div>
        )
      })}
    </div>
  )
}

function WallProperties({ wall }: { wall: Wall }) {
  const setWallLength = useEditor((state) => state.setWallLength)
  const setWallThickness = useEditor((state) => state.setWallThickness)
  const splitRoomAtWall = useEditor((state) => state.splitRoomAtWall)
  // This wall runs from one wall of a room to another: it can divide the room in two.
  const canSplit = useEditor((state) => state.canSplitRoomAt(wall.id))
  const newRoomName = useEditor((state) =>
    m.editor_room_default_name({ number: state.roomsCreated + 1 }),
  )
  return (
    <PanelFrame title={m.editor_wall_title()}>
      <LengthField
        label={m.editor_field_length()}
        testId="wall-length"
        valueMm={wallCentreLength(wall)}
        minMm={MIN_WALL_LENGTH_MM}
        invalidText={m.editor_wall_length_invalid()}
        onCommit={(valueMm) => setWallLength(wall.id, valueMm)}
      />
      <LengthField
        label={m.editor_field_thickness()}
        testId="wall-thickness"
        valueMm={wall.thickness}
        minMm={MIN_WALL_THICKNESS_MM}
        invalidText={m.editor_wall_thickness_invalid()}
        onCommit={(valueMm) => setWallThickness(wall.id, valueMm)}
      />
      {canSplit && (
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => splitRoomAtWall(wall.id, newRoomName)}
        >
          <SquareSplitHorizontal />
          {m.editor_wall_split_room()}
        </Button>
      )}
    </PanelFrame>
  )
}

function OpeningProperties({ opening }: { opening: Opening }) {
  const setOpeningSize = useEditor((state) => state.setOpeningSize)
  const setOpeningOffset = useEditor((state) => state.setOpeningOffset)
  const duplicateOpening = useEditor((state) => state.duplicateOpening)
  const setDoorKind = useEditor((state) => state.setDoorKind)
  const isLeafBlocked = useEditor((state) =>
    state.isDoorLeafBlocked(opening.id),
  )
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_opening_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame
      title={
        opening.type === 'door'
          ? m.editor_door_title()
          : opening.type === 'passage'
            ? m.editor_passage_title()
            : m.editor_window_title()
      }
    >
      {opening.type !== 'window' && (
        <Choice
          label={m.editor_field_door_kind()}
          value={opening.type === 'passage' ? 'passage' : opening.operation}
          columns={2}
          options={[
            ['swing', m.editor_door_kind_swing()],
            ['sliding', m.editor_door_kind_sliding()],
            ['pocket', m.editor_door_kind_pocket()],
            ['passage', m.editor_door_kind_passage()],
          ]}
          onChange={(kind) => setDoorKind(opening.id, kind)}
        />
      )}
      {opening.type === 'window' && (
        <Choice
          label={m.editor_window_presets()}
          value={isFloorLength(opening) ? 'floor' : 'standard'}
          options={[
            ['standard', m.editor_window_standard()],
            ['floor', m.editor_window_floor()],
          ]}
          onChange={(preset) => {
            // The pressed option is what the window already is: its own sizes are kept.
            if ((preset === 'floor') === isFloorLength(opening)) return
            // A window to the floor is a little higher than a door; a standard one has a sill to lean on.
            const sillHeight =
              preset === 'floor' ? 0 : DEFAULT_WINDOW.sillHeight
            const wanted = preset === 'floor' ? 2100 : DEFAULT_WINDOW.height
            setOpeningSize(opening.id, {
              sillHeight,
              height: Math.min(wanted, ceilingHeight - sillHeight),
            })
          }}
        />
      )}
      <LengthField
        label={m.editor_field_width()}
        testId="opening-width"
        valueMm={opening.width}
        minMm={MIN_OPENING_WIDTH_MM}
        invalidText={m.editor_opening_width_invalid()}
        onCommit={(width) => setOpeningSize(opening.id, { width })}
      />
      <LengthField
        label={m.editor_field_height()}
        testId="opening-height"
        valueMm={opening.height}
        minMm={MIN_OPENING_HEIGHT_MM}
        invalidText={heightInvalid}
        onCommit={(height) => setOpeningSize(opening.id, { height })}
      />
      {opening.type === 'window' && (
        <LengthField
          label={m.editor_field_sill()}
          testId="opening-sill"
          valueMm={opening.sillHeight}
          minMm={0}
          invalidText={heightInvalid}
          onCommit={(sillHeight) => setOpeningSize(opening.id, { sillHeight })}
        />
      )}
      <LengthField
        label={m.editor_field_offset()}
        testId="opening-offset"
        valueMm={opening.offset}
        minMm={0}
        invalidText={m.editor_opening_offset_invalid()}
        onCommit={(offset) => setOpeningOffset(opening.id, offset)}
      />
      {opening.type === 'door' && <DoorSwing door={opening} />}
      {isLeafBlocked && (
        <p role="status" className="text-xs text-amber-700">
          {m.editor_door_leaf_blocked()}
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="justify-start"
        onClick={() => duplicateOpening(opening.id)}
      >
        <Copy />
        {m.editor_item_duplicate()}
      </Button>
    </PanelFrame>
  )
}

function ItemProperties({ item }: { item: Item }) {
  const setItemSize = useEditor((state) => state.setItemSize)
  const setItemRotation = useEditor((state) => state.setItemRotation)
  const rotateItem = useEditor((state) => state.rotateItem)
  const duplicateItem = useEditor((state) => state.duplicateItem)
  const setItemStacking = useEditor((state) => state.setItemStacking)
  const standItemOn = useEditor((state) => state.standItemOn)
  const renameItem = useEditor((state) => state.renameItem)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_item_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame title={m.editor_item_title()}>
      <NameField
        testId="item-name"
        name={item.name}
        onRename={(name) => renameItem(item.id, name)}
      />
      <LengthField
        label={m.editor_field_width()}
        testId="item-width"
        valueMm={item.width}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(width) => setItemSize(item.id, { width })}
      />
      <LengthField
        label={m.editor_field_depth()}
        testId="item-depth"
        valueMm={item.depth}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(depth) => setItemSize(item.id, { depth })}
      />
      <LengthField
        label={m.editor_field_height()}
        testId="item-height"
        valueMm={item.height}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={heightInvalid}
        onCommit={(height) => setItemSize(item.id, { height })}
      />
      <LengthField
        label={m.editor_field_elevation()}
        testId="item-elevation"
        valueMm={item.elevation}
        minMm={0}
        invalidText={heightInvalid}
        onCommit={(elevation) => setItemSize(item.id, { elevation })}
      />
      <LengthField
        label={m.editor_field_clearance_under()}
        testId="item-clearance"
        valueMm={item.clearanceUnder ?? 0}
        minMm={0}
        invalidText={m.editor_item_clearance_invalid()}
        onCommit={(clearanceUnder) =>
          setItemStacking(item.id, { clearanceUnder })
        }
      />
      <LengthField
        kind="angle"
        label={m.editor_field_rotation()}
        testId="item-rotation"
        valueMm={item.rotation}
        invalidText={m.editor_item_rotation_invalid()}
        onCommit={(degrees) => setItemRotation(item.id, degrees)}
      />
      <ShapeField item={item} />
      <ColorField itemId={item.id} color={item.color} />
      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          data-testid="item-ignore-overlap"
          className="accent-primary size-3.5"
          checked={item.ignoreOverlap === true}
          onChange={(event) =>
            setItemStacking(item.id, {
              ignoreOverlap: event.currentTarget.checked,
            })
          }
        />
        {m.editor_item_ignore_overlap()}
      </label>
      <ItemProduct item={item} />
      <div className="-mx-2 flex flex-col border-t pt-1">
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => standItemOn(item.id)}
        >
          <ArrowUpToLine />
          {m.editor_item_stand_on()}
        </Button>
        {item.elevation > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => setItemSize(item.id, { elevation: 0 })}
          >
            <ArrowDownToLine />
            {m.editor_item_to_floor()}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => rotateItem(item.id, 90)}
        >
          <RotateCw />
          {m.editor_item_rotate_90()}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => duplicateItem(item.id)}
        >
          <Copy />
          {m.editor_item_duplicate()}
        </Button>
      </div>
    </PanelFrame>
  )
}

/** The name of the selected thing; applied on Enter or when the field is left. */
function NameField(props: {
  name: string
  testId: string
  onRename: (name: string) => void
}) {
  const { name } = props
  const inputId = useId()
  const [text, setText] = useState(name)
  // When the name changes on the plan (an undo, say), show that one.
  const [shownName, setShownName] = useState(name)
  if (shownName !== name) {
    setShownName(name)
    setText(name)
  }
  const rename = () => {
    if (text !== name) props.onRename(text)
  }
  // A name still being typed when the panel goes away (another thing was clicked) is kept.
  const pendingRef = useRef(rename)
  useEffect(() => {
    pendingRef.current = rename
  })
  useEffect(() => () => pendingRef.current(), [])
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={inputId} className="text-xs font-normal">
        {m.editor_field_name()}
      </Label>
      <input
        id={inputId}
        type="text"
        data-testid={props.testId}
        value={text}
        maxLength={80}
        className="border-input focus-visible:ring-ring h-7 w-28 min-w-0 rounded-md border px-1.5 text-xs outline-none focus-visible:ring-2"
        onChange={(event) => setText(event.currentTarget.value)}
        onBlur={rename}
        onKeyDown={(event) => {
          if (event.key === 'Enter') rename()
        }}
      />
    </div>
  )
}

/**
 * Which way a door opens. In a room wall that is "into the room" or "outwards"; a free wall
 * has no inside, so there the side is only flipped. The hinge side is flipped in both cases.
 */
function DoorSwing({ door }: { door: Door }) {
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

/** The colour of an item, picked from the fixed palette. */
function ColorField({ itemId, color }: { itemId: string; color: string }) {
  const setItemColor = useEditor((state) => state.setItemColor)
  return (
    <div
      role="group"
      aria-label={m.editor_item_color()}
      className="flex flex-col gap-1.5"
    >
      <span className="text-xs" aria-hidden="true">
        {m.editor_item_color()}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {ITEM_COLORS.map((option) => (
          <button
            key={option.value}
            type="button"
            data-testid="item-color"
            aria-label={option.label()}
            title={option.label()}
            aria-pressed={option.value === color}
            className="aria-pressed:ring-primary focus-visible:ring-ring size-5 rounded-full border outline-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-offset-1"
            style={{ backgroundColor: option.value }}
            onClick={() => setItemColor(itemId, option.value)}
          />
        ))}
      </div>
    </div>
  )
}

function StructureProperties({ structure }: { structure: Structure }) {
  const setStructureSize = useEditor((state) => state.setStructureSize)
  const setStructureRotation = useEditor((state) => state.setStructureRotation)
  const setStructureShape = useEditor((state) => state.setStructureShape)
  return (
    <PanelFrame title={m.editor_structure_title()}>
      <div
        role="group"
        aria-label={m.editor_field_shape()}
        className="flex flex-col gap-1"
      >
        <span className="text-xs" aria-hidden="true">
          {m.editor_field_shape()}
        </span>
        <div className="bg-muted grid grid-cols-2 gap-0.5 rounded-md p-0.5">
          {(
            [
              ['rect', m.editor_shape_rect()],
              ['ellipse', m.editor_shape_ellipse()],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              aria-pressed={structure.shape.kind === kind}
              className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-1.5 py-1 text-xs outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
              onClick={() => setStructureShape(structure.id, kind)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <LengthField
        label={m.editor_field_width()}
        testId="structure-width"
        valueMm={structure.width}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(width) => setStructureSize(structure.id, { width })}
      />
      <LengthField
        label={m.editor_field_depth()}
        testId="structure-depth"
        valueMm={structure.depth}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(depth) => setStructureSize(structure.id, { depth })}
      />
      <LengthField
        kind="angle"
        label={m.editor_field_rotation()}
        testId="structure-rotation"
        valueMm={structure.rotation}
        invalidText={m.editor_item_rotation_invalid()}
        onCommit={(degrees) => setStructureRotation(structure.id, degrees)}
      />
    </PanelFrame>
  )
}

/** A two- or three-way choice shown as a row of buttons, one of them pressed. */
function Choice<T extends string>(props: {
  label: string
  value: T
  options: ReadonlyArray<readonly [T, string]>
  /** Buttons per row; all in one row when absent. */
  columns?: number
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={props.label} className="flex flex-col gap-1">
      <span className="text-xs" aria-hidden="true">
        {props.label}
      </span>
      <div
        className="bg-muted grid gap-0.5 rounded-md p-0.5"
        style={{
          gridTemplateColumns: `repeat(${props.columns ?? props.options.length}, minmax(0, 1fr))`,
        }}
      >
        {props.options.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={props.value === value}
            // The label can be cut short in a narrow button.
            title={label}
            className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground truncate rounded-sm px-1 py-1 text-xs outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
            onClick={() => props.onChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** The outline of an item: a rectangle, round, or a corner piece with the size and side of its cut. */
function ShapeField({ item }: { item: Item }) {
  const setItemShape = useEditor((state) => state.setItemShape)
  const setItemCut = useEditor((state) => state.setItemCut)
  const setItemArms = useEditor((state) => state.setItemArms)
  const { shape } = item
  return (
    <>
      <Choice
        label={m.editor_field_shape()}
        value={shape.kind}
        options={[
          ['rect', m.editor_shape_item_rect()],
          ['ellipse', m.editor_shape_item_ellipse()],
          ['l', m.editor_shape_item_l()],
          ['u', m.editor_shape_u()],
        ]}
        columns={2}
        onChange={(kind) => setItemShape(item.id, kind)}
      />
      {shape.kind === 'l' && (
        <>
          <Choice
            label={m.editor_field_cut_side()}
            value={shape.cutSide}
            options={[
              ['left', m.editor_cut_left()],
              ['right', m.editor_cut_right()],
            ]}
            onChange={(cutSide) => setItemCut(item.id, { cutSide })}
          />
          <LengthField
            label={m.editor_field_cut_width()}
            testId="item-cut-width"
            valueMm={shape.cutWidth}
            invalidText={m.editor_item_cut_invalid()}
            onCommit={(cutWidth) => setItemCut(item.id, { cutWidth })}
          />
          <LengthField
            label={m.editor_field_cut_depth()}
            testId="item-cut-depth"
            valueMm={shape.cutDepth}
            invalidText={m.editor_item_cut_invalid()}
            onCommit={(cutDepth) => setItemCut(item.id, { cutDepth })}
          />
        </>
      )}
      {shape.kind === 'u' && (
        <>
          <LengthField
            label={m.editor_field_arm_width()}
            testId="item-arm-width"
            valueMm={shape.armWidth}
            invalidText={m.editor_item_arms_invalid()}
            onCommit={(armWidth) => setItemArms(item.id, { armWidth })}
          />
          <LengthField
            label={m.editor_field_seat_depth()}
            testId="item-seat-depth"
            valueMm={shape.seatDepth}
            invalidText={m.editor_item_arms_invalid()}
            onCommit={(seatDepth) => setItemArms(item.id, { seatDepth })}
          />
        </>
      )}
    </>
  )
}
