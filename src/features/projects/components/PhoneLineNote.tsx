import { m } from '#/paraglide/messages'
import type { ShareNote } from '../useShareProject'

const SAVE_FAILED = {
  offline: m.editor_phone_save_offline,
  problem: m.editor_phone_save_problem,
  conflict: m.editor_phone_save_conflict,
} as const

/** What the phone's line says after "Save to your account" or "Send link"; always mounted (a live region). */
export function PhoneLineNote({ note }: { note: ShareNote | null }) {
  return (
    <div role="status" className={note === null ? 'sr-only' : 'pt-1 pl-6'}>
      {note?.kind === 'saving' && m.editor_phone_saving()}
      {note?.kind === 'saved' && m.editor_phone_saved()}
      {note?.kind === 'save-failed' && (
        <span className="text-destructive">{SAVE_FAILED[note.reason]()}</span>
      )}
      {note?.kind === 'copied' && m.editor_phone_link_copied()}
      {note?.kind === 'show' && (
        <>
          {m.editor_phone_link_shown()}{' '}
          <input
            readOnly
            value={note.url}
            aria-label={m.editor_phone_send_link()}
            className="border-input bg-card mt-1 w-full rounded-md border px-2 py-1 text-base"
            onFocus={(event) => event.currentTarget.select()}
          />
        </>
      )}
    </div>
  )
}
