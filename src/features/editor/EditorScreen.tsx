import { Link } from '@tanstack/react-router'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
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
  return (
    <EditorStoreProvider store={props.store}>
      <div className="flex h-dvh flex-col">
        <header className="bg-card relative flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
          {props.header ?? (
            <>
              <Link
                to="/"
                className="focus-visible:ring-ring rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2"
              >
                {m.app_name()}
              </Link>
              <LocaleSwitcher />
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
