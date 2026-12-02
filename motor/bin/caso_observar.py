"""motor/bin/caso_observar.py: cierre local de una operación OBSERVAR, sin despacho."""
from contextlib import closing
from io import BytesIO
import json
import os
from pathlib import Path
import sqlite3
import stat
import sys

from cryptography.exceptions import UnsupportedAlgorithm
from cryptography.hazmat.primitives.serialization import load_pem_private_key
from comprobante_reservas import MAX_SQLITE, _abrir, _acotado
from fuente_cierre_reservas import emitir_cierre, esquema_fuente
from observar import Entrada, MAX_BYTES, canon, exige, fecha, forma, huella, hx, leer, observar, validador

MAX_REVISIONES = 32
DDL_ARCHIVO = '''CREATE TABLE revisiones (
 n INTEGER PRIMARY KEY, motivo TEXT NOT NULL,
 paquete BLOB NOT NULL, confianza BLOB NOT NULL, ancla TEXT NOT NULL
) STRICT'''
MOTIVOS = ('inicial', 'nueva-evidencia', 'rectificacion')
ROLES = ('politica', 'ejecucion', 'negocio')


def cargar(carpeta: Path) -> dict:
    """Compone el paquete v1 desde nombres fijos; no resuelve rutas del contenido."""
    def tomar(nombre, obligatorio=False):
        try:
            with _abrir(carpeta / (nombre + '.json')) as f:
                return leer(f)
        except FileNotFoundError:
            if obligatorio:
                raise Entrada('falta_plan_del_caso') from None
            return None

    paquete = dict(plan=tomar('plan', True), acta=tomar('acta'), otlp=tomar('otlp'), atestaciones=[])
    for rol in ROLES:
        x = tomar(rol)
        sobres = x if isinstance(x, list) else [] if x is None else [x]
        exige(len(paquete['atestaciones']) + len(sobres) <= 24, 'cantidad_de_atestaciones_invalida')
        exige(all(forma(at, 'cuerpo firma') and type(at['cuerpo']) is dict and at['cuerpo'].get('tipo') == rol
                  for at in sobres), 'atestacion_en_archivo_de_otro_rol')
        paquete['atestaciones'].extend(sobres)
    return paquete


def _privado(p, directorio):
    info = p.stat() if directorio else p.lstat()
    tipo = stat.S_ISDIR if directorio else stat.S_ISREG
    exige(tipo(info.st_mode) and info.st_uid == os.geteuid() and not info.st_mode & 0o077,
          'almacen_debe_ser_privado')
    if not directorio:
        exige(info.st_size <= (MAX_REVISIONES + 8) * MAX_BYTES, 'archivo_de_revisiones_excedido')


def _conectar(p, modo):
    p = Path(p).absolute()
    _privado(p.parent, True)
    _privado(p, False)
    db = sqlite3.connect(p.as_uri() + '?mode=' + modo, uri=True, isolation_level=None, timeout=4)
    try:
        db.setconfig(sqlite3.SQLITE_DBCONFIG_TRUSTED_SCHEMA, False)
        db.setconfig(sqlite3.SQLITE_DBCONFIG_DEFENSIVE, True)
        db.execute('PRAGMA temp_store=MEMORY')
        if modo == 'ro':
            db.execute('PRAGMA query_only=ON')
        else:
            db.execute('PRAGMA synchronous=FULL')
        return db
    except sqlite3.Error:
        db.close()
        raise


def iniciar(ruta: Path) -> None:
    """Crea un archivo privado exclusivo. Nunca abre otro existente para inicializarlo."""
    _privado(Path(ruta).absolute().parent, True)
    fd = os.open(ruta, os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW | os.O_WRONLY, 0o600)
    os.close(fd)
    with closing(_conectar(ruta, 'rw')) as db:
        db.execute(DDL_ARCHIVO)


def _identidad(p, c):
    # Todo el plan y las tres fuentes quedan fijos en el archivo de una operación.
    return (huella(p['plan']), huella({k: v for k, v in c.items() if k not in ('al', 'desde')}), fecha(c['desde']))


def _recibo(p, c, anterior, motivo, schema):
    obs = observar(p, c, schema)
    e = obs['expediente']
    e['secuencia'] = anterior['observacion']['expediente']['secuencia'] + 1 if anterior else 1
    e['previo'] = anterior['observacion']['huellaExpediente'] if anterior else None
    exige(schema.is_valid(e), 'revision_fuera_del_contrato')
    obs['huellaExpediente'] = huella(e)
    cuerpo = dict(formato='icca.recibo-observar/1', anteriorRecibo=anterior['huellaRecibo'] if anterior else None,
                  motivo=motivo, paqueteHash=huella(p), confianzaHash=huella(c), observacion=obs)
    return dict(cuerpo, huellaRecibo=huella(cuerpo))


def _paso(p, c, anterior, identidad, motivo, schema):
    exige(motivo in (MOTIVOS[1:] if anterior else MOTIVOS[:1]), 'motivo_de_revision_no_admitido')
    r = _recibo(p, c, anterior, motivo, schema)
    actual = _identidad(p, c)
    if anterior:
        exige(actual == identidad, 'operacion_o_fuentes_distintas')
        exige(fecha(c['al']) >= fecha(anterior['observacion']['expediente']['registrado']), 'corte_de_revision_retrocede')
        exige((r['paqueteHash'], r['confianzaHash']) != (anterior['paqueteHash'], anterior['confianzaHash']),
              'revision_sin_cambio')
    return r, actual


def _releer(db, schema):
    espera = [('table', 'revisiones', DDL_ARCHIVO)]
    exige(db.execute('SELECT type,name,sql FROM main.sqlite_schema LIMIT 2').fetchall() == espera,
          'esquema_de_archivo_no_admitido')
    ultimo = identidad = None
    sql = '''SELECT n,motivo,
             CASE WHEN length(paquete)<=1048576 THEN paquete END,
             CASE WHEN length(confianza)<=1048576 THEN confianza END,ancla
             FROM main.revisiones ORDER BY n LIMIT 33'''
    for i, (n, motivo, p, c, ancla) in enumerate(db.execute(sql), 1):
        exige(i == n <= MAX_REVISIONES and type(p) is bytes and type(c) is bytes and hx(ancla, 64),
              'archivo_sin_continuidad')
        paquete, confianza = leer(BytesIO(p)), leer(BytesIO(c))
        exige((p, c) == (_bytes(paquete), _bytes(confianza)), 'archivo_no_canonico')
        ultimo, identidad = _paso(paquete, confianza, ultimo, identidad, motivo, schema)
        exige(ultimo['huellaRecibo'] == ancla, 'huella_de_revision_no_coincide')
    return ultimo, identidad


def _bytes(x):
    raw = canon(x).encode('utf-8')
    exige(len(raw) <= MAX_BYTES, 'entrada_supera_1_MiB')
    return raw


def registrar(ruta: Path, p: dict, c: dict, esperada: str, motivo: str, schema) -> dict:
    """Agrega por comparación de versión. '-' sólo admite una primera revisión."""
    exige(esperada == '-' or hx(esperada, 64, True), 'ancla_esperada_invalida')
    rawp, rawc = _bytes(p), _bytes(c)
    # El mismo límite y las mismas reglas estrictas se aplican también al llamador por API.
    p, c = leer(BytesIO(rawp)), leer(BytesIO(rawc))
    with closing(_conectar(ruta, 'rw')) as db:
        db.execute('BEGIN IMMEDIATE')
        ultimo, identidad = _releer(db, schema)
        exige(esperada == (ultimo['huellaRecibo'] if ultimo else '-'), 'ancla_no_es_actual')
        r, _ = _paso(p, c, ultimo, identidad, motivo, schema)
        n = r['observacion']['expediente']['secuencia']
        exige(n <= MAX_REVISIONES, 'tope_de_revisiones')
        db.execute('INSERT INTO main.revisiones VALUES (?,?,?,?,?)', (n, motivo, rawp, rawc, r['huellaRecibo']))
        db.execute('COMMIT')
    return r


def verificar(ruta: Path, esperada: str, schema) -> dict:
    """Recalcula cada dictamen y lo encadena bajo una ancla externa obligatoria."""
    exige(hx(esperada, 64, True), 'ancla_esperada_invalida')
    with closing(_conectar(ruta, 'ro')) as db:
        db.execute('BEGIN')
        r, _ = _releer(db, schema)
        exige(r is not None and r['huellaRecibo'] == esperada, 'ancla_no_es_actual')
    return r


def _json(p):
    with _abrir(p) as f:
        return leer(f)


def _clave(p):
    pem = _acotado(p, 4096, privada=True)
    try:
        return load_pem_private_key(pem, password=None)
    except (TypeError, ValueError, UnsupportedAlgorithm):
        raise Entrada('clave_ed25519_local_requerida') from None


def main() -> int:
    """CLI local. 0 = comprobante, recibo o verificación emitidos; 2 = no admitido."""
    cmd, *args = sys.argv[1:] or ['']
    try:
        if cmd == 'esquema-fuente' and not args:
            print(esquema_fuente())
            return 0
        if cmd == 'fuente' and len(args) == 4:
            cfg, copia, sha, clave = args
            salida = emitir_cierre(leer(sys.stdin.buffer), _json(cfg), _acotado(copia, MAX_SQLITE), sha,
                                   _clave(clave), validador())
        elif cmd == 'iniciar' and len(args) == 1:
            iniciar(Path(args[0]))
            salida = dict(estado='INICIALIZADO')
        elif cmd == 'registrar' and len(args) == 5:
            archivo, cfg, carpeta, ancla, motivo = args
            salida = registrar(Path(archivo), cargar(Path(carpeta)), _json(cfg), ancla, motivo, validador())
        elif cmd == 'verificar' and len(args) == 2:
            salida = verificar(Path(args[0]), args[1], validador())
        else:
            raise Entrada('uso_esquema-fuente_fuente_iniciar_registrar_o_verificar')
        print(canon(salida))
        return 0
    except (Entrada, OSError, sqlite3.Error) as err:
        motivo = str(err) if isinstance(err, Entrada) else 'operacion_local_no_disponible'
        print(json.dumps(dict(estado='ERROR', motivo=motivo)), file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
