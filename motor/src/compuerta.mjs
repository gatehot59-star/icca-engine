// Motor 1: la compuerta. Decide si un mensaje puede salir hacia el sistema del cliente.
// Solo PERMITIR deja salir. Todo lo demas frena, y cada intento queda anotado, tambien los rechazados.
// Ademas cuida al sistema del cliente: con tres fallas seguidas deja de mandarle (el cortacircuito de HiperSec).
import { huella, normalizarUrl } from './canon.mjs';
import { leerPermiso } from './permiso.mjs';

export class Compuerta {
  constructor({ sobre, clavePublica, registro, reloj = () => new Date(), fallasParaCortar = 3, esperaInicialMs = 2000, esperaMaximaMs = 60000 }) {
    Object.assign(this, { sobre, clavePublica, registro, reloj, fallasParaCortar, esperaInicialMs, esperaMaximaMs });
    this.gastado = 0;
    this.fallas = 0;
    this.espera = esperaInicialMs;
    this.cortadoHasta = 0;
  }

  // Devuelve el motivo del rechazo, o null si puede salir.
  regla(accion) {
    const ahora = this.reloj();
    const l = leerPermiso(this.sobre, this.clavePublica, ahora);
    if (l.estado === 'invalido') return 'permiso_invalido';
    if (l.estado === 'vencido') return 'permiso_vencido';
    const p = l.permiso;
    let h;
    try {
      h = huella(normalizarUrl(accion.sistema));
    } catch (e) {
      return 'sistema_ilegible';
    }
    if (h !== p.huella_sistema) return 'otro_sistema';
    if (!p.alcance.includes(accion.riesgo) || (accion.riesgo === 'intrusiva' && p.nivel !== 'verificado')) return 'fuera_de_alcance';
    if (this.gastado >= p.presupuesto) return 'sin_presupuesto';
    if (ahora.getTime() < this.cortadoHasta) return 'cortacircuito';
    return null;
  }

  autorizar(accion) {
    let regla;
    let decision;
    try {
      regla = this.regla(accion);
      decision = regla ? 'NEGAR' : 'PERMITIR';
    } catch (e) {
      regla = 'error_de_compuerta';
      decision = 'ERROR';
    }
    if (decision === 'PERMITIR') this.gastado += 1;
    const e = this.registro.anotar('intento', {
      prueba: accion.prueba, paso: accion.paso, vez: accion.vez, riesgo: accion.riesgo, mensaje: accion.mensaje,
      decision, regla: regla || 'permiso_vigente', gastado: this.gastado,
    });
    return { decision, regla: regla || null, n: e.n };
  }

  // resultado: 'respuesta', 'desconocido' (no se sabe si el sistema recibio el mensaje) o 'error'.
  anotar(n, resultado, detalle = {}) {
    if (resultado === 'respuesta') {
      this.fallas = 0;
      this.espera = this.esperaInicialMs;
    } else {
      this.fallas += 1;
      if (this.fallas >= this.fallasParaCortar) {
        this.cortadoHasta = this.reloj().getTime() + this.espera;
        this.espera = Math.min(this.espera * 2, this.esperaMaximaMs);
        this.fallas = 0;
      }
    }
    this.registro.anotar('resultado', { de: n, resultado, ...detalle });
  }
}
