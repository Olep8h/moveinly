import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { browserStorage } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { remoteProjectsOf } from '#/features/projects/cloud/remote'
import { downloadText } from '#/features/projects/download'
import { accountExportOf } from './accountExport'
import { SESSION_QUERY_KEY, deleteAccount } from './session'
import type { SessionUser } from './session'

/**
 * What a signed-in user can do with their data: take a copy of everything, and close the
 * account. Closing removes the account and its projects from the server; the projects stay in
 * this browser, as projects without an account.
 */
export function useAccountData(user: SessionUser) {
  const queryClient = useQueryClient()
  const [isBusy, setIsBusy] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  const download = async () => {
    // What the account has that this browser does not yet.
    await accountSync(user.id).pull()
    const projects = await browserStorage().repository.list()
    downloadText(
      'moveinly-export.json',
      JSON.stringify(accountExportOf(user, projects, new Date()), null, 2),
    )
  }

  const close = async () => {
    setIsBusy(true)
    setHasFailed(false)
    try {
      const sync = accountSync(user.id)
      // First everything the account has comes down, so that nothing is only on the server.
      // If some of it could not be fetched (a plan image, say), nothing is deleted.
      if ((await sync.pull()) !== 'done') throw new Error('not in step')
      await remoteProjectsOf(user.id).purge()
      if ((await deleteAccount()) !== null) throw new Error('not deleted')
      // The projects here are projects of this browser again.
      await sync.detach()
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
    } catch {
      setHasFailed(true)
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, hasFailed, download, close }
}
