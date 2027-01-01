// A self-signed certificate, made here because node can read certificates but not write them. It is kept in the data folder, so browsers ask only once.
import { generateKeyPairSync, createPrivateKey, createHash, randomBytes, sign, X509Certificate } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { isIP } from 'node:net';
import path from 'node:path';

const DAYS = 825, RENEW = 30, DAY = 864e5; // 825 days is the most that Apple's browsers take

// ---------------------------------------------------------------- just enough DER
const der = (tag, ...parts) => { const body = Buffer.concat(parts), n = body.length, size = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]; return Buffer.concat([Buffer.from([tag, ...size]), body]); };
const seq = (...p) => der(0x30, ...p), set = (...p) => der(0x31, ...p), text = s => der(0x0c, Buffer.from(s, 'utf8')), octets = b => der(0x04, b), bits = (b, unused = 0) => der(0x03, Buffer.from([unused]), b), yes = der(0x01, Buffer.from([255]));
const int = b => { let i = 0; while (i < b.length - 1 && !b[i]) i++; b = b.subarray(i); return der(0x02, b[0] & 128 ? Buffer.concat([Buffer.from([0]), b]) : b); };
const oid = s => { const [a, b, ...r] = s.split('.').map(Number); return der(0x06, Buffer.from([a * 40 + b, ...r.flatMap(n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; })])); };
const time = d => { const s = d.toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z'; return d.getUTCFullYear() < 2050 ? der(0x17, Buffer.from(s.slice(2))) : der(0x18, Buffer.from(s)); };
const address = ip => { if (isIP(ip) === 4) return Buffer.from(ip.split('.').map(Number)); const [a, b] = ip.split('::'), words = s => s ? s.split(':').map(w => parseInt(w, 16)) : [], l = words(a), r = words(b), all = b === undefined ? l : [...l, ...Array(8 - l.length - r.length).fill(0), ...r]; return Buffer.from(all.flatMap(w => [w >> 8, w & 255])); };

/** PEM texts { key, cert } for these host names and addresses. */
export function makeCertificate(hosts, days = DAYS) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), spki = publicKey.export({ type: 'spki', format: 'der' }), id = createHash('sha1').update(spki).digest(), ecdsa = seq(oid('1.2.840.10045.4.3.2')), name = seq(set(seq(oid('2.5.4.3'), text('LazienkaXD')))), now = Date.now();
  const serial = randomBytes(16); serial[0] = serial[0] & 127 | 64;
  const extension = (id, critical, value) => seq(oid(id), ...critical ? [yes] : [], octets(value)), names = seq(...hosts.map(h => isIP(h) ? der(0x87, address(h)) : der(0x82, Buffer.from(h, 'ascii'))));
  const body = seq(der(0xa0, int(Buffer.from([2]))), int(serial), ecdsa, name, seq(time(new Date(now - DAY)), time(new Date(now + days * DAY))), name, spki,
    der(0xa3, seq(extension('2.5.29.19', true, seq()), extension('2.5.29.15', true, bits(Buffer.from([0x80]), 7)), extension('2.5.29.37', false, seq(oid('1.3.6.1.5.5.7.3.1'))), extension('2.5.29.14', false, octets(id)), extension('2.5.29.17', false, names))));
  const cert = seq(body, ecdsa, bits(sign('sha256', body, privateKey))), pem = cert.toString('base64').match(/.{1,64}/g).join('\n');
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: `-----BEGIN CERTIFICATE-----\n${pem}\n-----END CERTIFICATE-----\n` };
}

/** Host names as they may stand in a certificate; nonsense is left out. */
export function hostList(text) {
  const own = (text ?? '').split(',').map(s => s.trim().toLowerCase().replace(/^\[|\]$/g, '')).filter(h => h && (isIP(h) ? !h.includes('%') && !/:.*\./.test(h) : /^(?=.{1,253}$)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*$/.test(h))); return [...new Set([...own, 'localhost', '127.0.0.1', '::1'])];
}
const covers = (cert, hosts) => { const x = new X509Certificate(cert); return hosts.every(h => isIP(h) ? x.checkIP(h) : x.checkHost(h)); };
/** The stored certificate, or a new one when there is none, it is about to run out or does not name all hosts. Answers { key, cert, fresh }. */
export function certificate(folder, hosts, log = () => {}) {
  const file = path.join(folder, 'certificate.pem'); let why = 'there was none';
  try {
    const both = readFileSync(file, 'utf8'), cert = both.match(/-----BEGIN CERTIFICATE-----[^]+?-----END CERTIFICATE-----\n?/)?.[0], key = both.match(/-----BEGIN PRIVATE KEY-----[^]+?-----END PRIVATE KEY-----\n?/)?.[0], x = new X509Certificate(cert);
    if (!x.checkPrivateKey(createPrivateKey(key))) why = 'its key did not fit'; else if (Date.parse(x.validTo) - Date.now() < RENEW * DAY) why = 'the old one runs out'; else if (!covers(cert, hosts)) why = 'the host names changed'; else return { key, cert, fresh: false };
  } catch (e) { if (e.code !== 'ENOENT') why = 'the stored one could not be read'; }
  const made = makeCertificate(hosts); mkdirSync(folder, { recursive: true, mode: 0o700 }); writeFileSync(file + '.new', made.cert + made.key, { mode: 0o600 }); renameSync(file + '.new', file); // one file, moved into place: never half a pair
  log(`New self-signed certificate (${why}) for ${hosts.length} names, valid for ${DAYS} days. SHA-256 ${new X509Certificate(made.cert).fingerprint256}`); return { ...made, fresh: true };
}
