# Apali Landscaping website

Marketing site for Apali Landscaping, a student-run, all-electric landscaping company in Decatur, Georgia.
Domain: apalilandscaping.com. Contact: +1 404-213-5373, aidan@apalilandscaping.com, Instagram @apali.atl.

## What is here
- `index.html` (home), `services.html` (six services, photo + title + short text each), `work.html` (photo gallery), `admin.html` + `admin.js` (owner dashboard), sharing `styles.css` and `main.js`: a static site, no build step. CSS/JS links carry `?v=YYYYMMDD`: bump it on all pages when those files change so visitors get the new copy. Open `index.html` or serve the folder (`python3 -m http.server 5173 --bind 127.0.0.1`, then http://localhost:5173; the quote form only works from localhost, not 127.0.0.1 or a file).
- `assets/`: photos, the hand-drawn line/edge/frame SVG masks, and the brand logo SVGs (`apali-mark.svg` sun, `apali-full-logo.svg` wordmark).
  - The masks (`rule`, `edge`, `frame`) are also embedded in `styles.css :root` as `--m-<name>` base64 data URLs. Browsers block CSS masks loaded from files when a page is opened straight from disk, which hid every masked photo. After editing a mask SVG run `python3 tools/embed-masks.py`.
  - `assets/work/`: full-size gallery photos; `assets/work/thumbs/`: 900px copies used in the grid (the viewer loads the full one).
- `supabase/`: backend for the quote form. Project ref `uarusgwawweptxloavqb`.
  - `migrations/`: the `quote_requests` table (RLS on, no public policies); `admin_dashboard` adds status/notes, `admin_users` (emails allowed into the dashboard), `is_admin()`, `page_views` and `track_view()`.
  - `functions/submit-quote/`: validates a request, saves it, then texts +14042135373 (Twilio) and emails aidan@apalilandscaping.com (Resend).

## Admin dashboard (Team HQ)
Reached only at apalilandscaping.com/admin (GitHub Pages serves `admin.html` there). Never link to it from the site or list it in robots.txt; `admin.html` has `noindex`.
- Files: `admin.html` (shell + logo symbol), `admin.css` (`hq-` classes, uses the site tokens from `styles.css`), `admin.js` (one ES module: sign-in, data, hash router, every section).
- Sign-in: everyone has their own 4 to 8 digit code. `admin.js` posts it to the `admin-login` edge function, which matches it against bcrypt hashes in `public.team_members.code_hash` (never put a code in this public repo), locks a device out for 15 minutes after 5 wrong tries (site-wide backstop 30 per 15 minutes, in `admin_login_attempts`), creates the person's Auth user on first sign-in, and returns a one-time token that `verifyOtp` turns into a session for `team_members.login_email` (crew get a `@team.apalilandscaping.com` identity that is never emailed). Codes are set on the Team page through the `set_member_code` RPC. The owner (Aidan) always keeps a code and cannot be deactivated.
- Access: `public.is_admin()` = an active row in `team_members` for the signed-in email. Every Team HQ table has RLS with one "admins all" policy; `code_hash` is not readable by the browser (column grants).
- Sections (sidebar on desktop, glass bottom bar + More sheet on phones): Today, Schedule (week view, drag to move), Jobs, Approvals, Fleet, Requests (CRM), Customers, Door to door, Team, Availability, Expenses (receipt photos in the private `receipts` storage bucket), Marketing, Services & pricing (rates in `business_settings`: $40/hr, $40 mowing minimum, $5 bagging), Finance, Analytics.
- Tables: `team_members`, `customers`, `jobs`, `services`, `business_settings`, `availability`, `time_off`, `expenses`, `equipment`, `door_knocks`, plus `quote_requests` (now with source, next step, quote, customer link) and `page_views`. Schema in `supabase/migrations/20261219020000_team_hq.sql`.
- Design: forest sidebar, cream workspace, Instrument Serif headings, rust primary buttons, hand-cut uneven corners (`--cut`), no tracked capitals. Build every row with `el()` / textContent, never innerHTML: names and notes come from visitors and the team.
- Local testing: the Supabase client can be swapped for a test double by routing the jsdelivr URL in Playwright; there is no other test mode.
- Pricing formulas for mulch, pine straw and other services are still to be worked out with the owner; until then those services are "Quoted".

## Photos (all must be present)
assets/ holds 8 photos used by the page: hero.jpg, gardens.jpg, hardscape.jpg, care.jpg, tailgate.jpg, rake.jpg, blower.jpg, crew-wide.jpg, plus the SVGs apali-mark.svg, apali-full-logo.svg, rule.svg, edge.svg, frame.svg.
`hero-sm.jpg` is a 1080px copy of hero.jpg that phones get (via `<picture>` and a media preload); if hero.jpg changes, remake it (`sips -s format jpeg -s formatOptions 40 -Z 1920`).
If any is missing, do not remove it from the page or swap in a stock photo: tell the owner which file is missing so he can add it.

## Brand rules (keep these)
- Palette only: forest #3a4936, moss #546c4e, sage #678364, lichen #d8de96, cream #f2dccc, clay #a05e49, rust #8b432a. All colours go through the tokens in `styles.css :root`.
- Type: Fraunces with SOFT 100, WONK 0 (soft rounded serif, picked Dec 2026 to sit with the hand-drawn wordmark) for headings, Helvetica Neue Light for body.
- The logo paths are the owner's own artwork: never redraw or edit them.
- Logo (Dec 2026): hand-drawn "Apali" wordmark with a sun over the i, traced from the drawing. `apali-full-logo.svg` is the wordmark (hero, footer); `apali-mark.svg` is the sun alone (spinning top-left mark, favicon, admin, letter stamp). The mark's viewBox is centred on the sun's dot so it turns around it.
- Hand-drawn feel everywhere except the hero: rough section edges (`.ske`), pencil rules (`.skl`), uneven photo edges (`.skimg`), sketchy buttons (`.skb`). Keep it subtle and professional.
- Top bar (`.tb`, fixed top right; same on `index.html`, `work.html` and `services.html`, where the menu marks the current page with `aria-current`): a "Get a quote" button (`.tb-quote`, hidden while the home hero is on screen and while the menu is open) and a round Menu button (`.tb-menu`). Buttons (`.hb`) are hand-drawn: a wobbly cream shape (three outlines in `.hb-bg` that "boil" on hover), body font, no icon; forest on cream sections (`data-tone="rust"`). Keep the logo sparing: no sun icons in buttons, and the corner mark is hidden while the home hero wordmark is on screen. Secondary actions are text links with a pencil underline (`.hb-link`). Menu opens `#menu.mn`: a full-screen forest panel that drops from the top with a rough bottom edge; big numbered Fraunces links rise in, contact details on the side. Esc, the Close button, the mark or any link closes it; focus stays inside while open. Animate only transform/opacity so everything holds 60fps.
- Menu and quote links to a section scroll so the middle of the section sits in the middle of the screen (`scrollToMiddle` in `main.js`).
- Home hero (`.hz`, `hero.js`): pinned while you scroll; the line and buttons lift, the photo pushes in and the wordmark zooms into the stroke of the "l" until the screen is cream, then `#concept` (negative top margin, transparent) scrolls up over it. Reduced motion gets a plain static hero.
- Concept scene (`.cz`, second half of `hero.js`): pinned for about two screens right after the hero. The headline fills in word by word, six real garden photos from `assets/work/thumbs/` (uneven `.skimg` edges, slight tilt) drift up past it at different speeds (`data-speed`), then the paragraph and "See the work" settle in. Reduced motion shows it static without the photos.
- Showcase (`.hs`): pinned while a row of three services (Natural gardens, Hardscapes, Ongoing care: photo, number, title, one line) slides sideways, ending on "See all our work"; a pencil line tracks progress. `hero.js` sets the section height from the row width.
- Electric (`.ez`): pinned; a jagged "engine noise" line (two SVG strokes, `scaleY` only) flattens to a calm line under "Quiet by design.", the flat line rises to underline the headline, then two short lines settle in under it (no photo). No decibel or other numbers: never invent them.
- How we work (`.hw`, `data-land="start"`): pinned ~6 screens on a 1800x3400 "world". A camera (`.hw-world` transform) opens on the whole trail, dives to stone 1, then follows the Catmull-Rom trail down and left/right to each numbered stone, banking a few degrees into turns. It never stops: speed slows to ~1/4 near each stone. The camera eases toward the scroll position each frame (glide), a solid line draws in behind it over a faint dotted trail of small cream pebbles (`<use>` of the blob shapes), moss patches drift at two depths (`.hw-back` 0.88, `.hw-front` 1.22; both SVGs bleed 900px past the world on every side, offset in `cam()`, so their edges never show), and each step's title then line rise in as its stone arrives.
- Electric ends on one big lichen figure: "0 g of CO2 from our tools in your yard" (true: battery tools burn nothing on site). A yearly company-wide CO2 figure needs the owner's real charging and driving numbers; never estimate it.
- About (`.ab`): headline + one line; the two crew photos drift at different speeds (`data-par`).
- Reviews (`.rz`): pinned; the three real reviews show one at a time, word for word, with dots.
- Contact (`.ct`): the crew photo settles from slightly zoomed in; headline, phone, email, Instagram, Decatur.
- All scroll scenes live in `hero.js` and each has a reduced-motion fallback (`*-still` classes).
- Phones and touch tablets (`(max-width:760px),(pointer:coarse)`, `lite` in `hero.js` + a media block at the end of `styles.css`) get a lighter version: no moss layers or camera banking in How we work, fewer pebbles, no stone/paper/button drop shadows, no buzzing noise line, 4 concept photos instead of 6, untilted showcase photos. Keep new effects off phones unless they are transform/opacity only on a few small elements.
- The sun mark is fixed top left (`.mark > .mk-turn > svg.mk-spin`; the viewBox is centred on the sun's centre so turning never clips it), turns on scroll, swaps cream/rust by section (`data-logo` on sections), and spins + scrolls to top on click.
- Pivot: natural gardens, native plantings and hardscapes first; mowing is a smaller "ongoing care" mention. Always push all-electric.
- Never invent reviews, numbers or claims. Reviews on the page are real and quoted word for word.

## Quote form
Every Get a quote link (hero, top bar, menu, other pages) opens `quote.html`: a cream page with the sun mark scattered like confetti in every brand colour except cream (`.qp`, `.cf`, generated positions; they drop in once, still under reduced motion), and the same three questions on a larger forest card cut with the same torn frame mask as the other edges. While someone types, the text cursor takes the next brand colour with each new word (end of `main.js`; cream-safe colours on the forest card, darker ones on the home page paper). It reuses the `#quote` ids so `main.js` drives it unchanged. The pinned `.qz` scene still sits on the home page for people who scroll to it.
Pinned scene (`.qz`, end of `hero.js`): `assets/gardens.jpg` starts as a small tilted print on cream, grows past full screen, a forest shade comes over it, then the form rises in. `#quote` has `data-land="end"` so every link to it (menu, top bar, hero button, other pages) lands on the last screen where the form is showing; the top bar quote button hides there. The form sits on a torn sheet of cream paper (`.qz-card` with `.qz-paper` using the frame mask) laid on the photo; services are a list of rows (`.qrow`) with a hand-drawn circle that fills rust when picked, and Next/Send are forest hand-drawn `.hb` buttons. Keep the ids, `data-step`, `data-service` and `data-back` hooks that `main.js` uses.
One question at a time: service, then name, then email or phone (only one needed; never show red errors; Send stays disabled until one is valid).
On success a letter is stamped with the logo and flies into the top-left mark.
`QUOTE_ENDPOINT` in `main.js` points at the Supabase function. Its CORS allows apalilandscaping.com, www.apalilandscaping.com, apalilandscaping1.github.io (GitHub Pages) and localhost: add any other host (e.g. a Vercel preview URL) to `ALLOWED_ORIGINS` and redeploy if you test elsewhere.

## Secrets the function needs (set in Supabase, never commit)
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, RESEND_API_KEY, optional RESEND_FROM.
Without them, requests still save; the text/email are skipped and `text_sent` / `email_sent` stay false.
