import { useEffect, useRef } from 'react'
import { useIsPhoneLayout } from '#/features/editor/phone/EditorLayoutContext'
import {
  useEditor,
  useEditorStore,
} from '#/features/editor/state/EditorStoreProvider'
import { useGettingStartedFlags } from './useGettingStartedFlags'

/**
 * Opens the editor's tour the first time an account opens a project on a computer or a tablet, and
 * tells the account once it is closed. Nothing while the account has not said: a tour seen before
 * must not come back because of a bad connection. Inside the editor's store provider.
 */
export function useFirstTour(ownerId: string) {
  const store = useEditorStore()
  const isPhone = useIsPhoneLayout()
  const { flags, markTourSeen } = useGettingStartedFlags(ownerId)
  const isWanted = flags.tourSeen === false && !isPhone
  const hasOpened = useRef(false)
  const isOpen = useEditor((state) => state.tourStep !== null)

  useEffect(() => {
    if (!isWanted || hasOpened.current) return
    hasOpened.current = true
    store.getState().setTourStep(0)
  }, [store, isWanted])

  useEffect(() => {
    if (
      isWanted &&
      hasOpened.current &&
      !isOpen &&
      store.getState().tourStep === null
    )
      markTourSeen()
    // `markTourSeen` is new on every render; it is called when the tour closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWanted, isOpen, store])
}
