import { useQuery } from '@tanstack/react-query'
import { gettingStartedCounts } from '#/features/projects/gettingStarted'
import { useGettingStartedFlags } from '#/features/projects/useGettingStartedFlags'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import { hasStyleOf, homeContinueStep, needsProjectCounts } from './visitor'
import type { SessionUser } from '#/features/account/session'

/**
 * The next "Getting started" step of the signed-in account, for the home page's "Continue"
 * (undefined while not known, also when the taste profile cannot be read; null when there is
 * none). The account's projects (known: see `knownProjects`) are read only when the step depends on them,
 * once per visit, and only their counts are kept. Browser only.
 */
export function useHomeContinue(user: SessionUser) {
  const taste = useTasteProfile(user.id)
  const flags = useGettingStartedFlags(user.id)
  const hasStyle = hasStyleOf({
    isPending: taste.isPending,
    isFailed: taste.error !== null,
    hasProfile: taste.taste !== null,
  })
  const knownFlags = flags.isPending ? undefined : flags.flags
  const counts = useQuery({
    queryKey: ['home-getting-started-counts', user.id],
    queryFn: async () => {
      // Fetched only here: the home page is every guest's, and this is Dexie and the plan's domain.
      const [
        { ownedBrowserRepository },
        { ensureAccountKnown },
        { knownProjects },
      ] = await Promise.all([
        import('#/features/projects/browserStorage'),
        import('#/features/projects/cloud/accountSync'),
        import('#/features/projects/knownProjects'),
      ])
      // Counted only once the account's projects are known: a failure offers no "Continue".
      const projects = await knownProjects(
        ownedBrowserRepository(user.id),
        () => ensureAccountKnown(user.id),
      )
      return gettingStartedCounts(projects)
    },
    enabled: needsProjectCounts(hasStyle, knownFlags),
    // Once per visit: every plan is read to count it, so not again on focus.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
  return homeContinueStep({ hasStyle, flags: knownFlags, counts: counts.data })
}
