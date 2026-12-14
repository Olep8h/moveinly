import { useRef } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { labelPoint } from '../draftView'
import { viewBoxAttr } from '../previewFrame'
import { usePreviewGestures } from '../usePreviewGestures'
import { useScreenPixel } from '../useScreenPixel'
import { CalibrationLineShape } from './CalibrationLineShape'
import type { Point } from '#/domain'
import type { DraftShapes } from '../draftView'
import type { SheetPicture } from '../flow'
import type { ShowMode } from '../useDraftCheck'
import type { CalibrationLineState } from '../useCalibrationLine'
import type { PreviewZoom } from '../usePreviewZoom'

const path = (points: readonly Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') + ' Z'

/**
 * The draft drawn over the sheet it was read from, in the sheet's pixels: rooms, their walls,
 * doors and windows, the names; the part of the sheet `zoom` shows. While the scale is being
 * set, a click marks the known length (a drag only moves the view).
 */
export function DraftPreview(props: {
  sheet: SheetPicture
  shapes: DraftShapes | null
  show: ShowMode
  pointedRoom: string | null
  calibration: CalibrationLineState | null
  zoom: PreviewZoom
  /** The text that says how to move about the figure. */
  hintId: string
}) {
  const svg = useRef<SVGSVGElement>(null)
  const { sheet, shapes, show, zoom, calibration } = props
  // Lines and names keep their size on the screen as the view zooms: a unit is 2.5 pixels.
  const unit = useScreenPixel(svg, zoom.view) * 2.5
  const toSheet = (clientX: number, clientY: number): Point | null => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return null
    const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    return {
      x: Math.min(sheet.width, Math.max(0, Math.round(p.x))),
      y: Math.min(sheet.height, Math.max(0, Math.round(p.y))),
    }
  }
  const gestures = usePreviewGestures(
    svg,
    zoom,
    calibration
      ? (client) => {
          const at = toSheet(client.x, client.y)
          if (at) calibration.click(at)
        }
      : null,
  )
  return (
    <svg
      ref={svg}
      viewBox={viewBoxAttr(zoom.view)}
      data-testid="draft-preview"
      // A group while the scale is set: the line's ends inside it are buttons.
      role={calibration ? 'group' : 'img'}
      aria-label={
        calibration
          ? m.picture_preview_calibrate_alt()
          : m.picture_preview_alt()
      }
      aria-describedby={props.hintId}
      tabIndex={0}
      className={cn(
        'focus-visible:ring-ring max-h-[70vh] w-full touch-none rounded-md outline-none select-none focus-visible:ring-2',
        calibration ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing',
      )}
      {...gestures}
    >
      {show !== 'draft' && (
        <image
          href={sheet.url}
          width={sheet.width}
          height={sheet.height}
          opacity={show === 'both' ? 0.55 : 1}
        />
      )}
      {show !== 'picture' && shapes && (
        <g data-testid="draft-shapes">
          {shapes.rooms.map((room) => (
            <g key={room.id}>
              <path
                d={path(room.floor)}
                fill={
                  props.pointedRoom === room.name
                    ? 'rgb(154 88 0 / 0.25)'
                    : room.outdoor
                      ? 'rgb(0 102 192 / 0.05)'
                      : 'rgb(0 102 192 / 0.12)'
                }
                stroke="#0066c0"
                strokeWidth={unit * 0.6}
                strokeDasharray={
                  room.outdoor ? `${unit * 2} ${unit * 1.5}` : undefined
                }
              />
              {room.walls.map((wall, i) => (
                <path key={i} d={path(wall)} fill="rgb(17 17 17 / 0.75)" />
              ))}
            </g>
          ))}
          {shapes.openings.map((opening) => (
            <line
              key={opening.id}
              x1={opening.a.x}
              y1={opening.a.y}
              x2={opening.b.x}
              y2={opening.b.y}
              stroke={opening.type === 'window' ? '#0066c0' : '#ffffff'}
              strokeWidth={unit * 1.6}
              strokeLinecap="butt"
            />
          ))}
          {shapes.rooms.map((room) => {
            const at = labelPoint(room.floor)
            return (
              <text
                key={room.id}
                x={at.x}
                y={at.y}
                textAnchor="middle"
                fontSize={unit * 5}
                fontWeight={600}
                fill="#111111"
                stroke="#ffffff"
                strokeWidth={unit * 0.8}
                paintOrder="stroke"
              >
                {room.name}
              </text>
            )
          })}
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
