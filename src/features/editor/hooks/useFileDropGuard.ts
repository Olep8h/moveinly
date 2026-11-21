import { useEffect } from 'react'

/** Anywhere on the page, a dropped file must not make the browser open it: the plan would be lost. */
export function useFileDropGuard(): void {
  useEffect(() => {
    const blockFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', blockFileNavigation)
    window.addEventListener('drop', blockFileNavigation)
    return () => {
      window.removeEventListener('dragover', blockFileNavigation)
      window.removeEventListener('drop', blockFileNavigation)
    }
  }, [])
}
