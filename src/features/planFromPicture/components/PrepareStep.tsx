import { ByPointer } from '#/components/touch/ByPointer'
import { useId } from 'react'
import {
  Crop as CropIcon,
  LoaderCircle,
  RotateCcw,
  RotateCw,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { isFullCrop, looksSideways, turnedSize } from '../prepare'
import { usePreviewUrl } from '../usePreviewUrl'
import { CropFrame } from './CropFrame'
import { PrivacyNote } from './PrivacyNote'
import { StepHeading } from './StepHeading'
import type { Crop } from '../prepare'
import type { PrepareState } from '../flow'

const megabytes = (bytes: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
    bytes / 1024 / 1024,
  )

/**
 * Step 2: turn the picture upright and crop away what is not this flat, then "Read the plan",
 * which says what it costs; the privacy note stands next to it.
 */
export function PrepareStep(props: {
  focus: boolean
  state: PrepareState
  attemptsLeft: number | null
  isSending: boolean
  onTurn: (by: 1 | -1) => void
  onToggleCrop: () => void
  onCrop: (crop: Crop) => void
  onResetCrop: () => void
  onSend: () => void
  onOtherFile: () => void
  onOtherPage: () => void
}) {
  const { state } = props
  const url = usePreviewUrl(state.picture, state.turns)
  const turned = turnedSize(state.picture, state.turns)
  const privacyId = useId()
  const costId = useId()
  return (
    <div className="motion-safe:animate-screen-in grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="bg-card flex items-center justify-center rounded-xl border p-3">
        {/* The box keeps the picture's own proportions within the width and 70 % of the
            screen's height, so the crop handles sit exactly on the picture. */}
        <div
          data-testid="prepare-frame"
          className="relative max-w-full"
          style={{
            aspectRatio: `${turned.width} / ${turned.height}`,
            width: `min(100%, calc(70vh * ${turned.width} / ${turned.height}))`,
          }}
        >
          {url ? (
            <img
              src={url}
              alt={m.picture_prepare_alt()}
              className="absolute inset-0 size-full object-contain select-none"
              draggable={false}
            />
          ) : (
            <div className="bg-background absolute inset-0 rounded-md" />
          )}
          {state.cropping && (
            <CropFrame crop={state.crop} onCrop={props.onCrop} />
          )}
        </div>
      </div>
      <div className="bg-card flex flex-col gap-4 rounded-xl border p-4">
        <div className="flex flex-col gap-1">
          <StepHeading focus={props.focus}>
            {m.picture_prepare_title()}
          </StepHeading>
          <p className="text-muted-foreground text-sm text-pretty">
            {m.picture_prepare_hint()}
          </p>
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={m.picture_prepare_tools()}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => props.onTurn(-1)}
          >
            <RotateCcw />
            {m.picture_rotate_left()}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => props.onTurn(1)}>
            <RotateCw />
            {m.picture_rotate_right()}
          </Button>
          <Button
            variant={state.cropping ? 'default' : 'secondary'}
            size="sm"
            aria-pressed={state.cropping}
            onClick={props.onToggleCrop}
          >
            <CropIcon />
            {m.picture_crop()}
          </Button>
        </div>
        {state.cropping && (
          <p className="text-muted-foreground text-xs text-pretty">
            <ByPointer
              touch={m.picture_crop_hint_touch()}
              other={m.picture_crop_hint()}
            />
          </p>
        )}
        {!isFullCrop(state.crop) && (
          <div>
            <Button variant="ghost" size="sm" onClick={props.onResetCrop}>
              {m.picture_crop_reset()}
            </Button>
          </div>
        )}
        {/* A quiet hint, not a notice: it is only a guess from the picture's proportions. */}
        {looksSideways(
          state.picture,
          state.turns,
          state.pdf ? 'pdf' : 'photo',
        ) && (
          <p className="text-muted-foreground text-xs text-pretty">
            {m.picture_sideways_hint()}
          </p>
        )}
        <p className="text-muted-foreground truncate text-xs">
          {state.pdf
            ? m.picture_pdf_file({
                name: state.pdf.source.name,
                page: state.pdf.page,
                count: state.pdf.source.pageCount,
              })
            : m.picture_file({
                name: state.picture.name,
                size: megabytes(state.picture.bytes),
              })}
        </p>
        {state.picture.incomplete && (
          <p role="alert" className="text-destructive text-sm text-pretty">
            {m.picture_pdf_incomplete()}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-3 border-t pt-4">
          <PrivacyNote id={privacyId} />
          <p id={costId} className="text-sm font-medium">
            {props.attemptsLeft === null
              ? m.picture_uses_one()
              : m.picture_uses_one_of({ left: props.attemptsLeft })}
          </p>
          <Button
            size="lg"
            disabled={props.isSending || state.picture.incomplete === true}
            aria-describedby={`${costId} ${privacyId}`}
            onClick={props.onSend}
          >
            {props.isSending && (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" />
            )}
            {m.picture_read()}
          </Button>
          <div className="flex flex-wrap gap-2">
            {state.pdf && state.pdf.source.pageCount > 1 && (
              <Button variant="ghost" size="sm" onClick={props.onOtherPage}>
                {m.picture_other_page()}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={props.onOtherFile}>
              {m.picture_other_file()}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
