import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { MAC_DEFAULTS } from './defaults'

const read = (path: string) => readFileSync(path, 'utf8')

describe('the Mac’s settings that are no secret', () => {
  it('equal the container’s', () => {
    const container = read('workers/backup/wrangler.jsonc')
    for (const [name, value] of Object.entries(MAC_DEFAULTS))
      expect(container).toContain(`"${name}": "${value}"`)
  })

  it('name the bucket and the sender the watch uses', () => {
    const watch = read('workers/backup-watch/wrangler.jsonc')
    expect(watch).toContain(`"bucket_name": "${MAC_DEFAULTS.BACKUP_R2_BUCKET}"`)
    expect(watch).toContain(`"MAIL_FROM": "${MAC_DEFAULTS.MAIL_FROM}"`)
  })
})
