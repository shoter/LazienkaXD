// The page and its files. All of them are read once at the start and served from memory by their exact name, so a request can never reach anything else on the disk.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import path from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }, FOLDERS = ['css', 'js', 'vendor'], sha = b => createHash('sha256').update(b);

/** online: what the page is told about this server. Answers { files: Map of path to file, version, policy }. */
export function loadFiles(root, online) {
  const files = new Map(), all = ['index.html', ...FOLDERS.flatMap(f => readdirSync(path.join(root, f), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => path.relative(root, path.join(e.parentPath, e.name)).replaceAll('\\', '/')))].filter(f => TYPES[path.extname(f)]).sort();
  const raw = all.map(f => [f, readFileSync(path.join(root, f))]), total = sha(''); for (const [f, b] of raw) total.update(f).update(b); const version = total.digest('base64url').slice(0, 12); let map = '';
  for (let [f, body] of raw) {
    if (f === 'index.html') {
      let html = body.toString('utf8'); const mark = JSON.stringify({ ...online, version }).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); if (!html.includes('</head>')) throw new Error('index.html has no head');
      html = html.replace('</head>', () => `<meta id="online" content="${mark}">\n<link rel="stylesheet" href="css/online.css">\n</head>`); map = [...html.matchAll(/<script type="importmap">([^]*?)<\/script>/g)].map(m => `'sha256-${sha(m[1]).digest('base64')}'`).join(' '); body = Buffer.from(html);
    }
    const file = { type: TYPES[path.extname(f)], etag: `"${sha(body).digest('base64url').slice(0, 20)}"`, plain: body, br: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gzip: gzipSync(body) }; files.set('/' + f, file); if (f === 'index.html') files.set('/', file);
  }
  const policy = (host, port) => `default-src 'none'; script-src 'self' ${map}; style-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'${host ? ` wss://${host}:${port} https://${host}:${port}` : ''}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
  return { files, version, policy };
}
