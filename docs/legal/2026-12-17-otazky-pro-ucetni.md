# Otázky pro účetní: placená verze moveinly

17. 12. 2026. Odpovědi stačí psát přímo pod otázky.

## O co jde

moveinly.app je webová aplikace pro plánování bytu. Dnes je zdarma. Uvažuji o placené části.

Provozovatel: OSVČ (IČO je ve veřejných podmínkách webu). Produkt: digitální služba pro spotřebitele, cena přibližně 100 až 500 Kč, zákazníci hlavně z Česka a Slovenska.

Nejspíš půjde o jednorázovou platbu za přístup na určitou dobu, například na tři měsíce, ne o předplatné.

Vybírám ze dvou způsobů prodeje:

- **Vlastním jménem.** Platbu zpracuje Stripe, prodejcem vůči zákazníkovi jsem já.
- **Přes prodejce.** Prodejcem vůči zákazníkovi je firma (Stripe Managed Payments nebo Paddle). Ta odvede DPH a mně pošle zbytek.

Nejdůležitější jsou otázky 1 až 3: podle nich se rozhodnu mezi těmito dvěma způsoby.

## Otázky

1. Jsem plátce DPH, neplátce, nebo identifikovaná osoba? Co se změní, když začnu platit zahraničním službám (Stripe, Cloudflare, Anthropic, Neon)? Vznikla mi povinnost registrace už teď?
2. Prodávám vlastním jménem přes Stripe jako neplátce: je pravda, že českým a slovenským spotřebitelům do 10 000 EUR ročně DPH neúčtuji? Co nastane po překročení?
3. Prodávám přes Paddle nebo Stripe Managed Payments, kde je prodejcem vůči zákazníkovi tato firma: co je potom můj příjem, celá částka, nebo částka po odečtení DPH a poplatku? Komu a co fakturuji? Stačí jejich výpis?
4. Je v tom případě plnění vůči nim službou do jiného členského státu a musím kvůli tomu podávat souhrnné hlášení?
5. Poplatky Stripe: mám z nich přiznat DPH (reverse charge) a dá se to udělat jednou měsíčně z jejich faktury?
6. Uplatňuji paušální výdaje, nebo paušální daň? Jak se do nich počítají poplatky platební brány a vrácené platby?
7. Jaký doklad musí dostat zákazník a v jaké lhůtě? Stačí faktura ze Stripe v češtině s mým IČO?
8. Jaké údaje o platbách musím uchovávat, jak dlouho, i když si zákazník smaže účet?
9. Týká se mě evidence tržeb, pokud se znovu zavádí, i u plateb kartou přes internet?
10. Platby v EUR ze Slovenska: jaký kurz použít a potřebuji eurový účet?

## Příklad k otázkám 2 a 3

Zákazník zaplatí 249 Kč českou kartou. Je to můj odhad, prosím o kontrolu, zejména u DPH.

| Způsob | Poplatek | Zbude před daní z příjmů |
|---|---|---|
| Vlastním jménem, neplátce DPH | 10,20 Kč | 239 Kč |
| Vlastním jménem, plátce DPH | 10,20 Kč | 196 Kč |
| Stripe Managed Payments | 19 Kč | 187 Kč |
| Paddle | 23 Kč | 183 Kč |
