import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const devUrl = 'http://localhost:5173';

function runStep(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: rootDir, stdio: 'inherit', shell: isWin });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
          return;
        }
        setTimeout(poll, 250);
      });
    };
    poll();
  });
}

async function main() {
  console.log('[multi-muse] Compiling Electron main & preload...');
  await runStep(npmCmd, ['run', 'build:electron']);

  console.log('[multi-muse] Starting Vite dev server...');
  const vite = spawn(npxCmd, ['vite'], { cwd: rootDir, stdio: 'inherit', shell: isWin });

  await waitForServer(devUrl);
  console.log('[multi-muse] Vite ready. Launching Electron...');

  const electron = spawn(npxCmd, ['electron', '.'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin,
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: devUrl,
    },
  });

  const shutdown = () => {
    if (!vite.killed) vite.kill();
    if (!electron.killed) electron.kill();
    process.exit(0);
  };

  electron.on('exit', (code) => {
    if (!vite.killed) vite.kill();
    process.exit(code ?? 0);
  });

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[multi-muse] Dev launch failed:', err);
  process.exit(1);
});
