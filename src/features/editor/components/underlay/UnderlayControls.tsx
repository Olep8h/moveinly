import { useId } from 'react'
import { Ruler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Label } from '#/components/ui/label'
import { Switch } from '#/components/ui/switch'
import { visibleUnderlayWidth } from '#/domain'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../../canvas/focus'
import { useEditor } from '../../state/EditorStoreProvider'
import { UnderlayWholeSheet } from './UnderlayWholeSheet'
import { UnderlayWidthField } from './UnderlayWidthField'
import type { Underlay } from '#/domain'
import type { StoredImage } from '../../underlay/imageStore'

/**
 * What can be done with the plan image that is there: set its scale, fade it, lock it, show it whole
 * or only around the plan, replace or remove it.
 */
export function UnderlayControls(props: {
  underlay: Underlay
  image: StoredImage
  onReplace: () => void
}) {
  const { underlay, image } = props
  const opacityId = useId()
  const lockId = useId()
  const tool = useEditor((state) => state.tool)
  const removeUnderlay = useEditor((state) => state.removeUnderlay)
  const setUnderlayOpacity = useEditor((state) => state.setUnderlayOpacity)
  const setUnderlayLocked = useEditor((state) => state.setUnderlayLocked)
  const setTool = useEditor((state) => state.setTool)
  const pickFile = props.onReplace

  return (
    <div className="flex flex-col gap-3 px-2 pb-1">
      <div>
        <p className="truncate text-sm font-medium" title={image.name}>
          {image.name}
        </p>
        <UnderlayWidthField
          key={image.id}
          widthMm={visibleUnderlayWidth(underlay, image)}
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

      <UnderlayWholeSheet />

      <div className="flex gap-1">
        <Button variant="ghost" size="sm" className="flex-1" onClick={pickFile}>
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
  )
}
