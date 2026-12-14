// r134 · Botón «+» de registro rápido: desde cualquier pestaña lleva a lo que quieres registrar.
(function (g) {
  const ACTIONS = [
    ["ia", "✨", "Comida con IA", ["food", { click: "[data-ai-open]" }]],
    ["food", "🍽", "Alimento", ["food", { click: "[data-quick-food]" }]],
    ["weight", "⚖️", "Peso", ["home", { jump: "dashWeight", focus: "[data-weight-metric]" }]],
    ["train", "🏋️", "Entreno", ["training", {}]],
    ["cardio", "🏃", "Cardio o judo", ["training", { jump: "cardioEntry" }]],
    ["mood", "🩹", "Energía y molestias", ["home", { jump: "sec-checkin" }]],
  ];
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "evo-fab";
  fab.setAttribute("aria-label", "Registro rápido");
  fab.setAttribute("aria-haspopup", "dialog");
  fab.textContent = "+";
  const sheet = document.createElement("div");
  sheet.className = "evo-quick";
  sheet.hidden = true;
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", "Registro rápido");
  sheet.innerHTML = `<div class="evo-quick-panel"><div class="evo-quick-head"><strong>Registrar</strong><button type="button" class="quiet" data-quick-close aria-label="Cerrar">✕</button></div><div class="evo-quick-grid">${ACTIONS.map(([id, icon, name]) => `<button type="button" data-quick-act="${id}"><span aria-hidden="true">${icon}</span>${name}</button>`).join("")}</div></div>`;
  const open = () => { sheet.hidden = false; sheet.querySelector("[data-quick-act]")?.focus(); };
  const close = () => { sheet.hidden = true; fab.focus({ preventScroll: true }); };
  fab.addEventListener("click", open);
  sheet.addEventListener("click", (e) => {
    if (e.target === sheet || e.target.closest("[data-quick-close]")) return close();
    const b = e.target.closest("[data-quick-act]");
    if (!b) return;
    const a = ACTIONS.find((x) => x[0] === b.dataset.quickAct);
    sheet.hidden = true;
    if (a && g.fitGo) g.fitGo(...a[3]);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) close(); });
  // Se oculta en Perfil, donde no hay nada que registrar.
  const sync = () => { fab.hidden = !!document.getElementById("settings") && !document.getElementById("settings").hidden; };
  const start = () => { document.body.append(fab, sheet); sync(); new MutationObserver(sync).observe(document.getElementById("settings") || document.body, { attributes: true, attributeFilter: ["hidden"] }); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})(window);
