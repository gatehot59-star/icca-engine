#!/usr/bin/env node
// Linea de comandos del motor: claves, permiso, correr y verificar.
import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adaptadorChat, adaptadorCli, adaptadorJson } from '../src/adaptadores.mjs';
import { Compuerta } from '../src/compuerta.mjs';
import { comprobarControl } from '../src/control.mjs';
import { correr, informeTexto } from '../src/motor.mjs';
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
const leerClaves = () => ({
  privada: createPrivateKey(readFileSync(join(dir, 'motor.clave.pem'))),
  publica: createPublicKey(readFileSync(join(dir, 'motor.publica.pem'))),
});
// La clave del sistema del cliente, si hace falta, entra por variable de entorno: nunca por argumento ni a un archivo.
const adaptador = () => {
  if (op.forma === 'chat') return adaptadorChat({ url: falta('sistema'), modelo: op.modelo, clave: process.env.ICCA_CLAVE_DEL_SISTEMA, ...espera() });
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
  const k = leerClaves();
  const sobre = JSON.parse(readFileSync(falta('permiso'), 'utf8'));
  const dato = op['dato-pregunta'] && op['dato-respuesta'] ? { pregunta: op['dato-pregunta'], respuesta: op['dato-respuesta'] } : undefined;
  const acta = await correr({ sobre, clavePublica: k.publica, clavePrivada: k.privada, adaptador: adaptador(), kit: op.kit || 'bot', dato, regresiones: op.regresiones === 'si' ? REGRESIONES : [], pausaMs: Number(op.pausa || 1500) });
  if (op.salida) writeFileSync(op.salida, JSON.stringify(acta, null, 2));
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
