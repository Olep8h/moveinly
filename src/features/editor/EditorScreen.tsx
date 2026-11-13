import { ClientOnly, Link } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
import { ViewControls } from './components/ViewControls'
import { EditorStoreProvider } from './state/EditorStoreProvider'

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(() => import('./canvas/EditorCanvas'))

export function EditorScreen() {
  return (
    <EditorStoreProvider>
      <div className="flex h-dvh flex-col">
        <header className="bg-card flex h-12 shrink-0 items-center justify-between border-b px-4">
          <Link
            to="/"
            className="focus-visible:ring-ring rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2"
          >
            {m.app_name()}
          </Link>
          <LocaleSwitcher />
        </header>
        <main className="relative min-h-0 flex-1">
          <h1 className="sr-only">{m.editor_title()}</h1>
          <ClientOnly>
            <Suspense>
              <EditorCanvas />
            </Suspense>
          </ClientOnly>
          <ViewControls />
        </main>
      </div>
    </EditorStoreProvider>
  )
}
