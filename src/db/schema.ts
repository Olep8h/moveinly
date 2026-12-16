import { sql } from 'drizzle-orm'
import {
  bigserial,
  boolean,
  char,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core'
import type { PlanDocument, TasteAnswers, TasteProfile } from '#/domain'

/**
 * A project of a signed-in user: one apartment, its plan as a document.
 * Design: docs/superpowers/specs/2026-11-14-phase-2-projects-in-the-cloud-design.md
 */
export const projects = pgTable(
  'projects',
  {
    /** Made in the browser, so that a local project keeps its id when it moves to an account. */
    id: uuid('id').primaryKey(),
    /** The id the auth service gives the user. */
    ownerId: text('owner_id').notNull(),
    name: text('name').notNull(),
    /** Always the output of `parsePlan`. */
    plan: jsonb('plan').$type<PlanDocument>().notNull(),
    schemaVersion: integer('schema_version').notNull(),
    /** Goes up by one with every accepted write: a write made from an older revision is refused. */
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    /** Deleting hides a project; it is removed for good later. */
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('projects_owner_updated_idx').on(table.ownerId, table.updatedAt),
  ],
)

export type ProjectRow = typeof projects.$inferSelect

/**
 * The taste profile of an account: one row per account, replaced when the quiz is taken again.
 * The profile is always worked out on the server from `answers`; keeping the answers lets it be
 * worked out again if the scoring changes. Design: docs/superpowers/specs/2026-11-24-taste-quiz-design.md
 */
export const tasteProfiles = pgTable('taste_profiles', {
  ownerId: text('owner_id').primaryKey(),
  quizVersion: integer('quiz_version').notNull(),
  answers: jsonb('answers').$type<TasteAnswers>().notNull(),
  profile: jsonb('profile').$type<TasteProfile>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .default(sql`now()`),
})

/**
 * Settings of one account: the catalogue's market the person chose (`cz` or `sk`; null: none),
 * and the two flags of the "Getting started" list that cannot be read from the plans: the list
 * was hidden, and something was chosen from the catalogue. And whether the editor's first-run tour
 * was seen, so that it does not come back on another device.
 */
export const accountSettings = pgTable('account_settings', {
  ownerId: text('owner_id').primaryKey(),
  catalogueMarket: text('catalogue_market'),
  gettingStartedDismissed: boolean('getting_started_dismissed')
    .notNull()
    .default(false),
  choseFromCatalogue: boolean('chose_from_catalogue').notNull().default(false),
  editorTourSeen: boolean('editor_tour_seen').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .default(sql`now()`),
})

/**
 * Products of partner shops (one row per variant), refreshed every night from their feeds.
 * Sizes in mm, each with its source; prices in the smallest unit of the currency. A product
 * that left its feed keeps its row with `removed_at`. Design:
 * docs/superpowers/specs/2026-11-27-catalogue-data-design.md
 */
export const catalogueProducts = pgTable(
  'catalogue_products',
  {
    /** `<shop>:<the shop's product id>`. */
    id: text('id').primaryKey(),
    shop: text('shop').notNull(),
    market: text('market').notNull(),
    groupId: text('group_id'),
    name: text('name').notNull(),
    url: text('url').notNull(),
    imageUrl: text('image_url'),
    /** The picture's path without its host (`pictureKey`): the key of its style scores (B6). */
    pictureKey: text('picture_key'),
    price: integer('price').notNull(),
    /** The shop's price before a sale that held at the last import (its own claim); null without one. */
    oldPrice: integer('old_price'),
    currency: text('currency').notNull(),
    /** Can be ordered (in stock, made to order or backorder). */
    available: boolean('available').notNull(),
    deliveryDays: integer('delivery_days'),
    kind: text('kind').notNull(),
    shopCategory: text('shop_category').notNull(),
    width: integer('width'),
    depth: integer('depth'),
    height: integer('height'),
    sizeSources: jsonb('size_sources')
      .$type<
        Partial<Record<'width' | 'depth' | 'height', 'feed' | 'page' | 'text'>>
      >()
      .notNull()
      .default({}),
    colour: text('colour'),
    materials: text('materials')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Our tags (`src/domain/taste/styles.ts`), set by the tag rules (B6); null until then. */
    style: text('style'),
    secondStyle: text('second_style'),
    palette: text('palette'),
    tagMaterials: text('tag_materials')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    tagSource: text('tag_source'),
    /** The gallery: the main image first, at most 8 https addresses (`galleryOf`). */
    images: text('images')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** Plain text, at most 2000 characters, cut at a word (`plainDescription`). */
    description: text('description'),
    /** The feed's parameters as ordered `[name, value]` pairs: at most 40, each side at most 200 characters. */
    params: jsonb('params')
      .$type<Array<[string, string]>>()
      .notNull()
      .default([]),
    /** How many sit at a table or on a sofa (`seatsOf`); `seats_source` is `feed` or `size` (worked out). */
    seats: smallint('seats'),
    seatsSource: text('seats_source'),
    /** A bed's mattress width in mm (`mattressWidthOf`). */
    mattressWidth: smallint('mattress_width'),
    firstSeenAt: timestamp('first_seen_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    lastSeenAt: timestamp('last_seen_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    /** When the product's data last changed. */
    updatedAt: timestamp('updated_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    removedAt: timestamp('removed_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('catalogue_products_search_idx')
      .on(table.market, table.kind, table.available)
      .where(sql`${table.removedAt} is null`),
    index('catalogue_products_group_idx').on(table.groupId),
  ],
)

export type CatalogueProductRow = typeof catalogueProducts.$inferSelect

/** Sizes read from a product's page in the shop, for the sides its feed does not give. */
export const cataloguePageSizes = pgTable('catalogue_page_sizes', {
  productId: text('product_id').primaryKey(),
  /** `pending`, `found`, `none` (the page states no size) or `failed`. */
  status: text('status').notNull(),
  width: integer('width'),
  depth: integer('depth'),
  height: integer('height'),
  /** A side on the floor of a bed or a table, in no fixed direction. */
  length: integer('length'),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: timestamp('next_attempt_at', {
    withTimezone: true,
    mode: 'date',
  })
    .notNull()
    .default(sql`now()`),
  fetchedAt: timestamp('fetched_at', { withTimezone: true, mode: 'date' }),
})

/** One row per import run of a shop: what it saw, added, changed, removed and could not map. */
export const catalogueImports = pgTable('catalogue_imports', {
  id: uuid('id').primaryKey().defaultRandom(),
  shop: text('shop').notNull(),
  startedAt: timestamp('started_at', {
    withTimezone: true,
    mode: 'date',
  }).notNull(),
  finishedAt: timestamp('finished_at', {
    withTimezone: true,
    mode: 'date',
  }).notNull(),
  /** The feed was read to its end without an error. */
  complete: boolean('complete').notNull(),
  seen: integer('seen').notNull(),
  created: integer('created').notNull(),
  changed: integer('changed').notNull(),
  removed: integer('removed').notNull(),
  unmapped: integer('unmapped').notNull(),
  withoutSize: integer('without_size').notNull(),
  /** Entries that could not be read as a product. */
  unreadable: integer('unreadable').notNull(),
  /** Saw under half of the shop's products: nothing was removed. */
  suspicious: boolean('suspicious').notNull(),
  error: text('error'),
})

/**
 * A picture's 8 style numbers (B6, step 3) for one kind (the prompts name it) and one model
 * version: `raw` is the cosines with each style's prompts, in `STYLE_IDS` order, minus their mean.
 * `skipped` (a stain swatch) is final; `failed` is tried again after 1, 2 and 4 days, 4 times at
 * most. Design: docs/superpowers/specs/2026-11-29-style-scores-design.md
 */
export const catalogueStyleScores = pgTable(
  'catalogue_style_scores',
  {
    pictureKey: text('picture_key').notNull(),
    kind: text('kind').notNull(),
    model: text('model').notNull(),
    /** `scored`, `skipped` or `failed`. */
    status: text('status').notNull(),
    raw: real('raw').array(),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', {
      withTimezone: true,
      mode: 'date',
    }),
    scoredAt: timestamp('scored_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    primaryKey({ columns: [table.pictureKey, table.kind, table.model] }),
  ],
)

/** Per model version: each style's mean and spread over the scored pictures, and the scale `k`. */
export const catalogueStyleStats = pgTable('catalogue_style_stats', {
  model: text('model').primaryKey(),
  mean: real('mean').array().notNull(),
  sd: real('sd').array().notNull(),
  k: real('k').notNull(),
  /** The scored (picture, kind) pairs the numbers come from. */
  pictures: integer('pictures').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .default(sql`now()`),
})

/**
 * A message from the feedback form (milestone "first users", 2026-12-03): from an account, or from
 * a guest (`owner_id` null, passed Turnstile). What the browser sent with it (page, locale, screen,
 * build) is kept beside it. A screenshot is a file in the object storage under `screenshot_key`.
 * Kept until marked done plus 365 days; a screenshot 90 days (the nightly retention job).
 */
export const feedback = pgTable(
  'feedback',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    /** One of `FEEDBACK_TOPICS` (`src/server/feedback/schema.ts`). */
    topic: text('topic').notNull(),
    /** ISO 3166-1 alpha-2, topic `country` only. */
    country: char('country', { length: 2 }),
    shops: text('shops'),
    message: text('message').notNull(),
    replyEmail: text('reply_email'),
    page: text('page').notNull(),
    locale: text('locale').notNull(),
    viewportW: integer('viewport_w').notNull(),
    viewportH: integer('viewport_h').notNull(),
    dpr: real('dpr').notNull(),
    build: text('build').notNull(),
    screenshotKey: text('screenshot_key'),
    screenshotAt: timestamp('screenshot_at', {
      withTimezone: true,
      mode: 'date',
    }),
    doneAt: timestamp('done_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('feedback_done_at_idx').on(table.doneAt),
    index('feedback_created_at_idx').on(table.createdAt),
  ],
)

/**
 * The funnel's events (`src/server/events/names.ts`): an account did something, by name only. One
 * row the first time, or (`returned`, `shop_opened`) once a day; `day` is the UTC day of
 * `created_at`. Kept 13 months (the nightly retention job).
 */
export const productEvents = pgTable(
  'product_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    ownerId: text('owner_id').notNull(),
    name: text('name').notNull(),
    day: date('day', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    unique('product_events_owner_name_day_key').on(
      table.ownerId,
      table.name,
      table.day,
    ),
    index('product_events_name_created_idx').on(table.name, table.createdAt),
  ],
)

/**
 * The funnel's sums of a finished ISO week (UTC), kept by the nightly job before it removes any
 * event (owner, 2026-12-04): distinct accounts per step, without any account id, so removing old
 * or unconfirmed sign-ups never changes a past week's numbers. A row is never changed once
 * written; a week with a row for any name is a kept week. Kept with no end: it names no one.
 */
export const funnelWeeks = pgTable(
  'funnel_weeks',
  {
    /** ISO week, `2026-W49`. */
    week: text('week').notNull(),
    name: text('name').notNull(),
    accounts: integer('accounts').notNull(),
    frozenAt: timestamp('frozen_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
  },
  (table) => [primaryKey({ columns: [table.week, table.name] })],
)

/**
 * Visits without an account, counted (owner, 2026-12-16): how many of a day (UTC) did a step, by the
 * page's language and whether on a phone. Copied at night from the Durable Object that counts
 * (`src/server/events/guestCounts.ts`). Sums only: no one can be found in it, so it is kept with no end.
 */
export const guestCounts = pgTable(
  'guest_counts',
  {
    day: date('day', { mode: 'string' }).notNull(),
    /** A key of `GUEST_STEP_KEYS` (`src/server/events/guestSteps.ts`): `quiz_round_done:3`. */
    step: text('step').notNull(),
    locale: text('locale').notNull(),
    phone: boolean('phone').notNull(),
    visits: integer('visits').notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.day, table.step, table.locale, table.phone],
    }),
  ],
)

/**
 * Access to "Plan from a picture (beta)" (S1, `docs/plans/2026-12-06-plan-from-photo-s1-access.md`):
 * one row per account carries the whole story. A confirmed account asks (`requested`, its address
 * read from the session on the server, an optional note); the owner approves with a number of
 * attempts, rejects, adds more or revokes. `used` counts the attempts that reached the model; an
 * attempt is reserved with one `UPDATE ... WHERE used < granted` (S2). Removed with the account.
 */
export const aiAccess = pgTable(
  'ai_access',
  {
    ownerId: text('owner_id').primaryKey(),
    email: text('email').notNull(),
    note: text('note'),
    /** One of `AI_ACCESS_STATUSES` (`src/server/aiAccess/limits.ts`). */
    status: text('status').notNull().default('requested'),
    granted: integer('granted').notNull().default(0),
    used: integer('used').notNull().default(0),
    requestedAt: timestamp('requested_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    /** The owner's last decision (approve, reject, add, revoke). */
    decidedAt: timestamp('decided_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    check(
      'ai_access_status_check',
      sql`${table.status} in ('requested', 'approved', 'rejected', 'revoked')`,
    ),
    check(
      'ai_access_used_check',
      sql`${table.used} >= 0 and ${table.used} <= ${table.granted}`,
    ),
    index('ai_access_requested_at_idx').on(table.requestedAt),
  ],
)

/**
 * One attempt at a plan from a picture (written by S2): which model, what it cost, how it ended and
 * where its result is. The month's spend is the sum of `cost_micro_usd` (1 USD = 1 000 000).
 * Removed with the account.
 */
export const aiGenerations = pgTable(
  'ai_generations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: text('owner_id').notNull(),
    /** S2 names the states (running, done, failed...). */
    status: text('status').notNull(),
    model: text('model').notNull(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    costMicroUsd: integer('cost_micro_usd'),
    /** The stored answer, in the object storage. */
    resultKey: text('result_key'),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .default(sql`now()`),
    finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }),
    /** Of a `done` generation (null otherwise): the rooms and openings the person was shown. */
    rooms: integer('rooms'),
    openings: integer('openings'),
    /** Of a `done` generation: the codes of the warnings shown, never the model's own text. */
    warnings: text('warnings').array(),
  },
  (table) => [
    index('ai_generations_owner_idx').on(table.ownerId),
    index('ai_generations_started_at_idx').on(table.startedAt),
  ],
)
