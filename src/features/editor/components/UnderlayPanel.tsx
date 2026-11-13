import { useId, useRef, useState } from 'react'
import { ImagePlus, Ruler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { formatLength, mToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor } from '../state/EditorStoreProvider'
import { UNDERLAY_IMAGE_TYPES } from '../underlay/imageStore'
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
  const opacityId = useId()
  const lockId = useId()

  const underlay = useEditor((state) => state.plan.underlay)
  const image = useEditor((state) => state.underlayImage)
  const error = useEditor((state) => state.underlayError)
  const tool = useEditor((state) => state.tool)
  const addUnderlayFile = useEditor((state) => state.addUnderlayFile)
  const removeUnderlay = useEditor((state) => state.removeUnderlay)
  const setUnderlayOpacity = useEditor((state) => state.setUnderlayOpacity)
  const setUnderlayLocked = useEditor((state) => state.setUnderlayLocked)
  const setTool = useEditor((state) => state.setTool)

  const hasImage = underlay !== undefined && image !== null
  const pickFile = () => fileInputRef.current?.click()

  return (
    <section
      aria-labelledby={titleId}
      className="bg-card shrink-0 flex flex-col gap-2 rounded-xl border p-2 shadow-sm"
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

      {hasImage ? (
        <div className="flex flex-col gap-3 px-2 pb-1">
          <div>
            <p className="truncate text-sm font-medium" title={image.name}>
              {image.name}
            </p>
            <WidthField
              key={image.id}
              widthMm={image.width * underlay.mmPerPixel}
            />
          </div>

          <Button
            variant={tool === 'calibrate' ? 'default' : 'secondary'}
            size="sm"
            aria-pressed={tool === 'calibrate'}
            onClick={() => {
              setTool(tool === 'calibrate' ? 'select' : 'calibrate')
              focusEditorCanvas()
            }}
          >
            <Ruler />
            {m.editor_underlay_calibrate()}
          </Button>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor={opacityId} className="text-xs font-normal">
                {m.editor_underlay_opacity()}
              </Label>
              <span className="text-muted-foreground text-xs tabular-nums">
                {Math.round(underlay.opacity * 100)}%
              </span>
            </div>
            <input
              id={opacityId}
              type="range"
              aria-valuetext={`${Math.round(underlay.opacity * 100)}%`}
              min={10}
              max={100}
              step={5}
              value={Math.round(underlay.opacity * 100)}
              className="accent-primary w-full"
              onChange={(event) =>
                setUnderlayOpacity(Number(event.currentTarget.value) / 100)
              }
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={lockId} className="text-xs font-normal">
              {m.editor_underlay_locked()}
            </Label>
            <Switch
              id={lockId}
              checked={underlay.locked}
              onCheckedChange={setUnderlayLocked}
            />
          </div>

          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="flex-1"
              onClick={pickFile}
            >
              {m.editor_underlay_replace()}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-1"
              onClick={() => void removeUnderlay().then(focusEditorCanvas)}
            >
              {m.editor_underlay_remove()}
            </Button>
          </div>
        </div>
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

/**
 * The real width of the whole image, editable. Typing it sets the scale:
 * a way to calibrate without marking points, and the only one that works from the keyboard.
 */
function WidthField({ widthMm }: { widthMm: number }) {
  const inputId = useId()
  const errorId = useId()
  const setUnderlayWidth = useEditor((state) => state.setUnderlayWidth)
  const currentText = formatLength(widthMm, { unit: 'm', locale: getLocale() })
  const [text, setText] = useState(currentText)
  const [isInvalid, setIsInvalid] = useState(false)
  // When the scale changes (here or by marking a line), show the new width.
  const [shownWidthMm, setShownWidthMm] = useState(widthMm)
  if (shownWidthMm !== widthMm) {
    setShownWidthMm(widthMm)
    setText(currentText)
    setIsInvalid(false)
  }

  const commit = () => {
    if (text === currentText) return
    const metres = Number(text.trim().replace(',', '.'))
    const isNumber = /^\d+(?:[.,]\d+)?$/.test(text.trim())
    setIsInvalid(!isNumber || !setUnderlayWidth(mToMm(metres)))
  }

  return (
    <div className="mt-1.5 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId} className="text-xs font-normal">
          {m.editor_underlay_width_label()}
        </Label>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          data-testid="underlay-width"
          value={text}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
          className="border-input focus-visible:ring-ring aria-invalid:border-destructive h-7 w-16 rounded-md border px-1.5 text-right text-xs tabular-nums outline-none focus-visible:ring-2"
          onChange={(event) => {
            setText(event.currentTarget.value)
            setIsInvalid(false)
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
        />
      </div>
      {isInvalid && (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {m.editor_underlay_width_invalid()}
        </p>
      )}
    </div>
  )
}
