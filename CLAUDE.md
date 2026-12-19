# Apali Landscaping website

Marketing site for Apali Landscaping, a student-run, all-electric landscaping company in Decatur, Georgia.
Domain: apalilandscaping.com. Contact: +1 404-213-5373, aidan@apalilandscaping.com, Instagram @apali.atl.

## What is here
- `index.html` (home), `services.html` (six services, photo + title + short text each), `work.html` (photo gallery), `admin.html` + `admin.js` (owner dashboard), sharing `styles.css` and `main.js`: a static site, no build step. CSS/JS links carry `?v=YYYYMMDD`: bump it on all pages when those files change so visitors get the new copy. Open `index.html` or serve the folder (`python3 -m http.server 5173 --bind 127.0.0.1`, then http://localhost:5173; the quote form only works from localhost, not 127.0.0.1 or a file).
- `assets/`: photos, the hand-drawn line/edge/frame SVG masks, and the brand logo SVGs (`apali-mark.svg`, `apali-full-logo.svg`).
  - The masks (`rule`, `edge`, `frame`) are also embedded in `styles.css :root` as `--m-<name>` base64 data URLs. Browsers block CSS masks loaded from files when a page is opened straight from disk, which hid every masked photo. After editing a mask SVG run `python3 tools/embed-masks.py`.
  - `assets/work/`: full-size gallery photos; `assets/work/thumbs/`: 900px copies used in the grid (the viewer loads the full one).
- `supabase/`: backend for the quote form. Project ref `uarusgwawweptxloavqb`.
  - `migrations/`: the `quote_requests` table (RLS on, no public policies); `admin_dashboard` adds status/notes, `admin_users` (emails allowed into the dashboard), `is_admin()`, `page_views` and `track_view()`.
  - `functions/submit-quote/`: validates a request, saves it, then texts +14042135373 (Twilio) and emails aidan@apalilandscaping.com (Resend).

## Admin dashboard
Reached only at apalilandscaping.com/admin (GitHub Pages serves `admin.html` there). Never link to it from the site or list it in robots.txt; `admin.html` has `noindex`.
Sign-in is the owner code: `admin.js` posts it to the `admin-login` edge function, which checks it against a bcrypt hash in `public.admin_settings` (never put the code in this public repo), locks a device out for 15 minutes after 5 wrong tries (plus a site-wide backstop of 30 per 15 minutes, logged in `admin_login_attempts`), and on success returns a one-time token that `verifyOtp` turns into a Supabase session for `admin_settings.login_email`. Row level security on `admin_users` still decides what the page can read. To change the code, run the SQL in the comment at the top of `supabase/migrations/20261219000000_admin_code_login.sql`.
Shows requests, status, notes, CSV export, and visit stats. Visits are counted by `main.js` on the live hosts only, without cookies, skipped when Do Not Track or GPC is on. Build every row with textContent, never innerHTML: names and notes come from visitors.

## Photos (all must be present)
assets/ holds 8 photos used by the page: hero.jpg, gardens.jpg, hardscape.jpg, care.jpg, tailgate.jpg, rake.jpg, blower.jpg, crew-wide.jpg, plus the SVGs apali-mark.svg, apali-full-logo.svg, rule.svg, edge.svg, frame.svg.
`hero-sm.jpg` is a 1080px copy of hero.jpg that phones get (via `<picture>` and a media preload); if hero.jpg changes, remake it (`sips -s format jpeg -s formatOptions 40 -Z 1920`).
If any is missing, do not remove it from the page or swap in a stock photo: tell the owner which file is missing so he can add it.

## Brand rules (keep these)
- Palette only: forest #3a4936, moss #546c4e, sage #678364, lichen #d8de96, cream #f2dccc, clay #a05e49, rust #8b432a. All colours go through the tokens in `styles.css :root`.
- Type: Instrument Serif (stand-in for the brand font Grandia) for headings, Helvetica Neue Light for body.
- The logo paths are the owner's own artwork: never redraw or edit them.
- Hand-drawn feel everywhere except the hero: rough section edges (`.ske`), pencil rules (`.skl`), uneven photo edges (`.skimg`), sketchy buttons (`.skb`). Keep it subtle and professional.
- The fixed top bar (`.navpill`) and the phone Menu button are liquid glass (`.lg`: blur, sheen, gradient rim) with hand-cut uneven corners (the border-radius block at the end of `styles.css`), never a perfect pill. A liquid glass lens (`.navpill .ind`, above the links, pointer-events off) slides to the current section's link on scroll and click, magnifies it, and lifts out of the bar (`.navpill.lift`, scaled up) while it moves or the page scrolls, then settles. The bar's cream/rust tone is sampled where the bar sits, separately from the mark. On phones (≤760px) the same bar sits at the bottom of the screen with icons and short labels (`.ni`, `.ns`); the old Menu button is hidden there; on `work.html` it stays on Showcase and on `services.html` on Services. Animate only transform/opacity so everything holds 60fps.
- Top bar and phone menu links scroll so the middle of the section sits in the middle of the screen (`scrollToMiddle` in `main.js`).
- The sun mark is fixed top left (`.mark > .mk-turn > svg.mk-spin`; the viewBox is centred on the sun's centre so turning never clips it), turns on scroll, swaps cream/rust by section (`data-logo` on sections), and spins + scrolls to top on click.
- Pivot: natural gardens, native plantings and hardscapes first; mowing is a smaller "ongoing care" mention. Always push all-electric.
- Never invent reviews, numbers or claims. Reviews on the page are real and quoted word for word.

## Quote form
One question at a time: service, then name, then email or phone (only one needed; never show red errors; Send stays disabled until one is valid).
On success a letter is stamped with the logo and flies into the top-left mark.
`QUOTE_ENDPOINT` in `main.js` points at the Supabase function. Its CORS allows apalilandscaping.com, www.apalilandscaping.com, apalilandscaping1.github.io (GitHub Pages) and localhost: add any other host (e.g. a Vercel preview URL) to `ALLOWED_ORIGINS` and redeploy if you test elsewhere.

## Secrets the function needs (set in Supabase, never commit)
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, RESEND_API_KEY, optional RESEND_FROM.
Without them, requests still save; the text/email are skipped and `text_sent` / `email_sent` stay false.
