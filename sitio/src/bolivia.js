// Bolivia (/bo/): datos de la página para entidades y empresas bolivianas. Trato de usted, "verificación técnica" y montos en bolivianos.
// Los montos salen de los precios en dólares aprobados el 2026-12-01, al tipo de cambio oficial del Banco Central de Bolivia
// vigente el 4 de diciembre de 2026 (Bs 12,07), redondeados. La verificación para entidades es la Prueba de 50 más la segunda prueba.
export const TC = { valor: 12.07, fecha: "2026-12-04", fuente: "Banco Central de Bolivia" };
export const CONTRATACION_MENOR = 50000;
export const USD = { firmarEscrito: 15, firmarEstudio: 59, firmarColegio: 290, incognito: 190, incognitoInicial: 90, prueba50Inicial: 490, prueba50: 950, rePrueba: 290 };
export const BS = { firmarEscrito: 180, firmarEstudio: 710, firmarColegio: 3500, incognito: 2300, incognitoInicial: 1090, prueba50Inicial: 5900, prueba50: 11500, rePrueba: 3500, entidadInicial: 9400, entidad: 15000 };

export const bs = (n) => "Bs " + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const BO = {
  meta: {
    title: "ICCA Engine Bolivia · Verificación técnica de asistentes con IA",
    desc: "Verificación técnica independiente de asistentes virtuales, bots y agentes de inteligencia artificial para entidades públicas y empresas de Bolivia. Acta con evidencia y precios en bolivianos.",
  },
  skip: "Saltar al contenido",
  tag: "Bolivia",
  nav: [["#entidades", "Entidades públicas"], ["#precios", "Precios"], ["#ejemplo", "Acta de ejemplo"], ["#contacto", "Contacto"]],
  intl: "Sitio internacional",
  hero: {
    kicker: "ICCA Engine · Atención en Bolivia",
    h1: "Antes de abrir un asistente con IA a la ciudadanía, compruebe qué responde.",
    sub: "Verificación técnica independiente de asistentes virtuales, bots y agentes de inteligencia artificial de terceros. Hacemos las consultas que haría un ciudadano, registramos cada respuesta y entregamos un acta con la evidencia: qué respondió bien, qué respondió mal y qué no se pudo comprobar.",
    cta: "Solicitar una demostración",
    cta2: "Ver un acta de ejemplo",
    note: "Demostración de 20 minutos, sin costo.",
  },
  entidades: {
    title: "Para entidades públicas",
    sub: "Gobernaciones, alcaldías y gobiernos regionales que van a recibir o ya atienden con un asistente, un bot o un sistema con inteligencia artificial.",
    items: [
      { name: "Demostración", body: "El motor de pruebas funcionando frente a su equipo, presencial o por videollamada.", price: "Sin costo", plazo: "20 minutos" },
      { name: "Verificación de 30 días", body: "Sobre el asistente o sistema con IA que la entidad elija, en funcionamiento o por recibirse: 50 consultas autorizadas, acta de resultados, lista de correcciones y una segunda prueba para confirmar que se aplicaron.", price: `${bs(BS.entidadInicial)} las tres primeras entidades; luego ${bs(BS.entidad)}`, plazo: "30 días" },
      { name: "Piloto por convenio", body: "La misma verificación puede hacerse como piloto, mediante un convenio de cooperación para asistencia técnica, cuando la normativa de la entidad lo permita.", price: "Condiciones por convenio", plazo: "30 días" },
    ],
    note: "Los montos están dentro del límite de la contratación menor (hasta Bs 50.000, DS 0181). La cotización formal se entrega por escrito antes de empezar.",
  },
  precios: {
    title: "Servicios y precios en bolivianos",
    items: [
      { name: "Antes de firmar", who: "Para abogados y estudios jurídicos", body: "Verificamos las citas de su escrito en 24 horas hábiles: si cada fallo o norma existe y dice lo que se cita.", price: `Primeros 20 escritos sin costo; luego ${bs(BS.firmarEscrito)} por escrito de hasta 20 citas, ${bs(BS.firmarEstudio)} por mes por estudio o ${bs(BS.firmarColegio)} por mes por colegio.` },
      { name: "Cliente incógnito", who: "Para empresas que atienden con un bot", body: "Treinta conversaciones desde afuera, como un cliente más, en 3 días hábiles: qué promete, qué inventa y qué deja ver.", price: `${bs(BS.incognito)}; las tres primeras empresas ${bs(BS.incognitoInicial)}, a cambio de una referencia publicable.` },
      { name: "Prueba de 50", who: "Antes de contratar un sistema de IA", body: "Cincuenta documentos o preguntas suyas, con la respuesta correcta que usted define, en 5 días hábiles: cuánto acierta de verdad y con qué margen.", price: `${bs(BS.prueba50Inicial)} los tres primeros; luego ${bs(BS.prueba50)}. Segunda prueba: ${bs(BS.rePrueba)}.` },
    ],
    note: "La forma de facturación se indica en la cotización.",
  },
  pasos: {
    title: "Cómo se contrata",
    items: [
      "Usted solicita la demostración por correo y acordamos fecha.",
      "Con su equipo se elige el sistema a verificar. La entidad firma la autorización de prueba.",
      "Su unidad solicitante define la contratación según su reglamento. Nosotros entregamos la cotización por escrito.",
      "En 30 días recibe el acta, la lista de correcciones y la segunda prueba.",
    ],
  },
  contacto: {
    title: "Atención en Bolivia",
    body: "Escríbanos para coordinar la demostración. Reuniones en Yacuiba y en la ciudad de Tarija con cita previa, o por videollamada.",
    cta: "Escribir a ICCA Engine",
    subject: "Bolivia: solicitud de demostración",
  },
  foot: "Atención en Bolivia",
  top: "Volver arriba",
  disclaimer: "Los ejemplos de esta página son ilustrativos. ICCA Engine realiza verificación técnica de sistemas de inteligencia artificial de terceros; no realiza auditoría financiera ni auditoría externa gubernamental.",
};
