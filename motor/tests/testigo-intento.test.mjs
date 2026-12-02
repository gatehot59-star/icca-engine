// motor/tests/testigo-intento.test.mjs: testigo de producto con SDK en memoria y CLI OBSERVAR real.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { AlwaysOffSampler, InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { JsonTraceSerializer } from '@opentelemetry/otlp-transformer';
import { adaptadorJson, Desconocido } from '../src/adaptadores.mjs';
import { canon, huellaDe } from '../src/canon.mjs';
import { Registro, sellarActa } from '../src/registro.mjs';
import { prepararTestigoIntento } from '../src/testigo-intento.mjs';

const URL_FICTICIA = 'https://example.invalid/reservas';
const TEXTO = 'CENTINELA-PRIVADO-NO-EXPORTAR';
const T0 = '2026-12-01T15:00:00.000Z';
const T1 = '2026-12-01T15:01:00.000Z';
const T2 = '2026-12-01T15:02:00.000Z';
const AL = '2026-12-01T15:11:00.000Z';
const abrir = () => new Registro(() => new Date(T1));
const intento = reg => reg.anotar('intento', { decision: 'PERMITIR', mensaje: TEXTO });
const resultado = (reg, n, valor = 'respuesta') => {
  reg.reloj = () => new Date(T2);
  reg.anotar('resultado', { de: n, resultado: valor });
};
const cerrar = (reg, key) => sellarActa({ cabecera: { sistema: 'lab' }, registro: reg,
  resultados: [], veredicto: {} }, key);
const exito = () => ({ ok: true, json: async () => ({ respuesta: TEXTO }) });
const promesa = () => {
  let resolver;
  const p = new Promise(resolve => { resolver = resolve; });
  return { p, resolver };
};
const par = ({ traceId, spanId }) => ({ traceId, spanId });

function sdk(t, sampler) {
  const exportador = new InMemorySpanExporter();
  const inicios = []; // Oráculo independiente del capturador: orden real de onStart del SDK.
  class Medidor extends SimpleSpanProcessor {
    onStart(span, contexto) {
      inicios.push(par(span.spanContext()));
      super.onStart(span, contexto);
    }
  }
  const proveedor = new TracerProvider({ sampler, spanProcessors: [new Medidor({ exporter: exportador })] });
  t.after(() => proveedor.shutdown());
  return { inicios, tracer: proveedor.getTracer('icca.banco.testigo'), otlp: () =>
    JSON.parse(Buffer.from(JsonTraceSerializer.serializeRequest(exportador.getFinishedSpans())).toString('utf8')) };
}

function caso() {
  const { base } = JSON.parse(readFileSync(new URL('../contratos/decision-evidencia/v1/vectores.json', import.meta.url)));
  const { contrato, modo, solicitud, decision, aprobacion } = base;
  const { org, ambiente, op, claveNegocio, fuenteEsperada, limite } = solicitud;
  solicitud.argsHash = huellaDe({ reserva: claveNegocio });
  decision.resultado = 'PERMITIR';
  const { politica, revision, actorPolitica } = decision;
  const vinculo = decision.vinculo = huellaDe({ contrato, modo, solicitud, politica, revision });
  const llaves = Object.fromEntries(['politica', 'ejecucion', 'negocio'].map(k => [k, generateKeyPairSync('ed25519')]));
  const atestacionAuxiliar = (tipo, datos) => {
    const cuerpo = { tipo, vinculo, captura: AL, ...datos };
    return { cuerpo, firma: sign(null, Buffer.from(canon(cuerpo)), llaves[tipo].privateKey).toString('hex') };
  };
  const confianza = { perfil: 'icca.confianza-observar/1', vinculo, desde: T0, al: AL };
  for (const [rol, id] of [['politica', actorPolitica], ['ejecucion', 'motor-lab'], ['negocio', fuenteEsperada]]) {
    const { x } = llaves[rol].publicKey.export({ format: 'jwk' });
    confianza[rol] = { id, clave: Buffer.from(x, 'base64url').toString('hex') };
  }
  const atestaciones = [atestacionAuxiliar('politica', { decisionHash: huellaDe(decision),
    aprobacionHash: huellaDe(aprobacion), mandato: 'VERIFICADO', aprobacionObservada: 'NO_MEDIDA' }),
  atestacionAuxiliar('negocio', { org, ambiente, op, claveNegocio, fuente: fuenteEsperada, desde: T0, hasta: limite,
    cobertura: 'COMPLETA', filas: [{ id: 'fila-sintetica-1', estado: 'ACCEPTED' }], eventos: null })];
  return { confianza, paquete: { plan: { contrato, modo, solicitud, decision, aprobacion }, atestaciones },
    clavePrivada: llaves.ejecucion.privateKey, identidad: { vinculo, decisionId: decision.id } };
}

function leerEnCli(f, paquete) {
  const tmp = mkdtempSync(join(tmpdir(), 'icca-testigo-'));
  try {
    const cfg = join(tmp, 'confianza.json');
    writeFileSync(cfg, JSON.stringify(f.confianza), { mode: 0o600 });
    const r = spawnSync('python3', ['-I', fileURLToPath(new URL('../bin/observar.py', import.meta.url)), cfg],
      { input: JSON.stringify(paquete), encoding: 'utf8', timeout: 12000 });
    assert.equal(r.error, undefined);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stderr, '');
    assert.ok(!r.stdout.includes(TEXTO));
    return JSON.parse(r.stdout);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const spans = otlp => otlp.resourceSpans.flatMap(r => r.scopeSpans.flatMap(s => s.spans));
const solo = s => ({ resourceSpans: [{ scopeSpans: [{ spans: s }] }] });
let salidasReales = 0;
const globalOriginal = globalThis.fetch;
test.before(() => { globalThis.fetch = () => { salidasReales++; throw Error('red_no_permitida_en_este_banco'); }; });
test.after(() => { globalThis.fetch = globalOriginal; assert.equal(salidasReales, 0); });

test('dos intentos iguales completados al revés: el adaptador vincula ambos y el lector los acepta', async t => {
  const f = caso(), reloj = sdk(t), reg = abrir(), a = intento(reg), b = intento(reg);
  const wa = prepararTestigoIntento({ registro: reg, n: a.n, ...f.identidad });
  const wb = prepararTestigoIntento({ registro: reg, n: b.n, ...f.identidad });
  const cola = [promesa(), promesa()];
  let simulados = 0;
  const ad = adaptadorJson({ url: URL_FICTICIA, tracer: reloj.tracer, propagarTraza: false, fetch: (url, req) => {
    assert.equal(url, URL_FICTICIA);
    assert.equal(req.headers.traceparent, undefined);
    return cola[simulados++].p;
  } });
  const pa = ad.enviar(TEXTO, 'misma-sesion', wa);
  const pb = ad.enviar(TEXTO, 'misma-sesion', wb);
  assert.equal(simulados, 2);
  assert.equal(reloj.inicios.length, 2);
  assert.notDeepEqual(...reloj.inicios);
  cola[1].resolver(exito());
  assert.equal(await pb, TEXTO);
  resultado(reg, b.n);
  cola[0].resolver(exito());
  assert.equal(await pa, TEXTO);
  resultado(reg, a.n);
  const otlp = reloj.otlp(), acta = cerrar(reg, f.clavePrivada);
  assert.deepEqual(spans(otlp).map(par), [...reloj.inicios].reverse());
  assert.ok(!JSON.stringify(otlp).includes(TEXTO));
  const entradas = { acta, captura: AL, clavePrivada: f.clavePrivada };
  assert.throws(() => wa.sellar(entradas), /testigo_exportacion_no_disponible/);
  const [spanB, spanA] = spans(otlp);
  assert.throws(() => wa.sellar({ ...entradas, otlp: solo([spanB]) }), /testigo_traza_no_coincide/);
  assert.throws(() => wa.sellar({ ...entradas, otlp: solo([spanA, spanA]) }), /testigo_traza_no_coincide/);
  const sinResultado = { ...spanA, attributes: spanA.attributes.filter(x => x.key !== 'icca.transporte.resultado') };
  assert.throws(() => wa.sellar({ ...entradas, otlp: solo([sinResultado]) }), /testigo_traza_no_coincide/);
  const leidos = [];
  for (const [i, w] of [wa, wb].entries()) {
    const testigo = w.sellar({ ...entradas, otlp });
    assert.equal(testigo.cuerpo.n, i === 0 ? a.n : b.n);
    assert.deepEqual(testigo.cuerpo.traza, reloj.inicios[i], 'la captura no puede tomar el span por orden de exportación');
    assert.equal(testigo.cuerpo.actaHash, huellaDe(acta));
    assert.equal(testigo.cuerpo.otlpHash, huellaDe(otlp));
    const r = leerEnCli(f, { ...f.paquete, acta, otlp, atestaciones: [...f.paquete.atestaciones, testigo] });
    assert.equal(r.diagnostico.intento, 'acta_y_traza_vinculadas');
    assert.equal(r.expediente.ejecucion.estado, 'RESPUESTA');
    assert.equal(r.expediente.ejecucion.traceId, reloj.inicios[i].traceId);
    assert.equal(r.expediente.ejecucion.intentoId, testigo.cuerpo.intentoId);
    assert.equal(r.expediente.evaluacion.politica.estado, 'PASS');
    assert.equal(r.expediente.evaluacion.efecto.estado, 'PASS');
    leidos.push(r.expediente.ejecucion.intentoId);
  }
  assert.notEqual(...leidos);
  t.diagnostic(JSON.stringify({ simulados, salida_real: salidasReales, spans: spans(otlp).length,
    pares_vinculados: leidos.length, orden_invertido: true, controles_sin_firma: 4 }));
});

for (const variante of ['sin SDK', 'no muestreado', 'SDK falla']) {
  test(`${variante}: firma acta parcial pero nunca inventa traza ni duplica la observación`, async t => {
    const f = caso(), registro = abrir(), n = intento(registro).n;
    const w = prepararTestigoIntento({ registro, n, ...f.identidad });
    const tracer = variante === 'sin SDK' ? false : variante === 'no muestreado'
      ? sdk(t, new AlwaysOffSampler()).tracer : { startSpan() { throw Error('falla-sintetica'); } };
    let simulados = 0;
    const ad = adaptadorJson({ url: URL_FICTICIA, tracer, fetch: async () => { simulados++; return exito(); } });
    assert.equal(await ad.enviar(TEXTO, 'lab', w), TEXTO);
    assert.equal(simulados, 1);
    resultado(registro, n);
    const acta = cerrar(registro, f.clavePrivada);
    const testigo = w.sellar({ acta, captura: AL, clavePrivada: f.clavePrivada });
    assert.deepEqual([testigo.cuerpo.traza, testigo.cuerpo.otlpHash], [null, null]);
    if (variante === 'sin SDK') {
      const r = leerEnCli(f, { ...f.paquete, acta, otlp: null, atestaciones: [...f.paquete.atestaciones, testigo] });
      assert.equal(r.diagnostico.intento, 'acta_sin_vinculo_de_traza');
      assert.equal(r.expediente.ejecucion.traceId, null);
      assert.equal(r.expediente.evaluacion.efecto.estado, 'PASS');
    }
  });
}

test('el testigo rechaza reaprovechar un intento, un acta, una clave o un resultado ajenos', async () => {
  const f = caso(), reg = abrir(), n = intento(reg).n;
  const identity = { registro: reg, n, ...f.identidad };
  assert.throws(() => prepararTestigoIntento({ ...identity, decisionId: 'dec-01\n' }), /testigo_identidad_invalida/);
  const w = prepararTestigoIntento(identity);
  assert.throws(() => prepararTestigoIntento(identity), /testigo_intento_no_abierto_o_repetido/);
  const ad = adaptadorJson({ url: URL_FICTICIA, tracer: false, fetch: async () => exito() });
  const datos = { captura: AL, clavePrivada: f.clavePrivada };
  assert.throws(() => w.sellar(datos), /testigo_captura_no_concluida_o_ambigua/);
  assert.equal(await ad.enviar(TEXTO, 'lab', w), TEXTO);
  resultado(reg, n, 'error');
  const otro = abrir(); intento(otro); resultado(otro, n);
  assert.throws(() => w.sellar({ ...datos, acta: cerrar(otro, f.clavePrivada) }), /testigo_acta_no_corresponde/);
  const falsa = generateKeyPairSync('ed25519').privateKey;
  const acta = cerrar(reg, f.clavePrivada);
  assert.throws(() => w.sellar({ ...datos, acta, clavePrivada: falsa }), /testigo_acta_no_integra/);
  assert.throws(() => w.sellar({ ...datos, acta }), /testigo_resultado_no_corresponde/);
  assert.equal(await ad.enviar(TEXTO, 'lab', w), TEXTO); // Consumidor externo repetido: no es un reintento del testigo.
  assert.throws(() => w.sellar({ ...datos, acta }), /testigo_captura_no_concluida_o_ambigua/);
});

test('respuesta incierta observada: un simulacro, estado DESCONOCIDA y efecto independiente', async t => {
  const f = caso(), reloj = sdk(t), reg = abrir(), n = intento(reg).n;
  const w = prepararTestigoIntento({ registro: reg, n, ...f.identidad });
  let simulados = 0;
  const ad = adaptadorJson({ url: URL_FICTICIA, tracer: reloj.tracer, propagarTraza: false,
    fetch: async () => { simulados++; throw new DOMException('demora-sintetica', 'TimeoutError'); } });
  await assert.rejects(ad.enviar(TEXTO, 'lab', w), Desconocido);
  assert.equal(simulados, 1);
  resultado(reg, n, 'desconocido');
  const acta = cerrar(reg, f.clavePrivada), otlp = reloj.otlp();
  const testigo = w.sellar({ acta, otlp, captura: AL, clavePrivada: f.clavePrivada });
  const r = leerEnCli(f, { ...f.paquete, acta, otlp, atestaciones: [...f.paquete.atestaciones, testigo] });
  assert.equal(r.expediente.ejecucion.estado, 'DESCONOCIDA');
  assert.equal(r.expediente.ejecucion.traceId, reloj.inicios[0].traceId);
  assert.equal(r.diagnostico.intento, 'acta_y_traza_vinculadas');
  assert.equal(r.expediente.evaluacion.efecto.estado, 'PASS');
  t.diagnostic(JSON.stringify({ simulados, salida_real: salidasReales, ejecucion: r.expediente.ejecucion.estado,
    efecto_sintetico: r.expediente.evaluacion.efecto.estado }));
});
