// The taste quiz: eight rounds of four photos. Picked from the selection sheet (decision of 2026-11-23);
// the files are in `public/quiz/` (see `public/quiz/SOURCES.md`).
import type { MaterialId, PaletteId, StyleId } from './styles'

export const QUIZ_VERSION = 1

export const ROUND_IDS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'B', 'K'] as const
export type RoundId = (typeof ROUND_IDS)[number]

export type RoomType = 'living' | 'bedroom' | 'kitchen'

export interface QuizRound {
  id: RoundId
  room: RoomType
}

export const QUIZ_ROUNDS: readonly QuizRound[] = ROUND_IDS.map((id) => ({
  id,
  room: id === 'B' ? 'bedroom' : id === 'K' ? 'kitchen' : 'living',
}))

export interface QuizPhoto {
  id: string
  round: RoundId
  style: StyleId
  secondStyle?: StyleId
  palette: PaletteId
  materials: readonly MaterialId[]
  service: 'pexels' | 'unsplash'
  /** The photo's page on the service. */
  source: string
  /** What is in the picture, without naming its style. */
  alt: { en: string; cs: string }
}

type Row = [
  round: RoundId,
  style: StyleId,
  number: string,
  palette: PaletteId,
  materials: MaterialId[],
  en: string,
  cs: string,
  secondStyle?: StyleId,
]

function fromRow([
  round,
  style,
  number,
  palette,
  materials,
  en,
  cs,
  secondStyle,
]: Row): QuizPhoto {
  const service = /^\d+$/.test(number) ? 'pexels' : 'unsplash'
  return {
    id: `${style}-${service}-${number}`,
    round,
    style,
    ...(secondStyle ? { secondStyle } : {}),
    palette,
    materials,
    service,
    source:
      service === 'pexels'
        ? `https://www.pexels.com/photo/${number}/`
        : `https://unsplash.com/photos/${number}`,
    alt: { en, cs },
  }
}

// prettier-ignore
const ROWS: Row[] = [
  ['L1', 'scandinavian', '9565782', 'light', ['light-wood', 'fabric'], 'Light grey sofa under a shelf with plants, white walls and a round rug', 'Světle šedá pohovka pod policí s rostlinami, bílé stěny a kulatý koberec'],
  ['L1', 'japandi', '29383010', 'dark', ['fabric', 'plaster'], 'Curved armchairs and a long sofa by a plastered wall, dried grasses in vases', 'Zaoblená křesla a dlouhá pohovka u omítnuté stěny, sušené trávy ve vázách'],
  ['L1', 'industrial', '29252614', 'neutral', ['brick', 'metal'], 'Loft with a brick wall, a metal staircase and a hanging chair', 'Loft s cihlovou stěnou, kovovým schodištěm a závěsným křeslem', 'boho'],
  ['L1', 'classic', '5806989', 'neutral', ['stone', 'fabric'], 'Tall room with a stucco ceiling, a marble fireplace and an ornate mirror', 'Vysoká místnost se štukovým stropem, mramorovým krbem a zdobeným zrcadlem'],
  ['L2', 'minimal', '6615908', 'neutral', ['fabric'], 'Grey walls, one armchair, a low sideboard and a large abstract painting', 'Šedé stěny, jedno křeslo, nízká komoda a velký abstraktní obraz'],
  ['L2', 'mid-century', '18657168', 'warm', ['dark-wood', 'fabric'], 'Lounge chair, orange sofa and a patterned rug by glass walls', 'Klubové křeslo, oranžová pohovka a vzorovaný koberec u prosklených stěn'],
  ['L2', 'boho', '16766985', 'warm', ['rattan', 'wood', 'fabric'], 'Rattan chair, a macramé stool and a tree-trunk coffee table', 'Ratanové křeslo, stolička z makramé a konferenční stolek z kmene'],
  ['L2', 'rustic', '9899840', 'warm', ['dark-wood'], 'Log-walled room with a big fireplace, a chandelier and a wide plank floor', 'Roubená místnost s velkým krbem, lustrem a širokými prkny na podlaze'],
  ['L3', 'scandinavian', '10767386', 'neutral', ['light-wood', 'fabric'], 'Light sofa with cushions, a black coffee table and framed prints', 'Světlá pohovka s polštáři, černý konferenční stolek a obrázky v rámech'],
  ['L3', 'minimal', '20285350', 'neutral', ['fabric'], 'Bright white room with a pale sofa, a round table and globe lights', 'Bílá světlá místnost s bledou pohovkou, kulatým stolkem a kulatými světly'],
  ['L3', 'industrial', '29252608', 'neutral', ['brick', 'metal'], 'Open loft with a steel staircase, a brick wall and shelves of books and plants', 'Otevřený loft s ocelovým schodištěm, cihlovou stěnou a policemi s knihami a rostlinami'],
  ['L3', 'boho', '17423665', 'warm', ['fabric'], 'Low daybed with patterned cushions, woven wall decor and a large plant', 'Nízké lehátko se vzorovanými polštáři, pletené dekorace na stěně a velká rostlina'],
  ['L4', 'japandi', '29383009', 'neutral', ['fabric'], 'Soft rounded sofa, a glass side table and a floor lamp by sheer curtains', 'Měkká zaoblená pohovka, skleněný stolek a stojací lampa u průsvitných záclon'],
  ['L4', 'mid-century', '16332393', 'warm', ['wood'], 'Wooden cabinet on tapered legs under two framed prints', 'Dřevěná skříňka na zkosených nohách pod dvěma obrázky v rámech'],
  ['L4', 'classic', '7045703', 'light', ['fabric'], 'Two upholstered armchairs and a round table under heavy draped curtains', 'Dvě čalouněná křesla a kulatý stolek pod těžkými řasenými závěsy'],
  ['L4', 'rustic', '35433980', 'colourful', ['wood'], 'White plank walls, wooden beams, guitars and orange flowers', 'Bílé stěny z prken, dřevěné trámy, kytary a oranžové květiny'],
  ['L5', 'scandinavian', '19866414', 'light', ['light-wood'], 'White dining table with spindle chairs in a bright room with a pale floor', 'Bílý jídelní stůl a židle s příčkami ve světlé místnosti se světlou podlahou'],
  ['L5', 'mid-century', '28500450', 'colourful', ['wood', 'fabric'], 'Dark green sofa, a kidney-shaped wooden coffee table and a herringbone floor', 'Tmavě zelená pohovka, dřevěný stolek ve tvaru ledviny a podlaha rybí kost'],
  ['L5', 'boho', '15124841', 'warm', ['wood', 'rattan'], 'Leather sofa with striped cushions, a reclaimed wood table and many plants', 'Kožená pohovka s pruhovanými polštáři, stůl ze starého dřeva a spousta rostlin', 'rustic'],
  ['L5', 'classic', '18845898', 'dark', ['leather', 'dark-wood'], 'Leather chesterfield sofa before a stone fireplace in a dark hall', 'Kožená pohovka chesterfield před kamenným krbem v tmavé hale'],
  ['L6', 'japandi', '8251544', 'warm', ['dark-wood'], 'Wooden chair, a small black table and a branch in a vase in warm evening light', 'Dřevěná židle, malý černý stolek a větvička ve váze v teplém večerním světle'],
  ['L6', 'minimal', '32791637', 'neutral', ['fabric', 'light-wood'], 'Pale sofa, geometric art and a dining corner with a glass table', 'Světlá pohovka, geometrické obrazy a jídelní kout se skleněným stolem'],
  ['L6', 'industrial', '16451357', 'warm', ['brick', 'metal'], 'Brick wall, a glass pendant lamp and a desk below a tall window', 'Cihlová stěna, skleněné závěsné svítidlo a stůl pod vysokým oknem'],
  ['L6', 'rustic', 'G8kRVwlZK3Q', 'neutral', ['stone', 'wood', 'fabric'], 'White stone fireplace, a grey sofa, a wooden ceiling and an old plank floor', 'Bílý kamenný krb, šedá pohovka, dřevěný strop a stará prkenná podlaha'],
  ['B', 'scandinavian', '3705536', 'neutral', ['wood', 'fabric'], 'Simple bed with a sheepskin, a wooden bedside table and a straw hat on the wall', 'Jednoduchá postel s ovčí kůží, dřevěný noční stolek a slaměný klobouk na stěně', 'rustic'],
  ['B', 'japandi', '8251670', 'neutral', ['wood', 'metal', 'fabric'], 'White bedding, a round black side table on wooden legs and a wooden floor', 'Bílé povlečení, kulatý černý stolek na dřevěných nohách a dřevěná podlaha'],
  ['B', 'boho', '10677263', 'warm', ['rattan', 'fabric'], 'Woven rattan pendant, a macramé hanging and a pouf as a bedside table', 'Pletené ratanové svítidlo, makramé na stěně a puf jako noční stolek'],
  ['B', 'rustic', '15456211', 'warm', ['wood'], 'Wooden bed with slatted ends, a patterned rug and a white armchair', 'Dřevěná postel s lamelovými čely, vzorovaný koberec a bílé křeslo'],
  ['K', 'scandinavian', '19966790', 'light', ['light-wood', 'metal'], 'White kitchen with a round table and white chairs, seen past a black stove', 'Bílá kuchyně s kulatým stolem a bílými židlemi, za černými kamny'],
  ['K', 'mid-century', '18657159', 'colourful', ['dark-wood'], 'Wood-panelled room with a tulip table and coloured chairs', 'Místnost obložená dřevem s tulipánovým stolem a barevnými židlemi'],
  ['K', 'industrial', '29252612', 'warm', ['brick', 'wood', 'metal'], 'Kitchen with a brick wall, a steel hood and a butcher-block worktop', 'Kuchyně s cihlovou stěnou, ocelovým odsavačem a dřevěnou pracovní deskou'],
  ['K', 'rustic', '10855266', 'light', ['wood', 'stone'], 'White kitchen with wooden ceiling beams, a range cooker and a checkered runner', 'Bílá kuchyně s dřevěnými trámy, sporákem a kostkovaným běhounem'],
]

export const QUIZ_PHOTOS: readonly QuizPhoto[] = ROWS.map(fromRow)

export function photosOfRound(round: RoundId): QuizPhoto[] {
  return QUIZ_PHOTOS.filter((photo) => photo.round === round)
}

export function photoById(id: string): QuizPhoto | undefined {
  return QUIZ_PHOTOS.find((photo) => photo.id === id)
}

export function photoPath(id: string, size: 640 | 1280): string {
  return `/quiz/${id}-${size}.webp`
}
