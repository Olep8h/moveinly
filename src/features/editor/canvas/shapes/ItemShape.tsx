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
}) {
  const { item, viewport, isSelected, isColliding, isBlockingDoor } = props
  const isFlagged = isColliding || isBlockingDoor
  // The outline is the item's real shape; the box around it is what names and sizes go by.
  const outline = footprintOutline(item)
  const box = boundingBox(itemPolygon(item))
  // The name goes on the item itself: for a corner piece that is its back part, not the cut.
  const centre = mmToPx(
    item.shape.kind === 'l' ? polygonCentroid(footprintParts(item)[0]) : item,
    viewport,
  )
  const stroke = isColliding
    ? canvasTheme.invalid
    : isBlockingDoor
      ? canvasTheme.warning
      : isSelected
        ? canvasTheme.accent
        : canvasTheme.itemOutline
  const hasLabel =
    item.name !== '' &&
    box !== null &&
    (box.maxX - box.minX) * viewport.scale >= MIN_ITEM_LABEL_WIDTH_PX &&
    (box.maxY - box.minY) * viewport.scale >= MIN_ITEM_LABEL_HEIGHT_PX

  return (
    <Group>
      <Line
        points={toFlatPx(outline, viewport)}
        closed
        fill={item.color}
        stroke={stroke}
        strokeWidth={isSelected || isFlagged ? 2 : 1}
        dash={isFlagged ? [5, 3] : undefined}
      />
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
