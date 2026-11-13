import { Minus, Plus, ScanSearch } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { pickScaleBar } from '../canvas/grid'
import { useEditor } from '../state/EditorStoreProvider'
import { ShortcutsDialog } from './ShortcutsDialog'

const BUTTON_ZOOM_FACTOR = 1.25

/** Zoom buttons and the scale bar, floating over the canvas. */
export function ViewControls() {
  const scale = useEditor((state) => state.viewport.scale)
  const zoomBy = useEditor((state) => state.zoomBy)
  const resetView = useEditor((state) => state.resetView)

  const bar = pickScaleBar(scale)
  const barLabel = formatLength(bar.lengthMm, {
    unit: bar.lengthMm >= 1000 ? 'm' : 'cm',
    locale: getLocale(),
    withUnit: true,
  })

  return (
    <div className="bg-card absolute bottom-4 left-4 flex items-center gap-1 rounded-xl border p-1 shadow-sm">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={m.editor_zoom_out()}
        title={m.editor_zoom_out()}
        onClick={() => zoomBy(1 / BUTTON_ZOOM_FACTOR)}
      >
        <Minus />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={m.editor_zoom_in()}
        title={m.editor_zoom_in()}
        onClick={() => zoomBy(BUTTON_ZOOM_FACTOR)}
      >
        <Plus />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={m.editor_reset_view()}
        title={m.editor_reset_view()}
        onClick={resetView}
      >
        <ScanSearch />
      </Button>
      <ShortcutsDialog />

      <div
        className="flex flex-col items-start gap-0.5 border-l py-0.5 pr-2 pl-3"
        role="img"
        aria-label={m.editor_scale_bar_label({ length: barLabel })}
      >
        <span
          data-testid="scale-bar-label"
          className="text-foreground/60 text-xs leading-none tabular-nums"
        >
          {barLabel}
        </span>
        <span
          className="border-foreground/60 block h-1.5 border-x border-b"
          style={{ width: bar.lengthPx }}
        />
      </div>
    </div>
  )
}
