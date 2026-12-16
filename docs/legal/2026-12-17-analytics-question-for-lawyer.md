# Otázka pro právníka: potřebuje moveinly.app cookie lištu? (17. 12. 2026)

moveinly.app je bezplatná webová aplikace pro plánování zařízení bytu (Česko, Slovensko, angličtina). Chceme začít s placenou
reklamou a potřebujeme vědět, zda stačí informace v zásadách, nebo je nutný souhlas.

## Co měříme

| | Návštěvy bez účtu (nové) | Přihlášení uživatelé | Cloudflare Web Analytics |
|---|---|---|---|
| Co se uchovává | Denní součty: krok, jazyk stránky, „telefon, nebo ne“, počet | První provedení kroku: id účtu, krok, čas | Souhrny: počet návštěv stránky, země, odkazující web, rychlost načtení |
| Příklad | „17. 12., kvíz dokončen, čeština, telefon: 14“ | „účet X nakreslil místnost 17. 12.“ | „úvodní stránka: 120 návštěv z Česka“ |
| Jak dlouho | Bez omezení (netýká se žádné osoby) | 13 měsíců | Podle Cloudflare |
| Kdo to zpracovává | My; hosting Cloudflare, databáze Neon (Frankfurt) | totéž | Cloudflare (skript třetí strany na stránce) |

**U návštěv bez účtu neuchováváme** cookies, identifikátor, IP adresu, označení prohlížeče, odkud člověk přišel, čas v rámci dne ani spojení mezi kroky
jedné návštěvy. Nepoznáme, že se někdo vrátil. Reklamní nástroje ani pixely nepoužíváme a údaje k reklamě nikomu nepředáváme.

## Co se děje v zařízení návštěvníka

1. **Odesílá se** jeden požadavek na náš vlastní server, když člověk stránku opouští: jazyk stránky a seznam názvů kroků. Do té doby jsou kroky jen v paměti stránky.
2. **Neukládá se** kvůli tomu nic.
3. **Čte se** jeden záznam v localStorage, `moveinly:account`. Vzniká při přihlášení a aplikace ho potřebuje pro práci offline. Když tam je, návštěvu mezi návštěvy
   bez účtu nepočítáme.
4. IP adresa a označení prohlížeče přicházejí s každým požadavkem. Server použije IP adresu na okamžik k omezení počtu požadavků a označení k vynechání robotů a k určení
   „telefon, nebo ne“. Do součtů se nedostanou. Technické záznamy serveru (mohou obsahovat IP adresu) trvají 7 dní.

Vše popisují zásady: https://moveinly.app/cs/privacy, část „Jak zjišťujeme, zda moveinly funguje“ (nové znění vyjde s touto verzí aplikace).

## Otázky

1. **Je pro počítání návštěv bez účtu potřeba souhlas** podle § 89 odst. 3 zákona č. 127/2005 Sb. a čl. 5 odst. 3 směrnice 2002/58/ES? Pokyny EDPB 2/2023 (verze 2,
   body 33 a 53) vykládají „přístup k zařízení“ široce, i na odeslání údajů skriptem stránky.
2. Změní se odpověď, když přestaneme číst `moveinly:account`? Umíme to, počty budou jen méně přesné.
3. Platí totéž pro kroky přihlášených a pro Cloudflare Web Analytics?
4. Stačí jako právní základ oprávněný zájem (čl. 6 odst. 1 písm. f) GDPR): pro kroky přihlášených a pro okamžik, kdy server vidí IP adresu?
5. Je odpověď stejná pro Slovensko (§ 109 ods. 8 zákona č. 452/2021 Z. z.) a pro návštěvníky z jiných zemí EU?
6. V zásadách slibujeme oznámit důležitou změnu 14 dní předem. Je přidání těchto součtů takovou změnou?

Pokud je souhlas nutný: stačí měření bez souhlasu vypnout, nebo lze něco upravit tak, aby potřeba nebyl?

---

*По-русски, для владельца:* главный вопрос первый: нужен ли баннер, если мы ничего не храним на устройстве и считаем только дневные суммы. Вопрос 2 даёт запасной ход: мы можем
перестать смотреть, есть ли в браузере аккаунт. Вопрос 3 про то, что уже работает на сайте. Код: `src/server/events/guestApi.ts`, `src/features/events/visitLog.ts`.
