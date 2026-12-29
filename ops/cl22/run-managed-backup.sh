#!/bin/sh
# Install only after the consolidated production approval. Existing cron/flock.
set -eu
umask 077
exec 9>/run/lock/clientdocs-backup.lock
flock -n 9 || exit 0
export PATH=/www/server/nodejs/v22.15.0/bin:/usr/bin:/bin
export BACKUP_ENV_FILE=/root/clientdocs-cl22-operations/backup.env
export BACKUP_MODE=production
export BACKUP_RELEASE_AUTHORIZED=true
export BACKUP_RETENTION_APPROVED=true
for attempt in 1 2 3; do
 if node /root/clientdocs-cl22-operations/managed-backup.mjs; then exit 0; fi
 if [ "$attempt" -lt 3 ]; then sleep 60; fi
done
exit 1
