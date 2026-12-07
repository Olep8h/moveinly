import { useRef } from 'react'
import { m } from '#/paraglide/messages'
import { labelPoint } from '../draftView'
import { CalibrationLineShape } from './CalibrationLineShape'
import type { Point } from '#/domain'
import type { DraftShapes } from '../draftView'
import type { SheetPicture } from '../flow'
import type { ShowMode } from '../useDraftCheck'
import type { CalibrationLineState } from '../useCalibrationLine'

const path = (points: readonly Point[]) =>
  points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ') + ' Z'

/**
 * The draft drawn over the sheet it was read from, in the sheet's pixels: rooms, their walls,
 * doors and windows, the names. While the scale is being set, clicks mark the known length.
 */
export function DraftPreview(props: {
  sheet: SheetPicture
  shapes: DraftShapes | null
  show: ShowMode
  pointedRoom: string | null
  calibration: CalibrationLineState | null
}) {
  const svg = useRef<SVGSVGElement>(null)
  const { sheet, shapes, show } = props
  const unit = Math.max(sheet.width, sheet.height) / 400
  const toSheet = (clientX: number, clientY: number): Point | null => {
    const matrix = svg.current?.getScreenCTM()
    if (!matrix) return null
    const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse())
    return {
      x: Math.min(sheet.width, Math.max(0, Math.round(p.x))),
      y: Math.min(sheet.height, Math.max(0, Math.round(p.y))),
    }
  }
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${sheet.width} ${sheet.height}`}
      // A group while the scale is set: the line's ends inside it are buttons.
      role={props.calibration ? 'group' : 'img'}
      aria-label={
        props.calibration
          ? m.picture_preview_calibrate_alt()
          : m.picture_preview_alt()
      }
      className={`max-h-[70vh] w-full ${props.calibration ? 'cursor-crosshair' : ''}`}
      onClick={(event) => {
        if (!props.calibration) return
        const at = toSheet(event.clientX, event.clientY)
        if (at) props.calibration.click(at)
      }}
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
                fontSize={unit * 4}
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
      {props.calibration && (
        <CalibrationLineShape
          calibration={props.calibration}
          sheet={sheet}
          unit={unit}
        />
      )}
    </svg>
  )
}
