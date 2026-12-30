# Rangim

Finds a foundation and concealer shade from Bloom and M Cosmetic for a person's skin, budget and favorite brands.
"Rangim" is Uzbek for "my color".

- `site/`: the website. Plain HTML, CSS and JavaScript, no build step. Opens in any browser and inside Telegram.
- `shades.csv`: the product table. The site only recommends products from this file.
- `tools/build_products.py`: checks `shades.csv` and writes `site/products.js`. Run it after every edit.
- `tools/make_textures.py`: draws the cream swatches (numpy, scipy, pillow).
- `BUILD_GUIDE.md`, `ad-hooks.md`, `prototype.html`: the original plan, posts and first prototype.

## Run it

```bash
cd glow-shade/site && python3 -m http.server 8080
```

## Settings, top of `site/app.js`

- `TELEGRAM`: your username without @. The pre-order button then opens a chat with you.
- `CAP`: the most she spends on one product for each budget (130,000 / 300,000 / no limit).
- `OPEN_REPORTS`: keep `false`. The full report stays closed until payments exist; visitors see a sample for a made-up person.

## Turn it into a Telegram mini-app

Host `site/` on any HTTPS address, then in BotFather set that address as the bot's menu button.
The site detects Telegram, uses its back button and picks the user's language.

## What to know about the shade table

- Products, prices and links came from search listings of bloombeauty.uz and mcosmetic.uz on 2026-12-30.
  Nobody has checked them in a store yet, so `last_checked_date` is empty and `in_stock` is `unknown`.
- `depth_1_to_10`, `undertone` and `swatch_hex` are estimates from the shade name. Correct them from real swatches first:
  recommendations are only as good as these three columns.
- Three TIRTIR foundations link to the brand page and one TIRTIR concealer to the category page. The rest link to the product.
- Dark shades are thin: no foundation is deeper than 5 of 10. The site says so when a match is not close.

## Before taking money

The site has no server. Payment, saved accounts, photo analysis and truly locked reports need the backend from the guide.
The product table is public in the browser, so real locking must happen on that server.
