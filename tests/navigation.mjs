// Run after VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
import assert from 'node:assert/strict';
import { runSuite } from './suite.mjs';

await runSuite(4197, async (session, url) => {
  const page = await session({ viewport: { width: 375, height: 812 }, colorScheme: 'light' });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  const watched = [
    'XAppListContainer',
    'XAppDetailsContainer',
    'XAppOverview',
    'XAppPermissions',
    'XAppAuthAttempts',
    'DashboardContainer',
    'vendor-charts',
    'EventLogContainer',
  ];
  const chunks = [];
  let details = 0;
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname === '/api/xapps/xapp-004' && request.method() === 'GET') details++;
    const chunk = watched.find((name) => pathname.startsWith('/assets/' + name + '-'));
    if (chunk && pathname.endsWith('.js')) chunks.push(chunk);
  });

  // Check cumulative downloads at each screen, including chunks that must still be absent.
  const expected = [];
  async function checkScreen(...added) {
    expected.push(...added);
    assert.deepEqual([...chunks].sort(), [...expected].sort(), page.url());
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      page.url(),
    );
  }

  async function tabTo(target) {
    await page.keyboard.press('Tab');
    assert.ok(await target.evaluate((el) => el === document.activeElement), String(target));
  }

  await page.goto(url + '/xapps?search=energy&status=active');
  await button('Manager').waitFor();
  await checkScreen();
  await button('Manager').press('Enter');
  await button('Sign in').press('Enter');
  const row = page.getByRole('row', { name: /Energy Saver/ });
  await row.waitFor();
  await checkScreen('XAppListContainer');
  assert.equal(details, 0);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('html[data-theme="light"]').waitFor();
  const light = await background();
  await button('Switch to dark theme').press('Space');
  await page.locator('html[data-theme="dark"]').waitFor();
  assert.notEqual(await background(), light);
  await page.getByLabel('Search xApps').focus();
  await tabTo(page.getByLabel('Filter by status'));
  await tabTo(button('Reset'));
  await tabTo(row);
  await page.keyboard.press('Enter');
  await heading('Overview');
  await checkScreen('XAppDetailsContainer', 'XAppOverview');
  await link('Overview').focus();
  await tabTo(link('Permissions'));
  await page.keyboard.press('Enter');
  await heading('Permissions (3)');
  await checkScreen('XAppPermissions');
  await tabTo(link('Authentication attempts'));
  await page.keyboard.press('Enter');
  await heading('Authentication attempts');
  await checkScreen('XAppAuthAttempts');
  await page.goBack();
  await heading('Permissions (3)');
  await checkScreen();
  assert.equal(details, 1);

  await button(/Notifications/).press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Notifications' });
  await dialog.waitFor();
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await button('Switch to light theme').press('Space');
  await page.locator('html[data-theme="light"]').waitFor();
  assert.equal(await background(), light);
  await link('Dashboard').press('Enter');
  await page.locator('.recharts-area-curve').first().waitFor();
  await checkScreen('DashboardContainer', 'vendor-charts');
  await link('Event log').press('Enter');
  await page.locator('.event-row').first().waitFor();
  await checkScreen('EventLogContainer');
  console.log('T16 One detail GET. Lazy chunks:', chunks.join(', '));
  console.log('375 × 812, light/dark themes, notification panel and keyboard navigation OK');
});
