import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { createEmptyPlan, isBlankPlan } from '#/domain'
import {
  browserStorage,
  requestPersistentStorage,
} from '#/features/projects/browserStorage'
import { handOffDraft } from './draftHandOff'
import { sheetUnderlay } from './sheetUnderlay'
import type { PlanDocument } from '#/domain'
import type { ProjectRepository } from '#/features/projects/repository'
import type { SheetPicture } from './flow'

/**
 * Puts the sheet into a project as its plan image, at the draft's scale and place (its top-left
 * corner at the origin, as the draft's millimetres are), and opens the editor: with the draft,
 * which the editor puts on the plan as one undo step, or without it ("I'll draw it myself").
 * The project is the empty one the page was opened for, else a new one: never over work.
 * Browser only.
 */
export function useUseDraft(props: {
  repository: ProjectRepository
  projectName: string
  into: string | null
  /** Lets go of the kept picture once the draft is in a project. */
  forget: () => Promise<void>
}) {
  const navigate = useNavigate()
  const [isBusy, setIsBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const put = async (
    sheet: SheetPicture,
    /** The draft's scale, or 'guess' when it is not known (drawing by hand before calibrating). */
    scale: number | 'guess',
    draft: PlanDocument | null,
  ) => {
    if (isBusy) return
    setIsBusy(true)
    setFailed(false)
    try {
      const { images } = browserStorage()
      const added = await images.add(
        new File([sheet.data], sheet.name.replace(/\.[^.]*$/, '') + '.jpg', {
          type: sheet.type,
        }),
      )
      if (!added.ok) throw new Error(added.reason)
      const underlay = sheetUnderlay(
        added.image.id,
        sheet,
        scale,
        draft !== null,
      )
      const target = props.into ? await props.repository.get(props.into) : null
      let projectId: string
      // Its plan image counts too: a picture the person put there is not replaced.
      if (target?.plan && isBlankPlan(target.plan)) {
        await props.repository.save({
          id: target.id,
          name: target.name,
          createdAt: target.createdAt,
          plan: { ...target.plan, underlay },
        })
        projectId = target.id
      } else {
        const project = await props.repository.create({
          name: props.projectName.trim() || sheet.name,
          plan: { ...createEmptyPlan(), underlay },
        })
        projectId = project.id
      }
      requestPersistentStorage()
      if (draft) handOffDraft(draft, projectId)
      await props.forget()
      await navigate({ to: '/projects/$projectId', params: { projectId } })
    } catch {
      setFailed(true)
      setIsBusy(false)
    }
  }

  return { isBusy, failed, put }
}
