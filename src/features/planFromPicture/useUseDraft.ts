import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { DEFAULT_UNDERLAY_OPACITY, createEmptyPlan } from '#/domain'
import {
  browserStorage,
  requestPersistentStorage,
} from '#/features/projects/browserStorage'
import { handOffDraft } from './draftHandOff'
import type { PlanDocument } from '#/domain'
import type { ProjectRepository } from '#/features/projects/repository'
import type { SheetPicture } from './flow'

/** Nothing is on a plan the person could lose: no rooms, walls, columns, doors, windows or furniture. */
export const isEmptyPlan = (plan: PlanDocument): boolean =>
  plan.rooms.length === 0 &&
  plan.walls.length === 0 &&
  plan.structures.length === 0 &&
  plan.openings.length === 0 &&
  plan.items.length === 0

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
    mmPerPixel: number,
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
      const underlay = {
        imageId: added.image.id,
        x: 0,
        y: 0,
        mmPerPixel,
        opacity: DEFAULT_UNDERLAY_OPACITY,
        // With a draft over it, the picture must not move away from the rooms.
        locked: draft !== null,
      }
      const target = props.into ? await props.repository.get(props.into) : null
      let projectId: string
      if (target?.plan && isEmptyPlan(target.plan)) {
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
