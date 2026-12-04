import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { NativeSelect } from '#/components/ui/native-select'
import { m } from '#/paraglide/messages'
import { ALIGN_MODES, useItemLineUp } from '../../hooks/useItemLineUp'
import type { AlignMode, Item } from '#/domain'

/** "Line up with": puts a side or the middle of the item on a line with that of another piece. */
export function ItemLineUp({ item }: { item: Item }) {
  const lineUp = useItemLineUp(item)
  const otherId = useId()
  if (lineUp.others.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={otherId} className="text-xs">
        {m.editor_align_with()}
      </label>
      <NativeSelect
        id={otherId}
        data-testid="align-with-item"
        value={lineUp.otherId}
        density="compact"
        onChange={(event) => lineUp.setOtherId(event.currentTarget.value)}
      >
        <option value="">{m.editor_align_with_none()}</option>
        {lineUp.others.map((other) => (
          <option key={other.id} value={other.id}>
            {other.name || m.editor_item_unnamed()}
          </option>
        ))}
      </NativeSelect>
      {lineUp.otherId !== '' && (
        <div className="flex gap-1">
          <NativeSelect
            aria-label={m.editor_align_mode_label()}
            data-testid="align-with-mode"
            value={lineUp.mode}
            density="compact"
            className="flex-1"
            onChange={(event) =>
              lineUp.setMode(event.currentTarget.value as AlignMode)
            }
          >
            {ALIGN_MODES.map(([mode, label]) => (
              <option key={mode} value={mode}>
                {label()}
              </option>
            ))}
          </NativeSelect>
          <Button
            variant="secondary"
            size="sm"
            data-testid="align-with-apply"
            onClick={() => lineUp.lineUp()}
          >
            {m.editor_align_apply()}
          </Button>
        </div>
      )}
    </div>
  )
}
