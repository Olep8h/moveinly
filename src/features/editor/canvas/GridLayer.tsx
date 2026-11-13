import { Layer, Shape } from 'react-konva'
import { pxToMm } from '#/domain'
import { canvasTheme } from '../theme'
import { gridLinePositions, pickGridSteps } from './grid'
import type { Viewport } from '#/domain'
import type { CanvasSize } from '../state/editorStore'

interface GridLayerProps {
  viewport: Viewport
  size: CanvasSize
}

/** Centre of the device pixel, so a 1px line stays crisp. */
function crisp(px: number): number {
  return Math.round(px) + 0.5
}

/** The background grid. Drawn in screen space in one pass; it never receives pointer events. */
export function GridLayer({ viewport, size }: GridLayerProps) {
  return (
    <Layer listening={false}>
      <Shape
        sceneFunc={(context) => {
          const { minor, major } = pickGridSteps(viewport.scale)
          const topLeft = pxToMm({ x: 0, y: 0 }, viewport)
          const bottomRight = pxToMm(
            { x: size.width, y: size.height },
            viewport,
          )
          const xs = gridLinePositions(topLeft.x, bottomRight.x, minor)
          const ys = gridLinePositions(topLeft.y, bottomRight.y, minor)

          const drawLines = (
            color: string,
            include: (mm: number) => boolean,
          ) => {
            context.beginPath()
            for (const mm of xs) {
              if (!include(mm)) continue
              const x = crisp(mm * viewport.scale + viewport.offsetX)
              context.moveTo(x, 0)
              context.lineTo(x, size.height)
            }
            for (const mm of ys) {
              if (!include(mm)) continue
              const y = crisp(mm * viewport.scale + viewport.offsetY)
              context.moveTo(0, y)
              context.lineTo(size.width, y)
            }
            context.setAttr('strokeStyle', color)
            context.setAttr('lineWidth', 1)
            context.stroke()
          }

          drawLines(canvasTheme.gridMinor, (mm) => mm % major !== 0)
          drawLines(canvasTheme.gridMajor, (mm) => mm % major === 0 && mm !== 0)
          drawLines(canvasTheme.gridOrigin, (mm) => mm === 0)
        }}
      />
    </Layer>
  )
}
