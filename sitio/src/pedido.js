// v8: el pedido de "Antes de firmar" desde la página. Arma un correo; no guarda ni envía nada por su cuenta.
export const MAX_CITAS = 20;
// Más o menos el largo de un enlace mailto que los programas de correo abren sin cortarlo.
export const LARGO_SEGURO = 1900;

export const S = {
  es: {
    title: "Antes de firmar: mandanos tus citas",
    sub: "Pegá sólo las citas, una por línea, tal como figuran en tu escrito. Nada del escrito ni de las partes. Los primeros 20 escritos son gratis y la respuesta llega en 24 horas hábiles.",
    citas: "Citas a verificar",
    citasHint: "Una por línea, hasta 20: tribunal, carátula o número del fallo, y año; o la norma y el artículo.",
    count: "{n} de 20 citas",
    citasError: "Pegá al menos una cita.",
    tooMany: "Son más de 20: dejá 20 y mandá el resto en otro pedido.",
    email: "Tu correo",
    emailHint: "Ahí te llega el informe.",
    emailError: "Escribí un correo con el formato vos@ejemplo.com.",
    nombre: "Tu nombre o estudio (opcional)",
    juris: "Jurisdicción o fuero (opcional)",
    jurisHint: "Nos ayuda a buscar en la fuente oficial que corresponde.",
    check: "Confirmo que no incluyo datos de las partes ni del expediente.",
    checkError: "Marcá la casilla para seguir.",
    submit: "Armar el pedido en mi correo",
    note: "Se abre tu programa de correo con el pedido listo para enviar a {to}. Esta página no guarda ni envía nada.",
    long: "El pedido es largo y algunos programas de correo lo cortan: si llega incompleto, pegá las citas directo en el mensaje.",
    done: "Si no se abrió tu correo, escribinos a {to} con las citas.",
    subject: "Antes de firmar · {n} citas",
    bodyIntro: "Pido la verificación de estas citas (Antes de firmar):",
    bodyEmail: "Correo para el informe",
    bodyNombre: "Nombre o estudio",
    bodyJuris: "Jurisdicción o fuero",
    bodyCheck: "Confirmo que no incluyo datos de las partes ni del expediente.",
    errorLabel: "Error",
  },
  pt: {
    title: "Antes de assinar: envie as suas citações",
    sub: "Cole só as citações, uma por linha, como aparecem na sua peça. Nada da peça nem das partes. As primeiras 20 peças são grátis e a resposta chega em 24 horas úteis.",
    citas: "Citações a verificar",
    citasHint: "Uma por linha, até 20: tribunal, número do processo ou do acórdão, e ano; ou a norma e o artigo.",
    count: "{n} de 20 citações",
    citasError: "Cole pelo menos uma citação.",
    tooMany: "São mais de 20: deixe 20 e envie o resto em outro pedido.",
    email: "O seu e-mail",
    emailHint: "O relatório chega aí.",
    emailError: "Escreva um e-mail no formato voce@exemplo.com.",
    nombre: "O seu nome ou escritório (opcional)",
    juris: "Jurisdição ou vara (opcional)",
    jurisHint: "Ajuda a buscar na fonte oficial correta.",
    check: "Confirmo que não incluo dados das partes nem do processo.",
    checkError: "Marque a caixa para continuar.",
    submit: "Montar o pedido no meu e-mail",
    note: "O seu programa de e-mail abre com o pedido pronto para enviar a {to}. Esta página não guarda nem envia nada.",
    long: "O pedido é longo e alguns programas de e-mail o cortam: se chegar incompleto, cole as citações direto na mensagem.",
    done: "Se o seu e-mail não abriu, escreva para {to} com as citações.",
    subject: "Antes de assinar · {n} citações",
    bodyIntro: "Peço a verificação destas citações (Antes de assinar):",
    bodyEmail: "E-mail para o relatório",
    bodyNombre: "Nome ou escritório",
    bodyJuris: "Jurisdição ou vara",
    bodyCheck: "Confirmo que não incluo dados das partes nem do processo.",
    errorLabel: "Erro",
  },
  en: {
    title: "Before you sign: send us your citations",
    sub: "Paste only the citations, one per line, exactly as they appear in your filing. Nothing from the filing or the parties. The first 20 filings are free and the answer arrives within 24 business hours.",
    citas: "Citations to verify",
    citasHint: "One per line, up to 20: court, case name or number, and year; or the statute and section.",
    count: "{n} of 20 citations",
    citasError: "Paste at least one citation.",
    tooMany: "That is more than 20: keep 20 and send the rest in another request.",
    email: "Your email",
    emailHint: "The report goes there.",
    emailError: "Enter an email address in the format you@example.com.",
    nombre: "Your name or firm (optional)",
    juris: "Jurisdiction or court (optional)",
    jurisHint: "It helps us search the right official source.",
    check: "I confirm I am not including data about the parties or the case file.",
    checkError: "Check the box to continue.",
    submit: "Draft the request in my email",
    note: "Your email program opens with the request ready to send to {to}. This page does not store or send anything.",
    long: "The request is long and some email programs cut it: if it arrives incomplete, paste the citations straight into the message.",
    done: "If your email did not open, write to {to} with the citations.",
    subject: "Before you sign · {n} citations",
    bodyIntro: "I request verification of these citations (Before you sign):",
    bodyEmail: "Email for the report",
    bodyNombre: "Name or firm",
    bodyJuris: "Jurisdiction or court",
    bodyCheck: "I confirm I am not including data about the parties or the case file.",
    errorLabel: "Error",
  },
};

export function lineasCitas(texto) {
  return String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

export function armarPedido(s, d) {
  const citas = lineasCitas(d.citas);
  const opc = (k, v) => (String(v || "").trim() ? `${s[k]}: ${String(v).trim()}` : null);
  const body = [
    s.bodyIntro,
    "",
    ...citas.map((c, i) => `${i + 1}. ${c}`),
    "",
    `${s.bodyEmail}: ${String(d.email || "").trim()}`,
    opc("bodyNombre", d.nombre),
    opc("bodyJuris", d.juris),
    s.bodyCheck,
  ].filter((x) => x !== null).join("\r\n");
  return { subject: s.subject.replace("{n}", String(citas.length)), body, n: citas.length };
}

export function mailto(to, { subject, body }) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
