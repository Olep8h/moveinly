import { useCallback, useEffect, useState } from 'react'
import { localizeHref } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { browserStorage } from './browserStorage'
import {
  createDexieSyncStateStore,
  watchSyncState,
} from './cloud/dexieSyncStateStore'
import { pushToAccount } from './cloud/pushToAccount'
import { projectLinkOf, shareChoiceOf, shareMethodOf } from './share'
import type { ShareChoice, ShareData } from './share'

/** What the line says after an action; null while there is nothing to say. */
export type ShareNote =
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'save-failed'; reason: 'offline' | 'problem' | 'conflict' }
  | { kind: 'copied' }
  | { kind: 'show'; url: string }

/**
 * "Send link" for a project open on a phone (answer 5): whether the account has it (`link`) or it
 * must be saved there first (`save-first`, by the same push the editor does after every save),
 * and the sending itself: the share sheet, else the clipboard, else the address on screen.
 * Browser only; `choice` is null until the sync state has been read, and follows it from then on:
 * the editor sends a new project by itself after its first save.
 */
export function useShareProject(props: {
  projectId: string
  ownerId: string
  name: string
}) {
  const { projectId, ownerId } = props
  const [choice, setChoice] = useState<ShareChoice | null>(null)
  const [note, setNote] = useState<ShareNote | null>(null)

  const readChoice = useCallback(async () => {
    const states = createDexieSyncStateStore(browserStorage().database)
    const state = await states.get(projectId).catch(() => undefined)
    const next = shareChoiceOf(state, ownerId)
    setChoice(next)
    return next
  }, [projectId, ownerId])

  useEffect(
    () =>
      watchSyncState(browserStorage().database, projectId, (state) =>
        setChoice(shareChoiceOf(state, ownerId)),
      ),
    [projectId, ownerId],
  )

  const saveToAccount = async () => {
    setNote({ kind: 'saving' })
    const outcome = await pushToAccount(projectId).catch(() => null)
    const next = await readChoice()
    if (next === 'link') return setNote({ kind: 'saved' })
    setNote({
      kind: 'save-failed',
      reason:
        outcome === 'problem' || outcome === 'conflict' ? outcome : 'offline',
    })
  }

  const sendLink = async () => {
    const url = projectLinkOf(
      window.location.origin,
      localizeHref(`/projects/${projectId}`),
    )
    const data: ShareData = {
      title: props.name,
      text: m.editor_phone_share_text(),
      url,
    }
    const method = shareMethodOf(navigator, data)
    if (method === 'share') {
      try {
        await navigator.share(data)
        setNote(null)
      } catch (error) {
        // Closed without sharing: nothing to say. Refused (no user gesture left): copy instead.
        if (error instanceof DOMException && error.name === 'AbortError') return
        await copy(url)
      }
      return
    }
    if (method === 'clipboard') return copy(url)
    setNote({ kind: 'show', url })
  }

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setNote({ kind: 'copied' })
    } catch {
      setNote({ kind: 'show', url })
    }
  }

  return { choice, note, saveToAccount, sendLink }
}
