// Regla del autodiagnóstico de las puertas, aparte del componente para que la prueba use la misma función.
// q: lista de [pregunta, respuesta de riesgo]; ans: respuestas dadas ("si", "no" o null).
// Cuenta las respuestas que coinciden con la de riesgo: 0 o 1 es bajo (0), 2 es medio (1), 3 es alto (2).
export function riskLevel(q, ans) {
  const n = q.reduce((acc, [, bad], i) => acc + (ans[i] === bad ? 1 : 0), 0);
  return n <= 1 ? 0 : n === 2 ? 1 : 2;
}
