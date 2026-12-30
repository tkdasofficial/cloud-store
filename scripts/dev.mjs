import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Normalize both Vite-style (--port=3000 --host=0.0.0.0) and Next.js-style (-p 3000 -H 0.0.0.0) flags
const rawArgs = process.argv.slice(2);
let port = process.env.PORT || '3000';
let hostname = '0.0.0.0';
const passthroughArgs = [];

for (let i = 0; i < rawArgs.length; i += 1) {
  const arg = rawArgs[i];
  if (arg === '--port' || arg === '-p') {
    const next = rawArgs[i + 1];
    if (next && !next.startsWith('-')) {
      port = next;
      i += 1;
    }
  } else if (arg.startsWith('--port=')) {
    port = arg.slice('--port='.length) || port;
  } else if (arg === '--host' || arg === '-H' || arg === '--hostname') {
    const next = rawArgs[i + 1];
    if (next && !next.startsWith('-')) {
      hostname = next;
      i += 1;
    } else {
      hostname = '0.0.0.0';
    }
  } else if (arg.startsWith('--host=')) {
    hostname = arg.slice('--host='.length) || '0.0.0.0';
  } else if (arg.startsWith('--hostname=')) {
    hostname = arg.slice('--hostname='.length) || '0.0.0.0';
  } else {
    passthroughArgs.push(arg);
  }
}

// Clear stale .next/dev/lock only if no live process holds it
const lockFile = path.resolve(process.cwd(), '.next', 'dev', 'lock');
if (fs.existsSync(lockFile)) {
  try {
    const content = fs.readFileSync(lockFile, 'utf8').trim();
    const pidMatch = content.match(/^\d+$/);
    if (pidMatch) {
      const pid = Number(pidMatch[0]);
      try {
        process.kill(pid, 0);
      } catch {
        fs.unlinkSync(lockFile);
      }
    }
  } catch {
    // Non-fatal: let next dev handle lock state
  }
}

const nextBin = path.resolve(process.cwd(), 'node_modules', '.bin', 'next');
const args = ['dev', '-p', String(port), '-H', String(hostname), ...passthroughArgs];

const child = spawn(nextBin, args, {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: String(port),
    HOSTNAME: String(hostname),
  },
});

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
