// How the bundler reaches the app's code, used by the Studio, the CLI (`remotion.config.ts`) and
// the render script. Importing, not copying (README, "Decisions"):
// - `#/...` is `../src/...`, the app's own alias (`#/domain`, `#/lib/motion`, the 3D meshes);
// - bare imports from those files (`zod`, `three`, `@react-three/*`, `react`) resolve to this
//   package's copies first, so there is one React, one three.js and one R3F in the bundle;
// - `?raw` gives a file's text: the logo's paths are read from `docs/brand/`, never retyped.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { WebpackOverrideFn } from '@remotion/bundler'

/**
 * This package's folder, found from where the command runs (the CLI compiles this file to
 * CommonJS, where `import.meta` is empty, so it cannot say where it is itself).
 */
function videoRoot(from: string): string {
  const manifest = path.join(from, 'package.json')
  if (
    existsSync(manifest) &&
    readFileSync(manifest, 'utf8').includes('"moveinly-video"')
  )
    return from
  const parent = path.dirname(from)
  if (parent === from) throw new Error('Run this from the video package')
  return videoRoot(parent)
}

const VIDEO_ROOT = videoRoot(process.cwd())
const REPO_ROOT = path.resolve(VIDEO_ROOT, '..')

export const webpackOverride: WebpackOverrideFn = (config) => {
  const rules = (config.module?.rules ?? []).map((rule) =>
    // The bundler's own rule makes an SVG a file address; a `?raw` one is text instead.
    rule && typeof rule === 'object' && String(rule.test).includes('svg')
      ? { ...rule, resourceQuery: { not: [/raw/] } }
      : rule,
  )
  return {
    ...config,
    resolve: {
      ...config.resolve,
      alias: {
        ...(config.resolve?.alias as Record<string, string> | undefined),
        '#': path.join(REPO_ROOT, 'src'),
      },
      modules: [path.join(VIDEO_ROOT, 'node_modules'), 'node_modules'],
    },
    module: {
      ...config.module,
      rules: [...rules, { resourceQuery: /raw/, type: 'asset/source' }],
    },
  }
}
