// v8: el pedido de Antes de firmar. Corre desde sitio/ con: node --test tests/pedido.test.mjs   (sin dependencias nuevas).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LARGO_SEGURO, MAX_CITAS, S, armarPedido, lineasCitas, mailto } from "../src/pedido.js";

test("los tres idiomas tienen los mismos textos", () => {
  const k = Object.keys(S.es).sort();
  for (const l of ["pt", "en"]) assert.deepEqual(Object.keys(S[l]).sort(), k, l);
  for (const l of ["es", "pt", "en"]) {
    assert.match(S[l].subject, /\{n\}/, l);
    assert.match(S[l].count, /\{n\}/, l);
    assert.match(S[l].note, /\{to\}/, l);
    assert.match(S[l].done, /\{to\}/, l);
  }
});

test("lineasCitas descarta líneas vacías y recorta espacios", () => {
  assert.deepEqual(lineasCitas("  a \n\n b\r\n   \n"), ["a", "b"]);
  assert.deepEqual(lineasCitas(""), []);
  assert.deepEqual(lineasCitas(undefined), []);
});

test("armarPedido numera las citas, pone la cuenta en el asunto y omite lo opcional vacío", () => {
  const p = armarPedido(S.es, { citas: "uno\ndos", email: " a@b.co ", nombre: "", juris: "  " });
  assert.equal(p.n, 2);
  assert.equal(p.subject, "Antes de firmar · 2 citas");
  assert.match(p.body, /^Pido la verificación/);
  assert.ok(p.body.includes("1. uno\r\n2. dos"));
  assert.ok(p.body.includes("Correo para el informe: a@b.co"));
  assert.ok(!p.body.includes("Nombre o estudio"));
  assert.ok(!p.body.includes("Jurisdicción o fuero"));
  const q = armarPedido(S.es, { citas: "uno", email: "a@b.co", nombre: "Estudio X", juris: "Salta" });
  assert.ok(q.body.includes("Nombre o estudio: Estudio X") && q.body.includes("Jurisdicción o fuero: Salta"));
});

test("mailto codifica asunto y cuerpo y va a la dirección dada", () => {
  const href = mailto("contacto@icca-engine.com", { subject: "a b·", body: "x&y\r\nz" });
  assert.equal(href, "mailto:contacto@icca-engine.com?subject=a%20b%C2%B7&body=x%26y%0D%0Az");
});

test("20 citas de largo normal pueden pasar el largo seguro, y el formulario lo avisa", () => {
  const citas = Array.from({ length: MAX_CITAS }, (_, i) => `Cámara Civil, «carátula ${i}», expte. ${1000 + i}/2024`).join("\n");
  const href = mailto("contacto@icca-engine.com", armarPedido(S.es, { citas, email: "a@b.co" }));
  assert.ok(href.length > LARGO_SEGURO, `largo ${href.length}`);
});
