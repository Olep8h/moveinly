import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { answerTasteRequest } from './api'
import { BOHO } from '#/domain/taste/answersV2.fixture'
import { PICKS_A } from './answers.fixture'
import { getTaste, saveTaste } from './store'
import type { ProjectsDb } from '#/server/projects/store'

const URL = 'https://app.test/api/taste'
const ORIGIN = 'https://app.test'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

function request(
  method: string,
  options: {
    body?: unknown
    raw?: string
    owner?: string
    origin?: string
  } = {},
): Request {
  const headers: Record<string, string> = {
    'x-owner-id': options.owner ?? 'ann',
  }
  if (method !== 'GET') headers.origin = options.origin ?? ORIGIN
  const body =
    options.raw ??
    (options.body === undefined ? undefined : JSON.stringify(options.body))
  if (body !== undefined) headers['content-type'] = 'application/json'
  return new Request(URL, { method, headers, body })
}

async function send(
  req: Request,
  userId: string | null = 'ann',
  database: ProjectsDb | null = db,
) {
  const response = await answerTasteRequest(req, { userId, db: database })
  return { response, json: (await response.json()) as Record<string, unknown> }
}

describe('answerTasteRequest', () => {
  it('refuses when nobody is signed in', async () => {
    const { response, json } = await send(request('GET'), null)
    expect(response.status).toBe(401)
    expect(json).toEqual({ status: 'signed-out' })
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('refuses when someone else is signed in, and stores nothing', async () => {
    const { response, json } = await send(
      request('PUT', { body: { answers: PICKS_A }, owner: 'bob' }),
    )
    expect(response.status).toBe(409)
    expect(json).toEqual({ status: 'other-user' })
    expect(await getTaste(db, 'ann')).toBeNull()
    expect(await getTaste(db, 'bob')).toBeNull()
  })

  it('says it is unavailable without a database', async () => {
    const { response, json } = await send(request('GET'), 'ann', null)
    expect(response.status).toBe(503)
    expect(json).toEqual({ status: 'unavailable' })
  })

  it('refuses writes from another site', async () => {
    const put = await send(
      request('PUT', {
        body: { answers: PICKS_A },
        origin: 'https://evil.test',
      }),
    )
    expect(put.response.status).toBe(403)
    const del = await send(request('DELETE', { origin: 'https://evil.test' }))
    expect(del.response.status).toBe(403)
    expect(await getTaste(db, 'ann')).toBeNull()
  })

  it('takes the quiz as it is now, works the profile out itself, and replaces one of the first quiz', async () => {
    await saveTaste(db, 'ann', PICKS_A)
    const { response, json } = await send(
      request('PUT', { body: { answers: BOHO } }),
    )
    expect(response.status).toBe(200)
    expect(json.taste).toMatchObject({
      answers: BOHO,
      profile: { quizVersion: 2, styles: { boho: 1, modern: 0 } },
    })
    expect((await getTaste(db, 'ann'))?.answers).toEqual(BOHO)
  })

  it('refuses answers that are not a whole quiz, and stores nothing', async () => {
    const bodies: unknown[] = [
      { answers: { ...PICKS_A, quizVersion: 2 } },
      // A round of two that was not due.
      {
        answers: {
          ...BOHO,
          duels: [{ pair: ['boho', 'rustic'], winner: 'boho' }],
        },
      },
      { answers: { ...PICKS_A, picks: { ...PICKS_A.picks, L1: [] } } },
      {
        answers: {
          ...PICKS_A,
          picks: {
            ...PICKS_A.picks,
            L1: [
              'scandinavian-pexels-9565782',
              'classic-pexels-5806989',
              'japandi-pexels-29383010',
            ],
          },
        },
      },
      {
        answers: {
          ...PICKS_A,
          picks: { ...PICKS_A.picks, L1: ['minimal-pexels-6615908'] },
        },
      },
      {
        answers: {
          ...PICKS_A,
          picks: {
            ...PICKS_A.picks,
            L1: ['scandinavian-pexels-9565782', 'scandinavian-pexels-9565782'],
          },
        },
      },
      // A profile of one's own making is not taken: the body is only the answers.
      { answers: PICKS_A, profile: { styles: { boho: 1 } } },
      {},
      'answers',
    ]
    for (const body of bodies) {
      const { response, json } = await send(request('PUT', { body }))
      expect(response.status).toBe(400)
      expect(json).toEqual({ status: 'invalid' })
    }
    const notJson = await send(request('PUT', { raw: '{"answers":' }))
    expect(notJson.response.status).toBe(400)
    expect(await getTaste(db, 'ann')).toBeNull()
  })

  it('refuses a body that is too large', async () => {
    const { response, json } = await send(
      request('PUT', {
        body: { answers: PICKS_A, padding: 'x'.repeat(10_001) },
      }),
    )
    expect(response.status).toBe(413)
    expect(json).toEqual({ status: 'too-large' })
    expect(await getTaste(db, 'ann')).toBeNull()
  })

  it('saves answers and works out the profile itself', async () => {
    const { response, json } = await send(
      request('PUT', { body: { answers: PICKS_A } }),
    )
    expect(response.status).toBe(200)
    expect(json.status).toBe('ok')
    const taste = json.taste as { profile: { styles: Record<string, number> } }
    expect(taste.profile.styles.scandinavian).toBe(1)

    const read = await send(request('GET'))
    expect(read.response.status).toBe(200)
    expect(read.json).toEqual({ status: 'ok', taste: json.taste })
  })

  it('gives null when there is no profile, and deletes one', async () => {
    expect((await send(request('GET'))).json).toEqual({
      status: 'ok',
      taste: null,
    })
    await saveTaste(db, 'ann', PICKS_A)
    const del = await send(request('DELETE'))
    expect(del.response.status).toBe(200)
    expect(del.json).toEqual({ status: 'ok' })
    expect((await send(request('GET'))).json).toEqual({
      status: 'ok',
      taste: null,
    })
  })

  it('refuses other methods', async () => {
    const { response } = await send(
      request('POST', { body: { answers: PICKS_A } }),
    )
    expect(response.status).toBe(405)
  })

  it('says it is unavailable when the database fails, without its message', async () => {
    const broken = {
      select: () => {
        throw new Error('connection to db.internal:5432 refused')
      },
    } as unknown as ProjectsDb
    const { response, json } = await send(request('GET'), 'ann', broken)
    expect(response.status).toBe(503)
    expect(json).toEqual({ status: 'unavailable' })
  })
})
