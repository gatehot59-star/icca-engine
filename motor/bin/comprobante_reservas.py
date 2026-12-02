"""motor/bin/comprobante_reservas.py: atestación v1 sobre una copia SQLite sellada.

Uso: python3 -E -s -B bin/comprobante_reservas.py CONFIANZA CUSTODIA SNAPSHOT PEM < PLAN
Salida 0: sobre de negocio emitido (no un veredicto). Salida 2: no se emite sobre.
"""
from contextlib import closing
from hashlib import sha256
import json
import os
import sqlite3
import stat
import sys

from cryptography.exceptions import UnsupportedAlgorithm
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import load_pem_private_key
from observar import Entrada, MAX_BYTES, canon, exige, fecha, forma, hx, id_val, leer, observar, validador

MAX_SQLITE = 8 << 20
CAMPOS = ('org', 'ambiente', 'op', 'clave_negocio', 'id', 'estado')
ESTADOS = ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED')
TABLA = "PRAGMA main.table_list('reservas')"
COLUMNAS = "PRAGMA main.table_xinfo('reservas')"
INTEGRIDAD = "PRAGMA main.integrity_check('reservas')"
CONSULTA = '''SELECT id, estado FROM main.reservas
WHERE org COLLATE BINARY = ? AND ambiente COLLATE BINARY = ?
  AND op COLLATE BINARY = ? AND clave_negocio COLLATE BINARY = ?
ORDER BY id COLLATE BINARY LIMIT 129'''


def _abrir(ruta, privada=False):
    fd = os.open(ruta, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    try:
        info = os.fstat(fd)
        exige(stat.S_ISREG(info.st_mode), 'archivo_local_no_regular')
        if privada:
            exige(info.st_uid == os.geteuid() and not info.st_mode & 0o077, 'clave_local_no_privada')
        return os.fdopen(fd, 'rb')
    except (Entrada, OSError):
        os.close(fd)
        raise


def _acotado(ruta, maximo, privada=False):
    with _abrir(ruta, privada) as f:
        datos = f.read(maximo + 1)
    exige(len(datos) <= maximo, 'archivo_local_demasiado_grande')
    return datos


def _autorizar(accion, tabla, columna, base, origen):
    permitida = origen is None and (accion == sqlite3.SQLITE_SELECT or
        (accion == sqlite3.SQLITE_READ and base == 'main' and tabla == 'reservas' and columna in CAMPOS))
    return sqlite3.SQLITE_OK if permitida else sqlite3.SQLITE_DENY


def _solo_lectura(db, datos):
    db.setconfig(sqlite3.SQLITE_DBCONFIG_TRUSTED_SCHEMA, False)
    db.setconfig(sqlite3.SQLITE_DBCONFIG_DEFENSIVE, True)
    db.deserialize(datos)
    db.execute('PRAGMA query_only=ON')
    restantes = 2000

    def presupuesto():
        nonlocal restantes
        restantes -= 1
        return restantes <= 0

    db.set_progress_handler(presupuesto, 1000)
    espera = [(i, k, 'TEXT', 1, None, i + 1 if i < 5 else 0, 0) for i, k in enumerate(CAMPOS)]
    exige(db.execute(TABLA).fetchmany(2) == [('main', 'reservas', 'table', 6, 1, 1)] and
          db.execute(COLUMNAS).fetchmany(7) == espera, 'esquema_de_reservas_no_admitido')
    exige(db.execute(INTEGRIDAD).fetchmany(2) == [('ok',)], 'tabla_de_reservas_no_integra')
    db.set_authorizer(_autorizar)


def _filas(datos, sujeto, ancla):
    exige(100 <= len(datos) <= MAX_SQLITE and datos.startswith(b'SQLite format 3\0') and
          datos[18:20] == b'\x01\x01', 'instantanea_sqlite_no_autocontenida')
    exige(sha256(datos).hexdigest() == ancla, 'huella_de_instantanea_no_coincide')
    try:
        with closing(sqlite3.connect(':memory:', cached_statements=0)) as db:
            _solo_lectura(db, datos)
            filas = db.execute(CONSULTA, sujeto).fetchall()
    except sqlite3.Error:
        raise Entrada('instantanea_sqlite_no_legible') from None
    exige(len(filas) <= 128, 'demasiadas_filas_no_se_trunca')
    exige(all(id_val(i) and e in ESTADOS for i, e in filas) and len({i for i, _ in filas}) == len(filas),
          'fila_fuera_del_perfil')
    return [dict(id=i, estado=e) for i, e in filas]


def emitir(plan: dict, confianza: dict, custodia: dict, datos: bytes, clave: Ed25519PrivateKey) -> dict:
    """Emite el sobre negocio v1 o lanza Entrada. La custodia se admite fuera del paquete.

    datos son los bytes completos de la copia autorizada; la clave privada nunca sale.
    Solo se atestigua el estado al corte. El historial de eventos permanece sin medir.
    """
    # Usar el mismo contrato de admisión del lector; no copiar sus reglas ni emitir un dictamen aquí.
    observar(dict(plan=plan, acta=None, otlp=None, atestaciones=[]), confianza, validador())
    s, d = plan['solicitud'], plan['decision']
    fuente = confianza['negocio']
    exige(forma(custodia, 'perfil vinculo fuente sha256 desde corte captura cierre') and
          custodia['perfil'] == 'icca.custodia-reservas/1' and custodia['vinculo'] == d['vinculo'] and
          custodia['fuente'] == fuente['id'] and hx(custodia['sha256'], 64, True) and
          custodia['cierre'] in ('VERIFICADO', 'SIN_VERIFICAR'), 'custodia_no_coincide')
    desde, corte, captura = (fecha(custodia[k]) for k in ('desde', 'corte', 'captura'))
    exige(desde <= corte <= captura <= fecha(confianza['al']) and captura >= fecha(confianza['desde']),
          'ventana_de_custodia_no_admitida')
    exige(isinstance(clave, Ed25519PrivateKey) and clave.public_key().public_bytes_raw().hex() == fuente['clave'],
          'clave_de_negocio_no_admitida')
    sujeto = {k: s[k] for k in ('org', 'ambiente', 'op', 'claveNegocio')}
    filas = _filas(datos, tuple(sujeto.values()), custodia['sha256'])
    # INNOVACIÓN: un extracto de otro corte no se puede convertir en «cerrado» cambiando sólo el plan.
    completa = (custodia['cierre'] == 'VERIFICADO' and desde <= fecha(confianza['desde']) and
                corte == fecha(s['limite']))
    cuerpo = dict(tipo='negocio', vinculo=d['vinculo'], captura=custodia['captura'], **sujeto,
                  fuente=fuente['id'], desde=custodia['desde'], hasta=custodia['corte'],
                  cobertura='COMPLETA' if completa else 'PARCIAL', filas=filas, eventos=None)
    return dict(cuerpo=cuerpo, firma=clave.sign(canon(cuerpo).encode('utf-8')).hex())


def main() -> int:
    """CLI local: lee plan por stdin y cuatro archivos escogidos por el custodio. Retorna 0 o 2."""
    try:
        exige(len(sys.argv) == 5, 'uso_confianza_custodia_sqlite_pem_y_plan_por_stdin')
        with _abrir(sys.argv[1]) as f:
            confianza = leer(f)
        with _abrir(sys.argv[2]) as f:
            custodia = leer(f)
        plan = leer(sys.stdin.buffer)
        pem = _acotado(sys.argv[4], 4096, privada=True)
        try:
            clave = load_pem_private_key(pem, password=None)
        except (TypeError, ValueError, UnsupportedAlgorithm):
            raise Entrada('clave_ed25519_local_requerida') from None
        salida = canon(emitir(plan, confianza, custodia, _acotado(sys.argv[3], MAX_SQLITE), clave))
        exige(len(salida.encode('utf-8')) + 1 <= MAX_BYTES, 'comprobante_demasiado_grande')
        print(salida)
        return 0
    except (Entrada, OSError) as err:
        motivo = str(err) if isinstance(err, Entrada) else 'archivo_local_no_legible'
        print(json.dumps(dict(estado='ERROR', motivo=motivo)), file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
