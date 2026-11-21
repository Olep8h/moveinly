import { useMemo } from 'react'
import { Group, Rect } from 'react-konva'
import {
  boundingBox,
  formatArea,
  formatLength,
  mmToPx,
  polygonArea,
} from '#/domain'
import { canvasTheme } from '../../theme'
import {
  captionCoversObstacle,
  roomCaptionPoint,
  roomEdgeLabels,
} from '../roomView'
import type { PlanDocument, Room, Viewport } from '#/domain'
import type { CaptionObstacle } from '../roomView'
import {
  MIN_LABELLED_EDGE_PX,
  LABEL_BOX_WIDTH,
  MIN_CAPTION_WIDTH_PX,
  MIN_CAPTION_HEIGHT_PX,
  labelWidth,
  CAPTION_PADDING_PX,
  CAPTION_LINE_PX,
} from './metrics'
import { CenteredText } from './CenteredText'

/**
 * The name and area of a room and the lengths of its sides. Drawn over the furniture, so that they
 * can always be read; the caption looks for a free place in the room and, where it has to lie over
 * something, gets a backing.
 */
export function RoomLabels(props: {
  room: Room
  plan: PlanDocument
  viewport: Viewport
  /** The furniture of the plan, prepared once for all rooms (see `captionObstacles`). */
  obstacles: ReadonlyArray<CaptionObstacle>
  isSelected: boolean
  locale: string
}) {
  const { room, plan, viewport, isSelected, locale, obstacles } = props
  const box = boundingBox(room.points)
  const hasCaption =
    box !== null &&
    (box.maxX - box.minX) * viewport.scale >= MIN_CAPTION_WIDTH_PX &&
    (box.maxY - box.minY) * viewport.scale >= MIN_CAPTION_HEIGHT_PX

  const area = formatArea(polygonArea(room.points), locale)
  const lines = room.name === '' ? 1 : 2
  const widthPx = hasCaption
    ? Math.min(
        LABEL_BOX_WIDTH,
        Math.max(labelWidth(room.name, true), labelWidth(area, false)),
      ) +
      CAPTION_PADDING_PX * 2
    : 0
  const heightPx = lines * CAPTION_LINE_PX + CAPTION_PADDING_PX
  // In whole centimetres, so that the place does not change with every step of a zoom.
  const widthMm = Math.ceil(widthPx / viewport.scale / 10) * 10
  const depthMm = Math.ceil(heightPx / viewport.scale / 10) * 10
  // Searched again only when the room, the furniture or the size of the caption changes:
  // not on every frame of a pan.
  const at = useMemo(
    () =>
      hasCaption
        ? roomCaptionPoint(
            room,
            [],
            { width: widthMm, depth: depthMm },
            obstacles,
          )
        : null,
    [hasCaption, room, obstacles, widthMm, depthMm],
  )
  const size = { width: widthMm, depth: depthMm }
  const centre = at && mmToPx(at, viewport)

  return (
    <Group>
      {at && centre && (
        <>
          {captionCoversObstacle(at, size, obstacles) && (
            <Rect
              x={centre.x - widthPx / 2}
              y={centre.y - heightPx / 2}
              width={widthPx}
              height={heightPx}
              cornerRadius={4}
              fill={canvasTheme.captionBacking}
            />
          )}
          {room.name !== '' && (
            <CenteredText
              x={centre.x}
              y={centre.y - 9}
              text={room.name}
              color={canvasTheme.labelStrong}
              bold
            />
          )}
          <CenteredText
            x={centre.x}
            y={centre.y + (room.name !== '' ? 9 : 0)}
            text={area}
            color={canvasTheme.label}
          />
        </>
      )}

      {/* The selected room's dimensions are HTML buttons (see DimensionOverlay), so they can be edited. */}
      {!isSelected &&
        roomEdgeLabels(room, plan.wallThickness, viewport)
          .filter((label) => label.lengthPx >= MIN_LABELLED_EDGE_PX)
          .map((label) => (
            <CenteredText
              key={label.pointId}
              x={label.x}
              y={label.y}
              text={formatLength(label.lengthMm, {
                unit: 'cm',
                locale,
                withUnit: true,
              })}
              color={canvasTheme.label}
            />
          ))}
    </Group>
  )
}
