import type { GettingStartedFlags } from '#/features/projects/gettingStartedRemote'
import type { PullOutcome } from '#/features/projects/cloud/sync'
import type { StoredTaste } from '#/server/taste/store'

/** Where "Download my data" takes each part from. */
export interface AccountDataSources<TProject> {
  /** Brings in what the account has that this browser does not yet. */
  pull: () => Promise<PullOutcome>
  /** The account's projects in this browser. */
  list: () => Promise<ReadonlyArray<TProject>>
  taste: () => Promise<StoredTaste | null>
  market: () => Promise<'cz' | 'sk' | null>
  gettingStarted: () => Promise<GettingStartedFlags | null>
  /** The account's request for "Plan from a picture" and its attempts, as the server gives them. */
  aiAccess: () => Promise<unknown>
}

export interface AccountData<TProject> {
  projects: ReadonlyArray<TProject>
  taste: StoredTaste | null
  market: 'cz' | 'sk' | null
  gettingStarted: GettingStartedFlags | null
  aiAccess: unknown
}

export type CollectedAccountData<TProject> =
  /** Everything the account holds. */
  | { kind: 'complete'; data: AccountData<TProject> }
  /**
   * The account could not be asked for all of it (offline): the projects are what this browser
   * has, and a setting that could not be read is left out. Downloaded, and said.
   */
  | { kind: 'partial'; data: AccountData<TProject> }
  /** This browser's projects could not be read: nothing to download. */
  | { kind: 'failed' }

/** Gathers what "Download my data" puts into the file, and how complete it is. */
export async function collectAccountData<TProject>(
  sources: AccountDataSources<TProject>,
): Promise<CollectedAccountData<TProject>> {
  const pulled = await sources.pull().catch((): PullOutcome => 'offline')
  let projects: ReadonlyArray<TProject>
  try {
    projects = await sources.list()
  } catch {
    return { kind: 'failed' }
  }
  let isComplete = pulled !== 'offline'
  /** A part that cannot be read now does not stop the copy of the rest. */
  const read = <T>(part: () => Promise<T>) =>
    part().catch(() => {
      isComplete = false
      return null
    })
  const taste = await read(sources.taste)
  const market = await read(sources.market)
  const gettingStarted = await read(sources.gettingStarted)
  const aiAccess = await read(sources.aiAccess)
  const data = { projects, taste, market, gettingStarted, aiAccess }
  return isComplete ? { kind: 'complete', data } : { kind: 'partial', data }
}
