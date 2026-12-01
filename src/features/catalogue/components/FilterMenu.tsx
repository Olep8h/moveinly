import { useId } from 'react'
import { Input } from '#/components/ui/input'
import { Switch } from '#/components/ui/switch'
import { MATERIAL_IDS, PALETTE_IDS, currencyExponent } from '#/domain'
import { materialName, paletteName } from '#/features/taste/names'
import { m } from '#/paraglide/messages'
import { cn } from '#/lib/utils'
import { FilterToggle } from './FilterToggle'
import { KindFilter } from './KindFilter'
import type { FinderChoice } from '../finderChoice'

/** A whole amount typed in the currency, in its smallest unit; undefined when empty or not a price. */
function minorOf(text: string, exponent: number): number | undefined {
  if (text.trim() === '') return undefined
  const value = Number(text)
  return Number.isFinite(value) && value >= 0
    ? Math.round(value * 10 ** exponent)
    : undefined
}

const toggled = <T,>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

/**
 * The filters: price, colour, material, in stock, then the kind's own one (seats, a mattress, a
 * width). Each change reaches the search a moment later.
 */
export function FilterMenu(props: {
  id: string
  choice: FinderChoice
  currency: string
  /** The kind searched: its own filter comes last. */
  kind: string
  onChange: (patch: Partial<FinderChoice>) => void
  className?: string
}) {
  const { choice, currency, onChange } = props
  const exponent = currencyExponent(currency)
  const major = (minor: number | undefined) =>
    minor === undefined ? '' : String(minor / 10 ** exponent)
  const stockId = useId()
  return (
    <div
      id={props.id}
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-3',
        props.className,
      )}
    >
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-medium">
          {m.catalogue_filter_price()}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={m.catalogue_filter_price_from({ currency })}
            placeholder={m.catalogue_filter_price_from({ currency })}
            value={major(choice.minPrice)}
            onChange={(event) =>
              onChange({ minPrice: minorOf(event.target.value, exponent) })
            }
          />
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={m.catalogue_filter_price_to({ currency })}
            placeholder={m.catalogue_filter_price_to({ currency })}
            value={major(choice.maxPrice)}
            onChange={(event) =>
              onChange({ maxPrice: minorOf(event.target.value, exponent) })
            }
          />
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium">
          {m.catalogue_filter_colour()}
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {PALETTE_IDS.map((id) => (
            <FilterToggle
              key={id}
              isOn={choice.palettes.includes(id)}
              label={paletteName(id)}
              onToggle={() =>
                onChange({ palettes: toggled(choice.palettes, id) })
              }
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium">
          {m.catalogue_filter_material()}
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {MATERIAL_IDS.map((id) => (
            <FilterToggle
              key={id}
              isOn={choice.materials.includes(id)}
              label={materialName(id)}
              onToggle={() =>
                onChange({ materials: toggled(choice.materials, id) })
              }
            />
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-2">
        <Switch
          id={stockId}
          checked={choice.inStock}
          onCheckedChange={(inStock) => onChange({ inStock })}
        />
        <label htmlFor={stockId} className="text-xs">
          {m.catalogue_filter_in_stock()}
        </label>
      </div>
      <KindFilter kind={props.kind} choice={choice} onChange={onChange} />
    </div>
  )
}
