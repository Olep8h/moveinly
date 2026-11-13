import { useEffect, useState } from 'react'
import { Image as KonvaImage, Layer } from 'react-konva'
import { mmToPx } from '#/domain'
import type { Underlay, Viewport } from '#/domain'
import type { StoredImage } from '../underlay/imageStore'

/** Decodes a stored image into an element Konva can draw. */
function useImageElement(image: StoredImage): HTMLImageElement | null {
  const [element, setElement] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(image.blob)
    const img = new Image()
    let isCurrent = true
    img.onload = () => {
      if (isCurrent) setElement(img)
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
}) {
  const { underlay, image, viewport } = props
  const element = useImageElement(image)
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
