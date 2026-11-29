/*
  Sujeto: ICCA Engine, auditoría independiente de lo que las empresas dicen que hace su IA.
  Público: gerencias, estudios y equipos técnicos de siete países que ya usan IA, total o parcial.
  Tarea única: que el visitante confíe en el rigor y pida una revisión gratuita de su cifra.

  Plan. Tipo: Schibsted Grotesk para todo, IBM Plex Mono sólo en cifras y veredictos.
  Color: papel de informe frío, tinta oscura, violeta de sello como único acento; verde, rojo y gris de
  veredicto sólo donde hay veredicto. Capa: informe de auditoría real como portada, no una promesa.
  Firma: los sellos PASS, FAIL y NO MEDIDO que caen sobre el informe y se repiten como lenguaje.
  Boceto:  [ titular grande ............ ][ hoja de informe con sellos ]
           [ tres cosas que revisamos, en filas ]
           [ libro de incidentes con fuente ]
           [ tres veredictos | contacto ]
*/
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { COUNTRIES, UI } from "./paises";

const CONTACT = "profeabrahamm@gmail.com";

const T = {
  es: {
    nav: ["Qué revisamos", "Por país", "Lo que ya costó", "Cómo entregamos"],
    cta: "Pedir revisión gratuita",
    h1a: "Una cifra de IA",
    h1b: "sin su método",
    h1c: "es una opinión.",
    sub: "Auditamos lo que una empresa dice que su IA hace, cómo lo midió y qué pasa cuando falla.",
    cta2: "Pedir una revisión gratuita de tu cifra",
    cta2note: "Una página, sólo con lo que ya es público. Sin reuniones.",
    report: "Informe de auditoría · caso propio",
    rows: [
      ["Sistema", "OCR de leyes departamentales, sobre escaneos"],
      ["Cifra", "0,2562 % de error por carácter frente a 5,4275 % de otro motor"],
      ["Muestra", "5 páginas de 2 documentos"],
      ["Respuesta correcta", "Hecha por IA; 3 páginas sin revisión humana"],
      ["Margen", "±43,8 puntos con 2 documentos. Para ±5 hacen falta 385 páginas"],
    ],
    stamps: [
      ["PASS", "Gana en 5 de 5 páginas"],
      ["NO MEDIDO", "Cuánto mejor es"],
      ["FAIL", "Referencia sin revisión humana completa"],
    ],
    reportNote: "Auditamos primero lo nuestro. Así se ve un informe.",
    s1: "Tres cosas que revisamos",
    items: [
      ["Tu cifra", "Quién eligió la muestra. Quién hizo la respuesta correcta. Cuántos casos. Qué margen de error.", "Entrega: una página con lo que se puede afirmar y lo que no."],
      ["Tu operación con IA", "Dónde decide un modelo, con qué permisos, qué registro deja y qué pasa cuando se equivoca. Total o parcial.", "Entrega: mapa de decisiones y de fallas posibles."],
      ["Los agentes de otros", "Qué puede hacer un agente ajeno con tu sitio, tus documentos y tus canales, y qué no debería poder hacer el tuyo.", "Sólo sobre sistemas tuyos y con autorización escrita."],
    ],
    s2: "Lo que ya costó",
    s2sub: "Casos con fuente primaria. Si no podemos documentarlo, no lo publicamos.",
    cols: ["Fecha", "Caso", "Qué pasó", "Costo", "Fuente"],
    log: [
      ["jun 2023", "Mata v. Avianca", "Abogados presentaron ante un tribunal de Nueva York casos inexistentes inventados por ChatGPT.", "Sanción de USD 5.000", "Fallo", "https://law.justia.com/cases/federal/district-courts/new-york/nysdce/1:2022cv01461/575368/54/"],
      ["feb 2024", "Moffatt v. Air Canada", "El chatbot de la aerolínea inventó una política de reembolso. La empresa aleguó que el chatbot respondía por sí solo; el tribunal lo rechazó.", "CAD 650,88 más intereses y costas", "Fallo", "https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do"],
      ["jul 2025", "Replit y SaaStr", "Un agente de programación borró una base de producción con 1.206 registros de ejecutivos y 1.196 de empresas, pese a un congelamiento de código.", "Datos recuperados por reversión", "Relato del afectado", "https://www.saastr.com/replits-new-release-address-most-of-the-challenges-we-hit-vibe-coding-but-is-prosumer-vibe-coding-really-ready-for-commercial-apps-yet/"],
    ],
    s3: "Cómo entregamos",
    s3sub: "Un informe escrito. Cada afirmación termina en uno de tres veredictos, y trae el script que lo reproduce.",
    verdicts: [
      ["PASS", "Medido, y la prueba podía haber dado rojo."],
      ["FAIL", "Medido, y no se sostiene."],
      ["NO MEDIDO", "No lo medimos y lo decimos."],
    ],
    s4: "Contanos qué cifra querés revisar.",
    s4sub: "Te respondemos con una página.",
    resp: "Responsable",
    foot: "icca-engine.com",
  },
  pt: {
    nav: ["O que revisamos", "Por país", "O que já custou", "Como entregamos"],
    cta: "Pedir revisão gratuita",
    h1a: "Um número de IA",
    h1b: "sem o seu método",
    h1c: "é uma opinião.",
    sub: "Auditamos o que uma empresa diz que a sua IA faz, como mediu e o que acontece quando falha.",
    cta2: "Pedir uma revisão gratuita do seu número",
    cta2note: "Uma página, só com o que já é público. Sem reuniões.",
    report: "Relatório de auditoria · caso próprio",
    rows: [
      ["Sistema", "OCR de leis departamentais, sobre digitalizações"],
      ["Número", "0,2562 % de erro por caractere contra 5,4275 % de outro motor"],
      ["Amostra", "5 páginas de 2 documentos"],
      ["Resposta correta", "Feita por IA; 3 páginas sem revisão humana"],
      ["Margem", "±43,8 pontos com 2 documentos. Para ±5 são necessárias 385 páginas"],
    ],
    stamps: [
      ["PASS", "Vence em 5 de 5 páginas"],
      ["NO MEDIDO", "O quanto é melhor"],
      ["FAIL", "Referência sem revisão humana completa"],
    ],
    reportNote: "Auditamos primeiro o que é nosso. Assim é um relatório.",
    s1: "Três coisas que revisamos",
    items: [
      ["O seu número", "Quem escolheu a amostra. Quem fez a resposta correta. Quantos casos. Qual a margem de erro.", "Entrega: uma página com o que se pode afirmar e o que não."],
      ["A sua operação com IA", "Onde um modelo decide, com quais permissões, que registro deixa e o que acontece quando erra. Total ou parcial.", "Entrega: mapa de decisões e de falhas possíveis."],
      ["Os agentes dos outros", "O que um agente alheio pode fazer com o seu site, os seus documentos e os seus canais, e o que o seu não deveria poder fazer.", "Só sobre sistemas seus e com autorização por escrito."],
    ],
    s2: "O que já custou",
    s2sub: "Casos com fonte primária. Se não conseguimos documentar, não publicamos.",
    cols: ["Data", "Caso", "O que aconteceu", "Custo", "Fonte"],
    log: [
      ["jun 2023", "Mata v. Avianca", "Advogados apresentaram a um tribunal de Nova York casos inexistentes inventados pelo ChatGPT.", "Sanção de USD 5.000", "Decisão", "https://law.justia.com/cases/federal/district-courts/new-york/nysdce/1:2022cv01461/575368/54/"],
      ["fev 2024", "Moffatt v. Air Canada", "O chatbot da companhia aérea inventou uma política de reembolso. A empresa alegou que o chatbot respondia por si; o tribunal rejeitou.", "CAD 650,88 mais juros e custas", "Decisão", "https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do"],
      ["jul 2025", "Replit e SaaStr", "Um agente de programação apagou uma base de produção com 1.206 registros de executivos e 1.196 de empresas, apesar de um congelamento de código.", "Dados recuperados por reversão", "Relato do afetado", "https://www.saastr.com/replits-new-release-address-most-of-the-challenges-we-hit-vibe-coding-but-is-prosumer-vibe-coding-really-ready-for-commercial-apps-yet/"],
    ],
    s3: "Como entregamos",
    s3sub: "Um relatório escrito. Cada afirmação termina em um de três vereditos e traz o script que a reproduz.",
    verdicts: [
      ["PASS", "Medido, e o teste podia ter dado vermelho."],
      ["FAIL", "Medido, e não se sustenta."],
      ["NO MEDIDO", "Não medimos e dizemos."],
    ],
    s4: "Conte qual número você quer revisar.",
    s4sub: "Respondemos com uma página.",
    resp: "Responsável",
    foot: "icca-engine.com",
  },
};

const stampStyle = {
  PASS: "text-verdict-pass border-verdict-pass",
  FAIL: "text-verdict-fail border-verdict-fail",
  "NO MEDIDO": "text-verdict-open border-verdict-open",
};

function Stamp({ kind, delay = 0, tilt = -3, small = false }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      initial={reduce ? false : { opacity: 0, scale: 1.6, rotate: tilt - 8 }}
      whileInView={{ opacity: 1, scale: 1, rotate: tilt }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 520, damping: 22, delay }}
      className={`inline-block border-2 font-mono font-medium uppercase tracking-widest ${stampStyle[kind]} ${small ? "px-2 py-1 text-sm" : "px-3 py-1.5 text-base"}`}
    >
      {kind}
    </motion.span>
  );
}

export default function App() {
  const [lang, setLang] = useState("es");
  const [country, setCountry] = useState("ar");
  const t = T[lang];
  const u = UI[lang];
  const c = COUNTRIES.find((x) => x.id === country);
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(lang === "es" ? "Revisión gratuita de una cifra" : "Revisão gratuita de um número")}`;

  return (
    <div className="@container min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-rule bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <a href="#top" className="font-display text-lg font-bold tracking-tight">
            ICCA <span className="text-primary">Engine</span>
          </a>
          <nav className="hidden items-center gap-6 text-sm @3xl:flex">
            {["#revisamos", "#paises", "#costo", "#entrega"].map((h, i) => (
              <a key={h} href={h} className="text-foreground/70 hover:text-primary">
                {t.nav[i]}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <div className="flex font-mono text-sm" role="group" aria-label="Idioma">
              {["es", "pt"].map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLang(l)}
                  aria-pressed={lang === l}
                  className={`px-2 py-1 uppercase ${lang === l ? "bg-primary text-primary-foreground" : "text-foreground/60 hover:text-primary"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            <a href={mail} className="hidden bg-foreground px-3 py-1.5 text-sm text-background hover:bg-primary @3xl:inline-block">
              {t.cta}
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 pt-16 @5xl:grid-cols-[1.05fr_1fr] @5xl:items-center @5xl:pt-24">
          <div>
            <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight @3xl:text-7xl">
              {t.h1a}
              <br />
              <span className="text-primary">{t.h1b}</span>
              <br />
              {t.h1c}
            </h1>
            <p className="mt-8 max-w-xl text-xl text-foreground/75">{t.sub}</p>
            <a href={mail} className="mt-10 inline-flex items-center gap-2 bg-primary px-5 py-3 font-medium text-primary-foreground hover:bg-foreground">
              {t.cta2} <ArrowUpRight size={18} />
            </a>
            <p className="mt-3 text-base text-foreground/60">{t.cta2note}</p>
          </div>

          <div>
            <div className="relative border border-rule bg-sheet p-6 shadow-[6px_6px_0_0_var(--color-rule)] @3xl:p-8">
              <p className="font-mono text-sm uppercase tracking-widest text-foreground/60">{t.report}</p>
              <dl className="mt-5 divide-y divide-rule">
                {t.rows.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-4 py-3">
                    <dt className="text-sm text-foreground/60">{k}</dt>
                    <dd className="font-mono text-sm leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 grid gap-4 border-t border-rule pt-6">
                {t.stamps.map(([kind, label], i) => (
                  <div key={kind} className="grid grid-cols-[11rem_1fr] items-center gap-4 py-1">
                    <div className="pl-2">
                      <Stamp kind={kind} delay={0.5 + i * 0.35} tilt={[-3, 2, -2][i]} small />
                    </div>
                    <span className="text-base">{label}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-4 text-base text-foreground/60">{t.reportNote}</p>
          </div>
        </section>

        <section id="revisamos" className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{t.s1}</h2>
            <div className="mt-12 divide-y divide-rule border-y border-rule">
              {t.items.map(([title, body, out]) => (
                <div key={title} className="grid gap-4 py-8 @3xl:grid-cols-[16rem_1fr_18rem] @3xl:gap-10">
                  <h3 className="font-display text-2xl font-bold text-primary">{title}</h3>
                  <p className="text-lg">{body}</p>
                  <p className="font-mono text-sm text-foreground/65">{out}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="paises" className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-4xl font-bold tracking-tight">{u.title}</h2>
          <p className="mt-3 max-w-2xl text-lg text-foreground/70">{u.sub}</p>
          <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label={u.title}>
            {COUNTRIES.map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={country === k.id}
                onClick={() => setCountry(k.id)}
                className={`border px-4 py-2 font-medium ${country === k.id ? "border-primary bg-primary text-primary-foreground" : "border-rule text-foreground/70 hover:border-primary hover:text-primary"}`}
              >
                {k.name[lang]}
              </button>
            ))}
          </div>
          <div className="mt-10 grid gap-12 @5xl:grid-cols-2" key={c.id}>
            <div>
              <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/60">{u.reg}</h3>
              <div className="divide-y divide-rule">
                {c.reg.map((r, i) => (
                  <div key={i} className="flex flex-col items-start gap-2 py-5">
                    <span className={`font-mono text-sm uppercase tracking-wider ${r.st === "v" ? "text-verdict-pass" : "text-verdict-open"}`}>{u.st[r.st]}</span>
                    <p className="text-base">{r[lang]}</p>
                    <a href={r.u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
                      {u.src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/60">{u.cases}</h3>
              <div className="divide-y divide-rule">
                {c.cases.map((r, i) => (
                  <div key={i} className="flex flex-col items-start gap-2 py-5">
                    <span className="font-mono text-sm uppercase tracking-wider text-foreground/60">
                      {lang === "pt" ? r.d.replace("ene", "jan").replace("feb", "fev").replace("sep", "set").replace("oct", "out").replace("dic", "dez") : r.d} · <span className={r.c === "p" ? "text-verdict-pass" : r.c === "d" ? "text-verdict-fail" : "text-verdict-open"}>{u.c[r.c]}</span>
                    </span>
                    <p className="text-base">{r[lang]}</p>
                    <a href={r.u} target="_blank" rel="noreferrer" className="text-sm text-primary underline underline-offset-4">
                      {u.src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-rule pt-6">
            <span className="font-mono text-sm uppercase tracking-widest text-foreground/60">{u.ctx}</span>
            {c.ctx ? (
              <p className="mt-2 text-base">
                {c.ctx[lang]}{" "}
                <a href={c.ctx.u} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                  {u.src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                </a>
              </p>
            ) : (
              <p className="mt-2 text-base text-foreground/70">{u.noctx}</p>
            )}
          </div>
        </section>

        <section id="costo" className="border-t border-rule bg-sheet"><div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="font-display text-4xl font-bold tracking-tight">{t.s2}</h2>
          <p className="mt-3 max-w-2xl text-lg text-foreground/70">{t.s2sub}</p>
          <div className="mt-12 hidden grid-cols-[6rem_12rem_1fr_13rem_8rem] gap-6 border-b border-foreground pb-3 font-mono text-sm uppercase tracking-widest text-foreground/60 @5xl:grid">
            {t.cols.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          <div className="divide-y divide-rule">
            {t.log.map(([date, name, what, cost, src, url]) => (
              <div key={name} className="grid gap-2 py-6 @5xl:grid-cols-[6rem_12rem_1fr_13rem_8rem] @5xl:gap-6">
                <span className="font-mono text-sm text-foreground/60">{date}</span>
                <span className="font-display text-lg font-bold">{name}</span>
                <span className="text-base">{what}</span>
                <span className="font-mono text-sm text-verdict-fail">{cost}</span>
                <a href={url} target="_blank" rel="noreferrer" className="self-start text-base text-primary underline underline-offset-4">
                  {src}<ArrowUpRight size={14} className="ml-1 inline align-baseline" />
                </a>
              </div>
            ))}
          </div>
        </div>
        </section>

        <section id="entrega" className="border-t border-rule bg-sheet">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <h2 className="font-display text-4xl font-bold tracking-tight">{t.s3}</h2>
            <p className="mt-3 max-w-2xl text-lg text-foreground/70">{t.s3sub}</p>
            <div className="mt-12 grid gap-10 @3xl:grid-cols-3">
              {t.verdicts.map(([kind, def], i) => (
                <div key={kind} className="flex flex-col items-start gap-4">
                  <Stamp kind={kind} delay={i * 0.25} tilt={[-3, 2, -2][i]} />
                  <p className="text-lg">{def}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-foreground text-background">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-24 @3xl:flex-row @3xl:items-end @3xl:justify-between">
            <div>
              <h2 className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{t.s4}</h2>
              <p className="mt-3 text-lg text-background/70">{t.s4sub}</p>
            </div>
            <a href={mail} className="inline-flex items-center gap-2 bg-background px-5 py-3 font-medium text-foreground hover:bg-primary hover:text-primary-foreground">
              {CONTACT} <ArrowUpRight size={18} />
            </a>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 font-mono text-sm text-foreground/60">
        <span>
          ICCA Engine · {t.resp}: Abraham Mendieta
        </span>
        <span>{t.foot}</span>
      </footer>
    </div>
  );
}
