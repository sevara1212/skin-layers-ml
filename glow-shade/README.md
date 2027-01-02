# Porla

A face analysis and makeup app. She scans her face (or opens the example), 478 points are mapped on her own photo, and after a few short
questions the report stays on that photo with five tabs:
**Face** (zooms to shape, eyes, brows, cheeks, lips, skin, hair, with one tip each), **Makeup** (day and evening look with a before/after line, lip colors),
**Shades** (real foundation and concealer from Bloom and M Cosmetic for her finish, budget and brands) and **Colors** (a cloth of any color under her chin).
No scores and no list of flaws, on purpose. "Porla" is Uzbek for "my color".

- `site/`: the app. Plain HTML, CSS and JavaScript, no build step. Also opens inside Telegram.
  `app.js` screens, `face.js` measuring, the moving picture, lines and makeup, `scan.js` camera and skin color, `rules.js` undertone and season,
  `words.js` and `copy.js` all words, `sample.js` points of the example face, `img/` photos.
- `server/`: the database and API for Cloudflare (Workers and D1).
- `shades.csv`: the product table. The site only recommends products from this file.
- `tools/import_mcosmetic.py`: refreshes M Cosmetic prices and colors. `tools/build_products.py`: checks `shades.csv`, writes `site/products.js` and `server/seed.sql`. Run it after every edit.
- `BUILD_GUIDE.md`, `ad-hooks.md`, `prototype.html`: the original plan, posts and first prototype.

## Run it

```bash
cd glow-shade/server && npx wrangler d1 migrations apply rangim --local && npx wrangler d1 execute rangim --local --file seed.sql && npx wrangler dev
```

Without the server (no saving on a database, everything else works):

```bash
cd glow-shade/site && python3 -m http.server 8080
```

The camera only opens on `localhost` or an https address.

## Database

| table | what it holds |
|---|---|
| `products` | every shade: store, finish, color, depth, price, link |
| `profiles` | her answers, tone, season, face shape name, finish, budget, brands |
| `picks` | the shades she was given |
| `rematches` | what was wrong, if neither shade fit |
| `preorders` | tier, price, Telegram or phone |

No picture is ever sent or stored. "Delete my data" removes the profile and everything attached to it.
There is no login: a secret key on her device opens her own record, and only its hash is in the database.
There is no request limit yet. Add a Cloudflare rate-limiting rule for `/api/*` before advertising the site.

## Put it online

1. `npx wrangler d1 create rangim`, then put the id it prints into `server/wrangler.toml`.
2. `npx wrangler d1 migrations apply rangim --remote` and `npx wrangler d1 execute rangim --remote --file seed.sql`
3. `npx wrangler deploy`
4. For Telegram: in BotFather, set the site's address as the bot's menu button.

## Settings, top of `site/app.js`

- `TELEGRAM`: your username without @. Used for pre-orders when the database is off.
- `FACE_API`: the address of your own face-analysis service. Empty means demo: everything is measured on the phone, without AI.
- `CAP`: the most she spends on one product for each budget (130,000 / 300,000 / no limit).
- `OPEN_REPORTS`: full reports are open only in the private Claude preview. On your site they stay locked until payments work.
  The lock is on the page only: the product table is public, so real locking has to happen on the server when payments are added.

## Connecting a face API later

Set `FACE_API`, for example to `"api/face"`, and add that route to `server/worker.js`, so the secret key stays on the server and never in the page.
The app sends `{"image":"data:image/jpeg;base64,..."}` and accepts any of
`{"depth":1-10, "lean":-1|0|1, "hex":"#rrggbb", "shape":"oval|round|square|heart|oblong|diamond"}` (`lean`: -1 cool, 1 warm).
Anything missing, or a failed call, falls back to the phone's own measurement. The privacy text on the scan screen changes by itself.
If the API is on another address, it must allow requests from your site.

## Photos

The woman in `img/` is not a real person. `face.webp` was generated with Canva AI. Every other picture of her was made from that one photo with an image-editing model (FLUX.2 klein on Cloudflare Workers AI, through the private `rangim-studio` Worker): `p_day`, `p_wed`, `p_after`, `p_brow` (makeup, full result, brows), `c_*` (hair colors), `hl_*` (the same colors with highlights), `h_*` (hairstyles) and `hj_*` (eight hijab looks: `turk` and `flat` in satin, `wrap` and `tail` in jersey, `loose` and `cross` in chiffon, `knot` and `fall` in crinkle; the cloth is stored grey and recolored in the browser with `hj_*_m`, and `hj_*_s` are the small pictures on the style buttons). Which look suits which face shape is the `HIJAB_FOR` table in `face.js`, and the first three for her shape get the "suits your face shape" mark; the wording is in `ideas.js`. The looks follow wrap styles from reference photos the owner picked, but no reference photo is used on the site (`scarf` and `scarf_mask` are the earlier single scarf and are no longer loaded). Every picture is built on the one original photo. "Before" (`face.webp`, `p_base`) is that photo with slightly untidy brows and less even skin blended in. Every "after" keeps her original face and brows pixel for pixel; skin evening, blush, contour and lip color are mixed from her own skin color, and only the hair comes from the image model. The wall was recolored to a light neutral afterwards.

## Home page

Section order follows the Qoves site, with our own wording: header with section links and the scan button; the goal as the headline ("Makeup and colors that suit you") with drag before/after, two buttons, two trust ticks and a glass strip on the photo with the example's suggested colors (foundation, lipstick, hair, clothes); "Same face, new look" (one before/after pair, three looks to switch between); old way vs with Porla as two step rows; the face analysis with six measurement cards around the example face (tap a card to see it drawn on the face; every number is computed from the example scan, the undertone by the same rules as the report); the questions we ask, with their real options; what's in the report; how it works; headscarf; confidence and privacy; questions; closing call to action. No pricing on the page. Every suggested color on the home page (the strip on the hero photo, the foundation and clothing tiles, the headscarf color) is read from the example's own result by `egPicks()` in `app.js`, with the same rules and shade table as the report, so the home page and the example report always agree. The example's answers live in `SAMPLE_A`. `img/face_shirt.webp` is the T-shirt mask for the clothing-color preview and must be rebuilt whenever `img/face.webp` changes.

## Look

White glass: a white page with a soft peach and blue-grey gradient fixed behind it; panels, header, tab bar and secondary buttons are frosted white glass. Black pill buttons, no shadows. One family, Geologica.

## Example photos and a visitor's own photo

The example uses the finished photos above. A visitor's own photo never leaves her phone, so her makeup and hair color are still drawn in the browser by `face.js`, which is rougher. The home page says so. Photo-quality results on her own photo would mean sending the photo to an image model, with her consent and a cost per picture.

The home page opens with one picture and a line to drag (before on the left, after on the right). Result, Makeup and Hair in the report show two pictures side by side. The before photo is never made worse.

## What to know about the data

- M Cosmetic (2026-12-30): colors, prices and finish come from its product pages, which its robots.txt allows.
  A price or stock can differ between shades on one page. `in_stock` is `yes` only for the shade the page opened on.
- Bloom (2026-12-30): from search listings. Its public offer (12.1) forbids automated data collection, so do not run a script on it.
  Edit those rows by hand or ask Bloom for a product feed. Three TIRTIR foundations link to the brand page and one concealer to a category page.
- `depth_1_to_10` and `undertone` are worked out from the color and shade name. Check them against real swatches first.
- Dark shades are thin: no foundation is deeper than 6 of 10. The site says so when a match isn't close.
- Skin color from a camera depends on light. The scan sets a starting point; she can correct it, and the quiz counts more.
- Face-shape limits in `face.js` (`shapeOf`) are rules of thumb, tested on one portrait. She can change the shape herself.
