# How Porla makes a report

Everything below runs from fixed rules. No AI model is called, so the same answers always give the same report.

## 1. What goes in

| Input | Where it comes from | Kept? |
|---|---|---|
| Face photo or camera frame | Her phone | No. Measured in the browser, never uploaded |
| 478 face points | MediaPipe FaceLandmarker, in the browser | Only the face shape name is saved |
| Skin color at six points | Read from the photo | Saved as depth 1-10 and a warm/cool lean |
| Quiz answers | Veins, jewelry, sun, natural hair and eye color, current foundation and how it fails | Saved |
| Choices | Skin type, finish, total budget, store, brands | Saved |

## 2. What is worked out (`site/rules.js`)

1. **Depth, 1 to 10.** From the photo; she confirms or corrects it on a swatch row.
2. **Undertone: warm, cool, neutral or olive.** Each quiz answer adds or subtracts points. Her current foundation counts most: "too yellow" means she is cooler than it, "too pink" means warmer. The photo only nudges the score, because light changes color.
3. **Confidence.** How strongly the answers agree. When it is low, one extra question is asked and the report says it is an estimate.
4. **Color season** from undertone, depth, hair and eye color. It sets lip, blush, eyeshadow, hair, headscarf and clothing colors.
5. **Face shape and features** from the 478 points: length and width ratios, eye tilt and spacing, brow points, lip balance. These set makeup placement, brow map and hairstyles.

## 3. How products are picked (`site/app.js`)

Products come only from the shade table. Nothing is invented.

- **Foundation and concealer (`picks`)**: every shade gets a score: distance from her depth (concealer aims a touch lighter), undertone clash, finish, coverage and skin type. The two lowest scores are shown as "best match" and "test this too". Her store, budget and brands are kept if a close shade exists. If not, the rule is relaxed one step at a time, brand first, then store, then finish, then budget, and the card says which rule was relaxed.
- **Lipstick, blush, bronzer, eyeshadow (`near`)**: the report first decides the color (lip color from her season, blush and contour mixed from her own skin color), then takes the product whose swatch is closest to that color, right undertone first. If the closest one is still visibly off, the card says so.
- **Her set (`kit`)**: one product each for foundation, concealer, lipstick, blush and bronzer. If the total is over her total budget, the product that saves the most money is swapped for the next close match, again and again, until the set fits. If even the cheapest matching set is over, the report says by how much.
- **One free re-match**: she says what was wrong (too light, dark, yellow or pink) and the rules shift once.

## 4. Database (Cloudflare D1, `server/`)

| Table | One row is | Main columns |
|---|---|---|
| `products` | one shade of one product | store, brand, line, category, shade, depth, undertone, finish, coverage, skin_types, price, url, hex, stock, checked_on, image |
| `profiles` | one person's result | answers, brands, finish, budget, total_budget, store, skin_type, depth, undertone, season, confidence, face_shape |
| `picks` | one recommended product | profile, product, category, place (1 and 2: shades to test, 9: chosen for her set) |
| `rematches` | one "neither shade fits" report | profile, problem |
| `preorders` | one pre-order | profile, tier, price, contact |

No table holds a photo. A profile is opened with a secret token kept on her phone, and she can delete it.

## 5. Keeping the shade table current

1. Edit `shades.csv` (one line per shade).
2. `python3 tools/import_mcosmetic.py <folder>` refreshes M Cosmetic rows from its public pages. Bloom rows are entered by hand: Bloom's terms forbid automated collection.
3. `python3 tools/build_products.py` checks every line and writes `site/products.js` and `server/seed.sql`.
4. Apply migrations and the seed to D1:

```bash
npx wrangler d1 migrations apply rangim --remote
```

```bash
npx wrangler d1 execute rangim --remote --file=server/seed.sql
```

Product photos in `site/img/p/` are small copies of M Cosmetic's own product pictures. Ask M Cosmetic for permission before the site goes public.
