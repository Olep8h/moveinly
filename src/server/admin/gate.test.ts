import { describe, expect, it } from 'vitest'
import {
  NOT_FOUND_PATH,
  gateAdminRequest,
  isAdminPath,
  noStoreWhenNotFound,
} from './gate'

describe('isAdminPath', () => {
  it('knows the owner page and the admin API, in either language', () => {
    for (const path of [
      '/admin/feedback',
      '/admin/feedback/',
      '/cs/admin/feedback',
      '/admin',
      '/admin/anything',
      '/api/admin/feedback',
      '/api/admin/feedback/3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e6f/done',
      '/api/admin/funnel',
      '/cs/api/admin/funnel',
      '/admin/ai-requests',
      '/cs/admin/ai-requests',
      '/api/admin/ai-requests',
      '/api/admin/ai-requests/user-1/approve',
    ])
      expect(isAdminPath(path), path).toBe(true)
  })

  it('sees through case, escapes and doubled slashes', () => {
    for (const path of [
      '/API/Admin/Feedback',
      '/Admin/feedback',
      '/CS/admin/feedback',
      '/api/%61dmin/funnel',
      '/api%2Fadmin/funnel',
      '//api//admin/funnel',
      '/%61dmin/feedback',
    ])
      expect(isAdminPath(path), path).toBe(true)
  })

  it('leaves every other path alone', () => {
    for (const path of [
      '/',
      '/cs',
      '/administrator',
      '/api/administer',
      '/api/taste',
      '/projects/admin',
      '/catalog',
      '/api/feedback',
    ])
      expect(isAdminPath(path), path).toBe(false)
  })

  it('takes a path it cannot decode for an admin one when it could be', () => {
    expect(isAdminPath('/api/admin/%E0%A4%A')).toBe(true)
    expect(isAdminPath('/catalog/%E0%A4%A')).toBe(false)
  })
})

const owner = {
  userIdOf: (cookie: string | null) =>
    Promise.resolve(
      cookie === 'session=owner' ? 'owner-1' : cookie ? 'ann' : null,
    ),
  ownerIds: 'owner-1',
}

const request = (path: string, init: RequestInit = {}) =>
  new Request(`https://app.test${path}`, init)

describe('gateAdminRequest', () => {
  it('passes the owner on, unchanged', async () => {
    const asked = request('/api/admin/funnel', {
      headers: { cookie: 'session=owner' },
    })
    expect(await gateAdminRequest(asked, owner)).toBe(asked)
  })

  it('sends anyone else to a path that does not exist, keeping the language', async () => {
    for (const [path, cookie, expected] of [
      ['/api/admin/feedback?state=all', 'session=ann', NOT_FOUND_PATH],
      ['/admin/feedback', null, NOT_FOUND_PATH],
      ['/cs/admin/feedback', 'session=ann', `/cs${NOT_FOUND_PATH}`],
    ] as const) {
      const passed = await gateAdminRequest(
        request(path, {
          headers: {
            ...(cookie ? { cookie } : {}),
            accept: 'text/html',
          },
        }),
        owner,
      )
      const url = new URL(passed.url)
      expect(url.pathname, path).toBe(expected)
      expect(url.search).toBe('')
      expect(url.origin).toBe('https://app.test')
      // Asked for the same way, it is answered the same way as any unknown path.
      expect(passed.headers.get('accept')).toBe('text/html')
      expect(passed.method).toBe('GET')
    }
  })

  it('keeps the method of a write, without its body', async () => {
    const passed = await gateAdminRequest(
      request('/api/admin/feedback/x/done', {
        method: 'POST',
        headers: { cookie: 'session=ann' },
        body: 'x',
      }),
      owner,
    )
    expect(passed.method).toBe('POST')
    expect(new URL(passed.url).pathname).toBe(NOT_FOUND_PATH)
    expect(passed.body).toBeNull()
  })

  it('makes nobody the owner without the secret, and does not even ask who it is', async () => {
    let asked = 0
    const passed = await gateAdminRequest(
      request('/admin/feedback', { headers: { cookie: 'session=owner' } }),
      {
        userIdOf: (cookie) => {
          asked++
          return owner.userIdOf(cookie)
        },
        ownerIds: undefined,
      },
    )
    expect(new URL(passed.url).pathname).toBe(NOT_FOUND_PATH)
    expect(asked).toBe(0)
  })

  it('does not ask who is there on any other path', async () => {
    let asked = 0
    const other = request('/catalog', { headers: { cookie: 'session=owner' } })
    const passed = await gateAdminRequest(other, {
      userIdOf: () => {
        asked++
        return Promise.resolve(null)
      },
      ownerIds: 'owner-1',
    })
    expect(passed).toBe(other)
    expect(asked).toBe(0)
  })

  it('treats a failing session check as nobody', async () => {
    const passed = await gateAdminRequest(
      request('/api/admin/funnel', { headers: { cookie: 'session=owner' } }),
      {
        userIdOf: () => Promise.reject(new Error('down')),
        ownerIds: 'owner-1',
      },
    )
    expect(new URL(passed.url).pathname).toBe(NOT_FOUND_PATH)
  })
})

describe('noStoreWhenNotFound', () => {
  it('marks a not-found answer no-store, keeping its body and other headers', async () => {
    const marked = noStoreWhenNotFound(
      new Response('<p>Not Found</p>', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      }),
    )
    expect(marked.status).toBe(404)
    expect(marked.headers.get('cache-control')).toBe('no-store')
    expect(marked.headers.get('content-type')).toBe('text/html')
    expect(await marked.text()).toBe('<p>Not Found</p>')
  })

  it('leaves other answers, and a not-found that says how to cache it, alone', () => {
    const ok = new Response('x')
    expect(noStoreWhenNotFound(ok)).toBe(ok)
    const own = new Response('x', {
      status: 404,
      headers: { 'cache-control': 'max-age=60' },
    })
    expect(noStoreWhenNotFound(own)).toBe(own)
  })
})
