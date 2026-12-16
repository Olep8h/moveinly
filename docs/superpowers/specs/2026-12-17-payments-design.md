# Payments: options and design

2026-12-17. A design for the owner's decision; no code. Fees were read on the official pages on 2026-12-17 (links at the end).
What exactly is sold is still open (`docs/PLAN.md`, question 2 "Модель оплаты").

## Recommendation

1. **Stripe, through Stripe Checkout.** The same integration can sell in our own name or, with Managed Payments switched on for the
   checkout, in Stripe's. So the tax question does not decide the code, and changing the answer later does not mean moving to another provider.
2. **Which of the two: after the accountant.** If the owner is not a VAT payer and sells to Czech and Slovak consumers, selling in our own name
   leaves about a quarter more of each sale (the table below). Managed Payments is worth it when we sell outside the EU or become a VAT payer.
3. **Sell a pass for a period, not a subscription, first.** A person moves once (the decision log, 2026-11-22). One payment, for example for three
   months, needs no renewal, no failed cards and no cancelling. The data model below holds both.

## The three options

| | Paddle | Stripe Managed Payments | Stripe in our own name (Checkout, Billing) |
|---|---|---|---|
| Who sells to the person | Paddle | Stripe ("Sold through Link") | The owner |
| VAT on the sale | Paddle | Stripe, in over 80 countries | The owner |
| Fee, Czech or EEA standard card | 5 % + 0.50 USD | 1.5 % + 6.50 Kč, and 3.5 % more | 1.5 % + 6.50 Kč |
| For a subscription, more | nothing | Billing 0.7 % | Billing 0.7 %, Tax Basic 0.5 % if used |
| Monthly fee | none | none | none |
| Sellers from Czechia | not among the excluded countries | CZ is on the list; Stripe reviews each business | yes |
| Support about payments, disputes | Paddle | Stripe; a received dispute still costs a fee | the owner |
| Refunds | by Paddle's rules (not read) | Stripe may refund within 60 days without asking, or when we do not answer in 48 hours | the owner decides |
| Payout | monthly, from 100 USD (a search result, to be checked); CZK possible | Stripe's usual payouts | Stripe's usual payouts |
| What it does not allow | products under 10 USD: prices by agreement | own payment form, own domain of the checkout, physical goods, human services | nothing that matters here |

A premium card costs 2.8 % with Stripe instead of 1.5 %. Not found on the pages read: the fee of a received dispute, of currency conversion and of cards from outside the EEA.

### What stays of one payment (a pass, standard Czech card)

Price with VAT. 1 USD taken as 21 Kč. The first three columns are the fee; the last four what stays after the fee and VAT, before income tax.

| Price | Paddle | Managed | Own | Left: Paddle | Left: Managed | Left: own, not a VAT payer | Left: own, VAT payer |
|---|---|---|---|---|---|---|---|
| 99 Kč | 15.5 | 11.5 | 8.0 | 66 | 70 | 91 | 74 |
| 249 Kč | 23.0 | 19.0 | 10.2 | 183 | 187 | 239 | 196 |
| 499 Kč | 35.5 | 31.5 | 14.0 | 377 | 381 | 485 | 398 |

The difference comes mostly from VAT, not from fees: a seller of record is a VAT payer and takes 21 % out of the price, a small business that is
not one does not. **This is our reading and the main question for the accountant.**

## What a person sees

1. A paid feature says what it costs where it is used. "Buy" asks for an account first.
2. `POST /api/billing/checkout` makes a Checkout Session and answers with its address; the browser goes to Stripe. Our pages never see a card.
3. Back on `/account?paid=<session>`: "We are confirming the payment" until our database has it (asked every 2 s, a minute at most), then the date the pass ends.
   The address alone never opens anything.
4. `/account` shows the plan, its end, and the link to Stripe's customer portal (invoices, card, cancelling).

## Data (Postgres, a new migration)

```
billing_customers   owner_id pk · provider · customer_id unique · created_at

purchases           id pk (the checkout session) · owner_id · provider · product ('pass-3m')
                    amount · currency (minor units, as everywhere) · paid_at · valid_until · refunded_at · read_at

subscriptions       id pk (the provider's) · owner_id · provider · product
                    status ('active' | 'past-due' | 'ended') · period_end · cancels_at_end · read_at

billing_events      id pk (the provider's event id) · provider · type · object_id · done_at
```

- Our own words for products and states, so a second provider changes the adapter and not the app.
- `read_at` is when we asked the provider about the object. A write is accepted only if its `read_at` is later than the stored one.
- No name, address or card is stored by us. `owner_id` travels in the session's `client_reference_id` and metadata.
- `billing_events` is removed after 90 days by the nightly job; purchases stay as long as the accountant says (question 8).

## The webhook on Workers

`POST /api/billing/webhook`. No session and no origin check: the signature is the only door. The address must be the site's own one
(`https://moveinly.app/...`), because Stripe takes a redirect as a failure.

1. Read the raw body as text, 256 KB at most. Parse nothing yet.
2. **Signature.** `Stripe-Signature: t=...,v1=...`: HMAC-SHA-256 over `t + "." + body` with the endpoint's secret, by `crypto.subtle.verify`
   (constant time, native, little CPU). Any one `v1` may match: during a change of the secret there are two. Other entries are ignored.
   (Paddle: `ts=...;h1=...`, over `ts + ":" + body`.)
3. **Old messages.** Refuse a `t` more than 5 minutes away from now. A retry is signed anew, so real retries pass.
4. **Repeats.** An event id that is already in `billing_events` is answered 200 at once.
5. **Order.** Stripe does not promise one. The event is only a signal: we ask the API for the current state of the object it names and store that.
   The same event twice, or two in the wrong order, then end in the same state.
6. The object's new state and the event's id are written **in one transaction**. Writing the id first would lose a payment if the next step failed.
7. 200 only after the write; any failure is 500 and the provider sends it again (Stripe for up to 3 days, Paddle about 60 times in 2 days).
   Stripe advises answering before the slow work. Ours is one request and one write; the request gets 3 s at most. Paddle waits 5 s.
   If it ever grows, the event goes to a queue first.

The nightly job asks Stripe about purchases and subscriptions changed in the last 3 days and stores what differs, so a lost webhook heals itself.

No SDK: `fetch` and WebCrypto, as with the Claude API. Secrets `STRIPE_SECRET_KEY` (a restricted key), `STRIPE_WEBHOOK_SECRET`; the preview gets a sandbox.

Tests first: the signature (right, wrong, two secrets, an old time, a changed byte, unknown entries), a repeat, the wrong order, a failed write followed by
a retry, a refund, two webhooks at once. On PGlite with a stand-in for Stripe, as `planDrafts` does.

## Who may do what

- One pure function, `planOf(purchases, subscriptions, now)`, gives `free` or `paid` and until when. One table in code says what each plan allows. The interface and the server read the same table.
- The server decides. A check in the interface only explains.
- Limits that are used up (AI attempts) stay counters in the database, taken with one `UPDATE ... WHERE used < granted`, as `ai_access` does now. A payment adds to `granted`.
- `past-due` keeps access for 7 days.
- **When a plan ends, nothing is taken away.** Projects open, can be edited and exported. Only making something new above the free limit stops.
- People who already use moveinly keep what they have; the terms promise notice before anything becomes paid.
- Closing an account cancels the subscription first and stops if that fails. A refund ends the pass.

## Also changes with it

Terms (price, length, withdrawal within 14 days and the consent to start at once, complaints), the privacy policy (a new processor, what is sent to it),
the wording of the order button. These are for the lawyer.

## Work, in slices

1. The tables, the webhook, `planOf`. Nothing visible.
2. Checkout, the return, the plan on `/account`, behind a switch; sandbox on the preview.
3. The first paid feature and its limit.
4. Texts, the accountant's and lawyer's answers, a real payment by the owner with a refund, then on.

## Otázky pro účetní

Provozovatel: OSVČ (IČO je ve veřejných podmínkách webu). Produkt: digitální služba pro spotřebitele, cena přibližně 100 až 500 Kč, zákazníci hlavně z Česka a Slovenska.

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

## Questions for the owner

1. A pass for a period (my recommendation), a subscription, or both?
2. What is paid? My proposal: the AI features (a plan from a picture, later the render), which cost us money each time. The planner, the catalogue and the shopping list stay free: they bring the partner commissions.
3. Sell at first only to Czechia and Slovakia? Otherwise selling in our own name raises taxes of other countries.

## Sources (read 2026-12-17)

- Paddle: [pricing](https://www.paddle.com/pricing), [countries](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle), [payout currencies](https://www.paddle.com/help/manage/get-paid/can-i-be-paid-in-my-local-currency), [signature](https://developer.paddle.com/webhooks/signature-verification), [delivery](https://developer.paddle.com/webhooks/about/respond-to-webhooks)
- Stripe: [pricing for Czechia](https://stripe.com/en-cz/pricing), [Managed Payments](https://stripe.com/en-cz/managed-payments), [who can use it](https://docs.stripe.com/payments/managed-payments/eligibility), [how it works](https://docs.stripe.com/payments/managed-payments/how-it-works), [webhooks](https://docs.stripe.com/webhooks)
- Czech VAT: only secondary sources were found ([Fakturoid](https://www.fakturoid.cz/almanach/dane/dph-oss-zvlastni-rezim-jednoho-spravniho-mista), [Vrbacký](https://vrbacky-dp.cz/identifikovana-osoba-k-dph-2026/)); the tax office's own page did not open. Nothing here is tax advice.
