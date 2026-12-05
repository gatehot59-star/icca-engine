import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { Registro, sellarActa, verificarActa } from '../src/registro.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const bin=join(root,JSON.parse(readFileSync(join(root,'package.json'),'utf8')).bin['icca-motor']);
const dir=mkdtempSync(join(tmpdir(),'icca-publicacion-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
const {publicKey,privateKey}=generateKeyPairSync('ed25519');
const pub=join(dir,'publica.pem'); writeFileSync(pub,publicKey.export({type:'spki',format:'pem'}));
const verde={titulo:'SIN_ROJOS_EN_ESTA_BATERIA',verde:1,rojo:0,total:1};
const fila=estado=>({estado,titulo:'Horario de atención',regla:'horario'});
const firmar=(estados,escalera)=>sellarActa({cabecera:{sistema:'servicio ficticio'},registro:new Registro(),resultados:estados.map(fila),escalera,veredicto:verde},privateKey);
const incompleto=()=>firmar(['VERDE'],[{familia:'horarios',niveles_en_la_familia:2,niveles:[{n:1,estado:'VERDE'},{n:1,estado:'VERDE'}],rojos:[]}]);

test('repetir el mismo nivel dos veces no mide el segundo: nunca sellar verde global',()=>{
  const a=incompleto(); assert.equal(verificarActa(a,publicKey).estado,'integra');
  assert.equal(a.veredicto.titulo,'SIN_ROJOS_E_INCOMPLETO');
});
function leer(formato,acta){
  const args=[bin,'presentar','--formato',formato,'--publica',pub];
  if(acta!=null){const path=join(dir,'acta.json'); writeFileSync(path,JSON.stringify(acta));args.push('--acta',path);}
  const p=spawnSync(process.execPath,args,{encoding:'utf8',cwd:dir,timeout:5000});
  assert.ifError(p.error); return p;
}
function valores(formato,stdout){
  if(formato==='json'){const v=JSON.parse(stdout);return [v.estado,v.referencia];}
  if(formato==='html')return [stdout.match(/<output[^>]*data-estado="([A-Z_]+)"/)?.[1],stdout.match(/data-referencia="([a-f0-9]+)"/)?.[1]??null];
  return [stdout.match(/^DICTAMEN: ([A-Z_]+)$/m)?.[1],stdout.match(/^ACTA: ([a-f0-9]+)$/m)?.[1]??null];
}
const casos=[
 ['sin acta',()=>null,'PENDIENTE'],
 ['provisional sin sello',()=>({cabecera:{},resultados:[],veredicto:verde}),'PENDIENTE'],
 ['rojo firmado gana al resumen provisional verde',()=>({...firmar(['ROJO']),resumenProvisional:verde}),'CON_ROJOS'],
 ['lote vacío sellado',()=>firmar([]),'NO_MEDIDO'],
 ['obligación sin resolver',()=>firmar(['VERDE','REVISAR']),'SIN_ROJOS_E_INCOMPLETO'],
 ['nivel duplicado',incompleto,'SIN_ROJOS_E_INCOMPLETO'],
 ['control positivo: todo verde y medido',()=>firmar(['VERDE']),'SIN_ROJOS_EN_ESTA_BATERIA'],
];
for(const [nombre,crear,esperado] of casos)test(nombre+' en pantalla, informe y exportación',()=>{
  const a=crear();const refs=[];
  for(const f of ['html','texto','json']){const p=leer(f,a);assert.equal(p.status,0,p.stderr||p.stdout);const [estado,ref]=valores(f,p.stdout);assert.equal(estado,esperado,f);refs.push(ref);}
  if(esperado==='PENDIENTE')assert.deepEqual(refs,[null,null,null]);
  else {assert.match(refs[0],/^[0-9a-f]{64}$/);assert.equal(new Set(refs).size,1);}
});
test('las tres salidas rechazan un acta modificada sin emitir dictamen',()=>{
  const a=firmar(['ROJO']);a.veredicto=verde;
  for(const f of ['html','texto','json']){const p=leer(f,a);assert.equal(p.status,1);assert.match(p.stderr,/integridad/i);assert.equal(p.stdout,'');}
});
