import { useRouter } from '@tanstack/react-router'
import { loadEditorCanvas } from '#/features/editor/canvas/loadEditorCanvas'

/**
 * A1 (owner, 2026-12-05): while a project's card is pointed at or focused, what opening it needs is
 * loaded ahead: the editor's route first, then the canvas's code (Konva), one after the other, so on
 * a slow line the canvas does not hold the editor back.
 */
export function usePreloadProject(projectId: string) {
  const router = useRouter()
  return () => {
    void router
      .preloadRoute({ to: '/projects/$projectId', params: { projectId } })
      .catch(() => undefined)
      .then(() => loadEditorCanvas())
      .catch(() => undefined)
  }
}
