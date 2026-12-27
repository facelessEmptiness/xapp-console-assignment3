// Usage: npm run submission:zip -- [output.zip]
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const repository = 'https://github.com/facelessEmptiness/xapp-console-assignment3';
const name = 'Assignment3_xApp_Console';
const output = resolve(process.argv[2] ?? join(root, `${name}.zip`));
const docs = 'docs/assignment3';
const files = [
  'REPORT.pdf',
  'REPORT.md',
  'REPORT.css',
  'routing.svg',
  'ROLES.md',
  'TESTS.md',
  'DEMO.md',
  'dashboard-light.png',
  'notifications-dark.png',
];

// Build a fresh archive beside the target so a failed run preserves the previous ZIP.
const staging = mkdtempSync(join(dirname(output), '.a3-zip-'));
const dir = join(staging, name);
try {
  mkdirSync(join(dir, docs), { recursive: true });
  writeFileSync(join(dir, 'LINK.txt'), `${repository}\n`);
  copyFileSync(join(root, 'README.md'), join(dir, 'README.md'));
  for (const file of files) {
    const source = join(root, docs, file);
    const target = join(dir, docs, file);
    if (file.endsWith('.md')) {
      // Source and tests stay on GitHub. Keep links between packaged documents relative.
      const markdown = readFileSync(source, 'utf8').replace(
        /\]\(\.\.\/\.\.\/(src|tests)\//g,
        `](${repository}/blob/main/$1/`,
      );
      writeFileSync(target, markdown);
    } else {
      copyFileSync(source, target);
    }
  }

  const archive = join(staging, `${name}.zip`);
  execFileSync('zip', ['-rqDX', archive, name], { cwd: staging, stdio: 'inherit' });
  renameSync(archive, output);
  console.log(`Wrote ${output}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
