import type { Page, Request, Route } from '@playwright/test'

/** A project as the account holds it (`CloudProject` on the server). */
export interface AccountProject {
  id: string
  name: string
  plan: Record<string, unknown>
  revision: number
  createdAt: number
  updatedAt: number
}

/** An empty plan of the current schema, as the server would hand it out. */
export function emptyPlan(): Record<string, unknown> {
  return {
    schemaVersion: 6,
    units: 'mm',
    ceilingHeight: 2600,
    wallThickness: 150,
    rooms: [],
    walls: [],
    structures: [],
    openings: [],
    items: [],
    products: [],
  }
}

/** A project of the account, changed `minutesAgo` minutes ago. */
export function accountProject(
  id: string,
  name: string,
  minutesAgo = 5,
): AccountProject {
  const at = Date.now() - minutesAgo * 60_000
  return {
    id,
    name,
    plan: emptyPlan(),
    revision: 1,
    createdAt: at,
    updatedAt: at,
  }
}

type SerovalNode = {
  t: number
  i?: number
  s?: unknown
  a?: Array<SerovalNode | null>
  p?: { k: string[]; v: SerovalNode[] }
}

/**
 * Reads the plain values of a server function's payload (seroval's JSON: numbers, strings,
 * constants, arrays, objects); anything else reads as undefined. Enough to tell what is asked.
 */
function decode(node: SerovalNode | null, seen: Map<number, unknown>): unknown {
  if (node === null) return undefined
  switch (node.t) {
    case 0:
    case 1:
      return node.s
    case 2:
      return [null, undefined, true, false][node.s as number]
    case 4:
      return seen.get(node.i ?? -1)
    case 9: {
      const array: unknown[] = []
      if (node.i !== undefined) seen.set(node.i, array)
      for (const item of node.a ?? []) array.push(decode(item, seen))
      return array
    }
    case 10:
    case 11: {
      const object: Record<string, unknown> = {}
      if (node.i !== undefined) seen.set(node.i, object)
      node.p?.k.forEach((key, index) => {
        object[key] = decode(node.p?.v[index] ?? null, seen)
      })
      return object
    }
    default:
      return undefined
  }
}

/** What a request to the projects' server function asks; null for any other server function. */
export function projectsRequestOf(
  request: Request,
): { action: string; ownerId: string; id?: string } | null {
  if (request.method() !== 'POST') return null
  try {
    const body = JSON.parse(request.postData() ?? '') as { t?: SerovalNode }
    const payload = decode(body.t ?? null, new Map()) as
      | { data?: { protocol?: number; request?: Record<string, unknown> } }
      | undefined
    const asked = payload?.data?.request
    if (typeof payload?.data?.protocol !== 'number' || !asked) return null
    if (typeof asked.action !== 'string' || typeof asked.ownerId !== 'string')
      return null
    return {
      action: asked.action,
      ownerId: asked.ownerId,
      id: typeof asked.id === 'string' ? asked.id : undefined,
    }
  } catch {
    return null
  }
}

/** Answers a server function call with `value`, as the server does (not serialized). */
export function answer(route: Route, value: unknown) {
  return route.fulfill({ json: { result: value } })
}

/**
 * Stands in for the account's projects on the server: every account can be reached and holds
 * `projectsOf(ownerId)`, but takes no writes now (they stay "not sent" in the browser, as when
 * the real server cannot be reached). Any other server function goes on as it is.
 */
export function answerProjects(
  route: Route,
  projectsOf: (ownerId: string) => AccountProject[],
) {
  const asked = projectsRequestOf(route.request())
  if (!asked) return route.fallback()
  const projects = projectsOf(asked.ownerId)
  if (asked.action === 'list')
    return answer(route, {
      status: 'ok',
      action: 'list',
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        revision: project.revision,
        updatedAt: project.updatedAt,
        isDeleted: false,
      })),
    })
  if (asked.action === 'get')
    return answer(route, {
      status: 'ok',
      action: 'get',
      project: projects.find((project) => project.id === asked.id) ?? null,
    })
  return answer(route, { status: 'unavailable' })
}

/** From now on the account takes every project sent to it. Gives the ids in the order they came. */
export async function takeProjects(
  page: Page,
  onPut?: (id: string) => void,
): Promise<string[]> {
  const taken: string[] = []
  await page.route('**/_serverFn/**', async (route) => {
    const asked = projectsRequestOf(route.request())
    if (asked?.action !== 'put' || asked.id === undefined)
      return route.fallback()
    taken.push(asked.id)
    onPut?.(asked.id)
    const now = Date.now()
    return answer(route, {
      status: 'ok',
      action: 'put',
      result: {
        ok: true,
        project: {
          id: asked.id,
          name: 'My flat',
          plan: {},
          revision: taken.length,
          createdAt: now,
          updatedAt: now,
        },
      },
    })
  })
  return taken
}
