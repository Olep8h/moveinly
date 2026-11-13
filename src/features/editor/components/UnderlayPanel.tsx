import { useId, useRef } from 'react'
import { ImagePlus, Ruler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { formatLength } from '#/domain'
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
      className="bg-card flex flex-col gap-2 rounded-xl border p-2 shadow-sm"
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
          if (file) void addUnderlayFile(file)
        }}
      />

      {hasImage ? (
        <div className="flex flex-col gap-3 px-2 pb-1">
          <div>
            <p className="truncate text-sm font-medium" title={image.name}>
              {image.name}
            </p>
            <p
              className="text-muted-foreground text-xs tabular-nums"
              data-testid="underlay-width"
            >
              {m.editor_underlay_width({
                width: formatLength(image.width * underlay.mmPerPixel, {
                  unit: 'm',
                  locale: getLocale(),
                  withUnit: true,
                }),
              })}
            </p>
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
              onClick={() => void removeUnderlay()}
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
