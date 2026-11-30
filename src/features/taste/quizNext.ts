import { safeNextPath } from '#/features/account/nextPath'

/** Where the quiz's "continue" goes: the `next` it was opened with when that is a path of this app, else the projects. */
export function quizNext(search: { next?: unknown }): string {
  return safeNextPath(search.next) ?? '/projects'
}
