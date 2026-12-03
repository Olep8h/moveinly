import { defineConfig } from 'drizzle-kit'

// `pnpm db:generate` needs no database; `pnpm db:migrate` reads DATABASE_URL from the environment (drizzle-kit also
// reads a `.env`), `pnpm db:migrate:production` from `.env.production.local`, the only file with production's values.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
