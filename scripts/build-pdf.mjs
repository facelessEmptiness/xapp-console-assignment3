// Builds docs/assignment3/REPORT.pdf from REPORT.md: marked → HTML → headless Chromium (Playwright).
// Local images are inlined as data URIs. Images that do not exist yet (DevTools screenshots
// taken later) are replaced by a labelled placeholder, so the build never fails because of them.
// Usage: node scripts/build-pdf.mjs [input.md] [output.pdf]
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { marked } from 'marked';
import { ROOT, launchChromium } from './browser.mjs';

const input = resolve(process.argv[2] ?? join(ROOT, 'docs/assignment3/REPORT.md'));
const output = resolve(process.argv[3] ?? join(ROOT, 'docs/assignment3/REPORT.pdf'));
const baseDir = dirname(input);

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let missing = 0;
marked.use({
  renderer: {
    image({ href, title, text }) {
      let src = href;
      if (!/^[a-z]+:/i.test(href)) {
        const file = join(baseDir, href);
        if (!existsSync(file)) {
          missing += 1;
          return `<span class="img-missing">Screenshot pending<br><code>${escapeHtml(href)}</code></span>`;
        }
        // file:// URLs are not loaded into a page created with setContent, so inline the image.
        const mime = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
        src = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
      }
      const t = title ? ` title="${escapeHtml(title)}"` : '';
      return `<img src="${src}" alt="${escapeHtml(text)}"${t}>`;
    },
  },
});

const CSS = `
  @page { size: A4; }
  body { font: 10pt/1.45"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif; color: #1a1a1a; }
  h1 { font-size: 20pt; margin: 0 0 4pt; }
  h2 { font-size: 14pt; margin: 16pt 0 6pt; border-bottom: 1px solid #ccc; padding-bottom: 2pt; break-after: avoid; }
  h3 { font-size: 12pt; margin: 10pt 0 4pt; break-after: avoid; }
  p, li { margin: 0 0 6pt; }
  ul, ol { margin: 0 0 6pt; padding-left: 16pt; }
  code { font: 9pt/1.3 "JetBrains Mono", "DejaVu Sans Mono", monospace; background: #f3f3f3; padding: 0 2px; border-radius: 2px; }
  pre { background: #f6f6f6; padding: 6pt; border-radius: 3px; overflow: hidden; }
  pre code { background: none; padding: 0; }
  table { border-collapse: collapse; width: 100%; margin: 4pt 0 10pt; font-size: 9.5pt; break-inside: avoid; }
  th, td { border: 1px solid #d0d0d0; padding: 3pt 5pt; vertical-align: top; }
  th { background: #f0f0f0; text-align: left; }
  p:has(> img), p:has(> .img-missing) { break-inside: avoid; break-after: avoid; margin: 8pt 0 0; }
  img { max-width: 100%; max-height: 70mm; display: block; margin: 0 auto; border: 1px solid #ddd; }
  .img-missing { display: flex; flex-direction: column; justify-content: center; align-items: center;
    height: 45mm; border: 1px dashed #999; color: #777; font-size: 9pt; text-align: center; }
  /* side-by-side screenshot pairs: a markdown table whose cells hold images */
  table:has(img, .img-missing) { margin-bottom: 0; }
  table:has(img, .img-missing) th { background: none; border: none; text-align: center; font-weight: 600; }
  table:has(img, .img-missing) td { border: none; width: 50%; padding: 0 3pt; vertical-align: middle; }
  td > img { max-height: 60mm; }
  td > .img-missing { height: 40mm; }
  p.caption { text-align: center; color: #555; font-size: 9.5pt; margin: 3pt 0 12pt; }
`;

// A report may provide its own print styles next to the Markdown (e.g. REPORT.css).
const stylesheet = join(baseDir, basename(input, extname(input)) + '.css');
const printStyles = existsSync(stylesheet) ? readFileSync(stylesheet, 'utf8') : '';
const md = readFileSync(input, 'utf8');
const body = marked.parse(md).replace(/<p><em>(Figure \d)/g, '<p class="caption"><em>$1');
const title = escapeHtml(md.match(/^# (.+)$/m)?.[1] ?? basename(input));
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${CSS}
${printStyles}</style></head><body>${body}</body></html>`;

const browser = await launchChromium();
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  const pdf = await page.pdf({
    path: output,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font-size:8px;color:#888;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    margin: { top: '17mm', bottom: '17mm', left: '17mm', right: '17mm' },
  });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  console.log(`${output}: ${pages} pages, ${missing} screenshot placeholder(s)`);
} finally {
  await browser.close();
}
