// Claves permanentes. Las fichas existentes conservan su guía y foto.
window.EvoCatalog = (() => {
  // Keep the same reference across the catalog, workout cards and guided mode.
  const corrected = {
    "v4-1-7":"gym/aductores.webp", "v8-2-6":"gym/jalon-neutro.webp",
    "3-0":"gym/aperturas-banca.webp", "4-2":"gym/triceps-barra.webp",
    "2-2":"gym/abductores.webp", "v3-1-1":"2_3.jpg"
  };
  for(const x of EXERCISES)if(Object.hasOwn(corrected,x.id))x.image="assets/"+corrected[x.id];
  const entries = [], gear = {M:"Máquina",P:"Polea",B:"Barra",D:"Mancuernas",K:"Kettlebell",S:"Smith"};
  function group(muscle, rows) {
    for (const row of rows.trim().split("\n")) {
      const [code,key,name,how] = row.split("|");
      const equipment = gear[code];
      const original = name ? null : EXERCISES.find(x=>x.id===key);
      entries.push({muscle,equipment,...(original || {
        id:"gym-"+key, image:"assets/gym/"+key+".webp", name, how, muscles:muscle, start:equipment+" · Elegí una carga que puedas controlar durante todo el recorrido.",
        avoid:"Impulsarte o forzar el recorrido si aparece dolor."
      })});
    }
  }
  group("Pecho",`
B|v7-1-2
D|v7-1-4
M|0-0
M|v2-2-2
D|3-0
D|v4-2-1
S|01|Press plano en Smith|Con el banco centrado, bajá hacia el pecho y empujá hacia arriba.
S|02|Press inclinado en Smith|Alineá el banco inclinado y acercá la barra a la parte alta del pecho.
B|03|Press inclinado con barra|Con los pies apoyados en el piso, bajá al pecho alto y extendé los brazos.
M|04|Press convergente inclinado|Apoyá la espalda y empujá las manijas hacia delante y arriba.
P|05|Cruce de poleas altas|Con los codos apenas flexionados, juntá las manos delante del abdomen.
P|06|Aperturas de abajo hacia arriba|Llevá ambas manijas desde la cadera hacia el centro del pecho.
D|07|Press en el suelo con mancuernas|Recostado, apoyá suavemente los brazos en el piso entre empujes.
D|08|Press de compresión|Mantené las mancuernas juntas sobre el pecho durante el press.
M|09|Press declinado en máquina|Apoyá el torso en el respaldo y empujá siguiendo las guías.`);
  group("Espalda",`
D|v7-1-3
P|1-2
P|1-1
K|v4-3-3
B|1-0
K|v8-2-3
P|v8-2-6
M|10|Remo alto en máquina|Apoyá el pecho y llevá los codos hacia atrás y abajo.
M|11|Remo bajo convergente|Tirá de las manijas hacia la cintura sin separar el torso del apoyo.
P|12|Jalón unilateral de rodillas|Bajá un codo hacia el costado sin girar el tronco.
P|13|Pullover en polea alta|Con brazos casi extendidos, trazá un arco hacia los muslos.
D|14|Remo en banco inclinado|Apoyá el pecho en el banco y llevá las mancuernas hacia las costillas.
B|15|Remo con barra T|Desde una bisagra de cadera, tirá del agarre hacia el torso.
P|16|Jalón supino al pecho|Con palmas hacia vos, bajá la barra hacia la parte alta del pecho.
M|17|Pullover en máquina|Apoyá los codos sobre los rodillos y acercalos al torso.
D|18|Encogimientos con mancuernas|Elevá ambos hombros sin rotarlos y bajá con control.`);
  group("Piernas",`
S|v7-1-1
M|v3-1-1
M|2-1
M|v4-1-7
M|2-5
D|v8-2-5
D|19|Sentadilla goblet|Sostené una mancuerna frente al pecho y flexioná rodillas y cadera.
M|20|Sentadilla hack|Apoyá la espalda en el respaldo y descendé con los pies firmes.
M|21|Prensa unilateral|Empujá la plataforma con una pierna manteniendo la pelvis apoyada.
M|22|Curl femoral de pie unilateral|Alineá la rodilla con el eje y acercá el talón al glúteo.
M|23|Extensión de rodilla unilateral|Extendé una rodilla contra el rodillo sin despegar la cadera.
D|24|Subida a cajón con mancuernas|Apoyá un pie entero en el cajón y subí con esa pierna.
B|25|Sentadilla frontal|Apoyá la barra sobre los hombros por delante y bajá con los codos altos.
B|26|Sentadilla trasera|Con la barra en la espalda alta, flexioná caderas y rodillas en conjunto.
M|27|Sentadilla con cinturón|Sujetá el cinturón a la carga y bajá centrado sobre la plataforma.
M|28|Sentadilla pendular|Apoyá hombros y espalda y seguí el arco de la máquina.
P|29|Aducción de cadera en polea|Con tobillera y apoyo estable, acercá la pierna al eje del cuerpo.
D|30|Peso muerto rumano con mancuernas|Llevá la cadera atrás manteniendo las cargas cerca de los muslos.`);
  group("Glúteos",`
B|v7-1-6
K|v4-1-8
M|2-2
K|v8-2-7
P|31|Patada de glúteo en polea|Mové la pierna hacia atrás manteniendo la pelvis estable.
P|32|Abducción de cadera en polea|Con tobillera, desplazá la pierna lateralmente sin inclinar el torso.
P|33|Pull through con cuerda|De espaldas a la polea baja, extendé las caderas con la cuerda entre las piernas.
D|34|Puente de glúteos con mancuerna|Boca arriba con la carga sobre la pelvis, elevá la cadera.
M|35|Extensión de cadera en máquina|Apoyá el torso y empujá la plataforma hacia atrás con un pie.
K|36|Sentadilla sumo con kettlebell|Con postura amplia y la pesa entre las piernas, bajá y subí con control.`);
  group("Hombros",`
D|3-2
D|3-3
M|37|Press militar en máquina|Empujá las manijas hacia arriba manteniendo la espalda apoyada.
D|38|Press Arnold|Empezá con palmas hacia vos y giralas hacia delante al empujar.
P|39|Elevación lateral unilateral en polea|Elevá el brazo hacia el costado desde la polea baja.
M|40|Elevación lateral en máquina|Separá los brazos presionando las almohadillas con los codos.
D|41|Elevación frontal alterna|Elevá una mancuerna a la vez delante del cuerpo.
P|42|Face pull con cuerda|Tirá de la cuerda hacia la cara y separá sus extremos.
M|43|Pec deck inverso|Apoyá el pecho y abrí los brazos hacia los lados.
D|44|Pájaros en banco inclinado|Con el pecho apoyado, abrí los brazos en cruz.
B|45|Press con landmine unilateral|Empujá el extremo libre de la barra anclada hacia arriba y adelante.
K|46|Press unilateral con kettlebell|Desde el hombro, extendé un brazo sin inclinar el torso.
P|47|Apertura inversa en poleas|Cruzá las manijas al inicio y separá los brazos en horizontal.`);
  group("Bíceps",`
D|v2-3-5
B|v2-5-5
P|4-3
B|48|Curl de pie con barra EZ|Flexioná los codos manteniéndolos junto al torso.
D|49|Curl alterno con supinación|Girá la palma hacia arriba al subir cada mancuerna.
D|50|Curl inclinado|Apoyá la espalda en el banco inclinado y flexioná ambos codos.
D|51|Curl concentrado|Sentado, apoyá el brazo en el muslo y elevá la mancuerna.
P|52|Curl martillo con cuerda|Desde la polea baja, subí la cuerda con las palmas enfrentadas.
M|53|Curl de bíceps en máquina|Apoyá los brazos y acercá las manijas a los hombros.
B|54|Curl inverso con barra|Con las palmas hacia abajo, elevá la barra sin doblar las muñecas.`);
  group("Tríceps",`
P|v7-1-9
P|v8-2-10
P|4-2
D|55|Patada de tríceps con mancuerna|Apoyá una mano en un banco y extendé el otro codo hacia atrás.
B|56|Press francés con barra EZ|Recostado, flexioná y extendé los codos con los brazos estables.
D|57|Extensión sobre la cabeza con mancuerna|Sentado, sostené una mancuerna con ambas manos y extendé los codos.
M|58|Extensión de tríceps en máquina|Apoyá los brazos y alejá las manijas extendiendo los codos.
P|59|Extensión unilateral cruzada|Desde la polea alta, extendé un codo en diagonal hacia la cadera.
S|60|Press cerrado en Smith|Con manos al ancho de hombros, empujá la barra con los codos cerca del torso.`);
  group("Core",`
P|v4-5-4
P|v3-5-5
K|v8-2-8
P|61|Leñador en polea alta|Con ambas manos en el agarre, trazá una diagonal hacia la cadera opuesta.
P|62|Leñador en polea baja|Mové el agarre desde una cadera hacia el hombro contrario.
M|63|Rotación de tronco en máquina|Con la pelvis estable, girá el torso lentamente dentro de un recorrido cómodo.
D|64|Inclinación lateral con mancuerna|Con una carga a un lado, incliná el torso ligeramente y volvé al centro.
K|65|Marcha en el sitio con kettlebell|Sostené la pesa de un lado y alterná las rodillas manteniendo el torso vertical.
D|66|Dead bug con mancuerna|Boca arriba, sostené la carga sobre el pecho y extendé una pierna por vez.`);
  return entries;
})();
