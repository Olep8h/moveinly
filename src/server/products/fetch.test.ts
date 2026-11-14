import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_PAGE_BYTES, lookUpProduct, publicWebAddress } from './fetch'

let pages: Record<string, () => Response>
let asked: Array<{ url: string; init: RequestInit }>

beforeEach(() => {
  pages = {}
  asked = []
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    asked.push({ url, init })
    const page = pages[url] as (() => Response) | undefined
    return page
      ? Promise.resolve(page())
      : Promise.reject(new Error('no such host'))
  })
})
afterEach(() => vi.unstubAllGlobals())

const html = (body: string, type = 'text/html; charset=utf-8') =>
  new Response(body, { headers: { 'content-type': type } })
const SOFA = '<meta property="og:title" content="Sofa">'

describe('publicWebAddress', () => {
  it('takes addresses of sites on the web', () => {
    expect(publicWebAddress('https://www.shop.example/p/1?a=b#top')?.href).toBe(
      'https://www.shop.example/p/1?a=b',
    )
    expect(publicWebAddress(' http://shop.example ')?.href).toBe(
      'http://shop.example/',
    )
  })

  it('takes nothing that could point inside a network, or is not the web', () => {
    for (const address of [
      '',
      'shop.example/p/1',
      'ftp://shop.example/x',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'https://localhost/x',
      'https://intranet/x',
      'https://printer.local/x',
      'https://service.internal/x',
      'https://127.0.0.1/x',
      'https://10.0.0.8/x',
      'https://192.168.1.1/x',
      'https://169.254.169.254/latest/meta-data',
      'https://2130706433/x',
      'https://0x7f.0.0.1/x',
      'https://[::1]/x',
      'https://[fd00::1]/x',
      'https://user:secret@shop.example/x',
      'https://shop.example:8443/x',
      `https://shop.example/${'x'.repeat(2100)}`,
    ])
      expect(publicWebAddress(address), address).toBeNull()
  })
})

describe('lookUpProduct', () => {
  it('fetches the page and reads the product from it', async () => {
    pages['https://shop.example/sofa'] = () => html(SOFA)
    expect(await lookUpProduct('https://shop.example/sofa', 'cs')).toEqual({
      status: 'ok',
      product: {
        name: 'Sofa',
        url: 'https://shop.example/sofa',
        store: 'shop.example',
      },
    })
    const headers = new Headers(asked[0].init.headers)
    expect(headers.get('accept-language')).toContain('cs')
    expect(asked[0].init.redirect).toBe('manual')
    // Nothing of the visitor goes to the shop.
    expect(headers.get('cookie')).toBeNull()
  })

  it('follows a few redirects, checking each address', async () => {
    const to = (location: string) => () =>
      new Response(null, { status: 302, headers: { location } })
    pages['https://shop.example/a'] = to('/b')
    pages['https://shop.example/b'] = to('https://www.shop.example/sofa')
    pages['https://www.shop.example/sofa'] = () => html(SOFA)
    const found = await lookUpProduct('https://shop.example/a', 'en')
    expect(found).toMatchObject({
      status: 'ok',
      product: { url: 'https://www.shop.example/sofa' },
    })

    pages['https://shop.example/in'] = to('http://169.254.169.254/latest')
    expect(await lookUpProduct('https://shop.example/in', 'en')).toEqual({
      status: 'unreachable',
    })
    expect(asked.map((call) => call.url)).not.toContain(
      'http://169.254.169.254/latest',
    )

    pages['https://shop.example/loop'] = to('/loop')
    expect(await lookUpProduct('https://shop.example/loop', 'en')).toEqual({
      status: 'unreachable',
    })
    expect(
      asked.filter((call) => call.url.endsWith('/loop')).length,
    ).toBeLessThanOrEqual(4)
  })

  it('says what went wrong', async () => {
    expect(await lookUpProduct('not a link', 'en')).toEqual({
      status: 'invalid-url',
    })
    expect(await lookUpProduct('https://gone.example/x', 'en')).toEqual({
      status: 'unreachable',
    })
    pages['https://shop.example/403'] = () =>
      new Response('no', { status: 403 })
    expect(await lookUpProduct('https://shop.example/403', 'en')).toEqual({
      status: 'unreachable',
    })
    pages['https://shop.example/file.pdf'] = () =>
      html('%PDF', 'application/pdf')
    expect(await lookUpProduct('https://shop.example/file.pdf', 'en')).toEqual({
      status: 'nothing-found',
    })
    pages['https://shop.example/empty'] = () => html('<p>hello</p>')
    expect(await lookUpProduct('https://shop.example/empty', 'en')).toEqual({
      status: 'nothing-found',
    })
  })

  it('reads only the start of a long page', async () => {
    let sent = 0
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1
        controller.enqueue(
          new TextEncoder().encode(sent === 1 ? SOFA : 'x'.repeat(65536)),
        )
      },
    })
    pages['https://shop.example/long'] = () =>
      new Response(endless, { headers: { 'content-type': 'text/html' } })
    expect(
      await lookUpProduct('https://shop.example/long', 'en'),
    ).toMatchObject({
      status: 'ok',
      product: { name: 'Sofa' },
    })
    expect(sent * 65536).toBeLessThan(MAX_PAGE_BYTES + 3 * 65536)
  })
})
