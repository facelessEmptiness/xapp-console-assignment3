import assert from 'node:assert/strict';
import { launchChromium, startPreview } from '../scripts/browser.mjs';

// Each browser.newPage() owns a fresh context, including its MSW worker and localStorage.
export async function runSuite(port, check) {
  const preview = await startPreview('dist-mocks', port);
  try {
    const browser = await launchChromium();
    try {
      const errors = [];
      const failures = [];
      const expected = [];
      const expectFailure = (status, path) => expected.push(status + ' /api' + path);
      async function session(options = {}) {
        const page = await browser.newPage({ timezoneId: 'UTC', ...options });
        page.setDefaultTimeout(10000);
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('response', (response) => {
          if (response.status() < 400) return;
          const { pathname, search } = new URL(response.url());
          failures.push(response.status() + ' ' + pathname + search);
        });
        page.on('console', (message) => {
          if (!['error', 'warning'].includes(message.type())) return;
          const { url } = message.location();
          // Negative API cases assert their HTTP statuses separately.
          if (
            url.startsWith(preview.url + '/api/') &&
            message.text().startsWith('Failed to load resource:')
          )
            return;
          errors.push(message.text() + ' at ' + url);
        });
        await page.addInitScript(() => sessionStorage.setItem('mockDeterministic', '1'));
        return page;
      }
      await check(session, preview.url, expectFailure);
      assert.deepEqual(
        failures.sort(),
        expected.sort(),
        'HTTP errors must match the negative cases',
      );
      assert.deepEqual(errors, [], 'Unexpected console messages or page errors');
    } finally {
      await browser.close();
    }
  } finally {
    preview.stop();
  }
}
