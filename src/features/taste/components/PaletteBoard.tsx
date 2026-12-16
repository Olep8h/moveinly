import { PALETTE_BOARDS } from '#/domain'
import { paletteName } from '../names'
import { CHOICE_CLASS } from './choiceClass'
import type { PaletteId } from '#/domain'

/** A palette as a board of five colours, walls to accent: a checkbox whose label is its name. */
export function PaletteBoard(props: {
  palette: PaletteId
  isPicked: boolean
  onToggle: () => void
}) {
  return (
    <label className={CHOICE_CLASS}>
      <span aria-hidden="true" className="flex h-20 sm:h-24">
        {PALETTE_BOARDS[props.palette].map((colour, index) => (
          <span
            key={colour}
            // The first, the walls, takes the most room, as in a flat.
            className={index === 0 ? 'flex-[2]' : 'flex-1'}
            style={{ backgroundColor: colour }}
          />
        ))}
      </span>
      <span className="flex items-center justify-between gap-3 border-t px-3 py-2.5 text-sm font-medium">
        {paletteName(props.palette)}
        <input
          type="checkbox"
          checked={props.isPicked}
          onChange={props.onToggle}
          className="accent-primary size-5 cursor-pointer"
        />
      </span>
    </label>
  )
}
