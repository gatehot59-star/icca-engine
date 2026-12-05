# Qué se puede conservar de Cloudflare hoy: prueba de workerd restaurado en la notebook

5-dic-2026. Pedido: si se puede copiar el sistema hoy o después, si es necesario y qué hemos materializado. Respuesta: sí al runtime abierto y a una alternativa para las funciones propias; no hay una copia instalable de todo el servicio gestionado, ni motivos para duplicar su red mundial para vender auditorías. La anterior nota era una recomendación, no una prueba de continuidad.

## Material conservado

Máquina: brain-env, contenedor en la notebook, x86_64/glibc 2.41, sin instalación global. Carpeta de trabajo y copia en el volumen persistente: `/workspace/icca-workerd-salida-rpri50au`. Es una copia local, no un respaldo geográficamente independiente. [Proyecto oficial workerd](https://github.com/cloudflare/workerd/) de Cloudflare, etiqueta `v1.20261203.1`, commit `cf5c5f4ba246ebc29223c6c838b7f28cb1a08033`. La licencia Apache 2.0 del árbol (blob `f433b1a53f5b830a205fd2df78e2b34974656c7b`) permite conservar, usar y modificar la versión publicada bajo sus condiciones. Un cambio del precio del hosting no revoca esa licencia. No otorga derecho a la marca, la red mundial, niveles de servicio, claves ajenas o funciones propietarias actuales o futuras.

- Copia del árbol de fuentes (git archive, no prueba de compilación con dependencias): `fuente.tgz`, 10.333.876 bytes, SHA-256 `9771b509603f43cd78dfbd3332c48c8e0bf13b01e2dab1814c97bbe0af135ddb`.
- Paquete oficial precompilado Linux x86_64 `@cloudflare/workerd-linux-64` 1.20261203.1, `linux.tgz`, 51.234.391 bytes, SHA-256 `eb0ac90e6bd92a98bbe451ae0b1011e7120e129901af65de208e1d69504ece69`. Se cotejó con el SHA-512 de integridad del registro npm antes de ejecutar. El paquete no se sube al Git de ICCA. La comprobación de integridad del registro no es una auditoría de su cadena de suministro.
- `workerd --version`: exit 0, `workerd 2026-12-03`.

## Qué se ejecutó

El motor Python real de flujo ejecutó sus reglas sobre datos sintéticos: estado para cobro único de dos pedidos y estado de entrega sin registros. Se cotejaron los blobs `354c8d61e39e657db15d942439d527675fa40e15` y `bdf1535fc147892ab95ba8b9615d20242cc23ec8` del auditor y su banco. Este es `medir_icca.py` (las importaciones apuntan a motor/tests, motor/bin y dependencias del banco aislado):

```python
import json,sys
from auditar_flujo_test import compuesto,salida,resultado
f=compuesto(); falta=f.audita();f.agrega('entregas',[salida('e-a','a'),salida('e-b','b')]);con=f.audita()
x={'pedido_correcto':resultado(con,'cobro-unico.v1','a')[0],'doble_cobro':resultado(con,'cobro-unico.v1','b')[0],'entrega_sin_fuente':resultado(falta,'entrega.v1','a')[0]};print(json.dumps(x,sort_keys=True))
```

Se guardó esa salida en `resultado.json` (SHA-256 `b88eeeb56588c88fa123329acebedfda90dbcca6939dd327aaf7e019cd394011`). El Worker local **presenta** el resultado; no ejecuta ni sustituye el motor Python. Sin cuenta de Cloudflare, sin puerto de escucha, sin llamadas del Worker a una red. La descarga previa del código y el binario sí usó Internet. El handler de prueba utiliza una petición en memoria, no un cliente HTTP externo.

`prueba.js`:
```js
export default {
 async fetch(request,env) {if(new URL(request.url).pathname!='/resultado')return new Response('No encontrado',{status:404});return new Response(env.recibo,{headers:{'content-type':'application/json'}});},
 async test(ctrl,env,ctx) {const response=await this.fetch(new Request('https://local.invalid/resultado'),env);const r=await response.json();if(response.status!==200||r.pedido_correcto!=='PASS'||r.doble_cobro!=='FAIL'||r.entrega_sin_fuente!=='NO_MEDIDO')throw Error('dictamen distinto: '+JSON.stringify(r));console.log('ICCA '+JSON.stringify(r));}
};
```

`prueba.capnp`:
```capnp
using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [(name = "publicador", worker = (compatibilityDate = "2025-01-01", modules = [(name = "prueba.js", esModule = embed "prueba.js")], bindings = [(name = "recibo", text = embed "resultado.json")]))]);
```

## Salida cruda

Comando en todos los casos: `./workerd test prueba.capnp`. Control negativo, se sustituyó sólo el valor NO_MEDIDO por PASS en la entrada del publicador (comparación contra los tres valores esperados, **no** verificación criptográfica):

```text
exit=1
workerd/server/server/run.rs:757: debug: [ TEST ] publicador
workerd/io/io-context/ffi.c++:476: info: uncaught exception; source = Uncaught (in promise); stack = Error: dictamen distinto: {"doble_cobro":"FAIL","entrega_sin_fuente":"PASS","pedido_correcto":"PASS"}
    at Object.test (prueba.js:3:261)
workerd/io/io-context.c++:658: info: uncaught exception; exception = rust/jsg/lib.rs:1476: failed: dictamen distinto: {"doble_cobro":"FAIL","entrega_sin_fuente":"PASS","pedido_correcto":"PASS"}
workerd/server/server/run.rs:764: debug: [ FAIL ] publicador (1.021881ms)
Tests failed!
```

Resultado original:

```text
exit=0
ICCA {"doble_cobro":"FAIL","entrega_sin_fuente":"NO_MEDIDO","pedido_correcto":"PASS"}
workerd/server/server/run.rs:757: debug: [ TEST ] publicador
workerd/server/server/run.rs:764: debug: [ PASS ] publicador (4.071746ms)
```

Restauración: directorio nuevo, binario reextraído del paquete guardado, mismos tres archivos de la aplicación, sin volver a descargar nada. Resultado:

```text
exit=0
ICCA {"doble_cobro":"FAIL","entrega_sin_fuente":"NO_MEDIDO","pedido_correcto":"PASS"}
workerd/server/server/run.rs:757: debug: [ TEST ] publicador
workerd/server/server/run.rs:764: debug: [ PASS ] publicador (4.575601ms)
```

## Límite y decisión

Medido: custodia local de una versión, ejecución de un Worker propio y restauración de ese publicador. NO MEDIDO: reconstrucción desde fuentes, paridad alojada/local, portabilidad a máquina diferente, cuenta Cloudflare, disparo por horario, reintentos, almacenamiento o restauración del acta completa, control de acceso para clientes o continuidad de extremo a extremo. No se creó un servicio de producción. El próximo ensayo útil es [el de salida del flujo completo](./2026-12-05-05-cloudflare-proveedor-reemplazable.md), no copiar cada API de la plataforma. Una versión guardada tampoco equivale a mantenimiento ni a recibir parches futuros.