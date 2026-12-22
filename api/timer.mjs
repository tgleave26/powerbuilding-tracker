// Sends the rest-timer alert. Phones pause web apps when the screen locks, so
// the countdown for the alert runs here and arrives as a push notification.
import webpush from "web-push";
import { waitUntil } from "@vercel/functions";
import { createECDH } from "node:crypto";
import { VAPID_PUBLIC_KEY } from "../src/pushKey.mjs";

const MAX_SECONDS = 240;
const PUSH_HOSTS = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const { VITE_SUPABASE_URL: DB, VITE_SUPABASE_KEY: KEY, VAPID_PRIVATE_KEY: PRIVATE } = process.env;
const json = (body, status = 200) => Response.json(body, { status });
const db = (path, opts = {}) => fetch(`${DB}/rest/v1/${path}`, {
  ...opts, signal: AbortSignal.timeout(8000),
  headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...opts.headers },
});

// The newest timer id is kept in one row, so a stopped or restarted timer
// doesn't also send its old alert.
const setCurrent = (id) => db("workout_logs?on_conflict=log_key", {
  method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
  body: JSON.stringify({ log_key: "timer_state", weight: null, reps: id || null }),
});
async function isCurrent(id) {
  try {
    const rows = await (await db("workout_logs?select=reps&log_key=eq.timer_state")).json();
    return !Array.isArray(rows) || !rows.length || rows[0].reps === id;
  } catch { return true; }
}

function validSubscription(s) {
  try {
    const u = new URL(s.endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some(h => h.test(u.hostname)) && !!s.keys?.p256dh && !!s.keys?.auth;
  } catch { return false; }
}

async function sendLater({ id, seconds, subscription, test }) {
  await new Promise(r => setTimeout(r, seconds * 1000));
  if (!(await isCurrent(id))) return console.log("timer stopped or replaced, no alert sent");
  const payload = JSON.stringify(test
    ? { title: "Alerts are on", body: "Your rest timer will show up like this." }
    : { title: "Rest over", body: "Time for your next set." });
  try {
    const r = await webpush.sendNotification(subscription, payload, {
      TTL: 60, urgency: "high",
      vapidDetails: { subject: "https://powerbuilding-tracker-seven.vercel.app", publicKey: VAPID_PUBLIC_KEY, privateKey: PRIVATE },
    });
    console.log("alert sent", r.statusCode);
  } catch (e) { console.error("alert failed", e.statusCode, e.body || e.message); }
}

// Health check: is the private key set, and does it match the app's public key?
export function GET() {
  let ready = false;
  try {
    const ec = createECDH("prime256v1");
    ec.setPrivateKey(Buffer.from(PRIVATE, "base64url"));
    ready = ec.getPublicKey().toString("base64url") === VAPID_PUBLIC_KEY && !!DB && !!KEY;
  } catch { /* not configured */ }
  return json({ ready });
}

export async function POST(request) {
  let b;
  try { b = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  if (b?.cancel) { await setCurrent(null).catch(() => {}); return json({ ok: true }); }
  const seconds = Number(b?.seconds);
  if (typeof b?.id !== "string" || !b.id || b.id.length > 40 || !(seconds >= 1 && seconds <= MAX_SECONDS) || !validSubscription(b.subscription)) {
    return json({ error: "bad request" }, 400);
  }
  if (!PRIVATE) return json({ error: "alerts not set up" }, 503);
  const started = Date.now();
  await setCurrent(b.id).catch(() => {});
  const left = Math.max(0, seconds - (Date.now() - started) / 1000);
  waitUntil(sendLater({ id: b.id, seconds: left, subscription: b.subscription, test: !!b.test }));
  return json({ ok: true }, 202);
}
