import { defineConfig } from 'drizzle-kit'

// `pnpm db:generate` needs no database; `pnpm db:migrate` reads DATABASE_URL from the environment (.env locally).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
