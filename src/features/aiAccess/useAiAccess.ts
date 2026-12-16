import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { track } from '#/features/events/track'
import { accessViewOf, isNoteTooLong } from './accessView'
import { AI_ACCESS_QUERY_KEY, aiAccessOf } from './remote'

/**
 * The account page's "Plan from a picture (beta)": the account's access, and asking for it with
 * an optional note. The note stays in the field when sending fails.
 */
export function useAiAccess(ownerId: string) {
  const queryClient = useQueryClient()
  const key = AI_ACCESS_QUERY_KEY(ownerId)
  const access = useQuery({
    queryKey: key,
    queryFn: () => aiAccessOf(ownerId).get(),
    retry: 1,
  })
  const [note, setNote] = useState('')
  const request = useMutation({
    mutationFn: (text: string) => aiAccessOf(ownerId).request(text),
    onSuccess: (answer) => {
      track('plan_picture_requested')
      queryClient.setQueryData(key, answer)
    },
  })
  const tooLong = isNoteTooLong(note)

  return {
    /** Undefined while it is not known. */
    view: access.data === undefined ? undefined : accessViewOf(access.data),
    loadFailed: access.isError && access.data === undefined,
    retry: () => void access.refetch(),
    note,
    setNote,
    noteTooLong: tooLong,
    isSending: request.isPending,
    sendFailed: request.isError,
    send: () => {
      if (!tooLong && !request.isPending) request.mutate(note)
    },
  }
}
