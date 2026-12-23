// Pure calculations for Mi cuerpo. Old records remain readable without migration.
window.EvoBodyProgress = (() => {
  const observations = r => (r.history?.length ? r.history : [{id:'initial',day:r.day,pain:r.pain ?? null,phase:r.phase,notes:r.notes || ''}])
    .slice().sort((a,b)=>a.day.localeCompare(b.day)||(a.recordedAt||'').localeCompare(b.recordedAt||'')||a.id.localeCompare(b.id));
  const latest = r => observations(r).at(-1);
  const current = r => ({...r,...latest(r),id:r.id,day:r.day});
  function append(previous, metadata, observation) {
    const history = previous ? observations(previous) : [];
    if(history.length >= 500) throw Error('Esta lesión ya tiene 500 controles. Conserva una copia antes de iniciar otro registro.');
    const result = {...previous,...metadata,history:[...history,{...observation}]};
    const last=latest(result);
    return {...result,pain:last.pain,phase:last.phase};
  }
  function color(rows) {
    if(!rows.length)return '';
    const active=rows.map(current).filter(r=>r.phase==='Activa'||r.phase==='En recuperación');
    if(!active.length)return rows.every(r=>current(r).phase==='Resuelta')?'#59cbd2':'#a78bfa';
    const known=active.filter(r=>r.pain!=null).map(r=>r.pain);
    if(!known.length)return '#a78bfa';
    const n=Math.max(...known);
    return n>=7?'#ff5a64':n>=4?'#ff8a5c':n>0?'#f7b955':'#7dd3fc';
  }
  const difference=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?Math.round((b-a)*100)/100:null;
  return {observations,latest,current,append,color,difference};
})();
