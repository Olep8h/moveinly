import {
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  Trash2,
} from 'lucide-react'
import { formatLength, wallCentreLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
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
import type { Item, Opening, Wall } from '#/domain'

/** Exact sizes of the selected wall, door, window or furniture item, with a way to change them from the keyboard. */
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

  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )

  // Keyed by id: a field must never carry a half-typed value over to another object.
  if (wall) return <WallProperties key={wall.id} wall={wall} />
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

function WallProperties({ wall }: { wall: Wall }) {
  const setWallLength = useEditor((state) => state.setWallLength)
  const setWallThickness = useEditor((state) => state.setWallThickness)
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
    </PanelFrame>
  )
}

function OpeningProperties({ opening }: { opening: Opening }) {
  const setOpeningSize = useEditor((state) => state.setOpeningSize)
  const setOpeningOffset = useEditor((state) => state.setOpeningOffset)
  const flipDoor = useEditor((state) => state.flipDoor)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_opening_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame
      title={
        opening.type === 'door'
          ? m.editor_door_title()
          : m.editor_window_title()
      }
    >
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
      {opening.type === 'door' && (
        <div className="-mx-2 flex flex-col">
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => flipDoor(opening.id, 'hinge')}
          >
            <FlipHorizontal2 />
            {m.editor_door_flip_hinge()}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => flipDoor(opening.id, 'swing')}
          >
            <FlipVertical2 />
            {m.editor_door_flip_swing()}
          </Button>
        </div>
      )}
    </PanelFrame>
  )
}

function ItemProperties({ item }: { item: Item }) {
  const setItemSize = useEditor((state) => state.setItemSize)
  const setItemRotation = useEditor((state) => state.setItemRotation)
  const rotateItem = useEditor((state) => state.rotateItem)
  const duplicateItem = useEditor((state) => state.duplicateItem)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const heightInvalid = m.editor_item_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame title={m.editor_item_title()}>
      <NameField key={item.id} itemId={item.id} name={item.name} />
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
        kind="angle"
        label={m.editor_field_rotation()}
        testId="item-rotation"
        valueMm={item.rotation}
        invalidText={m.editor_item_rotation_invalid()}
        onCommit={(degrees) => setItemRotation(item.id, degrees)}
      />
      <div className="-mx-2 flex flex-col">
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

/** The name shown on the item; applied on Enter or when the field is left. */
function NameField({ itemId, name }: { itemId: string; name: string }) {
  const inputId = useId()
  const renameItem = useEditor((state) => state.renameItem)
  const [text, setText] = useState(name)
  // A name still being typed when the panel goes away (another thing was clicked) is kept.
  const pendingRef = useRef(() => {})
  useEffect(() => {
    pendingRef.current = () => {
      if (text !== name) renameItem(itemId, text)
    }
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
        data-testid="item-name"
        value={text}
        maxLength={80}
        className="border-input focus-visible:ring-ring h-7 w-28 min-w-0 rounded-md border px-1.5 text-xs outline-none focus-visible:ring-2"
        onChange={(event) => setText(event.currentTarget.value)}
        onBlur={() => renameItem(itemId, text)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') renameItem(itemId, text)
        }}
      />
    </div>
  )
}
