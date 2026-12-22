import { useState, useEffect } from "react";
import { searchExercises } from "./exercises.js";

const field = { width: "100%", padding: "10px 12px", borderRadius: 10, border: "0.5px solid var(--border)", background: "var(--bg-secondary)", fontSize: 16, color: "var(--text-primary)" };
const label = { display: "block", fontSize: 13, color: "var(--text-secondary)", margin: "12px 0 4px" };

function AddExercise({ groups, initialName, onSave, onBack }) {
  const [name, setName] = useState(initialName);
  const [group, setGroup] = useState(groups[0]);
  const [bodyweight, setBodyweight] = useState(false);
  const ready = !!name.trim();
  const save = () => {
    if (!ready) return;
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    onSave({ id: `custom_${slug || "exercise"}_${Date.now().toString(36)}`, name: name.trim(), muscleGroup: group, sets: 3, rpe: true, ...(bodyweight && { bodyweight: true }) });
  };
  return (
    <div style={{ padding: "0 1rem 1rem" }}>
      <label style={label} htmlFor="new-ex-name">Exercise name</label>
      <input id="new-ex-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Cable Crossover" onKeyDown={e => e.key === "Enter" && save()} style={field} />
      <label style={label} htmlFor="new-ex-group">Muscle group</label>
      <select id="new-ex-group" value={group} onChange={e => setGroup(e.target.value)} style={field}>{groups.map(g => <option key={g}>{g}</option>)}</select>
      <label style={{ ...label, display: "flex", gap: 8, alignItems: "center", margin: "14px 0" }}>
        <input type="checkbox" checked={bodyweight} onChange={e => setBodyweight(e.target.checked)} /> Can be done without weight
      </label>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onBack} style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: "0.5px solid var(--border)", background: "transparent", color: "var(--text-primary)", fontSize: 14, cursor: "pointer" }}>Back</button>
        <button onClick={save} disabled={!ready} style={{ flex: 1, padding: "12px 0", borderRadius: 10, border: "none", background: ready ? "#378ADD" : "var(--bg-secondary)", color: ready ? "#fff" : "var(--text-tertiary)", fontSize: 14, fontWeight: 500, cursor: ready ? "pointer" : "not-allowed" }}>Add and use</button>
      </div>
    </div>
  );
}

function Sheet({ current, pool, exclude, onSelect, onAddCustom, onClose, canRepeat, flagBack }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(() => Object.keys(pool).find(g => current && g !== "Back Strength" && pool[g].some(e => e.name === current.name)) || null);
  const [always, setAlways] = useState(false);
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = before; window.removeEventListener("keydown", esc); };
  }, []);

  const groups = Object.keys(pool);
  const taken = (ex) => exclude.some(e => e.id === ex.id || e.name === ex.name);
  const results = searchExercises(group && !query.trim() ? { [group]: pool[group] } : pool, query).filter(r => r.ex.id !== current?.id && !taken(r.ex));
  const pick = (ex) => { onSelect(ex, always); onClose(); };
  const chip = (on) => ({ flexShrink: 0, padding: "7px 12px", borderRadius: 20, fontSize: 13, cursor: "pointer", border: `1.5px solid ${on ? "#378ADD" : "var(--border)"}`, background: on ? "#E6F1FB" : "transparent", color: on ? "#185FA5" : "var(--text-secondary)" });

  let lastGroup = null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", zIndex: 1000, display: "flex", justifyContent: "center", alignItems: "flex-start", paddingTop: "max(16px, env(safe-area-inset-top, 0px))" }}>
      <div role="dialog" aria-label={current ? `Swap ${current.name}` : "Add exercise"} onClick={e => e.stopPropagation()}
        style={{ background: "var(--bg-primary)", borderRadius: 16, width: "calc(100% - 24px)", maxWidth: 456, maxHeight: "calc(100dvh - 40px)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.875rem 1rem 0.5rem" }}>
          <div style={{ fontWeight: 500, fontSize: 16, color: "var(--text-primary)" }}>{adding ? "New exercise" : current ? `Swap ${current.name}` : "Add exercise"}</div>
          <button aria-label="Close" onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)", fontSize: 24, lineHeight: 1, padding: "4px 8px" }}>×</button>
        </div>
        {adding ? (
          <AddExercise groups={groups} initialName={query} onBack={() => setAdding(false)} onSave={ex => { onAddCustom(ex); pick(ex); }} />
        ) : (
          <>
            <div style={{ padding: "0 1rem" }}>
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name, muscle or equipment" aria-label="Search exercises" autoComplete="off" style={field} />
            </div>
            {!query.trim() && (
              <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "10px 1rem 4px", flexShrink: 0 }}>
                <button onClick={() => setGroup(null)} style={chip(!group)}>All</button>
                {groups.map(g => <button key={g} onClick={() => setGroup(g)} style={chip(group === g)}>{g}</button>)}
              </div>
            )}
            {canRepeat && (
              <label style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 1rem 4px", fontSize: 13, color: "var(--text-primary)", cursor: "pointer" }}>
                <input type="checkbox" checked={always} onChange={e => setAlways(e.target.checked)} /> Use this swap every week
              </label>
            )}
            <div style={{ overflowY: "auto", padding: "4px 1rem 1rem", overscrollBehavior: "contain" }}>
              {results.map(({ ex, group: g }) => {
                const head = !query.trim() && g !== lastGroup;
                lastGroup = g;
                return (
                  <div key={ex.id}>
                    {head && <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text-secondary)", padding: "12px 0 4px" }}>{g}</div>}
                    <button onClick={() => pick(ex)} style={{ width: "100%", textAlign: "left", padding: "11px 0", background: "none", border: "none", borderBottom: "0.5px solid var(--border)", cursor: "pointer", fontSize: 15, color: "var(--text-primary)" }}>
                      {ex.name}
                      {query.trim() && <span style={{ fontSize: 12, color: "var(--text-tertiary)", marginLeft: 8 }}>{g}</span>}
                      {flagBack(ex) && <span style={{ display: "block", fontSize: 12, color: "#B5651D", marginTop: 2 }}>Loads your lower back. Not part of this stage.</span>}
                    </button>
                  </div>
                );
              })}
              {results.length === 0 && <div style={{ fontSize: 14, color: "var(--text-secondary)", padding: "16px 0 4px" }}>No match in the library.</div>}
              <button onClick={() => setAdding(true)} style={{ width: "100%", marginTop: 12, padding: "11px 0", borderRadius: 10, border: "0.5px dashed var(--border-strong)", background: "transparent", color: "var(--text-primary)", fontSize: 14, cursor: "pointer" }}>
                {query.trim() ? `Add "${query.trim()}" as a new exercise` : "Add your own exercise"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function ExercisePicker({ current, disabled, ...rest }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button disabled={disabled} data-ex={current?.name} onClick={() => setOpen(true)} style={current
        ? { fontWeight: 500, fontSize: 15, color: "var(--text-primary)", background: "none", border: "none", borderBottom: "1px dashed var(--border-strong)", padding: "0 2px 2px 0", cursor: "pointer", textAlign: "left" }
        : { width: "100%", padding: "11px 0", borderRadius: 8, border: "0.5px dashed var(--border-strong)", background: "transparent", cursor: "pointer", fontSize: 14, color: "var(--text-secondary)" }}>
        {current ? <>{current.name} <span aria-hidden="true" style={{ color: "var(--text-tertiary)", fontSize: 12 }}>▾</span></> : "+ Add exercise to workout"}
      </button>
      {open && <Sheet current={current} onClose={() => setOpen(false)} {...rest} />}
    </>
  );
}
