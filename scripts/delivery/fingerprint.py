"""Deterministic digest of paths and contents, independent of tar metadata."""
import hashlib
import json
from pathlib import Path
import sys


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def files(directory):
    result = {}
    for path in directory.rglob('*'):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise ValueError('Unexpected file type')
        if path.is_file():
            result[path.relative_to(directory).as_posix()] = digest(path)
    return result


def fingerprint(directory):
    manifest = files(directory)
    manifest.pop('env.js', None)
    if 'index.html' not in manifest or not any(name.startswith('assets/') for name in manifest):
        raise ValueError('Empty release')
    return hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()


if __name__ == '__main__':
    print(fingerprint(Path(sys.argv[1])))
