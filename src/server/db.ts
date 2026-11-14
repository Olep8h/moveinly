import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { env } from 'cloudflare:workers'
import type { ProjectsDb } from './projects/store'

/**
 * The database of the app: Neon over HTTP, one request per statement, which is what a Worker
 * can afford. Null while no connection string is set (`DATABASE_URL`: a secret of the Worker,
 * `.env` locally), so that the app runs without accounts until one is.
 */
export function getDb(): ProjectsDb | null {
  const url = env.DATABASE_URL
  return typeof url === 'string' && url !== '' ? drizzle(neon(url)) : null
}
