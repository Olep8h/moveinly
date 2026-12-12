import { DRAWING, ROOM_NAMES } from '../plan/flat'
import { SHEET } from '../plan/sheet'
import { formatSquareMetres } from '../text/format'
import { message } from '../text/messages'
import { closedPath, openPath } from './svg'
import type { RoomId } from '../plan/twoKk'
import type { Locale } from '../text/messages'

const INK = '#2b2b2b'
const WOOD = '#efe5d6'
const TILES = '#e1e7ea'
const GREY = '#e6e4e0'
const WET: ReadonlyArray<string> = ['bathroom']

/**
 * A printed sales plan of the flat, the way developers draw them: dark walls, coloured floors,
 * capital room names, illustrative furniture in thin lines, a north arrow, a scale bar and the
 * flat's number. Drawn in plan millimetres (`SHEET`); the caller places it.
 */
export function BrochureSheet(props: { locale: Locale }) {
  const t = (key: Parameters<typeof message>[1]) => message(props.locale, key)
  const line = { fill: 'none', stroke: '#9a958e', strokeWidth: 22 }
  const left = SHEET.minX + 700
  return (
    <g>
      <rect
        x={SHEET.minX}
        y={SHEET.minY}
        width={SHEET.maxX - SHEET.minX}
        height={SHEET.maxY - SHEET.minY}
        fill="#fdfcfa"
      />
      <text
        x={left}
        y={SHEET.minY + 1250}
        fontSize={560}
        fontWeight={700}
        fill={INK}
      >
        {t('brochure_title')}
      </text>
      <text
        x={SHEET.maxX - 700}
        y={SHEET.minY + 1250}
        fontSize={420}
        fontWeight={600}
        fill="#8a857e"
        textAnchor="end"
      >
        {t('brochure_floor')}
      </text>
      <text x={left} y={SHEET.minY + 1900} fontSize={330} fill="#6b665f">
        {t('brochure_area')}
      </text>
      <line
        x1={left}
        y1={SHEET.minY + 2300}
        x2={SHEET.maxX - 700}
        y2={SHEET.minY + 2300}
        stroke="#d8d4ce"
        strokeWidth={24}
      />
      {DRAWING.rooms.map((room) => (
        <path
          key={room.id}
          d={closedPath(room.floor)}
          fill={room.isOutdoor ? GREY : WET.includes(room.id) ? TILES : WOOD}
        />
      ))}
      {DRAWING.items.map(({ id, outline }) => (
        <path key={id} d={closedPath(outline)} {...line} />
      ))}
      {DRAWING.rooms.flatMap((room) =>
        room.walls.map((wall, index) => (
          <path
            key={`${room.id}-${index}`}
            d={closedPath(wall.polygon)}
            fill={wall.isRailing ? '#8f8a83' : INK}
          />
        )),
      )}
      {DRAWING.openings.map(({ id, symbol }) => (
        <g key={id}>
          <path d={closedPath(symbol.polygon)} fill="#fdfcfa" />
          {symbol.arc && (
            <path
              d={openPath(symbol.arc)}
              fill="none"
              stroke={INK}
              strokeWidth={18}
            />
          )}
          {symbol.leaf && (
            <path d={openPath(symbol.leaf)} stroke={INK} strokeWidth={40} />
          )}
          {symbol.glass && (
            <path d={openPath(symbol.glass)} stroke={INK} strokeWidth={24} />
          )}
        </g>
      ))}
      {DRAWING.rooms.map((room) => (
        <g key={room.id} fill={INK} textAnchor="middle">
          <text
            x={room.label.x}
            y={room.label.y}
            fontSize={250}
            fontWeight={700}
            letterSpacing={20}
          >
            {message(
              props.locale,
              ROOM_NAMES[room.id as RoomId],
            ).toLocaleUpperCase(props.locale)}
          </text>
          <text x={room.label.x} y={room.label.y + 330} fontSize={250}>
            {formatSquareMetres(room.area, props.locale)}
          </text>
        </g>
      ))}
      <g transform={`translate(${SHEET.maxX - 1100} ${SHEET.maxY - 1500})`}>
        <circle r={420} fill="none" stroke={INK} strokeWidth={24} />
        <path d="M0 -360L150 160L0 60L-150 160Z" fill={INK} />
        <text
          y={-480}
          fontSize={280}
          fontWeight={700}
          textAnchor="middle"
          fill={INK}
        >
          N
        </text>
      </g>
      <g transform={`translate(${left} ${SHEET.maxY - 1350})`} fill={INK}>
        <rect width={1000} height={120} />
        <rect
          x={1000}
          width={1000}
          height={120}
          fill="none"
          stroke={INK}
          strokeWidth={24}
        />
        {['0', '1', '2 m'].map((label, index) => (
          <text
            key={label}
            x={index * 1000}
            y={-120}
            fontSize={240}
            textAnchor="middle"
          >
            {label}
          </text>
        ))}
        <text y={520} fontSize={240} fill="#6b665f">
          {t('brochure_legend')}
        </text>
      </g>
    </g>
  )
}
