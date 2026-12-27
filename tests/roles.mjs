// Run after VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
import assert from 'node:assert/strict';
import { runSuite } from './suite.mjs';

const roles = [
  ['admin', 'Administrator'],
  ['manager', 'Manager'],
  ['user', 'Regular User'],
];

await runSuite(4193, async (session, url) => {
  for (const [role, label] of roles) {
    const page = await session();
    const button = (name) => page.getByRole('button', { name, exact: true });
    await page.goto(url + '/login');
    const email = role + '@ran.lab';
    await button(label).click();
    assert.equal(await page.getByLabel('Email').inputValue(), email);
    await button('Sign in').click();
    await page.getByRole('link', { name: 'Profile' }).click();

    async function checkProfile() {
      await page.getByRole('heading', { name: 'Profile' }).waitFor();
      assert.equal(await page.locator('.header-user .badge').innerText(), label);
      assert.equal(await page.locator('.details-list .badge').innerText(), label);
      await page.getByText(email, { exact: true }).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(), /analyst/i);
    }

    await checkProfile();
    const restored = page.waitForResponse((r) => r.url().endsWith('/api/auth/me'));
    await page.reload();
    const response = await restored;
    assert.equal(response.status(), 200);
    const user = await response.json();
    assert.equal(user.role, role);
    assert.equal(user.email, email);
    assert.ok(!('password' in user));
    await checkProfile();
    await button('Logout').click();
    await page.waitForURL('**/login');
    assert.equal(await page.evaluate(() => localStorage.getItem('token')), null);
    console.log(label, 'OK');
    await page.close();
  }
});
