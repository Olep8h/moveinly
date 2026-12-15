import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
  notFound,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'

import { getLocale } from '#/paraglide/runtime'
import { beaconScript, isAnalyticsBuild } from '#/lib/analytics'
import { isMissingIn } from '#/lib/pageAddresses'
import { staleChunkScript } from '#/lib/staleChunks'
import { m } from '#/paraglide/messages'
import { registerSessionEndedHandler } from '#/features/account/sessionEndedHandler'
import { FeedbackDialog } from '#/features/feedback/components/FeedbackDialog'

import appCss from '../styles.css?url'
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import interLatinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2?url'

import type { QueryClient } from '@tanstack/react-query'

// A session that ended elsewhere takes its account's projects out of this browser, wherever it is noticed.
if (typeof window !== 'undefined') registerSessionEndedHandler()

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  beforeLoad: ({ location }) => {
    // Other redirect strategies are possible; see
    // https://github.com/TanStack/router/tree/main/examples/react/i18n-paraglide#offline-redirect
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', getLocale())
    }
    // A public page that has no version in this language: its route is not an address of ours.
    if (isMissingIn(location.pathname, getLocale())) throw notFound()
  },

  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'moveinly',
      },
      // The icons and the manifest are in `public/`, from `docs/brand/symbol/` (`head-snippet.html`).
      { name: 'theme-color', content: '#0075de' },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      // Inter's faces are fetched with the page, not once the first layout asks for them, so the
      // text is usually set in Inter from the first paint and does not reflow when it arrives:
      // Latin everywhere, Latin Extended (ě, ř, č) where Czech is the page's language.
      ...(getLocale() === 'cs'
        ? [interLatin, interLatinExt]
        : [interLatin]
      ).map((href) => ({
        rel: 'preload',
        href,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
      })),
      { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/site.webmanifest' },
    ],
    scripts: [
      // First in the head: a page that outlived a deploy reloads once (`staleChunks.ts`).
      {
        children: staleChunkScript({
          text: m.stale_version_text(),
          action: m.stale_version_reload(),
        }),
      },
      ...analyticsScripts(),
    ],
  }),
  shellComponent: RootDocument,
})

/** Cloudflare Web Analytics' beacon, in the production build only (no cookies, no consent needed). */
function analyticsScripts() {
  const beacon = beaconScript(isAnalyticsBuild())
  return beacon ? [beacon] : []
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // The home page's head script may mark `<html>` before React hydrates it (`guestMark.ts`).
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        {/* "Tell us what's missing", opened in place from any page's header (closed: nothing). */}
        <FeedbackDialog />
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
