# Glow Shade Mini-App: Build Guide v1
AI software, not a personal service. A girl uploads photos in a Telegram
mini-app, gets her tone and color season free, then pays to unlock exact
foundation and concealer shades from Bloom and M Cosmetic for her budget,
plus makeup style, palette, owned-product audit and dressing style.
1. Pricing and funnel (locked for v1 test)

* Free: tone (warm / cold / neutral), color season, shareable card.
  Exact shades blurred.
* Match: 99,000 so'm one time. Foundation + concealer shades, 2 options
  each, Bloom and M Cosmetic, filtered by budget. Saved shade card.
* Glow: 249,000 so'm one time. Everything in Match, plus makeup style,
  colors to wear/avoid, hair direction, blush/bronzer/lip/eyeshadow
  shades, owned-product audit, shopping bag in 3 budgets with links,
  AI makeup-color preview.
* Glow+: 299,000 so'm one time, marked Best Value. Everything in Glow,
  plus dressing style, outfit palette, outfit checker, re-analysis when
  tan/hair changes, new-shade and price-drop alerts, 12 months updates.

Glow is the decoy. Glow+ is only 50,000 so'm more, so Glow+ should look
like the smart choice. No fake discounts, no coins/credits, real prices
in so'm, no subscription for the main report.
Funnel order:
ad or post -> open mini-app -> upload photo -> 5-question quiz ->
analysis progress screen -> free tone reveal + shareable card ->
full palette and shopping bag with shade names blurred -> paywall ->
one-tap payment -> unlocked report -> share card / invite friend.
2. MVP cut
Build in v1:

* Telegram mini-app, Uzbek / Russian / English toggle 
Photo upload with quality check and retake guidance.
* 15-question quiz, one tap each, under 90 seconds: gold vs silver,
  vein color, sun/tan reaction, cream vs bright white, daily lipstick,
  natural blush, natural hair, eye color, current foundation shade and
  how it fails (too yellow / pink / light / dark), skin type, finish,
  coverage, budget, preferred store, dressing style. More questions are
  good here: they improve calibration and make the result feel personal,
  as long as every question is one tap with a progress bar.
* AI analysis returning structured JSON (section 5).
* Shade matching against a curated database (section 4), not free-text
  AI invention of product names.
* Free reveal, blurred shades, 3-tier paywall, payment unlock.
* Saved report and shade card, share image, delete my data.
* Admin view: users, funnel, payments, rematch requests, catalog editor.

Do NOT build in v1:

* Native iOS/Android app. Telegram first.
* Virtual try-on that changes her face. Color preview swatches only.
* Wardrobe catalog, social feed, chat with AI stylist, subscription.
* Whole Bloom or M Cosmetic catalog. Curated shade lines only.
* Human consultation. This is software.

3. Validation gate before real building (2 days)
Do this before writing backend code:

1. Make one sample report (fake user, real format) and a tier screen.
2. Show friends who said 250-300k. Ask: which tier would you buy
   today, Match 99k, Glow 249k or Glow+ 299k? Then ask for a deposit
   or pre-order. Compliments do not count.
3. Post one wrong-shade hook: "she is not ugly, her shade is wrong."
   Measure saves, shares and mini-app opens, not likes.
4. Gate: at least 5 real deposits/pre-orders or 30 waitlist signups
   with tier choice. If everyone picks Match, real price is 99k and
   Glow+ features or price must change before building.

4. Shade database (the real product)
Start with 150-300 shades total: 6-10 foundation lines and 6 concealer
lines across Bloom and M Cosmetic, covering student, middle and premium
budgets. Verify every product, shade, price and stock status in store
or on the official site. Record the check date. Never let the AI invent
a product or shade that is not in this table.
One row per shade:

* store (bloom / m_cosmetic), brand, product_name, category
  (foundation / concealer / blush / bronzer / lip / eyeshadow)
* shade_name, shade_code
* depth_1_to_10 (1 lightest, 10 deepest)
* undertone (warm / cool / neutral / olive)
* finish (matte / satin / dewy), coverage (light / medium / full)
* skin_types (oily / dry / combination / all)
* price_som, product_url, in_stock, last_checked_date
* swatch_hex (approximate, for UI only), notes

Build it first as a spreadsheet. Import to Postgres later. Update prices
and stock weekly in v1, automate only after a store partnership or a
stable official feed exists. Respect store terms; do not scrape against
them. A partnership pitch to Bloom comes after beta proof: shade match
sends buyers with a ready shopping bag.
5. AI analysis pipeline
Step A, photo quality check (before any analysis):

* One clear face, bare skin or light makeup, daylight, no filter,
  no sunglasses, hair off face, jaw and neck visible.
* Reject with a specific retake instruction: too dark, yellow light,
  filter detected, face too small, heavy makeup. Allow 3 retakes.
* Ask for 3 photos: front bare face, jaw/neck close, wrist veins.
  One photo is the minimum, three raises confidence.

Step B, vision model returns ONLY structured JSON, for example:
{
  "undertone": "warm|cool|neutral|olive",
  "depth_1_to_10": 4,
  "contrast": "low|medium|high",
  "season": "soft_autumn",
  "confidence_0_to_1": 0.78,
  "eye_color": "...", "natural_hair": "...",
  "makeup_style": ["soft glam", "warm nude lip"],
  "colors_wear": ["#hex", "..."],
  "colors_avoid": ["#hex", "..."],
  "hair_direction": ["warm brown", "avoid ash blonde"],
  "reasoning_short": "one sentence the user can understand"
}
Step C, rules engine in your code, not the model:

* Combine photo result + quiz answers. Current foundation shade and how
  it fails is the strongest calibration signal and can override depth
  or undertone by one step.
* If confidence is below 0.6, ask one extra question or photo instead
  of guessing. Show confidence honestly in the report.

Step D, shade matching by scoring database rows:

* Hard filters: category, budget ceiling, store preference, in stock.
* Score: depth distance (biggest weight), undertone match, finish and
  skin-type match, coverage preference, price inside budget.
* Return top 2 candidate shades per product, labelled Best match and
  Test this too. Never one fake-certain shade.
* Owned products: user selects or photographs products she owns. Match
  them to the database where possible. Output keep / use differently
  (mix, placement, season) / replace, with a reason.

Step E, report generation:

* Templates filled from JSON + matched rows. AI may write short friendly
  explanations, but product names, shades and prices come only from the
  database. This prevents hallucinated shades.

Free re-match: if she tests in store and both shades are wrong, she
uploads a jaw swatch photo, the app adjusts depth/undertone one step
and re-runs matching free once. Log every rematch as accuracy data.
6. Screens (one clear next step per screen)

1. Start: "Find your exact shade" + example wrong vs right shade +
   Start button + privacy line.
2. Photo guide: 3 photo slots with good/bad examples.
3. Quiz: 5 questions, one per screen, big tap targets.
4. Budget and store: student / middle / premium, Bloom / M Cosmetic /
   both. Owned products optional skip.
5. Analyzing: live steps, checking undertone, matching shades,
   filtering by budget, checking stores. Show real progress.
6. Free reveal: tone, season, palette, shareable card, Share button.
7. Blurred full bag: palette, makeup style preview, shopping bag with
   shade names blurred. "Unlock my shades" button.
8. Paywall: 3 tiers, Glow+ Best Value, comparison anchor "one wrong
   foundation can cost 216,000 so'm", honesty line about two candidate
   shades and free re-match, one-tap payment.
9. Report: shade card, makeup style, palette, owned audit, shopping
   bag with links and totals per budget, dressing style (Glow+).
10. My report: saved card, outfit checker (Glow+), re-analysis,
    delete my photos and data.

Design: pretty, calm, girly but not cringe. Real iPhone-photo realism in
imagery, no over-polished AI faces. Minimal text. Every screen ends with
one button.
7. Tech stack (simple, Claude-buildable)

* Frontend: React + Vite + Tailwind, Telegram WebApp SDK, mobile first.
* Backend: Node (Fastify) or Python (FastAPI), one service.
* Database: Postgres (Supabase is fine). Tables: users, analyses,
  quiz_answers, products_shades, orders, entitlements, rematches,
  events (funnel analytics).
* Storage: private bucket for photos, signed URLs, auto-delete raw
  photos after analysis by default (section 8).
* AI: one vision model API behind your backend. Compress images before
  sending. Cache analysis per user. Cap free analysis at 1 per user
  plus retakes, to control cost. Log cost per analysis.
* Payments: Payme / Click merchant integration with webhook that grants
  entitlement (match / glow / glow_plus) only after confirmed payment.
  Verify current merchant onboarding requirements before promising a
  launch date. Telegram Stars only as a test fallback, prices shown in
  so'm in the UI.
* Hosting: one small server or managed platform, HTTPS required for
  Telegram mini-apps. Bot via BotFather, mini-app URL in menu button.
* Analytics: log every funnel event with tier and price. No analytics
  SDK that collects photos.

8. Privacy and trust (non-negotiable)

* Consent screen before upload, in plain Uzbek/Russian: what photos are
  used for, that raw photos are deleted after analysis by default, that
  nothing is posted or used for training or ads without separate opt-in.
* Store the result and palette, not the face, unless she opts in to
  save photos for re-analysis.
* Delete my data button that actually deletes photos, analysis and
  report. Confirm before deleting.
* No public before/after or testimonial use without explicit consent
  for that exact post.
* Age: state intended age in terms; if minors can use it, get proper
  advice before launch and never use their photos in marketing.
* Accuracy honesty: confidence shown, two candidate shades, in-store
  jaw test instruction, free re-match. No guaranteed-shade claims.

9. Build order, fast version (7-day sprint)
Day 1: clickable prototype with fake AI result and the 15-question
quiz (prototype.html in this folder). Show friends, ask tier choice,
collect deposits/pre-orders. Write 5 ad hooks.
Day 2: shade spreadsheet, starter set only: 50-80 verified shades from
4-6 foundation/concealer lines that cover student and middle budgets.
Expand to 150-300 after beta, not before.
Day 3: real backend, photo upload, vision JSON, quiz scoring, matching
against the starter database, report template.
Day 4: paywall, payment link/webhook, entitlement unlock, saved
report, share card, delete data, funnel logging.
Day 5: closed beta with 10-15 girls. Each tests both candidate shades
in store and reports correct / too light / too dark / too yellow /
too pink. Fix mapping the same day.
Day 6: fix top beta issues, add owned-product selection, polish
paywall and share card.
Day 7: soft launch post, wrong-shade hook, duo offer test. Pitch Bloom
only after beta numbers exist.
Fast means cutting catalog size and features, never cutting shade
verification, photo quality check, privacy deletion, or the beta
in-store test.
Beta success gates (hypotheses to test, not promises):

* Photo pass rate above 70% after one retake.
* At least 70% of beta users say one of the two candidate shades works.
* Free reveal to paid conversion measured by tier; Glow+ share of paid
  orders is the decoy test.
* Refund/rematch rate and reason logged for every paid order.
* Cost per analysis and cost per paying user known before any ad spend.
  Ad spend only if cost per paying user stays well under tier revenue
  after payment fees, AI cost and support time.

10. Claude build prompt (paste when starting)
Build a Telegram mini-app MVP from BUILD_GUIDE.md in this folder.
Stack: React + Vite + Tailwind frontend, Node Fastify backend,
Postgres, private photo storage. Implement screens 1-10 in order,
fake AI behind an interface first, then the structured-JSON vision
call. Product names, shades and prices must come only from the
products_shades table, never from the model. Tiers: free reveal with
blurred shades, Match 99000, Glow 249000, Glow+ 299000 so'm, Glow+
marked Best Value. Payment grants entitlement only via confirmed
webhook. Raw photos auto-delete after analysis. Include funnel event
logging and a delete-my-data flow. Work in milestones, show me each
screen working on mobile width before moving on, and do not add
features outside the MVP cut.
11. Risks and honest limits

* Lighting and filters can still fool undertone detection. Quiz
  calibration, confidence, two candidates and rematch exist for this.
* Catalog prices and stock go stale. Weekly checks in v1, last-checked
  date shown on the shopping bag.
* Girls may love the free card and not pay. That is a pricing or
  paywall problem to measure, not a reason to add features.
* Global color apps are cheaper. Your defense is local exact shades,
  local stores, local language and budget bags. Say that on the paywall.
* Support will exist even though it is software: payment issues,
  wrong shades, photo problems. Budget time for it in launch weeks.
