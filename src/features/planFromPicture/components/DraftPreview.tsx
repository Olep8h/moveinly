import { useRef } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { viewBoxAttr } from '../previewFrame'
import { useDoorTurning } from '../useDoorTurning'
import { usePreviewGestures } from '../usePreviewGestures'
import { useScreenPixel } from '../useScreenPixel'
import { CalibrationLineShape } from './CalibrationLineShape'
import { DraftDoorShape } from './DraftDoorShape'
import { DraftRoomNames } from './DraftRoomNames'
import { DraftRooms } from './DraftRooms'
import type { Point } from '#/domain'
import type { DraftDoor } from '../draftDoors'
import type { DraftShapes } from '../draftView'
import type { SheetPicture } from '../flow'
import type { ShowMode } from '../useDraftCheck'
import type { CalibrationLineState } from '../useCalibrationLine'
import type { PreviewZoom } from '../usePreviewZoom'

/**
 * The draft drawn over the sheet it was read from, in the sheet's pixels: rooms, their walls,
 * doors and windows, the names; the part of the sheet `zoom` shows. A press on a door turns it;
 * while the scale is being set, a click marks the known length instead (a drag only moves the view).
 */
export function DraftPreview(props: {
  sheet: SheetPicture
  shapes: DraftShapes | null
  doors: readonly DraftDoor[]
  show: ShowMode
  pointedRoom: string | null
  calibration: CalibrationLineState | null
  zoom: PreviewZoom
  /** Null while doors cannot be turned. */
  onTurnDoor: ((index: number) => void) | null
  /** The text that says how to move about the figure. */
  hintId: string
}) {
  const svg = useRef<SVGSVGElement>(null)
  const { sheet, show, zoom, calibration, onTurnDoor } = props
  const shapes = show === 'picture' ? null : props.shapes
  const doors = shapes ? props.doors : []
  // Lines and names keep their size on the screen as the view zooms: a unit is 2.5 pixels.
  const pixel = useScreenPixel(svg, zoom.view)
  const unit = pixel * 2.5
  const toSheet = (clientX: number, clientY: number): Point | null => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return null
    const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    return {
      x: Math.min(sheet.width, Math.max(0, Math.round(p.x))),
      y: Math.min(sheet.height, Math.max(0, Math.round(p.y))),
    }
  }
  const turning = useDoorTurning(
    svg,
    onTurnDoor ? doors : [],
    pixel,
    toSheet,
    (index) => onTurnDoor?.(index),
  )
  const gestures = usePreviewGestures(
    svg,
    zoom,
    calibration
      ? (client) => {
          const at = toSheet(client.x, client.y)
          if (at) calibration.click(at)
        }
      : turning.tap,
  )
  const hasButtons = calibration !== null || (onTurnDoor && doors.length > 0)
  return (
    <svg
      ref={svg}
      viewBox={viewBoxAttr(zoom.view)}
      data-testid="draft-preview"
      // A group while there are buttons inside it: the doors, or the ends of the scale's line.
      role={hasButtons ? 'group' : 'img'}
      aria-label={
        calibration
          ? m.picture_preview_calibrate_alt()
          : m.picture_preview_alt()
      }
      aria-describedby={props.hintId}
      tabIndex={0}
      className={cn(
        'focus-visible:ring-ring max-h-[70vh] w-full touch-none rounded-md outline-none select-none focus-visible:ring-2',
        calibration
          ? 'cursor-crosshair'
          : turning.hovered !== null
            ? 'cursor-pointer'
            : 'cursor-grab active:cursor-grabbing',
      )}
      {...gestures}
      onPointerMove={(event) => {
        gestures.onPointerMove(event)
        turning.hover(event)
      }}
      onPointerLeave={turning.leave}
    >
      {show !== 'draft' && (
        <image
          href={sheet.url}
          width={sheet.width}
          height={sheet.height}
          opacity={show === 'both' ? 0.55 : 1}
        />
      )}
      {shapes && (
        <g data-testid="draft-shapes">
          <DraftRooms
            shapes={shapes}
            pointedRoom={props.pointedRoom}
            unit={unit}
          />
          {doors.map((door) => (
            <DraftDoorShape
              key={door.index}
              door={door}
              unit={unit}
              isHovered={turning.hovered === door.index}
              onTurn={onTurnDoor && (() => onTurnDoor(door.index))}
              onFocus={() => zoom.reveal(door.a, door.b)}
            />
          ))}
          <DraftRoomNames rooms={shapes.rooms} unit={unit} />
        </g>
      )}
      {calibration && (
        <CalibrationLineShape
          calibration={calibration}
          sheet={sheet}
          unit={unit}
          toSheet={toSheet}
        />
      )}
    </svg>
  )
}
