// Bandera de un país o de un idioma, como SVG (en Windows los emoji de bandera no se ven). Usa country-flag-icons 1.6.20.
import { AR, AT, BO, BR, CA, CH, CI, CL, CO, CR, DE, DO, DZ, EC, EG, ES, EU, FR, GB, GH, GT, IT, KE, MA, MX, NG, NI, NL, PA, PE, PR, PT, PY, SN, SV, TN, TZ, UG, US, UY, VE, ZA } from "country-flag-icons/react/3x2";

const FLAGS = { AR, AT, BO, BR, CA, CH, CI, CL, CO, CR, DE, DO, DZ, EC, EG, ES, EU, FR, GB, GH, GT, IT, KE, MA, MX, NG, NI, NL, PA, PE, PR, PT, PY, SN, SV, TN, TZ, UG, US, UY, VE, ZA };
const ISO = {
  us: "US", ca: "CA", mx: "MX", gt: "GT", sv: "SV", cr: "CR", pa: "PA", do: "DO", ni: "NI", pr: "PR",
  ar: "AR", br: "BR", cl: "CL", uy: "UY", pe: "PE", bo: "BO", py: "PY", co: "CO", ve: "VE", ec: "EC",
  eu: "EU", esp: "ES", fr: "FR", it: "IT", pt: "PT", de: "DE", nl: "NL", at: "AT", ch: "CH", uk: "GB",
  za: "ZA", ng: "NG", ke: "KE", eg: "EG", ma: "MA", gh: "GH", tn: "TN", dz: "DZ", tz: "TZ", ug: "UG", sn: "SN", ci: "CI",
};
// Idioma de la página: español con la bandera de España, portugués con la de Brasil, inglés con la de Estados Unidos.
export const langFlag = { es: "esp", pt: "br", en: "us" };
export const isoOf = (id) => ISO[id] || id.toUpperCase();

export default function Flag({ id, className = "" }) {
  const Svg = FLAGS[isoOf(id)];
  if (!Svg) return null;
  return <Svg className={`inline-block h-4 w-6 shrink-0 rounded-[2px] ${className}`} aria-hidden="true" focusable="false" />;
}
