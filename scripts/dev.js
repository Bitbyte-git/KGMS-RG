import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const serverProc = spawn(process.execPath, [path.join(ROOT_DIR, 'server', 'index.js')], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
});

const viteProc = spawn(process.execPath, [path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js')], {
  cwd: ROOT_DIR,
  stdio: 'inherit',
});

function shutdown(signal) {
  serverProc.kill(signal);
  viteProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

serverProc.on('exit', (code) => {
  if (code && code !== 0) {
    viteProc.kill();
    process.exit(code);
  }
});

viteProc.on('exit', (code) => {
  serverProc.kill();
  process.exit(code ?? 0);
});
