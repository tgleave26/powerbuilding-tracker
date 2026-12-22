import { useState, useEffect, useMemo, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import {
  BACK_POOL, BACK_STAGES, WARMUP, PLAN_WEEK_BASE, getStage, stageExercises, createPlan, resumePoint,
  timeline, currentStage, planDayIndexes, daysUntilMove, nextWeek, undoWeek, switchStage, isDayDone, today,
} from "./backPlan.js";
import { EXERCISE_POOL } from "./exercises.js";
import {
  PLAN_KEY, PREFS_KEY, SETS_ONLY, loadJSON, saveJSON, sb, sbAll, readState, save, dropPending, pendingSets,
  getSaveStatus, onSaveStatus, startSync,
} from "./store.js";
import ExercisePicker from "./ExercisePicker.jsx";
import RestTimer from "./RestTimer.jsx";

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
        { id: "crunches_p1",   name: "Weighted Crunches",  sets: 3, bodyweight: true, rpe: true },
      ],
    },
    {
      id: "pull1", name: "Pull 1",
      exercises: [
        { id: "deadlift",              name: "Deadlift",          isMain: true, mainLift: "deadlift" },
        { id: "weighted_pullups_pull1",name: "Weighted Pull-Ups", sets: 3, bodyweight: true, rpe: true },
        { id: "cable_row_pull1",       name: "Cable Row",         sets: 3, rpe: true, repRange: "6–8" },
        { id: "face_pulls_pull1",      name: "Face Pulls",        sets: 3, rpe: true, repRange: "12–15" },
        { id: "db_curl_pull1",         name: "DB Curl",           sets: 3, rpe: true },
        { id: "crunches_pull1",        name: "Weighted Crunches", sets: 3, bodyweight: true, rpe: true },
      ],
    },
    {
      id: "legs2", name: "Legs 2",
      exercises: [
        { id: "squat",       name: "Back Squat",    isMain: true, mainLift: "squat" },
        { id: "hack_squat",  name: "Hack Squat",    sets: 3, rpe: true },
        { id: "db_step_ups", name: "DB Step-Ups",   sets: 3, bodyweight: true, rpe: true },
        { id: "ghd",         name: "GHD",           sets: 3, bodyweight: true, rpe: true },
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
        { id: "crunches_p2",    name: "Weighted Crunches",       sets: 3, bodyweight: true, rpe: true },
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
        { id: "crunches_pull2",        name: "Weighted Crunches",  sets: 3, bodyweight: true, rpe: true },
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

const STAGE_COLORS = {
  settle: "#8A6FBF", control: "#378ADD", build: "#1D9E75", reload: "#C98A1B", return: "#D85A30", full: "#5C6B7A",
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

const FULL_POOL = { "Back Strength": BACK_POOL, ...EXERCISE_POOL };
const EXERCISE_LIBRARY = Object.values(FULL_POOL).flat();

// The same exercise can sit under different ids on different days (e.g. Leg Curl
// on Legs 1 and Legs 2), so "Last" looks it up by name.
const IDS_BY_NAME = {};
[...EXERCISE_LIBRARY, ...PROGRAM.days.flatMap(d => d.exercises)].forEach(e => {
  (IDS_BY_NAME[e.name] ||= new Set()).add(e.id);
});

function getFullPool(customExercises) {
  const pool = {};
  Object.entries(FULL_POOL).forEach(([group, exs]) => { pool[group] = [...exs]; });
  customExercises.forEach(ex => {
    const group = ex.muscleGroup === "Legs" ? "Quads" : ex.muscleGroup;
    if (!pool[group]) pool[group] = [];
    pool[group].push(ex);
  });
  return pool;
}

// Bodyweight work (holds, bridges) counts as logged with reps alone.
const isLogged = (ex, set) => !!(set?.reps && (set.weight || ex.bodyweight));

function SetRow({ setNum, set, onUpdate, suggested, last, ex }) {
  const done = isLogged(ex, set);
  const unit = ex.unit || "reps";
  const input = { width: "100%", padding: "7px 8px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 16, color: "var(--text-primary)" };
  // Typed minus signs would otherwise be stored as a negative weight.
  const clean = (v) => v.replace("-", "");
  return (
    <div style={{ padding: "6px 0", borderBottom: "0.5px solid var(--border)" }}>
      <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 1fr 28px", gap: 8, alignItems: "center" }}>
        <span style={{ fontSize: 12, color: "var(--text-secondary)", textAlign: "center" }}>{setNum}</span>
        <input type="number" min="0" step="any" inputMode="decimal" aria-label={`${ex.name} set ${setNum} weight`} placeholder={suggested || (ex.bodyweight ? "optional" : "lbs")} value={set.weight || ""}
          onChange={e => onUpdate({ ...set, weight: clean(e.target.value) })} style={input} />
        <input type="number" min="0" step="any" inputMode="decimal" aria-label={`${ex.name} set ${setNum} ${unit}`} placeholder={unit} value={set.reps || ""}
          onChange={e => onUpdate({ ...set, reps: clean(e.target.value) })} style={input} />
        <span aria-label={done ? "Logged" : "Not logged"} style={{ fontSize: 14, textAlign: "center", color: done ? "#1D9E75" : "var(--text-tertiary)" }}>{done ? "✓" : "–"}</span>
      </div>
      {last && (
        <div style={{ fontSize: 12, color: "var(--text-secondary)", margin: "3px 0 0 32px" }}>
          Last: {last.weight ? `${last.weight} lbs` : ""}{last.weight && last.reps ? " × " : ""}{last.reps ? `${last.reps}${last.weight ? "" : ` ${unit}`}` : ""}
        </div>
      )}
    </div>
  );
}

const MAX_SETS = 15;
const hasData = (v) => !!(v?.weight || v?.reps);

function ExerciseCard({ ex, weekIdx, dayId, logs, onLog, setCount, onSetCount, picker, onRemove }) {
  const wk = PROGRAM.weeks[weekIdx];
  const isMain = !!ex.isMain;
  const md = isMain ? wk[ex.mainLift] : null;
  const [confirming, setConfirming] = useState(false);

  const key = (type, i) => `${dayId}_${ex.id}_${type}_${i}`;
  const get = (type, i) => logs[key(type, i)] || {};
  const set = (type, i, val) => { setConfirming(false); onLog(key(type, i), val); };

  // Most recent earlier week this exercise was logged, set by set.
  const last = useMemo(() => {
    const ids = [...(IDS_BY_NAME[ex.name] || new Set()).add(ex.id)].join("|");
    const pattern = new RegExp(`_w(\\d+)_(?:${ids})_(heavy|work)_(\\d+)$`);
    let week = -1, found = {};
    Object.entries(logs).forEach(([k, v]) => {
      if (!hasData(v) || k.startsWith(`${dayId}_`)) return;
      const m = k.match(pattern);
      if (!m) return;
      const w = +m[1], here = dayId.match(/_w(\d+)$/);
      if (here && w > +here[1]) return;
      if (w > week) { week = w; found = {}; }
      if (w === week) found[`${m[2]}_${m[3]}`] = v;
    });
    return found;
  }, [logs, dayId, ex.id, ex.name]);

  let logged = 0;
  for (let i = 0; i < MAX_SETS; i++) if (hasData(logs[key("work", i)])) logged = i + 1;
  const planned = isMain ? md.work[0] : ex.sets || 3;
  // Never fewer rows than there are logged sets, so no set is ever hidden.
  const workSets = Math.min(MAX_SETS, Math.max(1, logged, setCount ?? planned));
  const lastSet = get("work", workSets - 1);

  const removeSet = () => {
    if (hasData(lastSet)) {
      if (!confirming) return setConfirming(true);
      onLog(key("work", workSets - 1), { weight: "", reps: "" });
    }
    setConfirming(false);
    onSetCount(workSets - 1);
  };
  const setButton = (on) => ({ flex: 1, padding: "9px 0", borderRadius: 8, border: "0.5px dashed var(--border-strong)", background: "transparent", cursor: on ? "pointer" : "not-allowed", fontSize: 13, color: on ? "var(--text-secondary)" : "var(--text-tertiary)", opacity: on ? 1 : 0.6 });
  const header = (
    <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 1fr 28px", gap: 8, marginBottom: 4, fontSize: 12, color: "var(--text-secondary)" }}>
      <span style={{ textAlign: "center" }}>#</span><span>Weight (lbs)</span><span>{ex.unit ? ex.unit[0].toUpperCase() + ex.unit.slice(1) : "Reps"}</span><span />
    </div>
  );

  return (
    <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "1rem", marginBottom: "0.75rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <ExercisePicker current={ex} {...picker} />
          <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
            {isMain
              ? `Heavy: ${md.heavy[0]}×${md.heavy[1]} @ ${md.heavy[2]} lbs · Back-off: ${md.work[0]}×${md.work[1]} @ ${md.work[2]} lbs`
              : ex.target || `${ex.sets || 3} set${ex.sets === 1 ? "" : "s"} · ${getRepRange(ex, weekIdx)}${ex.unit ? "" : " reps"}${ex.unit === "minutes" ? "" : ` · ${getRpe(weekIdx, ex.id)}`}`}
          </div>
          {ex.note && <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>{ex.note}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, marginLeft: 8, flexShrink: 0 }}>
          {isMain && <span style={{ fontSize: 11, background: "#E6F1FB", color: "#185FA5", padding: "3px 10px", borderRadius: 20, fontWeight: 500 }}>Main Lift</span>}
          {onRemove && !logged && (
            <button onClick={onRemove} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 13, padding: "2px 0" }}>Remove</button>
          )}
        </div>
      </div>

      {isMain && (
        <>
          <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)", margin: "8px 0 6px" }}>Heavy Set</div>
          {header}
          <SetRow ex={ex} setNum="H" set={get("heavy", 0)} onUpdate={v => set("heavy", 0, v)} suggested={md.heavy[2]} last={last.heavy_0} />
          <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)", margin: "10px 0 6px" }}>Working Sets</div>
        </>
      )}
      {!isMain && header}

      {Array.from({ length: workSets }).map((_, i) => (
        <SetRow key={i} ex={ex} setNum={i + 1} set={get("work", i)} onUpdate={v => set("work", i, v)}
          suggested={isMain ? md.work[2] : ex.suggested} last={last[`work_${i}`]} />
      ))}

      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button onClick={removeSet} disabled={workSets <= 1} style={{ ...setButton(workSets > 1), ...(confirming && { color: "#C0392B", borderColor: "#C0392B" }) }}>
          {confirming ? `Delete set ${workSets}? Tap again` : "− Remove set"}
        </button>
        <button onClick={() => { setConfirming(false); onSetCount(workSets + 1); }} disabled={workSets >= MAX_SETS} style={setButton(workSets < MAX_SETS)}>+ Add set</button>
      </div>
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

function CompleteWorkoutModal({ meta, dayId, exercises, logs, onClose, onUndo, nextUp }) {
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
        {onUndo && (
          <button onClick={onUndo} style={{ width: "100%", padding: "11px 0", marginTop: 8, borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", cursor: "pointer", fontSize: 14, color: "var(--text-primary)" }}>
            Not finished, keep going
          </button>
        )}
        {nextUp && <div style={{ fontSize: 13, color: "var(--text-secondary)", textAlign: "center", marginTop: 10 }}>{nextUp}</div>}
      </div>
    </div>
  );
}

function PlanCard({ plan, onUndoWeek, weekDone, workoutsLeft, onFinishWeek, onSwitchStage }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState({});
  const { stage, weekInStage } = currentStage(plan);
  const idx = BACK_STAGES.indexOf(stage);
  const next = BACK_STAGES[idx + 1];
  const prevStage = BACK_STAGES[idx - 1];
  const weekNum = plan.weeks.length;
  const thisWeek = plan.weeks[weekNum - 1];
  const weekOld = Date.now() - thisWeek.startedAt >= 7 * 86400000;
  const readyForCheck = next && weekInStage >= stage.minWeeks;
  const waitDays = daysUntilMove(plan);
  const canMove = readyForCheck && waitDays === 0 && stage.criteria.every((_, i) => checked[i]);
  const small = { fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 };
  const heading = { fontSize: 13, fontWeight: 500, color: "var(--text-primary)", margin: "12px 0 4px" };
  const btn = (primary, on = true) => ({
    marginTop: 8, width: "100%", padding: "11px 0", borderRadius: 10, fontSize: 14, fontWeight: 500, cursor: on ? "pointer" : "not-allowed",
    border: primary ? "none" : "0.5px solid var(--border)", background: primary ? (on ? "#378ADD" : "var(--bg-secondary)") : "transparent",
    color: primary ? (on ? "#fff" : "var(--text-tertiary)") : "var(--text-primary)",
  });

  const weekEnd = (
    <div style={{ borderTop: "0.5px solid var(--border)", marginTop: 12, paddingTop: 4 }}>
      <div style={heading}>{weekDone ? `Week ${weekNum} done` : `Week ${weekNum}: ${workoutsLeft} workout${workoutsLeft === 1 ? "" : "s"} left`}</div>
      {!weekDone && <div style={small}>Finish them at your own pace, or skip them and move on.</div>}
      {readyForCheck ? (
        <>
          <div style={small}>Check what's true before moving to {next.name}. If anything isn't, repeat a week of {stage.name}.</div>
          {stage.criteria.map((c, i) => (
            <label key={c} style={{ ...small, display: "flex", gap: 8, alignItems: "flex-start", padding: "4px 0", cursor: "pointer" }}>
              <input type="checkbox" checked={!!checked[i]} onChange={e => setChecked(p => ({ ...p, [i]: e.target.checked }))} style={{ marginTop: 4 }} />
              <span>{c}</span>
            </label>
          ))}
          {waitDays > 0 && <div style={small}>{next.name} opens in {waitDays} day{waitDays === 1 ? "" : "s"}.</div>}
          <button disabled={!canMove} onClick={() => onFinishWeek(next.id)} style={btn(true, canMove)}>Start week {weekNum + 1}: {next.name}</button>
          <button onClick={() => onFinishWeek(stage.id)} style={btn(false)}>Start week {weekNum + 1}: repeat {stage.name}</button>
        </>
      ) : (
        <button onClick={() => onFinishWeek(stage.id)} style={btn(weekDone)}>{weekDone ? "Start" : "Skip to"} week {weekNum + 1}</button>
      )}
    </div>
  );

  return (
    <div style={{ background: "var(--bg-primary)", border: "0.5px solid var(--border)", borderRadius: 12, padding: "0.875rem 1rem", marginBottom: "1.25rem" }}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", gap: 12 }}>
        <span>
          <span style={{ display: "block", fontSize: 15, fontWeight: 500, color: "var(--text-primary)" }}>
            {stage.name}: week {weekInStage}{next ? (weekInStage <= stage.planWeeks ? ` of ${stage.planWeeks}` : " (extra week)") : ""}
          </span>
          <span style={{ display: "block", ...small }}>{stage.summary}</span>
        </span>
        <span style={{ ...small, whiteSpace: "nowrap" }}>{open ? "Less ▴" : "More ▾"}</span>
      </button>

      {!weekDone && (
        <>
          <div style={heading}>Warm up first</div>
          <ul style={{ ...small, paddingLeft: 18 }}>{WARMUP.map(w => <li key={w}>{w}</li>)}</ul>
        </>
      )}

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
          {next && stage.criteria.length > 0 && !(weekDone || weekOld) && (
            <>
              <div style={heading}>What gets you to {next.name}</div>
              <ul style={{ ...small, paddingLeft: 18 }}>{stage.criteria.map(c => <li key={c}>{c}</li>)}</ul>
            </>
          )}
          {onUndoWeek && <button onClick={onUndoWeek} style={btn(false)}>Started this week by mistake? Go back to week {weekNum - 1}</button>}
          {prevStage && <button onClick={() => onSwitchStage(prevStage.id)} style={btn(false)}>Flared up? Go back to {prevStage.name}</button>}
        </>
      )}

      {(weekDone || weekOld) && weekEnd}
    </div>
  );
}

function SaveStatus() {
  const [status, setStatus] = useState(getSaveStatus());
  useEffect(() => { setStatus(getSaveStatus()); return onSaveStatus(setStatus); }, []);
  if (status === "offline") return <span style={{ color: "#B5651D" }}>No connection. Sets are kept on this device and will sync.</span>;
  return <span>{status === "saving" ? "Saving…" : "All sets saved"}</span>;
}

function WorkoutView({ plan, onPlan, prefs, onPrefs, onAnalytics, onSettings, logs, onLog, theme, toggleTheme, cycle }) {
  // Original weeks 1-6 of this cycle, for looking back (or as the whole program
  // when the back plan is switched off).
  const hasEarlier = Object.keys(logs).some(k => /_w[0-5]_/.test(k));
  const [showEarlier, setShowEarlier] = useState(false);
  const legacy = plan.off || showEarlier;

  const currentWeek = plan.weeks.length - 1;
  const [viewWeek, setViewWeek] = useState(null); // null = follow the current week
  const [oldWeek, setOldWeek] = useState(() => Math.min(parseInt(localStorage.getItem("pb_weekIdx")) || 0, 5));
  const [pinnedSlot, setPinnedSlot] = useState(null); // null = next workout due
  const [completeOpen, setCompleteOpen] = useState(false);
  useEffect(() => { localStorage.setItem("pb_weekIdx", oldWeek); }, [oldWeek]);

  const { customExercises, swaps, alwaysSwaps, extraExercises, setCounts } = prefs;

  const weeks = timeline(plan);
  const planWeek = Math.min(viewWeek ?? currentWeek, weeks.length - 1);
  const isFuture = !legacy && planWeek > currentWeek;
  const waveIdx = legacy ? oldWeek : weeks[planWeek].wave;
  const wave = PROGRAM.weeks[waveIdx];
  const weekKey = legacy ? oldWeek : PLAN_WEEK_BASE + planWeek;
  const weekStage = legacy ? null : getStage(weeks[planWeek].stage);
  const weekDays = legacy ? getWeekDays(oldWeek) : planDayIndexes(plan, planWeek).map(i => PROGRAM.days[i]);

  // Cycle 1 keeps the original, unprefixed key format for backward compatibility;
  // later cycles get a prefix so their keys never collide with earlier cycles.
  const cyclePrefix = cycle > 1 ? `c${cycle}_` : "";
  const dayIdFor = (d) => `${cyclePrefix}${d.id}_w${weekKey}`;
  const dayDone = (d) => legacy
    ? Object.entries(logs).some(([k, v]) => k.startsWith(`${dayIdFor(d)}_`) && (v?.weight || v?.reps))
    : isDayDone(plan, dayIdFor(d), Object.entries(logs).some(([k, v]) => hasData(v) && k.startsWith(`${dayIdFor(d)}_`)));
  const doneCount = weekDays.filter(dayDone).length;
  const nextSlot = weekDays.findIndex(d => !dayDone(d));
  const daySlot = pinnedSlot ?? (nextSlot < 0 ? weekDays.length - 1 : nextSlot);
  const day = weekDays[daySlot];
  const dayId = dayIdFor(day);
  const weekDone = !legacy && planWeek === currentWeek && nextSlot < 0;

  const goToWeek = (i) => { setPinnedSlot(null); setShowEarlier(false); setViewWeek(i === currentWeek ? null : i); };
  const finishWeek = (stage) => { onPlan(p => nextWeek(p, stage)); setViewWeek(null); setPinnedSlot(null); window.scrollTo(0, 0); };
  const stripRef = useRef(null);
  useEffect(() => {
    const strip = stripRef.current, el = strip?.querySelector("[aria-current]");
    if (el) strip.scrollLeft = el.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2;
  }, [weekKey, legacy]);

  const pool = getFullPool(customExercises);
  // A finished day keeps the stage it was done under. An unfinished one follows
  // the current stage, so switching stage changes what's left of today too.
  const unfinished = !legacy && planWeek === currentWeek && !dayDone(day);
  const stage = legacy ? getStage(plan.days[dayId]) : (!unfinished && getStage(plan.days[dayId])) || weekStage;
  const planned = stageExercises(stage, day, EXERCISE_LIBRARY);
  const daySwaps = swaps[dayId] || {};
  const dayExtras = extraExercises[dayId] || [];
  const plannedNames = new Set(planned.map(e => e.name));
  const loggedUnder = (id) => Object.entries(logs).some(([k, v]) => hasData(v) && (k.startsWith(`${dayId}_${id}_work_`) || k.startsWith(`${dayId}_${id}_heavy_`)));
  // Today's swap first, then an every-week swap. An every-week swap is skipped
  // where it would hide logged sets or put the same exercise in a day twice.
  const resolve = (ex) => {
    if (daySwaps[ex.id]) return daySwaps[ex.id];
    const swap = !legacy && alwaysSwaps[ex.id];
    return swap && !plannedNames.has(swap.name) && !loggedUnder(ex.id) ? swap : ex;
  };
  const baseExercises = planned.map(resolve);
  // Anything logged today that has since been swapped or staged out stays visible.
  const shown = new Set([...baseExercises, ...dayExtras].map(e => e.id));
  const leftover = [];
  Object.entries(logs).forEach(([k, v]) => {
    const m = hasData(v) && k.startsWith(`${dayId}_`) && k.slice(dayId.length + 1).match(/^(.+)_(?:heavy|work)_\d+$/);
    if (!m || shown.has(m[1])) return;
    shown.add(m[1]);
    leftover.push([...EXERCISE_LIBRARY, ...PROGRAM.days.flatMap(d => d.exercises), ...customExercises].find(e => e.id === m[1]) || { id: m[1], name: m[1].replace(/_/g, " "), sets: 1 });
  });
  const allExercises = [...baseExercises, ...dayExtras, ...leftover];
  const loggedCount = countLoggedSets(dayId, allExercises, logs);

  const handleLog = (key, val) => {
    setPinnedSlot(daySlot);
    if (!legacy && (plan.days[dayId] !== stage.id || plan.loggedOn[dayId] !== today())) {
      onPlan(p => ({ ...p, days: { ...p.days, [dayId]: stage.id }, loggedOn: { ...p.loggedOn, [dayId]: today() } }));
    }
    onLog(key, val);
  };
  const completeWorkout = () => {
    setPinnedSlot(daySlot);
    if (!legacy) onPlan(p => ({ ...p, days: { ...p.days, [dayId]: stage.id }, done: { ...p.done, [dayId]: true } }));
    setCompleteOpen(true);
  };
  const upNext = weekDays.find((d, i) => i !== daySlot && !dayDone(d));
  const nextUp = legacy || planWeek !== currentWeek ? null : upNext ? `Next up: ${upNext.name}` : `That's week ${planWeek + 1} done.`;
  const undoComplete = () => {
    onPlan(p => { const done = { ...p.done }; delete done[dayId]; return { ...p, done }; });
    setCompleteOpen(false);
  };

  const handleAddCustom = (ex) => onPrefs(p => ({ ...p, customExercises: [...p.customExercises, ex] }));
  const handleSwap = (orig, ex, always) => onPrefs(p => {
    const day = { ...p.swaps[dayId], [orig.id]: ex };
    const every = { ...p.alwaysSwaps };
    if (always) { if (ex.id === orig.id) delete every[orig.id]; else every[orig.id] = ex; }
    return { ...p, swaps: { ...p.swaps, [dayId]: day }, alwaysSwaps: every };
  });
  const setExtras = (change) => onPrefs(p => ({ ...p, extraExercises: { ...p.extraExercises, [dayId]: change(p.extraExercises[dayId] || []) } }));
  const handleSetCount = (exId, n) => onPrefs(p => ({ ...p, setCounts: { ...p.setCounts, [`${dayId}_${exId}`]: n } }));
  const pickerFor = (ex, onSelect, canRepeat) => ({
    pool, onSelect, canRepeat, onAddCustom: handleAddCustom, exclude: allExercises.filter(e => e.id !== ex?.id),
    // Lifts this stage deliberately leaves out.
    flagBack: (e) => e.loadsBack && !!stage && ["settle", "control", "build", "reload"].includes(stage.id)
      && !Object.values(stage.days).flat().some(x => (x.id || x) === e.id),
  });
  const weekStarted = !legacy && Object.keys(logs).some(k => hasData(logs[k]) && k.includes(`_w${PLAN_WEEK_BASE + currentWeek}_`));

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.5rem" }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 18, color: "var(--text-primary)" }}>Powerbuilding</div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {legacy ? `${plan.off ? "" : "Earlier: "}${wave.label} · ${wave.phase}` : `Week ${planWeek + 1} · ${weekStage.name}`}
          </div>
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

      {/* Week selector: one timeline, colored by stage */}
      <div ref={stripRef} style={{ display: "flex", gap: 8, marginBottom: 6, overflowX: "auto", paddingBottom: 4 }}>
        {!plan.off && hasEarlier && (
          <button onClick={() => { setPinnedSlot(null); setViewWeek(null); setShowEarlier(e => !e); }} style={{
            flexShrink: 0, padding: "6px 14px", borderRadius: 20, cursor: "pointer", fontSize: 13, background: "transparent",
            border: "1.5px solid var(--border)", color: "var(--text-secondary)" }}>{showEarlier ? "Back to plan" : "Earlier"}</button>
        )}
        {(legacy ? PROGRAM.weeks.map(w => ({ color: PHASE_COLORS[w.phase] })) : weeks.map(w => ({ color: STAGE_COLORS[w.stage] }))).map((w, i) => {
          const on = legacy ? oldWeek === i : planWeek === i;
          const done = !legacy && i < currentWeek;
          return (
            <button key={i} aria-current={on ? "true" : undefined}
              onClick={() => legacy ? (setOldWeek(i), setPinnedSlot(null)) : goToWeek(i)} style={{
                flexShrink: 0, padding: "6px 14px", borderRadius: 20, cursor: "pointer", fontSize: 13,
                fontWeight: on ? 500 : 400,
                border: `1.5px solid ${on ? w.color : legacy ? "var(--border)" : w.color + "55"}`,
                background: on ? "var(--bg-secondary)" : "transparent",
                color: on ? w.color : "var(--text-secondary)",
              }}>{done ? "✓ " : ""}W{i + 1}</button>
          );
        })}
      </div>
      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: "1rem", display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span>{doneCount} of 5 workouts done · <SaveStatus /></span>
        {!legacy && planWeek !== currentWeek && (
          <button onClick={() => goToWeek(currentWeek)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#378ADD", fontSize: 12 }}>Go to this week</button>
        )}
      </div>

      {/* Day selector — shows 5 rotating days for this week */}
      <div style={{ display: "flex", gap: 8, marginBottom: "1.5rem", overflowX: "auto", paddingBottom: 4 }}>
        {weekDays.map((d, i) => (
          <button key={i} onClick={() => setPinnedSlot(i)} style={{
            flexShrink: 0, padding: "8px 14px", borderRadius: 10, cursor: "pointer", fontSize: 13,
            fontWeight: daySlot === i ? 500 : 400,
            border: `1.5px solid ${daySlot === i ? "#378ADD" : "var(--border)"}`,
            background: daySlot === i ? "#E6F1FB" : "transparent",
            color: daySlot === i ? "#185FA5" : "var(--text-secondary)",
          }}>
            {dayDone(d) ? "✓ " : ""}{d.name}
          </button>
        ))}
      </div>

      <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.75rem 1rem", marginBottom: "1.25rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)" }}>{day.name}</div>
          {day.focus && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{day.focus}</div>}
        </div>
        {(legacy || planned.some(e => e.isMain)) && (
          <span style={{ fontSize: 11, padding: "4px 12px", borderRadius: 20, fontWeight: 500, background: PHASE_COLORS[wave.phase] + "22", color: PHASE_COLORS[wave.phase] }}>
            {legacy ? "" : "Main lift: "}{wave.phase}
          </span>
        )}
      </div>

      {!legacy && planWeek === currentWeek && (
        <PlanCard key={`${currentWeek}-${plan.weeks[currentWeek].stage}`} plan={plan} weekDone={weekDone} workoutsLeft={5 - doneCount}
          onUndoWeek={currentWeek > 0 && !weekStarted ? () => { onPlan(undoWeek); setPinnedSlot(null); } : null}
          onFinishWeek={finishWeek} onSwitchStage={(s) => { onPlan(p => switchStage(p, s)); setPinnedSlot(null); }} />
      )}
      {isFuture && (
        <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: "0.75rem" }}>
          Coming up. This moves back if you repeat a week.
        </div>
      )}

      <fieldset disabled={isFuture} style={{ border: "none", padding: 0, margin: 0, minWidth: 0, opacity: isFuture ? 0.6 : 1 }}>
      {planned.map((orig, i) => {
        const ex = baseExercises[i];
        const swapped = ex.id !== orig.id;
        return (
          <div key={`${orig.id}-${dayId}-${stage?.id}`}>
            <ExerciseCard ex={ex} weekIdx={waveIdx} dayId={dayId} logs={logs} onLog={handleLog}
              setCount={setCounts[`${dayId}_${ex.id}`]} onSetCount={n => handleSetCount(ex.id, n)}
              picker={pickerFor(ex, (e, always) => handleSwap(orig, e, always), !legacy)} />
            {swapped && !loggedUnder(ex.id) && (
              <div style={{ fontSize: 12, color: "var(--text-secondary)", margin: "-4px 4px 12px", display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span>{alwaysSwaps[orig.id]?.id === ex.id ? "Swapped every week" : "Swapped today"} for {orig.name}</span>
                <button onClick={() => handleSwap(orig, orig, true)} style={{ background: "none", border: "none", padding: 0, color: "#378ADD", fontSize: 12, cursor: "pointer", whiteSpace: "nowrap" }}>Undo swap</button>
              </div>
            )}
          </div>
        );
      })}

      {dayExtras.map(ex => (
        <ExerciseCard key={`${ex.slotId}-${dayId}`} ex={ex} weekIdx={waveIdx} dayId={dayId} logs={logs} onLog={handleLog}
          setCount={setCounts[`${dayId}_${ex.id}`]} onSetCount={n => handleSetCount(ex.id, n)}
          picker={pickerFor(ex, e => setExtras(list => list.map(x => (x.slotId === ex.slotId ? { ...e, slotId: ex.slotId } : x))))}
          onRemove={() => setExtras(list => list.filter(x => x.slotId !== ex.slotId))} />
      ))}

      {leftover.length > 0 && <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-secondary)", margin: "1.25rem 0 0.5rem" }}>Also logged in this workout</div>}
      {leftover.map(ex => (
        <ExerciseCard key={`left-${ex.id}-${dayId}`} ex={ex} weekIdx={waveIdx} dayId={dayId} logs={logs} onLog={handleLog}
          setCount={setCounts[`${dayId}_${ex.id}`]} onSetCount={n => handleSetCount(ex.id, n)} picker={{ ...pickerFor(ex, () => {}), disabled: true }} />
      ))}

      <ExercisePicker {...pickerFor(null, e => setExtras(list => [...list, { ...e, slotId: `extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` }]))} />

      <button onClick={completeWorkout} disabled={loggedCount === 0}
        style={{
          marginTop: "0.75rem", marginBottom: "1.5rem", width: "100%", padding: "14px 0", borderRadius: 12,
          border: "none", cursor: loggedCount === 0 ? "not-allowed" : "pointer",
          background: loggedCount === 0 ? "var(--bg-secondary)" : "#1D9E75",
          color: loggedCount === 0 ? "var(--text-tertiary)" : "#fff",
          fontSize: 15, fontWeight: 500,
        }}>
        {loggedCount === 0 ? "Log a set to complete workout" : `✓ Complete Workout`}
      </button>

      </fieldset>

      {completeOpen && (
        <CompleteWorkoutModal
          nextUp={nextUp} onUndo={legacy ? null : undoComplete}
          meta={{ dayName: day.name, focus: day.focus, weekLabel: legacy ? wave.label : `Week ${planWeek + 1}`, phase: legacy ? wave.phase : `${stage.name} (main lift: ${wave.phase})` }}
          dayId={dayId} exercises={allExercises} logs={logs} onClose={() => { setCompleteOpen(false); setPinnedSlot(null); window.scrollTo(0, 0); }} />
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
        const rows = await sbAll(`workout_logs?select=log_key,weight,logged_at&${SETS_ONLY}`);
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
    : Array.from({ length: Math.max(6, ...Object.keys(logs).map(k => +(k.match(/_w(\d+)_/)?.[1] ?? 0) + 1)) }, (_, wi) => {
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
    // Records count every cycle, not just the current one.
    const all = [...Object.entries(logs), ...(historyRows || []).map(r => [r.log_key, r])];
    all.forEach(([k, v]) => {
      if (v?.weight && parseFloat(v.weight) > pr && liftOf(k) === lift) pr = parseFloat(v.weight);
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

// Every set from every cycle as a spreadsheet file.
async function exportSets(customExercises) {
  const rows = await sbAll(`workout_logs?select=log_key,weight,reps,cycle,logged_at&${SETS_ONLY}`);
  const names = Object.fromEntries([...EXERCISE_LIBRARY, ...PROGRAM.days.flatMap(d => d.exercises), ...customExercises].map(e => [e.id, e]));
  const dayNames = Object.fromEntries(PROGRAM.days.map(d => [d.id, d.name]));
  const lines = [["Date", "Cycle", "Week", "Day", "Exercise", "Set", "Weight (lbs)", "Amount", "Unit"]];
  rows.filter(hasData).sort((a, b) => a.logged_at.localeCompare(b.logged_at)).forEach(r => {
    const m = r.log_key.match(/^(?:c\d+_)?([a-z]+\d)_w(\d+)_(.+)_(heavy|work)_(\d+)$/);
    if (!m) return;
    const w = +m[2], ex = names[m[3]];
    const d = new Date(r.logged_at);
    lines.push([d.toLocaleDateString("en-CA"), r.cycle, w >= PLAN_WEEK_BASE ? `Plan week ${w - PLAN_WEEK_BASE + 1}` : `Original week ${w + 1}`,
      dayNames[m[1]] || m[1], ex?.name || m[3], m[4] === "heavy" ? "Heavy" : +m[5] + 1, r.weight || "", r.reps || "", ex?.unit || "reps"]);
  });
  const csv = lines.map(l => l.map(v => {
    const t = String(v).replace(/^[=+@-]/, "'$&"); // stop spreadsheets running a name as a formula
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  }).join(",")).join("\n");
  const file = new File(["\ufeff" + csv], `workouts-${today()}.csv`, { type: "text/csv" });
  if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function SettingsView({ plan, onPlan, prefs, onPrefs, cycle, onBack, onStartNewCycle, onHistory }) {
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(null);
  const everyWeek = Object.entries(prefs.alwaysSwaps);
  const nameOf = (id) => [...PROGRAM.days.flatMap(d => d.exercises), ...EXERCISE_LIBRARY].find(e => e.id === id)?.name || id;
  const runExport = async () => {
    setExporting("Preparing…");
    try { await exportSets(prefs.customExercises); setExporting(null); }
    catch (e) { console.error(e); setExporting("Couldn't get your data. Check your connection and try again."); }
  };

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
        <label htmlFor="back-stage" style={{ fontSize: 12, color: "var(--text-secondary)" }}>Stage for this week</label>
        <select id="back-stage" value={plan.off ? "off" : currentStage(plan).stage.id}
          onChange={e => { const v = e.target.value; onPlan(p => v === "off" ? { ...p, off: true } : { ...switchStage(p, v), off: false }); }}
          style={{ display: "block", width: "100%", marginTop: 6, padding: "8px 10px", borderRadius: 8, border: "0.5px solid var(--border)", background: "var(--bg-primary)", fontSize: 14, color: "var(--text-primary)" }}>
          {BACK_STAGES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          <option value="off">Off (original 6-week program)</option>
        </select>
      </div>

      {everyWeek.length > 0 && (
        <div style={{ background: "var(--bg-secondary)", borderRadius: 12, padding: "0.875rem 1rem", marginBottom: "1.5rem" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>Swaps used every week</div>
          {everyWeek.map(([id, ex]) => (
            <div key={id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14, padding: "6px 0", color: "var(--text-primary)" }}>
              <span>{nameOf(id)} → {ex.name}</span>
              <button aria-label={`Stop swapping ${nameOf(id)}`} onClick={() => onPrefs(p => { const every = { ...p.alwaysSwaps }; delete every[id]; return { ...p, alwaysSwaps: every }; })}
                style={{ background: "none", border: "none", padding: 0, color: "#378ADD", fontSize: 13, cursor: "pointer" }}>Remove</button>
            </div>
          ))}
        </div>
      )}

      <button onClick={runExport}
        style={{ width: "100%", padding: "12px 0", borderRadius: 12, border: "0.5px solid var(--border)", background: "var(--bg-primary)", color: "var(--text-primary)", fontSize: 14, fontWeight: 500, cursor: "pointer" }}>
        Download my workout data
      </button>
      <div role="status" style={{ fontSize: 12, color: "var(--text-secondary)", margin: "6px 0 1.5rem" }}>{exporting || "Every set you've logged, as a spreadsheet file."}</div>

      <button onClick={() => setConfirming(true)}
        style={{ width: "100%", padding: "14px 0", borderRadius: 12, border: "none", background: "#D85A30", color: "#fff", fontSize: 15, fontWeight: 500, cursor: "pointer", marginBottom: "0.5rem" }}>
        Start New Cycle
      </button>
      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: "2rem" }}>
        Starts the whole plan over at Week 1 of Settle, with blank numbers. Cycle {cycle}'s logged sets are kept, not deleted.
      </div>

      <button onClick={onHistory} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 13, padding: 0 }}>
        Past cycles →
      </button>

      {confirming && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "1rem" }}>
          <div style={{ background: "var(--bg-primary)", borderRadius: 16, padding: "1.25rem", width: "100%", maxWidth: 360, border: "0.5px solid var(--border)" }}>
            <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)", marginBottom: 8 }}>Start Cycle {cycle + 1}?</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16, lineHeight: 1.5 }}>
              The whole plan starts over at Week 1 of Settle, with empty weights. All of Cycle {cycle}'s logged sets stay saved under Past Cycles.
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
        const rows = await sbAll(`workout_logs?select=cycle,logged_at&cycle=neq.${currentCycle}&${SETS_ONLY}`);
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
      const data = await sbAll(`workout_logs?select=log_key,weight,reps&cycle=eq.${c}&${SETS_ONLY}`);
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

const EMPTY_PREFS = { customExercises: [], swaps: {}, alwaysSwaps: {}, extraExercises: {}, setCounts: {}, updatedAt: 0 };
// Earlier versions kept these in separate, device-only keys.
function localPrefs() {
  const saved = loadJSON("pb_prefs", null);
  if (saved) return { ...EMPTY_PREFS, ...saved };
  const old = { customExercises: loadJSON("pb_customExercises", []), swaps: loadJSON("pb_swaps", {}), extraExercises: loadJSON("pb_extraExercises", {}) };
  const any = old.customExercises.length || Object.keys(old.swaps).length || Object.keys(old.extraExercises).length;
  return { ...EMPTY_PREFS, ...old, updatedAt: any ? 1 : 0 };
}

export default function App() {
  const [view, setView] = useState("workout");
  const [logs, setLogs] = useState({});
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("pb_theme") || "light");
  const [cycle, setCycle] = useState(() => parseInt(localStorage.getItem("pb_cycle")) || 1);
  // Plan progress and swaps are kept here and in Supabase, so every device matches.
  const [plan, setPlan] = useState(() => loadJSON("pb_plan", null));
  const [prefs, setPrefs] = useState(localPrefs);

  // Apply theme variables whenever theme changes
  useEffect(() => {
    applyTheme(theme === "light" ? LIGHT : DARK);
    localStorage.setItem("pb_theme", theme);
  }, [theme]);
  const toggleTheme = () => setTheme(t => t === "light" ? "dark" : "light");

  useEffect(() => { initDB(); return startSync(); }, []);

  // Home Screen apps can stay open for days. Start fresh on a new day, so the
  // next workout and anything logged on another device show up.
  useEffect(() => {
    const openedOn = today();
    const check = () => { if (document.visibilityState === "visible" && today() !== openedOn) window.location.reload(); };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);

  const synced = (setState) => (change) => setState(prev => ({ ...change(prev), guess: undefined, updatedAt: Date.now() }));
  const sentAt = useRef({ plan: 0, prefs: 0 }); // newest version sent to Supabase
  const onPlan = synced(setPlan);
  const onPrefs = synced(setPrefs);
  useEffect(() => {
    if (!ready || !plan) return;
    if (!plan.guess) saveJSON("pb_plan", plan);
    if (plan.updatedAt > sentAt.current.plan) { sentAt.current.plan = plan.updatedAt; save(PLAN_KEY, { reps: JSON.stringify(plan), cycle }); }
  }, [plan, ready]);
  useEffect(() => {
    if (!ready) return;
    saveJSON("pb_prefs", prefs);
    if (prefs.updatedAt > sentAt.current.prefs) { sentAt.current.prefs = prefs.updatedAt; save(PREFS_KEY, { reps: JSON.stringify(prefs), cycle }); }
  }, [prefs, ready]);

  // Keep a copy of this cycle's sets so the app still works with no signal.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => saveJSON("pb_logs", { cycle, logs }), 1000);
    return () => clearTimeout(t);
  }, [logs, cycle, ready]);

  const initDB = async () => {
    const localPlan = loadJSON("pb_plan", null);
    const mine = localPrefs();
    const cached = loadJSON("pb_logs", null);
    let current = cycle, loaded = null, remotePlan = null, remotePrefs = null, online = false;
    try {
      // Current cycle is whichever is higher: what this device remembers, or the
      // highest cycle any device has logged a set under.
      const top = await sb(`workout_logs?select=cycle&order=cycle.desc&limit=1`);
      current = Math.max(top?.[0]?.cycle || 1, cycle);
      let rows;
      [rows, remotePlan, remotePrefs] = await Promise.all([
        sbAll(`workout_logs?select=log_key,weight,reps&cycle=eq.${current}&${SETS_ONLY}`), readState(PLAN_KEY), readState(PREFS_KEY)]);
      loaded = Object.fromEntries(rows.map(r => [r.log_key, { weight: r.weight, reps: r.reps }]));
      online = true;
    } catch (e) {
      console.warn("Starting offline", e);
      if (cached?.cycle === current) loaded = cached.logs;
      else setNotice("Couldn't reach your saved workouts. You can still log sets, and they'll sync when you're back online.");
    }
    // Sets still waiting to upload are newer than anything in Supabase.
    const merged = { ...loaded, ...pendingSets(current) };

    // Newest copy wins. An older one waiting to upload must not overwrite it.
    if (remotePlan?.updatedAt > (localPlan?.updatedAt || 0)) dropPending(PLAN_KEY);
    if (remotePrefs?.updatedAt > mine.updatedAt) dropPending(PREFS_KEY);
    sentAt.current = { plan: remotePlan?.updatedAt || 0, prefs: remotePrefs?.updatedAt || 0 };

    let best = [remotePlan, localPlan].filter(p => p?.weeks?.length).sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!best) {
      // First time: carry on from the last workout logged in the original weeks.
      const old = loadJSON("pb_backPlan", null);
      best = { ...createPlan({ ...resumePoint(merged, PROGRAM.days.map(d => d.id)), stage: getStage(old?.stage)?.id }), off: old?.stage === "off",
        days: Object.fromEntries(Object.entries(old?.days || {}).filter(([, s]) => s !== "off")) };
      // Without the history there's no knowing where to resume, so don't keep this guess.
      if (!online && !cached) best.guess = true;
    }
    localStorage.setItem("pb_cycle", current);
    setCycle(current); setLogs(merged); setPlan(best);
    setPrefs(remotePrefs && remotePrefs.updatedAt > mine.updatedAt ? { ...EMPTY_PREFS, ...remotePrefs } : mine);
    setReady(true);
  };

  const onLog = (key, val) => {
    setLogs(prev => ({ ...prev, [key]: val }));
    save(key, { weight: val.weight, reps: val.reps, cycle });
  };

  const startNewCycle = () => {
    const newCycle = cycle + 1;
    localStorage.setItem("pb_cycle", newCycle);
    localStorage.setItem("pb_weekIdx", 0);
    setCycle(newCycle);
    onPlan(p => ({ ...createPlan(), off: p.off }));
    setLogs({});
    setView("workout");
  };

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "1.5rem 1rem 6.5rem", minHeight: "100vh", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      {notice && (
        <div role="status" style={{ background: "#FFF8E6", border: "0.5px solid #FAC775", borderRadius: 10, padding: "0.75rem 1rem", marginBottom: "1rem", fontSize: 13, color: "#854F0B" }}>
          {notice}
        </div>
      )}
      {!ready && <div style={{ fontSize: 14, color: "var(--text-secondary)", padding: "2rem 0", textAlign: "center" }}>Loading your workouts…</div>}
      {ready && (
        <>
          {view === "workout" && (
            <WorkoutView key={cycle} plan={plan} onPlan={onPlan} prefs={prefs} onPrefs={onPrefs} onAnalytics={() => setView("analytics")}
              onSettings={() => setView("settings")} logs={logs} onLog={onLog} theme={theme} toggleTheme={toggleTheme} cycle={cycle} />
          )}
          {view === "analytics" && <AnalyticsView onBack={() => setView("workout")} logs={logs} cycle={cycle} allTime />}
          {view === "settings" && (
            <SettingsView plan={plan} onPlan={onPlan} prefs={prefs} onPrefs={onPrefs} cycle={cycle} onBack={() => setView("workout")} onStartNewCycle={startNewCycle} onHistory={() => setView("history")} />
          )}
          {view === "history" && <HistoryView currentCycle={cycle} onBack={() => setView("settings")} />}
          {view === "workout" && <RestTimer />}
        </>
      )}
    </div>
  );
}
