import { useEffect, useRef, useState } from 'react'
import { Image as KonvaImage, Layer } from 'react-konva'
import { mmToPx } from '#/domain'
import type { Underlay, Viewport } from '#/domain'
import type { StoredImage } from '../underlay/imageStore'

/** Decodes a stored image into an element Konva can draw. */
function useImageElement(
  image: StoredImage,
  onUnreadable: () => void,
): HTMLImageElement | null {
  const [element, setElement] = useState<HTMLImageElement | null>(null)
  const onUnreadableRef = useRef(onUnreadable)
  useEffect(() => {
    onUnreadableRef.current = onUnreadable
  })

  useEffect(() => {
    const url = URL.createObjectURL(image.blob)
    const img = new Image()
    let isCurrent = true
    img.onload = () => {
      if (isCurrent) setElement(img)
    }
    // The file passed the first check but the browser still cannot draw it.
    img.onerror = () => {
      if (isCurrent) onUnreadableRef.current()
    }
    img.src = url
    return () => {
      isCurrent = false
      setElement(null)
      URL.revokeObjectURL(url)
    }
  }, [image])

  return element
}

/** The plan image the user traces over. Sits under the grid and the rooms; never receives pointer events. */
export function UnderlayLayer(props: {
  underlay: Underlay
  image: StoredImage
  viewport: Viewport
  onUnreadable: () => void
}) {
  const { underlay, image, viewport } = props
  const element = useImageElement(image, props.onUnreadable)
  if (!element) return null

  const topLeft = mmToPx(underlay, viewport)
  const pxPerImagePixel = underlay.mmPerPixel * viewport.scale
  return (
    <Layer listening={false}>
      <KonvaImage
        image={element}
        x={topLeft.x}
        y={topLeft.y}
        width={image.width * pxPerImagePixel}
        height={image.height * pxPerImagePixel}
        opacity={underlay.opacity}
      />
    </Layer>
  )
}
