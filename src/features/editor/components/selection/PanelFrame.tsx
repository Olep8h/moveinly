import { m } from '#/paraglide/messages'
import { useSelectionLock } from '../../hooks/useSelectionLock'
import { SelectionActions } from './SelectionActions'
import type { ReactNode } from 'react'

/** The card of what is selected: its kind and its actions on the title line, then its fields. */
export function PanelFrame(props: { title: string; children: ReactNode }) {
  const lock = useSelectionLock()
  return (
    <section
      aria-labelledby="selection-panel-title"
      className="bg-card flex shrink-0 flex-col gap-2 rounded-xl border p-2 shadow-sm"
    >
      <div className="flex items-center justify-between gap-1">
        <h2
          id="selection-panel-title"
          className="text-muted-foreground px-2 py-1 text-xs font-medium"
        >
          {props.title}
        </h2>
        <SelectionActions />
      </div>
      <div className="flex flex-col gap-2 px-2 pb-1">{props.children}</div>
      {lock.isHeldByHost && (
        <p className="text-muted-foreground px-2 pb-1 text-xs text-pretty">
          {m.editor_locked_by_host()}
        </p>
      )}
    </section>
  )
}
