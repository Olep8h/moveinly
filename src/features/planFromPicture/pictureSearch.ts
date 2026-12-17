// The address of the guided page, `/projects/new`: `into` names an empty project to fill,
// `draft` a reading to come back to, `start=size` the form "From the size of your flat" (with `area`
// and `layout` it comes filled in: `templateSearch.ts`). Anything else, or a value that is not an id,
// is dropped. Pure.
import { templateSearchOf } from '#/features/projectStart/templateSearch'
import type { TemplateSearch } from '#/features/projectStart/templateSearch'

export interface PictureSearch extends TemplateSearch {
  into?: string
  draft?: string
  start?: 'size'
}

const ID = /^[A-Za-z0-9_-]{1,64}$/

const idOf = (value: unknown): string | undefined =>
  typeof value === 'string' && ID.test(value) ? value : undefined

export function pictureSearchOf(
  search: Record<string, unknown>,
): PictureSearch {
  const into = idOf(search.into)
  const draft = idOf(search.draft)
  return {
    ...(into === undefined ? {} : { into }),
    ...(draft === undefined ? {} : { draft }),
    // A reading to come back to is what the page was opened for.
    ...(search.start === 'size' && draft === undefined
      ? { start: 'size' as const, ...templateSearchOf(search) }
      : {}),
  }
}
