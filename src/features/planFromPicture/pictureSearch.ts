// The address of the guided page, `/projects/new`: `into` names an empty project to fill,
// `draft` a reading to come back to. Anything else, or a value that is not an id, is dropped. Pure.

export interface PictureSearch {
  into?: string
  draft?: string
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
  }
}
