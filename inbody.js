// r148: Expediente físico — mediciones InBody (composición corporal).
// Es independiente del Expediente médico (salud.html): vive en program.inbody y se respalda y sincroniza
// igual que el peso o las comidas. Los campos y sus límites están en FitCore.INBODY (core.js).
window.createFitInbody = function ({ getProgram, persist, escape, today, onChange }) {
  const C = window.FitCore;
  const box = document.getElementById("inbodyCard");
  if (!box) return { render() {} };
  const { main: MAIN, segments: SEG, parts: PARTS } = C.INBODY;
  const all = [...MAIN, ...SEG];
  const fmt = (n) => Number(n).toLocaleString("es-CR", { maximumFractionDigits: 2 });
  const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const rows = () => (getProgram().inbody || []).slice().sort((a, b) => b.day.localeCompare(a.day));
  let editing = null; // null = cerrado, "" = nueva, id = edición
  let metric = "weight";
  let message = "";

  // Cambio respecto a la medición anterior que tenga ese dato.
  function delta(list, i, key) {
    const prev = list.slice(i + 1).find((r) => r.values[key] != null);
    return prev && list[i].values[key] != null ? Math.round((list[i].values[key] - prev.values[key]) * 100) / 100 : null;
  }
  const unitText = (u) => (u ? " " + u : "");
  function tiles(list) {
    return `<div class="pf-kpis">${MAIN.filter((f) => f.key)
      .map((f) => {
        const i = list.findIndex((r) => r.values[f.id] != null);
        if (i < 0) return "";
        const d = delta(list, i, f.id);
        const note = d === null ? nice(list[i].day) : `${d > 0 ? "+" : ""}${fmt(d)}${f.unit === "%" ? " pp" : unitText(f.unit)} vs. anterior`;
        return `<button type="button" class="pf-kpi ib-tile" data-ib-metric="${f.id}" aria-pressed="${metric === f.id}"><span>${f.label}</span><strong>${fmt(list[i].values[f.id])}${unitText(f.unit)}</strong><small>${note}</small></button>`;
      })
      .join("")}</div>`;
  }
  function chart(list) {
    const f = MAIN.find((x) => x.id === metric),
      pts = list.filter((r) => r.values[metric] != null).slice(0, 12).reverse();
    if (pts.length < 2) return `<p class="tiny subtle">Con una segunda medición verás aquí la evolución.</p>`;
    const v = pts.map((r) => r.values[metric]),
      lo = Math.min(...v),
      hi = Math.max(...v),
      x = (i) => 28 + (i * 344) / (pts.length - 1),
      y = (n) => (hi === lo ? 60 : 92 - (62 * (n - lo)) / (hi - lo));
    return `<h4 class="pf-sub">${f.label}</h4><svg class="ib-chart" viewBox="0 0 400 122" role="img" aria-label="${f.label}: de ${fmt(v[0])} a ${fmt(v.at(-1))}${unitText(f.unit)}">
      <polyline fill="none" stroke="#FFE600" stroke-width="2.5" points="${pts.map((r, i) => `${x(i)},${y(v[i])}`).join(" ")}"/>
      ${pts.map((r, i) => `<circle cx="${x(i)}" cy="${y(v[i])}" r="4" fill="#FFE600"><title>${nice(r.day)}: ${fmt(v[i])}${unitText(f.unit)}</title></circle>${i === 0 || i === pts.length - 1 ? `<text x="${x(i)}" y="${y(v[i]) - 10}" text-anchor="middle" fill="#F4F7FC" font-size="12" font-weight="700">${fmt(v[i])}</text><text x="${i ? 396 : 4}" y="117" text-anchor="${i ? "end" : "start"}" fill="#AAB3C2" font-size="11">${nice(r.day)}</text>` : ""}`).join("")}</svg>`;
  }
  function segments(r) {
    if (!SEG.some((f) => r.values[f.id] != null)) return "";
    const cell = (kind, part, unit) => {
      const n = r.values[kind + part];
      return n == null ? "—" : fmt(n) + unit;
    };
    return `<div class="scroll"><table class="ib-table"><thead><tr><th>Segmento</th><th>Magro</th><th>Grasa</th></tr></thead><tbody>${PARTS.map(
      ([p, name]) => `<tr><td>${name}</td><td>${cell("lean", p, " kg")} <small>${cell("leanPct", p, " %")}</small></td><td>${cell("fat", p, " kg")} <small>${cell("fatPct", p, " %")}</small></td></tr>`,
    ).join("")}</tbody></table></div>`;
  }
  function history(list) {
    return list
      .map((r, i) => {
        const line = MAIN.filter((f) => r.values[f.id] != null)
          .map((f) => {
            const d = delta(list, i, f.id);
            return `<tr><td>${f.label}</td><td>${fmt(r.values[f.id])}${unitText(f.unit)}</td><td>${d === null ? "—" : (d > 0 ? "+" : "") + fmt(d)}</td></tr>`;
          })
          .join("");
        return `<details class="pf-details ib-row"><summary>${nice(r.day)} <span class="subtle">· ${fmt(r.values.weight)} kg${r.values.fatPct != null ? ` · ${fmt(r.values.fatPct)} % grasa` : ""}</span></summary>
          ${r.place ? `<p class="tiny subtle">${escape(r.place)}</p>` : ""}
          <div class="scroll"><table class="ib-table"><thead><tr><th>Medida</th><th>Valor</th><th>Cambio</th></tr></thead><tbody>${line}</tbody></table></div>
          ${segments(r)}${r.notes ? `<p class="tiny">${escape(r.notes)}</p>` : ""}
          <div class="cloud-actions"><button type="button" data-ib-edit="${escape(r.id)}">Editar</button><button type="button" data-ib-del="${escape(r.id)}">Eliminar</button></div></details>`;
      })
      .join("");
  }
  function form() {
    const r = (getProgram().inbody || []).find((x) => x.id === editing) || { day: today(), values: {} };
    const field = (f) =>
      `<label>${f.label}${f.unit ? ` (${f.unit})` : ""}<input name="${f.id}" type="number" inputmode="decimal" min="${f.min}" max="${f.max}" step="any" value="${escape(r.values[f.id] ?? "")}" ${f.id === "weight" ? "required" : ""}></label>`;
    return `<form id="inbodyForm"><h4 class="pf-sub">${editing ? "Editar medición" : "Nueva medición InBody"}</h4>
      <div class="fields pf-grid"><label>Fecha<input name="day" type="date" max="${today()}" value="${escape(r.day)}" required></label>
      <label>Lugar · opcional<input name="place" maxlength="80" value="${escape(r.place || "")}" placeholder="Ej.: gimnasio"></label>${MAIN.map(field).join("")}</div>
      <details class="pf-details" ${SEG.some((f) => r.values[f.id] != null) ? "open" : ""}><summary>Por segmentos <span class="subtle">· opcional</span></summary>${PARTS.map(
        ([p, name]) => `<h4 class="pf-sub">${name}</h4><div class="fields pf-grid">${SEG.filter((f) => f.part === p).map(field).join("")}</div>`,
      ).join("")}</details>
      <div class="fields"><label>Notas · opcional<input name="notes" maxlength="300" value="${escape(r.notes || "")}"></label></div>
      <p class="tiny subtle">Solo el peso es obligatorio. Copia los valores tal como salen en la hoja.</p>
      <div class="cloud-actions"><button type="submit" class="primary">Guardar medición</button><button type="button" data-ib-cancel>Cancelar</button></div></form>`;
  }
  function render() {
    // Un repintado de Perfil no debe borrar lo que se está escribiendo.
    if (editing !== null && document.getElementById("inbodyForm")) return;
    draw();
  }
  function draw() {
    const list = rows(),
      cap = document.getElementById("caption-body");
    if (cap) cap.textContent = list.length ? `InBody · última: ${nice(list[0].day)}` : "InBody y composición corporal";
    if (!MAIN.some((f) => f.id === metric && list.some((r) => r.values[f.id] != null))) metric = "weight";
    box.innerHTML = `${message ? `<p class="tiny" role="status">${escape(message)}</p>` : ""}${
      editing !== null
        ? form()
        : `${list.length ? tiles(list) + chart(list) : '<p class="pf-lead">Registra aquí tus hojas de InBody para comparar peso, músculo y grasa entre mediciones.</p>'}
      <button type="button" class="primary" data-ib-new>+ Registrar InBody</button>
      ${list.length ? `<h4 class="pf-sub">Historial (${list.length})</h4>${history(list)}` : ""}
      <p class="tiny subtle">Separado del Expediente médico. Se guarda con tus registros de EVÓ y se sincroniza con tu cuenta; no cambia tus pesadas de la semana.</p>`
    }`;
    message = "";
  }
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.ibMetric) metric = d.ibMetric;
    else if ("ibNew" in d) editing = "";
    else if (d.ibEdit) editing = d.ibEdit;
    else if ("ibCancel" in d) editing = null;
    else if (d.ibDel) {
      const p = getProgram(),
        before = p.inbody || [],
        r = before.find((x) => x.id === d.ibDel);
      if (!r || !confirm(`¿Eliminar la medición InBody del ${nice(r.day)}?`)) return;
      p.inbody = before.filter((x) => x.id !== r.id);
      if (persist() === false) {
        p.inbody = before;
        message = "⚠️ No se eliminó. Revisa el aviso de arriba.";
      } else {
        message = "Medición eliminada.";
        onChange?.();
      }
    } else return;
    draw();
    if (editing !== null) box.querySelector("form")?.scrollIntoView({ block: "start" });
  });
  box.addEventListener("submit", (e) => {
    if (e.target.id !== "inbodyForm") return;
    e.preventDefault();
    const data = new FormData(e.target),
      text = (k) => String(data.get(k) || "").trim(),
      values = {};
    for (const f of all) if (text(f.id) !== "") values[f.id] = Number(text(f.id));
    const p = getProgram(),
      before = p.inbody,
      row = { id: editing || "ib" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), day: text("day"), values };
    if (text("place")) row.place = text("place").slice(0, 80);
    if (text("notes")) row.notes = text("notes").slice(0, 300);
    if (row.day > today() || !C.inbodyOk(row)) return alert("Revisa la fecha y los valores de la medición.");
    p.inbody = [...(before || []).filter((x) => x.id !== row.id), row];
    if (persist() === false) {
      // Se conserva el formulario para no perder lo escrito.
      if (before) p.inbody = before;
      else delete p.inbody;
      return;
    }
    editing = null;
    onChange?.();
    message = `✓ InBody del ${nice(row.day)} guardado.`;
    draw();
  });
  return { render };
};
