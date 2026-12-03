import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { currencyMark } from '../proposalText'
import type { RoomBudgetPanelState } from '../useRoomBudgetPanel'

/** "Budget for what is not chosen yet": a number to type and a slider (mockup A). */
export function BudgetField({ panel }: { panel: RoomBudgetPanelState }) {
  const { field, currency } = panel
  const labelId = useId()
  const symbol = currencyMark(currency, getLocale())
  return (
    <div className="flex flex-col gap-1.5">
      <p id={labelId} className="text-muted-foreground text-xs font-medium">
        {m.room_budget_label()}
      </p>
      <div className="flex items-center gap-3">
        <label className="border-input focus-within:ring-ring/50 focus-within:border-ring flex h-9 w-36 shrink-0 items-center gap-1 rounded-md border px-2.5 focus-within:ring-[3px]">
          <span className="sr-only">{m.room_budget_field({ currency })}</span>
          <input
            ref={field.inputRef}
            inputMode="numeric"
            autoComplete="off"
            data-testid="room-budget-amount"
            aria-describedby={labelId}
            value={field.text}
            disabled={field.isDisabled}
            onChange={(event) => field.onTextChange(event.currentTarget.value)}
            onBlur={field.onTextCommit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') field.onTextCommit()
            }}
            className="w-full min-w-0 bg-transparent text-sm font-semibold tabular-nums outline-none"
          />
          <span aria-hidden="true" className="text-muted-foreground text-sm">
            {symbol}
          </span>
        </label>
        <input
          ref={field.rangeRef}
          type="range"
          aria-label={m.room_budget_range()}
          aria-describedby={labelId}
          min={field.range.min}
          max={field.range.max}
          step={field.range.step}
          value={field.range.value}
          onChange={(event) =>
            field.onRangeInput(Number(event.currentTarget.value))
          }
          disabled={field.isDisabled}
          className="accent-primary min-w-0 flex-1"
        />
      </div>
    </div>
  )
}
