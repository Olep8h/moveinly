import { useMemo } from 'react'
import { Circle, Group, Layer, Line, Rect, Shape, Text } from 'react-konva'
import {
  DEFAULT_PARTITION_THICKNESS,
  boundingBox,
  isOutdoorKind,
  formatArea,
  formatLength,
  inwardSwing,
  footprintOutline,
  footprintParts,
  itemPolygon,
  mmToPx,
  openingHostLine,
  openingSymbol,
  polygonArea,
  pointsEqual,
  polygonCentroid,
  roomWalls,
  vec,
  wallPolygon,
} from '#/domain'
import { canvasTheme } from '../theme'
import {
  captionCoversObstacle,
  captionObstacles,
  itemsInDrawOrder,
  rectFromCorners,
  roomCaptionPoint,
  roomEdgeLabels,
} from './roomView'
import type {
  Item,
  Opening,
  PlanDocument,
  Point,
  Room,
  Viewport,
  Wall,
} from '#/domain'
import type { CaptionObstacle } from './roomView'
import type {
  Calibration,
  DraftOpening,
  DraftPolygon,
  DraftRect,
  DraftWall,
} from '../state/editorStore'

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
  selectedWallId: string | null
  draftWall: DraftWall | null
  selectedOpeningId: string | null
  draftOpening: DraftOpening | null
  selectedItemId: string | null
  selectedStructureId: string | null
  /** The side of a room pointed at in the properties panel. */
  highlightedEdge: { roomId: string; pointId: string } | null
  collidingItemIds: ReadonlySet<string>
  doorBlockedItemIds: ReadonlySet<string>
  windowBlockedItemIds: ReadonlySet<string>
  draftRect: DraftRect | null
  draftPolygon: DraftPolygon | null
  calibration: Calibration | null
  /** A plan image is shown under the rooms, so their fills must let it through. */
  hasUnderlay: boolean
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
  /** Longer text is cut off with an ellipsis. */
  maxWidth?: number
}) {
  const width = props.maxWidth ?? LABEL_BOX_WIDTH
  return (
    <Text
      x={props.x}
      y={props.y}
      width={width}
      offsetX={width / 2}
      wrap="none"
      ellipsis={props.maxWidth !== undefined}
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

function roomFillColor(
  isSelected: boolean,
  isTranslucent: boolean,
  isOutdoor: boolean,
): string {
  // Outdoor space is not white: a balcony reads as outside the flat.
  if (isOutdoor && !isSelected && !isTranslucent) return canvasTheme.outdoorFill
  if (isTranslucent) {
    return isSelected
      ? canvasTheme.selectedRoomFillOverImage
      : canvasTheme.roomFillOverImage
  }
  return isSelected ? canvasTheme.selectedRoomFill : canvasTheme.roomFill
}

/** The distance being measured on the plan image: a line with a mark at each end. */
function CalibrationShape(props: {
  calibration: Calibration
  viewport: Viewport
  locale: string
}) {
  const { calibration, viewport, locale } = props
  const end = calibration.b ?? calibration.cursor
  if (!calibration.a) return null
  const a = mmToPx(calibration.a, viewport)
  const b = end ? mmToPx(end, viewport) : a
  const lengthMm = end ? vec.distance(calibration.a, end) : 0

  return (
    <Group>
      <Line
        points={[a.x, a.y, b.x, b.y]}
        stroke={canvasTheme.accent}
        strokeWidth={2}
        dash={calibration.b ? undefined : [6, 4]}
      />
      {[a, b].map((point, index) => (
        <Circle
          key={index}
          x={point.x}
          y={point.y}
          radius={4}
          fill={canvasTheme.roomFill}
          stroke={canvasTheme.accent}
          strokeWidth={2}
        />
      ))}
      {/* Once both ends are set, the length is asked for in an HTML prompt at this spot. */}
      {!calibration.b && lengthMm > 0 && (
        <CenteredText
          x={b.x}
          y={b.y - 18}
          text={formatLength(lengthMm, { unit: 'cm', locale, withUnit: true })}
          color={canvasTheme.accent}
          bold
        />
      )}
    </Group>
  )
}

/** The walls and the floor of a room. Its labels are drawn later, over the furniture (see RoomLabels). */
function RoomShape(props: {
  room: Room
  plan: PlanDocument
  viewport: Viewport
  isSelected: boolean
  isTranslucent: boolean
}) {
  const { room, plan, viewport, isSelected } = props
  const walls = roomWalls(room, plan.wallThickness)

  return (
    <Group>
      {/* Walls: one polygon per edge, plus a filler at each corner (a bevel or a thickness step
          leaves a gap between neighbours). The room itself is not painted here, so a see-through
          room fill shows the plan image rather than the wall colour. */}
      <Shape
        sceneFunc={(context) => {
          const fillPolygon = (points: ReadonlyArray<Point>) => {
            context.beginPath()
            points.forEach((point, index) => {
              const px = mmToPx(point, viewport)
              if (index === 0) context.moveTo(px.x, px.y)
              else context.lineTo(px.x, px.y)
            })
            context.closePath()
            context.fill()
            // A hairline in the same colour hides the seams between neighbouring polygons.
            context.stroke()
          }
          context.setAttr('fillStyle', canvasTheme.wall)
          context.setAttr('strokeStyle', canvasTheme.wall)
          context.setAttr('lineWidth', 0.5)
          walls.forEach((wall, index) => {
            const previous = walls[(index + walls.length - 1) % walls.length]
            // A railing is a lighter thing than a wall.
            const color =
              wall.boundary === 'railing'
                ? canvasTheme.railing
                : canvasTheme.wall
            context.setAttr('fillStyle', color)
            context.setAttr('strokeStyle', color)
            // An open edge has nothing on it, and its corners belong to the neighbouring walls.
            if (wall.thickness === 0) return
            fillPolygon(wall.polygon)
            fillPolygon([wall.polygon[0], previous.polygon[2], wall.polygon[3]])
          })
        }}
      />
      <Line
        points={toFlatPx(room.points, viewport)}
        closed
        fill={roomFillColor(
          isSelected,
          props.isTranslucent,
          isOutdoorKind(room.kind),
        )}
        stroke={isSelected ? canvasTheme.accent : undefined}
        strokeWidth={2}
      />
    </Group>
  )
}

let measuringContext: CanvasRenderingContext2D | null | undefined

/** Width of a label in pixels, as the canvas will draw it. */
function labelWidth(text: string, isBold: boolean): number {
  measuringContext ??= document.createElement('canvas').getContext('2d')
  if (!measuringContext) return text.length * LABEL_FONT_SIZE * 0.6
  measuringContext.font = `${isBold ? '500' : 'normal'} ${LABEL_FONT_SIZE}px ${canvasTheme.fontFamily}`
  return measuringContext.measureText(text).width
}

/** Space around the text of a caption inside its backing, in pixels. */
const CAPTION_PADDING_PX = 5
const CAPTION_LINE_PX = 18

/**
 * The name and area of a room and the lengths of its sides. Drawn over the furniture, so that they
 * can always be read; the caption looks for a free place in the room and, where it has to lie over
 * something, gets a backing.
 */
function RoomLabels(props: {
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

/** Marks one side of a room, so the user can tell which side a row of the panel is about. */
function HighlightedEdge(props: {
  plan: PlanDocument
  edge: { roomId: string; pointId: string }
  viewport: Viewport
}) {
  const room = props.plan.rooms.find((entry) => entry.id === props.edge.roomId)
  const index =
    room?.points.findIndex((point) => point.id === props.edge.pointId) ?? -1
  if (!room || index === -1) return null
  const ends = [
    room.points[index],
    room.points[(index + 1) % room.points.length],
  ]
  return (
    <Line
      points={toFlatPx(ends, props.viewport)}
      stroke={canvasTheme.accent}
      strokeWidth={5}
      lineCap="round"
    />
  )
}

/** A free wall or partition. */
function FreeWallShape(props: {
  wall: Wall
  viewport: Viewport
  isSelected: boolean
}) {
  const polygon = wallPolygon(props.wall)
  if (polygon.length === 0) return null
  return (
    <Line
      points={toFlatPx(polygon, props.viewport)}
      closed
      fill={canvasTheme.wall}
      stroke={props.isSelected ? canvasTheme.accent : undefined}
      strokeWidth={2}
    />
  )
}

/** A furniture item smaller than this on screen gets no name. */
const MIN_ITEM_LABEL_WIDTH_PX = 44
const MIN_ITEM_LABEL_HEIGHT_PX = 18

/** A furniture item: its footprint in its own colour, with a heavier line along its back. */
function ItemShape(props: {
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

/**
 * A door or window: a gap cut through the wall, with a door leaf and its swing, or a window pane.
 * `tone` is "plan" for an opening of the plan, "selected", or a preview that can or cannot be placed.
 */
function OpeningShape(props: {
  plan: PlanDocument
  opening: Opening
  viewport: Viewport
  tone: 'plan' | 'selected' | 'draft' | 'blocked'
}) {
  const { plan, opening, viewport, tone } = props
  const line = openingHostLine(plan, opening.host)
  if (!line) return null
  const symbol = openingSymbol(line, opening)
  const color =
    tone === 'plan'
      ? canvasTheme.wall
      : tone === 'blocked'
        ? canvasTheme.invalid
        : canvasTheme.accent
  const isPreview = tone === 'draft' || tone === 'blocked'

  return (
    <Group opacity={isPreview ? 0.7 : 1}>
      <Line
        points={toFlatPx(symbol.polygon, viewport)}
        closed
        fill={canvasTheme.roomFill}
        stroke={color}
        strokeWidth={tone === 'plan' ? 1 : 2}
      />
      {symbol.glass && (
        <Line
          points={toFlatPx(symbol.glass, viewport)}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.secondGlass && (
        <Line
          points={toFlatPx(symbol.secondGlass, viewport)}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.pocket && (
        // The slot a pocket door slides into, cut out of the wall beside the opening.
        <Line
          points={toFlatPx(symbol.pocket, viewport)}
          closed
          fill={canvasTheme.roomFill}
          stroke={color}
          strokeWidth={1}
        />
      )}
      {symbol.track && (
        <Line
          points={toFlatPx(symbol.track, viewport)}
          stroke={tone === 'plan' ? canvasTheme.label : color}
          strokeWidth={1}
          dash={[4, 3]}
        />
      )}
      {symbol.arc && (
        <Line
          points={toFlatPx(symbol.arc, viewport)}
          stroke={tone === 'plan' ? canvasTheme.label : color}
          strokeWidth={1}
          dash={[4, 3]}
        />
      )}
      {symbol.leaf && (
        <Line
          points={toFlatPx(symbol.leaf, viewport)}
          stroke={color}
          strokeWidth={2}
        />
      )}
    </Group>
  )
}

/** The door or window about to be placed, as it would look in the wall under the pointer. */
function DraftOpeningShape(props: {
  plan: PlanDocument
  draft: DraftOpening
  viewport: Viewport
}) {
  const { plan, draft, viewport } = props
  const line = openingHostLine(plan, draft.host)
  if (!line) return null
  const base = {
    id: 'draft',
    host: draft.host,
    offset: draft.offset,
    width: draft.width,
    height: 1,
    sillHeight: 0,
  }
  const opening: Opening =
    draft.type === 'door'
      ? {
          ...base,
          type: 'door',
          hinge: 'start',
          swing: inwardSwing(line),
          operation: 'swing',
        }
      : { ...base, type: 'window' }
  return (
    <OpeningShape
      plan={plan}
      opening={opening}
      viewport={viewport}
      tone={draft.isFree ? 'draft' : 'blocked'}
    />
  )
}

/** The free wall being drawn: its outline and its length next to the pointer. */
function DraftWallShape(props: {
  draft: DraftWall
  thickness: number
  viewport: Viewport
  locale: string
}) {
  const { draft, viewport, locale } = props
  const polygon = wallPolygon({ ...draft, thickness: props.thickness })
  if (polygon.length === 0) return null
  const end = mmToPx(draft.b, viewport)
  return (
    <Group>
      <Line
        points={toFlatPx(polygon, viewport)}
        closed
        fill={canvasTheme.draftFill}
        stroke={canvasTheme.accent}
        strokeWidth={1.5}
        dash={[6, 4]}
      />
      <CenteredText
        x={end.x}
        y={end.y - 18}
        text={formatLength(vec.distance(draft.a, draft.b), {
          unit: 'cm',
          locale,
          withUnit: true,
        })}
        color={canvasTheme.accent}
        bold
      />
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
  selectedWallId,
  draftWall,
  selectedOpeningId,
  draftOpening,
  selectedItemId,
  selectedStructureId,
  highlightedEdge,
  collidingItemIds,
  doorBlockedItemIds,
  windowBlockedItemIds,
  draftRect,
  draftPolygon,
  calibration,
  hasUnderlay,
  locale,
}: RoomsLayerProps) {
  const obstacles = useMemo(() => captionObstacles(plan.items), [plan.items])
  return (
    <Layer listening={false}>
      {plan.rooms.map((room) => (
        <RoomShape
          key={room.id}
          room={room}
          plan={plan}
          viewport={viewport}
          isSelected={room.id === selectedRoomId}
          isTranslucent={hasUnderlay}
        />
      ))}
      {plan.walls.map((wall) => (
        <FreeWallShape
          key={wall.id}
          wall={wall}
          viewport={viewport}
          isSelected={wall.id === selectedWallId}
        />
      ))}
      {highlightedEdge && (
        <HighlightedEdge
          plan={plan}
          edge={highlightedEdge}
          viewport={viewport}
        />
      )}
      {/* Columns: part of the building, drawn like walls. */}
      {plan.structures.map((structure) => (
        <Line
          key={structure.id}
          points={toFlatPx(footprintOutline(structure), viewport)}
          closed
          fill={canvasTheme.wall}
          stroke={
            structure.id === selectedStructureId
              ? canvasTheme.accent
              : undefined
          }
          strokeWidth={2}
        />
      ))}
      {plan.openings.map((opening) => (
        <OpeningShape
          key={opening.id}
          plan={plan}
          opening={opening}
          viewport={viewport}
          tone={opening.id === selectedOpeningId ? 'selected' : 'plan'}
        />
      ))}
      {/* Lower things first: a rug under the table, a lamp on it. */}
      {itemsInDrawOrder(plan.items).map((item) => (
        <ItemShape
          key={item.id}
          item={item}
          viewport={viewport}
          isSelected={item.id === selectedItemId}
          isColliding={collidingItemIds.has(item.id)}
          isBlockingDoor={
            doorBlockedItemIds.has(item.id) || windowBlockedItemIds.has(item.id)
          }
        />
      ))}
      {/* Labels come after the furniture: they must stay readable whatever stands in the room. */}
      {plan.rooms.map((room) => (
        <RoomLabels
          key={room.id}
          room={room}
          plan={plan}
          viewport={viewport}
          obstacles={obstacles}
          isSelected={room.id === selectedRoomId}
          locale={locale}
        />
      ))}
      {draftOpening && (
        <DraftOpeningShape
          plan={plan}
          draft={draftOpening}
          viewport={viewport}
        />
      )}
      {draftWall && (
        <DraftWallShape
          draft={draftWall}
          thickness={DEFAULT_PARTITION_THICKNESS}
          viewport={viewport}
          locale={locale}
        />
      )}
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
      {calibration && (
        <CalibrationShape
          calibration={calibration}
          viewport={viewport}
          locale={locale}
        />
      )}
    </Layer>
  )
}
