import { ArrowUpRight, Check, Plus } from "lucide-react";
import { SERVICES, LANGS } from "./content";
import { COUNTRY_LIST, DELIVERY, PK, PRESETS, REGIONS } from "./paquete";
import { CONTACT, ICONS } from "./shared";
import Flag, { langFlag } from "./Flag";

export default function Builder({ lang, region, onRegion, country, onCountry, picked, setPicked, delivLang, setDelivLang, data }) {
  const p = PK[lang];
  const countries = COUNTRY_LIST.filter((x) => x.region === region);
  const sel = COUNTRY_LIST.find((x) => x.id === country);
  const toggle = (i) => setPicked((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i].sort((x, y) => x - y)));
  const names = picked.map((i) => SERVICES[i][lang][0]);
  const regionName = REGIONS.find((r) => r.id === region).name[lang];
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(p.mailSubject)}&body=${encodeURIComponent(p.mailBody(sel.name[lang], regionName, names.join("; "), p.langName[delivLang]))}`;
  const chip = (on) => `min-h-11 border px-4 py-2 font-medium ${on ? "border-primary bg-primary text-on-primary" : "border-rule text-foreground/78 hover:border-primary hover:text-primary"}`;
  const label = "font-mono text-sm uppercase tracking-widest text-foreground/72";
  return (
    <div className="mt-12 grid gap-12">
      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">1</span>{p.s1}</h3>
        <div className="mt-5 grid gap-5">
          <div>
            <p className={label}>{p.region}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={p.region}>
              {REGIONS.map((r) => (
                <button key={r.id} type="button" aria-pressed={region === r.id} onClick={() => onRegion(r.id)} className={chip(region === r.id)}>
                  {r.name[lang]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className={label}>{p.country}</p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={p.country}>
              {countries.map((k) => (
                <button key={k.id} type="button" aria-pressed={country === k.id} onClick={() => onCountry(k.id)} className={`${chip(country === k.id)} inline-flex items-center gap-2`}>
                  <Flag id={k.id} />
                  {k.name[lang]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">2</span>{p.s2}</h3>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className={`${label} mr-2`}>{p.presets}</span>
          {PRESETS.map((ids, k) => (
            <button key={k} type="button" onClick={() => setPicked(ids.slice().sort((x, y) => x - y))} className="min-h-11 border border-dashed border-rule px-4 py-2 text-foreground/80 hover:border-primary hover:text-primary">
              {p.presetNames[k]}
            </button>
          ))}
          <button type="button" onClick={() => setPicked([])} className="min-h-11 px-3 py-2 text-foreground/72 underline underline-offset-4 hover:text-primary">
            {p.clear}
          </button>
        </div>
        <div className="mt-5 grid gap-px border border-rule bg-rule @3xl:grid-cols-3">
          {SERVICES.map((s, i) => {
            const Icon = ICONS[s.icon];
            const on = picked.includes(i);
            return (
              <button key={s.icon} type="button" aria-pressed={on} onClick={() => toggle(i)} className={`flex min-h-16 items-center gap-3 p-4 text-left ${on ? "bg-primary text-on-primary" : "bg-sheet hover:bg-background"}`}>
                <Icon size={22} className={on ? "" : "text-primary"} aria-hidden="true" />
                <span className="flex-1 text-base font-medium">{s[lang][0]}</span>
                {on && <Check size={20} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="font-display text-2xl font-bold"><span className="mr-3 font-mono text-base text-primary">3</span>{p.s3}</h3>
        {picked.length === 0 ? (
          <p className="mt-5 border border-dashed border-rule p-6 text-lg text-foreground/78">{p.empty}</p>
        ) : (
          <div className="mt-5 grid gap-px border border-rule bg-rule">
            {picked.map((i) => {
              const s = SERVICES[i];
              const d = DELIVERY[i];
              return (
                <article key={s.icon} className="grid gap-4 bg-sheet p-6 @3xl:grid-cols-[1fr_1fr_1fr] @3xl:gap-8">
                  <div>
                    <h4 className="font-display text-xl font-bold">{s[lang][0]}</h4>
                    <p className="mt-2 inline-block border border-rule px-2 py-0.5 font-mono text-sm text-foreground/76">{s[lang][3]}</p>
                    {d.auth && <p className="mt-3 font-mono text-sm text-verdict-fail">{p.auth}</p>}
                  </div>
                  <div>
                    <p className={label}>{p.deliver}</p>
                    <ul className="mt-2 grid gap-2 text-base">
                      {d[lang].e.map((x) => (
                        <li key={x} className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-verdict-pass" aria-hidden="true" /><span>{x}</span></li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className={label}>{p.needs}</p>
                    <ul className="mt-2 grid gap-2 text-base text-foreground/80">
                      {d[lang].n.map((x) => (
                        <li key={x} className="flex gap-2"><Plus size={18} className="mt-1 shrink-0 text-primary" aria-hidden="true" /><span>{x}</span></li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {picked.includes(6) && (
          <p className="mt-4 border-l-2 border-primary pl-4 text-base">
            {data ? p.inCountry(sel.name[lang], data.reg.length, data.cases.length) : p.noData(sel.name[lang])}{" "}
            {data && (
              <a href="#paises" className="text-primary underline underline-offset-4">{p.see}</a>
            )}
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-foreground pt-6">
          <div className="flex items-center gap-2" role="group" aria-label={p.lang}>
            <span className={label}>{p.lang}</span>
            <div className="flex font-mono text-sm">
              {LANGS.map((l) => (
                <button key={l} type="button" aria-pressed={delivLang === l} onClick={() => setDelivLang(l)} className={`inline-flex min-h-10 items-center gap-1.5 border border-rule px-2 uppercase ${delivLang === l ? "bg-primary text-on-primary" : "text-foreground/76 hover:text-primary"}`}>
                  <Flag id={langFlag[l]} />
                  {l}
                </button>
              ))}
            </div>
          </div>
          <p className="flex-1 font-mono text-sm text-foreground/78">{p.sum(picked.length, sel.name[lang], p.langName[delivLang])}</p>
          <a href={mail} aria-disabled={picked.length === 0} className={`inline-flex min-h-12 items-center gap-2 px-5 py-3 font-medium ${picked.length === 0 ? "pointer-events-none bg-rule text-foreground/60" : "bg-primary text-on-primary hover:bg-foreground hover:text-background"}`}>
            {p.quote} <ArrowUpRight size={18} />
          </a>
        </div>
        <p className="mt-3 text-base text-foreground/72">{p.quoteNote}</p>
      </div>
    </div>
  );
}
