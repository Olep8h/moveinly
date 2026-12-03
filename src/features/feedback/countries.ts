// The countries the feedback form offers for the topic "No products or shops from my country":
// ISO 3166-1 alpha-2 codes, named in the page's language by the browser (`Intl.DisplayNames`).

/**
 * The officially assigned ISO 3166-1 alpha-2 codes, and XK (Kosovo), which Cloudflare reports
 * as a visitor's country though ISO has not assigned it.
 */
export const COUNTRY_CODES = (
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ ' +
  'BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM ' +
  'DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS ' +
  'GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN ' +
  'KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ ' +
  'MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM ' +
  'PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV ' +
  'SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI ' +
  'VN VU WF WS XK YE YT ZA ZM ZW'
).split(' ')

const KNOWN = new Set(COUNTRY_CODES)

export interface CountryOption {
  code: string
  name: string
}

/** Every country, named in `locale` and sorted by that name as `locale` sorts. */
export function countryOptions(locale: string): CountryOption[] {
  const names = new Intl.DisplayNames([locale], {
    type: 'region',
    fallback: 'code',
  })
  const collator = new Intl.Collator(locale)
  return COUNTRY_CODES.map((code) => ({
    code,
    name: names.of(code) ?? code,
  })).sort((a, b) => collator.compare(a.name, b.name))
}

/** The code when the form offers it (any case), else null: what a preselection may use. */
export function knownCountry(code: string | null | undefined): string | null {
  if (typeof code !== 'string') return null
  const upper = code.trim().toUpperCase()
  return KNOWN.has(upper) ? upper : null
}
