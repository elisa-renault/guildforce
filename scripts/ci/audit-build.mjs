import { spawn } from 'node:child_process';
import { once } from 'node:events';

import { preview } from 'vite';

// Supply public test settings only in the preview process, never in the release files.
const server = await preview({
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false },
  plugins: [{
    name: 'audit-runtime',
    configurePreviewServer(app) {
      app.middlewares.use('/env.js', (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript');
        res.end('window.__ENV = { SUPABASE_URL: location.origin, SUPABASE_ANON_KEY: "test-only" };');
      });
      app.middlewares.use('/rest/v1', (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const date = '2026-01-01T12:00:00Z';
        const translation = title => [{ language: 'en', title, content: '## Overview\n\nExample article for the public page audit.' }];
        res.setHeader('Content-Type', 'application/json');
        if (url.pathname === '/legal_pages') {
          const slug = url.searchParams.get('slug')?.replace(/^eq\./, '');
          const title = { 'legal-notice': 'Legal notice', 'privacy-policy': 'Privacy policy', 'terms-of-service': 'Terms of service' }[slug];
          if (!title) return res.writeHead(404).end();
          return res.end(JSON.stringify({ id: slug, slug, updated_at: date, legal_page_translations: translation(title) }));
        }
        if (url.pathname === '/patch_notes') {
          return res.end(JSON.stringify([{ id: 'release', version: '1.0', published_at: date, patch_note_translations: translation('Release notes') }]));
        }
        res.writeHead(404).end();
      });
    },
  }],
});
try {
  const url = 'http://127.0.0.1:' + server.httpServer.address().port;
  for (const check of ['a11y-axe', 'contrast']) {
    const child = spawn(process.execPath, [
      'scripts/ci/check-runtime-' + check + '.mjs', '--base-url', url, '--public-only',
    ], { stdio: 'inherit' });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw new Error('Public audit failed: ' + check);
  }
} finally {
  await server.close();
}
