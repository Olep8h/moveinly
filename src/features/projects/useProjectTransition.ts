import { useNavigate } from '@tanstack/react-router'
import { flushSync } from 'react-dom'
import { setLeavingEditor } from './leavingEditor'
import { canTransition, isPlainClick, transitionTo } from './projectTransition'
import type { Continuing } from './projectTransition'
import type { MouseEvent } from 'react'

/** The plan's picture on a project card (the card marks it with `data-plan-picture`). */
const CARD_PICTURE = '[data-plan-picture] svg'
/** The editor's stand-in for the canvas (`CanvasStandIn`), and the canvas itself. */
const STAND_IN = '[data-canvas-stand-in]'
const CANVAS = '[data-testid="editor-canvas"]'
const NAME_FIELD = '[data-testid="project-name"]'

function editorScreen(): Continuing | null {
  const title = document.querySelector(NAME_FIELD)
  return title ? { plan: document.querySelector(STAND_IN), title } : null
}

function cardOf(projectId: string): Continuing | null {
  const card = document.querySelector(
    `[data-project="${CSS.escape(projectId)}"]`,
  )
  return card
    ? {
        plan: card.querySelector(CARD_PICTURE),
        title: card.querySelector('h2 a'),
      }
    : null
}

/**
 * A1: opening a project from its card and going back to the projects with the transition
 * (`projectTransition.ts`). Each handler is a link's `onClick`: it takes over a plain click only
 * when the transition can run; anything else is the link's own navigation.
 */
export function useProjectTransition() {
  const navigate = useNavigate()
  return {
    open(event: MouseEvent<HTMLAnchorElement>, projectId: string) {
      if (!isPlainClick(event) || !canTransition()) return
      event.preventDefault()
      transitionTo({
        from: cardOf(projectId) ?? { plan: null, title: null },
        navigate: () =>
          navigate({ to: '/projects/$projectId', params: { projectId } }),
        findNext: editorScreen,
      })
    },
    back(event: MouseEvent<HTMLAnchorElement>, projectId: string) {
      if (!isPlainClick(event) || !canTransition()) return
      event.preventDefault()
      // The plan's picture where the canvas shows it now, in the page before the transition takes
      // its picture of this screen.
      flushSync(() => setLeavingEditor(true))
      transitionTo({
        from: {
          plan:
            document.querySelector(STAND_IN) ?? document.querySelector(CANVAS),
          title: document.querySelector(NAME_FIELD),
        },
        navigate: () => navigate({ to: '/projects' }),
        findNext: () => cardOf(projectId),
      })
    },
  }
}
