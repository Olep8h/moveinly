import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
import { useForgetOwedFocusOnLeave } from './canvas/useOwedFocus'
import { ModelWorkspace } from './components/ModelWorkspace'
import { PlanWorkspace } from './components/PlanWorkspace'
import { ViewSwitch } from './components/ViewSwitch'
import { useEditorView } from './hooks/useEditorView'
import { EditorStoreProvider } from './state/EditorStoreProvider'
import type { ReactNode } from 'react'
import type { EditorStore } from './state/editorStore'

/**
 * The plan editor: a header and the workspace under it.
 * With a `store` it edits that store's plan (an opened project); without one it starts
 * from an empty plan that lives as long as the page. `header` replaces the default header content.
 */
export function EditorScreen(props: {
  store?: EditorStore
  header?: ReactNode
  /** A notice shown across the top, under the header. */
  banner?: ReactNode
}) {
  const { view, setView } = useEditorView()
  useForgetOwedFocusOnLeave()
  return (
    <EditorStoreProvider store={props.store}>
      <div className="flex h-dvh flex-col">
        {/* Three columns (the header's content is two children: its start and its end). The switch
            sits in the middle while both halves have room; the end never gives way (a failed save
            and its "Try again" must stay whole), so the start does: the project's name shrinks. */}
        <header className="bg-card grid h-12 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-3 border-b px-4">
          {props.header ?? (
            <>
              <Link
                to="/"
                className="focus-visible:ring-ring justify-self-start rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2"
              >
                {m.app_name()}
              </Link>
              <div className="justify-self-end">
                <LocaleSwitcher />
              </div>
            </>
          )}
          <ViewSwitch view={view} onChange={setView} />
        </header>
        {props.banner}
        {view === 'model' ? (
          <ModelWorkspace onBack={() => setView('plan')} />
        ) : (
          <PlanWorkspace />
        )}
      </div>
    </EditorStoreProvider>
  )
}
