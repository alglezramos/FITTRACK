// r109: tres rutinas full body (A, B, C). state.day = rutina elegida (1 = A, 2 = B, 3 = C).
const DAYS = ["Full body · cuádriceps, pecho y dorsal", "Full body · cadena posterior y espalda", "Full body · potencia, glúteo y brazos"];
const DAY_NAMES = ["Full body · Tren anterior", "Full body · Cadena posterior", "Full body · Potencia y brazos"];
// r110: semana tipo configurable en Perfil (lunes a domingo). Sin configurar: L A · M B · X C · J A · V B.
const FALLBACK_WEEK = [1, 2, 3, 1, 2, 0, 0].map((r, i) => ({ r, judo: [0, 2, 4].includes(i), minutes: [1, 3, 5].includes(i) ? 60 : 0 }));
const weekPlanNow = () => (window.FitCore ? FitCore.weekPlan(FitStore.get("program") || {}) : FALLBACK_WEEK);
// Rutina programada por día de la semana (0 = lunes; 0 = sin pesas).
const schedAt = (i) => (weekPlanNow()[i] || {}).r || 0;
// Actividad complementaria del día de la semana.
const cardioAt = (i) => {
  const d = weekPlanNow()[i] || {};
  return (window.FitCore && FitCore.cardioLabel(d)) || (d.r ? "Solo pesas" : "Descanso");
};
const dowOf = (dt) => (new Date(dt + "T12:00:00Z").getUTCDay() + 6) % 7;
// Ejercicios de una rutina, con el calentamiento al inicio y el cardio final al cierre.
// r129: orden fijo: calentamiento y fuerza → cardio final → retos (en su propia sección).
const exGroup = (x) => (x.goal ? 2 : x.every === "end" ? 1 : 0);
const baseRoutine = (r) =>
  EXERCISES.filter((x) => r >= 1 && (x.day === r || (x.every && (!x.only || x.only.includes(r)))))
    .map((x, i) => [x, i])
    .sort((a, b) => exGroup(a[0]) - exGroup(b[0]) || a[1] - b[1])
    .map(([x]) => x);
// r168: las rutinas A, B y C se pueden editar (state.routineEdits). Los ejercicios conservan su id, así que el
// historial de cargas sigue; «skip» son las actividades sin carga (calentamiento, cardio final, retos) que se quitaron.
const exerciseBase = (key) => EXERCISES.find((x) => x.id === key) || gymBase.get(key);
const withTarget = (x, n, reps) => {
  const m = /(\d+)\s*series\s*[×x]\s*(\d+)/i.exec(x.sets || "");
  return m && +m[1] === n && +m[2] === reps ? x.sets : n + " series × " + reps;
};
const defaultRoutine = (r) => {
  const base = baseRoutine(r),
    edit = state.routineEdits?.[r];
  if (!edit || !Array.isArray(edit.items)) return base;
  const extras = base.filter((x) => x.unit && !(edit.skip || []).includes(x.id));
  const loads = edit.items.flatMap(({ key, n, reps, weightLb, restSec }) => {
    const x = exerciseBase(key);
    return x ? [{ ...x, id: key, day: r, sets: withTarget(x, n, reps), weightLb, restSec }] : [];
  });
  return [...extras.filter((x) => x.every === "start"), ...loads, ...extras.filter((x) => x.every !== "start")];
};
const gymBase = new Map((window.EvoCatalog || []).map(x=>[x.id,x]));
// r169: una rutina propia puede llevar retos (push-ups, sentadillas…) entre sus ejercicios. Van en plan.goals
// ({goal, n rondas, reps por ronda, at = posición}) y al completarlos se suman a Retos como en las rutinas A, B y C.
const GOAL_NAMES={pushups:"Push-ups",squats:"Sentadillas",abs:"Abdominales",pullups:"Pull-ups"};
const goalBase=goal=>EXERCISES.find(x=>x.goal===goal&&Object.hasOwn(GOAL_NAMES,goal));
function customRoutine(r) {
  const plan = state.gymPlans?.[r];
  if (!Number.isSafeInteger(r) || r<4 || !Array.isArray(plan?.items)) return [];
  const list=plan.items.flatMap(item=>{
    const {key,n,reps,weightLb,restSec}=item||{};
    const x = gymBase.get(key);
    if(!x || !Number.isInteger(n) || n<1 || n>20 || !Number.isInteger(reps) || reps<1 || reps>200) return [];
    return [{...x, id:"custom-"+r+"-"+key, day:r, sets:n+" series × "+reps,weightLb,restSec}];
  });
  if(!list.length)return list;
  for(const {goal,n,reps,at} of [...(plan.goals||[])].sort((a,b)=>a.at-b.at)){
    const x=goalBase(goal);
    if(x)list.splice(at,0,{...x,id:"custom-"+r+"-"+x.id,day:r,name:GOAL_NAMES[goal],sets:n*reps+" en total · "+n+" × "+reps,n,reps});
  }
  return list;
}
const planNumbers=()=>Object.keys(state.gymPlans||{}).map(Number).filter(r=>customRoutine(r).length);
const planName=r=>state.routineEdits?.[r]?.name || DAY_NAMES[r-1] || String(state.gymPlans?.[r]?.name||"Mi rutina");
const validPlan=r=>[1,2,3].includes(r)||!!customRoutine(r).length;
// r168: una rutina eliminada sale de la lista y del plan desde su fecha; antes de ella sigue valiendo, para no alterar el historial.
const retired=(r,dt)=>{const d=state.routineDeleted?.[r];return !!d&&(!dt||dt>=d);};
const usable=(r,dt)=>validPlan(r)&&!retired(r,dt);
const routineList=()=>[1,2,3,...planNumbers()].filter(r=>!retired(r));
const isoToday=()=>{const t=new Date();return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,10);};
const nextDay=dt=>new Date(Date.parse(dt+"T12:00:00Z")+864e5).toISOString().slice(0,10);
function activePair(){
  const pair=state.gymActive;
  return Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(r=>r!==3&&validPlan(r))?[...pair]:[1,2];
}
// r162: las posiciones antiguas A/B siguen resolviéndose sin migrar los registros.
function resolveScheduled(slot,p=FitStore.get("program")||{},dt) {
  const r=p.weekPlanDirect?slot:(activePair()[slot-1]??slot);
  return usable(r,dt)?r:0;
}
function plannedFor(dt){return resolveScheduled(dt?schedAt(dowOf(dt)):0,undefined,dt);}
window.fitRoutineName=planName;
window.fitRoutineOptions=()=>routineList().map(id=>({id,name:planName(id)}));
window.fitWeekPlanDirect=p=>FitCore.weekPlan(p).map(d=>({...d,r:resolveScheduled(d.r,p)}));
function pickRoutine(r){
  if(!usable(r,sheetDate())||FitStore.isLocked())return false;
  const prev={day:state.day,routineByDate:state.routineByDate};
  state.day=r;
  const dt=sheetDate(),dates={...state.routineByDate};
  if(dt){if(plannedFor(dt)===r)delete dates[dt];else dates[dt]=r;}
  state.routineByDate=dates;
  if(save()){render();return true}
  Object.assign(state,prev);render();return false;
}
function activatePlan(r,select,plan){
  if(!plan||!Number.isSafeInteger(r)||r<4||state.gymPlans?.[r]||FitStore.isLocked())return false;
  const previous=state.gymPlans;
  state.gymPlans={...previous,[r]:plan};
  if(select){if(pickRoutine(r))return true;}
  else if(save()){render();return true;}
  state.gymPlans=previous;render();return false;
}
// Guarda un cambio de rutinas; si no se puede guardar, lo deshace.
function commitRoutines(change){
  if(FitStore.isLocked())return false;
  const prev={...state};
  Object.assign(state,change);
  if(save()){render();window.fitRoutinesChanged?.();return true;}
  for(const k of Object.keys(change))if(k in prev)state[k]=prev[k];else delete state[k];
  render();return false;
}
// Los días pasados del ciclo guardan cuántos ejercicios tenía su rutina: editarla no cambia su cumplimiento.
function countsBeforeEdit(r){
  const p=FitStore.get("program")||{},out={...state.routineCount},t=isoToday();
  if(!p.start)return out;
  for(let dt=p.start,n=0;dt<t&&n<112;dt=nextDay(dt),n++)
    if(out[dt]==null&&window.fitRoutineFor(dt)===r)out[dt]=routineEx(r).length;
  return out;
}
function updateRoutine(r,plan,skip=[]){
  if(!usable(r)||!plan?.items?.length)return false;
  const change={routineCount:countsBeforeEdit(r)};
  if(r<4)change.routineEdits={...state.routineEdits,[r]:{name:plan.name,items:plan.items,skip}};
  else change.gymPlans={...state.gymPlans,[r]:{...state.gymPlans[r],...plan}};
  return commitRoutines(change);
}
function resetRoutine(r){
  if(!state.routineEdits?.[r])return false;
  const routineEdits={...state.routineEdits};delete routineEdits[r];
  return commitRoutines({routineCount:countsBeforeEdit(r),routineEdits});
}
const trainedOn=dt=>Object.entries(state.completedDates||{}).some(([k,d])=>d===dt&&state.completed[k])||Object.values(state.sets||{}).some(a=>(a||[]).some(z=>z&&z.done&&z.d===dt));
function deleteRoutine(r){
  if(!usable(r)||routineList().length<2)return false;
  // Si hoy ya se entrenó con ella, la hoja de hoy se conserva y sale desde mañana.
  const t=isoToday(),from=trainedOn(t)&&window.fitRoutineFor(t)===r?nextDay(t):t;
  return commitRoutines({routineDeleted:{...state.routineDeleted,[r]:from}});
}
function restoreRoutine(r){
  if(!state.routineDeleted?.[r])return false;
  const routineDeleted={...state.routineDeleted};delete routineDeleted[r];
  return commitRoutines({routineDeleted});
}
// r168: cerrar el entreno aunque falten ejercicios. Lo no hecho no se marca como hecho.
const sessionClosed=(dt=sheetDate())=>!!dt&&state.sessionsClosed?.[dt]!=null&&state.sessionsClosed[dt]===routineFor(dt);
window.fitSessionClosed=sessionClosed;
function closeSession(close=true){
  const dt=sheetDate();if(!dt)return false;
  const all={...state.sessionsClosed};
  if(close)all[dt]=routineFor(dt);else delete all[dt];
  return commitRoutines({sessionsClosed:all});
}
const routineEx = r => {
  const selected = customRoutine(r);
  return selected.length ? selected : defaultRoutine(r);
};
window.fitRoutineEx = routineEx;
window.fitDayCardio = (dt) => (dt ? cardioAt(dowOf(dt)) : "");
let state = { day: 1, week: 1, weights: {}, completed: {} };
try {
  const s = FitStore.get("strength");
  if (s && typeof s === "object") {
    state = { ...state, ...s };
  }
} catch (e) {}
const $ = (id) => document.getElementById(id);
// r117: los retos de repeticiones de la rutina (ejercicios con «goal») se suman solos a Retos al marcarlos.
// Cada registro tiene un id fijo por ejercicio, semana y día: marcar, cambiar o desmarcar lo reemplaza.
function syncReto(id) {
  const x = exById(id);
  if (!x || !x.goal) return;
  const key = weightKey(id),
    lid = "rutina-" + key,
    p = FitStore.get("program") || {};
  p.challenges ??= {};
  for (const ch of Object.values(p.challenges)) if (ch && Array.isArray(ch.logs)) ch.logs = ch.logs.filter((l) => l.id !== lid);
  const reps = Math.round(Number(state.weights[key]) || 0),
    date = (state.completedDates || {})[key] || recordDate();
  if (state.completed[key] && reps > 0 && reps <= 10000 && date) {
    const g = FitCore.goals(),
      names = { pushups: "Push-ups", abs: "Abdominales", pullups: "Pull-ups", squats: "Sentadillas" };
    p.challenges[state.week] ??= { goals: Object.keys(names).map((k) => ({ id: k, name: names[k], target: Math.round(g[k]) })), logs: [] };
    p.challenges[state.week].logs.push({ id: lid, goal: x.goal, reps, date });
  }
  try {
    FitStore.set("program", p);
  } catch (e) {
    if (!e.conflict && !e.locked) alert("No se pudo sumar el reto. Revisa el almacenamiento del navegador.");
  }
}
const save = () => {
  try {
    FitStore.set("strength", state);
    return true;
  } catch (e) {
    if (!e.conflict && !e.locked) alert("No se pudieron guardar los datos. Revisa el almacenamiento del navegador.");
    return false;
  }
};
// r109: cada registro es de un ejercicio en una semana y un día (0 = primer día de la semana del programa).
// Formato: «id-wN-dD». Así la misma rutina dos veces en la semana no se pisa.
const KEY_RE = /^(.*)-w(\d+)(?:-d(\d))?$/;
const keyOf = (id, w, d) => id + "-w" + w + "-d" + d;
const curDay = () => {
  const p = FitStore.get("program") || {};
  return Number.isInteger(p.recordDay) && p.recordDay >= 0 && p.recordDay < 7 ? p.recordDay : 0;
};
const weightKey = (id) => keyOf(id, state.week, curDay());
// r106: número de semanas del programa (Opciones → Duración).
const W = () => FitStore.weeks();
// Pesos de fuerza: siempre se guardan en libras. Se pueden registrar en kg o lb.
const KG_TO_LB = 2.20462;
const round1 = (n) => Math.round(n * 10) / 10;
const fmtW = (n) => String(round1(Number(n))).replace(".", ",");
// Ejercicios con carga: los que no tienen otra unidad (min, rep).
const isLoad = (id) => {
  const x = exById(id);
  return !!x && !x.unit;
};
// Convierte una sola vez los pesos antiguos (guardados en kg) a libras.
function normalizeStrengthUnits(st) {
  st.weights ??= {};
  if (st.weightUnit !== "lb") {
    for (const [k, v] of Object.entries(st.weights)) {
      if (isLoad(k.replace(/-w\d+(?:-d\d)?$/, "")) && Number.isFinite(Number(v))) st.weights[k] = round1(Number(v) * KG_TO_LB);
    }
    for (const sets of Object.values(st.sets || {}))
      for (const z of sets || []) if (z && z.w > 0) z.w = round1(z.w * KG_TO_LB);
    st.weightUnit = "lb";
  }
  if (!["lb", "kg"].includes(st.inputUnit)) st.inputUnit = "lb";
  return st;
}
if (state.weightUnit !== "lb" || !state.inputUnit) {
  normalizeStrengthUnits(state);
  save();
}
// r109: pasa los registros «id-wN» a «id-wN-dD» (una sola vez). Antes guarda una copia completa.
if (!state.keysV2 && window.FitStrengthKeys) {
  const p = FitStore.get("program") || {};
  const t = new Date(),
    iso = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const n = p.start ? Math.round((Date.parse(iso + "T12:00:00Z") - Date.parse(p.start + "T12:00:00Z")) / 86400000) : -1;
  const fromWeek = n >= 0 ? Math.min(W(), Math.floor(n / 7) + 1) : 1;
  try {
    const raw = localStorage.getItem("fittrack.data.v2");
    if (raw && !localStorage.getItem("fittrack.data.v2.antes-r109")) localStorage.setItem("fittrack.data.v2.antes-r109", raw);
  } catch (e) {}
  const r = FitStrengthKeys.migrate(state, { start: p.start, legacyDay: window.EXERCISES_LEGACY_DAY || {}, fromWeek });
  state = r.strength;
  save();
}
// ── Series ───────────────────────────────────────────────────────────────
// Objetivo de series × repeticiones a partir del texto del ejercicio ("3 series × 10 …").
const target = (x) => {
  const m = /(\d+)\s*series\s*[×x]\s*(\d+)/i.exec((x && x.sets) || "3 series × 10 repeticiones");
  return { n: m ? Number(m[1]) : 3, reps: m ? Number(m[2]) : 10, ...(Number.isFinite(x?.weightLb)&&x.weightLb>0?{weightLb:x.weightLb}:{}), ...(Number.isInteger(x?.restSec)&&x.restSec>=0&&x.restSec<=600?{restSec:x.restSec}:{}) };
};
function exById(id) {
  const m = /^custom-([0-9]+)-(.+)$/.exec(id);
  return m ? customRoutine(+m[1]).find(x=>x.id===id) || exerciseBase(m[2]) : (state.routineEdits?.[state.day] && defaultRoutine(state.day).find(e=>e.id===id)) || exerciseBase(id);
}
const toShow = (lb) => (state.inputUnit === "kg" ? round1(lb / KG_TO_LB) : round1(lb));
const toLb = (v) => (state.inputUnit === "kg" ? round1(v * KG_TO_LB) : round1(v));
const recordDate = () => {
  const p = FitStore.get("program") || {};
  return window.fitSheetDate ? window.fitSheetDate() : p.start ? FitCalendar.date(p.start, state.week, p.recordDay || 0) : "";
};
// Series de un ejercicio en una sesión (semana w, día d). Si solo hay peso del formato antiguo, se infieren.
function setsOf(id, w, d = curDay()) {
  const k = keyOf(id, w, d);
  state.sets ??= {};
  if (Array.isArray(state.sets[k])) return state.sets[k];
  if (state.weights[k] != null) {
    const t = target(exById(id));
    return Array.from({ length: t.n }, () => ({ w: Number(state.weights[k]), r: t.reps, done: !!state.completed[k] }));
  }
  return null;
}
const hasData = (sets) => !!sets && sets.some((z) => z.done || z.w > 0);
// Sesiones archivadas: si un ejercicio se repite otra fecha en la misma clave,
// la sesión anterior se guarda aquí con su fecha en lugar de sobrescribirse.
const archived = (id, w, d) => (state.archive || []).filter((a) => a.id === id && (w == null || a.week === w) && (d == null || a.d == null || a.d === d));
// r109: sesiones (semana, día) con registros de un ejercicio, de la más antigua a la más reciente.
function sessionsOf(id) {
  const seen = new Set(),
    out = [];
  for (const k of [...Object.keys(state.sets || {}), ...Object.keys(state.weights || {})]) {
    const m = KEY_RE.exec(k);
    if (!m || m[1] !== id || m[3] == null || seen.has(k)) continue;
    seen.add(k);
    out.push({ w: Number(m[2]), d: Number(m[3]) });
  }
  return out.sort((a, b) => a.w - b.w || a.d - b.d);
}
// Letra del día de la semana de una sesión (L, M, X, J, V, S, D).
function sesDay(w, d) {
  const p = FitStore.get("program") || {},
    dt = window.FitCalendar && p.start ? FitCalendar.date(p.start, w, d) : "";
  return dt ? "LMXJVSD"[dowOf(dt)] : "";
}
const before = (a, w, d) => a.w < w || (a.w === w && a.d < d);
function prevSession(id) {
  const w = state.week,
    d = curDay(),
    list = sessionsOf(id).filter((x) => before(x, w, d)).reverse();
  for (const x of list) {
    const s = setsOf(id, x.w, x.d);
    if (hasData(s)) return { week: x.w, day: x.d, sets: s };
  }
  // r106: al empezar un ciclo nuevo, la referencia es la última sesión del ciclo anterior.
  const last = window.FitCycles && FitCycles.previousSession(FitStore.get("program") || {}, id);
  return last ? { week: last.week, sets: last.sets, cycle: true } : null;
}
// r106: sesiones anteriores con series hechas (más reciente primero), para sugerir la carga.
function recentSessions(id, n = 2) {
  const out = [],
    w = state.week,
    d = curDay();
  for (const x of sessionsOf(id).filter((x) => before(x, w, d)).reverse()) {
    if (out.length >= n) break;
    const s = setsOf(id, x.w, x.d);
    if (s && s.some((z) => z && z.done)) out.push(s);
  }
  if (out.length < n) {
    const last = window.FitCycles && FitCycles.previousSession(FitStore.get("program") || {}, id);
    if (last && last.sets.some((z) => z && z.done)) out.push(last.sets);
  }
  return out;
}
const topOf = (sets) => (sets || []).filter((z) => z.done && z.w > 0).reduce((m, z) => Math.max(m, z.w), 0);
// Mejor peso completado en cualquier sesión distinta de la actual (récord previo).
function bestOf(id) {
  let best = 0;
  const w = state.week,
    d = curDay();
  for (const x of sessionsOf(id)) if (!(x.w === w && x.d === d)) best = Math.max(best, topOf(setsOf(id, x.w, x.d)));
  for (const a of archived(id)) best = Math.max(best, topOf(a.sets));
  return best;
}
// Crea las series de la sesión actual (si no existen) a partir de lo que muestra la tarjeta.
function ensureSets(id) {
  const k = weightKey(id);
  state.sets ??= {};
  const cur = state.sets[k];
  if (Array.isArray(cur)) {
    // Otra fecha en la misma clave: archiva la sesión anterior.
    const today = recordDate(),
      doneDates = [...new Set(cur.filter((z) => z.done && z.d).map((z) => z.d))];
    if (today && doneDates.length && !doneDates.includes(today)) {
      state.archive ??= [];
      state.archive.push({ id, week: state.week, d: curDay(), date: doneDates.sort().at(-1), sets: cur.map((z) => ({ ...z })) });
      return (state.sets[k] = cur.map((z) => ({ w: z.w, r: z.r, done: false })));
    }
    return cur;
  }
  const inferred = setsOf(id, state.week);
  if (inferred) return (state.sets[k] = inferred.map((z) => ({ ...z })));
  // r120: las series nuevas empiezan vacías; la carga anterior y las reps meta se muestran como sugerencia.
  const t = target(exById(id));
  return (state.sets[k] = Array.from({ length: t.n }, () => ({ w: null, r: null, done: false })));
}
// Recalcula peso de la sesión (mejor serie), completado y fecha.
function syncExercise(id) {
  const k = weightKey(id),
    sets = state.sets[k] || [];
  const top = topOf(sets),
    anyW = sets.reduce((m, z) => Math.max(m, z.w || 0), 0);
  if (top > 0) state.weights[k] = top;
  else if (anyW > 0) state.weights[k] = anyW;
  else delete state.weights[k];
  const all = sets.length > 0 && sets.every((z) => z.done);
  state.completedDates ??= {};
  // Una sesión archivada completa de esta misma clave mantiene el ejercicio como hecho.
  const prevDone = archived(id, state.week, curDay()).find((a) => a.d === curDay() && a.sets.length && a.sets.every((z) => z.done));
  if (all && !state.completed[k]) state.completedDates[k] = recordDate();
  if (!all) {
    if (prevDone) state.completedDates[k] = prevDone.date;
    else delete state.completedDates[k];
  }
  state.completed[k] = all || !!prevDone;
}
// Mejor peso de un ejercicio en una semana (todas las sesiones).
function weekTop(id, w) {
  let best = 0,
    any = null;
  for (const x of sessionsOf(id).filter((x) => x.w === w)) {
    const v = Number(state.weights[keyOf(id, x.w, x.d)]);
    if (Number.isFinite(v) && v > 0) best = Math.max(best, v);
    else if (state.weights[keyOf(id, x.w, x.d)] != null) any = 0;
  }
  return best > 0 ? best : any;
}
const sparkline = (vals) => {
  const pts = vals.map((v, i) => [i, v]).filter(([, v]) => v > 0);
  if (pts.length < 2) return "";
  const max = Math.max(...pts.map((p) => p[1])),
    min = Math.min(...pts.map((p) => p[1])),
    span = max - min || 1,
    x = (i) => 6 + (i * 148) / Math.max(1, vals.length - 1),
    y = (v) => 34 - ((v - min) / span) * 26;
  return (
    '<svg class="spark" viewBox="0 0 160 40" role="img" aria-label="Evolución del mejor peso por semana"><polyline fill="none" stroke="#FFE600" stroke-width="2" points="' +
    pts.map(([i, v]) => x(i) + "," + y(v)).join(" ") +
    '"/>' +
    pts.map(([i, v]) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="2.5" fill="#FFE600"/>').join("") +
    "</svg>"
  );
};
function historyHtml(x) {
  const unit = state.inputUnit,
    rows = [],
    tops = Array.from({ length: W() }, () => 0);
  const line = (label, date, sets) =>
    "<li><b>" + label + "</b>" + (date ? " · " + esc(date.slice(8) + "/" + date.slice(5, 7)) : "") + " · " +
    sets.filter((z) => z.w > 0).map((z) => fmtW(toShow(z.w)) + "×" + z.r + (z.done ? "" : "?")).join(" · ") + "</li>";
  const items = [];
  for (const ses of sessionsOf(x.id)) {
    const s = setsOf(x.id, ses.w, ses.d),
      k = keyOf(x.id, ses.w, ses.d);
    if (ses.w >= 1 && ses.w <= W()) tops[ses.w - 1] = Math.max(tops[ses.w - 1], topOf(s));
    if (!hasData(s)) continue;
    const date = s.find((z) => z.d)?.d || (state.completedDates || {})[k] || "";
    items.push({ sort: date || "S" + String(ses.w).padStart(2, "0") + ses.d, html: line("S" + ses.w, date, s) });
  }
  for (const a of archived(x.id)) {
    if (a.week >= 1 && a.week <= W()) tops[a.week - 1] = Math.max(tops[a.week - 1], topOf(a.sets));
    items.push({ sort: a.date || "", html: line("S" + a.week, a.date, a.sets) });
  }
  items.sort((p, q) => (p.sort < q.sort ? -1 : p.sort > q.sort ? 1 : 0)).forEach((i) => rows.push(i.html));
  if (!rows.length) return '<div class="exhist"><strong>Historial</strong><p class="subtle">Aún no hay sesiones.</p></div>';
  return '<div class="exhist"><strong>Historial · ' + unit + "</strong>" + sparkline(tops) + "<ul>" + rows.reverse().join("") + "</ul></div>";
}
function setsHtml(x) {
  const k = weightKey(x.id),
    t = target(x),
    unit = state.inputUnit,
    cur = setsOf(x.id, state.week),
    prev = prevSession(x.id),
    best = bestOf(x.id),
    prefW = prev ? [...prev.sets].reverse().find((z) => z.w > 0)?.w ?? null : null,
    n = Math.max(t.n, cur ? cur.length : 0),
    doneN = cur ? cur.filter((z) => z.done).length : 0,
    top = topOf(cur);
  const previousSets = prev ? prev.sets.filter((z) => z.w > 0) : [];
  const same = previousSets.length && previousSets.every((z) => z.w === previousSets[0].w && z.r === previousSets[0].r);
  const previousText = same
    ? fmtW(toShow(previousSets[0].w)) + " " + unit + " × " + previousSets[0].r + " × " + previousSets.length
    : previousSets.map((z) => fmtW(toShow(z.w)) + " " + unit + " × " + z.r).join(" · ");
  // r106: sugerencia para esta sesión (solo si aún no hay series hechas esta semana).
  const sug = doneN === 0 && window.FitProgression ? FitProgression.suggest(recentSessions(x.id), t, unit) : null;
  const sugHtml = sug
    ? '<div class="suggest is-' + sug.action + '"><span><b>' + sug.label + ": " + fmtW(sug.show) + " " + unit + " × " + sug.r + "</b> <small>" + esc(sug.why) + '</small></span><button type="button" data-use-suggest="' + x.id + '" data-w="' + sug.w + '" data-r="' + sug.r + '">Usar</button></div>'
    : "";
  const meta = '<div class="setmeta"><span>Anterior' +
    (prev ? " (" + (prev.cycle ? "ciclo anterior, " : "") + "S" + prev.week + (prev.day != null ? " " + sesDay(prev.week, prev.day) : "") + "): " + (previousText || "sin carga") : ": sin registro") + "</span></div>" + sugHtml;
  const rows = Array.from({ length: n }, (_, i) => {
    const s = (cur && cur[i]) || { w: null, r: null, done: false },
      sw = prev && prev.sets[i] && prev.sets[i].w > 0 ? prev.sets[i].w : prefW,
      sr = prev && prev.sets[i] && prev.sets[i].r > 0 ? prev.sets[i].r : t.reps;
    return (
      '<div class="setrow' +
      (s.done ? " done" : "") +
      '"><span class="setn">S' +
      (i + 1) +
      '</span><input data-set-w="' +
      x.id +
      '" data-i="' +
      i +
      '" type="number" min="0" step="0.1" inputmode="decimal" placeholder="' +
      (!s.done && sw > 0 ? fmtW(toShow(sw)) : "—") +
      '" value="' +
      (s.w > 0 ? toShow(s.w) : "") +
      '" aria-label="Peso de la serie ' +
      (i + 1) +
      '"><span class="setu">' +
      unit +
      '</span><span class="setx">×</span><input data-set-r="' +
      x.id +
      '" data-i="' +
      i +
      '" type="number" min="0" max="999" step="1" inputmode="numeric" placeholder="' +
      (s.done ? "" : sr) +
      '" value="' +
      (s.r ?? "") +
      '" aria-label="Repeticiones de la serie ' +
      (i + 1) +
      '"><span class="setr">reps</span><button type="button" class="setok" data-set-done="' +
      x.id +
      '" data-i="' +
      i +
      '" aria-pressed="' +
      !!s.done +
      '" aria-label="Serie ' +
      (i + 1) +
      (s.done ? " completada" : " pendiente") +
      '">' + (s.done ? "✓ Hecha" : "Marcar") + "</button></div>"
    );
  }).join("");
  return { html: meta + '<div class="compact-sets"><div class="setlabels" aria-hidden="true"><span></span><span>' + unit + '</span><span>Reps</span><span></span></div><div class="setlist">' + rows + "</div></div>", doneN, n, ok: !!state.completed[k] };
}
// Lee de la tarjeta el peso y las repeticiones de una serie.
// r120: con «sug», un campo vacío usa la cifra sugerida que muestra (solo al marcar una serie a mano).
function readRow(id, i, sug) {
  const w = document.querySelector('[data-set-w="' + id + '"][data-i="' + i + '"]'),
    r = document.querySelector('[data-set-r="' + id + '"][data-i="' + i + '"]');
  const val = (el) => {
    if (!el) return null;
    if (el.value !== "") return Number(el.value);
    const p = sug ? Number(String(el.placeholder).replace(",", ".")) : NaN;
    return Number.isFinite(p) && p > 0 ? p : null;
  };
  return { w: val(w), r: val(r) };
}
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
// Rutina histórica: las semanas ya pasadas guardan la lista de ejercicios que tenían,
// así agregar o quitar ejercicios no cambia su porcentaje de cumplimiento.
function routineIds(w) {
  const snap = state.routineByWeek && state.routineByWeek[w];
  if (Array.isArray(snap) && snap.length) return snap;
  // r109: semanas con la rutina vieja sin lista guardada usan los 27 ejercicios de entonces.
  return w < (Number(state.fullBodyFrom) || 1) && window.EXERCISES_LEGACY_DAY ? Object.keys(EXERCISES_LEGACY_DAY) : EXERCISES.map((e) => e.id);
}
// Guarda la lista de ejercicios de las semanas ya pasadas que usaban la rutina vieja.
function freezeRoutines() {
  const p = FitStore.get("program") || {};
  if (!p.start || !window.FitCalendar) return;
  const t = new Date(),
    iso = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    pos = FitCalendar.position(p.start, iso),
    cur = pos ? pos.week : iso > FitCalendar.date(p.start, W(), 6) ? W() + 1 : 1;
  state.routineByWeek ??= {};
  let changed = false;
  const last = Math.min(cur, W() + 1, Number(state.fullBodyFrom) || 1);
  for (let w = 1; w < last; w++) {
    if (state.routineByWeek[w]) continue;
    const ids = new Set(routineIds(w));
    Object.keys(state.completed || {}).forEach((k) => {
      const m = KEY_RE.exec(k);
      if (m && Number(m[2]) === w && state.completed[k]) ids.add(m[1]);
    });
    state.routineByWeek[w] = [...ids];
    changed = true;
  }
  if (changed) save();
}
// r109: avance de fuerza de una semana { done, total } (lo usan Entreno y el Panel).
function weekStrength(w) {
  // r116: cada rutina tiene su número de ejercicios; el total semanal suma los de las rutinas programadas.
  const start=FitStore.get("program")?.start;
  const perWeek = weekPlanNow().reduce((n,d,i)=>{
    const date=start&&window.FitCalendar?FitCalendar.date(start,w,i):"";
    const r=date?window.fitRoutineFor(date):resolveScheduled(d.r);
    if(date&&state.routineCount?.[date]!=null)return n+state.routineCount[date];
    return n+(r?routineEx(r).length:0);
  },0);
  return FitStrengthKeys.weekStats(state, w, { perSession: perWeek, sessions: 1, legacyIds: routineIds(w) });
}
window.fitWeekStrength = weekStrength;
window.fitRoutineIds = routineIds;
// r106: otros módulos muestran las cargas en la unidad elegida (se guardan siempre en libras).
window.fitLoad = { unit: () => state.inputUnit || "lb", show: (lb) => toShow(Number(lb)) };
let rendering = false;
// r120: fichas abiertas por fecha y rutina (solo en memoria). Al volver a pintar se conservan
// el campo activo, su selección y la posición de desplazamiento.
const openEx = new Map();
function render() {
  if (rendering) return;
  rendering = true;
  const a = document.activeElement,
    focusSel = a && a.dataset && (a.dataset.setW || a.dataset.setR)
      ? '[data-set-' + (a.dataset.setW ? "w" : "r") + '="' + (a.dataset.setW || a.dataset.setR) + '"][data-i="' + a.dataset.i + '"]'
      : a && a.dataset && a.dataset.weight ? '[data-weight="' + a.dataset.weight + '"]' : a && a.dataset && a.dataset.fold ? '[data-fold="' + a.dataset.fold + '"]' : null,
    y = window.scrollY;
  try {
    renderNow();
  } finally {
    rendering = false;
  }
  if (focusSel) {
    const el = document.querySelector("#strengthView " + focusSel);
    if (el) el.focus({ preventScroll: true });
  }
  if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
}
const foldKey = () => (sheetDate() || "w" + state.week) + "·" + state.day;
// Fecha activa de la hoja (la da program.js; si aún no cargó, se usa la guardada).
function sheetDate() {
  const p = FitStore.get("program") || {};
  return window.fitSheetDate ? window.fitSheetDate() : window.FitCalendar && p.start ? FitCalendar.date(p.start, state.week, p.recordDay || 0) : "";
}
// Rutina de una fecha: la elegida para ese día o la programada (L A · M B · X C · J A · V B).
function routineFor(dt) {
  const pick = (state.routineByDate || {})[dt];
  if (usable(pick, dt)) return pick;
  const planned = plannedFor(dt);
  return planned || (usable(state.day, dt) ? state.day : routineList()[0] || 1);
}
// Para «Hoy»: rutina de la fecha (0 = sin pesas programadas ni elegidas).
window.fitRoutineFor = (dt) => {
  const pick = (state.routineByDate || {})[dt];
  return usable(pick, dt) ? pick : plannedFor(dt);
};
function renderNow() {
  if (state.week > W()) state.week = W();
  $("week").innerHTML = Array.from(
    { length: W() },
    (_, i) => '<option value="' + (i + 1) + '">Semana ' + (i + 1) + "</option>",
  ).join("");
  $("week").value = state.week;
  const dt = sheetDate(),
    routine = routineFor(dt),
    planned = plannedFor(dt);
  state.day = routine;
  const available=routineList();
  if(!available.includes(routine))available.push(routine);
  $("days").innerHTML='<label class="routine-picker"><b>Mis rutinas</b><select id="routineSelect" aria-label="Mis rutinas">'+
    available.map(id=>'<option value="'+id+'" '+(routine===id?'selected':'')+'>'+esc(planName(id))+'</option>').join("")+
    '</select><small>'+available.length+' rutinas guardadas</small></label><button type="button" id="gymOpen" class="day"><b>＋ Crear rutina</b></button>';
  const gone=[1,2,3,...planNumbers()].filter(r=>retired(r)),own=customRoutine(routine).length>0;
  $("gymSaved").innerHTML=(retired(routine)?'':'<div class="routine-tools"><button type="button" data-edit-routine="'+routine+'">✎ Editar rutina</button>'+
    (own?'<button type="button" data-edit-plan="'+routine+'">Duplicar</button>':state.routineEdits?.[routine]?'<button type="button" data-reset-routine="'+routine+'">Volver a la original</button>':'')+
    (routineList().length>1?'<button type="button" class="is-danger" data-delete-routine="'+routine+'">🗑 Eliminar rutina</button>':'')+'</div>')+
    (gone.length?'<details><summary>Rutinas eliminadas ('+gone.length+')</summary><div>'+gone.map(r=>'<p class="routine-gone"><span>'+esc(planName(r))+'</span><button type="button" data-restore-routine="'+r+'">Recuperar</button></p>').join("")+'</div></details>':'')+
    (window.EvoSession?.history(state.workoutHistory,state.inputUnit)||'');
  // Encabezado de la hoja del día: fecha del registro y rutina de ese día.
  const head = $("sheetHead");
  if (head) {
    const nice = dt
      ? new Date(dt + "T12:00:00Z").toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
      : "Elige el inicio del programa en ⚙ Opciones";
    const note = !planned
      ? "Día sin pesas programadas: si entrenas, elige la rutina abajo."
      : routine === planned
        ? "Elige otra rutina en Mis rutinas si hoy haces una distinta."
        : "Cambiada para este día (programada: " + planName(planned) + ").";
    head.innerHTML =
      '<div class="eyebrow">HOJA DEL DÍA · SEMANA ' +
      state.week +
      "</div><h2>" +
      esc(nice.charAt(0).toUpperCase() + nice.slice(1)) +
      "</h2><p>Rutina: <strong>" +
      esc(planName(routine)) +
      " · " +
      (customRoutine(routine).length || state.routineEdits?.[routine] ? "Personalizada" : DAYS[routine - 1]) +
      (dt ? " + " + cardioAt(dowOf(dt)) : "") +
      "</strong>. " +
      esc(note) +
      "</p>";
  }
  const ex = routineEx(routine);
  const done = ex.filter((x) => state.completed[weightKey(x.id)]).length;
  // Avance de series del día (solo ejercicios con carga) y estado de la sesión.
  let setsDone = 0,
    setsTotal = 0;
  for (const x of ex.filter((e) => !e.unit)) {
    const s = setsOf(x.id, state.week);
    setsTotal += Math.max(target(x).n, s ? s.length : 0);
    setsDone += s ? s.filter((z) => z.done).length : 0;
  }
  const closed = sessionClosed(dt), complete = ex.length > 0 && done >= ex.length;
  const sessionTag =
    closed && !complete ? '<span class="sess done">✓ Entreno cerrado</span>' : setsDone === 0 ? "" : setsDone >= setsTotal ? '<span class="sess done">✓ Sesión completa</span>' : '<span class="sess">⏸ En curso · continúa cuando quieras</span>';
  freezeRoutines();
  const ws = weekStrength(state.week),
    total = ws.done,
    weekIds = { length: ws.total };
  const pct = (n, of) => (of ? (n / of) * 100 : 0);
  const pctText = (n, of) => pct(n, of).toFixed(1).replace(".", ",") + "%";
  const weekPct = pct(total, weekIds.length);
  $("progress").textContent = total + "/" + weekIds.length + " completados · " + pctText(total, weekIds.length);
  // Franja compacta: semana, ejercicios y series del día en una sola línea.
  const dayPct = setsTotal ? (setsDone / setsTotal) * 100 : pct(done, ex.length);
  // r120: las series de fuerza son la cifra principal; actividades y semana van en una línea secundaria.
  $("summary").innerHTML =
    (ex.length && !(closed && !complete) ? '<button type="button" class="primary train-start" data-train-start>'+(state.gymPlans?.[state.day]?.emom?'⏱ Empezar EMOM':'▶ Modo entrenando')+'</button>' : "") +
    '<nav class="sheet-jumps" aria-label="Ir a"><button type="button" data-jump-to="exerciseList">Fuerza</button><button type="button" data-jump-to="cardioEntry">Cardio</button><button type="button" data-jump-to="sec-retos">Retos</button></nav>' +
    (ex.length
      ? '<div class="str-strip"><div class="str-main"><span class="str-label">' +
        esc(planName(state.day)) +
        ' · series de hoy</span><b class="str-big">' +
        setsDone +
        '<small> / ' +
        setsTotal +
        "</small></b>" +
        sessionTag +
        '</div><div class="weight-progress-track dash-bar" role="progressbar" aria-label="Series de hoy" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        dayPct.toFixed(0) +
        '"><div class="weight-progress-fill" style="width:' +
        Math.min(100, dayPct).toFixed(1) +
        '%"></div></div><div class="str-sub"><span>Actividades completadas <b>' +
        done +
        "/" +
        ex.length +
        "</b></span><span>Semana " +
        state.week +
        " <b>" +
        total +
        "/" +
        weekIds.length +
        '</b></span><button type="button" class="linkish" data-fold-done>Plegar completados</button></div>' +
        (complete ? "" : closed
          ? '<div class="session-end"><span>Quedó en ' + setsDone + " de " + setsTotal + ' series.</span><button type="button" data-session-open>Reabrir entreno</button></div>'
          : '<div class="session-end"><button type="button" data-session-close>✓ Cerrar entreno</button></div>') +
        '</div>' +
        '<div class="unit-toggle" role="group" aria-label="Unidad para registrar pesos"><span>Cargas en</span>' +
        ["lb", "kg"]
          .map((u) => '<button type="button" data-unit="' + u + '" aria-pressed="' + (state.inputUnit === u) + '">' + u + "</button>")
          .join("") +
        "<small>se guardan en lb</small></div>"
      : "");
  const fk = foldKey();
  if (!openEx.has(fk)) {
    const first = ex.find((x) => !state.completed[weightKey(x.id)]);
    openEx.set(fk, new Set(first ? [first.id] : []));
  }
  const openSet = openEx.get(fk);
  $("exerciseList").innerHTML =
    '<div class="grid">' +
    ex
      .map((x, i) => {
        const key = weightKey(x.id),
          load = !x.unit,
          stored = state.weights[key],
          inKg = load && state.inputUnit === "kg",
          w = stored == null ? "" : inKg ? round1(stored / KG_TO_LB) : stored,
          ok = !!state.completed[key],
          sets = load ? setsHtml(x) : null;
        const isOpen = openSet.has(x.id),
          chip = load
            ? sets.doneN === sets.n
              ? '<span class="ex-chip is-done">✓ Hecha</span>'
              : '<span class="ex-chip' + (sets.doneN ? " is-part" : "") + '">' + sets.doneN + " de " + sets.n + "</span>"
            : ok
              ? '<span class="ex-chip is-done">✓ Hecha</span>'
              : '<span class="ex-chip">Pendiente</span>';
        const sectionHead = x.goal && !customRoutine(routine).length && !(ex[i - 1] && ex[i - 1].goal)
          ? '<div class="ex-section"><h3>Retos</h3><span>' + ex.filter((e) => e.goal && state.completed[weightKey(e.id)]).length + " de " + ex.filter((e) => e.goal).length + " · se suman solos a Progreso › Retos</span></div>"
          : "";
        return (
          sectionHead +
          '<article class="exercise exercise-minimal' + (isOpen ? " is-open" : " is-folded") + '"><div class="exTop">' +
          (x.image
            ? '<button class="exercise-photo" type="button" data-photo="' + x.id + '" aria-label="Ampliar imagen de ' + esc(x.name) + '"><img loading="lazy" src="' + x.image + '" alt="Referencia visual de ' + esc(x.name) + '"></button>'
            : '<div aria-hidden="true" style="width:95px;height:102px;flex:0 0 auto;display:grid;place-items:center;background:#222836;border-radius:10px;font-size:34px">🏋️</div>') +
          '<button type="button" class="ex-fold" data-fold="' + x.id + '" aria-expanded="' + isOpen + '"><span class="ex-title"><span class="exNum">' +
          (x.goal ? "RETO" : x.unit === "kcal" ? "CARDIO" : "EJERCICIO " + (i + 1)) +
          "</span><span class=\"ex-name\">" +
          esc(x.name) +
          '</span><span class="ex-plan">' + esc((x.sets || "3 series × 10 repeticiones").replace(/\s*series\s*/i, ' ').replace(/\s*repeticiones/i, '')) + '</span></span>' + chip + '<span class="ex-chev" aria-hidden="true"></span></button></div><div class="ex-body"' + (isOpen ? "" : " hidden") + ">" +
          (load
            ? sets.html +
              '<div class="controls"><span class="setprog">' +
              sets.doneN +
              "/" +
              sets.n +
              '</span><button class="' +
              (ok ? "done" : "") +
              '" data-done="' +
              x.id +
              '">' +
              (sets.doneN === sets.n ? "✓ Hecho" : "✓ Completar todo") +
              '</button><button type="button" class="copy-series" data-copy-series="' + x.id + '">Copiar última sesión</button><button class="detailBtn" data-detail="' +
              x.id +
              '">Guía ↓</button></div>'
            : '<div class="controls"><label for="w' +
          x.id +
          '">' + esc(load ? state.inputUnit : x.unit) + '</label><input id="w' +
          x.id +
          '" data-weight="' +
          x.id +
          '" type="number" min="0" step="0.1" inputmode="decimal" placeholder="0" value="' +
          esc(w) +
          '">' +
          (inKg && stored != null ? '<span class="unit-hint">= ' + fmtW(stored) + " lb</span>" : "") +
          '<button class="' +
          (ok ? "done" : "") +
          '" data-done="' +
          x.id +
          '">' +
          (ok ? "✓ Hecho" : "Completar") +
          '</button><button class="detailBtn" data-detail="' +
          x.id +
          '">Guía ↓</button></div>') +
          '<div class="details" id="detail-' +
          x.id +
          '" hidden><div class="steps"><div class="step"><strong>01 · PREPARACIÓN</strong><p>' +
          esc(x.start) +
          '</p></div><div class="step"><strong>02 · EJECUCIÓN</strong><p>' +
          esc(x.how) +
          '</p></div><div class="step"><strong>03 · MÚSCULOS</strong><p>' +
          esc(x.muscles) +
          '</p><p>Regresa lentamente a la posición inicial.</p></div></div><div class="warning"><b>Evita:</b> ' +
          esc(x.avoid) +
          "</div>" +
          (load ? historyHtml(x) : "") +
          "</div></div></article>"
        );
      })
      .join("") +
    "</div>";
  // Sin ejercicios (no debería pasar con las rutinas A, B y C).
  if (!ex.length)
    $("exerciseList").innerHTML =
      '<p class="subtle empty-day">Este día no tiene pesas: solo cardio. Registra tu actividad abajo, en Cardio.</p>';
  $("history").innerHTML =
    '<details class="fold"><summary>Ver historial de pesos <small>' + state.inputUnit + " · " + W() + ' semanas</small></summary><div class="history"><table><thead><tr><th>Ejercicio</th>' +
    Array.from({ length: W() }, (_, i) => "<th>S" + (i + 1) + "</th>").join("") +
    "</tr></thead><tbody>" +
    ex
      .map(
        (x) =>
          "<tr><td>" +
          esc(x.name) +
          "</td>" +
          Array.from(
            { length: W() },
            (_, i) =>
              '<td class="' +
              (state.week === i + 1 ? "current" : "") +
              '">' +
              esc(weekTop(x.id, i + 1) == null ? "—" : fmtW(x.unit ? weekTop(x.id, i + 1) : toShow(weekTop(x.id, i + 1)))) +
              "</td>",
          ).join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div></details>";
  if (!ex.length) $("history").innerHTML = "";
}
function finishSession(){
  const ex=routineEx(state.day),any=ex.some(x=>state.completed[weightKey(x.id)]||(setsOf(x.id,state.week)||[]).some(z=>z&&z.done));
  if(!any){window.EvoInteraction?.toast("Registra al menos una serie o actividad antes de cerrar.");return false;}
  if(!closeSession())return false;
  window.EvoInteraction?.toast("Entreno cerrado. Lo que hiciste quedó guardado.");
  return true;
}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-session-close],[data-session-open],[data-delete-routine],[data-restore-routine],[data-reset-routine]");
  if(!b)return;
  const d=b.dataset;
  if(d.sessionClose!=null)finishSession();
  else if(d.sessionOpen!=null)closeSession(false);
  else if(d.restoreRoutine)restoreRoutine(Number(d.restoreRoutine));
  else if(d.resetRoutine){if(confirm("¿Volver a la versión original de esta rutina? Tus registros se conservan."))resetRoutine(Number(d.resetRoutine));}
  else{
    const r=Number(d.deleteRoutine);
    if(confirm("¿Eliminar «"+planName(r)+"»?\n\nSale de Mis rutinas y los días que la tenían quedan sin fuerza. Tus entrenos registrados se conservan y puedes recuperarla en Rutinas eliminadas.")&&deleteRoutine(r))
      window.EvoInteraction?.toast(state.routineDeleted[r]>isoToday()?"Rutina eliminada. Hoy sigue visible porque ya entrenaste con ella.":"Rutina eliminada.");
  }
});
document.addEventListener("change",e=>{if(e.target.id==="routineSelect")pickRoutine(Number(e.target.value));});
// Saltos dentro de Entreno: Fuerza, Cardio y Retos.
document.addEventListener("click", (e) => {
  const j = e.target.closest("[data-jump-to]");
  if (!j) return;
  const el = document.getElementById(j.dataset.jumpTo);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
});
document.addEventListener("click", (e) => {
  const u = e.target.closest("#strengthView [data-unit]");
  if (u) {
    state.inputUnit = u.dataset.unit === "kg" ? "kg" : "lb";
    save();
    render();
    return;
  }
  const f = e.target.closest("[data-fold]");
  if (f) {
    const set = openEx.get(foldKey());
    if (set) { if(set.has(f.dataset.fold))set.delete(f.dataset.fold);else{set.clear();set.add(f.dataset.fold);} }
    render();
    return;
  }
  if (e.target.closest("[data-fold-done]")) {
    const set = openEx.get(foldKey());
    if (set) for (const id of [...set]) if (state.completed[weightKey(id)]) set.delete(id);
    render();
    return;
  }
  const t = e.target.closest("[data-detail]");
  if (t) {
    const el = $("detail-" + t.dataset.detail);
    el.hidden = !el.hidden;
    return;
  }
  const photo = e.target.closest("[data-photo]");
  if (photo) {
    const x = exById(photo.dataset.photo);
    let dialog = document.getElementById("exercisePhotoDialog");
    if (!dialog) { dialog = document.createElement("dialog"); dialog.id = "exercisePhotoDialog"; document.body.appendChild(dialog); }
    dialog.innerHTML = '<form method="dialog"><button aria-label="Cerrar imagen">Cerrar ×</button></form><h3>' + esc(x.name) + '</h3><img src="' + x.image + '" alt="' + esc(x.name) + '">';
    dialog.showModal(); return;
  }
  const useS = e.target.closest("[data-use-suggest]");
  if (useS) {
    // Rellena las series pendientes con la carga sugerida (no las marca como hechas).
    const id = useS.dataset.useSuggest,
      w = Number(useS.dataset.w),
      r = Number(useS.dataset.r);
    if (!(w > 0 && r > 0)) return;
    const sets = ensureSets(id);
    sets.forEach((z) => {
      if (!z.done) {
        z.w = w;
        z.r = r;
      }
    });
    syncExercise(id);
    save();
    render();
    return;
  }
  const copy = e.target.closest("[data-copy-series]");
  if (copy) {
    // r120: copia pesos y repeticiones de la última sesión en las series pendientes; no las marca.
    const id = copy.dataset.copySeries, prev = prevSession(id);
    const src = prev ? prev.sets.filter((z) => z && z.w > 0) : [];
    if (!src.length) { alert("No hay una sesión anterior con cargas para copiar."); return; }
    const sets = ensureSets(id);
    sets.forEach((s, i) => { const z = prev.sets[i] && prev.sets[i].w > 0 ? prev.sets[i] : src[src.length - 1]; if (!s.done) { s.w = z.w; s.r = z.r > 0 ? z.r : target(exById(id)).reps; } });
    syncExercise(id); save(); render(); return;
  }
  const sd = e.target.closest("[data-set-done]");
  if (sd) {
    const id = sd.dataset.setDone,
      i = Number(sd.dataset.i),
      row = readRow(id, i, true),
      wasDone = sd.getAttribute("aria-pressed") === "true";
    if (!wasDone && !(row.w > 0)) {
      alert("Introduce el peso de la serie " + (i + 1) + ".");
      return;
    }
    const sets = ensureSets(id);
    const before=JSON.stringify(sets), key=weightKey(id);
    const s = (sets[i] ??= { w: null, r: target(exById(id)).reps, done: false });
    if (!s.done) {
      s.w = toLb(row.w);
      s.r = row.r > 0 ? row.r : s.r ?? target(exById(id)).reps;
      s.done = true;
      s.d = recordDate();
    } else s.done = false;
    syncExercise(id);
    if(!save()) return;
    const after=JSON.stringify(sets),originalDate=recordDate();
    if(sets.every(z=>z.done)){
      const list=routineEx(state.day),next=list.slice(list.findIndex(x=>x.id===id)+1).find(x=>!state.completed[weightKey(x.id)]);
      const opened=openEx.get(foldKey());if(opened){opened.delete(id);if(next)opened.add(next.id);}
    }
    render();
    if(!wasDone)window.EvoInteraction?.rest();
    window.EvoInteraction?.toast(wasDone?'Serie pendiente':'Serie guardada',()=>{
      if(recordDate()!==originalDate || JSON.stringify(state.sets[key])!==after){EvoInteraction.toast('Hay cambios posteriores. Edita la serie para conservarlos.');return;}
      state.sets[key]=JSON.parse(before);syncExercise(id);if(save()){render();EvoInteraction.toast('Serie restaurada.');}
    });
    return;
  }
  const c = e.target.closest("[data-done]");
  if (c && isLoad(c.dataset.done)) {
    // Completar todo: marca todas las series con los valores que muestra la tarjeta.
    const id = c.dataset.done,
      k = weightKey(id),
      sets = ensureSets(id);
    if (sets.length && sets.every((z) => z.done)) sets.forEach((z) => (z.done = false));
    else {
      for (let i = 0; i < sets.length; i++) {
        if (sets[i].done) continue;
        const row = readRow(id, i);
        if (!(row.w > 0 && row.r > 0)) {
          alert("Para completar todas, escribe o copia peso y repeticiones de cada serie pendiente (S" + (i + 1) + " está vacía).");
          return;
        }
        sets[i].w = toLb(row.w);
        if (row.r > 0) sets[i].r = row.r;
        sets[i].done = true;
        sets[i].d ??= recordDate();
      }
    }
    syncExercise(id);
    save();
    render();
    return;
  }
  if (c) {
    const key = weightKey(c.dataset.done),
      cx = exById(c.dataset.done);
    // r117: retos dentro de la rutina: sin número escrito, usa la meta del ejercicio (p. ej. «50 push-ups»).
    if (cx && cx.goal && !state.completed[key] && !(Number(state.weights[key]) > 0)) {
      const n = parseInt(cx.sets, 10);
      if (n > 0) state.weights[key] = n;
    }
    if (!state.completed[key] && !(Number(state.weights[key]) > 0)) {
      alert(cx && cx.unit === "reps" ? "Introduce primero las repeticiones." : "Introduce primero el peso utilizado.");
      return;
    }
    state.completed[key] = !state.completed[key];
    state.completedDates ??= {};
    if (state.completed[key]) {
      const p = FitStore.get("program") || {};
      if (p.start) state.completedDates[key] = FitCalendar.date(p.start, state.week, p.recordDay || 0);
    } else delete state.completedDates[key];
    save();
    syncReto(c.dataset.done);
    render();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "week") {
    state.week = Number(e.target.value);
    save();
    render();
  }
  if (e.target.dataset.setW || e.target.dataset.setR) {
    const id = e.target.dataset.setW || e.target.dataset.setR,
      i = Number(e.target.dataset.i),
      v = e.target.value === "" ? null : Number(e.target.value);
    if (v !== null && (!Number.isFinite(v) || v < 0)) {
      alert("Introduce un valor válido.");
      render();
      return;
    }
    const sets = ensureSets(id),
      s = (sets[i] ??= { w: null, r: target(exById(id)).reps, done: false });
    if (e.target.dataset.setW) s.w = v === null ? null : toLb(v);
    else s.r = v;
    syncExercise(id);
    save();
    // r120: se pinta cuando el foco ya pasó al siguiente campo, para no cerrar el teclado.
    setTimeout(render, 0);
    return;
  }
  if (e.target.dataset.weight) {
    const key = weightKey(e.target.dataset.weight);
    const val = e.target.value;
    if (val !== "" && (!Number.isFinite(Number(val)) || Number(val) < 0)) {
      alert("Introduce un peso válido.");
      return;
    }
    if (val === "") delete state.weights[key];
    else if (isLoad(e.target.dataset.weight) && state.inputUnit === "kg")
      state.weights[key] = round1(Number(val) * KG_TO_LB);
    else state.weights[key] = Number(val);
    save();
    syncReto(e.target.dataset.weight);
    render();
  }
});
// r126: interfaz para el modo entrenando (workout-mode.js). Usa la misma lógica de guardado que las tarjetas.
// r167: revierte los registros de la sesión si falla el guardado local.
function trainCheckpoint(id){
  const k=weightKey(id),fields=["sets","weights","completed","completedDates"];
  const old=fields.map(f=>[f,state[f]&&Object.hasOwn(state[f],k),state[f]?.[k]===undefined?undefined:JSON.parse(JSON.stringify(state[f][k]))]);
  const archive=state.archive?.slice();
  return ()=>{for(const [f,has,v] of old){if(has){state[f]??={};state[f][k]=v;}else if(state[f])delete state[f][k];}if(archive)state.archive=archive;else delete state.archive;};
}
window.EvoTrain = {
  closeDay: () => sessionClosed() || closeSession(),
  list: () => routineEx(state.day),
  dayName: () => planName(state.day) || "",
  routineId:()=>state.day,
  emom:()=>!!state.gymPlans?.[state.day]?.emom,
  cycleId:()=>FitStore.get("program")?.start||"",
  recordMap:()=>EvoSession.recordMap(EvoPerformance.records(FitStore.get("program")||{},state,undefined,[...EXERCISES,...(window.EvoCatalog||[])]),recordDate()),
  saveWorkout(summary){if(FitStore.isLocked())return false;const old=state.workoutHistory;const next=[...(old||[]),summary];try{EvoSession.validateHistory(next)}catch(e){alert(e.message);return false}state.workoutHistory=next;if(save()){render();return true}state.workoutHistory=old;return false;},
  date: () => recordDate(),
  unit: () => state.inputUnit || "lb",
  isLoad,
  target: (id) => target(exById(id)),
  show: (lb) => toShow(Number(lb)),
  fmt: fmtW,
  sets: (id) => setsOf(id, state.week),
  done: (id) => !!state.completed[weightKey(id)],
  value: (id) => state.weights[weightKey(id)],
  prev: (id) => prevSession(id),
  suggest: (id) => (window.FitProgression ? FitProgression.suggest(recentSessions(id), target(exById(id)), state.inputUnit) : null),
  markSet(id, i, wShown, r) {
    if(FitStore.isLocked())return false;const rollback=trainCheckpoint(id);
    const sets = ensureSets(id);
    while (sets.length <= i) sets.push({ w: null, r: null, done: false });
    const s = sets[i];
    s.w = toLb(Number(wShown));
    s.r = Number(r) > 0 ? Number(r) : target(exById(id)).reps;
    s.done = true;
    s.d = recordDate();
    syncExercise(id);
    const ok = save();if(!ok)rollback();
    render();
    return ok;
  },
  unmarkSet(id, i) {
    if(FitStore.isLocked())return false;const rollback=trainCheckpoint(id);
    const sets = ensureSets(id);
    if (!sets[i]) return false;
    sets[i].done = false;
    syncExercise(id);
    const ok = save();if(!ok)rollback();
    render();
    return ok;
  },
  markSimple(id, value, done = true) {
    if(FitStore.isLocked())return false;const rollback=trainCheckpoint(id);
    const key = weightKey(id);
    if (done) {
      state.weights[key] = Number(value);
      state.completed[key] = true;
      state.completedDates ??= {};
      state.completedDates[key] = recordDate();
    } else {
      state.completed[key] = false;
      delete (state.completedDates || {})[key];
    }
    const ok = save();if(!ok)rollback();
    if(ok)syncReto(id);
    render();
    return ok;
  },
};
$("backupBtn").onclick = () => {
  $("settings").hidden = !$("settings").hidden;
  if (!$("settings").hidden) $("settings").scrollIntoView({ behavior: "smooth" });
};
// Guardar: descarga la copia completa (mismo formato que «Exportar todo»).
$("saveBtn").onclick = () => FitStore.exportBackup();
function download(name, body, type) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([body], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Actualizaciones: cuando una versión nueva toma el control, se avisa para recargar
// la app completa (evita seguir usando archivos de la versión anterior).
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const hadController = !!navigator.serviceWorker.controller;
  let shown = false;
  const showUpdate = () => {
    if (shown || !hadController) return;
    shown = true;
    const bar = document.createElement("div");
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML = '<span>Nueva versión de EVÓ lista.</span><button type="button">Recargar</button>';
    bar.querySelector("button").onclick = () => location.reload();
    document.body.appendChild(bar);
  };
  navigator.serviceWorker.addEventListener("controllerchange", showUpdate);
  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}
render();
