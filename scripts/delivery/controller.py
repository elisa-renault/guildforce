"""Root-owned entrypoint. Only fixed sandbox commands run as root orchestration."""
import fcntl
from pathlib import Path
import subprocess as sp
import sys

ROOT = Path('/var/lib/guildforce-delivery')
BUILD = ROOT / 'build'
CACHE = ROOT / 'cache'
WORKER = Path(__file__).with_name('delivery.py')


def sandbox(install):
    opts = ["PrivateDevices=yes", "PrivatePIDs=yes", "NoNewPrivileges=yes",
            "ProtectProc=invisible", "ProtectControlGroups=yes", "ProtectKernelTunables=yes",
            "RestrictNamespaces=yes", "CapabilityBoundingSet=", "PrivateIPC=yes",
            "TemporaryFileSystem=/:ro", "TemporaryFileSystem=/tmp:size=512M",
            "BindReadOnlyPaths=/usr /lib /lib64 /bin /etc/ssl/certs /etc/resolv.conf /etc/hosts /etc/nsswitch.conf /etc/passwd /etc/group",
            f"BindPaths={BUILD}:/build", "MemoryMax=1500M", "CPUQuota=150%", "TasksMax=128",
            "RuntimeMaxSec=360", "KillMode=control-group", "UMask=0022", "ProtectHostname=yes"]
    if install:
        opts += [f"BindPaths={CACHE}:/cache"]
        cmd = ["/usr/bin/npm", "ci", "--cache=/cache", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"]
    else:
        opts += ["PrivateNetwork=yes", "RestrictAddressFamilies=AF_UNIX"]
        cmd = ["/usr/bin/npm", "run", "build"]
    args = ["systemd-run", "--quiet", "--collect", "--wait", "--pipe", "--uid=deploy",
            "--working-directory=/build", "--setenv=HOME=/tmp", "--setenv=CI=true"]
    result = sp.run(args + ["--property=" + p for p in opts] + cmd,
                    stdout=sp.PIPE, stderr=sp.STDOUT, timeout=395)
    if result.returncode:
        raise RuntimeError("isolated " + ("install" if install else "build") + " failed")


def worker(action):
    return sp.run(['/usr/sbin/runuser', '-u', 'deploy', '--', '/usr/bin/python3',
                   '-I', '-B', str(WORKER), action]).returncode


def main():
    with (ROOT / 'lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        action = sys.argv[1] if len(sys.argv) > 1 else 'prepare'
        if action not in ('prepare', 'check', 'rollback'):
            raise ValueError('Unknown action')
        result = worker(action)
        if result == 42 and action == 'prepare':
            sandbox(True)
            sandbox(False)
            result = worker('publish')
        sys.exit(result)


if __name__ == '__main__':
    main()
