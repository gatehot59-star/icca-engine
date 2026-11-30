// Tarjeta industrial: sustituye la ilustración por el dato oficial del IBGE (Brasil, publicado el 24-09-2025).
// Fuente: PINTEC Semestral, 10.167 empresas industriales de 100 o más ocupados. Mide IA en general, no sólo generativa.
const URL_IBGE = "https://agenciadenoticias.ibge.gov.br/agencia-noticias/2012-agencia-de-noticias/noticias/44551-de-2022-a-2024-percentual-de-empresas-industriais-utilizando-inteligencia-artificial-subiu-de-16-9-para-41-9";

export const IND = {
  industria: {
    es: {
      hook: "La industria ya usa IA: 41,9 % en Brasil.",
      text: "En 2024, el 41,9 % de las industrias brasileñas de 100 o más ocupados usó IA, contra 16,9 % en 2022 (IBGE; IA en general, no sólo generativa). En los casos de lectura de remitos y facturas que revisamos, la exactitud la publica el propio proveedor.",
      label: "Dato oficial",
      cases: ["IBGE, PINTEC Semestral, 2025"],
      href: URL_IBGE,
    },
    pt: {
      hook: "A indústria já usa IA: 41,9 % no Brasil.",
      text: "Em 2024, 41,9 % das indústrias brasileiras com 100 ou mais pessoas ocupadas usaram IA, contra 16,9 % em 2022 (IBGE; IA em geral, não só generativa). Nos casos de leitura de remessas e faturas que revisamos, a exatidão é divulgada pelo próprio fornecedor.",
      label: "Dado oficial",
      cases: ["IBGE, PINTEC Semestral, 2025"],
      href: URL_IBGE,
    },
    en: {
      hook: "Industry already uses AI: 41.9% in Brazil.",
      text: "In 2024, 41.9% of Brazilian industrial firms with 100+ employees used AI, up from 16.9% in 2022 (IBGE; AI in general, not only generative). In the delivery-note and invoice reading cases we reviewed, the accuracy figure is published by the vendor itself.",
      label: "Official data",
      cases: ["IBGE, PINTEC Semestral, 2025"],
      href: URL_IBGE,
    },
  },
};
