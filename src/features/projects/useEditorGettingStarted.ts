import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { focusEditorCanvas } from '#/features/editor/canvas/focus'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { takeInAccount } from './cloud/accountSync'
import { knownProjects } from './knownProjects'
import { useGettingStarted } from './useGettingStarted'
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository, StoredProject } from './repository'

/**
 * "Getting started" behind a button in the editor's header. The open project is counted from the
 * editor's plan as it is now, so the count follows every edit; the account's other projects are
 * read when the editor opens and again each time the list is opened. The list stays open until it
 * is closed, even when the last step gets done meanwhile ("All done"); after that the button goes.
 * Inside the editor's store provider; browser only.
 */
export function useEditorGettingStarted(
  user: SessionUser,
  repository: ProjectRepository,
  projectId: string,
  /** Where the focus goes once the button is gone (the list was hidden, or all five are done). */
  afterHide: () => void,
) {
  const [projects, setProjects] = useState<StoredProject[]>()
  /** The first read failed: no skeleton waits for a list that is not coming. */
  const [hasReadFailed, setHasReadFailed] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const isHiding = useRef(false)
  /** A step done on the plan was picked: on close the focus goes to the plan. */
  const isGoingToPlan = useRef(false)
  const here = useRouterState({ select: (state) => state.location.pathname })
  const isMounted = useRef(true)

  const read = useCallback(() => {
    // Counted only once the account's projects are known: not from a list still on its way.
    knownProjects(repository, () => takeInAccount(user.id)).then(
      (list) => {
        if (isMounted.current) setProjects(list)
      },
      // Not readable now: the button keeps what it had (or stays away).
      () => {
        if (isMounted.current) setHasReadFailed(true)
      },
    )
  }, [repository, user.id])

  useEffect(() => {
    isMounted.current = true
    read()
    return () => {
      isMounted.current = false
    }
  }, [read])

  const itemCount = useEditor((state) => state.plan.items.length)
  const productCount = useEditor((state) => state.plan.products.length)
  const start = useGettingStarted(user, projects, {
    id: projectId,
    itemCount,
    productCount,
  })
  // Read on close: whether the button is still there once the list closes.
  const isShownRef = useRef(start.isShown)
  useEffect(() => {
    isShownRef.current = start.isShown
  }, [start.isShown])

  return {
    ticks: start.ticks,
    next: start.next,
    /** The button: while the list is wanted, and while it is open. */
    isShown: start.isShown || isOpen,
    /** A skeleton of the button while the list is worked out (none for one known to be hidden). */
    isLoading:
      !isOpen &&
      start.phase === 'loading' &&
      !(hasReadFailed && projects === undefined),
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
    /**
     * On open the focus goes to the next step (or the list's heading when none is left), not to
     * the first thing in it, Hide: a second Enter would hide the list for the account.
     */
    onOpenAutoFocus: (event: Event) => {
      event.preventDefault()
      const content = event.currentTarget
      if (!(content instanceof HTMLElement)) return
      const target =
        content.querySelector<HTMLElement>('[data-next-step]') ??
        content.querySelector<HTMLElement>('h2')
      target?.focus()
    },
    /** A link in the list was followed: the popover closes. */
    onContentClick: (event: { target: EventTarget }) => {
      if (event.target instanceof Element && event.target.closest('a'))
        setIsOpen(false)
    },
    /**
     * On close the focus goes back to the button; to the plan after a step done there; to
     * `afterHide` when the button goes (the list was hidden, or all five are done).
     */
    onCloseAutoFocus: (event: Event) => {
      if (isGoingToPlan.current) {
        isGoingToPlan.current = false
        event.preventDefault()
        focusEditorCanvas()
        return
      }
      if (!isHiding.current && isShownRef.current) return
      isHiding.current = false
      event.preventDefault()
      afterHide()
    },
  }
}
