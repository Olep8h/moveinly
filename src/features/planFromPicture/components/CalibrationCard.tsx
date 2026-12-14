import { ByPointer } from '#/components/touch/ByPointer'
import { useId } from 'react'
import { Ruler } from 'lucide-react'
import { CalibrationLengthForm } from '#/components/calibration/CalibrationLengthForm'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { isComplete } from '../calibrationLine'
import type { CalibrationLineState } from '../useCalibrationLine'

/**
 * "Set the scale" before the draft can be used, when the plan has no dimensions: the same two
 * steps as the editor's "Set scale" (mark both ends of a known length, type it), with the
 * keyboard's way: a line placed across the middle whose ends move with the arrow keys.
 */
export function CalibrationCard(props: {
  calibration: CalibrationLineState
  scaleRefused: boolean
}) {
  const { calibration } = props
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="border-primary/40 flex flex-col gap-3 rounded-xl border p-4"
    >
      <h2 id={titleId} className="flex items-center gap-2 font-semibold">
        <Ruler aria-hidden="true" className="text-primary size-4" />
        {m.picture_calib_title()}
      </h2>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.picture_calib_text()}
      </p>
      <ol className="ml-4 flex list-decimal flex-col gap-1.5 text-sm">
        <li>
          <ByPointer
            touch={m.picture_calib_step1_touch()}
            other={m.picture_calib_step1()}
          />
        </li>
        <li>{m.picture_calib_step2()}</li>
      </ol>
      {!isComplete(calibration.line) && (
        <div>
          <Button variant="ghost" size="sm" onClick={calibration.placeMiddle}>
            {m.picture_calib_keyboard()}
          </Button>
        </div>
      )}
      {isComplete(calibration.line) && (
        <CalibrationLengthForm
          text={calibration.text}
          isInvalid={calibration.isInvalid}
          onType={calibration.type}
          onSubmit={calibration.apply}
        >
          <p className="text-muted-foreground text-xs">
            {m.picture_calib_tip()}
          </p>
        </CalibrationLengthForm>
      )}
      {props.scaleRefused && (
        <p role="alert" className="text-destructive text-sm text-pretty">
          {m.picture_calib_refused()}
        </p>
      )}
    </section>
  )
}
