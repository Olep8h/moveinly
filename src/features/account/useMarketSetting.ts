import { useEffect, useRef, useState } from 'react'
import { useCatalogueMarket } from '#/features/catalogue/useCatalogueMarket'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'

export type MarketSaveStatus = 'idle' | 'saving' | 'saved' | 'failed'

/**
 * The account page's "Country for prices": the account's choice, the visitor's country while
 * there is none (as the catalogue goes by it), and choosing one, with how the last save went. `hasFocus`: the
 * page was opened to change it, so the setting takes the focus once (`sectionRef`).
 */
export function useMarketSetting(ownerId: string, hasFocus: boolean) {
  const market = useCatalogueMarket(ownerId)
  const sectionRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (hasFocus) sectionRef.current?.focus()
  }, [hasFocus])
  const [status, setStatus] = useState<MarketSaveStatus>('idle')
  // Only the latest choice says how it went: an earlier answer arriving late is not news.
  const latest = useRef(0)
  const [attempt, setAttempt] = useState(0)

  const choose = async (next: CatalogueMarket): Promise<void> => {
    const current = latest.current + 1
    latest.current = current
    setAttempt(current)
    setStatus('saving')
    try {
      await market.choose(next)
      if (latest.current === current) setStatus('saved')
    } catch {
      if (latest.current === current) setStatus('failed')
    }
  }

  return {
    sectionRef,
    /**
     * The country checked: the account's choice only. Null when none is chosen (or while it is
     * not known), so choosing the visitor's own country stores it too.
     */
    value: market.market,
    /** Nothing chosen yet: the country the catalogue goes by, from where the visitor is. */
    byLocation:
      !market.isPending && !market.isError && market.market === null
        ? market.visitorMarket
        : null,
    isPending: market.isPending,
    loadFailed: market.isError,
    status,
    /** The latest choice's number: a message about it is a new one, said again. */
    attempt,
    choose: (next: CatalogueMarket) => void choose(next),
  }
}
