import { useLocation } from '@tanstack/react-router'

import { m } from '#/paraglide/messages'
import { getLocale, locales, localizeHref } from '#/paraglide/runtime'
import type { Locale } from '#/paraglide/runtime'

const localeNames: Record<Locale, () => string> = {
  en: m.locale_en,
  cs: m.locale_cs,
}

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
          href={localizeHref(pathname, { locale })}
          lang={locale}
          hrefLang={locale}
          aria-current={locale === current ? 'true' : undefined}
          className="text-muted-foreground hover:text-foreground aria-[current]:bg-secondary aria-[current]:text-foreground focus-visible:ring-ring rounded-md px-2.5 py-1 text-sm font-medium outline-none focus-visible:ring-2"
        >
          {localeNames[locale]()}
        </a>
      ))}
    </nav>
  )
}
