// Pruebas de la v7: la regla del autodiagnóstico, la forma de las puertas en los tres idiomas, los precios aprobados
// y la errata de Tucumán. Corre desde sitio/ con: node --test tests/puertas.test.mjs   (sin dependencias nuevas).
import { test } from "node:test";
import assert from "node:assert/strict";
import { riskLevel } from "../src/diagnostico.js";
import { PUERTAS } from "../src/puertas.js";
import { CASE_FIX } from "../src/erratas_casos.js";

const Q = [["a", "si"], ["b", "si"], ["c", "no"]];
const LANGS = ["es", "pt", "en"];

test("riskLevel: 0 o 1 coincidencias es bajo, 2 medio, 3 alto", () => {
  assert.equal(riskLevel(Q, ["no", "no", "si"]), 0);
  assert.equal(riskLevel(Q, ["si", "no", "si"]), 0);
  assert.equal(riskLevel(Q, ["si", "si", "si"]), 1);
  assert.equal(riskLevel(Q, ["si", "si", "no"]), 2);
});

test("riskLevel: las preguntas sin contestar no suman riesgo", () => {
  assert.equal(riskLevel(Q, [null, null, null]), 0);
  assert.equal(riskLevel(Q, ["si", "si", null]), 1);
});

test("los tres idiomas tienen las mismas cuatro puertas, cada una con 3 preguntas y su fuente", () => {
  const keys = ["firmo", "bot", "compro", "armo"];
  for (const lang of LANGS) {
    const p = PUERTAS[lang];
    assert.deepEqual(p.doors.map((d) => d.k), keys, lang);
    for (const d of p.doors) {
      assert.equal(d.q.length, 3, `${lang} ${d.k}`);
      for (const [, bad] of d.q) assert.ok(bad === "si" || bad === "no", `${lang} ${d.k}`);
      assert.ok(d.price.length > 0 && d.time && d.subject && d.body && d.ask, `${lang} ${d.k}`);
      assert.match(d.case.u, /^https:\/\//);
    }
    assert.equal(p.labels.levels.length, 3);
    assert.equal(p.labels.levelText.length, 3);
    assert.equal(p.stats.length, 3);
    for (const s of p.stats) assert.match(s[4], /^https:\/\//);
  }
});

test("la respuesta de riesgo de cada pregunta es la misma en los tres idiomas", () => {
  const bad = (l) => PUERTAS[l].doors.map((d) => d.q.map((x) => x[1]).join());
  assert.deepEqual(bad("pt"), bad("es"));
  assert.deepEqual(bad("en"), bad("es"));
});

test("los precios aprobados el 2026-12-01 aparecen en su puerta", () => {
  const txt = (k) => PUERTAS.es.doors.find((d) => d.k === k).price.join(" ");
  for (const x of [/20 escritos/, /USD 15 /, /USD 59 /, /USD 290 /]) assert.match(txt("firmo"), x);
  for (const x of [/USD 190/, /USD 90/]) assert.match(txt("bot"), x);
  for (const x of [/USD 490/, /USD 950/, /USD 290/]) assert.match(txt("compro"), x);
});

test("la errata de Tucumán apunta a la sentencia oficial y ya no dice que falta el fallo", () => {
  const f = Object.values(CASE_FIX)[0];
  assert.match(f.u, /^https:\/\/www\.justucuman\.gov\.ar\//);
  assert.equal(f.c, "p");
  for (const l of LANGS) assert.doesNotMatch(f[l], /Falta|missing/);
});
