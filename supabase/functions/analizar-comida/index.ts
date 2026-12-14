// EVÓ · Analiza una comida con Claude (foto, o solo la descripción desde r132) y devuelve kcal y macros aproximados.
// Requiere sesión (verify_jwt) y la API key de Anthropic en Supabase › Edge Functions › Secrets
// (acepta ANTHROPIC_API_KEY, EVO_API_KEY o "EVO API KEY").
// Opcionales: EVO_MODEL (por defecto claude-opus-5-5), ANTHROPIC_VERSION y ALLOWED_EMAILS (correos separados por comas).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_B64 = 7_000_000; // ~5 MB de imagen

// Busca la key con varios nombres posibles; si no, cualquier secret cuyo nombre normalizado sea ANTHROPIC_API_KEY/EVO_API_KEY.
function anthropicKey(): string {
  for (const n of ["ANTHROPIC_API_KEY", "EVO_API_KEY", "EVO API KEY"]) {
    const v = (Deno.env.get(n) || "").trim();
    if (v) return v;
  }
  try {
    for (const [k, v] of Object.entries(Deno.env.toObject())) {
      const norm = k.trim().toUpperCase().replace(/[\s-]+/g, "_");
      if ((norm === "ANTHROPIC_API_KEY" || norm === "EVO_API_KEY") && v.trim()) return v.trim();
    }
  } catch { /* sin permiso para listar env */ }
  return "";
}

const nutr = {
  kcal: { type: "number", description: "Kilocalorías estimadas" },
  protein: { type: "number", description: "Proteína en gramos" },
  carbs: { type: "number", description: "Carbohidratos en gramos" },
  fat: { type: "number", description: "Grasas en gramos" },
  fiber: { type: "number", description: "Fibra en gramos" },
};
const TOOL = {
  name: "registrar_estimacion",
  description: "Devuelve la estimación nutricional de la comida (de la foto o de la descripción). Úsala SIEMPRE para responder.",
  input_schema: {
    type: "object",
    properties: {
      reply: { type: "string", description: "Respuesta breve al usuario en español (1–2 frases): qué identificaste o, si te corrigió, qué cambiaste" },
      is_food: { type: "boolean", description: "false si la foto o el texto no describen comida o bebida" },
      dish: { type: "string", description: "Nombre corto del plato en español (máx. 60 caracteres)" },
      items: {
        type: "array",
        description: "Cada componente del plato (visible o descrito)",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "Alimento en español" },
            grams: { type: "number", description: "Porción estimada en gramos (o ml si es bebida)" },
            ...nutr,
          },
          required: ["name", "grams", "kcal", "protein", "carbs", "fat", "fiber"],
        },
      },
      confidence: { type: "string", enum: ["alta", "media", "baja"] },
      notes: { type: "string", description: "Supuestos clave en una o dos frases (aceite, salsa, tamaño de porción)" },
    },
    required: ["reply", "is_food", "dish", "items", "confidence", "notes"],
  },
};
const SYSTEM =
  "Eres un nutricionista que estima porciones a partir de fotos o de descripciones escritas. El usuario vive en Costa Rica; reconoce platos ticos " +
  "(gallo pinto, casado, chifrijo, arroz con pollo, picadillos, plátano maduro, tortillas, natilla, etc.). " +
  "Identifica cada componente visible, estima su peso usando referencias del plato, cubiertos o manos, y calcula kcal, " +
  "proteína, carbohidratos, grasas y fibra con valores de referencia tipo USDA. Incluye el aceite o la grasa de cocción " +
  "probable y las salsas visibles. Sé realista: no redondees a la baja. Usa la descripción del usuario para lo que la foto no muestra. Sin foto, estima a partir del texto: respeta las cantidades que el usuario da " +
  "y, si no las da, usa porciones típicas de un adulto e indícalo en los supuestos; incluye la grasa de cocción probable si la preparación la lleva. " +
  "Si el usuario corrige algo (alimento, cantidad, preparación), confía en su corrección porque él vio la comida, y devuelve la estimación completa " +
  "recalculada, no solo lo que cambió. Responde SIEMPRE llamando a la herramienta registrar_estimacion, sin texto aparte.";

const clamp = (v: unknown, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n * 10) / 10, 0), max) : 0;
};

// Respaldo: si el modelo respondió en texto, intenta sacar el JSON.
function fromText(content: { type: string; text?: string }[]): Record<string, unknown> | null {
  const txt = content.filter((c) => c.type === "text").map((c) => c.text || "").join("\n");
  const a = txt.indexOf("{"), b = txt.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(txt.slice(a, b + 1)); } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  // Solo usuarios con sesión: se valida el token con Supabase Auth (la clave pública sola no basta).
  const auth = req.headers.get("Authorization") || "";
  const who = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" },
  });
  const user = who.ok ? await who.json().catch(() => null) : null;
  if (!user?.id) return json({ error: "Inicia sesión en Perfil › Nube para usar la IA" }, 401);
  const allowed = (Deno.env.get("ALLOWED_EMAILS") || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (allowed.length && !allowed.includes(String(user.email || "").toLowerCase())) return json({ error: "Cuenta sin acceso a la IA" }, 403);
  const key = anthropicKey();
  if (!key) return json({ error: "Falta configurar ANTHROPIC_API_KEY en Supabase › Edge Functions › Secrets" }, 500);
  let body: { image?: string; mediaType?: string; note?: string; messages?: { role?: string; text?: string }[] };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Solicitud no válida" }, 400);
  }
  const image = String(body.image || "").replace(/^data:[^,]+,/, "");
  const mediaType = TYPES.includes(String(body.mediaType)) ? String(body.mediaType) : "image/jpeg";
  if (image.length > MAX_B64) return json({ error: "La foto es demasiado grande" }, 400);
  // Conversación: el primer mensaje del usuario va con la foto; luego se alternan estimaciones y correcciones.
  const turns = (Array.isArray(body.messages) && body.messages.length ? body.messages : [{ role: "user", text: body.note || "" }])
    .slice(-13)
    .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", text: String(m.text || "").slice(0, 1500).trim() }));
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== "user") return json({ error: "Falta tu mensaje" }, 400);
  if (!image && !turns[0].text) return json({ error: "Describe qué comiste" }, 400);
  for (let i = 1; i < turns.length; i++) if (turns[i].role === turns[i - 1].role) return json({ error: "Conversación no válida" }, 400);
  const messages = turns.map((t, i) =>
    i === 0 && !image
      ? { role: "user", content: `Comida descrita por el usuario (sin foto): ${t.text}` }
      : i === 0
      ? { role: "user", content: [{ type: "image", source: { type: "base64", media_type: mediaType, data: image } }, { type: "text", text: t.text ? `Descripción del usuario: ${t.text}` : "Estima esta comida." }] }
      : { role: t.role, content: t.text || (t.role === "user" ? "Revisa tu estimación." : "(estimación anterior)") },
  );

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": Deno.env.get("ANTHROPIC_VERSION") || "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("EVO_MODEL") || "claude-opus-5-5",
      max_tokens: 4000,
      system: SYSTEM,
      tools: [TOOL],
      tool_choice: { type: "auto" },
      messages,
    }),
  });
  const out = await r.json().catch(() => null);
  if (!r.ok) {
    console.error("anthropic", r.status, JSON.stringify(out)?.slice(0, 500));
    return json({ error: `El servicio de IA respondió ${r.status}: ${out?.error?.message || "error"}` }, 502);
  }
  const content = Array.isArray(out?.content) ? out.content : [];
  const est = content.find((c: { type: string }) => c.type === "tool_use")?.input || fromText(content);
  if (!est) {
    console.error("sin estimacion", JSON.stringify(out)?.slice(0, 500));
    return json({ error: "La IA no devolvió una estimación. Reintenta." }, 502);
  }
  const items = (Array.isArray(est.items) ? est.items : []).slice(0, 20).map((i: Record<string, unknown>) => ({
    name: String(i.name || "Alimento").slice(0, 80),
    grams: clamp(i.grams, 5000),
    kcal: clamp(i.kcal, 5000),
    protein: clamp(i.protein, 500),
    carbs: clamp(i.carbs, 1000),
    fat: clamp(i.fat, 500),
    fiber: clamp(i.fiber, 200),
  }));
  return json({
    reply: String(est.reply || "").slice(0, 500),
    is_food: est.is_food !== false && items.length > 0,
    dish: String(est.dish || (image ? "Comida (foto)" : "Comida")).slice(0, 60),
    items,
    confidence: ["alta", "media", "baja"].includes(String(est.confidence)) ? est.confidence : "media",
    notes: String(est.notes || "").slice(0, 400),
    model: out.model,
  });
});
