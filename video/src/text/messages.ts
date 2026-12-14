// Every text on screen, one file per language (`src/messages/<locale>.json`). Czech first.
import cs from '../messages/cs.json'
import en from '../messages/en.json'

export const LOCALES = ['cs', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export type MessageKey = keyof typeof cs

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { cs, en }

/** A text in a language, with `{name}` placeholders filled in. */
export function message(
  locale: Locale,
  key: MessageKey,
  values: Record<string, string | number> = {},
): string {
  return MESSAGES[locale][key].replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  )
}

/** All the keys of a language's file, for the tests. */
export function messageKeys(locale: Locale): string[] {
  return Object.keys(MESSAGES[locale]).sort()
}
