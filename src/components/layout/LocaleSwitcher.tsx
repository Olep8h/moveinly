import { useLocation } from '@tanstack/react-router'

import { hrefIn } from '#/lib/pageAddresses'
import { m } from '#/paraglide/messages'
import { getLocale, locales } from '#/paraglide/runtime'
import type { Locale } from '#/paraglide/runtime'

const localeNames: Record<Locale, () => string> = {
  en: m.locale_en,
  cs: m.locale_cs,
}

/**
 * The languages, as links to the same page in each (the home page of one the page does not have). On a phone (owner, 2026-12-05: the header must
 * fit 360 px) only the other language, as its code (EN, CS).
 */
export function LocaleSwitcher() {
  const current = getLocale()
  // The router sees de-localized paths, so this is the locale-neutral pathname.
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <nav aria-label={m.language_label()} className="flex items-center gap-1">
      {locales.map((locale) => (
        // Plain anchors on purpose: a full document navigation keeps URL, SSR HTML
        // and client locale in sync, and the switcher works before hydration.
        <a
          key={locale}
          href={hrefIn(pathname, locale)}
          lang={locale}
          hrefLang={locale}
          aria-current={locale === current ? 'true' : undefined}
          className="text-muted-foreground hover:text-foreground aria-[current]:bg-secondary max-sm:aria-[current]:hidden aria-[current]:text-foreground focus-visible:ring-ring rounded-md px-2.5 py-1 text-sm font-medium outline-none focus-visible:ring-2"
        >
          <span className="sm:hidden">{locale.toUpperCase()}</span>
          <span className="max-sm:hidden">{localeNames[locale]()}</span>
        </a>
      ))}
    </nav>
  )
}
