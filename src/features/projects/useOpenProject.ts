import { useEffect, useState } from 'react'
import { repairPlan } from '#/domain'
import { createEditorStore } from '#/features/editor/state/editorStore'
import { m } from '#/paraglide/messages'
import { browserStorage } from './browserStorage'
import { markProjectOpen } from './cloud/accountSync'
import { downloadProject } from './download'
import { takeImportNotice } from './importNotice'
import { createPendingSaves } from './pendingSave'
import { cleanProjectName } from './repository'
import { usePlanPdf } from '#/features/planPdf/usePlanPdf'
import { useDivideVisit } from './useDivideVisit'
import { useHandedOffDraft } from './useHandedOffDraft'
import { useHandedOffProduct } from './useHandedOffProduct'
import { useLeaveWarning } from './useLeaveWarning'
import { useProjectLock } from './useProjectLock'
import { useProjectSaving } from './useProjectSaving'
import type { Project, ProjectRepository } from './repository'

/**
 * The project to open: the stored one, or the state that was put aside when the page was last
 * left with changes still on their way to storage.
 */
function withPendingChanges(project: Project): {
  project: Project
  isRecovered: boolean
} {
  const pending = createPendingSaves(window.localStorage).take(
    project.id,
    project.updatedAt,
  )
  return pending
    ? { project: { ...project, ...pending }, isRecovered: true }
    : { project, isRecovered: false }
}

/**
 * A project open in the editor: its editor store, its name, and everything that keeps it
 * saved (into `repository`, the account's projects) and tells the user where it stands. Browser only.
 */
export function useOpenProject(stored: Project, repository: ProjectRepository) {
  const { images } = browserStorage()
  const [{ project, isRecovered }] = useState(() => withPendingChanges(stored))
  // A plan from storage may hold things the editor cannot work with (a door wider than its wall):
  // put that right before it is opened, and say so.
  const [repaired] = useState(() => repairPlan(project.plan))
  const [store] = useState(() =>
    createEditorStore({ images, plan: repaired.plan }),
  )
  // An import leaves such things out before the project is stored: it tells the editor how many.
  const [importRemoved] = useState(() => takeImportNotice(project.id))
  const [isRepairNoticeOpen, setIsRepairNoticeOpen] = useState(
    repaired.removed > 0 || importRemoved > 0,
  )
  const [name, setName] = useState(project.name)

  // While this editor has the project, a sync does not replace its plan underneath it.
  useEffect(() => markProjectOpen(project.id), [project.id])
  // "Put on a plan" from the catalogue page brought a product along.
  useHandedOffProduct(project.id, store)
  // Before the hand-off below, so a box that comes now is remembered too.
  useDivideVisit(project.id, store)
  // "Use this draft" from "Plan from a picture" brought a draft along, or the size form a box.
  useHandedOffDraft(project.id, store)
  // Recovered or repaired: what is on screen is not what is in storage yet.
  const saving = useProjectSaving(
    project,
    store,
    isRecovered || repaired.removed > 0,
    repository,
  )
  useLeaveWarning(saving.status !== 'saved')
  const isOpenElsewhere = useProjectLock(project.id)
  const pdf = usePlanPdf(() => ({ name, plan: store.getState().plan }))

  useEffect(() => {
    document.title = `${name || project.name} · ${m.app_name()}`
  }, [name, project.name])

  return {
    store,
    name,
    saveStatus: saving.status,
    retrySave: saving.retry,
    hasConflict: saving.hasConflict,
    isNotInAccount: saving.isNotInAccount,
    isOpenElsewhere,
    /** How many things of the plan could not be kept, when the user has not been told yet. */
    repairNotice: isRepairNoticeOpen
      ? {
          count: importRemoved > 0 ? importRemoved : repaired.removed,
          isFromImport: importRemoved > 0,
        }
      : null,
    dismissRepairNotice: () => setIsRepairNoticeOpen(false),

    /** The name as it is typed: saved at once, so that leaving the page with the field still focused keeps it. */
    typeName: (text: string) => {
      setName(text)
      const cleaned = cleanProjectName(text)
      if (cleaned !== '') saving.saveName(cleaned)
    },
    /** The name once the field is left: a blank one is not a name, the one there was is kept. */
    commitName: (text: string) => {
      const cleaned = cleanProjectName(text)
      if (cleaned === '') return setName(saving.savedName())
      setName(cleaned)
      saving.saveName(cleaned)
    },
    exportToFile: () =>
      void downloadProject(name, store.getState().plan, images),
    pdf,
  }
}
