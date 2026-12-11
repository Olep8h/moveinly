import { WifiOff } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import {
  announcementOf,
  elapsedText,
  progressLines,
  readingCaptionOf,
} from '../progressView'
import { ProgressList } from './ProgressList'
import { ReadingPicture, captionText } from './ReadingPicture'
import { StepHeading } from './StepHeading'
import type { Announcement, ReadingStage } from '../progressView'
import type { SheetPicture } from '../flow'

function said(announcement: Announcement): string {
  switch (announcement.key) {
    case 'sending':
      return m.picture_p_sending()
    case 'caption':
      return captionText(announcement.caption)
    case 'rooms':
      return m.picture_p_rooms({ count: announcement.count })
    case 'checking':
      return m.picture_p_found({
        rooms: announcement.rooms,
        openings: announcement.openings,
      })
  }
}

/**
 * Step 3: the reading, honestly. What really happened so far, from the server's answers; the
 * time so far; the mark where the attempt starts to count; before it "Cancel (no attempt used)",
 * after it "Stop reading", which still uses the attempt. Over the picture, a caption of what the
 * reading is busy with; a polite live region says each caption and step once.
 */
export function ReadingStep(props: {
  focus: boolean
  stage: ReadingStage
  sheet: SheetPicture | null
  elapsedMs: number
  isOffline: boolean
  onRetryNow: () => void
  onCancel: () => void
  onStop: () => void
}) {
  const lines = progressLines(props.stage)
  const isSending = props.stage.stage === 'sending'
  const caption = readingCaptionOf(props.stage, props.elapsedMs)
  return (
    <div className="motion-safe:animate-screen-in grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="bg-card flex items-center justify-center rounded-xl border p-3">
        <ReadingPicture
          sheet={props.sheet}
          caption={caption}
          isMoving={!isSending && !props.isOffline}
        />
      </div>
      <div className="bg-card flex flex-col gap-4 rounded-xl border p-4">
        <div className="flex items-baseline justify-between gap-2">
          <StepHeading focus={props.focus}>
            {m.picture_reading_title()}
          </StepHeading>
          <span className="text-muted-foreground text-sm tabular-nums">
            <span className="sr-only">{m.picture_elapsed()} </span>
            {elapsedText(props.elapsedMs)}
          </span>
        </div>
        <p className="text-muted-foreground text-sm">
          {m.picture_reading_time()}
        </p>
        <ProgressList before={lines.before} after={lines.after} />
        <p role="status" aria-live="polite" className="sr-only">
          {said(announcementOf(props.stage, props.elapsedMs))}
        </p>
        {props.isOffline && (
          <div
            role="alert"
            className="bg-background flex flex-col gap-2 rounded-lg p-3 text-sm"
          >
            <p className="flex items-center gap-2 font-medium">
              <WifiOff aria-hidden="true" className="size-4" />
              {m.picture_offline_title()}
            </p>
            <p className="text-muted-foreground text-pretty">
              {m.picture_offline_text()}
            </p>
            <div>
              <Button variant="secondary" size="sm" onClick={props.onRetryNow}>
                {m.picture_try_now()}
              </Button>
            </div>
          </div>
        )}
        {!isSending && (
          <p className="bg-secondary text-secondary-foreground rounded-lg px-3 py-2 text-sm text-pretty">
            {m.picture_close_tab_note()}
          </p>
        )}
        <div className="mt-auto flex flex-col items-start gap-1 border-t pt-4">
          {isSending ? (
            <>
              <Button variant="secondary" onClick={props.onCancel}>
                {m.picture_cancel_free()}
              </Button>
              <p className="text-muted-foreground text-xs text-pretty">
                {m.picture_cancel_note()}
              </p>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={props.onStop}>
                {m.picture_stop()}
              </Button>
              <span className="text-muted-foreground text-xs">
                {m.picture_stop_note()}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
