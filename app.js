/* Escuela de Manejo · Gestión integral (estudiantes, contabilidad, horarios, reportes) */
const CX=window.CONFIG||{},REMOTE=!!(CX.SUPABASE_URL&&CX.SUPABASE_KEY);
const p2=n=>String(n).padStart(2,"0"),iso=x=>x.getFullYear()+"-"+p2(x.getMonth()+1)+"-"+p2(x.getDate()),dt=s=>new Date(s+"T12:00:00"),today=()=>iso(new Date());
const esc=t=>String(t==null?"":t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const money=n=>"B/. "+(+n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const fd=s=>s?s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4):"";
const fdt=s=>{if(!s)return "";const d=new Date(s);if(isNaN(d))return "";const h=d.getHours(),h12=(h%12)||12;return p2(d.getDate())+"/"+p2(d.getMonth()+1)+"/"+d.getFullYear()+" "+h12+":"+p2(d.getMinutes())+" "+(h<12?"a. m.":"p. m.")};
const fdl=s=>dt(s).toLocaleDateString("es-PA",{day:"numeric",month:"short",year:"numeric"}).replace(".","");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sum=a=>a.reduce((t,x)=>t+(+x.monto||0),0);
const $=s=>document.querySelector(s),$$$=s=>[...document.querySelectorAll(s)];
const MESES=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const METODOS=["Efectivo","Yappy","Transferencia / ACH","Tarjeta","Cheque","Otro"];

async function saveFile(blob,fn){
  let dl=null;try{dl=await window.claude.use("downloads")}catch(e){}
  if(dl){try{await dl.save({filename:fn,data:blob});return true}catch(e){return false}}
  const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;l.download=fn;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);return true;
}
function shrinkPng(file,max){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);ok(c.toDataURL("image/png"))};im.onerror=no;im.src=r.result};r.onerror=no;r.readAsDataURL(file)})}
function shrink(file,max,q){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);ok(c.toDataURL("image/jpeg",q))};im.onerror=no;im.src=r.result};r.onerror=no;r.readAsDataURL(file)})}

/* ---------- Almacenamiento: local (IndexedDB) o compartido (Supabase) ---------- */
let SESS=null;try{SESS=JSON.parse(localStorage.getItem("sb_sess"))}catch(e){}
async function authReq(grant,payload){
  const r=await fetch(CX.SUPABASE_URL+"/auth/v1/token?grant_type="+grant,{method:"POST",headers:{apikey:CX.SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const j=await r.json();if(!r.ok)throw new Error(j.error_description||j.msg||"No se pudo iniciar sesión");
  SESS={access_token:j.access_token,refresh_token:j.refresh_token};localStorage.setItem("sb_sess",JSON.stringify(SESS));return true;
}
async function refreshSess(){try{return await authReq("refresh_token",{refresh_token:SESS.refresh_token})}catch(e){SESS=null;localStorage.removeItem("sb_sess");return false}}
async function rest(m,path,body,extra){
  const hd=Object.assign({apikey:CX.SUPABASE_KEY,"Content-Type":"application/json","Range-Unit":"items"},extra||{});
  if(SESS)hd.Authorization="Bearer "+SESS.access_token;else if(/^eyJ/.test(CX.SUPABASE_KEY))hd.Authorization="Bearer "+CX.SUPABASE_KEY;
  const go=()=>fetch(CX.SUPABASE_URL+"/rest/v1/"+path,{method:m,headers:hd,body:body?JSON.stringify(body):undefined});
  let r=await go();
  if(r.status===401&&SESS&&await refreshSess())r=await go();
  if(r.status===401)throw new Error("Sesión vencida");
  if(!r.ok)throw new Error(await r.text());
  const t=await r.text();return t?JSON.parse(t):null;
}
async function restAll(path){let out=[],from=0;for(;;){const r=await rest("GET",path,null,{Range:from+"-"+(from+999)});out=out.concat(r||[]);if(!r||r.length<1000)break;from+=1000}return out}
const Store={
  db:null,
  async init(){if(REMOTE)return;this.db=await new Promise((ok,no)=>{const r=indexedDB.open("escuela-manejo",1);r.onupgradeneeded=()=>r.result.createObjectStore("r",{keyPath:"id"});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  q(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
  os(m){return this.db.transaction("r",m).objectStore("r")},
  async all(){if(REMOTE)return restAll("registros?select=id,tipo,data&tipo=neq.img&order=id");return(await this.q(this.os("readonly").getAll())).filter(x=>x.tipo!=="img")},
  async imgs(){if(REMOTE)return restAll("registros?select=id,tipo,data&tipo=eq.img&order=id");return(await this.q(this.os("readonly").getAll())).filter(x=>x.tipo==="img")},
  async put(tipo,id,data){if(REMOTE)return rest("POST","registros?on_conflict=id",{id,tipo,data,updated_at:new Date().toISOString()},{Prefer:"resolution=merge-duplicates,return=minimal"});return this.q(this.os("readwrite").put({id,tipo,data}))},
  async putMany(rows){if(REMOTE){for(let i=0;i<rows.length;i+=20)await rest("POST","registros?on_conflict=id",rows.slice(i,i+20).map(r=>({id:r.id,tipo:r.tipo,data:r.data,updated_at:new Date().toISOString()})),{Prefer:"resolution=merge-duplicates,return=minimal"});return}for(const r of rows)await this.q(this.os("readwrite").put(r))},
  async del(id){if(REMOTE)return rest("DELETE","registros?id=eq."+encodeURIComponent(id),null,{Prefer:"return=minimal"});return this.q(this.os("readwrite").delete(id))},
  async clearAll(){if(REMOTE){await rest("DELETE","registros?tipo=in.(student,pago,img,sched,cert)",null,{Prefer:"return=minimal"});try{await rest("DELETE","evaluaciones?id=not.is.null",null,{Prefer:"return=minimal"})}catch(e){}return}const rows=await this.q(this.os("readonly").getAll());for(const r of rows)if(r.tipo!=="cfg")await this.q(this.os("readwrite").delete(r.id))},
  async img(id){if(REMOTE){const r=await rest("GET","registros?select=data&id=eq."+encodeURIComponent(id));return r&&r[0]?r[0].data.u:null}const r=await this.q(this.os("readonly").get(id));return r?r.data.u:null}
};
const EV={
  async remoteAll(){const r=await restAll("evaluaciones?select=*&order=creado_at.desc");return r.map(x=>({id:x.id,token:x.token,estado:x.estado,datos:x.datos,respuesta:x.respuesta,creado:x.creado_at,enviada:x.enviada_at,guardada:x.guardada_at}))},
  row(r){return{id:r.id,token:r.token,estado:r.estado,datos:r.datos,respuesta:r.respuesta||null,creado_at:r.creado,enviada_at:r.enviada||null,guardada_at:r.guardada||null}},
  async save(r){if(REMOTE)return rest("POST","evaluaciones?on_conflict=id",this.row(r),{Prefer:"resolution=merge-duplicates,return=minimal"});return Store.put("eval",r.id,r)},
  async saveMany(l){if(REMOTE){for(let i=0;i<l.length;i+=20)await rest("POST","evaluaciones?on_conflict=id",l.slice(i,i+20).map(x=>this.row(x)),{Prefer:"resolution=merge-duplicates,return=minimal"});return}for(const r of l)await Store.put("eval",r.id,r)},
  async setState(r,from,fields){if(REMOTE){const o=await rest("PATCH","evaluaciones?id=eq."+encodeURIComponent(r.id)+"&estado=eq."+from,fields,{Prefer:"return=representation"});return!!(o&&o.length)}await Store.put("eval",r.id,r);return true},
  async del(id){if(REMOTE)return rest("DELETE","evaluaciones?id=eq."+encodeURIComponent(id),null,{Prefer:"return=minimal"});return Store.del(id)}
};
const imgC={};
async function imgGet(id){if(!id)return null;if(imgC[id])return imgC[id];try{const u=await Store.img(id);if(u)imgC[id]=u;return u}catch(e){return null}}
function loadImgs(){document.querySelectorAll("img[data-img]").forEach(async el=>{const u=await imgGet(el.dataset.img);if(u&&el.isConnected)el.src=u})}

/* ---------- Datos ---------- */
const SLOTS=[["7:00","8:00"],["8:00","9:00"],["9:00","10:00"],["10:00","11:00"],["11:00","12:00"],null,["1:00","2:00"],["2:00","3:00"],["3:00","4:00"],["4:00","5:00"],["5:00","6:00"]];
const NS=SLOTS.length,MAXD=10;
function fresh(){return{days:[],cars:[{id:1,tipo:"",marca:"",placa:"",instr:""}],nid:2,name:"",hist:[],off:{},book:{},free:{},sat:false}}
let DB={students:[],pagos:[],evals:[],certs:[],cfg:{escuela:"Autoescuela IMASEVI",sucursales:["Sede principal"],precio:0,dirGen:"",dirAcad:"",certLic:[],certInicio:{"2026":708}}};
let S=fresh();
let pend=0;
const wr=(tipo,id,data)=>{pend++;return Store.put(tipo,id,data).catch(e=>{setNote("No se pudo guardar: "+e.message);render()}).finally(()=>{pend--})};
const saveStu=s=>wr("student",s.id,s),savePago=p=>wr("pago",p.id,p),saveCfg=()=>wr("cfg","cfg",DB.cfg);
let tS=null,dirty=0;const saveSched=()=>{dirty=1;clearTimeout(tS);tS=setTimeout(()=>{dirty=0;wr("sched","sched",S)},300)};
async function load(){
  const rows=await Store.all();let sc=null,cf=null,ev=[];DB.students=[];DB.pagos=[];DB.certs=[];
  rows.forEach(r=>{if(r.tipo==="student")DB.students.push(r.data);else if(r.tipo==="pago")DB.pagos.push(r.data);else if(r.tipo==="sched")sc=r.data;else if(r.tipo==="cfg")cf=r.data;else if(r.tipo==="eval")ev.push(r.data);else if(r.tipo==="cert")DB.certs.push(r.data)});
  evErr="";
  if(REMOTE){try{ev=await EV.remoteAll()}catch(e){ev=[];evErr=e.message}}
  DB.evals=ev.sort((a,b)=>(a.creado<b.creado?1:-1));
  if(cf)DB.cfg=Object.assign(DB.cfg,cf);
  S=Object.assign(fresh(),sc||{});
}
const licList=()=>[...new Set(DB.students.map(s=>s.licencia).filter(Boolean))].sort();
const stuTs=s=>s.ts||parseInt(String(s.id).slice(2,10),36)||0;
const dipOf=id=>{const s=stuById(id);return s?s.dip:""};
function findAct(lab){const l=lab.trim().toLowerCase(),act=DB.students.filter(x=>x.estado==="Activo");return act.find(x=>stuLabel(x).toLowerCase()===l)||(m=>m.length===1?m[0]:null)(act.filter(x=>x.nombre.toLowerCase()===l||x.dip.toLowerCase()===l))}
function stuInfo(){const el=$("#sinfo");if(!el)return;const s=findAct($("#stu").value);el.innerHTML=s?`<div class="note" style="margin:0"><b>${esc(s.nombre)}</b><br>${esc(s.tipoDip)}: ${esc(s.dip)} · Licencia: ${esc(s.licencia)} · ${esc(s.sucursal)}<br>Saldo pendiente: <b class="${saldoDe(s)>0.004?"neg":""}">${money(saldoDe(s))}</b></div>`:""}
const stuById=id=>DB.students.find(s=>s.id===id);
const stuLabel=s=>s.nombre+" · "+s.dip;
const nm=(id,G)=>(G&&G.names&&G.names[id])||(stuById(id)?stuById(id).nombre:"(eliminado)");
const pagadoDe=id=>sum(DB.pagos.filter(p=>p.sid===id));
const saldoDe=s=>(+s.costo||0)-pagadoDe(s.id);

/* ---------- Feriados de Panamá (se calculan para cualquier año) ---------- */
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da,12)}
const HC={};
function hol(s){
  const y=+s.slice(0,4);
  if(!HC[y]){
    const m={},E=easter(y),D=(mo,da)=>new Date(y,mo-1,da,12),O=n=>new Date(E.getFullYear(),E.getMonth(),E.getDate()+n,12);
    const add=(d,n,h)=>{if(h===1&&d.getDay()===0)d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1,12);m[iso(d)]=[n,h]};
    add(D(1,1),"Año Nuevo",1);add(D(1,9),"Día de los Mártires",1);add(O(-48),"Lunes de Carnaval (tradicional, no obligatorio)",0);add(O(-47),"Martes de Carnaval",1);add(O(-2),"Viernes Santo",1);add(D(5,1),"Día del Trabajo",1);
    add(D(11,3),"Separación de Panamá de Colombia",1);add(D(11,4),"Día de la Bandera",1);add(D(11,5),"Consolidación de la Separación (Colón)",1);add(D(11,10),"Primer Grito de Independencia",1);add(D(11,28),"Independencia de España",1);
    add(D(12,8),"Día de la Madre",1);add(D(12,20),"Día de Duelo Nacional",1);add(D(12,25),"Navidad",1);HC[y]=m;
  }
  return HC[y][s];
}

/* ---------- Estado de pantalla ---------- */
let tab="panel",ht="horario",ct="cobros",cfgMode=false,modal=null,msg="",dlg=null,note="",nt,mode="rango",rs=null,calOpen=true,hs=null,hm="est",hstu=null;
let cm={y:new Date().getFullYear(),m:new Date().getMonth()};
let sf=null,ficha=null,zoom=null,pf=null,cSel="";
const F={q:"",fe:"Activo",fs:"",fl:""},rf={sid:"",gid:"",from:"",to:"",suc:""},xf={sid:"",gid:"",from:"",to:"",suc:""};
const OBJ={F,rf,xf};
function setNote(t){note=t;clearTimeout(nt);nt=setTimeout(()=>{note="";if(!modal&&!dlg&&!sf&&!document.activeElement.matches("input,select,textarea"))render()},6000)}
const TABS=[["panel","Panel"],["estudiantes","Estudiantes"],["contab","Contabilidad"],["horarios","Horarios"],["evaluacion","Evaluación práctica"],["diplomas","Diplomas"],["reportes","Reportes"],["usuarios","Usuarios"],["ajustes","Ajustes"]];
let evm=null,evSel=new Set(),evErr="";
const evF={q:"",estado:""};
OBJ.evF=evF;
/* ---------- Roles y permisos ---------- */
const ROLES={admin:"Administrador",captador:"Captador",academico:"Académico",cajero:"Cajero",pendiente:"Pendiente",inactivo:"Inactivo"};
const ACTIVOS=["admin","captador","academico","cajero"];
const TABR={panel:"*",estudiantes:"*",contab:"admin,cajero,captador",horarios:"admin,captador",evaluacion:"admin,captador,academico",diplomas:"admin,academico",reportes:"admin,captador,academico",usuarios:"admin",ajustes:"admin"};
const PERM={estEditar:"admin,captador",finanzas:"admin,cajero,captador",pagoEditar:"admin,cajero",evalGuardar:"admin,academico",diploma:"admin,academico",horarios:"admin,captador",admin:"admin"};
let ME={rol:"admin",nombre:"",email:""},USERS=[];
const can=k=>(PERM[k]||"").split(",").includes(ME.rol);
const tabOk=k=>k==="usuarios"?(REMOTE&&ME.rol==="admin"):(TABR[k]==="*"||TABR[k].split(",").includes(ME.rol));
const GUARD={},grp=(k,l)=>l.split(",").forEach(a=>{GUARD[a]=k});
grp("estEditar","newstu,editstu,sfsave,sfrm");
grp("horarios","agview,agall,agnone,agprev,agdl,ht,cal,cfgm,mode,mp,mn,day,clear,tog,daytog,allon,rmcol,open,saveclose,savesch,pdf,add,pick,free,freeall,archive,addcar,delcar,copycars,hopen,hback,hmode,hstu,hpdf,hpdfstu,hjall,hjnone,hjpdf");
grp("finanzas","paysave,payedit,paydel,xlsacc,cobros,acct");
grp("pagoEditar","payedit,paydel");
grp("evalGuardar","evsave,evpdf,evpdf1");
grp("diploma","cvall,cvnone,cvprev,cvdl,cvxls,cvxlsl,cvone,cvvoid,cvrm");
grp("admin","delstu,savecfg,wipe,bkup,rest,firmadef,hdel,hrestore,reset,userrol,userdel,userref");
GUARD.evdel=t=>can("evalGuardar")||(DB.evals.find(x=>x.id===t.dataset.id)||{}).estado==="pendiente";

/* ---------- Horarios: utilidades ---------- */
const lbl=i=>{const s=SLOTS[i];return s[0]+" – "+s[1]+(i===4?" m.":(i<5?" a. m.":" p. m."))};
const hIni=i=>SLOTS[i][0]+(i<5?" a. m.":" p. m.");
const hFin=i=>SLOTS[i][1]+(i<4?" a. m.":(i===4?" m.":" p. m."));
const dName=s=>dt(s).toLocaleDateString("es-PA",{weekday:"short"}).replace(".","");
const dNum=s=>dt(s).toLocaleDateString("es-PA",{day:"numeric",month:"short"}).replace(".","");
const kk=(d,i,c)=>d+"|"+i+"|"+c;
const hasBk=d=>Object.keys(S.book).some(k=>k.startsWith(d+"|")&&S.book[k]);
const active=(d,i,c,G)=>!(G||S).off[kk(d,i,c)];
const carFull=c=>[c.tipo,c.marca,c.placa].filter(Boolean).join(" · ")||"Sin datos";
function st(d,i){let A=0,O=0;S.cars.forEach(c=>{if(active(d,i,c.id)){A++;if(S.book[kk(d,i,c.id)])O++}});return{A,O}}
function dropKeys(m,f){Object.keys(m).forEach(k=>{if(f(k.split("|")))delete m[k]})}
const isHard=s=>{const h=hol(s);return(h&&h[1]===1)||!!S.free[s]};
const isOff=s=>isHard(s);
function addDay(s){if(S.days.includes(s))return true;if(S.days.length>=MAXD){setNote("Máximo "+MAXD+" días por término.");return false}S.days.push(s);S.days.sort();return true}
function rmDay(s){S.days=S.days.filter(x=>x!==s);dropKeys(S.book,a=>a[0]===s);dropKeys(S.off,a=>a[0]===s)}
function askRm(s,after){if(hasBk(s)){dlg={text:"El "+dNum(s)+" tiene estudiantes inscritos. Si lo quitas, se pierden esas inscripciones. ¿Continuar?",ok:()=>{rmDay(s);if(after)after();saveSched()}}}else{rmDay(s);if(after)after();saveSched()}}
function clickDay(s){
  if(mode==="libre"){
    if(S.free[s]){delete S.free[s];saveSched();return}
    if(S.days.includes(s)){askRm(s,()=>{S.free[s]="Día libre propio"});return}
    S.free[s]="Día libre propio";saveSched();return;
  }
  if(mode==="suelto"){if(S.days.includes(s))askRm(s);else{addDay(s);saveSched()}return}
  if(mode==="quitar"){
    if(rs===null){rs=s;setNote("Ahora toca el último día del rango que quieres quitar (o el mismo día para quitar solo uno).");return}
    const a=rs<s?rs:s,b=rs<s?s:rs;rs=null;note="";
    const del=S.days.filter(x=>x>=a&&x<=b);
    if(!del.length){setNote("No había días marcados en ese rango.");return}
    const run=()=>{del.forEach(rmDay);saveSched();setNote(del.length+(del.length===1?" día quitado ✓":" días quitados ✓"))};
    if(del.some(hasBk))dlg={text:"Algunos de esos días tienen estudiantes inscritos y se perderán sus inscripciones. ¿Quitar "+del.length+" días?",ok:run};else run();
    return;
  }
  if(rs===null&&S.days.includes(s)){askRm(s);return}
  if(rs===null){rs=s;setNote("Ahora toca la fecha final del rango (o la misma fecha para un solo día).");return}
  let a=rs<s?rs:s,b=rs<s?s:rs;rs=null;note="";
  let x=dt(a),skipped=[];
  while(iso(x)<=b){
    const k=iso(x),w=x.getDay();
    if(w!==0||a===b){
      if(isHard(k))skipped.push(dNum(k)+" ("+(hol(k)?hol(k)[0]:S.free[k])+")");
      else if(w!==6||S.sat||a===b){if(!addDay(k))break}
    }
    x.setDate(x.getDate()+1);
  }
  saveSched();
  setNote(skipped.length?"Omitidos por ser feriado o día libre: "+skipped.join("; ")+".":"Rango agregado ✓");
}
function groups(){return[{id:"cur",cur:true,name:S.name||"",days:S.days,cars:S.cars,off:S.off,book:S.book,names:null}].concat(S.hist.map(h=>Object.assign({},h,{id:String(h.id)})))}
const groupById=id=>groups().find(g=>g.id===id);
const gLabel=g=>(g.name||"Sin nombre")+(g.cur?" (actual)":"")+(g.days.length?" · "+fdl(g.days[0])+" a "+fdl(g.days[g.days.length-1]):"");

/* Filas del reporte de horarios: una por estudiante, grupo y vehículo */
function schedRows(f){
  const out=[];
  groups().forEach(G=>{
    if(f.gid&&G.id!==f.gid)return;
    const m={};
    Object.keys(G.book).forEach(k=>{
      const sid=G.book[k];if(!sid)return;const [d,i,c]=k.split("|");
      if(!G.days.includes(d)||(f.from&&d<f.from)||(f.to&&d>f.to)||(f.sid&&sid!==f.sid))return;
      const o=m[sid+"|"+c]||(m[sid+"|"+c]={sid,c:+c,dates:new Set(),slots:new Set()});o.dates.add(d);o.slots.add(+i);
    });
    Object.values(m).forEach(o=>{
      const s=stuById(o.sid);if(!s||(f.suc&&s.sucursal!==f.suc))return;
      const car=G.cars.find(x=>x.id===o.c)||{},ds=[...o.dates].sort(),sl=[...o.slots].sort((a,b)=>a-b);
      out.push({s,G,car,ini:ds[0],fin:ds[ds.length-1],hi:hIni(sl[0]),hf:hFin(sl[sl.length-1]),horas:sl.length,dias:ds.length});
    });
  });
  if(f.sid&&!out.length){const s=stuById(f.sid);if(s)out.push({s,G:null,car:{},ini:"",fin:"",hi:"",hf:"",horas:0,dias:0})}
  return out.sort((a,b)=>a.s.nombre.localeCompare(b.s.nombre,"es")||(a.ini<b.ini?-1:1));
}

/* ---------- Panel (dashboard) ---------- */
function barsHtml(items,fmt){const mx=Math.max(1,...items.map(i=>i.v));return items.length?items.map(i=>`<div class="brow"><span title="${esc(i.l)}">${esc(i.l)}</span><div class="track"><div class="fill" style="width:${Math.round(i.v/mx*100)}%"></div></div><b>${fmt?fmt(i.v):i.v}</b></div>`).join(""):`<p class="muted">Sin datos todavía.</p>`}
function countBy(arr,f){const m={};arr.forEach(x=>{const k=f(x)||"Sin dato";m[k]=(m[k]||0)+1});return Object.entries(m).map(([l,v])=>({l,v})).sort((a,b)=>b.v-a.v)}
function dashView(){
  const FIN=can("finanzas"),HOR=tabOk("horarios"),EVA=tabOk("evaluacion");
  const A=DB.students,act=A.filter(s=>s.estado==="Activo"),ym=today().slice(0,7);
  const mes=sum(DB.pagos.filter(p=>p.fecha.slice(0,7)===ym)),deb=A.filter(s=>saldoDe(s)>0.004).sort((a,b)=>saldoDe(b)-saldoDe(a));
  const porCobrar=deb.reduce((t,s)=>t+saldoDe(s),0);
  let Ao=0,Oo=0;S.days.forEach(d=>SLOTS.forEach((x,i)=>{if(x){const r=st(d,i);Ao+=r.A;Oo+=r.O}}));
  const booked=new Set(Object.values(S.book).filter(Boolean)),sinH=act.filter(s=>!booked.has(s.id));
  const meses=[];for(let k=5;k>=0;k--){const d=new Date(new Date().getFullYear(),new Date().getMonth()-k,1),key=d.getFullYear()+"-"+p2(d.getMonth()+1);meses.push({l:d.toLocaleDateString("es-PA",{month:"short",year:"2-digit"}).replace(".",""),v:sum(DB.pagos.filter(p=>p.fecha.slice(0,7)===key))})}
  const hoy=Object.keys(S.book).filter(k=>S.book[k]&&k.startsWith(today()+"|")).map(k=>{const [d,i,c]=k.split("|");return{i:+i,c:+c,sid:S.book[k]}}).sort((a,b)=>a.i-b.i);
  const pm=countBy(DB.pagos,p=>p.metodo).map(x=>({l:x.l,v:sum(DB.pagos.filter(p=>(p.metodo||"Sin dato")===x.l))})).sort((a,b)=>b.v-a.v);
  return `<div class="kpis">
  <div class="kpi"><span>Estudiantes activos</span><b>${act.length}</b></div>
  <div class="kpi"><span>Inscritos este mes</span><b>${A.filter(s=>(s.creado||"").slice(0,7)===ym).length}</b></div>
${FIN?`  <div class="kpi"><span>Cobrado este mes</span><b>${money(mes)}</b></div>`:""}
${FIN?`  <div class="kpi"><span>Cobrado en total</span><b>${money(sum(DB.pagos))}</b></div>`:""}
${FIN?`  <div class="kpi bad"><span>Por cobrar (${deb.length} alumnos)</span><b>${money(porCobrar)}</b></div>`:""}
${HOR?`  <div class="kpi"><span>Ocupación del horario actual</span><b>${Ao?Math.round(Oo/Ao*100):0}%</b><span>${Oo} de ${Ao} cupos</span></div>`:""}
${HOR?`  <div class="kpi ${sinH.length?"bad":""}"><span>Activos sin horario asignado</span><b>${sinH.length}</b></div>`:""}
${HOR?`  <div class="kpi"><span>Cupos libres del horario actual</span><b>${Ao-Oo}</b></div>`:""}
  ${EVA?`<div class="kpi ${DB.evals.some(e=>e.estado==="enviada")?"bad":""}"><span>Evaluaciones por guardar</span><b>${DB.evals.filter(e=>e.estado==="enviada").length}</b></div>
  <div class="kpi"><span>Evaluaciones aprobadas</span><b>${DB.evals.filter(e=>e.estado==="guardada"&&EvalCore.totals(e.respuesta.p).ok).length} / ${DB.evals.filter(e=>e.estado==="guardada").length}</b></div>`:""}</div>
  <div class="g2">
${HOR?`  <div class="panel"><h3>Clases de hoy</h3>${hoy.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Hora</th><th>Estudiante</th><th>Auto</th><th>Instructor</th></tr></thead><tbody>${hoy.map(h=>{const ci=S.cars.findIndex(c=>c.id===h.c),c=S.cars[ci]||{};return `<tr><td>${lbl(h.i)}</td><td>${esc(nm(h.sid))}</td><td>Auto ${ci+1}</td><td>${esc(c.instr||"Sin asignar")}</td></tr>`}).join("")}</tbody></table></div>`:`<p class="muted">No hay clases programadas para hoy.</p>`}</div>`:""}
${FIN?`  <div class="panel"><h3>Mayores saldos pendientes</h3>${deb.length?`<div class="wrap"><table class="tbl"><tbody>${deb.slice(0,6).map(s=>`<tr><td><button class="lnk" data-act="cobros" data-id="${s.id}">${esc(s.nombre)}</button></td><td class="n neg">${money(saldoDe(s))}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">Nadie tiene saldo pendiente.</p>`}</div>`:""}
${FIN?`  <div class="panel"><h3>Cobros de los últimos 6 meses</h3>${barsHtml(meses,money)}</div>`:""}
${FIN?`  <div class="panel"><h3>Cobros por método de pago</h3>${barsHtml(pm,money)}</div>`:""}
  <div class="panel"><h3>Estudiantes activos por licencia</h3>${barsHtml(countBy(act,s=>s.licencia))}</div>
  <div class="panel"><h3>Estudiantes activos por sucursal</h3>${barsHtml(countBy(act,s=>s.sucursal))}</div>
  </div>${HOR&&sinH.length?`<div class="panel"><h3>Activos sin horario (${sinH.length})</h3><p class="muted">${sinH.slice(0,25).map(s=>esc(s.nombre)).join(" · ")}${sinH.length>25?" …":""}</p></div>`:""}`;
}

/* ---------- Estudiantes ---------- */
function stuRows(){
  const q=F.q.trim().toLowerCase();
  return DB.students.filter(s=>(!q||s.nombre.toLowerCase().includes(q)||s.dip.toLowerCase().includes(q))&&(!F.fe||s.estado===F.fe)&&(!F.fs||s.sucursal===F.fs)&&(!F.fl||s.licencia===F.fl)).sort((a,b)=>a.nombre.localeCompare(b.nombre,"es"));
}
const estBadge=e=>`<span class="badge ${e==="Activo"?"":e==="Terminado"?"off":"bad"}">${esc(e)}</span>`;
function stuTable(){
  const r=stuRows(),FIN=can("finanzas");
  if(!r.length)return `<p style="padding:14px" class="muted">${DB.students.length?"Ningún estudiante coincide con la búsqueda.":"Todavía no hay estudiantes. Toca “Nuevo estudiante” para inscribir al primero."}</p>`;
  return `<table class="tbl"><thead><tr><th>Estudiante</th><th>Licencia</th><th>Sucursal</th>${FIN?`<th class="n">Costo</th><th class="n">Pagado</th><th class="n">Saldo</th>`:""}<th>Estado</th><th></th></tr></thead><tbody>`+r.map(s=>{const pg=pagadoDe(s.id),sd=(+s.costo||0)-pg;return `<tr><td><button class="lnk" data-act="ficha" data-id="${s.id}">${esc(s.nombre)}</button><br><span class="muted">${esc(s.tipoDip)}: ${esc(s.dip)}</span></td><td>${esc(s.licencia)}</td><td>${esc(s.sucursal)}</td>${FIN?`<td class="n">${money(s.costo)}</td><td class="n">${money(pg)}</td><td class="n ${sd>0.004?"neg":""}">${money(sd)}</td>`:""}<td>${estBadge(s.estado)}</td><td class="n">${FIN?`<button class="btn alt sm" data-act="cobros" data-id="${s.id}">Cobros</button> `:""}${can("estEditar")?`<button class="btn alt sm" data-act="editstu" data-id="${s.id}">Editar</button>`:""}</td></tr>`}).join("")+`</tbody></table>`;
}
const optHtml=(arr,sel,all)=>(all?`<option value="">${all}</option>`:"")+arr.map(x=>`<option ${x===sel?"selected":""}>${esc(x)}</option>`).join("");
function stuView(){
  return `<div class="bar"><label>Buscar<input id="q" data-o="F" data-k="q" value="${esc(F.q)}" placeholder="Nombre o D.I.P"></label>
  <label>Estado<select data-o="F" data-k="fe">${optHtml(["Activo","Terminado","Retirado"],F.fe,"Todos")}</select></label>
  <label>Sucursal<select data-o="F" data-k="fs">${optHtml(DB.cfg.sucursales,F.fs,"Todas")}</select></label>
  <label>Licencia<select data-o="F" data-k="fl">${optHtml(licList(),F.fl,"Todas")}</select></label>
  ${can("estEditar")?`<button class="btn" data-act="newstu" style="margin-left:auto">Nuevo estudiante</button>`:""}</div>
  <div class="wrap" id="stuTbl">${stuTable()}</div>`;
}
function stuForm(){
  const s=sf.d,ph=(k,t)=>`<div class="photo"><span class="lab">${t}</span><img class="pimg" alt="" id="pv_${k}" ${sf[k]?`src="${sf[k]}"`:(sf[k]===undefined&&s[k]?`data-img="${s[k]}"`:"")}><input type="file" id="ph_${k}" accept="image/*"><button class="btn alt sm" data-act="sfrm" data-w="${k}">Quitar foto</button></div>`;
  return `<div class="ov" data-act="sfbg"><div class="modal wide" role="dialog"><h2>${sf.id?"Editar estudiante":"Nuevo estudiante"}</h2>
  <div class="fgrid">
  <label class="full">Nombre completo *<input id="f_nombre" value="${esc(s.nombre)}" autocomplete="off"></label>
  <div class="full"><span class="lab">Documento de identificación personal (D.I.P) *</span><div class="rad"><label><input type="radio" name="f_tipo" value="Cédula" ${s.tipoDip!=="Pasaporte"?"checked":""}>Cédula</label><label><input type="radio" name="f_tipo" value="Pasaporte" ${s.tipoDip==="Pasaporte"?"checked":""}>Pasaporte</label></div></div>
  <label class="full"><span id="dipl">Número de ${s.tipoDip==="Pasaporte"?"pasaporte":"cédula"} (escríbelo manualmente) *</span><input id="f_dip" value="${esc(s.dip)}" placeholder="${s.tipoDip==="Pasaporte"?"Ej.: PA1234567":"Ej.: 8-123-4567"}" autocomplete="off"></label>
  <label>Tipo de licencia (escríbela: A, C, D, ACD...) *<input id="f_lic" list="dlic" value="${esc(s.licencia)}" placeholder="Ej.: A, C, D o ACD" autocomplete="off" style="text-transform:uppercase"></label><datalist id="dlic">${licList().map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  <label>Sucursal<select id="f_suc">${optHtml(DB.cfg.sucursales,s.sucursal)}</select></label>
  <label>Costo del curso (B/.)<input id="f_costo" type="number" min="0" step="0.01" value="${s.costo}"></label>
  <label>Estado<select id="f_est">${optHtml(["Activo","Terminado","Retirado"],s.estado)}</select></label>
  </div>
  <div class="photos">${ph("foto","Foto del alumno")}${ph("ced","Foto de la cédula o pasaporte")}</div>
  <div class="msg">${esc(sf.msg||"")}</div>
  <div class="add"><button class="btn alt" data-act="sfclose" style="flex:1">Cancelar</button><button class="btn" data-act="sfsave" style="flex:1">Guardar estudiante</button></div>
  ${sf.id?`<p style="margin:14px 0 0"><button class="lnk neg" data-act="delstu">Eliminar estudiante</button></p>`:""}</div></div>`;
}
function fichaView(){
  const s=stuById(ficha);if(!s){ficha=null;return ""}
  const pg=pagadoDe(s.id),sd=(+s.costo||0)-pg,rows=schedRows({sid:s.id});
  const im=(id,t)=>`<div class="photo"><span class="lab">${t}</span>${id?`<img class="pimg" alt="" data-img="${id}" data-act="zoom" data-id="${id}">`:`<span class="muted">Sin foto</span>`}</div>`;
  return `<div class="ov" data-act="fclose"><div class="modal wide" role="dialog"><h2>${esc(s.nombre)} ${estBadge(s.estado)}</h2>
  <p class="muted">${esc(s.tipoDip)}: ${esc(s.dip)} · Licencia: ${esc(s.licencia)} · Sucursal: ${esc(s.sucursal)} · Inscrito el ${fd(s.creado)}</p>
  ${can("finanzas")?`<div class="sum"><div><span>Costo del curso</span><b>${money(s.costo)}</b></div><div><span>Pagado</span><b>${money(pg)}</b></div><div><span>Saldo</span><b class="${sd>0.004?"neg":""}">${money(sd)}</b></div></div>`:""}
  <div class="photos">${im(s.foto,"Foto del alumno")}${im(s.ced,"Foto de la cédula o pasaporte")}</div>
  ${(()=>{if(!tabOk("evaluacion"))return "";const l=DB.evals.filter(e=>e.datos.sid===s.id&&e.estado==="guardada")[0];if(!l)return "";const T=EvalCore.totals(l.respuesta.p);return `<p style="margin:12px 0 0"><b>Evaluación práctica:</b> ${T.total} / 100 · <span class="badge ${T.ok?"":"bad"}">${T.ok?"Aprobado":"Reprobado"}</span> · ${fd(l.respuesta.fecha||l.datos.fecha)}</p>`})()}
  <h3 style="margin-top:16px">Horario</h3>
  ${rows.length&&rows[0].G?`<div class="wrap"><table class="tbl"><thead><tr><th>Grupo</th><th>Inicio</th><th>Final</th><th>Horario</th><th class="n">Horas</th><th class="n">Días</th><th>Instructor</th><th>Vehículo</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.G.name||"")}</td><td>${fd(r.ini)}</td><td>${fd(r.fin)}</td><td>${r.hi} a ${r.hf}</td><td class="n">${r.horas}</td><td class="n">${r.dias}</td><td>${esc(r.car.instr||"")}</td><td>${esc(carFull(r.car))}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">Todavía no tiene horario asignado. Asígnalo en la pestaña Horarios.</p>`}
  <div class="add" style="flex-wrap:wrap">${can("finanzas")?`<button class="btn" data-act="cobros" data-id="${s.id}">Cobros</button><button class="btn alt" data-act="acct" data-id="${s.id}">Estado de cuenta</button>`:""}${tabOk("reportes")?`<button class="btn alt" data-act="xlsstu" data-id="${s.id}">Excel del alumno</button>`:""}<button class="btn alt" data-act="pdfhoja" data-id="${s.id}">Horario (PDF)</button>${can("estEditar")?`<button class="btn alt" data-act="editstu" data-id="${s.id}">Editar</button>`:""}<button class="btn alt" data-act="fclose" style="margin-left:auto">Cerrar</button></div></div></div>`;
}

/* ---------- Contabilidad ---------- */
function contView(){
  return `<div class="subtabs">${[["cobros","Cobros por estudiante"],["informe","Informe contable"]].map(([k,t])=>`<button class="${ct===k?"on":""}" data-act="ct" data-k="${k}">${t}</button>`).join("")}</div>`+(ct==="cobros"?cobrosView():informeView());
}
function cobrosView(){
  const s=cSel?stuById(cSel):null;
  let h=`<div class="bar"><label>Estudiante<input id="cpick" list="dls" style="min-width:300px" placeholder="Escribe el nombre o el D.I.P y elígelo" value="${s?esc(stuLabel(s)):""}" autocomplete="off"></label><datalist id="dls">${DB.students.map(x=>`<option value="${esc(stuLabel(x))}">`).join("")}</datalist><span class="okmsg">${esc(note)}</span></div>`;
  if(!s)return h+`<div class="panel"><p class="muted" style="margin:0">Elige un estudiante para ver su cuenta y registrar pagos.</p></div>`;
  const pays=DB.pagos.filter(p=>p.sid===s.id).sort((a,b)=>a.fecha<b.fecha?-1:1),pg=sum(pays),sd=(+s.costo||0)-pg,P=pf||{fecha:today(),monto:"",metodo:"Efectivo",tipo:"auto",ref:"",nota:""};
  h+=`<div class="panel"><h2>${esc(s.nombre)} ${estBadge(s.estado)}</h2><p class="muted" style="margin:0">${esc(s.tipoDip)}: ${esc(s.dip)} · ${esc(s.licencia)} · ${esc(s.sucursal)}</p>
  <div class="sum"><div><span>Costo del curso</span><b>${money(s.costo)}</b></div><div><span>Pagado</span><b>${money(pg)}</b></div><div><span>Saldo</span><b class="${sd>0.004?"neg":""}">${money(sd)}</b></div><div><span>Situación</span><b>${sd<=0.004?"Cancelado":"Pendiente"}</b></div></div></div>
  <div class="panel"><h3>${pf&&pf.id?"Editar pago":"Registrar pago"}</h3><div class="fields">
  <label>Fecha<input type="date" id="p_fecha" value="${P.fecha}"></label>
  <label>Monto (B/.)<input type="number" id="p_monto" min="0" step="0.01" value="${P.monto}" placeholder="${sd>0?sd.toFixed(2):"0.00"}"></label>
  <label>Forma de pago<select id="p_metodo">${optHtml(METODOS,P.metodo)}</select></label>
  <label>Tipo<select id="p_tipo"><option value="auto" ${P.tipo==="auto"?"selected":""}>Automático (según el saldo)</option><option ${P.tipo==="Abono"?"selected":""}>Abono</option><option ${P.tipo==="Cancelación"?"selected":""}>Cancelación</option></select></label>
  <label>Referencia o recibo No.<input id="p_ref" value="${esc(P.ref)}"></label>
  <label>Observación<input id="p_nota" value="${esc(P.nota)}"></label></div>
  <div class="msg">${esc(pf&&pf.msg||"")}</div>
  <button class="btn" data-act="paysave">Guardar pago</button> ${pf&&pf.id?`<button class="btn alt" data-act="paycancel">Cancelar edición</button>`:""}
  <p class="hint" style="margin:10px 0 0">“Abono” es un pago parcial. “Cancelación” es el pago que deja el saldo en cero. En automático, la app lo decide por ti. Queda registrado quién cobró y a qué hora.</p></div>
  <div class="panel"><h3>Pagos registrados</h3>${pays.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Fecha</th><th class="n">Monto</th><th>Forma de pago</th><th>Tipo</th><th>Referencia</th><th>Observación</th><th>Cobrado por · fecha y hora</th><th></th></tr></thead><tbody>${pays.map(p=>`<tr><td>${fd(p.fecha)}</td><td class="n">${money(p.monto)}</td><td>${esc(p.metodo)}</td><td><span class="badge ${p.tipo==="Cancelación"?"":"off"}">${esc(p.tipo)}</span></td><td>${esc(p.ref)}</td><td>${esc(p.nota)}</td><td><b>${esc(p.por||"—")}</b><br><span class="muted">${fdt(p.en)||"sin registro"}</span>${p.editadoPor?`<br><span class="muted">Corregido por ${esc(p.editadoPor)} · ${fdt(p.editadoEn)}</span>`:""}</td><td class="n">${can("pagoEditar")?`<button class="btn alt sm" data-act="payedit" data-id="${p.id}">Editar</button> <button class="btn alt sm" data-act="paydel" data-id="${p.id}">Eliminar</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">Todavía no hay pagos registrados.</p>`}</div>`;
  return h;
}
function accRows(f){
  let ss=DB.students.slice();
  if(f.sid)ss=ss.filter(s=>s.id===f.sid);
  if(f.suc)ss=ss.filter(s=>s.sucursal===f.suc);
  if(f.gid){const g=groupById(f.gid),ids=new Set(g?Object.values(g.book).filter(Boolean):[]);ss=ss.filter(s=>ids.has(s.id))}
  const inR=p=>(!f.from||p.fecha>=f.from)&&(!f.to||p.fecha<=f.to);
  return ss.sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).map(s=>{const all=DB.pagos.filter(p=>p.sid===s.id),pr=all.filter(inR).sort((a,b)=>a.fecha<b.fecha?-1:1);return{s,costo:+s.costo||0,pagR:sum(pr),pagT:sum(all),saldo:(+s.costo||0)-sum(all),pagos:pr}});
}
function filtroTxt(f){const g=f.gid?groupById(f.gid):null,s=f.sid?stuById(f.sid):null;return["Alumno: "+(s?s.nombre:"todos"),"Grupo: "+(g?g.name||"sin nombre":"todos"),"Pagos del "+(f.from?fd(f.from):"inicio")+" al "+(f.to?fd(f.to):"hoy"),f.suc?"Sucursal: "+f.suc:""].filter(Boolean).join(" · ")}
function filtrosHtml(o,f){
  return `<label>Alumno<select data-o="${o}" data-k="sid"><option value="">Todos los alumnos</option>${DB.students.slice().sort((a,b)=>a.nombre.localeCompare(b.nombre,"es")).map(s=>`<option value="${s.id}" ${f.sid===s.id?"selected":""}>${esc(s.nombre)}</option>`).join("")}</select></label>
  <label>Grupo<select data-o="${o}" data-k="gid"><option value="">Todos los grupos</option>${groups().map(g=>`<option value="${g.id}" ${f.gid===g.id?"selected":""}>${esc(gLabel(g))}</option>`).join("")}</select></label>
  <label>Desde<input type="date" data-o="${o}" data-k="from" value="${f.from}"></label><label>Hasta<input type="date" data-o="${o}" data-k="to" value="${f.to}"></label>
  <label>Sucursal<select data-o="${o}" data-k="suc">${optHtml(DB.cfg.sucursales,f.suc,"Todas")}</select></label>
  <button class="btn alt" data-act="usegrp" data-o="${o}">Usar fechas del grupo</button><button class="btn alt" data-act="clrf" data-o="${o}">Limpiar</button>`;
}
function informeView(){
  const rows=accRows(rf),T=rows.reduce((t,r)=>({c:t.c+r.costo,r:t.r+r.pagR,p:t.p+r.pagT,s:t.s+r.saldo}),{c:0,r:0,p:0,s:0});
  const pays=[];rows.forEach(r=>r.pagos.forEach(p=>pays.push({p,s:r.s})));pays.sort((a,b)=>a.p.fecha<b.p.fecha?-1:1);
  return `<div class="bar noprint">${filtrosHtml("rf",rf)}</div><p class="hint noprint">“Desde” y “Hasta” filtran la fecha de los pagos. Si eliges un grupo, solo aparecen los alumnos inscritos en ese grupo.</p><div class="bar noprint"><button class="btn" data-act="xlsacc">Descargar Excel</button><button class="btn alt" data-act="print">Imprimir / guardar como PDF</button><span class="okmsg">${esc(note)}</span></div>
  <div class="panel"><h2>Informe contable</h2><p class="muted">${esc(filtroTxt(rf))} · Emitido el ${fd(today())}</p>
  ${rows.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Estudiante</th><th>D.I.P</th><th class="n">Costo</th><th class="n">Pagado en el período</th><th class="n">Pagado total</th><th class="n">Saldo</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.s.nombre)}</td><td>${esc(r.s.dip)}</td><td class="n">${money(r.costo)}</td><td class="n">${money(r.pagR)}</td><td class="n">${money(r.pagT)}</td><td class="n ${r.saldo>0.004?"neg":""}">${money(r.saldo)}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="2">Totales (${rows.length} alumnos)</td><td class="n">${money(T.c)}</td><td class="n">${money(T.r)}</td><td class="n">${money(T.p)}</td><td class="n">${money(T.s)}</td></tr></tfoot></table></div>
  <h3 style="margin-top:18px">Detalle de pagos del período (${pays.length})</h3>${pays.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Estudiante</th><th class="n">Monto</th><th>Forma de pago</th><th>Tipo</th><th>Referencia</th><th>Cobrado por</th><th>Fecha y hora del registro</th></tr></thead><tbody>${pays.map(x=>`<tr><td>${fd(x.p.fecha)}</td><td>${esc(x.s.nombre)}</td><td class="n">${money(x.p.monto)}</td><td>${esc(x.p.metodo)}</td><td>${esc(x.p.tipo)}</td><td>${esc(x.p.ref)}</td><td>${esc(x.p.por||"—")}</td><td>${fdt(x.p.en)||"—"}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">No hay pagos en ese período.</p>`}`:`<p class="muted">No hay estudiantes con esos filtros.</p>`}</div>`;
}

/* ---------- Reportes (Excel) ---------- */
function repView(){
  const rows=schedRows(xf);
  return `<div class="panel"><h2>Excel de estudiantes y horarios</h2><p class="hint">Elige un alumno, un grupo o un rango de fechas de clases. El Excel trae las mismas columnas que ves abajo. “No. Horas” es la cantidad de horarios distintos en que está inscrito, y “Cantidad de Días” son los días distintos que asistirá.</p>
  <div class="bar">${filtrosHtml("xf",xf)}</div><div class="bar"><button class="btn" data-act="xlshor">Descargar Excel (${rows.length} filas)</button><span class="okmsg">${esc(note)}</span></div>
  ${rows.length?`<div class="wrap"><table class="tbl"><thead><tr><th>NOMBRE COMPLETO</th><th>D.I.P</th><th>TIPO DE LICENCIA</th><th>Fecha de Inicio</th><th>Fecha Final</th><th>H-Inicio</th><th>H-Final</th><th class="n">No. Horas</th><th class="n">Cantidad de Días</th><th>Instructor</th><th>Vehículo</th><th>Placa</th><th>Marca</th><th>Sucursal</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.s.nombre)}</td><td>${esc(r.s.dip)}</td><td>${esc(r.s.licencia)}</td><td>${fd(r.ini)}</td><td>${fd(r.fin)}</td><td>${r.hi}</td><td>${r.hf}</td><td class="n">${r.horas}</td><td class="n">${r.dias}</td><td>${esc(r.car.instr||"")}</td><td>${esc(r.car.tipo||"")}</td><td>${esc(r.car.placa||"")}</td><td>${esc(r.car.marca||"")}</td><td>${esc(r.s.sucursal)}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">No hay estudiantes con horario en esos filtros.</p>`}</div>`;
}
async function xlsSave(sheets,fn){
  if(!window.XLSX){setNote("No se pudo cargar el generador de Excel. Revisa la conexión a internet.");return}
  const wb=XLSX.utils.book_new();
  sheets.forEach(([n,d])=>{const ws=XLSX.utils.aoa_to_sheet(d);ws["!cols"]=d[0].map((_,k)=>({wch:Math.min(42,Math.max(10,...d.map(r=>String(r[k]==null?"":r[k]).length))+2)}));XLSX.utils.book_append_sheet(wb,ws,n)});
  const buf=XLSX.write(wb,{bookType:"xlsx",type:"array"});
  const ok=await saveFile(new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),fn+"-"+today()+".xlsx");
  setNote(ok?"Excel listo ✓":"Descarga cancelada.");
}
async function xlsHor(f){await xlsHorRows(schedRows(f),"Horarios","estudiantes-horarios")}
async function xlsHorRows(rows,hoja,archivo){
  if(!rows.length){setNote("No hay datos para exportar con esos filtros.");return}
  const H=["NOMBRE COMPLETO","D.I.P","TIPO DE LICENCIA","Fecha de Inicio","Fecha Final","H-Inicio","H-Final","No. Horas","Cantidad de Días","Instructor","Vehículo","Placa","Marca","Sucursal"];
  await xlsSave([[hoja,[H].concat(rows.map(r=>[r.s.nombre,r.s.dip,r.s.licencia,fd(r.ini),fd(r.fin),r.hi,r.hf,r.horas,r.dias,r.car.instr||"",r.car.tipo||"",r.car.placa||"",r.car.marca||"",r.s.sucursal||""]))]],archivo);
}
async function xlsAcc(f){
  const rows=accRows(f);if(!rows.length){setNote("No hay datos para exportar con esos filtros.");return}
  const R=[["Alumno","D.I.P","Sucursal","Costo del curso","Pagado en el período","Pagado total","Saldo"]].concat(rows.map(r=>[r.s.nombre,r.s.dip,r.s.sucursal,r.costo,r.pagR,r.pagT,r.saldo]));
  R.push(["TOTALES","","",rows.reduce((t,r)=>t+r.costo,0),rows.reduce((t,r)=>t+r.pagR,0),rows.reduce((t,r)=>t+r.pagT,0),rows.reduce((t,r)=>t+r.saldo,0)]);
  const P=[["Fecha","Alumno","D.I.P","Monto","Forma de pago","Tipo","Referencia","Observación","Cobrado por","Fecha y hora del registro"]];
  rows.forEach(r=>r.pagos.forEach(p=>P.push([fd(p.fecha),r.s.nombre,r.s.dip,+p.monto,p.metodo,p.tipo,p.ref||"",p.nota||"",p.por||"",fdt(p.en)])));
  await xlsSave([["Resumen",R],["Pagos",P]],"informe-contable");
}

/* ---------- Ajustes ---------- */
function setView(){
  return `<div class="stickyset"><div><b>Ajustes</b><br><span id="ajst" class="muted">${note?"":"Los datos de la escuela, los firmantes y la tabla de licencias se guardan juntos con este botón."}</span><span class="okmsg" style="padding:0">${esc(note)}</span></div><button class="btn" data-act="savecfg">Guardar todos los ajustes</button></div>
  <div class="panel"><h2>Datos de la escuela</h2><div class="fields">
  <label>Nombre de la escuela (sale en los PDF)<input id="a_escuela" data-aj value="${esc(DB.cfg.escuela||"")}"></label>
  <label>Sucursales (una por línea)<textarea id="a_suc" data-aj rows="4">${esc(DB.cfg.sucursales.join("\n"))}</textarea></label>
  <label>Costo del curso por defecto (B/.)<input id="a_precio" data-aj type="number" min="0" step="0.01" value="${DB.cfg.precio}"></label></div>
  </div>
  <div class="panel"><h2>Diplomas</h2><div class="fields"><label>Nombre del Director General<input id="a_dg" data-aj value="${esc(DB.cfg.dirGen||"")}"></label><label>Nombre de la Directora Académica<input id="a_da" data-aj value="${esc(DB.cfg.dirAcad||"")}"></label></div>
  <label class="lab">Datos del diploma por tipo de licencia (una línea por licencia: LICENCIA | HORAS | ARTÍCULO | NUMERAL)<textarea id="a_clic" data-aj rows="4" placeholder="A | 40 | 20 | 1">${esc((DB.cfg.certLic||[]).map(x=>[x.lic,x.horas,x.art,x.numeral].join(" | ")).join("\n"))}</textarea></label>
  <label class="lab" style="margin-top:6px">Numeración de los diplomas: primer número de cada año (una línea por año: AÑO | NÚMERO)<textarea id="a_cini" data-aj rows="2" placeholder="2026 | 708">${esc(Object.keys(DB.cfg.certInicio||{}).sort().map(y=>y+" | "+DB.cfg.certInicio[y]).join("\n"))}</textarea></label>
  <p class="hint" style="margin:6px 0 10px">Los años que no estén en la lista empiezan en 1. Con <b>2026 | 708</b>, el primer diploma de 2026 será el 708-2026, el siguiente el 709-2026, y así.</p>
  <p class="hint" style="margin:6px 0 10px">Ejemplo de licencia: <b>ACD | 40 | 12 | 3</b>. Son los datos de la Ley No. 146 que lleva cada licencia. Si una licencia no está aquí, los escribes a mano al generar el diploma.</p>
  <div class="fields">${[1,2].map(n=>`<div><span class="lab">Firma ${n===1?"del Director General":"de la Directora Académica"}</span><img style="height:54px;background:#fff;border:1px solid var(--line);border-radius:6px;padding:2px" alt="" ${DB.cfg["firma"+n]?`data-img="cfg_firma${n}"`:`src="${window.CERT_ASSETS?CERT_ASSETS["firma"+n]:""}"`}><br><input type="file" id="fg${n}" accept="image/*" style="margin-top:6px;max-width:100%"> ${DB.cfg["firma"+n]?`<button class="btn alt sm" data-act="firmadef" data-n="${n}">Usar la firma de la plantilla</button>`:""}</div>`).join("")}</div>
  <p class="hint" style="margin:6px 0 0">Si cambias el nombre de un director, sube también su firma (mejor en PNG con fondo transparente). Los nombres y la tabla se guardan con el botón “Guardar todos los ajustes” de arriba; las firmas se guardan en cuanto las subes.</p></div>
  <div class="panel"><h2>Respaldo</h2><div class="bar" style="margin-bottom:8px"><button class="btn" data-act="bkup">Guardar respaldo</button><button class="btn alt" data-act="rest">Restaurar respaldo</button></div><input type="file" id="rest" accept=".json,application/json" hidden>
  <details><summary style="cursor:pointer;font-weight:600">¿Para qué sirve?</summary><p class="hint" style="margin:8px 0 0"><b>Guardar respaldo</b> crea un archivo con todo: estudiantes con sus fotos, pagos, horarios e historial. Hazlo cada semana y guárdalo en una carpeta segura. <b>Restaurar respaldo</b> carga ese archivo si se pierde información o cambias de computadora. Ojo: reemplaza todo lo que haya.</p></details></div>
  <div class="panel"><h2>Dejar la plataforma limpia</h2><p class="hint">Úsalo cuando terminen las pruebas y vayas a empezar a trabajar de verdad. Borra TODOS los estudiantes, fotos, pagos, horarios, vehículos, evaluaciones, diplomas (la numeración vuelve a empezar) e historial. Conserva los Ajustes (nombre de la escuela, sucursales y costo). No se puede deshacer; si quieres guardar algo, haz antes un respaldo.</p><button class="btn bad" data-act="wipe">Borrar todos los datos de prueba</button></div>
  <div class="panel"><h2>Estado del sistema</h2><p class="muted" style="margin:0">${REMOTE?"Datos compartidos: todas las personas con usuario ven la misma información. La pantalla se actualiza sola cada 30 segundos.":"Modo local: los datos están solo en este navegador. Para compartirlos entre varias personas, sigue la guía del archivo README (paso 1)."}</p>${REMOTE?`<p><button class="btn alt" data-act="refresh">Actualizar ahora</button></p>`:""}</div>`;
}

/* ---------- Horarios ---------- */
function horView(){
  return `<div class="subtabs">${[["horario","Horario"],["hojas","Horario por estudiante (PDF)"],["agenda","Agenda del instructor práctico"],["vehiculos","Vehículos e instructores"],["historial","Historial de grupos"]].map(([k,t])=>`<button class="${ht===k?"on":""}" data-act="ht" data-k="${k}">${t}</button>`).join("")}</div>`+(ht==="horario"?gridView():ht==="hojas"?hojasView():ht==="agenda"?agendaView():ht==="vehiculos"?carsView():histView());
}
function monthView(y,m){
  const start=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate();
  let h=`<div class="mon"><h3>${MESES[m]} ${y}</h3><div class="cal">`+["L","M","M","J","V","S","D"].map(x=>`<b>${x}</b>`).join("");
  for(let i=0;i<start;i++)h+="<i></i>";
  for(let k=1;k<=n;k++){
    const s=iso(new Date(y,m,k)),w=dt(s).getDay(),H=hol(s),off=isOff(s)&&!S.days.includes(s)&&!(mode==="libre"&&S.free[s]);
    const c=(S.days.includes(s)?"sel ":"")+(H?(H[1]?"hol ":"soft "):"")+(S.free[s]?"hol ":"")+(w===6?"sat ":"")+(rs===s?"rs ":"")+(s===today()?"hoy ":"");
    h+=`<button class="${c}" ${off?"disabled":""} data-act="day" data-day="${s}" title="${esc(s===today()?"HOY"+(H?" · "+H[0]:""):(H?H[0]:(S.free[s]||"")))}">${k}</button>`;
  }
  return h+`</div></div>`;
}
function calView(){
  const n=cm.m===11?{y:cm.y+1,m:0}:{y:cm.y,m:cm.m+1},a=cm.m===0?{y:cm.y-1,m:11}:{y:cm.y,m:cm.m-1};
  const seg=[["rango","Rango de fechas"],["suelto","Días sueltos"],["quitar","Quitar días"],["libre","Marcar día libre"]].map(([k,t])=>`<button class="${mode===k?"on":""}" data-act="mode" data-m="${k}">${t}</button>`).join("");
  const hint={rango:"Toca la primera y la última fecha: se marcan los días de lunes a viernes, sin feriados. Para corregir, toca un día marcado y se quita, o usa “Quitar días” para borrar un rango.",quitar:"Toca el primer y el último día que quieres quitar (o el mismo día para quitar solo uno). Si tienen estudiantes inscritos, te pedirá confirmar.",suelto:"Toca cada fecha para marcarla o quitarla. Aquí puedes elegir sábados y domingos.",libre:"Toca una fecha para marcarla como día libre propio (por ejemplo, un feriado local). Toca de nuevo para quitarla."}[mode];
  return `<div class="panel"><div class="bar" style="margin-bottom:0"><div class="seg">${seg}</div>
  <label style="flex-direction:row;align-items:center;gap:6px;color:var(--ink)"><input type="checkbox" id="sat" ${S.sat?"checked":""}>Incluir sábados al elegir un rango</label>
  <button class="btn alt" data-act="mp" aria-label="Mes anterior">‹</button><button class="btn alt" data-act="mn" aria-label="Mes siguiente">›</button>
  <button class="btn alt" data-act="clear">Quitar todas las fechas</button></div>
  <p class="hint" style="margin:10px 0 0">${hint} Puedes elegir también días que ya pasaron (por ejemplo, para matrículas tardías); el día de hoy aparece resaltado. Los feriados de Panamá están bloqueados; los feriados se calculan solos, pero si el Gobierno decreta un día libre adicional, márcalo con “Marcar día libre”.</p>
  <div class="mons">${monthView(a.y,a.m)}${monthView(cm.y,cm.m)}${monthView(n.y,n.m)}</div>
  <div class="legend" style="margin:10px 0 0"><span><i style="border:2px solid #e0a800;background:transparent"></i>Hoy</span><span><i style="background:var(--dk)"></i>Seleccionado</span><span><i style="background:var(--off)"></i>Feriado o día libre</span><span><i style="outline:2px dotted var(--ok);outline-offset:-2px"></i>Lunes de Carnaval (no obligatorio)</span></div></div>`;
}
function gridView(){
  let h=`<div class="bar"><label>Nombre del grupo<input type="text" data-gname value="${esc(S.name)}" placeholder="Ej.: Grupo 1 - diciembre"></label><button class="btn ${calOpen?"":"alt"}" data-act="cal">${calOpen?"Ocultar calendario":"Elegir fechas"}</button>
  <button class="btn ${cfgMode?"":"alt"}" data-act="cfgm">${cfgMode?"Terminar configuración":"Disponibilidad de autos"}</button>
  <button class="btn" data-act="savesch">Guardar horario</button><button class="btn" data-act="pdf">Imprimir horario (PDF)</button><span class="okmsg">${esc(note)}</span>
  <div class="legend"><span><i style="background:var(--okbg)"></i>Con cupo</span><span><i style="background:var(--dk)"></i>Lleno</span><span><i style="background:var(--off)"></i>Inactivo</span></div></div>`;
  if(calOpen)h+=calView();
  if(!S.days.length)return h+`<div class="panel"><p class="muted" style="margin:0">Todavía no hay fechas. Elige en el calendario el rango de días del término (se recomiendan 8 días).</p></div>`;
  if(cfgMode)h+=`<div class="bar"><p class="hint" style="margin:0;flex:1">Toca el número de cada auto para activarlo o desactivarlo en esa hora (por ejemplo, si el instructor no puede). Un auto desactivado no recibe estudiantes. Los números corresponden a los autos de la pestaña Vehículos.</p><button class="btn alt" data-act="allon">Activar todos</button></div>`;
  h+=`<div class="wrap"><table class="sch"><thead><tr><th class="hr" style="background:var(--road);color:var(--road-ink)">Hora</th>`;
  S.days.forEach(d=>{h+=`<th>${dName(d)}<small>${dNum(d)}</small>${cfgMode?`<div class="dayset"><button data-act="daytog" data-d="${d}">Alternar día</button> <button data-act="rmcol" data-d="${d}">Quitar día</button></div>`:""}</th>`});
  h+=`</tr></thead><tbody>`;
  for(let s=0;s<NS;s++){
    if(!SLOTS[s]){h+=`<tr class="lunch"><th colspan="${S.days.length+1}">12:00 – 1:00 p. m. · Almuerzo, sin clases</th></tr>`;continue}
    h+=`<tr><th class="hr">${lbl(s)}</th>`;
    S.days.forEach(d=>{
      if(cfgMode){h+=`<td><div class="chips">${S.cars.map((c,n)=>`<button class="chip ${active(d,s,c.id)?"on":""}" data-act="tog" data-d="${d}" data-i="${s}" data-c="${c.id}" title="${esc(carFull(c))}">${n+1}</button>`).join("")}</div></td>`;return}
      const {A,O}=st(d,s);
      if(A===0){h+=`<td><div class="cell off">Inactivo</div></td>`;return}
      const full=O>=A;
      h+=`<td><button class="cell ${full?"full":(O?"":"empty")}" data-act="open" data-d="${d}" data-i="${s}"><b>${O}/${A}</b><span>${full?"Lleno":(A-O)+(A-O===1?" cupo":" cupos")}</span></button></td>`;
    });
    h+=`</tr>`;
  }
  return h+`</tbody></table></div>${grpTable()}
  <p class="hint" style="margin-top:12px">Toca un horario para inscribir estudiantes (deben estar registrados en la pestaña Estudiantes) o liberar un cupo. Cada auto atiende un estudiante por hora.</p>
  <div class="bar" style="margin-top:20px"><button class="btn" data-act="archive">Archivar grupo y empezar uno nuevo</button>${can("admin")?`<button class="btn alt" data-act="reset">Borrar sin archivar</button>`:""}<span class="hint" style="margin:0">El grupo se va llenando poco a poco; usa “Guardar horario” cuando quieras. Archiva solo cuando el grupo termine: los vehículos e instructores pertenecen a cada grupo y el nuevo grupo empieza en blanco.</span></div>`;
}
function grpTable(){
  const rows=schedRows({gid:"cur"});
  return `<div class="panel" style="margin-top:14px"><h3>Estudiantes de este grupo (${rows.length})</h3>`+(rows.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Nombre completo</th><th>D.I.P</th><th>Licencia</th><th>Sucursal</th><th>Inicio</th><th>Final</th><th>Horario</th><th class="n">Horas</th><th class="n">Días</th><th>Instructor</th><th>Vehículo</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.s.nombre)}</td><td>${esc(r.s.dip)}</td><td>${esc(r.s.licencia)}</td><td>${esc(r.s.sucursal)}</td><td>${fd(r.ini)}</td><td>${fd(r.fin)}</td><td>${r.hi} a ${r.hf}</td><td class="n">${r.horas}</td><td class="n">${r.dias}</td><td>${esc(r.car.instr||"")}</td><td>${esc(carFull(r.car))}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted" style="margin:0">Cuando inscribas estudiantes, aparecerán aquí con los datos tomados de la pestaña Estudiantes.</p>`)+`</div>`;
}
function carsView(){
  let h=`<div class="panel"><p class="hint">Estos vehículos e instructores valen solo para el grupo actual. Cada auto atiende un estudiante por hora y se imprime en su propia página. Al archivar el grupo, el siguiente empieza en blanco.</p>${S.hist.length&&!Object.values(S.book).some(Boolean)?`<p><button class="btn alt" data-act="copycars">Copiar vehículos e instructores del último grupo archivado</button></p>`:""}`;
  S.cars.forEach((c,n)=>{
    h+=`<div class="carbox"><h3>Auto ${n+1}</h3><div class="fields">`+[["tipo","Tipo (sedán, pickup...)"],["marca","Marca"],["placa","Placa"],["instr","Instructor"]].map(([f,pl])=>`<label>${pl}<input type="text" data-car="${c.id}" data-f="${f}" value="${esc(c[f])}"></label>`).join("")+`</div><button class="btn alt" data-act="delcar" data-c="${c.id}">Quitar vehículo</button></div>`;
  });
  return h+`<button class="btn" data-act="addcar">Agregar vehículo</button></div>`;
}
function modalView(){
  const {d,i}=modal,booked=new Set(Object.values(S.book).filter(Boolean)),free=S.cars.filter(c=>active(d,i,c.id)&&!S.book[kk(d,i,c.id)]),act=DB.students.filter(s=>s.estado==="Activo");
  const rows=S.cars.map((c,n)=>{const a=active(d,i,c.id),sid=S.book[kk(d,i,c.id)];
    return `<div class="row"><div><b>Auto ${n+1}</b> <span class="muted">${esc(carFull(c))}${c.instr?" · Instructor: "+esc(c.instr):""}</span><br>${!a?"<em>No disponible</em>":sid?esc(nm(sid))+' <span class="muted">· '+esc(dipOf(sid))+"</span>":'<span style="color:var(--ok)">Libre</span>'}</div>${sid?`<div class="rb"><button class="btn alt sm" data-act="free" data-c="${c.id}">Liberar</button>${S.days.length>1?`<button class="btn alt sm" data-act="freeall" data-c="${c.id}">Liberar todos los días</button>`:""}</div>`:""}</div>`}).join("");
  const form=free.length?`<div class="add2"><label>Auto<select id="car">${free.map(c=>`<option value="${c.id}">Auto ${S.cars.indexOf(c)+1} · ${esc(carFull(c))}${c.instr?" · "+esc(c.instr):""}</option>`).join("")}</select></label>
  <label>Estudiante (nombre completo o cédula)<input id="stu" placeholder="Toca uno de la lista o escribe para buscar" autocomplete="off"></label><div class="slist" id="slist">${act.length?act.slice().sort((a,b)=>stuTs(b)-stuTs(a)).map(s=>`<button type="button" class="sitem" data-act="pick" data-id="${s.id}" data-q="${esc((s.nombre+" "+s.dip).toLowerCase())}"><span><b>${esc(s.nombre)}</b><br><span class="muted">${esc(s.tipoDip)}: ${esc(s.dip)} · ${esc(s.licencia)}</span></span>${booked.has(s.id)?"":`<span class="badge">Sin horario</span>`}</button>`).join(""):`<p class="muted" style="padding:10px;margin:0">No hay estudiantes activos. Regístralos en la pestaña Estudiantes.</p>`}</div><span class="muted" style="margin-top:-6px">Lista de más reciente a más antiguo.</span><div id="sinfo"></div>
  ${S.days.length>1?`<div style="display:flex;flex-direction:column;gap:6px"><label class="radio"><input type="radio" name="alc" value="all" checked>Todos los días del horario (${S.days.length} días, misma hora y mismo auto)</label><label class="radio"><input type="radio" name="alc" value="one">Solo este día (${esc(dNum(d))})</label><label class="radio"><input type="radio" name="alc" value="per">Período de fechas (desde – hasta)</label><div class="dpick" id="perpick"><label>Desde<select id="per_a">${S.days.map(x=>`<option value="${x}" ${x===d?"selected":""}>${dName(x)} ${dNum(x)}</option>`).join("")}</select></label><label>Hasta<select id="per_b">${S.days.map((x,k)=>`<option value="${x}" ${k===S.days.length-1?"selected":""}>${dName(x)} ${dNum(x)}</option>`).join("")}</select></label></div><label class="radio"><input type="radio" name="alc" value="sel">Días específicos (horario especial)</label><div class="dpick" id="dpick">${S.days.map(x=>`<label><input type="checkbox" class="dchk" value="${x}" ${x===d?"checked":""}>${dName(x)} ${dNum(x)}</label>`).join("")}</div></div>`:""}
  <button class="btn" data-act="add">Inscribir</button></div>`:`<div class="note">Horario lleno. Ya no admite más estudiantes; libera un cupo si necesitas inscribir a otro.</div><div class="add"><button class="btn" data-act="saveclose" style="flex:1">Guardar</button><button class="btn" data-act="pdf" style="flex:1">Imprimir (PDF)</button></div>`;
  return `<div class="ov" data-act="close"><div class="modal" role="dialog" aria-modal="true"><h2>${lbl(i)}</h2><p class="muted" style="margin:0 0 10px">${dt(d).toLocaleDateString("es-PA",{weekday:"long",day:"numeric",month:"long"})}</p>
  ${S.cars.length?rows:`<p class="hint">Registra un vehículo en la pestaña Vehículos.</p>`}${form}<div class="msg">${esc(msg)}</div><button class="btn alt" data-act="close" style="width:100%;margin-top:6px">Cerrar</button></div></div>`;
}
const dlgView=()=>`<div class="ov" data-act="no" style="z-index:40"><div class="modal"><h2>Confirmar</h2><p class="muted">${esc(dlg.text)}</p>${dlg.word?`<input id="dw" placeholder="Escribe ${dlg.word}" autocomplete="off" style="width:100%"><div class="msg">${esc(dlg.err||"")}</div>`:""}<div class="add"><button class="btn alt" data-act="no" style="flex:1">Cancelar</button><button class="btn bad" data-act="yes" style="flex:1">Sí, continuar</button></div></div></div>`;
const zoomView=()=>`<div class="ov" data-act="zclose" style="z-index:50"><img class="zimg" src="${zoom}" alt=""></div>`;

/* Horario individual por estudiante (una hoja carta por alumno) */
let hjG="cur",hjSel=new Set();
function hojasData(){const G=groupById(hjG)||groupById("cur"),by={};schedRows({gid:G.id}).forEach(r=>(by[r.s.id]=by[r.s.id]||[]).push(r));const ids=Object.keys(by).sort((a,b)=>by[a][0].s.nombre.localeCompare(by[b][0].s.nombre,"es"));return{G,by,ids}}
function hojasView(){
  const {G,by,ids}=hojasData(),sel=ids.filter(i=>hjSel.has(i)).length;
  return `<div class="panel"><h2>Horario individual por estudiante</h2><p class="hint">Marca los estudiantes y descarga un PDF con una hoja tamaño carta por cada uno: alumno, D.I.P, licencia, instructor, vehículo, placa, días, horas y firmas.</p>
  <div class="bar"><label>Grupo<select id="hj_g">${groups().map(g=>`<option value="${g.id}" ${g.id===G.id?"selected":""}>${esc(gLabel(g))}</option>`).join("")}</select></label><button class="btn alt" data-act="hjall">Seleccionar todos</button><button class="btn alt" data-act="hjnone">Quitar selección</button><button class="btn" data-act="hjpdf" ${sel?"":"disabled"}>Descargar PDF (${sel} ${sel===1?"hoja":"hojas"})</button><span class="okmsg">${esc(note)}</span></div>
  ${ids.length?`<div class="wrap"><table class="tbl"><thead><tr><th></th><th>Estudiante</th><th>D.I.P</th><th>Licencia</th><th>Horario</th><th>Instructor</th><th>Vehículo</th><th class="n">Días</th></tr></thead><tbody>${ids.map(i=>{const r=by[i],s=r[0].s;return `<tr><td><input type="checkbox" data-hj="${i}" ${hjSel.has(i)?"checked":""} aria-label="Seleccionar ${esc(s.nombre)}"></td><td>${esc(s.nombre)}</td><td>${esc(s.dip)}</td><td>${esc(s.licencia)}</td><td>${r.map(x=>x.hi+" a "+x.hf).join(" / ")}</td><td>${r.map(x=>esc(x.car.instr||"")).join(" / ")}</td><td>${r.map(x=>esc(carFull(x.car))).join(" / ")}</td><td class="n">${r.map(x=>x.dias).join(" / ")}</td></tr>`}).join("")}</tbody></table></div>`:`<p class="muted">Este grupo aún no tiene estudiantes con horario.</p>`}</div>`;
}
async function pdfHojas(G,ids){
  if(!window.jspdf){setNote("No se pudo cargar el generador de PDF. Revisa la conexión a internet.");return}
  const doc=new window.jspdf.jsPDF({unit:"pt",format:"letter"}),W=612,H=792,M=56,TW=W-2*M,rh=20,escuela=DB.cfg.escuela||"Escuela de Manejo";
  doc.setDrawColor(0);doc.setLineWidth(.6);
  const cell=(x,y,w,label,val)=>{doc.rect(x,y,w,rh);doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(0);doc.text(label,x+4,y+13);const lw=doc.getTextWidth(label)+8;doc.setFont("helvetica","normal");doc.text(doc.splitTextToSize(String(val||""),w-lw-4)[0]||"",x+lw,y+13)};
  const tc=(x,y,w,t,bold,al)=>{doc.rect(x,y,w,rh);doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(9);doc.setTextColor(0);doc.text(t,al==="r"?x+w-6:x+w/2,y+13,{align:al==="r"?"right":"center"})};
  let pages=0;
  for(const sid of ids){
    const s=stuById(sid),byCar={};
    G.days.forEach(d=>SLOTS.forEach((x,i)=>{if(x)G.cars.forEach(c=>{if(G.book[kk(d,i,c.id)]===sid){const o=byCar[c.id]=byCar[c.id]||{};(o[d]=o[d]||[]).push(i)}})}));
    for(const cid of Object.keys(byCar)){
      const c=G.cars.find(x=>x.id===+cid)||{},days=byCar[cid],rows=[];
      Object.keys(days).sort().forEach(d=>{const sl=days[d].sort((a,b)=>a-b);let b=[sl[0]];for(let k=1;k<sl.length;k++){if(sl[k]===b[b.length-1]+1)b.push(sl[k]);else{rows.push({d,a:b[0],z:b[b.length-1],n:b.length});b=[sl[k]]}}rows.push({d,a:b[0],z:b[b.length-1],n:b.length})});
      if(pages>0)doc.addPage();pages++;
      doc.setTextColor(0);doc.setFont("helvetica","bold");doc.setFontSize(12);doc.text(escuela,W/2,M+4,{align:"center"});doc.setFontSize(11);doc.text("Horario de Clases Prácticas",W/2,M+26,{align:"center"});
      let y=M+46;const w1=TW*.46,w2=TW*.24,w3=TW-w1-w2;
      [[["Alumno:",s?s.nombre:nm(sid,G)],["D.I.P:",s?s.dip:""],["Tipo de Licencia:",s?s.licencia:""]],[["Instructor:",c.instr],["Placa:",c.placa],["Vehículo:",c.tipo]],[["Sucursal:",s?s.sucursal:""],["Marca:",c.marca],["Período:",fd(G.days[0])+" al "+fd(G.days[G.days.length-1])]]].forEach((r,ri)=>{let x=M;[w1,w2,w3].forEach((w,k)=>{cell(x,y+ri*rh,w,r[k][0],r[k][1]);x+=w})});
      y+=3*rh+22;
      const cw=[TW*.18,TW*.2,TW*.2,TW*.2,TW*.22];
      const head=()=>{let x=M;["Día","Fecha","Hora-Inicio","Hora-Final","Cantidad Hora"].forEach((t,k)=>{tc(x,y,cw[k],t,true);x+=cw[k]});y+=rh};
      head();let total=0;
      rows.forEach(r=>{if(y+rh>H-M-30){doc.addPage();pages++;y=M;head()}let x=M;[dt(r.d).toLocaleDateString("es-PA",{weekday:"long"}),fd(r.d),hIni(r.a),hFin(r.z),String(r.n)].forEach((t,k)=>{tc(x,y,cw[k],t,false);x+=cw[k]});y+=rh;total+=r.n});
      tc(M,y,TW-cw[4],"Total de Horas",true,"r");tc(M+TW-cw[4],y,cw[4],String(total),true);y+=rh+50;
      if(y>H-M-40){doc.addPage();pages++;y=M}
      const sw=(TW-30)/2;doc.rect(M,y,sw,rh+10);doc.rect(M+sw+30,y,sw,rh+10);doc.setFont("helvetica","normal");doc.setFontSize(9);doc.text("Firma Instructor:",M+4,y+13);doc.text("Firma Alumno:",M+sw+34,y+13);
    }
  }
  if(!pages){setNote("Los estudiantes elegidos no tienen horario en este grupo.");return}
  const ok=await saveFile(doc.output("blob"),"horarios-estudiantes-"+today()+"-"+new Date().toTimeString().slice(0,8).replace(/:/g,"")+".pdf");
  setNote(ok?"PDF listo ✓":"Descarga cancelada.");
}
/* ---------- Agenda del instructor práctico ---------- */
function clearAg(){if(ag.url){try{URL.revokeObjectURL(ag.url)}catch(e){}ag.url=null}ag.blob=null}
const fmFecha=s=>{const p=s.split("-");return(+p[1])+"/"+(+p[2])+"/"+p[0]};
const flFecha=s=>{const p=s.split("-");return(+p[2])+" de "+MESN[+p[1]-1]+" de "+p[0]};
function agInst(G){
  const m={};
  G.cars.forEach(c=>{const n=limpio(c.instr);if(!n)return;const k=n.toLowerCase();(m[k]=m[k]||{key:k,name:n,cars:[]}).cars.push(c)});
  const sinInstr=new Set(G.cars.filter(c=>!limpio(c.instr)).map(c=>c.id));
  return{list:Object.values(m).map(o=>{const ids=new Set(o.cars.map(c=>c.id)),est=new Set();let clases=0;
    Object.keys(G.book).forEach(k=>{const p=k.split("|");if(G.book[k]&&ids.has(+p[2])&&G.days.includes(p[0])){est.add(G.book[k]);clases++}});
    return Object.assign({},o,{ids,est:est.size,clases})}).sort((a,b)=>COL.compare(a.name,b.name)),
    huerfanos:Object.keys(G.book).some(k=>{const p=k.split("|");return G.book[k]&&sinInstr.has(+p[2])})};
}
function agendaView(){
  const G=groupById(ag.gid)||groupById("cur"),I=agInst(G),sel=I.list.filter(o=>ag.sel.has(o.key)).length;
  let h=`<div class="panel"><h2>Agenda del instructor práctico</h2><p class="hint">Genera la agenda de cada instructor con los estudiantes que atiende, por grupo: período, días y horas. Elige el grupo y los instructores, revisa la vista previa y descarga el PDF (una hoja por instructor).</p>
  <div class="bar"><label>Grupo<select data-o="ag" data-k="gid">${groups().map(g=>`<option value="${g.id}" ${g.id===G.id?"selected":""}>${esc(gLabel(g))}</option>`).join("")}</select></label></div>`;
  if(!G.days.length)h+=`<p class="muted">Este grupo todavía no tiene fechas. Elígelas en la pestaña Horario.</p>`;
  else if(!I.list.length)h+=`<p class="muted">No hay instructores en este grupo. Escribe el nombre del instructor de cada auto en <b>Vehículos e instructores</b>.</p>`;
  else h+=`${I.huerfanos?`<div class="note" style="margin:0 0 10px">Hay autos con estudiantes que no tienen instructor escrito; no salen en la agenda. Regístralo en Vehículos e instructores.</div>`:""}<div class="wrap"><table class="tbl"><thead><tr><th></th><th>Instructor</th><th>Vehículos</th><th class="n">Estudiantes</th><th class="n">Clases</th></tr></thead><tbody>${I.list.map(o=>`<tr><td><input type="checkbox" data-ag="${esc(o.key)}" ${ag.sel.has(o.key)?"checked":""} aria-label="Seleccionar ${esc(o.name)}"></td><td><b>${esc(o.name)}</b></td><td>${o.cars.map(c=>esc(carFull(c))).join(" / ")}</td><td class="n">${o.est}</td><td class="n">${o.clases}</td></tr>`).join("")}</tbody></table></div>
  <div class="bar" style="margin-top:12px"><button class="btn alt" data-act="agall">Seleccionar todos</button><button class="btn alt" data-act="agnone">Quitar selección</button><button class="btn" data-act="agprev" ${sel?"":"disabled"}>Vista previa (${sel})</button><span class="okmsg">${esc(note)}</span></div>`;
  h+=`<div class="msg">${esc(ag.msg)}</div></div>`;
  if(ag.url)h+=`<div class="panel"><h3>Vista previa · ${ag.n} ${ag.n===1?"agenda":"agendas"}</h3><p class="hint">Esto es exactamente lo que se descargará.</p><iframe src="${ag.url}" title="Vista previa de la agenda" style="width:100%;height:74vh;border:1px solid var(--line);border-radius:8px;background:#fff"></iframe><div class="bar" style="margin-top:12px"><button class="btn" data-act="agdl">Descargar PDF</button><a class="btn alt" href="${ag.url}" target="_blank" rel="noopener" style="text-decoration:none">Abrir en otra pestaña</a></div></div>`;
  return h;
}
function drawAgenda(doc,G,ins){
  const esc_=DB.cfg.escuela||"Autoescuela IMASEVI",D=G.days,n=D.length,W=792;
  doc.setDrawColor(0);doc.setTextColor(39,83,23);cf(doc,"bold",26.5);doc.text(esc_.toUpperCase(),W/2,64.5,{align:"center"});
  doc.setTextColor(0);cf(doc,"bold",17.5);doc.text("AGENDA CONTROL PRACTICO DEL INSTRUCTOR",W/2,99,{align:"center"});
  const S0=14.5;
  rich(doc,[{t:"Nombre del Instructor: ",f:"normal",s:S0},{t:ins.name,f:"bold",s:S0,u:true},{t:"   Del ",f:"normal",s:S0},{t:flFecha(D[0]),f:"bold",s:S0,u:true},{t:" al ",f:"normal",s:S0},{t:flFecha(D[n-1]),f:"bold",s:S0,u:true}],0,152,720,16,36);
  const TW=699.2,X0=(W-TW)/2,c0=65.6,cw=(TW-c0)/n;
  const cell=(l,v)=>{const out=[];Object.keys(G.book).forEach(k=>{const p=k.split("|");if(p[0]===l.d&&+p[1]===l.i&&G.book[k]&&ins.ids.has(+p[2]))out.push(nm(G.book[k],G).toUpperCase())});return out};
  const slots=[];SLOTS.forEach((x,i)=>{if(x&&D.some(d=>cell({d,i}).length))slots.push(i)});
  let y=192;const HH=30;
  doc.setLineWidth(.75);
  doc.rect(X0,y,c0,HH);cf(doc,"bold",11);doc.text("Horario",X0+c0/2,y+HH/2+3.5,{align:"center"});
  D.forEach((d,k)=>{const x=X0+c0+k*cw;doc.rect(x,y,cw,HH);cf(doc,"bold",11);doc.text(dt(d).toLocaleDateString("es-PA",{weekday:"long"}),x+cw/2,y+12.5,{align:"center"});doc.text(fmFecha(d),x+cw/2,y+25,{align:"center"})});
  y+=HH;
  slots.forEach(i=>{
    const cs=D.map(d=>{cf(doc,"normal",8);return cell({d,i}).map(t=>doc.splitTextToSize(t,cw-8))}),maxL=Math.max(2,...cs.map(c=>c.reduce((a,l)=>a+l.length,0)));
    const RH=maxL*9.2+9;
    doc.rect(X0,y,c0,RH);cf(doc,"normal",10);doc.text(SLOTS[i][0]+"-"+SLOTS[i][1],X0+c0/2,y+RH/2+3.5,{align:"center"});
    cs.forEach((c,k)=>{const x=X0+c0+k*cw;doc.rect(x,y,cw,RH);cf(doc,"normal",8);const lines=c.flat(),h0=lines.length*9.2;lines.forEach((t,q)=>doc.text(t,x+cw/2,y+(RH-h0)/2+7.2+q*9.2,{align:"center"}))});
    y+=RH;
  });
  rich(doc,[{t:"Nota",f:"bold",s:12},{t:": ",f:"normal",s:12},{t:"En la "+esc_+", se hace la agenda del instructor por Grupo, ya que la apertura del curso la hacemos por grupo y no por semana.",f:"italic",s:12}],0,y+32,720,15,36);
}
async function agPdf(G,list){
  if(!window.jspdf)throw new Error("No se pudo cargar la herramienta de PDF. Revisa la conexión a internet.");
  const doc=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"letter"});
  list.forEach((ins,k)=>{if(k>0)doc.addPage();drawAgenda(doc,G,ins)});
  return doc.output("blob");
}
/* Historial de grupos */
const hg=()=>S.hist.find(x=>x.id===hs);
const slotTxt=i=>SLOTS[i][0]+" - "+SLOTS[i][1]+(i===4?" m.":(i<5?" a. m.":" p. m."));
function stuMap(G){const m={};Object.keys(G.book).forEach(k=>{const [d,i,c]=k.split("|"),n=G.book[k];if(!n||!G.days.includes(d))return;(m[n]=m[n]||[]).push([d,+i,+c])});return m}
function stuTableH(G,rows){
  rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]-b[1]);
  return `<div class="wrap" style="margin-top:6px"><table class="tbl"><thead><tr><th>Fecha</th><th>Hora</th><th>Vehículo</th><th>Instructor</th></tr></thead><tbody>`+rows.map(([d,i,c])=>{const ci=G.cars.findIndex(x=>x.id===c),car=G.cars[ci]||{};return `<tr><td>${dName(d)} ${dNum(d)}</td><td>${slotTxt(i)}</td><td>Auto ${ci+1} · ${esc(carFull(car))}</td><td>${esc(car.instr||"Sin asignar")}</td></tr>`}).join("")+`</tbody></table></div>`;
}
function carGridHtml(G,c,ci){
  let h=`<h3 style="margin-top:16px">Auto ${ci+1} · ${esc(carFull(c))} · Instructor: ${esc(c.instr||"Sin asignar")}</h3><div class="wrap"><table class="sch" style="min-width:600px"><thead><tr><th class="hr" style="background:var(--road);color:var(--road-ink)">Hora</th>${G.days.map(d=>`<th>${dName(d)}<small>${dNum(d)}</small></th>`).join("")}</tr></thead><tbody>`;
  SLOTS.forEach((x,i)=>{
    if(!x){h+=`<tr class="lunch"><th colspan="${G.days.length+1}">Almuerzo, sin clases</th></tr>`;return}
    h+=`<tr><th class="hr">${lbl(i)}</th>`+G.days.map(d=>{const k=kk(d,i,c.id),sid=G.book[k],off=G.off[k];return `<td style="padding:6px;font-size:13px;background:${off?"var(--off)":sid?"var(--okbg)":"var(--surface)"}">${off?"-":sid?esc(nm(sid,G)):'<span class="muted">Libre</span>'}</td>`}).join("")+`</tr>`;
  });
  return h+`</tbody></table></div>`;
}
function histView(){
  const g=hs?hg():null;
  if(!g){
    hs=null;
    let h=`<div class="panel"><p class="hint">Aquí quedan los grupos archivados. Para guardar el grupo actual, ve a Horario y usa “Archivar grupo y empezar uno nuevo”.</p>`;
    if(!S.hist.length)h+=`<p>Todavía no hay grupos archivados.</p>`;
    S.hist.slice().reverse().forEach(x=>{const ns=Object.keys(stuMap(x)).length;h+=`<div class="hcard"><div class="info"><strong>${esc(x.name)}</strong><br><span class="muted">${fdl(x.days[0])} a ${fdl(x.days[x.days.length-1])} · ${x.days.length} días · ${ns} estudiantes · ${x.cars.length} autos · archivado el ${esc(x.arch)}</span></div><button class="btn" data-act="hopen" data-g="${x.id}">Abrir</button></div>`});
    return h+`</div>`;
  }
  const m=stuMap(g),names=Object.keys(m).sort((a,b)=>nm(a,g).localeCompare(nm(b,g),"es"));
  let h=`<div class="panel"><div class="bar"><button class="btn alt" data-act="hback">‹ Volver al historial</button><button class="btn" data-act="hpdf">Imprimir grupo (PDF)</button>${can("admin")?`<button class="btn alt" data-act="hrestore">Restaurar como grupo actual</button><button class="btn alt" data-act="hdel">Eliminar del historial</button>`:""}<span class="okmsg">${esc(note)}</span></div>
  <h2>${esc(g.name)}</h2><p class="hint">${fdl(g.days[0])} a ${fdl(g.days[g.days.length-1])} · ${g.days.length} días · ${names.length} estudiantes · archivado el ${esc(g.arch)}</p>
  <div class="seg" style="margin-bottom:12px"><button class="${hm==="est"?"on":""}" data-act="hmode" data-m="est">Por estudiante</button><button class="${hm==="auto"?"on":""}" data-act="hmode" data-m="auto">Horario por auto</button></div>`;
  if(hm==="est"){
    if(!names.length)h+=`<p>Este grupo no tuvo estudiantes inscritos.</p>`;
    names.forEach(n=>{const open=hstu===n;h+=`<div class="stu"><strong>${esc(nm(n,g))}</strong><span class="sl">${m[n].length} ${m[n].length===1?"clase":"clases"}</span><button class="btn alt sm" data-act="hstu" data-id="${n}">${open?"Ocultar":"Ver horario"}</button><button class="btn sm" data-act="hpdfstu" data-id="${n}">PDF</button>${open?`<div style="flex-basis:100%">${stuTableH(g,m[n].slice())}</div>`:""}</div>`});
  }else h+=g.cars.map((c,ci)=>carGridHtml(g,c,ci)).join("");
  return h+`</div>`;
}

/* PDF de horarios: una página por auto, o el horario individual de un estudiante */
async function pdfExport(G,stu){
  G=G||S;
  const D=G.days,n=D.length;
  if(!n){setNote("Primero elige las fechas del horario.");return}
  if(!G.cars.length){setNote("Registra al menos un vehículo.");return}
  if(!window.jspdf){setNote("No se pudo cargar el generador de PDF. Revisa la conexión a internet.");return}
  const fmt={day:"numeric",month:"long",year:"numeric"},range="Del "+dt(D[0]).toLocaleDateString("es-PA",fmt)+" al "+dt(D[n-1]).toLocaleDateString("es-PA",fmt),gl="Grupo: "+(G.name||"Sin nombre");
  const doc=new window.jspdf.jsPDF({orientation:stu?"portrait":"landscape",unit:"pt",format:"letter"});
  doc.setDrawColor(194,213,192);
  if(stu){
    const M=40,cw=[120,105,190,117],cx=[M,M+120,M+225,M+415],rows=[];
    D.forEach(d=>SLOTS.forEach((x,i)=>{if(x)G.cars.forEach((c,ci)=>{if(G.book[kk(d,i,c.id)]===stu)rows.push([d,i,c,ci])})}));
    doc.setFont("helvetica","bold");doc.setFontSize(15);doc.setTextColor(20,69,47);doc.text("Horario individual de clases prácticas de manejo",M,M+12);
    doc.setFontSize(14);doc.setTextColor(20,38,27);doc.text(nm(stu,G),M,M+36);
    doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90,100,95);doc.text(gl+"   "+range,M,M+52);
    let y=M+66;
    const head=()=>{doc.setFillColor(20,69,47);doc.rect(M,y,532,22,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(9);["Fecha","Hora","Vehículo","Instructor"].forEach((t,k)=>doc.text(t,cx[k]+5,y+14));y+=22};
    head();
    if(!rows.length){doc.setTextColor(90,100,95);doc.setFont("helvetica","normal");doc.text("Sin clases inscritas.",M,y+16)}
    rows.forEach(([d,i,c,ci],k)=>{
      if(y+18>792-50){doc.addPage();y=M;head()}
      doc.setFillColor(k%2?255:233,k%2?255:244,k%2?255:231);doc.rect(M,y,532,18,"FD");
      doc.setTextColor(20,38,27);doc.setFont("helvetica","normal");doc.setFontSize(9);
      [dt(d).toLocaleDateString("es-PA",{weekday:"long",day:"numeric",month:"long"}),slotTxt(i),"Auto "+(ci+1)+" - "+[c.tipo,c.marca,c.placa].filter(Boolean).join(" "),c.instr||"Sin asignar"].forEach((t,q)=>doc.text(doc.splitTextToSize(t,cw[q]-8)[0],cx[q]+5,y+12));
      y+=18;
    });
  }else{
    const W=792,M=30,HC=64,CW=(W-2*M-HC)/n,RH=40;
    G.cars.forEach((c,ci)=>{
      if(ci>0)doc.addPage();
      doc.setFont("helvetica","bold");doc.setFontSize(15);doc.setTextColor(20,69,47);
      doc.text("Horario de clases prácticas de manejo - Auto "+(ci+1)+" de "+G.cars.length,M,M+12);
      doc.setFontSize(10);doc.setTextColor(20,38,27);
      doc.text("Vehículo: "+(c.tipo||"Sin tipo")+"   Marca: "+(c.marca||"Sin marca")+"   Placa: "+(c.placa||"Sin placa"),M,M+30);
      doc.text("Instructor: "+(c.instr||"Sin asignar"),M,M+44);
      doc.setFont("helvetica","normal");doc.setFontSize(9);doc.setTextColor(90,100,95);doc.text(gl+"   "+range,M,M+58);
      let y=M+68;
      doc.setFillColor(20,69,47);doc.rect(M,y,W-2*M,26,"F");doc.setTextColor(255,255,255);doc.setFont("helvetica","bold");doc.setFontSize(8.5);
      doc.text("Hora",M+6,y+16);D.forEach((d,k)=>doc.text(dName(d)+" "+dNum(d),M+HC+k*CW+CW/2,y+16,{align:"center"}));
      y+=26;
      for(let s=0;s<NS;s++){
        if(!SLOTS[s]){doc.setFillColor(221,230,218);doc.rect(M,y,W-2*M,14,"FD");doc.setTextColor(88,112,96);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.text("Almuerzo, 12:00 - 1:00 p. m. (sin clases)",W/2,y+10,{align:"center"});y+=14;continue}
        doc.setFillColor(247,251,245);doc.rect(M,y,HC,RH,"FD");doc.setTextColor(20,38,27);doc.setFont("helvetica","bold");doc.setFontSize(8);
        doc.text(SLOTS[s][0]+" - "+SLOTS[s][1],M+5,y+16);doc.setFont("helvetica","normal");doc.text(s<5?(s===4?"m.":"a. m."):"p. m.",M+5,y+27);
        D.forEach((d,k)=>{
          const x=M+HC+k*CW,key=kk(d,s,c.id),sid=G.book[key];
          if(G.off[key]){doc.setFillColor(221,230,218);doc.rect(x,y,CW,RH,"FD");doc.setTextColor(88,112,96);doc.setFontSize(8);doc.text("-",x+CW/2,y+RH/2+3,{align:"center"});return}
          if(sid){doc.setFillColor(207,233,203);doc.rect(x,y,CW,RH,"FD");doc.setTextColor(20,38,27);doc.setFont("helvetica","bold");doc.setFontSize(8);
            doc.splitTextToSize(nm(sid,G),CW-8).slice(0,3).forEach((t,q)=>doc.text(t,x+4,y+13+q*10))}
          else{doc.setFillColor(255,255,255);doc.rect(x,y,CW,RH,"FD");doc.setTextColor(150,160,155);doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.text("Libre",x+4,y+13)}
        });
        y+=RH;
      }
    });
  }
  const np=doc.getNumberOfPages(),PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
  for(let q=1;q<=np;q++){doc.setPage(q);doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.setTextColor(88,112,96);doc.text("Impreso el "+new Date().toLocaleDateString("es-PA",fmt)+"   Página "+q+" de "+np,PW-30,PH-14,{align:"right"})}
  const ok=await saveFile(doc.output("blob"),"horario-"+(stu?"estudiante":"manejo")+"-"+D[0]+"-"+new Date().toTimeString().slice(0,8).replace(/:/g,"")+".pdf");
  setNote(ok?"PDF listo ✓":"Descarga cancelada.");
}

/* ---------- Evaluación práctica ---------- */
function findEv(lab){const l=lab.trim().toLowerCase(),list=DB.students.filter(x=>x.estado!=="Retirado");return list.find(x=>stuLabel(x).toLowerCase()===l)||(m=>m.length===1?m[0]:null)(list.filter(x=>x.nombre.toLowerCase()===l||x.dip.toLowerCase()===l))}
function evDefaults(s){
  const r=schedRows({sid:s.id,gid:"cur"})[0];if(r&&r.G)$("#en_car").value=String(r.car.id);
  const sl=[];Object.keys(S.book).forEach(k=>{const [d,i]=k.split("|");if(S.book[k]===s.id&&d===today())sl.push(+i)});sl.sort((a,b)=>a-b);
  if(sl.length){$("#en_hi").value=slot24(sl[0],0);$("#en_hf").value=slot24(sl[sl.length-1],1)}
}
async function syncLocalEvals(){const rows=await Store.all();DB.evals=rows.filter(r=>r.tipo==="eval").map(r=>r.data).sort((a,b)=>a.creado<b.creado?1:-1)}
const tokenHex=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");
const evLink=e=>new URL("evaluar.html?t="+e.token,location.href).href;
const slot24=(i,end)=>{const h=parseInt(SLOTS[i][end?1:0]);return p2(h<7?h+12:h)+":00"};
const evBadge=s=>s==="guardada"?`<span class="badge">Guardada</span>`:s==="enviada"?`<span class="badge" style="background:var(--warnbg);color:var(--warn)">Por guardar</span>`:`<span class="badge off">Pendiente</span>`;
const evRows=()=>{const q=evF.q.trim().toLowerCase();return DB.evals.filter(e=>(!evF.estado||e.estado===evF.estado)&&(!q||(e.datos.alumno+" "+e.datos.cedula).toLowerCase().includes(q)))};
function evalView(){
  const EG=can("evalGuardar"),all=DB.evals,rows=evRows(),n=s=>all.filter(e=>e.estado===s).length,gs=all.filter(e=>e.estado==="guardada"),ap=gs.filter(e=>EvalCore.totals(e.respuesta.p).ok).length,selN=rows.filter(e=>e.estado==="guardada"&&evSel.has(e.id)).length;
  return `${evErr?`<div class="panel"><b class="neg">No se pudo leer la tabla de evaluaciones.</b> <span class="muted">${esc(evErr)}</span><br><span class="muted">Ejecuta de nuevo el archivo supabase.sql completo (README, paso 1) y recarga la página.</span></div>`:""}
  <div class="kpis"><div class="kpi"><span>Enlaces pendientes</span><b>${n("pendiente")}</b></div><div class="kpi ${n("enviada")?"bad":""}"><span>Enviadas por guardar</span><b>${n("enviada")}</b></div><div class="kpi"><span>Guardadas</span><b>${gs.length}</b></div><div class="kpi"><span>Aprobadas</span><b>${ap} / ${gs.length}</b></div></div>
  <div class="bar"><label>Buscar<input data-o="evF" data-k="q" value="${esc(evF.q)}" placeholder="Nombre o cédula"></label><label>Estado<select data-o="evF" data-k="estado"><option value="">Todos</option><option value="pendiente" ${evF.estado==="pendiente"?"selected":""}>Pendiente</option><option value="enviada" ${evF.estado==="enviada"?"selected":""}>Por guardar</option><option value="guardada" ${evF.estado==="guardada"?"selected":""}>Guardada</option></select></label>
  <button class="btn" data-act="evnew">Nueva evaluación</button><button class="btn alt" data-act="evrefresh">Actualizar</button>${EG?`<button class="btn alt" data-act="evall">Seleccionar guardadas</button><button class="btn alt" data-act="evnone">Quitar selección</button><button class="btn" data-act="evpdf" ${selN?"":"disabled"}>Descargar PDF (${selN} ${selN===1?"hoja":"hojas"})</button>`:""}<span class="okmsg">${esc(note)}</span></div>
  ${rows.length?`<div class="wrap"><table class="tbl"><thead><tr><th></th><th>Estudiante</th><th>Cédula</th><th>Licencia</th><th>Instructor</th><th>Vehículo</th><th>Fecha</th><th>Estado</th><th class="n">Puntaje</th><th></th></tr></thead><tbody>${rows.map(e=>{const d=e.datos,T=e.respuesta?EvalCore.totals(e.respuesta.p):null;
    const acc=e.estado==="pendiente"?`<button class="btn alt sm" data-act="evlink" data-id="${e.id}">Enlace</button> <button class="btn alt sm" data-act="evfill" data-id="${e.id}">Evaluar aquí</button> <button class="btn alt sm" data-act="evdel" data-id="${e.id}">Anular</button>`:e.estado==="enviada"?`<button class="btn alt sm" data-act="evview" data-id="${e.id}">Ver</button> ${EG?`<button class="btn sm" data-act="evsave" data-id="${e.id}">Guardar</button> <button class="btn alt sm" data-act="evdel" data-id="${e.id}">Descartar</button>`:""}`:`<button class="btn alt sm" data-act="evview" data-id="${e.id}">Ver</button> ${EG?`<button class="btn alt sm" data-act="evpdf1" data-id="${e.id}">PDF</button> <button class="btn alt sm" data-act="evdel" data-id="${e.id}">Eliminar</button>`:""}`;
    return `<tr><td>${EG&&e.estado==="guardada"?`<input type="checkbox" data-ev="${e.id}" ${evSel.has(e.id)?"checked":""} aria-label="Seleccionar">`:""}</td><td>${esc(d.alumno)}</td><td>${esc(d.cedula)}</td><td>${esc(d.licencia)}</td><td>${esc(d.instructor)}</td><td>${esc([d.vehiculo,d.placa].filter(Boolean).join(" · "))}</td><td>${fd((e.respuesta&&e.respuesta.fecha)||d.fecha)}</td><td>${evBadge(e.estado)}</td><td class="n">${T?T.total+" / 100 "+(T.ok?'<span class="badge">Aprobado</span>':'<span class="badge bad">Reprobado</span>'):""}</td><td class="n">${acc}</td></tr>`}).join("")}</tbody></table></div>`:`<div class="panel"><p class="muted" style="margin:0">${all.length?"Ninguna evaluación coincide con el filtro.":"Todavía no hay evaluaciones. Toca “Nueva evaluación”, elige al estudiante y manda el enlace al instructor."}</p></div>`}`;
}
function evalModal(){
  const m=evm;
  if(m.k==="new"){
    return `<div class="ov" data-act="evbg"><div class="modal wide"><h2>Nueva evaluación práctica</h2><p class="hint">Se crea un enlace único para el instructor. El enlace deja de funcionar en cuanto él envía la evaluación.</p>
    <div class="fgrid"><label class="full">Estudiante (nombre o cédula)<input id="en_stu" autocomplete="off" placeholder="Toca uno de la lista o escribe para buscar"></label><div class="full slist" id="enlist">${(()=>{const l=DB.students.filter(s=>s.estado!=="Retirado").sort((a,b)=>stuTs(b)-stuTs(a));return l.length?l.map(s=>`<button type="button" class="sitem" data-act="evpick" data-id="${s.id}" data-q="${esc((s.nombre+" "+s.dip).toLowerCase())}"><span><b>${esc(s.nombre)}</b><br><span class="muted">${esc(s.tipoDip)}: ${esc(s.dip)} · ${esc(s.licencia)}</span></span></button>`).join(""):`<p class="muted" style="padding:10px;margin:0">No hay estudiantes registrados. Agrégalos en la pestaña Estudiantes.</p>`})()}</div>
    <label class="full">Vehículo e instructor (del grupo actual)<select id="en_car">${S.cars.map((c,k)=>`<option value="${c.id}">Auto ${k+1} · ${esc(carFull(c))} · ${esc(c.instr||"sin instructor")}</option>`).join("")}</select></label>
    <label>Fecha<input type="date" id="en_fecha" value="${today()}"></label><label>Hora inicial<input type="time" id="en_hi"></label><label>Hora final<input type="time" id="en_hf"></label></div>
    <div class="msg">${esc(m.msg||"")}</div><div class="add"><button class="btn alt" data-act="evclose" style="flex:1">Cancelar</button><button class="btn" data-act="evcreate" style="flex:1">Crear enlace</button></div></div></div>`;
  }
  const e=DB.evals.find(x=>x.id===m.id);if(!e){evm=null;return ""}
  if(m.k==="link"){
    const u=evLink(e);
    return `<div class="ov" data-act="evbg"><div class="modal"><h2>Enlace para el instructor</h2><p class="muted">${esc(e.datos.alumno)} · Instructor: ${esc(e.datos.instructor)}</p><input id="lnk" value="${esc(u)}" readonly style="width:100%" onclick="this.select()">
    <div class="add" style="flex-wrap:wrap"><button class="btn" data-act="evcopy" data-id="${e.id}" style="flex:1">Copiar enlace</button><a class="btn alt" style="flex:1;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent("Evaluación práctica de "+e.datos.alumno+": "+u)}">Enviar por WhatsApp</a></div>
    <div class="note">Funciona una sola vez: cuando el instructor la envíe, el enlace queda sin efecto.${REMOTE?"":" Estás en modo local: este enlace solo sirve para PRUEBAS en este mismo navegador y computadora. Para que el instructor lo abra en su celular, publica la plataforma con Supabase (ver README)."}</div><div class="add"><button class="btn alt" data-act="evclose" style="flex:1">Cerrar</button></div></div></div>`;
  }
  const ro=m.k==="view";
  return `<div class="ov" data-act="evbg"><div class="modal wide"><h2>${ro?"Evaluación práctica":"Evaluar estudiante"}</h2>${EvalCore.formHtml(e.datos,e.respuesta,ro)}<div class="msg">${esc(m.msg||"")}</div>
  <div class="add" style="flex-wrap:wrap">${ro?`${e.estado==="enviada"&&can("evalGuardar")?`<button class="btn" data-act="evsave" data-id="${e.id}" style="flex:1">Guardar</button>`:""}${e.estado==="guardada"&&can("evalGuardar")?`<button class="btn" data-act="evpdf1" data-id="${e.id}" style="flex:1">PDF</button>`:""}`:`<button class="btn" data-act="evsend" style="flex:1">Enviar evaluación</button>`}<button class="btn alt" data-act="evclose" style="flex:1">Cerrar</button></div></div></div>`;
}
async function pdfEval(list){
  if(!list.length){setNote("Marca al menos una evaluación guardada.");return}
  if(!window.jspdf){setNote("No se pudo cargar el generador de PDF. Revisa la conexión a internet.");return}
  const doc=new window.jspdf.jsPDF({unit:"pt",format:"letter"}),W=612,M=36,TW=W-2*M,C=EvalCore,RH=12.4;
  const fld=(x,y,w,label,val)=>{
    val=String(val||"");let fs=9;
    const meas=()=>{doc.setFontSize(fs);doc.setFont("helvetica","bold");const a=doc.getTextWidth(label+" ");doc.setFont("helvetica","normal");return[a,a+doc.getTextWidth(val)]};
    let m=meas();while(fs>6&&m[1]>w){fs-=.5;m=meas()}
    doc.setFontSize(fs);doc.setFont("helvetica","bold");doc.text(label,x,y);doc.setFont("helvetica","normal");doc.text(val,x+m[0],y);
  };
  list.forEach((e,idx)=>{
    if(idx>0)doc.addPage();
    const d=e.datos,r=e.respuesta||{},T=C.totals(r.p);
    doc.setTextColor(0);doc.setDrawColor(150);doc.setLineWidth(.4);
    doc.setFont("helvetica","bold");doc.setFontSize(14);doc.text("Examen Práctico de Conducción",W/2,46,{align:"center"});
    const X=[M,M+218,M+378],Wd=[212,155,160];
    [[["Nombre del alumno:",d.alumno],[(d.tipoDip||"Cédula")+":",d.cedula],["Tipo de Licencia:",d.licencia]],[["Nombre del Instructor:",d.instructor],["Tipo de Vehículo:",d.vehiculo],["Placa:",d.placa]],[["Fecha de la Evaluación:",fd(r.fecha||d.fecha)],["Horario Inicial:",C.tfmt(r.hi||d.hi)],["Hora Final:",C.tfmt(r.hf||d.hf)]]].forEach((row,ri)=>row.forEach((fl,k)=>fld(X[k],72+ri*18,Wd[k],fl[0],fl[1])));
    doc.setDrawColor(120);doc.setLineWidth(.8);doc.line(M,110,M+TW,110);doc.setLineWidth(.4);doc.setDrawColor(150);
    let y=118;const cw=[400,70,70],cx=[M,M+400,M+470];
    C.SEC.forEach((s,i)=>{
      doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(0);doc.text(s.t+" ("+s.p+" puntos)",M,y+9);y+=13;
      doc.setFontSize(8.5);["Criterio","Puntaje","Puntuación"].forEach((t,k)=>{doc.rect(cx[k],y,cw[k],RH);doc.text(t,cx[k]+5,y+RH-3.5)});y+=RH;
      s.c.forEach((c,j)=>{
        const v=r.p&&r.p[i]?r.p[i][j]:null;
        [0,1,2].forEach(k=>doc.rect(cx[k],y,cw[k],RH));
        doc.setFont("helvetica","normal");doc.text(c[0],cx[0]+5,y+RH-3.5);
        doc.setFont("helvetica","bold");doc.text(v==null?"":String(v),cx[1]+5,y+RH-3.5);doc.text("(0-"+c[1]+")",cx[2]+5,y+RH-3.5);
        y+=RH;
      });
    });
    y+=20;
    doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("Puntaje Total:",M,y);doc.setFontSize(12);doc.text(T.total+" / 100",M+68,y);
    if(T.ok)doc.setTextColor(30,100,40);else doc.setTextColor(170,30,30);
    doc.text(T.ok?"APROBADO":"REPROBADO",M+150,y);doc.setTextColor(0);
    doc.setFontSize(9);doc.text("Criterios de Aprobación:",M+240,y);
    const aw=doc.getTextWidth("Aprobado: ");doc.text("Aprobado:",M+390,y);doc.setFont("helvetica","normal");doc.text("Mínimo "+C.MIN+" puntos",M+390+aw,y);
    if(r.obs){doc.setFont("helvetica","bold");doc.setFontSize(9);doc.text("Observaciones:",M,y+22);doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.splitTextToSize(r.obs,TW-72).slice(0,3).forEach((t,k)=>doc.text(t,M+72,y+22+k*10))}
    const sy=738;doc.setFont("helvetica","bold");doc.setFontSize(9);
    doc.text("Firma del Instructor:",M,sy);doc.line(M+98,sy+1,M+250,sy+1);
    doc.text("Firma del Alumno:",M+285,sy);doc.line(M+372,sy+1,M+TW,sy+1);
  });
  const ok=await saveFile(doc.output("blob"),"evaluaciones-practicas-"+today()+"-"+new Date().toTimeString().slice(0,8).replace(/:/g,"")+".pdf");
  setNote(ok?"PDF listo ✓":"Descarga cancelada.");
}

/* ---------- Diplomas ---------- */
const cv={mode:"grupo",gid:"cur",sid:"",sids:[],ord:"nombre",from:"",to:"",auto:"1",fecha:"",sel:new Set(),over:{},url:null,msg:"",warn:[],info:[],prevN:0,last:null};
/* Orden alfabético en español: sin importar mayúsculas ni tildes (la Ñ va después de la N) */
const COL=new Intl.Collator("es",{sensitivity:"base",ignorePunctuation:true,numeric:true});
const limpio=t=>String(t||"").trim().replace(/\s+/g," ");
const cmpNombre=(x,y)=>COL.compare(limpio(x.nombre),limpio(y.nombre))||String(x.dip||"").localeCompare(String(y.dip||""));
OBJ.cv=cv;
const ag={gid:"cur",sel:new Set(),url:null,blob:null,msg:"",n:0};
OBJ.ag=ag;
function clearCv(){if(cv.url){try{URL.revokeObjectURL(cv.url)}catch(e){}cv.url=null}}
const MESN=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const certNum=(n,a)=>String(n)+"-"+a;
const certDef=lic=>(DB.cfg.certLic||[]).find(x=>x.lic===String(lic||"").trim().toUpperCase());
const normLic=l=>String(l||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const certActive=(sid,lic)=>DB.certs.filter(c=>c.sid===sid&&c.estado==="emitido"&&normLic(c.datos.licencia)===normLic(lic)).sort((a,b)=>a.creado<b.creado?1:-1)[0];
const certOtros=(sid,lic)=>DB.certs.filter(c=>c.sid===sid&&c.estado==="emitido"&&normLic(c.datos.licencia)!==normLic(lic)).sort((a,b)=>a.n-b.n);
const licOf=s=>{const o=cv.over[s.id];return(o&&o.lic&&o.lic.trim())?o.lic.trim().toUpperCase():s.licencia};
const certMax=y=>DB.certs.filter(c=>c.anio===y).reduce((m,c)=>Math.max(m,c.n),0);
async function xlsCert(rows,archivo){
  if(!rows.length){setNote("No hay diplomas para el listado.");return}
  rows=rows.slice().sort((x,y)=>COL.compare(limpio(x.nombre),limpio(y.nombre))||COL.compare(x.lic,y.lic));
  await xlsSave([["Listado",[["NOMBRE COMPLETO","D.I.P","TIPO DE LICENCIA","No. CERTIFICADO"]].concat(rows.map(r=>[r.nombre,r.dip,r.lic,r.num]))]],archivo);
}
async function reloadCerts(){DB.certs=(await restAll("registros?select=id,tipo,data&tipo=eq.cert")).map(r=>r.data)}
function certCands(){
  let ss=[];
  if(cv.mode==="estudiante"){ss=cv.sids.map(stuById).filter(Boolean)}
  else{const seen=new Set();schedRows(cv.mode==="grupo"?{gid:cv.gid}:{from:cv.from,to:cv.to}).forEach(r=>{if(!seen.has(r.s.id)){seen.add(r.s.id);ss.push(r.s)}})}
  return ss.sort(cmpNombre);
}
function certVals(s){const o=cv.over[s.id]||{},d=certDef(licOf(s))||{};return{horas:o.horas!=null?o.horas:(d.horas||""),art:o.art!=null?o.art:(d.art||""),numeral:o.numeral!=null?o.numeral:(d.numeral||"")}}
function certPlan(){
  const fecha=cv.auto==="0"?cv.fecha:today();
  if(!fecha)return{err:"Escribe la fecha del diploma."};
  const anio=+fecha.slice(0,4),items=[],warn=[],info=[],cands=certCands().filter(s=>cv.sel.has(s.id)).sort(cmpNombre);
  if(!cands.length)return{err:"Marca al menos un estudiante."};
  let n=Math.max(certMax(anio),(+((DB.cfg.certInicio||{})[anio])||1)-1);
  for(const s of cands){
    const lic=licOf(s),ex=certActive(s.id,lic),otros=certOtros(s.id,lic);
    if(ex){items.push({isNew:false,n:ex.n,anio:ex.anio,fecha:ex.fecha,datos:ex.datos,foto:s.foto||ex.datos.fotoId||""});info.push(s.nombre+": ya tiene el diploma de la licencia "+lic+"; se reimprime con su número "+certNum(ex.n,ex.anio)+".");if(!s.foto)warn.push(s.nombre+" no tiene foto");continue}
    if(otros.length)info.push(s.nombre+": diploma NUEVO de la licencia "+lic+" (conserva el anterior: "+otros.map(c=>c.datos.licencia+" "+certNum(c.n,c.anio)).join(", ")+").");
    const v=certVals(s);
    if(!String(v.horas).trim()||!String(v.art).trim()||!String(v.numeral).trim())return{err:"Completa las horas, el artículo y el numeral de "+s.nombre+" (o regístralos para su licencia en Ajustes > Diplomas)."};
    items.push({isNew:true,sid:s.id,n:++n,anio,fecha,datos:{nombre:s.nombre,tipoDip:s.tipoDip,dip:s.dip,licencia:lic,sucursal:s.sucursal,horas:String(v.horas).trim(),art:String(v.art).trim(),numeral:String(v.numeral).trim(),dg:DB.cfg.dirGen||"",da:DB.cfg.dirAcad||"",escuela:DB.cfg.escuela||"Autoescuela IMASEVI"},foto:s.foto||""});
    if(!s.foto)warn.push(s.nombre+" no tiene foto");
  }
  if(!DB.cfg.dirGen||!DB.cfg.dirAcad)warn.push("Falta escribir el nombre del Director General o de la Directora Académica (en Ajustes > Diplomas)");
  return{items,warn,info};
}
function certView(){
  const cands=certCands(),selN=cands.filter(s=>cv.sel.has(s.id)).length;
  const sel=(k,opts)=>`<select data-o="cv" data-k="${k}">${opts}</select>`;
  let h=`<div class="panel"><h2>Diplomas</h2><p class="hint">Elige a quién generar, revisa los datos y la vista previa, y descarga el PDF. <b>Un diploma es por estudiante y licencia:</b> si alguien necesita otra licencia después, cambia “Licencia del diploma” y se emitirá un diploma nuevo, con número nuevo, sin perder el anterior. Cada estudiante sale en una hoja carta horizontal, con su foto. El número (por ejemplo 708-2026, 709-2026…) se asigna al descargar y vuelve a empezar cada año.</p>
  <div class="bar"><label>Generar por<select data-o="cv" data-k="mode"><option value="grupo" ${cv.mode==="grupo"?"selected":""}>Grupo</option><option value="estudiante" ${cv.mode==="estudiante"?"selected":""}>Estudiante</option><option value="rango" ${cv.mode==="rango"?"selected":""}>Rango de fechas</option></select></label>
  ${cv.mode==="grupo"?`<label>Grupo<select data-o="cv" data-k="gid">${groups().map(g=>`<option value="${g.id}" ${g.id===cv.gid?"selected":""}>${esc(gLabel(g))}</option>`).join("")}</select></label>`:""}
  ${cv.mode==="estudiante"?`<label>Agregar estudiante<select data-o="cv" data-k="sid"><option value="">Elige un estudiante…</option>${DB.students.filter(s=>!cv.sids.includes(s.id)).sort(cmpNombre).map(s=>`<option value="${s.id}">${esc(s.nombre)} · ${esc(s.dip)}</option>`).join("")}</select></label>`:""}
  ${cv.mode==="rango"?`<label>Clases desde<input type="date" data-o="cv" data-k="from" value="${cv.from}"></label><label>Hasta<input type="date" data-o="cv" data-k="to" value="${cv.to}"></label>`:""}
  <label>Fecha del diploma<select data-o="cv" data-k="auto"><option value="1" ${cv.auto!=="0"?"selected":""}>Automática (hoy)</option><option value="0" ${cv.auto==="0"?"selected":""}>La escribo yo</option></select></label>
  ${cv.auto==="0"?`<label>Fecha<input type="date" data-o="cv" data-k="fecha" value="${cv.fecha}"></label>`:""}</div>`;
  if(!cands.length)h+=`<p class="muted">${cv.mode==="estudiante"?"Elige un estudiante.":"No hay estudiantes con horario en esa selección."}</p>`;
  else h+=`<p class="hint" style="margin:0 0 8px">Los diplomas se ordenan por nombre, de la A a la Z.</p><div class="wrap"><table class="tbl"><thead><tr><th></th><th>Estudiante</th><th>D.I.P</th><th>Licencia del diploma</th><th>Sucursal</th><th>Foto</th><th>Horas</th><th>Artículo</th><th>Numeral</th><th>Evaluación</th><th>Diploma</th></tr></thead><tbody>${cands.map(s=>{
    const lic=licOf(s),ex=certActive(s.id,lic),otros=certOtros(s.id,lic),v=ex?{horas:ex.datos.horas,art:ex.datos.art,numeral:ex.datos.numeral}:certVals(s),e=DB.evals.filter(x=>x.datos.sid===s.id&&x.estado==="guardada")[0],T=e?EvalCore.totals(e.respuesta.p):null;
    const inp=k=>`<input data-ov="${k}" data-sid="${s.id}" value="${esc(v[k])}" ${ex?"disabled":""} style="width:70px;padding:5px 7px">`;
    return `<tr><td><input type="checkbox" data-cs="${s.id}" ${cv.sel.has(s.id)?"checked":""} aria-label="Seleccionar"></td><td>${esc(s.nombre)}${cv.mode==="estudiante"?` <button class="lnk" data-act="cvrm" data-id="${s.id}">(quitar)</button>`:""}</td><td>${esc(s.dip)}</td><td><input data-ov="lic" data-sid="${s.id}" value="${esc(lic)}" style="width:84px;padding:5px 7px;text-transform:uppercase" aria-label="Licencia del diploma"></td><td>${esc(s.sucursal)}</td><td>${s.foto?`<img data-img="${s.foto}" alt="" style="height:38px;border-radius:4px;vertical-align:middle">`:'<span class="badge bad">Sin foto</span>'}</td><td>${inp("horas")}</td><td>${inp("art")}</td><td>${inp("numeral")}</td><td>${T?`${T.total}/100 <span class="badge ${T.ok?"":"bad"}">${T.ok?"Aprobado":"Reprobado"}</span>`:'<span class="muted">—</span>'}</td><td>${ex?`<span class="badge">Reimpresión · No. ${certNum(ex.n,ex.anio)}</span>`:'<span class="badge off">Nuevo</span>'}${otros.length?`<br><span class="muted">Anteriores: ${otros.map(c=>esc(c.datos.licencia)+" "+certNum(c.n,c.anio)).join(", ")}</span>`:""}</td></tr>`}).join("")}</tbody></table></div>
  <div class="bar" style="margin-top:12px"><button class="btn alt" data-act="cvall">Seleccionar todos</button><button class="btn alt" data-act="cvnone">Quitar selección</button><button class="btn" data-act="cvprev" ${selN?"":"disabled"}>Vista previa (${selN})</button><button class="btn alt" data-act="cvxls" ${selN?"":"disabled"}>Excel de los seleccionados</button>${cv.last?`<button class="btn alt" data-act="cvxlsl">Excel del último tiraje (${cv.last.length})</button>`:""}<span class="okmsg">${esc(note)}</span></div>`;
  h+=`<div class="msg">${esc(cv.msg)}</div></div>`;
  if(cv.url)h+=`<div class="panel"><h3>Vista previa · ${cv.prevN} ${cv.prevN===1?"diploma":"diplomas"}</h3>${cv.warn.length?`<div class="note" style="margin-top:0"><b>Revisa antes de descargar:</b><br>${cv.warn.map(esc).join("<br>")}</div>`:""}${cv.info&&cv.info.length?`<div class="note" style="margin-top:10px"><b>Qué se va a emitir:</b><br>${cv.info.map(esc).join("<br>")}</div>`:""}<p class="hint" style="margin-top:10px">Esto es exactamente lo que se descargará. Los números definitivos se asignan al pulsar “Descargar PDF y emitir”.</p><iframe src="${cv.url}" title="Vista previa del diploma" style="width:100%;height:74vh;border:1px solid var(--line);border-radius:8px;background:#fff"></iframe><div class="bar" style="margin-top:12px"><button class="btn" data-act="cvdl">Descargar PDF y emitir</button><button class="btn alt" data-act="cvxls">Excel de los seleccionados</button><a class="btn alt" href="${cv.url}" target="_blank" rel="noopener" style="text-decoration:none">Abrir en otra pestaña</a></div></div>`;
  const em=DB.certs.slice().sort(cv.ord==="num"?((a,b)=>b.anio-a.anio||b.n-a.n):((a,b)=>COL.compare(limpio(a.datos.nombre),limpio(b.datos.nombre))||a.anio-b.anio||a.n-b.n));
  h+=`<div class="panel"><h3>Diplomas emitidos (${em.length})</h3><div class="bar" style="margin-bottom:8px"><label>Ordenar por<select data-o="cv" data-k="ord"><option value="nombre" ${cv.ord!=="num"?"selected":""}>Nombre (A–Z)</option><option value="num" ${cv.ord==="num"?"selected":""}>Número (el más reciente primero)</option></select></label></div>${em.length?`<div class="wrap"><table class="tbl"><thead><tr><th>No.</th><th>Estudiante</th><th>D.I.P</th><th>Licencia</th><th>Fecha</th><th>Estado</th><th></th></tr></thead><tbody>${em.map(c=>`<tr><td><b>${certNum(c.n,c.anio)}</b></td><td>${esc(c.datos.nombre)}</td><td>${esc(c.datos.dip)}</td><td>${esc(c.datos.licencia)}</td><td>${fd(c.fecha)}</td><td>${c.estado==="emitido"?'<span class="badge">Emitido</span>':'<span class="badge bad">Anulado</span>'}</td><td class="n">${c.estado==="emitido"?`<button class="btn alt sm" data-act="cvone" data-id="${c.id}">PDF</button> <button class="btn alt sm" data-act="cvvoid" data-id="${c.id}">Anular</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted" style="margin:0">Todavía no se ha emitido ningún diploma.</p>`}</div>`;
  return h;
}
/* ----- Dibujo del diploma (copia la plantilla: carta horizontal, 792 x 612 pt) ----- */
const FK={normal:.965,bold:.91,italic:.951,black:.96};
function cf(doc,f,s){if(f==="black")doc.setFont("LatoBlack","normal");else doc.setFont("helvetica",f);doc.setFontSize(s*FK[f])}
function tw(doc,f,s,t){cf(doc,f,s);return doc.getTextWidth(t)}
function rich(doc,segs,cx,y0,maxW,pitch,left){
  const words=[];let cur=[];
  segs.forEach(sg=>sg.t.split(/( )/).forEach(p=>{if(p===" "){if(cur.length){words.push(cur);cur=[]}words.push(null)}else if(p!=="")cur.push({f:sg.f,s:sg.s,u:sg.u,t:p})}));
  if(cur.length)words.push(cur);
  const sp=tw(doc,"normal",14," "),wW=w=>w.reduce((a,p)=>a+tw(doc,p.f,p.s,p.t),0),lines=[];let line=[],lw=0;
  const flush=()=>{while(line.length&&line[line.length-1]===null){line.pop();lw-=sp}lines.push({w:line,width:lw});line=[];lw=0};
  words.forEach(w=>{
    if(w===null){if(line.length){line.push(null);lw+=sp}return}
    const ww=wW(w);
    if(lw+ww>maxW&&line.some(x=>x))flush();
    line.push(w);lw+=ww;
  });
  if(line.length)flush();
  lines.forEach((ln,i)=>{
    let x=left!==undefined?left:cx-ln.width/2;const y=y0+i*pitch;
    let prevU=false;
    ln.w.forEach((w,j)=>{if(w===null){const nx=ln.w[j+1];if(prevU&&nx&&nx[0].u){doc.setDrawColor(0);doc.setLineWidth(.8);doc.line(x,y+1.4,x+sp,y+1.4)}x+=sp;prevU=false;return}w.forEach(p=>{const pw=tw(doc,p.f,p.s,p.t);doc.setTextColor(0);doc.text(p.t,x,y);if(p.u){doc.setDrawColor(0);doc.setLineWidth(.8);doc.line(x,y+1.4,x+pw,y+1.4)}x+=pw;prevU=!!p.u})});
  });
  return lines.length;
}
function fitPhoto(u,w,h){return new Promise(ok=>{const t=setTimeout(()=>ok(u),2500);try{const im=new Image();im.onload=()=>{clearTimeout(t);try{const c=document.createElement("canvas"),k=4;c.width=Math.round(w*k);c.height=Math.round(h*k);const g=c.getContext("2d");if(!g){ok(u);return}const sc=Math.max(c.width/im.width,c.height/im.height),dw=im.width*sc,dh=im.height*sc;g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(im,(c.width-dw)/2,-(dh-c.height)*.15,dw,dh);ok(c.toDataURL("image/jpeg",.92))}catch(e){ok(u)}};im.onerror=()=>{clearTimeout(t);ok(u)};im.src=u}catch(e){clearTimeout(t);ok(u)}})}
async function certImg(n){const A=window.CERT_ASSETS;if(DB.cfg["firma"+n]){const u=await imgGet("cfg_firma"+n);if(u)return u}return A["firma"+n]}
function drawCert(doc,it,A,f1,f2,photo){
  const d=it.datos,esc_=(d.escuela||"Autoescuela IMASEVI");
  doc.setTextColor(0);doc.setDrawColor(0);
  doc.addImage(A.logo,"PNG",344,35,104,82);
  doc.addImage(f1,"PNG",71,462,150,44);doc.addImage(f2,"PNG",531,468,137,43);
  cf(doc,"bold",14);doc.setTextColor(192,0,0);const lab="Certificado No. ";doc.text(lab,573,54.7);doc.text(certNum(it.n,it.anio),573+doc.getTextWidth(lab),54.7);
  if(photo)doc.addImage(photo,"JPEG",618.25,69.12,135.05,116.4);
  doc.setDrawColor(0);doc.setLineWidth(.5);doc.rect(618.25,69.12,135.05,116.4);
  if(!photo){cf(doc,"normal",11);doc.setTextColor(0);doc.text("FOTO",685.9,83.3,{align:"center"})}
  const title=esc_.toUpperCase()+"-"+String(d.sucursal||"").toUpperCase();let sz=26;while(sz>14&&tw(doc,"black",sz,title)>444)sz-=.5;
  cf(doc,"black",sz);doc.setTextColor(12,53,18);doc.text(title,378.1,155.7,{align:"center"});
  doc.setTextColor(0);cf(doc,"normal",14);doc.text("Los suscritos, Director General y Directora Académica, a solicitud de la parte interesada:",410.2,209.8,{align:"center"});
  cf(doc,"bold",14);doc.text("CERTIFICA QUE:",396.1,240.3,{align:"center"});
  const nm_=String(d.nombre||"").toUpperCase();sz=22;while(sz>12&&tw(doc,"black",sz,nm_)>700)sz-=.5;
  cf(doc,"black",sz);const nw=doc.getTextWidth(nm_);doc.text(nm_,396-nw/2,277.1);doc.setLineWidth(.9);doc.line(396-nw/2,278.6,396+nw/2,278.6);
  const l1=(d.tipoDip||"Cédula")+":  ",w1=tw(doc,"black",18,l1),w2=tw(doc,"black",18,d.dip||""),x0=396-(w1+w2)/2;
  cf(doc,"black",18);doc.text(l1,x0,303.3);doc.text(d.dip||"",x0+w1,303.3);doc.line(x0+w1,304.7,x0+w1+w2,304.7);
  rich(doc,[{t:"Culminó satisfactoriamente la capacitación teórica y práctica, para optar por la Licencia de Conducir Tipo “",f:"normal",s:14},{t:String(d.licencia||""),f:"bold",s:12,u:true},{t:"”, con una duración de ",f:"normal",s:14},{t:String(d.horas),f:"bold",s:14,u:true},{t:" horas en cumplimiento de la Ley No.146 de 15 abril de 2020 en su Artículo ",f:"normal",s:14},{t:String(d.art),f:"bold",s:14,u:true},{t:" Numeral ",f:"normal",s:14},{t:String(d.numeral),f:"bold",s:14,u:true},{t:".",f:"normal",s:14}],396,331.1,716,17.2);
  const fe=it.fecha.split("-");
  rich(doc,[{t:"Dado en la República de Panamá el día ",f:"normal",s:14},{t:String(+fe[2]),f:"normal",s:14,u:true},{t:" de ",f:"normal",s:14},{t:MESN[+fe[1]-1],f:"normal",s:14,u:true},{t:" de ",f:"normal",s:14},{t:fe[0],f:"normal",s:14,u:true},{t:".",f:"normal",s:14}],396,400.4,716,17.2);
  doc.setTextColor(0);cf(doc,"italic",14);doc.text("Reconocido por la Autoridad de Tránsito y Transporte Terrestre de Panamá, Resuelto No. 380 de diciembre de 2000.",395.8,435.6,{align:"center"});
  doc.setDrawColor(0);doc.setLineWidth(.8);doc.line(36,489.4,281.3,489.4);doc.line(494.9,489.4,692.5,489.4);
  cf(doc,"bold",14);doc.text(d.dg||DB.cfg.dirGen||"",36,504.5);doc.text(d.da||DB.cfg.dirAcad||"",494.9,504.5);
  cf(doc,"normal",14);doc.text("Director General",36,521.6);doc.text("Directora Académica",494.9,521.6);doc.text(esc_,36,538.7);doc.text(esc_,494.9,538.7);
  cf(doc,"normal",7);doc.text("El presente certificado tendrá una validez de 12 meses a partir de su fecha de emisión, este es un procedimiento establecido por la Autoridad de Tránsito y Transporte Terrestre.",396,574.9,{align:"center"});
}
async function certPdf(items){
  const A=window.CERT_ASSETS;if(!A||!window.jspdf)throw new Error("Faltan recursos (certassets.js) o la herramienta de PDF. Revisa la conexión a internet.");
  const doc=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"letter"});
  doc.addFileToVFS("LatoBlack.ttf",A.fontBlack);doc.addFont("LatoBlack.ttf","LatoBlack","normal");
  const f1=await certImg(1),f2=await certImg(2);
  for(let i=0;i<items.length;i++){
    if(i>0)doc.addPage();
    const u=items[i].foto?await imgGet(items[i].foto):null;
    drawCert(doc,items[i],A,f1,f2,u?await fitPhoto(u,135.05,116.4):null);
  }
  return doc.output("blob");
}
/* ---------- Pantalla principal, acciones y arranque ---------- */
let ready=false,bootErr="",loginErr="",post=null;
let lgMode="entrar",loginOk="";
function errEs(m){m=String(m||"");
  if(/Invalid login credentials/i.test(m))return "Correo o contraseña incorrectos.";
  if(/already registered|already been registered/i.test(m))return "Ese correo ya tiene una cuenta. Usa “Ya tengo cuenta: entrar”.";
  if(/at least 6/i.test(m))return "La contraseña debe tener al menos 6 caracteres.";
  if(/signups? not allowed|sign.?ups? (are )?disabled/i.test(m))return "El registro de cuentas está desactivado en Supabase. Actívalo en Authentication > Sign In / Providers (ver README).";
  if(/invalid format|valid email|Unable to validate email/i.test(m))return "Escribe un correo válido.";
  if(/rate limit/i.test(m))return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
  return m}
function loginView(){
  const c=lgMode==="crear";
  return `<div class="panel login"><h2>${c?"Crear cuenta":"Iniciar sesión"}</h2><p class="hint">${c?"Escribe tus datos. Cuando el administrador apruebe tu cuenta y te asigne un rol, podrás trabajar. (La primera cuenta que se crea queda como administrador.)":"Usa el correo y la contraseña de tu cuenta."}</p><div class="fields" style="grid-template-columns:1fr">${c?`<label>Nombre completo<input id="lg_nombre" autocomplete="name"></label>`:""}<label>Correo<input type="email" id="lg_mail" autocomplete="username"></label><label>Contraseña${c?" (mínimo 6 caracteres)":""}<input type="password" id="lg_pass" autocomplete="${c?"new-password":"current-password"}"></label>${c?`<label>Repite la contraseña<input type="password" id="lg_pass2" autocomplete="new-password"></label>`:""}</div><div class="msg">${esc(loginErr)}</div>${loginOk?`<div class="note">${esc(loginOk)}</div>`:""}<button class="btn" data-act="${c?"signup":"login"}" style="width:100%">${c?"Crear cuenta":"Entrar"}</button><p style="text-align:center;margin:14px 0 0"><button class="lnk" data-act="lgmode" data-m="${c?"entrar":"crear"}">${c?"Ya tengo cuenta: entrar":"No tengo cuenta: crear una"}</button></p></div>`}
function pendView(){const ina=ME.rol==="inactivo";return `<div class="panel login"><h2>${ina?"Cuenta desactivada":"Cuenta pendiente de aprobación"}</h2><p class="muted">${ina?"El administrador desactivó esta cuenta. Pídele que la reactive.":"Tu cuenta ya fue creada. El administrador debe asignarte un rol para que puedas trabajar."}</p><p class="muted">Cuenta: ${esc(ME.email||"")}</p><div class="okmsg">${esc(note)}</div><button class="btn" data-act="retryme" style="width:100%">Revisar de nuevo</button><button class="btn alt" data-act="logout" style="width:100%;margin-top:8px">Salir</button></div>`}
async function signupReq(email,password,nombre){
  const r=await fetch(CX.SUPABASE_URL+"/auth/v1/signup",{method:"POST",headers:{apikey:CX.SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify({email,password,data:{nombre}})});
  const j=await r.json();if(!r.ok)throw new Error(j.msg||j.error_description||j.message||"No se pudo crear la cuenta");
  if(j.access_token){SESS={access_token:j.access_token,refresh_token:j.refresh_token};localStorage.setItem("sb_sess",JSON.stringify(SESS));return true}
  return false;
}
async function loadMe(){const p=await rest("POST","rpc/mi_perfil",{});ME=p?{id:p.id,rol:p.rol,nombre:p.nombre||"",email:p.email||""}:{rol:"pendiente",nombre:"",email:""}}
async function loadUsers(){USERS=await restAll("perfiles?select=*&order=creado_at.asc")}
function apiErr(e){let m=(e&&e.message)||String(e);try{const j=JSON.parse(m);m=j.message||j.msg||m}catch(_){}return m}
function usuariosView(){
  return `<div class="panel"><h2>Usuarios y roles</h2><p class="hint">Cada persona crea su propia cuenta en la pantalla de entrada (“No tengo cuenta: crear una”). Aquí le asignas su rol. Mientras esté en “Pendiente” no ve nada de la plataforma.</p>
  <div class="wrap"><table class="tbl"><thead><tr><th>Rol</th><th>Qué puede hacer</th></tr></thead><tbody>
  <tr><td><b>Administrador</b></td><td>Todo: usuarios, ajustes, respaldo, contabilidad, horarios, evaluaciones y diplomas.</td></tr>
  <tr><td><b>Captador</b></td><td>Registrar estudiantes, armar horarios (fechas, vehículos, instructores, inscripciones) y cobrar (registrar pagos y ver informes). Crea enlaces de evaluación. No corrige ni borra pagos ya registrados, no emite diplomas ni cambia ajustes.</td></tr>
  <tr><td><b>Académico</b></td><td>Evaluación práctica (guardarla e imprimirla) y diplomas. Ve estudiantes y reportes. No edita estudiantes, horarios ni dinero.</td></tr>
  <tr><td><b>Cajero</b></td><td>Contabilidad: cobros, corregir o borrar pagos e informes. Ve estudiantes. Nada más.</td></tr></tbody></table></div></div>
  <div class="panel"><h3>Personas con cuenta (${USERS.length})</h3>${USERS.length?`<div class="wrap"><table class="tbl"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th></th></tr></thead><tbody>${USERS.map(u=>`<tr ${u.rol==="pendiente"?'style="background:var(--warnbg)"':""}><td>${esc(u.nombre||"—")}</td><td>${esc(u.email||"")}</td><td><select data-ur="${u.id}">${Object.keys(ROLES).map(r=>`<option value="${r}" ${u.rol===r?"selected":""}>${ROLES[r]}</option>`).join("")}</select></td><td class="n"><button class="btn sm" data-act="userrol" data-id="${u.id}">Guardar rol</button> ${u.id!==ME.id?`<button class="btn alt sm" data-act="userdel" data-id="${u.id}">Eliminar</button>`:'<span class="muted">(tú)</span>'}</td></tr>`).join("")}</tbody></table></div>`:`<p class="muted">Todavía no hay cuentas.</p>`}<div class="bar" style="margin-top:12px"><button class="btn alt" data-act="userref">Actualizar lista</button><span class="okmsg">${esc(note)}</span></div></div>`;
}
function logout(){SESS=null;localStorage.removeItem("sb_sess");render()}
function render(){
  const app=$("#app");
  $("h1").textContent=DB.cfg.escuela||"Escuela de Manejo";document.title=DB.cfg.escuela||"Escuela de Manejo";
  $("#mode").textContent=REMOTE?"Datos compartidos"+(SESS&&(ME.nombre||ME.email)?" · "+(ME.nombre||ME.email)+" ("+(ROLES[ME.rol]||ME.rol)+")":""):"Modo local · este equipo";
  $("#roleBox").style.display=REMOTE?"none":"inline-flex";if(!REMOTE)$("#roleSel").value=ME.rol;
  $("#out").style.display=REMOTE&&SESS?"block":"none";
  if(!ready){app.innerHTML=`<p class="muted">Cargando…</p>`;return}
  if(bootErr){app.innerHTML=`<div class="panel"><h2>No se pudo cargar la información</h2><p class="muted">${esc(bootErr)}</p><p class="hint">Revisa tu conexión a internet y los datos del archivo config.js (guía en README.md).</p><button class="btn" data-act="retry">Reintentar</button></div>`;return}
  if(REMOTE&&!SESS){$("#tabs").innerHTML="";app.innerHTML=loginView();return}
  if(REMOTE&&!ACTIVOS.includes(ME.rol)){$("#tabs").innerHTML="";app.innerHTML=pendView();return}
  if(!tabOk(tab))tab="panel";
  $("#tabs").innerHTML=TABS.filter(([k])=>tabOk(k)).map(([k,t])=>`<button class="${tab===k?"on":""}" data-tab="${k}">${t}${k==="usuarios"&&USERS.some(u=>u.rol==="pendiente")?" ("+USERS.filter(u=>u.rol==="pendiente").length+")":""}${k==="evaluacion"&&DB.evals.some(e=>e.estado==="enviada")?" ("+DB.evals.filter(e=>e.estado==="enviada").length+")":""}</button>`).join("");
  const V={panel:dashView,estudiantes:stuView,contab:contView,horarios:horView,evaluacion:evalView,diplomas:certView,reportes:repView,usuarios:usuariosView,ajustes:setView};
  app.innerHTML=V[tab]()+(modal?modalView():"")+(sf?stuForm():"")+(ficha?fichaView():"")+(evm?evalModal():"")+(dlg?dlgView():"")+(zoom?zoomView():"");
  loadImgs();
  if(document.getElementById("evroot"))EvalCore.bind();
  if(post){const p=post;post=null;p()}
}
function readForm(){
  const d=sf.d,g=id=>$("#"+id).value.trim();
  d.nombre=g("f_nombre").replace(/\s+/g," ");d.tipoDip=document.querySelector("input[name=f_tipo]:checked").value;d.dip=g("f_dip");d.licencia=$("#f_lic").value.trim().toUpperCase().replace(/\s+/g," ");d.sucursal=$("#f_suc").value;d.costo=parseFloat($("#f_costo").value)||0;d.estado=$("#f_est").value;
}
function releaseFuture(sid){let n=0;Object.keys(S.book).forEach(k=>{if(S.book[k]===sid&&k.split("|")[0]>=today()){delete S.book[k];n++}});if(n)saveSched();return n}
const A={};
A.tab=()=>{};
A.retry=()=>{bootErr="";ready=false;render();boot();return false};
A.login=async()=>{loginErr="";loginOk="";try{await authReq("password",{email:$("#lg_mail").value.trim(),password:$("#lg_pass").value});ready=false;render();await boot();return false}catch(e){loginErr=errEs(e.message)}};
A.signup=async()=>{
  loginErr="";loginOk="";const n=$("#lg_nombre").value.trim(),m=$("#lg_mail").value.trim(),p=$("#lg_pass").value;
  if(!n||!m||!p){loginErr="Llena tu nombre, tu correo y tu contraseña.";return}
  if(p.length<6){loginErr="La contraseña debe tener al menos 6 caracteres.";return}
  if(p!==$("#lg_pass2").value){loginErr="Las contraseñas no coinciden.";return}
  try{const s=await signupReq(m,p,n);if(s){ready=false;render();await boot();return false}loginOk="Cuenta creada. Revisa tu correo para confirmarla y luego entra.";lgMode="entrar"}catch(e){loginErr=errEs(e.message)}
};
A.lgmode=t=>{lgMode=t.dataset.m;loginErr="";loginOk=""};
A.logout=()=>{logout();return false};
A.retryme=async()=>{try{await loadMe();if(ACTIVOS.includes(ME.rol)){ready=false;render();await boot();return false}setNote("Todavía no tienes rol asignado.")}catch(e){setNote(apiErr(e))}};
A.userref=async()=>{try{await loadUsers();setNote("Lista actualizada ✓")}catch(e){setNote(apiErr(e))}};
A.userrol=async t=>{const id=t.dataset.id,sel=$('select[data-ur="'+id+'"]');try{await rest("POST","rpc/cambiar_rol",{p_id:id,p_rol:sel.value});await loadUsers();if(id===ME.id)await loadMe();setNote("Rol guardado ✓")}catch(e){setNote("No se pudo cambiar el rol: "+apiErr(e))}};
A.userdel=t=>{const u=USERS.find(x=>x.id===t.dataset.id);if(!u)return;dlg={text:"Se eliminará la cuenta de "+(u.nombre||u.email)+". Si lo necesita, esa persona podrá crear una cuenta nueva. ¿Continuar?",ok:async()=>{try{await rest("POST","rpc/eliminar_usuario",{p_id:u.id});await loadUsers()}catch(e){setNote("No se pudo eliminar: "+apiErr(e))}}}};
A.refresh=()=>{sync(true);return false};
A.ct=t=>{ct=t.dataset.k};
A.ht=t=>{ht=t.dataset.k;hs=null};
A.cal=()=>{calOpen=!calOpen};
A.cfgm=()=>{cfgMode=!cfgMode};
A.mode=t=>{mode=t.dataset.m;rs=null};
A.mp=()=>{const k=cm.y*12+cm.m-1;cm={y:Math.floor(k/12),m:k%12}};
A.mn=()=>{const k=cm.y*12+cm.m+1;cm={y:Math.floor(k/12),m:k%12}};
A.day=t=>{clickDay(t.dataset.day)};
A.clear=()=>{dlg={text:"Se quitarán todas las fechas y las inscripciones del grupo actual. ¿Continuar?",ok:()=>{S.days.slice().forEach(rmDay);rs=null;saveSched()}}};
A.tog=t=>{const d=t.dataset.d,i=+t.dataset.i,c=+t.dataset.c,k=kk(d,i,c);if(active(d,i,c)){if(S.book[k])setNote("Ese auto tiene un estudiante. Libéralo primero.");else{S.off[k]=1;saveSched()}}else{delete S.off[k];saveSched()}};
A.daytog=t=>{const d=t.dataset.d,any=SLOTS.some((x,s)=>x&&S.cars.some(q=>active(d,s,q.id)));SLOTS.forEach((x,s)=>{if(x)S.cars.forEach(q=>{const k=kk(d,s,q.id);if(any){if(!S.book[k])S.off[k]=1}else delete S.off[k]})});saveSched()};
A.allon=()=>{S.off={};saveSched()};
A.rmcol=t=>{askRm(t.dataset.d)};
A.open=t=>{modal={d:t.dataset.d,i:+t.dataset.i};msg=""};
A.saveclose=()=>{modal=null;msg="";return A.savesch()};
A.savesch=async()=>{clearTimeout(tS);dirty=0;await wr("sched","sched",S);setNote("Horario guardado ✓ "+new Date().toLocaleTimeString("es-PA",{hour:"numeric",minute:"2-digit"}))};
A.pdf=()=>{pdfExport().then(render);return false};
A.yes=()=>{if(dlg.word&&$("#dw").value.trim().toUpperCase()!==dlg.word){dlg.err="Escribe la palabra "+dlg.word+" para confirmar.";return}const f=dlg.ok;dlg=null;const r=f();if(r&&r.then)return r.then(()=>{});setNote("Listo ✓")};
A.no=(t,e)=>{if(t.classList.contains("ov")&&e.target!==t)return false;dlg=null};
A.close=(t,e)=>{if(t.classList.contains("ov")&&e.target!==t)return false;modal=null;msg=""};
A.add=()=>{
  const lab=$("#stu").value.trim(),car=+$("#car").value,al=document.querySelector('input[name="alc"]:checked'),mo=al?al.value:"one",sel=[...document.querySelectorAll(".dchk:checked")].map(x=>x.value);
  const s=findAct(lab);
  if(!s){msg="Elige un estudiante registrado de la lista (debe estar activo).";return}
  if(mo==="sel"&&!sel.length){msg="Marca al menos un día.";return}
  const pa=$("#per_a")?$("#per_a").value:"",pb=$("#per_b")?$("#per_b").value:"";
  if(mo==="per"&&pa>pb){msg="La fecha “Hasta” no puede ser anterior a “Desde”.";return}
  const targets=mo==="all"?S.days:mo==="sel"?sel:mo==="per"?S.days.filter(x=>x>=pa&&x<=pb):[modal.d];let ok=0,skip=[];
  targets.forEach(day=>{
    const taken=S.cars.some(x=>S.book[kk(day,modal.i,x.id)]===s.id);
    if(!active(day,modal.i,car)||S.book[kk(day,modal.i,car)]||taken)skip.push(dNum(day));else{S.book[kk(day,modal.i,car)]=s.id;ok++}
  });
  msg=ok?s.nombre+" inscrito en "+ok+(ok===1?" día.":" días.")+(skip.length?" Omitidos (auto ocupado o ya tiene clase a esa hora): "+skip.join(", ")+".":""):"No se pudo inscribir: el auto está ocupado o el estudiante ya tiene clase a esa hora.";
  if(ok){saveSched();post=()=>{const k=$("#stu");if(k)k.focus()}}
};
A.pick=t=>{const s=stuById(t.dataset.id);$("#stu").value=stuLabel(s);$$$("#slist .sitem").forEach(b=>b.classList.toggle("on",b===t));$$$("#slist .sitem").forEach(b=>b.hidden=false);stuInfo();return false};
A.free=t=>{delete S.book[kk(modal.d,modal.i,+t.dataset.c)];msg="";saveSched()};
A.freeall=t=>{const c=+t.dataset.c,id=S.book[kk(modal.d,modal.i,c)];let q=0;S.days.forEach(day=>{const k=kk(day,modal.i,c);if(S.book[k]===id){delete S.book[k];q++}});msg="Liberado en "+q+(q===1?" día.":" días.");saveSched()};
A.archive=()=>{
  if(!S.days.length){setNote("Primero elige las fechas del grupo.");return}
  dlg={text:"Se guardará el grupo en el Historial, con sus vehículos e instructores. El grupo nuevo empieza en blanco (podrás copiar los vehículos del grupo anterior si los necesitas). ¿Continuar?",ok:()=>{
    const names={};Object.values(S.book).forEach(id=>{if(id)names[id]=nm(id)});
    const snap=JSON.parse(JSON.stringify({id:Date.now(),name:(S.name||"").trim()||("Grupo del "+fdl(S.days[0])),days:S.days,cars:S.cars,off:S.off,book:S.book,names,arch:fdl(today())}));
    S=Object.assign(fresh(),{hist:S.hist.concat([snap]),free:S.free});cfgMode=false;rs=null;calOpen=true;saveSched()}};
};
A.reset=()=>{dlg={text:"Se borrarán todas las fechas e inscripciones del grupo actual (sin archivar). Los vehículos se conservan. ¿Continuar?",ok:()=>{S=Object.assign(fresh(),{cars:S.cars,nid:S.nid,hist:S.hist,free:S.free});cfgMode=false;rs=null;calOpen=true;saveSched()}}};
A.copycars=()=>{const h=S.hist[S.hist.length-1];if(!h)return;S.cars=JSON.parse(JSON.stringify(h.cars));S.nid=Math.max(...S.cars.map(c=>c.id))+1;S.off={};saveSched();setNote("Vehículos copiados del grupo “"+h.name+"” ✓")};
A.addcar=()=>{S.cars.push({id:S.nid++,tipo:"",marca:"",placa:"",instr:""});saveSched()};
A.delcar=t=>{
  const c=+t.dataset.c;
  if(S.cars.length<2){setNote("Debe quedar al menos un vehículo.");return}
  const rm=()=>{S.cars=S.cars.filter(x=>x.id!==c);dropKeys(S.book,k=>+k[2]===c);dropKeys(S.off,k=>+k[2]===c);saveSched()};
  if(Object.keys(S.book).some(k=>+k.split("|")[2]===c&&S.book[k]))dlg={text:"Este auto tiene estudiantes inscritos. Si lo quitas, se pierden esas inscripciones. ¿Continuar?",ok:rm};else rm();
};
A.hopen=t=>{hs=+t.dataset.g;hm="est";hstu=null};
A.hback=()=>{hs=null;hstu=null};
A.hmode=t=>{hm=t.dataset.m};
A.hstu=t=>{hstu=hstu===t.dataset.id?null:t.dataset.id};
A.hpdf=()=>{pdfExport(hg()).then(render);return false};
A.hpdfstu=t=>{pdfHojas(hg(),[t.dataset.id]).then(render);return false};
A.hjall=()=>{hojasData().ids.forEach(i=>hjSel.add(i))};
A.hjnone=()=>{hjSel=new Set()};
A.hjpdf=()=>{const d=hojasData();pdfHojas(d.G,d.ids.filter(i=>hjSel.has(i))).then(render);return false};
A.pdfhoja=t=>{pdfHojas(S,[t.dataset.id]).then(render);return false};
A.hdel=()=>{const g=hg();dlg={text:"¿Eliminar “"+g.name+"” del Historial? No se puede deshacer.",ok:()=>{S.hist=S.hist.filter(x=>x.id!==g.id);hs=null;saveSched()}}};
A.hrestore=()=>{const g=hg();dlg={text:"Se cargará este grupo como grupo actual y se reemplazará el que tienes ahora (si no lo archivaste, se pierde). La copia del Historial se conserva. ¿Continuar?",ok:()=>{const c=JSON.parse(JSON.stringify(g));S=Object.assign(fresh(),{days:c.days,cars:c.cars,nid:Math.max(...c.cars.map(x=>x.id))+1,off:c.off,book:c.book,name:c.name,hist:S.hist,free:S.free});ht="horario";hs=null;calOpen=false;cfgMode=false;saveSched()}}};
/* estudiantes */
A.newstu=()=>{sf={id:null,d:{nombre:"",tipoDip:"Cédula",dip:"",licencia:"",sucursal:DB.cfg.sucursales[0]||"",costo:DB.cfg.precio||0,estado:"Activo",creado:today(),foto:"",ced:""},foto:undefined,ced:undefined,msg:""}};
A.editstu=t=>{const s=stuById(t.dataset.id);ficha=null;sf={id:s.id,d:Object.assign({},s),foto:undefined,ced:undefined,msg:"",prev:s.estado}};
A.sfbg=()=>false;
A.sfclose=()=>{sf=null};
A.sfrm=t=>{readForm();sf[t.dataset.w]=null};
A.sfsave=async()=>{
  readForm();const d=sf.d;
  if(!d.nombre||!d.dip){sf.msg="Escribe el nombre completo y el número de D.I.P.";return}
  if(!d.licencia){sf.msg="Escribe el tipo de licencia (por ejemplo A, C, D o ACD).";return}
  const nd=d.dip.replace(/\s/g,"").toLowerCase();
  if(DB.students.some(x=>x.id!==sf.id&&x.dip.replace(/\s/g,"").toLowerCase()===nd)){sf.msg="Ya existe un estudiante con ese D.I.P.";return}
  const isNew=!sf.id,id=sf.id||"s_"+uid();d.id=id;if(isNew)d.ts=Date.now();
  for(const k of ["foto","ced"]){
    if(sf[k]===undefined)continue;
    const key=id+"_"+k;
    if(sf[k]){try{await Store.put("img",key,{u:sf[k]})}catch(e){sf.msg="No se pudo guardar la foto: "+e.message;return}imgC[key]=sf[k];d[k]=key}
    else{if(d[k]){Store.del(d[k]).catch(()=>{});delete imgC[d[k]]}d[k]=""}
  }
  const i=DB.students.findIndex(x=>x.id===id);if(i>=0)DB.students[i]=d;else DB.students.push(d);
  saveStu(d);
  let extra="";if(!isNew&&sf.prev==="Activo"&&d.estado!=="Activo"){const n=releaseFuture(id);if(n)extra=" Se liberaron "+n+" horarios futuros."}
  sf=null;setNote("Estudiante guardado ✓."+extra);
};
A.delstu=()=>{
  const s=stuById(sf.id);
  if(DB.pagos.some(p=>p.sid===s.id)){sf.msg="Tiene pagos registrados, por eso no se puede eliminar. Márcalo como Retirado.";return}
  dlg={text:"¿Eliminar a "+s.nombre+"? También se quitan sus horarios. No se puede deshacer.",ok:()=>{[s.id,s.foto,s.ced].forEach(x=>x&&Store.del(x).catch(()=>{}));DB.students=DB.students.filter(x=>x.id!==s.id);Object.keys(S.book).forEach(k=>{if(S.book[k]===s.id)delete S.book[k]});saveSched();sf=null}};
};
A.ficha=t=>{ficha=t.dataset.id};
A.fclose=(t,e)=>{if(t.classList.contains("ov")&&e.target!==t)return false;ficha=null};
A.zoom=async t=>{const u=await imgGet(t.dataset.id);if(u)zoom=u};
A.zclose=()=>{zoom=null};
/* contabilidad */
A.cobros=t=>{cSel=t.dataset.id;pf=null;tab="contab";ct="cobros";ficha=null};
A.acct=t=>{Object.assign(rf,{sid:t.dataset.id,gid:"",from:"",to:"",suc:""});tab="contab";ct="informe";ficha=null};
A.paysave=()=>{
  const s=stuById(cSel);if(!s)return;
  const P=Object.assign({fecha:today(),monto:"",metodo:"Efectivo",tipo:"auto",ref:"",nota:""},pf||{});
  P.fecha=$("#p_fecha").value;P.monto=$("#p_monto").value;P.metodo=$("#p_metodo").value;P.tipo=$("#p_tipo").value;P.ref=$("#p_ref").value.trim();P.nota=$("#p_nota").value.trim();pf=P;
  const m=Math.round((parseFloat(P.monto)||0)*100)/100;
  if(!P.fecha){P.msg="Elige la fecha del pago.";return}
  if(m<=0){P.msg="Escribe un monto mayor que cero.";return}
  const saldo=Math.round(((+s.costo||0)-sum(DB.pagos.filter(p=>p.sid===s.id&&p.id!==P.id)))*100)/100;
  if(m>saldo+0.004){P.msg="El monto supera el saldo ("+money(saldo)+"). Si el costo cambió, edítalo en la ficha del estudiante.";return}
  if(P.tipo==="Cancelación"&&m<saldo-0.004){P.msg="Una cancelación debe cubrir todo el saldo ("+money(saldo)+"). Usa “Abono” para un pago parcial.";return}
  if(P.tipo==="Abono"&&m>=saldo-0.004){P.msg="Este pago cubre todo el saldo. Elige “Cancelación” o “Automático”.";return}
  const tipo=P.tipo==="auto"?(m>=saldo-0.004?"Cancelación":"Abono"):P.tipo;
  const prev=P.id?DB.pagos.find(p=>p.id===P.id):null,quien=ME.nombre||ME.email||ROLES[ME.rol]||"",ahora=new Date().toISOString();
  if(prev&&!can("pagoEditar")){P.msg="Solo el Administrador o el Cajero pueden corregir un pago ya registrado.";return}
  const rec={id:P.id||"p_"+uid(),sid:s.id,fecha:P.fecha,monto:m,metodo:P.metodo,tipo,ref:P.ref,nota:P.nota,por:prev?prev.por:quien,en:prev?prev.en:ahora};
  if(prev){rec.editadoPor=quien;rec.editadoEn=ahora}
  const i=DB.pagos.findIndex(p=>p.id===rec.id);if(i>=0)DB.pagos[i]=rec;else DB.pagos.push(rec);
  savePago(rec);pf=null;setNote("Pago guardado ✓ ("+tipo+")");
};
A.payedit=t=>{const p=DB.pagos.find(x=>x.id===t.dataset.id);pf=Object.assign({},p)};
A.paydel=t=>{const id=t.dataset.id;dlg={text:"¿Eliminar este pago? El saldo del estudiante se recalcula.",ok:()=>{DB.pagos=DB.pagos.filter(p=>p.id!==id);Store.del(id).catch(()=>{});pf=null}}};
A.paycancel=()=>{pf=null};
A.xlsacc=()=>{xlsAcc(rf).then(render);return false};
A.print=()=>{window.print();return false};
A.xlshor=()=>{xlsHor(xf).then(render);return false};
A.xlsstu=t=>{xlsHor({sid:t.dataset.id}).then(render);return false};
A.usegrp=t=>{const f=OBJ[t.dataset.o];if(!f.gid){setNote("Primero elige un grupo.");return}const g=groupById(f.gid);if(g&&g.days.length){f.from=g.days[0];f.to=g.days[g.days.length-1]}};
A.clrf=t=>{Object.assign(OBJ[t.dataset.o],{sid:"",gid:"",from:"",to:"",suc:""})};
A.evnew=()=>{evm={k:"new"}};
A.evbg=()=>false;
A.evrefresh=async()=>{try{if(REMOTE)await load();else await syncLocalEvals();setNote("Lista actualizada ✓")}catch(e){setNote("No se pudo actualizar: "+e.message)}};
A.evpick=t=>{const s=stuById(t.dataset.id);$("#en_stu").value=stuLabel(s);$$$("#enlist .sitem").forEach(b=>{b.hidden=false;b.classList.toggle("on",b===t)});evDefaults(s);return false};
A.evclose=()=>{evm=null};
A.evlink=t=>{evm={k:"link",id:t.dataset.id}};
A.evfill=t=>{evm={k:"fill",id:t.dataset.id}};
A.evview=t=>{evm={k:"view",id:t.dataset.id}};
A.evcopy=async t=>{const e=DB.evals.find(x=>x.id===t.dataset.id),u=evLink(e);let ok=false;try{await navigator.clipboard.writeText(u);ok=true}catch(_){const i=$("#lnk");if(i){i.select();try{ok=document.execCommand("copy")}catch(_2){}}}setNote(ok?"Enlace copiado ✓":"No se pudo copiar; selecciónalo y cópialo a mano.")};
A.evcreate=async()=>{
  const s=findEv($("#en_stu").value);
  const car=S.cars.find(c=>c.id===+$("#en_car").value),fecha=$("#en_fecha").value;
  if(!s){evm.msg="Elige un estudiante de la lista.";return}
  if(!car||!car.instr){evm.msg="Ese vehículo no tiene instructor asignado. Regístralo en Horarios > Vehículos e instructores.";return}
  if(!fecha){evm.msg="Elige la fecha de la evaluación.";return}
  const rec={id:"e_"+uid(),token:tokenHex(),estado:"pendiente",respuesta:null,creado:new Date().toISOString(),datos:{sid:s.id,escuela:DB.cfg.escuela||"",alumno:s.nombre,tipoDip:s.tipoDip,cedula:s.dip,licencia:s.licencia,sucursal:s.sucursal,instructor:car.instr,vehiculo:car.tipo||"",marca:car.marca||"",placa:car.placa||"",fecha,hi:$("#en_hi").value,hf:$("#en_hf").value,grupo:S.name||""}};
  try{await EV.save(rec)}catch(e){evm.msg="No se pudo crear: "+e.message;return}
  DB.evals.unshift(rec);evm={k:"link",id:rec.id};
};
A.evsend=async()=>{
  const e=DB.evals.find(x=>x.id===evm.id),{r,T}=EvalCore.refresh();
  if(!T.all){const f=EvalCore.firstMissing();if(f)f.scrollIntoView({block:"center"});evm.msg="Faltan "+T.miss+" criterios por calificar.";return}
  if(!r.fecha){evm.msg="Escribe la fecha de la evaluación.";return}
  const iso8=new Date().toISOString();let ok=false;
  try{ok=await EV.setState(Object.assign(e,{respuesta:r,estado:"enviada",enviada:iso8}),"pendiente",{estado:"enviada",respuesta:r,enviada_at:iso8})}catch(x){e.estado="pendiente";evm.msg="No se pudo enviar: "+x.message;return}
  if(!ok){e.estado="pendiente";evm.msg="Esa evaluación ya fue enviada desde el enlace del instructor. Actualiza la lista.";return}
  evm=null;setNote("Evaluación enviada ✓ Revísala y pulsa Guardar.");
};
A.evsave=async t=>{
  const e=DB.evals.find(x=>x.id===t.dataset.id);if(!e)return;const g=new Date().toISOString();
  try{const ok=await EV.setState(Object.assign(e,{estado:"guardada",guardada:g}),"enviada",{estado:"guardada",guardada_at:g});if(!ok){e.estado="enviada";setNote("No se pudo guardar; actualiza la lista.");return}}catch(x){e.estado="enviada";setNote("No se pudo guardar: "+x.message);return}
  evm=null;setNote("Evaluación guardada ✓");
};
A.evdel=t=>{
  const e=DB.evals.find(x=>x.id===t.dataset.id);if(!e)return;
  const txt=e.estado==="pendiente"?"Se anulará el enlace: el instructor ya no podrá usarlo.":e.estado==="enviada"?"Se descartará la evaluación enviada y su enlace quedará sin efecto.":"Se eliminará la evaluación guardada. No se puede deshacer.";
  dlg={text:txt+" ¿Continuar?",ok:async()=>{try{await EV.del(e.id);DB.evals=DB.evals.filter(x=>x.id!==e.id);evSel.delete(e.id);evm=null}catch(x){setNote("No se pudo eliminar: "+x.message)}}};
};
A.evall=()=>{evRows().filter(e=>e.estado==="guardada").forEach(e=>evSel.add(e.id))};
A.evnone=()=>{evSel=new Set()};
A.evpdf=()=>{pdfEval(DB.evals.filter(e=>e.estado==="guardada"&&evSel.has(e.id)).sort((a,b)=>a.datos.alumno.localeCompare(b.datos.alumno,"es"))).then(render);return false};
A.evpdf1=t=>{pdfEval(DB.evals.filter(e=>e.id===t.dataset.id)).then(render);return false};
A.cvrm=t=>{const id=t.dataset.id;cv.sids=cv.sids.filter(x=>x!==id);cv.sel.delete(id);clearCv()};
A.cvall=()=>{certCands().forEach(s=>cv.sel.add(s.id));clearCv()};
A.cvnone=()=>{cv.sel=new Set();clearCv()};
A.cvprev=async()=>{
  cv.msg="";const pl=certPlan();if(pl.err){cv.msg=pl.err;return}
  try{const blob=await certPdf(pl.items);clearCv();cv.url=URL.createObjectURL(blob);cv.warn=pl.warn;cv.info=pl.info;cv.prevN=pl.items.length}catch(e){cv.msg="No se pudo generar la vista previa: "+e.message}
};
A.cvdl=async()=>{
  cv.msg="";
  if(REMOTE){try{await reloadCerts()}catch(e){}}
  const pl=certPlan();if(pl.err){cv.msg=pl.err;return}
  let blob;try{blob=await certPdf(pl.items)}catch(e){cv.msg="No se pudo generar el PDF: "+e.message;return}
  for(const it of pl.items.filter(i=>i.isNew)){
    const rec={id:"c_"+uid(),sid:it.sid,n:it.n,anio:it.anio,fecha:it.fecha,estado:"emitido",datos:it.datos,creado:new Date().toISOString()};
    try{await Store.put("cert",rec.id,rec)}catch(e){cv.msg="No se pudo guardar el diploma: "+e.message;return}
    DB.certs.push(rec);
  }
  const ok=await saveFile(blob,"diplomas-"+today()+"-"+new Date().toTimeString().slice(0,8).replace(/:/g,"")+".pdf");
  cv.last=pl.items.map(it=>({nombre:it.datos.nombre,dip:it.datos.dip,lic:it.datos.licencia,num:certNum(it.n,it.anio)}));
  cv.sel=new Set();clearCv();
  setNote(ok?"Diplomas emitidos y PDF descargado ✓ Con “Excel del último tiraje” bajas el listado.":"Los diplomas quedaron emitidos; la descarga se canceló. Puedes reimprimirlos en la lista de abajo.");
};
A.cvxls=async()=>{cv.msg="";const rows=certCands().filter(s=>cv.sel.has(s.id)).map(s=>{const lic=licOf(s),ex=certActive(s.id,lic);return{nombre:s.nombre,dip:s.dip,lic,num:ex?certNum(ex.n,ex.anio):"Por emitir"}});if(!rows.length){cv.msg="Marca al menos un estudiante.";return}await xlsCert(rows,"listado-diplomas")};
A.cvxlsl=async()=>{if(!cv.last)return;await xlsCert(cv.last,"listado-diplomas-ultimo-tiraje")};
A.cvone=async t=>{
  const c=DB.certs.find(x=>x.id===t.dataset.id),s=stuById(c.sid);
  try{const blob=await certPdf([{isNew:false,n:c.n,anio:c.anio,fecha:c.fecha,datos:c.datos,foto:(s&&s.foto)||c.datos.fotoId||""}]);const ok=await saveFile(blob,"diploma-"+certNum(c.n,c.anio)+".pdf");setNote(ok?"PDF listo ✓":"Descarga cancelada.")}catch(e){setNote("No se pudo generar el PDF: "+e.message)}
};
A.cvvoid=t=>{const c=DB.certs.find(x=>x.id===t.dataset.id);dlg={text:"Se anulará el diploma No. "+certNum(c.n,c.anio)+" de "+c.datos.nombre+". Ese número no se vuelve a usar; podrás emitir uno nuevo.",ok:async()=>{c.estado="anulado";c.anulado=new Date().toISOString();try{await Store.put("cert",c.id,c)}catch(e){c.estado="emitido";setNote("No se pudo anular: "+e.message)}}}};
A.firmadef=t=>{const n=t.dataset.n;DB.cfg["firma"+n]=false;delete imgC["cfg_firma"+n];Store.del("cfg_firma"+n).catch(()=>{});saveCfg();setNote("Firma de la plantilla restaurada ✓")};
A.agall=()=>{const G=groupById(ag.gid)||groupById("cur");agInst(G).list.forEach(o=>ag.sel.add(o.key));clearAg()};
A.agnone=()=>{ag.sel=new Set();clearAg()};
A.agprev=async()=>{
  ag.msg="";const G=groupById(ag.gid)||groupById("cur"),list=agInst(G).list.filter(o=>ag.sel.has(o.key));
  if(!list.length){ag.msg="Marca al menos un instructor.";return}
  try{const b=await agPdf(G,list);clearAg();ag.blob=b;ag.url=URL.createObjectURL(b);ag.n=list.length}catch(e){ag.msg="No se pudo generar la vista previa: "+e.message}
};
A.agdl=async()=>{
  if(!ag.blob){ag.msg="Genera primero la vista previa.";return}
  const ok=await saveFile(ag.blob,"agenda-instructor-"+today()+"-"+new Date().toTimeString().slice(0,8).replace(/:/g,"")+".pdf");
  setNote(ok?"Agenda descargada ✓":"Descarga cancelada.");
};
/* ajustes y respaldo */
A.savecfg=()=>{
  const ls=id=>[...new Set($(id).value.split("\n").map(x=>x.trim()).filter(Boolean))];
  const su=ls("#a_suc");
  if(!su.length){setNote("Escribe al menos una sucursal.");return}
  DB.cfg.sucursales=su;DB.cfg.escuela=$("#a_escuela").value.trim()||"Escuela de Manejo";DB.cfg.dirGen=$("#a_dg").value.trim();DB.cfg.dirAcad=$("#a_da").value.trim();DB.cfg.certInicio=Object.fromEntries($("#a_cini").value.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(a=>/^\d{4}$/.test(a[0])&&+a[1]>0).map(a=>[a[0],Math.floor(+a[1])]));DB.cfg.certLic=$("#a_clic").value.split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(a=>a[0]).map(a=>({lic:a[0].toUpperCase(),horas:a[1]||"",art:a[2]||"",numeral:a[3]||""}));DB.cfg.precio=parseFloat($("#a_precio").value)||0;saveCfg();setNote("Ajustes guardados ✓");
};
A.bkup=async()=>{
  setNote("Preparando respaldo…");render();
  const imgs=await Store.imgs();
  const data={v:3,fecha:today(),students:DB.students,pagos:DB.pagos,evals:DB.evals,certs:DB.certs,cfg:DB.cfg,sched:S,imgs:imgs.map(r=>({id:r.id,u:r.data.u}))};
  const ok=await saveFile(new Blob([JSON.stringify(data)],{type:"application/json"}),"respaldo-escuela-"+today()+".json");
  setNote(ok?"Respaldo guardado ✓":"Descarga cancelada.");
};
A.wipe=()=>{dlg={word:"BORRAR",text:"Se borrarán TODOS los estudiantes, fotos, pagos, horarios, vehículos, evaluaciones, diplomas e historial. Esta acción no se puede deshacer.",ok:async()=>{
  try{await Store.clearAll();DB.students=[];DB.pagos=[];DB.evals=[];DB.certs=[];DB.cfg.firma1=false;DB.cfg.firma2=false;saveCfg();clearCv();cv.sel=new Set();cv.over={};evSel=new Set();evm=null;S=fresh();Object.keys(imgC).forEach(k=>delete imgC[k]);cSel="";pf=null;hs=null;hstu=null;hjSel=new Set();Object.assign(F,{q:"",fe:"Activo",fs:"",fl:""});Object.assign(rf,{sid:"",gid:"",from:"",to:"",suc:""});Object.assign(xf,{sid:"",gid:"",from:"",to:"",suc:""});calOpen=true;setNote("Plataforma limpia ✓ Ya puedes empezar a trabajar.")}
  catch(e){setNote("No se pudo limpiar: "+e.message)}}}};
A.rest=()=>{$("#rest").click();return false};
async function restoreAll(q){
  setNote("Restaurando…");render();
  try{
    const keep=new Set([...q.students.map(s=>s.id),...q.pagos.map(p=>p.id)]);
    for(const s of DB.students)if(!keep.has(s.id))await Store.del(s.id);
    for(const p of DB.pagos)if(!keep.has(p.id))await Store.del(p.id);
    await Store.putMany([...q.students.map(s=>({id:s.id,tipo:"student",data:s})),...q.pagos.map(p=>({id:p.id,tipo:"pago",data:p})),{id:"cfg",tipo:"cfg",data:q.cfg},{id:"sched",tipo:"sched",data:q.sched},...(q.certs||[]).map(c=>({id:c.id,tipo:"cert",data:c})),...(q.imgs||[]).map(i=>({id:i.id,tipo:"img",data:{u:i.u}}))]);
    await EV.saveMany(q.evals||[]);
    Object.keys(imgC).forEach(k=>delete imgC[k]);await load();setNote("Respaldo restaurado ✓");
  }catch(e){setNote("No se pudo restaurar: "+e.message)}
  render();
}

document.addEventListener("click",e=>{
  const t=e.target.closest("[data-tab],[data-act]");if(!t)return;
  if(t.dataset.tab){if(tabOk(t.dataset.tab))tab=t.dataset.tab;render();return}
  const f=A[t.dataset.act];if(!f)return;
  const gk=GUARD[t.dataset.act];if(gk&&!(typeof gk==="function"?gk(t):can(gk))){setNote("Tu rol no permite esa acción.");render();return}
  const r=f(t,e);
  if(r&&r.then)r.then(x=>{if(x!==false)render()});else if(r!==false)render();
});
document.addEventListener("input",e=>{
  const t=e.target;
  if(t.dataset.aj!==undefined){const e=$("#ajst");if(e){e.textContent="Tienes cambios sin guardar. Pulsa “Guardar todos los ajustes”.";e.style.color="var(--bad)";e.style.fontWeight="600"}return}
  if(t.dataset.ov){(cv.over[t.dataset.sid]=cv.over[t.dataset.sid]||{})[t.dataset.ov]=t.value;clearCv();return}
  if(t.dataset.o==="F"&&t.dataset.k==="q"){F.q=t.value;$("#stuTbl").innerHTML=stuTable();return}
  if(t.id==="en_stu"){const v=t.value.trim().toLowerCase().replace(" · "," "),ex=!!findEv(t.value)&&stuLabel(findEv(t.value)).toLowerCase()===t.value.trim().toLowerCase();$$$("#enlist .sitem").forEach(b=>{b.hidden=!ex&&!!v&&!b.dataset.q.includes(v);b.classList.toggle("on",ex&&b.dataset.q===v)});return}
  if(t.id==="stu"){stuInfo();const v=t.value.trim().toLowerCase().replace(" · "," "),ex=DB.students.some(x=>stuLabel(x).toLowerCase()===t.value.trim().toLowerCase());$$$("#slist .sitem").forEach(b=>{b.hidden=!ex&&!!v&&!b.dataset.q.includes(v);b.classList.toggle("on",ex&&b.dataset.q===v)});return}
  if("gname" in t.dataset){S.name=t.value;saveSched();return}
  if(t.dataset.car){const c=S.cars.find(x=>x.id==t.dataset.car);if(c){c[t.dataset.f]=t.value;saveSched()}}
});
document.addEventListener("change",e=>{
  const t=e.target;
  if(t.id==="roleSel"){ME.rol=t.value;if(!tabOk(tab))tab="panel";modal=null;sf=null;ficha=null;evm=null;dlg=null;render();return}
  if(t.dataset.o&&!(t.dataset.o==="F"&&t.dataset.k==="q")){OBJ[t.dataset.o][t.dataset.k]=t.value;if(t.dataset.o==="ag"){clearAg();ag.sel=new Set()}
  if(t.dataset.o==="cv"){clearCv();if(t.dataset.k==="sid"){cv.sid="";if(t.value&&!cv.sids.includes(t.value)){cv.sids.push(t.value);cv.sel.add(t.value)}}else if(!["auto","fecha","ord"].includes(t.dataset.k))cv.sel=new Set()}render();return}
  if(t.dataset.ov==="lic"){const o=cv.over[t.dataset.sid]||(cv.over[t.dataset.sid]={});o.lic=t.value.trim().toUpperCase();delete o.horas;delete o.art;delete o.numeral;clearCv();render();return}
  if(t.dataset.ag!==undefined){t.checked?ag.sel.add(t.dataset.ag):ag.sel.delete(t.dataset.ag);clearAg();render();return}
  if(t.dataset.cs){t.checked?cv.sel.add(t.dataset.cs):cv.sel.delete(t.dataset.cs);clearCv();render();return}
  if(t.id==="fg1"||t.id==="fg2"){const n=t.id.slice(2),file=t.files[0];t.value="";if(!file)return;shrinkPng(file,800).then(async u=>{await Store.put("img","cfg_firma"+n,{u});imgC["cfg_firma"+n]=u;DB.cfg["firma"+n]=true;saveCfg();setNote("Firma guardada ✓");render()}).catch(()=>{setNote("No se pudo leer esa imagen.");render()});return}
  if(t.id==="hj_g"){hjG=t.value;hjSel=new Set();render();return}
  if(t.dataset.hj){t.checked?hjSel.add(t.dataset.hj):hjSel.delete(t.dataset.hj);render();return}
  if(t.dataset.ev){t.checked?evSel.add(t.dataset.ev):evSel.delete(t.dataset.ev);render();return}
  if(t.id==="en_stu"){const s=findEv(t.value);if(s)evDefaults(s);return}
  if(t.id==="cpick"){const s=DB.students.find(x=>stuLabel(x)===t.value.trim());cSel=s?s.id:"";pf=null;render();return}
  if(t.id==="sat"){S.sat=t.checked;saveSched();render();return}
  if(t.name==="alc"){const dp=$("#dpick"),pp=$("#perpick");if(dp)dp.style.display=t.value==="sel"?"flex":"none";if(pp)pp.style.display=t.value==="per"?"flex":"none";return}
  if(t.id==="stu"){stuInfo();return}
  if(t.name==="f_tipo"){const p=t.value==="Pasaporte";$("#dipl").textContent="Número de "+(p?"pasaporte":"cédula")+" (escríbelo manualmente) *";$("#f_dip").placeholder=p?"Ej.: PA1234567":"Ej.: 8-123-4567";return}
  if(t.id==="ph_foto"||t.id==="ph_ced"){
    const k=t.id.slice(3),file=t.files[0];if(!file)return;
    shrink(file,k==="ced"?1280:800,k==="ced"?.78:.72).then(u=>{sf[k]=u;const im=$("#pv_"+k);im.removeAttribute("data-img");im.src=u}).catch(()=>{sf.msg="No se pudo leer esa imagen. Prueba con otra foto.";render()});
    return;
  }
  if(t.id==="rest"){
    const fl=t.files[0];t.value="";if(!fl)return;
    fl.text().then(x=>{let q=null;try{q=JSON.parse(x)}catch(_){}
      if(!q||!Array.isArray(q.students)||!Array.isArray(q.pagos)||!q.sched){setNote("El archivo no es un respaldo válido.");render();return}
      dlg={text:"Se reemplazarán TODOS los datos actuales (estudiantes, fotos, pagos y horarios) por los del respaldo. ¿Continuar?",ok:()=>{restoreAll(q)}};render()});
  }
});
document.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&/^lg_/.test(e.target.id)){const b=document.querySelector('[data-act="login"],[data-act="signup"]');if(b)b.click()}
  if(e.key==="Enter"&&e.target.id==="stu"){const b=document.querySelector('[data-act="add"]');if(b)b.click()}
  if(e.key==="Escape"){if(zoom)zoom=null;else if(dlg)dlg=null;else if(evm)evm=null;else if(modal)modal=null;else return;render()}
});
async function sync(force){
  if(!REMOTE||!SESS||pend>0||dirty)return;
  if(!force&&(modal||sf||dlg||ficha||evm||pf||document.activeElement.matches("input,select,textarea")))return;
  try{await loadMe();if(!ACTIVOS.includes(ME.rol)){render();return}await load();if(ME.rol==="admin")await loadUsers().catch(()=>{});if(force)setNote("Actualizado ✓");render()}catch(e){if(!SESS)render()}
}
async function boot(){
  try{
    await Store.init();
    if(REMOTE&&!SESS){ready=true;render();return}
    if(REMOTE){await loadMe();if(!ACTIVOS.includes(ME.rol)){ready=true;render();return}}
    await load();
    if(REMOTE&&ME.rol==="admin")await loadUsers().catch(()=>{USERS=[]});
  }catch(e){
    const m=apiErr(e);
    if(/Sesión vencida/.test(m)){SESS=null;localStorage.removeItem("sb_sess")}
    else if(/mi_perfil|PGRST202|schema cache/.test(m))bootErr="Falta actualizar la base de datos: ejecuta de nuevo el archivo supabase.sql completo en Supabase (README, paso 1) y recarga la página.";
    else bootErr=m;
  }
  ready=true;render();
}
setInterval(()=>sync(),30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){sync();if(!REMOTE&&ready&&tab==="evaluacion"&&!evm&&!dlg)syncLocalEvals().then(render).catch(()=>{})}});
render();boot();
