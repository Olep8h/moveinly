import type { Page } from '@playwright/test'

/** An item of a project as the browser database holds it now (after the autosave), or null. */
export function storedItem(
  page: Page,
  projectId: string,
  itemId: string,
): Promise<{ x: number; y: number; rotation: number } | null> {
  return page.evaluate(
    ([project, item]) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('moveinly')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result
            .transaction('projects')
            .objectStore('projects')
            .get(project)
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            open.result.close()
            const stored = request.result as
              { plan?: { items?: Array<Record<string, unknown>> } } | undefined
            const found = stored?.plan?.items?.find(
              (entry) => entry.id === item,
            )
            resolve(
              found
                ? {
                    x: Number(found.x),
                    y: Number(found.y),
                    rotation: Number(found.rotation),
                  }
                : null,
            )
          }
        }
      }),
    [projectId, itemId] as const,
  )
}
