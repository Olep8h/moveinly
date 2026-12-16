import { mmToPx } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { useLengthEntry } from './useLengthEntry'
import type { OpenDraft } from './openDraft'

/** A small field beside the pointer, with the first digit in it already. */
export function LengthEntryField(props: { digit: string; draft: OpenDraft }) {
  const { shape, end } = props.draft
  const viewport = useEditor((state) => state.viewport)
  const entry = useLengthEntry(props.digit)
  const at = mmToPx(end, viewport)
  const isRect = shape === 'rect'
  return (
    <div
      className="absolute flex flex-col items-start"
      style={{ left: at.x + 14, top: at.y + 12 }}
    >
      <span className="bg-card flex items-center gap-1 rounded-sm border px-1.5 py-1 shadow-md">
        <input
          // It takes over from the key that opened it.
          autoFocus
          type="text"
          inputMode="decimal"
          data-testid="length-entry"
          aria-label={
            isRect ? m.draw_entry_label_rect() : m.draw_entry_label_line()
          }
          aria-invalid={entry.isInvalid}
          aria-describedby={entry.isInvalid ? 'length-entry-error' : undefined}
          value={entry.text}
          className="focus-visible:ring-ring aria-invalid:ring-destructive w-20 rounded-xs px-1 text-right text-sm tabular-nums outline-none focus-visible:ring-2 aria-invalid:ring-2"
          onChange={(event) => entry.type(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== 'Escape') return
            // Neither must also act on the plan.
            event.preventDefault()
            event.stopPropagation()
            if (event.key === 'Enter') entry.submit()
            else entry.cancel()
          }}
          onBlur={entry.close}
        />
        <span className="text-muted-foreground text-xs">cm</span>
      </span>
      {entry.isInvalid && (
        <span
          id="length-entry-error"
          role="alert"
          className="bg-card text-destructive mt-1 w-52 rounded-sm border px-2 py-1 text-xs shadow-sm"
        >
          {isRect ? m.draw_entry_invalid_rect() : m.draw_entry_invalid_line()}
        </span>
      )}
    </div>
  )
}
