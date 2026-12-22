// Back strength plan: a set of stages laid over the regular 6-week program.
// Upper-body work keeps following the normal week; each stage swaps the lower
// body, hinge, row and core work. You move stages by meeting the criteria, not
// by calendar week.
//
// Exercise ids here must not end in "_<other exercise id>" (e.g. use "kb_dl",
// not "kb_deadlift"), because "Prev" weights are matched by key suffix.

const BACK_EXERCISES = {
  curlup:         { name: "McGill Curl-Up", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds", note: "Hands under your lower back. Lift head and shoulders only slightly." },
  sideplank:      { name: "Side Plank", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds per side", note: "From your knees if the full version hurts." },
  birddog:        { name: "Bird Dog", sets: 3, bodyweight: true, unit: "holds", target: "3 sets · 5 × 10-sec holds per side", note: "Hips level, back still." },
  bridge:         { name: "Glute Bridge", sets: 3, bodyweight: true, target: "3 sets · 10–12 reps", note: "Only as high as is comfortable." },
  hip_hinge:      { name: "Bodyweight Hip Hinge", sets: 2, bodyweight: true, target: "2 sets · 10 slow reps", note: "Push hips back, flat back. Stop above any pain." },
  back_extension: { name: "Back Extension", sets: 3, bodyweight: true, target: "3 sets · 10–15 reps", note: "Bodyweight first. Finish in a straight line, don't lean back." },
  suitcase:       { name: "Suitcase Carry", sets: 3, unit: "yards", target: "3 sets · 30–40 yards per side", note: "One dumbbell or kettlebell, stay tall. Log yards per side." },
  pallof:         { name: "Pallof Press", sets: 3, target: "3 sets · 10 per side", note: "Don't let the cable twist you." },
  deadbug:        { name: "Dead Bug", sets: 3, bodyweight: true, target: "3 sets · 8 per side", note: "Lower back stays pressed down." },
  kb_dl:          { name: "Kettlebell Deadlift", sets: 3, suggested: 35, target: "3 sets · 8 reps, light", note: "Start around 35 lbs. Leave at least 3 reps in reserve." },
  trap_bar_pull:  { name: "Trap Bar or Block Pull", sets: 3, suggested: 165, target: "3 sets · 5 reps", note: "Start around 165 lbs, about 40% of your deadlift max. Leave 3 reps in reserve." },
  ab_wheel:       { name: "Ab Wheel", sets: 3, bodyweight: true, target: "3 sets · 6–10 reps", note: "From your knees. Stop before your back sags." },
  chest_row:      { name: "Chest-Supported Row", sets: 3, target: "3 sets · 8–12 reps", note: "Chest stays on the pad. Replaces bent-over rows." },
  split_squat:    { name: "Split Squat", sets: 3, bodyweight: true, target: "3 sets · 8–10 per side", note: "Only if pain-free. Start with bodyweight." },
  goblet_sq:      { name: "Goblet Squat", sets: 3, target: "3 sets · 8–10 reps", note: "Only as deep as you can keep your back flat." },
  light_sq:       { name: "Back Squat (light)", sets: 3, suggested: 185, target: "3 sets · 5 reps", note: "Start around 185 lbs, about half your max. Leave 3 reps in reserve." },
  seated_press:   { name: "Seated DB Press", sets: 3, target: "3 sets · 8–12 reps", note: "Back against the pad." },
  light_rdl:      { name: "RDL (light)", sets: 3, suggested: 95, target: "3 sets · 8 reps", note: "Skip for the first 4 weeks of this stage. Then start around 95 lbs." },
  return_dl:      { name: "Deadlift (building back)", sets: 3, target: "3 sets · 5 reps", note: "Start at your last trap bar weight or lighter. Add at most 5% a week, leave 3 reps in reserve." },
};

const BACK_EXERCISE = (id) => ({ id, ...BACK_EXERCISES[id] });

export const BACK_POOL = Object.keys(BACK_EXERCISES).map(BACK_EXERCISE);

const B3 = ["curlup", "sideplank", "birddog"];
const LOADED_BACK_EXT = { id: "back_extension", target: "3 sets · 8–12 reps, add weight", note: "Hold a plate or dumbbell. Add reps first, then about 5% weight." };
const HEAVY_CARRY = { id: "suitcase", sets: 4, target: "4 sets · 30–40 yards per side, heavier" };
const STEADY_ROW = "chest_row";

export const BACK_STAGES = [
  {
    id: "settle", name: "Settle", length: "Usually 1–3 weeks", minDays: 0,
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
    id: "control", name: "Control", length: "Weeks 1–3", minDays: 21,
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
    id: "build", name: "Build", length: "Weeks 4–7", minDays: 28,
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
    id: "reload", name: "Reload", length: "Weeks 8–12", minDays: 35,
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
    id: "return", name: "Return", length: "8+ weeks", minDays: 56,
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
    id: "full", name: "Full program", length: "Ongoing", minDays: 0,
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
