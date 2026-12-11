import { m } from '#/paraglide/messages'
import type { ReadingCaption } from '../progressView'
import type { SheetPicture } from '../flow'

const CAPTIONS: Record<ReadingCaption, () => string> = {
  starting: m.picture_c_starting,
  sheet: m.picture_c_sheet,
  labels: m.picture_c_labels,
  layout: m.picture_c_layout,
  long: m.picture_c_long,
  tracing: m.picture_c_tracing,
  openings: m.picture_c_openings,
  checking: m.picture_c_checking,
}

export const captionText = (caption: ReadingCaption): string =>
  CAPTIONS[caption]()

/**
 * The picture while it is read: a soft band goes slowly down the sheet and back (a loading
 * indicator: only `transform`, none under reduced motion, none while the connection is lost), and
 * a caption says what the reading is busy with. Both are decorative here: the step's live region
 * says the same.
 */
export function ReadingPicture(props: {
  sheet: SheetPicture | null
  caption: ReadingCaption | null
  isMoving: boolean
}) {
  const { sheet, caption } = props
  if (!sheet)
    return <div className="bg-background aspect-[4/3] w-full rounded-md" />
  return (
    <div
      className="relative max-w-full overflow-hidden rounded-md"
      style={{
        aspectRatio: `${sheet.width} / ${sheet.height}`,
        width: `min(100%, calc(70vh * ${sheet.width} / ${sheet.height}))`,
      }}
    >
      <img
        src={sheet.url}
        alt={m.picture_reading_alt()}
        className="absolute inset-0 size-full object-contain"
      />
      {props.isMoving && (
        <div
          aria-hidden="true"
          data-testid="reading-sweep"
          className="via-primary/12 motion-safe:animate-reading-sweep absolute inset-x-0 top-0 hidden h-1/3 bg-linear-to-b from-transparent to-transparent motion-safe:block"
        />
      )}
      {caption && (
        <p
          key={caption}
          aria-hidden="true"
          data-testid="reading-caption"
          className="bg-card/95 text-foreground motion-safe:animate-screen-in absolute inset-x-3 bottom-3 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-full border px-3 py-1.5 text-center text-sm text-pretty shadow-sm"
        >
          {captionText(caption)}
        </p>
      )}
    </div>
  )
}
