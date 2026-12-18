# Apali Landscaping website

Marketing site for Apali Landscaping, a student-run, all-electric landscaping company in Decatur, Georgia.
Domain: apalilandscaping.com. Contact: +1 404-213-5373, aidan@apalilandscaping.com, Instagram @apali.atl.

## What is here
- `index.html`, `styles.css`, `main.js`: a static site, no build step. Open `index.html` or serve the folder (`python3 -m http.server 5173 --bind 127.0.0.1`, then http://localhost:5173; the quote form only works from localhost, not 127.0.0.1 or a file).
- `assets/`: photos, the hand-drawn line/edge/frame SVG masks, and the brand logo SVGs (`apali-mark.svg`, `apali-full-logo.svg`).
  - The masks (`rule`, `edge`, `frame`, `pill`, `pill-line`, `pill-sm`, `pill-sm-line`) are also embedded in `styles.css :root` as `--m-<name>` base64 data URLs. Browsers block CSS masks loaded from files when `index.html` is opened straight from disk, which hid every masked photo. After editing a mask SVG run `python3 tools/embed-masks.py`; `tools/make-pill-masks.py assets` redraws the pill masks.
- `supabase/`: backend for the quote form. Project ref `uarusgwawweptxloavqb`.
  - `migrations/`: the `quote_requests` table (RLS on, no public policies).
  - `functions/submit-quote/`: validates a request, saves it, then texts +14042135373 (Twilio) and emails aidan@apalilandscaping.com (Resend).

## Photos (all must be present)
assets/ holds 8 photos used by the page: hero.jpg, gardens.jpg, hardscape.jpg, care.jpg, tailgate.jpg, rake.jpg, blower.jpg, crew-wide.jpg, plus the SVGs apali-mark.svg, apali-full-logo.svg, rule.svg, edge.svg, frame.svg.
If any is missing, do not remove it from the page or swap in a stock photo: tell the owner which file is missing so he can add it.

## Brand rules (keep these)
- Palette only: forest #3a4936, moss #546c4e, sage #678364, lichen #d8de96, cream #f2dccc, clay #a05e49, rust #8b432a. All colours go through the tokens in `styles.css :root`.
- Type: Instrument Serif (stand-in for the brand font Grandia) for headings, Helvetica Neue Light for body.
- The logo paths are the owner's own artwork: never redraw or edit them.
- Hand-drawn feel everywhere except the hero: rough section edges (`.ske`), pencil rules (`.skl`), uneven photo edges (`.skimg`), sketchy buttons (`.skb`). Keep it subtle and professional.
- The fixed top bar (`.navpill`) and the phone Menu button use `.glass.rough`: the glass sits on a masked `::before` with a wobbly pill edge and a pencil outline on `::after`. The hero's own pills stay smooth.
- Top bar and phone menu links scroll so the middle of the section sits in the middle of the screen (`scrollToMiddle` in `main.js`).
- The sun mark is fixed top left, turns on scroll, swaps cream/rust by section (`data-logo` on sections), and spins + scrolls to top on click.
- Pivot: natural gardens, native plantings and hardscapes first; mowing is a smaller "ongoing care" mention. Always push all-electric.
- Never invent reviews, numbers or claims. Reviews on the page are real and quoted word for word.

## Quote form
One question at a time: service, then name, then email or phone (only one needed; never show red errors; Send stays disabled until one is valid).
On success a letter is stamped with the logo and flies into the top-left mark.
`QUOTE_ENDPOINT` in `main.js` points at the Supabase function. Its CORS allows apalilandscaping.com, www.apalilandscaping.com, apalilandscaping1.github.io (GitHub Pages) and localhost: add any other host (e.g. a Vercel preview URL) to `ALLOWED_ORIGINS` and redeploy if you test elsewhere.

## Secrets the function needs (set in Supabase, never commit)
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, RESEND_API_KEY, optional RESEND_FROM.
Without them, requests still save; the text/email are skipped and `text_sent` / `email_sent` stay false.
