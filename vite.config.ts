import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { unstable_readConfig } from 'wrangler'
import { pdfjsWasm, pdfjsWasmBase } from './scripts/vite/pdfjsWasm.ts'
import { PRERENDERED_ADDRESSES } from './src/lib/prerendered.ts'

/** The commit the build is made from ("a1b2c3d", with "+" when files were changed since), or "dev". */
function buildCommit(): string {
  try {
    const run = (command: string) =>
      execSync(command, { encoding: 'utf8' }).trim()
    const isDirty = run('git status --porcelain') !== ''
    return `${run('git rev-parse --short HEAD')}${isDirty ? '+' : ''}`
  } catch {
    return 'dev'
  }
}

/**
 * `vars.APP_ORIGIN` of the environment this build is for (`CLOUDFLARE_ENV`, as the Cloudflare plugin
 * picks it): the one place the site's address is written (src/lib/site.ts). No build without it.
 */
function appOriginOfBuild(): string {
  const environment = process.env.CLOUDFLARE_ENV || undefined
  const { vars } = unstable_readConfig({
    config: 'wrangler.jsonc',
    env: environment,
  })
  const origin = typeof vars.APP_ORIGIN === 'string' ? vars.APP_ORIGIN : ''
  if (!/^https:\/\/[a-z0-9.-]+$/.test(origin))
    throw new Error(
      `wrangler.jsonc: APP_ORIGIN of ${environment ?? 'production'} must be an https origin, not "${origin}".`,
    )
  return origin
}

/**
 * jsPDF asks for these only to turn HTML or SVG into a PDF. The plan is drawn line by line, so
 * they are not installed (`ignoredOptionalDependencies`) and an empty module stands for them.
 */
const unusedPdfParts = Object.fromEntries(
  ['canvg', 'dompurify', 'html2canvas'].map((name) => [
    name,
    fileURLToPath(
      new URL('./src/features/planPdf/unusedPart.ts', import.meta.url),
    ),
  ]),
)

const config = defineConfig({
  // Shown in the interface (the shortcuts dialog), so that a review says which version it was made on.
  define: {
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    // Cloudflare Web Analytics only in the build `pnpm run deploy` makes (src/lib/analytics.ts).
    __ANALYTICS__: JSON.stringify(process.env.MOVEINLY_ANALYTICS === 'on'),
    // Where pdf.js finds its WebAssembly decoders (scripts/vite/pdfjsWasm.ts).
    __PDFJS_WASM_BASE__: JSON.stringify(pdfjsWasmBase()),
    // The site's address, for the public pages' canonical address and previews (src/lib/seo.ts).
    __APP_ORIGIN__: JSON.stringify(appOriginOfBuild()),
  },
  resolve: { tsconfigPaths: true, alias: unusedPdfParts },
  plugins: [
    // Before the Workers runtime, so the dev server answers the decoders itself.
    pdfjsWasm(),
    devtools(),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['url', 'baseLocale'],
      // The Czech home page is "/cs" (its canonical address); links to "/cs/" only met a redirect.
      trailingSlash: 'never',
    }),
    // The app is built for, and in development runs in, the Cloudflare Workers runtime.
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart({
      // The home page and the legal texts are the same for everyone: built once, as files, and served
      // without running the Worker (which has 10 ms of CPU per request on the free plan).
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        // "/cs.html", served at "/cs": no trailing slash is added to the address.
        autoSubfolderIndex: false,
        failOnError: true,
      },
      // Each language is its own file ("/privacy.html", "/cs/privacy.html"); the list is shared
      // with the Worker and the sitemap (src/lib/prerendered.ts).
      pages: PRERENDERED_ADDRESSES.map((path) => ({ path })),
    }),
    viteReact(),
  ],
})

export default config
