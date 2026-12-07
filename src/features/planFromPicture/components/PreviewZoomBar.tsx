import { Minus, Plus, ScanSearch } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { PreviewZoom } from '../usePreviewZoom'

/** Zoom in, zoom out, and back to the draft: the buttons beside the switch over the preview. */
export function PreviewZoomBar(props: { zoom: PreviewZoom }) {
  const { zoom } = props
  return (
    <div
      role="group"
      aria-label={m.picture_zoom()}
      className="bg-background inline-flex items-center gap-0.5 rounded-lg border p-0.5"
    >
      {(
        [
          [m.picture_zoom_out(), Minus, zoom.zoomOut],
          [m.picture_zoom_in(), Plus, zoom.zoomIn],
          [m.picture_zoom_fit(), ScanSearch, zoom.fit],
        ] as const
      ).map(([label, Icon, action]) => (
        <Button
          key={label}
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          title={label}
          onClick={action}
        >
          <Icon />
        </Button>
      ))}
    </div>
  )
}
