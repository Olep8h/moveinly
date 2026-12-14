import { describe, expect, it } from 'vitest'
import { connectionOf, firstLine } from './pgTools'

describe('the connection to production', () => {
  it('takes the password out of the address', () => {
    expect(
      connectionOf(
        'postgresql://backup_reader:p%40ss%2Fword@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
      ),
    ).toEqual({
      address:
        'postgresql://backup_reader@ep-x.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
      password: 'p@ss/word',
    })
  })

  it('keeps a connection string out of what is told of a failure', () => {
    const line = firstLine({
      code: 1,
      stdout: '',
      stderr: '\nerror: postgresql://a:secret@host/db is down\nmore',
    })
    expect(line).toBe('error: <connection string> is down')
  })
})
