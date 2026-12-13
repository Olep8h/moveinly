// The words' times of a film, as `pnpm vo:prepare` writes them (`vo/out/<film>/voice.json`). The
// file is made, not committed: a film without one says so (`noVoiceMessage`).
import { z } from 'zod'

const seconds = z.number().nonnegative()

export const voiceSchema = z.object({
  /** Who speaks, for people: "SCRATCH: macOS say, Zuzana". */
  voice: z.string().min(1),
  lines: z
    .array(
      z.object({
        id: z.string().min(1),
        scene: z.string().min(1),
        /** Under `vo/out/`, the public folder. */
        file: z.string().min(1),
        seconds: z.number().positive(),
        words: z
          .array(
            z.object({ text: z.string().min(1), start: seconds, end: seconds }),
          )
          .min(1),
      }),
    )
    .min(1),
})

export type VoiceFile = z.infer<typeof voiceSchema>
export type VoiceLine = VoiceFile['lines'][number]
export type VoiceWord = VoiceLine['words'][number]
