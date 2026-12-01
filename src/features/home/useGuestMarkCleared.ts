import { useEffect } from 'react'
import { clearGuestMark } from './guestMark'

/**
 * Takes the head script's guest mark off `<html>` once React knows who is there (`isKnown`), and
 * when the buttons go: from then on React alone decides what is shown, also on a later visit to
 * the page within the same document (a signed-in person is never shown a guest's buttons by it).
 */
export function useGuestMarkCleared(isKnown: boolean) {
  useEffect(() => {
    if (isKnown) clearGuestMark()
  }, [isKnown])
  useEffect(() => () => clearGuestMark(), [])
}
