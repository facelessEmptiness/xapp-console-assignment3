// Run after VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
import assert from 'node:assert/strict';
import { runSuite } from './suite.mjs';

const deepLink = '/events?severity=critical';
const active = '/xapps/xapp-004';
const revoked = '/xapps/xapp-008';

async function checkAccess(page, url, expectFailure) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const responseFor = (path) => page.waitForResponse(url + '/api' + path);
  const token = () => page.evaluate(() => localStorage.getItem('token'));

  async function signIn(label) {
    await page.waitForURL(url + '/login');
    await button(label).click();
    await button('Sign in').click();
    await page.locator('.header-user .badge').filter({ hasText: label }).waitFor();
  }

  // Use the page's fetch so the same MSW worker handles direct API checks.
  async function request(path, expected, method = 'GET') {
    if (expected >= 400) expectFailure(expected, path);
    const { status, data } = await page.evaluate(
      async ({ path, method }) => {
        const token = localStorage.getItem('token');
        const response = await fetch('/api' + path, {
          method,
          headers: token ? { Authorization: 'Bearer ' + token } : {},
          body: method === 'PATCH' ? JSON.stringify({ permissions: ['SDL:read'] }) : undefined,
        });
        return { status: response.status, data: await response.json() };
      },
      { path, method },
    );
    assert.equal(status, expected, method + ' ' + path);
    return data;
  }

  const mutations = (path, status) =>
    Promise.all([
      request(path + '/permissions', status, 'PATCH'),
      request(path + '/revoke', status, 'POST'),
    ]);

  async function dashboardCounts() {
    await link('Dashboard').click();
    const value = (label) =>
      page.locator('.kpi-tile').filter({ hasText: label }).locator('.kpi-value');
    const labels = page.locator('.recharts-label-list text');
    await labels.nth(3).waitFor();
    return {
      revoked: Number(await value('Revoked xApps').innerText()),
      alerts: Number(await value('Active alerts').innerText()),
      revocations24h: Number(await labels.nth(3).textContent()),
    };
  }

  async function checkXApps(role, originalEvents) {
    const privileged = role !== 'user';
    const admin = role === 'admin';
    // Warm the dashboard cache before editing so a stale return is detectable.
    const before = admin && (await dashboardCounts());
    const listResponse = responseFor('/xapps');
    await link('xApps').click();
    const list = await (await listResponse).json();
    assert.ok(list.length);
    for (const item of list) {
      assert.equal('permissions' in item, privileged);
      assert.ok(!('authAttempts' in item));
    }
    if (privileged) assert.deepEqual(list.find((x) => x.status === 'revoked').permissions, []);
    const row = page.getByRole('row', { name: /Energy Saver/ });
    await row.waitFor();
    assert.equal(
      await page.getByRole('columnheader', { name: 'Permissions' }).count(),
      Number(privileged),
    );
    assert.equal(await row.getByRole('cell').count(), privileged ? 6 : 5);

    let detailRequests = 0;
    const countDetails = (r) => {
      if (r.method() === 'GET' && r.url() === url + '/api' + active) detailRequests++;
    };
    page.on('request', countDetails);
    const detailsResponse = responseFor(active);
    await row.press('Enter');
    const details = await (await detailsResponse).json();
    assert.equal('permissions' in details, privileged);
    assert.equal('authAttempts' in details, privileged);
    await heading('Overview').waitFor();
    assert.equal(page.url(), url + active + '/overview');
    assert.equal(await link('Overview').getAttribute('aria-current'), 'page');
    assert.equal(await link('Permissions').count(), Number(privileged));
    assert.equal(await link('Authentication attempts').count(), Number(privileged));
    assert.equal(await page.getByRole('checkbox').count(), 0);
    assert.equal(await button('Revoke access').count(), 0);
    if (privileged) {
      const permissions = heading(`Permissions (${details.permissions.length})`);
      await link('Permissions').press('Enter');
      await permissions.waitFor();
      assert.equal(page.url(), url + active + '/permissions');
      assert.equal(await button('Save permissions').count(), Number(admin));
      assert.equal(await button('Revoke access').count(), Number(admin));
      assert.equal(
        await page.getByRole('checkbox', { checked: true }).count(),
        details.permissions.length,
      );
      assert.equal(await page.getByRole('checkbox').first().isEnabled(), admin);

      await link('Authentication attempts').click();
      await heading('Authentication attempts').waitFor();
      assert.equal(page.url(), url + active + '/auth-attempts');
      assert.equal(await page.locator('tbody tr').count(), details.authAttempts.length);
      assert.equal(await page.getByRole('checkbox').count(), 0);
      await page.goBack();
      await permissions.waitFor();
      await page.goForward();
      await heading('Authentication attempts').waitFor();
      await page.goBack();
      await permissions.waitFor();
      if (!admin) {
        await page.goBack();
        await heading('Overview').waitFor();
      }
    }
    page.off('request', countDetails);
    assert.equal(detailRequests, 1, 'Tab navigation must reuse the detail request');
    if (admin) {
      await Promise.all([mutations(revoked, 409), mutations('/xapps/unknown', 404)]);
      await page.getByRole('checkbox', { name: 'SDL:read' }).check();
      const saved = responseFor(active + '/permissions');
      await button('Save permissions').click();
      assert.equal((await saved).status(), 200);
      await heading(`Permissions (${details.permissions.length + 1})`).waitFor();
      await link('← All xApps').click();
      await row.waitFor();
      assert.equal(
        await row.getByRole('cell').nth(4).innerText(),
        String(details.permissions.length + 1),
      );
      await row.click();
      await link('Permissions').click();
      await button('Revoke access').click();
      await button('Notifications, 3 unread').waitFor();
      const revokedResponse = responseFor(active + '/revoke');
      await button('Yes, revoke Energy Saver').click();
      assert.equal((await revokedResponse).status(), 200);
      await heading('Permissions (0)').waitFor();
      assert.equal(await page.getByRole('checkbox').first().isEnabled(), false);
      assert.equal(await button('Save permissions').count(), 0);
      assert.equal(await button('Revoke access').count(), 0);
      await button('Notifications, 4 unread').click();
      await page
        .getByRole('dialog')
        .getByText('Access revoked for Energy Saver by Alice Admin')
        .waitFor();
      await page.keyboard.press('Escape');
      await link('← All xApps').click();
      await row.getByText('Revoked', { exact: true }).waitFor();
      assert.equal(await row.getByRole('cell').nth(4).innerText(), '0');
      const refreshed = responseFor('/events');
      await link('Event log').click();
      const events = await (await refreshed).json();
      const first = page.locator('.event-row').first();
      await first.getByText(/Energy Saver/).waitFor();
      await first.getByText('Access revoked', { exact: true }).waitFor();
      await first.getByText('Critical', { exact: true }).waitFor();
      assert.equal(events[0].xappId, 'xapp-004');
      assert.equal(events[0].type, 'access_revoked');
      assert.deepEqual(events.slice(1), originalEvents);
      const after = await dashboardCounts();
      assert.deepEqual(after, {
        revoked: before.revoked + 1,
        alerts: before.alerts + 1,
        revocations24h: before.revocations24h + 1,
      });
      console.log('T05 Dashboard before/after', before, after);
      await mutations(active, 409);
      assert.deepEqual(await request('/events', 200), events);
      console.log('T06 No duplicate event after 409, total:', events.length);
    } else {
      await mutations(active, 403);
      assert.deepEqual(await request(active, 200), details);
    }
    console.log(role, 'xApps UI, response fields and mutations OK');
  }

  await page.goto(url + deepLink);
  await button('Sign in').waitFor();
  await Promise.all([
    request('/events', 401),
    request('/xapps', 401),
    request(active, 401),
    mutations(active, 401),
  ]);
  await signIn('Manager');
  await heading('Matching events').waitFor();
  assert.equal(page.url(), url + deepLink);
  await page.reload();
  await heading('Matching events').waitFor();
  assert.equal(page.url(), url + deepLink);
  await checkXApps('manager');

  // Keep the same tab and Redux store. A new GET must replace the privileged cache.
  await page.goBack();
  await page.goBack();
  await heading('Matching events').waitFor();
  assert.equal(page.url(), url + deepLink);
  await button('Logout').click();
  let logRequests = 0;
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/events') logRequests++;
  });
  await signIn('Regular User');
  await heading('Access denied').waitFor();
  assert.equal(page.url(), url + '/forbidden');
  const userToken = await token();
  assert.ok(userToken);
  assert.equal(await link('Event log').count(), 0);
  await checkXApps('user');
  for (const path of [active + '/permissions', active + '/auth-attempts', deepLink]) {
    await page.goto(url + path);
    await heading('Access denied').waitFor();
    assert.equal(page.url(), url + '/forbidden');
    assert.equal(await token(), userToken);
  }
  const timeline = responseFor('/events/timeline?range=24h');
  await link('Back to dashboard').click();
  await page.getByText('Failed auth', { exact: true }).waitFor();
  assert.equal((await timeline).status(), 200);
  assert.equal(logRequests, 0);
  await request('/events', 403);
  assert.equal(await token(), userToken);
  await page.goto(url + '/unknown');
  await heading('Page not found').waitFor();
  await link('Back to dashboard').click();
  await heading('Security dashboard').waitFor();
  await button('Logout').click();

  await page.goto(url + deepLink);
  const original = responseFor('/events');
  await signIn('Administrator');
  await heading('Matching events').waitFor();
  await checkXApps('admin', await (await original).json());

  await page.evaluate(() => localStorage.setItem('token', 'invalid'));
  let restores = 0;
  const countRestores = (r) => {
    if (r.url() === url + '/api/auth/me') restores++;
  };
  page.on('request', countRestores);
  expectFailure(401, '/auth/me');
  const restore = responseFor('/auth/me');
  await page.reload();
  assert.equal((await restore).status(), 401);
  await button('Sign in').waitFor();
  assert.equal(await token(), null);
  // A reload at Login must not retry the invalid token or redirect away.
  await page.reload();
  await button('Sign in').waitFor();
  assert.equal(page.url(), url + '/login');
  assert.equal(restores, 1);
  page.off('request', countRestores);
  // Restore a protected tab after login, then open each tab directly and reload.
  await page.goto(url + active + '/permissions');
  await signIn('Manager');
  for (const [path, title] of [
    ['permissions', 'Permissions (3)'],
    ['auth-attempts', 'Authentication attempts'],
    ['overview', 'Overview'],
  ]) {
    const target = url + active + '/' + path;
    if (path !== 'permissions') await page.goto(target);
    await heading(title).waitFor();
    assert.equal(page.url(), target);
    await page.reload();
    await heading(title).waitFor();
    assert.equal(page.url(), target);
  }

  expectFailure(404, '/xapps/unknown');
  await page.goto(url + '/xapps/unknown');
  await page.getByText('xApp not found.', { exact: true }).waitFor();
  assert.equal(page.url(), url + '/xapps/unknown/overview');
  assert.equal(await button('Retry').count(), 0);
  await link('← All xApps').click();
  const row = page.getByRole('row', { name: /Energy Saver/ });
  await row.waitFor();
  await page.evaluate(() => localStorage.setItem('mockFail', '1'));
  try {
    expectFailure(500, active);
    const failed = responseFor(active);
    await row.click();
    assert.equal((await failed).status(), 500);
    await page.getByText('Could not load xApp', { exact: true }).waitFor();
  } finally {
    await page.evaluate(() => localStorage.removeItem('mockFail'));
  }
  const retried = responseFor(active);
  await button('Retry').click();
  assert.equal((await retried).status(), 200);
  await heading('Energy Saver').waitFor();
  await heading('Overview').waitFor();
  console.log('Direct tabs, reload, unknown ID and Retry OK');
  console.log('Route guards, session restore and invalid token OK');
}

await runSuite(4194, async (session, url, expectFailure) => {
  const page = await session();
  // Freeze the seed window and prevent background alert generation across the revoke.
  await page.clock.setFixedTime(new Date('2026-12-28T12:30:00Z'));
  await checkAccess(page, url, expectFailure);
});
