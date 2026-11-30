// Une los datos base (es, pt) con el inglés y Estados Unidos.
import { COUNTRIES as BASE, UI as UI0 } from "./paises";
import { EN, EN_UI, US } from "./paises_extra";
import { NEW } from "./paises_nuevos";
import { FIX } from "./paises_correcciones";

export const UI = { ...UI0, en: EN_UI };

export const COUNTRIES = [
  ...BASE.map((c) => {
    const e = EN[c.id];
    return {
      ...c,
      name: { ...c.name, en: e.name },
      reg: c.reg.map((r, i) => ({ ...r, en: e.reg[i] })),
      cases: c.cases.map((r, i) => ({ ...r, en: e.cases[i] })),
      ctx: c.ctx ? { ...c.ctx, en: e.ctx } : undefined,
    };
  }),
  US,
  ...NEW.map((c) => FIX.find((f) => f.id === c.id) || c),
];
