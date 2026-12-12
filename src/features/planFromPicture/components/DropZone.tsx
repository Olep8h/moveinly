import { useId, useRef, useState } from 'react'
import { Camera, FileUp, LoaderCircle } from 'lucide-react'
import { ByPointer } from '#/components/touch/ByPointer'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { ACCEPTED_FILES } from '../fileKind'
import type { ChangeEvent } from 'react'
import type { ChooseError } from '../flow'

const ERRORS: Record<ChooseError, () => string> = {
  type: m.picture_error_type,
  password: m.picture_error_password,
  unreadable: m.picture_error_unreadable,
  'too-large': m.picture_error_too_large,
  device: m.picture_error_device,
}

/**
 * A picture or a PDF, dropped or chosen; on a touch screen also a photo taken there and then with
 * the back camera ("Take a photo": `capture="environment"`; mobile audit, finding 18). Checked in
 * the browser before anything is sent, so an error here never uses an attempt (and says so).
 */
export function DropZone(props: {
  isOpening: boolean
  error: ChooseError | null
  onFile: (file: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const hintId = useId()
  const errorId = useId()
  const describedBy = props.error ? `${hintId} ${errorId}` : hintId
  const onChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    // Reset, so choosing the same file again still fires a change.
    event.currentTarget.value = ''
    if (file) props.onFile(file)
  }
  return (
    <div className="flex flex-col gap-2">
      <div
        data-testid="picture-drop-zone"
        className={cn(
          'flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
          isOver ? 'border-primary bg-secondary' : 'border-foreground/20',
        )}
        onDragOver={(event) => {
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setIsOver(false)
          const file = event.dataTransfer.files[0] as File | undefined
          if (file) props.onFile(file)
        }}
      >
        <FileUp aria-hidden="true" className="text-muted-foreground size-6" />
        <p id={hintId} className="text-sm">
          <span className="font-medium">
            <ByPointer
              touch={m.picture_drop_here_touch()}
              other={m.picture_drop_here()}
            />
          </span>
          <span className="text-muted-foreground block text-xs">
            {m.picture_drop_formats()}
          </span>
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_FILES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="picture-file-input"
          onChange={onChosen}
        />
        {/* The camera's own input: a phone opens the camera at once instead of asking. */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="picture-camera-input"
          onChange={onChosen}
        />
        <div className="flex flex-wrap justify-center gap-2">
          {/* Only on a touch screen: with a mouse, `capture` is ignored and it would be a second
              "Choose a file". */}
          <Button
            variant="secondary"
            disabled={props.isOpening}
            aria-describedby={describedBy}
            className="pointer-coarse:inline-flex hidden"
            onClick={() => cameraRef.current?.click()}
          >
            <Camera />
            {m.picture_take_photo()}
          </Button>
          <Button
            disabled={props.isOpening}
            aria-describedby={describedBy}
            onClick={() => inputRef.current?.click()}
          >
            {props.isOpening && (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" />
            )}
            {props.isOpening ? m.picture_opening() : m.picture_choose_file()}
          </Button>
        </div>
      </div>
      {props.error && (
        <p
          id={errorId}
          role="alert"
          className="text-destructive text-sm text-pretty"
        >
          {ERRORS[props.error]()} {m.picture_nothing_used()}
        </p>
      )}
      <p className="text-muted-foreground pointer-coarse:block hidden text-xs text-pretty">
        {m.picture_photo_tip()}
      </p>
      <p className="text-muted-foreground text-xs text-pretty">
        {m.picture_big_note()}
      </p>
    </div>
  )
}
