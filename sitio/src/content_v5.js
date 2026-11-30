// Ajustes de textos de la v5: navegación con «Tu paquete», franja por regiones, proceso en cuatro pasos y preguntas nuevas.
// Parte de T (content.js) y sólo reemplaza lo que cambió.
import { T as BASE } from "./content";

const NAV = {
  es: [["#servicios", "Servicios"], ["#paquete", "Tu paquete"], ["#tucifra", "Tu cifra"], ["#paises", "Por país"], ["#preguntas", "Preguntas"]],
  pt: [["#servicios", "Serviços"], ["#paquete", "O seu pacote"], ["#tucifra", "O seu número"], ["#paises", "Por país"], ["#preguntas", "Perguntas"]],
  en: [["#servicios", "Services"], ["#paquete", "Your package"], ["#tucifra", "Your number"], ["#paises", "By country"], ["#preguntas", "FAQ"]],
};
const COVER = {
  es: "Trabajamos en español, portugués e inglés, en cinco regiones. Elegí la tuya:",
  pt: "Trabalhamos em espanhol, português e inglês, em cinco regiões. Escolha a sua:",
  en: "We work in Spanish, Portuguese and English, across five regions. Pick yours:",
};
const SV_SUB = {
  es: "Nueve servicios en tres frentes. Se piden por separado o juntos, y cada uno tiene sus propios entregables.",
  pt: "Nove serviços em três frentes. São pedidos separados ou juntos, e cada um tem os seus próprios entregáveis.",
  en: "Nine services in three areas. Order them separately or together; each one has its own deliverables.",
};
const METHOD = {
  es: ["Cómo trabajamos", "Sea cual sea el servicio, el proceso es el mismo. Todo lo que se mide termina en uno de tres veredictos.",
    [["Alcance", "Acordamos por escrito qué se pide, qué se mide y qué no."], ["Medición o prueba", "Entradas fijas, repeticiones y controles negativos."], ["Entrega", "Lo que pediste, en el formato de cada servicio."], ["Reproducción", "Cuando hay una medición, el script y las entradas para repetirla."]]],
  pt: ["Como trabalhamos", "Seja qual for o serviço, o processo é o mesmo. Tudo o que se mede termina em um de três vereditos.",
    [["Escopo", "Combinamos por escrito o que se pede, o que se mede e o que não."], ["Medição ou teste", "Entradas fixas, repetições e controles negativos."], ["Entrega", "O que você pediu, no formato de cada serviço."], ["Reprodução", "Quando há uma medição, o script e as entradas para repeti-la."]]],
  en: ["How we work", "Whatever the service, the process is the same. Everything that is measured ends in one of three verdicts.",
    [["Scope", "We agree in writing what is requested, what is measured and what is not."], ["Measurement or test", "Fixed inputs, repeated runs and negative controls."], ["Delivery", "What you asked for, in the format of each service."], ["Reproduction", "When something was measured, the script and inputs to repeat it."]]],
};
const FAQ_NEW = {
  es: [["¿Qué recibo exactamente?", "Depende de los servicios que pidas: cada uno tiene sus entregables, y los ves en «Tu paquete». Todo lo que se mide termina en PASS, FAIL o NO MEDIDO."],
    ["¿En qué países trabajan?", "A distancia, en los países de las cinco regiones del sitio. En Estados Unidos, con empresas de habla hispana. Los informes van en español, portugués o inglés."]],
  pt: [["O que recebo exatamente?", "Depende dos serviços que você pedir: cada um tem os seus entregáveis, e você os vê em «O seu pacote». Tudo o que se mede termina em PASS, FAIL ou NO MEDIDO."],
    ["Em que países trabalham?", "À distância, nos países das cinco regiões do site. Nos Estados Unidos, com empresas de língua espanhola. Os relatórios vão em espanhol, português ou inglês."]],
  en: [["What exactly do I receive?", "It depends on the services you ask for: each one has its own deliverables, and you can see them in «Your package». Everything that is measured ends in PASS, FAIL or NO MEDIDO."],
    ["Which countries do you work in?", "Remotely, in the countries of the five regions on this site. In the United States, with Spanish-speaking businesses. Reports are delivered in Spanish, Portuguese or English."]],
};

export const T = Object.fromEntries(
  Object.entries(BASE).map(([lang, t]) => {
    const [mt, ms, steps] = METHOD[lang];
    const faqItems = t.faq.items.slice(0, -1).concat(FAQ_NEW[lang]); // la última era la de Estados Unidos
    return [
      lang,
      {
        ...t,
        nav: NAV[lang],
        cover: COVER[lang],
        sv: { ...t.sv, sub: SV_SUB[lang] },
        method: { ...t.method, title: mt, sub: ms, steps },
        faq: { ...t.faq, items: faqItems },
      },
    ];
  }),
);
