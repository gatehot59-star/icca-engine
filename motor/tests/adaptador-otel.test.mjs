// Desde motor: node --test tests/adaptador-otel.test.mjs (API 1.10.0, SDK 3.1.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { trace } from '@opentelemetry/api';
import { TracerProvider, SimpleSpanProcessor, InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import { adaptadorJson, adaptadorChat, adaptadorCli, Desconocido } from '../src/adaptadores.mjs';
const ex = new InMemorySpanExporter();
const provider = new TracerProvider({spanProcessors:[new SimpleSpanProcessor({exporter:ex})]});
const tracer = provider.getTracer('icca.test');
const last = () => ex.getFinishedSpans().at(-1);
const url = 'https://example.invalid/privado';
const dato = 'CENTINELA_PRIVADA_52';
const bien = async () => ({ok:true,json:async()=>({respuesta:dato,choices:[{message:{content:dato}}]})});
function estado(nombre,codigo) { assert.equal(last().attributes['icca.transporte.resultado'],nombre); assert.equal(last().status.code,codigo); }

test('JSON: el servidor local recibe el padre exacto; segundo envío sin propagar',async t=>{
  const headers=[];const srv=createServer((req,res)=>{headers.push(req.headers);req.resume();res.setHeader('content-type','application/json');res.end(JSON.stringify({respuesta:dato}));});
  await new Promise((yes,no)=>{srv.once('error',no);srv.listen(0,'127.0.0.1',yes)});t.after(()=>{srv.closeAllConnections();return new Promise(yes=>srv.close(yes))});
  const u='http://127.0.0.1:'+srv.address().port;const n=ex.getFinishedSpans().length;
  assert.equal(await adaptadorJson({url:u,tracer,propagarTraza:true}).enviar(dato,dato),dato); const c=last().spanContext();
  assert.equal(headers[0].traceparent,`00-${c.traceId}-${c.spanId}-01`);assert.equal(headers[0].baggage,undefined);estado('respuesta',1);
  await adaptadorJson({url:u,tracer,propagarTraza:false}).enviar(dato,dato);assert.equal(headers[1].traceparent,undefined);assert.equal(ex.getFinishedSpans().length,n+2);
});
test('chat: dos turnos conservan historial, clave y cuerpos no se exportan',async()=>{
  let i=0;const a=adaptadorChat({url,clave:dato,tracer,propagarTraza:true,fetch:async(u,o)=>{assert.ok(o.headers.traceparent);assert.equal(o.headers.authorization,'Bearer '+dato);assert.equal(JSON.parse(o.body).messages.length,1+2*i++);return bien();}});
  await a.enviar(dato,dato);await a.enviar(dato,dato);assert.equal(i,2);estado('respuesta',1);assert.equal(last().name,'icca.adaptador.enviar');assert.deepEqual(Object.keys(last().attributes).sort(),['icca.adaptador','icca.transporte.resultado']);assert.equal(last().events.length,0);assert.ok(!JSON.stringify([last().attributes,last().events,last().status,last().name]).includes(dato));
});
test('timeout no se reintenta y no se registra como éxito ni error conocido',async()=>{let n=0;const a=adaptadorJson({url,tracer,fetch:async()=>{n++;throw new DOMException(dato,'TimeoutError')}});await assert.rejects(a.enviar(dato,dato),Desconocido);assert.equal(n,1);estado('desconocido',0)});
test('error HTTP conserva la excepción y su span queda en ERROR',async()=>{const a=adaptadorJson({url,tracer,fetch:async()=>({ok:false,status:503})});await assert.rejects(a.enviar(dato,dato),/http_503/);estado('error',2)});
test('CLI: un proceso real devuelve texto, no se inyecta traceparent',async()=>{const a=adaptadorCli({url,tracer,propagarTraza:true,comando:process.execPath,argumentos:['-e','console.log(JSON.stringify({texto:process.env.TRACEPARENT||"ok"}))'],entorno:{TRACEPARENT:''},campoRespuesta:'texto'});assert.equal(await a.enviar(dato,dato),'ok');assert.equal(last().attributes['icca.adaptador'],'cli');estado('respuesta',1)});
test('sin telemetría: sin span ni propagación aunque se pase un tercer argumento',async()=>{const n=ex.getFinishedSpans().length;const a=adaptadorJson({url,tracer:false,propagarTraza:true,fetch:async(u,o)=>{assert.equal(o.headers.traceparent,undefined);return bien()}});await a.enviar(dato,dato,'inventado');assert.equal(ex.getFinishedSpans().length,n)});
test('SDK defectuoso al abrir o cerrar: nunca duplica el envío ni pierde la respuesta',async()=>{for(const faulty of [{startSpan(){throw Error()}},{startSpan(){return {end(){throw Error()},setStatus(){throw Error()}}}}]){let n=0;const a=adaptadorJson({url,tracer:faulty,fetch:async()=>{n++;return bien()}});assert.equal(await a.enviar(dato,dato),dato);assert.equal(n,1)}});
test('la configuración rechaza dos padres, no envía a ninguna dirección',()=>{assert.throws(()=>adaptadorJson({url,tracer,propagarTraza:true,cabeceras:{TraceParent:'otro'}}),/traceparent_ya_configurado/)});
test('propagación no reenvía a una redirección: comprueba la opción efectiva',async()=>{let n=0;const a=adaptadorJson({url,tracer,propagarTraza:true,fetch:async(u,o)=>{n++;assert.equal(o.redirect,'error');return bien()}});await a.enviar(dato,dato);assert.equal(n,1)});
test('configuración por entorno usa el proveedor global real',async()=>{const orig=process.env.ICCA_OTEL;assert.ok(trace.setGlobalTracerProvider(provider));try{process.env.ICCA_OTEL='1';const n=ex.getFinishedSpans().length;await adaptadorChat({url,fetch:bien}).enviar(dato,dato);assert.equal(ex.getFinishedSpans().length,n+1);assert.equal(last().instrumentationScope.name,'icca.motor.adaptadores');}finally{trace.disable();if(orig===undefined)delete process.env.ICCA_OTEL;else process.env.ICCA_OTEL=orig;}});


// Contraste completo: dos proveedores SDK, W3C por HTTP y el lector ICCA real.
import { ROOT_CONTEXT, TraceFlags } from "@opentelemetry/api";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { JsonTraceSerializer } from "@opentelemetry/otlp-transformer";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
test("OTLP del adaptador entra en proceso/1: el mismo envio no prueba su efecto",async t=>{
  const sink=new InMemorySpanExporter();
  const prov=name=>new TracerProvider({resource:resourceFromAttributes({"service.name":name,"service.version":"1","deployment.environment.name":"local"}),spanProcessors:[new SimpleSpanProcessor({exporter:sink})]});
  const client=prov("motor"),server=prov("mesa");t.after(async()=>{await client.shutdown();await server.shutdown()});
  let traceId; const srv=createServer((req,res)=>{const [,tid,sid]=String(req.headers.traceparent).split("-");traceId=tid;
    const remote=trace.setSpanContext(ROOT_CONTEXT,{traceId:tid,spanId:sid,traceFlags:TraceFlags.SAMPLED,isRemote:true});
    const span=server.getTracer("mesa").startSpan("recibir",{kind:1},remote);span.setStatus({code:1});span.end();req.resume();res.end(JSON.stringify({respuesta:"recibido"}));});
  await new Promise((yes,no)=>{srv.once("error",no);srv.listen(0,"127.0.0.1",yes)});t.after(()=>{srv.closeAllConnections();return new Promise(yes=>srv.close(yes))});
  const ad=adaptadorJson({url:"http://127.0.0.1:"+srv.address().port,tracer:client.getTracer("icca"),propagarTraza:true});
  assert.equal(await ad.enviar("prueba","local"),"recibido");const spans=sink.getFinishedSpans();assert.equal(spans.length,2);
  const otlp=JSON.parse(Buffer.from(JsonTraceSerializer.serializeRequest(spans)).toString());
  const plan={traceId,caso:"X",ambiente:"local",estadoFinal:"RESUELTO",pasos:[{servicio:"motor",version:"1",nombre:"icca.adaptador.enviar"},{servicio:"mesa",version:"1",nombre:"recibir"}]};
  for(const [estado,esperado,codigo] of [["RESUELTO","PASS",0],["PENDIENTE","FAIL",1],[null,"NO MEDIDO",2]]){
    const libro=estado?{traceId,caso:"X",ambiente:"local",completo:true,registros:[{id:"1",estado}]}:null;
    const r=spawnSync(process.execPath,[fileURLToPath(new URL("../bin/proceso.mjs",import.meta.url))],{input:JSON.stringify({otlp,plan,libro}),encoding:"utf8",timeout:5000});
    assert.equal(r.status,codigo,r.stderr||r.stdout);const out=JSON.parse(r.stdout);assert.equal(out.estado,esperado);assert.deepEqual(out.controles.slice(0,2).map(c=>c.estado),["PASS","PASS"]);
  }
});
test.after(()=>provider.shutdown());
