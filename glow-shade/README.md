# Glow Shade: day 1 kit

- `BUILD_GUIDE.md`: the full plan.
- `prototype.html`: clickable prototype. Opens in any phone browser, no install.
- `ad-hooks.md`: five wrong-shade posts in Uzbek, Russian and English.
- `shades_template.csv`: empty shade table for day 2, with the columns from section 4.

## Before sharing the prototype

Set `TELEGRAM` near the top of the script in `prototype.html` to your username, without the @.
The pre-order button then opens a chat with you with the chosen plan already written.
While it is empty, the button copies that message instead.

## Running the test

Hand your phone to a friend, let her choose a plan, then ask for the deposit.
Tap the Glow Shade logo five times to see the counts, and "Next person" to restart.
Counts cover only runs on that phone. For people who open the link themselves, count the Telegram messages.
No plan is preselected, so the choice is hers.

Gate from the guide: 5 real deposits or 30 waitlist signups with a plan choice.

## What is real and what is not

- Real: the tone and season rules (from the quiz answers), the extra question under 60% confidence,
  photo checks for dark, overexposed, yellow-lit and small images, one free re-match, the share card, delete.
- Not real yet: reading skin from photos, face / filter / heavy-makeup detection, products, shades, prices, payment.
- The rule weights are first guesses. Check them with the in-store beta.

## Filling the shade table

Only enter a shade you checked in store or on the official site, with the date in `last_checked_date`.
Allowed values: `store` bloom / m_cosmetic; `category` foundation / concealer / blush / bronzer / lip / eyeshadow;
`undertone` warm / cool / neutral / olive; `finish` matte / satin / dewy; `coverage` light / medium / full;
`skin_types` oily / dry / combination / all; `in_stock` yes / no.
