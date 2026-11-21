import { inwardSwing, openingHostLine } from '#/domain'
import type { Opening, PlanDocument, Viewport } from '#/domain'
import type { DraftOpening } from '../../state/editorStore'
import { OpeningShape } from './OpeningShape'

/** The door or window about to be placed, as it would look in the wall under the pointer. */
export function DraftOpeningShape(props: {
  plan: PlanDocument
  draft: DraftOpening
  viewport: Viewport
}) {
  const { plan, draft, viewport } = props
  const line = openingHostLine(plan, draft.host)
  if (!line) return null
  const base = {
    id: 'draft',
    host: draft.host,
    offset: draft.offset,
    width: draft.width,
    height: 1,
    sillHeight: 0,
  }
  const opening: Opening =
    draft.type === 'door'
      ? {
          ...base,
          type: 'door',
          hinge: 'start',
          swing: inwardSwing(line),
          operation: 'swing',
        }
      : { ...base, type: 'window' }
  return (
    <OpeningShape
      plan={plan}
      opening={opening}
      viewport={viewport}
      tone={draft.isFree ? 'draft' : 'blocked'}
    />
  )
}
