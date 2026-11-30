import { useEffect, useRef, useState } from 'react'
import { createAutosave } from './autosave'
import { pushToAccount } from './cloud/pushToAccount'
import { createPendingSaves } from './pendingSave'
import type { PlanDocument } from '#/domain'
import type { EditorStore } from '#/features/editor/state/editorStore'
import type { SaveStatus } from './autosave'
import type { Project, ProjectRepository } from './repository'

/** Changes are stored this long after the last one: a drag is one save, not a hundred. */
const AUTOSAVE_DELAY_MS = 600

/** What is saved together: the name is part of the project, like the plan. */
interface Snapshot {
  name: string
  plan: PlanDocument
}

/**
 * Keeps an open project saved: every change of the plan or the name goes to the browser
 * database a moment later, and on to the account when someone is signed in. What is not stored
 * yet when the page is left is put aside, and picked up the next time the project is opened.
 * `isChangedOnOpen`: what the editor shows already differs from what is stored (recovered or repaired).
 * `repository` is the account's own (`ownedBrowserRepository`): a project removed underneath the
 * editor (a sign-out in another tab) is stored again as the account's, never as nobody's.
 */
export function useProjectSaving(
  project: Project,
  store: EditorStore,
  isChangedOnOpen: boolean,
  repository: ProjectRepository,
) {
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [hasConflict, setHasConflict] = useState(false)
  const [isNotInAccount, setIsNotInAccount] = useState(false)
  /** The name as it will be saved: the last one that was not blank. */
  const savedNameRef = useRef(project.name)
  const autosaveRef = useRef<ReturnType<
    typeof createAutosave<Snapshot>
  > | null>(null)

  useEffect(() => {
    const pending = createPendingSaves(window.localStorage)
    let isStored = !isChangedOnOpen
    const autosave = createAutosave<Snapshot>({
      delayMs: AUTOSAVE_DELAY_MS,
      save: async (snapshot) => {
        await repository.save({
          id: project.id,
          createdAt: project.createdAt,
          ...snapshot,
        })
        // Signed in: what was just stored goes on to the account. A conflict with another
        // device is not settled here: the projects page asks the user.
        void pushToAccount(project.id)
          .then((outcome) => {
            setHasConflict(outcome === 'conflict')
            // The account cannot take it (it is full, or the plan is too large): said here,
            // since "Saved" alone would promise more than is true.
            setIsNotInAccount(outcome === 'problem')
          })
          .catch(() => {})
        // In storage for good: the copy put aside on the way out is not needed, unless something
        // newer than what was just stored is already waiting (it may have been put aside meanwhile).
        if (
          snapshot.plan === store.getState().plan &&
          snapshot.name === savedNameRef.current
        )
          pending.clear(project.id)
      },
      onStatus: (next) => {
        isStored = next === 'saved'
        setStatus(next)
      },
    })
    autosaveRef.current = autosave
    const current = (): Snapshot => ({
      name: savedNameRef.current,
      plan: store.getState().plan,
    })
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.plan !== previous.plan) autosave.schedule(current())
    })
    if (isChangedOnOpen) autosave.schedule(current())
    void store.getState().loadUnderlayImage()

    // Leaving the page, switching tabs or apps: store what is waiting right away.
    // The write to the database may not finish before the page is gone, so the state is also put
    // aside where writing is immediate; it is picked up the next time the project is opened.
    const flush = () => {
      if (!isStored) pending.put(project.id, { ...current(), at: Date.now() })
      void autosave.flush()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pagehide', flush)

    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pagehide', flush)
      autosaveRef.current = null
      // If storing fails for good after the editor is gone, the next visit still finds the changes.
      if (!isStored) pending.put(project.id, { ...current(), at: Date.now() })
      // Going back to the list: one more attempt to store what is waiting. If it fails, the copy put
      // aside above is what the next visit opens; this editor must not go on writing after it is gone.
      void autosave.flush().finally(() => autosave.dispose())
    }
  }, [store, repository, project.id, project.createdAt, isChangedOnOpen])

  return {
    status,
    /** The project was also changed on another device: the projects page settles that. */
    hasConflict,
    /** Stored here, but the account could not take it. */
    isNotInAccount,
    /** The name the project is saved under. */
    savedName: () => savedNameRef.current,
    /** Saves the project under a new name; nothing happens when it is the name it has. */
    saveName: (name: string) => {
      if (name === savedNameRef.current) return
      savedNameRef.current = name
      autosaveRef.current?.schedule({ name, plan: store.getState().plan })
    },
    /** Tries again right away after a failed save. */
    retry: () => void autosaveRef.current?.retry(),
  }
}
