// A `//` comment written between JSX tags is not a comment: it renders as text on the page
// (2026-12-01: one showed at the top of the editor). The linter here has no rule for it, so this
// test reads every component with the TypeScript parser and looks for such text.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

function componentFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory())
      return name === 'paraglide' ? [] : componentFiles(path)
    return path.endsWith('.tsx') ? [path] : []
  })
}

function commentLikeText(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && /^\s*\/[/*]/.test(node.text))
      found.push(`${file}: ${node.text.trim().slice(0, 60)}`)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

describe('JSX text', () => {
  it('no component writes a comment as text between its tags', () => {
    const found = componentFiles('src').flatMap(commentLikeText)
    expect(found).toEqual([])
  })
})
