import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { browserStorage, requestPersistentStorage } from '../browserStorage'

/** One lookup per page load, also when React runs the effect twice in development. */
let entry: Promise<string> | null = null

/** The project "open the editor" leads to: the one changed last, or a first project made on the spot. */
function findEntryProject(): Promise<string> {
  entry ??= (async () => {
    const { repository } = browserStorage()
    // The latest project that can be opened: one whose plan cannot be read is a dead end.
    const latest = (await repository.list()).find(
      (project) => project.plan !== null,
    )
    if (latest) return latest.id
    const created = await repository.create({ name: m.projects_default_name() })
    requestPersistentStorage()
    return created.id
  })()
  return entry
}

/**
 * `/editor`: goes straight to work. A new visitor gets a first project without being asked
 * anything; a returning one gets back to the plan they changed last.
 */
export function EditorEntry() {
  const navigate = useNavigate()
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    let isCurrent = true
    findEntryProject().then(
      (projectId) => {
        // The next visit to /editor looks again: by then another project may be the latest.
        entry = null
        if (isCurrent)
          void navigate({
            to: '/projects/$projectId',
            params: { projectId },
            replace: true,
          })
      },
      () => {
        entry = null
        if (isCurrent) setHasFailed(true)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [navigate])

  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <p
        role={hasFailed ? 'alert' : 'status'}
        className="text-muted-foreground text-center text-pretty"
      >
        {hasFailed ? m.projects_storage_error() : m.projects_loading()}
      </p>
    </main>
  )
}
