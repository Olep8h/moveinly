/** Asked once per page: every probe takes one of the few graphics contexts a browser hands out. */
let isWebGLAvailable: boolean | null = null

/** True when this browser can draw the 3D view at all. */
export function hasWebGL(): boolean {
  if (isWebGLAvailable === null) {
    try {
      const canvas = document.createElement('canvas')
      isWebGLAvailable = Boolean(
        canvas.getContext('webgl2') ?? canvas.getContext('webgl'),
      )
    } catch {
      isWebGLAvailable = false
    }
  }
  return isWebGLAvailable
}
