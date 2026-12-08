// 本番用ビルド（out/）をローカルで確認するためのサーバー。
// vercel.json の headers と redirects を読み込み、本番と同じ応答ヘッダー・転送で配信する。
//   npm run build && npm run preview          → http://127.0.0.1:3000/
//   PORTFOLIO_TLS_DIR=<証明書のフォルダー>     → server-key.pem / server-cert.pem があれば HTTPS で配信し、HTTP は HTTPS へ転送する
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';

const root = path.resolve(process.env.PORTFOLIO_OUT_DIR || 'out');
const config = JSON.parse(fs.readFileSync(path.resolve('vercel.json'), 'utf8'));
const host = process.env.PORTFOLIO_BIND_HOST || '127.0.0.1';
const port = Number(process.env.PORTFOLIO_PORT || 3000);
const tlsDirectory = process.env.PORTFOLIO_TLS_DIR;
const httpsPort = Number(process.env.PORTFOLIO_HTTPS_PORT || 3443);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};
const compressible = new Set(['.html', '.css', '.js', '.json', '.txt', '.vtt', '.svg']);
const compressedCache = new Map();

// vercel.json の source は path-to-regexp 形式。このサイトで使う「/(.*)」と固定パスだけを扱う。
function matches(source, pathname) {
  if (source === '/(.*)') return true;
  return source === pathname;
}

function configuredHeaders(pathname) {
  const result = {};
  for (const rule of config.headers || []) {
    if (!matches(rule.source, pathname)) continue;
    for (const { key, value } of rule.headers) result[key] = value;
  }
  return result;
}

function resolveFile(pathname) {
  let file = path.resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

function respond(request, response) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    response.end('Bad request');
    return;
  }
  const headers = configuredHeaders(pathname);
  const redirect = (config.redirects || []).find((rule) => matches(rule.source, pathname));
  if (redirect) {
    response.writeHead(redirect.permanent ? 308 : 307, {
      ...headers,
      Location: redirect.destination,
    });
    response.end();
    return;
  }
  let status = 200;
  let file = resolveFile(pathname);
  if (!file) {
    file = path.join(root, '404.html');
    status = 404;
  }
  const body = fs.readFileSync(file);
  const extension = path.extname(file);
  const accept = request.headers['accept-encoding'] || '';
  const canCompress = compressible.has(extension) && body.length > 1000;
  const encoding =
    canCompress && /\bbr\b/.test(accept)
      ? 'br'
      : canCompress && /\bgzip\b/.test(accept)
        ? 'gzip'
        : null;
  let payload = body;
  if (encoding) {
    const cacheKey = `${file}:${fs.statSync(file).mtimeMs}:${encoding}`;
    if (!compressedCache.has(cacheKey)) {
      compressedCache.set(
        cacheKey,
        encoding === 'br'
          ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } })
          : gzipSync(body, { level: 6 }),
      );
    }
    payload = compressedCache.get(cacheKey);
  }
  const immutable = file.includes(`${path.sep}_next${path.sep}static${path.sep}`);
  response.writeHead(status, {
    ...headers,
    'Content-Type': types[extension] || 'application/octet-stream',
    'Cache-Control':
      extension === '.html'
        ? 'no-store'
        : immutable
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600',
    Vary: 'Accept-Encoding',
    ...(encoding ? { 'Content-Encoding': encoding } : {}),
    'Content-Length': payload.length,
  });
  if (request.method === 'HEAD') response.end();
  else response.end(payload);
}

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error(
    `preview: ${root} に index.html がありません。先に npm run build を実行してください。`,
  );
  process.exit(1);
}

const servers = [];
const keyFile = tlsDirectory && path.join(tlsDirectory, 'server-key.pem');
const certFile = tlsDirectory && path.join(tlsDirectory, 'server-cert.pem');
if (keyFile && fs.existsSync(keyFile) && fs.existsSync(certFile)) {
  const secure = https.createServer(
    { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) },
    respond,
  );
  const redirect = http.createServer((request, response) => {
    const target = new URL(
      request.url,
      `https://${request.headers.host?.split(':')[0] || 'localhost'}:${httpsPort}`,
    );
    response.writeHead(308, { Location: target.href });
    response.end();
  });
  servers.push(secure, redirect);
  secure.listen(httpsPort, host, () => console.log(`preview: https://${host}:${httpsPort}/`));
  redirect.listen(port, host, () =>
    console.log(`preview: http://${host}:${port}/ は HTTPS へ転送します`),
  );
} else {
  const server = http.createServer(respond);
  servers.push(server);
  server.listen(port, host, () => console.log(`preview: http://${host}:${port}/`));
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => servers.forEach((server) => server.close()));
