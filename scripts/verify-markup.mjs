// ビルド後のHTMLを Nu HTML Checker（vnu-jar）で検査する。CSSの検査も含む。
//   npm run build && npm run verify:markup
// ファイルを直接検査すると、CSP の 'self' が配信元として解決されず、正しい読み込みまで違反と判定される。
// そのため確認用サーバー（scripts/preview.mjs）を一時的に起動し、本番と同じヘッダーで配信したURLを検査する。
// 結果は PORTFOLIO_EVIDENCE_DIR（既定 test-results/markup）に保存する。
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const evidence = path.resolve(process.env.PORTFOLIO_EVIDENCE_DIR || 'test-results/markup');
const files = ['out/index.html', 'out/404.html'];
const port = Number(process.env.PORTFOLIO_MARKUP_PORT || 3999);
const urls = ['/', '/404.html'].map((pathname) => `http://127.0.0.1:${port}${pathname}`);
const jar = path.resolve('node_modules/vnu-jar/build/dist/vnu.jar');
const require = createRequire(import.meta.url);
const { resolveJava } = require('vnu-jar/vnu-java-downloader.js');

fs.mkdirSync(evidence, { recursive: true });
for (const file of files) {
  if (!fs.existsSync(file)) {
    console.error(`verify-markup: ${file} がありません。先に npm run build を実行してください。`);
    process.exit(1);
  }
}

// Java の実行環境が無い場合は、vnu-jar の仕組みでプロジェクト内に用意する（初回だけ時間がかかる）。
const log = console.log;
console.log = () => log('HTML検査器の実行環境を準備しています...');
const java = await resolveJava();
console.log = log;

const server = spawn(process.execPath, ['scripts/preview.mjs'], {
  env: {
    ...process.env,
    PORTFOLIO_PORT: String(port),
    PORTFOLIO_BIND_HOST: '127.0.0.1',
    PORTFOLIO_TLS_DIR: '',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve, reject) => {
  server.stdout.on('data', (chunk) => {
    if (String(chunk).includes('preview:')) resolve();
  });
  server.on('exit', (code) =>
    reject(new Error(`確認用サーバーが終了しました（終了コード ${code}）`)),
  );
});

let result;
try {
  // 検査器は既定でローカルのアドレスを取得しないため、確認用サーバーへの接続だけを許可する。
  result = spawnSync(
    java,
    [
      '-Dnu.validator.servlet.allow-forbidden-hosts=true',
      '-jar',
      jar,
      '--format',
      'json',
      '--also-check-css',
      ...urls,
    ],
    {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    },
  );
} finally {
  server.kill();
}
const raw = result.stderr || result.stdout || '{"messages":[]}';
fs.writeFileSync(path.join(evidence, 'vnu-raw.json'), raw);

const messages = JSON.parse(raw).messages || [];
const count = (type, subType) =>
  messages.filter(
    (message) => message.type === type && (subType === undefined || message.subType === subType),
  ).length;
const summary = {
  checkedAt: new Date().toISOString(),
  command: `java -Dnu.validator.servlet.allow-forbidden-hosts=true -jar vnu.jar --format json --also-check-css ${urls.join(' ')}`,
  files,
  exitCode: result.status,
  errors: count('error') + count('non-document-error'),
  warnings: count('info', 'warning'),
  infos: count('info') - count('info', 'warning'),
};
fs.writeFileSync(path.join(evidence, 'w3c.json'), JSON.stringify(summary, null, 2));
console.log(
  `Error ${summary.errors} 件 / Warning ${summary.warnings} 件 / Info ${summary.infos} 件`,
);
process.exitCode = summary.errors === 0 && summary.warnings === 0 ? 0 : 1;
