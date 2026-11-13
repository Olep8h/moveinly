import { projectFileName, serializeProject } from './projectFile'
import type { PlanDocument } from '#/domain'

/** Saves a project as a file through the browser's download. Browser only. */
export function downloadProject(name: string, plan: PlanDocument): void {
  const blob = new Blob([serializeProject({ name, plan }, Date.now())], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = projectFileName(name)
  document.body.append(link)
  link.click()
  link.remove()
  // The download has its own reference by now.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
