import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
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
      // The home page is the same for everyone: it is built once, as a file, and served
      // without running the Worker (which has 10 ms of CPU per request on the free plan).
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        // "/cs.html", served at "/cs": no trailing slash is added to the address.
        autoSubfolderIndex: false,
        failOnError: true,
      },
      pages: [{ path: '/' }, { path: '/cs' }],
    }),
    viteReact(),
  ],
})

export default config
