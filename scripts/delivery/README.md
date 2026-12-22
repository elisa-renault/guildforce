# Static site delivery

The systemd units run on the production Debian host. The controller serializes checks with a file lock. It starts the unprivileged worker and runs npm in transient units with a read-only system tree, a writable build directory and no access to the application or its private environment. Only npm installation can use the network. The worker reads the public GitHub API without a token and requires a successful matching push and an unexpired artifact. Use a fresh push if the release metadata has expired.

## Check the active version

```sh
sudo systemctl list-timers guildforce-delivery.timer
sudo journalctl -u guildforce-delivery.service -n 40 --no-pager
sudo python3 -I -B /usr/local/lib/guildforce-delivery/controller.py check
```

## Restore the previous release

Wait for the running oneshot to finish before manual rollback. The controller checks both manifests and refuses concurrent runs. The first automated publication creates the first manual restore point.

```sh
sudo systemctl stop guildforce-delivery.timer
sudo python3 -I -B /usr/local/lib/guildforce-delivery/controller.py rollback
sudo python3 -I -B /usr/local/lib/guildforce-delivery/controller.py check
sudo systemctl start guildforce-delivery.timer
```

If recovery reports drift, keep the timer stopped. Inspect the active files, the pending journal and the saved manifest before intervening. Preserve the journal and the backup. A new push with successful checks can supersede a blocked release.

## Update the runner

Use a reviewed checkout. Run `python3 -B -m unittest discover -s scripts/delivery` on Linux and verify both units with `systemd-analyze verify`. Stop the timer, wait for the service to finish and check the active release. Install only the reviewed Python modules (controller, delivery, fingerprint) into the root-owned controller directory and the two units into the systemd system directory. Run `systemctl daemon-reload`, repeat the active check and restart the timer. Preserve the existing state and the deploy-owned build and cache directories. Never reset the baseline to bypass a mismatch.
