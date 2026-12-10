import { describe, expect, it } from 'vitest'
import { allowedByRobots } from './robots'
import { PRODUCTION_ORIGIN } from '#/lib/site'

const AGENT = `moveinly-catalogue/1.0 (+${PRODUCTION_ORIGIN})`
const BONAMI = `# Anthropic
User-agent: ClaudeBot
Crawl-delay: 1
# Global rules
User-agent: *
Disallow: /profil
Disallow: /*?back_url
Disallow: /c/*,*
Disallow: /skladovky/*
Allow: /hledej?q=ZRCADLO$
Disallow: /hledej?q
`

describe('allowedByRobots', () => {
  it('allows product pages and keeps out what the shop closes', () => {
    expect(allowedByRobots(BONAMI, '/p/rohova-pohovka-tonale', AGENT)).toBe(
      true,
    )
    expect(allowedByRobots(BONAMI, '/profil/123', AGENT)).toBe(false)
    expect(allowedByRobots(BONAMI, '/p/x?back_url=/', AGENT)).toBe(false)
    expect(allowedByRobots(BONAMI, '/c/pohovky,cerne', AGENT)).toBe(false)
    expect(allowedByRobots(BONAMI, '/c/pohovky', AGENT)).toBe(true)
  })

  it('the longest rule wins, and $ ends a rule', () => {
    expect(allowedByRobots(BONAMI, '/hledej?q=ZRCADLO', AGENT)).toBe(true)
    expect(allowedByRobots(BONAMI, '/hledej?q=ZRCADLO2', AGENT)).toBe(false)
  })

  it('a group for our agent wins over the one for everyone', () => {
    const robots =
      'User-agent: *\nDisallow: /\n\nUser-agent: moveinly-catalogue\nAllow: /p/\nDisallow: /\n'
    expect(allowedByRobots(robots, '/p/1', AGENT)).toBe(true)
    expect(allowedByRobots(robots, '/c/1', AGENT)).toBe(false)
  })

  it('groups for the same agent are read together', () => {
    const robots =
      'User-agent: *\nDisallow: /a\n\nUser-agent: *\nDisallow: /p/\n'
    expect(allowedByRobots(robots, '/p/x', AGENT)).toBe(false)
    expect(allowedByRobots(robots, '/a/x', AGENT)).toBe(false)
    expect(allowedByRobots(robots, '/c/x', AGENT)).toBe(true)
  })

  it('no rules, or an empty Disallow, allow everything', () => {
    expect(allowedByRobots('', '/p/1', AGENT)).toBe(true)
    expect(allowedByRobots('User-agent: *\nDisallow:\n', '/p/1', AGENT)).toBe(
      true,
    )
  })
})
