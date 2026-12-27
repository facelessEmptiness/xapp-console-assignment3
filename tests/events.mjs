// Run after VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
import assert from 'node:assert/strict';
import { runSuite } from './suite.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const format = (n) => n.toLocaleString('en-US');

async function signIn(page, url, role) {
  await page.goto(url);
  await button(page, role).click();
  await button(page, 'Sign in').click();
  await page.waitForURL(url);
}

async function checkEvents(page, other, url) {
  const log = url + '/events';
  const empty = log + '?severity=critical&type=auth_failure';
  const requests = [];
  page.on('request', (r) => {
    const { pathname, search } = new URL(r.url());
    if (['/api/events', '/api/xapps'].includes(pathname)) requests.push(pathname + search);
  });

  const response = page.waitForResponse(url + '/api/events');
  await signIn(page, empty, 'Manager');
  const events = await (await response).json();
  const noMatches = page.getByText('No events match the current filters.');
  await noMatches.waitFor();
  const input = page.getByLabel('Search events');
  const severity = page.getByLabel('Filter by severity');
  const source = page.getByLabel('Filter by interface');
  const rows = page.locator('.event-row');
  const selected = page.getByRole('heading', { name: 'Selected event' });
  const count = (p, n) => p.getByText(`${format(n)} of ${format(events.length)} shown`).waitFor();

  await count(page, 0);
  await severity.selectOption('high');
  await source.selectOption('E2');
  await input.pressSequentially('OAuth2');
  assert.equal(new URL(page.url()).searchParams.has('search'), false);
  await page.waitForURL((u) => u.searchParams.get('search') === 'OAuth2');
  await button(page, 'Time ▼').press('Enter');
  await button(page, 'Time ▲').waitFor();
  const share = page.url();
  assert.deepEqual(Object.fromEntries(new URL(share).searchParams), {
    search: 'OAuth2',
    type: 'auth_failure',
    severity: 'high',
    source: 'E2',
    sort: 'timestamp',
    dir: 'asc',
  });
  const matches = events
    .filter(
      (e) =>
        e.type === 'auth_failure' &&
        e.severity === 'high' &&
        e.source === 'E2' &&
        e.message.includes('OAuth2'),
    )
    .reverse();

  async function snapshot(p) {
    await count(p, matches.length);
    await p.locator('.event-stats-list').last().locator('li').first().waitFor();
    await p.locator('.event-row').nth(9).waitFor();
    assert.equal(await p.getByLabel('Search events').inputValue(), 'OAuth2');
    assert.equal(await p.getByLabel('Filter by type').inputValue(), 'auth_failure');
    assert.equal(await p.getByLabel('Filter by severity').inputValue(), 'high');
    assert.equal(await p.getByLabel('Filter by interface').inputValue(), 'E2');
    assert.equal(await p.locator('[aria-sort="ascending"]').textContent(), 'Time ▲');
    assert.deepEqual(
      (await p.locator('.event-row .mono').allInnerTexts()).slice(0, 10),
      matches.slice(0, 10).map((e) => e.ip),
    );
    const counts = await p.locator('.event-stats-list strong').allInnerTexts();
    assert.deepEqual(counts.slice(0, 4), ['0', '0', format(matches.length), '0']);
    return p.locator('.event-stats-list').allInnerTexts();
  }

  const stats = await snapshot(page);
  await signIn(other, share, 'Manager');
  assert.deepEqual(await snapshot(other), stats);
  await rows.first().press('Enter');
  await selected.waitFor();
  await button(page, 'xApp').click();
  await button(page, 'xApp ▲').waitFor();
  assert.ok(await selected.isVisible());
  await severity.selectOption('critical');
  await noMatches.waitFor();
  assert.equal(await selected.count(), 0);
  await input.fill('pending');
  await page.goBack();
  await count(page, matches.length);
  assert.equal(await input.inputValue(), 'OAuth2');
  assert.equal(await selected.count(), 0);
  await page.goForward();
  await noMatches.waitFor();
  await input.fill('pending reset');
  await button(page, 'Reset').click();
  await count(page, events.length);
  await page.waitForTimeout(350);
  assert.equal(page.url(), log + '?sort=xapp&dir=asc');
  assert.equal(await input.inputValue(), '');
  assert.equal(await page.getByRole('table').getAttribute('aria-rowcount'), String(events.length));
  assert.ok((await rows.count()) > 0 && (await rows.count()) < 50);
  await button(page, 'Time').click();
  await button(page, 'Time ▼').waitFor();
  assert.equal(page.url(), log);
  assert.equal(await rows.first().locator('.mono').innerText(), events[0].ip);
  // Changing a select before the timer expires commits the draft and filter together.
  await input.fill('Energy Saver');
  await page.getByLabel('Filter by type').selectOption('anomaly');
  const energy = events.filter((e) => e.xappId === 'xapp-004' && e.type === 'anomaly');
  await count(page, energy.length);
  assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams), {
    type: 'anomaly',
    search: 'Energy Saver',
  });
  await page.goBack();
  await count(page, events.length);
  assert.equal(page.url(), log);
  await rows.first().waitFor();
  assert.deepEqual(requests.sort(), ['/api/events', '/api/xapps']);
  console.log(
    `${matches.length}/${events.length} matches in both Manager sessions, ${await rows.count()} mounted rows, one log request`,
  );

  const viewport = page.locator('.event-log-body');
  await viewport.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await rows.last().getByText(events.at(-1).ip, { exact: true }).waitFor();
  assert.ok((await rows.count()) < 50, 'The last page must stay virtualized');

  await other.reload();
  assert.deepEqual(await snapshot(other), stats);
  await page.goto(log + '?type=unknown&severity=all&source=bad&sort=bad&dir=bad&search=+');
  await page.waitForURL(log);
  await count(page, events.length);
  await button(page, 'Time ▼').waitFor();
  console.log('Event log reload, history, selection, reset and invalid filters OK');
}

async function checkDashboard(page, url) {
  const requests = [];
  page.on('request', (r) => {
    const { pathname, search } = new URL(r.url());
    if (pathname.startsWith('/api/events')) requests.push(pathname + search);
  });
  const dashboard = url + '/dashboard';
  const short = dashboard + '?range=6h';
  const timeline = (range) => page.waitForResponse(url + '/api/events/timeline?range=' + range);
  const types = ['auth_failure', 'unauthorized_call', 'anomaly', 'access_revoked'];
  async function checkData(points) {
    const range = points.length + 'h';
    await page.getByRole('button', { name: 'Last ' + range, pressed: true }).waitFor();
    await page.getByText('Events per hour, last ' + range).waitFor();
    await page
      .locator('tbody tr')
      .nth(points.length - 1)
      .waitFor();
    const cells = await page.locator('tbody td').allInnerTexts();
    assert.deepEqual(
      cells,
      points.flatMap((p) => [p.bucket.slice(11, 16), ...types.map((type) => format(p[type]))]),
    );
    const labels = page.locator('.recharts-label-list text');
    await labels.nth(3).waitFor();
    assert.deepEqual(
      await labels.allTextContents(),
      types.map((type) => format(points.reduce((sum, p) => sum + p[type], 0))),
    );
  }

  const first = timeline('6h');
  await signIn(page, short, 'Regular User');
  const six = await (await first).json();
  assert.equal(six.length, 6);
  await page.locator('.recharts-area-curve').first().waitFor();
  await button(page, 'Show table').click();
  await checkData(six);
  const next = timeline('24h');
  await button(page, 'Last 24h').click();
  await page.waitForURL(dashboard + '?range=24h');
  const day = await (await next).json();
  assert.equal(day.length, 24);
  await checkData(day);
  await page.goBack();
  await checkData(six);
  await page.goForward();
  await checkData(day);
  await page.goBack();
  assert.equal(page.url(), short);
  const reload = timeline('6h');
  await page.reload();
  await button(page, 'Show table').click();
  await checkData(await (await reload).json());
  await page.goto(dashboard + '?range=bad');
  await page.waitForURL(dashboard);
  await page.getByRole('button', { name: 'Last 24h', pressed: true }).waitFor();
  await page.locator('.recharts-area-curve').first().waitFor();
  assert.ok(!requests.some((path) => path.split('?')[0] === '/api/events'));
  assert.deepEqual(
    requests.filter((r) => r.includes('timeline')),
    ['6h', '24h', '6h', '24h'].map((range) => '/api/events/timeline?range=' + range),
  );
  console.log(
    'User dashboard, hourly data and chart totals for 6h/24h, history, reload and no full log OK',
  );
}

await runSuite(4196, async (session, url) => {
  await checkEvents(await session(), await session(), url);
  await checkDashboard(await session(), url);
});
