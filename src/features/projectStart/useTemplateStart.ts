import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  DEFAULT_CEILING_HEIGHT,
  formatLength,
  isBlankPlan,
  templatePlan,
} from '#/domain'
import { track } from '#/features/events/track'
import { handOffDraft } from '#/features/planFromPicture/draftHandOff'
import { requestPersistentStorage } from '#/features/projects/browserStorage'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { EMPTY_TEMPLATE, readTemplate } from './templateForm'
import { filledFields } from './templateSearch'
import type { ProjectRepository } from '#/features/projects/repository'
import type { TemplateFields } from './templateForm'
import type { TemplateSearch } from './templateSearch'

/**
 * "From the size of your flat": the form, and the project made from it. The box goes to the editor
 * as a draft does, so one Undo leaves the plan empty. Into the empty project the page was
 * opened for, else a new one: never over work. Browser only.
 */
export function useTemplateStart(target: {
  repository: ProjectRepository
  projectName: string
  into: string | null
  /** The size the address came with. */
  size: TemplateSearch
}) {
  const navigate = useNavigate()
  const [fields, setFields] = useState<TemplateFields>(() => ({
    ...EMPTY_TEMPLATE,
    ceiling: formatLength(DEFAULT_CEILING_HEIGHT, {
      unit: 'm',
      locale: getLocale(),
    }),
    ...filledFields(target.size, getLocale()),
  }))
  /** Errors are shown once the person tried to go on. */
  const [hasTried, setHasTried] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const reading = readTemplate(fields)

  const create = async () => {
    const { areaM2, width, ceilingHeight } = reading
    if (areaM2 === null || ceilingHeight === null || isBusy) return
    setIsBusy(true)
    setFailed(false)
    try {
      const { repository } = target
      const into = target.into ? await repository.get(target.into) : null
      const projectId =
        into?.plan && isBlankPlan(into.plan, { ignoreUnderlay: true })
          ? into.id
          : (
              await repository.create({
                name: target.projectName.trim() || m.projects_default_name(),
              })
            ).id
      requestPersistentStorage()
      handOffDraft(
        templatePlan({
          areaM2,
          width,
          ceilingHeight,
          name: m.template_flat_name(),
        }),
        projectId,
        { layout: fields.layout },
      )
      track('template_created')
      await navigate({ to: '/projects/$projectId', params: { projectId } })
    } catch {
      setFailed(true)
      setIsBusy(false)
    }
  }

  return {
    fields,
    reading,
    errors: hasTried ? reading.errors : {},
    isBusy,
    failed,
    change: (change: Partial<TemplateFields>) =>
      setFields((before) => ({ ...before, ...change })),
    /** The first field to put right, or null when the project is on its way. */
    submit: (): 'area' | 'width' | 'ceiling' | null => {
      setHasTried(true)
      const { area, width, ceiling } = reading.errors
      const first = area ?? width ?? ceiling ?? null
      if (first === null) void create()
      return first
    },
  }
}
