import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { CropFrame } from '../components/CropFrame'
import { SheetPicture } from '../components/SheetPicture'
import { StepBar } from '../components/StepBar'
import { fitViewport } from '../layout/views'
import {
  EASE,
  mix,
  msAt,
  progress,
  speedFor,
  springFrom,
  SPRING,
} from '../motion/time'
import { SHEET, SHEET_CROP } from '../plan/sheet'
import { COLORS, FLOAT_SHADOW } from '../theme'
import { SceneCaption } from './SceneCaption'
import type { MmBox } from '../layout/views'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 75
const ZONE = { x: 150, y: 540, width: 720, height: 940 }
const T = {
  slide: 0,
  finder: 650,
  flash: 950,
  prepare: 1250,
  snap: 1550,
} as const

/** Plan millimetres of the sheet to frame pixels. */
const SHEET_VIEW = fitViewport(SHEET, ZONE)
const toPx = (box: MmBox) => ({
  x: box.minX * SHEET_VIEW.scale + SHEET_VIEW.offsetX,
  y: box.minY * SHEET_VIEW.scale + SHEET_VIEW.offsetY,
  width: (box.maxX - box.minX) * SHEET_VIEW.scale,
  height: (box.maxY - box.minY) * SHEET_VIEW.scale,
})

/**
 * "Take a photo of it": a developer's printed plan slides in, a phone's viewfinder frames it and
 * takes the picture; then the app's prepare step crops it to the plan.
 */
export function BrochureScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const ms = msAt(
    frame,
    speedFor(NOMINAL_FRAMES, props.placed.scene.durationInFrames),
  )
  const sheet = toPx(SHEET)
  const slide = springFrom(ms, T.slide, SPRING.land)
  const finder =
    progress(ms, T.finder, 220, EASE.enter) * (1 - progress(ms, T.prepare, 200))
  const flash =
    progress(ms, T.flash, 60) * (1 - progress(ms, T.flash + 60, 300, EASE.move))
  const prepare = progress(ms, T.prepare, 260, EASE.enter)
  const snap = Math.min(1, springFrom(ms, T.snap, SPRING.settle))
  const crop = toPx({
    minX: mix(SHEET.minX, SHEET_CROP.minX, snap),
    minY: mix(SHEET.minY, SHEET_CROP.minY, snap),
    maxX: mix(SHEET.maxX, SHEET_CROP.maxX, snap),
    maxY: mix(SHEET.maxY, SHEET_CROP.maxY, snap),
  })
  const bracket = 70
  const pad = 26
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: sheet.x,
          top: sheet.y,
          translate: `${(1 - slide) * 260}px ${(1 - slide) * 900}px`,
          rotate: `${(1 - slide) * -14}deg`,
          boxShadow: FLOAT_SHADOW,
        }}
      >
        <SheetPicture
          locale={props.locale}
          area={SHEET}
          width={sheet.width}
          height={sheet.height}
        />
      </div>
      {finder > 0 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: 'absolute', inset: 0, opacity: finder }}
        >
          {[
            [sheet.x - pad, sheet.y - pad, 1, 1],
            [sheet.x + sheet.width + pad, sheet.y - pad, -1, 1],
            [sheet.x + sheet.width + pad, sheet.y + sheet.height + pad, -1, -1],
            [sheet.x - pad, sheet.y + sheet.height + pad, 1, -1],
          ].map(([x, y, dx, dy]) => (
            <path
              key={`${x},${y}`}
              d={`M${x} ${y + dy * bracket}V${y}H${x + dx * bracket}`}
              fill="none"
              stroke={COLORS.ink}
              strokeWidth={8}
            />
          ))}
        </svg>
      )}
      {prepare > 0 && <CropFrame picture={sheet} box={crop} shown={prepare} />}
      {flash > 0 && (
        <AbsoluteFill
          style={{ backgroundColor: '#ffffff', opacity: flash * 0.9 }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 400,
          opacity: prepare,
          translate: `0 ${(1 - prepare) * 20}px`,
        }}
      >
        <StepBar locale={props.locale} current={1} />
      </div>
      <SceneCaption {...props} />
    </>
  )
}
