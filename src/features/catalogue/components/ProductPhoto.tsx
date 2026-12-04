import { cn } from '#/lib/utils'
import { PHOTO_ATTRIBUTE } from '../choiceFlight'
import { productImageSrc } from '../productImage'

/** The first rows' photos load at once; the rest when they come near the screen. */
export const EAGER_PHOTOS = 6

/**
 * A product's photo in a square of a fixed size with a quiet ground, so nothing moves when it
 * arrives. The product's name is next to it: the photo itself says nothing more.
 */
export function ProductPhoto(props: {
  src: string | null
  index: number
  className?: string
}) {
  const isEager = props.index < EAGER_PHOTOS
  const src = productImageSrc(props.src)
  return (
    <div
      {...{ [PHOTO_ATTRIBUTE]: '' }}
      className={cn(
        'bg-accent aspect-square shrink-0 overflow-hidden rounded-lg',
        props.className,
      )}
    >
      {src !== null && (
        <img
          referrerPolicy="no-referrer"
          src={src}
          alt=""
          width={96}
          height={96}
          loading={isEager ? 'eager' : 'lazy'}
          decoding={isEager ? undefined : 'async'}
          className="size-full object-cover"
        />
      )}
    </div>
  )
}
