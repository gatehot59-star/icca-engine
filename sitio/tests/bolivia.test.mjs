// Bolivia (/bo/): los montos en bolivianos salen de los precios aprobados en dólares, quedan bajo la contratación menor
// y todo el texto de la página trata de usted ("se elige" es impersonal y vale; por eso no se buscan elige, pide ni mira). Correr con: node --test tests/bolivia.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { BO, BS, USD, TC, CONTRATACION_MENOR, bs } from "../src/bolivia.js";
import { VI } from "../src/vitrina.js";

test("cada monto en bolivianos es su precio en dólares al tipo de cambio, con menos de 2 % de redondeo", () => {
  for (const k of Object.keys(USD)) {
    const exacto = USD[k] * TC.valor;
    assert.ok(Math.abs(BS[k] - exacto) / exacto < 0.02, `${k}: ${BS[k]} contra ${exacto.toFixed(0)}`);
  }
});

test("la verificación para entidades es la Prueba de 50 más la segunda prueba", () => {
  assert.equal(BS.entidadInicial, BS.prueba50Inicial + BS.rePrueba);
  assert.equal(BS.entidad, BS.prueba50 + BS.rePrueba);
});

test("ningún monto pasa el límite de la contratación menor", () => {
  for (const [k, v] of Object.entries(BS)) assert.ok(v <= CONTRATACION_MENOR, `${k}: ${v}`);
});

test("los montos se escriben con punto de miles", () => {
  assert.equal(bs(9400), "Bs 9.400");
  assert.equal(bs(180), "Bs 180");
  assert.equal(bs(15000), "Bs 15.000");
});

test("el texto de Bolivia trata de usted: sin voseo ni tuteo", () => {
  const texto = JSON.stringify([BO, VI.bo]);
  const voseo = /(?<!\p{L})(elegí|pedí|mirá|mandá|escribí|calculá|armá|contanos|tenés|podés|querés|sabés|vos|tu|tus|te)(?!\p{L})/iu;
  const hallado = texto.match(voseo);
  assert.equal(hallado, null, `aparece "${hallado && hallado[0]}"`);
});

test("Bolivia no usa la palabra auditoría salvo para aclarar lo que no se hace", () => {
  const texto = JSON.stringify([BO, VI.bo]).toLowerCase();
  const usos = texto.match(/auditoría/g) || [];
  assert.equal(usos.length, 2);
  assert.ok(BO.disclaimer.includes("no realiza auditoría financiera ni auditoría externa gubernamental"));
});
