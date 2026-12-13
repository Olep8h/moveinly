import { useRef } from 'react'
import { Group, Line } from 'react-konva'
import {
  boundingBox,
  footprintOutline,
  footprintParts,
  itemPolygon,
  mmToPx,
  polygonCentroid,
} from '#/domain'
import { canvasTheme } from '../../theme'
import type { Item, Viewport } from '#/domain'
import type Konva from 'konva'
import { useLanding } from '../useItemMotion'
import { ItemWarningOutline } from './ItemWarningOutline'
import {
  toFlatPx,
  MIN_ITEM_LABEL_WIDTH_PX,
  MIN_ITEM_LABEL_HEIGHT_PX,
} from './metrics'
import { CenteredText } from './CenteredText'

/** A furniture item: its footprint in its own colour, with a heavier line along its back. */
export function ItemShape(props: {
  item: Item
  viewport: Viewport
  isSelected: boolean
  isColliding: boolean
  /** In the way of a door or a window: a warning, drawn like an overlap but in its own colour. */
  isBlockingDoor: boolean
  /** A piece that arrives after this time (`performance.now()`) lands with a spring (A3). */
  landsAfter: number
  /** The piece writes its own name (not on a phone: `phoneLabels` of `RoomsLayer`). */
  isNamed: boolean
}) {
  const { item, viewport, isSelected, isColliding, isBlockingDoor } = props
  const groupRef = useRef<Konva.Group>(null)
  useLanding(groupRef, props.landsAfter)
  const middle = mmToPx(item, viewport)
  const isFlagged = isColliding || isBlockingDoor
  // The outline is the item's real shape; the box around it is what names and sizes go by.
  const outline = footprintOutline(item)
  const box = boundingBox(itemPolygon(item))
  // The name goes on the item itself: for a corner piece that is its back part, not the cut.
  const centre = mmToPx(
    item.shape.kind === 'l' ? polygonCentroid(footprintParts(item)[0]) : item,
    viewport,
  )
  const warning = isColliding
    ? canvasTheme.invalid
    : isBlockingDoor
      ? canvasTheme.warning
      : null
  const stroke =
    warning ?? (isSelected ? canvasTheme.accent : canvasTheme.itemOutline)
  const points = toFlatPx(outline, viewport)
  const hasLabel =
    props.isNamed &&
    item.name !== '' &&
    box !== null &&
    (box.maxX - box.minX) * viewport.scale >= MIN_ITEM_LABEL_WIDTH_PX &&
    (box.maxY - box.minY) * viewport.scale >= MIN_ITEM_LABEL_HEIGHT_PX

  return (
    // Centred on the piece, so a landing grows from its middle.
    <Group
      ref={groupRef}
      x={middle.x}
      y={middle.y}
      offsetX={middle.x}
      offsetY={middle.y}
    >
      <Line
        points={points}
        closed
        fill={item.color}
        stroke={isFlagged ? item.color : stroke}
        strokeWidth={isSelected || isFlagged ? 2 : 1}
      />
      {warning && <ItemWarningOutline points={points} color={warning} />}
      {/* The back of the item (a headboard, a sofa back): shows which way it faces. */}
      {item.shape.kind !== 'ellipse' && (
        <Line
          points={toFlatPx(outline.slice(0, 2), viewport)}
          stroke={stroke}
          strokeWidth={3}
        />
      )}
      {hasLabel && (
        <CenteredText
          x={centre.x}
          y={centre.y}
          text={item.name}
          color={canvasTheme.labelStrong}
          maxWidth={(box.maxX - box.minX) * viewport.scale - 6}
        />
      )}
    </Group>
  )
}
