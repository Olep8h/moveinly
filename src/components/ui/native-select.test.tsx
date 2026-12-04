import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { NativeSelect } from './native-select'

describe('NativeSelect', () => {
  it('draws its own chevron 12 px from the right edge, and keeps the text clear of it', () => {
    const html = renderToStaticMarkup(
      <NativeSelect aria-label="Topic" defaultValue="a">
        <option value="a">A</option>
      </NativeSelect>,
    )
    expect(html).toMatch(/<select[^>]*class="[^"]*appearance-none/)
    expect(html).toMatch(/<select[^>]*class="[^"]*pr-9/)
    expect(html).toMatch(/<select[^>]*class="[^"]*pl-3/)
    const chevron = /<svg[^>]*>/.exec(html)?.[0] ?? ''
    expect(chevron).toContain('aria-hidden="true"')
    expect(chevron).toMatch(/class="[^"]*right-3/)
    expect(chevron).toMatch(/class="[^"]*pointer-events-none/)
    // The same focus as an input.
    expect(html).toMatch(/focus-visible:ring-\[3px\]/)
    expect(html).toContain('aria-label="Topic"')
  })

  it('has a compact size for the editor panel, with the same gap on the right', () => {
    const html = renderToStaticMarkup(
      <NativeSelect density="compact" aria-label="Line up with">
        <option value="">None</option>
      </NativeSelect>,
    )
    expect(html).toMatch(/<select[^>]*class="[^"]*h-7/)
    expect(html).toMatch(/<select[^>]*class="[^"]*pr-8/)
    expect(html).toMatch(/<svg[^>]*class="[^"]*right-3/)
  })

  it('puts the layout class on its box, so the select fills it', () => {
    const html = renderToStaticMarkup(
      <NativeSelect className="flex-1" aria-label="x">
        <option>x</option>
      </NativeSelect>,
    )
    expect(html).toMatch(/^<div[^>]*class="[^"]*flex-1/)
    expect(html).toMatch(/<select[^>]*class="[^"]*w-full/)
  })
})

/** Every `.tsx` under `src`, but the generated and the test files. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory())
      return name === 'paraglide' ? [] : sources(path)
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : []
  })
}

describe('drop-down lists in the app', () => {
  it('are all NativeSelect: no other <select> in the code', () => {
    const others = sources('src').filter(
      (path) =>
        !path.endsWith('native-select.tsx') &&
        /<select[\s>]/.test(readFileSync(path, 'utf8')),
    )
    expect(others).toEqual([])
  })
})
