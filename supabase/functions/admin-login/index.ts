import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Code sign-in for apalilandscaping.com/admin (Team HQ). Everyone on the team has their own code.
// Codes are checked against bcrypt hashes in public.team_members (never in this repo).
// Five wrong tries from one device lock it for 15 minutes; a site-wide backstop stops
// guessing spread over many devices. A correct code returns a one-time token that the
// page exchanges for a normal Supabase session for that person's login identity, so
// row level security (public.is_admin()) decides what they can read.
// Deployed with verify_jwt = false (see supabase/config.toml).

const ALLOWED_ORIGINS = [
  "https://apalilandscaping.com",
  "https://www.apalilandscaping.com",
  "https://apalilandscaping1.github.io",
];
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_DEVICE = 5;
const MAX_FAILS_SITEWIDE = 30;

function cors(origin: string | null) {
  const ok = origin && (ALLOWED_ORIGINS.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
    "Vary": "Origin",
  };
}
const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const headers = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405, headers);

  let code = "";
  try { const b = await req.json(); code = typeof b.code === "string" ? b.code.trim() : ""; } catch { /* empty */ }
  if (!/^\d{4,8}$/.test(code)) return json({ error: "Enter the owner code." }, 400, headers);

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const since = new Date(Date.now() - WINDOW_MS).toISOString();

  // Lockout checks before looking at the code.
  const { data: mine } = await db.from("admin_login_attempts").select("created_at")
    .eq("ip", ip).eq("ok", false).gte("created_at", since).order("created_at", { ascending: true });
  if ((mine?.length ?? 0) >= MAX_FAILS_PER_DEVICE) {
    const unlock = new Date(mine![mine!.length - MAX_FAILS_PER_DEVICE].created_at).getTime() + WINDOW_MS;
    const minutes = Math.max(1, Math.ceil((unlock - Date.now()) / 60000));
    return json({ error: `Too many tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, locked: true, minutes }, 429, headers);
  }
  const { count: allFails } = await db.from("admin_login_attempts").select("id", { count: "exact", head: true })
    .eq("ok", false).gte("created_at", since);
  if ((allFails ?? 0) >= MAX_FAILS_SITEWIDE) {
    return json({ error: "Sign-in is paused for a few minutes. Try again soon.", locked: true, minutes: 15 }, 429, headers);
  }

  const { data: memberId, error: checkErr } = await db.rpc("match_member_code", { p_code: code });
  if (checkErr) { console.error(checkErr); return json({ error: "Something went wrong. Try again." }, 500, headers); }
  await db.from("admin_login_attempts").insert({ ip, ok: !!memberId });

  if (!memberId) {
    const left = MAX_FAILS_PER_DEVICE - ((mine?.length ?? 0) + 1);
    return json({ error: left > 0 ? "That code is not right." : "Too many tries. Try again in 15 minutes.", left: Math.max(0, left), locked: left <= 0 }, 401, headers);
  }

  // Right code: make sure the person has a sign-in identity, then mint a one-time token for it.
  const { data: member } = await db.from("team_members").select("name, login_email").eq("id", memberId).single();
  let { data: link, error: linkErr } = await db.auth.admin.generateLink({ type: "magiclink", email: member!.login_email });
  if (linkErr) {
    await db.auth.admin.createUser({ email: member!.login_email, email_confirm: true, user_metadata: { name: member!.name } });
    ({ data: link, error: linkErr } = await db.auth.admin.generateLink({ type: "magiclink", email: member!.login_email }));
  }
  if (linkErr || !link?.properties?.hashed_token) { console.error(linkErr); return json({ error: "Something went wrong. Try again." }, 500, headers); }

  // Keep the attempts table small.
  await db.from("admin_login_attempts").delete().lt("created_at", new Date(Date.now() - 30 * 86400000).toISOString());

  return json({ token_hash: link!.properties.hashed_token, name: member!.name }, 200, headers);
});
