import { CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// Czech version of `privacy.en.ts`: the same sections in the same order (a test checks it).
export const privacyCs: LegalDocument = {
  title: 'Zásady ochrany osobních údajů',
  updated: {
    label: 'Poslední změna:',
    date: '1. prosince 2026',
    iso: '2026-12-01',
  },
  intro: [
    'Tyto zásady vysvětlují, jaké osobní údaje moveinly uchovává, proč, kde a jak dlouho a co s tím můžete dělat. moveinly je webová aplikace pro plánování zařízení nového bytu.',
  ],
  sections: [
    {
      id: 'who',
      heading: 'Kdo jsme',
      blocks: [
        `moveinly provozuje ${OPERATOR}, IČO ${ICO} („my“). O tom, jak se vaše údaje používají, rozhodujeme my: podle GDPR jsme správce.`,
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
            'Váš účet: e-mailová adresa, jméno, pokud ho uvedete, heslo a to, zda je adresa ověřená. Heslo uchovává naše přihlašovací služba jen jako hash; my ho nikdy nevidíme. Když se přihlásíte přes Google, Google nám sdělí vaše jméno a e-mailovou adresu. Proč: abyste měli účet. Základ: smlouva s vámi (čl. 6 odst. 1 písm. b) GDPR).',
            'Přihlášení: když se přihlásíte, přihlašovací služba dostane vaši IP adresu a identifikaci prohlížeče (user agent) a uchová je u vaší relace, aby vás držela přihlášené a omezila opakované pokusy o uhodnutí hesla. Základ: smlouva a náš oprávněný zájem na bezpečnosti účtů (čl. 6 odst. 1 písm. f) GDPR).',
            'Vaše projekty: plány, místnosti, nábytek, zboží, které přidáte (název, odkaz, obchod, cena, rozměry, poznámky, zda je koupené), názvy projektů a obrázky plánů, které nahrajete. Na obrázku plánu může být adresa nebo jiné údaje: uchováváme ho jen pro vás. Základ: smlouva.',
            'Váš profil vkusu: viz další oddíl. Základ: smlouva.',
            'Nastavení účtu: země katalogu, kterou jste zvolili (Česko nebo Slovensko), a to, zda jste skryli seznam „Začínáme“ nebo už vybrali zboží z katalogu. Základ: smlouva.',
            'E-maily: posíláme jen ty, které potřebujete: kód k ověření adresy a kód k obnovení hesla. Žádné newslettery ani marketing.',
            'Ochrana proti zneužití: Cloudflare Turnstile na přihlašovacích formulářích ověřuje, že je u nich člověk, a ne robot; jeho odpověď ověřujeme u Cloudflare spolu s vaší IP adresou. Omezujeme, jak často si jedna IP adresa může nechat načíst stránku obchodu a jak často může jeden účet hledat v katalogu. Náš hosting uchovává krátké technické záznamy o požadavcích, které používáme jen k hledání chyb a zneužití. Základ: náš oprávněný zájem na bezpečné a funkční službě (čl. 6 odst. 1 písm. f) GDPR).',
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
        'Kvíz stylu ukazuje osm kol fotografií pokojů a vy vybíráte ty, které se vám líbí. Z vašeho výběru náš server sestaví profil vkusu: jak moc vás oslovuje který styl, barevná paleta a materiál.',
        'Bez účtu běží kvíz jen ve vašem prohlížeči. Odpovědi zůstávají v té záložce (session storage) a nikam se neposílají. Do účtu se dostanou, jen když se přihlásíte nebo si účet vytvoříte tlačítky u výsledku kvízu; jinak zmizí, jakmile záložku zavřete.',
        'Ve vašem účtu uchováváme vaše odpovědi a profil z nich sestavený. Používáme je jen k tomu, abychom vám ukázali váš styl a seřadili pro vás katalog, aby zboží s barvami a materiály, které vám sedí, bylo první. Nepoužíváme je k reklamě a s nikým je nesdílíme.',
        'Sestavení vašeho profilu vkusu a řazení katalogu podle něj je profilování podle GDPR. Nemá žádné právní ani podobně významné účinky: kdykoli můžete zvolit jiné řazení nebo profil smazat.',
        `Když kvíz projdete znovu, odpovědi se nahradí. Profil se smaže spolu s účtem. Pokud chcete smazat jen profil, napište nám na ${CONTACT_EMAIL}.`,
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
        'Potom smažeme v tomto pořadí: váš profil vkusu, nastavení účtu, všechny projekty (i ty smazané) a obrázky plánů, váš účet v přihlašovací službě a kopie v tomto prohlížeči. Když některý krok selže, zbytek počká a můžete to zkusit znovu.',
        'Kopie, které náš poskytovatel databáze uchovává pro obnovu po poruše, mohou smazané údaje obsahovat ještě krátkou dobu, než vyprší.',
      ],
    },
    {
      id: 'export',
      heading: 'Kopie vašich údajů',
      blocks: [
        [
          'Na ',
          { text: 'stránce účtu', to: '/account' },
          ' vám „Stáhnout všechny moje projekty“ dá jeden soubor (JSON) s e-mailem a jménem vašeho účtu, všemi projekty, profilem vkusu a nastavením účtu. Nejsou v něm projekty, které jste smazali a které jsou ještě uložené, ani obrázky plánů: každý projekt lze na stránce projektů exportovat zvlášť i s obrázkem plánu; obrázek větší než 5 MB ani v tom souboru nebude.',
        ],
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies a úložiště ve vašem prohlížeči',
      blocks: [
        'Používáme jen nezbytně nutné cookies: cookies relace naší přihlašovací služby (jejich názvy začínají na „neon-auth“). Jsou vázané na doménu moveinly, neposílají se s požadavky, které spustí jiné weby, a drží vás přihlášené. Protože jsou nutné pro službu, o kterou žádáte, souhlas k nim nevyžadujeme.',
        'Nepoužíváme žádné analytické, sledovací ani reklamní cookies ani sledovací pixely.',
        'Aplikace také ukládá údaje do vlastního úložiště vašeho prohlížeče. Zůstávají ve vašem zařízení, kromě toho, co se posílá do vašeho účtu, jak je popsáno výše:',
        {
          list: [
            'IndexedDB, databáze „moveinly“: kopie projektů a obrázků plánů vašeho účtu a záznam o tom, co už bylo odesláno do účtu.',
            'Local storage, „moveinly:account“: id, e-mail a jméno účtu, který se tu přihlásil naposledy, abyste mohli pracovat i offline. Při odhlášení se odstraní.',
            'Local storage, „moveinly:pending:…“: poslední neuložený stav projektu při zavření stránky, aby se nic neztratilo. Po uložení se odstraní.',
            'Local storage, „moveinly:getting-started:…“: zda jste skryli seznam „Začínáme“, aby zůstal skrytý i offline.',
            'Session storage (jen tato záložka, po zavření zmizí): „moveinly:pending-taste“ (výsledek kvízu bez účtu), „moveinly:move-asked“ (že jsme se ptali na přesun projektů do účtu), „moveinly:place-product“ (zboží z katalogu na cestě do plánu, nejvýše deset minut).',
          ],
        },
        'Jiní mohou ve vašem prohlížeči ukládat údaje sami: Cloudflare Turnstile na přihlašovacích formulářích (ve vlastním rámu) a partnerská síť a obchod, když otevřete partnerský odkaz (na svých webech). Platí jejich zásady ochrany osobních údajů.',
      ],
    },
    {
      id: 'partner-links',
      heading: 'Partnerské odkazy a obchody',
      blocks: [
        'Některé odkazy do obchodů jsou partnerské a označené „Partnerský odkaz“. Vedou přes affiliate síť eHUB (ehub.cz) do obchodu. Když nakoupíte, obchod nám přes eHUB zaplatí provizi. Vy zaplatíte stejnou cenu.',
        'Když partnerský odkaz otevřete, eHUB a obchod se dozvědí, že přicházíte z moveinly, a mohou si uložit vlastní cookies, aby nákup započítali. Nic o vás jim neposíláme: ani jméno, ani e-mail, nic z vašich projektů. Na jejich webech platí jejich vlastní zásady ochrany osobních údajů.',
        'Fotografie zboží v katalogu a u vašeho zboží se zobrazují z adresy obchodu, takže je váš prohlížeč načítá ze serverů obchodu, které vidí vaši IP adresu, jako u každého obrázku na webu.',
        'Odkaz na porovnání cen otevře hledání názvu zboží na Heurece nebo v Google Shopping. Nic se neposílá, dokud ho neotevřete.',
      ],
    },
    {
      id: 'processors',
      heading: 'Kdo nám pomáhá moveinly provozovat',
      blocks: [
        'Tyto společnosti zpracovávají údaje pro nás, na základě smluv, které je zavazují dodržovat GDPR, a jen proto, aby nám poskytovaly svou službu:',
        {
          list: [
            'Cloudflare: hostuje aplikaci (Cloudflare Workers), uchovává záznamy o požadavcích, chrání přihlašovací formuláře službou Turnstile a omezuje počet požadavků.',
            'Neon: databáze s vašimi projekty, profilem vkusu a nastavením; úložiště souborů pro obrázky plánů; přihlašovací služba s vaším účtem a relacemi, která také posílá e-maily s kódy. Údaje jsou uložené v regionu EU společnosti Neon, ve Frankfurtu v Německu.',
          ],
        },
        'Tito příjemci dostávají údaje, jen když se tak rozhodnete, a odpovídají za ně sami:',
        {
          list: [
            'Google, když zvolíte „Pokračovat přes Google“: ověří, kdo jste, a předá nám vaše jméno a e-mailovou adresu.',
            'eHUB a obchody, když otevřete odkaz do obchodu.',
          ],
        },
        'Osobní údaje neprodáváme a s nikým dalším je nesdílíme, pokud nám to neukládá zákon.',
      ],
    },
    {
      id: 'transfers',
      heading: 'Údaje mimo EU',
      blocks: [
        'Váš účet, projekty a profil vkusu jsou uložené v EU. Cloudflare a Neon sídlí ve Spojených státech a mohou údaje zpracovávat i mimo EU, například když síť Cloudflare vyřizuje požadavek blízko vás. Takový přenos je chráněn zárukami, které GDPR vyžaduje: rámcem EU–USA pro ochranu osobních údajů (Data Privacy Framework) nebo standardními smluvními doložkami Evropské komise.',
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
            'Záznamy o požadavcích u Cloudflare: několik dní.',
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
          `: stáhnout si údaje nebo smazat účet. S ostatním nám pište na ${CONTACT_EMAIL}.`,
        ],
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
        'Zásady aktualizujeme, když aplikace změní, jak s údaji zachází; datum nahoře říká, kdy se naposledy změnily. Pokud je změna pro vás důležitá, dáme vám vědět v aplikaci nebo e-mailem dříve, než začne platit.',
      ],
    },
  ],
}
