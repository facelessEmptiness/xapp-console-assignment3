// Run after VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
import assert from 'node:assert/strict';
import { runnerImport } from 'vite';
import { runSuite } from './suite.mjs';

// Deliver stale actions directly so the requestId guard is tested independently of abort().
async function checkReducer() {
  const load = async (path) => (await runnerImport(path, { configFile: false })).module;
  const { xappsReducer: reduce } = await load('./src/features/xapps/model/xappsSlice.ts');
  const { fetchXApps } = await load('./src/features/xapps/model/fetchXApps.ts');
  const { sessionEnded } = await load('./src/shared/model/sessionEnded.ts');
  const a = { search: 'nokia' };
  const b = { search: 'energy' };
  const first = reduce(undefined, fetchXApps.pending('A', a));
  const second = reduce(first, fetchXApps.pending('B', b));
  assert.equal(second.list.currentRequestId, 'B');
  assert.equal(second.list.status, 'loading');
  const result = reduce(second, fetchXApps.fulfilled([{ id: 'xapp-004' }], 'B', b));
  assert.equal(result.list.status, 'succeeded');
  assert.equal(result.list.queryKey, 'search=energy');
  assert.equal(result.list.items[0].id, 'xapp-004');
  const ended = reduce(first, sessionEnded());
  assert.equal(ended.list.status, 'idle');
  assert.equal(ended.list.currentRequestId, null);
  for (const state of [second, result, ended]) {
    assert.equal(reduce(state, fetchXApps.fulfilled([], 'A', a)), state);
    assert.equal(reduce(state, fetchXApps.rejected(new Error('late'), 'A', a)), state);
  }
  console.log('Late fulfilled and rejected actions ignored during B, after B and after logout');
}

async function checkSearch(page, url, expectFailure) {
  const requests = [];
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url());
    if (pathname === '/api/xapps') requests.push(search);
  });

  const button = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const input = page.getByLabel('Search xApps');
  const status = page.getByLabel('Filter by status');
  const count = (n) => page.getByText(`${n} shown`, { exact: true }).waitFor();
  const energy = page.getByRole('row', { name: /Energy Saver/ });

  async function signIn(role) {
    await button(role).click();
    await button('Sign in').click();
  }

  async function checkList(search, filter, rows) {
    await count(rows);
    const current = new URL(page.url());
    assert.equal(current.pathname, '/xapps');
    assert.equal(current.searchParams.get('search'), search || null);
    assert.equal(current.searchParams.get('status'), filter === 'all' ? null : filter);
    assert.equal(await input.inputValue(), search);
    assert.equal(await status.inputValue(), filter);
    assert.equal(await page.locator('tbody tr').count(), rows);
  }

  const filters = '?search=energy&status=active';
  const details = url + '/xapps/xapp-004';
  const list = url + '/xapps';
  await page.goto(list + filters);
  await page.waitForURL(url + '/login');
  await signIn('Manager');
  await checkList('energy', 'active', 1);
  await energy.waitFor();
  assert.deepEqual(requests, ['?status=active&search=energy']);

  // Keep the lazy navigation pending beyond the debounce interval.
  let delayed = false;
  await page.context().route(
    '**/XAppDetailsContainer-*.js',
    async (route) => {
      delayed = true;
      await page.waitForTimeout(450);
      await route.continue();
    },
    { times: 1 },
  );
  await input.fill('pending');
  await energy.press('Enter');
  await link('Permissions').click();
  assert.ok(delayed);
  await page.waitForURL(details + '/permissions' + filters);
  await link('Authentication attempts').click();
  await page.waitForURL(details + '/auth-attempts' + filters);
  await page.reload();
  await link('← All xApps').click();
  await checkList('energy', 'active', 1);
  await energy.waitFor();
  assert.deepEqual(requests, Array(2).fill('?status=active&search=energy'));
  console.log('Filtered login, slow detail navigation, tabs, reload and All xApps OK');

  await status.selectOption('suspended');
  await checkList('energy', 'suspended', 0);
  await input.fill('pending-back');
  await page.goBack();
  await checkList('energy', 'active', 1);
  await input.fill('pending-forward');
  await page.goForward();
  await checkList('energy', 'suspended', 0);
  await input.fill('Load Balancer');
  await checkList('Load Balancer', 'suspended', 1);
  await page.goBack();
  await energy.waitFor();
  await checkList('energy', 'active', 1);
  await page.goForward();
  await page.getByRole('row', { name: /Load Balancer/ }).waitFor();
  await checkList('Load Balancer', 'suspended', 1);
  await input.fill('pending-reset');
  await button('Reset').click();
  await checkList('', 'all', 8);
  await page.goBack();
  await checkList('Load Balancer', 'suspended', 1);
  await page.goForward();
  await checkList('', 'all', 8);
  assert.ok(!requests.some((query) => query.includes('pending')));
  console.log('History for status, debounced replace, Reset and pending drafts OK');

  const before = requests.length;
  await input.fill('A + B & #?%');
  await status.selectOption('active');
  await checkList('A + B & #?%', 'active', 0);
  assert.deepEqual(requests.slice(before), ['?status=active&search=a+%2B+b+%26+%23%3F%25']);
  await page.reload();
  await checkList('A + B & #?%', 'active', 0);
  await page.goto(list + '?status=unknown&search=energy');
  await checkList('energy', 'all', 1);
  await page.goto(list + '?status=all&search=+++');
  await checkList('', 'all', 8);
  assert.equal(page.url(), list);
  assert.deepEqual(requests.slice(-2), ['?search=energy', '']);
  await page.goto(details);
  await link('← All xApps').click();
  await checkList('', 'all', 8);
  assert.equal(page.url(), list);
  console.log('Combined change, special characters, invalid/default filters and bare detail OK');

  const beforeTyping = requests.length;
  await input.pressSequentially('EnErGy', { delay: 25 });
  await count(1);
  await energy.waitFor();
  assert.deepEqual(requests.slice(beforeTyping), ['?search=energy']);

  await input.fill(' energy ');
  await button(/Switch to .* theme/).click();
  await page.waitForTimeout(350);
  assert.equal(requests.length, beforeTyping + 1, 'Equivalent filters should reuse the result');

  for (const search of ['Samsung', 'XAPP-004']) {
    const result = page.waitForResponse(url + '/api/xapps?search=' + search.toLowerCase());
    await input.fill(search);
    assert.deepEqual(
      (await (await result).json()).map((x) => x.id),
      ['xapp-004'],
    );
    await energy.waitFor();
  }
  await status.selectOption('revoked');
  await count(0);
  await page.getByText('No xApps match the current filters.').waitFor();
  assert.equal(requests.at(-1), '?status=revoked&search=xapp-004');
  await input.fill('  ');
  await count(1);
  assert.equal(requests.at(-1), '?status=revoked');
  await input.fill('pending');
  await button('Reset').click();
  await count(8);
  assert.equal(await input.inputValue(), '');
  assert.equal(await status.inputValue(), 'all');
  assert.equal(requests.at(-1), '');
  assert.ok(!requests.some((query) => query.includes('pending')));
  console.log('Name, vendor, ID, status, debounce, empty search and Reset OK');

  await status.selectOption('active');
  await count(6);
  const retryPath = '/xapps?status=active&search=energy';
  const retryUrl = url + '/api' + retryPath;
  expectFailure(500, retryPath);
  await page.evaluate(() => localStorage.setItem('mockFail', '1'));
  try {
    const failed = page.waitForResponse(retryUrl);
    await input.fill('energy');
    assert.equal((await failed).status(), 500);
    await page.getByText('Simulated server error (HTTP 500)').waitFor();
  } finally {
    await page.evaluate(() => localStorage.removeItem('mockFail'));
  }
  const retried = page.waitForResponse(retryUrl);
  await button('Retry').click();
  assert.equal((await retried).status(), 200);
  await count(1);
  await energy.waitFor();
  assert.deepEqual(requests.slice(-2), Array(2).fill('?status=active&search=energy'));

  // Hold one response until the next search or login finishes, even if fetch is aborted.
  async function holdNextResponse(code) {
    await page.evaluate((code) => {
      const original = window.fetch;
      window.held = null;
      window.fetch = async (input, init) => {
        const request = new Request(input, init);
        if (new URL(request.url).pathname !== '/api/xapps') return original(input, init);
        window.fetch = original;
        const response = code
          ? Response.json({ message: 'Not authenticated' }, { status: code })
          : await original(request);
        await new Promise((release) => {
          window.held = { signal: request.signal, release };
        });
        return response;
      };
    }, code);
  }

  async function releaseAborted() {
    assert.ok(
      await page.evaluate(() => {
        window.held.release();
        return window.held.signal.aborted;
      }),
    );
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
    assert.equal(await page.getByRole('alert').count(), 0);
  }

  await holdNextResponse();
  await input.fill('nokia');
  await page.waitForFunction(() => window.held);
  await page.getByText('Loading xApps…').waitFor();
  await input.fill('samsung');
  await checkList('samsung', 'active', 1);
  await releaseAborted();
  await energy.waitFor();
  console.log('HTTP 500, Retry and out-of-order responses OK');

  await holdNextResponse(401);
  await input.fill('ericsson');
  await page.waitForFunction(() => window.held);
  await button('Logout').click();
  // Login restores the URL. The next role must get a fresh response for those filters.
  const userList = page.waitForResponse(url + '/api/xapps?status=active&search=ericsson');
  await signIn('Regular User');
  const [item] = await (await userList).json();
  assert.equal('permissions' in item, false);
  await checkList('ericsson', 'active', 1);
  await releaseAborted();
  await page.getByRole('row', { name: /QoS Optimizer/ }).waitFor();
  assert.equal(await page.getByRole('columnheader', { name: 'Permissions' }).count(), 0);
  await button('Reset').click();
  await checkList('', 'all', 8);

  await holdNextResponse(401);
  await input.fill('energy');
  await page.waitForFunction(() => window.held);
  await page.evaluate(() => window.held.release());
  await button('Sign in').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('token')), null);
  console.log('Logout during search, stale and current 401 OK');
}

await checkReducer();
await runSuite(4195, async (session, url, expectFailure) =>
  checkSearch(await session(), url, expectFailure),
);
