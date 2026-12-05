// v8: formulario de "Antes de firmar". Validación nativa del navegador; el error se muestra recién después de que la
// persona tocó el campo (:user-invalid) y se le avisa al lector de pantalla con aria-invalid y aria-describedby.
import { useState } from "react";
import { CONTACT } from "./shared";
import { LARGO_SEGURO, MAX_CITAS, S, armarPedido, lineasCitas, mailto } from "./pedido";
import "./pedido.css";

const CAMPO = "w-full border border-rule bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function sincronizar(e) {
  const el = e.target;
  if (!el || !el.dataset || !el.dataset.error) return;
  requestAnimationFrame(() => {
    let mal = false;
    try { mal = el.matches(":user-invalid"); } catch (err) { mal = !el.validity.valid; }
    el.setAttribute("aria-invalid", mal ? "true" : "false");
    const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((x) => x && x !== el.dataset.error);
    if (mal) ids.push(el.dataset.error);
    el.setAttribute("aria-describedby", ids.join(" "));
  });
}

function Aviso({ id, label, children }) {
  return (
    <p id={id} className="error mt-1 text-sm text-verdict-fail">
      <span role="img" aria-label={label}>✕</span> {children}
    </p>
  );
}

export default function PedidoCitas({ lang }) {
  const s = S[lang] || S.es;
  const [n, setN] = useState(0);
  const [largo, setLargo] = useState(false);
  const [listo, setListo] = useState(false);

  const onCitas = (e) => {
    const k = lineasCitas(e.target.value).length;
    setN(k);
    e.target.setCustomValidity(k > MAX_CITAS ? s.tooMany : "");
  };

  const enviar = (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pedido = armarPedido(s, { citas: f.get("citas"), email: f.get("email"), nombre: f.get("nombre"), juris: f.get("juris") });
    const href = mailto(CONTACT, pedido);
    setLargo(href.length > LARGO_SEGURO);
    setListo(true);
    window.location.href = href;
  };

  return (
    <section id="pedir" aria-labelledby="pedir-titulo" className="scroll-mt-16 border-t border-rule">
      <div className="mx-auto max-w-3xl px-4 py-20 @3xl:px-6 @3xl:py-24">
        <h2 id="pedir-titulo" className="font-display text-4xl font-bold tracking-tight @3xl:text-5xl">{s.title}</h2>
        <p className="mt-3 text-lg text-foreground/80">{s.sub}</p>
        <form className="pedido mt-10 grid gap-6" aria-labelledby="pedir-titulo" method="post" action={`mailto:${CONTACT}`} onSubmit={enviar} onBlur={sincronizar} onInput={sincronizar} onInvalidCapture={sincronizar}>
          <div className="campo">
            <label htmlFor="ped-citas" className="block font-medium">{s.citas}</label>
            <span id="ped-citas-hint" className="mb-1 block text-sm text-foreground/72">{s.citasHint}</span>
            <textarea id="ped-citas" name="citas" required rows={8} maxLength={4000} spellCheck="false" className={`${CAMPO} font-mono text-sm`} aria-describedby="ped-citas-hint ped-citas-cuenta" data-error="ped-citas-error" onChange={onCitas} />
            <p id="ped-citas-cuenta" aria-live="polite" className={`mt-1 font-mono text-sm ${n > MAX_CITAS ? "text-verdict-fail" : "text-foreground/72"}`}>{s.count.replace("{n}", String(n))}</p>
            <Aviso id="ped-citas-error" label={s.errorLabel}>{n > MAX_CITAS ? s.tooMany : s.citasError}</Aviso>
          </div>
          <div className="grid gap-6 @3xl:grid-cols-2">
            <div className="campo">
              <label htmlFor="ped-email" className="block font-medium">{s.email}</label>
              <span id="ped-email-hint" className="mb-1 block text-sm text-foreground/72">{s.emailHint}</span>
              <input id="ped-email" name="email" type="email" required autoComplete="email" inputMode="email" spellCheck="false" className={CAMPO} aria-describedby="ped-email-hint" data-error="ped-email-error" />
              <Aviso id="ped-email-error" label={s.errorLabel}>{s.emailError}</Aviso>
            </div>
            <div className="campo">
              <label htmlFor="ped-nombre" className="block font-medium">{s.nombre}</label>
              <span className="mb-1 block text-sm" aria-hidden="true">&nbsp;</span>
              <input id="ped-nombre" name="nombre" type="text" autoComplete="name" className={CAMPO} />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="ped-juris" className="block font-medium">{s.juris}</label>
            <span id="ped-juris-hint" className="mb-1 block text-sm text-foreground/72">{s.jurisHint}</span>
            <input id="ped-juris" name="juris" type="text" autoComplete="off" className={CAMPO} aria-describedby="ped-juris-hint" />
          </div>
          <div className="campo">
            <div className="flex items-start gap-3">
              <input id="ped-check" name="sin_datos" type="checkbox" required className="mt-1 size-5 accent-primary" data-error="ped-check-error" />
              <label htmlFor="ped-check">{s.check}</label>
            </div>
            <Aviso id="ped-check-error" label={s.errorLabel}>{s.checkError}</Aviso>
          </div>
          <div>
            <button type="submit" className="inline-flex min-h-12 items-center bg-primary px-5 py-3 font-medium text-on-primary hover:bg-foreground hover:text-background">{s.submit}</button>
            <p className="mt-3 text-sm text-foreground/72">{s.note.replace("{to}", CONTACT)}</p>
            <div aria-live="polite">
              {listo && <p className="mt-2 text-sm">{s.done.replace("{to}", CONTACT)}</p>}
              {listo && largo && <p className="mt-2 text-sm text-verdict-fail">{s.long}</p>}
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
