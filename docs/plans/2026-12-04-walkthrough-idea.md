# Walking through your own flat: from the 3D view to a photoreal world

Status: idea, recorded 2026-12-04. Decision: start with path A; B and C later, after a measurement. Decision log: `docs/PLAN.md`, 2026-12-04.

## Where the idea comes from

Three short videos the owner found (Instagram reels by opusjake and omnyalab, a TikTok by mmmorozov) all show the same pipeline:

1. A floor plan or a rough model becomes simple 3D geometry (Claude builds it in Blender or SketchUp through MCP).
2. A camera path is drawn through the rooms.
3. Photoreal stills of each room are generated with chosen materials, furniture and light (Nano Banana / Higgsfield / Syntx).
4. A video model (Seedance 2.5) turns the camera move plus the stills into a finished walkthrough video.

The result in all three is a **video**, not a space you can walk through. And the hardest step for them, rebuilding the layout from a picture, is repeated by hand for every project.

## Why it fits moveinly better than them

We already hold the exact geometry: the walls the person drew, doors and windows, furniture at real sizes, products with colour, material and photos. `planScene` already turns the plan into solids. What is missing is only the last step: how it looks. So the same "wow" can come from the person's own plan, in one click, without Blender or prompts, and stay true to their measurements.

## Three paths

### A. Walk through our own 3D in real time (no AI) — one of the next milestones

- A first-person walk mode in the existing 3D view: eye height, walking with keys and touch, collision with walls and furniture, doors as openings.
- Better looks: physically based materials from the B6 tags (wood, fabric, metal, stone), soft shadows, an environment light, daylight through windows, textures from product photos where it works, the shop's GLB where the shop gives one (decision 2026-11-24).
- Camera paths: "walk me through" along a path through all rooms; the same path later drives path B.
- Good: exactly what the person built, free per view, unlimited walking, updates as soon as the plan changes, works offline once loaded.
- Limit: looks like a good game, not a photo.
- It is the base for B and C (cameras, paths, materials, depth renders), so nothing here is thrown away.

### B. AI walkthrough video (like the videos)

- Our 3D renders the camera path (a grey or depth "driving" video) and a still per room; an image model makes the stills photoreal with the chosen products' photos as references; Seedance (or a similar model) turns path plus stills into a video.
- Good: the "wow" of the videos, on the person's own layout, one click.
- Limits: a video, not walkable; the model may embellish furniture, so no guarantee that a sofa stays exactly the chosen product.
- Cost (December 2026, published API prices for Seedance 2.5): about $0.13–0.47 per second of video depending on provider and resolution, so roughly $4–14 for a 30 s walkthrough plus the stills. A paid-plan feature with a monthly limit. This is the "phase 5, AI render" already in the plan.

### C. A photoreal world you can walk through — the long-term paid feature

- World models now produce persistent, walkable 3D scenes, not clips. World Labs Marble generates Gaussian-splat worlds (plus collision meshes) from text, images, video, or a rough 3D blockout; our 3D view is such a blockout. Its reconstruction mode takes posed views with depth and returns a trained splat of that specific space (published price: about $5 per refined run, $0.50 per draft). Our engine can render any number of views with exact cameras and depth. The open-source Spark renderer shows splat worlds in the browser on desktop, phone and VR.
- What it would give the person: walk freely through a photoreal version of their own flat, with their walls and their chosen furniture, on any device. Nothing like it exists for ordinary people moving in; competitors show either a plan without products or AI pictures without a plan.
- Why it fits the subscription: it is the clearest "pay for this" moment in the product (see it before you buy), it costs real money per generation (so it belongs behind a plan with limits), and it reuses everything the free product builds (plan, products, budget, 3D, paths).
- Later reach: realtors and developers (show an empty flat furnished), interior designers (present a proposal as a walkable space) — the B2B segments already in the plan.
- Open questions, to measure before building:
  - how faithfully the generated world keeps the exact products (shape, colour, size) and the exact layout;
  - time and cost per world, and what happens when the plan changes (regenerate the room or the whole flat?);
  - quality of splats on phones; size to stream;
  - terms: shop product photos used as references for generation (check per affiliate programme, as for shop 3D models);
  - vendor dependence (World Labs API; keep the input format our own: renders plus depth plus cameras, so another model can replace it).

## Plan

1. **Path A is one of the next milestones**, after the current work. Design document first (walk controls, collisions, materials, light, performance budget on phones and tablets, accessibility: keyboard walking, reduced motion), then build.
2. **Later: measurement of B and C** on 3–5 real projects of the owner, by script, without product code: what keeps layout and furniture best, cost, waiting time. Same approach as plan recognition: measure first, then decide.
3. **Then: the winner becomes the main paid feature.** Most likely B first ("walkthrough video in one click"), and C once worlds keep products faithfully enough.

Development of B and C is far away; this document only keeps the context so the decision can be made with it.

## Sources (checked 2026-12-04)

- Reels: instagram.com/reels/DgfJuu8tQkv (opusjake: floor plan → Claude → Blender → Higgsfield → Seedance 2.5), instagram.com/reels/De9qZsqx2mT (omnyalab: SketchUp volumes → Higgsfield), tiktok.com/@mmmorozov/video/7714059880717438209 (plan → SketchUp via Claude → Seedance 2.5 via Syntx AI).
- Seedance 2.5 API prices: atlascloud.ai (Seedance 2.5 API pricing), mindstudio.ai (Seedance 2.5 review).
- World Labs Marble and World API: worldlabs.ai blog, docs.worldlabs.ai, radiancefields.com and maverickframe.com on posedImages2Splats, vr.org on Atlas endpoints and prices.
