import { projectFileName, serializeProject } from './projectFile'
import type { PlanDocument } from '#/domain'

/** Hands a text to the browser as a file to download. Browser only. */
function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // The download has its own reference by now.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Saves a project as a file through the browser's download. Browser only. */
export function downloadProject(name: string, plan: PlanDocument): void {
  downloadText(
    projectFileName(name),
    serializeProject({ name, plan }, Date.now()),
  )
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
