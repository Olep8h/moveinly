import { track } from '#/features/events/track'
import {
  MAX_EMBEDDED_IMAGE_BYTES,
  projectFileName,
  serializeProject,
} from './projectFile'
import type { PlanDocument } from '#/domain'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectFileImage } from './projectFile'

/** Hands a file to the browser to download. Browser only. */
export function downloadBlob(fileName: string, file: Blob): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // The download has its own reference by now.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Hands a text to the browser as a file to download. Browser only. */
export function downloadText(fileName: string, text: string): void {
  downloadBlob(fileName, new Blob([text], { type: 'application/json' }))
}

/** The bytes of a blob in base64. Browser only. */
function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('unreadable'))
    // A data URL is "data:<type>;base64,<data>".
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '')
    reader.readAsDataURL(blob)
  })
}

/** The plan image of a project as it goes into a project file; null when there is none or it is too large. */
async function embeddedImage(
  plan: PlanDocument,
  images: UnderlayImageStore,
): Promise<ProjectFileImage | null> {
  if (!plan.underlay) return null
  const image = await images.get(plan.underlay.imageId)
  if (!image || image.blob.size > MAX_EMBEDDED_IMAGE_BYTES) return null
  return {
    name: image.name,
    type: image.blob.type,
    data: await toBase64(image.blob),
  }
}

/**
 * Saves a project as a file through the browser's download, with its plan image inside
 * when that is small enough. Browser only.
 */
export async function downloadProject(
  name: string,
  plan: PlanDocument,
  images: UnderlayImageStore,
): Promise<void> {
  const image = await embeddedImage(plan, images).catch(() => null)
  downloadText(
    projectFileName(name),
    serializeProject({ name, plan }, Date.now(), image ?? undefined),
  )
  track('project_exported')
}

/** A plan image from a project file as a file the image store can take. */
export function imageFileOf(image: ProjectFileImage): File {
  const bytes = Uint8Array.from(atob(image.data), (char) => char.charCodeAt(0))
  return new File([bytes], image.name, { type: image.type })
}

/**
 * Saves what is stored for a project whose plan cannot be read, exactly as it is:
 * a rescue copy for the user or for support, not something the app can import back.
 */
export function downloadRawProject(name: string, plan: unknown): void {
  downloadText(
    projectFileName(`${name} raw`),
    JSON.stringify({ name, plan }, null, 2),
  )
}
