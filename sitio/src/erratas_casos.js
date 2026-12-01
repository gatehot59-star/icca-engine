// Erratas de casos: reemplaza una línea de paises.js cuando aparece la fuente primaria, sin reescribir ese archivo.
// Clave: "país|URL vieja". Mismo patrón que paises_correcciones.js.
// Tucumán: sentencia 0009 del 02/02/2026, Juzgado Civil y Comercial Común de la X Nominación, Expte. 6937/24, leída completa el 2026-12-01.
const TUC = "https://www.justucuman.gov.ar/storage/adjuntos/documents/blogjurisprudencia/sentencias/1782221446.pdf";

export const CASE_FIX = {
  "ar|https://litigio.com.ar/2026/02/05/una-abogada-tucumana-debera-pagar-una-multa-por-usar-citas-inexistentes-de-chatgpt/": {
    d: "feb 2026",
    c: "p",
    u: TUC,
    es: "Tucumán, Juzgado Civil y Comercial Común de la X Nominación (sentencia 0009, 02/02/2026): multa de $620.000, el valor de una consulta escrita, por seis precedentes cuya existencia no se acreditó; un enlace del escrito remitía a chatgpt.com. Costas a cargo personal de la abogada y aviso al Tribunal de Ética y Disciplina.",
    pt: "Tucumán, Juzgado Civil y Comercial Común da X Nominación (sentença 0009, 02/02/2026): multa de ARS 620.000, o valor de uma consulta escrita, por seis precedentes cuja existência não foi comprovada; um link da peça remetia a chatgpt.com. Custas a cargo pessoal da advogada e aviso ao Tribunal de Ética y Disciplina.",
    en: "Tucumán, Juzgado Civil y Comercial Común, X Nominación (ruling 0009, 02/02/2026): a fine of ARS 620,000, the value of one written consultation, over six precedents whose existence was not proven; a link in the filing led to chatgpt.com. Costs charged to the lawyer personally and notice to the Tribunal de Ética y Disciplina.",
  },
};
