import { useId, useState } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { PHOTO_ATTRIBUTE } from '../choiceFlight'
import { productImageSrc } from '../productImage'
import type { KeyboardEvent } from 'react'

/**
 * The product's pictures: one large in a fixed square on a quiet ground (nothing moves when it
 * arrives), the others as buttons under it. Left and Right on the picture show the next one.
 */
export function ProductGallery(props: { images: string[]; name: string }) {
  // Only pictures the browser may load (a shop's, through our Worker).
  const images = props.images.flatMap((image) => productImageSrc(image) ?? [])
  const [at, setAt] = useState(0)
  const hintId = useId()
  const count = images.length
  const shown = count === 0 ? null : images[Math.min(at, count - 1)]
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (count < 2) return
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    setAt((now) => (now + step + count) % count)
  }
  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={m.catalogue_photos_label({ name: props.name })}
        aria-describedby={count > 1 ? hintId : undefined}
        tabIndex={count > 1 ? 0 : undefined}
        onKeyDown={onKeyDown}
        {...{ [PHOTO_ATTRIBUTE]: '' }}
        className="bg-accent focus-visible:ring-ring mx-auto aspect-square w-full max-w-80 overflow-hidden rounded-xl outline-none focus-visible:ring-2"
      >
        {count > 1 && (
          <span id={hintId} className="sr-only">
            {m.catalogue_photo_of({ at: at + 1, count })}.{' '}
            {m.catalogue_photos_hint()}
          </span>
        )}
        {shown !== null && (
          <img
            referrerPolicy="no-referrer"
            src={shown}
            alt=""
            width={320}
            height={320}
            className="size-full object-contain"
          />
        )}
      </div>
      {count > 1 && (
        <div className="flex gap-1.5 overflow-x-auto p-0.5">
          {images.map((src, index) => (
            <button
              key={src}
              type="button"
              aria-label={m.catalogue_photo_of({ at: index + 1, count })}
              aria-pressed={index === at}
              onClick={() => setAt(index)}
              className={cn(
                'bg-accent focus-visible:ring-ring size-12 shrink-0 overflow-hidden rounded-md border-2 border-transparent outline-none focus-visible:ring-2',
                index === at && 'border-primary',
              )}
            >
              <img
                referrerPolicy="no-referrer"
                src={src}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
