import assert from 'node:assert/strict';

export const requiredPages = ['/', '/auth', '/legal', '/privacy', '/terms', '/changelog'];

export function checkCoverage(routes, report, required = false) {
  assert.ok(routes.length > 0, 'No public routes configured');
  if (required) {
    for (const route of requiredPages) assert.ok(routes.includes(route), 'Missing mandatory route ' + route);
  }
  assert.equal(report.skipped.length, 0, JSON.stringify(report.skipped));
  assert.deepEqual(report.routes.map(result => result.route), routes);
}

export async function openPage(page, url, timeout, waitMs) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
  assert.equal(response?.status(), 200, 'Expected HTTP 200 on ' + url);
  const target = new URL(url);
  if (requiredPages.includes(target.pathname)) {
    await page.locator('#root h1:visible').first().waitFor({ timeout: Math.min(timeout, 10000) });
  }
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
  if (waitMs > 0) await page.waitForTimeout(waitMs);
  if (requiredPages.includes(target.pathname)) {
    assert.equal(new URL(page.url()).origin, target.origin);
    assert.equal(new URL(page.url()).pathname, target.pathname);
    assert.ok((await page.locator('#root').innerText()).trim(), 'Empty application');
  }
}
