// The narrator's text (`vo/<film>.cs.md`): a heading `## <scene id>` per scene, under it one bullet
// per recording; everything else is a note for the reader. Where the spoken form is not the written
// one, `{spoken|shown}` gives both: "{tři dé|3D}" is said "tři dé" and written "3D" in the subtitles.

/** One word of the subtitles and how it is said (which may be several words: "48 900 Kč"). */
export interface ScriptWord {
  spoken: string
  shown: string
}

/** One recording. */
export interface ScriptLine {
  /** Names the sound file: its place in the film and its scene, "04-fit-check". */
  id: string
  scene: string
  words: ScriptWord[]
}

const HEADING = /^##\s+(\S+)\s*$/
const BULLET = /^\s*[-*]\s+(.*\S)\s*$/
/** A run without a space outside braces: "ve", "{tři dé|3D}.". */
const TOKEN = /(?:\{[^{}]*\}|[^\s{}])+/g
const FORMS = /\{([^{}|]*)\|([^{}|]*)\}/g

export function wordsOf(text: string): ScriptWord[] {
  const outside = text.replace(FORMS, '')
  if (/[{}]/.test(outside))
    throw new Error(`Write {spoken|shown}, both filled in: "${text}"`)
  const words: ScriptWord[] = []
  for (const [token] of text.matchAll(TOKEN)) {
    const spoken = token.replace(FORMS, (_, said: string) => said.trim())
    const shown = token.replace(FORMS, (_, __, seen: string) => seen.trim())
    const last = words.at(-1)
    // A dash standing alone is not a word: it stays with the one before it.
    if (!/[\p{L}\p{N}]/u.test(token) && last) {
      last.spoken += ` ${spoken}`
      last.shown += ` ${shown}`
      continue
    }
    if (!/[\p{L}\p{N}]/u.test(spoken) || !/[\p{L}\p{N}]/u.test(shown))
      throw new Error(`Write {spoken|shown}, both filled in: "${text}"`)
    words.push({ spoken, shown })
  }
  return words
}

export function parseScript(markdown: string): ScriptLine[] {
  const found: Omit<ScriptLine, 'id'>[] = []
  const scenes: string[] = []
  for (const row of markdown.split('\n')) {
    const heading = HEADING.exec(row)
    if (heading) {
      if (scenes.includes(heading[1]))
        throw new Error(`Scene "${heading[1]}" is there twice`)
      scenes.push(heading[1])
      continue
    }
    const bullet = BULLET.exec(row)
    if (!bullet) continue
    const scene = scenes.at(-1)
    if (!scene) throw new Error(`A line before any scene: "${bullet[1]}"`)
    found.push({ scene, words: wordsOf(bullet[1]) })
  }
  return found.map((line, index) => {
    const before = found.slice(0, index).filter((l) => l.scene === line.scene)
    const place = String(index + 1).padStart(2, '0')
    const nth = before.length > 0 ? `-${before.length + 1}` : ''
    return { id: `${place}-${line.scene}${nth}`, ...line }
  })
}

/** What the voice engine is given to say. */
export function spokenText(line: ScriptLine): string {
  return line.words.map((word) => word.spoken).join(' ')
}

/** Syllables of a Czech text by its vowels ("ou", "au" and "eu" are one), to say how fast it is said. */
export function syllablesIn(text: string): number {
  const vowels = /ou|au|eu|[aáeéěiíoóuúůyý]/giu
  // "Měsíc", "čtvrt": a word without a vowel still has one syllable.
  return text
    .split(/\s+/)
    .filter((word) => /\p{L}{2}/u.test(word) || /[aáiouy]/iu.test(word))
    .reduce(
      (sum, word) => sum + Math.max(1, word.match(vowels)?.length ?? 0),
      0,
    )
}
