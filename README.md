# Apali Landscaping website

The site for apalilandscaping.com: a plain HTML/CSS/JS page plus a Supabase backend for the quote form.

## Look at it on your computer
Open `index.html` in a browser. (The quote form only sends from apalilandscaping.com or localhost.)

## Put it online
1. Put this folder in a GitHub repository.
2. On vercel.com (free), choose Add New > Project, import the repository, and press Deploy. No settings needed.
3. In the Vercel project, open Settings > Domains, add `apalilandscaping.com` and `www.apalilandscaping.com`, and copy the DNS records it shows into your domain registrar.

Netlify or Cloudflare Pages work the same way.

## Turn on the text and email alerts
The form already saves every request to the `quote_requests` table in Supabase (project `apali-landscaping`).
To also get a text and an email:
1. Twilio (text): buy a number, then copy the Account SID, Auth Token and the number. Register for US texting (A2P 10DLC or toll-free verification) when Twilio asks.
2. Resend (email): sign up with aidan@apalilandscaping.com and create an API key. Verify the domain later if you want to send from an @apalilandscaping.com address.
3. In Supabase: Project Settings > Edge Functions > Secrets, add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` (like +14045550123) and `RESEND_API_KEY`.

## Change the backend
With the Supabase CLI: `supabase link --project-ref uarusgwawweptxloavqb`, then
`supabase functions deploy submit-quote` after editing `supabase/functions/submit-quote/index.ts`.
