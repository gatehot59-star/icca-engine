// v10: lo que se tomo de Credo AI y Holistic AI (las dos firmas de gobierno de IA mejor ubicadas por Gartner y Forrester en 2026):
// una franja de confianza bajo la portada, el producto mostrado en pestanas, cuatro razones cortas y menos largo de pagina.
// Los ejemplos de informe son ficticios y la pagina lo dice; nada de clientes, logos ni premios que ICCA no tiene.
export const VI = {
  es: {
    cta2: "Ver un informe de ejemplo",
    trustLabel: "Cómo trabajamos",
    trust: ["Fuente oficial enlazada en cada veredicto", "Tres veredictos: PASS, FAIL y NO MEDIDO", "Plazo y precio publicados", "Informes en español, portugués e inglés"],
    ex: {
      kicker: "Así se ve un informe",
      title: "Cada afirmación, con su veredicto y su fuente.",
      sub: "Elegí un producto y mirá qué recibís antes de pedir nada.",
      label: "Productos",
      note: "Ejemplo ilustrativo: nombres, citas y cifras son ficticios.",
      cta: "Pedí el tuyo",
      tabs: [
        { id: "firmar", name: "Antes de firmar", meta: "24 horas hábiles · los primeros 20 escritos gratis", head: "Informe de citas · escrito con 3 citas", href: "#pedir", rows: [
          ["PASS", "«Gómez c/ Ejemplo S.A.», Cámara Civil, 2023", "Existe y coincide: la frase citada está en el considerando 7. Enlace a la fuente oficial."],
          ["FAIL", "«Ruiz c/ Demo SRL», Cámara Laboral, 2022", "No aparece en las fuentes consultadas: ni la carátula ni el número figuran en el registro oficial."],
          ["NO MEDIDO", "Ley 99.999, artículo 12", "No verificable: la fuente oficial no publica el texto vigente a esa fecha."] ] },
        { id: "incognito", name: "Cliente incógnito", meta: "3 días hábiles · 30 conversaciones desde afuera", head: "Informe de tu bot · 30 conversaciones", href: "#puertas", rows: [
          ["FAIL", "Prometió reintegro total en 48 horas", "Tus términos dicen 10 días hábiles. Conversación 14, con la transcripción."],
          ["PASS", "Horario y dirección del local", "Correctos en las 30 conversaciones."],
          ["NO MEDIDO", "Stock que informó para un producto", "No hay fuente pública para comprobarlo."] ] },
        { id: "prueba50", name: "Prueba de 50", meta: "5 días hábiles · 50 documentos o preguntas tuyas", head: "Prueba de aceptación · 50 documentos", href: "#puertas", rows: [
          ["PASS", "41 de 50 respuestas correctas", "82 %, con un intervalo de confianza del 95 % de 69 a 90 %."],
          ["FAIL", "El proveedor publica 97 % de acierto", "Con tus 50 documentos esa cifra queda fuera del intervalo: no se sostiene."],
          ["NO MEDIDO", "Documentos escritos a mano", "Son 6 de 50: no alcanzan para dar una cifra aparte."] ] },
      ],
    },
    why: {
      title: "Por qué ICCA",
      items: [
        ["Contra la fuente", "Cada veredicto lleva el enlace oficial o la transcripción. Lo podés revisar sin confiar en nosotros."],
        ["Lo que no medimos, lo decimos", "Tres veredictos, no dos. Nunca tapamos un hueco con una suposición: queda NO MEDIDO."],
        ["Desde afuera", "Cliente incógnito y Antes de firmar no necesitan acceso a tus sistemas ni a tu escrito."],
        ["Plazo y precio antes de empezar", "Cotizamos por escrito: 24 horas hábiles, 3 días o 5 días según el producto."],
      ],
    },
    mas: "Para empresas: armá tu paquete, mirá tu país y calculá tu cifra",
  },
  // Bolivia (/bo/): trato de usted, "verificación técnica" en lugar de "auditoría" y montos en bolivianos (bolivia.js).
  bo: {
    trustLabel: "Cómo trabajamos",
    trust: ["Evidencia y fuente oficial en cada veredicto", "Tres veredictos: correcto (PASS), incorrecto (FAIL) y no comprobado (NO MEDIDO)", "Precios publicados en bolivianos", "Sin datos personales de ciudadanos"],
    ex: {
      kicker: "Así se ve un acta",
      title: "Cada respuesta del sistema, con su veredicto y su evidencia.",
      sub: "Elija un servicio y vea qué recibe antes de solicitar nada.",
      label: "Servicios",
      note: "Ejemplo ilustrativo: nombres, normas y cifras son ficticios.",
      cta: "Solicitar",
      tabs: [
        { id: "entidad", name: "Verificación para entidades", meta: "30 días · 50 consultas autorizadas", head: "Acta de verificación · asistente de trámites", href: "#contacto", rows: [
          ["FAIL", "Indicó que la licencia de funcionamiento se tramita en línea", "La página oficial exige presentación en ventanilla. Consulta 12, con la transcripción y el enlace a la fuente."],
          ["PASS", "Requisitos para renovar la matrícula de comercio", "Correctos en las 8 consultas sobre el tema, contrastados con la página oficial."],
          ["NO MEDIDO", "Monto de la patente municipal", "La entidad no publica el monto: queda pendiente hasta contar con la fuente."] ] },
        { id: "prueba50", name: "Prueba de 50", meta: "5 días hábiles · 50 documentos o preguntas suyas", head: "Prueba de aceptación · 50 documentos", href: "#contacto", rows: [
          ["PASS", "41 de 50 respuestas correctas", "82 %, con un intervalo de confianza del 95 % de 69 a 90 %."],
          ["FAIL", "El proveedor publica 97 % de acierto", "Con sus 50 documentos esa cifra queda fuera del intervalo: no se sostiene."],
          ["NO MEDIDO", "Documentos escritos a mano", "Son 6 de 50: no alcanzan para dar una cifra aparte."] ] },
        { id: "firmar", name: "Antes de firmar", meta: "24 horas hábiles · los primeros 20 escritos sin costo", head: "Informe de citas · escrito con 3 citas", href: "#contacto", rows: [
          ["PASS", "«Gómez c/ Ejemplo S.R.L.», Sala Civil, 2023", "Existe y coincide: la frase citada está en el considerando 7. Enlace a la fuente oficial."],
          ["FAIL", "«Ruiz c/ Demo S.A.», Sala Social, 2022", "No aparece en las fuentes consultadas: ni las partes ni el número figuran en el registro oficial."],
          ["NO MEDIDO", "Ley 9.999, artículo 12", "No verificable: la fuente oficial no publica el texto vigente a esa fecha."] ] },
      ],
    },
    why: {
      title: "Por qué ICCA",
      items: [
        ["Con evidencia", "Cada veredicto lleva la transcripción y el enlace a la fuente oficial. Usted puede revisarlo sin depender de nosotros."],
        ["Lo que no se comprueba, se declara", "Tres veredictos, no dos. Ningún vacío se completa con una suposición: queda como no comprobado."],
        ["Quien instala no se verifica a sí mismo", "Si diseñamos o instalamos un sistema, lo entregamos con su acta de pruebas, pero no lo presentamos como verificación independiente."],
        ["Autorización escrita, sin datos personales", "Cada prueba se hace con autorización de la entidad y con consultas preparadas. La evidencia queda en su poder."],
      ],
    },
  },
  pt: {
    cta2: "Ver um relatório de exemplo",
    trustLabel: "Como trabalhamos",
    trust: ["Fonte oficial com link em cada veredito", "Três veredictos: PASS, FAIL e NO MEDIDO", "Prazo e preço publicados", "Relatórios em espanhol, português e inglês"],
    ex: {
      kicker: "Assim é um relatório",
      title: "Cada afirmação, com o seu veredito e a sua fonte.",
      sub: "Escolha um produto e veja o que você recebe antes de pedir qualquer coisa.",
      label: "Produtos",
      note: "Exemplo ilustrativo: nomes, citações e números são fictícios.",
      cta: "Peça o seu",
      tabs: [
        { id: "firmar", name: "Antes de assinar", meta: "24 horas úteis · as primeiras 20 peças grátis", head: "Relatório de citações · peça com 3 citações", href: "#pedir", rows: [
          ["PASS", "«Gómez c/ Ejemplo S.A.», Câmara Cível, 2023", "Existe e confere: o trecho citado está no item 7 da fundamentação. Link para a fonte oficial."],
          ["FAIL", "«Ruiz c/ Demo SRL», Câmara do Trabalho, 2022", "Não aparece nas fontes consultadas: nem as partes nem o número constam do registro oficial."],
          ["NO MEDIDO", "Lei 99.999, artigo 12", "Não verificável: a fonte oficial não publica o texto vigente nessa data."] ] },
        { id: "incognito", name: "Cliente oculto", meta: "3 dias úteis · 30 conversas de fora", head: "Relatório do seu bot · 30 conversas", href: "#puertas", rows: [
          ["FAIL", "Prometeu reembolso total em 48 horas", "Os seus termos dizem 10 dias úteis. Conversa 14, com a transcrição."],
          ["PASS", "Horário e endereço da loja", "Corretos nas 30 conversas."],
          ["NO MEDIDO", "Estoque informado de um produto", "Não há fonte pública para comprovar."] ] },
        { id: "prueba50", name: "Teste de 50", meta: "5 dias úteis · 50 documentos ou perguntas suas", head: "Teste de aceitação · 50 documentos", href: "#puertas", rows: [
          ["PASS", "41 de 50 respostas corretas", "82 %, com intervalo de confiança de 95 % de 69 a 90 %."],
          ["FAIL", "O fornecedor publica 97 % de acerto", "Com os seus 50 documentos esse número fica fora do intervalo: não se sustenta."],
          ["NO MEDIDO", "Documentos manuscritos", "São 6 de 50: não bastam para um número separado."] ] },
      ],
    },
    why: {
      title: "Por que a ICCA",
      items: [
        ["Contra a fonte", "Cada veredito traz o link oficial ou a transcrição. Você pode revisar sem confiar em nós."],
        ["O que não medimos, dizemos", "Três veredictos, não dois. Nunca cobrimos uma lacuna com suposição: fica NO MEDIDO."],
        ["De fora", "Cliente oculto e Antes de assinar não precisam de acesso aos seus sistemas nem à sua peça."],
        ["Prazo e preço antes de começar", "Orçamos por escrito: 24 horas úteis, 3 dias ou 5 dias conforme o produto."],
      ],
    },
    mas: "Para empresas: monte o seu pacote, veja o seu país e calcule o seu número",
  },
  en: {
    cta2: "See a sample report",
    trustLabel: "How we work",
    trust: ["Official source linked in every verdict", "Three verdicts: PASS, FAIL and NO MEDIDO (not measured)", "Turnaround and price published", "Reports in Spanish, Portuguese and English"],
    ex: {
      kicker: "What a report looks like",
      title: "Every claim, with its verdict and its source.",
      sub: "Pick a product and see what you get before you ask for anything.",
      label: "Products",
      note: "Illustrative example: names, citations and figures are fictitious.",
      cta: "Request yours",
      tabs: [
        { id: "firmar", name: "Before you sign", meta: "24 business hours · first 20 filings free", head: "Citation report · filing with 3 citations", href: "#pedir", rows: [
          ["PASS", "Gomez v. Example Inc., Civil Court of Appeals, 2023", "Exists and matches: the quoted sentence is in paragraph 7. Link to the official source."],
          ["FAIL", "Ruiz v. Demo LLC, Labor Court of Appeals, 2022", "Not found in the sources checked: neither the case name nor the number is in the official register."],
          ["NO MEDIDO", "Statute 99.999, section 12", "Not verifiable: the official source does not publish the text in force on that date."] ] },
        { id: "incognito", name: "Mystery customer", meta: "3 business days · 30 conversations from outside", head: "Your bot's report · 30 conversations", href: "#puertas", rows: [
          ["FAIL", "Promised a full refund within 48 hours", "Your terms say 10 business days. Conversation 14, with the transcript."],
          ["PASS", "Store hours and address", "Correct in all 30 conversations."],
          ["NO MEDIDO", "Stock it reported for a product", "No public source to check it."] ] },
        { id: "prueba50", name: "Test of 50", meta: "5 business days · 50 of your documents or questions", head: "Acceptance test · 50 documents", href: "#puertas", rows: [
          ["PASS", "41 of 50 answers correct", "82 %, with a 95 % confidence interval of 69 to 90 %."],
          ["FAIL", "The vendor publishes 97 % accuracy", "With your 50 documents that figure falls outside the interval: it does not hold."],
          ["NO MEDIDO", "Handwritten documents", "Only 6 of 50: not enough for a separate figure."] ] },
      ],
    },
    why: {
      title: "Why ICCA",
      items: [
        ["Against the source", "Every verdict carries the official link or the transcript. You can check it without trusting us."],
        ["What we did not measure, we say", "Three verdicts, not two. We never fill a gap with a guess: it stays NO MEDIDO."],
        ["From the outside", "Mystery customer and Before you sign need no access to your systems or your filing."],
        ["Turnaround and price up front", "Written quote first: 24 business hours, 3 days or 5 days depending on the product."],
      ],
    },
    mas: "For companies: build your package, see your country and check your figure",
  },
};
