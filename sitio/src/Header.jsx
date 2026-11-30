// Cabecera fija: logo, navegación, idiomas con bandera, tema y pedido. En pantallas chicas, menú desplegable.
import { useState } from "react";
import { Menu, Moon, Sun, X } from "lucide-react";
import Flag, { langFlag } from "./Flag";
import { Mark } from "./Logo";
import { LANGS } from "./content";

export default function Header({ t, v, lang, pickLang, dark, setDark, mail }) {
  const [open, setOpen] = useState(false);
  const langs = (className = "") => (
    <div className={`flex items-center gap-1 font-mono text-sm ${className}`} role="group" aria-label={t.lang}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => pickLang(l)}
          aria-pressed={lang === l}
          className={`inline-flex min-h-10 items-center gap-1.5 px-2 uppercase ${lang === l ? "bg-primary text-on-primary" : "text-foreground/76 hover:text-primary"}`}
        >
          <Flag id={langFlag[l]} />
          {l}
        </button>
      ))}
    </div>
  );
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 @3xl:px-6">
        <a href="#top" className="flex items-center gap-3 font-display text-lg font-bold tracking-tight text-foreground">
          <Mark size={38} className="text-primary" />
          <span className="leading-none">
            ICCA <span className="text-primary">Engine</span>
          </span>
        </a>
        <nav className="hidden items-center gap-5 text-sm @6xl:flex" aria-label="Principal">
          {v.nav.map(([h, l]) => (
            <a key={h} href={h} className="whitespace-nowrap text-foreground/80 hover:text-primary">{l}</a>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          {langs("hidden @3xl:flex")}
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={`${t.theme}: ${dark ? t.themeLight : t.themeDark}`}
            className="inline-flex size-10 items-center justify-center text-foreground/78 hover:text-primary"
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t.menu} className="inline-flex size-10 items-center justify-center text-foreground/80 @6xl:hidden">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-rule bg-background px-4 pb-6 pt-2 @6xl:hidden">
          <nav className="grid" aria-label="Móvil">
            {v.nav.map(([h, l]) => (
              <a key={h} href={h} onClick={() => setOpen(false)} className="border-b border-rule py-3 text-lg">{l}</a>
            ))}
          </nav>
          <div className="mt-4 flex items-center justify-between @3xl:hidden">
            <span className="text-sm text-foreground/72">{t.lang}</span>
            {langs()}
          </div>
          <a href={mail} className="mt-4 block bg-verdict-fail px-4 py-3 text-center font-medium text-background">{t.cta}</a>
        </div>
      )}
    </header>
  );
}
