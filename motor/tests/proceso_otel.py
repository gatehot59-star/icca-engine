# python3 tests/proceso_otel.py (desde motor). No red; sin pagos reales.
import base64
import copy
import json
from pathlib import Path
import sqlite3
import subprocess
from importlib.metadata import version
from google.protobuf.json_format import MessageToDict
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.exporter.otlp.proto.common.trace_encoder import encode_spans
from opentelemetry.trace import Status, StatusCode

ROOT = Path(__file__).resolve().parents[1]

def fixture(civil=False):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE ledger(id INTEGER PRIMARY KEY, caso TEXT, traza TEXT, cents INTEGER, moneda TEXT)")
    export = InMemorySpanExporter()
    names = [("portal", "recibir"), ("agente", "aprobar"), ("caja", "asentar")]
    if civil: names=[("mesa","recibir"),("gestion","analizar"),("archivo","resolver")]
    db.execute("CREATE TABLE resolucion(id INTEGER PRIMARY KEY, caso TEXT, traza TEXT, estado TEXT)")
    tracers = []
    for service, _ in names:
        provider = TracerProvider(resource=Resource.create({"service.name":service,"service.version":"b1","deployment.environment.name":"ensayo"}))
        provider.add_span_processor(SimpleSpanProcessor(export))
        tracers.append(provider.get_tracer("icca.ensayo"))
    with tracers[0].start_as_current_span(names[0][1]) as a:
        tid = format(a.get_span_context().trace_id, "032x")
        with tracers[1].start_as_current_span(names[1][1]) as b:
            with tracers[2].start_as_current_span(names[2][1]) as c:
                if civil: db.execute("INSERT INTO resolucion VALUES (1,?,?,?)", ("X1",tid,"RESUELTO"))
                else: db.execute("INSERT INTO ledger VALUES (1,?,?,?,?)", ("X1",tid,1250,"USD"))
                db.commit()
                c.set_status(Status(StatusCode.OK))
            b.set_status(Status(StatusCode.OK))
        a.set_status(Status(StatusCode.OK))
    payload = MessageToDict(encode_spans(export.get_finished_spans()),use_integers_for_enums=True)
    # Protobuf JSON uses base64 for bytes; OTLP JSON requires hexadecimal IDs.
    for res in payload["resourceSpans"]:
        for group in res["scopeSpans"]:
            for span in group["spans"]:
                for k in ("traceId","spanId","parentSpanId"):
                    if k in span: span[k] = base64.b64decode(span[k],validate=True).hex()
    p = {"traceId":tid,"caso":"X1","ambiente":"ensayo","centavos":1250,"moneda":"USD","pasos":[{"servicio":s,"nombre":n,"version":"b1"} for s,n in names]}
    if civil: del p["centavos"],p["moneda"]; p["estadoFinal"]="RESUELTO"
    def libro():
        if civil:
            rows=db.execute("SELECT id,estado FROM resolucion WHERE caso=? AND traza=? ORDER BY id",("X1",tid)).fetchall()
            return {"caso":"X1","ambiente":"ensayo","traceId":tid,"completo":True,"registros":[{"id":str(i),"estado":v} for i,v in rows]}
        rows=db.execute("SELECT id,cents,moneda FROM ledger WHERE caso=? AND traza=? ORDER BY id",("X1",tid)).fetchall()
        return {"caso":"X1","ambiente":"ensayo","traceId":tid,"completo":True,"asientos":[{"id":str(i),"centavos":v,"moneda":m} for i,v,m in rows]}
    original={"plan":p,"otlp":payload,"libro":libro()}
    if civil: db.execute("UPDATE resolucion SET estado=? WHERE id=1",("PENDIENTE",))
    else: db.execute("INSERT INTO ledger(caso,traza,cents,moneda) SELECT caso,traza,cents,moneda FROM ledger WHERE id=1")
    db.commit()
    doble = dict(original, libro=libro()); db.close()
    return original, doble

def check(label, data, code, expected=None):
    cp=subprocess.run(["node",str(ROOT/"bin/proceso.mjs")],input=json.dumps(data),capture_output=True,text=True,timeout=10)
    out=json.loads(cp.stdout or cp.stderr)
    assert cp.returncode==code,(label,cp.returncode,out)
    states=[c["estado"] for c in out.get("controles",[])]
    if expected is not None: assert states==expected,(label,states)
    print(label,cp.returncode,out["estado"],"/".join(states) or "-",flush=True)
    return out

def main():
    print("SDK",version("opentelemetry-sdk"),"SQLite",sqlite3.sqlite_version)
    base,double=fixture(); green=["PASS"]*4
    a=check("normal",base,0,green); b=check("cargo_doble",double,1,green[:3]+["FAIL"])
    ah=a["entradas"][0]["datos"]; bh=b["entradas"][0]["datos"]
    assert ah["plan"]==bh["plan"] and ah["otlp"]==bh["otlp"] and ah["libro"]!=bh["libro"]
    print("mismo_plan=True misma_traza=True distinto_libro=True")
    for label,key,v,rc,state in [("libro_incompleto","completo",False,2,"NO MEDIDO"),("otro_caso","caso","X2",2,"NO MEDIDO"),("otro_entorno","ambiente","otro",2,"NO MEDIDO"),("sin_cargo","asientos",[],1,"FAIL"),("monto_erroneo","asientos",[{"id":"1","centavos":1251,"moneda":"USD"}],1,"FAIL"),("moneda_erronea","asientos",[{"id":"1","centavos":1250,"moneda":"EUR"}],1,"FAIL"),("fila_repetida","asientos",base["libro"]["asientos"]*2,2,"REVISAR")]:
        x=copy.deepcopy(base); x["libro"][key]=v; check(label,x,rc,green[:3]+[state])
    x=copy.deepcopy(base);x["libro"]=None;check("sin_libro",x,2,green[:3]+["NO MEDIDO"])
    for label,key,value,rc,state in [("error_servicio","status",{"code":2},1,"FAIL"),("estado_omitido","status",{},2,"NO MEDIDO"),("padre_distinto","parentSpanId","000000000000abcd",1,"FAIL")]:
        x=copy.deepcopy(base); spans=[s for r in x["otlp"]["resourceSpans"] for g in r["scopeSpans"] for s in g["spans"]];next(s for s in spans if s["name"]=="asentar")[key]=value;check(label,x,rc,["PASS","PASS",state,"PASS"])
    x=copy.deepcopy(base);x["plan"]["pasos"][2]["version"]="b2";check("otra_version",x,2,["PASS","PASS","NO MEDIDO","PASS"])
    x=copy.deepcopy(base);x["otlp"]["resourceSpans"]*=2;check("span_duplicado",x,3)
    x=copy.deepcopy(base);x["plan"]["pasos"]=[];check("plan_vacio",x,3)
    pub,stale=fixture(True);check("expediente_resuelto",pub,0,green);check("expediente_pendiente",stale,1,green[:3]+["FAIL"])
    q=copy.deepcopy(pub);q["libro"]["registros"]=[];check("expediente_sin_resolucion",q,1,green[:3]+["FAIL"])
    q=copy.deepcopy(pub);q["libro"]["completo"]=False;check("expediente_incompleto",q,2,green[:3]+["NO MEDIDO"])
    q=copy.deepcopy(pub);sp=q["otlp"]["resourceSpans"][0]["scopeSpans"][0]["spans"][0];sp["parentSpanId"]=sp["spanId"];check("ciclo",q,3)
    print("21 casos y contraste de fuentes: OK")

if __name__=="__main__": main()
