import { ADDRESS, CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// Czech version of `privacy.en.ts`: the same sections in the same order (a test checks it).
export const privacyCs: LegalDocument = {
  title: 'Zásady ochrany osobních údajů',
  updated: {
    label: 'Poslední změna:',
    date: '17. prosince 2026',
    iso: '2026-12-17',
  },
  intro: [
    'Tyto zásady vysvětlují, jaké osobní údaje moveinly uchovává, proč, kde a jak dlouho a co s tím můžete dělat. moveinly je webová aplikace pro plánování zařízení nového bytu.',
  ],
  sections: [
    {
      id: 'who',
      heading: 'Kdo jsme',
      blocks: [
        `moveinly provozuje ${OPERATOR}, IČO ${ICO}, s místem podnikání ${ADDRESS} („my“). O tom, jak se vaše údaje používají, rozhodujeme my: podle GDPR jsme správce.`,
        `Se vším, co se týká těchto zásad, nám pište na ${CONTACT_EMAIL}. Odpovíme do jednoho měsíce.`,
      ],
    },
    {
      id: 'summary',
      heading: 'Stručně',
      blocks: [
        {
          list: [
            'Kvíz stylu můžete projít bez účtu. Odpovědi zůstanou jen v té záložce prohlížeče, dokud se z výsledku nepřihlásíte.',
            'Vaše projekty jsou ve vašem účtu, uložené v EU (Frankfurt, Německo).',
            'Používáme jen cookies, které vás drží přihlášené. Žádné sledovací, analytické ani reklamní cookies.',
            'Návštěvy počítáme bez cookies: bez účtu jen jako souhrny, s účtem zaznamenáváme několik kroků vašeho používání aplikace (nikdy obsah vašich plánů), abychom viděli, kde je obtížné ji používat.',
            'Pokud nám pošlete zpětnou vazbu, čteme ji jen my a automaticky se maže.',
            'Když použijete „Plán z obrázku“, obrázek jde našemu poskytovateli umělé inteligence, společnosti Anthropic, do Spojených států; návrh, který vrátí, se po 30 dnech maže.',
            'Vaše údaje neprodáváme a nezobrazujeme reklamy.',
            'Některé odkazy do obchodů jsou partnerské: když nakoupíte, obchod nám může zaplatit provizi. Vy zaplatíte stejně.',
            'Všechny projekty si můžete kdykoli stáhnout a účet smazat na stránce účtu.',
          ],
        },
      ],
    },
    {
      id: 'data',
      heading: 'Co uchováváme a proč',
      blocks: [
        'Uchováváme jen to, co aplikace potřebuje ke svému fungování. U každého druhu údajů uvádíme, co to je, proč to uchováváme a na jakém právním základě podle GDPR.',
        {
          list: [
            'Váš účet: e-mailová adresa, jméno, pokud ho uvedete, heslo a to, zda je adresa ověřená. Heslo uchovává naše přihlašovací služba jen jako hash; my ho nikdy nevidíme. Když se přihlásíte přes Google, Google nám sdělí vaše jméno, e-mailovou adresu a adresu vašeho profilového obrázku Google; přihlašovací služba uchovává adresu obrázku a tokeny, které Google k přihlášení vydá. Obrázek ani tokeny nepoužíváme. Proč: abyste měli účet. Základ: smlouva s vámi (čl. 6 odst. 1 písm. b) GDPR).',
            'Přihlášení: když se přihlásíte, přihlašovací služba dostane vaši IP adresu a identifikaci prohlížeče (user agent) a uchová je u vaší relace, aby vás držela přihlášené a omezila opakované pokusy o uhodnutí hesla. Základ: smlouva a náš oprávněný zájem na bezpečnosti účtů (čl. 6 odst. 1 písm. f) GDPR).',
            'Vaše projekty: plány, místnosti, nábytek, zboží, které přidáte (název, odkaz, obchod, cena, rozměry, poznámky, zda je koupené), názvy projektů a obrázky plánů, které nahrajete. Na obrázku plánu může být adresa nebo jiné údaje: uchováváme ho jen pro vás. Základ: smlouva.',
            'Váš profil vkusu: viz oddíl o něm níže. Projít kvíz není povinné. Základ: smlouva.',
            'Nastavení účtu: země katalogu, kterou jste zvolili (Česko nebo Slovensko), a to, zda jste skryli seznam „Začínáme“, už vybrali zboží z katalogu nebo viděli průvodce editorem. Základ: smlouva.',
            'E-maily: posíláme jen ty, které potřebujete: kód k ověření adresy a kód k obnovení hesla. Odesílá je e-mailová služba našeho poskytovatele přihlašování, společnosti Neon. Žádné newslettery ani marketing.',
            'Zpětná vazba, kterou nám pošlete, návštěvy, které počítáme, a kroky používání, které zaznamenáváme: viz oddíly o nich níže. Základ: náš oprávněný zájem (čl. 6 odst. 1 písm. f) GDPR).',
            'Ochrana proti zneužití: Cloudflare Turnstile na přihlašovacích formulářích a na formuláři zpětné vazby, když nejste přihlášení, ověřuje, že je u nich člověk, a ne robot; jeho odpověď ověřujeme u Cloudflare spolu s vaší IP adresou. Omezujeme, jak často si jedna IP adresa může nechat načíst stránku obchodu a jak často může jeden účet hledat v katalogu. Základ: náš oprávněný zájem na bezpečné a funkční službě (čl. 6 odst. 1 písm. f) GDPR).',
            'Záznamy serveru: Cloudflare Workers Logs uchovávají záznam o požadavcích na náš server a o chybách, na které narazí (čas, požadovanou adresu, odpověď, chybové hlášení a technické údaje o spojení, mezi nimiž může být vaše IP adresa). Používáme je jen k hledání chyb a zneužití. Základ: náš oprávněný zájem na bezpečné a funkční službě (čl. 6 odst. 1 písm. f) GDPR).',
            'Vaše země: když jste zemi katalogu nezvolili, podle země, kterou Cloudflare uvádí u vašeho připojení, vybereme české nebo slovenské obchody. Neukládáme ji.',
            'Stránky obchodů, na které odkážete: když vložíte odkaz na zboží, náš server tu stránku načte, aby doplnil název, cenu a rozměry. Obchod vidí požadavek našeho serveru, ne váš; nic o vás se s ním neposílá.',
          ],
        },
        'K vytvoření účtu musíte uvést e-mailovou adresu; bez ní můžete jen projít kvíz stylu. Nic dalšího povinné není.',
      ],
    },
    {
      id: 'taste',
      heading: 'Váš profil vkusu',
      blocks: [
        'Kvíz stylu ukazuje devět kol fotografií pokojů, někdy dvě fotografie vedle sebe, a pak barvy a materiály. Vybíráte, co se vám líbí, a výsledek můžete upravit. Z vašeho výběru a úprav náš server sestaví profil vkusu: jak moc vás oslovuje který styl, barevná paleta a materiál.',
        'Bez účtu běží kvíz jen ve vašem prohlížeči. Odpovědi zůstávají v té záložce (session storage) a nikam se neposílají. Do účtu se dostanou, jen když se přihlásíte nebo si účet vytvoříte tlačítky u výsledku kvízu; jinak zmizí, jakmile záložku zavřete.',
        'Ve vašem účtu uchováváme vaše odpovědi, úpravy a profil z nich sestavený. Používáme je jen k tomu, abychom vám ukázali váš styl a seřadili pro vás katalog, aby zboží s barvami a materiály, které vám sedí, bylo první. Nepoužíváme je k reklamě a s nikým je nesdílíme.',
        'Sestavení vašeho profilu vkusu a řazení katalogu podle něj je profilování podle GDPR. Nemá žádné právní ani podobně významné účinky: kdykoli můžete zvolit jiné řazení nebo profil smazat.',
        `Když kvíz projdete znovu, odpovědi se nahradí. Profil se smaže spolu s účtem. Pokud chcete smazat jen profil, napište nám na ${CONTACT_EMAIL}.`,
      ],
    },
    {
      id: 'feedback',
      heading: 'Zpětná vazba, kterou nám pošlete',
      blocks: [
        'Formulářem zpětné vazby nám můžete napsat, co vám chybí nebo co se pokazilo. Se zprávou dostaneme:',
        {
          list: [
            'co vyplníte: téma, text, vaši zemi (a obchody, pokud je uvedete), e-mailovou adresu pro odpověď a snímek obrazovky, pokud ho přiložíte;',
            'co přidá aplikace a co formulář ukazuje pod „Co se odešle spolu se zprávou“: stránku, na které jste byli, jazyk, velikost obrazovky a verzi aplikace;',
            'pokud jste přihlášení, id vašeho účtu. Pokud ne, formulář vyžaduje e-mailovou adresu (povinně) a Cloudflare Turnstile ověří, že zprávu posílá člověk, a ne robot.',
          ],
        },
        'Zprávy čteme jen my. Používáme je k tomu, abychom vám odpověděli a moveinly zlepšili. Základ: náš oprávněný zájem na tom, abychom vám mohli odpovědět a službu zlepšovat (čl. 6 odst. 1 písm. f) GDPR).',
        'Když zpráva přijde, dostaneme o ní krátký e-mail (téma, zemi, stránku a jazyk, odkud byla odeslána, a první řádky zprávy; nikdy ne adresu pro odpověď, jmenované obchody, váš účet ani snímek obrazovky), odeslaný přes službu Resend. Samotná zpráva zůstává v naší databázi.',
        'Zprávu uchováváme, dokud ji neoznačíme jako vyřízenou, a potom ještě jeden rok. Snímek obrazovky uchováváme 90 dní; před uložením z něj odstraníme metadata (například údaje EXIF: fotoaparát, čas, polohu). Obojí se maže automaticky, úlohou, která běží každou noc.',
      ],
    },
    {
      id: 'usage',
      heading: 'Jak zjišťujeme, zda moveinly funguje',
      blocks: [
        'Návštěvy: návštěvy našich stránek počítáme službou Cloudflare Web Analytics. Nepoužívá cookies ani jiné úložiště ve vašem prohlížeči, nerozlišuje lidi podle IP adresy ani prohlížeče a nevytváří profil žádné osoby. Vidíme jen souhrny: kolik návštěv stránka měla, z jakých zemí a webů a jak rychle se stránky načítají.',
        'Kroky návštěvy bez účtu: když není nikdo přihlášený, stránka si poznamená, které kroky na cestě do aplikace proběhly: zobrazení úvodní stránky a její ukázky, začátek kvízu stylu, jeho jednotlivé obrazovky a konec, stránka, která potřebuje účet, tlačítko vedoucí k projektu, zobrazení přihlašovacího a registračního formuláře, odeslání registrace. Když odcházíte, pošle tyto názvy spolu s jazykem stránky jedním požadavkem na náš server. Server je přičte k souhrnům za daný den, rozděleným jen podle jazyka a podle toho, zda šlo o telefon, což pozná z toho, co o sobě prohlížeč uvádí při každém požadavku. Uchováváme jen tyto souhrny: žádné cookies, žádný identifikátor, žádnou IP adresu ani označení vašeho prohlížeče, takže nerozlišíme jednoho návštěvníka od druhého a nepoznáme, že jste se vrátili. Vaši IP adresu použijeme jen na okamžik proti zneužití a označení prohlížeče k vynechání robotů. Jediné, co si stránka kvůli tomu ve vašem prohlížeči zjistí, je, zda je v něm zapamatovaný účet („moveinly:account“), abychom nepočítali lidi, kteří účet mají.',
        'Kroky používání: když jste přihlášení, zaznamenáme, kdy poprvé uděláte některý krok na cestě moveinly: registraci, ověření e-mailové adresy, dokončení kvízu stylu, volbu, jak projekt začít (ze šablony, z obrázku, nebo od nuly), žádost o „Plán z obrázku“, vytvoření bytu ze šablony, vytvoření projektu, nakreslení místnosti, přidání kusu nábytku, přidání zboží, výběr zboží z katalogu, nastavení rozpočtu, použití sady zboží v jeho rámci, otevření nákupního seznamu nebo 3D zobrazení, export projektu, vytvoření PDF půdorysu, odeslání zpětné vazby, otevření odkazu „Obchod“ (partnerského odkazu) a návrat v jiný den. U každého kroku uchováváme id vašeho účtu, krok a čas. Nic z vašich plánů: žádné názvy, rozměry, zboží ani obrázky.',
        'Obojí používáme k tomu, abychom viděli, kde se lidé zaseknou, a mohli to opravit. Základ: náš oprávněný zájem na zlepšování služby (čl. 6 odst. 1 písm. f) GDPR). Kdykoli můžete vznést námitku (viz „Vaše práva“).',
        'Registraci zaznamenáme, když účet vznikne, ještě před ověřením jeho adresy; pokud adresa nikdy ověřena nebude, tento krok po 30 dnech smažeme. Kroky uchováváme 13 měsíců. Týdenní souhrny z nich, bez id účtů, uchováváme déle: už se netýkají žádné osoby.',
      ],
    },
    {
      id: 'plan-from-picture',
      heading: 'Plán z obrázku (beta)',
      blocks: [
        'Můžete požádat o předběžný přístup k funkci „Plán z obrázku“: náš poskytovatel umělé inteligence přečte půdorys, který nahrajete (obrázek nebo stránku PDF), a vrátí návrh místností, dveří a oken, který pak v editoru zkontrolujete a opravíte.',
        {
          list: [
            'Vaše žádost o přístup: e-mailová adresa vašeho účtu (bereme ji z přihlášení, abychom věděli, kdo žádá), poznámka, pokud ji připíšete, čas a naše rozhodnutí s počtem pokusů. Proč: abychom betu dávali lidem postupně a mohli vám odpovědět. Právní základ: naše smlouva s vámi (čl. 6 odst. 1 písm. b) GDPR).',
            'Každý pokus: kdy proběhl, zda doběhl, jaký model se použil, kolik tokenů spotřeboval a kolik nás stál, a u hotového návrhu kolik místností a otvorů našel a kódy jeho upozornění (například „chybí měřítko“, nikdy název místnosti ani vlastní slova umělé inteligence). Proč: abychom počítali vaše pokusy, drželi se měsíčního rozpočtu a viděli, kde čtení chybuje. Právní základ: smlouva.',
            'Co posíláme našemu poskytovateli umělé inteligence, společnosti Anthropic: jen obrázek plánu připravený ve vašem prohlížeči (celý list a čtyři zvětšené čtvrtiny) s našimi pokyny, jak ho číst. Nic dalšího o vás ani o vašem účtu se neposílá. Na plánu může být adresa nebo jméno: pokud chcete, před odesláním je ořízněte.',
            'Návrh, který se vrátí: uchováváme ho na našem serveru 30 dní, abyste se k němu mohli vrátit, když stránku zavřete, potom se automaticky smaže. Návrh, který použijete, se stane součástí vašeho projektu.',
          ],
        },
        'Náš server kopii obrázku odeslaného ke čtení neuchovává (váš prohlížeč ho drží, dokud návrh nepoužijete, jak uvádí oddíl o cookies a úložišti v prohlížeči); obrázek plánu vašeho projektu uchováváme tak, jak popisuje oddíl „Vaše projekty a kde jsou uložené“. Anthropic to, co mu pošleme, nepoužívá k trénování svých modelů a do 30 dní to smaže, ledaže jeho systémy označí požadavek za porušení jeho zásad používání (pak ho může uchovat až 2 roky) nebo zákon vyžaduje jinak.',
        'Tímto čtením se o vás nic nerozhoduje: jen navrhuje návrh plánu, který zkontrolujete.',
      ],
    },
    {
      id: 'projects',
      heading: 'Vaše projekty a kde jsou uložené',
      blocks: [
        'Projekty jsou uložené ve vašem účtu, v databázi, kterou provozuje Neon ve svém regionu EU ve Frankfurtu v Německu. Obrázky plánů jsou v úložišti souborů Neon ve stejném regionu. Každý požadavek na ně se ověřuje podle vašeho účtu: dostanete se k nim jen vy.',
        'Aby aplikace byla rychlá a fungovala i offline, prohlížeč, ve kterém jste přihlášení, uchovává kopie projektů a obrázků plánů vašeho účtu (ve svém úložišti IndexedDB) a vaše změny posílá do účtu.',
        'Projekty, které jste v prohlížeči vytvořili dřív, než jste měli účet, zůstávají jen v tom prohlížeči, dokud je nepřesunete do účtu.',
      ],
    },
    {
      id: 'signing-out',
      heading: 'Odhlášení',
      blocks: [
        'Když se odhlásíte, kopie projektů vašeho účtu se z tohoto prohlížeče odstraní. Jejich obrázky plánů se odstraní o něco později, při úklidu, který aplikace provádí sama.',
        'Pokud má projekt změny, které váš účet ještě nemá (například jste pracovali offline), řekneme vám to před odhlášením. Když se přesto odhlásíte, tyto změny zůstanou v prohlížeči skryté a objeví se, až se tu znovu přihlásí stejný účet. moveinly je nikomu jinému neukáže.',
        'Totéž se stane, když vaše relace skončí jinak, například když se odhlásíte na jiném zařízení: při příští kontrole prohlížeč kopie odstraní.',
      ],
    },
    {
      id: 'deleting',
      heading: 'Smazání projektů a účtu',
      blocks: [
        'Projekt, který smažete, zmizí na každém zařízení při jeho příští synchronizaci. V naší databázi zůstane skrytý, dokud nesmažete svůj účet.',
        [
          'Účet můžete smazat na ',
          { text: 'stránce účtu', to: '/account' },
          ' („Smazat můj účet“). Mazání nejdřív stáhne do prohlížeče vše, co váš účet má, a ověří, že nic není jen tady. Pokud má projekt změny, které váš účet ještě nemá, nesmaže se nic: projekt vám pojmenujeme, abyste si mohli stáhnout kopii, poslat ho do účtu nebo ho smazat, a zkusit to znovu.',
        ],
        'Potom smažeme v tomto pořadí: váš profil vkusu, vaše kroky používání, vaše zprávy zpětné vazby a jejich snímky obrazovky, vaši žádost o „Plán z obrázku“ a její návrhy (pokusy zůstanou jen jako čísla bez vašeho účtu: viz „Jak dlouho údaje uchováváme“), nastavení účtu, všechny projekty (i ty smazané) a obrázky plánů, váš účet v přihlašovací službě a kopie v tomto prohlížeči. Když některý krok selže, zbytek počká a můžete to zkusit znovu.',
        'Kopie pro obnovu po poruše mohou smazané údaje obsahovat ještě do doby, než vyprší: kopie našeho poskytovatele databáze krátkou dobu, naše vlastní šifrované týdenní zálohy nejvýše 57 dní.',
      ],
    },
    {
      id: 'export',
      heading: 'Kopie vašich údajů',
      blocks: [
        [
          'Na ',
          { text: 'stránce účtu', to: '/account' },
          ' vám „Stáhnout všechny moje projekty“ dá jeden soubor (JSON) s e-mailem a jménem vašeho účtu, všemi projekty, profilem vkusu, nastavením účtu a žádostí o „Plán z obrázku“ s pokusy (bez obrázků a návrhů). Nejsou v něm projekty, které jste smazali a které jsou ještě uložené, ani obrázky plánů: každý projekt lze na stránce projektů exportovat zvlášť i s obrázkem plánu; obrázek větší než 5 MB ani v tom souboru nebude.',
        ],
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies a úložiště ve vašem prohlížeči',
      blocks: [
        'Používáme jen nezbytně nutné cookies: cookies relace naší přihlašovací služby (jejich názvy začínají na „neon-auth“). Jsou vázané na doménu moveinly, neposílají se s požadavky, které spustí jiné weby, a drží vás přihlášené. Protože jsou nutné pro službu, o kterou žádáte, souhlas k nim nevyžadujeme.',
        'Nepoužíváme žádné analytické, sledovací ani reklamní cookies ani sledovací pixely. Cloudflare Web Analytics, kterou počítáme návštěvy, funguje bez cookies a bez úložiště ve vašem prohlížeči.',
        'Aplikace také ukládá údaje do vlastního úložiště vašeho prohlížeče. Zůstávají ve vašem zařízení, kromě toho, co se posílá do vašeho účtu, jak je popsáno výše:',
        {
          list: [
            'IndexedDB, databáze „moveinly“: kopie projektů a obrázků plánů vašeho účtu a záznam o tom, co už bylo odesláno do účtu; a obrázek plánu, který jste poslali ke čtení, se záznamem o dveřích, které jste v jeho návrhu otočili, dokud se návrh nepoužije, dokud se neodhlásíte nebo účet nezrušíte, nejvýše 30 dní.',
            'Local storage, „moveinly:account“: id, e-mail a jméno účtu, který se tu přihlásil naposledy, abyste mohli pracovat i offline. Při odhlášení se odstraní.',
            'Local storage, „moveinly:pending:…“: poslední neuložený stav projektu při zavření stránky, aby se nic neztratilo. Po uložení se odstraní.',
            'Local storage, „moveinly:getting-started:…“: zda jste skryli seznam „Začínáme“, aby zůstal skrytý i offline.',
            'Local storage, „moveinly:home-one-button“: že pro vás na úvodní stránce není tlačítko „Pokračovat“, aby pro něj nezůstávalo prázdné místo.',
            'Session storage (jen tato záložka, po zavření zmizí): „moveinly:pending-taste“ (výsledek kvízu bez účtu), „moveinly:move-asked“ (že jsme se ptali na přesun projektů do účtu), „moveinly:divide“ (že právě dělíte obrys bytu na místnosti, a jeho dispozice), „moveinly:place-product“ (zboží z katalogu na cestě do plánu, nejvýše deset minut), „moveinly:place-draft“ (plán přečtený z obrázku na cestě do editoru, nejvýše deset minut), „moveinly:google-sign-in“ (jednorázová značka, že tato záložka zahájila přihlášení přes Google, aby tu nefungoval cizí přihlašovací odkaz; nejvýše deset minut), „moveinly:editor:…“ (jak jste nechali panely editoru a které jeho nápovědy jste si přečetli), „moveinly:catalog-open-groups“ (které skupiny seznamu v katalogu jste otevřeli), „moveinly:home-reveal“ (že se plán na úvodní stránce v této záložce už jednou nakreslil sám, aby se to stalo jen jednou), „moveinly:returned“ (účty, jejichž návštěvu už tato záložka započítala, aby se návštěva zaznamenala jen jednou) a „moveinly:stale-reload“ (kdy se tato záložka naposledy sama znovu načetla, protože jsme moveinly právě aktualizovali, aby se nenačítala pořád dokola).',
          ],
        },
        'Jiní mohou ve vašem prohlížeči ukládat údaje sami: Cloudflare Turnstile na přihlašovacích formulářích a formuláři zpětné vazby (ve vlastním rámu) a partnerská síť a obchod, když otevřete partnerský odkaz (na svých webech). Platí jejich zásady ochrany osobních údajů.',
      ],
    },
    {
      id: 'partner-links',
      heading: 'Partnerské odkazy a obchody',
      blocks: [
        'Některé odkazy do obchodů jsou partnerské a označené „Partnerský odkaz“. Vedou přes affiliate síť eHUB (ehub.cz) do obchodu. Když nakoupíte, obchod nám přes eHUB zaplatí provizi. Vy zaplatíte stejnou cenu.',
        'Když partnerský odkaz otevřete, eHUB a obchod se dozvědí, že přicházíte z moveinly, a mohou si uložit vlastní cookies, aby nákup započítali. Nic o vás jim neposíláme: ani jméno, ani e-mail, nic z vašich projektů. Na jejich webech platí jejich vlastní zásady ochrany osobních údajů.',
        'Fotografie zboží z katalogu načítáme sami: náš server si je vyžádá od obchodu a předá je vašemu prohlížeči. Obchod vás neuvidí, dokud neotevřete odkaz „Obchod“. Dvě výjimky se načítají přímo z webu obchodu, takže obchod uvidí vaši IP adresu a prohlížeč (neposíláme mu adresu stránky, nic o vás ani nic z vašich projektů): fotografie zboží Kondela, jejíž server našemu neodpovídá, a fotografie zboží, které jste sami přidali odkazem.',
        'To, že jste otevřeli odkaz „Obchod“, je jeden z kroků používání, které zaznamenáváme (viz „Jak zjišťujeme, zda moveinly funguje“).',
        'Odkaz na porovnání cen otevře hledání názvu zboží na Heurece nebo v Google Shopping. Nic se neposílá, dokud ho neotevřete.',
      ],
    },
    {
      id: 'processors',
      heading: 'Kdo nám pomáhá moveinly provozovat',
      blocks: [
        'Tyto společnosti zpracovávají údaje pro nás (jako naši zpracovatelé), a jen proto, aby nám poskytovaly svou službu. Jejich podmínky zpracování osobních údajů platí jako součást naší smlouvy s každou z nich:',
        {
          list: [
            [
              'Cloudflare, Inc.: hostuje aplikaci (Cloudflare Workers), uchovává záznamy serveru (Workers Logs), počítá návštěvy (Web Analytics), chrání naše formuláře službou Turnstile, omezuje počet požadavků a uchovává naše týdenní zálohy: jednou týdně počítač provozovatele zkopíruje naši databázi a obrázky plánů, kopii zašifruje, nezašifrované soubory smaže a zašifrovanou kopii uloží do Cloudflare R2 v EU, kde ji Cloudflare nemůže číst. Její podmínky: ',
              {
                text: 'Cloudflare Data Processing Addendum',
                href: 'https://www.cloudflare.com/cloudflare-customer-dpa/',
              },
              '.',
            ],
            [
              'Neon, služba společnosti Databricks, Inc. a její přidružené společnosti Neon, LLC: databáze s vašimi projekty, profilem vkusu, nastavením, zpětnou vazbou a kroky používání; úložiště souborů pro obrázky plánů a snímky obrazovky; přihlašovací služba s vaším účtem a relacemi, jejíž e-mailová služba také posílá e-maily s kódy. Vše běží v regionu EU společnosti Neon v Amazon Web Services, eu-central-1 (Frankfurt, Německo). Její podmínky: ',
              {
                text: 'smlouva o zpracování osobních údajů Neon',
                href: 'https://neon.com/dpa',
              },
              '.',
            ],
            [
              'Resend (Plus Five Five, Inc.): doručuje e-maily, které nám oznamují novou zpětnou vazbu, a nic jiného. Její podmínky: ',
              {
                text: 'smlouva o zpracování osobních údajů Resend',
                href: 'https://resend.com/legal/dpa',
              },
              '.',
            ],
            [
              'Anthropic (Anthropic Ireland, Limited, se společností Anthropic, PBC ve Spojených státech): čte plány, které pošlete funkcí „Plán z obrázku“, a vrací návrhy. Netrénuje na nich své modely. Její podmínky: ',
              {
                text: 'smlouva o zpracování osobních údajů Anthropic',
                href: 'https://www.anthropic.com/legal/data-processing-addendum',
              },
              '.',
            ],
          ],
        },
        [
          'Cloudflare Turnstile má dvě role. Při kontrole našich formulářů proti robotům zpracovává Cloudflare údaje pro nás. Když to, co se při tom dozví, používá ke zlepšení svého rozpoznávání robotů, rozhoduje sám a je samostatným správcem; popisuje to ',
          {
            text: 'Turnstile Privacy Addendum',
            href: 'https://www.cloudflare.com/turnstile-privacy-policy/',
          },
          '.',
        ],
        'Tito příjemci dostávají údaje, jen když se tak rozhodnete, a odpovídají za ně sami:',
        {
          list: [
            'Google, když zvolíte „Pokračovat přes Google“: ověří, kdo jste, a předá nám vaše jméno a e-mailovou adresu.',
            'eHUB a obchody, když otevřete odkaz do obchodu; Kondela a obchody zboží, které jste přidali odkazem, také když váš prohlížeč načítá jejich fotografie zboží (viz „Partnerské odkazy a obchody“).',
          ],
        },
        'Osobní údaje neprodáváme a s nikým dalším je nesdílíme, pokud nám to neukládá zákon.',
      ],
    },
    {
      id: 'transfers',
      heading: 'Údaje mimo EU',
      blocks: [
        'Váš účet, projekty, profil vkusu a zpětná vazba jsou uložené v EU, stejně jako naše zálohy. Cloudflare, Neon a Resend sídlí ve Spojených státech a mohou tam údaje zpracovávat, například když síť Cloudflare vyřizuje požadavek nebo když nám Resend doručuje e-mail.',
        [
          'Tyto přenosy se opírají o rámec EU–USA pro ochranu osobních údajů (EU–U.S. Data Privacy Framework), u něhož Evropská komise rozhodla, že zajišťuje odpovídající úroveň ochrany (prováděcí rozhodnutí Komise (EU) 2023/1795). Každý z poskytovatelů je podle něj certifikován, jak ukazuje ',
          {
            text: 'seznam Data Privacy Framework',
            href: 'https://www.dataprivacyframework.gov/list',
          },
          ' (ověřeno 3. prosince 2026):',
        ],
        {
          list: [
            'Cloudflare: „Cloudflare, Inc.“, aktivní. Smlouva o zpracování osobních údajů Cloudflare navíc obsahuje standardní smluvní doložky Evropské komise, které se použijí, pokud by certifikace někdy pozbyla platnosti.',
            'Neon: spadá pod certifikaci „Databricks, Inc.“, která uvádí „Neon, LLC“, aktivní.',
            'Resend: uveden jako „PLUS FIVE FIVE“ (Resend), aktivní, s probíhajícím přezkumem obnovení certifikace.',
          ],
        },
        'Anthropic ukládá, co mu pošleme, ve Spojených státech a může to zpracovávat i v dalších zemích, kde svou službu provozuje. Tyto přenosy se opírají o standardní smluvní doložky Evropské komise (prováděcí rozhodnutí Komise (EU) 2021/914), které jsou součástí smlouvy o zpracování osobních údajů Anthropic.',
      ],
    },
    {
      id: 'retention',
      heading: 'Jak dlouho údaje uchováváme',
      blocks: [
        {
          list: [
            'Účet, projekty, profil vkusu a nastavení: po dobu trvání účtu. Smažou se, když účet smažete.',
            'Smazané projekty: skryté, uložené v naší databázi, dokud účet nesmažete.',
            'Kvíz bez účtu: jen v záložce prohlížeče, dokud ji nezavřete.',
            'Záznamy serveru (Cloudflare Workers Logs): 7 dní.',
            'Naše šifrované zálohy databáze a obrázků plánů: 57 dní, pak se automaticky smažou. Klíče přihlášených relací, kódy zaslané e-mailem a vlastní klíče přihlašovací služby v nich nejsou.',
            '„Plán z obrázku“: návrhy na našem serveru 30 dní; co dostane Anthropic, nejvýše 30 dní (až 2 roky, pokud je požadavek označen za porušení jeho zásad používání); vaše žádost a záznam pokusů po dobu trvání účtu; když účet smažete, záznam pokusů zůstane jen jako čísla pro naše účetnictví (kdy, jaký model, tokeny a cena, kolik místností a otvorů se našlo a kódy upozornění), bez čehokoli, co by ho spojovalo s vámi.',
            'Zpětná vazba: dokud zprávu neoznačíme jako vyřízenou, a potom ještě jeden rok. Snímky obrazovky: 90 dní. E-mail, který nám zprávu oznamuje, neuchováváme déle než zprávu samotnou. Maže se automaticky každou noc.',
            'Souhrny návštěv bez účtu: bez omezení, protože se netýkají nikoho.',
            'Kroky používání: 13 měsíců; registrace s adresou, která nikdy nebyla ověřena: 30 dní. Týdenní souhrny bez id účtů: déle, protože se netýkají nikoho.',
            'Návštěvy počítané službou Cloudflare Web Analytics: jen souhrny, které se netýkají nikoho.',
            'Kopie ve vašem prohlížeči: dokud se neodhlásíte nebo účet nesmažete, případně dokud data prohlížeče nevymažete.',
          ],
        },
      ],
    },
    {
      id: 'rights',
      heading: 'Vaše práva',
      blocks: [
        [
          'Podle GDPR máte právo na přístup ke svým údajům, na jejich opravu nebo výmaz, na omezení zpracování, právo vznést námitku proti zpracování na základě našeho oprávněného zájmu a právo získat své údaje v přenositelné podobě. Mnoho z toho zvládnete sami na ',
          { text: 'stránce účtu', to: '/account' },
          `: stáhnout si údaje nebo smazat účet. S ostatním nám pište na ${CONTACT_EMAIL}. Odpovíme do jednoho měsíce (čl. 12 odst. 3 GDPR).`,
        ],
        'Tam, kde se opíráme o náš oprávněný zájem (zpětná vazba, kroky používání, záznamy serveru, ochrana proti zneužití), můžete proti tomu kdykoli vznést námitku. U kroků používání pak ty vaše přestaneme zaznamenávat a uchované smažeme.',
        'Pokud si myslíte, že s vašimi údaji zacházíme protiprávně, můžete podat stížnost u Úřadu pro ochranu osobních údajů (www.uoou.cz) nebo u dozorového úřadu země EU, kde žijete.',
        'Nerozhodujeme o vás automatizovaně způsobem, který by měl právní nebo podobně závažné účinky. Řazení katalogu podle vašeho vkusu takovým rozhodnutím není.',
      ],
    },
    {
      id: 'children',
      heading: 'Děti',
      blocks: [
        'moveinly není určen dětem. Pokud je vám méně než 15 let, účet si nevytvářejte.',
      ],
    },
    {
      id: 'changes',
      heading: 'Změny těchto zásad',
      blocks: [
        'Zásady aktualizujeme, když aplikace změní, jak s údaji zachází; datum nahoře říká, kdy se naposledy změnily. O důležité změně vám dáme vědět v aplikaci nebo e-mailem nejméně 14 dní předem.',
        {
          list: [
            '17. prosince 2026: popsali jsme denní součty návštěv bez účtu, nový kvíz stylu a jeho opravy, prohlídku editoru a všechny kroky, které u účtu zaznamenáváme.',
          ],
        },
      ],
    },
  ],
}
