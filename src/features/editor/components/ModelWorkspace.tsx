import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { ModelErrorBoundary } from './ModelErrorBoundary'

// three.js is large: it is fetched when the 3D view is first opened, not with the editor.
const PlanView3D = lazy(() => import('#/features/viewer3d/PlanView3D'))

/** The 3D model of the plan that is being edited, in place of the workspace. */
export function ModelWorkspace(props: { onBack: () => void }) {
  const plan = useEditor((state) => state.plan)
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden">
      <h1 className="sr-only">{m.view3d_label()}</h1>
      <ClientOnly>
        <Suspense
          fallback={
            <p
              role="status"
              className="text-muted-foreground absolute inset-0 flex items-center justify-center"
            >
              {m.projects_loading()}
            </p>
          }
        >
          <ModelErrorBoundary onBack={props.onBack}>
            <PlanView3D plan={plan} />
          </ModelErrorBoundary>
        </Suspense>
      </ClientOnly>
    </main>
  )
}
