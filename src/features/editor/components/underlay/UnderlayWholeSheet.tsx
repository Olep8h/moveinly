import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { useUnderlayWholeSheet } from './useUnderlayWholeSheet'

/**
 * "Show the whole sheet": checked, the plan image is shown whole; unchecked, only the part around
 * the rooms (a draft's sheet comes so). Says why it cannot be unchecked while nothing is drawn.
 */
export function UnderlayWholeSheet() {
  const checkboxId = useId()
  const reasonId = useId()
  const { isWhole, canChange, setWhole } = useUnderlayWholeSheet()

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          checked={isWhole}
          disabled={!canChange}
          aria-describedby={canChange ? undefined : reasonId}
          className="peer accent-primary size-4 shrink-0"
          onChange={(event) => setWhole(event.currentTarget.checked)}
        />
        <Label htmlFor={checkboxId} className="text-xs font-normal">
          {m.editor_underlay_whole_sheet()}
        </Label>
      </div>
      {!canChange && (
        <p id={reasonId} className="text-muted-foreground text-xs text-pretty">
          {m.editor_underlay_whole_sheet_nothing_drawn()}
        </p>
      )}
    </div>
  )
}
