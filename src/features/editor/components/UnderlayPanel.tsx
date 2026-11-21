import { useId, useRef } from 'react'
import { ImagePlus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { UNDERLAY_IMAGE_TYPES } from '../underlay/imageStore'
import { UnderlayControls } from './underlay/UnderlayControls'
import type { ImageRejection } from '../underlay/imageStore'

const ERROR_TEXT: Record<ImageRejection, () => string> = {
  'unsupported-type': m.editor_underlay_error_type,
  'too-large': m.editor_underlay_error_size,
  unreadable: m.editor_underlay_error_unreadable,
  'not-stored': m.editor_underlay_error_storage,
  'not-shown': m.editor_underlay_error_not_shown,
}

/** The plan image to trace: add it, set its scale, adjust how it shows, remove it. */
export function UnderlayPanel() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const underlay = useEditor((state) => state.plan.underlay)
  const image = useEditor((state) => state.underlayImage)
  const error = useEditor((state) => state.underlayError)
  const addUnderlayFile = useEditor((state) => state.addUnderlayFile)
  const pickFile = () => fileInputRef.current?.click()

  return (
    <section
      aria-labelledby={titleId}
      className="bg-card flex shrink-0 flex-col gap-2 rounded-xl border p-2 shadow-sm"
    >
      <h2
        id={titleId}
        className="text-muted-foreground px-2 pt-1 text-xs font-medium"
      >
        {m.editor_underlay_title()}
      </h2>
      <input
        ref={fileInputRef}
        type="file"
        accept={UNDERLAY_IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="underlay-file-input"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          // Reset, so picking the same file again still fires a change.
          event.currentTarget.value = ''
          // The button that opened the picker may be replaced by the image controls: keep the focus in the editor.
          if (file) void addUnderlayFile(file).then(focusEditorCanvas)
        }}
      />

      {underlay !== undefined && image !== null ? (
        <UnderlayControls
          underlay={underlay}
          image={image}
          onReplace={pickFile}
        />
      ) : (
        <div className="flex flex-col gap-2 px-2 pb-1">
          <Button variant="secondary" size="sm" onClick={pickFile}>
            <ImagePlus />
            {m.editor_underlay_add()}
          </Button>
          <p className="text-muted-foreground text-xs text-pretty">
            {m.editor_underlay_add_help()}
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-destructive px-2 pb-1 text-xs">
          {ERROR_TEXT[error]()}
        </p>
      )}
    </section>
  )
}
