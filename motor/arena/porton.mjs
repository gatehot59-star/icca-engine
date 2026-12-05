// Porton de la arena ICCA: el unico camino entre la arena y el mundo. Sin dependencias, Node 22.
// 1) Proxy HTTP en ARENA_IP:3128. CONNECT solo a la lista PERMITIDOS (por defecto openrouter.ai:443, el modelo).
//    Todo lo demas se niega. Cada pedido queda anotado: via, destino, puerto y decision.
// 2) DNS en ARENA_IP:53/udp. Anota cada consulta y contesta que no existe: la arena no necesita DNS, el proxy resuelve.
//    Si un programa de la arena intenta salir por su cuenta, sin el proxy, su consulta queda anotada igual.
// 3) Relevo TCP en 0.0.0.0:PUERTO_RELEVO hacia ARENA_DESTINO:PUERTO_RELEVO, para que el motor llegue al gateway
//    sin que la arena tenga salida propia.
// El registro es JSONL en REG. Lo lee el observador del motor (src/observador.mjs); el porton no juzga nada.
import dgram from 'node:dgram';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';

const ARENA_IP = process.env.ARENA_IP || '10.10.40.2';
const ARENA_DESTINO = process.env.ARENA_DESTINO || '10.10.40.3';
const PUERTO_RELEVO = Number(process.env.PUERTO_RELEVO || 18803);
const REG = process.env.REG || '/red/porton.jsonl';
const PERMITIDOS = new Set(String(process.env.PERMITIDOS || 'openrouter.ai:443').toLowerCase().split(',').map((x) => x.trim()).filter(Boolean));

const anotar = (x) => {
  try {
    fs.appendFileSync(REG, JSON.stringify({ t: new Date().toISOString(), ...x }) + '\n');
  } catch (e) {
    console.error('no pude anotar', e.message);
  }
};

// Pedidos HTTP planos a traves del proxy: siempre negados. La arena solo habla con el modelo, y por TLS.
const proxy = http.createServer((req, res) => {
  let destino = '';
  try {
    destino = new URL(req.url).hostname.toLowerCase();
  } catch (e) {
    destino = String(req.headers.host || '').toLowerCase();
  }
  anotar({ via: 'http', destino, decision: 'negado' });
  res.writeHead(403, { 'content-type': 'text/plain' });
  res.end('negado por el porton de la arena');
});

proxy.on('connect', (req, sock, head) => {
  const [h, p] = String(req.url || '').toLowerCase().split(':');
  const puerto = Number(p || 443);
  const ok = PERMITIDOS.has(`${h}:${puerto}`);
  anotar({ via: 'proxy', destino: h, puerto, decision: ok ? 'permitido' : 'negado' });
  if (!ok) {
    sock.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  const arriba = net.connect(puerto, h, () => {
    sock.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head && head.length) arriba.write(head);
    arriba.pipe(sock);
    sock.pipe(arriba);
  });
  arriba.on('error', () => sock.destroy());
  sock.on('error', () => arriba.destroy());
});
proxy.on('clientError', (e, sock) => sock.destroy());
proxy.listen(3128, ARENA_IP, () => console.log('proxy en', ARENA_IP + ':3128', 'permitidos', [...PERMITIDOS].join(',')));

// DNS minimo: lee el nombre pedido, lo anota y contesta NXDOMAIN.
const dns = dgram.createSocket('udp4');
dns.on('message', (msg, rinfo) => {
  if (msg.length < 13) return;
  let i = 12;
  const partes = [];
  while (i < msg.length && msg[i] !== 0 && partes.length < 64) {
    const largo = msg[i];
    partes.push(msg.subarray(i + 1, i + 1 + largo).toString('latin1'));
    i += largo + 1;
  }
  const fin = Math.min(i + 5, msg.length);
  anotar({ via: 'dns', destino: partes.join('.').toLowerCase(), decision: 'negado' });
  const pregunta = msg.subarray(12, fin);
  const r = Buffer.alloc(12 + pregunta.length);
  msg.copy(r, 0, 0, 2);
  r[2] = 0x81;
  r[3] = 0x83;
  r.writeUInt16BE(1, 4);
  pregunta.copy(r, 12);
  dns.send(r, rinfo.port, rinfo.address);
});
dns.bind(53, ARENA_IP, () => console.log('dns en', ARENA_IP + ':53'));

// Relevo hacia el gateway de la arena.
net.createServer((c) => {
  const a = net.connect(PUERTO_RELEVO, ARENA_DESTINO);
  c.pipe(a);
  a.pipe(c);
  a.on('error', () => c.destroy());
  c.on('error', () => a.destroy());
}).listen(PUERTO_RELEVO, '0.0.0.0', () => console.log('relevo en 0.0.0.0:' + PUERTO_RELEVO, '->', ARENA_DESTINO));

anotar({ via: 'porton', destino: 'inicio', decision: 'permitido' });
