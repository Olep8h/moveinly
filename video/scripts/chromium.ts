import type { ChromiumOptions } from '@remotion/renderer'

/**
 * The browser the renders run in: ANGLE GL for the 3D scene; the page rasterised and composited
 * on the CPU by one thread. With GPU rasterisation a few anti-aliased edge pixels changed from one
 * render to the next. (The other half of the fix is in `SceneSwitch`: a new element tree every
 * frame, so every frame is painted whole.)
 */
export function chromiumOptionsFor(gl: ChromiumOptions['gl']): ChromiumOptions {
  return {
    gl,
    flags: {
      'disable-gpu-rasterization': true,
      'disable-gpu-compositing': true,
      'num-raster-threads': '1',
    },
  }
}
