// r122 · Foto con IA: elige o toma una foto, la reduce y la envía a la función
// «analizar-comida» de Supabase, que devuelve kcal y macros aproximados por componente.
(function (g) {
  const FN = "https://ckfmysufhrtnzgnsxfdy.supabase.co/functions/v1/analizar-comida";
  const KEY = "sb_publishable_hhXjCPMpNq6AEfCZcT-R4A_kuySNOlI";
  // Abre la cámara o la galería. Debe llamarse dentro del clic del usuario.
  const pick = () =>
    new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.setAttribute("capture", "environment");
      input.style.display = "none";
      input.onchange = () => { resolve(input.files && input.files[0] ? input.files[0] : null); input.remove(); };
      document.body.appendChild(input);
      input.click();
    });
  // Reduce a 1280 px de lado mayor en JPEG (~200–400 KB): más rápido y barato, igual de útil para estimar.
  const shrink = async (file, max = 1280) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(Error("No se pudo leer la foto")); i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.8);
    } finally { URL.revokeObjectURL(url); }
  };
  const analyze = async (dataUrl, messages = []) => {
    if (!g.FitCloud?.token) throw Error("Falta el módulo de nube");
    let token;
    try { token = await g.FitCloud.token(); } catch { throw Object.assign(Error("Para usar la IA, entra con tu cuenta en Perfil › Nube."), { noSession: true }); }
    const r = await fetch(FN, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ image: dataUrl || "", mediaType: "image/jpeg", messages }), // r132: sin foto = solo texto
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j.error || j.message || "Error " + r.status);
    return j;
  };
  g.FitAIFood = { pick, shrink, analyze };
})(window);
