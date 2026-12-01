import { useEffect, useRef, useState } from 'react'
import { useCatalogueMarket } from '#/features/catalogue/useCatalogueMarket'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'

export type MarketSaveStatus = 'idle' | 'saving' | 'saved' | 'failed'

/**
 * The account page's "Country for prices": the account's choice, else the visitor's country
 * (as the catalogue goes by it), and choosing one, with how the last save went. `hasFocus`: the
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

  const choose = async (next: CatalogueMarket): Promise<void> => {
    const attempt = latest.current + 1
    latest.current = attempt
    setStatus('saving')
    try {
      await market.choose(next)
      if (latest.current === attempt) setStatus('saved')
    } catch {
      if (latest.current === attempt) setStatus('failed')
    }
  }

  return {
    sectionRef,
    /** The country checked; null while it is not known. */
    value: market.market ?? market.visitorMarket,
    /** Nothing chosen yet: the catalogue goes by where the visitor is. */
    isByLocation:
      !market.isPending && !market.isError && market.market === null,
    isPending: market.isPending,
    loadFailed: market.isError,
    status,
    choose: (next: CatalogueMarket) => void choose(next),
  }
}
