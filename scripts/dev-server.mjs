import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';

// 書き込めるのは使い捨てのコンテナ用ボリュームだけで、プロジェクトのソースは読み取り専用でマウントしている。
for (const directory of ['/app/node_modules', '/app/.next']) {
  fs.mkdirSync(directory, { recursive: true });
  if (process.getuid?.() === 0) fs.chownSync(directory, 1000, 1000);
}
if (process.getuid?.() === 0) {
  process.setgroups([]);
  process.setgid(1000);
  process.setuid(1000);
}
for (const name of ['package.json', 'package-lock.json', 'tsconfig.json']) {
  fs.copyFileSync(`/opt/profile/config/${name}`, `/app/${name}`);
}
const lockHash = createHash('sha256')
  .update(fs.readFileSync('/app/package-lock.json'))
  .digest('hex');
const stamp = '/app/node_modules/.profile-lock-sha256';
if (!fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== lockHash) {
  console.log('Preparing development dependencies in the dedicated container volume...');
  const install = spawnSync('npm', ['ci', '--no-audit', '--no-fund', '--cache', '/tmp/npm-cache'], {
    cwd: '/app',
    stdio: 'inherit',
  });
  if (install.status !== 0) process.exit(install.status || 1);
  fs.writeFileSync(stamp, lockHash);
}
const server = spawn(
  process.execPath,
  [
    'node_modules/next/dist/bin/next',
    'dev',
    '--webpack',
    '--hostname',
    '0.0.0.0',
    '--port',
    '3080',
  ],
  { cwd: '/app', stdio: 'inherit' },
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal));
server.on('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});
server.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
