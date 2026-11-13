import { Circle, Group, Layer, Line, Rect, Text } from 'react-konva'
import {
  boundingBox,
  formatArea,
  formatLength,
  mmToPx,
  polygonArea,
  pointsEqual,
  polygonCentroid,
  roomOuterOutline,
  vec,
} from '#/domain'
import { canvasTheme } from '../theme'
import { rectFromCorners, roomEdgeLabels } from './roomView'
import type { PlanDocument, Point, Room, Viewport } from '#/domain'
import type { DraftPolygon, DraftRect } from '../state/editorStore'

/** An edge shorter than this on screen gets no dimension label. */
export const MIN_LABELLED_EDGE_PX = 48
const LABEL_FONT_SIZE = 12
const LABEL_BOX_WIDTH = 160
/** A room smaller than this on screen gets no name and area label. */
const MIN_CAPTION_WIDTH_PX = 80
const MIN_CAPTION_HEIGHT_PX = 44

interface RoomsLayerProps {
  plan: PlanDocument
  viewport: Viewport
  selectedRoomId: string | null
  draftRect: DraftRect | null
  draftPolygon: DraftPolygon | null
  locale: string
}

function toFlatPx(points: ReadonlyArray<Point>, viewport: Viewport): number[] {
  return points.flatMap((point) => {
    const px = mmToPx(point, viewport)
    return [px.x, px.y]
  })
}

/** Text centred on a point. */
function CenteredText(props: {
  x: number
  y: number
  text: string
  color: string
  bold?: boolean
}) {
  return (
    <Text
      x={props.x}
      y={props.y}
      width={LABEL_BOX_WIDTH}
      offsetX={LABEL_BOX_WIDTH / 2}
      offsetY={LABEL_FONT_SIZE / 2}
      align="center"
      text={props.text}
      fontSize={LABEL_FONT_SIZE}
      fontFamily={canvasTheme.fontFamily}
      fontStyle={props.bold ? '500' : 'normal'}
      fill={props.color}
    />
  )
}

function RoomShape(props: {
  room: Room
  plan: PlanDocument
  viewport: Viewport
  isSelected: boolean
  locale: string
}) {
  const { room, plan, viewport, isSelected, locale } = props
  const outline = roomOuterOutline(room, plan.wallThickness)
  const box = boundingBox(room.points)
  const centre = mmToPx(polygonCentroid(room.points), viewport)
  const hasCaption =
    box !== null &&
    (box.maxX - box.minX) * viewport.scale >= MIN_CAPTION_WIDTH_PX &&
    (box.maxY - box.minY) * viewport.scale >= MIN_CAPTION_HEIGHT_PX

  return (
    <Group>
      {/* The outline filled with the wall colour, then the room on top: what stays visible is the walls. */}
      <Line
        points={toFlatPx(outline, viewport)}
        closed
        fill={canvasTheme.wall}
      />
      <Line
        points={toFlatPx(room.points, viewport)}
        closed
        fill={isSelected ? canvasTheme.selectedRoomFill : canvasTheme.roomFill}
        stroke={isSelected ? canvasTheme.accent : undefined}
        strokeWidth={2}
      />

      {hasCaption && (
        <>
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
            text={formatArea(polygonArea(room.points), locale)}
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

function DraftShape(props: {
  draft: DraftRect
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const rect = rectFromCorners(draft.a, draft.b)
  const topLeft = mmToPx(rect, viewport)
  const width = rect.width * viewport.scale
  const height = rect.depth * viewport.scale
  const size = [rect.width, rect.depth]
    .map((mm) => formatLength(mm, { unit: 'cm', locale }))
    .join(' × ')

  return (
    <Group>
      <Rect
        x={topLeft.x}
        y={topLeft.y}
        width={width}
        height={height}
        fill={canvasTheme.draftFill}
        stroke={canvasTheme.accent}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      <CenteredText
        x={topLeft.x + width / 2}
        y={topLeft.y - 14}
        text={`${size} cm`}
        color={canvasTheme.accent}
        bold
      />
    </Group>
  )
}

/** The room being drawn corner by corner: placed corners, and a preview up to the pointer. */
function DraftPolygonShape(props: {
  draft: DraftPolygon
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const color = draft.isInvalid ? canvasTheme.invalid : canvasTheme.accent
  const last = draft.points.at(-1)
  const path =
    draft.cursor && last && !pointsEqual(draft.cursor, last)
      ? [...draft.points, draft.cursor]
      : draft.points
  const cursorPx = draft.cursor ? mmToPx(draft.cursor, viewport) : null
  const segmentLength =
    draft.cursor && last ? vec.distance(last, draft.cursor) : 0

  return (
    <Group>
      {path.length >= 3 && (
        <Line
          points={toFlatPx(path, viewport)}
          closed
          fill={canvasTheme.draftFill}
        />
      )}
      <Line
        points={toFlatPx(path, viewport)}
        stroke={color}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      {draft.points.map((point, index) => {
        const px = mmToPx(point, viewport)
        // The first corner is the target for closing the shape.
        const isClosingTarget = index === 0 && draft.points.length >= 3
        return (
          <Circle
            key={index}
            x={px.x}
            y={px.y}
            radius={isClosingTarget ? 6 : 3.5}
            fill={canvasTheme.roomFill}
            stroke={color}
            strokeWidth={isClosingTarget ? 2 : 1.5}
          />
        )
      })}
      {cursorPx && segmentLength > 0 && (
        <CenteredText
          x={cursorPx.x}
          y={cursorPx.y - 18}
          text={formatLength(segmentLength, {
            unit: 'cm',
            locale,
            withUnit: true,
          })}
          color={color}
          bold
        />
      )}
    </Group>
  )
}

/** Rooms, their walls and labels, and the shape being drawn. Never receives pointer events. */
export function RoomsLayer({
  plan,
  viewport,
  selectedRoomId,
  draftRect,
  draftPolygon,
  locale,
}: RoomsLayerProps) {
  return (
    <Layer listening={false}>
      {plan.rooms.map((room) => (
        <RoomShape
          key={room.id}
          room={room}
          plan={plan}
          viewport={viewport}
          isSelected={room.id === selectedRoomId}
          locale={locale}
        />
      ))}
      {draftRect && (
        <DraftShape draft={draftRect} viewport={viewport} locale={locale} />
      )}
      {draftPolygon && (
        <DraftPolygonShape
          draft={draftPolygon}
          viewport={viewport}
          locale={locale}
        />
      )}
    </Layer>
  )
}
