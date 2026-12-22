from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import delivery as d
from fingerprint import fingerprint


class DeliveryTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        paths = {name: root / name for name in
                 ('APP', 'STAGE', 'STATE', 'PENDING', 'CURRENT', 'BLOCKED', 'PREVIOUS')}
        mocked = patch.multiple(d, **paths, MANAGED=('package.json', 'dist'))
        mocked.start()
        self.addCleanup(mocked.stop)
        d.STATE.mkdir()
        self.records = []
        for app, sha in [(d.APP, 'old'), (d.STAGE, 'new')]:
            (app / 'dist/assets').mkdir(parents=True)
            (app / 'dist/index.html').write_text(sha)
            (app / 'dist/env.js').write_text('runtime')
            (app / 'dist/assets/site.js').write_text(sha)
            (app / 'package.json').write_text(sha)
            self.records.append(dict(sha=sha, manifest=d.tree(app), run=1))
        d.save(d.CURRENT, self.records[0])

    def test_hash_covers_paths_and_contents_except_runtime(self):
        site = d.APP / 'dist'
        original = fingerprint(site)
        (site / 'env.js').write_text('other')
        self.assertEqual(original, fingerprint(site))
        (site / 'assets/site.js').write_text('changed')
        self.assertNotEqual(original, fingerprint(site))

    def test_accept_only_verified_main(self):
        sha = 'a' * 40
        run = dict(id=1, head_sha=sha, head_branch='main', event='push',
                   head_repository={'full_name': d.REPO}, status='completed', conclusion='success')
        artifact = {'expired': False, 'name': f'guildforce-{sha}-' + 'b' * 64}
        for change in [dict(head_branch='other'), dict(event='pull_request'), dict(head_sha='other'),
                       dict(conclusion='failure'), dict(status='queued'), dict(head_repository={'full_name': 'fork'})]:
            with patch.object(d, 'github', return_value={'workflow_runs': [run | change]}):
                self.assertIsNone(d.approved(sha))
        with patch.object(d, 'github', side_effect=[{'workflow_runs': [run]}, {'artifacts': [artifact]}]):
            self.assertEqual(d.approved(sha)['fingerprint'], 'b' * 64)

    @unittest.skipUnless(d.sys.platform == 'linux' and hasattr(d.ctypes.CDLL(None), 'renameat2'), 'Linux atomic exchange')
    @patch.object(d.time, 'sleep')
    @patch.object(d, 'head', return_value='new')
    @patch.object(d, 'health')
    def test_deploy_and_manual_restore(self, health, head, sleep):
        d.activate(*self.records)
        self.assertEqual(d.tree(d.APP), self.records[1]['manifest'])
        self.assertEqual(d.tree(d.PREVIOUS), self.records[0]['manifest'])
        d.save(d.PENDING, dict(before=self.records[0], after=self.records[1], manual=True))
        d.restore()
        self.check_restored()

    def check_restored(self):
        self.assertEqual(d.tree(d.APP), self.records[0]['manifest'])
        self.assertEqual(d.read(d.CURRENT), self.records[0])
        self.assertFalse(d.PENDING.exists())
        self.assertEqual(d.read(d.BLOCKED), 'new')
        with patch.object(d, 'head', return_value='new'):
            self.assertFalse(d.prepare())

    @unittest.skipUnless(d.sys.platform == 'linux' and hasattr(d.ctypes.CDLL(None), 'renameat2'), 'Linux atomic exchange')
    @patch.object(d.time, 'sleep')
    @patch.object(d, 'head', return_value='new')
    @patch.object(d, 'health')
    def test_failed_probe_rolls_back(self, health, head, sleep):
        health.side_effect = [None, None, RuntimeError('unhealthy'), None]
        with self.assertRaisesRegex(RuntimeError, 'unhealthy'):
            d.activate(*self.records)
        self.check_restored()

    @unittest.skipUnless(d.sys.platform == 'linux' and hasattr(d.ctypes.CDLL(None), 'renameat2'), 'Linux atomic exchange')
    def test_interrupted_swaps(self):
        d.save(d.PENDING, dict(before=self.records[0], after=self.records[1], manual=False))
        d.exchange(d.APP / 'package.json', d.STAGE / 'package.json')
        with patch.object(d, 'health'):
            d.restore()
        self.check_restored()

    @patch.object(d, 'head', return_value='superseded')
    @patch.object(d, 'health')
    def test_reject_stale_commit(self, health, head):
        with self.assertRaisesRegex(RuntimeError, 'Superseded'):
            d.activate(*self.records)
        self.assertEqual(d.tree(d.APP), self.records[0]['manifest'])
