import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import { pdfjsWasm, pdfjsWasmBase } from './scripts/vite/pdfjsWasm'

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

const config = defineConfig({
  // Shown in the interface (the shortcuts dialog), so that a review says which version it was made on.
  define: {
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    // Cloudflare Web Analytics only in the build `pnpm run deploy` makes (src/lib/analytics.ts).
    __ANALYTICS__: JSON.stringify(process.env.MOVEINLY_ANALYTICS === 'on'),
    // Where pdf.js finds its WebAssembly decoders (scripts/vite/pdfjsWasm.ts).
    __PDFJS_WASM_BASE__: JSON.stringify(pdfjsWasmBase()),
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    // Before the Workers runtime, so the dev server answers the decoders itself.
    pdfjsWasm(),
    devtools(),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      strategy: ['url', 'baseLocale'],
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
      // Each language is its own file ("/privacy.html", "/cs/privacy.html").
      pages: [
        { path: '/' },
        { path: '/cs' },
        { path: '/privacy' },
        { path: '/cs/privacy' },
        { path: '/terms' },
        { path: '/cs/terms' },
      ],
    }),
    viteReact(),
  ],
})

export default config
