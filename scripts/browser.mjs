// Browser and preview helpers for the tests and the PDF build (Node, ESM).
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Chromium executable: the one bundled with this Playwright version if it is downloaded,
 * otherwise the newest full Chromium already present in the Playwright cache
 * (so `npx playwright install` is not required). CHROME_PATH overrides both.
 */
export function chromiumPath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const bundled = chromium.executablePath();
  if (existsSync(bundled)) return bundled;
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH ?? join(homedir(), '.cache', 'ms-playwright');
  const dirs = existsSync(cache)
    ? readdirSync(cache)
        .filter((d) => /^chromium-\d+$/.test(d))
        .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    : [];
  for (const d of dirs) {
    const exe = join(cache, d, 'chrome-linux64', 'chrome');
    if (existsSync(exe)) return exe;
  }
  throw new Error('No Chromium found: run `npx playwright install chromium` or set CHROME_PATH');
}

export const launchChromium = (options = {}) =>
  chromium.launch({ executablePath: chromiumPath(), ...options });

/** Starts `vite preview` for the given build directory and waits until it answers. */
export async function startPreview(outDir, port) {
  const url = `http://localhost:${port}`;
  // A leftover server on this port would silently be used instead of `outDir`
  const busy = await fetch(url).then(
    () => true,
    () => false,
  );
  if (busy) throw new Error(`port ${port} is already in use: stop the old server first`);
  // Run Vite's CLI directly with node (not through npx) so killing `proc` stops the server
  const viteBin = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn(
    process.execPath,
    // --bypass-lock: each script owns its own server on its own port (Vite allows one per project)
    [
      viteBin,
      'preview',
      '--outDir',
      outDir,
      '--port',
      String(port),
      '--strictPort',
      '--bypass-lock',
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const stop = () => proc.kill('SIGTERM');
  process.once('exit', stop);
  let log = '';
  proc.stdout.on('data', (d) => (log += d));
  proc.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw new Error(`vite preview exited:\n${log}`);
    try {
      const res = await fetch(url);
      if (res.ok) return { url, stop };
    } catch {
      // not up yet
    }
    await sleep(100);
  }
  stop();
  throw new Error(`vite preview did not start:\n${log}`);
}
