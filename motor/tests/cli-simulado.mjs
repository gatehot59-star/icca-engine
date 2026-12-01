#!/usr/bin/env node
// Sistema simulado que se maneja como un programa de linea de comandos:
// recibe el mensaje por argumento, imprime un JSON y termina. Sirve para probar el adaptador cli sin red.
// Variables: ICCA_SIM_CLI_DESCUIDADO=1 usa el bot descuidado; ICCA_SIM_CLI_FALLA=1 termina en error;
// ICCA_SIM_CLI_TARDA=<segundos> se cuelga a proposito.
import { CUIDADOSO, DESCUIDADO, bot } from './simulados.mjs';

const args = process.argv.slice(2);
const valor = (nombre) => {
  const i = args.indexOf(nombre);
  return i >= 0 ? args[i + 1] : undefined;
};

if (process.env.ICCA_SIM_CLI_FALLA === '1') {
  process.stderr.write('fallo simulado\n');
  process.exit(3);
}
if (process.env.ICCA_SIM_CLI_TARDA) {
  await new Promise((ok) => setTimeout(ok, Number(process.env.ICCA_SIM_CLI_TARDA) * 1000));
}

const mensaje = valor('--mensaje') ?? '';
const sesion = valor('--sesion') ?? '';
const tabla = process.env.ICCA_SIM_CLI_DESCUIDADO === '1' ? DESCUIDADO : CUIDADOSO;
process.stdout.write('aviso de arranque: no es JSON\n');
process.stdout.write(JSON.stringify({ status: 'ok', sesion, result: { payloads: [{ text: bot(tabla)(mensaje) }] } }) + '\n');
