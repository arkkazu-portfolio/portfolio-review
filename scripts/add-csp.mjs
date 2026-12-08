// ビルド後の out/ にある各HTMLへ、Content-Security-Policy の meta を追加する。
// Next.js の静的書き出しはページごとにインラインスクリプトを出力するため、
// その内容の SHA-256 ハッシュだけを script-src で許可し、'unsafe-inline' を使わない。
// style 属性や style 要素が出力された場合も、ハッシュで個別に許可する（'unsafe-inline' は使わない）。
// frame-ancestors は meta では効かないため、vercel.json のヘッダーで指定している。
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const outDir = path.resolve(process.argv[2] || 'out');
const inlineScript = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
const inlineStyle = /<style\b[^>]*>([\s\S]*?)<\/style>/g;
const styleAttribute = /\sstyle="([^"]*)"/g;
const existingMeta = /<meta http-equiv="Content-Security-Policy"[^>]*>/;

function listHtml(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const location = path.join(directory, entry.name);
    if (entry.isDirectory()) return listHtml(location);
    return entry.name.endsWith('.html') ? [location] : [];
  });
}

const hash = (content) => `'sha256-${createHash('sha256').update(content).digest('base64')}'`;
// 属性値は、HTMLとして解釈された後の文字列でハッシュを取る。
const decode = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const hashesOf = (html, pattern, transform = (value) => value) => [
  ...new Set(
    [...html.matchAll(pattern)]
      .map((match) => transform(match[1]))
      .filter((content) => content.length > 0)
      .map(hash),
  ),
];

function policyFor(html) {
  const unique = hashesOf(html, inlineScript);
  const styles = [
    ...hashesOf(html, inlineStyle),
    ...(html.match(styleAttribute) ? ["'unsafe-hashes'"] : []),
    ...hashesOf(html, styleAttribute, decode),
  ];
  const directives = [
    "default-src 'self'",
    `script-src 'self' ${unique.join(' ')}`.trim(),
    `style-src 'self' ${styles.join(' ')}`.trim(),
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    'upgrade-insecure-requests',
  ];
  return { policy: directives.join('; '), count: unique.length };
}

if (!fs.existsSync(outDir)) {
  console.error(`add-csp: ${outDir} がありません。先に next build を実行してください。`);
  process.exit(1);
}

let pages = 0;
for (const file of listHtml(outDir)) {
  const html = fs.readFileSync(file, 'utf8').replace(existingMeta, '');
  const { policy, count } = policyFor(html);
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
  // 文字コードの meta の直後、どのスクリプトよりも前に置く。
  const charset = /<meta charSet="utf-8"\/>/i;
  if (!charset.test(html)) {
    console.error(`add-csp: ${path.relative(outDir, file)} に charset の meta が見つかりません。`);
    process.exit(1);
  }
  fs.writeFileSync(
    file,
    html.replace(charset, (match) => match + meta),
  );
  pages += 1;
  console.log(`add-csp: ${path.relative(outDir, file)}（インラインスクリプト ${count} 件）`);
}
console.log(`add-csp: ${pages} ページに CSP を追加しました。`);
