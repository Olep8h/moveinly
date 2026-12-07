import { useEffect, useState } from 'react'
import { turnTransform, turnedSize } from './prepare'
import { releaseCanvas } from './release'
import type { QuarterTurns } from './prepare'
import type { SourcePicture } from './flow'

/** The preview is drawn at most this large: enough for a sharp picture on the page. */
const PREVIEW_EDGE = 1600

/** The picture turned, as a small picture for the page (an object URL); null while it is drawn. Browser only. */
export function usePreviewUrl(
  picture: SourcePicture,
  turns: QuarterTurns,
): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let isCurrent = true
    let made: string | null = null
    const turned = turnedSize(picture, turns)
    const scale = Math.min(
      1,
      PREVIEW_EDGE / Math.max(turned.width, turned.height),
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(turned.width * scale))
    canvas.height = Math.max(1, Math.round(turned.height * scale))
    const context = canvas.getContext('2d')
    if (!context) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.scale(scale, scale)
    context.transform(...turnTransform(picture, turns))
    context.drawImage(picture.image, 0, 0)
    canvas.toBlob((blob) => {
      releaseCanvas(canvas)
      if (!blob || !isCurrent) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    }, 'image/png')
    return () => {
      isCurrent = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [picture, turns])
  return url
}
