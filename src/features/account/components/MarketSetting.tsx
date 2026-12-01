import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { marketCurrency, marketName } from '#/features/catalogue/marketLine'
import { useMarketSetting } from '../useMarketSetting'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'

const MARKETS: CatalogueMarket[] = ['cz', 'sk']

/**
 * "Country for prices" on the account page: whose shops, prices and delivery the catalogue
 * shows. Saved as soon as a country is chosen; the result is said, a failure as an alert.
 * Opened from the catalogue (`hasFocus`), it takes the focus and offers the way `back`.
 */
export function MarketSetting(props: {
  userId: string
  hasFocus: boolean
  /** The page the catalogue's "Change" came from; null: no way back is shown. */
  back: string | null
}) {
  const setting = useMarketSetting(props.userId, props.hasFocus)
  const hintId = useId()
  const locationId = useId()
  const legendId = useId()
  const name = useId()
  return (
    <section
      ref={setting.sectionRef}
      tabIndex={-1}
      aria-labelledby={legendId}
      className="border-t pt-6 outline-none"
    >
      <fieldset
        aria-describedby={
          setting.byLocation === null ? hintId : `${hintId} ${locationId}`
        }
        disabled={setting.isPending}
        className="flex min-w-0 flex-col gap-2"
      >
        <legend id={legendId} className="mb-2 font-semibold">
          {m.account_market_legend()}
        </legend>
        <p id={hintId} className="text-muted-foreground text-sm text-pretty">
          {m.account_market_hint()}
        </p>
        {setting.byLocation !== null && (
          <p id={locationId} className="text-sm">
            {m.account_market_by_location({
              country: marketName(setting.byLocation),
            })}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          {MARKETS.map((market) => (
            <label
              key={market}
              className="flex w-fit cursor-pointer items-center gap-2 text-sm has-disabled:cursor-default has-disabled:opacity-60"
            >
              <input
                type="radio"
                name={name}
                value={market}
                checked={setting.value === market}
                onChange={() => setting.choose(market)}
                className="accent-primary size-4"
              />
              {marketName(market)}
              <span className="text-muted-foreground">
                {marketCurrency(market)}
              </span>
            </label>
          ))}
        </div>
        {setting.loadFailed && (
          <p className="text-muted-foreground text-sm text-pretty">
            {m.account_market_unavailable()}
          </p>
        )}
        <p role="status" className="text-muted-foreground min-h-5 text-sm">
          {setting.status === 'saving' && m.account_market_saving()}
          {setting.status === 'saved' &&
            setting.value !== null &&
            m.account_market_saved({ country: marketName(setting.value) })}
        </p>
        {setting.status === 'failed' && (
          // Keyed by the attempt: a repeated failure is a new alert, so it is said again.
          <p
            key={setting.attempt}
            role="alert"
            className="text-destructive text-sm text-pretty"
          >
            {m.account_market_failed()}
          </p>
        )}
      </fieldset>
      {props.back !== null && (
        // `back` is a whole path with its search (already checked): the router takes `href` over `to`.
        <Link
          to="."
          href={props.back}
          className="text-primary focus-visible:ring-ring mt-1 inline-block rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
        >
          {m.account_market_back()}
        </Link>
      )}
    </section>
  )
}
