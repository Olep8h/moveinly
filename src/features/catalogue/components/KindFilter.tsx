import { kindFilterFor } from '#/domain'
import {
  kindChoiceFor,
  kindFilterLegend,
  kindFilterOptions,
  optionLabel,
} from '../kindChoice'
import { FilterToggle } from './FilterToggle'
import type { MattressWidth, WidthBand } from '#/domain'
import type { FinderChoice } from '../finderChoice'
import type { KindChoice } from '../kindChoice'

const CLEAR: KindChoice = {
  minSeats: undefined,
  mattressWidth: undefined,
  widthBand: undefined,
}

/**
 * The kind's own filter (seats, a mattress width, a width band): one value at a time, and
 * pressing the one that is on clears it. Nothing for a kind without one.
 */
export function KindFilter(props: {
  kind: string
  choice: FinderChoice
  onChange: (patch: Partial<FinderChoice>) => void
}) {
  const id = kindFilterFor(props.kind)
  if (id === null) return null
  const current = kindChoiceFor(props.choice, props.kind)
  const value =
    current.minSeats ?? current.mattressWidth ?? current.widthBand ?? null
  const patchOf = (option: number | string): Partial<FinderChoice> => {
    if (option === value) return CLEAR
    if (id === 'mattress')
      return { ...CLEAR, mattressWidth: option as MattressWidth }
    if (id === 'wardrobe-width')
      return { ...CLEAR, widthBand: option as WidthBand }
    return { ...CLEAR, minSeats: option as number }
  }
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium">
        {kindFilterLegend(id)}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {kindFilterOptions(id).map((option) => (
          <FilterToggle
            key={option}
            isOn={option === value}
            label={optionLabel(id, option)}
            onToggle={() => props.onChange(patchOf(option))}
          />
        ))}
      </div>
    </fieldset>
  )
}
