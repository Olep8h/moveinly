// What the account left on the server besides its projects, taste and settings: its funnel events
// (`/api/events`), the messages it sent through the feedback form (`/api/feedback/mine`) and its
// access to "Plan from a picture" with its generations (`/api/ai-access`).
// Removed when the account is closed (`closeAccount`); each request names the account it is for.

type Send = (url: string, init: RequestInit) => Promise<Response>

export function accountRecordsOf(
  ownerId: string,
  send: Send = (url, init) => fetch(url, init),
) {
  const remove = async (url: string): Promise<void> => {
    const response = await send(url, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'x-owner-id': ownerId },
    })
    if (!response.ok) throw new Error(`${url}: ${response.status}`)
  }
  return {
    removeEvents: () => remove('/api/events'),
    /** Rejects while a message's screenshot could not be deleted: closing stops and can be tried again. */
    removeFeedback: () => remove('/api/feedback/mine'),
    /** The request for "Plan from a picture" (with the address) and the generations log. */
    removeAiAccess: () => remove('/api/ai-access'),
  }
}
