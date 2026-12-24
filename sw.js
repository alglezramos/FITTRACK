const CACHE = "fittrack-r167-entrenamiento";
const FILES = [
  "./",
  "./index.html",
  "./apple-health.html",
  "./salud.html",
  "./salud.js",
  "./salud-panel.js",
  "./salud-panel.css",
  "./correo-salud.js",
  "./expediente.js",
  "./style.css",
  "./theme.js",
  "./theme.css",
  "./session.js",
  "./session.css",
  "./celebration.js",
  "./app.js",
  "./gym-ai.js",
  "./studio.js",
  "./catalog.js",
  "./studio.css",
  "./layout.css",
  "./cuerpo.js",
  "./mi-cuerpo.js",
  "./body-progress.js",
  "./mi-cuerpo.css",
  "./data.js",
  "./store.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./calendar.js",
  "./coach.js",
  "./summary.js",
  "./wellbeing.js",
  "./challenges.js",
  "./food-data.js",
  "./core.js",
  "./macros.js",
  "./food-images.js",
  "./food-photos.js",
  "./nutrition.js",
  "./program.js",
  "./performance.js",
  "./achievements.js",
  "./achievements.css",
  "./activity-calendar.js",
  "./activity-calendar.css",
  "./missions.js",
  "./missions.css",
  "./goals.js",
  "./progress-model.js",
  "./progress-ui.js",
  "./interaction.js",
  "./workout-mode.js",
  "./progression.js",
  "./cycles.js",
  "./strength-keys.js",
  "./weight.js",
  "./panel.js",
  "./settings.js",
  "./inbody.js",
  "./perfil.js",
  "./perfil.css",
  "./cloud.js",
  "./whoop.js",
  "./quick-meals.js",
  "./forecast.js",
  "./ai-food.js",
  "./quick-add.js",
  "./assets/peso_muerto_kettlebell.jpg",
  "./assets/remo_kettlebell.jpg",
  "./assets/curl_ez_scott.jpg",
  "./assets/trunk_extension.jpg",
  "./assets/pallof_press.jpg",
  "./assets/sentadilla_smith.jpg",
  "./assets/remo_mancuerna.jpg",
  "./assets/bicicleta_asalto.jpg",
  "./assets/gorilla_rows.jpg",
  "./assets/press_militar_mancuernas.jpg",
  "./assets/sentadilla_bulgara.jpg",
  "./assets/plancha_arrastre_kettlebell.jpg",
  "./assets/maquina_remo.jpg",
  "./assets/push_ups.jpg",
  "./assets/sentadillas.jpg",
  "./assets/abdominales.jpg",
  "./assets/pull_ups.jpg",
  "./assets/press_inclinado_mancuernas.jpg",
  "./assets/press_inclinado_smith.jpg",
  "./assets/press_recto_mancuernas.jpg",
  "./assets/hip_thrust.jpg",
  "./assets/stairclimber.jpg",
  "./assets/press_pecho_maquina.jpg",
  "./assets/pec_deck.jpg",
  "./assets/curl_martillo.jpg",
  "./assets/press_militar_maquina.jpg",
  "./assets/curl_polea_baja.jpg",
  "./assets/extension_triceps_cabeza.jpg",
  "./assets/0_0.jpg",
  "./assets/0_1.jpg",
  "./assets/0_2.jpg",
  "./assets/0_3.jpg",
  "./assets/0_4.jpg",
  "./assets/0_5.jpg",
  "./assets/1_0.jpg",
  "./assets/1_1.jpg",
  "./assets/1_2.jpg",
  "./assets/1_3.jpg",
  "./assets/1_4.jpg",
  "./assets/1_5.jpg",
  "./assets/2_0.jpg",
  "./assets/2_1.jpg",
  "./assets/2_2.jpg",
  "./assets/2_3.jpg",
  "./assets/2_4.jpg",
  "./assets/2_5.jpg",
  "./assets/3_0.jpg",
  "./assets/3_1.jpg",
  "./assets/3_2.jpg",
  "./assets/3_3.jpg",
  "./assets/3_4.jpg",
  "./assets/3_5.jpg",
  "./assets/4_0.jpg",
  "./assets/4_1.jpg",
  "./assets/4_2.jpg",
  "./assets/4_3.jpg",
  "./assets/4_4.jpg",
  "./assets/4_5.jpg",
  "./assets/curl_femoral.jpg",
  "./assets/kettlebell_swing.jpg",
  "./assets/face_pull.jpg",
];
// r103: la versión nueva solo se instala si bajaron todos los archivos de la app;
// si falla alguno, sigue funcionando la versión anterior. Las fotos de ejercicios son opcionales.
// Se guardan también las ilustraciones de las rutinas personalizadas.
FILES.push(...[
  "./assets/gym/aperturas-banca.webp",
  "./assets/gym/01.webp",
  "./assets/gym/02.webp",
  "./assets/gym/03.webp",
  "./assets/gym/04.webp",
  "./assets/gym/05.webp",
  "./assets/gym/06.webp",
  "./assets/gym/07.webp",
  "./assets/gym/08.webp",
  "./assets/gym/09.webp",
  "./assets/gym/jalon-neutro.webp",
  "./assets/gym/10.webp",
  "./assets/gym/11.webp",
  "./assets/gym/12.webp",
  "./assets/gym/13.webp",
  "./assets/gym/14.webp",
  "./assets/gym/15.webp",
  "./assets/gym/16.webp",
  "./assets/gym/17.webp",
  "./assets/gym/18.webp",
  "./assets/gym/aductores.webp",
  "./assets/gym/19.webp",
  "./assets/gym/20.webp",
  "./assets/gym/21.webp",
  "./assets/gym/22.webp",
  "./assets/gym/23.webp",
  "./assets/gym/24.webp",
  "./assets/gym/25.webp",
  "./assets/gym/26.webp",
  "./assets/gym/27.webp",
  "./assets/gym/28.webp",
  "./assets/gym/29.webp",
  "./assets/gym/30.webp",
  "./assets/gym/abductores.webp",
  "./assets/gym/31.webp",
  "./assets/gym/32.webp",
  "./assets/gym/33.webp",
  "./assets/gym/34.webp",
  "./assets/gym/35.webp",
  "./assets/gym/36.webp",
  "./assets/gym/37.webp",
  "./assets/gym/38.webp",
  "./assets/gym/39.webp",
  "./assets/gym/40.webp",
  "./assets/gym/41.webp",
  "./assets/gym/42.webp",
  "./assets/gym/43.webp",
  "./assets/gym/44.webp",
  "./assets/gym/45.webp",
  "./assets/gym/46.webp",
  "./assets/gym/47.webp",
  "./assets/gym/48.webp",
  "./assets/gym/49.webp",
  "./assets/gym/50.webp",
  "./assets/gym/51.webp",
  "./assets/gym/52.webp",
  "./assets/gym/53.webp",
  "./assets/gym/54.webp",
  "./assets/gym/triceps-barra.webp",
  "./assets/gym/55.webp",
  "./assets/gym/56.webp",
  "./assets/gym/57.webp",
  "./assets/gym/58.webp",
  "./assets/gym/59.webp",
  "./assets/gym/60.webp",
  "./assets/gym/61.webp",
  "./assets/gym/62.webp",
  "./assets/gym/63.webp",
  "./assets/gym/64.webp",
  "./assets/gym/65.webp",
  "./assets/gym/66.webp"
]);
const CORE = FILES.filter((f) => !f.startsWith("./assets/"));
const ASSETS = FILES.filter((f) => f.startsWith("./assets/"));
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        await cache.addAll(CORE.map((f) => new Request(f, { cache: "reload" })));
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
      await Promise.allSettled(ASSETS.map((f) => cache.add(new Request(f, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              // r103: borra todas las versiones anteriores de la app.
              (key) => key !== CACHE && key.startsWith("fittrack-"),
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
// r105: fotos de catálogo (Walmart CR). Se guardan la primera vez que se ven para que
// funcionen sin conexión; se piden sin cookies ni referencia a la app.
const PHOTO_CACHE = "evo-fotos-catalogo";
const PHOTO_HOST = "walmartcr.vteximg.com.br";
async function catalogPhoto(request) {
  const cache = await caches.open(PHOTO_CACHE);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  try {
    const response = await fetch(request.url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" });
    if (response.ok) await cache.put(request.url, response.clone());
    return response;
  } catch (error) {
    return Response.error();
  }
}
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.endsWith("/salud.html") && url.search) return;
  if (event.request.method === "GET" && url.hostname === PHOTO_HOST) {
    event.respondWith(catalogPhoto(event.request));
    return;
  }
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        // "no-cache": revalida con el servidor para no servir archivos viejos de la caché HTTP.
        const response = await fetch(event.request.url, { cache: "no-cache", credentials: "same-origin" });
        if (response.ok && response.type === "basic") {
          await cache.put(event.request, response.clone());
          return response;
        }
        // r103: si el servidor responde con error, usa la copia guardada.
        const cached = await cache.match(event.request);
        return cached || response;
      } catch (error) {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        if (event.request.mode === "navigate") return cache.match("./index.html");
        return Response.error();
      }
    })(),
  );
});
