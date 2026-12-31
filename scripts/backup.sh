#!/usr/bin/env bash
# Daily backup of MySQL + uploaded files. Run from host cron, e.g.:
#   0 3 * * * /opt/applywithme/scripts/backup.sh >> /var/log/awm-backup.log 2>&1
# Optional: BACKUP_GPG_RECIPIENT encrypts archives; BACKUP_RCLONE_REMOTE copies them off-site.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/applywithme}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
cd "$(dirname "$0")/.."   # repository root, where compose.yaml and .env live
COMPOSE="docker compose"
STAMP="$(date +%Y%m%d-%H%M)"
mkdir -p "$BACKUP_DIR"
set -a; [ -f .env ] && . ./.env; set +a

echo "[$(date -Is)] dumping database"
$COMPOSE exec -T mysql sh -c 'exec mysqldump --single-transaction --routines --triggers -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  | gzip > "$BACKUP_DIR/db-$STAMP.sql.gz"

echo "[$(date -Is)] archiving uploads and media"
$COMPOSE run --rm --no-deps -v "$BACKUP_DIR":/backup --entrypoint sh backend \
  -c "tar czf /backup/files-$STAMP.tar.gz -C /data uploads media"

if [ -n "${BACKUP_GPG_RECIPIENT:-}" ]; then
  for f in "$BACKUP_DIR"/db-"$STAMP".sql.gz "$BACKUP_DIR"/files-"$STAMP".tar.gz; do
    gpg --batch --yes --encrypt --recipient "$BACKUP_GPG_RECIPIENT" "$f" && rm -f "$f"
  done
fi

if [ -n "${BACKUP_RCLONE_REMOTE:-}" ]; then
  rclone copy "$BACKUP_DIR" "$BACKUP_RCLONE_REMOTE" --include "*-$STAMP.*"
fi

find "$BACKUP_DIR" -type f -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -Is)] backup complete"
