# BongoFoodie: design direction

## Idea

*Jiji* is Swahili for city, and it is the only word you need: **j i j i** has four dots. We stand it in the Indian Ocean off Dar es Salaam as four towers and make every dot a plate of African food. Four dots, four o's in *bongofoodie*, four times of day.

- **Headline:** "jiji lina njaa." (the city is hungry). The footer answers "jiji limeshiba." (the city is full).
- **Adjectives:** appetising, street-smart, punctual.
- **Primary action:** order, entirely on this site. Nothing links to the old deployment.

## Why it only fits this brand

- The skyline is real: 11,598 building footprints, the coastline and the roads come from OpenStreetMap.
- The site runs on Dar time. The hour decides the sky, the lit windows, the suggested dish and whether the kitchen is open.
- The dot system works on the menu because every dish has an i or a j in its Kiswahili name.

## Logo

- `b` is a fork whose tines are Dar's towers, `d` is a knife, the four `o`s are plates in the colours of morning, midday, sunset and night.
- In the navigation the plate for the current hour in Dar is served (it gets a centre).
- Files: `brand/logo-light.svg`, `brand/logo-dark.svg`, `brand/icon.svg`, `brand/icon-1024.png`, `brand/logo-2000.png`.
- Keep clear space of one `o` on every side. Do not recolour single letters.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--ink` | `#0B1B33` | Text, towers at rest, footer |
| `--sky` | `#DDF3F1` | Page |
| `--sun` | `#F58220` | Brand accent, dots, main action |
| `--mango` | `#FFC233` | Morning, highlights |
| `--roof` | `#C23524` | Heat level, errors, destination |
| `--white` | `#FBFFFE` | Forms, panels |

Shapes are only two: tower (hard rectangle) and plate (circle). No rounded cards, no shadows on UI, no gradients outside the 3D sky.

**Type:** Big Shoulders Display 900 for display, Special Gothic for text. `Dots` in `components/ui.tsx` puts a disc on every i and j, or a plate when given one.

## Pages

| Route | Purpose |
| --- | --- |
| `/` | The word, one day in Dar, dish names, delivery map, steps |
| `/menyu` | Skyline menu. Each dish is a letter i and the tower's height is its price |
| `/menyu/:id` | Dish, extras, note, live total. The plate can be spun |
| `/kikapu`, `/malipo` | Basket, promo code, checkout with map, time slots and payment |
| `/oda`, `/oda/:id` | History and live tracker |
| `/mpishi` | Chef that answers from the menu and from TheMealDB |
| `/dar`, `/app`, `/msaada`, `/akaunti` | Story and areas, Android app, help, saved details |
| `/admin` | Kitchen: orders, menu editor, settings, delivery areas |

## Admin (`/admin`)

Role based, like the repo's demo accounts. Demo numbers: **Admin 2468, Kitchen & rider 1357, Customer 0000**.

- **Orders:** today's money, orders in progress, average, best sellers; search and filter; advance or cancel an order. The customer sees the change on the tracker.
- **Menu:** edit name, price, minutes, heat, category, description, nutrition; replace the photo; hide a dish; add a new one. Changes appear on the site at once.
- **Settings:** delivery fee, promo code and discount, opening hours, phone, WhatsApp, email, kitchen address, Lipa Namba till numbers.
- **Areas:** switch delivery areas on and off. Hidden ones disappear from checkout.

Everything the admin changes is stored on the device (`bongofoodie-admin`) and applied to the site on load. "Restore the original" clears it.

## Chef knowledge

From [public-apis](https://github.com/public-apis/public-apis) the free, keyless source is **TheMealDB**. The chef reads it live and falls back to a local copy:

- Kenyan dishes: Ugali, Mbuzi Choma, Sukuma Wiki, Mandazi, Kenyan Beef Curry (ingredients and method).
- Search by dish or ingredient name across the whole database.
- East African suggestions when asked about Kenya or Africa.

`src/lib/knowledge.ts` holds it. The chef still answers budget, allergy, area and hours questions from the menu and the branch settings.

## Map

Real OpenStreetMap data, packed by `tools/build-dar.mjs` into `src/data/dar.bin` (116 KB) plus `src/data/labels.json`:

- 11,598 building footprints in Kariakoo, Posta, Upanga and Kivukoni, with real floor counts.
- The coastline, 1,211 roads, and 120 labels: road names (Morogoro Road, Sam Nujoma Road, Nyerere Bridge), landmarks (Kivukoni Ferry, Kariakoo, Makumbusho Museum) and the five districts.
- 48 delivery areas with the real OSRM road route from the kitchen in Kijitonyama.

The map follows the time of day: lit windows and street lights at night, a readable dark map after sunset.

## Motion

- **Loader:** each o fills when something has actually finished (code, fonts and plates, city, first picture). Then the four rings fly out and become the four plates.
- **Home:** one full orbit around the word is one day. Plates are the sun and the moon.
- **Page change:** a dot opens from the point that was pressed, and the plate travels to the next page.
- **Rest:** hover, add to basket, spin, status rings. Everything honours `prefers-reduced-motion`.

## Where to change things

| What | File |
| --- | --- |
| Menu, prices, add-ons, allergens | `src/data/menu.ts` |
| Delivery fee, promo, phone, email | `src/lib/settings.ts` (defaults), admin page (live) |
| Opening hours | `src/lib/settings.ts` |
| Words in both languages | `src/i18n/copy.ts` |
| Delivery areas and map | `tools/build-dar.mjs`, writes `src/data/areas.json`, `labels.json`, `dar.bin` |

## Truth rules

- Prices, minutes, nutrition and allergens follow the BongoFoodie repo. The delivery fee follows `settings.delivery_fee` in `supabase/schema.sql`.
- The till numbers in the repo are samples, so none are shown. The kitchen sends the real one in the order message.
- Tracking is arithmetic from the moment the order was sent, and the page calls it an estimate.
- Nine plate photographs are AI-generated stand-ins (all except samaki and nyama choma, which come from the repo). Originals are in `art/`. Replace them with photos of the real dishes, shot from above, by overwriting `src/assets/plates/*.webp`.

## Preview switches

`?saa=19` shows the site at another hour. `?nowebgl` shows the version without 3D.
