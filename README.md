# EVÓ r170 · Reloj EMOM

Una rutina propia puede marcarse como EMOM (`gymPlans[].emom`). Al empezar, el reloj avisa cada minuto con sonido y vibración y cambia solo a la serie siguiente, por ejercicio o en circuito. «Hecha» registra la serie; al final se pueden registrar las que no se marcaron, solo si la persona confirma que las hizo. El tiempo sale de la hora del dispositivo, así que no se atrasa si la pantalla se apaga.

# EVÓ r169 · Retos en tus rutinas

Las rutinas propias pueden incluir push-ups, sentadillas, abdominales y pull-ups en cualquier posición, por rondas (`gymPlans[].goals`). Al completarlos, el total se suma una sola vez a Retos.

# EVÓ r168 · Rutinas editables, cierre de entreno y judo en cardio

- **Mis rutinas:** cualquier rutina, incluidas A, B y C, se puede editar o eliminar. Las ediciones de A, B y C van en `strength.routineEdits`; las eliminadas, en `strength.routineDeleted` con la fecha desde la que dejan de valer. No se borra ningún registro y una rutina eliminada se puede recuperar. `strength.routineCount` guarda cuántos ejercicios tenía cada día pasado, para que editar no cambie su cumplimiento.
- **Cerrar entreno:** termina la sesión aunque falten ejercicios (`strength.sessionsClosed`, por fecha). Lo no hecho no se marca como hecho ni sube el porcentaje de Fuerza. Se puede reabrir. «Finalizar sesión» en Modo entrenando también lo cierra.
- **Judo dentro de cardio:** sus minutos suman a la meta semanal de cardio. El avance semanal pasa a cuatro pilares de 25 %. En la semana tipo se elige la actividad de cardio de cada día (`weekPlan[].cardio`); los planes anteriores se leen igual.

# EVÓ r161 · Retos por semana

Los retos (km, pasos y repeticiones) se definen por semana en **Perfil → Retos por semana** y se guardan en `program.goalRates`. El total del ciclo es esa cantidad por las semanas del programa, y se ajusta al cambiar la duración. Un total guardado antes se respeta hasta que cambian las semanas o se cierra el ciclo; entonces pasa a su equivalente semanal. Sin cantidad propia se usa el valor original, que era para 8 semanas.

# EVÓ r153 · Aviso al registrar una lesión

El formulario de Mi cuerpo indica, sin desplegar nada, que el registro se guarda con los datos generales de EVÓ y no en el Expediente médico.

# EVÓ r152 · Metas compactas

En Metas, el detalle va plegado (hitos, libros, rachas y citas): a la vista quedan el avance y lo siguiente por hacer.

# EVÓ r151 · Evolución de Mi cuerpo

- Se mantiene el título **Músculo** y la aclaración de que los segmentos del InBody incluyen masa magra.
- Cada lesión admite controles fechados de dolor, estado y notas. Los registros anteriores se conservan; al agregar un control antiguo, el mapa sigue mostrando el más reciente por fecha. Los registros r150 se leen sin migración destructiva.
- Intensidad desconocida en morado, cero dolor en azul y lesiones resueltas en turquesa. En una zona con varias lesiones activas se muestra la mayor intensidad conocida; el detalle conserva todos los registros.
- Grasa y Músculo permiten seleccionar dos InBody, alternar Antes/Después sobre la silueta y comparar kg y puntos porcentuales por segmento. Los datos faltantes no se convierten en cero.
- «Dónde se guarda» explica qué se respalda/sincroniza en Perfil y qué queda separado en el Expediente médico.
- La primera sincronización reconoce los perfiles con solo lesiones o InBody como datos propios, para combinarlos en lugar de considerarlos vacíos.

# EVÓ r150 · Mi cuerpo en Perfil

El muñequito vive en **Perfil → Mi cuerpo** con tres vistas: Dolor (dolores y lesiones por zona, en `program.injuries`), Grasa y Músculo (segmentos del último InBody que los tenga). `cuerpo.js` contiene la silueta; `mi-cuerpo.js`, la vista. El Expediente médico conserva sus lesiones cifradas en Historial y permite copiar título, zona, estado, dolor y fecha a Perfil con confirmación.

# EVÓ r149 · Diseño para pantalla ancha

`layout.css` se carga al final y reorganiza la app a partir de 900 px: Hoy, Comida y Metas en dos columnas, Perfil y Academia con el mismo ancho que las demás pestañas y cabecera de fecha compacta. En el celular se mantiene la distribución. La tira semanal toma la letra de cada fecha.

# EVÓ r148 · Expediente físico (InBody)

En **Perfil → Salud → Expediente físico** se registran las hojas de InBody: composición corporal, valores por segmentos, historial, cambio respecto a la medición anterior y gráfica. Es independiente del **Expediente médico**: se guarda en `program.inbody` (sin el cifrado del expediente médico), entra en las copias y se sincroniza con la cuenta. No modifica las pesadas de la semana y se conserva al cerrar un ciclo.

El inicio del programa se puede corregir mientras el ciclo actual no tenga pesadas, cardio, retos, compras ni series. Las comidas y el Whoop van por fecha y ya no lo bloquean.

# EVÓ r140 · Enlace de recuperación

La dirección exacta `https://alglezramos.github.io/FITTRACK/salud.html` debe estar en Redirect URLs del proyecto Supabase. El correo de restablecimiento debe contener el enlace de confirmación de Supabase. La función evo-health-verify v2 admite la transición de los clientes anteriores.

- Una sola vez, con el expediente desbloqueado, seleccioná **Activar recuperación por correo**, solicitá el enlace y abrilo en el mismo navegador. Confirmá la contraseña actual y descargá una copia cifrada nueva. Si ya lo habías vinculado en r138, no hace falta repetir la activación.
- Si olvidás la contraseña, elegí **Olvidé mi contraseña**, solicitá el enlace y abrilo en el mismo navegador para elegir una nueva. Las contraseñas de la cuenta de sincronización y de las copias anteriores no cambian.
- El correo no almacena documentos. Si se usa otro navegador, se requiere una copia .evo vinculada. Una PWA instalada puede tener almacenamiento separado del navegador. No borres sus datos.
- Las palabras de emergencia de r138 siguen siendo válidas para las copias que las contengan. Las nuevas activaciones solo utilizan el correo.
- Pruebas con Node 24 mediante `node tests/salud.cjs`, `node tests/recuperacion.cjs` y `node tests/enlace.cjs`. Los envíos y respuestas del proveedor se simulan.

# EVÓ r139 · Perfil

Datos personales, foto local o iniciales, semana del ciclo, acceso al plan y tres grupos desplegables. Los datos médicos siguen separados del perfil general.

# EVÓ r138 · Recuperación opcional por correo

En Perfil → Expediente médico, desbloqueá el expediente y abrí **Activar recuperación por correo**. Escribí la contraseña del expediente y el correo confirmado de tu cuenta EVÓ. Solicitá la verificación. Si recibís un enlace, copiá su dirección sin abrirlo y pegala solo en el campo de verificación de EVÓ. Si recibís un código, ingresalo allí. Al confirmar, guardá las 24 palabras que se muestran una sola vez, fuera del correo y separadas de las copias. Descargá y verificá una copia .evo nueva.

- Olvidé mi contraseña permite elegir entre la verificación de correo o las palabras de emergencia. Desde otro navegador usá Recuperar una copia sin contraseña con el archivo .evo creado tras la activación.
- Solo cambia la contraseña del expediente local. Las copias anteriores conservan los métodos de acceso del momento en que fueron creadas. Los expedientes de r137 necesitan su contraseña para activar el sistema. Sin archivo ni datos locales no hay documentos que recuperar.
- Un acceso al correo vinculado junto al expediente cifrado permite restablecerlo. Protegé la cuenta con segundo factor. El cambio de correo requiere renovar la recuperación. La disponibilidad del envío depende de Supabase Auth y de su configuración SMTP.
- La función evo-health-verify valida la prueba de un solo uso con Auth antes de consultar el factor aleatorio de esa cuenta y dirección. El servidor guarda el identificador de cuenta, un hash de la dirección y el factor. No registra el expediente ni su contraseña. La función no utiliza la sesión de sincronización y cierra la sesión temporal.
- Pruebas con Node 22 o posterior mediante `node tests/salud.cjs` y `node tests/recuperacion.cjs`. El segundo comando simula las respuestas de correo.

# EVÓ r137 · Expediente médico local

Abrí **Perfil → 9 · EVÓ Health → Abrir expediente**. Creá una contraseña exclusiva de al menos 12 caracteres. Conservá esa contraseña separada de la copia. Las copias creadas sin activar la recuperación requieren su contraseña original.

- En **+ Registro** se pueden adjuntar PDF, JPG o PNG (12 MB por archivo, aproximadamente 24 MB de adjuntos en total). En **Historial** podés filtrar, editar, descargar originales y eliminar registros.
- En **Laboratorio** se pueden cargar valores manualmente o leer líneas como «Glucosa 92 mg/dL». El asistente opcional usa LanguageModel del navegador si admite entradas locales. Para PDF, pegar texto. Para fotos, elegir una sola imagen compatible. Revisar las unidades y decimales con el original. Los gráficos separan unidades y parámetros. No hay interpretación clínica.
- Usá **Copia cifrada del expediente** tras cada cambio. Guardá el archivo .evo en un lugar privado, verificá la copia y conservá los originales. Para restaurar, entrar desde un perfil de navegador vacío, seleccionar la copia e introducir la contraseña original. Eliminar un registro no elimina las copias previas.
- Un expediente local por perfil de navegador y origen. IndexedDB separado de FitStore, sin incluirlo en la nube ni en el JSON habitual. Puede perderse al limpiar datos o desinstalar la PWA. El cifrado protege el almacenamiento con AES-GCM y PBKDF2, no un dispositivo comprometido o una sesión abierta. Bloqueo a los cinco minutos. No usar como único archivo de documentos.
- Pruebas de formato, cifrado e integridad con Node 22 o superior mediante `node tests/salud.cjs`.

# EVÓ r135 · Etiquetas del «+»

- En el botón «+», «Entreno» pasa a «Fuerza» y «Cardio o judo» a «Cardio».

# EVÓ r134 · Botón «+» y «Cómo estás hoy»

- **Botón «+»** fijo en Hoy, Entreno, Nutrición, Metas y Progreso: comida con IA, alimento, peso, entreno, cardio o judo, energía y molestias. Lleva a la pestaña y abre o enfoca lo que hay que llenar.
- **Cómo estás hoy** (arriba en Hoy): recuperación, sueño y strain del Whoop, y energía de 1 a 5 en un toque (mismo registro que «¿Cómo te sientes hoy?», conserva la molestia).

# EVÓ r133 · Un solo botón: Registrar con IA

- **✨ Registrar con IA** reemplaza a «📷 Foto IA» y «✍️ Escribir con IA». En el panel puedes subir o tomar una foto, describir la comida o ambas cosas; hace falta al menos una. La foto se puede cambiar o quitar antes de analizar.

# EVÓ r132 · Comida con IA por texto

- **✍️ Escribir con IA** (Comida › Registro del día, junto a 📷 Foto IA): describes lo que comiste («4 salchichas con chile dulce y cebolla, 150 g de arroz…») y la IA estima cada componente con kcal y macros. Mismo flujo que la foto: corriges en el chat, eliges el tiempo de comida y registras (marcado ✍️).
- La función `analizar-comida` acepta solo texto (sin imagen).

# EVÓ r131 · Arreglo de «Meta inválida» y de la sincronización

- **Causa:** las metas del año (r123) y los objetivos del ciclo (kcal, proteína, cardio) compartían `program.goals`. Al abrir Metas se pisaban, la app rechazaba los datos en la siguiente apertura y dejaba de guardar y sincronizar.
- Las metas del año pasan a `program.yearGoals`. Los datos mezclados se separan solos al abrir y al sincronizar; los objetivos pisados se recuperan de la copia buena o del otro dispositivo.
- La nube valida antes de subir y antes de aplicar.
- «Restaurar copia» ya no borra de la nube lo registrado después de la copia: se combina.

# EVÓ r130 · El Whoop manda

- **Kcal y pasos solo desde el Whoop**: ya no se editan a mano (Hoy muestra los valores en solo lectura; el formulario solo cierra el día). El valor del Whoop siempre se aplica, también en días cerrados.
- **Sin restaurar desde una copia**: se quitan «Importar copia» e «Importar fotos»; queda «Descargar copia» como respaldo propio. La recuperación de emergencia (copia buena del navegador si los datos se dañan) se mantiene.
- La app guarda la última lectura del Whoop y la vuelve a aplicar al abrir, al volver a la app y después de sincronizar con la nube: si otro dispositivo con una versión anterior sube kcal o pasos viejos, se corrigen al momento (los días en curso no se bajan si ya traen un valor del Whoop). La importación desde Whoop pasa de cada 30 a cada 15 min.

# EVÓ r129 · Retos aparte en Entreno

- Orden fijo de cada rutina: calentamiento y fuerza → cardio final → retos. Los 4 retos van en su propia sección «Retos» (con su avance), también en el modo entrenando.

# EVÓ r128 · Pasos automáticos desde el Whoop

- El Whoop automático también carga los **pasos** del día (campo `step_count` del ciclo, disponible en la API desde sep-2026, mismo permiso read:cycles). Misma regla que las kcal: no pisa pasos escritos a mano en un día cerrado; si los cambias a mano, quedan como manuales.

# EVÓ r127 · Comidas en un toque y pronóstico de meta

Basada en r126.

- **⚡ En un toque** (Comida › Registro, arriba): «Repetir ayer» por tiempo de comida o todo el día, y tus 5 comidas más frecuentes de los últimos 30 días (mínimo 2 veces), cada una en su tiempo de comida habitual. Un toque registra en la fecha activa, sin pasar por la porción; el aviso permite deshacer. Cálculos en `quick-meals.js` (solo lectura).
- **🎯 Llegada a la meta** (Hoy): fecha estimada para llegar a la meta según la tendencia de tus pesadas (regresión de 28 días, mínimo 4 pesadas en ≥ 7 días), ritmo en kg/semana, peso de tendencia y kg que faltan. Compara con el déficit real (días cerrados de los últimos 14, 7.700 kcal ≈ 1 kg) y calcula el déficit diario necesario para llegar al fin del programa; si pasa de 1,5 kg/semana avisa que no es realista. Cálculos en `forecast.js`.

# EVÓ r126 · Modo entrenando y Whoop automático

Basada en r125.

- **▶ Modo entrenando** (Entreno): pantalla completa con un ejercicio a la vez, botones grandes para peso y repeticiones (ya puestos con lo de hoy, la sugerencia de carga o la sesión anterior), «✓ Serie hecha» guarda la serie y arranca solo el descanso (90 s por defecto, ajustable). Al completar un ejercicio pasa al siguiente pendiente. Mantiene la pantalla encendida. Guarda con la misma lógica que las tarjetas (`window.EvoTrain` en app.js, interfaz en `workout-mode.js`).
- **⌚ Whoop automático** (Perfil › 7 · Whoop): con la sesión de la nube, «Conectar Whoop» autoriza tu cuenta (OAuth). Al abrir la app (máximo cada 30 min) se traen los últimos 7 días: las kcal del ciclo van a «Whoop kcal» del día, y strain, recuperación, VFC, pulso en reposo y sueño a `diary[fecha].whoopInfo` («Tu día» los muestra). No pisa un valor escrito a mano en un día cerrado. Función `supabase/functions/whoop` (verify_jwt desactivado por la redirección de Whoop; valida la sesión por dentro) y tabla `whoop_link` (RLS sin políticas: solo el servidor ve los tokens). Secrets: `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET`. Redirect URI a registrar en developer.whoop.com: `https://ckfmysufhrtnzgnsxfdy.supabase.co/functions/v1/whoop`.
- **Mantenimiento**: pruebas de la sincronización con la nube, del modo entrenando y del Whoop (`npm test`); se quita la interfaz de conflictos que ya no se usa (r125); el código de `analizar-comida` en el repo queda igual al publicado.

# EVÓ r125 · Sincronización automática

- Si dos dispositivos cambian el mismo dato, se queda el cambio más reciente sin preguntar; lo que no choca se combina. La app revisa la nube cada minuto y al volver a ella.

# EVÓ r124 · Chat de comida con IA

Basada en r123.

- **📷 Foto IA ahora es un chat** (Comida › Registro del día): eliges la foto, escribes una descripción breve (opcional) y tocas «Analizar». La IA responde con su estimación (gramos, kcal, proteína, carbohidratos, grasas y fibra por componente). Si algo está mal, se lo corriges en el mismo chat («era arroz integral», «la porción era la mitad») y recalcula la estimación completa. Hasta 6 correcciones por foto; luego «✓ Registrar».
- La función `analizar-comida` acepta la conversación (`messages`) y devuelve además `reply`, la respuesta breve de la IA. Sigue aceptando el formato anterior (`note`).

# EVÓ r123 · Metas del año

Basada en r122.

- **Nueva pestaña Metas**: EVÓ pasa a ser tracker de metas por área, con avance global y por área.
  - Lectura: 12 libros en 2027 con título, autor y páginas (ritmo esperado frente al real), y hábito «Leer 20 min».
  - Cuidado personal: rutina facial cada noche (hábito), limpieza dental cada 6 meses y chequeo médico anual (citas con próxima fecha).
  - Educación (hitos con fecha límite 31-dic-2027): PMP (matrícula del curso de 35 h, solicitud a PMI, examen, certificación), ASCM Supply Chain Procurement Certificate y certificación de inglés (matrícula, examen, certificación).
  - Finanzas queda disponible para cuando quieras agregar metas («+ Nueva meta»).
- Los hábitos se marcan solo en Metas (puntos de los últimos 7 días); «Tu día» en Hoy queda igual que antes.
- Datos en `program.goals`; se incluyen en las copias y en la sincronización con la nube.

# EVÓ r122 · Nube (Supabase) y foto con IA

Basada en r121.

- **Nube (Perfil › 6 · Nube):** cuenta con correo y contraseña en Supabase (proyecto «EVO Fittracker»). La app sigue guardando primero en el dispositivo y funciona sin conexión; con sesión, cada cambio se sube a los ~2 s y al abrir o volver a la app se baja lo más nuevo. Si dos dispositivos cambian cosas distintas se combinan; si cambian el mismo dato, se pregunta cuál conservar. La nube guarda además una copia por día (`evo_snapshots`). Las fotos propias de alimentos no se suben.
- **Foto con IA (Comida › Registro del día › 📷 Foto IA):** toma o elige una foto; la función `analizar-comida` (Supabase Edge Function con Claude) estima cada componente con gramos, kcal, proteína, carbohidratos, grasas y fibra. Se pueden quitar componentes, cambiar nombre y tiempo de comida, añadir un detalle y recalcular. Al registrar queda como una comida con sus macros (marcada 📷, `source: "ia"`). Requiere sesión y el secret `ANTHROPIC_API_KEY` en Supabase.
- Código de la función en `supabase/functions/analizar-comida/`. Tablas: `evo_state` (una fila por usuario, RLS) y `evo_snapshots`.

Datos: no cambian claves ni IDs. Nueva clave local `fittrack.data.v2.nube` (sesión y estado de sincronización).

# EVÓ r90 · Tira semanal y «Tu día»

Basada en r89.

Cambios:
- Encabezado: los selectores de semana y día se reemplazan por una tira L–D con flechas de semana. Cada día muestra un punto: verde = día cerrado, terracota = con registros pendientes de cerrar, vacío = sin registro. Un toque elige el día.
- Hoy: nueva tarjeta «Tu día» con los pendientes (comidas, peso, entreno o cardio, Whoop, pasos y cerrar día), cada uno con su botón para registrar. Los retos siguen en Progreso → Retos y en Entreno.
- Textos pequeños más grandes y con más contraste (lema del logo, macros, textos grises).

Datos: no cambian claves de almacenamiento ni IDs.

# EVÓ r89 · Paleta «Tulum día»

- Colores cálidos tipo Tulum/wellness: fondo arena, terracota como color principal, salvia para lo completado y café espresso para el texto. Todos los colores del CSS pasan por variables en `:root`, así que la paleta se puede ajustar en un solo lugar.
- Gráficas y colores de los retos adaptados a la paleta (terracota, salvia, laguna, ocre, mostaza, ciruela, arcilla).
- Sin cambios de datos.

# EVÓ (antes FitTrack) r88 · Marca nueva y macros por alimento

- Nuevo nombre e identidad: EVÓ · Entrenamiento | Nutrición | Progreso (logo, iconos y nombre de la app instalada).

Basada en r87.

Cambios:
- Cada alimento guarda proteína, carbohidratos, grasas y fibra (g por porción base). Se muestran en Alimentos y se pueden editar; todavía no se suman al consumo.
- 72 alimentos nuevos de la lista «Despensa Tica» (marcas de Costa Rica). Los 28 que ya existían no se duplicaron: se conservaron con sus calorías y recibieron los macros de la lista.
- Origen de los macros: «etiqueta» (tabla nutricional del producto) o «aprox.» (estimación USDA FoodData Central o referencia genérica). Revisa la etiqueta del producto que compras.
- Súper: al cambiar cocinado ↔ crudo/seco, la existencia se redondea a un decimal.

Datos: no cambian claves de almacenamiento ni IDs existentes.

# FitTrack r87 · Registro rápido, recetas y despensa

Basada en r86. Subir el contenido del ZIP a la raíz de FITTRACK en GitHub Pages.

Cambios:
- Encabezado de Entreno más compacto; fotos ampliables y Copiar S1 a series pendientes.
- Hoy/Ayer y fecha junto a los controles de registro de comidas y formularios diarios.
- Recetas: buscador sin tildes, favoritos persistentes, recientes, variantes de nombres repetidos e ingredientes detallados.
- Ajustar porción a 500 kcal desde el editor; los registros consumidos conservan sus calorías.
- Súper: existencias crudas/secas o cocinadas; cambio de modo convierte las existencias sin alterarlas. Equivalencias aproximadas.
- Inicio guiado y acceso a restaurar; acceso a copias desde Opciones y fecha de la última descarga solicitada (el navegador no confirma que el archivo se haya conservado).
- Texto de equivalencia energética aclarado como estimación matemática.

Datos: no se borran recetas ni alimentos, no cambian IDs ni claves de almacenamiento. Favoritos y estado de despensa se incluyen en las copias del programa. Fotos originales sin cambios.

Validación: sintaxis de todos los JS; exportación conserva los registros y añade fecha; pruebas en Chromium de configuración, Hoy/Ayer, búsqueda, favoritos, recientes, conversión de existencias, ampliación de fotos, copia S1 y respeto de series completadas, ajuste de receta a 500 kcal. Datos ficticios en vista previa independiente. No se importó una copia privada ni se probó en un teléfono físico.


## r92
- Nutrientes diarios en Hoy y Comida → Registro; los totales incompletos se marcan parciales.
- Editar y duplicar comidas con fecha, tiempo de comida y multiplicador de porción (0,5 = mitad). Conserva los nutrientes originales.
- Flecha para deshacer la última edición o duplicado durante la sesión, siempre que no haya cambios posteriores en los días afectados.
- Peso: puntos reales, promedio de pesajes disponibles en siete días (mínimo dos), huecos sin registro y tabla semanal con número de pesajes.
- Aviso de copia tras tres días con cambios desde la última descarga solicitada. Comprobar el archivo en Descargas; el navegador no permite confirmar que se conservó.
- Antes de sustituir los archivos en GitHub, exportar los registros. Subir el contenido del ZIP a la carpeta que sirve GitHub Pages. Esta actualización no publica automáticamente.

## r93
- Gráfica de peso renovada: se dibuja al ancho real (números a tamaño normal), eje en pasos redondos, semanas S1–S8 marcadas, pesajes unidos con línea punteada, tendencia continua (promedio de 7 días con mínimo 2 pesajes) y último peso destacado.
- En el teléfono, las cifras de peso se ven en 2×2 y el porcentaje de progreso alineado a la derecha.
- Foto del Pallof press en polea.

## r94
- Fotos de catálogo: 116 alimentos muestran foto de empaque (y 30 de etiqueta) tomadas de Walmart CR (food-images.js). Se ven en todos los dispositivos; una foto propia del mismo espacio tiene prioridad.
- «Descargar copia» incluye las fotos propias de alimentos y «Importar copia» las restaura (límite del archivo: 80 MB).
- «Exportar fotos» e «Importar fotos» siguen disponibles.

## r95
- Día 1: «Hip thrust con barra» se reemplaza por «Aductores en máquina» (mismo lugar en la rutina; no tenía registros).


## r97 · Cardio por tiempo
El progreso semanal de cardio suma los minutos de las actividades registradas que no son judo, dentro de la semana seleccionada. Meta: 180 minutos (3 h). Varias sesiones en un mismo día se suman. El aporte máximo es 25 puntos de la barra semanal, aunque el tiempo real puede superar 3 h. Judo mantiene su meta de 3 días distintos. El déficit conserva el balance neto de días completos; se indica cuántos días cuentan. No se modifican los registros guardados ni la rutina.

## r98 · Pasos en el progreso semanal
La barra semanal pasa a 5 pilares de 20 % cada uno: déficit, fuerza, cardio, judo y pasos. La meta semanal de pasos es la meta total del reto (Opciones) dividida entre 8 semanas; con el valor por defecto, 100.000 pasos por semana.

## r99 · Diseño del progreso semanal
El progreso semanal pasa a una tarjeta propia al inicio de Progreso › Panel: encabezado con EVÓ y meta de peso, «Semana NN / 08» con el porcentaje semanal y cinco indicadores (déficit, fuerza, cardio, judo y pasos) con iconos lineales, cifra destacada, cantidad real / meta y barra de 4 px. Fórmulas sin cambios. Pie con el estado del balance y las reglas en «Cómo se calcula». Barras animadas al cambiar los registros; sin animación con movimiento reducido.


## r101 · Calendario flexible
Programación de referencia: lunes BASE CAMP + judo; martes cardio + PUSH MODE; miércoles PULL POWER + judo; jueves cardio; viernes ARM FORCE + judo; sábado hiking o fondo; domingo descanso. En Progreso → Panel → Constancia, selecciona una fecha y abre «Elegir sesión de este día» para cambiar fuerza, minutos de cardio, judo o descanso. Los cambios del plan no mueven ni borran los registros. El porcentaje diario compara ejercicios completos de la rutina elegida, minutos previstos y judo cuando corresponda. Descanso no suma puntos de actividad. Las metas semanales siguen independientes del orden diario. Los planes por fecha se incluyen en las copias de seguridad.

## r102 · Sin tarjeta de constancia
Se quita la tarjeta «Constancia» (calendario flexible y plan por día) del Panel de Progreso. Los registros no cambian.

## r103 · Guardado seguro
- Detecta cambios hechos desde otra pestaña: no los pisa; avisa y recarga.
- «Registrado» solo aparece si el guardado funcionó; si los datos no se pueden leer, no se escribe nada encima (copia en cuarentena).
- Importar: valida todo antes, guarda una copia de lo actual, escribe todo de una vez y reporta las fotos.
- Exportar: espera a leer todas las fotos y avisa si fallan.
- La trayectoria de peso usa la meta de kg configurada.
- Las recetas se registran en la comida elegida («Registrar en»).
- Service worker: instala solo si bajaron todos los archivos, borra versiones viejas y usa la copia guardada si el servidor falla.

## r104 · Registro rápido
- Comida → Registro: tarjeta «Registro rápido» con las últimas comidas distintas y las recetas favoritas; un toque registra la misma porción en la comida elegida.
- Al registrar un alimento se propone la cantidad de la última vez.
- La fecha de inicio queda fija cuando el programa ya tiene registros.
- Copia buena automática cada vez que la app abre bien; si los datos se dañan, el aviso permite restaurarla.

## r105 · Accesibilidad y limpieza
- Las miniaturas de fotos son botones (teclado y lector de pantalla); el visor enfoca «Cerrar» y devuelve el foco.
- Foco visible en botones y campos; botones de borrar del historial de 44 px.
- Fotos de catálogo: se guardan en el dispositivo la primera vez que se ven (funcionan sin conexión) y se piden sin referencia a la app.
- Se eliminó el código sin uso de la tarjeta Constancia.

## r106 · Ciclos, progresión y guardado entre pestañas
- **Guardado entre pestañas:** si otra pestaña guardó antes, ya no se pierde tu cambio. Se combinan los dos (por ejemplo, comida en una y fuerza en otra, o dos comidas el mismo día) y la app recarga para mostrar todo. Solo si las dos cambiaron el mismo dato de forma distinta se avisa y no se pisa nada.
- **Duración configurable:** Opciones → Duración y ciclos: de 4 a 16 semanas (8 por defecto). No deja acortar por debajo de la última semana con registros. Trayectoria, déficit necesario, retos, pasos y gráficos usan la duración elegida.
- **Ciclos:** «Cerrar este ciclo y empezar otro» archiva pesadas, cardio, retos, compras y fuerza con un resumen (fechas, peso inicial/final, déficit, km, mejores cargas). Comidas, Whoop, alimentos, recetas, bienestar y metas se conservan. Antes se guarda una copia de lo actual en el navegador. Los ciclos anteriores se ven en Opciones y viajan en la copia de seguridad.
- **Progresión en fuerza:** cada ejercicio sugiere la carga de hoy: sube un escalón si completaste todas las series, repite si no, baja ~10 % tras dos sesiones fallidas. «Usar» rellena las series pendientes. Al empezar un ciclo, la referencia es la última sesión del ciclo anterior.
- **Meta de proteína (opcional):** Opciones → Metas. Si hay meta, la tarjeta de Calorías de Hoy muestra la proteína del día y avisa si alguna comida no tiene el dato.
- **Unidad de carga:** el historial de pesos, el Historial y el Panel muestran las cargas en la unidad elegida en Entreno (lb o kg). Se siguen guardando en libras.
- **Compartir resumen semanal:** botón en la tarjeta «Tu avance» del Panel (hoja de compartir del móvil; si no hay, copia al portapapeles).
- **Suplemento configurable:** nombre, pauta y mostrar/ocultar en Opciones. Quien ya marcaba tomas conserva su pauta.
- **Código:** `program.js` pasa de 1.485 a ~950 líneas. Nuevos módulos: `panel.js` (Panel de Progreso y cierre semanal), `weight.js` (pesadas y trayectoria), `settings.js` (Opciones), `cycles.js` y `progression.js` (lógica pura).
- **Pruebas:** `node --test tests/` (sin dependencias). Cubren combinación entre pestañas, cuarentena, trayectoria y metas, calendario por duración, validación de copias, macros, progresión y ciclos.

r109 · Rutinas full body A, B y C
- Tres rutinas full body de 8 ejercicios, cada una con 100 kcal de calentamiento (bicicleta, caminata inclinada o StairClimber) al inicio y 100 kcal de cardio al final.
- Semana fija: lunes A · martes B · miércoles C · jueves A · viernes B. En Entreno se puede elegir otra rutina para un día concreto (por ejemplo, B el jueves); el cambio solo afecta esa fecha.
- Fuera de las rutinas: Pallof press, extensión de tríceps con barra y StairClimber (sus registros se conservan).
- Registros por día: cada ejercicio se guarda por semana y día («id-wN-dD»), así la misma rutina dos veces en la semana no se pisa. «Anterior» y la carga sugerida usan la sesión previa más reciente.
- Migración automática de los registros anteriores al día de su fecha (o al día de la rutina vieja si no tenían fecha). Antes de migrar se guarda una copia completa en «fittrack.data.v2.antes-r109». Ningún registro se borra.
- Avance semanal de fuerza: desde la semana del cambio, ejercicios completados sobre 5 sesiones × 10; las semanas anteriores conservan su cálculo.
- Pruebas: tests/strength-keys.test.js (migración, avance semanal, ciclo anterior).

r110 · Perfil
- Nueva pestaña «Perfil» (también desde «⚙ Perfil y opciones» al pie): datos de la persona (nombre, sexo, fecha de nacimiento, estatura y nivel de actividad), programa, semana tipo, metas, suplemento, ciclos y copias.
- Duración del programa: de 4 a 12 semanas. Meta fija de 1 kg por semana (8 semanas → −8 kg); el déficit diario necesario queda en 1.100 kcal.
- Resumen: meta, fin del programa, IMC actual y de la meta, gasto en reposo (Mifflin-St Jeor), gasto estimado, consumo máximo sugerido (gasto estimado − déficit, mínimo 1.500 kcal hombres / 1.200 mujeres) y proteína sugerida (1,6–2 g por kg de la meta). Avisos si el ritmo es agresivo, si la meta deja el IMC bajo 20 o si el déficit exige comer menos que el gasto en reposo.
- Consumo máximo: si no hay uno propio en Metas, se usa el sugerido por el perfil (sin perfil completo: 1.800 kcal).
- Semana tipo editable (lunes a domingo): rutina A/B/C o sin pesas, judo y minutos de cardio. Entreno, Hoy y el Panel la usan. Metas semanales de cardio (min) y judo (días) configurables.
- Pruebas: perfil, consumo sugerido, semana tipo y meta fija (tests/core.test.js).

r111 · Perfil rediseñado
- Cabecera con iniciales, nombre, semana actual, meta (peso inicial → meta) con barra de avance y datos rápidos (edad, estatura, IMC, actividad).
- Tarjetas numeradas: Sobre ti, Tu plan (con resumen en tarjetas y avisos destacados), Tu semana, Metas y Suplemento.
- Semana tipo con botones: rutina (— / A / B / C), judo como interruptor y minutos de cardio; los días de descanso se marcan aparte y se muestra el total semanal.
- Metas: diarias y semanales a la vista; retos del ciclo (km, pasos y repeticiones) plegados.

r112 · Corrección
- El Perfil ya no aparece dentro de las otras pestañas (Entreno, Hoy, etc.): el diseño de r111 anulaba el atributo «hidden».

## r120 · EVÓ oscuro
- Paleta oscura (negro carbón, grafito, texto blanco hielo) con amarillo eléctrico para acciones, foco y selección; verde esmeralda solo para «hecho». Colores de sección: Fuerza naranja, Cardio azul, Alimentación lima, Retos morado. Gráficas adaptadas.
- Tipografía Inter (texto y formularios, cifras tabulares) y Barlow Condensed (cifras grandes y títulos).
- Controles de al menos 44 px y foco amarillo visible.
- Navegación: 5 destinos (Hoy, Entreno, Comida, Progreso, Perfil). En el móvil va abajo con icono y texto, y se oculta con el teclado abierto. Historial pasa a Progreso → Historial.
- Entreno: fichas plegables (imagen, nombre y estado siempre visibles; se pueden tener varias abiertas; nada se pliega ni se mueve solo; «Plegar completados»). Las series nuevas empiezan vacías: la carga anterior y las reps meta se ven en gris como sugerencia y solo cuentan al marcar la serie. «Copiar última sesión» copia pesos y repeticiones sin marcar. «Completar todo» exige datos escritos o copiados. Al registrar se conservan el campo activo, el teclado y la posición.
- La cifra principal de Entreno son las series de fuerza; «Actividades completadas» (16 por sesión: calentamiento, fuerza, retos y cardio final) y la semana van en una línea secundaria. Fórmulas sin cambios.
- Datos: no cambian claves de almacenamiento, IDs ni fórmulas.

## r121 · Progreso interactivo

- Progreso reúne Peso, Balance, Fuerza, Cardio y Retos en un explorador, con detalles táctiles y acceso al registro de cada fecha.
- Peso muestra pesadas reales y promedio móvil; la proyección por tendencia es opcional. Se conservan el registro semanal de peso/cintura y las copias en Perfil.
- Balance separa días provisionales, cerrados y sin datos; comparación de semanas explicita la cobertura incompleta.
- Fuerza permite seleccionar ejercicio y carga/volumen; cardio muestra minutos por actividad y judo separado.
- Comidas recientes y recetas permiten ajustar porciones con kcal y macros antes de confirmar. Registro de comida, serie y cardio ofrecen deshacer con comprobación de cambios posteriores.
- Fichas de fuerza con apertura individual, avance al completar y descanso opcional de 60/90/120 segundos.
- Sin migración del almacén ni cambios de metas/rutinas. Nuevos módulos incluidos en la caché PWA r121.

Validación: `node --test tests/*.test.js` (45 pruebas), comprobación sintáctica de todos los JS y recorrido Chromium con datos ficticios, escritorio y viewport de 390 px. No se probaron dispositivos iOS físicos.
