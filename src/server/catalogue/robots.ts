// Whether a shop's robots.txt lets our reader fetch a path: the group for our agent if there is
// one, otherwise the one for everyone; the longest matching rule wins, Allow on a tie; `*` is any
// text and `$` the end of the path (as Google reads robots.txt).

interface Rule {
  allow: boolean
  pattern: string
}

function groups(robotsTxt: string): Array<{ agents: string[]; rules: Rule[] }> {
  const list: Array<{ agents: string[]; rules: Rule[] }> = []
  let current: { agents: string[]; rules: Rule[] } | null = null
  let lastWasAgent = false
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim()
    const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
    if (!match) continue
    const key = match[1].toLowerCase()
    const value = match[2].trim()
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] }
        list.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (key === 'allow' || key === 'disallow')
      current.rules.push({ allow: key === 'allow', pattern: value })
  }
  return list
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const body = anchored ? pattern.slice(0, -1) : pattern
  const source = body
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path)
}

export function allowedByRobots(
  robotsTxt: string,
  path: string,
  agent: string,
): boolean {
  const token = agent.split('/')[0].toLowerCase()
  const all = groups(robotsTxt)
  // Every group for our agent is read together; without one, every group for everyone.
  const named = all.filter((group) =>
    group.agents.some((name) => name !== '*' && token.startsWith(name)),
  )
  const ours =
    named.length > 0 ? named : all.filter((group) => group.agents.includes('*'))
  let best: Rule | null = null
  for (const rule of ours.flatMap((group) => group.rules)) {
    if (rule.pattern === '' || !matches(rule.pattern, path)) continue
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow)
    )
      best = rule
  }
  return best?.allow ?? true
}
