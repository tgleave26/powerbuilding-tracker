// Back strength plan: a set of stages laid over the regular 6-week program.
// Upper-body work keeps following the normal week; each stage swaps the lower
// body, hinge, row and core work. Everything runs on one count of weeks; you
// move stages at the end of a week, once the criteria are met.
//
// Exercise ids here must not end in "_<other exercise id>" (e.g. use "kb_dl",
// not "kb_deadlift"), because "Prev" weights are matched by key suffix.

const BACK_EXERCISES = {
  curlup:         { name: "McGill Curl-Up", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds", note: "Hands under your lower back. Lift head and shoulders only slightly. Log how many holds you did." },
  sideplank:      { name: "Side Plank", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds per side", note: "From your knees if the full version hurts." },
  birddog:        { name: "Bird Dog", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds per side", note: "Hips level, back still." },
  bridge:         { name: "Glute Bridge", sets: 3, bodyweight: true, target: "3 sets · 10–12 reps", note: "Only as high as is comfortable." },
  hip_hinge:      { name: "Bodyweight Hip Hinge", sets: 2, bodyweight: true, target: "2 sets · 10 slow reps", note: "Push hips back, flat back. Stop above any pain." },
  back_extension: { name: "Back Extension", sets: 3, bodyweight: true, target: "3 sets · 10–15 reps", note: "Bodyweight first. Finish in a straight line, don't lean back." },
  suitcase:       { name: "Suitcase Carry", sets: 3, unit: "yards", target: "3 sets · 30–40 yards per side", note: "One dumbbell or kettlebell, stay tall. Log yards per side." },
  pallof:         { name: "Pallof Press", sets: 3, target: "3 sets · 10 per side", note: "Don't let the cable twist you." },
  deadbug:        { name: "Dead Bug", sets: 3, bodyweight: true, target: "3 sets · 8 per side", note: "Lower back stays pressed down." },
  kb_dl:          { loadsBack: true, name: "Kettlebell Deadlift", sets: 3, suggested: 35, target: "3 sets · 8 reps, light", note: "Start around 35 lbs. Leave at least 3 reps in reserve." },
  trap_bar_pull:  { loadsBack: true, name: "Trap Bar or Block Pull", sets: 3, suggested: 165, target: "3 sets · 5 reps", note: "Start around 165 lbs, about 40% of your deadlift max. Leave 3 reps in reserve." },
  ab_wheel:       { name: "Ab Wheel", sets: 3, bodyweight: true, target: "3 sets · 6–10 reps", note: "From your knees. Stop before your back sags." },
  chest_row:      { name: "Chest-Supported Row", sets: 3, target: "3 sets · 8–12 reps", note: "Chest stays on the pad. Replaces bent-over rows." },
  split_squat:    { name: "Split Squat", sets: 3, bodyweight: true, target: "3 sets · 8–10 per side", note: "Only if pain-free. Start with bodyweight." },
  goblet_sq:      { name: "Goblet Squat", sets: 3, target: "3 sets · 8–10 reps", note: "Only as deep as you can keep your back flat." },
  light_sq:       { loadsBack: true, name: "Back Squat (light)", sets: 3, suggested: 185, target: "3 sets · 5 reps", note: "Start around 185 lbs, about half your max. Leave 3 reps in reserve." },
  seated_press:   { name: "Seated DB Press", sets: 3, target: "3 sets · 8–12 reps", note: "Back against the pad." },
  light_rdl:      { loadsBack: true, name: "RDL (light)", sets: 3, suggested: 95, target: "3 sets · 8 reps", note: "Skip for the first 4 weeks of this stage. Then start around 95 lbs." },
  return_dl:      { loadsBack: true, name: "Deadlift (building back)", sets: 3, target: "3 sets · 5 reps", note: "Start at your last trap bar weight or lighter. Add at most 5% a week, leave 3 reps in reserve." },
};

const BACK_EXERCISE = (id) => ({ id, ...BACK_EXERCISES[id] });

export const BACK_POOL = Object.keys(BACK_EXERCISES).map(BACK_EXERCISE);

const B3 = ["curlup", "sideplank", "birddog"];
const LOADED_BACK_EXT = { id: "back_extension", target: "3 sets · 8–12 reps, add weight", note: "Hold a plate or dumbbell. Add reps first, then about 5% weight." };
const HEAVY_CARRY = { id: "suitcase", sets: 4, target: "4 sets · 30–40 yards per side, heavier" };
const STEADY_ROW = "chest_row";

export const BACK_STAGES = [
  {
    id: "settle", name: "Settle", minWeeks: 1, planWeeks: 2,
    summary: "No hinging, squatting or leg press yet.",
    offDays: "Every day, rest days included: one round of curl-ups, side planks, bird dogs and bridges, plus two or three 10-minute walks.",
    criteria: ["A slow bodyweight hinge is 2 out of 10 pain or less", "It was no worse the next morning"],
    days: {
      legs1: [...B3, "bridge", "split_squat", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: [...B3, "bridge", "bench", "seated_press", "incline_db_p1", "lat_raises_p1", "face_pulls_p1"],
      pull1: [...B3, "bridge", STEADY_ROW, "lat_pulldown", "face_pulls_pull1", "db_curl_pull1"],
      legs2: [...B3, "bridge", "split_squat", "leg_ext_l2", "leg_curl", "calves"],
      push2: [...B3, "bridge", "bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2"],
      pull2: [...B3, "bridge", STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
  {
    id: "control", name: "Control", minWeeks: 3, planWeeks: 3,
    summary: "Core work every training day, and practise the hinge with no weight.",
    criteria: ["Everyday bending doesn't hurt", "Bodyweight hinges are pain-free"],
    days: {
      legs1: [...B3, "bridge", "hip_hinge", "leg_press_single", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: [...B3, "bridge", "hip_hinge", "bench", "seated_press", "incline_db_p1", "lat_raises_p1", "face_pulls_p1"],
      pull1: [...B3, "bridge", "hip_hinge", STEADY_ROW, "weighted_pullups_pull1", "face_pulls_pull1", "db_curl_pull1"],
      legs2: [...B3, "bridge", "hip_hinge", "split_squat", "leg_ext_l2", "leg_curl", "calves"],
      push2: [...B3, "bridge", "hip_hinge", "bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2"],
      pull2: [...B3, "bridge", "hip_hinge", STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
  {
    id: "build", name: "Build", minWeeks: 4, planWeeks: 4,
    summary: "Start loading your back: extensions, carries and a light kettlebell deadlift.",
    criteria: ["Kettlebell deadlifts stay at 2 out of 10 pain or less", "No flare in the last 2 weeks", "A physical therapist or doctor has examined my back"],
    days: {
      legs1: ["back_extension", "pallof", "goblet_sq", "leg_press_single", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: ["bench", "ohp_p1", "incline_db_p1", "lat_raises_p1", "face_pulls_p1", "birddog"],
      pull1: ["kb_dl", "suitcase", STEADY_ROW, "weighted_pullups_pull1", "face_pulls_pull1", "db_curl_pull1"],
      legs2: ["back_extension", "deadbug", "split_squat", "db_step_ups", "leg_ext_l2", "calves"],
      push2: ["bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2", "sideplank"],
      pull2: ["suitcase", "pallof", "deadbug", STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
  {
    id: "reload", name: "Reload", minWeeks: 5, planWeeks: 5,
    summary: "Heavier back work, with one light pull and one light squat day.",
    criteria: ["Pulls and squats stay at 2 out of 10 pain or less", "No flare in the last 4 weeks", "My back stays flat on side-on video"],
    days: {
      legs1: ["light_sq", "ab_wheel", "leg_press_single", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: ["bench", "ohp_p1", "incline_db_p1", "lat_raises_p1", "face_pulls_p1", "birddog"],
      pull1: ["trap_bar_pull", HEAVY_CARRY, STEADY_ROW, "weighted_pullups_pull1", "face_pulls_pull1", "db_curl_pull1"],
      legs2: ["split_squat", "db_step_ups", "leg_curl", "leg_ext_l2", "calves", "ab_wheel"],
      push2: ["bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2", "sideplank"],
      pull2: [LOADED_BACK_EXT, HEAVY_CARRY, STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
  {
    id: "return", name: "Return", minWeeks: 8, planWeeks: 8,
    summary: "Build deadlift and squat back up slowly. RDLs come back last.",
    criteria: ["Deadlift is at about 255 lbs for 3 sets of 5, with reps in reserve", "Squat is at about 230 lbs for 3 sets of 5, with reps in reserve", "No flare in the last 4 weeks"],
    days: {
      legs1: [{ id: "light_sq", name: "Back Squat (building back)", note: "Start from your last squat weight. Add at most 5% a week." }, "light_rdl", "leg_press_single", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: ["bench", "ohp_p1", "incline_db_p1", "lat_raises_p1", "face_pulls_p1", "birddog"],
      pull1: ["return_dl", HEAVY_CARRY, STEADY_ROW, "weighted_pullups_pull1", "face_pulls_pull1", "db_curl_pull1"],
      legs2: ["hack_squat", "db_step_ups", LOADED_BACK_EXT, "leg_ext_l2", "calves"],
      push2: ["bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2", "sideplank"],
      pull2: [LOADED_BACK_EXT, HEAVY_CARRY, STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
  {
    id: "full", name: "Full program", minWeeks: 0, planWeeks: 6,
    summary: "Regular squat, bench and deadlift waves, with back work kept in twice a week.",
    criteria: [],
    days: {
      legs1: ["squat", { id: "rdl", note: "Keep it light and build slowly." }, "leg_press_single", "leg_ext_l1", "leg_curl_l1", "hip_abductors"],
      push1: ["bench", "ohp_p1", "incline_db_p1", "lat_raises_p1", "face_pulls_p1", "birddog"],
      pull1: ["deadlift", HEAVY_CARRY, STEADY_ROW, "weighted_pullups_pull1", "face_pulls_pull1", "db_curl_pull1"],
      legs2: ["squat", "hack_squat", "db_step_ups", LOADED_BACK_EXT, "leg_ext_l2", "calves"],
      push2: ["bench", "cgbench_p2", "pushdowns_p2", "skulls_p2", "incline_db_p2", "sideplank"],
      pull2: [LOADED_BACK_EXT, HEAVY_CARRY, STEADY_ROW, "lat_pulldown_pull2", "rope_hammer_pull2", "incline_db_curl_pull2"],
    },
  },
];

export const getStage = (id) => BACK_STAGES.find(s => s.id === id) || null;

export const WARMUP = [
  "5 minutes of easy walking or cycling",
  "2 rounds: 5 bird dogs per side, 8 glute bridges",
  "Before any barbell lift or row: empty bar × 10, then 2–4 lighter sets before your working weight",
];

// Resolve a day's exercise list for a stage. `library` is every exercise the
// regular program and pool know about, so shared ids keep their history.
export function stageExercises(stage, day, library) {
  if (!stage) return day.exercises;
  return stage.days[day.id].map(entry => {
    const { id, ...overrides } = typeof entry === "string" ? { id: entry } : entry;
    const base = day.exercises.find(e => e.id === id) || (BACK_EXERCISES[id] ? BACK_EXERCISE(id) : library.find(e => e.id === id));
    if (!base) throw new Error(`Unknown exercise in back plan: ${id}`);
    return { ...base, ...overrides };
  });
}

// ---------------------------------------------------------------------------
// One timeline for both programs.
//
// plan = {
//   weeks:      [{ stage, startedAt, first }]  one entry per week so far; the
//               last one is the current week. `first` marks the start of a stage.
//   waveOffset: which of the 6 bench/squat/deadlift waves plan week 1 uses
//   dayStart:   which of the 6 training days plan week 1 opens with
//   days:       { [dayId]: stage used when that day was logged }
//   done:       { [dayId]: true } workouts finished
//   loggedOn:   { [dayId]: "YYYY-MM-DD" } last date a set was logged
//   off:        true to use the original 6-week program instead
//   updatedAt:  newest copy wins when devices disagree
// }
// Plan weeks are stored as _w6, _w7, ... so they never collide with sets logged
// in the original weeks 1-6 (_w0 to _w5) of the same cycle.
export const PLAN_WEEK_BASE = 6;
const DAYS_PER_WEEK = 5;
const DAY_MS = 86400000;

export function createPlan({ stage = BACK_STAGES[0].id, waveOffset = 0, dayStart = 0, now = Date.now() } = {}) {
  return { weeks: [{ stage, startedAt: now, first: true }], waveOffset, dayStart, days: {}, done: {}, loggedOn: {}, off: false, updatedAt: 0 };
}

// Pick up from the last original-program workout logged in this cycle.
export function resumePoint(logs, dayIds) {
  let last = null;
  Object.entries(logs).forEach(([k, v]) => {
    const m = k.match(/^(?:c\d+_)?([a-z]+\d)_w(\d+)_/);
    if (!m || !(v?.weight || v?.reps)) return;
    const w = +m[2], d = dayIds.indexOf(m[1]);
    if (w >= PLAN_WEEK_BASE || d < 0) return;
    const slot = (d - (w * DAYS_PER_WEEK) % 6 + 6) % 6;
    if (!last || w > last.w || (w === last.w && slot > last.slot)) last = { w, d, slot };
  });
  return last ? { waveOffset: last.w, dayStart: (last.d + 1) % 6 } : { waveOffset: 0, dayStart: 0 };
}

// Every week so far, plus the ones still to come if each stage goes to plan.
export function timeline(plan) {
  const weeks = plan.weeks.map(w => ({ stage: w.stage }));
  const cur = currentStage(plan);
  for (let i = cur.weekInStage; i < cur.stage.planWeeks; i++) weeks.push({ stage: cur.stage.id });
  BACK_STAGES.slice(BACK_STAGES.indexOf(cur.stage) + 1).forEach(s => {
    for (let i = 0; i < s.planWeeks; i++) weeks.push({ stage: s.id });
  });
  // The regular waves restart from week 1 when the full program begins.
  let fullFrom = -1;
  return weeks.map((w, i) => {
    if (w.stage !== "full") fullFrom = -1;
    else if (fullFrom < 0) fullFrom = i;
    return { ...w, wave: fullFrom >= 0 ? (i - fullFrom) % 6 : (plan.waveOffset + i) % 6 };
  });
}

export function currentStage(plan) {
  let start = plan.weeks.length - 1;
  while (start > 0 && !plan.weeks[start].first) start--;
  return { stage: getStage(plan.weeks[start].stage), weekInStage: plan.weeks.length - start, startedAt: plan.weeks[start].startedAt };
}

export const planDayIndexes = (plan, week) =>
  Array.from({ length: DAYS_PER_WEEK }, (_, i) => (plan.dayStart + week * DAYS_PER_WEEK + i) % 6);

// A stage needs its weeks of training and roughly that much calendar time, so
// five workouts in five days can't rush it.
export function daysUntilMove(plan, now = Date.now()) {
  const { stage, startedAt } = currentStage(plan);
  return Math.max(0, stage.minWeeks * 7 - 2 - Math.floor((now - startedAt) / DAY_MS));
}

export function nextWeek(plan, stage, now = Date.now()) {
  const same = plan.weeks[plan.weeks.length - 1].stage === stage;
  return { ...plan, weeks: [...plan.weeks, { stage, startedAt: now, ...(same ? {} : { first: true }) }] };
}

// Only offered while the new week has nothing logged.
export const undoWeek = (plan) => (plan.weeks.length > 1 ? { ...plan, weeks: plan.weeks.slice(0, -1) } : plan);

// Changing stage mid-week (a flare-up, or by hand) restarts the count for it.
export function switchStage(plan, stage, now = Date.now()) {
  const last = plan.weeks[plan.weeks.length - 1];
  if (last.stage === stage) return plan;
  return { ...plan, weeks: [...plan.weeks.slice(0, -1), { stage, startedAt: now, first: true }] };
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Finished if you tapped Complete, or logged sets on an earlier day.
export const isDayDone = (plan, dayId, hasSets) =>
  !!plan.done[dayId] || (hasSets && !!plan.loggedOn[dayId] && plan.loggedOn[dayId] < today());
