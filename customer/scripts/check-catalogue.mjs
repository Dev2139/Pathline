/* global process, Buffer, localStorage, document, innerWidth, console */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { text } from 'node:stream/consumers';
import assert from 'node:assert/strict';
const token = await text(process.stdin);
const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 0 && port <= 65535);
process.env.VITE_API_BASE_URL = '/api/v1';
const server = await createServer({
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port: 38911,
    strictPort: false,
    proxy: { '/api': { target: 'http://127.0.0.1:' + port, changeOrigin: true } },
  },
});
let browser;
try {
  await server.listen();
  const origin = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.route('**/*', (r) =>
    r.request().url().startsWith(origin) ? r.continue() : r.abort(),
  );

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  const user = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  await page.addInitScript(
    ({ user, token }) => {
      localStorage.setItem(
        'pathline_customer_user',
        JSON.stringify({ ...user, id: user.userId, name: user.fullName }),
      );
      localStorage.setItem('pathline_customer_access_token', token);
    },
    { user, token },
  );
  for (const [path, brand] of [
    ['tests/new', ''],
    ['tests/' + process.argv[3] + '/edit', 'Example Diagnostics'],
    ['packages/new', ''],
    ['packages/' + process.argv[4] + '/edit', 'Updated Brand'],
  ]) {
    await page.goto(origin + 'admin/' + user.userId + '/catalog/' + path, {
      waitUntil: 'domcontentloaded',
    });
    const input = page.getByPlaceholder('Enter diagnostic brand name');
    await input.waitFor();
    await page.getByText('Integration Branch', { exact: true }).first().waitFor();
    assert.equal(await input.inputValue(), brand);
    const field = page.getByRole('combobox', { name: /Medical Category/ });
    if (brand) assert.equal(await field.inputValue(), 'Updated Group');
    await field.click();
    await field.fill('Updated');
    await page.getByRole('option', { name: 'Updated Group' }).waitFor();
    await field.press('Enter');
    assert.equal(await field.inputValue(), 'Updated Group');
    const pin = page.getByText('248001', { exact: true });
    await pin.first().waitFor();
    const search = page.getByLabel('Search serviceable PIN codes');
    await search.fill('East');
    assert.equal(await pin.count(), 1);
    await search.fill('unmatched locality');
    assert.equal(await pin.count(), 0);
    await search.fill('248');
    await page.getByLabel('Filter PIN codes by district').selectOption({ index: 1 });
    await pin.first().waitFor();
    assert.equal(await pin.count(), 1);
    const pick = page
      .locator('label')
      .filter({ hasText: path.startsWith('tests') ? 'Measurement' : 'Integration Profile' })
      .locator('input[type=checkbox]')
      .first();
    await pick.waitFor();
    assert.equal(await pick.isChecked(), !!brand);
    await pick.click();
    if (path.startsWith('tests'))
      assert.equal(await page.getByLabel('Included Tests Count').inputValue(), brand ? '0' : '1');
    if (brand === 'Updated Brand')
      await page
        .getByText(/899\.10/)
        .first()
        .waitFor();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 850 });
      await page.waitForTimeout(180);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Overflow ' + path + ' ' + width,
      );
    }
    console.log('Catalogue checked', path.split('/')[0], brand ? 'edit' : 'new');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
