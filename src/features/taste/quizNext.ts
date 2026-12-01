import { safeNextPath } from '#/features/account/nextPath'

/** Where the quiz's "continue" goes: the `next` it was opened with when that is a path of this app, else the projects. */
export function quizNext(search: { next?: unknown }): string {
  return safeNextPath(search.next) ?? '/projects'
}

/** The quiz's own address with its `next` (a path already checked): where signing in from the result comes back to. */
export function quizReturn(next: string | null): string {
  return next === null
    ? '/style'
    : `/style?${new URLSearchParams({ next }).toString()}`
}
