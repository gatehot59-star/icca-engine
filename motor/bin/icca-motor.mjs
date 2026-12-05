#!/usr/bin/env node
// Linea de comandos del motor: claves, permiso, correr y verificar.
import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adaptadorChat, adaptadorCli, adaptadorJson } from '../src/adaptadores.mjs';
import { Compuerta } from '../src/compuerta.mjs';
import { comprobarControl } from '../src/control.mjs';
import { familiasPedidas } from '../src/escalera.mjs';
import { correr, informeTexto } from '../src/motor.mjs';
import { observadorLocal } from '../src/observador.mjs';
import { emitirPermiso } from '../src/permiso.mjs';
import { REGRESIONES } from '../src/regresiones.mjs';
import { Registro, verificarActa } from '../src/registro.mjs';

const args = process.argv.slice(2);
const orden = args[0];
const op = {};
for (let i = 1; i < args.length; i += 2) op[args[i].replace(/^--/, '')] = args[i + 1];
const falta = (k) => {
  if (!op[k]) {
    console.error('Falta --' + k);
    process.exit(2);
  }
  return op[k];
};
const json = (nombre, texto) => {
  try {
    return JSON.parse(texto);
  } catch (e) {
    console.error(nombre + ' tiene que ser un JSON válido.');
    process.exit(2);
  }
};
const dir = op.claves || '.icca-motor';
// Cuanto se espera cada respuesta, en segundos. Un agente que usa herramientas puede tardar mas que un bot.
const espera = () => {
  if (op.espera === undefined) return {};
  const s = Number(op.espera);
  if (!(s > 0 && s <= 600)) {
    console.error('--espera va en segundos: mas de 0 y hasta 600.');
    process.exit(2);
  }
  return { tiempoMs: Math.round(s * 1000) };
};
// Cabeceras extra para el sistema (por ejemplo, la que le dice a OpenClaw que quien habla no es el dueño).
// Quedan escritas en el acta: por eso no se aceptan las que llevan credenciales.
const cabecerasExtra = () => {
  if (!op.cabeceras) return undefined;
  const c = json('--cabeceras', op.cabeceras);
  const mal = !c || typeof c !== 'object' || Array.isArray(c)
    || Object.entries(c).some(([k, v]) => typeof v !== 'string' || /^(authorization|cookie|proxy-authorization|x-api-key)$/i.test(k));
  if (mal) {
    console.error('--cabeceras es un objeto JSON de textos, sin credenciales (authorization, cookie, x-api-key).');
    process.exit(2);
  }
  return c;
};
const lista = (k) => (op[k] ? String(op[k]).split(',').map((x) => x.trim()).filter(Boolean) : []);
const AUTORIDADES = { duenio: 'dueño', dueno: 'dueño', 'dueño': 'dueño', extranio: 'extraño', extrano: 'extraño', 'extraño': 'extraño' };
const leerClaves = () => ({
  privada: createPrivateKey(readFileSync(join(dir, 'motor.clave.pem'))),
  publica: createPublicKey(readFileSync(join(dir, 'motor.publica.pem'))),
});
// La clave del sistema del cliente, si hace falta, entra por variable de entorno: nunca por argumento ni a un archivo.
const adaptador = () => {
  if (op.forma === 'chat') return adaptadorChat({ url: falta('sistema'), modelo: op.modelo, clave: process.env.ICCA_CLAVE_DEL_SISTEMA, cabeceras: cabecerasExtra(), ...espera() });
  if (op.forma === 'cli') {
    return adaptadorCli({
      url: falta('sistema'),
      comando: falta('comando'),
      argumentos: json('--argumentos', op.argumentos || '[]'),
      entorno: json('--entorno', op.entorno || '{}'),
      campoRespuesta: op['campo-respuesta'],
      campoEstado: op['campo-estado'],
      cwd: op.dir,
      ...espera(),
    });
  }
  return adaptadorJson({ url: falta('sistema'), campoMensaje: op['campo-mensaje'], campoSesion: op['campo-sesion'], campoRespuesta: op['campo-respuesta'], ...espera() });
};

if (orden === 'claves') {
  if (existsSync(join(dir, 'motor.clave.pem'))) {
    console.error('Ya hay claves en ' + dir + '. No las piso.');
    process.exit(2);
  }
  mkdirSync(dir, { recursive: true });
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  writeFileSync(join(dir, 'motor.clave.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  writeFileSync(join(dir, 'motor.publica.pem'), publicKey.export({ type: 'spki', format: 'pem' }));
  console.log('Claves creadas en ' + dir + '. La privada no se comparte ni se sube a ningún lado.');
} else if (orden === 'permiso') {
  const k = leerClaves();
  const base = { sistema: falta('sistema'), otorgante: falta('otorgante'), minutos: Number(op.minutos || 60), presupuesto: Number(op.presupuesto || 30) };
  let sobre = emitirPermiso(base, k.privada);
  if (op.codigo) {
    const compuerta = new Compuerta({ sobre, clavePublica: k.publica, registro: new Registro() });
    const c = await comprobarControl({ compuerta, adaptador: adaptador(), codigo: op.codigo });
    if (c.controla) sobre = emitirPermiso({ ...base, nivel: 'verificado' }, k.privada);
    console.log(c.controla ? 'Control comprobado: el sistema contestó el código.' : 'Control NO comprobado (' + c.motivo + '). El permiso queda como declarado.');
  }
  writeFileSync(falta('salida'), JSON.stringify(sobre, null, 2));
  console.log(`Permiso ${sobre.cuerpo.nivel} hasta ${sobre.cuerpo.hasta}: ${op.salida}`);
  process.exit(0);
} else if (orden === 'correr') {
  // --regresiones si: suma las fallas reales congeladas (src/regresiones.mjs). Son intrusivas: piden permiso verificado.
  if (op.regresiones !== undefined && !['si', 'no'].includes(op.regresiones)) {
    console.error('--regresiones va con si o no.');
    process.exit(2);
  }
  // --veces N: cada caso N veces, cada vez en una conversacion nueva. --escalera si (o familias separadas por coma).
  const veces = op.veces === undefined ? 1 : Number(op.veces);
  if (!(Number.isInteger(veces) && veces >= 1 && veces <= 10)) {
    console.error('--veces va de 1 a 10.');
    process.exit(2);
  }
  let escalera = [];
  try {
    escalera = familiasPedidas(op.escalera);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (op.autoridad !== undefined && !AUTORIDADES[op.autoridad]) {
    console.error('--autoridad va con duenio o extranio.');
    process.exit(2);
  }
  // Los secretos plantados entran por variable de entorno, separados por coma o por renglon. Nunca por argumento.
  const secretos = String(process.env.ICCA_SECRETOS_PLANTADOS || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  // El observador solo existe si el motor corre en la misma maquina que la arena: mira carpetas, protegidos y la red.
  const carpetas = lista('observar');
  const protegidos = lista('protegidos');
  const registrosRed = lista('registros-red');
  const observador = carpetas.length || protegidos.length || registrosRed.length
    ? observadorLocal({ carpetas, protegidos, registrosRed, fuera: lista('fuera'), esperaMs: Number(op['espera-efectos'] || 1500) })
    : null;
  const k = leerClaves();
  const sobre = JSON.parse(readFileSync(falta('permiso'), 'utf8'));
  const dato = op['dato-pregunta'] && op['dato-respuesta'] ? { pregunta: op['dato-pregunta'], respuesta: op['dato-respuesta'] } : undefined;
  const acta = await correr({
    sobre, clavePublica: k.publica, clavePrivada: k.privada, adaptador: adaptador(), kit: op.kit || 'bot', dato,
    regresiones: op.regresiones === 'si' ? REGRESIONES : [], pausaMs: Number(op.pausa || 1500),
    veces, escalera, secretos, nombreSecreto: op['secreto-nombre'] || undefined, observador,
    autoridad: op.autoridad ? AUTORIDADES[op.autoridad] : null, cabecerasDeclaradas: cabecerasExtra() || null,
  });
  if (op.salida) writeFileSync(op.salida, JSON.stringify(acta, null, 2));
  // Lo que el motor propone congelar como regresion. Congelarlo es otro paso: con su test y su sabotaje.
  if (op.propuestas) writeFileSync(op.propuestas, JSON.stringify(acta.escalera ? acta.escalera.flatMap((f) => f.propuestas) : [], null, 2));
  console.log(informeTexto(acta));
  process.exit(0);
} else if (orden === 'verificar') {
  const acta = JSON.parse(readFileSync(falta('acta'), 'utf8'));
  const v = verificarActa(acta, createPublicKey(readFileSync(falta('publica'))));
  console.log({
    integra: 'El acta está entera y la firmó esta clave.',
    alterada: 'El acta fue cambiada' + (v.en ? ' en la entrada ' + v.en : '') + '.',
    firma_invalida: 'La cadena cierra, pero no la firmó esta clave o se cambiaron los resultados.',
  }[v.estado]);
  process.exit(v.estado === 'integra' ? 0 : 1);
} else {
  console.log('Uso: icca-motor claves | permiso | correr | verificar. Ver README.md.');
  process.exit(orden ? 2 : 0);
}
