import assert from 'node:assert/strict';
import test from 'node:test';

import { checkCoverage, openPage, requiredPages } from './runtime-pages.mjs';

test('require all six pages and reject skips even without findings', () => {
  const routes = requiredPages.map(route => ({ route }));
  checkCoverage(requiredPages, { routes, skipped: [] }, true);
  assert.throws(() => checkCoverage([], { routes: [], skipped: [] }));
  assert.throws(() => checkCoverage(['/'], { routes: routes.slice(0, 1), skipped: [] }, true));
  assert.throws(() => checkCoverage(requiredPages, { routes: routes.slice(1), skipped: ['/'] }, true));
});

test('reject HTTP errors, empty pages and redirects masquerading as successes', async () => {
  const url = 'https://example.invalid/auth';
  for (const [status, final, content] of [[500, url, 'Error'], [200, url, ''], [200, url + '/other', 'Login']]) {
    const page = {
      goto: async () => ({ status: () => status }),
      waitForLoadState: async () => {},
      url: () => final,
      locator: () => ({ first: () => ({ waitFor: async () => {} }), innerText: async () => content }),
    };
    await assert.rejects(openPage(page, url, 100, 0));
  }
});
