/**
 * What the import of a project file had to leave out, kept for the moment between the import
 * and the editor opening on the new project: the editor shows it once.
 */
let pending: { projectId: string; removed: number } | null = null

export function setImportNotice(projectId: string, removed: number): void {
  pending = removed > 0 ? { projectId, removed } : null
}

/** How many things were left out when this project was imported; 0 when none, or when already told. */
export function takeImportNotice(projectId: string): number {
  if (pending?.projectId !== projectId) return 0
  const { removed } = pending
  pending = null
  return removed
}
