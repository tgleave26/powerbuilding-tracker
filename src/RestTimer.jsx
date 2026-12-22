import { useState, useEffect, useRef } from "react";
import { loadJSON, saveJSON } from "./store.js";
import { VAPID_PUBLIC_KEY } from "./pushKey.mjs";

const STORE = "pb_timer";
const MAX = 240;
const PRESETS = [[60, "1 min"], [90, "90 sec"], [120, "2 min"], [180, "3 min"]];
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = () => Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function subscription() {
  if (!canPush() || Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription())
    || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() });
}

// One request at a time, in order, so a quick stop can't overtake its start.
let chain = Promise.resolve();
const post = (body) => (chain = chain.catch(() => {}).then(async () => {
  const res = await fetch("/api/timer", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`timer ${res.status}`);
}));

export default function RestTimer() {
  const [timer, setTimer] = useState(() => {
    const t = loadJSON(STORE, null);
    return t && t.endsAt > Date.now() ? t : null;
  });
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(null);
  const [alerts, setAlerts] = useState(() => canPush() && Notification.permission === "granted");
  const audio = useRef(null);

  const left = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;
  const over = !!timer && left === 0;

  // Counts from the clock, so it stays right after the phone has been locked.
  useEffect(() => {
    if (!timer) return;
    const tick = () => setNow(Date.now());
    const i = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", tick); };
  }, [timer]);

  useEffect(() => {
    if (!over) return;
    if (Date.now() - timer.endsAt < 3000) { beep(); navigator.vibrate?.([200, 100, 200]); }
    const t = setTimeout(() => setTimer(cur => (cur?.id === timer.id ? null : cur)), 60000);
    return () => clearTimeout(t);
  }, [over]);

  const beep = () => {
    const ctx = audio.current;
    if (!ctx) return;
    [0, 0.25, 0.5].forEach(at => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + 0.2);
    });
  };

  const scheduleAlert = async (id, seconds, test) => {
    try {
      const sub = await subscription();
      if (sub) await post({ id, seconds, subscription: sub.toJSON(), test });
      return !!sub;
    } catch (e) {
      console.warn("Alert not scheduled", e);
      setMessage(test ? "Couldn't send the test alert. Check your signal and try again." : "No alert this time. Keep the app open to hear the timer.");
      return false;
    }
  };

  const start = (seconds) => {
    // Browsers only allow sound that was set up during a tap.
    try { audio.current ||= new (window.AudioContext || window.webkitAudioContext)(); audio.current.resume(); } catch { /* no sound */ }
    const s = Math.min(seconds, MAX);
    const t = { id: newId(), endsAt: Date.now() + s * 1000 };
    setMessage(null); setNow(Date.now()); setTimer(t); saveJSON(STORE, t); setOpen(false);
    scheduleAlert(t.id, s);
  };
  const stop = () => {
    const wasRunning = timer && !over;
    setTimer(null); saveJSON(STORE, null); setOpen(false);
    if (wasRunning && alerts) post({ cancel: true }).catch(() => {});
  };

  const turnOn = async () => {
    setMessage(null);
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return setMessage("Alerts are blocked. Allow notifications for this app in your phone's settings.");
    setAlerts(true);
    if (!timer && await scheduleAlert(newId(), 5, true)) setMessage("Alerts are on. Lock your phone now: a test arrives in about 5 seconds.");
    else if (timer) setMessage("Alerts are on, starting with your next timer.");
  };

  const pill = { padding: "11px 0", borderRadius: 8, cursor: "pointer", fontWeight: 500, fontSize: 14, border: "1.5px solid var(--border)", background: "transparent", color: "var(--text-primary)" };
  const note = { fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 };

  return (
    <div style={{ position: "fixed", bottom: "calc(20px + env(safe-area-inset-bottom, 0px))", right: 20, zIndex: 998 }}>
      {(open || message) && (
        <div style={{ position: "absolute", bottom: 66, right: 0, background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 14, padding: "0.875rem", width: 230, boxShadow: "0 4px 20px rgba(0,0,0,0.2)", display: "flex", flexDirection: "column", gap: 8 }}>
          {open && (
            <>
              <div style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 500 }}>Rest timer</div>
              {timer && !over && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  <button style={pill} disabled={left >= MAX} onClick={() => start(left + 30)}>+30 sec</button>
                  <button style={pill} onClick={stop}>Stop</button>
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {PRESETS.map(([s, label]) => <button key={s} style={pill} onClick={() => start(s)}>{label}</button>)}
              </div>
              {canPush() ? (alerts
                ? <div style={note}>Alerts are on, even with your phone locked.</div>
                : <button onClick={turnOn} style={{ ...pill, background: "#378ADD", borderColor: "#378ADD", color: "#fff" }}>Turn on phone alerts</button>
              ) : isIOS() && !isInstalled() ? (
                <div style={note}>For alerts on iPhone: tap Share, then Add to Home Screen. Open the app from that icon and come back here.</div>
              ) : <div style={note}>This browser can't send alerts. Keep the app open to hear the timer.</div>}
            </>
          )}
          {message && <div role="status" style={note}>{message}{!open && <button onClick={() => setMessage(null)} style={{ background: "none", border: "none", color: "#378ADD", cursor: "pointer", fontSize: 12, padding: "0 0 0 6px" }}>OK</button>}</div>}
        </div>
      )}
      <button aria-label={over ? "Rest over" : timer ? `Rest timer, ${left} seconds left` : "Rest timer"}
        onClick={() => { if (over) return stop(); setMessage(null); setOpen(o => !o); }} style={{
          width: 60, height: 60, borderRadius: 30, cursor: "pointer", fontWeight: 500,
          background: over ? "#1D9E75" : timer ? "var(--bg-primary)" : "#378ADD",
          color: timer && !over ? "var(--text-primary)" : "#fff",
          border: timer && !over ? "2.5px solid #378ADD" : "none",
          boxShadow: "0 4px 14px rgba(0,0,0,0.25)", fontSize: timer && !over ? 15 : over ? 17 : 22,
        }}>
        {over ? "Go" : timer ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "⏱"}
      </button>
    </div>
  );
}
