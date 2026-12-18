// The steps of a visit without an account (owner, 2026-12-16), by name only, some with a detail from
// a fixed list. Counts, never people: the sums are per day, step, page language and "a phone or
// not". Pure: the browser's `noteStep` and the owner's page take the names from here too.

/** Each step with the details it can carry; an empty list: none. In the order of the way in. */
export const GUEST_STEPS = {
  home_viewed: [],
  home_demo_interacted: [],
  /** The demo reached its last step: by itself, or by the visitor's hand. */
  home_demo_completed: ['played', 'by-hand'],
  cta_clicked: ['home-style', 'home-account'],
  /** `guide`: the first round was answered on a guide page (`/cs/navrh-interieru-online`). */
  quiz_started: ['guide'],
  /** A screen of the quiz answered: a round by its number, a round of two, the colours, the materials. */
  quiz_round_done: [
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    'duel',
    'palettes',
    'materials',
  ],
  quiz_done: [],
  /** A page that needs an account, shown to nobody: the invitation in its place. */
  welcome_viewed: ['projects', 'editor', 'catalog'],
  /** A button or link on the way to a project of one's own. */
  project_start_clicked: ['header', 'welcome', 'quiz'],
  signin_viewed: [],
  /** The "Create account" form was seen. */
  signup_viewed: [],
  signup_started: ['email', 'google'],
} as const satisfies Record<string, readonly string[]>

export type GuestStepName = keyof typeof GUEST_STEPS
export type GuestStepDetail<TName extends GuestStepName> =
  (typeof GUEST_STEPS)[TName][number]

export const GUEST_STEP_NAMES = Object.keys(GUEST_STEPS) as GuestStepName[]

/** As it travels and is counted: `quiz_done`, or `quiz_round_done:3`. */
export const stepKey = (name: GuestStepName, detail?: string): string =>
  detail === undefined ? name : `${name}:${detail}`

/**
 * Every key there can be. A step with a detail is also counted under its name alone, once a visit:
 * adding up its details would count a visit twice.
 */
export const GUEST_STEP_KEYS: ReadonlySet<string> = new Set(
  GUEST_STEP_NAMES.flatMap((name) => [
    stepKey(name),
    ...GUEST_STEPS[name].map((detail) => stepKey(name, detail)),
  ]),
)

export const GUEST_LOCALES = ['en', 'cs'] as const
export type GuestLocale = (typeof GUEST_LOCALES)[number]

/** One sum: visits of a day (UTC) that did a step, by page language and whether on a phone. */
export interface GuestCount {
  day: string
  /** A key of `GUEST_STEP_KEYS`. */
  step: string
  locale: GuestLocale
  phone: boolean
  visits: number
}
