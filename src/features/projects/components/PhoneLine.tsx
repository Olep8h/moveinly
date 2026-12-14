import { Laptop, Send, Upload, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useIsPhoneLayout } from '#/features/editor/phone/EditorLayoutContext'
import { useVisitFlag } from '#/features/editor/components/useVisitFlag'
import { PANEL_FLAGS } from '#/features/editor/components/visitFlags'
import { m } from '#/paraglide/messages'
import { useShareProject } from '../useShareProject'
import { PhoneLineNote } from './PhoneLineNote'

/**
 * A phone's line over the plan (answer 5): the full editor is easier on a computer or a tablet,
 * with "Send link" to the project for the same account, or, while the project is only in this
 * browser, "Save to your account" first. Closed, it stays away for the visit. Nothing on a
 * larger screen.
 */
export function PhoneLine(props: {
  projectId: string
  ownerId: string
  name: string
}) {
  const isPhone = useIsPhoneLayout()
  const [isClosed, setIsClosed] = useVisitFlag(
    PANEL_FLAGS.phoneLineClosed,
    false,
  )
  if (!isPhone || isClosed) return null
  return <PhoneLineBar {...props} onClose={() => setIsClosed(true)} />
}

function PhoneLineBar(props: {
  projectId: string
  ownerId: string
  name: string
  onClose: () => void
}) {
  const share = useShareProject(props)
  const isSaving = share.note?.kind === 'saving'
  return (
    <section
      aria-label={m.editor_phone_line_label()}
      data-testid="phone-line"
      className="bg-secondary/60 shrink-0 border-b px-3 py-1.5 text-sm"
    >
      <div className="flex items-start gap-2">
        <Laptop
          className="text-muted-foreground mt-1.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {/* The button goes under the words when they need the width. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <p className="min-w-40 flex-1 py-1 leading-snug text-pretty">
            {share.choice === 'save-first'
              ? m.editor_phone_save_first()
              : m.editor_phone_line()}
          </p>
          {share.choice === 'link' && (
            <Button
              variant="outline"
              size="sm"
              className="bg-card ml-auto shrink-0"
              onClick={() => void share.sendLink()}
            >
              <Send />
              {m.editor_phone_send_link()}
            </Button>
          )}
          {share.choice === 'save-first' && (
            <Button
              variant="outline"
              size="sm"
              className="bg-card ml-auto shrink-0"
              aria-disabled={isSaving || undefined}
              onClick={() => {
                if (!isSaving) void share.saveToAccount()
              }}
            >
              <Upload />
              {m.editor_phone_save_to_account()}
            </Button>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mr-1 shrink-0"
          aria-label={m.editor_phone_line_close()}
          title={m.editor_phone_line_close()}
          onClick={props.onClose}
        >
          <X />
        </Button>
      </div>
      <PhoneLineNote note={share.note} />
    </section>
  )
}
