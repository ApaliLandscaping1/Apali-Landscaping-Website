import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Public endpoint for the quote form on apalilandscaping.com.
// It validates the request, saves it, then texts and emails the owner.
// Deployed with verify_jwt = false (see supabase/config.toml): the form calls it without a key.

const NOTIFY_PHONE = "+14042135373";
const NOTIFY_EMAIL = "aidan@apalilandscaping.com";
const ALLOWED_ORIGINS = [
  "https://apalilandscaping.com",
  "https://www.apalilandscaping.com",
  "https://apalilandscaping1.github.io", // GitHub Pages
];
const SERVICES = [
  "A new garden",
  "Stone paths or patios",
  "Mowing and care",
  "Fall cleanup",
  "Something else",
];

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

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function normalPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d.startsWith("1")) return "+" + d;
  return null;
}
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sendText(body: string): Promise<boolean> {
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_FROM_NUMBER");
  if (!sid || !token || !from) { console.log("text skipped: Twilio secrets not set"); return false; }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${sid}:${token}`), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: NOTIFY_PHONE, From: from, Body: body }),
  });
  if (!res.ok) console.error("Twilio error", res.status, await res.text());
  return res.ok;
}

async function sendEmail(subject: string, html: string, replyTo?: string): Promise<boolean> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) { console.log("email skipped: RESEND_API_KEY not set"); return false; }
  const from = Deno.env.get("RESEND_FROM") || "Apali Website <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [NOTIFY_EMAIL], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) console.error("Resend error", res.status, await res.text());
  return res.ok;
}

Deno.serve(async (req) => {
  const headers = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405, headers);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Send the form as JSON." }, 400, headers); }

  // Honeypot: a hidden field people never fill in. Bots that fill it get a quiet success.
  if (clean(body.website, 200)) return json({ ok: true }, 200, headers);

  const service = clean(body.service, 80);
  const name = clean(body.name, 120);
  const emailRaw = clean(body.email, 200).toLowerCase();
  const phoneRaw = clean(body.phone, 30);
  const email = EMAIL_RE.test(emailRaw) ? emailRaw : null;
  const phone = phoneRaw ? normalPhone(phoneRaw) : null;

  if (!SERVICES.includes(service)) return json({ error: "Choose what you need help with." }, 400, headers);
  if (!name) return json({ error: "Add your name." }, 400, headers);
  if (!email && !phone) return json({ error: "Add an email or a phone number." }, 400, headers);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Light flood guard: at most 3 requests from the same contact in 10 minutes.
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  let q = db.from("quote_requests").select("id", { count: "exact", head: true }).gte("created_at", since);
  q = email ? q.eq("email", email) : q.eq("phone", phone!);
  const { count } = await q;
  if ((count ?? 0) >= 3) return json({ error: "We already have your request. We'll be in touch soon." }, 429, headers);

  const { data: row, error } = await db.from("quote_requests")
    .insert({ service, name, email, phone, source_page: clean(body.page, 300) || null })
    .select("id").single();
  if (error) { console.error("insert failed", error); return json({ error: "Something went wrong. Please call or text 404-213-5373." }, 500, headers); }

  const contact = [phone, email].filter(Boolean).join(" / ");
  const sms = `New Apali quote request\n${name}\n${service}\n${contact}`;
  const html = `<h2 style="font-family:Georgia,serif;color:#3a4936">New quote request</h2>
<p><b>Needs help with:</b> ${escapeHtml(service)}<br><b>Name:</b> ${escapeHtml(name)}<br>
${phone ? `<b>Phone:</b> <a href="tel:${phone}">${phone}</a><br>` : ""}
${email ? `<b>Email:</b> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a><br>` : ""}</p>
<p style="color:#546c4e">Sent from the quote form on apalilandscaping.com</p>`;

  const [textSent, emailSent] = await Promise.all([
    sendText(sms).catch((e) => { console.error(e); return false; }),
    sendEmail(`New quote request: ${name}, ${service}`, html, email ?? undefined).catch((e) => { console.error(e); return false; }),
  ]);
  await db.from("quote_requests").update({ text_sent: textSent, email_sent: emailSent }).eq("id", row.id);

  return json({ ok: true }, 200, headers);
});
