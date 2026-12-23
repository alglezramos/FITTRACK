// r150: «Mi cuerpo» en Perfil. Muñequito con tres vistas: dolor o lesiones (program.injuries),
// grasa y músculo por segmentos (último InBody que los tenga). La silueta está en cuerpo.js.
window.createFitBody = function ({ getProgram, persist, escape, today }) {
  const C = window.FitCore, B = EvoBody, M = window.EvoBodyProgress;
  const card = document.getElementById("bodyCard"), box = document.getElementById("bodyView");
  if (!card || !box) return { render() {} };
  const wide = window.matchMedia?.("(min-width: 900px)");
  card.open = !!wide?.matches;
  const fmt = (n) => Number(n).toLocaleString("es-CR", { maximumFractionDigits: 2 });
  const nice = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  let mode = "pain", rear = false, selected = "", editing = null, message = "", beforeId = "", afterId = "", compare = false, beforeView = false;
  const isActive = (r) => ["Activa", "En recuperación"].includes(M.current(r).phase);

  // Zona de la silueta → segmento de la hoja InBody (la cabeza y el cuello no se miden por segmento).
  const ARM = ["Hombro", "Brazo", "Codo", "Antebrazo", "Muñeca", "Mano"], TRUNK = ["Pecho", "Abdomen", "Pelvis", "Espalda alta", "Lumbar", "Clavícula"], NONE = ["Cabeza", "Cuello"];
  const segmentOf = (name, left) => (NONE.includes(name) ? "" : TRUNK.includes(name) ? "T" : (left ? "L" : "R") + (ARM.includes(name) ? "A" : "L"));
  const KIND = {
    fat: { kg: "fat", pct: "fatPct", from: [92, 84, 58], to: [255, 107, 74], lo: 80, hi: 400, label: "Grasa" },
    lean: { kg: "lean", pct: "leanPct", from: [48, 78, 92], to: [52, 211, 153], lo: 80, hi: 125, label: "Músculo" },
  };
  const mix = (k, pct) => {
    const t = Math.max(0, Math.min(1, (pct - k.lo) / (k.hi - k.lo)));
    return `rgb(${k.from.map((c, i) => Math.round(c + (k.to[i] - c) * t)).join(",")})`;
  };
  const segmentRows = (k) => (getProgram().inbody || [])
    .filter(r => C.INBODY.parts.some(([p]) => r.values[k.kg+p] != null || r.values[k.pct+p] != null))
    .slice().sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));
  const painColor = M.color;
  const value = (n,unit='kg') => n == null ? '—' : fmt(n)+' '+unit;
  const delta = (a,b,unit='kg') => {const d=M.difference(a,b);return d==null?'—':(d>0?'+':'')+fmt(d)+' '+unit;};
  function comparisonRows() {
    const rows=segmentRows(KIND[mode]);
    const after=rows.find(r=>r.id===afterId)||rows[0];
    const older=rows.filter(r=>r.id!==after?.id && r.day<=after.day);
    const before=older.find(r=>r.id===beforeId)||older[0];
    afterId=after?.id||''; beforeId=before?.id||'';
    return {rows,after,before,older};
  }
  function comparisonControls(c) {
    const option=r=>`<option value="${escape(r.id)}">${nice(r.day)}${r.place?' · '+escape(r.place):''}</option>`;
    return `<div class="bd-comparison"><label>Medición<select id="bdAfter">${c.rows.map(r=>option(r).replace('value="'+escape(r.id)+'"','value="'+escape(r.id)+'"'+(r.id===afterId?' selected':''))).join('')}</select></label>
      <label class="bd-check"><input type="checkbox" id="bdCompare" ${compare?'checked':''} ${c.older.length?'':'disabled'}>Comparar con otra medición</label>
      ${compare&&c.before?`<label>Comparar desde<select id="bdBefore">${c.older.map(r=>option(r).replace('value="'+escape(r.id)+'"','value="'+escape(r.id)+'"'+(r.id===beforeId?' selected':''))).join('')}</select></label>
      <div class="bd-view"><button type="button" data-bd-time="before" aria-pressed="${beforeView}">Antes · ${nice(c.before.day)}</button><button type="button" data-bd-time="after" aria-pressed="${!beforeView}">Después · ${nice(c.after.day)}</button></div>`:''}
      ${!c.older.length?'<p class="tiny subtle">Necesitas otra medición con segmentos para comparar.</p>':''}</div>`;
  }
  function timeline(r) {
    if(!r)return '';
    const rows=M.observations(r);
    return `<details class="bd-history" open><summary>Evolución · ${rows.length} ${rows.length===1?"control":"controles"}</summary><ol>${rows.map(x=>`<li><div><time>${nice(x.day)}</time><strong>${x.pain==null?'Sin intensidad':x.pain+'/10'}</strong></div><meter min="0" max="10" value="${x.pain??0}" aria-label="Dolor ${nice(x.day)}" ${x.pain==null?'hidden':''}></meter><small>${escape(x.phase)}${x.notes?' · '+escape(x.notes):''}</small></li>`).join('')}</ol><p class="tiny subtle">Cada control conserva su fecha. Los valores sin intensidad no se interpretan como cero.</p></details>`;
  }

  function figure(row) {
    const k = KIND[mode], inj = getProgram().injuries || [];
    const paths = [...B.common, ...(rear ? B.back : B.front)]
      .flatMap(([name, d]) =>
        [false, true].map((mirror) => {
          const left = mirror !== rear, zone = B.label(name, left), seg = segmentOf(name, left);
          let fill = "", info = zone, key = zone;
          if (mode === "pain") {
            const hits = inj.filter((r) => r.region === zone);
            fill = painColor(hits);
            info += hits.some(r=>M.current(r).pain==null) ? " · hay registros sin intensidad" : "";
            info += hits.length ? ` · ${hits.length} ${hits.length === 1 ? "registro" : "registros"}` : " · sin registros";
          } else {
            key = seg;
            const pct = row?.values[k.pct + seg], kg = row?.values[k.kg + seg];
            if (seg && pct != null) fill = mix(k, pct);
            if (seg) info = `${C.INBODY.parts.find(([p]) => p === seg)[1]}${kg != null ? " · " + fmt(kg) + " kg" : ""}${pct != null ? " · " + fmt(pct) + " %" : ""}`;
          }
          const dup = B.middle.includes(name) && mirror, on = selected && selected === key;
          return `<path d="${d}" ${mirror ? 'transform="translate(200 0) scale(-1 1)"' : ""} data-zone="${escape(key)}" ${key ? `role="button" tabindex="${dup ? -1 : 0}" aria-pressed="${!!on}"` : ""} aria-label="${escape(info)}" class="${on ? "is-on" : ""}"${fill ? ` style="fill:${fill}"` : ""}><title>${escape(info)}</title></path>`;
        }),
      )
      .join("");
    let labels = "";
    if (mode !== "pain" && row) {
      // De frente, el lado derecho del cuerpo queda a la izquierda de la pantalla.
      const at = { T: [100, 128, "middle"], [rear ? "LA" : "RA"]: [-4, 140, "end"], [rear ? "RA" : "LA"]: [204, 140, "start"], [rear ? "LL" : "RL"]: [48, 340, "end"], [rear ? "RL" : "LL"]: [152, 340, "start"] };
      labels = Object.entries(at)
        .map(([p, [x, y, a]]) => {
          const kg = row.values[k.kg + p], pct = row.values[k.pct + p];
          if (kg == null && pct == null) return "";
          return `<text x="${x}" y="${y}" text-anchor="${a}" class="bd-kg">${kg != null ? fmt(kg) + " kg" : fmt(pct) + " %"}</text>${kg != null && pct != null ? `<text x="${x}" y="${y + 17}" text-anchor="${a}" class="bd-pct">${fmt(pct)} %</text>` : ""}`;
        })
        .join("");
    }
    return `<div class="bd-sides"><span>${rear ? "Izquierda" : "Derecha"}</span><span>${rear ? "Derecha" : "Izquierda"}</span></div><svg class="bd-fig" viewBox="-70 0 340 482" role="group" aria-label="Silueta, vista ${rear ? "de espalda" : "de frente"}">${paths}${labels}</svg>`;
  }

  function painPanel() {
    const all = (getProgram().injuries || []).slice().sort((a, b) => isActive(b) - isActive(a) || b.day.localeCompare(a.day));
    const rows = all.filter((r) => !selected || r.region === selected);
    // Molestias marcadas en «Cómo estás hoy»: no indican el lado, por eso no se pintan.
    const names = { shoulder: "Hombro", knee: "Rodilla", back: "Espalda", neck: "Cuello", leg: "Pierna" };
    const daily = Object.entries(getProgram().coachDays || {})
      .filter(([d, x]) => d <= today() && d >= C.datePlus(today(), -6) && x.checkin && x.pain && x.pain !== "none")
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([d, x]) => `${names[x.pain] || x.painOther || "Otra zona"} (${nice(d)})`);
    return `<div class="bd-key"><span><i style="background:#a78bfa"></i>Sin dato / sin clasificar</span><span><i style="background:#7dd3fc"></i>Sin dolor · 0</span><span><i style="background:#f7b955"></i>Leve</span><span><i style="background:#ff8a5c"></i>Medio</span><span><i style="background:#ff5a64"></i>Fuerte</span><span><i style="background:#59cbd2"></i>Resuelta</span></div>
      <button type="button" class="primary bd-add" data-bd-new>+ Dolor o lesión${selected ? " · " + escape(selected) : ""}</button>
      <div class="bd-list-head"><b>${selected ? escape(selected) : "Registros"} · ${rows.length}</b>${selected ? '<button type="button" data-bd-all>Ver todo</button>' : ""}</div>
      ${rows.length ? `<ul class="bd-list">${rows.map((original) => { const r=M.current(original); return `<li><button type="button" data-bd-edit="${escape(r.id)}"><b>${escape(r.title)}</b><small>${[r.region || "Sin zona", r.phase, r.pain != null ? "dolor " + r.pain + "/10" : "", nice(M.latest(original).day)].filter(Boolean).map(escape).join(" · ")}</small><small>${M.observations(original).length} ${M.observations(original).length===1?"control":"controles"} · Ver evolución</small></button></li>`; }).join("")}</ul>` : `<p class="tiny subtle">${selected ? "Sin registros en esta zona." : "Toca una zona del cuerpo para registrar un dolor o una lesión."}</p>`}
      ${daily.length ? `<p class="tiny subtle">Molestias de los últimos 7 días: ${escape(daily.join(", "))}.</p>` : ""}`;
  }
  function segmentPanel(row, before) {
    const k=KIND[mode];
    if(!row)return `<p class="tiny subtle">Registra un InBody con valores «Por segmentos» en Expediente físico para ver ${k.label.toLowerCase()} aquí.</p>`;
    const comparison=compare&&before;
    const totalKey=mode==="fat"?"fatMass":"muscle";
    return `<div class="bd-scale"><span>${k.lo} %</span><i style="background:linear-gradient(90deg,rgb(${k.from}),rgb(${k.to}))"></i><span>${k.hi} %</span></div>
      ${row.values[totalKey]!=null?`<p class="bd-total"><b>${value(row.values[totalKey])}</b> ${mode==="fat"?"grasa total":"masa musculoesquelética"}${comparison?" · Cambio: "+delta(before.values[totalKey],row.values[totalKey]):""}</p>`:""}<div class="bd-table-wrap"><table class="ib-table bd-table"><caption>${k.label} por segmento${comparison?' · '+nice(before.day)+' → '+nice(row.day):' · '+nice(row.day)}</caption><thead><tr><th scope="col">Zona</th>${comparison?'<th scope="col">Antes</th>':''}<th scope="col">${comparison?'Después':'Valor'}</th><th scope="col">${comparison?'Cambio':'Referencia'}</th></tr></thead><tbody>
      ${C.INBODY.parts.map(([p,name])=>`<tr class="${selected===p?'is-on':''}"><th scope="row">${name}</th>${comparison?`<td>${value(before.values[k.kg+p])}</td>`:''}<td>${value(row.values[k.kg+p])}</td><td>${comparison?delta(before.values[k.kg+p],row.values[k.kg+p]):value(row.values[k.pct+p],'%')}</td></tr>`).join('')}</tbody></table></div>
      ${comparison?`<details><summary>Comparar porcentajes de referencia</summary><ul class="bd-reference">${C.INBODY.parts.map(([p,name])=>`<li>${name}: ${value(before.values[k.pct+p],'%')} → ${value(row.values[k.pct+p],'%')} (${delta(before.values[k.pct+p],row.values[k.pct+p],'p.p.')})</li>`).join('')}</ul></details>`:''}
      <p class="tiny subtle">El % compara cada parte con la referencia de InBody (100 %); no es tu porcentaje de grasa. ${mode==='fat'?'La grasa por segmento es estimada.':'Los segmentos incluyen toda la masa magra, no solo músculo.'} «—» indica un dato faltante; los cambios solo se calculan cuando ambas mediciones lo tienen.</p>`;
  }
  function form() {
    const original = (getProgram().injuries || []).find((x) => x.id === editing);
    const r = original ? M.current(original) : { region: selected, title: "", phase: "Activa", pain: null, day: today() };
    const opt = (v, cur, text = v) => `<option value="${escape(v)}" ${v === cur ? "selected" : ""}>${escape(text)}</option>`;
    return `<form id="bodyForm"><h4 class="pf-sub">${editing ? "Añadir control de evolución" : "Nuevo dolor o lesión"}</h4>
      <label>Zona<select name="region" required>${opt("", r.region, "Elige una zona")}${B.regions.map((z) => opt(z, r.region)).join("")}</select></label>
      <label>Qué es<input name="title" maxlength="80" required value="${escape(r.title)}" placeholder="Ej.: molestia al correr"></label>
      <label class="bd-check"><input type="checkbox" name="unknown" ${r.pain==null?"checked":""}>Sin intensidad registrada</label><label>Dolor: <output id="bdPain">${r.pain ?? "sin dato"}</output><input name="pain" type="range" min="0" max="10" step="1" value="${r.pain ?? 0}" ${r.pain==null?"disabled":""}></label>
      <div class="bd-two"><label>Estado<select name="phase">${C.PHASES.map((x) => opt(x, r.phase)).join("")}</select></label><label>Desde<input name="day" type="date" ${original?"readonly":""} max="${today()}" required value="${escape(r.day)}"></label></div>
      <label>Fecha del control<input name="controlDay" type="date" min="${escape(r.day)}" max="${today()}" required value="${today()}"></label><label>Notas del control · opcional<input name="notes" maxlength="300" value="${editing?"":escape(r.notes || "")}"></label>
      <p class="bd-where"><b>Se guarda en Perfil</b>, con tus datos generales de EVÓ: entra en tus copias y en la sincronización, sin el cifrado del Expediente médico, que se guarda aparte.</p>
      <div class="bd-actions"><button type="submit" class="primary">${editing?"Guardar nuevo control":"Guardar"}</button><button type="button" data-bd-cancel>Cancelar</button>${editing ? '<button type="button" data-bd-del>Eliminar lesión e historial</button>' : ""}</div></form>${timeline(original)}`;
  }

  // Lesiones que la persona decidió copiar desde el Expediente médico.
  function takeTransfer() {
    const KEY = "evo.lesiones.traslado";
    let rows;
    try { rows = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return; }
    if (!Array.isArray(rows) || window.FitStore.isLocked()) return;
    const p = getProgram(), before = p.injuries, have = new Set((before || []).map((r) => r.id));
    const add = rows.filter((r) => C.injuryOk(r) && r.day <= today() && !have.has(r.id));
    if (add.length) {
      p.injuries = [...(before || []), ...add];
      if (persist() === false) {
        if (before) p.injuries = before; else delete p.injuries;
        return;
      }
      message = `✓ ${add.length} ${add.length === 1 ? "lesión copiada" : "lesiones copiadas"} del Expediente médico.`;
    }
    localStorage.removeItem(KEY);
  }
  function render() {
    // Un repintado de Perfil no debe borrar lo que se está escribiendo.
    if (editing !== null && document.getElementById("bodyForm")) return;
    takeTransfer();
    draw();
  }
  function draw() {
    const c = mode === "pain" ? null : comparisonRows();
    const row=c?.after;
    const tab = (v, text) => `<button type="button" data-bd-mode="${v}" aria-pressed="${mode === v}">${text}</button>`;
    box.innerHTML = `<div class="bd-tabs" role="group" aria-label="Qué mostrar">${tab("pain", "Dolor")}${tab("fat", "Grasa")}${tab("lean", "Músculo")}</div>
      ${message ? `<p class="tiny" role="status">${escape(message)}</p>` : ""}
      ${editing !== null ? form() : `${c&&row?comparisonControls(c):""}${figure(compare&&beforeView&&c?.before?c.before:row)}<div class="bd-view" role="group" aria-label="Vista"><button type="button" data-bd-rear="0" aria-pressed="${!rear}">Frente</button><button type="button" data-bd-rear="1" aria-pressed="${rear}">Espalda</button></div>${mode === "pain" ? painPanel() : segmentPanel(row,c.before)}`}<details class="bd-storage"><summary>Dónde se guarda</summary><p class="tiny subtle">Los dolores, sus controles y los InBody de Perfil se guardan en este dispositivo, se incluyen en Descargar copia y se sincronizan si has iniciado sesión. No llevan la contraseña del Expediente médico. Los documentos y lesiones de ese expediente se guardan aparte; copiar una lesión aquí no copia sus adjuntos ni mantiene ambas versiones enlazadas.</p></details>`;
    message = "";
  }
  const pick = (z) => { if (z) { selected = selected === z ? "" : z; draw(); } };
  box.addEventListener("click", (e) => {
    const z = e.target.closest("path[data-zone]");
    if (z) return pick(z.dataset.zone);
    const b = e.target.closest("button");
    if (!b || b.type === "submit") return;
    const d = b.dataset;
    if (d.bdTime) { beforeView=d.bdTime==="before"; }
    else if (d.bdMode) { mode = d.bdMode; selected = ""; editing = null; }
    else if (d.bdRear) { rear = d.bdRear === "1"; if (mode === "pain") selected = ""; }
    else if ("bdNew" in d) editing = "";
    else if (d.bdEdit) editing = d.bdEdit;
    else if ("bdAll" in d) selected = "";
    else if ("bdCancel" in d) editing = null;
    else if ("bdDel" in d) {
      const p = getProgram(), before = p.injuries || [], r = before.find((x) => x.id === editing);
      if (!r || !confirm(`¿Eliminar «${r.title}» y todos sus controles?`)) return;
      p.injuries = before.filter((x) => x.id !== r.id);
      if (persist() === false) { p.injuries = before; message = "⚠️ No se eliminó. Revisa el aviso de arriba."; }
      else { message = "Registro eliminado."; editing = null; }
    } else return;
    draw();
  });
  box.addEventListener("keydown", (e) => {
    const z = e.target.closest?.("path[data-zone]");
    if (!z || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    const key = z.dataset.zone;
    pick(key);
    [...box.querySelectorAll("path[data-zone]")].find((x) => x.dataset.zone === key)?.focus();
  });
  box.addEventListener("input", (e) => {
    if(e.target.name==='pain')document.getElementById('bdPain').textContent=e.target.value;
    if(e.target.name==='unknown'){const slider=box.querySelector('[name="pain"]');slider.disabled=e.target.checked;document.getElementById('bdPain').textContent=e.target.checked?'sin dato':slider.value;}
    if(e.target.name==='day')box.querySelector('[name="controlDay"]').min=e.target.value;
  });
  box.addEventListener('change',e=>{
    if(e.target.id==='bdAfter'){afterId=e.target.value;beforeView=false;}
    else if(e.target.id==='bdBefore')beforeId=e.target.value;
    else if(e.target.id==='bdCompare'){compare=e.target.checked;beforeView=false;}
    else return;
    const id=e.target.id;draw();document.getElementById(id)?.focus();
  });
  box.addEventListener("submit", (e) => {
    if (e.target.id !== "bodyForm") return;
    e.preventDefault();
    const f = new FormData(e.target), t = (k) => String(f.get(k) || "").trim();
    const p = getProgram(), before = p.injuries;
    const previous=(before||[]).find(r=>r.id===editing);
    const id=()=>"do"+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
    const metadata={id:editing||id(),region:t('region'),title:t('title'),day:previous?.day||t('day')};
    const control={id:id(),day:t('controlDay'),phase:t('phase'),pain:f.has('unknown')?null:Number(t('pain')),notes:t('notes'),recordedAt:new Date().toISOString()};
    let row;
    try { row=M.append(previous,metadata,control); } catch(error) { alert(error.message);return; }
    if (!B.regions.includes(row.region) || !row.title || row.day > today() || control.day > today() || !C.injuryOk(row)) return alert("Revisa la zona, las fechas y el título. El control no puede ser anterior al inicio.");
    p.injuries = [...(before || []).filter((x) => x.id !== row.id), row];
    if (persist() === false) {
      if (before) p.injuries = before; else delete p.injuries;
      return;
    }
    editing = null;
    selected = "";
    // Muestra la cara del cuerpo donde está la zona guardada.
    const inSide = (list) => list.some(([n]) => B.label(n, true) === row.region || B.label(n, false) === row.region);
    if (inSide(B.back)) rear = true; else if (inSide(B.front)) rear = false;
    message = "✓ Registro guardado.";
    draw();
  });
  return { render };
};
