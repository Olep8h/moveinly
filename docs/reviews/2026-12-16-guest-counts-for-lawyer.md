# Счёт визитов без аккаунта: описание для юриста (2026-12-16)

Для вопроса юристу до платной рекламы. Сначала по-русски, ниже тот же текст по-чешски, его можно отправить как есть.
Код: `src/server/events/guestApi.ts`, `src/features/events/visitLog.ts`. Текст политики: раздел «How we see whether moveinly works».

## По-русски

**Что считаем.** Сколько визитов за день дошло до каждого шага: открыли главную, тронули демо или досмотрели его, нажали кнопку,
начали квиз стиля, прошли раунд, закончили, попали на страницу, где нужен аккаунт, увидели форму входа или регистрации, отправили
регистрацию. Храним только суммы: день, шаг, язык страницы (en или cs), «телефон или нет», число.

**Чего не храним.** Cookie, любой идентификатор посетителя, IP-адрес, строку браузера, адрес, с которого пришли, время внутри дня,
связь между шагами одного визита. Узнать человека или понять, что он вернулся, нельзя.

**Что уходит с устройства.** Один запрос к нашему же серверу, когда человек уходит со страницы: язык страницы и список названий шагов. Вместе
с любым запросом браузер сам присылает IP-адрес и свою строку. IP-адрес на момент ограничивает частоту запросов, строка отсеивает ботов и
отвечает на вопрос «телефон или нет»; в счёт они не попадают.

**Что читаем на устройстве.** Ничего нового не записываем. Шаги до отправки лежат в памяти открытой страницы. Страница смотрит одну
существующую запись `moveinly:account` в localStorage (она появляется при входе и нужна для работы без сети): если аккаунт есть,
визит не считаем как гостевой.

**Где.** Cloudflare (Worker и Durable Object), ночью суммы переносятся в нашу базу Neon, Франкфурт. Третьим лицам для рекламы ничего не
передаём. Записи сервера Cloudflare (могут содержать IP-адрес) живут 7 дней, как и для любого запроса к сайту. Суммы хранятся бессрочно.

**Отдельно, для вошедших.** Для аккаунтов храним первый раз каждого шага с id аккаунта, 13 месяцев; основание — законный интерес, право
возразить описано в политике.

**Вопросы.**

1. Нужно ли согласие (баннер) для такого счёта по § 89 odst. 3 zákona č. 127/2005 Sb. и ст. 5(3) ePrivacy? EDPB Guidelines 2/2023
   (версия 2, пп. 33 и 53) читают «доступ к устройству» широко: отправку данных скриптом страницы и чтение localStorage.
2. Меняет ли ответ чтение `moveinly:account`? Если да, мы можем от него отказаться ценой менее точного счёта.
3. Тот же вопрос про Словакию (zákon č. 452/2021 Z. z., § 109 ods. 8).
4. Достаточно ли текста в политике и законного интереса как основания для момента, когда сервер видит IP-адрес?

## Česky

**Co počítáme.** Kolik návštěv za den došlo ke kterému kroku: otevření úvodní stránky, použití nebo dokončení ukázky, kliknutí na tlačítko, začátek
kvízu stylu, jeho kolo, jeho dokončení, stránka, která potřebuje účet, zobrazení přihlašovacího nebo registračního formuláře, odeslání
registrace. Uchováváme jen součty: den, krok, jazyk stránky (en nebo cs), „telefon, nebo ne“, počet.

**Co neuchováváme.** Cookies, jakýkoli identifikátor návštěvníka, IP adresu, označení prohlížeče, odkud návštěvník přišel, čas v rámci dne ani
spojení mezi kroky jedné návštěvy. Člověka nelze poznat ani zjistit, že se vrátil.

**Co odchází ze zařízení.** Jeden požadavek na náš vlastní server, když člověk stránku opouští: jazyk stránky a seznam názvů kroků. S každým
požadavkem posílá prohlížeč sám IP adresu a své označení. IP adresa na okamžik slouží k omezení počtu požadavků, označení k vynechání
robotů a k rozlišení „telefon, nebo ne“; do součtů se nedostanou.

**Co na zařízení čteme.** Nic nového neukládáme. Kroky jsou do odeslání v paměti otevřené stránky. Stránka se podívá na jeden existující
záznam `moveinly:account` v localStorage (vzniká při přihlášení a je potřeba pro práci offline): pokud tam účet je, návštěvu mezi
návštěvy bez účtu nepočítáme.

**Kde.** Cloudflare (Worker a Durable Object), v noci se součty přenesou do naší databáze Neon ve Frankfurtu. Pro reklamu nic třetím stranám
nepředáváme. Záznamy serveru Cloudflare (mohou obsahovat IP adresu) se uchovávají 7 dní jako u každého požadavku na web. Součty
uchováváme bez časového omezení.

**Zvlášť, pro přihlášené.** U účtů uchováváme první provedení každého kroku s id účtu, 13 měsíců; právním základem je oprávněný zájem, právo vznést
námitku je popsané v zásadách.

**Otázky.**

1. Je pro takové počítání potřeba souhlas (lišta) podle § 89 odst. 3 zákona č. 127/2005 Sb. a čl. 5 odst. 3 směrnice ePrivacy? Pokyny EDPB 2/2023
   (verze 2, body 33 a 53) vykládají „přístup k zařízení“ široce: odeslání údajů skriptem stránky i čtení localStorage.
2. Mění odpověď čtení záznamu `moveinly:account`? Pokud ano, můžeme od něj upustit za cenu méně přesného počtu.
3. Stejná otázka pro Slovensko (zákon č. 452/2021 Z. z., § 109 ods. 8).
4. Stačí text v zásadách a oprávněný zájem jako základ pro okamžik, kdy server vidí IP adresu?
