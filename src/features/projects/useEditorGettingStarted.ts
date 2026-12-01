import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { focusEditorCanvas } from '#/features/editor/canvas/focus'
import { useGettingStarted } from './useGettingStarted'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository, StoredProject } from './repository'

/**
 * "Getting started" behind a button in the editor's header. The account's projects are read
 * when the editor opens (for the count on the button, and whether it is there at all) and again
 * each time the list is opened, never on an edit of the plan. Browser only.
 */
export function useEditorGettingStarted(
  user: SessionUser,
  repository: ProjectRepository,
  /** Where the focus goes once the list is hidden for good (the button is gone with it). */
  afterHide: () => void,
) {
  const [projects, setProjects] = useState<StoredProject[]>()
  const [isOpen, setIsOpen] = useState(false)
  const isHiding = useRef(false)
  /** A step done on the plan was picked: on close the focus goes to the plan. */
  const isGoingToPlan = useRef(false)
  const here = useRouterState({ select: (state) => state.location.pathname })
  const isMounted = useRef(true)

  const read = useCallback(() => {
    repository.list().then(
      (list) => {
        if (isMounted.current) setProjects(list)
      },
      // Not readable now: the button keeps what it had (or stays away).
      () => {},
    )
  }, [repository])

  useEffect(() => {
    isMounted.current = true
    read()
    return () => {
      isMounted.current = false
    }
  }, [read])

  const start = useGettingStarted(user, projects)

  return {
    ticks: start.ticks,
    next: start.next,
    isShown: start.isShown,
    isOpen,
    setOpen: (open: boolean) => {
      setIsOpen(open)
      if (open) read()
    },
    /** The list's "hide" button: hidden for the account, and the popover closes. */
    hide: () => {
      isHiding.current = true
      start.dismiss()
      setIsOpen(false)
    },
    /** For the list: the quiz comes back here, and a step done on the plan goes back to it. */
    inEditor: {
      here,
      onPlanStep: () => {
        isGoingToPlan.current = true
        setIsOpen(false)
      },
    },
    /** A link in the list was followed: the popover closes. */
    onContentClick: (event: { target: EventTarget }) => {
      if (event.target instanceof Element && event.target.closest('a'))
        setIsOpen(false)
    },
    /**
     * On close the focus goes back to the button; to the plan after a step done there; to
     * `afterHide` once the list was hidden.
     */
    onCloseAutoFocus: (event: Event) => {
      if (isGoingToPlan.current) {
        isGoingToPlan.current = false
        event.preventDefault()
        focusEditorCanvas()
        return
      }
      if (!isHiding.current) return
      isHiding.current = false
      event.preventDefault()
      afterHide()
    },
  }
}
