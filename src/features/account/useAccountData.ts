import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ownedBrowserRepository } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { remoteProjectsOf } from '#/features/projects/cloud/remote'
import { downloadText } from '#/features/projects/download'
import { catalogueMarketOf } from '#/features/catalogue/marketRemote'
import { tasteOf } from '#/features/taste/remote'
import { accountExportOf } from './accountExport'
import { closeAccount } from './closeAccount'
import { SESSION_QUERY_KEY, deleteAccount } from './session'
import type { SessionUser } from './session'

/**
 * What a signed-in user can do with their data: take a copy of everything, and close the
 * account. Closing removes the account and its projects from the server, and from this browser.
 */
export function useAccountData(user: SessionUser) {
  const queryClient = useQueryClient()
  const [isBusy, setIsBusy] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  const download = async () => {
    // What the account has that this browser does not yet.
    await accountSync(user.id).pull()
    const projects = await ownedBrowserRepository(user.id).list()
    // A profile that cannot be read now does not stop the copy of the projects.
    const taste = await tasteOf(user.id)
      .get()
      .catch(() => null)
    const market = await catalogueMarketOf(user.id)
      .get()
      .catch(() => null)
    downloadText(
      'moveinly-export.json',
      JSON.stringify(
        accountExportOf(user, projects, taste, market, new Date()),
        null,
        2,
      ),
    )
  }

  const close = async () => {
    setIsBusy(true)
    setHasFailed(false)
    try {
      const sync = accountSync(user.id)
      // If some of the account could not be fetched (a plan image, say), nothing is deleted.
      await closeAccount({
        pull: () => sync.pull(),
        removeTaste: () => tasteOf(user.id).remove(),
        removeSettings: () => catalogueMarketOf(user.id).remove(),
        purge: () => remoteProjectsOf(user.id).purge(),
        deleteAccount,
        // Everything was brought down and the account is gone: so are its copies here.
        removeProjects: () => sync.removeFromBrowser({ keepUnsent: false }),
      })
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
    } catch {
      setHasFailed(true)
    } finally {
      setIsBusy(false)
    }
  }

  return { isBusy, hasFailed, download, close }
}
