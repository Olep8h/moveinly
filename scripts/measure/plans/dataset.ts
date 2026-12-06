// The S0 dataset lives outside the repository (the plans are not ours to publish): every script
// takes its folder as the first argument. Layout inside it:
//   manifest.json            which plans, which page
//   prepared/<id>.png        the picture the model sees (long edge at most 2576 px), and the frame
//                            every coordinate is measured in; prepared/<id>.pdf the page alone
//   truth/<id>.json          the traced ground truth, in prepared-picture pixels
//   runs/<stage>/<id>.<variant>.json   the model's answers, with usage and time
//   ledger.jsonl             one line per call: what it cost
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

export const MAX_EDGE = 2576

const manifestSchema = z.object({
  plans: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+$/),
      file: z.string(),
      page: z.number().int().positive().optional(),
      group: z.string(),
    }),
  ),
})

export type PlanEntry = z.infer<typeof manifestSchema>['plans'][number]

export function readManifest(dataset: string): PlanEntry[] {
  return manifestSchema.parse(
    JSON.parse(readFileSync(join(dataset, 'manifest.json'), 'utf8')),
  ).plans
}

export const isPdf = (entry: PlanEntry) =>
  entry.file.toLowerCase().endsWith('.pdf')

export const paths = (dataset: string) => ({
  picture: (id: string) => join(dataset, 'prepared', `${id}.png`),
  page: (id: string) => join(dataset, 'prepared', `${id}.pdf`),
  truth: (id: string) => join(dataset, 'truth', `${id}.json`),
  run: (stage: string, id: string, variant: string) =>
    join(dataset, 'runs', stage, `${id}.${variant}.json`),
  ledger: join(dataset, 'ledger.jsonl'),
})

export function datasetArg(): string {
  const dataset = process.argv[2]
  if (!dataset) throw new Error('usage: <script> <dataset folder> [options]')
  return dataset
}
