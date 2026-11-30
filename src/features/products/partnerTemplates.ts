// The partner programs' link templates (the Worker variable EHUB_DEEPLINKS, public), for the
// browser: links to partner shops are built where they are shown.
import { createServerFn } from '@tanstack/react-start'
import { env } from 'cloudflare:workers'
import { deeplinkTemplates } from '#/server/catalogue/affiliate'
import type { DeeplinkTemplates } from '#/server/catalogue/affiliate'

export const partnerTemplatesFn = createServerFn({ method: 'GET' }).handler(
  (): DeeplinkTemplates =>
    deeplinkTemplates(
      typeof env.EHUB_DEEPLINKS === 'string' ? env.EHUB_DEEPLINKS : undefined,
    ),
)
