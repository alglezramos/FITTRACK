'use strict';
// r150: silueta del cuerpo y sus zonas. La usan Perfil (mi-cuerpo.js) y el Expediente médico (salud-panel.js).
const EvoBody=(()=>{
  const side=(name,left)=>name+(/^(Rodilla|Cadera|Mano|Muñeca|Pierna|Pantorrilla|Clavícula)$/.test(name)?left?' izquierda':' derecha':left?' izquierdo':' derecho');
  const common=[
    ['Cabeza','M100 6C74 6 76 27 80 43Q85 59 100 62Z'],
    ['Cuello','M100 64L89 61 87 73 100 84Z'],
    ['Hombro','M64 83Q43 86 43 120L62 111 72 94Z'],
    ['Brazo','M43 122L61 114 55 151 39 148Z'],
    ['Codo','M39 150L55 153 52 170 34 166Z'],
    ['Antebrazo','M34 168L52 172Q50 188 35 213L24 210Z'],
    ['Muñeca','M24 212L35 215 32 228 20 225Z'],
    ['Mano','M20 227L32 230 34 246 30 243 25 261Q19 264 13 248Z'],
    ['Cadera','M70 193L80 212 61 247Q60 220 70 193Z'],
    ['Muslo','M62 249L78 237 98 251 91 327 67 326Q59 275 62 249Z'],
    ['Rodilla','M67 328L91 329 90 354 68 354Z'],
    ['Tobillo','M68 437L84 437 84 456 66 456Z'],
    ['Pie','M66 458L84 458 84 475Q67 483 50 476L51 470Z']
  ];
  const front=[
    ['Clavícula','M66 82L85 74 99 86 99 96 74 92Z'],
    ['Pecho','M63 112L74 94 99 98 99 138Q81 143 65 131Z'],
    ['Abdomen','M66 134Q81 146 99 140L99 199 72 191 73 170Z'],
    ['Pelvis','M72 193L99 201 99 249 78 234 64 244 82 212Z'],
    ['Pierna','M68 356L90 356 84 435 68 435Q63 382 68 356Z']
  ];
  const back=[
    ['Espalda alta','M66 82L85 74 99 86 99 160 72 154 63 112 74 94Z'],
    ['Lumbar','M72 156L99 162 99 201 71 193 74 176Z'],
    ['Glúteo','M72 195L99 203 99 249 78 234 64 244 82 212Z'],
    ['Pantorrilla','M68 356L90 356Q95 383 84 435L68 435Q60 390 68 356Z']
  ];
  const middle=['Cabeza','Cuello','Pecho','Abdomen','Pelvis','Espalda alta','Lumbar'];
  const label=(name,left)=>middle.includes(name)?name:side(name,left);
  const regions=[...new Set([...common,...front,...back].flatMap(([n])=>[label(n,true),label(n,false)]))].sort((a,b)=>a.localeCompare(b,'es'));
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const regionOf=r=>regions.find(n=>normalize(n)===normalize(r.region||r.zone||''))||'';
  return {common,front,back,middle,label,regions,regionOf};
})();
