import { useTemplateStart } from '#/features/projectStart/useTemplateStart'
import { useDrawYourself } from './useDrawYourself'
import { usePlanCard } from './usePlanCard'
import { usePlanDrafts } from './usePlanDrafts'
import { useUseDraft } from './useUseDraft'
import type { TemplateSearch } from '#/features/projectStart/templateSearch'
import type { ReadyStorage } from '#/features/projects/ownedStorage'
import type { PictureFlow } from './usePictureFlow'

/**
 * Everything around the flow on the guided page: whether the feature is on, the account's
 * access, and the ways into a project (the flat's size, the draft, or drawing by hand). Browser only.
 */
export function usePictureScreen(
  storage: ReadyStorage,
  flow: PictureFlow,
  size: TemplateSearch,
) {
  const ownerId = storage.user.id
  const drafts = usePlanDrafts(ownerId)
  const card = usePlanCard(ownerId)
  const { state } = flow
  const target = {
    repository: storage.repository,
    projectName: flow.projectName,
    into: flow.into,
  }
  const draw = useDrawYourself(target)
  const template = useTemplateStart({ ...target, size })
  const use = useUseDraft({
    ...target,
    forget: async () => {
      if (state.step === 'result') await flow.forget(state.id)
    },
  })
  const canTryAgain =
    state.step === 'gone' ||
    (state.step === 'refused' &&
      state.reason !== 'no-attempts' &&
      state.reason !== 'no-access') ||
    (state.step === 'failed' && (!state.counted || state.attemptsLeft > 0))
  return {
    isOn: drafts.isOn === true,
    card,
    draw,
    template,
    use,
    attemptsLeft: card.view.kind === 'ready' ? card.view.left : null,
    canTryAgain,
  }
}
