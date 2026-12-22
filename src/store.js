// Everything that talks to Supabase. Every save goes into a queue kept on the
// device first, so nothing is lost with no signal or if the app is closed.
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_KEY;
const QUEUE = "pb_pending";
const PAGE = 1000; // Supabase returns at most 1,000 rows per request

// Rows in workout_logs that hold app state rather than sets.
export const PLAN_KEY = "plan_state";
export const PREFS_KEY = "prefs_state";
const TIMER_KEY = "timer_state";
export const SETS_ONLY = `log_key=not.in.(${PLAN_KEY},${PREFS_KEY},${TIMER_KEY})`;

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
export function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { console.error(e); return false; }
}

export async function sb(path, { headers, timeout = 12000, ...opts } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`${URL_}/rest/v1/${path}`, {
      ...opts, signal: ctrl.signal,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...headers },
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } finally { clearTimeout(t); }
}

export async function sbAll(path) {
  const rows = [];
  for (;;) {
    const page = await sb(`${path}&order=id.asc&limit=${PAGE}&offset=${rows.length}`);
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function readState(key) {
  const rows = await sb(`workout_logs?select=reps&log_key=eq.${key}`);
  return rows?.[0]?.reps ? JSON.parse(rows[0].reps) : null;
}

// --- save queue ---
let pending = loadJSON(QUEUE, {});
let timer = null, busy = false, status = "saved";
const listeners = new Set();
const setStatus = (s) => { if (s !== status) { status = s; listeners.forEach(f => f(s)); } };
export const getSaveStatus = () => status;
export const onSaveStatus = (f) => { listeners.add(f); return () => listeners.delete(f); };

export const pendingSets = (cycle) => Object.fromEntries(
  Object.entries(pending).filter(([k, r]) => r.cycle === cycle && k !== PLAN_KEY && k !== PREFS_KEY));

export function save(key, row) {
  pending[key] = row;
  saveJSON(QUEUE, pending);
  if (status !== "offline") setStatus("saving");
  clearTimeout(timer);
  timer = setTimeout(flush, 600);
}
export function dropPending(key) { delete pending[key]; saveJSON(QUEUE, pending); }

export async function flush() {
  clearTimeout(timer);
  const batch = Object.entries(pending);
  if (!batch.length) return setStatus("saved");
  if (busy) { timer = setTimeout(flush, 600); return; }
  busy = true;
  try {
    const body = JSON.stringify(batch.map(([log_key, r]) => ({ log_key, weight: r.weight || null, reps: r.reps || null, cycle: r.cycle })));
    await sb("workout_logs?on_conflict=log_key", {
      method: "POST", body, keepalive: body.length < 60000,
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    });
    // Keep anything edited again while this save was in the air.
    batch.forEach(([k, r]) => { if (pending[k] === r) delete pending[k]; });
    saveJSON(QUEUE, pending);
    busy = false;
    if (Object.keys(pending).length) timer = setTimeout(flush, 300);
    else setStatus("saved");
  } catch (e) {
    console.warn("Save failed, will retry", e);
    busy = false;
    setStatus("offline");
    timer = setTimeout(flush, 15000);
  }
}

export function startSync() {
  const onVisible = () => { if (Object.keys(pending).length) flush(); };
  window.addEventListener("online", onVisible);
  document.addEventListener("visibilitychange", onVisible);
  if (Object.keys(pending).length) flush();
  return () => { window.removeEventListener("online", onVisible); document.removeEventListener("visibilitychange", onVisible); };
}
