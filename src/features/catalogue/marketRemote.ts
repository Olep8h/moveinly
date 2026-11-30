// The catalogue's market the account chose, over the app's own server (`/api/catalogue/market`).
type Market = 'cz' | 'sk'

/** The account's market requests; each names the account it is for. They reject when the server says no. */
export function catalogueMarketOf(ownerId: string) {
  const ask = async (
    method: 'GET' | 'PUT' | 'DELETE',
    market?: Market,
  ): Promise<Market | null> => {
    const response = await fetch('/api/catalogue/market', {
      method,
      credentials: 'same-origin',
      headers: {
        'x-owner-id': ownerId,
        ...(market === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: market === undefined ? undefined : JSON.stringify({ market }),
    })
    if (!response.ok) throw new Error(`market: ${response.status}`)
    const json = (await response.json()) as { market?: unknown }
    return json.market === 'cz' || json.market === 'sk' ? json.market : null
  }
  return {
    get: () => ask('GET'),
    set: (market: Market) => ask('PUT', market),
    async remove(): Promise<void> {
      await ask('DELETE')
    },
  }
}
