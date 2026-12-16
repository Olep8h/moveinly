// The photos of the taste quiz (version 2, owner 2026-12-16; `docs/superpowers/specs/2026-12-16-quiz-v2-design.md`).
// Nine rounds of four: every two styles meet in a round at least once, and the four of a round are of
// like light and framing. `AB` are the photos of the rounds of two, asked only when the first two
// styles are close: two per style, the second for a style that comes up again.
import { fromRow } from './quizPhoto'
import type { QuizPhoto, QuizPhotoRow } from './quizPhoto'
import type { RoundId } from './quiz'

// prettier-ignore
const ROWS: QuizPhotoRow<RoundId>[] = [
  ['L1', 'minimal', 'prIf3TI-U54', 'light', ['fabric', 'metal'], 'Pale sofa facing a wall with a television over a long low cabinet and open white shelves', 'Světlá pohovka proti stěně s televizí nad dlouhou nízkou skříňkou a otevřenými bílými policemi'],
  ['L1', 'mid-century', 'vPKNB_gc23Q', 'colourful', ['wood', 'fabric'], 'Orange rounded armchair, a white armchair on a thin metal frame, a wooden cabinet and large plants by a window', 'Oranžové zaoblené křeslo, bílé křeslo na tenkém kovovém rámu, dřevěná skříňka a velké rostliny u okna'],
  ['L1', 'industrial', 'dAAk8Aqd_-I', 'dark', ['brick', 'fabric', 'dark-wood'], 'Grey sofa and a yellow armchair before a bare brick wall, dark plank floor', 'Šedá pohovka a žluté křeslo před holou cihlovou stěnou, tmavá prkenná podlaha'],
  ['L1', 'scandinavian', 'Sy8uuOlRDQU', 'neutral', ['light-wood', 'fabric'], 'Beige sofa, a light wooden coffee table, a lamp and one picture on a white wall by a window', 'Béžová pohovka, světlý dřevěný konferenční stolek, lampa a jeden obraz na bílé stěně u okna'],
  ['L2', 'rustic', '54xFukuLp1E', 'warm', ['wood', 'fabric'], 'Wooden ceiling beams, grey sofas, a patterned rug and a cast-iron stove', 'Dřevěné trámy na stropě, šedé pohovky, vzorovaný koberec a litinová kamna'],
  ['L2', 'mid-century', 'l58QaABNaL8', 'warm', ['dark-wood', 'fabric'], 'Red velvet sofa, two round grey armchairs and a dark round table on a patterned rug', 'Červená sametová pohovka, dvě oblá šedá křesla a tmavý kulatý stolek na vzorovaném koberci'],
  ['L2', 'japandi', '-_eNaluvWv0', 'neutral', ['light-wood', 'fabric'], 'Low linen corner sofa, a light wooden armchair, a paper-thin pendant lamp and dry branches in a vase', 'Nízká lněná rohová pohovka, světlé dřevěné křeslo, lehké závěsné svítidlo a suché větve ve váze'],
  ['L2', 'minimal', 'vIbxvHj9m9g', 'dark', ['fabric', 'dark-wood'], 'Low grey sofa along a bare dark grey wall, a small round table and a tall dark bookcase', 'Nízká šedá pohovka u holé tmavě šedé stěny, malý kulatý stolek a vysoká tmavá knihovna'],
  ['L3', 'boho', 'c0JoR_-2x3E', 'light', ['rattan', 'fabric'], 'Two woven mirrors over a pale sofa, a knitted pouf, pampas grass and a jute rug', 'Dvě pletená zrcadla nad světlou pohovkou, pletený puf, pampová tráva a jutový koberec'],
  ['L3', 'minimal', 'HWAyAtxbDVk', 'light', ['light-wood', 'metal'], 'Television on a plain white cabinet against an empty white wall, sheer curtains', 'Televize na hladké bílé skříňce u prázdné bílé stěny, průsvitné záclony'],
  ['L3', 'mid-century', 'YvuHZUGoe90', 'light', ['wood', 'rattan'], 'Teak sideboard on legs, a tall brass lamp, a wicker chair and a framed print in a white room', 'Teaková komoda na nožkách, vysoká mosazná lampa, proutěná židle a obrázek v rámu v bílé místnosti'],
  ['L3', 'modern', 'Zm56CwGierA', 'neutral', ['fabric'], 'Square light grey corner sofa, a small green table and a green painted panel with two wall lights', 'Hranatá světle šedá rohová pohovka, malý zelený stolek a zeleně vymalovaný pruh se dvěma nástěnnými svítidly'],
  ['L4', 'modern', 'VZ2z8ozzy10', 'neutral', ['fabric'], 'Large olive green modular sofa, a round black table, an arc lamp and a wide window', 'Velká olivově zelená modulární pohovka, kulatý černý stolek, oblouková lampa a široké okno'],
  ['L4', 'scandinavian', 'jn7uVeCdf6U', 'light', ['wood', 'fabric'], 'Blue sofa, a long white cabinet with plants, a white shell chair and a parquet floor', 'Modrá pohovka, dlouhá bílá skříňka s rostlinami, bílá skořepinová židle a parketová podlaha'],
  ['L4', 'classic', 'XV04geaAL1o', 'neutral', ['fabric', 'stone'], 'White sofa and armchairs around a dark marble fireplace with a mirror over it, between two tall windows', 'Bílá pohovka a křesla kolem tmavého mramorového krbu se zrcadlem, mezi dvěma vysokými okny'],
  ['L4', 'japandi', 'A9DmoCgM5iw', 'warm', ['wood', 'fabric'], 'Low cream sofa, a wooden table with a bowl, a tree-stump stool and wooden window frames over a wood', 'Nízká krémová pohovka, dřevěný stůl s mísou, stolička z kmene a dřevěné rámy oken s výhledem do lesa'],
  ['L5', 'classic', 'lS_9H6gpE94', 'warm', ['fabric', 'dark-wood'], 'Two beige sofas with rolled arms, a turned-leg table, table lamps and heavy curtains', 'Dvě béžové pohovky se zaoblenými područkami, stolek na soustružených nohách, lampy a těžké závěsy'],
  ['L5', 'scandinavian', 'BxbIMDrSmOI', 'light', ['fabric', 'metal'], 'Light grey corner sofa with cushions, a white metal table and a large plant in a white room', 'Světle šedá rohová pohovka s polštáři, bílý kovový stolek a velká rostlina v bílé místnosti'],
  ['L5', 'boho', 'Y3sSlsS9zlI', 'colourful', ['wood', 'rattan', 'fabric'], 'Sofa in a bay window among dozens of hanging and potted plants, a basket and a glass table', 'Pohovka v arkýři mezi desítkami zavěšených a hrnkových rostlin, koš a skleněný stolek'],
  ['L5', 'modern', 'gH6FkQ7Y1wc', 'light', ['light-wood'], 'Wall of smooth white cabinets around a television, with a lit pale wooden back', 'Stěna z hladkých bílých skříněk kolem televize s podsvíceným světlým dřevem'],
  ['L6', 'japandi', 'b6Bs19onFtY', 'neutral', ['leather', 'dark-wood', 'fabric'], 'Low leather chair by a wide window, a small round table and a white armchair against plain beige walls', 'Nízké kožené křeslo u širokého okna, malý kulatý stolek a bílé křeslo u hladkých béžových stěn'],
  ['L6', 'industrial', '-NEs_HDRZIw', 'dark', ['brick', 'metal', 'leather'], 'White sofa before a red brick wall between bare grey plaster, lamps made of pipes and steel-framed tables', 'Bílá pohovka před stěnou z červených cihel mezi šedou omítkou, lampy z trubek a stolky s ocelovým rámem'],
  ['L6', 'boho', 'YqFz7UMm8qE', 'warm', ['rattan', 'leather', 'wood'], 'Two woven pendant lamps over a grey sofa, a leather pouf, a faded patterned rug and palms', 'Dvě pletená závěsná svítidla nad šedou pohovkou, kožený puf, vybledlý vzorovaný koberec a palmy'],
  ['L6', 'rustic', '8imQCvg5hTE', 'warm', ['wood', 'fabric'], 'Attic with wooden beams and plank walls, an orange velvet sofa and a slatted wooden table', 'Podkroví s dřevěnými trámy a prkennými stěnami, oranžová sametová pohovka a laťový dřevěný stolek'],
  ['L7', 'rustic', '4Hvg_jjwGoQ', 'dark', ['dark-wood', 'fabric'], 'Low beamed ceiling, an old wooden door, a cream sofa, small pictures and a guitar', 'Nízký trámový strop, staré dřevěné dveře, krémová pohovka, malé obrázky a kytara'],
  ['L7', 'mid-century', 'jqFpFBzz0Tg', 'warm', ['wood', 'fabric'], 'Kidney-shaped wooden tables, a long sideboard with sliding doors and yellow armchairs', 'Dřevěné stolky ve tvaru ledviny, dlouhá komoda s posuvnými dveřmi a žlutá křesla'],
  ['L7', 'industrial', 'ojLOdyLG_as', 'dark', ['brick', 'dark-wood', 'fabric'], 'Bare brick between tall windows, a dark green velvet sofa and an orange armchair', 'Holé cihly mezi vysokými okny, tmavě zelená sametová pohovka a oranžové křeslo'],
  ['L7', 'classic', 'vUN8Hl7AarY', 'colourful', ['leather', 'dark-wood', 'fabric'], 'Buttoned leather armchair, a striped sofa, glass-fronted bookcases and dark teal walls', 'Prošívané kožené křeslo, pruhovaná pohovka, prosklené knihovny a tmavě tyrkysové stěny'],
  ['B', 'japandi', 'qPHpk6G9nik', 'neutral', ['light-wood', 'fabric', 'rattan'], 'Attic bedroom with a low wooden headboard panel, a woven bench and a paper-like lamp', 'Podkrovní ložnice s nízkým dřevěným obkladem za postelí, vyplétanou lavicí a svítidlem jako z papíru'],
  ['B', 'boho', 'W-wNHts_g3I', 'neutral', ['rattan', 'fabric'], 'Bed with a round rattan headboard, a jute rug, patterned cushions and a palm', 'Postel s kulatým ratanovým čelem, jutový koberec, vzorované polštáře a palma'],
  ['B', 'minimal', 'uhQHGyLungI', 'light', ['fabric'], 'Bed with a plain grey headboard and white bedding in an empty white corner', 'Postel s hladkým šedým čelem a bílým povlečením v prázdném bílém koutě'],
  ['B', 'classic', 'SRKSswSRJ6U', 'light', ['fabric', 'plaster'], 'Bed under white wall mouldings, velvet cushions, a pleated lamp and long curtains', 'Postel pod bílými štukovými lištami, sametové polštáře, plisovaná lampa a dlouhé závěsy'],
  ['K', 'modern', 'ipcabm48ATw', 'dark', ['wood', 'metal'], 'Corner kitchen with smooth matt black fronts without handles, a window over the sink', 'Rohová kuchyně s hladkými matně černými dvířky bez úchytek, okno nad dřezem'],
  ['K', 'scandinavian', 'Uw4Z5jU_G-E', 'light', ['light-wood', 'stone', 'metal'], 'White kitchen with light wooden cabinets, open shelves, glass pendants and an island', 'Bílá kuchyně se světlými dřevěnými skříňkami, otevřenými policemi, skleněnými svítidly a ostrůvkem'],
  ['K', 'rustic', 'haJdK-oucKg', 'warm', ['wood', 'metal'], 'Panelled dark cabinets, a thick wooden worktop and open wooden shelves with bowls', 'Tmavé skříňky s drážkováním, silná dřevěná deska a otevřené dřevěné police s miskami'],
  ['K', 'industrial', 'HBJzUF3kwts', 'dark', ['metal', 'wood', 'stone'], 'Dark kitchen beside a concrete wall and a steel staircase with wooden steps', 'Tmavá kuchyně vedle betonové stěny a ocelového schodiště s dřevěnými stupni'],
]

// prettier-ignore
const DUEL_ROWS: QuizPhotoRow<'AB'>[] = [
  ['AB', 'scandinavian', '10wiineWd_s', 'neutral', ['wood', 'fabric'], 'Two light grey sofas, a round white table on wooden legs, a mustard cushion and a blue throw', 'Dvě světle šedé pohovky, kulatý bílý stolek na dřevěných nohách, hořčicový polštář a modrý přehoz'],
  ['AB', 'scandinavian', 'GZ5cKOgeIB0', 'neutral', ['light-wood', 'fabric'], 'Dark grey corner sofa, two white tables on light wooden legs and a zigzag rug', 'Tmavě šedá rohová pohovka, dva bílé stolky na světlých dřevěných nohách a koberec s cikcak vzorem'],
  ['AB', 'modern', '-jk2BBoQxSk', 'neutral', ['fabric'], 'Long taupe sofa, a low smoked glass table and hidden light along the ceiling', 'Dlouhá šedohnědá pohovka, nízký stolek z kouřového skla a skryté světlo podél stropu'],
  ['AB', 'modern', 'XZvhQo3XMpc', 'dark', ['fabric'], 'Deep brown sofa, a round white armchair and floor-length curtains by a wide window', 'Hluboká hnědá pohovka, oblé bílé křeslo a závěsy až na zem u širokého okna'],
  ['AB', 'minimal', 'g_5UyVBIX_k', 'neutral', ['light-wood', 'fabric'], 'Pale corner sofa, two round wooden tables and one painting on an empty wall', 'Světlá rohová pohovka, dva kulaté dřevěné stolky a jeden obraz na prázdné stěně'],
  ['AB', 'minimal', 'eygR_ULXxb8', 'light', ['fabric'], 'Almost empty white room with a grey sofa, a pale rug and a narrow fireplace', 'Téměř prázdná bílá místnost se šedou pohovkou, světlým kobercem a úzkým krbem'],
  ['AB', 'mid-century', 'nL2CbhdingE', 'light', ['wood', 'fabric'], 'Petrol blue sofa with a channelled back on tapered wooden legs before a window', 'Petrolejová pohovka s prošívaným opěradlem na zkosených dřevěných nožkách před oknem'],
  ['AB', 'mid-century', 'paydk0JcIOQ', 'warm', ['light-wood', 'leather'], 'Armchair with a wooden frame, a low cabinet, a white table and plants in a sunny corner', 'Křeslo s dřevěným rámem, nízká skříňka, bílý stolek a rostliny ve slunném rohu'],
  ['AB', 'industrial', 'ZXZ7t7TneQs', 'warm', ['brick', 'metal', 'wood'], 'Loft with red brick walls, pipes under the ceiling, a factory lamp and a long wooden table', 'Loft s červenými cihlovými stěnami, trubkami pod stropem, tovární lampou a dlouhým dřevěným stolem'],
  ['AB', 'industrial', 'CsLnGolUDxQ', 'dark', ['brick', 'leather', 'metal'], 'Leather sofas on steel frames before an old painted brick wall', 'Kožené pohovky na ocelových rámech před starou natřenou cihlovou stěnou'],
  ['AB', 'boho', 'bJGBQj5cf6w', 'light', ['rattan', 'wood'], 'Fringed straw mirrors over a white sofa, tables of raw wood and a rug with tassels', 'Slaměná zrcadla s třásněmi nad bílou pohovkou, stolky ze surového dřeva a koberec se střapci'],
  ['AB', 'boho', 'ucCsSBzYBQQ', 'colourful', ['wood', 'fabric'], 'Green velvet sofa with bright cushions on a pink patterned rug, blue armchairs and plants', 'Zelená sametová pohovka s pestrými polštáři na růžovém vzorovaném koberci, modrá křesla a rostliny'],
  ['AB', 'classic', 'Qt4r-70J9N0', 'light', ['fabric', 'metal'], 'Cream sofa and two rounded velvet armchairs by a fireplace, a bay window with blinds', 'Krémová pohovka a dvě zaoblená sametová křesla u krbu, arkýř s roletami'],
  ['AB', 'classic', 'J5HJzStn8n8', 'warm', ['fabric', 'metal'], 'Sofa with rolled arms between two carved armchairs, a chandelier and a framed picture', 'Pohovka se zaoblenými područkami mezi dvěma vyřezávanými křesly, lustr a obraz v rámu'],
  ['AB', 'rustic', 'wluBK3L6bl0', 'neutral', ['wood', 'fabric'], 'White plank wall with a cast-iron stove, a grey sofa, a sisal rug and a dark bench table', 'Bílá prkenná stěna s litinovými kamny, šedá pohovka, sisalový koberec a tmavý stolek jako lavice'],
  ['AB', 'rustic', '-xeyQj9Izws', 'warm', ['wood', 'leather'], 'Wooden beams on a post, brown leather sofas and stools made of logs', 'Dřevěné trámy na sloupu, hnědé kožené pohovky a stoličky z klád'],
  ['AB', 'japandi', 'QSTr0q-w7Qk', 'dark', ['wood', 'fabric'], 'Dim room with a low wooden sofa, a slatted screen, a floor cushion and a large plant', 'Tlumená místnost s nízkou dřevěnou pohovkou, laťovou zástěnou, sedacím polštářem a velkou rostlinou'],
  ['AB', 'japandi', 'x3mSC1WnWhc', 'light', ['wood', 'fabric'], 'Linen sofas around a solid block of raw wood, a woven pouf and an olive tree', 'Lněné pohovky kolem masivního kvádru ze surového dřeva, pletený puf a olivovník'],
]

export const QUIZ_PHOTOS: readonly QuizPhoto<RoundId>[] = ROWS.map(fromRow)

export const DUEL_PHOTOS: readonly QuizPhoto<'AB'>[] = DUEL_ROWS.map(fromRow)
