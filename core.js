(function (g) {
  const validDate = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !isNaN(Date.parse(s + "T12:00:00Z")) &&
    new Date(s + "T12:00:00Z").toISOString().slice(0, 10) === s;
  const datePlus = (s, n) => {
    const d = new Date(s + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const has = (v) => v !== "" && v != null && Number.isFinite(Number(v));
  const intake = (d) => (d.meals || []).reduce((n, m) => n + Number(m.kcal), 0) + (Number(d.extras) || 0);
  const balance = (d) => (has(d.whoop) ? Number(d.whoop) - intake(d) : null);
  // Balance confirmado: solo días cerrados con Whoop (un día abierto o sin comidas no cuenta como consumo cero).
  const confirmed = (d) =>
    d && d.closed && has(d.whoop) && ((d.meals || []).length || Number(d.extras) > 0) ? balance(d) : null;
  // r110: la meta es fija: 1 kg por semana del programa (8 semanas → −8 kg).
  const KG_PER_WEEK = 1;
  const goalKg = (p) => weeksOf(p) * KG_PER_WEEK;
  // r103: los IDs se usan dentro del HTML; solo letras, números, guion y guion bajo.
  const weekKey = (w) => /^([1-9]|1[0-6])$/.test(String(w));
  const safeId = (v) => typeof v === "string" && /^[\w-]{1,80}$/.test(v);
  // r106: duración del programa (semanas). Sin dato: 8.
  const weeksOf = (p) => {
    const n = Number(p && p.weeksCount);
    return Number.isInteger(n) && n >= 4 && n <= 16 ? n : 8;
  };
  function series(p) {
    if (!validDate(p.start) || !has(p.initialWeight)) return [];
    const W = weeksOf(p);
    let total = 0,
      count = 0;
    const rows = [
      {
        week: 0,
        target: Number(p.initialWeight),
        actual: Number(p.initialWeight),
        projected: Number(p.initialWeight),
        count: 0,
        deficit: 0,
      },
    ];
    for (let w = 1; w <= W; w++) {
      for (let i = (w - 1) * 7; i < w * 7; i++) {
        const d = (p.diary || {})[datePlus(p.start, i)];
        if (d && confirmed(d) !== null) {
          total += confirmed(d);
          count++;
        }
      }
      const a = p.weeks[w] || {};
      const values = ["weight1", "weight4", "weight2", "weight5", "weight3"]
        .map((k) => a[k])
        .filter((v) => has(v) && Number(v) > 0)
        .map(Number);
      rows.push({
        week: w,
        // r103: usa la meta de kg configurada (10 kg solo si no hay otra).
        target: Number(p.initialWeight) - (goalKg(p) * w) / W,
        actual: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
        projected: count ? Number(p.initialWeight) - total / 7700 : null,
        count,
        deficit: total,
      });
    }
    return rows;
  }
  // r148: campos de una hoja InBody (límites amplios: solo descartan errores de escritura).
  // «key» = se muestra como tarjeta en el resumen.
  const INBODY = (() => {
    const m = (id, label, unit, min, max, key = false) => ({ id, label, unit, min, max, key });
    const main = [
      m("weight", "Peso", "kg", 20, 400, true),
      m("muscle", "Masa musculoesquelética", "kg", 1, 150, true),
      m("fatMass", "Masa grasa", "kg", 0.1, 300, true),
      m("fatPct", "Grasa corporal", "%", 1, 80, true),
      m("leanMass", "Masa libre de grasa", "kg", 10, 250),
      m("water", "Agua corporal total", "L", 5, 200),
      m("protein", "Proteínas", "kg", 1, 60),
      m("minerals", "Minerales", "kg", 0.5, 20),
      m("bmi", "IMC", "kg/m²", 8, 100),
      m("visceral", "Grasa visceral (nivel)", "", 1, 60, true),
      m("whr", "Relación cintura-cadera", "", 0.4, 2),
      m("bmr", "Tasa metabólica basal", "kcal", 500, 6000),
      m("smi", "IMME", "kg/m²", 1, 40),
      m("score", "Puntuación InBody", "", 1, 150, true),
    ];
    const parts = [["LA", "Brazo izquierdo"], ["RA", "Brazo derecho"], ["T", "Tronco"], ["LL", "Pierna izquierda"], ["RL", "Pierna derecha"]];
    const segments = parts.flatMap(([part]) => [
      { ...m("lean" + part, "Magro", "kg", 0.1, 150), part },
      { ...m("leanPct" + part, "Magro", "%", 1, 400), part },
      { ...m("fat" + part, "Grasa", "kg", 0, 200), part },
      { ...m("fatPct" + part, "Grasa", "%", 0, 3000), part },
    ]);
    return { main, parts, segments };
  })();
  const INBODY_FIELDS = Object.fromEntries([...INBODY.main, ...INBODY.segments].map((f) => [f.id, f]));
  function inbodyOk(r) {
    const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const text = (v, n) => v == null || (typeof v === "string" && v.length <= n);
    return (
      obj(r) && safeId(r.id) && validDate(r.day) && text(r.place, 80) && text(r.notes, 300) &&
      obj(r.values) && Number.isFinite(r.values.weight) &&
      Object.entries(r.values).every(([k, v]) => {
        const f = Object.hasOwn(INBODY_FIELDS, k) && INBODY_FIELDS[k];
        return f && typeof v === "number" && v >= f.min && v <= f.max;
      })
    );
  }
  // r150: dolores y lesiones del muñequito de Perfil.
  const PHASES = ["Activa", "En recuperación", "Resuelta", "Sin clasificar"];
  const controlOk = (r) => !!r && typeof r === "object" && !Array.isArray(r) && safeId(r.id) && validDate(r.day) && PHASES.includes(r.phase) &&
    (r.pain === null || (Number.isInteger(r.pain) && r.pain >= 0 && r.pain <= 10)) &&
    (r.notes == null || (typeof r.notes === "string" && r.notes.length <= 300)) &&
    (r.recordedAt == null || (typeof r.recordedAt === "string" && r.recordedAt.length <= 30 && Number.isFinite(Date.parse(r.recordedAt))));
  const injuryOk = (r) =>
    !!r && typeof r === "object" && safeId(r.id) && validDate(r.day) && PHASES.includes(r.phase) &&
    typeof r.region === "string" && r.region.length <= 40 && typeof r.title === "string" && r.title.length <= 80 &&
    (r.notes == null || (typeof r.notes === "string" && r.notes.length <= 300)) &&
    (r.pain == null || (Number.isInteger(r.pain) && r.pain >= 0 && r.pain <= 10)) &&
    (r.history === undefined || (Array.isArray(r.history) && r.history.length > 0 && r.history.length <= 500 &&
      r.history.every(x => controlOk(x) && x.day >= r.day) && new Set(r.history.map(x => x.id)).size === r.history.length));
  function validate(p) {
    const object = (v) => v && typeof v === "object" && !Array.isArray(v);
    const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
    // Macros opcionales del alimento (g por porción base).
    const macrosOk = (f) => ["protein", "carbs", "fat", "fiber"].every((k) => f[k] == null || number(f[k], 0, 1000));
    if (!object(p) || !object(p.weeks) || !Array.isArray(p.sessions))
      throw Error("Estructura de copia no válida");
    g.EvoMissions?.validate(p);
    if (p.dayPlans !== undefined) {
      if (!object(p.dayPlans)) throw Error('Plan diario inválido');
      for (const [dt, plan] of Object.entries(p.dayPlans))
        if (!validDate(dt) || !object(plan) || ![0,1,2,3,5].includes(plan.day) || !number(plan.minutes,0,600) || typeof plan.judo !== 'boolean' || typeof plan.rest !== 'boolean') throw Error('Sesión planificada inválida');
    }
    for (const key of ["diary", "meds", "foodKcal", "foodEdits", "recipeEdits", "menuPlan"])
      if (p[key] !== undefined && !object(p[key])) throw Error("Datos inválidos: " + key);
    if (p.medStart && !validDate(p.medStart)) throw Error("Inicio de medicación inválido");
    if (p.start && !validDate(p.start)) throw Error("Fecha inicial no válida");
    if (has(p.initialWeight) && !number(Number(p.initialWeight), 20, 400))
      throw Error("Peso inicial no válido");
    for (const s of p.sessions)
      if (
        !object(s) ||
        !["Judo", "Caminar", "Nadar", "Rucking", "Correr", "Bicicleta", "Hiking"].includes(s.mode) ||
        !validDate(s.date) ||
        !(s.minutes == null || s.minutes === "" || number(s.minutes, 1, 600)) ||
        !(s.effort == null || s.effort === "" || number(s.effort, 1, 10)) ||
        !Number.isInteger(s.week) ||
        s.week < 1 ||
        s.week > 16
      )
        throw Error("Actividad no válida");
    for (const [date, d] of Object.entries(p.diary || {})) {
      if (!validDate(date) || !object(d) || !Array.isArray(d.meals)) throw Error("Diario no válido");
      for (const meal of d.meals) {
        if (!window.FitMacros.validate(meal.macros) || (meal.items || []).some(i => !window.FitMacros.validate(i.macros))) throw Error("Macros de comida inválidos");
      }
      // r103: un valor presente debe ser un número válido (antes «basura» pasaba).
      for (const k of ["whoop", "steps", "extras"])
        if (d[k] != null && d[k] !== "" && !number(Number(d[k]), 0, k === "steps" ? 200000 : 20000))
          throw Error("Valor diario no válido");
      for (const m of d.meals)
        if (
          !object(m) ||
          typeof m.name !== "string" ||
          !number(m.kcal, 0, 20000) ||
          !Array.isArray(m.items) ||
          m.items.some(
            (i) =>
              !object(i) ||
              !number(i.qty, 0, 100000) ||
              typeof i.name !== "string" ||
              typeof i.unit !== "string",
          )
        )
          throw Error("Comida no válida");
    }
    if (
      p.customFoods &&
      (!Array.isArray(p.customFoods) ||
        p.customFoods.some(
          (f) =>
            !object(f) ||
            !safeId(f.id) ||
            typeof f.name !== "string" ||
            typeof f.category !== "string" ||
            typeof f.unit !== "string" ||
            !number(f.base, 0.01, 100000) ||
            !number(f.kcal, 0, 5000) ||
            !macrosOk(f),
        ))
    )
      throw Error("Alimento no válido");
    if (
      p.customMenus &&
      (!Array.isArray(p.customMenus) ||
        p.customMenus.some(
          (m) =>
            !object(m) ||
            !safeId(m.id) ||
            typeof m.name !== "string" ||
            !["Desayuno", "Almuerzo", "Cena", "Merienda"].includes(m.kind) ||
            !Array.isArray(m.items),
        ))
    )
      throw Error("Receta no válida");
    const ids = new Set([...(g.FIT_FOODS || []), ...(p.customFoods || [])].map((f) => f.id));
    for (const rows of [...Object.values(p.recipeEdits || {}), ...(p.customMenus || []).map((m) => m.items)])
      if (!Array.isArray(rows) || rows.some((i) => !object(i) || !ids.has(i.food) || !number(i.qty, 0, 5000)))
        throw Error("Ingrediente no válido");
    for (const f of Object.values(p.foodEdits || {}))
      if (
        !object(f) ||
        typeof f.name !== "string" ||
        typeof f.unit !== "string" ||
        typeof f.category !== "string" ||
        !number(f.base, 0.01, 100000) ||
        !number(f.kcal, 0, 5000) ||
        !macrosOk(f)
      )
        throw Error("Edición de alimento inválida");
    for (const v of Object.values(p.foodKcal || {}))
      if (!number(v, 0, 5000)) throw Error("Calorías de alimento no válidas");
    if (p.challenges !== undefined) {
      if (!object(p.challenges)) throw Error("Retos inválidos");
      for (const [w, d] of Object.entries(p.challenges)) {
        if (!weekKey(w) || !object(d) || !Array.isArray(d.goals) || !Array.isArray(d.logs))
          throw Error("Semana de retos inválida");
        const ids = new Set();
        for (const g of d.goals) {
          if (
            !object(g) ||
            !safeId(g.id) ||
            ids.has(g.id) ||
            typeof g.name !== "string" ||
            !g.name.trim() ||
            !Number.isInteger(g.target) ||
            !number(g.target, 1, 10000)
          )
            throw Error("Meta de reto inválida");
          ids.add(g.id);
        }
        for (const l of d.logs)
          if (
            !object(l) ||
            typeof l.id !== "string" ||
            !ids.has(l.goal) ||
            !validDate(l.date) ||
            !Number.isInteger(l.reps) ||
            !number(l.reps, 1, 10000)
          )
            throw Error("Registro de reto inválido");
      }
    }
    if (p.wellbeing !== undefined) {
      if (!object(p.wellbeing)) throw Error("Bienestar inválido");
      for (const [day, row] of Object.entries(p.wellbeing)) {
        if (
          !validDate(day) ||
          !object(row) ||
          Object.entries(row).some(
            ([id, v]) =>
              !["water", "screen", "breathing", "sleep"].includes(id) || !["done", "skip"].includes(v),
          )
        )
          throw Error("Registro de bienestar inválido");
      }
    }
    if (p.coachDays !== undefined) {
      if (!object(p.coachDays)) throw Error("Coach inválido");
      for (const [day, d] of Object.entries(p.coachDays)) {
        if (!validDate(day) || !object(d)) throw Error("Registro coach inválido");
        if (d.checkin) {
          if (
            !number(d.energy, 1, 5) ||
            !Number.isInteger(d.energy) ||
            !["none", "shoulder", "knee", "back", "neck", "leg", "other"].includes(d.pain)
          )
            throw Error("Estado diario inválido");
          if (d.fatigue !== undefined && (!number(d.fatigue, 1, 5) || !Number.isInteger(d.fatigue)))
            throw Error("Estado diario inválido");
          if (d.painOther !== undefined && (typeof d.painOther !== "string" || d.painOther.length > 120))
            throw Error("Estado diario inválido");
        }
        if (
          d.acceptedFood &&
          (!object(d.acceptedFood) ||
            typeof d.acceptedFood.name !== "string" ||
            !number(d.acceptedFood.kcal, 0, 500))
        )
          throw Error("Propuesta inválida");
        if (d.acceptedTraining !== undefined && typeof d.acceptedTraining !== "string")
          throw Error("Actividad propuesta inválida");
      }
    }
    if (p.profile !== undefined) {
      if (!object(p.profile)) throw Error("Perfil inválido");
      const pr = p.profile;
      if (pr.name != null && (typeof pr.name !== "string" || pr.name.length > 80)) throw Error("Nombre inválido");
      if (pr.sex != null && !["M", "F", ""].includes(pr.sex)) throw Error("Sexo inválido");
      if (pr.birth != null && pr.birth !== "" && !validDate(pr.birth)) throw Error("Fecha de nacimiento inválida");
      if (pr.height != null && pr.height !== "" && !number(Number(pr.height), 100, 250)) throw Error("Estatura inválida");
      if (pr.activity != null && pr.activity !== "" && !number(Number(pr.activity), 1, 2.5)) throw Error("Actividad inválida");
    }
    if (p.weekPlan !== undefined) {
      if (!Array.isArray(p.weekPlan) || p.weekPlan.length !== 7) throw Error("Semana tipo inválida");
      for (const d of p.weekPlan)
        if (!object(d) || !(p.weekPlanDirect?Number.isSafeInteger(d.r)&&d.r>=0:[0,1,2,3].includes(d.r)) || typeof d.judo !== "boolean" || !(d.cardio === undefined || d.cardio === "" || Object.hasOwn(CARDIO, d.cardio)) || !number(Number(d.minutes) || 0, 0, 600)) throw Error("Día de la semana tipo inválido");
    }
    if (p.goals !== undefined) {
      if (!object(p.goals)) throw Error("Metas inválidas");
      for (const v of Object.values(p.goals)) if (!number(Number(v), 0.1, 10000000)) throw Error("Meta inválida");
    }
    if (p.goalRates !== undefined) {
      if (!object(p.goalRates)) throw Error("Retos semanales inválidos");
      for (const v of Object.values(p.goalRates)) if (!number(Number(v), 0.1, 10000000)) throw Error("Reto semanal inválido");
    }
    if (p.yearGoals !== undefined && (!object(p.yearGoals) || !Array.isArray(p.yearGoals.list) || p.yearGoals.list.some((x) => !object(x) || typeof x.id !== "string")))
      throw Error("Metas del año inválidas");
    if (p.shopping !== undefined) {
      if (!object(p.shopping)) throw Error("Lista del súper inválida");
      for (const [week, rows] of Object.entries(p.shopping)) {
        if (!weekKey(week) || !object(rows)) throw Error("Semana de compras inválida");
        for (const row of Object.values(rows))
          if (
            !object(row) ||
            !number(row.qty, 0, 10000000) ||
            typeof row.unit !== "string" ||
            typeof row.name !== "string"
          )
            throw Error("Producto de compras inválido");
      }
    }
    // r106: duración, ciclos anteriores y suplemento configurable.
    if (p.weeksCount !== undefined && !(Number.isInteger(p.weeksCount) && p.weeksCount >= 4 && p.weeksCount <= 16))
      throw Error("Duración del programa no válida");
    if (p.cycles !== undefined) {
      if (!Array.isArray(p.cycles) || p.cycles.length > 60) throw Error("Ciclos no válidos");
      for (const c of p.cycles)
        if (
          !object(c) ||
          !safeId(c.id) ||
          !validDate(c.start) ||
          !validDate(c.end) ||
          !(Number.isInteger(c.weeks) && c.weeks >= 4 && c.weeks <= 16) ||
          !(c.initialWeight == null || c.initialWeight === "" || number(Number(c.initialWeight), 20, 400)) ||
          !(c.finalWeight == null || number(c.finalWeight, 20, 400)) ||
          !(c.summary === undefined || object(c.summary)) ||
          !object(c.program) ||
          !object(c.strength)
        )
          throw Error("Ciclo anterior no válido");
    }
    if (p.inbody !== undefined && (!Array.isArray(p.inbody) || p.inbody.length > 500 || !p.inbody.every(inbodyOk) || new Set(p.inbody.map((r) => r.id)).size !== p.inbody.length))
      throw Error("Medición InBody no válida");
    if (p.injuries !== undefined && (!Array.isArray(p.injuries) || p.injuries.length > 500 || !p.injuries.every(injuryOk) || new Set(p.injuries.map((r) => r.id)).size !== p.injuries.length))
      throw Error("Registro de dolor o lesión no válido");
    if (p.supplement !== undefined) {
      const s = p.supplement;
      if (!object(s) || typeof s.name !== "string" || s.name.length > 80 || typeof s.dose !== "string" || s.dose.length > 120 || typeof s.show !== "boolean")
        throw Error("Suplemento no válido");
    }
    return p;
  }
  // r103: validación completa de la parte de fuerza de una copia.
  function validateStrength(s) {
    const object = (v) => v && typeof v === "object" && !Array.isArray(v);
    const num = (v) => v === "" || v == null || Number.isFinite(Number(v));
    if (!object(s) || !object(s.weights) || !object(s.completed)) throw Error("Fuerza no válida");
    if(s.workoutHistory!==undefined&&g.EvoSession)g.EvoSession.validateHistory(s.workoutHistory);
    const plans=s.gymPlans??{};
    if(!object(plans)) throw Error("Biblioteca de rutinas no válida");
    for(const [id,p] of Object.entries(plans)){
      if(!Number.isSafeInteger(+id)||+id<4||String(+id)!==id||!object(p)||typeof p.name!=="string"||
        !Array.isArray(p.items)||!p.items.length||p.items.length>100||
        p.items.some(x=>!object(x)||typeof x.key!=="string"||!Number.isInteger(x.n)||x.n<1||x.n>20||
          !Number.isInteger(x.reps)||x.reps<1||x.reps>200||(x.weightLb!==undefined&&(!Number.isFinite(x.weightLb)||x.weightLb<=0||x.weightLb>2000))||(x.restSec!==undefined&&(!Number.isInteger(x.restSec)||x.restSec<0||x.restSec>600))||(g.EvoCatalog&&!g.EvoCatalog.some(e=>e.id===x.key)))||
        new Set(p.items.map(x=>x.key)).size!==p.items.length)throw Error("Rutina guardada no válida");
      if(p.emom!==undefined&&typeof p.emom!=="boolean")throw Error("Formato de rutina no válido");
      if(p.goals!==undefined&&(!Array.isArray(p.goals)||new Set(p.goals.map(x=>x?.goal)).size!==p.goals.length||
        p.goals.some(x=>!object(x)||!["pushups","squats","abs","pullups"].includes(x.goal)||!Number.isInteger(x.n)||x.n<1||x.n>20||
          !Number.isInteger(x.reps)||x.reps<1||x.reps>200||!Number.isInteger(x.at)||x.at<0||x.at>200)))throw Error("Reto de la rutina no válido");
    }
    if(s.gymActive!==undefined&&(!Array.isArray(s.gymActive)||s.gymActive.length!==2||
      s.gymActive[0]===s.gymActive[1]||s.gymActive.some(n=>!Number.isSafeInteger(n)||(![1,2].includes(n)&&!plans[n]))))
      throw Error("Se requieren dos rutinas activas distintas");
    // r168: rutinas editadas o eliminadas y entrenos cerrados.
    const dated = (o, ok) => o === undefined || (object(o) && Object.entries(o).every(([d, v]) => validDate(d) && Number.isSafeInteger(v) && ok(v)));
    if (s.routineDeleted !== undefined && !(object(s.routineDeleted) && Object.entries(s.routineDeleted).every(([r, d]) => Number.isSafeInteger(+r) && +r >= 1 && validDate(d))))
      throw Error("Rutinas eliminadas no válidas");
    if (s.routineEdits !== undefined) {
      if (!object(s.routineEdits)) throw Error("Rutinas editadas no válidas");
      const known = (k) => !g.EvoCatalog || g.EvoCatalog.some((e) => e.id === k) || (g.EXERCISES || []).some((e) => e.id === k);
      for (const [r, e] of Object.entries(s.routineEdits))
        if (!["1", "2", "3"].includes(r) || !object(e) || typeof e.name !== "string" || !Array.isArray(e.items) || !e.items.length || e.items.length > 100 ||
          e.items.some((x) => !object(x) || typeof x.key !== "string" || !known(x.key) || !Number.isInteger(x.n) || x.n < 1 || x.n > 20 || !Number.isInteger(x.reps) || x.reps < 1 || x.reps > 200 || (x.weightLb !== undefined && !(Number.isFinite(x.weightLb) && x.weightLb > 0 && x.weightLb <= 2000)) || (x.restSec !== undefined && !(Number.isInteger(x.restSec) && x.restSec >= 0 && x.restSec <= 600))) ||
          new Set(e.items.map((x) => x.key)).size !== e.items.length || !Array.isArray(e.skip) || e.skip.some((k) => typeof k !== "string"))
          throw Error("Rutina editada no válida");
    }
    if (!dated(s.sessionsClosed, (v) => v >= 1)) throw Error("Entreno cerrado no válido");
    if (!dated(s.routineCount, (v) => v >= 0 && v <= 200)) throw Error("Tamaño de rutina no válido");
    if (!Number.isInteger(s.day) || s.day < 1 || (s.day > 5 && !plans[s.day]) || !Number.isInteger(s.week) || s.week < 1 || s.week > 16)
      throw Error("Fuerza no válida: día o semana");
    for (const v of Object.values(s.weights))
      if (!num(v) || (v !== "" && v != null && (Number(v) < 0 || Number(v) > 2000))) throw Error("Peso de fuerza no válido");
    for (const v of Object.values(s.completed)) if (typeof v !== "boolean" && v != null) throw Error("Ejercicio completado no válido");
    if (s.completedDates !== undefined) {
      if (!object(s.completedDates)) throw Error("Fechas de fuerza no válidas");
      for (const d of Object.values(s.completedDates)) if (d != null && d !== "" && !validDate(d)) throw Error("Fecha de fuerza no válida");
    }
    if (s.sets !== undefined) {
      if (!object(s.sets)) throw Error("Series no válidas");
      for (const rows of Object.values(s.sets))
        if (!Array.isArray(rows) || rows.some((z) => z != null && (!object(z) || !num(z.w) || !num(z.r))))
          throw Error("Serie no válida");
    }
    if (s.archive !== undefined && !Array.isArray(s.archive)) throw Error("Historial de fuerza no válido");
    return s;
  }
  // Metas del programa: valores por defecto que el usuario puede cambiar en Opciones.
  const DEFAULT_GOALS = {
    kg: 8,
    // r110: metas semanales del Panel.
    cardioMin: 180,
    judoDays: 3,
    kcal: 1800,
    // r106: proteína diaria en gramos; 0 = sin meta (opcional).
    protein: 0,
    run: 50,
    swim: 25,
    hike: 50,
    steps: 800000,
    pushups: 1500,
    abs: 2000,
    pullups: 500,
    squats: 2000,
  };
  // r161: los retos se definen por semana (program.goalRates) y el total del ciclo sale de las semanas.
  // Los valores originales estaban pensados para 8 semanas. Un total guardado antes (program.goals) se respeta
  // hasta que cambien las semanas; ahí pasa a cantidad semanal con adoptWeekly().
  const WEEKLY = ["run", "swim", "hike", "steps", "pushups", "abs", "pullups", "squats"];
  const roundGoal = (k, n) => (["run", "swim", "hike"].includes(k) ? Math.round(n * 10) / 10 : Math.round(n));
  function weeklyGoal(p, k) {
    const rate = Number(p && p.goalRates && p.goalRates[k]),
      total = Number(p && p.goals && p.goals[k]);
    if (rate > 0) return rate;
    return total > 0 ? total / weeksOf(p) : DEFAULT_GOALS[k] / 8;
  }
  function adoptWeekly(p) {
    for (const k of WEEKLY) {
      const total = Number(p.goals && p.goals[k]);
      if (!(total > 0)) continue;
      p.goalRates ??= {};
      if (!(Number(p.goalRates[k]) > 0)) p.goalRates[k] = Math.max(0.1, Math.round((total / weeksOf(p)) * 100) / 100);
      delete p.goals[k];
    }
    return p;
  }
  function goals() {
    const p = g.FitStore && g.FitStore.get("program"),
      saved = (p && p.goals) || {},
      out = { ...DEFAULT_GOALS };
    for (const k of Object.keys(DEFAULT_GOALS)) if (Number(saved[k]) > 0) out[k] = Number(saved[k]);
    for (const k of WEEKLY) out[k] = roundGoal(k, weeklyGoal(p, k) * weeksOf(p));
    // r110: meta fija (1 kg/semana) y consumo sugerido por el perfil si no hay uno propio.
    out.kg = goalKg(p);
    if (!(Number(saved.kcal) > 0)) {
      const pr = profileCalc(p);
      if (pr.suggestedKcal) out.kcal = pr.suggestedKcal;
    }
    return out;
  }
  // r110: semana tipo (lunes a domingo): rutina (0 = sin pesas, 1 A, 2 B, 3 C), judo y minutos de cardio.
  const DEFAULT_WEEK = [
    { r: 1, judo: true, minutes: 0 },
    { r: 2, judo: false, minutes: 60 },
    { r: 3, judo: true, minutes: 0 },
    { r: 1, judo: false, minutes: 60 },
    { r: 2, judo: true, minutes: 0 },
    { r: 0, judo: false, minutes: 60 },
    { r: 0, judo: false, minutes: 0 },
  ];
  // r168: judo es una actividad más de cardio. «Libre» = cardio sin actividad definida.
  const CARDIO = { Judo: "🥋", Caminar: "🚶", Nadar: "🏊", Rucking: "🎒", Correr: "🏃", Bicicleta: "🚴", Hiking: "🥾", Libre: "🏃" };
  const cardioOf = (d) => (d && typeof d.cardio === "string" && Object.hasOwn(CARDIO, d.cardio) ? d.cardio : d && d.judo ? "Judo" : d && Number(d.minutes) > 0 ? "Libre" : "");
  const cardioLabel = (d) => {
    const c = cardioOf(d);
    return c ? CARDIO[c] + " " + (c === "Libre" ? "Cardio" : c) + (Number(d.minutes) > 0 ? " · " + Number(d.minutes) + " min" : "") : "";
  };
  function weekPlan(p) {
    const w = p && p.weekPlan;
    const ok = Array.isArray(w) && w.length === 7 && w.every((d) => d && (p.weekPlanDirect?Number.isSafeInteger(d.r)&&d.r>=0:[0,1,2,3].includes(d.r)));
    return (ok ? w : DEFAULT_WEEK).map((d) => ({ r: d.r, cardio: cardioOf(d), judo: cardioOf(d) === "Judo", minutes: Number(d.minutes) || 0 }));
  }
  // r110: Perfil. Cálculos de referencia (no son indicación médica).
  const ACTIVITY = { 1.2: "Sedentario", 1.375: "Ligero (1–3 días)", 1.55: "Moderado (3–5 días)", 1.725: "Alto (6–7 días)", 1.9: "Muy alto (doble sesión)" };
  function ageOn(birth, on) {
    if (!validDate(birth) || !validDate(on)) return null;
    let a = Number(on.slice(0, 4)) - Number(birth.slice(0, 4));
    if (on.slice(5) < birth.slice(5)) a--;
    return a >= 10 && a <= 110 ? a : null;
  }
  function profileCalc(p, opts = {}) {
    const pr = (p && p.profile) || {},
      W = weeksOf(p),
      initial = has(p && p.initialWeight) ? Number(p.initialWeight) : null,
      current = opts.currentKg != null ? Number(opts.currentKg) : initial,
      todayIso = opts.today || new Date().toISOString().slice(0, 10),
      age = ageOn(pr.birth, todayIso),
      h = Number(pr.height) > 0 ? Number(pr.height) : null,
      sex = pr.sex === "F" || pr.sex === "M" ? pr.sex : null,
      act = Number(pr.activity) in ACTIVITY ? Number(pr.activity) : null,
      kgGoal = goalKg(p),
      goalWeight = initial != null ? Math.round((initial - kgGoal) * 10) / 10 : null,
      end = validDate(p && p.start) ? datePlus(p.start, W * 7 - 1) : "",
      dailyDeficit = Math.round((kgGoal * 7700) / (W * 7));
    const bmiOf = (kg) => (h && kg ? Math.round((kg / ((h / 100) * (h / 100))) * 10) / 10 : null);
    const bmr = current && h && age != null && sex ? Math.round(10 * current + 6.25 * h - 5 * age + (sex === "M" ? 5 : -161)) : null;
    const tdee = bmr && act ? Math.round(bmr * act) : null;
    const floor = sex === "F" ? 1200 : 1500;
    const suggestedKcal = tdee ? Math.max(floor, Math.round((tdee - dailyDeficit) / 50) * 50) : null;
    const warnings = [];
    if (initial && (KG_PER_WEEK / initial) * 100 > 1) warnings.push(`1 kg por semana es ${String(Math.round((KG_PER_WEEK / initial) * 1000) / 10).replace(".", ",")} % de tu peso inicial: un ritmo agresivo. Prioriza proteína y fuerza para no perder músculo.`);
    const bmiGoal = bmiOf(goalWeight);
    if (bmiGoal != null && bmiGoal < 20) warnings.push(`La meta deja tu IMC en ${String(bmiGoal).replace(".", ",")}: por debajo de 20. Considera menos semanas.`);
    if (tdee && bmr && tdee - dailyDeficit < bmr) warnings.push(`Para bajar 1 kg/semana tendrías que comer menos que tu gasto en reposo (${bmr} kcal). El consumo sugerido no baja de ${Math.max(floor, Math.round(bmr / 50) * 50)} kcal; el resto del déficit tendría que salir del ejercicio.`);
    if (tdee && suggestedKcal === floor && tdee - dailyDeficit < floor) warnings.push(`El consumo sugerido se limita a ${floor} kcal, el mínimo habitual de referencia.`);
    return {
      age, height: h, sex, activity: act, initial, current, goalWeight, kgGoal, end, dailyDeficit,
      bmi: bmiOf(current), bmiGoal, bmr, tdee, suggestedKcal,
      protein: goalWeight ? [Math.round(goalWeight * 1.6), Math.round(goalWeight * 2)] : null,
      warnings, complete: !!(bmr && tdee),
    };
  }
  g.FitCore = {
    validDate,
    datePlus,
    has,
    intake,
    balance,
    confirmed,
    series,
    validate,
    INBODY,
    inbodyOk,
    injuryOk,
    PHASES,
    validateStrength,
    safeId,
    goals,
    WEEKLY,
    CARDIO,
    cardioOf,
    cardioLabel,
    weeklyGoal,
    roundGoal,
    adoptWeekly,
    DEFAULT_GOALS,
    profileCalc,
    weekPlan,
    DEFAULT_WEEK,
    ACTIVITY,
    KG_PER_WEEK,
    get GOAL_KG() {
      return goals().kg;
    },
    weeksOf,
    // Semanas del programa actual.
    get WEEKS() {
      return weeksOf(g.FitStore && g.FitStore.get("program"));
    },
    get NEEDED() {
      return Math.round((goals().kg * 7700) / (weeksOf(g.FitStore && g.FitStore.get("program")) * 7));
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
