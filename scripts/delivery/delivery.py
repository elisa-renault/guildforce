"""Guildforce delivery worker. Installed separately, executed as deploy, never as root."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import time
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fingerprint import digest, files, fingerprint

REPO = 'elisa-renault/guildforce'
ROOT = Path('/var/lib/guildforce-delivery')
APP = Path('/srv/apps/guildforce')
BUILD = ROOT / 'build'
STATE = ROOT / 'state'
CURRENT = STATE / 'current.json'
PENDING = STATE / 'pending.json'
BLOCKED = STATE / 'blocked'
STAGE = STATE / 'candidate'
PREVIOUS = STATE / 'previous'
SITE = 'https://guildforce.app'
# Never replace the host's .env, private state, dependencies, backups or local files.
MANAGED = ('src', 'scripts', 'public', 'supabase', '.github', 'index.html', 'README.md',
           'AGENTS.md', 'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json',
           'tsconfig.app.json', 'tsconfig.node.json', 'eslint.config.js', 'postcss.config.js',
           'tailwind.config.ts', 'components.json', 'dist')


def require(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def read(path):
    return json.loads(path.read_text())


def save(path, data):
    tmp = path.with_suffix('.tmp')
    with tmp.open('w') as stream:
        json.dump(data, stream, sort_keys=True)
        stream.flush()
        os.fsync(stream.fileno())
    tmp.replace(path)


def tree(root):
    manifest = {}
    for name in MANAGED:
        item = root / name
        require(item.resolve() == item, 'Invalid path ' + name)
        manifest[name] = files(item) if item.is_dir() else digest(item)
    return manifest


def github(path):
    url = f'https://api.github.com/repos/{REPO}/{path}'
    request = Request(url, headers={'User-Agent': 'Guildforce-delivery', 'Cache-Control': 'no-cache'})
    with urlopen(request, timeout=20) as response:
        return json.load(response)


def head():
    sha = github('commits/main')['sha']
    require(re.fullmatch('[a-f0-9]{40}', sha), 'Invalid commit')
    return sha


def approved(sha):
    # No release from a PR, a fork, a dispatch or a superseded push.
    runs = github(f'actions/workflows/deploy.yml/runs?branch=main&event=push&head_sha={sha}&per_page=1')
    if not runs['workflow_runs']:
        return None
    run = runs['workflow_runs'][0]
    if (run['head_sha'] != sha or run['head_branch'] != 'main' or run['event'] != 'push'
            or run['head_repository']['full_name'] != REPO or run['status'] != 'completed'
            or run['conclusion'] != 'success'):
        return None
    artifacts = github(f"actions/runs/{run['id']}/artifacts")['artifacts']
    names = [a['name'] for a in artifacts if not a['expired']
             and re.fullmatch(f'guildforce-{sha}-[a-f0-9]{{64}}', a['name'])]
    require(len(names) == 1, 'Expected one verified build fingerprint')
    return {'sha': sha, 'fingerprint': names[0].split('-')[-1], 'run': run['id']}


def checkout(sha):
    url = f'https://codeload.github.com/{REPO}/tar.gz/{sha}'
    total = 0
    with urlopen(url, timeout=45) as response, tarfile.open(fileobj=response, mode='r|gz') as archive:
        for member in archive:
            if member.isdir():
                continue
            total += member.size
            path = Path(member.name)
            require(member.isfile() and total < 160_000_000 and len(path.parts) >= 2
                    and path.parts[0] == 'guildforce-' + sha and '..' not in path.parts,
                    'Unexpected source archive entry')
            output = STAGE.joinpath(*path.parts[1:])
            output.parent.mkdir(parents=True, exist_ok=True)
            with output.open('xb') as stream:
                shutil.copyfileobj(archive.extractfile(member), stream)
    for name in ['.env', '.npmrc', 'node_modules', 'dist', '.env.local', '.env.production', '.env.production.local']:
        require(not (STAGE / name).exists(), 'Unsafe build input ' + name)
    # Copy the clean tree to the isolated build. Never run checkout code on the host.
    for path in BUILD.iterdir():
        if path.is_symlink() or not path.is_dir():
            path.unlink()
        else:
            shutil.rmtree(path)
    shutil.copytree(STAGE, BUILD, dirs_exist_ok=True)


def exchange(a, b):
    rename = ctypes.CDLL(None, use_errno=True).renameat2
    if rename(-100, os.fsencode(a), -100, os.fsencode(b), 2):
        raise OSError(ctypes.get_errno(), 'Atomic exchange failed')


def health(manifest):
    static = manifest['dist']
    paths = ['/', '/auth', '/demo/members', '/demo/poll/demo-poll-midnight-availability']
    index = (APP / 'dist/index.html').read_text()
    bundles = set(re.findall(r'["\'](/assets/[-\w.]+\.(?:js|css))["\']', index))
    require(any(p.endswith('.js') for p in bundles), 'Missing entry script')
    for path in [*paths, '/env.js', *sorted(bundles)]:
        expected = static['index.html' if path in paths else path[1:]]
        request = Request(SITE + path, headers={'Cache-Control': 'no-cache'})
        with urlopen(request, timeout=10) as response:
            require(response.status == 200 and response.url == SITE + path and
                    hashlib.sha256(response.read()).hexdigest() == expected, 'Unexpected response ' + path)


def verify_live(record):
    require(tree(APP) == record['manifest'], 'Live file drift')
    health(record['manifest'])


def assemble(target, current):
    dist = BUILD / 'dist'
    require(dist.resolve() == dist and fingerprint(dist) == target['fingerprint'],
            'Rebuilt site differs from the GitHub Actions build')
    for key in files(dist):
        require(not any(p.startswith('.') for p in Path(key).parts), 'Hidden file in build')
    shutil.copytree(dist, STAGE / 'dist')
    # Preserve the exact public settings. The private environment never enters the build.
    shutil.copy2(APP / 'dist/env.js', STAGE / 'dist/env.js')
    target['assets'] = list(files(STAGE / 'dist/assets'))
    for key in current['assets']:
        require(not Path(key).is_absolute() and '..' not in Path(key).parts, 'Invalid asset path')
        old = APP / 'dist/assets' / key
        new = STAGE / 'dist/assets' / key
        if new.exists():
            require(digest(new) == digest(old), 'Asset collision ' + key)
        else:
            new.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(old, new)
    for name in MANAGED:
        item = STAGE / name
        for path in [item, *item.rglob('*')]:
            path.chmod(0o755 if path.is_dir() else 0o644)
    target['manifest'] = tree(STAGE)
    require(target['manifest']['dist']['env.js'] == current['manifest']['dist']['env.js'],
            'Unexpected runtime settings')

def restore():
    """Idempotent recovery, including process interruption halfway through exchanges."""
    journal = read(PENDING)
    before, after = journal['before'], journal['after']
    backup = PREVIOUS if journal['manual'] or not STAGE.exists() else STAGE
    live = tree(APP)
    saved = tree(backup)
    for name in reversed(MANAGED):
        if live[name] != before['manifest'][name]:
            require(live[name] == after['manifest'][name] and saved[name] == before['manifest'][name],
                    'Unexpected change during recovery ' + name)
            exchange(APP / name, backup / name)
    require(tree(APP) == before['manifest'], 'Restoration failed')
    save(CURRENT, before)
    save(BLOCKED, after['sha'])
    PENDING.unlink()
    print('Restored', before['sha'], 'blocked', after['sha'], flush=True)
    verify_live(before)


def activate(current, target):
    verify_live(current)
    require(tree(STAGE) == target['manifest'], 'Candidate drift')
    require(head() == target['sha'], 'Superseded by another push')
    save(PENDING, {'before': current, 'after': target, 'manual': False})
    try:
        # dist is exchanged last. Browsers see either the entire old or the entire new build.
        for name in MANAGED:
            if current['manifest'][name] != target['manifest'][name]:
                exchange(APP / name, STAGE / name)
        for delay in (0, 10, 20):
            time.sleep(delay)
            verify_live(target)
        save(CURRENT, target)
        save(STATE / 'backup.json', current)
        if PREVIOUS.exists():
            shutil.rmtree(PREVIOUS)
        STAGE.rename(PREVIOUS)
    except BaseException:
        restore()
        raise
    PENDING.unlink()
    print('Published', target['sha'], 'run', target['run'], flush=True)


def prepare():
    current = read(CURRENT)
    sha = head()
    if sha == current['sha'] or (BLOCKED.exists() and read(BLOCKED) == sha):
        return False
    target = approved(sha)
    if not target:
        print('Waiting for successful main CI', sha)
        return False
    require(shutil.disk_usage(ROOT).free > 4_000_000_000, 'Insufficient space')
    verify_live(current)
    if STAGE.exists():
        shutil.rmtree(STAGE)
    STAGE.mkdir(mode=0o700)
    checkout(sha)
    save(STATE / 'target.json', target)
    print('Preparing', sha, flush=True)
    return True


def main(action):
    require(os.geteuid() != 0, 'Worker must be unprivileged')
    if PENDING.exists():
        restore()
        return
    if action == 'prepare':
        if prepare():
            sys.exit(42)
    elif action == 'publish':
        current = read(CURRENT)
        target = read(STATE / 'target.json')
        require(approved(target['sha']) == target, 'CI result changed')
        assemble(target, current)
        activate(current, target)
    elif action == 'rollback':
        current, previous = read(CURRENT), read(STATE / 'backup.json')
        require(tree(APP) == current['manifest'] and tree(PREVIOUS) == previous['manifest'],
                'Backup or active release changed')
        save(PENDING, {'before': previous, 'after': current, 'manual': True})
        restore()
    elif action == 'check':
        current = read(CURRENT)
        verify_live(current)
        print('Active', current['sha'], 'blocked', read(BLOCKED) if BLOCKED.exists() else 'none')
    else:
        raise ValueError('Unknown action')


if __name__ == '__main__':
    main(sys.argv[1])
