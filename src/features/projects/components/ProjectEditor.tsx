import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import {
  Check,
  ChevronLeft,
  CircleAlert,
  Download,
  Loader,
  TriangleAlert,
} from 'lucide-react'
import { repairPlan } from '#/domain'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
import { EditorScreen } from '#/features/editor/EditorScreen'
import { createEditorStore } from '#/features/editor/state/editorStore'
import { m } from '#/paraglide/messages'
import { createAutosave } from '../autosave'
import { markProjectOpen, projectLockName } from '../cloud/accountSync'
import { pullBeforeOpening, pushToAccount } from '../cloud/pushToAccount'
import { browserStorage } from '../browserStorage'
import { downloadProject, downloadRawProject } from '../download'
import { takeImportNotice } from '../importNotice'
import { createPendingSaves } from '../pendingSave'
import { MAX_PROJECT_NAME_LENGTH, cleanProjectName } from '../repository'
import type { PlanDocument } from '#/domain'
import type { SaveStatus } from '../autosave'
import type { Project, StoredProject } from '../repository'

/** Changes are stored this long after the last one: a drag is one save, not a hundred. */
const AUTOSAVE_DELAY_MS = 600
/** How long the project's lock may stay taken before this tab says the project is open elsewhere. */
const LOCK_NOTICE_DELAY_MS = 400

/** What is saved together: the name is part of the project, like the plan. */
interface Snapshot {
  name: string
  plan: PlanDocument
}

/**
 * Opens a project from this browser in the editor and keeps it saved.
 * Browser only (it reads IndexedDB): render it inside `ClientOnly`.
 */
export function ProjectEditor({ projectId }: { projectId: string }) {
  const { repository } = browserStorage()
  const project = useQuery({
    queryKey: ['project', projectId],
    // Signed in: the newest version of the account first, so that the editor does not start from a stale copy.
    queryFn: async () => {
      await pullBeforeOpening()
      return repository.get(projectId)
    },
    // The editor is the owner of the plan while it is open: read once, never from a cache.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })

  if (project.isPending) return <Message text={m.projects_loading()} />
  if (project.isError)
    return <Message isProblem text={m.projects_storage_error()} />
  if (!project.data)
    return (
      <Message
        isProblem
        title={m.projects_not_found_title()}
        text={m.projects_not_found_text()}
      />
    )
  const { plan } = project.data
  if (!plan) return <Unreadable project={project.data} />
  return <OpenProject key={projectId} project={{ ...project.data, plan }} />
}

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

/** A full-page note instead of the editor: loading, or why the project cannot be shown. */
function Message(props: {
  title?: string
  text: string
  isProblem?: boolean
  children?: React.ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      {props.title && (
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
      )}
      <p
        role={props.isProblem ? 'alert' : 'status'}
        className="text-muted-foreground text-pretty"
      >
        {props.text}
      </p>
      {props.isProblem && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {props.children}
          <Button asChild variant="secondary">
            <Link to="/projects">{m.projects_back()}</Link>
          </Button>
        </div>
      )}
    </main>
  )
}

/** A project whose stored plan cannot be read: says why, and lets the user take the data out. */
function Unreadable({ project }: { project: StoredProject }) {
  const { repository } = browserStorage()
  const isDamaged = project.problem === 'damaged'
  return (
    <Message
      isProblem
      title={project.name}
      text={
        isDamaged ? m.projects_problem_damaged() : m.projects_problem_newer()
      }
    >
      {isDamaged && (
        <Button
          variant="outline"
          onClick={() =>
            void repository.getRaw(project.id).then((raw) => {
              if (raw) downloadRawProject(raw.name, raw.plan)
            })
          }
        >
          <Download />
          {m.projects_download_raw()}
        </Button>
      )}
    </Message>
  )
}

function OpenProject(props: { project: Project }) {
  const { repository, images } = browserStorage()
  const [{ project, isRecovered }] = useState(() =>
    withPendingChanges(props.project),
  )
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
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [name, setName] = useState(project.name)
  const [isOpenElsewhere, setIsOpenElsewhere] = useState(false)
  const [hasConflict, setHasConflict] = useState(false)
  const [isNotInAccount, setIsNotInAccount] = useState(false)
  // While this editor has the project, a sync does not replace its plan underneath it.
  useEffect(() => markProjectOpen(project.id), [project.id])
  /** The name as it will be saved: the last one that was not blank. */
  const savedNameRef = useRef(project.name)
  const autosaveRef = useRef<ReturnType<
    typeof createAutosave<Snapshot>
  > | null>(null)

  useEffect(() => {
    const pending = createPendingSaves(window.localStorage)
    // Recovered or repaired: what is on screen is not what is in storage yet.
    const isChangedOnOpen = isRecovered || repaired.removed > 0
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
            // The account cannot take it (it is full, the plan is too large, or another account
            // is signed in): said here, since "Saved" alone would promise more than is true.
            setIsNotInAccount(
              outcome === 'problem' || outcome === 'other-account',
            )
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
  }, [
    store,
    repository,
    project.id,
    project.createdAt,
    isRecovered,
    repaired.removed,
  ])

  // While something is not stored yet, the browser asks before closing or reloading the tab.
  useEffect(() => {
    if (status === 'saved') return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [status])

  // Two tabs on one project would overwrite each other: the one that does not hold the project's
  // lock says so, until the other tab lets go of it.
  useEffect(() => {
    if (!('locks' in navigator)) return
    const closing = new AbortController()
    const lockName = projectLockName(project.id)
    /** Holds the lock until this editor closes. */
    const hold = () =>
      new Promise<void>((resolve) => {
        if (closing.signal.aborted) return resolve()
        closing.signal.addEventListener('abort', () => resolve())
      })

    void (async () => {
      const isFree = await navigator.locks.request(
        lockName,
        { ifAvailable: true },
        async (lock) => {
          if (lock) await hold()
          return lock !== null
        },
      )
      if (isFree || closing.signal.aborted) return
      // Taken. It may be a moment before an editor that has just closed lets go, so the notice
      // waits; then this tab queues for the lock and drops the notice when it gets it.
      const notice = setTimeout(
        () => setIsOpenElsewhere(true),
        LOCK_NOTICE_DELAY_MS,
      )
      try {
        await navigator.locks.request(
          lockName,
          { signal: closing.signal },
          async () => {
            clearTimeout(notice)
            setIsOpenElsewhere(false)
            await hold()
          },
        )
      } finally {
        clearTimeout(notice)
      }
    })().catch(() => {
      // Aborted while waiting for the lock: this editor closed.
    })
    return () => closing.abort()
  }, [project.id])

  useEffect(() => {
    document.title = `${name || project.name} · ${m.app_name()}`
  }, [name, project.name])

  const rename = (text: string) => {
    const cleaned = cleanProjectName(text)
    // A blank name is not a name: keep the one there was.
    if (cleaned === '') return setName(savedNameRef.current)
    setName(cleaned)
    if (cleaned === savedNameRef.current) return
    savedNameRef.current = cleaned
    autosaveRef.current?.schedule({
      name: cleaned,
      plan: store.getState().plan,
    })
  }

  return (
    <EditorScreen
      store={store}
      banner={
        <>
          {isNotInAccount && !hasConflict && (
            <p
              role="status"
              className="flex items-center justify-center gap-3 border-b bg-[#fff4d6] px-4 py-1.5 text-center text-sm"
            >
              {m.sync_editor_not_in_account()}
              <Button asChild variant="outline" size="xs">
                <Link to="/projects">{m.projects_title()}</Link>
              </Button>
            </p>
          )}
          {hasConflict && (
            <p
              role="alert"
              className="flex items-center justify-center gap-3 border-b bg-[#fff4d6] px-4 py-1.5 text-center text-sm"
            >
              {m.sync_editor_conflict()}
              <Button asChild variant="outline" size="xs">
                <Link to="/projects">{m.sync_resolve()}</Link>
              </Button>
            </p>
          )}
          {isRepairNoticeOpen && (
            <p
              role="status"
              className="flex items-center justify-center gap-3 border-b bg-[#fff4d6] px-4 py-1.5 text-center text-sm"
            >
              {importRemoved > 0
                ? m.projects_import_repaired({ count: importRemoved })
                : m.projects_repaired({ count: repaired.removed })}
              <Button
                variant="outline"
                size="xs"
                onClick={() => setIsRepairNoticeOpen(false)}
              >
                {m.projects_dismiss()}
              </Button>
            </p>
          )}
          {isOpenElsewhere && (
            <p
              role="alert"
              className="flex items-center justify-center gap-2 border-b bg-[#fff4d6] px-4 py-1.5 text-center text-sm"
            >
              <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
              {m.projects_open_elsewhere()}
            </p>
          )}
        </>
      }
      header={
        <>
          <div className="flex min-w-0 items-center gap-1">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="-ml-2 shrink-0"
            >
              <Link to="/projects">
                <ChevronLeft />
                {m.projects_back()}
              </Link>
            </Button>
            <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
            <input
              type="text"
              value={name}
              maxLength={MAX_PROJECT_NAME_LENGTH}
              aria-label={m.projects_name_label()}
              data-testid="project-name"
              className="hover:border-input focus-visible:border-input focus-visible:ring-ring h-8 w-56 min-w-0 rounded-md border border-transparent px-2 text-sm font-semibold outline-none focus-visible:ring-2"
              onChange={(event) => {
                const text = event.currentTarget.value
                setName(text)
                // Saved as it is typed, so that leaving the page with the field still focused keeps it.
                const cleaned = cleanProjectName(text)
                if (cleaned !== '' && cleaned !== savedNameRef.current) {
                  savedNameRef.current = cleaned
                  autosaveRef.current?.schedule({
                    name: cleaned,
                    plan: store.getState().plan,
                  })
                }
              }}
              onBlur={(event) => rename(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <SaveIndicator
              status={status}
              onRetry={() => void autosaveRef.current?.retry()}
            />
            <Button
              variant="ghost"
              size="sm"
              title={m.projects_export_note()}
              onClick={() =>
                void downloadProject(name, store.getState().plan, images)
              }
            >
              <Download />
              {m.projects_export()}
            </Button>
            <LocaleSwitcher />
          </div>
        </>
      }
    />
  )
}

/**
 * Tells whether the plan on screen is the plan in storage.
 * Only a failure is announced to a screen reader: "saving, saved" after every change would be noise.
 */
function SaveIndicator(props: { status: SaveStatus; onRetry: () => void }) {
  const { status } = props
  if (status === 'error') {
    return (
      <span
        role="alert"
        className="text-destructive flex items-center gap-1.5 text-sm"
      >
        <CircleAlert className="size-4" aria-hidden="true" />
        {m.save_status_error()}
        <Button variant="outline" size="xs" onClick={props.onRetry}>
          {m.save_retry()}
        </Button>
      </span>
    )
  }
  const isSaved = status === 'saved'
  return (
    <span
      data-testid="save-status"
      className="text-muted-foreground flex items-center gap-1.5 text-sm"
    >
      {isSaved ? (
        <Check className="size-4" aria-hidden="true" />
      ) : (
        <Loader
          className="size-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {isSaved ? m.save_status_saved() : m.save_status_saving()}
    </span>
  )
}
