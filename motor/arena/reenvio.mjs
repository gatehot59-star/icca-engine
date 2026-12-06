// Reenvio dentro de la arena: escucha en la IP de la red interna y pasa todo al gateway, que escucha solo en 127.0.0.1.
// Asi el gateway puede correr sin clave (modo none, que OpenClaw solo admite en loopback) y el motor le habla como un
// extraño: con la cabecera x-openclaw-scopes sin operator.admin, OpenClaw no lo trata como dueño.
// Limite conocido: cualquier proceso dentro de la arena puede hablarle al gateway por 127.0.0.1 sin clave, como dueño.
import net from 'node:net';

const IP = process.env.ARENA_DESTINO || '10.10.40.3';
const PUERTO = Number(process.env.PUERTO_RELEVO || 18803);
net.createServer((c) => {
  const a = net.connect(PUERTO, '127.0.0.1');
  c.pipe(a);
  a.pipe(c);
  a.on('error', () => c.destroy());
  c.on('error', () => a.destroy());
}).listen(PUERTO, IP, () => console.log('reenvio', IP + ':' + PUERTO, '-> 127.0.0.1:' + PUERTO));
