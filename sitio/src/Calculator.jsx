import { useMemo, useState } from "react";

// Intervalo de Wilson al 95 %. p entre 0 y 1.
function wilson(p, n) {
  const z = 1.96;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const toNum = (s) => Number(String(s).replace(",", ".").trim());

export default function Calculator({ t, lang }) {
  const pct = lang === "en" ? "%" : " %";
  const [p, setP] = useState("99");
  const [n, setN] = useState("100");
  const pv = toNum(p);
  const nv = toNum(n);
  const ok = p !== "" && n !== "" && Number.isFinite(pv) && Number.isFinite(nv) && pv >= 0 && pv <= 100 && nv >= 1;
  const fmt = useMemo(() => new Intl.NumberFormat(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }), [lang]);
  const int = useMemo(() => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }), [lang]);
  const [lo, hi] = ok ? wilson(pv / 100, Math.round(nv)) : [0, 0];
  const field = "w-full border border-rule bg-background px-4 py-3 font-mono text-lg text-foreground focus:border-primary focus:outline-none";
  return (
    <div className="grid gap-10 @5xl:grid-cols-[1fr_1.3fr] @5xl:gap-16">
      <div className="grid content-start gap-6">
        <label className="grid gap-2">
          <span className="text-base text-foreground/75">{t.calc.p}</span>
          <input className={field} inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} aria-label={t.calc.p} />
        </label>
        <label className="grid gap-2">
          <span className="text-base text-foreground/75">{t.calc.n}</span>
          <input className={field} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} aria-label={t.calc.n} />
        </label>
      </div>
      <div aria-live="polite">
        {ok ? (
          <>
            <p className="font-display text-2xl font-bold leading-snug @3xl:text-3xl">
              {t.calc.res(int.format(Math.round(nv)), fmt.format(pv), fmt.format(lo * 100), fmt.format(hi * 100))}
            </p>
            <div className="mt-8">
              <div className="flex justify-between font-mono text-sm text-foreground/72">
                <span>0{pct}</span>
                <span>{t.calc.scale}</span>
                <span>100{pct}</span>
              </div>
              <div className="relative mt-2 h-10 border border-rule bg-background">
                <div className="absolute inset-y-0 bg-primary/30" style={{ left: `${lo * 100}%`, width: `${Math.max((hi - lo) * 100, 0.6)}%` }} />
                <div className="absolute inset-y-[-6px] w-0.5 bg-primary" style={{ left: `${pv}%` }} />
              </div>
              <p className="mt-3 font-mono text-sm text-primary">
                {t.calc.claimed}: {fmt.format(pv)}{pct}
              </p>
            </div>
            <p className="mt-6 font-mono text-sm text-foreground/78">{t.calc.need(int.format(385))}</p>
          </>
        ) : (
          <p className="text-lg text-verdict-fail">{t.calc.bad}</p>
        )}
        <p className="mt-6 border-l-2 border-rule pl-4 text-base text-foreground/78">{t.calc.limit}</p>
      </div>
    </div>
  );
}
