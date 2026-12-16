import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ownedBrowserRepository } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { remoteProjectsOf } from '#/features/projects/cloud/remote'
import { downloadText } from '#/features/projects/download'
import { catalogueMarketOf } from '#/features/catalogue/marketRemote'
import { gettingStartedOf } from '#/features/projects/gettingStartedRemote'
import { tasteOf } from '#/features/taste/remote'
import { collectAccountData } from './accountDownload'
import { dropLastEvents } from '#/features/events/track'
import { accountRecordsOf } from './accountRecords'
import { accountExportOf } from './accountExport'
import { aiAccessOf } from '#/features/aiAccess/remote'
import { forgetKeptPictures } from '#/features/planFromPicture/forgetKeptPictures'
import { closeAccount, closeFailureOf } from './closeAccount'
import { SESSION_QUERY_KEY, deleteAccount } from './session'
import type { SessionUser } from './session'

/**
 * What a signed-in user can do with their data: take a copy of everything, and close the
 * account. Closing removes the account and its projects from the server, and from this browser.
 */
export function useAccountData(user: SessionUser) {
  const queryClient = useQueryClient()
  const [isBusy, setIsBusy] = useState(false)
  /** Why the last closing stopped: the projects only this browser has (by name), or a failure. */
  const [failure, setFailure] = useState<
    { kind: 'unsent'; names: string[] } | { kind: 'failed' } | null
  >(null)

  /** How the last "Download my data" went; `busy` while it runs. */
  const [downloadState, setDownloadState] = useState<
    'idle' | 'busy' | 'complete' | 'partial' | 'failed'
  >('idle')

  const download = async () => {
    if (downloadState === 'busy') return
    setDownloadState('busy')
    const collected = await collectAccountData({
      // What the account has that this browser does not yet.
      pull: () => accountSync(user.id).pull(),
      list: () => ownedBrowserRepository(user.id).list(),
      taste: () => tasteOf(user.id).get(),
      market: () => catalogueMarketOf(user.id).get(),
      gettingStarted: () => gettingStartedOf(user.id).get(),
      aiAccess: () => aiAccessOf(user.id).exportRecord(),
    }).catch(() => ({ kind: 'failed' as const }))
    if (collected.kind !== 'failed') {
      const { projects, taste, market, gettingStarted, aiAccess } =
        collected.data
      downloadText(
        'moveinly-export.json',
        JSON.stringify(
          accountExportOf(
            user,
            projects,
            taste,
            market,
            gettingStarted,
            new Date(),
            aiAccess,
          ),
          null,
          2,
        ),
      )
    }
    setDownloadState(collected.kind)
  }

  const close = async () => {
    setIsBusy(true)
    setFailure(null)
    try {
      const sync = accountSync(user.id)
      const records = accountRecordsOf(user.id)
      // If some of the account could not be fetched (a plan image, say), nothing is deleted.
      await closeAccount({
        pull: () => sync.pull(),
        // A project only this browser has (never sent, in conflict, refused) stops it all.
        unsent: () => sync.unsentProjects(),
        removeTaste: () => tasteOf(user.id).remove(),
        removeEvents: () => {
          dropLastEvents()
          return records.removeEvents()
        },
        removeFeedback: records.removeFeedback,
        removeAiAccess: records.removeAiAccess,
        removeSettings: () => catalogueMarketOf(user.id).remove(),
        purge: () => remoteProjectsOf(user.id).purge(),
        deleteAccount,
        // Everything was brought down and the account is gone: so are its copies here.
        removeProjects: () => sync.removeFromBrowser({ keepUnsent: false }),
        removePictures: () => forgetKeptPictures(user.id),
      })
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
    } catch (error) {
      const reason = closeFailureOf(error)
      if (reason.kind === 'failed') return setFailure(reason)
      const repository = ownedBrowserRepository(user.id)
      const projects = await Promise.all(
        reason.ids.map((id) => repository.get(id).catch(() => null)),
      )
      setFailure({
        kind: 'unsent',
        names: projects.flatMap((project) => (project ? [project.name] : [])),
      })
    } finally {
      setIsBusy(false)
    }
  }

  return {
    isBusy,
    failure,
    /** "Download my data": `busy`, or how the last one went. */
    downloadState,
    download,
    close,
  }
}
