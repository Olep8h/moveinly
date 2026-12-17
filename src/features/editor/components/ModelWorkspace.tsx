import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy, useMemo, useState } from 'react'
import { LoadingMark } from '#/components/states/LoadingMark'
import { LoadingState } from '#/components/states/LoadingState'
import { m } from '#/paraglide/messages'
import { useModelShortcuts } from '../hooks/useModelShortcuts'
import { useEditor } from '../state/EditorStoreProvider'
import { ModelErrorBoundary } from './ModelErrorBoundary'

// three.js is large: it is fetched when the 3D view is first opened, not with the editor.
const PlanView3D = lazy(() => import('#/features/viewer3d/PlanView3D'))

/** The 3D model of the plan that is being edited, in place of the workspace. */
export function ModelWorkspace(props: { onBack: () => void }) {
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const canvas = useEditor((state) => state.canvasSize)
  // A2: the camera swings from what the canvas showed, and back to it.
  const planView = useMemo(
    () => (canvas ? { viewport, canvas } : null),
    [viewport, canvas],
  )
  // Kept as the view is asked for: it takes the focus as it appears only if that has not moved.
  const [focusedBefore] = useState(() => document.activeElement)
  useModelShortcuts()
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden">
      <h1 className="sr-only">{m.view3d_label()}</h1>
      <ClientOnly>
        <Suspense
          // The model's own ground while three.js comes, with the brand's symbol (H4).
          fallback={
            <LoadingState className="absolute inset-0">
              <LoadingMark />
            </LoadingState>
          }
        >
          <ModelErrorBoundary onBack={props.onBack}>
            <PlanView3D
              plan={plan}
              planView={planView}
              focusedBefore={focusedBefore}
            />
          </ModelErrorBoundary>
        </Suspense>
      </ClientOnly>
    </main>
  )
}
