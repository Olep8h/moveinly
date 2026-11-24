// Taste profiles of signed-in users in Postgres: one row per account. Plain functions over a
// database and the id of the user who asks; the profile is always worked out here from the answers.
import { eq, sql } from 'drizzle-orm'
import { scoreQuiz } from '#/domain'
import { tasteProfiles } from '#/db/schema'
import type { TasteAnswers, TasteProfile } from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'

/** A taste profile as the server gives it out. `updatedAt` is milliseconds since the epoch. */
export interface StoredTaste {
  answers: TasteAnswers
  profile: TasteProfile
  updatedAt: number
}

export async function getTaste(
  db: ProjectsDb,
  ownerId: string,
): Promise<StoredTaste | null> {
  const row = (
    await db
      .select()
      .from(tasteProfiles)
      .where(eq(tasteProfiles.ownerId, ownerId))
  ).at(0)
  if (row === undefined) return null
  return {
    answers: row.answers,
    profile: row.profile,
    updatedAt: row.updatedAt.getTime(),
  }
}

/** Stores the answers (already checked by `checkAnswers`) and their profile, replacing any earlier ones. */
export async function saveTaste(
  db: ProjectsDb,
  ownerId: string,
  answers: TasteAnswers,
): Promise<StoredTaste> {
  const profile = scoreQuiz(answers)
  const [row] = await db
    .insert(tasteProfiles)
    .values({ ownerId, quizVersion: answers.quizVersion, answers, profile })
    .onConflictDoUpdate({
      target: tasteProfiles.ownerId,
      set: {
        quizVersion: answers.quizVersion,
        answers,
        profile,
        updatedAt: sql`now()`,
      },
    })
    .returning({ updatedAt: tasteProfiles.updatedAt })
  return { answers, profile, updatedAt: row.updatedAt.getTime() }
}

export async function removeTaste(
  db: ProjectsDb,
  ownerId: string,
): Promise<void> {
  await db.delete(tasteProfiles).where(eq(tasteProfiles.ownerId, ownerId))
}
