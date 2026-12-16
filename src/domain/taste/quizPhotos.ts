// The photos of the taste quiz (version 2, owner 2026-12-16; `docs/superpowers/specs/2026-12-16-quiz-v2-design.md`).
// Nine rounds of four: every two styles meet in a round at least once, and the four of a round are of
// like light and framing. `AB` are the photos of the rounds of two, asked only when the first two
// styles are close: two per style, the second for a style that comes up again.
// Inside a round all four are photographs, or all four are visualisations (L3), and every one shows
// the room, not a piece of wall (owner, 2026-12-16).
import { fromRow } from './quizPhoto'
import type { QuizPhoto, QuizPhotoRow } from './quizPhoto'
import type { RoundId } from './quiz'

// prettier-ignore
const ROWS: QuizPhotoRow<RoundId>[] = [
  ['L1', 'minimal', 'fkUD91EeCok', 'light', ['fabric', 'metal'], 'Almost empty white room with one white sofa, a mirror leaning on the wall and a shiny white floor', 'Téměř prázdná bílá místnost s jednou bílou pohovkou, zrcadlem opřeným o stěnu a lesklou bílou podlahou'],
  ['L1', 'mid-century', '11sxlNCbdl0', 'warm', ['wood', 'fabric'], 'Olive green sofa with orange cushions, a teak coffee table, two wooden armchairs and a brass arc lamp', 'Olivově zelená pohovka s oranžovými polštáři, teakový stolek, dvě dřevěná křesla a mosazná oblouková lampa'],
  ['L1', 'industrial', 'dAAk8Aqd_-I', 'dark', ['brick', 'fabric', 'dark-wood'], 'Grey sofa and a yellow armchair before a bare brick wall, dark plank floor', 'Šedá pohovka a žluté křeslo před holou cihlovou stěnou, tmavá prkenná podlaha'],
  ['L1', 'scandinavian', '4Q30ii7xtls', 'neutral', ['light-wood', 'fabric'], 'Grey corner sofa, a wooden coffee table, a white rug with black lines and a pale plank floor by two windows', 'Šedá rohová pohovka, dřevěný konferenční stolek, bílý koberec s černými čarami a světlá prkenná podlaha u dvou oken'],
  ['L2', 'rustic', '54xFukuLp1E', 'warm', ['wood', 'fabric'], 'Wooden ceiling beams, grey sofas, a patterned rug and a cast-iron stove', 'Dřevěné trámy na stropě, šedé pohovky, vzorovaný koberec a litinová kamna'],
  ['L2', 'mid-century', 'l58QaABNaL8', 'warm', ['dark-wood', 'fabric'], 'Red velvet sofa, two round grey armchairs and a dark round table on a patterned rug', 'Červená sametová pohovka, dvě oblá šedá křesla a tmavý kulatý stolek na vzorovaném koberci'],
  ['L2', 'japandi', 'XkLTzjvBedw', 'neutral', ['light-wood', 'fabric'], 'Long low linen bench sofa along a bare wall, a small wooden stool and soft sunlight', 'Dlouhá nízká lněná lavicová pohovka u holé stěny, malá dřevěná stolička a měkké sluneční světlo'],
  ['L2', 'minimal', 'IOWG5lg7BWc', 'light', ['fabric', 'stone'], 'White room with two plain grey sofas, a pale rug and a narrow fireplace in a smooth grey wall', 'Bílá místnost se dvěma hladkými šedými pohovkami, světlým kobercem a úzkým krbem v hladké šedé stěně'],
  ['L3', 'boho', 'c0JoR_-2x3E', 'light', ['rattan', 'fabric'], 'Two woven mirrors over a pale sofa, a knitted pouf, pampas grass and a jute rug', 'Dvě pletená zrcadla nad světlou pohovkou, pletený puf, pampová tráva a jutový koberec'],
  ['L3', 'minimal', '9KGB4HspwsM', 'light', ['fabric', 'stone'], 'Large white room with one low grey sofa, a bare wall and a smooth grey floor', 'Velká bílá místnost s jednou nízkou šedou pohovkou, holou stěnou a hladkou šedou podlahou'],
  ['L3', 'mid-century', 'vPKNB_gc23Q', 'colourful', ['wood', 'fabric'], 'Orange rounded armchair, a white armchair on a thin metal frame, a wooden cabinet and large plants by a window', 'Oranžové zaoblené křeslo, bílé křeslo na tenkém kovovém rámu, dřevěná skříňka a velké rostliny u okna'],
  ['L3', 'modern', 'VR6A9572dI8', 'dark', ['stone', 'leather'], 'Glossy black stone wall with lit shelves, large tan leather sofas, a black table and a polished floor', 'Lesklá černá kamenná stěna s podsvícenými policemi, velké koňakové kožené pohovky, černý stolek a leštěná podlaha'],
  ['L4', 'modern', 'UKkKri1dVKk', 'dark', ['fabric', 'dark-wood'], 'Dark sofas, a heavy square table, light strips along the ceiling and a glossy kitchen behind a bar', 'Tmavé pohovky, masivní hranatý stolek, světelné pásy podél stropu a lesklá kuchyň za barem'],
  ['L4', 'scandinavian', 'jn7uVeCdf6U', 'light', ['wood', 'fabric'], 'Blue sofa, a long white cabinet with plants, a white shell chair and a parquet floor', 'Modrá pohovka, dlouhá bílá skříňka s rostlinami, bílá skořepinová židle a parketová podlaha'],
  ['L4', 'classic', 'XV04geaAL1o', 'neutral', ['fabric', 'stone'], 'White sofa and armchairs around a dark marble fireplace with a mirror over it, between two tall windows', 'Bílá pohovka a křesla kolem tmavého mramorového krbu se zrcadlem, mezi dvěma vysokými okny'],
  ['L4', 'japandi', 'su9IJ9K_f2I', 'neutral', ['light-wood', 'fabric'], 'Low brown sofa without legs, two tables like wooden logs, a pale rug and a small window in a bare wall', 'Nízká hnědá pohovka bez nohou, dva stolky jako dřevěné špalky, světlý koberec a malé okno v holé stěně'],
  ['L5', 'classic', 'cbxynt_6Aao', 'warm', ['fabric', 'dark-wood'], 'Striped sofa and carved armchairs, a painting in a gold frame, wall mouldings and long draped curtains', 'Pruhovaná pohovka a vyřezávaná křesla, obraz ve zlatém rámu, štukové lišty a dlouhé nařasené závěsy'],
  ['L5', 'scandinavian', 'BxbIMDrSmOI', 'light', ['fabric', 'metal'], 'Light grey corner sofa with cushions, a white metal table and a large plant in a white room', 'Světle šedá rohová pohovka s polštáři, bílý kovový stolek a velká rostlina v bílé místnosti'],
  ['L5', 'boho', 'Y3sSlsS9zlI', 'colourful', ['wood', 'rattan', 'fabric'], 'Sofa in a bay window among dozens of hanging and potted plants, a basket and a glass table', 'Pohovka v arkýři mezi desítkami zavěšených a hrnkových rostlin, koš a skleněný stolek'],
  ['L5', 'modern', 'P8bfUTu6E8I', 'neutral', ['stone', 'fabric', 'metal'], 'Long low sectional sofa, a polished black marble table, a tall black shelf wall and light tracks in the ceiling', 'Dlouhá nízká sedací souprava, leštěný stolek z černého mramoru, vysoká černá policová stěna a světelné lišty ve stropě'],
  ['L6', 'japandi', 'mqEuPwpEvuE', 'light', ['light-wood', 'fabric'], 'Low sofa and table of pale wood, linen curtains and a view through to a low bed', 'Nízká pohovka a stolek ze světlého dřeva, lněné závěsy a průhled k nízké posteli'],
  ['L6', 'industrial', 'ZEdmdyYMpxU', 'neutral', ['brick', 'metal', 'leather'], 'Bare concrete and brick, steel-framed windows up to the ceiling, a leather chair and a polished concrete floor', 'Holý beton a cihly, okna v ocelových rámech až ke stropu, kožené křeslo a leštěná betonová podlaha'],
  ['L6', 'boho', 'M4R9RaGDUlY', 'warm', ['rattan', 'leather', 'fabric'], 'Woven wall baskets and a rattan screen, a tan daybed with knitted throws, pampas grass and round jute rugs', 'Pletené nástěnné mísy a ratanový paraván, koňakové lehátko s pletenými přehozy, pampová tráva a kulaté jutové koberce'],
  ['L6', 'rustic', 'XAICWq4rpqo', 'warm', ['wood', 'fabric'], 'Wall of knotty pine planks, a grey sofa, a side table made of a tree stump and a dark plank floor', 'Stěna ze sukovitých borových prken, šedá pohovka, odkládací stolek z pařezu a tmavá prkenná podlaha'],
  ['L7', 'rustic', '4Hvg_jjwGoQ', 'dark', ['dark-wood', 'fabric'], 'Low beamed ceiling, an old wooden door, a cream sofa, small pictures and a guitar', 'Nízký trámový strop, staré dřevěné dveře, krémová pohovka, malé obrázky a kytara'],
  ['L7', 'mid-century', 'jqFpFBzz0Tg', 'warm', ['wood', 'fabric'], 'Kidney-shaped wooden tables, a long sideboard with sliding doors and yellow armchairs', 'Dřevěné stolky ve tvaru ledviny, dlouhá komoda s posuvnými dveřmi a žlutá křesla'],
  ['L7', 'industrial', 'ojLOdyLG_as', 'dark', ['brick', 'dark-wood', 'fabric'], 'Bare brick between tall windows, a dark green velvet sofa and an orange armchair', 'Holé cihly mezi vysokými okny, tmavě zelená sametová pohovka a oranžové křeslo'],
  ['L7', 'classic', 'vUN8Hl7AarY', 'colourful', ['leather', 'dark-wood', 'fabric'], 'Buttoned leather armchair, a striped sofa, glass-fronted bookcases and dark teal walls', 'Prošívané kožené křeslo, pruhovaná pohovka, prosklené knihovny a tmavě tyrkysové stěny'],
  ['B', 'japandi', '-k2Aa5AcVO8', 'neutral', ['wood', 'fabric'], 'Low wooden platform bed with linen bedding, an indoor tree and floor-length curtains', 'Nízká dřevěná postel s lněným povlečením, pokojový strom a závěsy až na zem'],
  ['B', 'boho', 'W-wNHts_g3I', 'neutral', ['rattan', 'fabric'], 'Bed with a round rattan headboard, a jute rug, patterned cushions and a palm', 'Postel s kulatým ratanovým čelem, jutový koberec, vzorované polštáře a palma'],
  ['B', 'minimal', 'etIFTz0LhFQ', 'dark', ['metal', 'fabric'], 'Low grey bed alone in a bare room with a smooth metal wall and a pale floor', 'Nízká šedá postel sama v prázdné místnosti s hladkou kovovou stěnou a světlou podlahou'],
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
  ['AB', 'modern', 'epBX0Rfhz-s', 'neutral', ['fabric', 'wood'], 'Large curved sofa, a wide black television over a fireplace, a glass chandelier and tall windows', 'Velká zaoblená pohovka, široká černá televize nad krbem, skleněný lustr a vysoká okna'],
  ['AB', 'modern', 'gBqNmxSxnAM', 'neutral', ['stone', 'fabric'], 'Black marble wall with a television and a fireplace, a heavy dark table and spotlights in the ceiling', 'Stěna z černého mramoru s televizí a krbem, masivní tmavý stolek a bodová světla ve stropě'],
  ['AB', 'minimal', 'wfEnV4sXY1M', 'neutral', ['fabric'], 'Grey corner sofa, a plain black table and grey curtains in a pale grey room', 'Šedá rohová pohovka, hladký černý stolek a šedé závěsy ve světle šedé místnosti'],
  ['AB', 'minimal', 'eygR_ULXxb8', 'light', ['fabric'], 'Almost empty white room with a grey sofa, a pale rug and a narrow fireplace', 'Téměř prázdná bílá místnost se šedou pohovkou, světlým kobercem a úzkým krbem'],
  ['AB', 'mid-century', 'nL2CbhdingE', 'light', ['wood', 'fabric'], 'Petrol blue sofa with a channelled back on tapered wooden legs before a window', 'Petrolejová pohovka s prošívaným opěradlem na zkosených dřevěných nožkách před oknem'],
  ['AB', 'mid-century', 'paydk0JcIOQ', 'warm', ['light-wood', 'leather'], 'Armchair with a wooden frame, a low cabinet, a white table and plants in a sunny corner', 'Křeslo s dřevěným rámem, nízká skříňka, bílý stolek a rostliny ve slunném rohu'],
  ['AB', 'industrial', 'ZXZ7t7TneQs', 'warm', ['brick', 'metal', 'wood'], 'Loft with red brick walls, pipes under the ceiling, a factory lamp and a long wooden table', 'Loft s červenými cihlovými stěnami, trubkami pod stropem, tovární lampou a dlouhým dřevěným stolem'],
  ['AB', 'industrial', 'CsLnGolUDxQ', 'dark', ['brick', 'leather', 'metal'], 'Leather sofas on steel frames before an old painted brick wall', 'Kožené pohovky na ocelových rámech před starou natřenou cihlovou stěnou'],
  ['AB', 'boho', 'bJGBQj5cf6w', 'light', ['rattan', 'wood'], 'Fringed straw mirrors over a white sofa, tables of raw wood and a rug with tassels', 'Slaměná zrcadla s třásněmi nad bílou pohovkou, stolky ze surového dřeva a koberec se střapci'],
  ['AB', 'boho', 'Ex9TEVXTrPw', 'colourful', ['rattan', 'fabric'], 'Blue velvet sofa among dozens of potted and hanging plants, a woven pouf and a yellow rug', 'Modrá sametová pohovka mezi desítkami hrnkových a zavěšených rostlin, pletený puf a žlutý koberec'],
  ['AB', 'classic', 'Qt4r-70J9N0', 'light', ['fabric', 'metal'], 'Cream sofa and two rounded velvet armchairs by a fireplace, a bay window with blinds', 'Krémová pohovka a dvě zaoblená sametová křesla u krbu, arkýř s roletami'],
  ['AB', 'classic', '3n7bxyRYQ24', 'neutral', ['fabric', 'plaster'], 'Round room with a moulded ceiling, a fireplace with a mirror, armchairs with rolled arms and long curtains', 'Oblá místnost se štukovým stropem, krb se zrcadlem, křesla se zaoblenými područkami a dlouhé závěsy'],
  ['AB', 'rustic', 'F0XHA42sHkQ', 'warm', ['wood', 'brick', 'fabric'], 'Walls of wooden planks, a brick fireplace, grey sofas and an old plank floor by an ordinary window', 'Stěny z dřevěných prken, cihlový krb, šedé pohovky a stará prkenná podlaha u obyčejného okna'],
  ['AB', 'rustic', 'qly35FEQwA4', 'warm', ['wood'], 'Attic flat with rough wooden posts and beams, roof windows and a solid wooden table', 'Podkrovní byt s hrubými dřevěnými sloupy a trámy, střešními okny a masivním dřevěným stolem'],
  ['AB', 'japandi', 'qgyNUfMQO_0', 'light', ['light-wood', 'fabric'], 'Low wooden sofa with white cushions before screens of thin wooden slats in a window', 'Nízká dřevěná pohovka s bílými polštáři před zástěnami z tenkých dřevěných latěk v okně'],
  ['AB', 'japandi', 'vbPICMc4KCg', 'light', ['light-wood', 'fabric'], 'Low linen sofa, a long cabinet of thin wooden slats and a wooden window frame in a pale room', 'Nízká lněná pohovka, dlouhá skříňka z tenkých dřevěných latěk a dřevěný rám okna ve světlé místnosti'],
]

export const QUIZ_PHOTOS: readonly QuizPhoto<RoundId>[] = ROWS.map(fromRow)

export const DUEL_PHOTOS: readonly QuizPhoto<'AB'>[] = DUEL_ROWS.map(fromRow)
