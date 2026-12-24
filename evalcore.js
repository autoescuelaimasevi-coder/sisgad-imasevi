/* Evaluación práctica de conducción: formato, cálculo y formulario (lo usan la plataforma y evaluar.html) */
(function(){
const MIN=70;
const SEC=[
 {t:"1. Verificación Previa al Conducción",p:10,c:[["Verificación del estado del vehículo (luces, frenos, etc.)",3],["Ajuste del asiento, espejos y volante",4],["Uso adecuado del cinturón de seguridad",3]]},
 {t:"2. Arranque y Control del Vehículo",p:15,c:[["Arranque del motor correctamente (sin movimientos bruscos)",3],["Aceleración suave y controlada",4],["Frenado suave y controlado",4],["Manejo adecuado del volante",4]]},
 {t:"3. Maniobras en Espacios Reducidos",p:10,c:[["Estacionamiento en paralelo (sin golpear las líneas u objetos)",5],["Estacionamiento en batería (correcto y sin colisiones)",5]]},
 {t:"4. Señalización y Uso de Espejos",p:10,c:[["Uso correcto de las señales de giro",5],["Uso adecuado de los espejos retrovisores y laterales.",5]]},
 {t:"5. Manejo de Intersecciones y Señales de Tráfico",p:20,c:[["Respeto por las señales de tráfico (alto, ceda el paso, semáforos)",7],["Ceder el paso en intersecciones",6],["Giro seguro y correcto en intersecciones",7]]},
 {t:"6. Conducción en Carretera",p:15,c:[["Mantenerse en línea recta sin correcciones excesivas",4],["Cambio de carril seguro y correcto",3],["Frenado a alta velocidad de manera controlada",4],["Manejo en condiciones de tráfico (mantener distancia segura, adaptación al tráfico)",4]]},
 {t:"7. Manejo en Condiciones Especiales",p:15,c:[["Conducción en pendiente (ascendente y descendente sin descontrolar el vehículo)",5],["Conducción nocturna (si aplica, uso correcto de luces)",5],["Conducción en condiciones meteorológicas adversas (si aplica)",5]]},
 {t:"8. Comportamiento General en el Vehículo",p:5,c:[["Comportamiento responsable, respetuoso con los demás y tranquilo en situaciones de estrés.",5]]}
];
const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function totals(p){
  let t=0,miss=0;
  const sec=SEC.map((s,i)=>{let a=0;s.c.forEach((c,j)=>{const v=p&&p[i]?p[i][j]:null;if(v==null||v==="")miss++;else a+=+v});t+=a;return{pts:a,max:s.p}});
  return{sec,total:t,miss,all:miss===0,ok:t>=MIN};
}
function tfmt(h){if(!h)return "";const a=h.split(":"),H=+a[0],M=+a[1]||0;return ((H%12)||12)+":"+String(M).padStart(2,"0")+" "+(H>=12?"PM":"AM")}
function formHtml(d,r,ro){
  r=r||{};const p=r.p||[],dis=ro?"disabled":"";
  let h=`<div class="ev-head"><div><span>Alumno</span><b>${esc(d.alumno)}</b></div><div><span>${esc(d.tipoDip||"Cédula")}</span><b>${esc(d.cedula)}</b></div><div><span>Tipo de licencia</span><b>${esc(d.licencia)}</b></div><div><span>Instructor</span><b>${esc(d.instructor)}</b></div><div><span>Tipo de vehículo</span><b>${esc(d.vehiculo)}</b></div><div><span>Placa</span><b>${esc(d.placa)}</b></div></div>
  <div class="ev-head"><label>Fecha de la evaluación<input type="date" id="ev_fecha" value="${esc(r.fecha||d.fecha||"")}" ${dis}></label><label>Horario inicial<input type="time" id="ev_hi" value="${esc(r.hi||d.hi||"")}" ${dis}></label><label>Hora final<input type="time" id="ev_hf" value="${esc(r.hf||d.hf||"")}" ${dis}></label></div>`;
  SEC.forEach((s,i)=>{
    h+=`<section class="ev-sec"><h3>${esc(s.t)} <small>(${s.p} puntos)</small></h3>`+s.c.map((c,j)=>{
      const v=p[i]?p[i][j]:null;let o="";
      for(let k=0;k<=c[1];k++)o+=`<label class="pt"><input type="radio" name="c_${i}_${j}" value="${k}" ${v!=null&&+v===k?"checked":""} ${dis}><span>${k}</span></label>`;
      return `<div class="ev-c" id="cc_${i}_${j}"><div class="ev-t">${esc(c[0])} <small>(0-${c[1]})</small></div><div class="pts">${o}</div></div>`;
    }).join("")+`</section>`;
  });
  h+=`<label class="ev-obs">Observaciones (opcional)<textarea id="ev_obs" rows="3" ${dis}>${esc(r.obs||"")}</textarea></label><div class="ev-total" id="ev_total"></div>`;
  return `<div id="evroot">${h}</div>`;
}
function collect(){
  const root=document.getElementById("evroot"),g=id=>{const e=document.getElementById(id);return e?e.value:""};
  const p=SEC.map((s,i)=>s.c.map((c,j)=>{const x=root.querySelector(`input[name="c_${i}_${j}"]:checked`);return x?+x.value:null}));
  return{fecha:g("ev_fecha"),hi:g("ev_hi"),hf:g("ev_hf"),obs:g("ev_obs").trim(),p};
}
function refresh(){
  const r=collect(),T=totals(r.p),el=document.getElementById("ev_total");
  if(el)el.innerHTML=`<span>Puntaje total</span><b>${T.total} / 100</b><span class="${T.ok?"ev-ok":"ev-no"}">${T.all?(T.ok?"APROBADO":"REPROBADO"):(T.ok?"(va aprobado)":"(va reprobado)")}</span><span>Mínimo ${MIN} puntos${T.miss?" · Faltan "+T.miss+" criterios":""}</span>`;
  return{r,T};
}
function bind(){const root=document.getElementById("evroot");if(!root)return;root.addEventListener("change",refresh);refresh()}
function firstMissing(){const r=collect();for(let i=0;i<SEC.length;i++)for(let j=0;j<SEC[i].c.length;j++)if(r.p[i][j]==null)return document.getElementById("cc_"+i+"_"+j);return null}
const css=document.createElement("style");
css.textContent=`.ev-head{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}
.ev-head>div,.ev-head>label{background:var(--bg);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;font-size:13px;color:var(--muted);gap:2px}
.ev-head b{color:var(--ink);font-size:15px}
.ev-head input{padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink);font:inherit;min-width:0}
.ev-sec{border:1px solid var(--line);border-radius:10px;padding:12px;margin:12px 0;background:var(--surface)}
.ev-sec h3{margin:0 0 6px;font:700 19px "Barlow Condensed",sans-serif;color:var(--ink)}
.ev-sec h3 small{font:500 14px Barlow,sans-serif;color:var(--muted)}
.ev-c{padding:9px 0;border-top:1px solid var(--line)}
.ev-t{font-size:15px;margin-bottom:7px;color:var(--ink)}.ev-t small{color:var(--muted)}
.pts{display:flex;gap:6px;flex-wrap:wrap}
.pt{position:relative;cursor:pointer;display:inline-block}
.pt input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.pt span{display:inline-flex;min-width:42px;height:42px;align-items:center;justify-content:center;border:1px solid var(--line);border-radius:8px;font-weight:700;background:var(--bg);color:var(--ink)}
.pt input:checked+span{background:var(--dk);border-color:var(--dk);color:#fff}
.pt input:focus-visible+span{outline:3px solid var(--accent)}
.pt input:disabled+span{opacity:.85}
.ev-obs{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)}
.ev-obs textarea{padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:var(--surface);color:var(--ink);font:inherit}
.ev-total{position:sticky;bottom:0;background:var(--road);color:var(--road-ink);border-radius:10px;padding:10px 14px;margin-top:12px;font-weight:600;display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.ev-total b{font:700 26px "Barlow Condensed",sans-serif}
.ev-ok{color:#8fe0a0}.ev-no{color:#ffb4ab}
.ev-miss{outline:3px solid var(--bad);border-radius:8px}`;
document.head.appendChild(css);
window.EvalCore={MIN,SEC,totals,tfmt,formHtml,collect,refresh,bind,firstMissing};
})();
