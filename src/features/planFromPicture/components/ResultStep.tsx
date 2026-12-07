import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { useDraftCheck } from '../useDraftCheck'
import { CalibrationCard } from './CalibrationCard'
import { DraftPreview } from './DraftPreview'
import { DraftWarnings } from './DraftWarnings'
import { NotAPlanStep } from './NotAPlanStep'
import { ResultActions } from './ResultActions'
import { ShowSwitch } from './ShowSwitch'
import { StepHeading } from './StepHeading'
import type { FlowState } from '../flow'
import type { PlanDocument } from '#/domain'

const area = (value: number) =>
  new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(value)

/**
 * Step 4: the draft over the picture, what is worth a look, and the three ways on. Without a
 * scale the person sets it first, and the draft is converted again with it.
 */
export function ResultStep(props: {
  focus: boolean
  state: Extract<FlowState, { step: 'result' }>
  use: { isBusy: boolean; failed: boolean }
  onScale: (mmPerPixel: number) => void
  onUse: (plan: PlanDocument, mmPerPixel: number) => void
  /**
   * With the scale to put the picture at ('guess': not known yet, the editor's first guess);
   * null: an empty plan, without the picture.
   */
  onDrawMyself: (scale: number | 'guess' | null) => void
  onTryAgain: () => void
  onOtherPicture: () => void
}) {
  const check = useDraftCheck(props.state, props.onScale)
  const { result, summary } = check
  if (result.status !== 'ok')
    return (
      <NotAPlanStep
        focus={props.focus}
        kind={result.status}
        attemptsLeft={props.state.attemptsLeft}
        onOtherPicture={props.onOtherPicture}
        onDrawMyself={() => props.onDrawMyself(null)}
      />
    )
  return (
    <div className="motion-safe:animate-screen-in grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="bg-card flex flex-col gap-3 rounded-xl border p-3">
        <ShowSwitch value={check.show} onChange={check.setShow} />
        <DraftPreview
          sheet={props.state.sheet}
          shapes={check.shapes}
          show={check.show}
          pointedRoom={check.pointedRoom}
          calibration={check.needsScale ? check.calibration : null}
        />
      </div>
      <div className="bg-card flex flex-col gap-4 rounded-xl border p-4">
        <div className="flex flex-col gap-1">
          <StepHeading focus={props.focus}>
            {m.picture_result_title()}
          </StepHeading>
          {summary && (
            <p className="text-sm font-medium">
              {m.picture_result_summary({
                rooms: summary.rooms,
                doors: summary.doors + summary.passages,
                windows: summary.windows,
              })}
              {!check.needsScale &&
                ` · ${m.picture_result_area({ indoor: area(summary.indoor) })}`}
              {!check.needsScale &&
                summary.outdoor > 0 &&
                ` + ${m.picture_result_outdoor({ outdoor: area(summary.outdoor) })}`}
            </p>
          )}
          <p className="text-muted-foreground text-sm text-pretty">
            {m.picture_result_hint()}
          </p>
        </div>
        {check.needsScale && (
          <CalibrationCard
            calibration={check.calibration}
            scaleRefused={check.scaleRefused}
          />
        )}
        <DraftWarnings lines={check.lines} onPoint={check.setPointedRoom} />
        <div className="mt-auto">
          <ResultActions
            attemptsLeft={props.state.attemptsLeft}
            needsScale={check.needsScale}
            isBusy={props.use.isBusy}
            failed={props.use.failed}
            onUse={() => props.onUse(result.plan, result.mmPerPixel)}
            onTryAgain={props.onTryAgain}
            onDrawMyself={() =>
              props.onDrawMyself(check.needsScale ? 'guess' : result.mmPerPixel)
            }
          />
        </div>
      </div>
    </div>
  )
}
