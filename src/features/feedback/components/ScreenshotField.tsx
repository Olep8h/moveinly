import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ImagePlus, X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { SCREENSHOT_TYPES } from '#/server/feedback/schema'
import { useObjectUrl } from '../useObjectUrl'
import { FieldNote } from './FieldNote'
import type { ScreenshotCheck } from '../draft'

/** An optional picture: chosen or dropped, shown small, removable. The form checks type and size. */
export function ScreenshotField(props: {
  id: string
  file: File | null
  onChange: (file: File | null) => void
  error: Exclude<ScreenshotCheck, 'ok'> | null
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const preview = useObjectUrl(props.file)
  const [isOver, setIsOver] = useState(false)
  const titleId = `${props.id}-title`
  const noteId = `${props.id}-note`
  const error =
    props.error === null
      ? null
      : props.error === 'too-large'
        ? m.feedback_screenshot_too_large()
        : m.feedback_screenshot_wrong_type()

  const remove = () => {
    // The chooser is shown again first, then it takes the focus the button had.
    flushSync(() => props.onChange(null))
    if (inputRef.current) inputRef.current.value = ''
    inputRef.current?.focus()
  }
  const megabytes = new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: 1,
  })

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={titleId} className="text-sm leading-snug font-medium">
        {m.feedback_screenshot_label()}{' '}
        <span className="text-muted-foreground font-normal">
          {m.feedback_optional()}
        </span>
      </span>
      {props.file !== null ? (
        <div className="bg-card flex min-h-[72px] items-center gap-3 rounded-md border p-2">
          {preview === null ? (
            <span className="bg-muted h-14 w-20 shrink-0 rounded" />
          ) : (
            <img
              src={preview}
              alt={m.feedback_screenshot_alt()}
              className="bg-muted h-14 w-20 shrink-0 rounded object-cover"
            />
          )}
          <span className="min-w-0 flex-1 text-sm">
            <span className="block truncate">{props.file.name}</span>
            <span className="text-muted-foreground text-xs tabular-nums">
              {megabytes.format(props.file.size / (1024 * 1024))} MB
            </span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={remove}
            aria-label={m.feedback_screenshot_remove()}
            title={m.feedback_screenshot_remove()}
          >
            <X />
          </Button>
        </div>
      ) : null}
      <label
        hidden={props.file !== null}
        onDragOver={(event) => {
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsOver(false)
          const dropped = event.dataTransfer.files.item(0)
          if (dropped) props.onChange(dropped)
        }}
        className={cn(
          'text-muted-foreground flex min-h-[72px] cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-black/25 px-3 py-2 text-center text-sm text-pretty transition-colors duration-(--duration-base)',
          'hover:bg-accent has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2',
          isOver && 'border-primary bg-secondary',
          error !== null && 'border-destructive',
        )}
      >
        <ImagePlus aria-hidden="true" className="size-[18px] shrink-0" />
        <span id={`${props.id}-choose`}>{m.feedback_screenshot_choose()}</span>
        <input
          ref={inputRef}
          id={props.id}
          type="file"
          accept={SCREENSHOT_TYPES.join(',')}
          aria-labelledby={`${titleId} ${props.id}-choose`}
          aria-describedby={error === null ? undefined : noteId}
          aria-invalid={error !== null || undefined}
          className="sr-only"
          onChange={(event) =>
            props.onChange(event.currentTarget.files?.item(0) ?? null)
          }
        />
      </label>
      <FieldNote id={noteId} error={error} />
    </div>
  )
}
