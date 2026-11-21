# Phase 3: products by link, shopping list, budget

Date: 2026-11-15. Decided by the implementer during an autonomous night, within the owner's choices
(a product is read from the page's own markup, the rest is edited by hand, no AI). To be confirmed by the owner.

## Intent

A piece of furniture on the plan becomes a real thing to buy: a link to the shop, a price, the shop's size.
The plan then answers "what do I still have to buy and what will it cost".

## Decisions

- **Products live in the plan document** (`products`, schema version 5). They work without an account, are saved,
  exported, synced and undone with everything else. Rejected: a separate table (needs an account, a second sync).
- **An item points at a product** (`item.productId`); several items may be one product (four chairs).
  A product may be linked to no item (things that are not on the plan). The schema refuses an item that points at nothing.
- **Money is an integer** in the smallest unit of its currency (`price` with `currency`, ISO 4217), like every dimension.
  Sums are per currency; different currencies are never added up.
- **The shopping list and the budget are worked out, not stored** (`shoppingList`, `budgetOf`):
  quantity is the number of linked items, one when there is none.
- **Reading a shop's page** (`src/server/products`): JSON-LD `Product` first (name, image, offer price or
  `priceSpecification`, width/depth/height with a unit), OpenGraph tags for what is missing, the page title as the last name.
  Nothing is guessed from visible text.
- **The fetch is guarded** (`publicWebAddress`, `lookUpProduct`): only http(s) names of public sites, no IP addresses,
  no ports, no credentials; redirects are followed by hand and re-checked (3 at most); at most 2 MB of the page is read;
  7 s; no cookies or address of the visitor are sent. Shops that refuse automated visitors give "fill it in by hand".
- **The picture of a product is linked, not copied** (`imageUrl`, https only, shown with `referrerPolicy="no-referrer"`).

## Interface

- Item properties: a "Product" block (`ItemProduct`): add by link, choose an existing one, open in the shop,
  use the product's size, edit, unlink. Shortcut `B`, and "Product…" in the context menu.
- The product form (`ProductDialog`, `ProductForm`, `useProductForm`): link with "Read from the page", name, price and
  currency, shop, size, note.
- The shopping list (`ShoppingPanel` in the side column, `ShoppingListDialog`, `Shift+B`): rows with a "bought" tick,
  quantity and total, the budget per currency, how many have no price.

## Not built

A price that follows the shop (prices are a snapshot), variants of a product, a shared list, copying the product picture
into our storage, reading pages that need a browser to render, AI extraction, rate limiting of the lookup beyond what Cloudflare gives.

## After the review of 2026-11-21

- The lookup answers only requests from the app's own pages (`Origin` against `Host`) and at most 10 a minute per visitor
  (`LOOKUP_LIMITER`, Cloudflare's rate limiting binding; `src/server/products/guard.ts`).
- The parser searches with plain string search and capped lengths (a page made to be slow costs nothing); a JSON-LD block over 200 KB is skipped.
- A plain number in the markup ("1299.0000") is read exactly; a price typed by a person keeps the "three digits are thousands" rule,
  except in a currency with three decimals. Only the first number of a text is read; "1 299,-" is 1 299.
- A change to a product alone is its own undo step.
- Sync protocol 3: a tab still running a version without products cannot write to the account.
- Left as it is: a tab running an older version of the app, open across a deploy that changes the plan schema, can still write its
  older plan over a newer one in the same browser (a guard inside `save` broke saving while the page is being left; the right fix is
  telling such a tab to reload). CPU time of the lookup on the free plan is measured after the deploy, not before.

