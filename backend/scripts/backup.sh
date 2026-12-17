#!/usr/bin/env bash
# Daily MongoDB backup.
#
#   bash scripts/backup.sh
#
# Saves one compressed file per run:  <BACKUP_DIR>/campus-YYYY-MM-DD_HHMM.archive.gz
# and deletes backups older than BACKUP_KEEP_DAYS (default 30).
#
# Needs the "mongodump" program (MongoDB Database Tools):
#   https://www.mongodb.com/try/download/database-tools
# Reads MONGO_URI from backend/.env, so run it on the server that has that file.
#
# Run it every night with cron (cPanel > Cron Jobs), for example at 2:00 AM:
#   0 2 * * *  cd /home/youruser/campus-expense/backend && bash scripts/backup.sh >> backup.log 2>&1
#
# IMPORTANT: a backup that lives only on the same server is NOT enough (if the server
# is lost, so are the backups). Regularly copy BACKUP_DIR somewhere else:
# Google Drive / another computer / cloud storage.
# To restore:  mongorestore --uri="$MONGO_URI" --gzip --archive=<file> --drop
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -f .env ]; then
  # Only read the two values we need (the file can contain characters that break `source`).
  MONGO_URI="${MONGO_URI:-$(grep -E '^MONGO_URI=' .env | head -n1 | cut -d= -f2-)}"
  BACKUP_DIR="${BACKUP_DIR:-$(grep -E '^BACKUP_DIR=' .env | head -n1 | cut -d= -f2- || true)}"
  BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-$(grep -E '^BACKUP_KEEP_DAYS=' .env | head -n1 | cut -d= -f2- || true)}"
fi

if [ -z "${MONGO_URI:-}" ]; then
  echo "MONGO_URI is not set (backend/.env missing?)" >&2
  exit 1
fi
if ! command -v mongodump >/dev/null 2>&1; then
  echo "mongodump is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-$PWD/backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

FILE="$BACKUP_DIR/campus-$(date +%Y-%m-%d_%H%M).archive.gz"
echo "[$(date '+%F %T')] Backing up to $FILE"
mongodump --uri="$MONGO_URI" --gzip --archive="$FILE"

# A tiny file means something went wrong (an empty database dump is still a few KB).
if [ ! -s "$FILE" ]; then
  echo "Backup file is empty - something went wrong" >&2
  rm -f "$FILE"
  exit 1
fi

find "$BACKUP_DIR" -name 'campus-*.archive.gz' -type f -mtime +"$BACKUP_KEEP_DAYS" -delete
echo "[$(date '+%F %T')] Done ($(du -h "$FILE" | cut -f1)). Kept the last $BACKUP_KEEP_DAYS days."