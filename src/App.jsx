import { useState, useEffect, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { BACK_POOL, BACK_STAGES, WARMUP, getStage, stageExercises } from "./backPlan.js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;

const sb = async (path, opts = {}) => {
  const { headers: extraHeaders, prefer, ...restOpts } = opts;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer || "return=representation",
      ...extraHeaders,
    },
    ...restOpts,
  });
  if (!res.ok) throw new Error(await res.text());
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

const LIGHT = {
  "--bg-page": "#f9f9f8",
  "--bg-primary": "#ffffff",
  "--bg-secondary": "#f4f3f0",
  "--text-primary": "#1a1a1a",
  "--text-secondary": "#666660",
  "--text-tertiary": "#999994",
  "--border": "rgba(0,0,0,0.12)",
  "--border-strong": "rgba(0,0,0,0.22)",
};

const DARK = {
  "--bg-page": "#1a1a1a",
  "--bg-primary": "#242422",
  "--bg-secondary": "#2e2e2b",
  "--text-primary": "#f0f0ee",
  "--text-secondary": "#999994",
  "--text-tertiary": "#666660",
  "--border": "rgba(255,255,255,0.1)",
  "--border-strong": "rgba(255,255,255,0.18)",
};

function applyTheme(vars) {
  const root = document.documentElement;
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  document.body.style.background = vars["--bg-page"];
  document.body.style.color = vars["--text-primary"];
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const PROGRAM = {
  maxes: { squat: 365, bench: 315, deadlift: 405 },
  weeks: [
    { label: "Week 1", phase: "Hypertrophy",           squat: { heavy: [1,3,256], work: [3,8,228] }, bench: { heavy: [1,3,221], work: [3,8,196] }, deadlift: { heavy: [1,3,284], work: [3,5,253] } },
    { label: "Week 2", phase: "Strength-Hypertrophy",  squat: { heavy: [1,3,292], work: [3,6,265] }, bench: { heavy: [1,3,252], work: [3,6,227] }, deadlift: { heavy: [1,3,324], work: [3,4,294] } },
    { label: "Week 3", phase: "Strength-Hypertrophy",  squat: { heavy: [1,3,292], work: [3,6,265] }, bench: { heavy: [1,3,252], work: [3,6,227] }, deadlift: { heavy: [1,3,324], work: [3,4,294] } },
    { label: "Week 4", phase: "Strength-Hypertrophy",  squat: { heavy: [1,3,292], work: [3,6,265] }, bench: { heavy: [1,3,252], work: [3,6,227] }, deadlift: { heavy: [1,3,324], work: [3,4,294] } },
    { label: "Week 5", phase: "Strength/Peaking",      squat: { heavy: [1,2,319], work: [3,4,292] }, bench: { heavy: [1,2,274], work: [3,4,252] }, deadlift: { heavy: [1,2,354], work: [3,3,324] } },
    { label: "Week 6", phase: "Strength/Peaking",      squat: { heavy: [1,2,319], work: [3,4,292] }, bench: { heavy: [1,2,274], work: [3,4,252] }, deadlift: { heavy: [1,2,354], work: [3,3,324] } },
  ],
  days: [
    {
      id: "legs1", name: "Legs 1",
      exercises: [
        { id: "squat",            name: "Back Squat",       isMain: true, mainLift: "squat" },
        { id: "rdl",              name: "RDL",              sets: 3, rpe: true },
        { id: "leg_press_single", name: "Single Leg Press", sets: 3, rpe: true },
        { id: "leg_ext_l1",       name: "Leg Extension",    sets: 3, rpe: true },
        { id: "leg_curl_l1",      name: "Leg Curl",         sets: 3, rpe: true },
        { id: "hip_abductors",    name: "Hip Abductors",    sets: 3, rpe: true },
      ],
    },
    {
      id: "push1", name: "Push 1", focus: "Shoulder Focus",
      exercises: [
        { id: "bench",         name: "Flat Barbell Bench", isMain: true, mainLift: "bench" },
        { id: "ohp_p1",        name: "Overhead Press",     sets: 3, rpe: true },
        { id: "incline_db_p1", name: "Incline DB Press",   sets: 3, rpe: true },
        { id: "lat_raises_p1", name: "Lateral Raises",     sets: 3, rpe: true, repRange: "12–15" },
        { id: "face_pulls_p1", name: "Face Pulls",         sets: 3, rpe: true, repRange: "12–15" },
        { id: "crunches_p1",   name: "Weighted Crunches",  sets: 3, rpe: true },
      ],
    },
    {
      id: "pull1", name: "Pull 1",
      exercises: [
        { id: "deadlift",              name: "Deadlift",          isMain: true, mainLift: "deadlift" },
        { id: "weighted_pullups_pull1",name: "Weighted Pull-Ups", sets: 3, rpe: true },
        { id: "cable_row_pull1",       name: "Cable Row",         sets: 3, rpe: true, repRange: "6–8" },
        { id: "face_pulls_pull1",      name: "Face Pulls",        sets: 3, rpe: true, repRange: "12–15" },
        { id: "db_curl_pull1",         name: "DB Curl",           sets: 3, rpe: true },
        { id: "crunches_pull1",        name: "Weighted Crunches", sets: 3, rpe: true },
      ],
    },
    {
      id: "legs2", name: "Legs 2",
      exercises: [
        { id: "squat",       name: "Back Squat",    isMain: true, mainLift: "squat" },
        { id: "hack_squat",  name: "Hack Squat",    sets: 3, rpe: true },
        { id: "db_step_ups", name: "DB Step-Ups",   sets: 3, rpe: true },
        { id: "ghd",         name: "GHD",           sets: 3, rpe: true },
        { id: "leg_ext_l2",  name: "Leg Extension", sets: 3, rpe: true },
        { id: "calves",      name: "Calves",        sets: 3, rpe: true, repRange: "10–15" },
      ],
    },
    {
      id: "push2", name: "Push 2", focus: "Tricep Focus",
      exercises: [
        { id: "bench",          name: "Flat Barbell Bench",      isMain: true, mainLift: "bench" },
        { id: "cgbench_p2",     name: "Close Grip Bench",        sets: 3, rpe: true },
        { id: "pushdowns_p2",   name: "Cable Tricep Pushdowns",  sets: 3, rpe: true },
        { id: "skulls_p2",      name: "Skull Crushers",          sets: 3, rpe: true },
        { id: "incline_db_p2",  name: "Incline DB Press",        sets: 3, rpe: true },
        { id: "crunches_p2",    name: "Weighted Crunches",       sets: 3, rpe: true },
      ],
    },
    {
      id: "pull2", name: "Pull 2",
      exercises: [
        { id: "deadlift",              name: "Deadlift",           isMain: true, mainLift: "deadlift" },
        { id: "pendlay_pull2",         name: "Pendlay Row",        sets: 3, rpe: true, repRange: "6–8" },
        { id: "lat_pulldown_pull2",    name: "Lat Pulldown",       sets: 3, rpe: true },
        { id: "rope_hammer_pull2",     name: "Rope Hammer Curls",  sets: 3, rpe: true },
        { id: "incline_db_curl_pull2", name: "Incline DB Curl",    sets: 3, rpe: true },
        { id: "crunches_pull2",        name: "Weighted Crunches",  sets: 3, rpe: true },
      ],
    },
  ],
};

// 5-day rotating schedule — week N picks up where week N-1 left off
const getWeekDays = (weekIdx) => {
  const startIdx = (weekIdx * 5) % 6;
  return Array.from({ length: 5 }, (_, i) => PROGRAM.days[(startIdx + i) % 6]);
};

const PHASE_COLORS = {
  "Hypertrophy": "#378ADD",
  "Strength-Hypertrophy": "#1D9E75",
  "Strength/Peaking": "#D85A30",
};

const getRpe = (weekIdx, exId) => {
  const phase = weekIdx === 0 ? "hyp" : weekIdx <= 3 ? "bridge" : "peak";
  const isLight = exId.includes("raises") || exId.includes("abductor") || exId.includes("calves");
  return {
    hyp:    { default: "RPE 7",   light: "RPE 6"   },
    bridge: { default: "RPE 7.5", light: "RPE 7"   },
    peak:   { default: "RPE 8",   light: "RPE 7.5" },
  }[phase][isLight ? "light" : "default"];
};

const getRepRange = (ex, weekIdx) => {
  if (ex.repRange) return ex.repRange;
  if (weekIdx === 0) return "8–12";
  if (weekIdx <= 3) return "6–10";
  return "4–8";
};

// Pool of swappable exercises, organized by muscle group. IDs that match a
// PROGRAM default (e.g. "squat", "bench", "deadlift") preserve main-lift
// progression and analytics tracking when selected.
const EXERCISE_POOL = {
  Legs: [
    { id: "squat", name: "Back Squat", isMain: true, mainLift: "squat" },
    { id: "front_squat", name: "Front Squat", sets: 3, rpe: true },
    { id: "hack_squat", name: "Hack Squat", sets: 3, rpe: true },
    { id: "leg_press", name: "Leg Press", sets: 3, rpe: true },
    { id: "leg_press_single", name: "Single Leg Press", sets: 3, rpe: true },
    { id: "rdl", name: "RDL", sets: 3, rpe: true },
    { id: "leg_extension", name: "Leg Extension", sets: 3, rpe: true },
    { id: "leg_curl", name: "Leg Curl", sets: 3, rpe: true },
    { id: "hip_abductors", name: "Hip Abductors", sets: 3, rpe: true },
    { id: "db_step_ups", name: "DB Step-Ups", sets: 3, rpe: true },
    { id: "walking_lunges", name: "Walking Lunges", sets: 3, rpe: true },
    { id: "bulgarian_split_squat", name: "Bulgarian Split Squat", sets: 3, rpe: true },
    { id: "calves", name: "Calves", sets: 3, rpe: true, repRange: "10–15" },
    { id: "ghd", name: "GHD", sets: 3, rpe: true },
  ],
  Chest: [
    { id: "bench", name: "Flat Barbell Bench", isMain: true, mainLift: "bench" },
    { id: "incline_bench", name: "Incline Barbell Bench", sets: 3, rpe: true },
    { id: "cgbench", name: "Close Grip Bench", sets: 3, rpe: true },
    { id: "incline_db", name: "Incline DB Press", sets: 3, rpe: true },
    { id: "flat_db", name: "Flat DB Press", sets: 3, rpe: true },
    { id: "cable_fly", name: "Cable Fly", sets: 3, rpe: true, repRange: "12–15" },
    { id: "dips", name: "Dips", sets: 3, rpe: true },
    { id: "pushups", name: "Push-Ups", sets: 3, rpe: true },
  ],
  Shoulders: [
    { id: "ohp", name: "Overhead Press", sets: 3, rpe: true },
    { id: "db_shoulder_press", name: "DB Shoulder Press", sets: 3, rpe: true },
    { id: "arnold_press", name: "Arnold Press", sets: 3, rpe: true },
    { id: "lat_raises", name: "Lateral Raises", sets: 3, rpe: true, repRange: "12–15" },
    { id: "rear_delt_fly", name: "Rear Delt Fly", sets: 3, rpe: true, repRange: "12–15" },
    { id: "face_pulls", name: "Face Pulls", sets: 3, rpe: true, repRange: "12–15" },
  ],
  Back: [
    { id: "deadlift", name: "Deadlift", isMain: true, mainLift: "deadlift" },
    { id: "weighted_pullups", name: "Weighted Pull-Ups", sets: 3, rpe: true },
    { id: "chinups", name: "Chin-Ups", sets: 3, rpe: true },
    { id: "lat_pulldown", name: "Lat Pulldown", sets: 3, rpe: true },
    { id: "cable_row", name: "Cable Row", sets: 3, rpe: true, repRange: "6–8" },
    { id: "seated_row", name: "Seated Row", sets: 3, rpe: true, repRange: "6–8" },
    { id: "pendlay_row", name: "Pendlay Row", sets: 3, rpe: true, repRange: "6–8" },
    { id: "barbell_row", name: "Barbell Row", sets: 3, rpe: true, repRange: "6–8" },
    { id: "tbar_row", name: "T-Bar Row", sets: 3, rpe: true, repRange: "6–8" },
  ],
  Biceps: [
    { id: "db_curl", name: "DB Curl", sets: 3, rpe: true },
    { id: "barbell_curl", name: "Barbell Curl", sets: 3, rpe: true },
    { id: "incline_db_curl", name: "Incline DB Curl", sets: 3, rpe: true },
    { id: "rope_hammer_curl", name: "Rope Hammer Curls", sets: 3, rpe: true },
    { id: "preacher_curl", name: "Preacher Curl", sets: 3, rpe: true },
  ],
  Triceps: [
    { id: "skull_crushers", name: "Skull Crushers", sets: 3, rpe: true },
    { id: "tricep_pushdowns", name: "Cable Tricep Pushdowns", sets: 3, rpe: true },
    { id: "overhead_tricep_ext", name: "Overhead Tricep Extension", sets: 3, rpe: true },
  ],
  Core: [
    { id: "crunches", name: "Weighted Crunches", sets: 3, rpe: true },
    { id: "hanging_leg_raise", name: "Hanging Leg Raise", sets: 3, rpe: true },
    { id: "plank", name: "Plank", sets: 3, rpe: true, repRange: "30–60s" },
    { id: "cable_woodchopper", name: "Cable Woodchopper", sets: 3, rpe: true },
  ],
};

EXERCISE_POOL["Back Strength"] = BACK_POOL;

const EXERCISE_LIBRARY = Object.values(EXERCISE_POOL).flat();

const MUSCLE_GROUPS = Object.keys(EXERCISE_POOL);

function getFullPool(customExercises) {
  const pool = {};
  Object.entries(EXERCISE_POOL).forEach(([group, exs]) => { pool[group] = [...exs]; });
  customExercises.forEach(ex => {
    if (!pool[ex.muscleGroup]) pool[ex.muscleGroup] = [];
    pool[ex.muscleGroup].push(ex);
  });
  return pool;
}

function AddExerciseModal({ onClose, onAdd }) {
  const [name, setName] = useState("");
  const [group, setGroup] = useState(MUSCLE_GROUPS[0]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const id = `custom_${slug || "exercise"}_${Date.now().toString(36)}`;
    onAdd({ id, name: trimmed, muscleGroup: group, sets: 3, rpe: true });
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem" }}>
      <div style={{ background: "var(--bg-primary)", borderRadius: 16, padding: "1.25rem", width: "100%", maxWidth: 360, border: "0.5px solid var(--border)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
          <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)" }}>Add exercise to pool</div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>Exercise name</div>
        <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Cable Crossover"
          onKeyDown={e => { if (e.key === "Enter") save(); }}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 14, color: "var(--text-primary)", marginBottom: 12, boxSizing: "border-box" }} />
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>Muscle group</div>
        <select value={group} onChange={e => setGroup(e.target.value)}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 14, color: "var(--text-primary)", marginBottom: 16, boxSizing: "border-box" }}>
          {MUSCLE_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <button onClick={save} disabled={!name.trim()}
          style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: !name.trim() ? "var(--bg-secondary)" : "#378ADD", cursor: !name.trim() ? "not-allowed" : "pointer", fontSize: 14, color: !name.trim() ? "var(--text-tertiary)" : "#fff", fontWeight: 500 }}>
          Add to pool
        </button>
      </div>
    </div>
  );
}

function ExercisePicker({ current, pool, excludeIds = [], onSelect, onAddCustom, variant = "name", placeholder }) {
  const [showAdd, setShowAdd] = useState(false);
  const excludeSet = new Set(excludeIds);
  const flat = Object.values(pool).flat();
  const currentInPool = current && flat.some(x => x.id === current.id);

  const handleChange = (e) => {
    const v = e.target.value;
    if (v === "__custom__") { setShowAdd(true); return; }
    if (current && v === current.id) return;
    const ex = flat.find(x => x.id === v);
    if (ex) onSelect(ex);
  };

  const nameStyle = { fontWeight: 500, fontSize: 15, color: "var(--text-primary)", background: "transparent", border: "none", borderBottom: "1px dashed var(--border-strong)", padding: "0 14px 2px 0", cursor: "pointer", maxWidth: "100%" };
  const addStyle = { width: "100%", padding: "9px 0", borderRadius: 8, border: "0.5px dashed var(--border)", background: "transparent", cursor: "pointer", fontSize: 13, color: "var(--text-secondary)", textAlign: "center" };

  return (
    <>
      <select value={current ? current.id : ""} onChange={handleChange} style={variant === "name" ? nameStyle : addStyle}>
        {!current && <option value="" disabled>{placeholder || "Select exercise…"}</option>}
        {current && !currentInPool && <option value={current.id}>{current.name}</option>}
        {Object.entries(pool).map(([group, exs]) => {
          const options = exs.filter(ex => (current && ex.id === current.id) || !excludeSet.has(ex.id));
          if (options.length === 0) return null;
          return (
            <optgroup label={group} key={group}>
              {options.map(ex => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </optgroup>
          );
        })}
        <option value="__custom__">+ Add new exercise…</option>
      </select>
      {showAdd && (
        <AddExerciseModal
          onClose={() => setShowAdd(false)}
          onAdd={(ex) => { onAddCustom(ex); onSelect(ex); setShowAdd(false); }}
        />
      )}
    </>
  );
}

function FloatingTimer() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (running && remaining > 0) {
      ref.current = setInterval(() => setRemaining(r => r - 1), 1000);
    } else {
      clearInterval(ref.current);
      if (remaining === 0 && running) setRunning(false);
    }
    return () => clearInterval(ref.current);
  }, [running, remaining]);

  const start = (s) => { setSelected(s); setRemaining(s); setRunning(true); setOpen(false); };
  const cancel = () => { setRunning(false); setRemaining(0); setSelected(null); };
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const isActive = running || (selected && remaining === 0);

  return (
    <div style={{ position: "fixed", bottom: 20, right: 20, zIndex: 998 }}>
      {open && (
        <div style={{ position: "absolute", bottom: 66, right: 0, background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 14, padding: "0.75rem", width: 150, boxShadow: "0 4px 20px rgba(0,0,0,0.2)" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 8, fontWeight: 500 }}>Rest Timer</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[90, 180].map(s => (
              <button key={s} onClick={() => start(s)} style={{
                padding: "8px 0", borderRadius: 8, cursor: "pointer", fontWeight: 500, fontSize: 13,
                border: `1.5px solid ${selected === s ? "#378ADD" : "var(--border)"}`,
                background: selected === s ? "#E6F1FB" : "transparent",
                color: selected === s ? "#185FA5" : "var(--text-primary)",
              }}>
                {s === 90 ? "90s" : "3 min"}
              </button>
            ))}
            {(running || selected) && (
              <button onClick={cancel} style={{ padding: "6px 0", borderRadius: 8, border: "none", background: "transparent", cursor: "pointer", fontSize: 12, color: "var(--text-secondary)" }}>
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
      <button onClick={() => setOpen(o => !o)} style={{
        width: 56, height: 56, borderRadius: 28, cursor: "pointer",
        background: isActive ? "var(--bg-primary)" : "#378ADD",
        color: isActive ? (remaining === 0 ? "#1D9E75" : "var(--text-primary)") : "#fff",
        boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
        display: "flex", alignItems: "center", justifyContent: "center",
        border: isActive ? "2.5px solid #378ADD" : "none",
        fontSize: isActive ? 14 : 22, fontWeight: 500,
      }}>
        {isActive ? `${mins}:${String(secs).padStart(2, "0")}` : "⏱"}
      </button>
    </div>
  );
}

// Bodyweight work (holds, bridges) counts as logged with reps alone.
const isLogged = (ex, set) => !!(set?.reps && (set.weight || ex.bodyweight));

function SetRow({ setNum, set, onUpdate, suggested, prev, ex }) {
  const done = isLogged(ex, set);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 72px", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: "0.5px solid var(--border)" }}>
      <span style={{ fontSize: 12, color: "var(--text-secondary)", textAlign: "center" }}>{setNum}</span>
      <div>
        <input type="number" inputMode="decimal" placeholder={suggested || (ex.bodyweight ? "optional" : "lbs")} value={set.weight || ""}
          onChange={e => onUpdate({ ...set, weight: e.target.value })}
          style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 14, color: "var(--text-primary)" }} />
        {prev && <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>Prev: {prev} lbs</div>}
      </div>
      <input type="number" inputMode="numeric" placeholder={ex.unit || "reps"} value={set.reps || ""}
        onChange={e => onUpdate({ ...set, reps: e.target.value })}
        style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 14, color: "var(--text-primary)" }} />
      <span style={{ fontSize: 11, textAlign: "center", color: done ? "#1D9E75" : "var(--text-tertiary)" }}>
        {done ? "✓" : "–"}
      </span>
    </div>
  );
}

function ExerciseCard({ ex, weekIdx, dayId, logs, onLog, pool, excludeIds, onSwap, onAddCustom, isExtra, onRemove }) {
  const wk = PROGRAM.weeks[weekIdx];
  const isMain = !!ex.isMain;
  const md = isMain ? wk[ex.mainLift] : null;
  const [extra, setExtra] = useState(0);

  const key = (type, i) => `${dayId}_${ex.id}_${type}_${i}`;
  const get = (type, i) => logs[key(type, i)] || {};
  const set = (type, i, val) => onLog(key(type, i), val);
  const prev = (type, i) => {
    const suffix = `_${ex.id}_${type}_${i}`;
    let bestWeight = null;
    let bestWeek = -1;
    Object.entries(logs).forEach(([k, v]) => {
      if (!v?.weight) return;
      if (!k.endsWith(suffix)) return;
      if (k.startsWith(dayId + "_")) return; // skip current session
      const m = k.match(/_w(\d+)_/);
      if (!m) return;
      const w = parseInt(m[1]);
      if (w > bestWeek) { bestWeek = w; bestWeight = v.weight; }
    });
    return bestWeight;
  };

  const workSets = isMain ? md.work[0] + extra : (ex.sets || 3) + extra;

  return (
    <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "1rem 1.25rem", marginBottom: "0.75rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <ExercisePicker current={ex} pool={pool} excludeIds={excludeIds} onSelect={onSwap} onAddCustom={onAddCustom} variant="name" />
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            {isMain
              ? `Heavy: ${md.heavy[0]}×${md.heavy[1]} @ ${md.heavy[2]} lbs · Back-off: ${md.work[0]}×${md.work[1]} @ ${md.work[2]} lbs`
              : ex.target || `${ex.sets || 3} sets · ${getRepRange(ex, weekIdx)} reps · ${getRpe(weekIdx, ex.id)}`}
          </div>
          {ex.note && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 3 }}>{ex.note}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, marginLeft: 8, flexShrink: 0 }}>
          {isMain && (
            <span style={{ fontSize: 11, background: "#E6F1FB", color: "#185FA5", padding: "3px 10px", borderRadius: 20, fontWeight: 500 }}>Main Lift</span>
          )}
          {isExtra && (
            <button onClick={onRemove} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 11, padding: 0 }}>
              Remove
            </button>
          )}
        </div>
      </div>

      {isMain && (
        <>
          <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)", margin: "8px 0 6px" }}>Heavy Set</div>
          <div style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 72px", gap: 8, marginBottom: 4 }}>
            {["#", "Weight (lbs)", "Reps", ""].map((h, i) => (
              <span key={i} style={{ fontSize: 11, color: "var(--text-tertiary)", textAlign: i === 3 ? "center" : "left" }}>{h}</span>
            ))}
          </div>
          <SetRow ex={ex} setNum="H" set={get("heavy", 0)} onUpdate={v => set("heavy", 0, v)} suggested={md.heavy[2]} prev={prev("heavy", 0)} />
          <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)", margin: "10px 0 6px" }}>Working Sets</div>
        </>
      )}

      {!isMain && (
        <div style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 72px", gap: 8, marginBottom: 4 }}>
          {["#", "Weight (lbs)", ex.unit ? ex.unit[0].toUpperCase() + ex.unit.slice(1) : "Reps", ""].map((h, i) => (
            <span key={i} style={{ fontSize: 11, color: "var(--text-tertiary)", textAlign: i === 3 ? "center" : "left" }}>{h}</span>
          ))}
        </div>
      )}

      {Array.from({ length: workSets }).map((_, i) => (
        <SetRow key={i} ex={ex} setNum={i + 1} set={get("work", i)} onUpdate={v => set("work", i, v)}
          suggested={isMain ? md.work[2] : ex.suggested} prev={prev("work", i)} />
      ))}

      <button onClick={() => setExtra(e => e + 1)}
        style={{ marginTop: 10, width: "100%", padding: "7px 0", borderRadius: 8, border: "0.5px dashed var(--border)", background: "transparent", cursor: "pointer", fontSize: 13, color: "var(--text-secondary)" }}>
        + Add set
      </button>
    </div>
  );
}

function buildWorkoutSummary(meta, dayId, exercises, logs) {
  const date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const lines = [];
  lines.push(`Powerbuilding — ${meta.weekLabel} — ${meta.dayName}${meta.focus ? ` (${meta.focus})` : ""}`);
  lines.push(`Phase: ${meta.phase}`);
  lines.push(`Date: ${date}`);
  lines.push("");

  exercises.forEach(ex => {
    const sets = [];

    if (ex.isMain) {
      const heavy = logs[`${dayId}_${ex.id}_heavy_0`];
      if (heavy?.weight && heavy?.reps) {
        sets.push(`- Heavy set: ${heavy.weight} lbs × ${heavy.reps} reps`);
      }
    }

    let setNum = 1;
    for (let i = 0; i < 15; i++) {
      const s = logs[`${dayId}_${ex.id}_work_${i}`];
      if (isLogged(ex, s)) {
        sets.push(`- Set ${setNum}: ${s.weight ? `${s.weight} lbs × ` : ""}${s.reps} ${ex.unit || "reps"}`);
        setNum++;
      }
    }

    if (sets.length === 0) return; // skip exercises with no logged sets

    lines.push(ex.name);
    sets.forEach(s => lines.push(s));
    lines.push("");
  });

  return lines.join("\n").trimEnd();
}

function countLoggedSets(dayId, exercises, logs) {
  let n = 0;
  exercises.forEach(ex => {
    if (ex.isMain) {
      const h = logs[`${dayId}_${ex.id}_heavy_0`];
      if (h?.weight && h?.reps) n++;
    }
    for (let i = 0; i < 15; i++) {
      const s = logs[`${dayId}_${ex.id}_work_${i}`];
      if (isLogged(ex, s)) n++;
    }
  });
  return n;
}

function CompleteWorkoutModal({ meta, dayId, exercises, logs, onClose }) {
  const [copied, setCopied] = useState(false);
  const summary = buildWorkoutSummary(meta, dayId, exercises, logs);
  const setsLogged = countLoggedSets(dayId, exercises, logs);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) { console.error(e); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999, padding: "1rem" }}>
      <div style={{ background: "var(--bg-primary)", borderRadius: 16, padding: "1.25rem", width: "100%", maxWidth: 460, maxHeight: "90vh", display: "flex", flexDirection: "column", border: "0.5px solid var(--border)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <div>
            <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)" }}>Workout complete</div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              {setsLogged} set{setsLogged === 1 ? "" : "s"} logged · {meta.dayName}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>

        <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>Preview</div>
        <textarea readOnly value={summary}
          style={{ flex: 1, minHeight: 200, padding: "10px 12px", borderRadius: 10, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 12, lineHeight: 1.5, color: "var(--text-primary)", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", resize: "vertical", marginBottom: "0.75rem" }} />

        {setsLogged === 0 && (
          <div style={{ background: "#FFF8E6", border: "0.5px solid #FAC775", borderRadius: 8, padding: "0.5rem 0.75rem", fontSize: 12, color: "#854F0B", marginBottom: "0.75rem" }}>
            No sets logged yet — log some sets first, then complete the workout.
          </div>
        )}

        <button onClick={copy} disabled={setsLogged === 0}
          style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "none", background: setsLogged === 0 ? "var(--bg-secondary)" : "#378ADD", cursor: setsLogged === 0 ? "not-allowed" : "pointer", fontSize: 14, color: setsLogged === 0 ? "var(--text-tertiary)" : "#fff", fontWeight: 500 }}>
          {copied ? "Copied!" : "Copy summary"}
        </button>
      </div>
    </div>
  );
}

function BackPlanCard({ stage, startedAt, onChange }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState({});
  const idx = BACK_STAGES.indexOf(stage);
  const next = BACK_STAGES[idx + 1];
  const prevStage = BACK_STAGES[idx - 1];
  const daysIn = Math.max(0, Math.floor((Date.now() - startedAt) / 86400000));
  const longEnough = daysIn >= stage.minDays;
  const canAdvance = longEnough && stage.criteria.every((_, i) => checked[i]);
  const small = { fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 };
  const heading = { fontSize: 13, fontWeight: 500, color: "var(--text-primary)", margin: "12px 0 4px" };

  return (
    <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "0.875rem 1rem", marginBottom: "1.25rem" }}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", gap: 12 }}>
        <span>
          <span style={{ display: "block", fontSize: 15, fontWeight: 500, color: "var(--text-primary)" }}>Back plan: {stage.name}</span>
          <span style={{ display: "block", ...small }}>{stage.summary}</span>
        </span>
        <span style={{ ...small, whiteSpace: "nowrap" }}>Day {daysIn + 1} {open ? "▴" : "▾"}</span>
      </button>

      <div style={heading}>Warm up first</div>
      <ul style={{ ...small, paddingLeft: 18 }}>{WARMUP.map(w => <li key={w}>{w}</li>)}</ul>

      {open && (
        <>
          {stage.offDays && (<><div style={heading}>On rest days too</div><div style={small}>{stage.offDays}</div></>)}
          <div style={heading}>Rules</div>
          <ul style={{ ...small, paddingLeft: 18 }}>
            <li>Keep pain at 2 out of 10 or less, and back to normal the next morning.</li>
            <li>Add reps first, then about 5% weight.</li>
            <li>If something pops and hurts, stop and get it checked.</li>
            <li>See a doctor for pain down a leg, or leg numbness, tingling or weakness.</li>
            <li>Go to the ER for bladder or bowel trouble, groin numbness, or severe or worsening leg weakness.</li>
          </ul>

          {next && (
            <>
              <div style={heading}>Before moving to {next.name}</div>
              {stage.minDays > 0 && (
                <div style={small}>{longEnough ? "✓ " : ""}At least {stage.minDays / 7} weeks in this stage{longEnough ? "" : ` (${stage.minDays - daysIn} days to go)`}</div>
              )}
              {stage.criteria.map((c, i) => (
                <label key={c} style={{ ...small, display: "flex", gap: 8, alignItems: "flex-start", padding: "4px 0", cursor: "pointer" }}>
                  <input type="checkbox" checked={!!checked[i]} onChange={e => setChecked(p => ({ ...p, [i]: e.target.checked }))} style={{ marginTop: 4 }} />
                  <span>{c}</span>
                </label>
              ))}
              <button disabled={!canAdvance} onClick={() => onChange(next.id)}
                style={{ marginTop: 8, width: "100%", padding: "11px 0", borderRadius: 10, border: "none", fontSize: 14, fontWeight: 500, cursor: canAdvance ? "pointer" : "not-allowed", background: canAdvance ? "#378ADD" : "var(--bg-secondary)", color: canAdvance ? "#fff" : "var(--text-tertiary)" }}>
                Move to {next.name}
              </button>
            </>
          )}
          {prevStage && (
            <button onClick={() => onChange(prevStage.id)}
              style={{ marginTop: 8, width: "100%", padding: "10px 0", borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", fontSize: 14, cursor: "pointer", color: "var(--text-primary)" }}>
              Flared up? Go back to {prevStage.name}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// Which stage a given day should show. Days logged before the plan started keep
// their original exercises, and days logged during it keep the stage they used,
// so changing stage never hides sets you've already logged.
function stageIdForDay(dayId, backPlan, logs) {
  if (backPlan.days[dayId]) return backPlan.days[dayId];
  const logged = Object.entries(logs).filter(([k, v]) => k.startsWith(`${dayId}_`) && (v?.weight || v?.reps));
  if (logged.length === 0) return backPlan.stage;
  const usedPlan = logged.some(([k]) => BACK_POOL.some(e => k.startsWith(`${dayId}_${e.id}_`)));
  return usedPlan ? backPlan.stage : "off";
}

function WorkoutView({ backPlan, onStageChange, onDayStage, onBack, onAnalytics, onSettings, logs, onLog, theme, toggleTheme, cycle }) {
  const [weekIdx, setWeekIdx] = useState(() => {
    const saved = parseInt(localStorage.getItem("pb_weekIdx"));
    return isNaN(saved) ? 0 : Math.min(saved, PROGRAM.weeks.length - 1);
  });
  const [daySlot, setDaySlot] = useState(() => {
    const saved = parseInt(localStorage.getItem("pb_daySlot"));
    return isNaN(saved) ? 0 : Math.min(saved, 4);
  });

  useEffect(() => { localStorage.setItem("pb_weekIdx", weekIdx); }, [weekIdx]);
  useEffect(() => { localStorage.setItem("pb_daySlot", daySlot); }, [daySlot]);
  const [completeOpen, setCompleteOpen] = useState(false);

  const [customExercises, setCustomExercises] = useState(() => loadJSON("pb_customExercises", []));
  const [swaps, setSwaps] = useState(() => loadJSON("pb_swaps", {}));
  const [extraExercises, setExtraExercises] = useState(() => loadJSON("pb_extraExercises", {}));

  useEffect(() => { localStorage.setItem("pb_customExercises", JSON.stringify(customExercises)); }, [customExercises]);
  useEffect(() => { localStorage.setItem("pb_swaps", JSON.stringify(swaps)); }, [swaps]);
  useEffect(() => { localStorage.setItem("pb_extraExercises", JSON.stringify(extraExercises)); }, [extraExercises]);

  const week = PROGRAM.weeks[weekIdx];
  const weekDays = getWeekDays(weekIdx);
  const day = weekDays[daySlot];
  // Cycle 1 keeps the original, unprefixed key format for backward compatibility;
  // later cycles get a prefix so their keys never collide with earlier cycles.
  const dayId = cycle > 1 ? `c${cycle}_${day.id}_w${weekIdx}` : `${day.id}_w${weekIdx}`;

  const pool = getFullPool(customExercises);
  const stageId = stageIdForDay(dayId, backPlan, logs);
  const stage = getStage(stageId);
  const planned = stageExercises(stage, day, EXERCISE_LIBRARY);
  const daySwaps = swaps[dayId] || {};
  const dayExtras = extraExercises[dayId] || [];
  const baseExercises = planned.map(ex => daySwaps[ex.id] || ex);
  const allExercises = [...baseExercises, ...dayExtras];
  const loggedCount = countLoggedSets(dayId, allExercises, logs);

  const handleLog = (key, val) => {
    if (backPlan.days[dayId] !== stageId) onDayStage(dayId, stageId);
    onLog(key, val);
  };
  const handleAddCustom = (ex) => {
    setCustomExercises(prev => prev.some(e => e.id === ex.id) ? prev : [...prev, ex]);
  };
  const handleSwap = (origId, newEx) => {
    setSwaps(prev => ({ ...prev, [dayId]: { ...(prev[dayId] || {}), [origId]: newEx } }));
  };
  const handleSwapExtra = (slotId, newEx) => {
    setExtraExercises(prev => ({ ...prev, [dayId]: (prev[dayId] || []).map(e => e.slotId === slotId ? { ...newEx, slotId } : e) }));
  };
  const handleAddExtra = (newEx) => {
    const slotId = `extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setExtraExercises(prev => ({ ...prev, [dayId]: [...(prev[dayId] || []), { ...newEx, slotId }] }));
  };
  const handleRemoveExtra = (slotId) => {
    setExtraExercises(prev => ({ ...prev, [dayId]: (prev[dayId] || []).filter(e => e.slotId !== slotId) }));
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.5rem" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>Powerbuilding</div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{week.label} · {week.phase}</div>
        </div>
        <button onClick={toggleTheme} title="Toggle theme"
          style={{ padding: "8px 10px", borderRadius: 10, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", cursor: "pointer", fontSize: 16, lineHeight: 1 }}>
          {theme === "light" ? "🌙" : "☀️"}
        </button>
        <button onClick={onAnalytics} style={{ padding: "8px 10px", borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", cursor: "pointer", fontSize: 16, lineHeight: 1 }} title="Analytics">
          📊
        </button>
        <button onClick={onSettings} style={{ padding: "8px 10px", borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", cursor: "pointer", fontSize: 16, lineHeight: 1 }} title="Program settings">
          ⚙️
        </button>
      </div>

      {/* Week selector */}
      <div style={{ display: "flex", gap: 8, marginBottom: "1rem", overflowX: "auto", paddingBottom: 4 }}>
        {PROGRAM.weeks.map((wk, i) => (
          <button key={i} onClick={() => { setWeekIdx(i); setDaySlot(0); }} style={{
            flexShrink: 0, padding: "6px 14px", borderRadius: 20, cursor: "pointer", fontSize: 13,
            fontWeight: weekIdx === i ? 500 : 400,
            border: `1.5px solid ${weekIdx === i ? PHASE_COLORS[wk.phase] : "var(--border)"}`,
            background: weekIdx === i ? "var(--bg-secondary)" : "transparent",
            color: weekIdx === i ? PHASE_COLORS[wk.phase] : "var(--text-secondary)",
          }}>W{i + 1}</button>
        ))}
      </div>

      {/* Day selector — shows 5 rotating days for this week */}
      <div style={{ display: "flex", gap: 8, marginBottom: "1.5rem", overflowX: "auto", paddingBottom: 4 }}>
        {weekDays.map((d, i) => (
          <button key={i} onClick={() => setDaySlot(i)} style={{
            flexShrink: 0, padding: "8px 14px", borderRadius: 10, cursor: "pointer", fontSize: 13,
            fontWeight: daySlot === i ? 500 : 400,
            border: `1.5px solid ${daySlot === i ? "#378ADD" : "var(--border)"}`,
            background: daySlot === i ? "#E6F1FB" : "transparent",
            color: daySlot === i ? "#185FA5" : "var(--text-secondary)",
          }}>
            {d.name}
          </button>
        ))}
      </div>

      <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.75rem 1rem", marginBottom: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)" }}>{day.name}</div>
          {day.focus && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{day.focus}</div>}
        </div>
        <span style={{ fontSize: 11, padding: "4px 12px", borderRadius: 20, fontWeight: 500, background: PHASE_COLORS[week.phase] + "22", color: PHASE_COLORS[week.phase] }}>
          {week.phase}
        </span>
      </div>

      {getStage(backPlan.stage) && (
        <BackPlanCard key={backPlan.stage} stage={getStage(backPlan.stage)} startedAt={backPlan.startedAt} onChange={onStageChange} />
      )}
      {stageId !== backPlan.stage && (
        <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: "0.75rem" }}>
          Already logged. Showing the exercises you used that day.
        </div>
      )}

      {planned.map(origEx => {
        const ex = daySwaps[origEx.id] || origEx;
        const excludeIds = allExercises.filter(e => e.id !== ex.id).map(e => e.id);
        return (
          <ExerciseCard key={`${origEx.id}-${weekIdx}-${daySlot}-${stageId}`} ex={ex} weekIdx={weekIdx}
            dayId={dayId} logs={logs} onLog={handleLog} pool={pool} excludeIds={excludeIds}
            onSwap={newEx => handleSwap(origEx.id, newEx)} onAddCustom={handleAddCustom} />
        );
      })}

      {dayExtras.map(ex => {
        const excludeIds = allExercises.filter(e => e.id !== ex.id).map(e => e.id);
        return (
          <ExerciseCard key={`${ex.slotId}-${weekIdx}-${daySlot}`} ex={ex} weekIdx={weekIdx}
            dayId={dayId} logs={logs} onLog={handleLog} pool={pool} excludeIds={excludeIds}
            onSwap={newEx => handleSwapExtra(ex.slotId, newEx)} onAddCustom={handleAddCustom}
            isExtra onRemove={() => handleRemoveExtra(ex.slotId)} />
        );
      })}

      <ExercisePicker current={null} pool={pool} excludeIds={allExercises.map(e => e.id)}
        onSelect={handleAddExtra} onAddCustom={handleAddCustom} variant="add"
        placeholder="+ Add exercise to workout" />

      <button onClick={() => setCompleteOpen(true)} disabled={loggedCount === 0}
        style={{
          marginTop: "0.75rem", marginBottom: "1.5rem", width: "100%", padding: "14px 0", borderRadius: 12,
          border: "none", cursor: loggedCount === 0 ? "not-allowed" : "pointer",
          background: loggedCount === 0 ? "var(--bg-secondary)" : "#1D9E75",
          color: loggedCount === 0 ? "var(--text-tertiary)" : "#fff",
          fontSize: 15, fontWeight: 500,
        }}>
        {loggedCount === 0 ? "Log a set to complete workout" : `✓ Complete Workout`}
      </button>

      {completeOpen && (
        <CompleteWorkoutModal
          meta={{ dayName: day.name, focus: day.focus, weekLabel: week.label, phase: week.phase }}
          dayId={dayId} exercises={allExercises} logs={logs} onClose={() => setCompleteOpen(false)} />
      )}
    </div>
  );
}

function AnalyticsView({ onBack, logs, cycle = 1, heading = "Analytics", allTime = false }) {
  const lifts = ["squat", "bench", "deadlift"];
  const backLifts = [
    { name: "Hinge", ids: ["kb_dl", "trap_bar_pull", "return_dl"], color: "#1D9E75" },
    { name: "Back Extension", ids: ["back_extension"], color: "#378ADD" },
    { name: "Suitcase Carry", ids: ["suitcase"], color: "#D85A30" },
  ];
  const labels = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };
  const colors = { squat: "#378ADD", bench: "#D85A30", deadlift: "#1D9E75" };
  const prefix = cycle > 1 ? `c${cycle}_` : "";

  // allTime pulls every cycle's logs straight from Supabase so the chart runs
  // across real calendar dates instead of per-cycle week numbers, which would
  // otherwise overlap (every cycle has its own W1..W6).
  const [historyRows, setHistoryRows] = useState(null);
  useEffect(() => {
    if (!allTime) return;
    (async () => {
      try {
        const rows = await sb("workout_logs?select=log_key,weight,logged_at&order=logged_at.asc", { method: "GET" });
        setHistoryRows(rows || []);
      } catch (e) { console.error(e); setHistoryRows([]); }
    })();
  }, [allTime]);

  // Matches only the exact main-lift exercise (e.g. "squat"), not a compound
  // exercise whose id happens to contain the lift name as a sub-token (e.g.
  // "hack_squat", "front_squat", "incline_bench").
  const liftOf = (key) => lifts.find(l => new RegExp(`w\\d+_${l}_(?:heavy|work)_\\d+$`).test(key));
  // Parses a bare "YYYY-MM-DD" as a local date — new Date(string) would read
  // it as UTC midnight and can display the wrong day depending on timezone.
  const localDate = (d) => { const [y, m, day] = d.split("-").map(Number); return new Date(y, m - 1, day); };

  const chartData = allTime
    ? (() => {
        if (!historyRows) return [];
        const byDate = {};
        historyRows.forEach(r => {
          if (!r.weight) return;
          const lift = liftOf(r.log_key);
          if (!lift) return;
          const date = r.logged_at.slice(0, 10);
          const w = parseFloat(r.weight);
          if (!byDate[date]) byDate[date] = { date };
          if (!byDate[date][lift] || w > byDate[date][lift]) byDate[date][lift] = w;
        });
        return Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));
      })()
    : PROGRAM.weeks.map((_, wi) => {
        const row = { week: `W${wi + 1}` };
        lifts.forEach(lift => {
          let best = null;
          PROGRAM.days.forEach(day => {
            const ex = day.exercises.find(e => e.mainLift === lift);
            if (!ex) return;
            ["heavy", "work"].forEach(type => {
              for (let i = 0; i < 10; i++) {
                const val = logs[`${prefix}${day.id}_w${wi}_${ex.id}_${type}_${i}`];
                if (val?.weight) {
                  const w = parseFloat(val.weight);
                  if (!best || w > best) best = w;
                }
              }
            });
          });
          if (best) row[lift] = best;
        });
        return row;
      });

  const backByDate = {};
  if (allTime) (historyRows || []).forEach(r => {
    if (!r.weight) return;
    const lift = backLifts.find(l => l.ids.some(id => new RegExp(`w\\d+_${id}_work_\\d+$`).test(r.log_key)));
    if (!lift) return;
    const date = r.logged_at.slice(0, 10);
    const row = backByDate[date] || (backByDate[date] = { date });
    row[lift.name] = Math.max(row[lift.name] || 0, parseFloat(r.weight));
  });
  const backData = Object.values(backByDate).sort((a, b) => a.date.localeCompare(b.date));

  const prs = {};
  lifts.forEach(lift => {
    let pr = PROGRAM.maxes[lift];
    Object.entries(logs).forEach(([k, v]) => {
      if (liftOf(k) === lift && v?.weight && parseFloat(v.weight) > pr) pr = parseFloat(v.weight);
    });
    prs[lift] = pr;
  });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22 }}>←</button>
        <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>{heading}</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: "1.5rem" }}>
        {lifts.map(lift => (
          <div key={lift} style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.875rem", textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>{labels[lift]}</div>
            <div style={{ fontSize: 22, fontWeight: 500, color: colors[lift] }}>{prs[lift]}</div>
            <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>lbs</div>
            {prs[lift] > PROGRAM.maxes[lift] && (
              <div style={{ fontSize: 11, color: "#1D9E75", fontWeight: 500, marginTop: 4 }}>🏆 New PR!</div>
            )}
          </div>
        ))}
      </div>

      <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "1rem 1.25rem", marginBottom: "1.25rem" }}>
        <div style={{ fontWeight: 500, fontSize: 14, marginBottom: "1rem", color: "var(--text-primary)" }}>
          {allTime ? "Top weight logged over time" : "Top weight logged per week"}
        </div>
        {allTime && !historyRows ? (
          <div style={{ fontSize: 13, color: "var(--text-secondary)", padding: "1rem 0" }}>Loading…</div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey={allTime ? "date" : "week"} tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                tickFormatter={allTime ? (d) => localDate(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : undefined} />
              <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
              <Tooltip contentStyle={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 8, fontSize: 13 }}
                labelFormatter={allTime ? (d) => localDate(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : undefined} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {lifts.map(lift => (
                <Line key={lift} type="monotone" dataKey={lift} name={labels[lift]} stroke={colors[lift]} strokeWidth={2} dot={{ r: 4 }} connectNulls />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {allTime && (
        <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "1rem 1.25rem", marginBottom: "1.25rem" }}>
          <div style={{ fontWeight: 500, fontSize: 14, marginBottom: "1rem", color: "var(--text-primary)" }}>Back strength over time (lbs)</div>
          {backData.length === 0 ? (
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Fills in once you log weighted carries, back extensions or light pulls.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={backData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} tickFormatter={(d) => localDate(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                <Tooltip contentStyle={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 8, fontSize: 13 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {backLifts.map(l => <Line key={l.name} type="monotone" dataKey={l.name} stroke={l.color} strokeWidth={2} dot={{ r: 4 }} connectNulls />)}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}

      <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.875rem 1rem" }}>
        <div style={{ fontWeight: 500, fontSize: 13, marginBottom: 8, color: "var(--text-primary)" }}>Starting maxes</div>
        {lifts.map(lift => (
          <div key={lift} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "0.5px solid var(--border)", fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>{labels[lift]}</span>
            <span style={{ fontWeight: 500, color: "var(--text-primary)" }}>{PROGRAM.maxes[lift]} lbs</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsView({ backPlan, onStageChange, cycle, onBack, onStartNewCycle, onHistory }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22 }}>←</button>
        <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>Program</div>
      </div>

      <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.875rem 1rem", marginBottom: "1.5rem" }}>
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Current cycle</div>
        <div style={{ fontSize: 20, fontWeight: 500, color: "var(--text-primary)", marginTop: 2 }}>Cycle {cycle}</div>
      </div>

      <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.875rem 1rem", marginBottom: "1.5rem" }}>
        <label htmlFor="back-stage" style={{ fontSize: 12, color: "var(--text-secondary)" }}>Back plan stage</label>
        <select id="back-stage" value={backPlan.stage} onChange={e => onStageChange(e.target.value)}
          style={{ display: "block", width: "100%", marginTop: 6, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-primary)", fontSize: 14, color: "var(--text-primary)" }}>
          {BACK_STAGES.map(s => <option key={s.id} value={s.id}>{s.name} ({s.length})</option>)}
          <option value="off">Off (original exercises)</option>
        </select>
      </div>

      <button onClick={() => setConfirming(true)}
        style={{ width: "100%", padding: "14px 0", borderRadius: 12, border: "none", background: "#D85A30", color: "#fff", fontSize: 15, fontWeight: 500, cursor: "pointer", marginBottom: "0.5rem" }}>
        Start New Cycle
      </button>
      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: "2rem" }}>
        Resets the program back to Week 1 with blank numbers. Cycle {cycle}'s logged sets are kept, not deleted.
      </div>

      <button onClick={onHistory} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 13, padding: 0 }}>
        Past cycles →
      </button>

      {confirming && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem" }}>
          <div style={{ background: "var(--bg-primary)", borderRadius: 16, padding: "1.25rem", width: "100%", maxWidth: 360, border: "0.5px solid var(--border)" }}>
            <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)", marginBottom: 8 }}>Start Cycle {cycle + 1}?</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
              You'll start back at Week 1 with empty weights. All of Cycle {cycle}'s logged sets stay saved under Past Cycles.
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setConfirming(false)}
                style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", cursor: "pointer", fontSize: 14, color: "var(--text-primary)" }}>
                Cancel
              </button>
              <button onClick={() => { setConfirming(false); onStartNewCycle(); }}
                style={{ flex: 1, padding: "11px 0", borderRadius: 10, border: "none", background: "#D85A30", cursor: "pointer", fontSize: 14, color: "#fff", fontWeight: 500 }}>
                Start new cycle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HistoryView({ currentCycle, onBack }) {
  const [cycles, setCycles] = useState(null); // null = loading
  const [selected, setSelected] = useState(null);
  const [selectedLogs, setSelectedLogs] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const rows = await sb(`workout_logs?select=cycle,logged_at&cycle=neq.${currentCycle}&order=logged_at.asc`, { method: "GET" });
        const byCycle = {};
        (rows || []).forEach(r => {
          if (!byCycle[r.cycle]) byCycle[r.cycle] = { cycle: r.cycle, first: r.logged_at, last: r.logged_at, count: 0 };
          byCycle[r.cycle].count++;
          if (r.logged_at < byCycle[r.cycle].first) byCycle[r.cycle].first = r.logged_at;
          if (r.logged_at > byCycle[r.cycle].last) byCycle[r.cycle].last = r.logged_at;
        });
        setCycles(Object.values(byCycle).sort((a, b) => b.cycle - a.cycle));
      } catch (e) { console.error(e); setCycles([]); }
    })();
  }, [currentCycle]);

  const openCycle = async (c) => {
    setSelected(c);
    setSelectedLogs(null);
    try {
      const data = await sb(`workout_logs?select=log_key,weight,reps&cycle=eq.${c}`, { method: "GET" });
      const parsed = {};
      (data || []).forEach(r => { parsed[r.log_key] = { weight: r.weight, reps: r.reps }; });
      setSelectedLogs(parsed);
    } catch (e) { console.error(e); setSelectedLogs({}); }
  };

  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  if (selected) {
    if (!selectedLogs) {
      return (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.5rem" }}>
            <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22 }}>←</button>
            <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>Cycle {selected}</div>
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Loading…</div>
        </div>
      );
    }
    return (
      <AnalyticsView logs={selectedLogs} cycle={selected} heading={`Cycle ${selected}`}
        onBack={() => { setSelected(null); setSelectedLogs(null); }} />
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.5rem" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 22 }}>←</button>
        <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>Past Cycles</div>
      </div>

      {cycles === null && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Loading…</div>}
      {cycles && cycles.length === 0 && <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>No past cycles yet.</div>}

      {cycles && cycles.map(c => (
        <button key={c.cycle} onClick={() => openCycle(c.cycle)} style={{
          width: "100%", textAlign: "left", padding: "0.875rem 1rem", borderRadius: 12,
          border: "0.5px solid var(--border)", background: "var(--bg-primary)", cursor: "pointer",
          marginBottom: "0.5rem",
        }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}>Cycle {c.cycle}</div>
          <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2 }}>
            {fmtDate(c.first)} – {fmtDate(c.last)} · {c.count} set{c.count === 1 ? "" : "s"}
          </div>
        </button>
      ))}
    </div>
  );
}

function HomeView({ onWorkout, onAnalytics, theme, toggleTheme }) {
  const phaseColors = PHASE_COLORS;
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem" }}>
        <div>
          <div style={{ fontSize: 24, fontWeight: 500, letterSpacing: "-0.5px", color: "var(--text-primary)" }}>Powerbuilding</div>
          <div style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 4 }}>6-week push / pull / legs</div>
        </div>
        <button onClick={toggleTheme} title="Toggle theme"
          style={{ padding: "8px 12px", borderRadius: 20, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>
          {theme === "light" ? "🌙" : "☀️"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: "1.5rem" }}>
        <button onClick={onWorkout} style={{ padding: "1.25rem", borderRadius: 14, border: "0.5px solid var(--border)", background: "var(--bg-primary)", cursor: "pointer", textAlign: "left" }}>
          <div style={{ fontSize: 22, marginBottom: 6 }}>🏋️</div>
          <div style={{ fontWeight: 500, fontSize: 15, color: "var(--text-primary)" }}>Start Workout</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>Log sets & reps</div>
        </button>
        <button onClick={onAnalytics} style={{ padding: "1.25rem", borderRadius: 14, border: "0.5px solid var(--border)", background: "var(--bg-primary)", cursor: "pointer", textAlign: "left" }}>
          <div style={{ fontSize: 22, marginBottom: 6 }}>📊</div>
          <div style={{ fontWeight: 500, fontSize: 15, color: "var(--text-primary)" }}>Analytics</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>Progress & PRs</div>
        </button>
      </div>

      <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 10, color: "var(--text-secondary)" }}>Program overview</div>
      {PROGRAM.weeks.map((wk, i) => {
        const days = getWeekDays(i);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "0.5px solid var(--border)" }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 500, background: phaseColors[wk.phase] + "1a", color: phaseColors[wk.phase] }}>{i + 1}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}>{wk.label} — {wk.phase}</div>
              <div style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {days.map(d => d.name).join(" · ")}
              </div>
            </div>
          </div>
        );
      })}

      <div style={{ marginTop: "1.5rem", marginBottom: "2rem" }}>
        <div style={{ fontWeight: 500, fontSize: 14, marginBottom: 10, color: "var(--text-secondary)" }}>Your maxes</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
          {[["Squat", 365, "#378ADD"], ["Bench", 315, "#D85A30"], ["Deadlift", 405, "#1D9E75"]].map(([name, val, col]) => (
            <div key={name} style={{ background: "var(--bg-secondary)", borderRadius: 10, padding: "0.75rem", textAlign: "center" }}>
              <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{name}</div>
              <div style={{ fontSize: 18, fontWeight: 500, color: col, marginTop: 2 }}>{val}</div>
              <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>lbs</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState("workout");
  const [logs, setLogs] = useState({});
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("pb_theme") || "light");
  const [cycle, setCycle] = useState(() => {
    const saved = parseInt(localStorage.getItem("pb_cycle"));
    return isNaN(saved) ? 1 : saved;
  });
  const saveTimers = useRef({});
  // { stage, startedAt, days: { [dayId]: stage used when that day was logged } }
  const [backPlan, setBackPlan] = useState(() => {
    const saved = loadJSON("pb_backPlan", null);
    return saved?.stage ? { days: {}, ...saved } : { stage: BACK_STAGES[0].id, startedAt: Date.now(), days: {} };
  });
  useEffect(() => { localStorage.setItem("pb_backPlan", JSON.stringify(backPlan)); }, [backPlan]);
  const changeStage = (stage) => setBackPlan(p => p.stage === stage ? p : { ...p, stage, startedAt: Date.now() });
  const setDayStage = (dayId, stage) => setBackPlan(p => ({ ...p, days: { ...p.days, [dayId]: stage } }));

  // Apply theme variables whenever theme changes
  useEffect(() => {
    const vars = theme === "light" ? LIGHT : DARK;
    applyTheme(vars);
    localStorage.setItem("pb_theme", theme);
  }, [theme]);

  useEffect(() => { initDB(); }, []);

  const toggleTheme = () => setTheme(t => t === "light" ? "dark" : "light");

  const initDB = async () => {
    try {
      await sb("workout_logs?limit=1", { method: "GET", headers: { Range: "0-0" } });
      setReady(true);
      const resolvedCycle = await resolveCycle();
      loadLogs(resolvedCycle);
    } catch {
      setNotice("Running in offline mode — logs will save once deployed to Vercel.");
      setReady(true);
    }
  };

  // Current cycle is whichever is higher: what this device remembers, or the
  // highest cycle any device has actually logged a set under (keeps multiple
  // devices in sync once a new cycle has at least one log).
  const resolveCycle = async () => {
    try {
      const rows = await sb("workout_logs?select=cycle&order=cycle.desc&limit=1", { method: "GET" });
      const dbMax = rows?.[0]?.cycle || 1;
      const resolved = Math.max(dbMax, cycle);
      setCycle(resolved);
      localStorage.setItem("pb_cycle", resolved);
      return resolved;
    } catch (e) {
      console.error(e);
      return cycle;
    }
  };

  const loadLogs = async (forCycle) => {
    try {
      const data = await sb(`workout_logs?select=log_key,weight,reps&cycle=eq.${forCycle}`, { method: "GET" });
      if (data) {
        const parsed = {};
        data.forEach(r => { parsed[r.log_key] = { weight: r.weight, reps: r.reps }; });
        setLogs(parsed);
      }
    } catch (e) { console.error(e); }
  };

  const onLog = (key, val) => {
    setLogs(prev => ({ ...prev, [key]: val }));
    clearTimeout(saveTimers.current[key]);
    saveTimers.current[key] = setTimeout(async () => {
      try {
        await sb("workout_logs?on_conflict=log_key", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify({ log_key: key, weight: val.weight || null, reps: val.reps || null, cycle }),
        });
      } catch (e) { console.error(e); }
    }, 600);
  };

  const startNewCycle = () => {
    const newCycle = cycle + 1;
    localStorage.setItem("pb_cycle", newCycle);
    localStorage.setItem("pb_weekIdx", 0);
    localStorage.setItem("pb_daySlot", 0);
    setCycle(newCycle);
    setLogs({});
    setView("workout");
  };

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "1.5rem 1rem", minHeight: "100vh", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      {notice && (
        <div style={{ background: "#FFF8E6", border: "0.5px solid #FAC775", borderRadius: 10, padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: 13, color: "#854F0B" }}>
          ℹ️ {notice}
        </div>
      )}
      {ready && (
        <>
          {view === "home" && <HomeView onWorkout={() => setView("workout")} onAnalytics={() => setView("analytics")} theme={theme} toggleTheme={toggleTheme} />}
          {view === "workout" && (
            <WorkoutView key={cycle} backPlan={backPlan} onStageChange={changeStage} onDayStage={setDayStage} onBack={() => setView("home")} onAnalytics={() => setView("analytics")}
              onSettings={() => setView("settings")} logs={logs} onLog={onLog} theme={theme} toggleTheme={toggleTheme} cycle={cycle} />
          )}
          {view === "analytics" && <AnalyticsView onBack={() => setView("workout")} logs={logs} cycle={cycle} allTime />}
          {view === "settings" && (
            <SettingsView backPlan={backPlan} onStageChange={changeStage} cycle={cycle} onBack={() => setView("workout")} onStartNewCycle={startNewCycle} onHistory={() => setView("history")} />
          )}
          {view === "history" && <HistoryView currentCycle={cycle} onBack={() => setView("settings")} />}
        </>
      )}
      {ready && view === "workout" && <FloatingTimer />}
    </div>
  );
}
