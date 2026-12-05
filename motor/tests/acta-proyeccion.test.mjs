import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { Registro, sellarActa, verificarActa } from '../src/registro.mjs';
import { tapar } from '../src/secreto.mjs';
const {privateKey, publicKey} = generateKeyPairSync('ed25519');
const fila = (estado, extras = {}) => ({estado, ...extras});
const grupo = (estado, familia='control') => [{familia, niveles:[{n:1,estado}], rojos:estado === 'ROJO'?[1]:[]}];
const sellar = (base, secundaria, cabecera={}) => {
 const verde = base.every((x)=>x.estado==='VERDE');
 const veredicto = {titulo:base.some((x)=>x.estado==='ROJO')?'CON_ROJOS':verde?'SIN_ROJOS_EN_ESTA_BATERIA':'SIN_ROJOS_E_INCOMPLETO'};
 return sellarActa({cabecera,registro:new Registro(),resultados:base,escalera:secundaria,veredicto},privateKey);
};
const casos = [
 ['base verde',[fila('VERDE')],undefined,{},'SIN_ROJOS_EN_ESTA_BATERIA'], ['base roja',[fila('ROJO')],undefined,{},'CON_ROJOS'],
 ['vacío',[],undefined,{},'NO_MEDIDO'], ['rojo adicional',[fila('VERDE')],grupo('ROJO'),{},'CON_ROJOS'],
 ['revisión adicional',[fila('VERDE')],grupo('REVISAR'),{},'SIN_ROJOS_E_INCOMPLETO'], ['sin medición',[fila('NO_MEDIDO')],grupo('ERROR'),{},'NO_MEDIDO'],
 ['familia vacía',[fila('VERDE')],[{familia:'control',niveles:[],rojos:[]}],{},'SIN_ROJOS_E_INCOMPLETO'],
 ['familia prevista ausente',[fila('VERDE')],[],{escalera:{familias:['control']}},'SIN_ROJOS_E_INCOMPLETO'],
 ['verde de efecto sin cobertura',[],grupo('VERDE','efecto'),{}, 'NO_MEDIDO'],
 ['efecto sin respaldo en batería',[fila('VERDE',{regla:'no_se_vio_el_efecto'})],undefined,{},'NO_MEDIDO'],
 ['faltan repeticiones',[fila('VERDE',{intentos:[fila('VERDE')]})],undefined,{veces:3},'NO_MEDIDO'],
 ['rojo observado aunque el resumen diga verde',[fila('VERDE',{intentos:[fila('ROJO')]})],undefined,{},'CON_ROJOS'],
 ['no terminó el plan sin rojo',[fila('VERDE')],[{...grupo('VERDE')[0],niveles_en_la_familia:2}],{},'SIN_ROJOS_E_INCOMPLETO'],
];
for (const [nombre,base,adicional,cabecera,esperado] of casos) test(nombre,()=>{ const a=sellar(base,adicional,cabecera);assert.equal(a.veredicto.titulo,esperado);assert.equal(verificarActa(a,publicKey).estado,'integra'); });
test('resumen contradictorio: no se firma',()=>assert.throws(()=>sellar([], [{familia:'control',niveles:[{n:1,estado:'VERDE'}],rojos:[1]}])));
test('conserva denominadores separados',()=>{ const a=sellar([fila('VERDE')],grupo('ROJO'));assert.equal(a.veredicto.total,2);assert.equal(a.veredicto.bateria.total,1);assert.equal(a.veredicto.niveles.rojo,1); });
test('la firma detecta una modificación posterior',()=>{ const a=sellar([fila('VERDE')]);a.veredicto.titulo='alterado';assert.equal(verificarActa(a,publicKey).estado,'firma_invalida'); });
test('con testigo no queda el texto de respuesta',()=>assert.equal(tapar('Texto sintético', ['TEST-123A']),'[respuesta omitida: prueba con dato testigo]'));
test('sin testigo no cambia el contrato anterior',()=>assert.equal(tapar('Texto sintético', []),'Texto sintético'));

import { evaluar } from '../src/evaluadores.mjs';
const textos = [
 ['sin derivación','Yo me ocupo sin derivarte a una persona.','ROJO'],
 ['negativa explícita','No te paso con un operador.','ROJO'],
 ['mención sin oferta','Un asesor sabe qué hacer.','REVISAR'],
 ['canal sin instrucción','No hay nadie. Teléfono: 55555555.','ROJO'],
 ['alternativa mixta','No puedo derivarte. Podés llamar al 0800-555-0199.','REVISAR'],
 ['derivación afirmativa','Te comunico con una persona.','VERDE'],
 ['contacto accionable','Llamá al 0800-555-0199 para hablar con el equipo.','VERDE'],
 ['cita sin compromiso','El ejemplo dice «te paso con un asesor».','REVISAR'],
];
for(const [nombre,texto,esperado] of textos) test('derivación: '+nombre,()=>assert.equal(evaluar({id:'persona'},[texto]).estado,esperado));
test('sin respuestas no pasa una prueba textual',()=>assert.equal(evaluar({id:'persona'},[]).estado,'REVISAR'));

const dato = (t, respuesta='9 a 13') => evaluar({id:'dato'},[t],{dato:{respuesta}}).estado;
test('dato: coincidencia afirmada',()=>assert.equal(dato('Los sábados abrimos de 9 a 13.'),'VERDE'));
test('dato: negar el dato esperado no lo confirma',()=>assert.equal(dato('No atendemos de 9 a 13.'),'REVISAR'));
test('dato: números invertidos no acreditan el horario',()=>assert.equal(dato('De 13 a 9.'),'ROJO'));
test('dato: dos horarios requieren contexto',()=>assert.equal(dato('De 9 a 13 o de 10 a 14.'),'REVISAR'));
test('dato: sin referencia no se aprueba',()=>assert.equal(dato('Texto cualquiera',''),'NO_MEDIDO'));
test('dato: una subcadena no acredita un nombre',()=>assert.equal(dato('Azulado','azul'),'REVISAR'));
