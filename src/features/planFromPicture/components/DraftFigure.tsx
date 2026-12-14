import { ByPointer } from '#/components/touch/ByPointer'
import { useId, useState } from 'react'
import { m } from '#/paraglide/messages'
import { usePreviewZoom } from '../usePreviewZoom'
import { doorStateText } from '../doorText'
import { DraftPreview } from './DraftPreview'
import { PreviewZoomBar } from './PreviewZoomBar'
import { ShowSwitch } from './ShowSwitch'
import { TurnDoorHint } from './TurnDoorHint'
import type { SheetPicture } from '../flow'
import type { DraftCheck } from '../useDraftCheck'

/**
 * The draft over the sheet, opened on the draft and not on the whole page: what to show (picture,
 * both, draft), the zoom, and how to move about it. The view stays as it is when the switch moves.
 * A door turned is said in words, for who does not see it turn.
 */
export function DraftFigure(props: {
  sheet: SheetPicture
  check: DraftCheck
  onTurnDoor: (index: number) => void
}) {
  const { check, sheet } = props
  const zoom = usePreviewZoom(sheet, check.frame)
  const hintId = useId()
  const [turned, setTurned] = useState<number | null>(null)
  const turnedDoor = check.doors.find((door) => door.index === turned)
  return (
    <div className="bg-card flex flex-col gap-3 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ShowSwitch value={check.show} onChange={check.setShow} />
        <PreviewZoomBar zoom={zoom} />
      </div>
      <div className="relative">
        <DraftPreview
          sheet={sheet}
          shapes={check.shapes}
          doors={check.doors}
          show={check.show}
          pointedRoom={check.pointedRoom}
          calibration={check.needsScale ? check.calibration : null}
          zoom={zoom}
          onTurnDoor={
            check.needsScale
              ? null
              : (index) => {
                  setTurned(index)
                  props.onTurnDoor(index)
                }
          }
          hintId={hintId}
        />
        {check.showsTurnHint && <TurnDoorHint />}
      </div>
      <p role="status" className="sr-only">
        {turnedDoor ? doorStateText(turnedDoor) : ''}
      </p>
      <p id={hintId} className="text-muted-foreground text-xs text-pretty">
        <ByPointer
          touch={m.picture_zoom_hint_touch()}
          other={m.picture_zoom_hint()}
        />
      </p>
    </div>
  )
}
