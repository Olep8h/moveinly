import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { track } from '#/features/events/track'
import { requestPersistentStorage } from '#/features/projects/browserStorage'
import { m } from '#/paraglide/messages'
import type { ProjectRepository } from '#/features/projects/repository'

/**
 * "Draw it yourself" on the entry: an empty project with the name typed (or the empty project the
 * page was opened for), then the editor. Browser only.
 */
export function useDrawYourself(props: {
  repository: ProjectRepository
  projectName: string
  into: string | null
}) {
  const navigate = useNavigate()
  const [isBusy, setIsBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return {
    isBusy,
    failed,
    open: async () => {
      if (isBusy) return
      setIsBusy(true)
      setFailed(false)
      try {
        const projectId =
          props.into ??
          (
            await props.repository.create({
              name: props.projectName.trim() || m.projects_default_name(),
            })
          ).id
        track('start_scratch')
        requestPersistentStorage()
        await navigate({ to: '/projects/$projectId', params: { projectId } })
      } catch {
        setFailed(true)
        setIsBusy(false)
      }
    },
  }
}
