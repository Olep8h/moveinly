import { ByPointer } from '#/components/touch/ByPointer'
import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { usePreviewZoom } from '../usePreviewZoom'
import { DraftPreview } from './DraftPreview'
import { PreviewZoomBar } from './PreviewZoomBar'
import { ShowSwitch } from './ShowSwitch'
import type { SheetPicture } from '../flow'
import type { DraftCheck } from '../useDraftCheck'

/**
 * The draft over the sheet, opened on the draft and not on the whole page: what to show (picture,
 * both, draft), the zoom, and how to move about it. The view stays as it is when the switch moves.
 */
export function DraftFigure(props: { sheet: SheetPicture; check: DraftCheck }) {
  const { check, sheet } = props
  const zoom = usePreviewZoom(sheet, check.frame)
  const hintId = useId()
  return (
    <div className="bg-card flex flex-col gap-3 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ShowSwitch value={check.show} onChange={check.setShow} />
        <PreviewZoomBar zoom={zoom} />
      </div>
      <DraftPreview
        sheet={sheet}
        shapes={check.shapes}
        show={check.show}
        pointedRoom={check.pointedRoom}
        calibration={check.needsScale ? check.calibration : null}
        zoom={zoom}
        hintId={hintId}
      />
      <p id={hintId} className="text-muted-foreground text-xs text-pretty">
        <ByPointer
          touch={m.picture_zoom_hint_touch()}
          other={m.picture_zoom_hint()}
        />
      </p>
    </div>
  )
}
