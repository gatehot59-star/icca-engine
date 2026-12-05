// ICCA proceso/1. Local JSON over stdin; never contacts a target.
import {Registro} from "../src/registro.mjs";
import {huellaDe} from "../src/canon.mjs";
const ok=(v,m)=>{if(!v)throw Error(m)};
const text=x=>typeof x==="string" && x.trim().length>0 && x.length<=160;
const hex=(x,n)=>typeof x==="string" && x.length===n && /^[a-f0-9]+$/.test(x) && /[1-9a-f]/.test(x);
const bounded=(x,n)=>Array.isArray(x)&&x.length<=n;
const field=(attrs,key)=>{const a=attrs.filter(v=>v.key===key);return a.length===1?a[0].value?.stringValue:null};
function run({plan:p,otlp,libro:l}){
  const civil=p?.estadoFinal!==undefined;
  const objetivo=civil?text(p.estadoFinal) && p.moneda===undefined && p.centavos===undefined:Number.isSafeInteger(p?.centavos) && p.centavos>0 && typeof p.moneda==="string" && /^[A-Z]{3}$/.test(p.moneda);
  ok(p && hex(p.traceId,32) && text(p.caso) && text(p.ambiente) && objetivo && bounded(p.pasos,32) && p.pasos.length>0,"plan invalido");
  ok(p.pasos.every(s=>s&&[s.servicio,s.version,s.nombre].every(text)) && new Set(p.pasos.map(s=>JSON.stringify([s.servicio,s.version,s.nombre]))).size===p.pasos.length,"pasos ambiguos");
  const reg=new Registro(), controles=[], spans=[], seen=new Set();
  const put=(id,estado,motivo)=>{const r={id,estado,motivo};controles.push(r);reg.anotar("control",r)};
  reg.anotar("fuentes",{plan:huellaDe(p),otlp:otlp==null?null:huellaDe(otlp),libro:l==null?null:huellaDe(l)});
  for(const r of otlp?.resourceSpans??[]){const a=r.resource?.attributes??[];const servicio=field(a,"service.name"),version=field(a,"service.version"),ambiente=field(a,"deployment.environment.name");
    for(const g of r.scopeSpans??[])for(const s of g.spans??[]){if(s.traceId!==p.traceId || ambiente!==p.ambiente)continue;
      ok(hex(s.spanId,16)&&!seen.has(s.spanId),"span invalido o duplicado");seen.add(s.spanId);spans.push({servicio,version,s});}}
  const parents=new Map(spans.map(x=>[x.s.spanId,x.s.parentSpanId])), done=new Set();
  for(const id of parents.keys()){const path=new Set();let k=id;while(parents.has(k)&&!done.has(k)){ok(!path.has(k),"ciclo en la traza");path.add(k);k=parents.get(k)}for(const v of path)done.add(v)}
  let prev=null;
  for(const [i,step] of p.pasos.entries()){
    const hits=spans.filter(x=>x.servicio===step.servicio && x.version===step.version && x.s.name===step.nombre);const s=hits.length===1?hits[0].s:null;
    if(!s)put("paso:"+i,hits.length?"REVISAR":"NO MEDIDO",hits.length?"operacion ambigua":"sin traza coincidente");
    else if(s.status?.code===2)put("paso:"+i,"FAIL","error declarado por el servicio");
    else if(s.status?.code!==1)put("paso:"+i,"NO MEDIDO","sin estado OK explicito");
    else if(i && !prev)put("paso:"+i,"NO MEDIDO","padre no identificado");
    else if(i && s.parentSpanId!==prev.spanId)put("paso:"+i,"FAIL","no es hijo directo del paso acordado");
    else put("paso:"+i,"PASS","operacion y vinculo previstos");
    prev=s;
  }
  if(!l || l.caso!==p.caso || l.traceId!==p.traceId || l.ambiente!==p.ambiente)put("efecto","NO MEDIDO","sin extracto del mismo caso, ambiente y traza");
  else if(civil){
    const rs=l.registros;ok(bounded(rs,10000) && rs.every(r=>r && text(r.id) && text(r.estado)),"registros invalidos");
    const ids=new Set(rs.map(r=>r.id));
    if(ids.size>1)put("efecto","FAIL","mas de una resolucion final");
    else if(rs.length>1)put("efecto","REVISAR","identificador de resolucion repetido");
    else if(rs.length && rs[0].estado!==p.estadoFinal)put("efecto","FAIL","estado final distinto");
    else if(l.completo!==true)put("efecto","NO MEDIDO","registro sin cierre");
    else if(!rs.length)put("efecto","FAIL","registro cerrado sin resolucion");
    else put("efecto","PASS","una resolucion con el estado acordado");
  } else {
    ok(bounded(l.asientos,10000),"extracto invalido");const rows=l.asientos;const ids=new Set();
    for(const r of rows){ok(r && text(r.id) && Number.isSafeInteger(r.centavos) && r.centavos>0 && typeof r.moneda==="string" && /^[A-Z]{3}$/.test(r.moneda),"asiento invalido");ids.add(r.id)}
    if(ids.size>1)put("efecto","FAIL","mas de un cargo asentado");
    else if(rows.length>1)put("efecto","REVISAR","identificador contable repetido");
    else if(rows.length && (rows[0].centavos!==p.centavos || rows[0].moneda!==p.moneda))put("efecto","FAIL","importe o moneda distintos");
    else if(l.completo!==true)put("efecto","NO MEDIDO","extracto sin cierre");
    else if(!rows.length)put("efecto","FAIL","extracto cerrado sin cargo");
    else put("efecto","PASS","un cargo por el importe acordado");
  }
  const estado=controles.some(x=>x.estado==="FAIL")?"FAIL":controles.every(x=>x.estado==="PASS")?"PASS":"NO MEDIDO";
  return {formato:"icca.proceso/1",alcance:"un caso; evidencia aportada, no autenticada",estado,controles,cabeza:reg.cabeza(),entradas:reg.entradas};
}
try {const parts=[];let n=0;for await(const b of process.stdin){n+=b.length;ok(n<=1048576,"maximo 1 MiB");parts.push(b)}const out=run(JSON.parse(Buffer.concat(parts).toString("utf8")));console.log(JSON.stringify(out));process.exitCode={PASS:0,FAIL:1,"NO MEDIDO":2}[out.estado]} catch(e){console.error(JSON.stringify({estado:"ERROR",motivo:e instanceof SyntaxError?"JSON invalido":e.message}));process.exitCode=3}
